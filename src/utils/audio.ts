// Unified Web Audio API Music & SFX engine for AB&BP Online.
// Combines loudness-balanced official MP3s (from /public/official-audio/) with
// calibrated procedural SFX on dedicated Music and SFX buses feeding a soft limiter.
// Gracefully handles missing/deleted official audio files, tab visibility auto-pause,
// and mobile autoplay policies.

import type { Side } from '../game/cards';
import {
  ALL_SERIES_IDS,
  BASE_HIT_SFX_POOL,
  BIRD_CHEER_SFX_POOL,
  DESTROY_SFX_POOL,
  GAME_OVER_SFX_IDS,
  MUSIC_MANIFEST,
  PIG_CHEER_SFX_POOL,
  SFX_MANIFEST,
  SHIELDED_HIT_SFX_POOL,
  UI_SFX_IDS,
  computeFadePlan,
  computeMultiTargetGainMultiplier,
  formatNowPlaying,
  getCombatTrackId,
  getMenuSideTrackId,
  getMulliganTrackId,
  getReactTrackId,
  getRoundTrackId,
  getUniqueSeriesTracks,
  getVictoryTrackIds,
  pickNextMainMenuTheme,
  pickShuffledVariants,
  pickSyncedDraftTrackId,
  pickSyncedMulliganTrackId,
  pickSyncedSeriesId,
  pickSyncedVictoryTrackId,
  resolveMatchMusicRecord,
  saveMatchMusicRecord,
  type FadePlan,
  type MusicId,
  type SeriesId,
  type SfxId,
  type TransitionReason,
} from './audioManifest';

export interface AudioSettings {
  musicVolume: number; // 0..1 (default 0.45)
  musicMuted: boolean;
  sfxVolume: number;   // 0..1 (default 0.85)
  sfxMuted: boolean;
  backgroundPlay: boolean; // default false: pause audio when browser tab is hidden
}

export interface NowPlayingInfo {
  trackId: MusicId;
  game: string;
  title: string;
  label: string;
}

const STORAGE_KEY_V2 = 'abbp_audio_v2';
const LEGACY_STORAGE_KEY = 'abbp_sound';

const DEFAULT_SETTINGS: AudioSettings = {
  musicVolume: 0.45,
  musicMuted: false,
  sfxVolume: 0.85,
  sfxMuted: false,
  backgroundPlay: false,
};

// Overall bus headroom trim so Music (-16 LUFS) and SFX (active-RMS normalized MP3s
// plus boosted procedural cues) sit evenly balanced at equal slider levels.
const MUSIC_BUS_SCALE = 0.68;
const SFX_BUS_SCALE = 0.78;

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function loadInitialSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_V2);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        musicVolume: typeof parsed.musicVolume === 'number' ? clamp01(parsed.musicVolume) : DEFAULT_SETTINGS.musicVolume,
        musicMuted: !!parsed.musicMuted,
        sfxVolume: typeof parsed.sfxVolume === 'number' ? clamp01(parsed.sfxVolume) : DEFAULT_SETTINGS.sfxVolume,
        sfxMuted: !!parsed.sfxMuted,
        backgroundPlay: !!parsed.backgroundPlay,
      };
    }
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === '0') {
      return {
        ...DEFAULT_SETTINGS,
        musicMuted: true,
        sfxMuted: true,
      };
    }
  } catch {
    /* ignore storage errors */
  }
  return { ...DEFAULT_SETTINGS };
}

let settings: AudioSettings = loadInitialSettings();
const settingsListeners = new Set<(s: AudioSettings) => void>();

function saveSettings() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

function notifySettings() {
  const snap: AudioSettings = { ...settings };
  settingsListeners.forEach((fn) => {
    try {
      fn(snap);
    } catch {
      /* ignore */
    }
  });
}

export function getAudioSettings(): AudioSettings {
  return { ...settings };
}

export function subscribeAudioSettings(listener: (s: AudioSettings) => void): () => void {
  settingsListeners.add(listener);
  return () => {
    settingsListeners.delete(listener);
  };
}

// ============================================================
// Now Playing Observable State
// ============================================================

let currentNowPlaying: NowPlayingInfo | null = null;
const nowPlayingListeners = new Set<(info: NowPlayingInfo | null) => void>();

function setNowPlayingTrack(trackId: MusicId | null) {
  let next: NowPlayingInfo | null = null;
  if (trackId) {
    const entry = MUSIC_MANIFEST[trackId];
    const label = formatNowPlaying(trackId);
    if (entry && label) {
      next = { trackId, game: entry.game, title: entry.title, label };
    }
  }
  if (currentNowPlaying?.trackId === next?.trackId && currentNowPlaying?.label === next?.label) {
    return;
  }
  currentNowPlaying = next;
  nowPlayingListeners.forEach((fn) => {
    try {
      fn(next);
    } catch {
      /* ignore */
    }
  });
}

export function getNowPlaying(): NowPlayingInfo | null {
  return currentNowPlaying;
}

export function subscribeNowPlaying(listener: (info: NowPlayingInfo | null) => void): () => void {
  nowPlayingListeners.add(listener);
  return () => {
    nowPlayingListeners.delete(listener);
  };
}

// ============================================================
// Web Audio Graph: [musicBus, sfxBus (<- proceduralSfxBus)] -> limiter -> destination
// ============================================================

let audioCtx: AudioContext | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let proceduralSfxBus: GainNode | null = null;
let masterLimiter: DynamicsCompressorNode | null = null;
let unlockBound = false;
let visibilityBound = false;
let suspendedByVisibility = false;

function isTabHiddenAndPaused(): boolean {
  return typeof document !== 'undefined' && document.hidden && !settings.backgroundPlay;
}

function effectiveMusicGain(): number {
  if (settings.musicMuted || settings.musicVolume <= 0) return 0;
  return Math.pow(settings.musicVolume, 1.32) * MUSIC_BUS_SCALE;
}

function effectiveSfxGain(): number {
  if (settings.sfxMuted || settings.sfxVolume <= 0) return 0;
  return Math.pow(settings.sfxVolume, 1.32) * SFX_BUS_SCALE;
}

function syncBusGains(smooth = true) {
  if (!audioCtx || !musicBus || !sfxBus) return;
  const now = audioCtx.currentTime;
  const mTarget = effectiveMusicGain();
  const sTarget = effectiveSfxGain();
  try {
    if (smooth) {
      musicBus.gain.setTargetAtTime(mTarget, now, 0.02);
      sfxBus.gain.setTargetAtTime(sTarget, now, 0.02);
    } else {
      musicBus.gain.setValueAtTime(mTarget, now);
      sfxBus.gain.setValueAtTime(sTarget, now);
    }
  } catch {
    /* ignore */
  }
}

function handleVisibilityChange() {
  if (typeof document === 'undefined' || !audioCtx) return;
  if (document.hidden) {
    if (!settings.backgroundPlay && audioCtx.state === 'running') {
      suspendedByVisibility = true;
      audioCtx.suspend().catch(() => {});
    }
  } else if (suspendedByVisibility) {
    suspendedByVisibility = false;
    if (audioCtx.state === 'suspended') {
      audioCtx
        .resume()
        .then(() => {
          musicEngine.onAudioUnlocked();
        })
        .catch(() => {});
    }
  }
}

function bindVisibilityHandler() {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', handleVisibilityChange);
}

function ensureAudioGraph(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!audioCtx) {
      audioCtx = new Ctor();
      masterLimiter = audioCtx.createDynamicsCompressor();
      masterLimiter.threshold.setValueAtTime(-3, audioCtx.currentTime);
      masterLimiter.knee.setValueAtTime(6, audioCtx.currentTime);
      masterLimiter.ratio.setValueAtTime(12, audioCtx.currentTime);
      masterLimiter.attack.setValueAtTime(0.003, audioCtx.currentTime);
      masterLimiter.release.setValueAtTime(0.12, audioCtx.currentTime);
      masterLimiter.connect(audioCtx.destination);

      musicBus = audioCtx.createGain();
      sfxBus = audioCtx.createGain();
      proceduralSfxBus = audioCtx.createGain();
      proceduralSfxBus.gain.setValueAtTime(1.0, audioCtx.currentTime);
      proceduralSfxBus.connect(sfxBus);
      musicBus.connect(masterLimiter);
      sfxBus.connect(masterLimiter);
      syncBusGains(false);
    }
    if (audioCtx.state === 'suspended' && !isTabHiddenAndPaused()) {
      audioCtx
        .resume()
        .then(() => {
          musicEngine.onAudioUnlocked();
        })
        .catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

let uiSfxPreloaded = false;

export function unlockAudio(): void {
  const ctx = ensureAudioGraph();
  if (!ctx || isTabHiddenAndPaused()) return;
  if (!uiSfxPreloaded) {
    uiSfxPreloaded = true;
    preloadSfxIds(UI_SFX_IDS);
    preloadSfxIds(['coinflip', 'coin_prize']);
    void loadAudioBuffer(CARD_SELECT_PART_URL);
  }
  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => {
        musicEngine.onAudioUnlocked();
      })
      .catch(() => {});
  } else {
    musicEngine.onAudioUnlocked();
  }
}

function bindGlobalUnlock() {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const handler = () => {
    unlockAudio();
  };
  window.addEventListener('pointerdown', handler, { passive: true });
  window.addEventListener('keydown', handler, { passive: true });
  window.addEventListener('touchstart', handler, { passive: true });
}

if (typeof window !== 'undefined') {
  bindGlobalUnlock();
  bindVisibilityHandler();
}

export function setMusicVolume(volume: number) {
  const v = clamp01(volume);
  settings = {
    ...settings,
    musicVolume: v,
    musicMuted: v === 0 ? true : false,
  };
  saveSettings();
  syncBusGains(true);
  notifySettings();
  if (v > 0) unlockAudio();
}

export function setSfxVolume(volume: number) {
  const v = clamp01(volume);
  settings = {
    ...settings,
    sfxVolume: v,
    sfxMuted: v === 0 ? true : false,
  };
  saveSettings();
  syncBusGains(true);
  notifySettings();
  if (v > 0) unlockAudio();
}

export function toggleMusicMuted() {
  const nextMuted = !settings.musicMuted;
  settings = {
    ...settings,
    musicMuted: nextMuted,
    musicVolume: !nextMuted && settings.musicVolume <= 0 ? DEFAULT_SETTINGS.musicVolume : settings.musicVolume,
  };
  saveSettings();
  syncBusGains(true);
  notifySettings();
  if (!nextMuted) unlockAudio();
}

