import { useLayoutEffect, useState } from 'react';
import type { SpotlightRect, SpotlightState } from './tutorialTypes';

export function TutorialSpotlight({
  spotlight,
  onBackdropClick,
}: {
  spotlight: SpotlightState | null;
  onBackdropClick: () => void;
}) {
  const [rects, setRects] = useState<SpotlightRect[]>([]);
  const [vp, setVp] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    if (!spotlight || spotlight.selectors.length === 0) {
      setRects([]);
      return;
    }

    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setVp({ w: vw, h: vh });
      const next: SpotlightRect[] = [];
      for (const sel of spotlight.selectors) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        const isSmallBadge = r.width < 46 && r.height < 46;
        const pad = isSmallBadge ? 5 : 6;
        const x = Math.max(2, r.left - pad);
        const y = Math.max(2, r.top - pad);
        const w = Math.min(vw - x - 2, r.width + pad * 2);
        const h = Math.min(vh - y - 2, r.height + pad * 2);
        next.push({ x, y, w, h, rx: isSmallBadge ? 10 : 12 });
      }
      setRects(next);
    };

    measure();
    const raf1 = requestAnimationFrame(measure);
    const raf2 = requestAnimationFrame(() => requestAnimationFrame(measure));
    const timer = window.setTimeout(measure, 120);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [spotlight]);

  if (!spotlight || rects.length === 0 || vp.w <= 0 || vp.h <= 0) return null;

  return (
    <div
      className={`tut-spotlight-layer ${spotlight.interactive ? 'is-interactive' : 'is-blocking'}`}
      data-testid="tutorial-spotlight"
      onClick={!spotlight.interactive ? onBackdropClick : undefined}
    >
      <svg
        className="tut-spotlight-svg"
        width={vp.w}
        height={vp.h}
        viewBox={`0 0 ${vp.w} ${vp.h}`}
        aria-hidden="true"
      >
        <defs>
          <mask id="tut-spotlight-mask">
            <rect x="0" y="0" width={vp.w} height={vp.h} fill="white" />
            {rects.map((r, i) => (
              <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.rx} ry={r.rx} fill="black" />
            ))}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={vp.w}
          height={vp.h}
          fill="rgba(0, 0, 0, 0.72)"
          mask="url(#tut-spotlight-mask)"
        />
      </svg>
      {rects.map((r, i) => (
        <div
          key={i}
          className="tut-spotlight-ring"
          style={{ left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: r.rx }}
        />
      ))}
    </div>
  );
}
