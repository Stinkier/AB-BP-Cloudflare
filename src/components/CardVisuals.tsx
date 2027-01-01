import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { PublicCard, Side, SigilType, TraitKind } from '../game/cards';
import { DEFAULT_EXPANSION_YEAR, getExpansionYear } from '../game/expansionYears';
import {
  getCardDescNodes,
  getDescScale,
  getTitleScale,
  isWardOneValue,
  stripStandaloneWardOne,
  type CardDescToken,
} from '../utils/cardText';
import { registerBorderShine } from '../utils/borderShineController';

const SILVER_COIN_SRC = '/assets/aistudio/Blank_Silver_Shiny_Coin_4152c5b3.png';

const graphemeSegmenter: Intl.Segmenter | null =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

export function countEmojiGraphemes(raw: string): number {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 1;
  if (graphemeSegmenter) {
    let count = 0;
    for (const seg of graphemeSegmenter.segment(trimmed)) {
      if (seg.segment.trim().length > 0) count++;
    }
    return Math.max(1, Math.min(4, count));
  }
  const count = Array.from(trimmed).filter((ch) => ch.trim().length > 0).length;
  return Math.max(1, Math.min(4, count));
}

const DESC_FIT_STEPS = [1, 0.96, 0.92, 0.88, 0.84, 0.8, 0.77, 0.75];

export function traitsFromUnit(u: {
  guard?: boolean;
  pierce?: boolean;
  repel?: boolean;
  shielded?: boolean;
  bubble?: boolean;
  lifesteal?: boolean;
  ward?: unknown;
}, baseTraits: TraitKind[] = []): TraitKind[] {
  const ordered: TraitKind[] = [];
  const push = (t: TraitKind) => {
    if (!ordered.includes(t)) ordered.push(t);
  };
  for (const t of baseTraits) {
    if (
      (t === 'piercing' && u.pierce) ||
      (t === 'guard' && u.guard) ||
      (t === 'repel' && u.repel) ||
      (t === 'shielded' && u.shielded) ||
      (t === 'bubble' && u.bubble) ||
      (t === 'lifesteal' && u.lifesteal) ||
      (t === 'ward' && !!u.ward)
    ) {
      push(t);
    }
  }
  if (u.pierce) push('piercing');
  if (u.guard) push('guard');
  if (u.repel) push('repel');
  if (u.shielded) push('shielded');
  if (u.bubble) push('bubble');
  if (u.lifesteal) push('lifesteal');
  if (u.ward) push('ward');
  return ordered;
}

const HP_HEART_PATH =
  'M 52 18.5 C 45.2 6, 37.5 0, 26.5 0 C 11.4 0, 0 14.5, 0 33.5 C 0 62, 22 83.5, 48.3 100.3 Q 52 102.66, 55.7 100.3 C 82 83.5, 104 62, 104 33.5 C 104 14.5, 92.6 0, 77.5 0 C 66.5 0, 58.8 6, 52 18.5 Z';

// Strict 90-degree bold plus optically centered in the Hp Heart body (native 104x102 space)
const LIFESTEAL_PLUS_CUTOUT =
  'M 43.5 26.5 H 60.5 V 40 H 74 V 57 H 60.5 V 70.5 H 43.5 V 57 H 30 V 40 H 43.5 Z';

// Flat-topped & flat-bottomed regular hexagon (circumradius 20.5) centered at (32, 32)
const WARD_HEX_PATH =
  'M 52.5 32 L 42.25 49.75 L 21.75 49.75 L 11.5 32 L 21.75 14.25 L 42.25 14.25 Z';

// 4-pointed curved astroid sparkle carved transparently for non-1 Wards (Ward 2, Ward—cost, etc.)
const WARD_SPARKLE_CUTOUT =
  'M 32 20.5 Q 34 30 43.5 32 Q 34 34 32 43.5 Q 30 34 20.5 32 Q 30 30 32 20.5 Z';

// Bold geometric "1" carved transparently inside WARD_HEX_PATH for standard Ward 1
const WARD_ONE_CUTOUT =
  'M 29.8 21.2 L 34.8 21.2 L 34.8 38.6 L 39.4 38.6 L 39.4 43.0 L 25.0 43.0 L 25.0 38.6 L 29.6 38.6 L 29.6 26.8 L 25.6 29.6 L 23.6 25.8 Z';

function resolveWardBadgeKind(
  card: Pick<PublicCard, 'ward' | 'wardText'>,
  wardLabel?: string | null
): '1' | 'special' {
  if (wardLabel?.trim()) {
    return isWardOneValue(wardLabel) ? '1' : 'special';
  }
  if (card.wardText?.trim()) {
    return isWardOneValue(card.wardText) ? '1' : 'special';
  }
  if (card.ward) {
    return card.ward.kind === 'resource' && card.ward.amount === 1 ? '1' : 'special';
  }
  return '1';
}

// Classic heater shield outer contour + evenly inset transparent inner shield cutout
const SHIELDED_OUTER_PATH =
  'M 32 13 C 39 16, 45 17, 49 17 L 48 33 C 47 44, 39 50, 32 53 C 25 50, 17 44, 16 33 L 15 17 C 19 17, 25 16, 32 13 Z';
const SHIELDED_INNER_CUTOUT =
  'M 32 18.2 C 37.2 20.5, 41.4 21.3, 44.2 21.3 L 43.4 32.8 C 42.6 40.8, 36.9 45.2, 32 47.6 C 27.1 45.2, 21.4 40.8, 20.6 32.8 L 19.8 21.3 C 22.6 21.3, 26.8 20.5, 32 18.2 Z';