export function toggleSfxMuted() {
  const nextMuted = !settings.sfxMuted;
  settings = {
    ...settings,
    sfxMuted: nextMuted,
    sfxVolume: !nextMuted && settings.sfxVolume <= 0 ? DEFAULT_SETTINGS.sfxVolume : settings.sfxVolume,
  };
  saveSettings();
  syncBusGains(true);
  notifySettings();
  if (!nextMuted) unlockAudio();
}

export function setBackgroundPlay(enabled: boolean) {
  settings = {
    ...settings,
    backgroundPlay: !!enabled,
  };
  saveSettings();
  notifySettings();
  if (enabled && suspendedByVisibility && audioCtx && audioCtx.state === 'suspended') {
    suspendedByVisibility = false;
    audioCtx
      .resume()
      .then(() => musicEngine.onAudioUnlocked())
      .catch(() => {});
  } else if (!enabled && typeof document !== 'undefined' && document.hidden && audioCtx && audioCtx.state === 'running') {
    suspendedByVisibility = true;
    audioCtx.suspend().catch(() => {});
  }
}

export function toggleBackgroundPlay() {
  setBackgroundPlay(!settings.backgroundPlay);
}

/** Backwards-compatible helpers */
export function setSoundEnabled(on: boolean) {
  settings = {
    ...settings,
    musicMuted: !on,
    sfxMuted: !on,
  };
  saveSettings();
  syncBusGains(true);
  notifySettings();
}

export function isSoundEnabled(): boolean {
  return !settings.sfxMuted || !settings.musicMuted;
}

function getSfxCtx(procedural = false): { ctx: AudioContext; out: GainNode } | null {
  if (settings.sfxMuted || settings.sfxVolume <= 0) return null;
  if (isTabHiddenAndPaused()) return null;
  const ctx = ensureAudioGraph();
  if (!ctx || !sfxBus) return null;
  return { ctx, out: procedural && proceduralSfxBus ? proceduralSfxBus : sfxBus };
}

// ============================================================
// AudioBuffer Cache & 404-Resilient Loader
// ============================================================

const decodedBuffers = new Map<string, AudioBuffer>();
const pendingLoads = new Map<string, Promise<AudioBuffer | null>>();
const missingUrls = new Set<string>();

async function loadAudioBuffer(url: string): Promise<AudioBuffer | null> {
  if (missingUrls.has(url)) return null;
  const cached = decodedBuffers.get(url);
  if (cached) return cached;
  const inflight = pendingLoads.get(url);
  if (inflight) return inflight;

  const ctx = ensureAudioGraph();
  if (!ctx || typeof fetch === 'undefined') return null;

  const promise = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        missingUrls.add(url);
        return null;
      }
      const arr = await res.arrayBuffer();
      // Guard against SPA HTML fallback returning 200 text/html for missing files
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        missingUrls.add(url);
        return null;
      }
      const buf = await ctx.decodeAudioData(arr.slice(0));
      decodedBuffers.set(url, buf);
      return buf;
    } catch {
      missingUrls.add(url);
      return null;
    } finally {
      pendingLoads.delete(url);
    }
  })();

  pendingLoads.set(url, promise);
  return promise;
}

export function preloadSfxIds(ids: readonly SfxId[]): void {
  for (const id of ids) {
    const entry = SFX_MANIFEST[id];
    if (entry && !decodedBuffers.has(entry.url) && !missingUrls.has(entry.url)) {
      void loadAudioBuffer(entry.url);
    }
  }
}

export function preloadMusicIds(ids: readonly MusicId[]): void {
  for (const id of ids) {
    const entry = MUSIC_MANIFEST[id];
    if (entry && !decodedBuffers.has(entry.url) && !missingUrls.has(entry.url)) {
      void loadAudioBuffer(entry.url);
    }
  }
}

// ============================================================
// Curved Gain Ramps (Squared / Exponential Ease, never linear)
// ============================================================

const CURVE_STEPS = 48;

function makeSquaredCurve(from: number, to: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(CURVE_STEPS * 4));
  const f = Math.max(0, from);
  const t = Math.max(0, to);
  for (let i = 0; i < CURVE_STEPS; i++) {
    const u = i / (CURVE_STEPS - 1);
    if (t >= f) {
      // Fade in: squared ease-in (u^2)
      curve[i] = f + (t - f) * (u * u);
    } else {
      // Fade out: squared ease-out ((1-u)^2)
      const inv = 1 - u;
      curve[i] = t + (f - t) * (inv * inv);
    }
  }
  return curve;
}

function scheduleCurvedRamp(
  param: AudioParam,
  from: number,
  to: number,
  startTime: number,
  durationSec: number,
) {
  try {
    param.cancelScheduledValues(startTime);
    if (durationSec <= 0.004) {
      param.setValueAtTime(to, startTime);
      return;
    }
    param.setValueAtTime(from, startTime);
    param.setValueCurveAtTime(makeSquaredCurve(from, to), startTime, durationSec);
  } catch {
    try {
      param.setValueAtTime(to, startTime + Math.max(0, durationSec));
    } catch {
      /* ignore */
    }
  }
}

// ============================================================
// Official MP3 SFX Playback + Trim-Aligned Onsets + Layering
// ============================================================

function playOfficialSfxOnce(
  id: SfxId,
  opts?: {
    gainScale?: number;
    delaySec?: number;
    playbackRate?: number;
    fallback?: () => void;
    fallbackDurationMs?: number;
  },
): number {
  const entry = SFX_MANIFEST[id];
  if (!entry) {
    opts?.fallback?.();
    return opts?.fallbackDurationMs ?? 300;
  }
  const sfx = getSfxCtx(false);
  if (!sfx) return entry.activeDurationMs;

  const gainScale = opts?.gainScale ?? 1;
  const delaySec = Math.max(0, opts?.delaySec ?? 0);
  const rawRate = opts?.playbackRate ?? 1;
  const playbackRate = Number.isFinite(rawRate) ? Math.max(0.5, Math.min(2.0, rawRate)) : 1;

  const triggerBuffer = (buf: AudioBuffer, actualDelay: number) => {
    const cur = getSfxCtx(false);
    if (!cur) return;
    try {
      const src = cur.ctx.createBufferSource();
      const g = cur.ctx.createGain();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(playbackRate, cur.ctx.currentTime + Math.max(0, actualDelay));
      const startAt = cur.ctx.currentTime + Math.max(0, actualDelay);
      const offset = Math.min(Math.max(0, entry.trimStartSec), Math.max(0, buf.duration - 0.02));
      g.gain.setValueAtTime(entry.gain * gainScale, startAt);
      src.connect(g);
      g.connect(cur.out);
      src.start(startAt, offset);
    } catch {
      /* audio must never interrupt play */
    }
  };

  const cached = decodedBuffers.get(entry.url);
  if (cached) {
    triggerBuffer(cached, delaySec);
    return entry.activeDurationMs;
  }

  if (missingUrls.has(entry.url)) {
    if (opts?.fallback) {
      if (delaySec > 0) {
        window.setTimeout(() => opts.fallback?.(), Math.round(delaySec * 1000));
      } else {
        opts.fallback();
      }
    }
    return opts?.fallbackDurationMs ?? 320;
  }

  const reqTime = performance.now();
  void loadAudioBuffer(entry.url).then((buf) => {
    if (!buf) {
      opts?.fallback?.();
      return;
    }
    const elapsedSec = (performance.now() - reqTime) / 1000;
    const remDelay = Math.max(0, delaySec - elapsedSec);
    triggerBuffer(buf, remDelay);
  });
  return entry.activeDurationMs;
}

/**
 * Plays a pool of variant SFX for `targetCount` simultaneous targets:
 * - Picks distinct variants for up to pool.length targets so they play together.
 * - Scales loudness cleanly so multiple simultaneous targets sound clearly louder than 1 target.
 * - Returns the longest active duration in ms among the chosen variants.
 */
function playOfficialSfxPool(
  pool: readonly SfxId[],
  targetCount: number,
  opts?: {
    delaySec?: number;
    extraGain?: number;
    fallback?: () => void;
    fallbackDurationMs?: number;
  },
): number {
  const count = Math.max(1, Math.floor(targetCount));
  const totalBoost = computeMultiTargetGainMultiplier(count) * (opts?.extraGain ?? 1);
  const layerCount = Math.min(count, pool.length);
  const chosen = pickShuffledVariants(pool, layerCount);
  const perLayerScale = totalBoost / Math.sqrt(layerCount);
  let maxDuration = 0;
  chosen.forEach((id, idx) => {
    const dur = playOfficialSfxOnce(id, {
      gainScale: perLayerScale,
      delaySec: opts?.delaySec ?? 0,
      fallback: idx === 0 ? opts?.fallback : undefined,
      fallbackDurationMs: opts?.fallbackDurationMs,
    });
    if (dur > maxDuration) maxDuration = dur;
  });
  return maxDuration;
}

// ============================================================
// Procedural SFX (calibrated to match active-RMS official MP3 SFX)
// ============================================================

function makeNoiseBuffer(ctx: AudioContext, duration: number, decayPower = 2): AudioBuffer {
  const n = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decayPower);
  }
  return buf;
}

/** Light crisp chime played when releasing the SFX volume slider */
export function playSfxPreviewChime() {
  const sfx = getSfxCtx(true);
  if (!sfx) return;
  try {
    const { ctx: c, out } = sfx;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.08);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.38, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.24);
  } catch {
    /* ignore */
  }
}

