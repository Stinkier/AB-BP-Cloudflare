// AB&BP Online: Cloudflare Worker + Durable Objects (Lobby & Game).
// Bundled from src/game/* by Wrangler so `npx wrangler deploy`
// always deploys the exact same 591-card rules engine, Draft engine, Singleton & custom deck support as the web app.
import { DurableObject } from 'cloudflare:workers';
import * as E from '../../src/game/engine';
import * as D from '../../src/game/draft';
import { computeNextAlarm } from '../../src/game/alarmScheduler';
import { type Side } from '../../src/game/cards';
import { getActivePublicCards } from '../../src/data/v4PreviewOverrides';
import {
  getRoomPreviewMismatchError,
  parseIsV4Preview,
  sameRuleset,
} from '../../src/utils/previewIsolation';
import { DECKS } from '../../src/game/decks';
import { decodeDeckCode, validateDeckList } from '../../src/game/deckUtils';
import { chooseBotAction } from '../../src/game/bot';
import {
  createReplayRecorder,
  finalizeReplay,
  recordTracedAct,
  recordTracedTick,
} from '../../src/replay/replayRecorder';
import {
  REPLAY_MAX_BODY_BYTES,
  computeReplayId,
  isShortReplayId,
  sanitizeReplayGameVersion,
  validateReplayStoragePayload,
} from '../../src/replay/replaySerialization';
import type { ReplayData, ReplayRecorderState } from '../../src/replay/replayTypes';

type RoomMode = 'standard' | 'singleton' | 'draft';

const parseMode = (v: unknown): RoomMode =>
  v === 'draft' ? 'draft' : v === 'singleton' ? 'singleton' : 'standard';
const parseTargetWins = (v: unknown): D.DraftTargetWins => D.parseDraftTargetWins(v, 3);

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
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
const send = (ws: WebSocket, obj: unknown) => {
  try {
    ws.send(JSON.stringify(obj));
  } catch {
    /* socket already closed */
  }
};
const safeClose = (ws: WebSocket, code = 1000, reason = '') => {
  try {
    ws.close(code === 1005 || code === 1006 ? 1000 : code, reason);
  } catch {
    /* ignore */
  }
};
const upgradeNeeded = (request: Request) => request.headers.get('Upgrade') !== 'websocket';

function enablePingAutoResponse(ctx: DurableObjectState) {
  try {
    const PairCtor = (
      globalThis as unknown as {
        WebSocketRequestResponsePair?: new (req: string, res: string) => unknown;
      }
    ).WebSocketRequestResponsePair;
    const setAuto = (
      ctx as unknown as { setWebSocketAutoResponse?: (pair: unknown) => void }
    ).setWebSocketAutoResponse;
    if (typeof PairCtor === 'function' && typeof setAuto === 'function') {
      setAuto.call(ctx, new PairCtor('{"type":"ping"}', '{"type":"pong"}'));
    }
  } catch {
    /* optional hibernation optimization */
  }
}

interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  run(): Promise<{ meta?: { changes?: number } }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

interface StoredReplayRow {
  id: string;
  created_at: string;
  game_version: string;
  replay_data: string;
}

interface WorkerEnv {
  LOBBY: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(request: Request): Promise<Response> };
  };
  GAME: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(request: Request): Promise<Response> };
  };
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  REPLAYS_DB?: D1DatabaseLike;
  TIMER_SCALE?: string;
}

const DAILY_LIMIT_MSG = 'Daily server request limit reached — resets at Midnight UTC.';
let doLimitHitUntil = 0;

function isDailyLimitError(err: unknown): boolean {
  const msg = String(err instanceof Error ? err.message : err || '');
  return /\b1027\b|free tier|daily.*limit|limit.*exceeded|quota|too many requests/i.test(msg);
}

function dailyLimitResponse(): Response {
  return Response.json({ ok: false, error: 'DAILY_LIMIT', msg: DAILY_LIMIT_MSG }, { status: 429 });
}

