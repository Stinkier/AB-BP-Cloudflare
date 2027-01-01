import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import * as E from './src/game/engine';
import * as D from './src/game/draft';
import { computeNextAlarm } from './src/game/alarmScheduler';
import { type Side } from './src/game/cards';
import { getActivePublicCards } from './src/data/v4PreviewOverrides';
import {
  getRoomPreviewMismatchError,
  parseIsV4Preview,
  sameRuleset,
} from './src/utils/previewIsolation';
import { DECKS } from './src/game/decks';
import { decodeDeckCode, validateDeckList } from './src/game/deckUtils';
import { chooseBotAction } from './src/game/bot';
import {
  createReplayRecorder,
  finalizeReplay,
  recordTracedAct,
  recordTracedTick,
} from './src/replay/replayRecorder';
import {
  REPLAY_MAX_BODY_BYTES,
  computeReplayId,
  isShortReplayId,
  sanitizeReplayGameVersion,
  validateReplayStoragePayload,
} from './src/replay/replaySerialization';
import type { ReplayData, ReplayRecorderState } from './src/replay/replayTypes';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function resolvePort(): number {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--port' && argv[i + 1]) {
      const n = Number(argv[i + 1]);
      if (Number.isFinite(n) && n > 0) return n;
    } else if (arg.startsWith('--port=')) {
      const n = Number(arg.slice('--port='.length));
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  const envPort = Number(process.env.PORT);
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
}
const PORT = resolvePort();
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CLEANUP_MS = 6 * 60 * 60 * 1000;
const GRACE_MS = 400;
const ACTIONS = new Set(['play', 'pass', 'choose', 'cancelPlay', 'concede', 'mulligan', 'react', 'useSigil']);

export type RoomMode = 'standard' | 'singleton' | 'draft';

const parseMode = (v: unknown): RoomMode =>
  v === 'draft' ? 'draft' : v === 'singleton' ? 'singleton' : 'standard';
const parseTargetWins = (v: unknown): D.DraftTargetWins => D.parseDraftTargetWins(v, 3);