/** Combat impact thud (procedural, supports multi-target loudness scaling) */
export function playImpactSound(targetCount = 1): number {
  const sfx = getSfxCtx(true);
  if (!sfx) return 180;
  try {
    const { ctx: c, out } = sfx;
    const boost = computeMultiTargetGainMultiplier(targetCount);
    const t = c.currentTime;
    const noise = c.createBufferSource();
    const lp = c.createBiquadFilter();
    const ng = c.createGain();
    noise.buffer = makeNoiseBuffer(c, 0.16, 2.8);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(560, t);
    lp.Q.setValueAtTime(1.8, t);
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.52 * boost, t + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    noise.connect(lp);
    lp.connect(ng);
    ng.connect(out);

    const th = c.createOscillator();
    const tg = c.createGain();
    th.type = 'sine';
    th.frequency.setValueAtTime(132, t);
    th.frequency.exponentialRampToValueAtTime(62, t + 0.13);
    tg.gain.setValueAtTime(0.44 * boost, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    th.connect(tg);
    tg.connect(out);

    noise.start(t);
    noise.stop(t + 0.17);
    th.start(t);
    th.stop(t + 0.15);
  } catch {
    /* audio must never interrupt play */
  }
  return 180;
}

/** Unit destroyed smoke "pumf" sound (procedural fallback if official MP3s are removed) */
export function playPumfSound(targetCount = 1): number {
  const sfx = getSfxCtx(true);
  if (!sfx) return 420;
  try {
    const { ctx: c, out } = sfx;
    const boost = computeMultiTargetGainMultiplier(targetCount);
    const t = c.currentTime;
    const puff = c.createBufferSource();
    const f = c.createBiquadFilter();
    const pg = c.createGain();
    puff.buffer = makeNoiseBuffer(c, 0.42, 1.7);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(980, t);
    f.frequency.exponentialRampToValueAtTime(240, t + 0.4);
    pg.gain.setValueAtTime(0.0001, t);
    pg.gain.exponentialRampToValueAtTime(0.56 * boost, t + 0.018);
    pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    puff.connect(f);
    f.connect(pg);
    pg.connect(out);

    const body = c.createOscillator();
    const bg = c.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(88, t);
    body.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    bg.gain.setValueAtTime(0.38 * boost, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    body.connect(bg);
    bg.connect(out);

    puff.start(t);
    puff.stop(t + 0.43);
    body.start(t);
    body.stop(t + 0.33);
  } catch {
    /* ignore */
  }
  return 420;
}

/** Procedural coin flip fallback if official Coinflip.mp3 is removed */
function playProceduralCoinFlipSound() {
  const sfx = getSfxCtx(true);
  if (!sfx) return;
  try {
    const { ctx: c, out } = sfx;
    const t = c.currentTime;
    [1760, 2637].forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, t + 0.35);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(i === 0 ? 0.32 : 0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.46);
    });
    const land = t + 0.92;
    [1318.5, 1975.5].forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, land);
      g.gain.setValueAtTime(0.0001, land);
      g.gain.exponentialRampToValueAtTime(i === 0 ? 0.36 : 0.20, land + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, land + 0.32);
      osc.connect(g);
      g.connect(out);
      osc.start(land);
      osc.stop(land + 0.34);
    });
  } catch {
    /* ignore */
  }
}

/** Preload both coin flip and coin prize audio buffers ahead of the flip animation */
export function preloadCoinFlipAudio(): void {
  preloadSfxIds(['coinflip', 'coin_prize']);
}

/** Game start coin flip: official AB Epic Coinflip.mp3 synced to animation speed */
export function playCoinFlipSound(playbackRate = 1): number {
  return playOfficialSfxOnce('coinflip', {
    playbackRate,
    fallback: playProceduralCoinFlipSound,
    fallbackDurationMs: 1724,
  });
}

/** Game start coin reveal chime: Wheel of Fortune main prize MP3 (plays for both first & second) */
export function playCoinPrizeSound(): number {
  return playOfficialSfxOnce('coin_prize', {
    fallbackDurationMs: 1230,
  });
}

/** Stun SFX: official AB Epic Stun.mp3 (scales louder for multi-target stuns) */
export function playStunSound(targetCount = 1): number {
  const boost = computeMultiTargetGainMultiplier(targetCount);
  return playOfficialSfxOnce('stun', { gainScale: boost, fallbackDurationMs: 400 });
}

/**
 * Destroy-effect SFX (Destroyed 1–3 ONLY):
 * Used exclusively for destroy EFFECTS (e.g., Hot chili, sigil expiry/destruction),
 * NEVER for normal HP <= 0 unit deaths.
 */
export function playEffectDestroySound(targetCount = 1): number {
  return playOfficialSfxPool(DESTROY_SFX_POOL, targetCount, {
    fallback: () => playPumfSound(targetCount),
    fallbackDurationMs: 420,
  });
}

/**
 * Unit-destroyed SFX (Bird destroyed / Pig destroyed ONLY):
 * Played whenever a bird or pig is destroyed (after Destroyed 1–3 if destroyed by an effect).
 */
export function playUnitDestroyedSound(destroyedSides: readonly Side[]): number {
  if (destroyedSides.length === 0) return 0;
  const birdCount = destroyedSides.filter((s) => s === 'B').length;
  const pigCount = destroyedSides.filter((s) => s === 'P').length;
  let maxDur = 0;
  if (birdCount > 0) {
    const d = playOfficialSfxOnce('bird_destroyed', {
      gainScale: computeMultiTargetGainMultiplier(birdCount),
      fallback: () => playPumfSound(birdCount),
      fallbackDurationMs: 420,
    });
    if (d > maxDur) maxDur = d;
  }
  if (pigCount > 0) {
    const d = playOfficialSfxOnce('pig_destroyed', {
      gainScale: computeMultiTargetGainMultiplier(pigCount),
      fallback: () => playPumfSound(pigCount),
      fallbackDurationMs: 420,
    });
    if (d > maxDur) maxDur = d;
  }
  return maxDur;
}

/**
 * Backwards-compatible wrapper for direct calls that only destroy units via HP <= 0.
 */
export function playDestroySounds(destroyedSides: readonly Side[]): number {
  return playUnitDestroyedSound(destroyedSides);
}

/**
 * Nest or Castle takes damage (or lethal defeat).
 * If the base has Shielded active, plays Metal hit/damage instead of Base hit 1–3.
 * Returns active sound duration in ms so callers can chain 4+ damage cheers strictly after it finishes.
 */
export function playBaseHitSound(opts?: {
  lethal?: boolean;
  shielded?: boolean;
  count?: number;
  delaySec?: number;
}): number {
  const lethal = !!opts?.lethal;
  const shielded = !!opts?.shielded;
  const count = Math.max(1, opts?.count ?? 1);
  const delaySec = opts?.delaySec ?? 0;

  if (shielded) {
    const shieldDur = playOfficialSfxPool(SHIELDED_HIT_SFX_POOL, count, {
      delaySec,
      fallback: () => playImpactSound(count),
      fallbackDurationMs: 260,
    });
    if (lethal) {
      const defeatDur = playOfficialSfxOnce('base_defeated', {
        gainScale: computeMultiTargetGainMultiplier(count),
        delaySec,
        fallback: () => playImpactSound(count),
        fallbackDurationMs: 450,
      });
      return Math.max(shieldDur, defeatDur);
    }
    return shieldDur;
  }

  if (lethal) {
    return playOfficialSfxOnce('base_defeated', {
      gainScale: computeMultiTargetGainMultiplier(count),
      delaySec,
      fallback: () => playImpactSound(count),
      fallbackDurationMs: 450,
    });
  }
  return playOfficialSfxPool(BASE_HIT_SFX_POOL, count, {
    delaySec,
    fallback: () => playImpactSound(count),
    fallbackDurationMs: 260,
  });
}

/**
 * Plays a random Bird Cheer (1–3) when Castle takes 4+ damage, or Pig Cheer (1–3)
 * when Nest takes 4+ damage. Call strictly AFTER Base hit / Base defeated finishes.
 */
export function playBaseCheerSound(cheeringSide: Side): number {
  const pool = cheeringSide === 'B' ? BIRD_CHEER_SFX_POOL : PIG_CHEER_SFX_POOL;
  return playOfficialSfxPool(pool, 1);
}

/** Shielded target takes damage: plays distinct Metal Damage/Hit 2–3 */
export function playShieldedHitSounds(targetCount = 1, opts?: { delaySec?: number }): number {
  return playOfficialSfxPool(SHIELDED_HIT_SFX_POOL, targetCount, {
    delaySec: opts?.delaySec ?? 0,
    fallback: () => playImpactSound(targetCount),
    fallbackDurationMs: 260,
  });
}

/** Immediate Piercing unit impact: Thorns Trigger (with optional Metal hit/damage if enemy is also Shielded) */
export function playPiercingUnitImpact(opts?: {
  unitCount?: number;
  shieldedUnitCount?: number;
}): number {
  const unitCount = Math.max(1, opts?.unitCount ?? 1);
  const shieldedUnitCount = Math.max(0, opts?.shieldedUnitCount ?? 0);
  let dur = playOfficialSfxOnce('thorns_trigger', {
    gainScale: computeMultiTargetGainMultiplier(unitCount),
    fallback: () => playImpactSound(unitCount),
    fallbackDurationMs: 280,
  });
  if (shieldedUnitCount > 0) {
    const sDur = playShieldedHitSounds(shieldedUnitCount);
    if (sDur > dur) dur = sDur;
  }
  return dur;
}

/** Delayed Piercing carryover impact on enemy Nest/Castle: Auracurse + Base hit / Base defeated / Shielded Metal */
export function playPiercingBaseImpact(opts: {
  lethal: boolean;
  shielded?: boolean;
  baseCount?: number;
}): { auraDurationMs: number; baseHitDurationMs: number } {
  const baseCount = Math.max(1, opts.baseCount ?? 1);
  const auraDurationMs = playOfficialSfxOnce('auracurse', {
    gainScale: computeMultiTargetGainMultiplier(baseCount),
    fallbackDurationMs: 320,
  });
  const baseHitDurationMs = playBaseHitSound({
    lethal: opts.lethal,
    shielded: opts.shielded,
    count: baseCount,
  });
  return { auraDurationMs, baseHitDurationMs };
}

/**
 * Legacy helper retained for compatibility: schedules Thorns Trigger at t=0 and
 * Auracurse + Base hit at t=0.12s.
 */
export function playPiercingHitSequence(opts: {
  lethal: boolean;
  shieldedUnit?: boolean;
  shieldedBase?: boolean;
  unitCount?: number;
  baseCount?: number;
}) {
  const unitCount = Math.max(1, opts.unitCount ?? 1);
  const baseCount = Math.max(1, opts.baseCount ?? 1);
  playPiercingUnitImpact({
    unitCount,
    shieldedUnitCount: opts.shieldedUnit ? unitCount : 0,
  });
  playOfficialSfxOnce('auracurse', {
    gainScale: computeMultiTargetGainMultiplier(baseCount),
    delaySec: 0.12,
  });
  playBaseHitSound({
    lethal: opts.lethal,
    shielded: opts.shieldedBase,
    count: baseCount,
    delaySec: 0.12,
  });
}

/** Bubble trait popped when negating incoming damage */
export function playBubbleBreakSound(targetCount = 1): number {
  return playOfficialSfxOnce('bubblebreak', {
    gainScale: computeMultiTargetGainMultiplier(targetCount),
  });
}

