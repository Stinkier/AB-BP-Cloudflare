import type { CardType, PublicCard, Rarity, Side, SigilType, TraitKind, WardSpec } from '../game/cards';
import type { GameState } from '../game/engine';
import { formatReplayText } from './replayRecorder';
import {
  REPLAY_FORMAT_VERSION,
  type ReplayDamageEntry,
  type ReplayData,
  type ReplayHandCardSnapshot,
  type ReplayMode,
  type ReplayPhase,
  type ReplaySfxCue,
  type ReplaySide,
  type ReplaySideSnapshot,
  type ReplaySigilSnapshot,
  type ReplayStep,
  type ReplayUnitSnapshot,
  type ReplayWinCause,
} from './replayTypes';

export const REPLAY_TEXT_FOOTER_MARKER = '--- ABBP_REPLAY_V2 (KEEP BELOW TO RELOAD IN-GAME) ---';
export const SHORT_REPLAY_ID_RE = /^[a-f0-9]{16}$/;
export const REPLAY_DATA_PAYLOAD_RE = /^[zu]\.[A-Za-z0-9_-]+$/;
export const REPLAY_GAME_VERSION_RE = /^[A-Za-z0-9._:-]{1,40}$/;
export const REPLAY_MAX_PAYLOAD_CHARS = 1_500_000;
export const REPLAY_MAX_BODY_BYTES = 2_000_000;

const DEFAULT_LANES = 4;
const DEFAULT_SIGILS = 2;

export function sanitizeFilenamePart(raw: string, fallback: string): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 40) || fallback;
}

export function formatReplayFilename(replay: ReplayData, ext: 'png' | 'txt'): string {
  const pig = sanitizeFilenamePart(replay.pigPlayerName, 'Pigs');
  const bird = sanitizeFilenamePart(replay.birdPlayerName, 'Birds');
  return `ABBP_Replay_${pig}_vs_${bird}.${ext}`;
}

export function defaultPerspectiveForReplay(replay: ReplayData): Side {
  if (replay.birdPlayerName === 'Bird Bot' && replay.pigPlayerName !== 'Pig Bot') {
    return 'P';
  }
  return 'B';
}

export function uint8ToBase64Url(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToUint8(encoded: string): Uint8Array {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function readAllStreamBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value && value.length > 0) {
      chunks.push(value);
      total += value.length;
    }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const ch of chunks) {
    out.set(ch, offset);
    offset += ch.length;
  }
  return out;
}

async function compressDeflateRaw(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    const copy = new Uint8Array(input.byteLength);
    copy.set(input);
    const writeDone = writer
      .write(copy)
      .then(() => writer.close())
      .catch(() => {});
    const out = await readAllStreamBytes(cs.readable);
    await writeDone;
    return out;
  } catch {
    return null;
  }
}

