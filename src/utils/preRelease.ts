const STORAGE_KEY = 'abbp_pre_release_updates';

export const PRE_RELEASE_NAME = 'Version 4 Pre-Release';
export const PRE_RELEASE_TRY_LABEL = 'Try Version 4 Pre-Release';
export const PRE_RELEASE_ON_LABEL = 'Version 4 Pre-Release: On';
export const PRE_RELEASE_BADGE_LABEL = 'V4';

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

const HIDE_V4_CHANGELOG_AUTO_KEY = 'abbp_v4_hide_changelog_auto';

export function getHideV4ChangelogAuto(): boolean {
  try {
    return localStorage.getItem(HIDE_V4_CHANGELOG_AUTO_KEY) === '1';
  } catch {
    return false;
  }
}

export function setHideV4ChangelogAuto(hide: boolean): boolean {
  const next = Boolean(hide);
  try {
    localStorage.setItem(HIDE_V4_CHANGELOG_AUTO_KEY, next ? '1' : '0');
  } catch {
    /* ignore storage errors */
  }
  return next;
}