// ============================================================
// Official UI Sound Effects (AB Go! & AB Epic)
// ============================================================

/** Pass / React / Fight button (only when clicked while active & clickable) */
export function playUiDismiss(): number {
  return playOfficialSfxOnce('ui_dismiss');
}

/** Sliding over to a new screen (Collection, HP Tracker, Card Designer, menu sub-screens) */
export function playUiScreenIn(): number {
  return playOfficialSfxOnce('ui_screen_in');
}

/** Going back from a screen to the previous menu */
export function playUiScreenOut(): number {
  return playOfficialSfxOnce('ui_screen_out');
}

/** Opening Settings or any modal / pop-up */
export function playUiPopupEnter(): number {
  return playOfficialSfxOnce('ui_popup_enter');
}

/** Exiting Settings or any modal / pop-up */
export function playUiPopupLeave(): number {
  return playOfficialSfxOnce('ui_popup_leave');
}

/** Selecting any non-screen, non-popup, non-card UI control (in-match or menus) */
export function playUiTabSelect(): number {
  return playOfficialSfxOnce('ui_tab_select');
}

/** Swapping a card during Starting Hand / Mulligan */
export function playUiGenSelect(): number {
  return playOfficialSfxOnce('ui_gen_select');
}

interface ActiveGameOverSfx {
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  gainValue: number;
  stopTimer: number | null;
}

let activeGameOverSfx: ActiveGameOverSfx | null = null;
let gameOverSfxSeq = 0;

function disposeGameOverSfx(handle: ActiveGameOverSfx): void {
  if (handle.stopTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(handle.stopTimer);
    handle.stopTimer = null;
  }
  try {
    handle.source.onended = null;
    handle.source.stop();
  } catch {
    /* already stopped */
  }
  try {
    handle.source.disconnect();
    handle.gainNode.disconnect();
  } catch {
    /* ignore */
  }
}

export function stopGameOverSfx(): void {
  gameOverSfxSeq++;
  const cur = activeGameOverSfx;
  if (!cur) return;
  activeGameOverSfx = null;
  const ctx = audioCtx;
  if (ctx && ctx.state === 'running') {
    const now = ctx.currentTime;
    const currentVal = Math.max(0, Math.min(cur.gainValue, cur.gainNode.gain.value || cur.gainValue));
    scheduleCurvedRamp(cur.gainNode.gain, currentVal, 0, now, 0.14);
    if (typeof window !== 'undefined') {
      cur.stopTimer = window.setTimeout(() => disposeGameOverSfx(cur), 180);
      return;
    }
  }
  disposeGameOverSfx(cur);
}

/** Plays Win / Draw fanfare strictly on the SFX bus (controlled by SFX volume & mute, not Music) */
export function playGameOverSfx(id: SfxId): void {
  const entry = SFX_MANIFEST[id];
  if (!entry) return;
  stopGameOverSfx();
  const sfx = getSfxCtx(false);
  if (!sfx) return;
  const seq = ++gameOverSfxSeq;

  const launch = (buf: AudioBuffer) => {
    if (seq !== gameOverSfxSeq) return;
    const cur = getSfxCtx(false);
    if (!cur) return;
    try {
      const source = cur.ctx.createBufferSource();
      const gainNode = cur.ctx.createGain();
      source.buffer = buf;
      const startAt = cur.ctx.currentTime;
      const offset = Math.min(Math.max(0, entry.trimStartSec), Math.max(0, buf.duration - 0.02));
      gainNode.gain.setValueAtTime(entry.gain, startAt);
      source.connect(gainNode);
      gainNode.connect(cur.out);
      source.start(startAt, offset);
      const handle: ActiveGameOverSfx = {
        source,
        gainNode,
        gainValue: entry.gain,
        stopTimer: null,
      };
      source.onended = () => {
        if (activeGameOverSfx === handle) {
          activeGameOverSfx = null;
          disposeGameOverSfx(handle);
        }
      };
      activeGameOverSfx = handle;
    } catch {
      /* audio must never interrupt play */
    }
  };

  const cached = decodedBuffers.get(entry.url);
  if (cached) {
    launch(cached);
    return;
  }
  if (missingUrls.has(entry.url)) return;
  void loadAudioBuffer(entry.url).then((buf) => {
    if (buf) launch(buf);
  });
}

let lastUiErrorPlayedAt = 0;

/** Angry Birds Epic error buzz for disallowed actions & internal game/network errors */
export function playUiError(): number {
  const now = Date.now();
  if (now - lastUiErrorPlayedAt < 90) return 0;
  lastUiErrorPlayedAt = now;
  return playOfficialSfxOnce('ui_error');
}

/** Bouncy pop entrance sound for birds & pigs landing in a lane */
export function playUnitPopSound() {
  const sfx = getSfxCtx(true);
  if (!sfx) return;
  try {
    const { ctx: c, out } = sfx;
    const t = c.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(520 * jitter, t + 0.065);
    osc.frequency.exponentialRampToValueAtTime(340 * jitter, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.48, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g);
    g.connect(out);

    const tap = c.createBufferSource();
    const bp = c.createBiquadFilter();
    const tg = c.createGain();
    tap.buffer = makeNoiseBuffer(c, 0.06, 3.2);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, t);
    tg.gain.setValueAtTime(0.30, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    tap.connect(bp);
    bp.connect(tg);
    tg.connect(out);

    osc.start(t);
    osc.stop(t + 0.19);
    tap.start(t);
    tap.stop(t + 0.065);
  } catch {
    /* ignore */
  }
}

/** Resonant chime-pop sound for sigils entering a slot */
export function playSigilPopSound() {
  const sfx = getSfxCtx(true);
  if (!sfx) return;
  try {
    const { ctx: c, out } = sfx;
    const t = c.currentTime;
    const freqs = [440, 659.25, 880];
    freqs.forEach((f, idx) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      const start = t + idx * 0.035;
      osc.frequency.setValueAtTime(f * 0.85, start);
      osc.frequency.exponentialRampToValueAtTime(f, start + 0.06);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.34, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    /* ignore */
  }
}

/** Sparkly pop-whoosh sound for tricks activating above target or center board */
export function playTrickSound() {
  const sfx = getSfxCtx(true);
  if (!sfx) return;
  try {
    const { ctx: c, out } = sfx;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.09);
    osc.frequency.exponentialRampToValueAtTime(510, t + 0.22);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.46, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    osc.connect(g);
    g.connect(out);

    const whoosh = c.createBufferSource();
    const hp = c.createBiquadFilter();
    const wg = c.createGain();
    whoosh.buffer = makeNoiseBuffer(c, 0.2, 2.0);
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1400, t);
    hp.frequency.exponentialRampToValueAtTime(2800, t + 0.16);
    wg.gain.setValueAtTime(0.0001, t);
    wg.gain.exponentialRampToValueAtTime(0.34, t + 0.03);
    wg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    whoosh.connect(hp);
    hp.connect(wg);
    wg.connect(out);

    osc.start(t);
    osc.stop(t + 0.26);
    whoosh.start(t);
    whoosh.stop(t + 0.21);
  } catch {
    /* ignore */
  }
}

/** Crisp paper card slide & flip flick when drawing a card */
export function playCardDrawSound() {
  const sfx = getSfxCtx(true);
  if (!sfx) return;
  try {
    const { ctx: c, out } = sfx;
    const t = c.currentTime;
    const slide = c.createBufferSource();
    const bp = c.createBiquadFilter();
    const sg = c.createGain();
    slide.buffer = makeNoiseBuffer(c, 0.16, 1.5);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, t);
    bp.frequency.exponentialRampToValueAtTime(3200, t + 0.14);
    bp.Q.setValueAtTime(1.2, t);
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.exponentialRampToValueAtTime(0.38, t + 0.03);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    slide.connect(bp);
    bp.connect(sg);
    sg.connect(out);

    const flick = c.createOscillator();
    const fg = c.createGain();
    flick.type = 'triangle';
    flick.frequency.setValueAtTime(620, t + 0.08);
    flick.frequency.exponentialRampToValueAtTime(920, t + 0.13);
    fg.gain.setValueAtTime(0.0001, t + 0.08);
    fg.gain.exponentialRampToValueAtTime(0.24, t + 0.095);
    fg.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    flick.connect(fg);
    fg.connect(out);

    slide.start(t);
    slide.stop(t + 0.17);
    flick.start(t + 0.08);
    flick.stop(t + 0.15);
  } catch {
    /* ignore */
  }
}

/** F#5 (739.99 Hz) tone fading over ~0.7s when a unit's Atk or HP increases */
export function playStatBoostSound() {
  const sfx = getSfxCtx(true);
  if (!sfx) return;
  try {
    const { ctx: c, out } = sfx;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(739.99, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.46, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.72);
  } catch {
    /* ignore */
  }
}

/** Cartoony shrink-ray + escaping potion air hiss sound when a unit's Atk or HP is reduced */
export function playStatDebuffSound() {
  const sfx = getSfxCtx(true);
  if (!sfx) return;
  try {
    const { ctx: c, out } = sfx;
    const t = c.currentTime;

    const hiss = c.createBufferSource();
    const bp = c.createBiquadFilter();
    const hg = c.createGain();
    hiss.buffer = makeNoiseBuffer(c, 0.38, 1.35);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400, t);
    bp.frequency.exponentialRampToValueAtTime(880, t + 0.35);
    bp.Q.setValueAtTime(2.3, t);
    hg.gain.setValueAtTime(0.0001, t);
    hg.gain.exponentialRampToValueAtTime(0.28, t + 0.025);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    hiss.connect(bp);
    bp.connect(hg);
    hg.connect(out);

    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(210, t + 0.36);

    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(22, t);
    lfoGain.gain.setValueAtTime(24, t);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.34, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.39);
    osc.connect(g);
    g.connect(out);

    const sub = c.createOscillator();
    const sg = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(320, t);
    sub.frequency.exponentialRampToValueAtTime(125, t + 0.34);
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.exponentialRampToValueAtTime(0.24, t + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    sub.connect(sg);
    sg.connect(out);

    hiss.start(t);
    hiss.stop(t + 0.39);
    lfo.start(t);
    lfo.stop(t + 0.43);
    osc.start(t);
    osc.stop(t + 0.43);
    sub.start(t);
    sub.stop(t + 0.37);
  } catch {
    /* ignore */
  }
}