async function decompressDeflateRaw(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const copy = new Uint8Array(input.byteLength);
    copy.set(input);
    const writeDone = writer
      .write(copy)
      .then(() => writer.close())
      .catch(() => {});
    const out = await readAllStreamBytes(ds.readable);
    await writeDone;
    return out;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ Validation

function isValidSideSnapshot(s: unknown): s is ReplaySideSnapshot {
  if (!s || typeof s !== 'object') return false;
  const side = s as Record<string, unknown>;
  return (
    typeof side.name === 'string' &&
    typeof side.hp === 'number' &&
    typeof side.coins === 'number' &&
    typeof side.maxCoins === 'number' &&
    Array.isArray(side.hand) &&
    typeof side.deckCount === 'number' &&
    typeof side.discardCount === 'number' &&
    Array.isArray(side.lanes) &&
    Array.isArray(side.sigils) &&
    typeof side.passed === 'boolean'
  );
}

function isValidStep(s: unknown): s is ReplayStep {
  if (!s || typeof s !== 'object') return false;
  const step = s as Record<string, unknown>;
  if (
    typeof step.index !== 'number' ||
    typeof step.round !== 'number' ||
    typeof step.phase !== 'string' ||
    typeof step.isRoundStart !== 'boolean' ||
    typeof step.logLine !== 'string' ||
    !step.snapshot ||
    typeof step.snapshot !== 'object'
  ) {
    return false;
  }
  const snap = step.snapshot as Record<string, unknown>;
  return (
    typeof snap.round === 'number' &&
    typeof snap.enginePhase === 'string' &&
    (snap.firstPlayer === 'pigs' || snap.firstPlayer === 'birds') &&
    isValidSideSnapshot(snap.pigs) &&
    isValidSideSnapshot(snap.birds)
  );
}

export function validateReplayData(obj: unknown): obj is ReplayData {
  if (!obj || typeof obj !== 'object') return false;
  const r = obj as Record<string, unknown>;
  if (r.version !== REPLAY_FORMAT_VERSION) return false;
  if (typeof r.gameId !== 'string' || !r.gameId) return false;
  if (typeof r.mode !== 'string') return false;
  if (typeof r.date !== 'string') return false;
  if (r.firstPlayer !== 'pigs' && r.firstPlayer !== 'birds') return false;
  if (typeof r.pigPlayerName !== 'string' || typeof r.birdPlayerName !== 'string') return false;
  if (typeof r.totalRounds !== 'number') return false;
  if (!Array.isArray(r.steps) || r.steps.length === 0) return false;
  return r.steps.every(isValidStep);
}

// ------------------------------------------------------------------ Compact V2 Wire Format

interface CompactCardDef {
  n: string;
  s: Side;
  t: CardType;
  c: number;
  r: Rarity;
  y?: string;
  a?: number;
  h?: number;
  e?: string;
  x?: string;
  st?: SigilType;
  cd?: number | '∞';
  ch?: number;
  tr?: TraitKind[];
  w?: WardSpec;
  wt?: string;
  tk?: 1;
}

type CompactHandCard = [number, number, number];
type CompactSigil =
  | [number, number, SigilType, number | '∞']
  | [number, number, SigilType, number | '∞', number];

interface CompactUnitExtra {
  ba?: number;
  bh?: number;
  ha?: 0 | 1;
  tr?: TraitKind[];
  wl?: string;
  st?: 1;
  tk?: 1;
  mb?: string;
  ck?: number;
  m?: string[];
}

type CompactUnit =
  | [number, number, number, number]
  | [number, number, number, number, CompactUnitExtra];

interface CompactSideDelta {
  h?: number;
  c?: number;
  m?: number;
  n?: CompactHandCard[];
  d?: number;
  x?: number;
  l?: (CompactUnit | null)[];
  g?: (CompactSigil | null)[];
  a?: 0 | 1;
}

interface CompactStep {
  r?: number;
  p: ReplayPhase;
  rs?: 1;
  l: string;
  fx?: ReplaySfxCue;
  ac?: 0 | 1;
  dm?: [0 | 1, number, number][];
  ms?: [0 | 1, number, string, number, string];
  ep?: GameState['phase'];
  fp?: 0 | 1;
  at?: 0 | 1 | null;
  P?: CompactSideDelta;
  B?: CompactSideDelta;
}

interface CompactReplayWireV2 {
  v: typeof REPLAY_FORMAT_VERSION;
  id: string;
  md: ReplayMode;
  dt: string;
  fp: 0 | 1;
  pn: string;
  bn: string;
  w: 0 | 1 | 2 | null;
  er: GameState['endReason'];
  wc?: ReplayWinCause;
  tr: number;
  v4?: 1;
  nl?: number;
  ns?: number;
  k: string[];
  d?: Record<string, CompactCardDef>;
  s: CompactStep[];
}

const sideToBit = (s: ReplaySide): 0 | 1 => (s === 'birds' ? 1 : 0);
const bitToSide = (b: number): ReplaySide => (b === 1 ? 'birds' : 'pigs');

function trimTrailingNulls<T>(arr: (T | null)[]): (T | null)[] {
  let end = arr.length;
  while (end > 0 && arr[end - 1] === null) end--;
  return arr.slice(0, end);
}

function padToLength<T>(arr: (T | null)[], len: number): (T | null)[] {
  const out = arr.slice(0, len);
  while (out.length < len) out.push(null);
  return out;
}

function compactCardDef(def: PublicCard): CompactCardDef {
  const out: CompactCardDef = {
    n: def.name,
    s: def.side,
    t: def.type,
    c: def.cost,
    r: def.rarity,
  };
  if (def.expansionYear != null && def.expansionYear !== '') out.y = String(def.expansionYear);
  if (def.atk != null) out.a = def.atk;
  if (def.hp != null) out.h = def.hp;
  if (def.emoji) out.e = def.emoji;
  if (def.text) out.x = def.text;
  if (def.sigilType != null) out.st = def.sigilType;
  if (def.countdown != null) out.cd = def.countdown;
  if (def.charges != null) out.ch = def.charges;
  if (def.traits.length > 0) out.tr = [...def.traits];
  if (def.ward != null) out.w = def.ward;
  if (def.wardText != null && def.wardText !== '') out.wt = def.wardText;
  if (def.token) out.tk = 1;
  return out;
}

function expandCardDef(c: CompactCardDef): PublicCard {
  const out: PublicCard = {
    name: c.n,
    side: c.s,
    type: c.t,
    cost: c.c,
    rarity: c.r,
    ...(c.y != null ? { expansionYear: c.y } : {}),
    atk: c.a ?? null,
    hp: c.h ?? null,
    emoji: c.e ?? '',
    text: c.x ?? '',
    sigilType: c.st ?? null,
    countdown: c.cd ?? null,
    charges: c.ch ?? null,
    traits: c.tr ? [...c.tr] : [],
    ...(c.w !== undefined ? { ward: c.w } : {}),
    ...(c.wt !== undefined ? { wardText: c.wt } : {}),
    token: c.tk === 1,
  };
  return out;
}

function packReplay(replay: ReplayData): CompactReplayWireV2 {
  const keyList: string[] = [];
  const keyIndex = new Map<string, number>();
  const internKey = (key: string): number => {
    const existing = keyIndex.get(key);
    if (existing !== undefined) return existing;
    const idx = keyList.length;
    keyList.push(key);
    keyIndex.set(key, idx);
    return idx;
  };

  let packedDefs: Record<string, CompactCardDef> | undefined;
  if (replay.cardDefs) {
    packedDefs = {};
    for (const [key, def] of Object.entries(replay.cardDefs)) {
      packedDefs[String(internKey(key))] = compactCardDef(def);
    }
  }

  const encodeHand = (hand: readonly ReplayHandCardSnapshot[]): CompactHandCard[] =>
    hand.map((h) => [h.uid, internKey(h.key), h.cost]);

  const encodeUnit = (u: ReplayUnitSnapshot | null): CompactUnit | null => {
    if (!u) return null;
    const extra: CompactUnitExtra = {};
    let hasExtra = false;
    if (u.baseAtk !== u.atk) {
      extra.ba = u.baseAtk;
      hasExtra = true;
    }
    if (u.baseHp !== u.hp) {
      extra.bh = u.baseHp;
      hasExtra = true;
    }
    if (u.hasAtk != null) {
      extra.ha = u.hasAtk ? 1 : 0;
      hasExtra = true;
    }
    if (u.traits.length > 0) {
      extra.tr = [...u.traits];
      hasExtra = true;
    }
    if (u.wardLabel) {
      extra.wl = u.wardLabel;
      hasExtra = true;
    }
    if (u.stunned) {
      extra.st = 1;
      hasExtra = true;
    }
    if (u.token) {
      extra.tk = 1;
      hasExtra = true;
    }
    if (u.madeBy) {
      extra.mb = u.madeBy;
      hasExtra = true;
    }
    if (u.copiedKey) {
      extra.ck = internKey(u.copiedKey);
      hasExtra = true;
    }
    if (u.modifiers.length > 0) {
      extra.m = [...u.modifiers];
      hasExtra = true;
    }
    const tuple: CompactUnit = hasExtra
      ? [u.uid, internKey(u.key), u.atk, u.hp, extra]
      : [u.uid, internKey(u.key), u.atk, u.hp];
    return tuple;
  };

  const encodeSigil = (s: ReplaySigilSnapshot | null): CompactSigil | null => {
    if (!s) return null;
    return s.progress != null
      ? [s.uid, internKey(s.key), s.sigilType, s.cd, s.progress]
      : [s.uid, internKey(s.key), s.sigilType, s.cd];
  };

  const encodeSideDelta = (
    cur: ReplaySideSnapshot,
    prevJson: {
      hp: number;
      coins: number;
      maxCoins: number;
      deckCount: number;
      discardCount: number;
      passed: boolean;
      hand: string;
      lanes: string;
      sigils: string;
    } | null
  ): {
    delta: CompactSideDelta | undefined;
    nextCache: {
      hp: number;
      coins: number;
      maxCoins: number;
      deckCount: number;
      discardCount: number;
      passed: boolean;
      hand: string;
      lanes: string;
      sigils: string;
    };
  } => {
    const handEnc = encodeHand(cur.hand);
    const lanesEnc = trimTrailingNulls(cur.lanes.map(encodeUnit));
    const sigilsEnc = trimTrailingNulls(cur.sigils.map(encodeSigil));
    const handJson = JSON.stringify(handEnc);
    const lanesJson = JSON.stringify(lanesEnc);
    const sigilsJson = JSON.stringify(sigilsEnc);

    const delta: CompactSideDelta = {};
    let changed = false;

    if (!prevJson || cur.hp !== prevJson.hp) {
      delta.h = cur.hp;
      changed = true;
    }
    if (!prevJson || cur.coins !== prevJson.coins) {
      delta.c = cur.coins;
      changed = true;
    }
    if (!prevJson || cur.maxCoins !== prevJson.maxCoins) {
      delta.m = cur.maxCoins;
      changed = true;
    }
    if (!prevJson || cur.deckCount !== prevJson.deckCount) {
      delta.d = cur.deckCount;
      changed = true;
    }
    if (!prevJson || cur.discardCount !== prevJson.discardCount) {
      delta.x = cur.discardCount;
      changed = true;
    }
    if (!prevJson || cur.passed !== prevJson.passed) {
      delta.a = cur.passed ? 1 : 0;
      changed = true;
    }
    if (!prevJson || handJson !== prevJson.hand) {
      delta.n = handEnc;
      changed = true;
    }
    if (!prevJson || lanesJson !== prevJson.lanes) {
      delta.l = lanesEnc;
      changed = true;
    }
    if (!prevJson || sigilsJson !== prevJson.sigils) {
      delta.g = sigilsEnc;
      changed = true;
    }

    return {
      delta: changed ? delta : undefined,
      nextCache: {
        hp: cur.hp,
        coins: cur.coins,
        maxCoins: cur.maxCoins,
        deckCount: cur.deckCount,
        discardCount: cur.discardCount,
        passed: cur.passed,
        hand: handJson,
        lanes: lanesJson,
        sigils: sigilsJson,
      },
    };
  };

  let prevRound: number | null = null;
  let prevEnginePhase: GameState['phase'] | null = null;
  let prevFirstPlayer: 0 | 1 | null = null;
  let prevActiveTurn: 0 | 1 | null | undefined = undefined;
  let prevPigsCache: Parameters<typeof encodeSideDelta>[1] = null;
  let prevBirdsCache: Parameters<typeof encodeSideDelta>[1] = null;

  const laneCount = replay.steps[0]?.snapshot.pigs.lanes.length ?? DEFAULT_LANES;
  const sigilCount = replay.steps[0]?.snapshot.pigs.sigils.length ?? DEFAULT_SIGILS;

  const steps: CompactStep[] = replay.steps.map((step) => {
    const snap = step.snapshot;
    const out: CompactStep = {
      p: step.phase,
      l: step.logLine,
    };
    if (prevRound === null || step.round !== prevRound) {
      out.r = step.round;
      prevRound = step.round;
    }
    if (step.isRoundStart) out.rs = 1;
    if (step.sfxCue) out.fx = step.sfxCue;
    if (step.actor) out.ac = sideToBit(step.actor);
    if (step.damages && step.damages.length > 0) {
      out.dm = step.damages.map((dm) => [
        sideToBit(dm.side),
        dm.isBase ? -1 : (dm.lane ?? 0),
        dm.amount,
      ]);
    }
    if (step.mulliganSwap) {
      const ms = step.mulliganSwap;
      out.ms = [sideToBit(ms.side), internKey(ms.oldKey), ms.oldName, internKey(ms.newKey), ms.newName];
    }
    if (prevEnginePhase === null || snap.enginePhase !== prevEnginePhase) {
      out.ep = snap.enginePhase;
      prevEnginePhase = snap.enginePhase;
    }
    const curFp: 0 | 1 = sideToBit(snap.firstPlayer);
    if (prevFirstPlayer === null || curFp !== prevFirstPlayer) {
      out.fp = curFp;
      prevFirstPlayer = curFp;
    }
    const curTurn: 0 | 1 | null = snap.activeTurn ? sideToBit(snap.activeTurn) : null;
    if (prevActiveTurn === undefined || curTurn !== prevActiveTurn) {
      out.at = curTurn;
      prevActiveTurn = curTurn;
    }

    const pRes = encodeSideDelta(snap.pigs, prevPigsCache);
    if (pRes.delta) out.P = pRes.delta;
    prevPigsCache = pRes.nextCache;

    const bRes = encodeSideDelta(snap.birds, prevBirdsCache);
    if (bRes.delta) out.B = bRes.delta;
    prevBirdsCache = bRes.nextCache;

    return out;
  });

  const wire: CompactReplayWireV2 = {
    v: REPLAY_FORMAT_VERSION,
    id: replay.gameId,
    md: replay.mode,
    dt: replay.date,
    fp: sideToBit(replay.firstPlayer),
    pn: replay.pigPlayerName,
    bn: replay.birdPlayerName,
    w:
      replay.winner === 'pigs'
        ? 0
        : replay.winner === 'birds'
          ? 1
          : replay.winner === 'draw'
            ? 2
            : null,
    er: replay.endReason,
    ...(replay.winCause ? { wc: replay.winCause } : {}),
    tr: replay.totalRounds,
    ...(replay.isV4Preview ? { v4: 1 } : {}),
    ...(laneCount !== DEFAULT_LANES ? { nl: laneCount } : {}),
    ...(sigilCount !== DEFAULT_SIGILS ? { ns: sigilCount } : {}),
    k: keyList,
    ...(packedDefs && Object.keys(packedDefs).length > 0 ? { d: packedDefs } : {}),
    s: steps,
  };
  return wire;
}

function unpackReplay(raw: unknown): ReplayData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid or unsupported replay format.');
  }
  const w = raw as CompactReplayWireV2;
  if (w.v !== REPLAY_FORMAT_VERSION || !Array.isArray(w.k) || !Array.isArray(w.s) || w.s.length === 0) {
    throw new Error('Invalid or unsupported replay format.');
  }

  const keyAt = (idx: number): string => {
    const k = w.k[idx];
    if (typeof k !== 'string') throw new Error('Corrupted replay card index.');
    return k;
  };

  let cardDefs: Record<string, PublicCard> | undefined;
  if (w.d && typeof w.d === 'object') {
    cardDefs = {};
    for (const [idxStr, cdef] of Object.entries(w.d)) {
      const idx = Number(idxStr);
      if (!Number.isInteger(idx) || !cdef || typeof cdef !== 'object') continue;
      cardDefs[keyAt(idx)] = expandCardDef(cdef);
    }
  }

  const nameFor = (key: string): string => cardDefs?.[key]?.name ?? key;
  const firstPlayer = bitToSide(w.fp);
  const laneCount = typeof w.nl === 'number' && w.nl > 0 ? w.nl : DEFAULT_LANES;
  const sigilCount = typeof w.ns === 'number' && w.ns > 0 ? w.ns : DEFAULT_SIGILS;

  const decodeHand = (items: CompactHandCard[]): ReplayHandCardSnapshot[] =>
    items.map(([uid, keyIdx, cost]) => {
      const key = keyAt(keyIdx);
      return { uid, key, name: nameFor(key), cost };
    });

  const decodeUnit = (u: CompactUnit | null): ReplayUnitSnapshot | null => {
    if (!u) return null;
    const [uid, keyIdx, atk, hp, extra] = u;
    const key = keyAt(keyIdx);
    const copiedKey = extra?.ck !== undefined ? keyAt(extra.ck) : undefined;
    return {
      uid,
      key,
      name: nameFor(copiedKey || key),
      atk,
      baseAtk: extra?.ba ?? atk,
      ...(extra?.ha !== undefined ? { hasAtk: extra.ha === 1 } : {}),
      hp,
      baseHp: extra?.bh ?? hp,
      traits: extra?.tr ? [...extra.tr] : [],
      ...(extra?.wl ? { wardLabel: extra.wl } : {}),
      stunned: extra?.st === 1,
      token: extra?.tk === 1,
      ...(extra?.mb ? { madeBy: extra.mb } : {}),
      ...(copiedKey ? { copiedKey } : {}),
      modifiers: extra?.m ? [...extra.m] : [],
    };
  };

  const decodeSigil = (s: CompactSigil | null): ReplaySigilSnapshot | null => {
    if (!s) return null;
    const [uid, keyIdx, sigilType, cd, progress] = s;
    const key = keyAt(keyIdx);
    return {
      uid,
      key,
      name: nameFor(key),
      sigilType,
      cd,
      ...(progress !== undefined ? { progress } : {}),
    };
  };

  const applySideDelta = (
    name: string,
    prev: ReplaySideSnapshot | null,
    delta: CompactSideDelta | undefined
  ): ReplaySideSnapshot => {
    if (!prev) {
      if (!delta) throw new Error('Corrupted initial replay snapshot.');
      return {
        name,
        hp: delta.h ?? 0,
        coins: delta.c ?? 0,
        maxCoins: delta.m ?? 0,
        hand: delta.n ? decodeHand(delta.n) : [],
        deckCount: delta.d ?? 0,
        discardCount: delta.x ?? 0,
        lanes: padToLength((delta.l ?? []).map(decodeUnit), laneCount),
        sigils: padToLength((delta.g ?? []).map(decodeSigil), sigilCount),
        passed: delta.a === 1,
      };
    }
    if (!delta) return prev;
    return {
      name,
      hp: delta.h ?? prev.hp,
      coins: delta.c ?? prev.coins,
      maxCoins: delta.m ?? prev.maxCoins,
      hand: delta.n ? decodeHand(delta.n) : prev.hand,
      deckCount: delta.d ?? prev.deckCount,
      discardCount: delta.x ?? prev.discardCount,
      lanes: delta.l ? padToLength(delta.l.map(decodeUnit), laneCount) : prev.lanes,
      sigils: delta.g ? padToLength(delta.g.map(decodeSigil), sigilCount) : prev.sigils,
      passed: delta.a !== undefined ? delta.a === 1 : prev.passed,
    };
  };

  let curRound = 0;
  let curEnginePhase: GameState['phase'] = 'mulligan';
  let curFirstPlayer: ReplaySide = firstPlayer;
  let curActiveTurn: ReplaySide | null = null;
  let curPigs: ReplaySideSnapshot | null = null;
  let curBirds: ReplaySideSnapshot | null = null;

  const steps: ReplayStep[] = w.s.map((cs, index) => {
    if (cs.r !== undefined) curRound = cs.r;
    if (cs.ep !== undefined) curEnginePhase = cs.ep;
    if (cs.fp !== undefined) curFirstPlayer = bitToSide(cs.fp);
    if (cs.at !== undefined) curActiveTurn = cs.at === null ? null : bitToSide(cs.at);
    curPigs = applySideDelta(w.pn, curPigs, cs.P);
    curBirds = applySideDelta(w.bn, curBirds, cs.B);

    const damages: ReplayDamageEntry[] | undefined = cs.dm?.map(([sb, laneOrBase, amount]) =>
      laneOrBase === -1
        ? { side: bitToSide(sb), isBase: true, amount }
        : { side: bitToSide(sb), lane: laneOrBase, amount }
    );

    const mulliganSwap = cs.ms
      ? {
          side: bitToSide(cs.ms[0]),
          oldKey: keyAt(cs.ms[1]),
          oldName: cs.ms[2],
          newKey: keyAt(cs.ms[3]),
          newName: cs.ms[4],
        }
      : undefined;

    return {
      index,
      round: curRound,
      phase: cs.p,
      isRoundStart: cs.rs === 1,
      logLine: cs.l,
      ...(cs.fx ? { sfxCue: cs.fx } : {}),
      ...(cs.ac !== undefined ? { actor: bitToSide(cs.ac) } : {}),
      ...(damages && damages.length > 0 ? { damages } : {}),
      ...(mulliganSwap ? { mulliganSwap } : {}),
      snapshot: {
        round: curRound,
        enginePhase: curEnginePhase,
        firstPlayer: curFirstPlayer,
        activeTurn: curActiveTurn,
        pigs: curPigs,
        birds: curBirds,
      },
    };
  });

  const replay: ReplayData = {
    version: REPLAY_FORMAT_VERSION,
    gameId: w.id,
    mode: w.md,
    date: w.dt,
    firstPlayer,
    pigPlayerName: w.pn,
    birdPlayerName: w.bn,
    winner: w.w === 0 ? 'pigs' : w.w === 1 ? 'birds' : w.w === 2 ? 'draw' : null,
    endReason: w.er,
    ...(w.wc ? { winCause: w.wc } : {}),
    totalRounds: w.tr,
    ...(w.v4 === 1 ? { isV4Preview: true } : {}),
    ...(cardDefs && Object.keys(cardDefs).length > 0 ? { cardDefs } : {}),
    steps,
  };

  if (!validateReplayData(replay)) {
    throw new Error('Invalid or unsupported replay format.');
  }
  return replay;
}

