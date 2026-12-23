import { ALL_SERIES_IDS, type SeriesId } from './audioManifest';

export type TrackerOrientation = 'face-to-face' | 'upright-vertical' | 'side-by-side';
export type ClockMode = 'stopwatch' | 'countdown';
export type HpTrackerMusicChoice = 'random' | 'off' | SeriesId;

export interface HpTrackerSettings {
  orientation: TrackerOrientation;
  swapSides: boolean;
  startingHp: number;
  showRoundCutin: boolean;
  showResourceTrackers: boolean;
  showFiveButtons: boolean;
  showClockBar: boolean;
  nestLabel: string;
  castleLabel: string;
  musicSeries: HpTrackerMusicChoice;
  soundEnabled: boolean;
  highContrastDark: boolean;
  keepScreenAwake: boolean;
  countdownPresetSec: number;
}

export interface HpTrackerSession {
  nestHp: number;
  castleHp: number;
  round: number;
  eggs: number;
  snouts: number;
}

const SETTINGS_KEY = 'abbp_hp_tracker_settings_v1';
const SESSION_KEY = 'abbp_hp_tracker_session_v1';

export const DEFAULT_HP_TRACKER_SETTINGS: HpTrackerSettings = {
  orientation: 'face-to-face',
  swapSides: false,
  startingHp: 20,
  showRoundCutin: true,
  showResourceTrackers: true,
  showFiveButtons: true,
  showClockBar: true,
  nestLabel: 'Nest',
  castleLabel: 'Castle',
  musicSeries: 'random',
  soundEnabled: true,
  highContrastDark: false,
  keepScreenAwake: false,
  countdownPresetSec: 60,
};

export function createInitialSession(settings: HpTrackerSettings): HpTrackerSession {
  return {
    nestHp: Math.max(1, settings.startingHp),
    castleHp: Math.max(1, settings.startingHp),
    round: 1,
    eggs: 1,
    snouts: 1,
  };
}

function parseMusicSeries(raw: unknown): HpTrackerMusicChoice {
  if (raw === 'random' || raw === 'off') return raw;
  if (typeof raw === 'string' && ALL_SERIES_IDS.includes(raw as SeriesId)) {
    return raw as SeriesId;
  }
  return 'random';
}

export function loadHpTrackerSettings(): HpTrackerSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_HP_TRACKER_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_HP_TRACKER_SETTINGS };
    const p = JSON.parse(raw) as Partial<HpTrackerSettings>;
    const orientation: TrackerOrientation =
      p.orientation === 'upright-vertical' || p.orientation === 'side-by-side'
        ? p.orientation
        : 'face-to-face';
    return {
      orientation,
      swapSides: !!p.swapSides,
      startingHp:
        typeof p.startingHp === 'number' && Number.isFinite(p.startingHp)
          ? Math.max(1, Math.min(999, Math.round(p.startingHp)))
          : DEFAULT_HP_TRACKER_SETTINGS.startingHp,
      showRoundCutin: p.showRoundCutin !== false,
      showResourceTrackers: p.showResourceTrackers !== false,
      showFiveButtons: p.showFiveButtons !== false,
      showClockBar: p.showClockBar !== false,
      nestLabel: typeof p.nestLabel === 'string' && p.nestLabel.trim() ? p.nestLabel.slice(0, 18) : 'Nest',
      castleLabel: typeof p.castleLabel === 'string' && p.castleLabel.trim() ? p.castleLabel.slice(0, 18) : 'Castle',
      musicSeries: parseMusicSeries(p.musicSeries),
      soundEnabled: p.soundEnabled !== false,
      highContrastDark: !!p.highContrastDark,
      keepScreenAwake: !!p.keepScreenAwake,
      countdownPresetSec:
        typeof p.countdownPresetSec === 'number' && Number.isFinite(p.countdownPresetSec)
          ? Math.max(5, Math.min(3600, Math.round(p.countdownPresetSec)))
          : DEFAULT_HP_TRACKER_SETTINGS.countdownPresetSec,
    };
  } catch {
    return { ...DEFAULT_HP_TRACKER_SETTINGS };
  }
}

export function saveHpTrackerSettings(settings: HpTrackerSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

export function loadHpTrackerSession(settings: HpTrackerSettings): HpTrackerSession {
  if (typeof window === 'undefined') return createInitialSession(settings);
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return createInitialSession(settings);
    const p = JSON.parse(raw) as Partial<HpTrackerSession>;
    return {
      nestHp:
        typeof p.nestHp === 'number' && Number.isFinite(p.nestHp)
          ? Math.max(0, Math.round(p.nestHp))
          : settings.startingHp,
      castleHp:
        typeof p.castleHp === 'number' && Number.isFinite(p.castleHp)
          ? Math.max(0, Math.round(p.castleHp))
          : settings.startingHp,
      round: typeof p.round === 'number' && Number.isFinite(p.round) ? Math.max(1, Math.min(99, Math.round(p.round))) : 1,
      eggs: typeof p.eggs === 'number' && Number.isFinite(p.eggs) ? Math.max(0, Math.min(99, Math.round(p.eggs))) : 1,
      snouts:
        typeof p.snouts === 'number' && Number.isFinite(p.snouts) ? Math.max(0, Math.min(99, Math.round(p.snouts))) : 1,
    };
  } catch {
    return createInitialSession(settings);
  }
}

export function saveHpTrackerSession(session: HpTrackerSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}

export function formatClockMs(ms: number, showTenthsUnder10s = true): string {
  const clamped = Math.max(0, ms);
  if (showTenthsUnder10s && clamped > 0 && clamped < 10000) {
    const secs = Math.floor(clamped / 1000);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `0:${secs < 10 ? '0' : ''}${secs}.${tenths}`;
  }
  const totalSec = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function formatStopwatchMs(ms: number): string {
  const totalSec = Math.floor(Math.max(0, ms) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function flipFairSide(): 'B' | 'P' {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % 2 === 0 ? 'B' : 'P';
  }
  return Math.random() < 0.5 ? 'B' : 'P';
}