/** Start-of-round "buh-da-bing!" cue on rosewood marimba at 120 BPM */
export function playRoundStartMelody() {
  const sfx = getSfxCtx(true);
  if (!sfx) return;
  try {
    const { ctx: c, out } = sfx;
    const startAt = c.currentTime + 0.015;
    const sixteenth = 0.125;
    const halfNote = 1.0;

    const strikeMarimba = (hz: number, when: number, duration: number, peak: number) => {
      const fund = c.createOscillator();
      const fg = c.createGain();
      fund.type = 'sine';
      fund.frequency.setValueAtTime(hz, when);
      fg.gain.setValueAtTime(0.0001, when);
      fg.gain.exponentialRampToValueAtTime(peak, when + 0.004);
      fg.gain.exponentialRampToValueAtTime(peak * 0.45, when + Math.min(0.14, duration * 0.45));
      fg.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      fund.connect(fg);
      fg.connect(out);
      fund.start(when);
      fund.stop(when + duration + 0.02);

      const overtone = c.createOscillator();
      const og = c.createGain();
      const overDur = Math.min(0.13, duration * 0.5);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(hz * 4, when);
      og.gain.setValueAtTime(0.0001, when);
      og.gain.exponentialRampToValueAtTime(peak * 0.16, when + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, when + overDur);
      overtone.connect(og);
      og.connect(out);
      overtone.start(when);
      overtone.stop(when + overDur + 0.015);

      const knock = c.createOscillator();
      const kg = c.createGain();
      knock.type = 'triangle';
      knock.frequency.setValueAtTime(hz * 2.5, when);
      knock.frequency.exponentialRampToValueAtTime(hz * 1.1, when + 0.014);
      kg.gain.setValueAtTime(0.0001, when);
      kg.gain.exponentialRampToValueAtTime(peak * 0.14, when + 0.002);
      kg.gain.exponentialRampToValueAtTime(0.0001, when + 0.018);
      knock.connect(kg);
      kg.connect(out);
      knock.start(when);
      knock.stop(when + 0.022);
    };

    strikeMarimba(783.99, startAt, sixteenth + 0.06, 0.34);
    strikeMarimba(932.33, startAt + sixteenth, sixteenth + 0.06, 0.36);
    strikeMarimba(1046.5, startAt + sixteenth * 2, halfNote, 0.40);
  } catch {
    /* ignore */
  }
}

/** React entry sound: Confetti cannon (big boom & bass) + Thunder + Cartoon electricity surge (~0.88s) */
export function playReactThunderSound(): number {
  const sfx = getSfxCtx(true);
  if (!sfx) return 860;
  try {
    const { ctx: c, out } = sfx;
    const t = c.currentTime;

    // Warm soft-clipper bus: louder than normal SFX to grab attention without ever sounding harsh/obnoxious
    const shaper = c.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 255 - 1;
      curve[i] = Math.tanh(x * 1.45);
    }
    shaper.curve = curve;
    const cueOut = c.createGain();
    cueOut.gain.setValueAtTime(1.26, t);
    shaper.connect(cueOut);
    cueOut.connect(out);

    // 1. CONFETTI CANNON BOOM (deep pressurized cannon punch + celebratory confetti burst)
    const cannonSub = c.createOscillator();
    const cannonSubG = c.createGain();
    cannonSub.type = 'sine';
    cannonSub.frequency.setValueAtTime(168, t);
    cannonSub.frequency.exponentialRampToValueAtTime(52, t + 0.14);
    cannonSub.frequency.exponentialRampToValueAtTime(34, t + 0.42);
    cannonSubG.gain.setValueAtTime(0.0001, t);
    cannonSubG.gain.exponentialRampToValueAtTime(1.25, t + 0.008);
    cannonSubG.gain.exponentialRampToValueAtTime(0.42, t + 0.16);
    cannonSubG.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    cannonSub.connect(cannonSubG);
    cannonSubG.connect(shaper);
    cannonSub.start(t);
    cannonSub.stop(t + 0.47);

    // Hollow cannon barrel "THOOM-POP!" body
    const barrel = c.createOscillator();
    const barrelG = c.createGain();
    barrel.type = 'triangle';
    barrel.frequency.setValueAtTime(295, t);
    barrel.frequency.exponentialRampToValueAtTime(92, t + 0.085);
    barrel.frequency.exponentialRampToValueAtTime(58, t + 0.22);
    barrelG.gain.setValueAtTime(0.0001, t);
    barrelG.gain.exponentialRampToValueAtTime(0.85, t + 0.005);
    barrelG.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    barrel.connect(barrelG);
    barrelG.connect(shaper);
    barrel.start(t);
    barrel.stop(t + 0.26);

    // Pressurized air blast + bright confetti paper spray flutter
    const blastNoise = c.createBufferSource();
    blastNoise.buffer = makeNoiseBuffer(c, 0.26, 2.2);
    const blastBp = c.createBiquadFilter();
    blastBp.type = 'bandpass';
    blastBp.frequency.setValueAtTime(1150, t);
    blastBp.frequency.exponentialRampToValueAtTime(380, t + 0.22);
    blastBp.Q.setValueAtTime(0.9, t);
    const blastG = c.createGain();
    blastG.gain.setValueAtTime(0.0001, t);
    blastG.gain.exponentialRampToValueAtTime(1.05, t + 0.006);
    blastG.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    blastNoise.connect(blastBp);
    blastBp.connect(blastG);
    blastG.connect(shaper);
    blastNoise.start(t);
    blastNoise.stop(t + 0.27);

    const confettiDur = 0.34;
    const confettiLen = Math.max(1, Math.floor(c.sampleRate * confettiDur));
    const confettiBuf = c.createBuffer(1, confettiLen, c.sampleRate);
    const cData = confettiBuf.getChannelData(0);
    for (let i = 0; i < confettiLen; i++) {
      const p = i / confettiLen;
      // Fluttering paper-confetti sparkle modulation
      const flutter = 0.55 + 0.45 * Math.sin(p * Math.PI * 26);
      cData[i] = (Math.random() * 2 - 1) * flutter * Math.pow(1 - p, 1.55);
    }
    const confetti = c.createBufferSource();
    confetti.buffer = confettiBuf;
    const confettiHp = c.createBiquadFilter();
    confettiHp.type = 'bandpass';
    confettiHp.frequency.setValueAtTime(3600, t + 0.01);
    confettiHp.frequency.exponentialRampToValueAtTime(2100, t + confettiDur);
    confettiHp.Q.setValueAtTime(0.75, t + 0.01);
    const confettiG = c.createGain();
    confettiG.gain.setValueAtTime(0.0001, t + 0.008);
    confettiG.gain.exponentialRampToValueAtTime(0.62, t + 0.025);
    confettiG.gain.exponentialRampToValueAtTime(0.0001, t + confettiDur);
    confetti.connect(confettiHp);
    confettiHp.connect(confettiG);
    confettiG.connect(shaper);
    confetti.start(t + 0.008);
    confetti.stop(t + confettiDur + 0.02);

    // 2. ROLLING THUNDERCLAP (deep rumbling swell with secondary roll)
    const thunderDur = 0.84;
    const thunder = c.createBufferSource();
    thunder.buffer = makeNoiseBuffer(c, thunderDur, 1.12);
    const thunderLp = c.createBiquadFilter();
    thunderLp.type = 'lowpass';
    thunderLp.frequency.setValueAtTime(780, t + 0.025);
    thunderLp.frequency.exponentialRampToValueAtTime(140, t + thunderDur);
    thunderLp.Q.setValueAtTime(1.3, t + 0.025);
    const thunderG = c.createGain();
    thunderG.gain.setValueAtTime(0.0001, t + 0.025);
    thunderG.gain.exponentialRampToValueAtTime(1.18, t + 0.065);
    thunderG.gain.exponentialRampToValueAtTime(0.54, t + 0.20);
    thunderG.gain.exponentialRampToValueAtTime(0.86, t + 0.29);
    thunderG.gain.exponentialRampToValueAtTime(0.0001, t + thunderDur + 0.02);
    thunder.connect(thunderLp);
    thunderLp.connect(thunderG);
    thunderG.connect(shaper);
    thunder.start(t + 0.025);
    thunder.stop(t + thunderDur + 0.04);

    // Low thunder tail weight
    const thunderSub = c.createOscillator();
    const thunderSubG = c.createGain();
    thunderSub.type = 'triangle';
    thunderSub.frequency.setValueAtTime(98, t + 0.04);
    thunderSub.frequency.exponentialRampToValueAtTime(38, t + 0.78);
    thunderSubG.gain.setValueAtTime(0.0001, t + 0.04);
    thunderSubG.gain.exponentialRampToValueAtTime(0.68, t + 0.11);
    thunderSubG.gain.exponentialRampToValueAtTime(0.0001, t + 0.82);
    thunderSub.connect(thunderSubG);
    thunderSubG.connect(shaper);
    thunderSub.start(t + 0.04);
    thunderSub.stop(t + 0.84);

    // 3. CARTOON ELECTRICITY SURGE (playful FM zap-arc + 3 quick spark zips)
    const zapFilter = c.createBiquadFilter();
    zapFilter.type = 'bandpass';
    zapFilter.frequency.setValueAtTime(1650, t + 0.02);
    zapFilter.frequency.exponentialRampToValueAtTime(980, t + 0.44);
    zapFilter.Q.setValueAtTime(1.2, t + 0.02);
    zapFilter.connect(shaper);

    const carrier = c.createOscillator();
    const mod = c.createOscillator();
    const modGain = c.createGain();
    const zapG = c.createGain();
    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(420, t + 0.02);
    carrier.frequency.exponentialRampToValueAtTime(1120, t + 0.11);
    carrier.frequency.exponentialRampToValueAtTime(540, t + 0.24);
    carrier.frequency.exponentialRampToValueAtTime(860, t + 0.31);
    carrier.frequency.exponentialRampToValueAtTime(360, t + 0.45);
    mod.type = 'square';
    mod.frequency.setValueAtTime(46, t + 0.02);
    mod.frequency.exponentialRampToValueAtTime(68, t + 0.22);
    mod.frequency.exponentialRampToValueAtTime(34, t + 0.45);
    modGain.gain.setValueAtTime(210, t + 0.02);
    modGain.gain.exponentialRampToValueAtTime(60, t + 0.45);
    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    zapG.gain.setValueAtTime(0.0001, t + 0.02);
    zapG.gain.exponentialRampToValueAtTime(0.56, t + 0.045);
    zapG.gain.exponentialRampToValueAtTime(0.24, t + 0.18);
    zapG.gain.exponentialRampToValueAtTime(0.44, t + 0.26);
    zapG.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
    carrier.connect(zapG);
    zapG.connect(zapFilter);
    mod.start(t + 0.02);
    mod.stop(t + 0.47);
    carrier.start(t + 0.02);
    carrier.stop(t + 0.47);

    // Quick cartoon spark zips
    [
      { at: 0.035, f0: 2100, f1: 740, dur: 0.075, peak: 0.34 },
      { at: 0.145, f0: 1450, f1: 2650, dur: 0.07, peak: 0.28 },
      { at: 0.255, f0: 2300, f1: 920, dur: 0.085, peak: 0.24 },
    ].forEach(({ at, f0, f1, dur, peak }) => {
      const spark = c.createOscillator();
      const sg = c.createGain();
      spark.type = 'triangle';
      spark.frequency.setValueAtTime(f0, t + at);
      spark.frequency.exponentialRampToValueAtTime(f1, t + at + dur);
      sg.gain.setValueAtTime(0.0001, t + at);
      sg.gain.exponentialRampToValueAtTime(peak, t + at + 0.008);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      spark.connect(sg);
      sg.connect(shaper);
      spark.start(t + at);
      spark.stop(t + at + dur + 0.01);
    });
  } catch {
    /* ignore */
  }
  return 860;
}

