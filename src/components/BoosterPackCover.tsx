import React from 'react';
import type { PackMode } from '../utils/packSimUtils';
import packCoverShowdownImg from '../assets/images/pack_cover_showdown_tail_1797928613072.jpg';

interface BoosterPackCoverProps {
  mode: PackMode;
  className?: string;
}

/**
 * Generates a crisp serrated foil zigzag path spanning width 260, height 16.
 * Used for both top and bottom realistic booster pack crimps.
 */
function buildCrimpPath(edge: 'top' | 'bottom', width = 260, height = 16, teeth = 26): string {
  const step = width / teeth;
  if (edge === 'top') {
    let d = `M 0 ${height} L 0 ${height * 0.45}`;
    for (let i = 0; i < teeth; i++) {
      const peakX = i * step + step * 0.5;
      const valleyX = (i + 1) * step;
      d += ` L ${peakX.toFixed(1)} 0 L ${valleyX.toFixed(1)} ${(height * 0.45).toFixed(1)}`;
    }
    d += ` L ${width} ${height} Z`;
    return d;
  }
  let d = `M 0 0 L ${width} 0 L ${width} ${(height * 0.55).toFixed(1)}`;
  for (let i = teeth - 1; i >= 0; i--) {
    const peakX = i * step + step * 0.5;
    const valleyX = i * step;
    d += ` L ${peakX.toFixed(1)} ${height} L ${valleyX.toFixed(1)} ${(height * 0.55).toFixed(1)}`;
  }
  d += ' Z';
  return d;
}

const TOP_CRIMP_PATH = buildCrimpPath('top', 260, 15, 26);
const BOTTOM_CRIMP_PATH = buildCrimpPath('bottom', 260, 15, 26);

const CRIMP_TICKS = Array.from({ length: 26 }, (_, i) => i * 10 + 5);

