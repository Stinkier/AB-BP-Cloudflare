import React from 'react';
import { BoosterPackCover } from './BoosterPackCover';
import packCoverShowdownImg from '../assets/images/pack_cover_showdown_tail_1797928613072.jpg';
import boxSignEnsembleImg from '../assets/images/box_sign_ensemble_1797865652657.jpg';

/**
 * Visual cluster of 5 Digital Showdown booster packs fanned together.
 */
export function ShowdownFivePackCluster() {
  return (
    <div className="pack-cluster-5" data-testid="five-pack-cluster" aria-hidden="true">
      <div className="pack-cluster-item is-far-left">
        <BoosterPackCover mode="digital" />
      </div>
      <div className="pack-cluster-item is-far-right">
        <BoosterPackCover mode="digital" />
      </div>
      <div className="pack-cluster-item is-mid-left">
        <BoosterPackCover mode="digital" />
      </div>
      <div className="pack-cluster-item is-mid-right">
        <BoosterPackCover mode="digital" />
      </div>
      <div className="pack-cluster-item is-center">
        <BoosterPackCover mode="digital" />
      </div>
      <div className="pack-bundle-badge is-digital">5 PACKS</div>
    </div>
  );
}

const BOX_PACK_ROWS = [0.85, 0.7, 0.55, 0.4, 0.25, 0.1];

/**
 * Generates serrated foil zigzag teeth along the top crimp of a miniature pack.
 */
function buildMiniCrimpPath(x: number, y: number, w: number, h: number, teeth = 14): string {
  const step = w / teeth;
  let d = `M ${x.toFixed(1)} ${(y + h).toFixed(1)} L ${x.toFixed(1)} ${(y + 2.2).toFixed(1)}`;
  for (let i = 0; i < teeth; i++) {
    const peakX = x + (i + 0.5) * step;
    const valleyX = x + (i + 1) * step;
    d += ` L ${peakX.toFixed(1)} ${y.toFixed(1)} L ${valleyX.toFixed(1)} ${(y + 2.2).toFixed(1)}`;
  }
  d += ` L ${(x + w).toFixed(1)} ${(y + h).toFixed(1)} Z`;
  return d;
}

/**
 * Authentic CCG 24-Pack Booster Display Box (Riftbound / Digimon silhouette):
 * - Tall upright back display sign featuring wide 16:9 Flock vs. Pigs ensemble art
 * - Low front tray lip showing "24 PACKS" and "12 CARDS PER PACK"
 * - Two symmetric columns of thin, serrated, glossy foil TCG booster packs
 * - Perspective-slanted right side wall using exact matrix(1, -0.7, 0, 1, 0, 0)
 *
 * Shared cabinet projection vertices (depth dx = 60, dy = -42, slope = -0.7):
 *   FL=(16,200)  FR=(196,200)  BR=(196,276)  BL=(16,276)
 *   BLT=(76,158) BRT=(256,158) BRB=(256,234)
 */