// ============================================================
// Adaptive Music Engine (Multi-Series + Main Menu Pool + Curved Fades)
// ============================================================

interface ActiveMusicDeck {
  trackId: MusicId;
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  targetGain: number;
  startedAtCtxTime: number;
  startOffsetSec: number;
  durationSec: number;
  loop: boolean;
  stopTimer: number | null;
}

type MusicContextMode =
  | 'silent'
  | 'main_menu'
  | 'menu_side'
  | 'hp_tracker'
  | 'mulligan'
  | 'round'
  | 'react_pending'
  | 'react'
  | 'combat'
  | 'game_over';

class AdaptiveMusicEngine {
  private activeDeck: ActiveMusicDeck | null = null;
  private outgoingDecks = new Set<ActiveMusicDeck>();
  private savedPositions = new Map<MusicId, number>();
  private transitionSeq = 0;
  private pendingStartTimer: number | null = null;
  private pendingReactTimer: number | null = null;

  private mode: MusicContextMode = 'silent';
  private desiredTrackId: MusicId | null = null;
  private desiredPlan: FadePlan | null = null;

  // Main Menu Theme Pool state (persists across menu/collection; rotates only after completed matches)
  private mainMenuThemeId: MusicId | null = null;
  private rotateMenuThemeNextEnter = false;

  // HP Tracker tabletop session series state
  private hpTrackerRandomSeries: SeriesId | null = null;
  private hpTrackerLowHp = false;

  // Per-match state
  private matchGameId: string | null = null;
  private seriesId: SeriesId = ALL_SERIES_IDS[0];
  private reactCount = 0;
  private lastReactRound: number | null = null;
  private lastRound = 1;
  private lowHp = false;
  private gameOverPlayedForId: string | null = null;

  public getActiveSeries(): SeriesId {
    return this.seriesId;
  }

  public getMainMenuThemeId(): MusicId | null {
    return this.mainMenuThemeId;
  }

  public startMatchSession(gameId: string, syncedSeed?: number): SeriesId {
    const forcedSeries = syncedSeed != null ? pickSyncedSeriesId(syncedSeed) : undefined;
    if (this.matchGameId === gameId) {
      if (forcedSeries && this.seriesId !== forcedSeries) {
        this.seriesId = forcedSeries;
      }
      return this.seriesId;
    }
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const rec = resolveMatchMusicRecord(gameId, storage, Math.random, Date.now(), forcedSeries);
    this.matchGameId = gameId;
    this.seriesId = forcedSeries ?? rec.seriesId;
    this.reactCount = rec.reactCount;
    this.lastReactRound = rec.lastReactRound;
    this.lastRound = 1;
    this.lowHp = false;
    this.gameOverPlayedForId = null;
    // Preserve saved Main Menu position only if we don't end up completing the match; clear match track offsets
    const savedMenuPos = this.mainMenuThemeId ? this.savedPositions.get(this.mainMenuThemeId) : undefined;
    this.savedPositions.clear();
    if (this.mainMenuThemeId && typeof savedMenuPos === 'number') {
      this.savedPositions.set(this.mainMenuThemeId, savedMenuPos);
    }

    // Background-preload core match SFX & chosen series tracks so transitions stay instant
    preloadSfxIds((Object.keys(SFX_MANIFEST) as SfxId[]).filter((id) => !GAME_OVER_SFX_IDS.includes(id)));
    const seriesTracks = getUniqueSeriesTracks(this.seriesId);
    preloadMusicIds([
      seriesTracks[0],
      'react_1',
      'new_pork_city',
      'intermission',
      ...seriesTracks.slice(1),
      'react_2',
      'react_3',
      'react_4',
    ]);
    return this.seriesId;
  }

  public resetMatchSession(): void {
    this.matchGameId = null;
    this.reactCount = 0;
    this.lastReactRound = null;
    this.lastRound = 1;
    this.lowHp = false;
    this.gameOverPlayedForId = null;
    this.cancelPendingReact();
    stopGameOverSfx();
  }

  private advanceReactCountForRound(round?: number, syncedReactCount?: number): void {
    const r = typeof round === 'number' && Number.isFinite(round) ? Math.floor(round) : null;
    if (typeof syncedReactCount === 'number' && Number.isFinite(syncedReactCount) && syncedReactCount > 0) {
      this.reactCount = Math.floor(syncedReactCount);
      if (r !== null) this.lastReactRound = r;
    } else {
      if (r !== null && this.lastReactRound === r && this.reactCount > 0) {
        return;
      }
      this.reactCount = Math.max(1, this.reactCount + 1);
      if (r !== null) this.lastReactRound = r;
    }
    if (this.matchGameId) {
      const storage = typeof window !== 'undefined' ? window.localStorage : null;
      saveMatchMusicRecord(
        this.matchGameId,
        { seriesId: this.seriesId, reactCount: this.reactCount, lastReactRound: this.lastReactRound },
        storage,
      );
    }
  }

  /**
   * Call ONLY when a match finishes naturally (win/loss/draw, NOT concede or back-to-menu).
   * Next time the player enters the Main Menu, a different random theme will be chosen
   * and the old theme returns to the 14-track pool.
   */
  public markMatchCompletedForMenuRotation(): void {
    this.rotateMenuThemeNextEnter = true;
  }

  /**
   * Plays or continues the active Main Menu theme across Home, PvBot, PvP, and Collection Browse.
   * Smoothly resumes if returning from Deck Editor; rotates ONLY if a match completed naturally.
   */
  public enterMainMenuMusic(): void {
    this.cancelPendingReact();
    stopGameOverSfx();
    if (!this.mainMenuThemeId || this.rotateMenuThemeNextEnter) {
      const prev = this.mainMenuThemeId;
      this.mainMenuThemeId = pickNextMainMenuTheme(prev);
      this.rotateMenuThemeNextEnter = false;
      if (prev) this.savedPositions.delete(prev);
      this.savedPositions.delete(this.mainMenuThemeId);
    }
    const trackId = this.mainMenuThemeId;
    if (this.mode === 'main_menu' && this.desiredTrackId === trackId) {
      this.ensurePlayingIfUnlocked();
      return;
    }
    this.mode = 'main_menu';
    const hasSaved = this.savedPositions.has(trackId);
    this.transitionTo(trackId, hasSaved ? 'resume_main_menu' : 'fresh');
  }

  public setSilent(): void {
    this.cancelPendingReact();
    stopGameOverSfx();
    if (this.mode === 'silent' && !this.activeDeck) {
      setNowPlayingTrack(null);
      return;
    }
    this.mode = 'silent';
    this.desiredTrackId = null;
    this.desiredPlan = null;
    this.cancelPendingStart();
    this.transitionSeq++;
    setNowPlayingTrack(null);
    this.fadeOutActive(computeFadePlan('silence'));
  }

  public setMenuSideMusic(side: Side, syncedSeed?: number): void {
    this.cancelPendingReact();
    stopGameOverSfx();
    const trackId = syncedSeed != null ? pickSyncedDraftTrackId(syncedSeed) : getMenuSideTrackId(side);
    if (this.mode === 'menu_side' && this.desiredTrackId === trackId) {
      this.ensurePlayingIfUnlocked();
      return;
    }
    const leavingMainMenu = this.mode === 'main_menu';
    this.mode = 'menu_side';
    this.transitionTo(trackId, leavingMainMenu ? 'enter_deck_editor' : 'fresh');
  }

  public resetHpTrackerSeries(): void {
    this.hpTrackerRandomSeries = null;
    this.hpTrackerLowHp = false;
  }

  /**
   * Drives adaptive soundtrack progression for the tabletop Nest & Castle HP Tracker
   * using the exact same Round 1–9+ and Low HP (<= 5 HP) rules as online matches.
   */
  public syncHpTrackerMusic(opts: {
    seriesChoice: 'random' | 'off' | SeriesId;
    round: number;
    lowHp: boolean;
    rerollRandom?: boolean;
  }): SeriesId | null {
    this.cancelPendingReact();
    stopGameOverSfx();
    const leavingMainMenu = this.mode === 'main_menu';
    if (opts.seriesChoice === 'off') {
      this.hpTrackerLowHp = opts.lowHp;
      if (this.mode !== 'silent' || this.activeDeck) {
        this.mode = 'silent';
        this.desiredTrackId = null;
        this.desiredPlan = null;
        this.cancelPendingStart();
        this.transitionSeq++;
        setNowPlayingTrack(null);
        this.fadeOutActive(computeFadePlan('silence', { pauseOutgoing: leavingMainMenu }));
      }
      return null;
    }

    let chosenSeries: SeriesId;
    if (opts.seriesChoice === 'random') {
      if (!this.hpTrackerRandomSeries || opts.rerollRandom) {
        const candidates =
          this.hpTrackerRandomSeries && ALL_SERIES_IDS.length > 1
            ? ALL_SERIES_IDS.filter((id) => id !== this.hpTrackerRandomSeries)
            : ALL_SERIES_IDS;
        const idx = Math.min(candidates.length - 1, Math.floor(Math.random() * candidates.length));
        this.hpTrackerRandomSeries = candidates[idx];
      }
      chosenSeries = this.hpTrackerRandomSeries;
    } else {
      chosenSeries = opts.seriesChoice;
    }

    const r = Math.max(1, Math.floor(opts.round));
    const nextTrack = getRoundTrackId(chosenSeries, r, opts.lowHp);
    preloadMusicIds(getUniqueSeriesTracks(chosenSeries));

    if (this.mode === 'hp_tracker' && this.desiredTrackId === nextTrack) {
      this.hpTrackerLowHp = opts.lowHp;
      this.ensurePlayingIfUnlocked();
      return chosenSeries;
    }

    const enteredLowHp = this.mode === 'hp_tracker' && !this.hpTrackerLowHp && opts.lowHp;
    this.hpTrackerLowHp = opts.lowHp;
    this.mode = 'hp_tracker';
    this.transitionTo(
      nextTrack,
      enteredLowHp ? 'low_hp_mid_round' : 'fresh',
      { pauseOutgoing: leavingMainMenu },
    );
    return chosenSeries;
  }

