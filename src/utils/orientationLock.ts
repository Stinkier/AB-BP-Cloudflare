type ScreenOrientationWithLock = ScreenOrientation & {
  lock?: (orientation: 'portrait' | 'portrait-primary') => Promise<void>;
};

export function isMobilePhoneDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIPad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
  if (isIPad) return false;

  const screenShortSide = Math.min(
    window.screen?.width || window.innerWidth,
    window.screen?.height || window.innerHeight
  );
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0;
  const mobileUa = /Android|iPhone|iPod|IEMobile|Opera Mini/i.test(ua);

  return (coarse || hasTouch || mobileUa) && screenShortSide < 768;
}

function isPhysicalLandscape(): boolean {
  if (typeof window === 'undefined') return false;

  const oriType = window.screen?.orientation?.type;
  if (typeof oriType === 'string' && oriType.length > 0) {
    return oriType.startsWith('landscape');
  }

  const legacyAngle = (window as Window & { orientation?: number }).orientation;
  if (typeof legacyAngle === 'number') {
    return Math.abs(legacyAngle) === 90;
  }

  if (window.screen?.width && window.screen?.height && window.screen.width !== window.screen.height) {
    return window.screen.width > window.screen.height;
  }

  // Avoid treating soft-keyboard viewport shrinking as landscape rotation
  const active = document.activeElement;
  if (
    active &&
    (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || (active as HTMLElement).isContentEditable)
  ) {
    return false;
  }

  return window.innerWidth > window.innerHeight;
}

async function tryLockPortrait(): Promise<void> {
  if (!isMobilePhoneDevice()) return;
  const orientation = window.screen?.orientation as ScreenOrientationWithLock | undefined;
  if (!orientation || typeof orientation.lock !== 'function') return;

  try {
    await orientation.lock('portrait-primary');
  } catch {
    try {
      await orientation.lock('portrait');
    } catch {
      // Browsers outside fullscreen/PWA may reject lock(); fallback overlay handles rotation.
    }
  }
}

export function initMobilePortraitLock(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const syncOrientationAttr = () => {
    const blocked = isMobilePhoneDevice() && isPhysicalLandscape();
    if (blocked) {
      document.documentElement.dataset.mobileLandscape = 'true';
    } else {
      delete document.documentElement.dataset.mobileLandscape;
    }
  };

  syncOrientationAttr();
  void tryLockPortrait();

  const onOrientationChange = () => {
    syncOrientationAttr();
    void tryLockPortrait();
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      syncOrientationAttr();
      void tryLockPortrait();
    }
  };

  const onFirstGesture = () => {
    void tryLockPortrait();
  };

  window.addEventListener('resize', onOrientationChange);
  window.addEventListener('orientationchange', onOrientationChange);
  window.screen?.orientation?.addEventListener?.('change', onOrientationChange);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });

  return () => {
    window.removeEventListener('resize', onOrientationChange);
    window.removeEventListener('orientationchange', onOrientationChange);
    window.screen?.orientation?.removeEventListener?.('change', onOrientationChange);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pointerdown', onFirstGesture);
    delete document.documentElement.dataset.mobileLandscape;
  };
}