async function readBoundedRequestText(request: Request, maxBytes: number): Promise<string | null> {
  const rawLen = request.headers.get('content-length');
  if (rawLen !== null) {
    const parsedLen = Number(rawLen);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return null;
    }
  }
  if (!request.body) {
    return '';
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return null;
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/ws/queue') {
      try {
        const res = await env.LOBBY.get(env.LOBBY.idFromName('main')).fetch(request);
        if (res.status === 429) {
          doLimitHitUntil = Date.now() + 60_000;
          return dailyLimitResponse();
        }
        return res;
      } catch (err) {
        if (isDailyLimitError(err)) {
          doLimitHitUntil = Date.now() + 60_000;
          return dailyLimitResponse();
        }
        throw err;
      }
    }
    const m = url.pathname.match(/^\/ws\/game\/([A-Za-z0-9]{3,12})$/);
    if (m) {
      try {
        const res = await env.GAME.get(env.GAME.idFromName(m[1].toUpperCase())).fetch(request);
        if (res.status === 429) {
          doLimitHitUntil = Date.now() + 60_000;
          return dailyLimitResponse();
        }
        return res;
      } catch (err) {
        if (isDailyLimitError(err)) {
          doLimitHitUntil = Date.now() + 60_000;
          return dailyLimitResponse();
        }
        throw err;
      }
    }
    if (url.pathname === '/api/new-room') {
      if (Date.now() < doLimitHitUntil) return dailyLimitResponse();
      return Response.json({ code: roomCode() });
    }
    if (url.pathname === '/api/cards') {
      const isV4 = parseIsV4Preview(url.searchParams.get('preview') ?? url.searchParams.get('isV4Preview'));
      return Response.json({ cards: getActivePublicCards(isV4), decks: DECKS, isV4Preview: isV4 });
    }
    if (url.pathname === '/api/health') {
      if (Date.now() < doLimitHitUntil) return dailyLimitResponse();
      return Response.json({ ok: true });
    }
    if (url.pathname === '/api/replays' && request.method === 'POST') {
      if (Date.now() < doLimitHitUntil) return dailyLimitResponse();
      if (!env.REPLAYS_DB) {
        return Response.json(
          { ok: false, error: 'Replay database is not configured yet.' },
          { status: 503 }
        );
      }
      const rawBody = await readBoundedRequestText(request, REPLAY_MAX_BODY_BYTES);
      if (rawBody === null) {
        return Response.json({ ok: false, error: 'Replay payload is too large.' }, { status: 413 });
      }
      let parsed: Record<string, unknown>;
      try {
        const obj = JSON.parse(rawBody);
        if (!obj || typeof obj !== 'object') throw new Error('bad body');
        parsed = obj as Record<string, unknown>;
      } catch {
        return Response.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
      }
      const checked = validateReplayStoragePayload(parsed.payload);
      if (!checked.ok) {
        return Response.json({ ok: false, error: checked.error }, { status: 400 });
      }
      const gameVersion = sanitizeReplayGameVersion(parsed.gameVersion);
      const id = await computeReplayId(checked.payload);
      const createdAt = new Date().toISOString();
      try {
        const result = await env.REPLAYS_DB.prepare(
          'INSERT OR IGNORE INTO replays (id, created_at, game_version, replay_data) VALUES (?, ?, ?, ?)'
        )
          .bind(id, createdAt, gameVersion, checked.payload)
          .run();
        const deduplicated = result.meta?.changes === 0;
        return Response.json({ ok: true, id, gameVersion, deduplicated }, { status: 200 });
      } catch (err) {
        if (isDailyLimitError(err)) {
          doLimitHitUntil = Date.now() + 60_000;
          return dailyLimitResponse();
        }
        return Response.json({ ok: false, error: 'Failed to store replay.' }, { status: 500 });
      }
    }
    const replayMatch = url.pathname.match(/^\/api\/replays\/([^/]+)$/);
    if (replayMatch && request.method === 'GET') {
      if (Date.now() < doLimitHitUntil) return dailyLimitResponse();
      if (!env.REPLAYS_DB) {
        return Response.json(
          { ok: false, error: 'Replay database is not configured yet.' },
          { status: 503 }
        );
      }
      let id = '';
      try {
        id = decodeURIComponent(replayMatch[1]).trim().toLowerCase();
      } catch {
        return Response.json({ ok: false, error: 'Invalid replay ID.' }, { status: 400 });
      }
      if (!isShortReplayId(id)) {
        return Response.json({ ok: false, error: 'Invalid replay ID.' }, { status: 400 });
      }
      try {
        const row = await env.REPLAYS_DB.prepare(
          'SELECT id, created_at, game_version, replay_data FROM replays WHERE id = ?'
        )
          .bind(id)
          .first<StoredReplayRow>();
        if (!row) {
          return Response.json({ ok: false, error: 'Replay not found.' }, { status: 404 });
        }
        return Response.json(
          {
            ok: true,
            id: row.id,
            createdAt: row.created_at,
            gameVersion: row.game_version,
            payload: row.replay_data,
          },
          {
            headers: {
              'Cache-Control': 'public, max-age=31536000, immutable',
            },
          }
        );
      } catch (err) {
        if (isDailyLimitError(err)) {
          doLimitHitUntil = Date.now() + 60_000;
          return dailyLimitResponse();
        }
        return Response.json({ ok: false, error: 'Failed to load replay.' }, { status: 500 });
      }
    }

    let assetRes = await env.ASSETS.fetch(request);
    if (
      assetRes.status === 404 &&
      request.method === 'GET' &&
      !url.pathname.split('/').pop()?.includes('.')
    ) {
      assetRes = await env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
    }
    if ((assetRes.headers.get('content-type') || '').includes('text/html')) {
      const headers = new Headers(assetRes.headers);
      headers.set('Cache-Control', 'no-cache');
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    return assetRes;
  },
};

// ============================================================================ Lobby (matchmaking)
interface QueueAttachment {
  pid: string;
  name: string;
  side: Side | 'any';
  mode: RoomMode;
  targetWins: D.DraftTargetWins;
  isV4Preview: boolean;
  t: number;
}