const roomCode = () =>
  Array.from({ length: 5 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
const cleanName = (s: unknown) =>
  String(s || '')
    .replace(/[\u0000-\u001f<>&"']/g, '')
    .trim()
    .slice(0, 16);
const cleanPid = (s: unknown) =>
  String(s || '')
    .replace(/[^\w-]/g, '')
    .slice(0, 40);

function safeSend(ws: WebSocket, obj: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(obj));
    } catch {
      /* socket closed */
    }
  }
}

function safeClose(ws: WebSocket, code = 1000, reason = '') {
  try {
    ws.close(code === 1005 || code === 1006 ? 1000 : code, reason);
  } catch {
    /* ignore */
  }
}

// ------------------------------------------------------------------ Lobby
interface QueueEntry {
  ws: WebSocket;
  pid: string;
  name: string;
  side: Side | 'any';
  mode: RoomMode;
  targetWins: D.DraftTargetWins;
  isV4Preview: boolean;
  t: number;
}

const lobbyQueue = new Map<WebSocket, QueueEntry>();

function sameFormat(a: QueueEntry, b: QueueEntry) {
  if (!sameRuleset(a, b)) return false;
  if (a.mode !== b.mode) return false;
  if (a.mode === 'draft' && a.targetWins !== b.targetWins) return false;
  return true;
}

function compatible(a: QueueEntry, b: QueueEntry) {
  return sameFormat(a, b) && !(a.side !== 'any' && a.side === b.side);
}

function assignSides(me: QueueEntry, otherEntry: QueueEntry): [Side, Side] {
  if (me.side === 'B') return ['B', 'P'];
  if (me.side === 'P') return ['P', 'B'];
  if (otherEntry.side === 'B') return ['P', 'B'];
  if (otherEntry.side === 'P') return ['B', 'P'];
  return Math.random() < 0.5 ? ['B', 'P'] : ['P', 'B'];
}

function handleQueueConnection(ws: WebSocket) {
  ws.on('message', (raw) => {
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (m.type === 'ping') return safeSend(ws, { type: 'pong' });
    if (m.type === 'cancel') {
      lobbyQueue.delete(ws);
      return safeClose(ws, 1000, 'cancelled');
    }
    if (m.type !== 'join') return;

    const pid = cleanPid(m.pid);
    if (!pid) return;
    const entry: QueueEntry = {
      ws,
      pid,
      name: cleanName(m.name),
      side: m.side === 'B' || m.side === 'P' ? m.side : 'any',
      mode: parseMode(m.mode),
      targetWins: parseTargetWins(m.targetWins),
      isV4Preview: parseIsV4Preview(m.isV4Preview),
      t: Date.now(),
    };

    for (const [existingWs, existing] of lobbyQueue.entries()) {
      if (existingWs !== ws && existing.pid === pid) {
        lobbyQueue.delete(existingWs);
        safeClose(existingWs, 1000, 'replaced');
      }
    }
    lobbyQueue.set(ws, entry);

    const waiting = [...lobbyQueue.values()]
      .filter((x) => x.ws !== ws && x.ws.readyState === WebSocket.OPEN && sameFormat(entry, x))
      .sort((a, b) => a.t - b.t);

    const hit = waiting.find((x) => compatible(entry, x));
    if (!hit) {
      return safeSend(ws, {
        type: 'queued',
        waiting: waiting.length + 1,
        others: waiting.map((x) => x.side),
      });
    }

    lobbyQueue.delete(ws);
    lobbyQueue.delete(hit.ws);
    const [mine, theirs] = assignSides(entry, hit);
    const code = roomCode();
    safeSend(ws, {
      type: 'matched',
      code,
      side: mine,
      mode: entry.mode,
      targetWins: entry.targetWins,
      isV4Preview: entry.isV4Preview,
    });
    safeSend(hit.ws, {
      type: 'matched',
      code,
      side: theirs,
      mode: entry.mode,
      targetWins: entry.targetWins,
      isV4Preview: entry.isV4Preview,
    });
    safeClose(ws, 1000, 'matched');
    safeClose(hit.ws, 1000, 'matched');
  });

  ws.on('close', () => lobbyQueue.delete(ws));
  ws.on('error', () => lobbyQueue.delete(ws));
}

// ------------------------------------------------------------------ Game Rooms
interface SeatInfo {
  pid: string;
  name: string;
  isBot?: boolean;
  deck?: [string, number][];
}

interface ClientAttachment {
  side: Side;
  pid: string;
}

class GameRoom {
  code: string;
  mode: RoomMode = 'standard';
  targetWins: D.DraftTargetWins = 3;
  noTimer = false;
  isV4Preview = false;
  modeLocked = false;
  seats: Record<Side, SeatInfo | null> = { B: null, P: null };
  rematch: Record<Side, boolean> = { B: false, P: false };
  S: E.GameState | null = null;
  draft: D.DraftRunState | null = null;
  sockets = new Map<WebSocket, ClientAttachment>();
  timerHandle: ReturnType<typeof setTimeout> | null = null;
  botHandle: ReturnType<typeof setTimeout> | null = null;
  cleanupHandle: ReturnType<typeof setTimeout> | null = null;
  botSide: Side | null = null;
  botPaused = false;
  botAnimSpeed = 1;
  stuckAlarmCount = 0;
  replayRecorder: ReplayRecorderState | null = null;
  lastCompletedReplay: ReplayData | null = null;

  isSideOnline(side: Side, except?: WebSocket): boolean {
    if (this.botSide === side) return true;
    for (const [ws, att] of this.sockets.entries()) {
      if (ws !== except && ws.readyState === WebSocket.OPEN && att.side === side) return true;
    }
    return false;
  }

  constructor(code: string) {
    this.code = code;
    this.touchCleanup();
  }

  touchCleanup() {
    if (this.cleanupHandle) clearTimeout(this.cleanupHandle);
    this.cleanupHandle = setTimeout(() => {
      for (const ws of this.sockets.keys()) safeClose(ws, 1000, 'room expired');
      this.dispose();
      rooms.delete(this.code);
    }, CLEANUP_MS);
  }

  dispose() {
    if (this.timerHandle) clearTimeout(this.timerHandle);
    if (this.botHandle) clearTimeout(this.botHandle);
    if (this.cleanupHandle) clearTimeout(this.cleanupHandle);
    this.timerHandle = null;
    this.botHandle = null;
    this.cleanupHandle = null;
  }

  scheduleAlarm(fromAlarm = false, now = Date.now()) {
    if (this.timerHandle) clearTimeout(this.timerHandle);
    this.timerHandle = null;
    const gameDeadline = this.S && !this.S.winner ? E.nextDeadline(this.S) : null;
    const draftDeadline = D.nextDraftDeadline(this.draft);
    const plan = computeNextAlarm({
      now,
      cleanupAt: null,
      gameDeadlineAt: gameDeadline != null ? gameDeadline + GRACE_MS : null,
      draftDeadlineAt: draftDeadline != null ? draftDeadline + GRACE_MS : null,
      botMoveAt: null,
      fromAlarm,
      stuckCount: this.stuckAlarmCount,
    });
    this.stuckAlarmCount = plan.nextStuckCount;
    if (plan.nextAlarmAt == null) return;
    const delay = Math.max(250, plan.nextAlarmAt - now);
    this.timerHandle = setTimeout(() => this.onAlarm(), delay);
  }

  runTimeouts(draft: E.GameState, now: number): boolean {
    let changed = false;
    let n = 0;
    while (n++ < 25 && recordTracedTick(this.replayRecorder, draft, now, GRACE_MS)) changed = true;
    return changed;
  }

  syncMatchOutcome(now = Date.now()) {
    if (this.draft && this.draft.stage === 'playing' && this.S?.winner) {
      D.recordDraftMatchResult(this.draft, this.S.winner, now);
    }
    if (this.S?.winner && this.replayRecorder && !this.lastCompletedReplay) {
      this.lastCompletedReplay = finalizeReplay(this.replayRecorder, this.S);
    }
  }

  startDraftRun() {
    if (!this.seats.B || !this.seats.P) return;
    const now = Date.now();
    const timeScale = Number(process.env.TIMER_SCALE) || 1;
    this.S = null;
    this.replayRecorder = null;
    this.lastCompletedReplay = null;
    this.rematch = { B: false, P: false };
    this.draft = D.newDraftRun({
      targetWins: this.targetWins,
      now,
      noTimer: !!this.botSide || this.noTimer,
      autoContinuePostGame: !this.botSide && !this.noTimer,
      timeScale,
      isV4Preview: this.isV4Preview,
    });
    if (this.botSide) {
      D.runBotDraftForSide(this.draft, this.botSide, now);
    }
    this.scheduleAlarm();
  }

  startDraftMatch() {
    if (!this.draft || !this.seats.B || !this.seats.P) return;
    const timeScale = Number(process.env.TIMER_SCALE) || 1;
    const now = Date.now();
    D.markMatchStarted(this.draft);
    this.S = E.newGame({
      deckB: D.toDeckList(this.draft.players.B.deck),
      deckP: D.toDeckList(this.draft.players.P.deck),
      nameB: this.seats.B.name || 'Birds',
      nameP: this.seats.P.name || 'Pigs',
      now,
      timeScale,
      noTimer: !!this.botSide || this.noTimer,
      isV4Preview: this.isV4Preview,
    });
    this.lastCompletedReplay = null;
    this.replayRecorder = createReplayRecorder(this.S, {
      format: 'draft',
      vsBot: !!this.botSide,
      isV4Preview: this.isV4Preview,
      now,
    });
    this.rematch = { B: false, P: false };
    this.botPaused = false;
    this.scheduleAlarm();
    this.scheduleBot();
  }

  startGame() {
    if (!this.seats.B || !this.seats.P) return;
    const timeScale = Number(process.env.TIMER_SCALE) || 1;
    const now = Date.now();
    this.S = E.newGame({
      deckB: this.seats.B.deck || DECKS.B.list,
      deckP: this.seats.P.deck || DECKS.P.list,
      nameB: this.seats.B.name || 'Birds',
      nameP: this.seats.P.name || 'Pigs',
      now,
      timeScale,
      noTimer: !!this.botSide || this.noTimer,
      isV4Preview: this.isV4Preview,
    });
    this.lastCompletedReplay = null;
    this.replayRecorder = createReplayRecorder(this.S, {
      format: this.mode === 'singleton' ? 'singleton' : 'standard',
      vsBot: !!this.botSide,
      isV4Preview: this.isV4Preview,
      now,
    });
    this.rematch = { B: false, P: false };
    this.botPaused = false;
    this.scheduleAlarm();
    this.scheduleBot();
  }

  scheduleBot() {
    if (this.botHandle) clearTimeout(this.botHandle);
    this.botHandle = null;
    if (!this.botSide || this.botPaused || !this.S || this.S.winner) return;

    const botView = E.view(this.S, this.botSide);
    const botDeckList = this.S.players[this.botSide].deckList;
    const action = chooseBotAction(botView, botDeckList ? { deckList: botDeckList } : undefined);
    if (!action) return;

    const baseDelay =
      this.S.phase === 'mulligan'
        ? 1000
        : this.S.pending
          ? 700
          : this.S.phase === 'reactEntry'
            ? 800
            : 950;
    const delay = Math.max(150, Math.round(baseDelay / (this.botAnimSpeed || 1)));

    this.botHandle = setTimeout(() => {
      if (!this.S || !this.botSide || this.botPaused || this.S.winner) return;
      const now = Date.now();
      const draft = structuredClone(this.S);
      this.runTimeouts(draft, now);
      const freshDeckList = draft.players[this.botSide].deckList;
      const freshAction = chooseBotAction(
        E.view(draft, this.botSide),
        freshDeckList ? { deckList: freshDeckList } : undefined
      );
      if (!freshAction) return;
      const res = recordTracedAct(this.replayRecorder, draft, this.botSide, freshAction, now);
      if (res.ok) {
        const events = E.takeEvents(draft);
        this.S = draft;
        this.syncMatchOutcome();
        this.touchCleanup();
        this.scheduleAlarm();
        this.broadcast(undefined, events);
        this.scheduleBot();
      }
    }, delay);
  }

  handleConnect(ws: WebSocket, reqUrl: URL) {
    const pid = cleanPid(reqUrl.searchParams.get('pid'));
    if (!pid) {
      safeSend(ws, { type: 'error', fatal: true, msg: 'Missing player id.' });
      return safeClose(ws, 1008, 'missing pid');
    }
    const name = cleanName(reqUrl.searchParams.get('name'));
    const want = reqUrl.searchParams.get('side');
    const withBot = reqUrl.searchParams.get('bot') === '1';
    const rawMode = reqUrl.searchParams.get('mode');
    const rawTargetWins = reqUrl.searchParams.get('targetWins');
    const rawDeckCode = reqUrl.searchParams.get('deck');
    const rawDeckB = reqUrl.searchParams.get('deckB');
    const rawDeckP = reqUrl.searchParams.get('deckP');
    const rawSdeckCode = reqUrl.searchParams.get('sdeck');
    const rawSdeckB = reqUrl.searchParams.get('sdeckB');
    const rawSdeckP = reqUrl.searchParams.get('sdeckP');

    const rawPreview = parseIsV4Preview(
      reqUrl.searchParams.get('preview') ?? reqUrl.searchParams.get('isV4Preview')
    );

    if (!this.modeLocked) {
      this.mode = parseMode(rawMode);
      this.targetWins = parseTargetWins(rawTargetWins);
      // Turn-timer disabling and ruleset are locked strictly at room creation time and cannot be changed later.
      this.noTimer = reqUrl.searchParams.get('noTimer') === '1';
      this.isV4Preview = rawPreview;
      this.modeLocked = true;
    } else {
      const mismatchErr = getRoomPreviewMismatchError(this.isV4Preview, rawPreview);
      if (mismatchErr) {
        safeSend(ws, {
          type: 'error',
          fatal: true,
          code: 'preview_mismatch',
          msg: mismatchErr,
        });
        return safeClose(ws, 1008, 'preview mismatch');
      }
    }

    let seat: Side | null =
      (['B', 'P'] as Side[]).find((s) => this.seats[s] && this.seats[s]!.pid === pid) || null;

    if (!seat) {
      const free = (['B', 'P'] as Side[]).filter((s) => !this.seats[s]);
      if (!free.length) {
        safeSend(ws, { type: 'error', fatal: true, msg: 'This room is full.' });
        return safeClose(ws, 1008, 'full');
      }
      seat =
        (want === 'B' || want === 'P') && free.includes(want)
          ? want
          : free.length === 2
            ? Math.random() < 0.5
              ? 'B'
              : 'P'
            : free[0];
      let validCustomDeck: [string, number][] | undefined;
      const roomCards = getActivePublicCards(this.isV4Preview);
      if (this.mode === 'standard') {
        const seatDeckCode = (seat === 'B' ? rawDeckB : rawDeckP) || rawDeckCode;
        if (seatDeckCode) {
          const decoded = decodeDeckCode(seatDeckCode);
          if (decoded.ok && decoded.deck && decoded.deck.side === seat) {
            const check = validateDeckList(seat, decoded.deck.list, roomCards, 'normal', { isV4Preview: this.isV4Preview });
            if (check.valid) validCustomDeck = decoded.deck.list;
          }
        }
      } else if (this.mode === 'singleton') {
        const seatDeckCode =
          (seat === 'B' ? rawSdeckB : rawSdeckP) ||
          rawSdeckCode ||
          (seat === 'B' ? rawDeckB : rawDeckP) ||
          rawDeckCode;
        if (seatDeckCode) {
          const decoded = decodeDeckCode(seatDeckCode);
          if (decoded.ok && decoded.deck && decoded.deck.side === seat) {
            const check = validateDeckList(seat, decoded.deck.list, roomCards, 'singleton', { isV4Preview: this.isV4Preview });
            if (check.valid) validCustomDeck = decoded.deck.list;
          }
        }
        if (!validCustomDeck) {
          const sideLabel = seat === 'B' ? 'Bird' : 'Pig';
          safeSend(ws, {
            type: 'error',
            fatal: true,
            msg: `You need a valid Singleton ${sideLabel} deck (29–30 cards, max 1 copy each) to join this room.`,
          });
          return safeClose(ws, 1008, 'invalid singleton deck');
        }
      }
      this.seats[seat] = {
        pid,
        name: name || (seat === 'B' ? 'Birds' : 'Pigs'),
        deck: validCustomDeck,
      };
    } else if (name) {
      this.seats[seat]!.name = name;
    }

    if (withBot) {
      const oppSeat = E.other(seat);
      if (!this.seats[oppSeat]) {
        this.botSide = oppSeat;
        this.seats[oppSeat] = {
          pid: `bot_${this.code}`,
          name: oppSeat === 'B' ? 'Bird Bot' : 'Pig Bot',
          isBot: true,
        };
      }
    }

    this.sockets.set(ws, { side: seat, pid });
    this.touchCleanup();

    if (this.seats.B && this.seats.P) {
      if (this.mode === 'draft') {
        if (!this.draft) this.startDraftRun();
      } else if (!this.S) {
        this.startGame();
      }
    }

    const now = Date.now();
    if (this.draft) {
      const tickRes = D.tickDraft(this.draft, now, GRACE_MS);
      if (tickRes.enteredUpgrade) {
        this.S = null;
        if (this.botSide) D.runBotDraftForSide(this.draft, this.botSide, now);
      } else if (tickRes.bothReady && (this.draft.stage === 'initial_draft' || this.draft.stage === 'upgrade')) {
        this.startDraftMatch();
      }
    }
    if (this.S) {
      const d = structuredClone(this.S);
      if (this.runTimeouts(d, now)) {
        E.takeEvents(d);
        this.S = d;
        this.syncMatchOutcome(now);
      }
    }
    this.scheduleAlarm();

    safeSend(ws, {
      type: 'hello',
      side: seat,
      code: this.code,
      mode: this.mode,
      targetWins: this.targetWins,
      noTimer: this.noTimer,
      isV4Preview: this.isV4Preview,
      cards: getActivePublicCards(this.isV4Preview),
      anim: E.RULES.ANIM,
      decks: { B: DECKS.B.name, P: DECKS.P.name },
      vsBot: !!this.botSide,
    });
    this.broadcast();
    this.scheduleBot();

    const handleDisconnect = () => {
      const prev = this.sockets.get(ws);
      this.sockets.delete(ws);
      if (prev && !this.isSideOnline(prev.side)) {
        this.rematch[prev.side] = false;
      }
      this.broadcast(ws);
    };

    ws.on('message', (raw) => this.handleMessage(ws, String(raw)));
    ws.on('close', handleDisconnect);
    ws.on('error', handleDisconnect);
  }

  broadcast(except?: WebSocket, events: E.GameEvent[] = []) {
    const online: Record<Side, number> = { B: 0, P: 0 };
    if (this.botSide) online[this.botSide] = 1;
    for (const [ws, att] of this.sockets.entries()) {
      if (ws !== except && ws.readyState === WebSocket.OPEN) online[att.side]++;
    }
    for (const [ws, att] of this.sockets.entries()) {
      if (ws === except || ws.readyState !== WebSocket.OPEN) continue;
      const opp = E.other(att.side);
      const waiting = this.mode === 'draft' ? !this.draft : !this.S;
      safeSend(ws, {
        type: 'state',
        serverNow: Date.now(),
        events: E.filterEventsForSide(events, att.side),
        waiting,
        mode: this.mode,
        targetWins: this.targetWins,
        noTimer: this.noTimer,
        isV4Preview: this.isV4Preview,
        opponentOnline: online[opp] > 0,
        opponentName: this.seats[opp] ? this.seats[opp]!.name : null,
        rematch: { me: this.rematch[att.side], opp: this.rematch[opp] },
        draftView: this.draft ? D.buildDraftView(this.draft, att.side) : null,
        view: this.S ? E.view(this.S, att.side) : null,
        ...(this.S?.winner && this.lastCompletedReplay ? { replay: this.lastCompletedReplay } : {}),
      });
    }
  }

  handleMessage(ws: WebSocket, raw: string) {
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    const att = this.sockets.get(ws);
    if (!att || !m) return;
    if (m.type === 'ping') return safeSend(ws, { type: 'pong' });

    const now = Date.now();

    // Draft-specific protocol messages
    if (m.type === 'draft_pick_package') {
      if (!this.draft) return safeSend(ws, { type: 'error', msg: 'Draft not started.' });
      D.tickDraft(this.draft, now, GRACE_MS);
      const res = D.pickDraftPackage(this.draft, att.side, String(m.packageId || ''), now);
      if (!res.ok) return safeSend(ws, { type: 'error', msg: res.error || 'Could not choose package.' });
      this.touchCleanup();
      this.scheduleAlarm();
      return this.broadcast();
    }

    if (m.type === 'draft_pick_card') {
      if (!this.draft) return safeSend(ws, { type: 'error', msg: 'Draft not started.' });
      const tickRes = D.tickDraft(this.draft, now, GRACE_MS);
      if (tickRes.bothReady && (this.draft.stage === 'initial_draft' || this.draft.stage === 'upgrade')) {
        this.startDraftMatch();
        this.touchCleanup();
        return this.broadcast();
      }
      const res = D.pickDraftCard(this.draft, att.side, String(m.cardKey || ''), now);
      if (!res.ok) return safeSend(ws, { type: 'error', msg: res.error || 'Could not pick card.' });
      if (res.bothReady) {
        this.startDraftMatch();
      }
      this.touchCleanup();
      this.scheduleAlarm();
      return this.broadcast();
    }

    if (m.type === 'draft_confirm_cuts') {
      if (!this.draft) return safeSend(ws, { type: 'error', msg: 'Draft not started.' });
      const tickRes = D.tickDraft(this.draft, now, GRACE_MS);
      if (tickRes.bothReady && this.draft.stage === 'upgrade') {
        this.startDraftMatch();
        this.touchCleanup();
        return this.broadcast();
      }
      const rawCuts = Array.isArray(m.cutKeys) ? m.cutKeys : Array.isArray(m.cuts) ? m.cuts : [];
      const cutKeys = rawCuts.map(String);
      const res = D.confirmDraftCuts(this.draft, att.side, cutKeys);
      if (!res.ok) return safeSend(ws, { type: 'error', msg: res.error || 'Could not confirm cuts.' });
      if (res.bothReady) {
        this.startDraftMatch();
      }
      this.touchCleanup();
      this.scheduleAlarm();
      return this.broadcast();
    }

    if (m.type === 'leave') {
      this.sockets.delete(ws);
      if (!this.isSideOnline(att.side)) {
        this.rematch[att.side] = false;
      }
      this.broadcast(ws);
      return;
    }

    if (m.type === 'draft_next_phase') {
      if (!this.draft || this.draft.stage !== 'post_game') return;
      const tickRes = D.tickDraft(this.draft, now, GRACE_MS);
      if (tickRes.enteredUpgrade) {
        this.S = null;
        if (this.botSide) D.runBotDraftForSide(this.draft, this.botSide, now);
        this.touchCleanup();
        this.scheduleAlarm();
        return this.broadcast();
      }
      this.draft.nextGameReady[att.side] = true;
      if (this.botSide) this.draft.nextGameReady[this.botSide] = true;
      if (this.draft.nextGameReady.B && this.draft.nextGameReady.P) {
        this.S = null;
        D.beginUpgradePhase(this.draft, now);
        if (this.botSide) {
          D.runBotDraftForSide(this.draft, this.botSide, now);
        }
      }
      this.touchCleanup();
      this.scheduleAlarm();
      return this.broadcast();
    }

    if (m.type === 'draft_forfeit') {
      if (!this.draft || this.draft.stage === 'series_over') return;
      this.S = null;
      D.forfeitDraft(this.draft, att.side);
      this.touchCleanup();
      this.scheduleAlarm();
      return this.broadcast();
    }

    if (m.type === 'rematch') {
      const opp = E.other(att.side);
      const bothOnline = this.isSideOnline('B') && this.isSideOnline('P');
      if (!bothOnline) {
        this.rematch[opp] = false;
        this.rematch[att.side] = false;
        this.broadcast();
        return safeSend(ws, { type: 'error', msg: 'Opponent has left the room.' });
      }
      if (this.mode === 'draft') {
        if (!this.draft || this.draft.stage !== 'series_over') return;
        this.rematch[att.side] = true;
        if (this.botSide) this.rematch[this.botSide] = true;
        if (this.rematch.B && this.rematch.P && this.isSideOnline('B') && this.isSideOnline('P')) {
          this.startDraftRun();
        }
        this.touchCleanup();
        return this.broadcast();
      }
      if (!this.S || this.S.phase !== 'over') return;
      this.rematch[att.side] = true;
      if (this.botSide) this.rematch[this.botSide] = true;
      if (this.rematch.B && this.rematch.P && this.isSideOnline('B') && this.isSideOnline('P')) {
        this.startGame();
      }
      this.touchCleanup();
      return this.broadcast();
    }

    if (m.type === 'pause') {
      if (!this.botSide) return;
      this.botPaused = !!m.paused;
      if (this.botPaused) {
        if (this.botHandle) clearTimeout(this.botHandle);
        this.botHandle = null;
      } else {
        this.scheduleBot();
      }
      return;
    }

    if (m.type === 'animSpeed') {
      if (!this.botSide) return;
      const spd = Number(m.speed);
      if (Number.isFinite(spd) && spd >= 0.5 && spd <= 4) {
        this.botAnimSpeed = spd;
      }
      return;
    }

    if (typeof m.type !== 'string' || !ACTIONS.has(m.type)) return;
    if (!this.S) return safeSend(ws, { type: 'error', msg: 'Waiting for an opponent.' });

    const action: E.ActionInput = {
      type: m.type as E.ActionInput['type'],
      uid: m.uid != null ? Number(m.uid) : undefined,
      lane: m.lane != null ? Number(m.lane) : undefined,
      slot: m.slot != null ? Number(m.slot) : undefined,
      target: typeof m.target === 'string' ? m.target.slice(0, 20) : undefined,
      key: typeof m.key === 'string' ? m.key.slice(0, 20) : undefined,
      uids: Array.isArray(m.uids) ? m.uids.slice(0, 4).map(Number) : undefined,
      enter: !!m.enter,
      swap: m.swap != null ? Number(m.swap) : undefined,
      done: !!m.done,
    };

    const draft = structuredClone(this.S);
    let res: { ok: boolean; error?: string };
    let timedOut = false;
    try {
      timedOut = this.runTimeouts(draft, now);
      res = recordTracedAct(this.replayRecorder, draft, att.side, action, now);
    } catch (e) {
      res = { ok: false, error: 'Server error: ' + (e instanceof Error ? e.message : String(e)) };
    }
    if (!res.ok) {
      if (timedOut) {
        const events = E.takeEvents(draft);
        this.S = draft;
        this.syncMatchOutcome();
        this.scheduleAlarm();
        this.broadcast(undefined, events);
      }
      return safeSend(ws, { type: 'error', msg: res.error || 'Action rejected.' });
    }
    const events = E.takeEvents(draft);
    this.S = draft;
    this.syncMatchOutcome();
    this.touchCleanup();
    this.scheduleAlarm();
    this.broadcast(undefined, events);
    this.scheduleBot();
  }

  onAlarm() {
    const now = Date.now();
    let progressed = false;
    if (
      this.draft &&
      (this.draft.stage === 'initial_draft' ||
        this.draft.stage === 'upgrade' ||
        this.draft.stage === 'post_game')
    ) {
      const tickRes = D.tickDraft(this.draft, now, GRACE_MS);
      if (tickRes.enteredUpgrade) {
        progressed = true;
        this.S = null;
        if (this.botSide) D.runBotDraftForSide(this.draft, this.botSide, now);
        this.broadcast();
      } else if (tickRes.bothReady) {
        progressed = true;
        this.startDraftMatch();
        this.broadcast();
      } else if (tickRes.changed) {
        progressed = true;
        this.broadcast();
      }
    }
    if (this.S && !this.S.winner) {
      const draft = structuredClone(this.S);
      let changed = false;
      try {
        changed = this.runTimeouts(draft, now);
      } catch {
        /* keep previous state */
      }
      if (changed) {
        progressed = true;
        const events = E.takeEvents(draft);
        this.S = draft;
        this.syncMatchOutcome(now);
        this.broadcast(undefined, events);
        this.scheduleBot();
      }
    }
    this.scheduleAlarm(!progressed, now);
  }
}

const rooms = new Map<string, GameRoom>();

function getOrCreateRoom(code: string): GameRoom {
  const upper = code.toUpperCase();
  let room = rooms.get(upper);
  if (!room) {
    room = new GameRoom(upper);
    rooms.set(upper, room);
  }
  return room;
}

// ------------------------------------------------------------------ Express + HTTP + WS
async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  app.get('/api/new-room', (req, res) => {
    const code = roomCode();
    const rawMode = typeof req.query.mode === 'string' ? req.query.mode : null;
    const rawTargetWins = typeof req.query.targetWins === 'string' ? req.query.targetWins : null;
    const rawNoTimer = typeof req.query.noTimer === 'string' ? req.query.noTimer : null;
    const rawPreview =
      typeof req.query.preview === 'string'
        ? req.query.preview
        : typeof req.query.isV4Preview === 'string'
          ? req.query.isV4Preview
          : null;
    if (rawMode !== null || rawTargetWins !== null || rawNoTimer !== null || rawPreview !== null) {
      const room = getOrCreateRoom(code);
      room.mode = parseMode(rawMode);
      room.targetWins = parseTargetWins(rawTargetWins);
      room.noTimer = rawNoTimer === '1' || rawNoTimer === 'true';
      room.isV4Preview = parseIsV4Preview(rawPreview);
      room.modeLocked = true;
    }
    res.json({ code });
  });

  app.get('/api/cards', (req, res) => {
    const rawPreview =
      typeof req.query.preview === 'string'
        ? req.query.preview
        : typeof req.query.isV4Preview === 'string'
          ? req.query.isV4Preview
          : null;
    const isV4 = parseIsV4Preview(rawPreview);
    res.json({ cards: getActivePublicCards(isV4), decks: DECKS, isV4Preview: isV4 });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const localReplayStore = new Map<
    string,
    { id: string; createdAt: string; gameVersion: string; payload: string }
  >();
  const MAX_LOCAL_REPLAYS = 200;

  app.post('/api/replays', express.json({ limit: REPLAY_MAX_BODY_BYTES }), async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
    if (!body) {
      res.status(400).json({ ok: false, error: 'Invalid JSON body.' });
      return;
    }
    const checked = validateReplayStoragePayload(body.payload);
    if (!checked.ok) {
      res.status(400).json({ ok: false, error: checked.error });
      return;
    }
    const gameVersion = sanitizeReplayGameVersion(body.gameVersion);
    const id = await computeReplayId(checked.payload);
    const existing = localReplayStore.get(id);
    if (existing) {
      res.json({ ok: true, id, gameVersion: existing.gameVersion, deduplicated: true });
      return;
    }
    if (localReplayStore.size >= MAX_LOCAL_REPLAYS) {
      const oldestKey = localReplayStore.keys().next().value;
      if (oldestKey) localReplayStore.delete(oldestKey);
    }
    localReplayStore.set(id, {
      id,
      createdAt: new Date().toISOString(),
      gameVersion,
      payload: checked.payload,
    });
    res.json({ ok: true, id, gameVersion, deduplicated: false });
  });

  app.get('/api/replays/:id', (req, res) => {
    const id = String(req.params.id || '').trim().toLowerCase();
    if (!isShortReplayId(id)) {
      res.status(400).json({ ok: false, error: 'Invalid replay ID.' });
      return;
    }
    const row = localReplayStore.get(id);
    if (!row) {
      res.status(404).json({ ok: false, error: 'Replay not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.json({
      ok: true,
      id: row.id,
      createdAt: row.createdAt,
      gameVersion: row.gameVersion,
      payload: row.payload,
    });
  });

  app.use((err: { type?: string; status?: number }, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.path === '/api/replays' && (err?.type === 'entity.too.large' || err?.status === 413)) {
      res.status(413).json({ ok: false, error: 'Replay payload is too large.' });
      return;
    }
    if (req.path === '/api/replays' && (err?.type === 'entity.parse.failed' || err?.status === 400)) {
      res.status(400).json({ ok: false, error: 'Invalid JSON body.' });
      return;
    }
    next(err);
  });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/ws/queue') {
      wss.handleUpgrade(request, socket, head, (ws) => handleQueueConnection(ws));
      return;
    }
    const m = reqUrl.pathname.match(/^\/ws\/game\/([A-Za-z0-9]{3,12})$/);
    if (m) {
      const room = getOrCreateRoom(m[1]);
      wss.handleUpgrade(request, socket, head, (ws) => room.handleConnect(ws, reqUrl));
      return;
    }
    // Let other upgrade requests fail cleanly (HMR is disabled in AI Studio)
    socket.destroy();
  });

  if (process.env.NODE_ENV !== 'production') {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const viteReady = createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ...(disableHmr ? { hmr: false, watch: null } : {}),
      },
      appType: 'spa',
    });
    viteReady.catch((err) => {
      console.error('Failed to initialize Vite middleware:', err);
      process.exit(1);
    });
    app.use((req, res, next) => {
      viteReady.then((vite) => vite.middlewares(req, res, next)).catch(next);
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AB&BP Online server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
