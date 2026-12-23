const STORAGE_KEY = 'abbp_sp_anim_speed';

export const ANIM_SPEED_MIN = 0.5;
export const ANIM_SPEED_MAX = 2.0;
export const ANIM_SPEED_STEP = 0.1;
export const ANIM_SPEED_DEFAULT = 1.0;

type Listener = (speed: number) => void;
const listeners = new Set<Listener>();

export function clampAnimSpeed(value: number): number {
  if (!Number.isFinite(value)) return ANIM_SPEED_DEFAULT;
  const snapped = Math.round(value * 10) / 10;
  return Math.max(ANIM_SPEED_MIN, Math.min(ANIM_SPEED_MAX, snapped));
}

function readStoredSpeed(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return ANIM_SPEED_DEFAULT;
    return clampAnimSpeed(parseFloat(raw));
  } catch {
    return ANIM_SPEED_DEFAULT;
  }
}

let currentSpeed = readStoredSpeed();

export function getAnimSpeed(): number {
  return currentSpeed;
}

export function setAnimSpeed(value: number): number {
  const next = clampAnimSpeed(value);
  if (next === currentSpeed) return currentSpeed;
  currentSpeed = next;
  try {
    localStorage.setItem(STORAGE_KEY, next.toFixed(1));
  } catch {
    /* ignore storage errors */
  }
  for (const fn of listeners) fn(currentSpeed);
  return currentSpeed;
}

export function subscribeAnimSpeed(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function formatAnimSpeed(speed: number): string {
  return `${clampAnimSpeed(speed).toFixed(1)}x`;
}

export function scaleAnimMs(ms: number, speed: number = currentSpeed): number {
  const safeSpeed = clampAnimSpeed(speed);
  if (ms <= 0) return 0;
  return Math.max(16, Math.round(ms / safeSpeed));
}