  public enterMulliganMusic(gameId: string, side: Side, syncedSeed?: number): void {
    this.cancelPendingReact();
    stopGameOverSfx();
    this.startMatchSession(gameId, syncedSeed);
    const trackId = syncedSeed != null ? pickSyncedMulliganTrackId(syncedSeed) : getMulliganTrackId(side);
    if (this.mode === 'mulligan' && this.desiredTrackId === trackId) {
      this.ensurePlayingIfUnlocked();
      return;
    }
    const leavingMainMenu = this.mode === 'main_menu';
    this.mode = 'mulligan';
    this.transitionTo(trackId, 'fresh', { pauseOutgoing: leavingMainMenu });
  }

  public enterRoundMusic(
    gameId: string,
    round: number,
    lowHp: boolean,
    from: 'mulligan' | 'combat' | 'empty_combat' | 'react' | 'low_hp' | 'direct',
    syncedSeed?: number,
  ): void {
    this.cancelPendingReact();
    stopGameOverSfx();
    this.startMatchSession(gameId, syncedSeed);
    this.lastRound = Math.max(1, round);
    this.lowHp = lowHp;
    const nextTrack = getRoundTrackId(this.seriesId, this.lastRound, this.lowHp);

    if (from === 'empty_combat') {
      this.mode = 'round';
      if (this.desiredTrackId === nextTrack && this.activeDeck?.trackId === nextTrack) {
        return;
      }
      this.savedPositions.delete(nextTrack);
      this.transitionTo(nextTrack, 'empty_combat_switch');
      return;
    }

    if (from === 'combat') {
      this.mode = 'round';
      const hasSaved = this.savedPositions.has(nextTrack);
      this.transitionTo(nextTrack, hasSaved ? 'leave_combat_resume' : 'leave_combat_fresh');
      return;
    }

    if (from === 'react') {
      this.mode = 'round';
      const hasSaved = this.savedPositions.has(nextTrack);
      this.transitionTo(nextTrack, hasSaved ? 'leave_react_resume' : 'leave_react_fresh');
      return;
    }

    if (from === 'low_hp') {
      if (this.mode !== 'round') return;
      if (this.desiredTrackId === nextTrack) return;
      this.savedPositions.delete(nextTrack);
      this.transitionTo(nextTrack, 'low_hp_mid_round');
      return;
    }

    // From mulligan or direct reconnect
    if (this.mode === 'round' && this.desiredTrackId === nextTrack) {
      this.ensurePlayingIfUnlocked();
      return;
    }
    this.mode = 'round';
    this.savedPositions.delete(nextTrack);
    this.transitionTo(nextTrack, 'fresh');
  }

  /**
   * Immediately pauses & fades out the outgoing round track when React triggers,
   * and schedules React 1–4 to fade in strictly AFTER the React thunder SFX +
   * "REACT!" splash finish (~delayMs). Cancelled automatically if React ends early.
   */
  public enterReactMusicDelayed(
    gameId: string,
    delayMs = 950,
    round?: number,
    syncedSeed?: number,
    syncedReactCount?: number,
  ): void {
    this.startMatchSession(gameId, syncedSeed);
    if (this.mode === 'react' || this.mode === 'react_pending') {
      if (this.mode === 'react') this.ensurePlayingIfUnlocked();
      return;
    }
    this.cancelPendingReact();
    this.cancelPendingStart();
    this.mode = 'react_pending';
    this.desiredTrackId = null;
    this.desiredPlan = null;
    const seq = ++this.transitionSeq;
    setNowPlayingTrack(null);
    this.fadeOutActive(computeFadePlan('pause_for_react'));

    const launchReact = () => {
      this.pendingReactTimer = null;
      if (seq !== this.transitionSeq || this.mode !== 'react_pending') return;
      this.advanceReactCountForRound(round, syncedReactCount);
      this.mode = 'react';
      const trackId = getReactTrackId(this.reactCount);
      this.transitionTo(trackId, 'enter_react_after_splash');
    };

    if (delayMs > 0 && typeof window !== 'undefined') {
      this.pendingReactTimer = window.setTimeout(launchReact, delayMs);
    } else {
      launchReact();
    }
  }

  /** Direct immediate React entry (used e.g. on page reload directly into an active React window) */
  public enterReactMusic(gameId: string, round?: number, syncedSeed?: number, syncedReactCount?: number): void {
    this.cancelPendingReact();
    this.startMatchSession(gameId, syncedSeed);
    if (this.mode === 'react') {
      this.ensurePlayingIfUnlocked();
      return;
    }
    this.advanceReactCountForRound(round, syncedReactCount);
    this.mode = 'react';
    const trackId = getReactTrackId(this.reactCount);
    this.transitionTo(trackId, 'enter_react');
  }

  /**
   * Called strictly when Combat has actual attacks (`lane` events).
   * Pauses the outgoing round track ONLY if the upcoming round uses the exact same track.
   */
  public enterCombatMusic(
    gameId: string,
    currentRound: number,
    lowHp: boolean,
    syncedSeed?: number,
  ): void {
    this.cancelPendingReact();
    this.startMatchSession(gameId, syncedSeed);
    this.lowHp = lowHp;
    if (this.mode === 'combat') {
      this.ensurePlayingIfUnlocked();
      return;
    }
    const currentTrack = getRoundTrackId(this.seriesId, currentRound, lowHp);
    const nextRoundTrack = getRoundTrackId(this.seriesId, currentRound + 1, lowHp);
    const sameTrackNextRound = currentTrack === nextRoundTrack;

    this.mode = 'combat';
    const combatTrack = getCombatTrackId(lowHp);
    this.transitionTo(combatTrack, 'enter_combat', { pauseOutgoing: sameTrackNextRound });
  }

  /**
   * Called mid-combat if base HP drops to <= 5 while combat is still running;
   * switches New Pork City -> Intermission cleanly if needed.
   */
  public updateLowHpDuringMatch(gameId: string, round: number, lowHp: boolean, syncedSeed?: number): void {
    if (!lowHp || this.lowHp) return;
    this.startMatchSession(gameId, syncedSeed);
    this.lowHp = true;
    preloadSfxIds(GAME_OVER_SFX_IDS);
    if (this.mode === 'round') {
      this.enterRoundMusic(gameId, round, true, 'low_hp', syncedSeed);
    } else if (this.mode === 'combat') {
      const combatTrack = getCombatTrackId(true);
      if (this.desiredTrackId !== combatTrack) {
        this.transitionTo(combatTrack, 'low_hp_mid_round');
      }
    }
  }

  public playGameOverMusic(gameId: string, winner: Side | 'draw', syncedSeed?: number): void {
    this.cancelPendingReact();
    if (this.gameOverPlayedForId === gameId && this.mode === 'game_over') return;
    this.startMatchSession(gameId, syncedSeed);
    this.gameOverPlayedForId = gameId;
    this.mode = 'game_over';
    this.desiredTrackId = null;
    this.desiredPlan = null;
    this.cancelPendingStart();
    this.transitionSeq++;
    setNowPlayingTrack(null);
    this.fadeOutActive(computeFadePlan('game_over'));
    const chosen =
      syncedSeed != null
        ? pickSyncedVictoryTrackId(winner, syncedSeed)
        : (() => {
            const pool = getVictoryTrackIds(winner);
            return pool[Math.floor(Math.random() * pool.length)];
          })();
    playGameOverSfx(chosen);
  }

  public onAudioUnlocked(): void {
    this.ensurePlayingIfUnlocked();
  }

  private ensurePlayingIfUnlocked(): void {
    if (!this.desiredTrackId || !this.desiredPlan) return;
    if (this.activeDeck && this.activeDeck.trackId === this.desiredTrackId) return;
    if (this.pendingStartTimer !== null) return;
    if (isTabHiddenAndPaused()) return;
    const ctx = audioCtx;
    if (!ctx || ctx.state !== 'running') return;
    const seq = ++this.transitionSeq;
    void this.startTrack(this.desiredTrackId, this.desiredPlan, seq);
  }