const sameFormat = (a: QueueAttachment, b: QueueAttachment) =>
  sameRuleset(a, b) && a.mode === b.mode && (a.mode !== 'draft' || a.targetWins === b.targetWins);

const compatible = (a: QueueAttachment, b: QueueAttachment) =>
  sameFormat(a, b) && !(a.side !== 'any' && a.side === b.side);

function assignSides(me: QueueAttachment, otherEntry: QueueAttachment): [Side, Side] {
  if (me.side === 'B') return ['B', 'P'];
  if (me.side === 'P') return ['P', 'B'];
  if (otherEntry.side === 'B') return ['P', 'B'];
  if (otherEntry.side === 'P') return ['B', 'P'];
  return Math.random() < 0.5 ? ['B', 'P'] : ['P', 'B'];
}

export class Lobby extends DurableObject {
  constructor(ctx: DurableObjectState, env: WorkerEnv) {
    super(ctx, env);
    enablePingAutoResponse(ctx);
  }

  async fetch(request: Request): Promise<Response> {
    if (upgradeNeeded(request)) return new Response('Expected a WebSocket', { status: 426 });
    const pair = new (globalThis as unknown as { WebSocketPair: new () => { 0: WebSocket; 1: WebSocket } }).WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client } as ResponseInit);
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (m.type === 'ping') return send(ws, { type: 'pong' });
    if (m.type === 'cancel') return safeClose(ws, 1000, 'cancelled');
    if (m.type !== 'join') return;

    const me: QueueAttachment = {
      pid: cleanPid(m.pid),
      name: cleanName(m.name),
      side: m.side === 'B' || m.side === 'P' ? m.side : 'any',
      mode: parseMode(m.mode),
      targetWins: parseTargetWins(m.targetWins),
      isV4Preview: parseIsV4Preview(m.isV4Preview),
      t: Date.now(),
    };
    if (!me.pid) return;

    for (const w of this.ctx.getWebSockets()) {
      if (w === ws) continue;
      const a = w.deserializeAttachment() as QueueAttachment | null;
      if (a && a.pid === me.pid) safeClose(w, 1000, 'replaced');
    }
    ws.serializeAttachment(me);

    const waiting = this.ctx
      .getWebSockets()
      .filter((w: WebSocket) => w !== ws)
      .map((w: WebSocket) => ({ w, a: w.deserializeAttachment() as QueueAttachment | null }))
      .filter(
        (x: { w: WebSocket; a: QueueAttachment | null }): x is { w: WebSocket; a: QueueAttachment } =>
          Boolean(x.a && x.a.pid && sameFormat(me, x.a))
      )
      .sort((x: { a: QueueAttachment }, y: { a: QueueAttachment }) => x.a.t - y.a.t);

    const hit = waiting.find((x: { a: QueueAttachment }) => compatible(me, x.a));
    if (!hit) {
      return send(ws, {
        type: 'queued',
        waiting: waiting.length + 1,
        others: waiting.map((x: { a: QueueAttachment }) => x.a.side),
      });
    }

    const [mine, theirs] = assignSides(me, hit.a);
    const code = roomCode();
    send(ws, {
      type: 'matched',
      code,
      side: mine,
      mode: me.mode,
      targetWins: me.targetWins,
      isV4Preview: me.isV4Preview,
    });
    send(hit.w, {
      type: 'matched',
      code,
      side: theirs,
      mode: me.mode,
      targetWins: me.targetWins,
      isV4Preview: me.isV4Preview,
    });
    safeClose(ws, 1000, 'matched');
    safeClose(hit.w, 1000, 'matched');
  }

  async webSocketClose(ws: WebSocket, code: number) {
    safeClose(ws, code);
  }
  async webSocketError(ws: WebSocket) {
    safeClose(ws, 1011);
  }
}

// ============================================================================ Game (one room per match)
const CLEANUP_MS = 6 * 60 * 60 * 1000;
const GRACE_MS = 400;
const ACTIONS = new Set(['play', 'pass', 'choose', 'cancelPlay', 'concede', 'mulligan', 'react', 'useSigil']);

interface SeatMeta {
  pid: string;
  name: string;
  isBot?: boolean;
  deck?: [string, number][];
}

interface GameMeta {
  mode: RoomMode;
  targetWins: D.DraftTargetWins;
  noTimer: boolean;
  isV4Preview?: boolean;
  modeLocked: boolean;
  seats: Record<Side, SeatMeta | null>;
  rematch: Record<Side, boolean>;
  botSide: Side | null;
  botMoveAt: number;
  botPaused?: boolean;
  botAnimSpeed?: number;
  cleanupAt: number;
  stuckAlarmCount?: number;
}

interface GameAttachment {
  side: Side;
  pid: string;
}

function defaultMeta(): GameMeta {
  return {
    mode: 'standard',
    targetWins: 3,
    noTimer: false,
    isV4Preview: false,
    modeLocked: false,
    seats: { B: null, P: null },
    rematch: { B: false, P: false },
    botSide: null,
    botMoveAt: 0,
    botPaused: false,
    botAnimSpeed: 1,
    cleanupAt: 0,
    stuckAlarmCount: 0,
  };
}

