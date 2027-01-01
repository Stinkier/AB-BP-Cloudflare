/**
 * Zero-rerender singleton controller for GPU-composited dynamic rarity border shine
 * on Full View Rare and Legendary cards.
 *
 * Desktop (`pointer: fine`): mouse-as-point-light-source specular reflection.
 * Mobile (`pointer: coarse`): gyroscope tilt reflection with auto-zero resting posture
 * and clean iOS Safari permission handling.
 */

export type BorderShineRarity = 'rare' | 'legendary';
export type TiltPermissionState = 'unsupported' | 'prompt' | 'granted' | 'denied';

const LS_ENABLED_KEY = 'abbp_dynamic_card_shine';
const LS_IOS_DISMISSED_KEY = 'abbp_ios_tilt_shine_dismissed';
const LS_IOS_PERM_KEY = 'abbp_ios_tilt_shine_perm';

const MAX_LIGHT_DISTANCE_PX = 320;
const BASELINE_DRIFT_RATE = 0.004;
const TILT_LERP_RATE = 0.2;
const FULL_TILT_DEG = 15; // crisp full-border sweep across comfortable ±12°–16° wrist tilts
const POINTER_LEAVE_FADE_RATE = 0.18;
const POINTER_CLAMP_PAD_PX = 28;
const GYRO_EDGE_OVERSHOOT = 0.1;

function angleDelta(raw: number, base: number): number {
  return ((raw - base + 540) % 360) - 180;
}

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

interface DeviceOrientationEventCtor {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function getDeviceOrientationCtor(): DeviceOrientationEventCtor | null {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return null;
  return (window as unknown as { DeviceOrientationEvent?: DeviceOrientationEventCtor }).DeviceOrientationEvent ?? null;
}

function readStorageBool(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === '1' || raw === 'true';
  } catch {
    return fallback;
  }
}

function writeStorageString(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore private-mode / quota errors.
  }
}

function readStoredIosPermission(): TiltPermissionState | null {
  try {
    const raw = window.localStorage.getItem(LS_IOS_PERM_KEY);
    if (raw === 'granted' || raw === 'denied') return raw;
    return null;
  } catch {
    return null;
  }
}

function hasIosRequestPermission(): boolean {
  const ctor = getDeviceOrientationCtor();
  return typeof ctor?.requestPermission === 'function';
}

function getInitialPermissionState(): TiltPermissionState {
  if (typeof window === 'undefined') return 'unsupported';
  const ctor = getDeviceOrientationCtor();
  if (!ctor) return 'unsupported';
  if (typeof ctor.requestPermission === 'function') {
    const stored = readStoredIosPermission();
    return stored ?? 'prompt';
  }
  return 'granted';
}

class BorderShineController {
  private registry = new Map<HTMLElement, BorderShineRarity>();
  private visibleSet = new Set<HTMLElement>();
  private observer: IntersectionObserver | null = null;
  private settingsListeners = new Set<() => void>();

  private enabled = typeof window !== 'undefined' ? readStorageBool(LS_ENABLED_KEY, true) : true;
  private iosDismissed = typeof window !== 'undefined' ? readStorageBool(LS_IOS_DISMISSED_KEY, false) : false;
  private tiltPermission: TiltPermissionState = getInitialPermissionState();

  private reducedMotionMql: MediaQueryList | null = null;
  private coarsePointerMql: MediaQueryList | null = null;
  private initialized = false;

  private activeMode: 'none' | 'pointer' | 'gyro' = 'none';
  private rafId = 0;

  // Desktop pointer state
  private pointerX = -9999;
  private pointerY = -9999;
  private pointerInside = false;
  private pointerFadingOut = false;
  private elementAlpha = new WeakMap<HTMLElement, number>();

  // Mobile gyroscope state
  private hasBaseline = false;
  private baseBeta = 0;
  private baseGamma = 0;
  private rawBeta = 0;
  private rawGamma = 0;
  private hasGyroSample = false;
  private gyroSource: 'none' | 'relative' | 'absolute' = 'none';
  private gyroListenersAttached = false;
  private smoothX = 0; // normalized -1..1
  private smoothY = 0; // normalized -1..1
  private touchFallbackActive = false;

  private initEnv(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    this.enabled = readStorageBool(LS_ENABLED_KEY, true);
    this.iosDismissed = readStorageBool(LS_IOS_DISMISSED_KEY, false);
    this.tiltPermission = getInitialPermissionState();

    if (typeof window.matchMedia === 'function') {
      this.reducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.coarsePointerMql = window.matchMedia('(pointer: coarse)');
      this.reducedMotionMql.addEventListener?.('change', this.onEnvChange);
      this.coarsePointerMql.addEventListener?.('change', this.onEnvChange);
    }

    document.addEventListener('visibilitychange', this.onEnvChange);
  }