  private cancelPendingStart(): void {
    if (this.pendingStartTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.pendingStartTimer);
      this.pendingStartTimer = null;
    }
  }

  private cancelPendingReact(): void {
    if (this.pendingReactTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.pendingReactTimer);
      this.pendingReactTimer = null;
    }
  }

  private transitionTo(
    trackId: MusicId,
    reason: TransitionReason,
    opts?: { pauseOutgoing?: boolean },
  ): void {
    const plan = computeFadePlan(reason, opts);
    this.desiredTrackId = trackId;
    this.desiredPlan = plan;
    setNowPlayingTrack(trackId);
    this.cancelPendingStart();
    const seq = ++this.transitionSeq;

    if (plan.keepCurrentPlaying && this.activeDeck?.trackId === trackId) {
      return;
    }

    this.fadeOutActive(plan);

    const launch = () => {
      this.pendingStartTimer = null;
      if (seq !== this.transitionSeq) return;
      void this.startTrack(trackId, plan, seq);
    };

    if (plan.startDelayMs > 0 && typeof window !== 'undefined') {
      this.pendingStartTimer = window.setTimeout(launch, plan.startDelayMs);
    } else {
      launch();
    }
  }

  private fadeOutActive(plan: FadePlan): void {
    const deck = this.activeDeck;
    if (!deck) return;
    this.activeDeck = null;

    const ctx = audioCtx;
    if (plan.pauseOutgoing && deck.loop && ctx && deck.durationSec > 0) {
      const elapsed = Math.max(0, ctx.currentTime - deck.startedAtCtxTime);
      const offset = (deck.startOffsetSec + elapsed) % deck.durationSec;
      this.savedPositions.set(deck.trackId, offset);
    } else if (!plan.pauseOutgoing) {
      this.savedPositions.delete(deck.trackId);
    }

    this.outgoingDecks.add(deck);
    const fadeSec = Math.max(0, plan.fadeOutMs / 1000);
    if (ctx && ctx.state === 'running' && fadeSec > 0.004) {
      const now = ctx.currentTime;
      const currentVal = Math.max(0, Math.min(deck.targetGain, deck.gainNode.gain.value || deck.targetGain));
      scheduleCurvedRamp(deck.gainNode.gain, currentVal, 0, now, fadeSec);
      if (typeof window !== 'undefined') {
        deck.stopTimer = window.setTimeout(() => {
          this.disposeDeck(deck);
        }, plan.fadeOutMs + 40);
      } else {
        this.disposeDeck(deck);
      }
    } else {
      this.disposeDeck(deck);
    }
  }

  private disposeDeck(deck: ActiveMusicDeck): void {
    if (deck.stopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(deck.stopTimer);
      deck.stopTimer = null;
    }
    this.outgoingDecks.delete(deck);
    try {
      deck.source.onended = null;
      deck.source.stop();
    } catch {
      /* already stopped */
    }
    try {
      deck.source.disconnect();
      deck.gainNode.disconnect();
    } catch {
      /* ignore */
    }
  }

  private async startTrack(trackId: MusicId, plan: FadePlan, seq: number): Promise<void> {
    const entry = MUSIC_MANIFEST[trackId];
    if (!entry) return;
    const ctx = ensureAudioGraph();
    if (!ctx || !musicBus) return;

    const buf = await loadAudioBuffer(entry.url);
    if (!buf || seq !== this.transitionSeq) return;
    if (!musicBus || isTabHiddenAndPaused()) return;

    // If autoplay is still locked, stay armed so onAudioUnlocked starts immediately on first gesture
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
      if ((ctx.state as AudioContextState) !== 'running' || seq !== this.transitionSeq) return;
    }

    // Dispose any stale active deck before mounting the new one
    if (this.activeDeck) {
      this.disposeDeck(this.activeDeck);
      this.activeDeck = null;
    }

    try {
      const source = ctx.createBufferSource();
      source.buffer = buf;
      source.loop = entry.loop;

      const gainNode = ctx.createGain();
      const targetGain = entry.gain;
      const now = ctx.currentTime;
      const fadeInSec = Math.max(0, plan.fadeInMs / 1000);

      let offset = 0;
      if (plan.resumeIncoming && entry.loop && buf.duration > 0) {
        const saved = this.savedPositions.get(trackId);
        if (typeof saved === 'number' && Number.isFinite(saved)) {
          offset = saved % buf.duration;
        }
      }

      const intro = entry.introGainProfile;
      if (intro && offset < 0.05) {
        // Soften loud fanfare openings (e.g. Angry Birds Star Wars Theme) cleanly before swelling to full level
        const introGain = targetGain * intro.startMultiplier;
        if (fadeInSec <= 0.004) {
          gainNode.gain.setValueAtTime(introGain, now);
        } else {
          scheduleCurvedRamp(gainNode.gain, 0, introGain, now, fadeInSec);
        }
        const holdUntil = now + Math.max(fadeInSec + 0.02, intro.holdSec);
        const rampDur = Math.max(0.5, intro.rampEndSec - Math.max(fadeInSec + 0.02, intro.holdSec));
        gainNode.gain.setValueAtTime(introGain, holdUntil);
        gainNode.gain.setValueCurveAtTime(makeSquaredCurve(introGain, targetGain), holdUntil, rampDur);
      } else if (fadeInSec <= 0.004) {
        gainNode.gain.setValueAtTime(targetGain, now);
      } else {
        scheduleCurvedRamp(gainNode.gain, 0, targetGain, now, fadeInSec);
      }

      source.connect(gainNode);
      gainNode.connect(musicBus);

      source.start(now, offset);

      const deck: ActiveMusicDeck = {
        trackId,
        source,
        gainNode,
        targetGain,
        startedAtCtxTime: now,
        startOffsetSec: offset,
        durationSec: buf.duration,
        loop: entry.loop,
        stopTimer: null,
      };

      source.onended = () => {
        if (this.activeDeck === deck) {
          this.activeDeck = null;
          this.disposeDeck(deck);
        }
      };

      this.activeDeck = deck;
    } catch {
      /* ignore audio start errors */
    }
  }
}

export const musicEngine = new AdaptiveMusicEngine();

// ============================================================
// Pack Simulator & Card Selection Custom Audio Assets
// ============================================================

export type CrateMaterial = 'wood' | 'metal' | 'gold';

const PACK_SIM_DROP_URLS = [
  '/assets/aistudio/Pillow_chest_drop_01_5ff7d92e.wav',
  '/assets/aistudio/Pillow_chest_drop_02_d2ec8ecb.wav',
] as const;

const CRATE_HIT_URLS: Record<CrateMaterial, readonly string[]> = {
  wood: [
    '/assets/aistudio/hit_wooden_crate_01_ea4e5ec5.wav',
    '/assets/aistudio/hit_wooden_crate_02_5e61a25d.wav',
  ],
  metal: [
    '/assets/aistudio/hit_metal_crate_01_098299fb.wav',
    '/assets/aistudio/hit_metal_crate_02_85b52e27.wav',
  ],
  gold: [
    '/assets/aistudio/hit_golden_crate_01_93937c9a.wav',
    '/assets/aistudio/hit_golden_crate_02_2dd870c2.wav',
  ],
};

const CRATE_EXPLOSION_URLS: Record<CrateMaterial, string> = {
  wood: '/assets/aistudio/wooden_crate_explosion_2ab83d39.wav',
  metal: '/assets/aistudio/metal_crate_explosion_86378ed9.wav',
  gold: '/assets/aistudio/golden_crate_explosion_df9c61ad.wav',
};

const REWARD_DROP_URLS = [
  '/assets/aistudio/reward_drop_01_ad93d2dc.wav',
  '/assets/aistudio/reward_drop_02_5182b424.wav',
  '/assets/aistudio/reward_drop_03_6efed3c0.wav',
  '/assets/aistudio/reward_drop_04_fbb445d8.wav',
  '/assets/aistudio/reward_drop_05_b2451d7d.wav',
] as const;

const RARE_XP_DROPPED_URL = '/assets/aistudio/Xpdropped_e77e7801.mp3';
const LEGENDARY_WOW_REWARD_URL = '/assets/aistudio/wow_reward_b8ec3ad2.wav';
const CARD_SELECT_PART_URL = '/assets/aistudio/Menu_PlacePart_981bec6d.wav';

function pickRandomUrl(urls: readonly string[]): string {
  return urls[Math.floor(Math.random() * urls.length)];
}

function playAssetSfx(
  url: string,
  gain = 0.85,
  delaySec = 0,
  opts?: { trimStartSec?: number; fadeInSec?: number },
): void {
  const sfx = getSfxCtx(false);
  if (!sfx) return;

  const triggerBuffer = (buf: AudioBuffer, actualDelay: number) => {
    const cur = getSfxCtx(false);
    if (!cur) return;
    try {
      const src = cur.ctx.createBufferSource();
      const g = cur.ctx.createGain();
      src.buffer = buf;
      const startAt = cur.ctx.currentTime + Math.max(0, actualDelay);
      const offset = Math.min(Math.max(0, opts?.trimStartSec ?? 0), Math.max(0, buf.duration - 0.02));
      const fadeInSec = Math.max(0, opts?.fadeInSec ?? 0);
      if (fadeInSec > 0) {
        g.gain.setValueAtTime(0.0001, startAt);
        g.gain.linearRampToValueAtTime(gain, startAt + fadeInSec);
      } else {
        g.gain.setValueAtTime(gain, startAt);
      }
      src.connect(g);
      g.connect(cur.out);
      src.start(startAt, offset);
    } catch {
      /* audio must never interrupt play */
    }
  };

  const cached = decodedBuffers.get(url);
  if (cached) {
    triggerBuffer(cached, delaySec);
    return;
  }

  const reqTime = performance.now();
  void loadAudioBuffer(url).then((buf) => {
    if (!buf) return;
    const elapsedSec = (performance.now() - reqTime) / 1000;
    triggerBuffer(buf, Math.max(0, delaySec - elapsedSec));
  });
}

let packSimAudioPreloaded = false;
export function preloadPackSimAudio(): void {
  if (packSimAudioPreloaded || typeof window === 'undefined') return;
  packSimAudioPreloaded = true;
  const urls = [
    ...PACK_SIM_DROP_URLS,
    ...CRATE_HIT_URLS.wood,
    ...CRATE_HIT_URLS.metal,
    ...CRATE_HIT_URLS.gold,
    CRATE_EXPLOSION_URLS.wood,
    CRATE_EXPLOSION_URLS.metal,
    CRATE_EXPLOSION_URLS.gold,
    ...REWARD_DROP_URLS,
    RARE_XP_DROPPED_URL,
    LEGENDARY_WOW_REWARD_URL,
  ];
  for (const url of urls) {
    void loadAudioBuffer(url);
  }
}

export function playPackLandSound(): void {
  playAssetSfx(pickRandomUrl(PACK_SIM_DROP_URLS), 0.78);
}

export function playCrateHitSound(material: CrateMaterial): void {
  playAssetSfx(pickRandomUrl(CRATE_HIT_URLS[material]), 0.88);
}

export function playCrateExplosionSound(material: CrateMaterial): void {
  playAssetSfx(CRATE_EXPLOSION_URLS[material], 0.9);
}

export function playRewardDropSound(): void {
  playAssetSfx(pickRandomUrl(REWARD_DROP_URLS), 0.82);
}

export function playRareRevealSound(delaySec = 0): void {
  playAssetSfx(RARE_XP_DROPPED_URL, 0.85, delaySec);
}

export function playLegendaryRevealSound(delaySec = 0): void {
  playAssetSfx(LEGENDARY_WOW_REWARD_URL, 0.92, delaySec);
}

export function playCardSelectSound(): void {
  playAssetSfx(CARD_SELECT_PART_URL, 0.78, 0, { trimStartSec: 0.0495, fadeInSec: 0.002 });
}