// ------------------------------------------------------------------ Encoding / Decoding

export async function encodeReplayPayload(replay: ReplayData): Promise<string> {
  const json = JSON.stringify(packReplay(replay));
  const rawBytes = new TextEncoder().encode(json);
  const compressed = await compressDeflateRaw(rawBytes);
  if (compressed && compressed.length > 0 && compressed.length < rawBytes.length) {
    return `z.${uint8ToBase64Url(compressed)}`;
  }
  return `u.${uint8ToBase64Url(rawBytes)}`;
}

export async function decodeReplayPayload(payload: string): Promise<ReplayData> {
  const trimmed = (payload || '').trim();
  if (!trimmed) {
    throw new Error('Replay payload is empty.');
  }

  let jsonText: string;
  if (trimmed.startsWith('z.')) {
    const bytes = base64UrlToUint8(trimmed.slice(2));
    const decompressed = await decompressDeflateRaw(bytes);
    if (!decompressed) {
      throw new Error('Could not decompress replay payload.');
    }
    jsonText = new TextDecoder().decode(decompressed);
  } else if (trimmed.startsWith('u.')) {
    const bytes = base64UrlToUint8(trimmed.slice(2));
    jsonText = new TextDecoder().decode(bytes);
  } else {
    throw new Error('Unsupported replay encoding.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Replay data is corrupted.');
  }

  return unpackReplay(parsed);
}