export function PhysicalBoosterBox() {
  return (
    <div className="booster-box-24" data-testid="twentyfour-pack-box" aria-hidden="true">
      <svg className="booster-box-svg" viewBox="0 0 284 300" fill="none">
        <defs>
          <linearGradient id="box-riser-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#991b1b" />
            <stop offset="52%" stopColor="#6f1414" />
            <stop offset="100%" stopColor="#3b0707" />
          </linearGradient>
          <linearGradient id="box-front-face" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8f1414" />
            <stop offset="50%" stopColor="#6b1010" />
            <stop offset="100%" stopColor="#3c0707" />
          </linearGradient>
          <linearGradient id="box-side-face" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#520b0b" />
            <stop offset="100%" stopColor="#210303" />
          </linearGradient>
          <linearGradient id="box-tray-well" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#160202" />
            <stop offset="100%" stopColor="#3b0808" />
          </linearGradient>
          <linearGradient id="box-inner-wall" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5c0f0f" />
            <stop offset="100%" stopColor="#2d0505" />
          </linearGradient>
          <linearGradient id="box-gold-trim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="35%" stopColor="#f59e0b" />
            <stop offset="70%" stopColor="#b45309" />
            <stop offset="100%" stopColor="#fde047" />
          </linearGradient>
          <linearGradient id="box-pack-crimp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="42%" stopColor="#f59e0b" />
            <stop offset="85%" stopColor="#92400e" />
            <stop offset="100%" stopColor="#450a0a" />
          </linearGradient>
          <linearGradient id="box-pack-hdr" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#5c0f0f" />
            <stop offset="50%" stopColor="#991b1b" />
            <stop offset="100%" stopColor="#450a0a" />
          </linearGradient>
          <linearGradient id="box-pack-sheen" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="34%" stopColor="rgba(255,255,255,0.28)" />
            <stop offset="48%" stopColor="rgba(255,255,255,0.04)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
          <linearGradient id="box-pack-shadow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(0,0,0,0.48)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </linearGradient>
          <linearGradient id="box-sheen" x1="0" y1="0" x2="1" y2="0.85">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="42%" stopColor="rgba(255,255,255,0.2)" />
            <stop offset="52%" stopColor="rgba(255,255,255,0.04)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>

          {/* Exact 1.80:1 frame matching the 16:9 Flock-vs-Pigs ensemble illustration */}
          <clipPath id="box-sign-art-clip">
            <rect x="87" y="42" width="158" height="88" rx="6" />
          </clipPath>
          <clipPath id="box-front-panel-clip">
            <rect x="24" y="207" width="164" height="62" rx="4" />
          </clipPath>
        </defs>

        {/* Ground contact shadow matching exact footprint */}
        <polygon points="10,280 198,280 266,236 256,232 196,272 16,272" fill="rgba(0,0,0,0.44)" />

        {/* 1. Tall upright back display wall / sign — main focal picture (behind packs) */}
        <path
          d="M 76 158 L 76 18 Q 76 6 88 6 L 244 6 Q 256 6 256 18 L 256 158 Z"
          fill="url(#box-riser-bg)"
        />
        <rect x="82" y="10" width="168" height="29" rx="5" fill="rgba(0,0,0,0.28)" />

        {/* Single primary title on the tall back display sign */}
        <text
          x="166"
          y="23"
          textAnchor="middle"
          fill="#ffffff"
          fontFamily="var(--font-display), sans-serif"
          fontSize="14.5"
          fontWeight="800"
          stroke="#2b0a0a"
          strokeWidth="3.2"
          paintOrder="stroke"
          letterSpacing="0.4"
        >
          ANGRY BIRDS
        </text>
        <text
          x="166"
          y="36"
          textAnchor="middle"
          fill="#a3e635"
          fontFamily="var(--font-display), sans-serif"
          fontSize="13.5"
          fontWeight="800"
          stroke="#052e16"
          strokeWidth="3.2"
          paintOrder="stroke"
          letterSpacing="0.4"
        >
          <tspan fill="#fde047">&amp; </tspan>
          BAD PIGGIES
        </text>

        {/* Full edge-to-edge 16:9 Flock vs. Pigs ensemble illustration */}
        <g clipPath="url(#box-sign-art-clip)">
          <image
            href={boxSignEnsembleImg}
            x="87"
            y="42"
            width="158"
            height="88"
            preserveAspectRatio="xMidYMid slice"
          />
          <rect
            x="87"
            y="42"
            width="158"
            height="88"
            fill="url(#box-sheen)"
            opacity="0.38"
          />
        </g>
        <rect
          x="87"
          y="42"
          width="158"
          height="88"
          rx="6"
          stroke="url(#box-gold-trim)"
          strokeWidth="2.6"
        />

        {/* Subtle shadow crease along back hinge seam */}
        <rect x="76" y="152" width="180" height="6" fill="rgba(0,0,0,0.45)" />

        {/* Back sign outer gold trim & far back edge — rendered BEHIND rising packs */}
        <path
          d="M 76 158 L 76 18 Q 76 6 88 6 L 244 6 Q 256 6 256 18 L 256 158"
          stroke="url(#box-gold-trim)"
          strokeWidth="4.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <line
          x1="76"
          y1="158"
          x2="256"
          y2="158"
          stroke="url(#box-gold-trim)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* 2. Open recessed tray well + far left receding rim (behind rising packs) */}
        <polygon points="16,200 76,158 256,158 196,200" fill="url(#box-tray-well)" />
        <polygon points="16,200 76,158 76,174 28,208" fill="url(#box-inner-wall)" opacity="0.88" />
        <line
          x1="16"
          y1="200"
          x2="76"
          y2="158"
          stroke="url(#box-gold-trim)"
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        {/* Center dark slot strip dividing the two columns */}
        <polygon points="100,200 160,158 172,158 112,200" fill="rgba(0,0,0,0.52)" />

        {/* 3. Two symmetric columns of thin serrated foil TCG booster packs */}
        <g>
          {BOX_PACK_ROWS.map((t, idx) => {
            const xShift = t * 60;
            const yShift = -t * 42;
            const packW = 74;
            const packH = 48;
            const baseY = 200 + yShift;
            const topY = baseY - 33;
            const shadeOpacity = Math.max(0, 0.36 - idx * 0.068);
            const showDetailedArt = idx >= 3;

            return (
              <g key={`row-${idx}`}>
                {[26, 112].map((baseX, colIdx) => {
                  const px = baseX + xShift;
                  const crimpPath = buildMiniCrimpPath(px, topY, packW, 6.2, 14);
                  const bodyY = topY + 6.2;
                  const bodyH = packH - 6.2;
                  const artY = bodyY + 11;
                  const artH = bodyH - 11;

                  return (
                    <g key={`col-${colIdx}`}>
                      {/* Soft thin cast shadow separating each flexible foil pouch from the one behind it */}
                      <rect
                        x={px + 1}
                        y={topY + 4}
                        width={packW}
                        height={packH - 2}
                        rx="1.5"
                        fill="rgba(0,0,0,0.42)"
                      />

                      {/* Thin metallic foil side rails */}
                      <rect
                        x={px}
                        y={bodyY}
                        width={packW}
                        height={bodyH}
                        rx="1.2"
                        fill="url(#box-pack-hdr)"
                        stroke="#2b0808"
                        strokeWidth="0.9"
                      />

                      {/* Miniature red/green arena split or actual showdown art peek */}
                      {showDetailedArt ? (
                        <g>
                          <image
                            href={packCoverShowdownImg}
                            x={px + 2.2}
                            y={artY}
                            width={packW - 4.4}
                            height={artH}
                            preserveAspectRatio="xMidYMin slice"
                          />
                        </g>
                      ) : (
                        <g>
                          <rect x={px + 2.2} y={artY} width={(packW - 4.4) * 0.54} height={artH} fill="#d94600" />
                          <rect x={px + 2.2 + (packW - 4.4) * 0.54} y={artY} width={(packW - 4.4) * 0.46} height={artH} fill="#4da614" />
                          <polygon
                            points={`${px + packW * 0.56},${artY} ${px + packW * 0.5},${artY} ${px + packW * 0.45},${artY + artH} ${px + packW * 0.51},${artY + artH}`}
                            fill="#fef9c3"
                            opacity="0.72"
                          />
                        </g>
                      )}

                      {/* Crisp metallic gold horizontal divider bar under header */}
                      <rect x={px} y={artY - 1.4} width={packW} height="1.8" fill="url(#box-gold-trim)" />

                      {/* Miniature foil title strip bars (white + lime hint matching real pack) */}
                      <rect x={px + 13} y={bodyY + 2.4} width={packW - 26} height="2.4" rx="1" fill="#ffffff" opacity="0.9" />
                      <rect x={px + 15} y={bodyY + 5.8} width={packW - 30} height="2.4" rx="1" fill="#a3e635" opacity="0.92" />

                      {/* Thin left/right gold foil rail highlights */}
                      <rect x={px} y={bodyY} width="2.2" height={bodyH} fill="url(#box-gold-trim)" opacity="0.92" />
                      <rect x={px + packW - 2.2} y={bodyY} width="2.2" height={bodyH} fill="url(#box-gold-trim)" opacity="0.92" />

                      {/* Serrated zigzag gold foil top crimp */}
                      <path
                        d={crimpPath}
                        fill="url(#box-pack-crimp)"
                        stroke="#3b1106"
                        strokeWidth="0.65"
                        strokeLinejoin="round"
                      />
                      {/* Vertical foil crimp rib ticks */}
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((k) => {
                        const tx = px + (k * packW) / 14;
                        return (
                          <line
                            key={k}
                            x1={tx}
                            y1={topY + 2.4}
                            x2={tx}
                            y2={topY + 5.7}
                            stroke="rgba(255,251,235,0.42)"
                            strokeWidth="0.55"
                          />
                        );
                      })}

                      {/* Glossy flexible foil diagonal sheen */}
                      <rect
                        x={px}
                        y={bodyY}
                        width={packW}
                        height={bodyH}
                        fill="url(#box-pack-sheen)"
                        opacity={0.72}
                      />

                      {/* Subtle front-to-back atmospheric dimming */}
                      {shadeOpacity > 0 && (
                        <rect
                          x={px}
                          y={topY}
                          width={packW}
                          height={packH}
                          fill={`rgba(24,4,4,${shadeOpacity.toFixed(2)})`}
                        />
                      )}

                      {/* Top contact shadow under the lip of the pack directly behind */}
                      {idx < BOX_PACK_ROWS.length - 1 && (
                        <rect
                          x={px}
                          y={bodyY}
                          width={packW}
                          height="4"
                          fill="url(#box-pack-shadow)"
                          opacity="0.35"
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>

        {/* Subtle cardboard divider lip centered cleanly between the two columns */}
        <polygon
          points="103,200 109,200 115,195.8 109,195.8"
          fill="#6b1010"
          stroke="url(#box-gold-trim)"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />

        {/* 4. Right 3D perspective side wall — exact shared edge FR(196,200)->BR(196,276) */}
        <polygon points="196,200 256,158 256,234 196,276" fill="url(#box-side-face)" />

        {/* Perspective-slanted panel & text matching the exact -0.7 side-wall slope */}
        <g transform="translate(226, 217) matrix(1, -0.7, 0, 1, 0, 0)">
          <rect
            x="-23"
            y="-28"
            width="46"
            height="56"
            rx="4"
            fill="rgba(0,0,0,0.24)"
            stroke="rgba(254,240,138,0.46)"
            strokeWidth="1.6"
          />
          <text
            x="0"
            y="-9"
            textAnchor="middle"
            fill="#fef08a"
            fontFamily="var(--font-display), sans-serif"
            fontSize="8.5"
            fontWeight="800"
            letterSpacing="0.5"
            opacity="0.92"
          >
            TABLETOP
          </text>
          <line x1="-17" y1="-2" x2="17" y2="-2" stroke="rgba(254,240,138,0.4)" strokeWidth="1" />
          <text
            x="0"
            y="10"
            textAnchor="middle"
            fill="#fde047"
            fontFamily="var(--font-display), sans-serif"
            fontSize="8.2"
            fontWeight="800"
            letterSpacing="0.4"
            opacity="0.88"
          >
            BOOSTER
          </text>
          <text
            x="0"
            y="21"
            textAnchor="middle"
            fill="#fef3c7"
            fontFamily="var(--font-display), sans-serif"
            fontSize="9"
            fontWeight="800"
            letterSpacing="0.8"
            opacity="0.82"
          >
            BOX
          </text>
        </g>

        {/* 5. Low front tray face — "24 PACKS" + "12 CARDS PER PACK" */}
        <polygon points="16,200 196,200 196,276 16,276" fill="url(#box-front-face)" />

        {/* Split red/green inner showcase panel on the bottom tray */}
        <g clipPath="url(#box-front-panel-clip)">
          <rect x="24" y="207" width="164" height="62" fill="#2a0606" />
          <polygon points="24,207 110,207 96,269 24,269" fill="rgba(220,38,38,0.34)" />
          <polygon points="110,207 188,207 188,269 96,269" fill="rgba(22,163,74,0.34)" />
          <line x1="110" y1="207" x2="96" y2="269" stroke="rgba(254,240,138,0.45)" strokeWidth="1.8" />
        </g>
        <rect
          x="24"
          y="207"
          width="164"
          height="62"
          rx="4"
          stroke="rgba(254,240,138,0.52)"
          strokeWidth="1.8"
        />

        {/* Big gold-rimmed "24 PACKS" emblem */}
        <rect
          x="42"
          y="215"
          width="128"
          height="28"
          rx="14"
          fill="#260606"
          stroke="url(#box-gold-trim)"
          strokeWidth="2.6"
        />
        <text
          x="106"
          y="235"
          textAnchor="middle"
          fill="#fef08a"
          fontFamily="var(--font-display), sans-serif"
          fontSize="15.5"
          fontWeight="800"
          letterSpacing="1"
        >
          24 PACKS
        </text>

        {/* Explicit "12 CARDS PER PACK" label on the front side of the bottom box */}
        <text
          x="106"
          y="259"
          textAnchor="middle"
          fill="#fef3c7"
          fontFamily="var(--font-display), sans-serif"
          fontSize="10"
          fontWeight="800"
          letterSpacing="1.1"
          stroke="#260606"
          strokeWidth="2.8"
          paintOrder="stroke"
        >
          12 CARDS PER PACK
        </text>

        {/* Diagonal glossy sheen across front face */}
        <polygon points="16,200 196,200 196,276 16,276" fill="url(#box-sheen)" />

        {/* 6. Foreground gold wireframe ONLY — never overlaps the left rising packs */}
        <path
          d="M 16 200 L 16 276 L 196 276 L 256 234 L 256 158 L 196 200 L 16 200 M 196 200 L 196 276"
          stroke="url(#box-gold-trim)"
          strokeWidth="4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {/* Subtle specular highlight glint on front-top & front-right corner */}
        <path
          d="M 18 200 L 196 200 L 196 274"
          stroke="rgba(255,251,235,0.48)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
