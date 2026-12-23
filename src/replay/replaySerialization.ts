import type { Side } from '../game/cards';
import { formatReplayText } from './replayRecorder';
import type { ReplayData, ReplaySideSnapshot, ReplayStep } from './replayTypes';

export const REPLAY_TEXT_FOOTER_MARKER = '--- ABBP_REPLAY_V1 (KEEP BELOW TO RELOAD IN-GAME) ---';
export const REPLAY_LINK_MAX_CHARS = 8000;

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
  if (r.version !== 1) return false;
  if (typeof r.gameId !== 'string' || !r.gameId) return false;
  if (typeof r.mode !== 'string') return false;
  if (typeof r.date !== 'string') return false;
  if (r.firstPlayer !== 'pigs' && r.firstPlayer !== 'birds') return false;
  if (typeof r.pigPlayerName !== 'string' || typeof r.birdPlayerName !== 'string') return false;
  if (typeof r.totalRounds !== 'number') return false;
  if (!Array.isArray(r.steps) || r.steps.length === 0) return false;
  return r.steps.every(isValidStep);
}

export async function encodeReplayPayload(replay: ReplayData): Promise<string> {
  const json = JSON.stringify(replay);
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

  let jsonText: string | null = null;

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
    const bytes = base64UrlToUint8(trimmed);
    const decompressed = await decompressDeflateRaw(bytes);
    jsonText = new TextDecoder().decode(decompressed ?? bytes);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Replay data is corrupted.');
  }

  if (!validateReplayData(parsed)) {
    throw new Error('Invalid or unsupported replay format.');
  }

  return parsed;
}

export function buildReplayTextFileContent(replay: ReplayData, payload: string): string {
  return `${formatReplayText(replay)}\n\n${REPLAY_TEXT_FOOTER_MARKER}\n${payload}\n`;
}

export function extractReplayPayloadFromHash(hash: string): string | null {
  const raw = (hash || '').trim();
  if (!raw) return null;
  const match = /(?:^|[#&?])replay=((?:[zu]\.)?[A-Za-z0-9_-]+)/.exec(raw);
  return match ? match[1] : null;
}

export function extractReplayPayloadFromInput(rawInput: string): string | null {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return null;

  // 1. Saved .txt file footer marker (exact or formatting-tolerant ABBP_REPLAY_V1 header)
  const exactIdx = trimmed.indexOf(REPLAY_TEXT_FOOTER_MARKER);
  let afterMarker: string | null = null;
  if (exactIdx >= 0) {
    afterMarker = trimmed.slice(exactIdx + REPLAY_TEXT_FOOTER_MARKER.length);
  } else {
    const markerMatch = /(?:^|\r?\n)[^\r\n]*\bABBP_REPLAY_V1\b[^\r\n]*(?:\r?\n|$)/.exec(trimmed);
    if (markerMatch) {
      afterMarker = trimmed.slice(markerMatch.index + markerMatch[0].length);
    }
  }
  if (afterMarker !== null) {
    const lines = afterMarker.split(/\r?\n/);
    const payloadChunks: string[] = [];
    let started = false;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        if (started) break;
        continue;
      }
      if (/^```/.test(line)) {
        if (started) break;
        continue;
      }
      if (/^[A-Za-z0-9_.-]+$/.test(line)) {
        started = true;
        payloadChunks.push(line);
      } else {
        break;
      }
    }
    const compact = payloadChunks.join('').replace(/\.+$/, '');
    return compact.length >= 12 ? compact : null;
  }

  // 2. Shared #replay=<payload> link (full URL or bare hash)
  const hashIdx = trimmed.indexOf('#');
  if (hashIdx >= 0) {
    const fromHash = extractReplayPayloadFromHash(trimmed.slice(hashIdx));
    if (fromHash) return fromHash;
  }
  const directParam = extractReplayPayloadFromHash(trimmed);
  if (directParam) return directParam;

  // 3. Direct payload token (z.xxx / u.xxx / base64url)
  const singleLine = trimmed.replace(/\s+/g, '');
  if (/^(?:z\.|u\.)?[A-Za-z0-9_-]{12,}$/.test(singleLine)) {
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

export function buildReplayShareUrl(origin: string, pathname: string, payload: string): {
  url: string;
  tooLong: boolean;
} {
  const url = `${origin}${pathname}#replay=${payload}`;
  return {
    url,
    tooLong: url.length > REPLAY_LINK_MAX_CHARS,
  };
}