// ------------------------------------------------------------------ Files, Links & API

export function buildReplayTextFileContent(replay: ReplayData, payload: string): string {
  return `${formatReplayText(replay)}\n\n${REPLAY_TEXT_FOOTER_MARKER}\n${payload}\n`;
}

export function extractReplayIdFromHash(hash: string): string | null {
  const raw = (hash || '').trim();
  if (!raw) return null;
  const match = /(?:^|[#&?])replay=([a-f0-9]{16})(?:$|[^a-zA-Z0-9_-])/.exec(raw);
  return match ? match[1] : null;
}

export function extractReplayPayloadFromInput(rawInput: string): string | null {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return null;

  // 1. Saved .txt file footer marker
  const exactIdx = trimmed.indexOf(REPLAY_TEXT_FOOTER_MARKER);
  if (exactIdx >= 0) {
    const lines = trimmed.slice(exactIdx + REPLAY_TEXT_FOOTER_MARKER.length).split(/\r?\n/);
    const chunks: string[] = [];
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        if (chunks.length > 0) break;
        continue;
      }
      if (/^[A-Za-z0-9_.-]+$/.test(line)) {
        chunks.push(line);
      } else {
        break;
      }
    }
    const compact = chunks.join('');
    return REPLAY_DATA_PAYLOAD_RE.test(compact) ? compact : null;
  }

  // 2. Shared #replay=<id> link or bare hash
  const hashIdx = trimmed.indexOf('#');
  const fromHash = extractReplayIdFromHash(hashIdx >= 0 ? trimmed.slice(hashIdx) : trimmed);
  if (fromHash) return fromHash;

  // 3. Direct short ID or encoded payload token
  const singleLine = trimmed.replace(/\s+/g, '');
  if (SHORT_REPLAY_ID_RE.test(singleLine) || REPLAY_DATA_PAYLOAD_RE.test(singleLine)) {
    return singleLine;
  }

  return null;
}