  private isReducedMotion(): boolean {
    return !!this.reducedMotionMql?.matches;
  }

  private isCoarsePointer(): boolean {
    return !!this.coarsePointerMql?.matches;
  }

  private isDocumentHidden(): boolean {
    return typeof document !== 'undefined' && document.hidden === true;
  }

  private shouldBeActive(): boolean {
    return (
      this.enabled &&
      !this.isReducedMotion() &&
      !this.isDocumentHidden() &&
      this.visibleSet.size > 0
    );
  }

  private ensureObserver(): IntersectionObserver | null {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return null;
    }
    if (!this.observer) {
      this.observer = new IntersectionObserver(
        (entries) => {
          let changed = false;
          for (const entry of entries) {
            const el = entry.target as HTMLElement;
            if (!this.registry.has(el)) continue;
            if (entry.isIntersecting) {
              if (!this.visibleSet.has(el)) {
                this.visibleSet.add(el);
                changed = true;
              }
            } else if (this.visibleSet.delete(el)) {
              this.resetElement(el);
              changed = true;
            }
          }
          if (changed) {
            this.syncListeners();
            if (this.activeMode === 'pointer' && this.pointerInside) {
              this.scheduleFrame();
            }
          }
        },
        { rootMargin: '80px' },
      );
    }
    return this.observer;
  }

  private resetElement(el: HTMLElement): void {
    el.style.setProperty('--shine-alpha', '0');
    el.style.setProperty('--shine-x', '-999px');
    el.style.setProperty('--shine-y', '-999px');
    this.elementAlpha.delete(el);
  }

  private resetAllVisible(): void {
    for (const el of this.visibleSet) {
      this.resetElement(el);
    }
  }

  private resetAllRegistered(): void {
    for (const el of this.registry.keys()) {
      this.resetElement(el);
    }
  }

  private cancelFrame(): void {
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private detachListeners(): void {
    if (this.activeMode === 'pointer') {
      window.removeEventListener('pointermove', this.onPointerMove);
      document.removeEventListener('pointerleave', this.onPointerLeave);
      window.removeEventListener('blur', this.onPointerLeave);
    } else if (this.activeMode === 'gyro') {
      if (this.gyroListenersAttached) {
        window.removeEventListener('deviceorientation', this.onDeviceOrientation);
        window.removeEventListener('deviceorientationabsolute' as keyof WindowEventMap, this.onDeviceOrientationAbsolute as EventListener);
        this.gyroListenersAttached = false;
      }
      window.removeEventListener('pointermove', this.onTouchFallbackMove);
      window.removeEventListener('pointerup', this.onTouchFallbackEnd);
      window.removeEventListener('pointercancel', this.onTouchFallbackEnd);
    }
    this.activeMode = 'none';
    this.pointerInside = false;
    this.pointerFadingOut = false;
    this.hasBaseline = false;
    this.hasGyroSample = false;
    this.gyroSource = 'none';
    this.touchFallbackActive = false;
    this.smoothX = 0;
    this.smoothY = 0;
    this.cancelFrame();
  }

  private syncListeners(): void {
    if (!this.shouldBeActive()) {
      this.detachListeners();
      if (!this.enabled || this.isReducedMotion()) {
        this.resetAllRegistered();
      } else if (this.isDocumentHidden()) {
        this.resetAllVisible();
      }
      return;
    }

    const wantGyro = this.isCoarsePointer();
    if (wantGyro) {
      if (this.activeMode !== 'gyro') {
        this.detachListeners();
        this.activeMode = 'gyro';
        this.hasBaseline = false;
        this.hasGyroSample = false;
        this.gyroSource = 'none';
        // Passive touch-drag fallback whenever motion sensors haven't delivered a sample yet
        // (e.g. sandboxed preview iframe or Chrome "Motion sensors" blocked).
        window.addEventListener('pointermove', this.onTouchFallbackMove, { passive: true });
        window.addEventListener('pointerup', this.onTouchFallbackEnd, { passive: true });
        window.addEventListener('pointercancel', this.onTouchFallbackEnd, { passive: true });
      }
      if (!this.gyroListenersAttached && getDeviceOrientationCtor() && this.tiltPermission === 'granted') {
        this.gyroListenersAttached = true;
        window.addEventListener('deviceorientation', this.onDeviceOrientation, { passive: true });
        window.addEventListener('deviceorientationabsolute' as keyof WindowEventMap, this.onDeviceOrientationAbsolute as EventListener, { passive: true });
      }
    } else {
      if (this.activeMode !== 'pointer') {
        this.detachListeners();
        this.activeMode = 'pointer';
        window.addEventListener('pointermove', this.onPointerMove, { passive: true });
        document.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
        window.addEventListener('blur', this.onPointerLeave, { passive: true });
      }
    }
  }

  private onEnvChange = (): void => {
    this.syncListeners();
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    this.pointerX = e.clientX;
    this.pointerY = e.clientY;
    this.pointerInside = true;
    this.pointerFadingOut = false;
    this.scheduleFrame();
  };

  private onPointerLeave = (): void => {
    if (!this.pointerInside && !this.pointerFadingOut) return;
    this.pointerInside = false;
    this.pointerFadingOut = true;
    this.scheduleFrame();
  };

  private getScreenOrientationAngle(): number {
    if (typeof screen !== 'undefined' && typeof screen.orientation?.angle === 'number') {
      return ((screen.orientation.angle % 360) + 360) % 360;
    }
    const legacy = (window as unknown as { orientation?: number }).orientation;
    if (typeof legacy === 'number') {
      return ((legacy % 360) + 360) % 360;
    }
    return 0;
  }

  private normalizeGyroAxes(beta: number, gamma: number): { nx: number; ny: number } {
    const angle = this.getScreenOrientationAngle();
    // Map raw device axes into screen-space (x = right, y = down)
    if (angle === 90) {
      return { nx: beta, ny: -gamma };
    }
    if (angle === 270) {
      return { nx: -beta, ny: gamma };
    }
    if (angle === 180) {
      return { nx: -gamma, ny: -beta };
    }
    // Portrait (0°)
    return { nx: gamma, ny: beta };
  }

  private onTouchFallbackMove = (e: PointerEvent): void => {
    if (this.hasGyroSample) return;
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    this.pointerX = e.clientX;
    this.pointerY = e.clientY;
    this.touchFallbackActive = true;
    this.pointerInside = true;
    this.pointerFadingOut = false;
    this.scheduleFrame();
  };

  private onTouchFallbackEnd = (): void => {
    if (!this.touchFallbackActive) return;
    this.touchFallbackActive = false;
    this.pointerInside = false;
    this.pointerFadingOut = true;
    this.scheduleFrame();
  };

  private ingestGyroEvent(e: DeviceOrientationEvent, source: 'relative' | 'absolute'): void {
    if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
    // Prefer relative `deviceorientation` once it proves it produces real samples.
    if (source === 'absolute' && this.gyroSource === 'relative') return;
    this.gyroSource = source;
    this.rawBeta = e.beta;
    this.rawGamma = e.gamma;
    if (!this.hasBaseline) {
      this.baseBeta = e.beta;
      this.baseGamma = e.gamma;
      this.hasBaseline = true;
    }
    if (!this.hasGyroSample) {
      this.hasGyroSample = true;
      this.touchFallbackActive = false;
      this.pointerFadingOut = false;
    }
    this.scheduleFrame();
  }

  private onDeviceOrientation = (e: DeviceOrientationEvent): void => {
    this.ingestGyroEvent(e, 'relative');
  };

  private onDeviceOrientationAbsolute = (e: DeviceOrientationEvent): void => {
    this.ingestGyroEvent(e, 'absolute');
  };

  private scheduleFrame(): void {
    if (this.rafId || this.activeMode === 'none') return;
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private tick = (): void => {
    this.rafId = 0;
    if (!this.shouldBeActive()) {
      this.detachListeners();
      return;
    }

    if (this.activeMode === 'pointer') {
      this.tickPointer();
    } else if (this.activeMode === 'gyro') {
      if (this.hasGyroSample) {
        this.tickGyro();
      } else {
        this.tickPointer();
      }
    }
  };

  private tickPointer(): void {
    if (this.pointerFadingOut) {
      let anyVisible = false;
      for (const el of this.visibleSet) {
        const prev = this.elementAlpha.get(el) ?? 0;
        const next = prev * (1 - POINTER_LEAVE_FADE_RATE);
        if (next <= 0.015) {
          this.elementAlpha.set(el, 0);
          el.style.setProperty('--shine-alpha', '0');
        } else {
          this.elementAlpha.set(el, next);
          el.style.setProperty('--shine-alpha', next.toFixed(3));
          anyVisible = true;
        }
      }
      if (anyVisible) {
        this.scheduleFrame();
      } else {
        this.pointerFadingOut = false;
      }
      return;
    }

    const px = this.pointerX;
    const py = this.pointerY;

    for (const el of this.visibleSet) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;

      const relX = px - rect.left;
      const relY = py - rect.top;

      // Distance from pointer to the nearest edge of the card (0 when inside card)
      const dx = relX < 0 ? -relX : relX > rect.width ? relX - rect.width : 0;
      const dy = relY < 0 ? -relY : relY > rect.height ? relY - rect.height : 0;
      const dist = Math.hypot(dx, dy);

      let alpha = 0;
      if (dist < MAX_LIGHT_DISTANCE_PX) {
        const t = 1 - dist / MAX_LIGHT_DISTANCE_PX;
        // Smooth cubic-ish falloff peaking at 1.0 over/right beside the border
        alpha = t * t * (3 - 2 * t);
      }

      if (alpha <= 0.005) {
        if ((this.elementAlpha.get(el) ?? 0) !== 0) {
          this.elementAlpha.set(el, 0);
          el.style.setProperty('--shine-alpha', '0');
        }
        continue;
      }

      const clampedX = Math.max(-POINTER_CLAMP_PAD_PX, Math.min(rect.width + POINTER_CLAMP_PAD_PX, relX));
      const clampedY = Math.max(-POINTER_CLAMP_PAD_PX, Math.min(rect.height + POINTER_CLAMP_PAD_PX, relY));

      this.elementAlpha.set(el, alpha);
      el.style.setProperty('--shine-x', `${clampedX.toFixed(1)}px`);
      el.style.setProperty('--shine-y', `${clampedY.toFixed(1)}px`);
      el.style.setProperty('--shine-alpha', alpha.toFixed(3));
    }
  }

  private tickGyro(): void {
    if (!this.hasGyroSample || !this.hasBaseline) return;

    const rawDeltaBeta = angleDelta(this.rawBeta, this.baseBeta);
    const rawDeltaGamma = angleDelta(this.rawGamma, this.baseGamma);

    // Gentle auto-zero baseline drift toward the player's resting posture
    this.baseBeta += rawDeltaBeta * BASELINE_DRIFT_RATE;
    this.baseGamma += rawDeltaGamma * BASELINE_DRIFT_RATE;

    const deltaBeta = angleDelta(this.rawBeta, this.baseBeta);
    const deltaGamma = angleDelta(this.rawGamma, this.baseGamma);
    const { nx, ny } = this.normalizeGyroAxes(deltaBeta, deltaGamma);

    const targetX = Math.max(-1, Math.min(1, nx / FULL_TILT_DEG));
    const targetY = Math.max(-1, Math.min(1, ny / FULL_TILT_DEG));

    this.smoothX += (targetX - this.smoothX) * TILT_LERP_RATE;
    this.smoothY += (targetY - this.smoothY) * TILT_LERP_RATE;

    for (const el of this.visibleSet) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;

      const u = (this.smoothX + 1) * 0.5;
      const v = (this.smoothY + 1) * 0.5;
      const xPx = (-GYRO_EDGE_OVERSHOOT + u * (1 + GYRO_EDGE_OVERSHOOT * 2)) * rect.width;
      const yPx = (-GYRO_EDGE_OVERSHOOT + v * (1 + GYRO_EDGE_OVERSHOOT * 2)) * rect.height;

      el.style.setProperty('--shine-x', `${xPx.toFixed(1)}px`);
      el.style.setProperty('--shine-y', `${yPx.toFixed(1)}px`);
      el.style.setProperty('--shine-alpha', '1');
    }

    // Keep animating smoothly while drifting toward resting posture or still moving
    const remainingDelta =
      Math.abs(targetX - this.smoothX) +
      Math.abs(targetY - this.smoothY) +
      Math.abs(deltaBeta) * 0.01 +
      Math.abs(deltaGamma) * 0.01;

    if (remainingDelta > 0.004) {
      this.scheduleFrame();
    }
  }

  private emitSettings(): void {
    for (const cb of this.settingsListeners) {
      try {
        cb();
      } catch {
        // Ignore subscriber error
      }
    }
  }

  register(el: HTMLElement, rarity: BorderShineRarity): () => void {
    this.initEnv();
    this.registry.set(el, rarity);
    this.resetElement(el);

    const obs = this.ensureObserver();
    if (obs) {
      obs.observe(el);
    } else {
      // Fallback if IntersectionObserver is unavailable
      this.visibleSet.add(el);
      this.syncListeners();
    }

    return () => {
      this.registry.delete(el);
      const hadVisible = this.visibleSet.delete(el);
      this.observer?.unobserve(el);
      this.resetElement(el);
      if (hadVisible || this.registry.size === 0) {
        this.syncListeners();
      }
      if (this.registry.size === 0 && this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
    };
  }

  getEnabled(): boolean {
    this.initEnv();
    return this.enabled;
  }

  setEnabled(next: boolean): void {
    this.initEnv();
    if (this.enabled === next) return;
    this.enabled = next;
    writeStorageString(LS_ENABLED_KEY, next ? '1' : '0');
    this.syncListeners();
    this.emitSettings();
  }

  isIosPermissionNeeded(): boolean {
    this.initEnv();
    return hasIosRequestPermission() && this.tiltPermission === 'prompt';
  }

  isIosPromptDismissed(): boolean {
    this.initEnv();
    return this.iosDismissed;
  }

  dismissIosPrompt(): void {
    this.initEnv();
    if (this.iosDismissed) return;
    this.iosDismissed = true;
    writeStorageString(LS_IOS_DISMISSED_KEY, '1');
    this.emitSettings();
  }

  /**
   * Synchronously invokes DeviceOrientationEvent.requestPermission() on iOS Safari
   * inside a user click/tap gesture handler.
   */
  requestTiltPermission(): Promise<TiltPermissionState> {
    this.initEnv();
    const ctor = getDeviceOrientationCtor();
    if (!ctor) {
      this.tiltPermission = 'unsupported';
      this.emitSettings();
      return Promise.resolve('unsupported');
    }
    if (typeof ctor.requestPermission !== 'function') {
      this.tiltPermission = 'granted';
      this.syncListeners();
      this.emitSettings();
      return Promise.resolve('granted');
    }

    // Call requestPermission synchronously within the click/tap gesture stack!
    let promise: Promise<'granted' | 'denied'>;
    try {
      promise = (ctor as DeviceOrientationEventWithPermission & DeviceOrientationEventCtor).requestPermission!();
    } catch {
      this.tiltPermission = 'denied';
      this.iosDismissed = true;
      writeStorageString(LS_IOS_PERM_KEY, 'denied');
      writeStorageString(LS_IOS_DISMISSED_KEY, '1');
      this.emitSettings();
      return Promise.resolve('denied');
    }

    return promise
      .then((res) => {
        if (res === 'granted') {
          this.tiltPermission = 'granted';
          this.iosDismissed = true;
          writeStorageString(LS_IOS_PERM_KEY, 'granted');
          writeStorageString(LS_IOS_DISMISSED_KEY, '1');
          this.syncListeners();
        } else {
          this.tiltPermission = 'denied';
          this.iosDismissed = true;
          writeStorageString(LS_IOS_PERM_KEY, 'denied');
          writeStorageString(LS_IOS_DISMISSED_KEY, '1');
          this.syncListeners();
        }
        this.emitSettings();
        return this.tiltPermission;
      })
      .catch(() => {
        this.tiltPermission = 'denied';
        this.iosDismissed = true;
        writeStorageString(LS_IOS_PERM_KEY, 'denied');
        writeStorageString(LS_IOS_DISMISSED_KEY, '1');
        this.emitSettings();
        return 'denied' as TiltPermissionState;
      });
  }

  subscribeSettings(cb: () => void): () => void {
    this.initEnv();
    this.settingsListeners.add(cb);
    return () => {
      this.settingsListeners.delete(cb);
    };
  }
}

const controller = new BorderShineController();

export function registerBorderShine(el: HTMLElement, rarity: BorderShineRarity): () => void {
  return controller.register(el, rarity);
}

export function getBorderShineEnabled(): boolean {
  return controller.getEnabled();
}

export function setBorderShineEnabled(enabled: boolean): void {
  controller.setEnabled(enabled);
}

export function subscribeBorderShineSettings(cb: () => void): () => void {
  return controller.subscribeSettings(cb);
}

export function isIosTiltPermissionNeeded(): boolean {
  return controller.isIosPermissionNeeded();
}

export function isIosTiltPromptDismissed(): boolean {
  return controller.isIosPromptDismissed();
}

export function dismissIosTiltPrompt(): void {
  controller.dismissIosPrompt();
}

export function requestTiltShinePermission(): Promise<TiltPermissionState> {
  return controller.requestTiltPermission();
}

export function shouldShowIosTiltShinePrompt(): boolean {
  return (
    controller.getEnabled() &&
    controller.isIosPermissionNeeded() &&
    !controller.isIosPromptDismissed()
  );
}
