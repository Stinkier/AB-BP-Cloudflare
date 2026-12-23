import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

interface FlipChildrenOptions {
  /** String key representing the ordered set of children (changes when cards enter, leave, or reorder). */
  depsKey: string;
  /** Glide duration in milliseconds (already scaled by animation speed). */
  durationMs: number;
  /** Flip keys currently hidden (e.g. newly drawn cards in flight) that should not animate. */
  skipKeys?: ReadonlySet<string>;
  /** When true, snaps immediately and clears cached rects on next active render. */
  disabled?: boolean;
  /** Optional reset token (e.g. perspective swap or game change) to snap without animating across contexts. */
  resetKey?: string;
}

/**
 * Smoothly glides child elements marked with `data-flip-key` between layout positions
 * using GPU-accelerated Web Animations API (WAAPI) FLIP transforms.
 * Never mutates inline `transform`/`transition`, so it composes cleanly with CSS hover/selection states.
 */
export function useFlipChildren(
  containerRef: RefObject<HTMLElement | null>,
  { depsKey, durationMs, skipKeys, disabled = false, resetKey }: FlipChildrenOptions
): void {
  const prevRectsRef = useRef<Map<string, DOMRect>>(new Map());
  const activeAnimsRef = useRef<Map<HTMLElement, Animation>>(new Map());
  const lastResetKeyRef = useRef<string | undefined>(resetKey);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) {
      prevRectsRef.current.clear();
      return;
    }

    const didContextReset = lastResetKeyRef.current !== resetKey;
    lastResetKeyRef.current = resetKey;

    const children = Array.from(container.querySelectorAll<HTMLElement>('[data-flip-key]'));

    // Capture current mid-flight visual rects for any element already animating, then cancel old FLIPs
    // so the subsequent getBoundingClientRect() measures true final layout positions.
    const liveVisualRects = new Map<string, DOMRect>();
    for (const el of children) {
      const key = el.dataset.flipKey;
      const running = activeAnimsRef.current.get(el);
      if (running) {
        if (key && !disabled && !didContextReset) {
          liveVisualRects.set(key, el.getBoundingClientRect());
        }
        running.cancel();
        activeAnimsRef.current.delete(el);
      }
    }

    const nextRects = new Map<string, DOMRect>();
    for (const el of children) {
      const key = el.dataset.flipKey;
      if (!key) continue;
      nextRects.set(key, el.getBoundingClientRect());
    }

    const canAnimate =
      !disabled &&
      !didContextReset &&
      prevRectsRef.current.size > 0 &&
      typeof Element !== 'undefined' &&
      typeof Element.prototype.animate === 'function' &&
      !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (canAnimate) {
      const dur = Math.max(120, Math.round(durationMs));
      for (const el of children) {
        const key = el.dataset.flipKey;
        if (!key || skipKeys?.has(key)) continue;
        const nextRect = nextRects.get(key);
        const startRect = liveVisualRects.get(key) ?? prevRectsRef.current.get(key);
        if (!nextRect || !startRect || nextRect.width <= 0 || nextRect.height <= 0 || startRect.width <= 0 || startRect.height <= 0) {
          continue;
        }
        // Compute deltas from element centers so default transform-origin: center center stays exact even during size changes (e.g. 4-col -> 5-col)
        const dx = startRect.left + startRect.width / 2 - (nextRect.left + nextRect.width / 2);
        const dy = startRect.top + startRect.height / 2 - (nextRect.top + nextRect.height / 2);
        const sx = startRect.width / nextRect.width;
        const sy = startRect.height / nextRect.height;

        if (
          Math.abs(dx) < 0.75 &&
          Math.abs(dy) < 0.75 &&
          Math.abs(sx - 1) < 0.015 &&
          Math.abs(sy - 1) < 0.015
        ) {
          continue;
        }

        const anim = el.animate(
          [
            {
              transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
            },
            { transform: 'translate3d(0, 0, 0) scale(1, 1)' },
          ],
          {
            duration: dur,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'none',
          }
        );
        activeAnimsRef.current.set(el, anim);
        const cleanup = () => {
          if (activeAnimsRef.current.get(el) === anim) {
            activeAnimsRef.current.delete(el);
          }
        };
        anim.onfinish = cleanup;
        anim.oncancel = cleanup;
      }
    }

    prevRectsRef.current = nextRects;
    // Intentionally exclude skipKeys/durationMs so unhiding a landed card never triggers a spurious re-FLIP.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, depsKey, disabled, resetKey]);
}