export async function parseReplayFromInput(
  rawInput: string
): Promise<{ ok: true; replay: ReplayData } | { ok: false; error: string }> {
  const extracted = extractReplayPayloadFromInput(rawInput);
  if (!extracted) {
    return {
      ok: false,
      error: 'Could not find valid replay data in that text.',
    };
  }
  try {
    const replay = await decodeReplayPayload(extracted);
    return { ok: true, replay };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid or corrupted replay data.',
    };
  }
}

export function isShortReplayId(value: string): boolean {
  return SHORT_REPLAY_ID_RE.test((value || '').trim());
}

export function buildShortReplayShareUrl(origin: string, pathname: string, id: string): string {
  return `${origin}${pathname}#replay=${id}`;
}

export function getReplayGameVersion(
  replay: Pick<ReplayData, 'version' | 'isV4Preview'>
): string {
  return `${replay.version}:${replay.isV4Preview ? 'v4-preview' : 'v3'}`;
}

export function sanitizeReplayGameVersion(raw: unknown): string {
  if (typeof raw !== 'string') return 'unknown';
  const trimmed = raw.trim();
  return REPLAY_GAME_VERSION_RE.test(trimmed) ? trimmed : 'unknown';
}

export function validateReplayStoragePayload(
  payload: unknown
): { ok: true; payload: string } | { ok: false; error: string } {
  if (typeof payload !== 'string') {
    return { ok: false, error: 'Missing replay payload.' };
  }
  const trimmed = payload.trim();
  if (!trimmed) {
    return { ok: false, error: 'Replay payload is empty.' };
  }
  if (trimmed.length > REPLAY_MAX_PAYLOAD_CHARS) {
    return { ok: false, error: 'Replay payload exceeds maximum size limit.' };
  }
  if (!REPLAY_DATA_PAYLOAD_RE.test(trimmed)) {
    return { ok: false, error: 'Replay payload format is invalid.' };
  }
  return { ok: true, payload: trimmed };
}