export function BoosterPackCover({ mode, className = '' }: BoosterPackCoverProps) {
  const isDigital = mode === 'digital';
  const uid = isDigital ? 'dig' : 'phy';
  const cardCountLabel = isDigital ? '6 CARDS' : '12 CARDS';

  return (
    <div
      className={`booster-pack ${isDigital ? 'is-digital' : 'is-physical'} ${className}`.trim()}
      data-pack-mode={mode}
    >
      {/* Top serrated metallic foil crimp */}
      <svg
        className="booster-crimp booster-crimp-top"
        viewBox="0 0 260 15"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`crimp-grad-${uid}-t`} x1="0" y1="0" x2="0" y2="1">
            {isDigital ? (
              <>
                <stop offset="0%" stopColor="#93c5fd" />
                <stop offset="40%" stopColor="#1e40af" />
                <stop offset="85%" stopColor="#0b1f52" />
                <stop offset="100%" stopColor="#071336" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="38%" stopColor="#b45309" />
                <stop offset="85%" stopColor="#7c2d12" />
                <stop offset="100%" stopColor="#450a0a" />
              </>
            )}
          </linearGradient>
        </defs>
        <path d={TOP_CRIMP_PATH} fill={`url(#crimp-grad-${uid}-t)`} />
        {CRIMP_TICKS.map((x) => (
          <line
            key={x}
            x1={x}
            y1="2"
            x2={x}
            y2="14"
            stroke={isDigital ? 'rgba(219,234,254,0.34)' : 'rgba(254,240,138,0.42)'}
            strokeWidth="1.2"
          />
        ))}
      </svg>

      {/* Main foil body */}
      <div className="booster-body">
        {/* Vibrant dynamic split Birds-vs-Pigs SVG backdrop */}
        <svg
          className="booster-art-svg"
          viewBox="0 0 260 364"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            {/* Header upper foil gradient */}
            <linearGradient id={`hdr-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              {isDigital ? (
                <>
                  <stop offset="0%" stopColor="#0a2463" />
                  <stop offset="48%" stopColor="#1d4ed8" />
                  <stop offset="100%" stopColor="#0f2f76" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#581010" />
                  <stop offset="50%" stopColor="#991b1b" />
                  <stop offset="100%" stopColor="#450a0a" />
                </>
              )}
            </linearGradient>

            {/* Lower art frame clip */}
            <clipPath id={`clip-arena-${uid}`}>
              <rect x="0" y="122" width="260" height="242" />
            </clipPath>

            {/* Halftone dot pattern */}
            <pattern id={`dots-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="3" cy="3" r="1.4" fill="rgba(255,255,255,0.16)" />
            </pattern>

            {/* Rim metallic gradient */}
            <linearGradient id={`rim-${uid}`} x1="0" y1="0" x2="1" y2="1">
              {isDigital ? (
                <>
                  <stop offset="0%" stopColor="#bae6fd" />
                  <stop offset="35%" stopColor="#38bdf8" />
                  <stop offset="70%" stopColor="#1d4ed8" />
                  <stop offset="100%" stopColor="#7dd3fc" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="35%" stopColor="#f59e0b" />
                  <stop offset="70%" stopColor="#b45309" />
                  <stop offset="100%" stopColor="#fde047" />
                </>
              )}
            </linearGradient>

            {/* Bottom scrim for badge contrast */}
            <linearGradient id={`bottom-scrim-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(0,0,0,0)" />
              <stop offset="55%" stopColor="rgba(4,12,28,0.46)" />
              <stop offset="100%" stopColor="rgba(4,12,28,0.82)" />
            </linearGradient>
          </defs>

          {/* Upper wrapper background */}
          <rect x="0" y="0" width="260" height="364" fill={`url(#hdr-bg-${uid})`} />
          <rect x="0" y="0" width="260" height="128" fill={`url(#dots-${uid})`} opacity="0.5" />

          {/* Lower two-thirds Toons-style Red vs Minion Pig face-off art */}
          <g clipPath={`url(#clip-arena-${uid})`}>
            <image
              href={packCoverShowdownImg}
              x="5"
              y="122"
              width="250"
              height="242"
              preserveAspectRatio="xMidYMid slice"
            />
            {/* Subtle sparkle stars framing the top corners */}
            <path d="M 28 164 L 31.5 173 L 40.5 176.5 L 31.5 180 L 28 189 L 24.5 180 L 15.5 176.5 L 24.5 173 Z" fill="#fffbeb" opacity="0.92" />
            <path d="M 232 162 L 235 170 L 243 173 L 235 176 L 232 184 L 229 176 L 221 173 L 229 170 Z" fill="#fef08a" opacity="0.92" />

            {/* Lower scrim so the card-count badge pops effortlessly */}
            <rect x="0" y="282" width="260" height="82" fill={`url(#bottom-scrim-${uid})`} />
          </g>

          {/* Horizontal trim divider separating title zone & art */}
          <rect x="0" y="119" width="260" height="6" fill={`url(#rim-${uid})`} />
          <rect x="0" y="125" width="260" height="2.2" fill="rgba(0,0,0,0.45)" />

          {/* Subtle outer metallic side rails */}
          <rect x="0" y="0" width="7" height="364" fill={`url(#rim-${uid})`} opacity="0.88" />
          <rect x="253" y="0" width="7" height="364" fill={`url(#rim-${uid})`} opacity="0.88" />
          <rect x="7" y="0" width="1.5" height="364" fill="rgba(0,0,0,0.38)" />
          <rect x="251.5" y="0" width="1.5" height="364" fill="rgba(0,0,0,0.38)" />
        </svg>

        {/* Crisp HTML/comic typography overlay for rock-solid legibility at all sizes */}
        <div className="booster-title-zone">
          <div className="booster-title-line is-birds">ANGRY BIRDS</div>
          <div className="booster-title-amp">&amp;</div>
          <div className="booster-title-line is-pigs">BAD PIGGIES</div>
        </div>

        {/* Glowing blue SHOWDOWN ribbon — strictly Digital only */}
        {isDigital && (
          <div className="booster-showdown-ribbon" data-testid="showdown-banner">
            <span className="booster-showdown-text">SHOWDOWN</span>
          </div>
        )}

        {/* High-contrast bottom card count badge */}
        <div className="booster-bottom-badge-wrap">
          <div className={`booster-count-badge ${isDigital ? 'is-digital' : 'is-physical'}`}>
            <span>{cardCountLabel}</span>
          </div>
        </div>

        {/* Glossy foil sheen highlight overlay */}
        <div className="booster-foil-sheen" aria-hidden="true" />
      </div>

      {/* Bottom serrated metallic foil crimp */}
      <svg
        className="booster-crimp booster-crimp-bottom"
        viewBox="0 0 260 15"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`crimp-grad-${uid}-b`} x1="0" y1="0" x2="0" y2="1">
            {isDigital ? (
              <>
                <stop offset="0%" stopColor="#071336" />
                <stop offset="22%" stopColor="#0b1f52" />
                <stop offset="68%" stopColor="#1e40af" />
                <stop offset="100%" stopColor="#93c5fd" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#450a0a" />
                <stop offset="22%" stopColor="#7c2d12" />
                <stop offset="68%" stopColor="#b45309" />
                <stop offset="100%" stopColor="#fef08a" />
              </>
            )}
          </linearGradient>
        </defs>
        <path d={BOTTOM_CRIMP_PATH} fill={`url(#crimp-grad-${uid}-b)`} />
        {CRIMP_TICKS.map((x) => (
          <line
            key={x}
            x1={x}
            y1="1"
            x2={x}
            y2="13"
            stroke={isDigital ? 'rgba(219,234,254,0.34)' : 'rgba(254,240,138,0.42)'}
            strokeWidth="1.2"
          />
        ))}
      </svg>
    </div>
  );
}
