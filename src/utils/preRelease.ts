const STORAGE_KEY = 'abbp_pre_release_updates';

type Listener = (enabled: boolean) => void;
const listeners = new Set<Listener>();

function readStoredPreRelease(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let currentEnabled = readStoredPreRelease();

export function getPreReleaseUpdates(): boolean {
  return currentEnabled;
}

export function setPreReleaseUpdates(enabled: boolean): boolean {
  const next = Boolean(enabled);
  if (next === currentEnabled) return currentEnabled;
  currentEnabled = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {
    /* ignore storage errors */
  }
  for (const fn of listeners) fn(currentEnabled);
  return currentEnabled;
}

export function subscribePreReleaseUpdates(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