export async function computeReplayId(payload: string): Promise<string> {
  const bytes = new TextEncoder().encode(payload);
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  let hex = '';
  for (let i = 0; i < 8; i++) {
    hex += digest[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export async function saveReplayToServer(
  payload: string,
  gameVersion: string
): Promise<
  | { ok: true; id: string; gameVersion: string; deduplicated: boolean }
  | { ok: false; status: number; error: string }
> {
  try {
    const res = await fetch('/api/replays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload, gameVersion }),
    });
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; id?: string; gameVersion?: string; deduplicated?: boolean; error?: string }
      | null;
    if (!res.ok || !data?.ok || typeof data.id !== 'string' || !isShortReplayId(data.id)) {
      return {
        ok: false,
        status: res.status,
        error: typeof data?.error === 'string' && data.error ? data.error : 'Could not save replay link.',
      };
    }
    return {
      ok: true,
      id: data.id,
      gameVersion: sanitizeReplayGameVersion(data.gameVersion),
      deduplicated: Boolean(data.deduplicated),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Could not reach the replay server.',
    };
  }
}

export async function fetchReplayFromServer(
  id: string
): Promise<
  | { ok: true; replay: ReplayData; gameVersion: string; createdAt: string | null }
  | { ok: false; status: number; error: string }
> {
  const cleanId = (id || '').trim().toLowerCase();
  if (!isShortReplayId(cleanId)) {
    return { ok: false, status: 400, error: 'Invalid replay link.' };
  }
  try {
    const res = await fetch(`/api/replays/${encodeURIComponent(cleanId)}`);
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; payload?: string; gameVersion?: string; createdAt?: string; error?: string }
      | null;
    if (res.status === 404) {
      return { ok: false, status: 404, error: 'Replay link not found.' };
    }
    if (!res.ok || !data?.ok || typeof data.payload !== 'string') {
      return {
        ok: false,
        status: res.status,
        error: typeof data?.error === 'string' && data.error ? data.error : 'Could not load replay.',
      };
    }
    const replay = await decodeReplayPayload(data.payload);
    return {
      ok: true,
      replay,
      gameVersion: sanitizeReplayGameVersion(data.gameVersion),
      createdAt: typeof data.createdAt === 'string' ? data.createdAt : null,
    };
  } catch {
    return { ok: false, status: 0, error: 'Could not load replay.' };
  }
}