export function TraitIcon({
  trait,
  className = '',
  inline = false,
  wardBadge,
}: {
  trait: TraitKind;
  className?: string;
  inline?: boolean;
  wardBadge?: string | null;
}) {
  if (trait === 'piercing') {
    return (
      <svg
        className={`trait-svg trait-piercing ${inline ? 'trait-inline' : ''} ${className}`.trim()}
        viewBox={inline ? '11 9 42 47' : '0 0 64 64'}
        role="img"
        aria-label="Piercing"
      >
        {!inline && <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="4.2" />}
        {/* Split blocks pierced straight upward by arrow */}
        <rect x="16" y="34" width="10.5" height="14.5" rx="1.2" fill="currentColor" />
        <rect x="37.5" y="34" width="10.5" height="14.5" rx="1.2" fill="currentColor" />
        {/* Upward piercing arrow */}
        <line x1="32" y1="53" x2="32" y2="16" stroke="currentColor" strokeWidth="5.2" strokeLinecap="round" />
        <polyline
          points="21.5,25.5 32,14.5 42.5,25.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="5.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (trait === 'guard') {
    return (
      <svg
        className={`trait-svg trait-guard ${inline ? 'trait-inline' : ''} ${className}`.trim()}
        viewBox={inline ? '10 10 44 44' : '0 0 64 64'}
        role="img"
        aria-label="Guard"
      >
        {!inline && <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="4.2" />}
        <circle cx="32" cy="32" r="11.2" fill="none" stroke="currentColor" strokeWidth={inline ? '4.2' : '3.6'} />
        <line x1="32" y1="14" x2="32" y2="25.5" stroke="currentColor" strokeWidth={inline ? '4.2' : '3.6'} strokeLinecap="round" />
        <line x1="32" y1="38.5" x2="32" y2="50" stroke="currentColor" strokeWidth={inline ? '4.2' : '3.6'} strokeLinecap="round" />
        <line x1="14" y1="32" x2="25.5" y2="32" stroke="currentColor" strokeWidth={inline ? '4.2' : '3.6'} strokeLinecap="round" />
        <line x1="38.5" y1="32" x2="50" y2="32" stroke="currentColor" strokeWidth={inline ? '4.2' : '3.6'} strokeLinecap="round" />
      </svg>
    );
  }
  if (trait === 'repel') {
    return (
      <svg
        className={`trait-svg trait-repel ${inline ? 'trait-inline' : ''} ${className}`.trim()}
        viewBox={inline ? '11 9 42 46' : '0 0 64 64'}
        role="img"
        aria-label="Repel"
      >
        {!inline && <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="4.2" />}
        <path
          d="M 21 48 C 25 40, 17 34, 21 26 C 24 20, 21 16, 20 15"
          fill="none"
          stroke="currentColor"
          strokeWidth={inline ? '4.8' : '4.2'}
          strokeLinecap="round"
        />
        <path
          d="M 32 50 C 37 40, 27 33, 32 24 C 35 18, 32 14, 31 13"
          fill="none"
          stroke="currentColor"
          strokeWidth={inline ? '5.4' : '4.8'}
          strokeLinecap="round"
        />
        <path
          d="M 43 48 C 47 40, 39 34, 43 26 C 46 20, 43 16, 42 15"
          fill="none"
          stroke="currentColor"
          strokeWidth={inline ? '4.8' : '4.2'}
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (trait === 'bubble') {
    return (
      <svg
        className={`trait-svg trait-bubble ${inline ? 'trait-inline' : ''} ${className}`.trim()}
        viewBox={inline ? '10 10 44 44' : '0 0 64 64'}
        role="img"
        aria-label="Bubble"
      >
        {!inline && <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="4.2" />}
        <circle cx="32" cy="32" r="19.2" fill="none" stroke="currentColor" strokeWidth={inline ? '4.2' : '3.6'} />
        <ellipse
          cx="39.5"
          cy="24.5"
          rx="5.4"
          ry="2.8"
          transform="rotate(45 39.5 24.5)"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (trait === 'lifesteal') {
    return (
      <svg
        className={`trait-svg trait-lifesteal ${inline ? 'trait-inline' : ''} ${className}`.trim()}
        viewBox={inline ? '0 0 104 102' : '0 0 64 64'}
        role="img"
        aria-label="Lifesteal"
      >
        {!inline && <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="4.2" />}
        <path
          d={`${HP_HEART_PATH} ${LIFESTEAL_PLUS_CUTOUT}`}
          fill="currentColor"
          fillRule="evenodd"
          transform={inline ? undefined : 'translate(11.98, 13.8) scale(0.385)'}
        />
      </svg>
    );
  }
  if (trait === 'ward') {
    if (inline) {
      return (
        <svg
          className={`trait-svg trait-ward trait-inline ${className}`.trim()}
          viewBox="10 12 44 40"
          role="img"
          aria-label="Ward"
        >
          <path d={WARD_HEX_PATH} fill="#d97706" />
        </svg>
      );
    }
    const isOne = isWardOneValue(wardBadge);
    return (
      <svg
        className={`trait-svg trait-ward ${isOne ? 'is-one' : 'is-special'} ${className}`.trim()}
        viewBox="0 0 64 64"
        role="img"
        aria-label={isOne ? 'Ward 1' : 'Ward'}
      >
        <circle cx="32" cy="32" r="29" fill="none" stroke="#d97706" strokeWidth="4.2" />
        <path
          d={`${WARD_HEX_PATH} ${isOne ? WARD_ONE_CUTOUT : WARD_SPARKLE_CUTOUT}`}
          fill="#d97706"
          fillRule="evenodd"
        />
      </svg>
    );
  }
  return (
    <svg
      className={`trait-svg trait-shielded ${inline ? 'trait-inline' : ''} ${className}`.trim()}
      viewBox={inline ? '11 9 42 47' : '0 0 64 64'}
      role="img"
      aria-label="Shielded"
    >
      {!inline && <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="4.2" />}
      <path
        d={`${SHIELDED_OUTER_PATH} ${SHIELDED_INNER_CUTOUT}`}
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  );
}

export function PigSnoutSvg({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 102" aria-hidden="true">
      <ellipse cx="60" cy="53" rx="58" ry="47" fill="#296317" />
      <ellipse cx="60" cy="48.5" rx="56" ry="45" fill="#4f9421" stroke="#245714" strokeWidth="3" />
      <ellipse cx="60" cy="47.3" rx="50.5" ry="42" fill="#d5ee1c" />
      <ellipse cx="39" cy="48.7" rx="10.6" ry="15.3" fill="#256114" />
      <ellipse cx="78.8" cy="48.6" rx="11.2" ry="13.7" fill="#256114" />
    </svg>
  );
}

export const SnoutIcon = PigSnoutSvg;

export function BirdEggSvg({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 100" aria-hidden="true">
      <path
        d="M40 5 C61 5 74 36 74 61 C74 82 59 95 40 95 C21 95 6 82 6 61 C6 36 19 5 40 5 Z"
        fill="#ffe5b8"
        stroke="#9b5b49"
        strokeWidth="5"
      />
      <path
        d="M28 19 C22 28 18 42 18 54"
        fill="none"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export const BIRD_SILHOUETTE_PATH =
  'M 42 29 C 31 28 28 22 33 16 C 37 12 45 12 51 15 C 48 8 52 3 60 3 C 73 3 83 14 86 27 C 104 36 115 54 114 75 C 113 98 94 115 66 115 C 37 115 18 98 18 74 C 18 69 18.5 64 19.5 60 C 23 45 31 34 42 29 Z M 22 59 L 14 45 L 8 50 L 19 62 Z M 20 62 L 4 55 L 2 63 L 19 66 Z M 20 67 L 8 71 L 11 78 L 21 71 Z';

export const PIG_SILHOUETTE_PATH =
  'M 55 21 C 62 21 68 22 74 25 C 76 13 83 8 91 12 C 99 16 98 26 90 34 C 103 44 109 58 108 73 C 107 94 87 107 59 107 C 31 107 12 93 12 71 C 12 49 24 32 41 24 C 37 13 41 4 50 4 C 59 4 61 13 55 21 Z';

export function BirdSilhouetteSvg({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      <path d={BIRD_SILHOUETTE_PATH} fill="currentColor" />
    </svg>
  );
}

export function PigSilhouetteSvg({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 112" aria-hidden="true">
      <path d={PIG_SILHOUETTE_PATH} fill="currentColor" />
    </svg>
  );
}

export function StopwatchSvg({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 92" aria-hidden="true">
      {/* Top stopwatch crown */}
      <rect x="29" y="3" width="22" height="10" rx="3.5" fill="#1D63B8" stroke="#0E3566" strokeWidth="2.5" />
      <rect x="35" y="11" width="10" height="8" fill="#1854A0" />
      {/* Angled right side pusher */}
      <rect
        x="57"
        y="14"
        width="13"
        height="9"
        rx="3"
        transform="rotate(42 63.5 18.5)"
        fill="#1D63B8"
        stroke="#0E3566"
        strokeWidth="2.2"
      />
      {/* Main flat circular body */}
      <circle cx="40" cy="53" r="34" fill="#1D63B8" stroke="#0E3566" strokeWidth="4.5" />
    </svg>
  );
}

export function QuestCheckSvg({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#7cb82f" stroke="#4c7a12" strokeWidth="4" />
      <polyline
        points="21,42 34,54 60,26"
        fill="none"
        stroke="#ffffff"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HpHeartSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 104 102"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <path
        d="M 52 18.5 C 45.2 6, 37.5 0, 26.5 0 C 11.4 0, 0 14.5, 0 33.5 C 0 62, 22 83.5, 48.3 100.3 Q 52 102.66, 55.7 100.3 C 82 83.5, 104 62, 104 33.5 C 104 14.5, 92.6 0, 77.5 0 C 66.5 0, 58.8 6, 52 18.5 Z"
        fill="#C91F24"
      />
    </svg>
  );
}

export function SigilSymbolBadge({
  sigilType,
  value,
  variant = 'full',
}: {
  sigilType: SigilType;
  value?: number | '∞' | null;
  variant?: 'full' | 'mini' | 'board';
}) {
  if (sigilType === 'quest') {
    return (
      <div className={`sigil-sym sigil-sym-quest sigil-sym-${variant}`} aria-label="Quest Sigil">
        <QuestCheckSvg className="sigil-sym-svg" />
      </div>
    );
  }
  if (sigilType === 'charge') {
    return (
      <div className={`sigil-sym sigil-sym-charge sigil-sym-${variant}`} aria-label={`${value ?? 0} charges`}>
        <img
          src={SILVER_COIN_SRC}
          alt=""
          aria-hidden="true"
          className="charge-coin-img charge-coin-bottom"
        />
        <img
          src={SILVER_COIN_SRC}
          alt=""
          aria-hidden="true"
          className="charge-coin-img charge-coin-top"
        />
        <span className="sigil-sym-num charge-coin-num">{value ?? 0}</span>
      </div>
    );
  }
  return (
    <div className={`sigil-sym sigil-sym-countdown sigil-sym-${variant}`} aria-label={`Countdown ${value ?? ''}`}>
      <StopwatchSvg className="sigil-sym-svg" />
      <span className={`sigil-sym-num stopwatch-sym-num ${value === '∞' ? 'is-inf' : ''}`}>{value ?? ''}</span>
    </div>
  );
}

export function InlineAtkIcon({ className }: { className?: string } = {}) {
  return (
    <svg
      className={className ? `desc-inline-icon desc-atk-icon ${className}` : 'desc-inline-icon desc-atk-icon'}
      viewBox="0 0 100 110"
      aria-hidden="true"
    >
      <polygon points="50,0 100,37.4 100,110 0,110 0,37.4" fill="#0E8A43" />
    </svg>
  );
}

export function InlineHpIcon({ className }: { className?: string } = {}) {
  return (
    <svg
      className={className ? `desc-inline-icon desc-hp-icon ${className}` : 'desc-inline-icon desc-hp-icon'}
      viewBox="0 0 104 102"
      aria-hidden="true"
    >
      <path
        d="M 52 18.5 C 45.2 6, 37.5 0, 26.5 0 C 11.4 0, 0 14.5, 0 33.5 C 0 62, 22 83.5, 48.3 100.3 Q 52 102.66, 55.7 100.3 C 82 83.5, 104 62, 104 33.5 C 104 14.5, 92.6 0, 77.5 0 C 66.5 0, 58.8 6, 52 18.5 Z"
        fill="#C91F24"
      />
    </svg>
  );
}

const CARD_BACK_SRC: Record<Side, string> = {
  B: '/assets/aistudio/card-back-birds_c0661a55.png',
  P: '/assets/aistudio/card-back-pigs_b5a8088e.png',
};

export function getCardRarityTier(
  card: Pick<PublicCard, 'rarity' | 'token'>,
  isToken?: boolean
): 'token' | 'L' | 'R' | 'C' {
  if (card.token || isToken) return 'token';
  if (card.rarity === 'L') return 'L';
  if (card.rarity === 'R') return 'R';
  return 'C';
}

export function getCardRarityClass(
  card: Pick<PublicCard, 'rarity' | 'token'>,
  isToken?: boolean
): string {
  const tier = getCardRarityTier(card, isToken);
  if (tier === 'token') return 'rarity-token';
  if (tier === 'L') return 'rarity-l';
  if (tier === 'R') return 'rarity-r';
  return 'rarity-c';
}

export function CardBack({
  side,
  label,
  className = '',
}: {
  side: Side | 'any';
  label?: string;
  className?: string;
}) {
  const src = side === 'B' || side === 'P' ? CARD_BACK_SRC[side] : null;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const cls = side === 'B' ? 'birds' : side === 'P' ? 'pigs' : 'random';
  const showArt = Boolean(src) && !imgFailed;

  return (
    <div
      className={`deck-card-back ${cls} ${showArt ? 'has-art' : 'is-fallback'} ${className}`.trim()}
      data-card-back-side={side}
    >
      {showArt && src ? (
        <img
          src={src}
          alt={side === 'B' ? 'Birds card back' : 'Pigs card back'}
          draggable={false}
          className="deck-card-back-img"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div className="deck-card-back-fallback" aria-hidden="true">
          <div className="deck-card-back-gold-frame">
            {side === 'B' ? (
              <BirdSilhouetteSvg className="deck-fallback-silhouette is-bird" />
            ) : side === 'P' ? (
              <PigSilhouetteSvg className="deck-fallback-silhouette is-pig" />
            ) : (
              <div className="deck-fallback-split-emblem">
                <BirdSilhouetteSvg className="deck-fallback-silhouette is-bird is-half" />
                <PigSilhouetteSvg className="deck-fallback-silhouette is-pig is-half" />
              </div>
            )}
          </div>
        </div>
      )}
      {label ? <span className="deck-label">{label}</span> : null}
    </div>
  );
}

export interface CardArtCrop {
  scale: number;
  x: number;
  y: number;
  bg: string;
}

export function shouldShowAtk(
  baseAtk: number | null | undefined,
  displayAtk: number,
  hasAtk?: boolean
): boolean {
  return Boolean(hasAtk) || baseAtk != null || displayAtk > 0;
}

interface MiniCardProps {
  card: PublicCard;
  atk?: number;
  hasAtk?: boolean;
  hp?: number;
  cd?: number | '∞';
  cost?: number;
  noCost?: boolean;
  traits?: TraitKind[];
  wardLabel?: string;
  stunned?: boolean;
  extraClass?: string;
  bounceAtk?: boolean;
  bounceHp?: boolean;
  customImage?: string | null;
  artCrop?: CardArtCrop;
  onBoard?: boolean;
}

export const MiniCard = React.memo(function MiniCard({
  card,
  atk,
  hasAtk,
  hp,
  cd,
  cost,
  noCost,
  traits,
  wardLabel,
  stunned,
  extraClass = '',
  bounceAtk = false,
  bounceHp = false,
  customImage,
  artCrop,
  onBoard = false,
}: MiniCardProps) {
  const pig = card.side === 'P';
  const unit = card.type === 'unit';
  const displayAtk = atk ?? card.atk ?? 0;
  const displayHp = hp ?? card.hp ?? 0;
  const baseAtk = card.atk ?? 0;
  const baseHp = card.hp ?? 0;
  const showAtk = shouldShowAtk(card.atk, displayAtk, hasAtk);
  const displayCost = cost ?? card.cost;
  const costModClass =
    displayCost < card.cost ? 'cost-discounted' : displayCost > card.cost ? 'cost-increased' : '';
  const activeTraits = traits ?? card.traits ?? [];
  const hasBubbleTrait = Boolean(onBoard && activeTraits.includes('bubble'));
  const resolvedWardBadge = resolveWardBadgeKind(card, wardLabel);
  const sigilType: SigilType = card.sigilType || 'countdown';
  const sigilVal = cd ?? (sigilType === 'charge' ? card.charges : card.countdown);

  const emojiCount = customImage ? 1 : countEmojiGraphemes(card.emoji);
  const rarityCls = onBoard ? '' : getCardRarityClass(card);
  const rarityTier = getCardRarityTier(card);

  return (
    <div
      className={`card ${pig ? 'pig-card' : ''} ${onBoard ? 'on-board' : rarityCls} ${stunned ? 'stunned' : ''} ${hasBubbleTrait ? 'has-bubble-sheen' : ''} ${extraClass}`.trim()}
      data-rarity={onBoard ? undefined : rarityTier}
    >
      <div
        className={`card-art-fill ${!customImage ? `emoji-count-${emojiCount}` : ''}`.trim()}
        style={artCrop?.bg && artCrop.bg !== 'transparent' ? { backgroundColor: artCrop.bg } : undefined}
      >
        {customImage ? (
          <img
            src={customImage}
            alt={card.name}
            draggable={false}
            referrerPolicy="no-referrer"
            className="custom-card-art-img"
            style={{
              transform: `translate(${artCrop?.x ?? 0}%, ${artCrop?.y ?? 0}%) scale(${artCrop?.scale ?? 1})`,
            }}
          />
        ) : (
          <span className="card-art-emoji-run">{card.emoji}</span>
        )}
      </div>
      {!noCost && (
        <div className={`badge badge-cost ${pig ? 'snout-cost' : 'egg-cost'} ${costModClass}`.trim()}>
          {pig ? <PigSnoutSvg className="badge-cost-svg" /> : <BirdEggSvg className="badge-cost-svg" />}
          <span className="badge-num">{displayCost}</span>
        </div>
      )}
      {unit && (
        <>
          {showAtk && (
            <div
              className={`badge badge-atk-house ${displayAtk > baseAtk ? 'buffed-text' : ''} ${bounceAtk ? 'stat-boost-bounce' : ''}`.trim()}
            >
              {displayAtk}
            </div>
          )}
          <div
            className={`badge badge-hp ${displayHp > baseHp ? 'buffed-text' : ''} ${bounceHp ? 'stat-boost-bounce' : ''}`.trim()}
          >
            <HpHeartSvg className="badge-hp-svg" />
            <span className="badge-num">{displayHp}</span>
          </div>
        </>
      )}
      {card.type === 'sigil' && (
        <div className="badge badge-sigil-sym">
          <SigilSymbolBadge sigilType={sigilType} value={sigilVal} variant="mini" />
        </div>
      )}
      {card.type === 'trick' && (
        <div className="badge badge-trick-wand" aria-hidden="true">
          <svg viewBox="0 0 36 36">
            <line x1="5" y1="31" x2="21" y2="15" stroke="#6930C3" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M23 7 L25.2 12.2 L30.8 12.6 L26.4 16.2 L27.8 21.6 L23 18.6 L18.2 21.6 L19.6 16.2 L15.2 12.6 L20.8 12.2 Z" fill="#6930C3" />
            <circle cx="15" cy="7" r="1.5" fill="#8B5CE6" />
            <circle cx="31" cy="7" r="1.4" fill="#8B5CE6" />
            <circle cx="32" cy="19" r="1.4" fill="#8B5CE6" />
          </svg>
        </div>
      )}
      {activeTraits.length > 0 && (
        <div
          className={`mini-traits-col count-${Math.min(activeTraits.length, 4)}`}
          data-testid="mini-traits"
        >
          {activeTraits.map((t) => (
            <TraitIcon
              key={t}
              trait={t}
              className="mini-trait-icon"
              wardBadge={t === 'ward' ? resolvedWardBadge : undefined}
            />
          ))}
        </div>
      )}
      {stunned && (
        <div className="mini-stun-badge" aria-label="Stunned">
          💤
        </div>
      )}
      <div
        className={`card-name-tag ${activeTraits.length > 0 ? `has-left-traits traits-count-${Math.min(activeTraits.length, 3)}` : ''}`.trim()}
      >
        {card.name}
      </div>
    </div>
  );
});

const BELT_PLAQUE_PATH = 'M 4,10 Q 32,-1 60,10 L 60,38 Q 32,49 4,38 Z';

function BeltPlaqueBadge({
  card,
  cardKey,
  isToken,
}: {
  card: PublicCard;
  cardKey?: string;
  isToken?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  if (card.token || isToken) return null;
  const tier = getCardRarityTier(card, isToken);
  const yearLabel = card.expansionYear || getExpansionYear(card, cardKey) || DEFAULT_EXPANSION_YEAR;
  const gradId = `belt-plaque-grad-${uid}`;

  const stroke =
    tier === 'token'
      ? '#5A5652'
      : tier === 'L'
        ? '#AC620E'
        : tier === 'R'
          ? '#407A96'
          : '#7A7A7C';

  const flatFill = tier === 'token' ? '#8A8580' : '#C2C3C5';
  const fill = tier === 'R' || tier === 'L' ? `url(#${gradId})` : flatFill;

  return (
    <div
      className={`full-card-plaque plaque-${tier.toLowerCase()}`}
      data-testid="full-card-plaque"
      data-rarity={tier}
      aria-label={`Expansion ${yearLabel}`}
    >
      <svg viewBox="0 0 64 48" aria-hidden="true">
        {(tier === 'R' || tier === 'L') && (
          <defs>
            {tier === 'R' ? (
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#60BADA" />
                <stop offset="28%" stopColor="#60BADA" />
                <stop offset="46%" stopColor="#D2ECF8" />
                <stop offset="60%" stopColor="#60BADA" />
                <stop offset="100%" stopColor="#4F9FC0" />
              </linearGradient>
            ) : (
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#DC8610" />
                <stop offset="22%" stopColor="#F6A820" />
                <stop offset="42%" stopColor="#FFF6C8" />
                <stop offset="56%" stopColor="#F6A820" />
                <stop offset="78%" stopColor="#DE8912" />
                <stop offset="100%" stopColor="#F6A820" />
              </linearGradient>
            )}
          </defs>
        )}
        <path d={BELT_PLAQUE_PATH} fill={fill} stroke={stroke} strokeWidth="3" strokeLinejoin="round" />
        <text
          x="32"
          y="25.5"
          textAnchor="middle"
          dominantBaseline="central"
          className="belt-plaque-year"
        >
          {yearLabel}
        </text>
      </svg>
    </div>
  );
}

function renderDescToken(tok: CardDescToken) {
  if (tok.kind === 'play') {
    return <span className="zoom-keyword">{tok.value}</span>;
  }
  if (tok.kind === 'quest') {
    return <span className="zoom-keyword-quest">{tok.value}</span>;
  }
  if (tok.kind === 'trigger') {
    return <span className="zoom-keyword-trigger">{tok.value}</span>;
  }
  if (tok.kind === 'action') {
    return <span className="zoom-keyword-action">{tok.value}</span>;
  }
  if (tok.kind === 'trait') {
    return (
      <span className={`desc-trait desc-trait-${tok.trait}`}>
        <TraitIcon trait={tok.trait} inline className="desc-inline-trait" />
        <span>{tok.value}</span>
      </span>
    );
  }
  if (tok.kind === 'atk') {
    return (
      <span className="desc-stat desc-atk">
        {tok.value}
        <InlineAtkIcon />
      </span>
    );
  }
  if (tok.kind === 'hp') {
    return (
      <span className="desc-stat desc-hp">
        {tok.value}
        <InlineHpIcon />
      </span>
    );
  }
  if (tok.kind === 'egg') {
    return (
      <span className="desc-stat desc-egg">
        {tok.value}
        <BirdEggSvg className="desc-inline-egg" />
      </span>
    );
  }
  if (tok.kind === 'snout') {
    return (
      <span className="desc-stat desc-snout">
        {tok.value}
        <PigSnoutSvg className="desc-inline-snout" />
      </span>
    );
  }
  if (tok.kind === 'statPair') {
    return (
      <span className="desc-stat-pair">
        <span className="desc-stat desc-atk">
          {tok.atk}
          <InlineAtkIcon />
        </span>
        <span className="desc-stat-sep">|</span>
        <span className="desc-stat desc-hp">
          {tok.hp}
          <InlineHpIcon />
        </span>
      </span>
    );
  }
  return <>{tok.value}</>;
}

export const FormattedDesc = React.memo(function FormattedDesc({ text }: { text: string }) {
  if (!text) return null;
  const nodes = getCardDescNodes(text);
  return (
    <>
      {nodes.map((node, i) => {
        if (node.type === 'text') {
          return <React.Fragment key={i}>{node.value}</React.Fragment>;
        }
        return (
          <span key={i} className="desc-cluster">
            {node.lead}
            {renderDescToken(node.token)}
            {node.trail}
          </span>
        );
      })}
    </>
  );
});

export type FullCardAutoFitMode = 'full' | 'grid' | 'off';

export const FullCard = React.memo(function FullCard({
  card,
  cost,
  atk,
  hasAtk,
  hp,
  cd,
  traits: traitsOverride,
  textOverride,
  customImage,
  artCrop,
  artDraggable = false,
  onArtPointerDown,
  autoFit = 'full',
  isToken,
  cardKey,
}: {
  card: PublicCard;
  cost?: number;
  atk?: number;
  hasAtk?: boolean;
  hp?: number;
  cd?: number | '∞';
  traits?: TraitKind[];
  textOverride?: string;
  customImage?: string | null;
  artCrop?: CardArtCrop;
  artDraggable?: boolean;
  onArtPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  autoFit?: FullCardAutoFitMode;
  isToken?: boolean;
  cardKey?: string;
}) {
  const pig = card.side === 'P';
  const traits = traitsOverride ?? card.traits ?? [];
  const hasWardTrait = traits.includes('ward');
  const resolvedWardBadge = resolveWardBadgeKind(card);
  const rawEffectiveText = textOverride !== undefined ? textOverride : card.text;
  const effectiveText =
    hasWardTrait && resolvedWardBadge === '1'
      ? stripStandaloneWardOne(rawEffectiveText, true)
      : rawEffectiveText;
  const hasText = effectiveText.trim().length > 0;
  const hasCustomImg = !!customImage;
  const isOddballMultiTraitOnly = !hasCustomImg && traits.length >= 3 && !hasText;
  const hasCornerTraits = traits.length > 0 && !isOddballMultiTraitOnly;
  const fallbackTitleScale = getTitleScale(card.name);
  const fallbackDescScale = getDescScale(effectiveText, hasCornerTraits ? traits.length : 0);
  const emojiCount = hasCustomImg ? 1 : countEmojiGraphemes(card.emoji);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const titleZoneRef = useRef<HTMLDivElement | null>(null);
  const titleNameRef = useRef<HTMLDivElement | null>(null);
  const descBoxRef = useRef<HTMLDivElement | null>(null);
  const descInnerRef = useRef<HTMLDivElement | null>(null);

  const rarityCls = getCardRarityClass(card, isToken);
  const rarityTier = getCardRarityTier(card, isToken);
  const hasDynamicShine = rarityTier === 'R' || rarityTier === 'L';

  useEffect(() => {
    if (!hasDynamicShine) return;
    const el = cardRef.current;
    if (!el) return;
    return registerBorderShine(el, rarityTier === 'L' ? 'legendary' : 'rare');
  }, [hasDynamicShine, rarityTier]);

  // Lightweight one-shot rAF title fit for large virtualized grids (no ResizeObservers,
  // no synchronous useLayoutEffect reflows, only measures longer titles that might clip).
  useEffect(() => {
    if (autoFit !== 'grid') return;
    if (card.name.trim().length <= 8) return;
    const zone = titleZoneRef.current;
    const nameEl = titleNameRef.current;
    if (!zone || !nameEl) return;

    let rafId = 0;
    rafId = window.requestAnimationFrame(() => {
      const cs = window.getComputedStyle(zone);
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const availH = zone.clientHeight - padY;
      if (availH < 24) return;
      const curScale = fallbackTitleScale > 0 ? fallbackTitleScale : 1;
      const measuredH = Math.max(nameEl.offsetHeight, nameEl.scrollHeight);
      if (measuredH <= 0) return;
      const naturalH = measuredH / curScale;
      const nextScale = naturalH <= availH ? 1 : Math.max(0.36, Math.min(1, (availH / naturalH) * 0.95));
      if (Math.abs(nextScale - curScale) > 0.02) {
        nameEl.style.setProperty('--title-scale', nextScale.toFixed(3));
      }
    });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [autoFit, card.name, fallbackTitleScale]);

  // Keep titles at full 21pt (1.0) whenever they fit within the padded title zone,
  // scaling down smoothly for longer names while preserving top and bottom negative space.
  useLayoutEffect(() => {
    if (autoFit !== 'full') return;
    const zone = titleZoneRef.current;
    const nameEl = titleNameRef.current;
    if (!zone || !nameEl) return;
    let cancelled = false;
    let lastAvailH = -1;

    const fitTitle = (force = false) => {
      if (cancelled) return;
      const cs = window.getComputedStyle(zone);
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const availH = zone.clientHeight - padY;
      if (availH < 24) {
        nameEl.style.setProperty('--title-scale', String(fallbackTitleScale));
        return;
      }
      if (!force && lastAvailH >= 0 && Math.abs(availH - lastAvailH) < 1) {
        return;
      }
      lastAvailH = availH;
      const curScaleRaw = parseFloat(nameEl.style.getPropertyValue('--title-scale'));
      const curScale = Number.isFinite(curScaleRaw) && curScaleRaw > 0 ? curScaleRaw : fallbackTitleScale;
      const measuredH = Math.max(nameEl.offsetHeight, nameEl.scrollHeight);
      if (measuredH <= 0) return;
      const naturalH = measuredH / curScale;
      if (naturalH <= availH) {
        nameEl.style.setProperty('--title-scale', '1');
      } else {
        const nextScale = Math.max(0.36, Math.min(1, (availH / naturalH) * 0.95));
        nameEl.style.setProperty('--title-scale', nextScale.toFixed(3));
      }
    };

    fitTitle(true);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => fitTitle(true)).catch(() => {});
    }
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        cancelled = true;
      };
    }
    const ro = new ResizeObserver(() => fitTitle(false));
    ro.observe(zone);
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [autoFit, card.name, card.token, fallbackTitleScale]);

  // Measure actual wrapped lines so text begins at 16pt (1.0), shrinks smoothly down to 12pt (0.75)
  // to stay within 3 lines, and only wraps onto a 4th line once 12pt at 3 lines is exceeded.
  useLayoutEffect(() => {
    if (autoFit !== 'full') return;
    const box = descBoxRef.current;
    const inner = descInnerRef.current;
    if (!box || !inner || !hasText) return;
    let lastWidth = -1;

    const fitsAt = (scale: number): boolean => {
      box.style.setProperty('--desc-scale', String(scale));
      const cs = window.getComputedStyle(inner);
      const fontSize = parseFloat(cs.fontSize) || 12;
      const lineHeight = parseFloat(cs.lineHeight) || fontSize * 1.18;
      const max3LinesH = lineHeight * 3.18;
      return Math.max(inner.offsetHeight, inner.scrollHeight) <= max3LinesH;
    };

    const fitText = (force = false) => {
      const width = box.clientWidth;
      if (width < 40) {
        box.style.setProperty('--desc-scale', String(fallbackDescScale));
        return;
      }
      // Ignore height-only changes caused by updating --desc-scale itself so ResizeObserver never loops.
      if (!force && lastWidth >= 0 && Math.abs(width - lastWidth) < 1) {
        return;
      }
      lastWidth = width;
      if (fitsAt(DESC_FIT_STEPS[0])) {
        box.style.setProperty('--desc-scale', String(DESC_FIT_STEPS[0]));
        return;
      }
      let lo = 1;
      let hi = DESC_FIT_STEPS.length - 1;
      let chosen = DESC_FIT_STEPS[hi];
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (fitsAt(DESC_FIT_STEPS[mid])) {
          chosen = DESC_FIT_STEPS[mid];
          hi = mid - 1;
        } else {
          lo = mid + 1;
        }
      }
      box.style.setProperty('--desc-scale', String(chosen));
    };

    fitText(true);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => fitText(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [autoFit, effectiveText, hasText, fallbackDescScale]);

  const sigilType: SigilType = card.sigilType || 'countdown';
  const sigilValue = cd ?? (sigilType === 'charge' ? card.charges : card.countdown);
  const displayCost = cost ?? card.cost;
  const costModClass =
    displayCost < card.cost ? 'cost-discounted' : displayCost > card.cost ? 'cost-increased' : '';
  const displayAtk = atk ?? card.atk ?? 0;
  const displayHp = hp ?? card.hp ?? 0;
  const showAtk = shouldShowAtk(card.atk, displayAtk, hasAtk);

  const centerLayoutClass = hasCustomImg
    ? 'center-custom-image'
    : isOddballMultiTraitOnly
      ? 'center-namaka'
      : hasText
        ? 'center-text-only'
        : 'center-art-only';

  const traitRowAlignClass = isOddballMultiTraitOnly
    ? 'traits-center'
    : traits.length === 1
      ? 'traits-right'
      : 'traits-split';

  return (
    <div
      ref={hasDynamicShine ? cardRef : undefined}
      className={`full-card ${pig ? 'pig-card' : ''} ${rarityCls}`}
      data-testid="full-card"
      data-rarity={rarityTier}
    >
      {hasDynamicShine && (
        <div className={`full-card-border-shine is-${rarityTier.toLowerCase()}`} aria-hidden="true">
          <div className="full-card-border-shine-light" />
        </div>
      )}
      <div className="full-card-inner">
        <div className="full-card-left">
          {!card.token && !isToken && rarityTier !== 'token' && (
            <BeltPlaqueBadge card={card} cardKey={cardKey} isToken={isToken} />
          )}
          <div ref={titleZoneRef} className="full-card-title-zone">
            <div
              ref={titleNameRef}
              className="full-card-name"
              style={{ '--title-scale': fallbackTitleScale } as React.CSSProperties}
            >
            {card.name}
          </div>
        </div>
      </div>

      <div className={`full-card-center ${centerLayoutClass}`}>
        <div
          className={`full-card-art-stage ${artDraggable && customImage ? 'is-draggable-art' : ''}`.trim()}
          style={artCrop?.bg && artCrop.bg !== 'transparent' ? { backgroundColor: artCrop.bg } : undefined}
          onPointerDown={artDraggable && customImage ? onArtPointerDown : undefined}
        >
          {customImage ? (
            <img
              src={customImage}
              alt={card.name}
              draggable={false}
              referrerPolicy="no-referrer"
              className="custom-card-art-img is-cover"
              style={{
                transform: `translate(${artCrop?.x ?? 0}%, ${artCrop?.y ?? 0}%) scale(${artCrop?.scale ?? 1})`,
              }}
            />
          ) : (
            <div
              className={`full-card-art emoji-count-${emojiCount}`}
              style={artCrop?.bg && artCrop.bg !== 'transparent' ? { backgroundColor: artCrop.bg } : undefined}
            >
              <span className="full-card-emoji-run">{card.emoji}</span>
            </div>
          )}
          {hasCornerTraits && (
            <div className={`full-card-traits full-card-traits-overlay ${traitRowAlignClass}`} data-testid="full-card-traits">
              {traits.map((t) => (
                <TraitIcon
                  key={t}
                  trait={t}
                  className="full-trait-icon"
                  wardBadge={t === 'ward' ? resolvedWardBadge : undefined}
                />
              ))}
            </div>
          )}
        </div>

        {isOddballMultiTraitOnly && (
          <div className="full-card-traits traits-center" data-testid="full-card-traits">
            {traits.map((t) => (
              <TraitIcon
                key={t}
                trait={t}
                className="full-trait-icon"
                wardBadge={t === 'ward' ? resolvedWardBadge : undefined}
              />
            ))}
          </div>
        )}

        {(hasText || hasCustomImg) && (
          <div
            ref={descBoxRef}
            className={`full-card-desc ${hasCustomImg ? 'is-reserved-band' : ''}`.trim()}
            data-testid="full-card-desc"
            style={{ '--desc-scale': fallbackDescScale } as React.CSSProperties}
          >
            {hasText && (
              <div ref={descInnerRef} className="full-card-desc-inner">
                <FormattedDesc text={effectiveText} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="full-card-right">
        {!card.token && (
          <div className={`full-card-cost ${pig ? 'snout-cost' : 'egg-cost'} ${costModClass}`.trim()}>
            {pig ? <PigSnoutSvg className="full-cost-svg" /> : <BirdEggSvg className="full-cost-svg" />}
            <span className="full-cost-num">{displayCost}</span>
          </div>
        )}
        {card.type === 'unit' && (card.token || isToken) && (
          <div
            className={`full-card-token-label ${card.token ? 'no-cost' : ''} ${!showAtk ? 'hp-only' : ''} ${pig ? 'is-pig' : ''}`.trim()}
            data-testid="full-card-token-label"
          >
            <span>Token</span>
          </div>
        )}
        {card.type === 'unit' ? (
          <div className={`full-card-stats ${!showAtk ? 'hp-only' : ''}`}>
            {showAtk && <div className="full-stat full-atk">{displayAtk}</div>}
            <div className="full-stat full-hp">
              <HpHeartSvg className="full-hp-svg" />
              <span className="full-hp-num">{displayHp}</span>
            </div>
          </div>
        ) : card.type === 'sigil' ? (
          <div className="full-card-sigil-col">
            <SigilSymbolBadge sigilType={sigilType} value={sigilValue} variant="full" />
            <div className="full-card-type sigil-type">Sigil</div>
          </div>
        ) : (
          <div className="full-card-type">Trick</div>
        )}
        </div>
      </div>
    </div>
  );
});