export class Game extends DurableObject {
  meta: GameMeta;
  S: E.GameState | null;
  draft: D.DraftRunState | null;
  replayRecorder: ReplayRecorderState | null;
  lastCompletedReplay: ReplayData | null;

  constructor(ctx: DurableObjectState, env: WorkerEnv) {
    super(ctx, env);
    enablePingAutoResponse(ctx);
    this.meta = defaultMeta();
    this.S = null;
    this.draft = null;
    this.replayRecorder = null;
    this.lastCompletedReplay = null;
    ctx.blockConcurrencyWhile(async () => {
      const savedMeta = (await ctx.storage.get('meta')) as Partial<GameMeta> | undefined;
      if (savedMeta) this.meta = { ...defaultMeta(), ...savedMeta };
      this.S = ((await ctx.storage.get('S')) as E.GameState | undefined) || null;
      this.draft = ((await ctx.storage.get('draft')) as D.DraftRunState | undefined) || null;
      this.replayRecorder =
        ((await ctx.storage.get('replayRecorder')) as ReplayRecorderState | undefined) || null;
      if (this.S?.winner && this.replayRecorder) {
        this.lastCompletedReplay = finalizeReplay(this.replayRecorder, this.S);
      }
    });
  }

  isSideOnline(side: Side, except?: WebSocket): boolean {
    if (this.meta.botSide === side) return true;
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except || ws.readyState !== 1) continue;
      const a = ws.deserializeAttachment() as GameAttachment | null;
      if (a && a.side === side) return true;
    }
    return false;
  }

  botDelay(): number {
    const base = !this.S
      ? 800
      : this.S.phase === 'mulligan'
        ? 950
        : this.S.pending
          ? 650
          : this.S.phase === 'reactEntry'
            ? 750
            : 900;
    return Math.max(250, Math.round(base / (this.meta.botAnimSpeed || 1)));
  }

  planBotMove(now = Date.now()) {
    if (!this.meta.botSide || this.meta.botPaused || !this.S || this.S.winner) {
      this.meta.botMoveAt = 0;
      return;
    }
    try {
      const botDeckList = this.S.players[this.meta.botSide].deckList;
      const action = chooseBotAction(
        E.view(this.S, this.meta.botSide),
        botDeckList ? { deckList: botDeckList } : undefined
      );
      this.meta.botMoveAt = action ? now + this.botDelay() : 0;
    } catch {
      this.meta.botMoveAt = 0;
    }
  }

  syncMatchOutcome(now = Date.now()) {
    if (this.draft && this.draft.stage === 'playing' && this.S?.winner) {
      D.recordDraftMatchResult(this.draft, this.S.winner, now);
    }
    if (this.S?.winner && this.replayRecorder && !this.lastCompletedReplay) {
      this.lastCompletedReplay = finalizeReplay(this.replayRecorder, this.S);
    }
  }

  async expireRoom() {
    for (const ws of this.ctx.getWebSockets()) safeClose(ws, 1000, 'room expired');
    try {
      await this.ctx.storage.deleteAlarm();
    } catch {
      /* ignore */
    }
    await this.ctx.storage.deleteAll();
    this.S = null;
    this.draft = null;
    this.replayRecorder = null;
    this.lastCompletedReplay = null;
    this.meta = defaultMeta();
  }

  async save() {
    const now = Date.now();
    this.meta.cleanupAt = now + CLEANUP_MS;
    this.meta.stuckAlarmCount = 0;
    this.planBotMove(now);
    await this.ctx.storage.put({
      meta: this.meta,
      S: this.S,
      draft: this.draft,
      replayRecorder: this.replayRecorder,
    });
    await this.scheduleAlarm(false, now);
  }

  async scheduleAlarm(fromAlarm = false, now = Date.now()) {
    const gameDl = this.S && !this.S.winner ? E.nextDeadline(this.S) : null;
    const draftDl = D.nextDraftDeadline(this.draft);
    const botAt =
      this.meta.botSide && !this.meta.botPaused && this.S && !this.S.winner && this.meta.botMoveAt > 0
        ? this.meta.botMoveAt
        : null;

    const plan = computeNextAlarm({
      now,
      cleanupAt: this.meta.cleanupAt || null,
      gameDeadlineAt: gameDl != null ? gameDl + GRACE_MS : null,
      draftDeadlineAt: draftDl != null ? draftDl + GRACE_MS : null,
      botMoveAt: botAt,
      fromAlarm,
      stuckCount: this.meta.stuckAlarmCount || 0,
    });

    if (plan.nextStuckCount !== (this.meta.stuckAlarmCount || 0)) {
      this.meta.stuckAlarmCount = plan.nextStuckCount;
      await this.ctx.storage.put('meta', this.meta);
      if (plan.droppedStuckSubDeadlines) {
        console.error('[Game DO] Dropped stuck alarm sub-deadlines after repeated no-op wakes');
      }
    }

    if (plan.nextAlarmAt == null) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    await this.ctx.storage.setAlarm(plan.nextAlarmAt);
  }

  runTimeouts(draft: E.GameState, now: number): boolean {
    let changed = false;
    let n = 0;
    while (n++ < 25 && recordTracedTick(this.replayRecorder, draft, now, GRACE_MS)) changed = true;
    return changed;
  }

  startDraftRun() {
    const seats = this.meta.seats;
    if (!seats.B || !seats.P) return;
    const now = Date.now();
    const noTimer = !!this.meta.botSide || this.meta.noTimer;
    this.S = null;
    this.replayRecorder = null;
    this.lastCompletedReplay = null;
    this.meta.rematch = { B: false, P: false };
    this.draft = D.newDraftRun({
      targetWins: this.meta.targetWins,
      now,
      noTimer,
      autoContinuePostGame: !noTimer,
      timeScale: Number((this.env as WorkerEnv).TIMER_SCALE) || 1,
      isV4Preview: Boolean(this.meta.isV4Preview),
    });
    if (this.meta.botSide) {
      D.runBotDraftForSide(this.draft, this.meta.botSide, now);
    }
  }

  startDraftMatch() {
    const seats = this.meta.seats;
    if (!this.draft || !seats.B || !seats.P) return;
    const now = Date.now();
    D.markMatchStarted(this.draft);
    this.S = E.newGame({
      deckB: D.toDeckList(this.draft.players.B.deck),
      deckP: D.toDeckList(this.draft.players.P.deck),
      nameB: seats.B.name || 'Birds',
      nameP: seats.P.name || 'Pigs',
      now,
      timeScale: Number((this.env as WorkerEnv).TIMER_SCALE) || 1,
      noTimer: !!this.meta.botSide || this.meta.noTimer,
      isV4Preview: Boolean(this.meta.isV4Preview),
    });
    this.lastCompletedReplay = null;
    this.replayRecorder = createReplayRecorder(this.S, {
      format: 'draft',
      vsBot: !!this.meta.botSide,
      isV4Preview: Boolean(this.meta.isV4Preview),
      now,
    });
    this.meta.rematch = { B: false, P: false };
    this.meta.botPaused = false;
  }

  startGame() {
    const seats = this.meta.seats;
    if (!seats.B || !seats.P) return;
    const now = Date.now();
    this.S = E.newGame({
      deckB: seats.B.deck || DECKS.B.list,
      deckP: seats.P.deck || DECKS.P.list,
      nameB: seats.B.name || 'Birds',
      nameP: seats.P.name || 'Pigs',
      now,
      timeScale: Number((this.env as WorkerEnv).TIMER_SCALE) || 1,
      noTimer: !!this.meta.botSide || this.meta.noTimer,
      isV4Preview: Boolean(this.meta.isV4Preview),
    });
    this.lastCompletedReplay = null;
    this.replayRecorder = createReplayRecorder(this.S, {
      format: this.meta.mode === 'singleton' ? 'singleton' : 'standard',
      vsBot: !!this.meta.botSide,
      isV4Preview: Boolean(this.meta.isV4Preview),
      now,
    });
    this.meta.rematch = { B: false, P: false };
    this.meta.botPaused = false;
  }

  async fetch(request: Request): Promise<Response> {
    if (upgradeNeeded(request)) return new Response('Expected a WebSocket', { status: 426 });
    const url = new URL(request.url);
    const pid = cleanPid(url.searchParams.get('pid'));
    if (!pid) return new Response('Missing player id', { status: 400 });
    const name = cleanName(url.searchParams.get('name'));
    const want = url.searchParams.get('side');
    const withBot = url.searchParams.get('bot') === '1';
    const rawMode = url.searchParams.get('mode');
    const rawTargetWins = url.searchParams.get('targetWins');
    const rawNoTimer = url.searchParams.get('noTimer');
    const rawDeckCode = url.searchParams.get('deck');
    const rawDeckB = url.searchParams.get('deckB');
    const rawDeckP = url.searchParams.get('deckP');
    const rawSdeckCode = url.searchParams.get('sdeck');
    const rawSdeckB = url.searchParams.get('sdeckB');
    const rawSdeckP = url.searchParams.get('sdeckP');
    const code = (url.pathname.split('/').pop() || '').toUpperCase();

    const pair = new (globalThis as unknown as { WebSocketPair: new () => { 0: WebSocket; 1: WebSocket } }).WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);

    const rawPreview = parseIsV4Preview(
      url.searchParams.get('preview') ?? url.searchParams.get('isV4Preview')
    );

    if (!this.meta.modeLocked) {
      this.meta.mode = parseMode(rawMode);
      this.meta.targetWins = parseTargetWins(rawTargetWins);
      this.meta.noTimer = rawNoTimer === '1' || rawNoTimer === 'true';
      this.meta.isV4Preview = rawPreview;
      this.meta.modeLocked = true;
    } else {
      const mismatchErr = getRoomPreviewMismatchError(Boolean(this.meta.isV4Preview), rawPreview);
      if (mismatchErr) {
        send(server, {
          type: 'error',
          fatal: true,
          code: 'preview_mismatch',
          msg: mismatchErr,
        });
        safeClose(server, 1008, 'preview mismatch');
        return new Response(null, { status: 101, webSocket: client } as ResponseInit);
      }
    }

    let seat: Side | null =
      (['B', 'P'] as Side[]).find((s) => this.meta.seats[s] && this.meta.seats[s]!.pid === pid) || null;
    if (!seat) {
      const free = (['B', 'P'] as Side[]).filter((s) => !this.meta.seats[s]);
      if (!free.length) {
        send(server, { type: 'error', fatal: true, msg: 'This room is full.' });
        safeClose(server, 1008, 'full');
        return new Response(null, { status: 101, webSocket: client } as ResponseInit);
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
      const roomIsV4 = Boolean(this.meta.isV4Preview);
      const roomCards = getActivePublicCards(roomIsV4);
      if (this.meta.mode === 'standard') {
        const seatDeckCode = (seat === 'B' ? rawDeckB : rawDeckP) || rawDeckCode;
        if (seatDeckCode) {
          const decoded = decodeDeckCode(seatDeckCode);
          if (decoded.ok && decoded.deck && decoded.deck.side === seat) {
            const check = validateDeckList(seat, decoded.deck.list, roomCards, 'normal', { isV4Preview: roomIsV4 });
            if (check.valid) validCustomDeck = decoded.deck.list;
          }
        }
      } else if (this.meta.mode === 'singleton') {
        const seatDeckCode =
          (seat === 'B' ? rawSdeckB : rawSdeckP) ||
          rawSdeckCode ||
          (seat === 'B' ? rawDeckB : rawDeckP) ||
          rawDeckCode;
        if (seatDeckCode) {
          const decoded = decodeDeckCode(seatDeckCode);
          if (decoded.ok && decoded.deck && decoded.deck.side === seat) {
            const check = validateDeckList(seat, decoded.deck.list, roomCards, 'singleton', { isV4Preview: roomIsV4 });
            if (check.valid) validCustomDeck = decoded.deck.list;
          }
        }
        if (!validCustomDeck) {
          const sideLabel = seat === 'B' ? 'Bird' : 'Pig';
          send(server, {
            type: 'error',
            fatal: true,
            msg: `You need a valid Singleton ${sideLabel} deck (29–30 cards, max 1 copy each) to join this room.`,
          });
          safeClose(server, 1008, 'invalid singleton deck');
          return new Response(null, { status: 101, webSocket: client } as ResponseInit);
        }
      }

      this.meta.seats[seat] = {
        pid,
        name: name || (seat === 'B' ? 'Birds' : 'Pigs'),
        deck: validCustomDeck,
      };
    } else if (name) {
      this.meta.seats[seat]!.name = name;
    }

    if (withBot) {
      const oppSeat = E.other(seat);
      if (!this.meta.seats[oppSeat]) {
        this.meta.botSide = oppSeat;
        this.meta.seats[oppSeat] = {
          pid: `bot_${code}`,
          name: oppSeat === 'B' ? 'Bird Bot' : 'Pig Bot',
          isBot: true,
        };
      }
    }
    server.serializeAttachment({ side: seat, pid } satisfies GameAttachment);

    if (this.meta.seats.B && this.meta.seats.P) {
      if (this.meta.mode === 'draft') {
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
        if (this.meta.botSide) D.runBotDraftForSide(this.draft, this.meta.botSide, now);
      } else if (tickRes.bothReady && (this.draft.stage === 'initial_draft' || this.draft.stage === 'upgrade')) {
        this.startDraftMatch();
      }
    }
    if (this.S) {
      const d = structuredClone(this.S);
      try {
        if (this.runTimeouts(d, now)) {
          E.takeEvents(d);
          this.S = d;
          this.syncMatchOutcome(now);
        }
      } catch {
        /* keep previous state */
      }
    }
    await this.save();

    send(server, {
      type: 'hello',
      side: seat,
      code,
      mode: this.meta.mode,
      targetWins: this.meta.targetWins,
      noTimer: this.meta.noTimer,
      isV4Preview: Boolean(this.meta.isV4Preview),
      cards: getActivePublicCards(Boolean(this.meta.isV4Preview)),
      anim: E.RULES.ANIM,
      decks: { B: DECKS.B.name, P: DECKS.P.name },
      vsBot: !!this.meta.botSide,
    });
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client } as ResponseInit);
  }

  broadcast(except?: WebSocket, events: E.GameEvent[] = []) {
    const socks = this.ctx
      .getWebSockets()
      .filter((w: WebSocket) => w !== except && w.readyState === 1);
    const online: Record<Side, number> = { B: 0, P: 0 };
    if (this.meta.botSide) online[this.meta.botSide] = 1;
    for (const ws of socks) {
      const a = ws.deserializeAttachment() as GameAttachment | null;
      if (a) online[a.side]++;
    }
    for (const ws of socks) {
      const a = ws.deserializeAttachment() as GameAttachment | null;
      if (!a) continue;
      const opp = E.other(a.side);
      const waiting = this.meta.mode === 'draft' ? !this.draft : !this.S;
      send(ws, {
        type: 'state',
        serverNow: Date.now(),
        events: E.filterEventsForSide(events, a.side),
        waiting,
        mode: this.meta.mode,
        targetWins: this.meta.targetWins,
        noTimer: this.meta.noTimer,
        isV4Preview: Boolean(this.meta.isV4Preview),
        opponentOnline: online[opp] > 0,
        opponentName: this.meta.seats[opp] ? this.meta.seats[opp]!.name : null,
        rematch: { me: this.meta.rematch[a.side], opp: this.meta.rematch[opp] },
        draftView: this.draft ? D.buildDraftView(this.draft, a.side) : null,
        view: this.S ? E.view(this.S, a.side) : null,
        ...(this.S?.winner && this.lastCompletedReplay ? { replay: this.lastCompletedReplay } : {}),
      });
    }
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    const att = ws.deserializeAttachment() as GameAttachment | null;
    if (!att || !m) return;
    if (m.type === 'ping') return send(ws, { type: 'pong' });

    const now = Date.now();

    if (m.type === 'leave') {
      if (!this.isSideOnline(att.side, ws)) {
        this.meta.rematch[att.side] = false;
        await this.ctx.storage.put('meta', this.meta);
      }
      this.broadcast(ws);
      return;
    }

    if (m.type === 'draft_pick_package') {
      if (!this.draft) return send(ws, { type: 'error', msg: 'Draft not started.' });
      D.tickDraft(this.draft, now, GRACE_MS);
      const res = D.pickDraftPackage(this.draft, att.side, String(m.packageId || ''), now);
      if (!res.ok) return send(ws, { type: 'error', msg: res.error || 'Could not choose package.' });
      await this.save();
      return this.broadcast();
    }

    if (m.type === 'draft_pick_card') {
      if (!this.draft) return send(ws, { type: 'error', msg: 'Draft not started.' });
      const tickRes = D.tickDraft(this.draft, now, GRACE_MS);
      if (tickRes.bothReady && (this.draft.stage === 'initial_draft' || this.draft.stage === 'upgrade')) {
        this.startDraftMatch();
        await this.save();
        return this.broadcast();
      }
      const res = D.pickDraftCard(this.draft, att.side, String(m.cardKey || ''), now);
      if (!res.ok) return send(ws, { type: 'error', msg: res.error || 'Could not pick card.' });
      if (res.bothReady) this.startDraftMatch();
      await this.save();
      return this.broadcast();
    }

    if (m.type === 'draft_confirm_cuts') {
      if (!this.draft) return send(ws, { type: 'error', msg: 'Draft not started.' });
      const tickRes = D.tickDraft(this.draft, now, GRACE_MS);
      if (tickRes.bothReady && this.draft.stage === 'upgrade') {
        this.startDraftMatch();
        await this.save();
        return this.broadcast();
      }
      const rawCuts = Array.isArray(m.cutKeys) ? m.cutKeys : Array.isArray(m.cuts) ? m.cuts : [];
      const cutKeys = rawCuts.map(String);
      const res = D.confirmDraftCuts(this.draft, att.side, cutKeys);
      if (!res.ok) return send(ws, { type: 'error', msg: res.error || 'Could not confirm cuts.' });
      if (res.bothReady) this.startDraftMatch();
      await this.save();
      return this.broadcast();
    }

    if (m.type === 'draft_next_phase') {
      if (!this.draft || this.draft.stage !== 'post_game') return;
      const tickRes = D.tickDraft(this.draft, now, GRACE_MS);
      if (tickRes.enteredUpgrade) {
        this.S = null;
        if (this.meta.botSide) D.runBotDraftForSide(this.draft, this.meta.botSide, now);
        await this.save();
        return this.broadcast();
      }
      this.draft.nextGameReady[att.side] = true;
      if (this.meta.botSide) this.draft.nextGameReady[this.meta.botSide] = true;
      if (this.draft.nextGameReady.B && this.draft.nextGameReady.P) {
        this.S = null;
        D.beginUpgradePhase(this.draft, now);
        if (this.meta.botSide) {
          D.runBotDraftForSide(this.draft, this.meta.botSide, now);
        }
      }
      await this.save();
      return this.broadcast();
    }

    if (m.type === 'draft_forfeit') {
      if (!this.draft || this.draft.stage === 'series_over') return;
      this.S = null;
      D.forfeitDraft(this.draft, att.side);
      await this.save();
      return this.broadcast();
    }

    if (m.type === 'rematch') {
      const opp = E.other(att.side);
      const bothOnline = this.isSideOnline('B') && this.isSideOnline('P');
      if (!bothOnline) {
        this.meta.rematch[opp] = false;
        this.meta.rematch[att.side] = false;
        await this.save();
        this.broadcast();
        return send(ws, { type: 'error', msg: 'Opponent has left the room.' });
      }
      if (this.meta.mode === 'draft') {
        if (!this.draft || this.draft.stage !== 'series_over') return;
        this.meta.rematch[att.side] = true;
        if (this.meta.botSide) this.meta.rematch[this.meta.botSide] = true;
        if (this.meta.rematch.B && this.meta.rematch.P) this.startDraftRun();
        await this.save();
        return this.broadcast();
      }
      if (!this.S || this.S.phase !== 'over') return;
      this.meta.rematch[att.side] = true;
      if (this.meta.botSide) this.meta.rematch[this.meta.botSide] = true;
      if (this.meta.rematch.B && this.meta.rematch.P) this.startGame();
      await this.save();
      return this.broadcast();
    }

    if (m.type === 'pause') {
      if (!this.meta.botSide) return;
      this.meta.botPaused = !!m.paused;
      if (this.meta.botPaused) {
        this.meta.botMoveAt = 0;
      }
      await this.save();
      return;
    }

    if (m.type === 'animSpeed') {
      if (!this.meta.botSide) return;
      const spd = Number(m.speed);
      if (Number.isFinite(spd) && spd >= 0.5 && spd <= 4) {
        this.meta.botAnimSpeed = spd;
        await this.ctx.storage.put('meta', this.meta);
      }
      return;
    }

    if (typeof m.type !== 'string' || !ACTIONS.has(m.type)) return;
    if (!this.S) return send(ws, { type: 'error', msg: 'Waiting for an opponent.' });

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
        this.syncMatchOutcome(now);
        await this.save();
        this.broadcast(undefined, events);
      }
      return send(ws, { type: 'error', msg: res.error || 'Action rejected.' });
    }
    const events = E.takeEvents(draft);
    this.S = draft;
    this.syncMatchOutcome(now);
    await this.save();
    this.broadcast(undefined, events);
  }

  async webSocketClose(ws: WebSocket, code: number) {
    const prev = ws.deserializeAttachment() as GameAttachment | null;
    safeClose(ws, code);
    if (prev && !this.isSideOnline(prev.side, ws)) {
      this.meta.rematch[prev.side] = false;
    }
    this.broadcast(ws);
  }
  async webSocketError(ws: WebSocket) {
    const prev = ws.deserializeAttachment() as GameAttachment | null;
    safeClose(ws, 1011);
    if (prev && !this.isSideOnline(prev.side, ws)) {
      this.meta.rematch[prev.side] = false;
    }
    this.broadcast(ws);
  }

  async alarm() {
    const now = Date.now();

    // Empty / expired room cleanup (also explicitly clears any lingering alarm)
    if (
      now >= (this.meta.cleanupAt || 0) ||
      (!this.S && !this.draft && !this.meta.seats.B && !this.meta.seats.P)
    ) {
      await this.expireRoom();
      return;
    }

    if (
      this.draft &&
      (this.draft.stage === 'initial_draft' ||
        this.draft.stage === 'upgrade' ||
        this.draft.stage === 'post_game')
    ) {
      const tickRes = D.tickDraft(this.draft, now, GRACE_MS);
      if (tickRes.enteredUpgrade) {
        this.S = null;
        if (this.meta.botSide) D.runBotDraftForSide(this.draft, this.meta.botSide, now);
        await this.save();
        this.broadcast();
        return;
      }
      if (tickRes.bothReady) {
        this.startDraftMatch();
        await this.save();
        this.broadcast();
        return;
      }
      if (tickRes.changed) {
        await this.save();
        this.broadcast();
        return;
      }
    }

    if (this.S && !this.S.winner) {
      if (this.meta.botSide && !this.meta.botPaused && this.meta.botMoveAt > 0 && now >= this.meta.botMoveAt) {
        const draft = structuredClone(this.S);
        try {
          const botDeckList = draft.players[this.meta.botSide].deckList;
          const action = chooseBotAction(
            E.view(draft, this.meta.botSide),
            botDeckList ? { deckList: botDeckList } : undefined
          );
          if (action) {
            const res = recordTracedAct(this.replayRecorder, draft, this.meta.botSide, action, now);
            if (res.ok) {
              const events = E.takeEvents(draft);
              this.S = draft;
              this.syncMatchOutcome(now);
              await this.save();
              this.broadcast(undefined, events);
              return;
            }
          }
        } catch (err) {
          console.error('[Game DO] Bot move failed:', err);
        }
        // Persist cleared botMoveAt so a failed/null bot action can never re-trigger from storage
        this.meta.botMoveAt = 0;
        await this.ctx.storage.put('meta', this.meta);
      }

      const draft = structuredClone(this.S);
      let changed = false;
      try {
        changed = this.runTimeouts(draft, now);
      } catch (err) {
        console.error('[Game DO] Timeout tick failed:', err);
      }
      if (changed) {
        const events = E.takeEvents(draft);
        this.S = draft;
        this.syncMatchOutcome(now);
        await this.save();
        this.broadcast(undefined, events);
        return;
      }
    }

    await this.scheduleAlarm(true, now);
  }
}
