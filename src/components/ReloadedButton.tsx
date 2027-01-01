import React from 'react';

export type ReloadedVariant =
  | 'tutorial'
  | 'load-replay'
  | 'vs-bot'
  | 'vs-player'
  | 'collection'
  | 'pack-simulator'
  | 'tabletop'
  | 'card-designer'
  | 'instructions'
  | 'database'
  | 'tut-lvl-1'
  | 'tut-lvl-2'
  | 'tut-lvl-3'
  | 'tut-lvl-4'
  | 'start-bot'
  | 'find-match'
  | 'create-room';

interface PanelGeometry {
  outerPolygon: string;
  innerQuad: string;
  /** Safe padding inside the button so text sits centered inside the inner 4-point window */
  textInsetStyle: React.CSSProperties;
}

/**
 * Ten completely unique dual-polygon silhouettes inspired by Angry Birds Reloaded.
 * Every outer frame stays inside 0..100% (so grid tracks never overflow horizontally)
 * with outward-protruding stepped white wedges/flanges/tabs past the main frame edge.
 * Every inner art window is a clean 4-point straight-edged quadrilateral — zero inward notches.
 */
const PANEL_GEOMETRY: Record<ReloadedVariant, PanelGeometry> = {
  // 1. TUTORIAL (Banner): 3–3.5px base border; stepped ledge jutting downward bottom-right 45% (max 6px)
  tutorial: {
    outerPolygon:
      'polygon(0px 3px, 100% 0px, 100% 100%, 55% 100%, 54% calc(100% - 3px), 0.5px calc(100% - 3px))',
    innerQuad:
      'polygon(3px 6px, calc(100% - 3px) 3.5px, calc(100% - 4px) calc(100% - 6px), 3.5px calc(100% - 6px))',
    textInsetStyle: { padding: '4px 6px 6px 6px' },
  },

  // 2. LOAD REPLAY (Banner): 3–4px base border; angled tab upward top-left 40% (max 6px) + slanted wedge right edge (max 7px)
  'load-replay': {
    outerPolygon:
      'polygon(0px 0px, 40% 0px, 41% 3px, calc(100% - 3px) 4px, calc(100% - 3px) 23%, 100% 28%, 100% 74%, calc(100% - 3px) 79%, calc(100% - 3px) 100%, 0px calc(100% - 0.5px))',
    innerQuad:
      'polygon(3px 6px, calc(100% - 7px) 7.5px, calc(100% - 6px) calc(100% - 3.5px), 3.5px calc(100% - 3px))',
    textInsetStyle: { padding: '6px 8px 4px 6px' },
  },

  // 3. VS BOT (Hero Square): 4–5px base border; tapered quad wider at bottom; tapered flange lower-left (max 8px) + shorter tab upper-right (max 9px)
  'vs-bot': {
    outerPolygon:
      'polygon(4px 1px, calc(100% - 4px) 0px, calc(100% - 4px) 3%, 100% 7%, 100% 34%, calc(100% - 4px) 39%, calc(100% - 4px) calc(100% - 1px), 2px 100%, 0px 94%, 0px 49%, 4px 44%)',
    innerQuad:
      'polygon(9px 5px, calc(100% - 9px) 4.5px, calc(100% - 8px) calc(100% - 5.5px), 7.5px calc(100% - 5px))',
    textInsetStyle: { padding: '6px 10px 6px 10px' },
  },

  // 4. VS PLAYER (Hero Square): 4–5px base border; tapered quad wider at top; angled flange upper-right (max 8.5px) + horizontal step bottom-left 45% (max 8.5px)
  'vs-player': {
    outerPolygon:
      'polygon(0px 1px, calc(100% - 4px) 0px, 100% 4%, 100% 56%, calc(100% - 4px) 61%, calc(100% - 4px) calc(100% - 4px), 46% calc(100% - 4px), 44% 100%, 1px 100%, 0px calc(100% - 3px))',
    innerQuad:
      'polygon(4.5px 5px, calc(100% - 8.5px) 4.5px, calc(100% - 9px) calc(100% - 8px), 5px calc(100% - 8.5px))',
    textInsetStyle: { padding: '6px 10px 8px 6px' },
  },

  // 5. COLLECTION (Wide Banner): 3–4px base border; wide stepped ledge bottom-right 50% (max 6.5px) + small angled fin lower-right edge (max 7px)
  collection: {
    outerPolygon:
      'polygon(0px 0.5px, calc(100% - 3px) 0px, calc(100% - 3px) 52%, 100% 56%, 100% 86%, calc(100% - 3px) 90%, calc(100% - 3px) 100%, 49% 100%, 48% calc(100% - 3px), 0px calc(100% - 3px))',
    innerQuad:
      'polygon(3.5px 3px, calc(100% - 6px) 3.5px, calc(100% - 7px) calc(100% - 6.5px), 3px calc(100% - 7px))',
    textInsetStyle: { padding: '4px 10px 7px 12px' },
  },

  // 6. PACK SIMULATOR (Wide Slim Banner): 3–3.5px base border; stepped tab upward top-left 35% (max 6.5px) + low flat flange bottom-left 30% (max 6px)
  'pack-simulator': {
    outerPolygon:
      'polygon(0px 0px, 35% 0px, 36% 3px, 100% 3px, 100% calc(100% - 2.5px), 31% calc(100% - 2.5px), 30% 100%, 0px 100%)',
    innerQuad:
      'polygon(3.5px 6.5px, calc(100% - 3px) 6px, calc(100% - 3.5px) calc(100% - 5.5px), 3px calc(100% - 6px))',
    textInsetStyle: { padding: '6px 10px 6px 8px' },
  },

  // 7. Tabletop Mode (Utility): 2.5–3px base border; crisp angled ledge bottom-right 40% (max 5.5px)
  tabletop: {
    outerPolygon:
      'polygon(0px 1px, 100% 0px, calc(100% - 0.5px) 100%, 60% 100%, 58% calc(100% - 2.5px), 0.5px calc(100% - 2px))',
    innerQuad:
      'polygon(2.5px 3.5px, calc(100% - 2.5px) 3px, calc(100% - 3px) calc(100% - 5.5px), 2.5px calc(100% - 5px))',
    textInsetStyle: { padding: '3px 5px 5px 5px' },
  },

  // 8. Card Designer (Utility): 2.5–3px base border; vertical tapered flange upper-right edge top 65% (max 5.5px)
  'card-designer': {
    outerPolygon:
      'polygon(0px 0.5px, calc(100% - 2.5px) 0px, 100% 4%, 100% 64%, calc(100% - 2.5px) 67%, calc(100% - 2.5px) 100%, 0.5px calc(100% - 0.5px))',
    innerQuad:
      'polygon(2.5px 3px, calc(100% - 5.5px) 2.5px, calc(100% - 5.5px) calc(100% - 3px), 3px calc(100% - 3px))',
    textInsetStyle: { padding: '3px 6px 3px 4px' },
  },

  // 9. Instructions (Utility): 2.5–3px base border; stepped tapered ledge lower-left edge bottom 60% (max 5.5px)
  instructions: {
    outerPolygon:
      'polygon(2.5px 0px, 100% 1px, calc(100% - 0.5px) calc(100% - 0.5px), 0.5px 100%, 0px 42%, 2.5px 39%)',
    innerQuad:
      'polygon(5.5px 2.5px, calc(100% - 2.5px) 3.5px, calc(100% - 3px) calc(100% - 3px), 5.5px calc(100% - 2.5px))',
    textInsetStyle: { padding: '3px 4px 3px 6px' },
  },

  // 10. Database (Utility): 2.5–3px base border; angled tab upward top-right 45% (max 5px)
  database: {
    outerPolygon:
      'polygon(0.5px 2.5px, 54% 2.5px, 56% 0px, calc(100% - 0.5px) 0px, 100% calc(100% - 0.5px), 0px 100%)',
    innerQuad:
      'polygon(3px 5.5px, calc(100% - 2.5px) 5px, calc(100% - 3px) calc(100% - 2.5px), 2.5px calc(100% - 3px))',
    textInsetStyle: { padding: '5px 5px 3px 5px' },
  },

  // 11. Tutorial Level 1: slim 3–4px white border, subtle stepped ledge bottom-right
  'tut-lvl-1': {
    outerPolygon:
      'polygon(0px 2px, 100% 0px, calc(100% - 1px) 100%, 58% 100%, 56.5% calc(100% - 3px), 0.5px calc(100% - 3.5px))',
    innerQuad:
      'polygon(3.5px 5.5px, calc(100% - 3.5px) 3.5px, calc(100% - 4.5px) calc(100% - 6.5px), 4px calc(100% - 7px))',
    textInsetStyle: { padding: '6px 14px 8px 14px' },
  },

  // 12. Tutorial Level 2: slim 3–4px white border, gentle top-left tab + right flange
  'tut-lvl-2': {
    outerPolygon:
      'polygon(0px 0px, 38% 0px, 39.5% 3px, calc(100% - 3px) 4px, calc(100% - 3px) 28%, 100% 33%, 100% 76%, calc(100% - 3px) 81%, calc(100% - 3px) 100%, 0.5px calc(100% - 1px))',
    innerQuad:
      'polygon(3.5px 6.5px, calc(100% - 6.5px) 7.5px, calc(100% - 6.5px) calc(100% - 3.5px), 4px calc(100% - 4.5px))',
    textInsetStyle: { padding: '7px 16px 6px 14px' },
  },

  // 13. Tutorial Level 3: slim 3–4px white border, lower-left flange + top-right tilt
  'tut-lvl-3': {
    outerPolygon:
      'polygon(3px 1.5px, calc(100% - 1px) 0px, 100% calc(100% - 2px), 3.5px 100%, 0px 92%, 0px 44%, 3px 40%)',
    innerQuad:
      'polygon(6.5px 5px, calc(100% - 4px) 3.5px, calc(100% - 3.5px) calc(100% - 5.5px), 6.5px calc(100% - 4px))',
    textInsetStyle: { padding: '6px 14px 6px 16px' },
  },

  // 14. Tutorial Level 4: slim 3–4px white border, top-right angled crest + bottom-left step
  'tut-lvl-4': {
    outerPolygon:
      'polygon(0.5px 3px, 52% 2.5px, 54% 0px, calc(100% - 0.5px) 0px, 100% calc(100% - 3px), 44% calc(100% - 3px), 42.5% 100%, 0px 100%)',
    innerQuad:
      'polygon(3.5px 6.5px, calc(100% - 3.5px) 3.5px, calc(100% - 3.5px) calc(100% - 6.5px), 3.5px calc(100% - 4px))',
    textInsetStyle: { padding: '7px 14px 7px 14px' },
  },

  // 15. Start Match vs. Bot CTA: 3.5–4px white frame, tapered bottom-right ledge + right fin
  'start-bot': {
    outerPolygon:
      'polygon(0px 1.5px, calc(100% - 3.5px) 0px, calc(100% - 3.5px) 22%, 100% 28%, 100% 78%, calc(100% - 3.5px) 84%, calc(100% - 3.5px) 100%, 48% 100%, 46.5% calc(100% - 3px), 0.5px calc(100% - 3.5px))',
    innerQuad:
      'polygon(4px 5px, calc(100% - 7px) 3.5px, calc(100% - 7px) calc(100% - 6.5px), 4px calc(100% - 7px))',
    textInsetStyle: { padding: '5px 14px 7px 12px' },
  },

  // 16. Find Match CTA: 3.5–4px white frame, upper-left crest + lower-left flange
  'find-match': {
    outerPolygon:
      'polygon(0px 0px, 44% 0px, 45.5% 3px, calc(100% - 1px) 3px, 100% calc(100% - 1px), 34% 100%, 32.5% calc(100% - 3px), 0px calc(100% - 3px))',
    innerQuad:
      'polygon(4px 6.5px, calc(100% - 4px) 6.5px, calc(100% - 3.5px) calc(100% - 6px), 4px calc(100% - 6.5px))',
    textInsetStyle: { padding: '6px 12px 6px 12px' },
  },

  // 17. Create Room CTA: 3.5px white frame, upper-right crest + lower-right flange
  'create-room': {
    outerPolygon:
      'polygon(0px 3px, 54% 3px, 55.5% 0px, calc(100% - 1px) 0px, 100% 34%, calc(100% - 3px) 39%, calc(100% - 3px) 100%, 60% 100%, 58.5% calc(100% - 3px), 0.5px calc(100% - 3px))',
    innerQuad:
      'polygon(3.5px 6px, calc(100% - 6px) 5.5px, calc(100% - 6.5px) calc(100% - 6px), 4px calc(100% - 6px))',
    textInsetStyle: { padding: '5px 12px 6px 10px' },
  },
};

function PanelArtwork({ variant }: { variant: ReloadedVariant }) {
  switch (variant) {
    case 'tutorial':
      // Warm sunlit timber planks, distant hills, flat-vector slingshot & target motif on side edges
      return (
        <svg viewBox="0 0 220 68" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="tut-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f5c06b" />
              <stop offset="55%" stopColor="#f7d894" />
              <stop offset="100%" stopColor="#e5a957" />
            </linearGradient>
            <linearGradient id="tut-wood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b87639" />
              <stop offset="100%" stopColor="#8d5324" />
            </linearGradient>
          </defs>
          <rect width="220" height="68" fill="url(#tut-sky)" />
          {/* Sun glow */}
          <circle cx="110" cy="22" r="34" fill="#fff2b5" opacity="0.5" />
          {/* Soft hills */}
          <path d="M0 44 Q55 24 115 42 T220 38 L220 68 L0 68 Z" fill="#9bc152" />
          <path d="M0 52 Q70 36 145 50 T220 46 L220 68 L0 68 Z" fill="#7da638" />
          {/* Bottom timber plank */}
          <rect x="0" y="54" width="220" height="14" fill="url(#tut-wood)" />
          <rect x="0" y="54" width="220" height="2.5" fill="#d4924c" />
          <line x1="65" y1="54" x2="65" y2="68" stroke="#6f3f19" strokeWidth="1.5" opacity="0.55" />
          <line x1="158" y1="54" x2="158" y2="68" stroke="#6f3f19" strokeWidth="1.5" opacity="0.55" />
          {/* Slingshot motif tucked left (narrow 3/4 side-view Y facing right) */}
          <g transform="translate(15,12)" opacity="0.94">
            {/* Wooden stem */}
            <rect x="11" y="24" width="6.6" height="26" rx="3" fill="#703e1a" />
            <rect x="11.6" y="25" width="1.8" height="23" rx="0.9" fill="#8e5225" opacity="0.65" />
            {/* Back prong (far side, darker wood) */}
            <path d="M14.2 27 L15.9 6.8 Q16.3 3.6 19.1 4.1 Q21.5 4.5 21 7.7 L17.3 27 Z" fill="#5c3012" />
            {/* Back prong red band wrap */}
            <rect x="14.5" y="6.2" width="7.9" height="4.4" rx="1.6" transform="rotate(9 18.45 8.4)" fill="#a81b1b" stroke="#6f1111" strokeWidth="0.9" />
            {/* Back red band strap sagging down-left behind the front prong */}
            <path d="M18.6 9.3 C15.2 17.6 11.4 22.9 7.1 22.5" fill="none" stroke="#6f1111" strokeWidth="5.8" strokeLinecap="round" />
            <path d="M18.6 9.3 C15.2 17.6 11.4 22.9 7.1 22.5" fill="none" stroke="#c62828" strokeWidth="4.2" strokeLinecap="round" />
            {/* Front prong (near side, slightly lower and closer for narrow Y silhouette) */}
            <path d="M11.6 27 L9.2 9.4 Q8.9 6.1 11.8 5.8 Q14.6 5.5 14.9 8.7 L16.2 26.5 Z" fill="#8e5225" />
            {/* Front prong red band wrap */}
            <rect x="7.8" y="8.2" width="8.3" height="4.6" rx="1.7" transform="rotate(-8 11.95 10.5)" fill="#c62828" stroke="#6f1111" strokeWidth="0.9" />
            {/* Front thick red band strap sagging down and leaning left */}
            <path d="M11.1 11.4 C7.1 16 3.7 21.8 7.1 22.5" fill="none" stroke="#6f1111" strokeWidth="6.2" strokeLinecap="round" />
            <path d="M11.1 11.4 C7.1 16 3.7 21.8 7.1 22.5" fill="none" stroke="#e53935" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M10.4 11.9 C7.5 15.6 5.2 19.7 7.1 21.4" fill="none" stroke="#ff8a80" strokeWidth="1.2" strokeLinecap="round" opacity="0.78" />
          </g>
          {/* Target bullseye motif tucked right */}
          <g transform="translate(172,11)" opacity="0.92">
            <rect x="17" y="26" width="5" height="24" fill="#6f3f19" />
            <circle cx="19.5" cy="21" r="16" fill="#e53935" />
            <circle cx="19.5" cy="21" r="11" fill="#ffffff" />
            <circle cx="19.5" cy="21" r="6" fill="#e53935" />
          </g>
          {/* Subtle readability scrim */}
          <rect width="220" height="68" fill="#5e340e" opacity="0.22" />
        </svg>
      );

    case 'load-replay':
      // Deep midnight-navy & magenta-violet sky with starry sparkles and soft diagonal spotlight beams (inspired by EPISODES)
      return (
        <svg viewBox="0 0 220 68" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="rep-sky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#141747" />
              <stop offset="52%" stopColor="#3c1b63" />
              <stop offset="100%" stopColor="#88266c" />
            </linearGradient>
            <linearGradient id="rep-beam1" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0%" stopColor="#ff8ef0" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#ff8ef0" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="rep-beam2" x1="1" y1="0" x2="0.6" y2="1">
              <stop offset="0%" stopColor="#75d4ff" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#75d4ff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="220" height="68" fill="url(#rep-sky)" />
          {/* Warm horizon moon glow right */}
          <circle cx="196" cy="14" r="32" fill="#f7b731" opacity="0.32" />
          <circle cx="196" cy="14" r="18" fill="#ffe169" opacity="0.42" />
          {/* Soft diagonal spotlight beams */}
          <polygon points="10,0 44,0 92,68 46,68" fill="url(#rep-beam1)" />
          <polygon points="178,0 212,0 164,68 124,68" fill="url(#rep-beam2)" />
          {/* Distant night silhouette hills */}
          <path d="M0 52 Q50 38 115 50 T220 44 L220 68 L0 68 Z" fill="#1b1442" opacity="0.88" />
          {/* Crisp diamond stars & sparkles */}
          <path d="M26 14 L28 19 L33 21 L28 23 L26 28 L24 23 L19 21 L24 19 Z" fill="#fff7b8" opacity="0.92" />
          <path d="M162 12 L163.5 16 L167.5 17.5 L163.5 19 L162 23 L160.5 19 L156.5 17.5 L160.5 16 Z" fill="#a8e8ff" opacity="0.9" />
          <circle cx="46" cy="40" r="1.8" fill="#ffffff" opacity="0.7" />
          <circle cx="76" cy="14" r="1.5" fill="#ffd6fa" opacity="0.8" />
          <circle cx="144" cy="42" r="2" fill="#ffe484" opacity="0.75" />
          <circle cx="186" cy="36" r="1.6" fill="#ffffff" opacity="0.8" />
          <rect width="220" height="68" fill="#0d0824" opacity="0.2" />
        </svg>
      );

    case 'vs-bot':
      // Vibrant sky-blue clouds, turquoise cliffs, distant fortress silhouette, lush layered green hills (inspired by CONTINUE)
      return (
        <svg viewBox="0 0 220 190" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="bot-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c9ae0" />
              <stop offset="52%" stopColor="#6ed1f2" />
              <stop offset="100%" stopColor="#bdf0e8" />
            </linearGradient>
            <linearGradient id="bot-hill1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#77c947" />
              <stop offset="100%" stopColor="#3c9129" />
            </linearGradient>
            <linearGradient id="bot-hill2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#58b339" />
              <stop offset="100%" stopColor="#28701d" />
            </linearGradient>
          </defs>
          <rect width="220" height="190" fill="url(#bot-sky)" />
          {/* Soft sunbeams */}
          <polygon points="90,0 138,0 195,120 120,120" fill="#ffffff" opacity="0.18" />
          <polygon points="24,0 56,0 100,120 55,120" fill="#ffffff" opacity="0.12" />
          {/* Clouds */}
          <path d="M10 42 Q22 24 44 34 Q58 20 76 34 Q90 36 86 48 L12 48 Z" fill="#ffffff" opacity="0.88" />
          <path d="M138 30 Q152 14 172 24 Q190 14 206 28 Q218 32 214 42 L140 42 Z" fill="#ffffff" opacity="0.82" />
          {/* Turquoise cliff rock */}
          <path d="M0 112 L28 60 L54 64 L66 88 L88 122 L0 132 Z" fill="#5da6b2" />
          <path d="M28 60 L44 64 L40 120 L16 126 Z" fill="#77bcc6" />
          {/* Distant fortress silhouette right */}
          <g fill="#458a9e" opacity="0.72">
            <rect x="150" y="76" width="46" height="44" />
            <rect x="144" y="68" width="12" height="52" />
            <rect x="188" y="64" width="14" height="56" />
            <rect x="164" y="54" width="16" height="24" />
            <polygon points="164,54 172,42 180,54" />
          </g>
          {/* River valley shimmer */}
          <path d="M72 134 Q112 118 158 134 L178 190 L48 190 Z" fill="#3598c4" opacity="0.75" />
          {/* Layered lush hills */}
          <path d="M0 124 Q65 96 130 132 T220 118 L220 190 L0 190 Z" fill="url(#bot-hill1)" />
          <path d="M-8 150 Q78 122 150 156 T228 142 L228 190 L-8 190 Z" fill="url(#bot-hill2)" />
          {/* Small flat-vector bush & tiny tree silhouettes */}
          <circle cx="28" cy="144" r="14" fill="#2d7a22" />
          <circle cx="44" cy="149" r="10" fill="#3e992e" />
          <circle cx="192" cy="136" r="16" fill="#2d7a22" />
          <circle cx="176" cy="144" r="11" fill="#46a332" />
          <circle cx="88" cy="168" r="3" fill="#fff6a8" opacity="0.85" />
          <circle cx="96" cy="172" r="2.5" fill="#fff6a8" opacity="0.75" />
          {/* Soft center contrast scrim */}
          <rect width="220" height="190" fill="#0b3b52" opacity="0.16" />
        </svg>
      );

    case 'vs-player':
      // Bright sunny sky, grassy battlefield hills, colorful festival bunting/pennants across upper corners (inspired by CARNIVAL)
      return (
        <svg viewBox="0 0 220 190" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="pvp-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1b8ee5" />
              <stop offset="56%" stopColor="#4ec2fa" />
              <stop offset="100%" stopColor="#a7ebff" />
            </linearGradient>
            <linearGradient id="pvp-hill1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8ed446" />
              <stop offset="100%" stopColor="#4da328" />
            </linearGradient>
            <linearGradient id="pvp-hill2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#65bd36" />
              <stop offset="100%" stopColor="#2f7d1d" />
            </linearGradient>
          </defs>
          <rect width="220" height="190" fill="url(#pvp-sky)" />
          {/* Bright sunny radial burst */}
          <circle cx="110" cy="70" r="64" fill="#fff5b8" opacity="0.34" />
          {/* Floating carnival balloons right edge */}
          <ellipse cx="192" cy="84" rx="14" ry="18" fill="#ff5722" />
          <ellipse cx="174" cy="96" rx="12" ry="15" fill="#ffca28" />
          <ellipse cx="204" cy="108" rx="13" ry="16" fill="#00acc1" />
          {/* Floating balloons left edge */}
          <ellipse cx="24" cy="94" rx="13" ry="16" fill="#e91e63" />
          <ellipse cx="42" cy="106" rx="11" ry="14" fill="#ffd54f" />
          {/* Festival bunting string left corner */}
          <path d="M-4 6 Q48 44 104 4" fill="none" stroke="#ffffff" strokeWidth="2.5" opacity="0.9" />
          <polygon points="4,12 22,22 8,36" fill="#e53935" />
          <polygon points="24,23 44,27 32,44" fill="#ffca28" />
          <polygon points="46,27 66,24 58,42" fill="#26c6da" />
          <polygon points="68,23 86,14 82,34" fill="#8e24aa" />
          {/* Festival bunting string right corner */}
          <path d="M116 4 Q172 44 224 6" fill="none" stroke="#ffffff" strokeWidth="2.5" opacity="0.9" />
          <polygon points="134,14 152,23 138,34" fill="#ff7043" />
          <polygon points="154,24 174,27 162,42" fill="#fdd835" />
          <polygon points="176,27 196,23 188,44" fill="#e53935" />
          <polygon points="198,22 216,12 212,36" fill="#ab47bc" />
          {/* Grassy battlefield hills */}
          <path d="M0 128 Q58 106 118 134 T220 122 L220 190 L0 190 Z" fill="url(#pvp-hill1)" />
          <path d="M0 154 Q72 132 146 158 T220 144 L220 190 L0 190 Z" fill="url(#pvp-hill2)" />
          <rect width="220" height="190" fill="#143347" opacity="0.14" />
        </svg>
      );

    case 'collection':
      // Rich dark-amber & golden treasure glow with glowing card silhouettes, golden egg sheen, warm sparkles (inspired by GOLDEN EGGS)
      return (
        <svg viewBox="0 0 420 96" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="col-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3b220a" />
              <stop offset="48%" stopColor="#6e4214" />
              <stop offset="100%" stopColor="#4a2808" />
            </linearGradient>
            <radialGradient id="col-glow" cx="52%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#ffd54f" stopOpacity="0.58" />
              <stop offset="55%" stopColor="#c77d1c" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#3b220a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="col-egg" x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#fff3a1" />
              <stop offset="55%" stopColor="#f7b731" />
              <stop offset="100%" stopColor="#b5710e" />
            </linearGradient>
          </defs>
          <rect width="420" height="96" fill="url(#col-bg)" />
          <rect width="420" height="96" fill="url(#col-glow)" />
          {/* Soft diagonal gold light beams */}
          <polygon points="88,0 138,0 176,96 112,96" fill="#ffe082" opacity="0.13" />
          <polygon points="274,0 326,0 364,96 298,96" fill="#ffe082" opacity="0.12" />
          {/* Glowing tilted card silhouettes */}
          <g transform="translate(86,10) rotate(-14)">
            <rect width="42" height="58" rx="6" fill="#a86419" stroke="#ffe082" strokeWidth="2" opacity="0.65" />
            <rect x="6" y="7" width="30" height="32" rx="3" fill="#ffd54f" opacity="0.28" />
          </g>
          <g transform="translate(300,14) rotate(12)">
            <rect width="44" height="60" rx="6" fill="#9c5915" stroke="#ffdf78" strokeWidth="2" opacity="0.68" />
            <rect x="6" y="7" width="32" height="34" rx="3" fill="#ffe57f" opacity="0.3" />
          </g>
          {/* Golden egg silhouettes */}
          <ellipse cx="378" cy="64" rx="26" ry="34" transform="rotate(-18 378 64)" fill="url(#col-egg)" opacity="0.88" />
          <ellipse cx="372" cy="48" rx="7" ry="12" transform="rotate(-18 372 48)" fill="#fffbe0" opacity="0.55" />
          <ellipse cx="44" cy="70" rx="22" ry="29" transform="rotate(15 44 70)" fill="url(#col-egg)" opacity="0.65" />
          {/* Warm sparkles */}
          <path d="M168 12 L171 19 L178 22 L171 25 L168 32 L165 25 L158 22 L165 19 Z" fill="#fff6b8" opacity="0.92" />
          <path d="M258 64 L260.5 70 L266.5 72.5 L260.5 75 L258 81 L255.5 75 L249.5 72.5 L255.5 70 Z" fill="#ffe082" opacity="0.88" />
          <circle cx="212" cy="18" r="2.2" fill="#fff8d6" opacity="0.85" />
          <circle cx="348" cy="24" r="2.5" fill="#fff8d6" opacity="0.8" />
          <circle cx="132" cy="72" r="2" fill="#ffe082" opacity="0.75" />
          <rect width="420" height="96" fill="#2c1704" opacity="0.18" />
        </svg>
      );

    case 'pack-simulator':
      // Electric indigo, magenta, and cyan cosmic starburst rays with crisp diamond sparkles
      return (
        <svg viewBox="0 0 420 68" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="pack-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1b1457" />
              <stop offset="50%" stopColor="#6c1c8e" />
              <stop offset="100%" stopColor="#0f7fb8" />
            </linearGradient>
            <radialGradient id="pack-core" cx="50%" cy="50%" r="48%">
              <stop offset="0%" stopColor="#ff65d8" stopOpacity="0.52" />
              <stop offset="60%" stopColor="#56ccf2" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#1b1457" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="420" height="68" fill="url(#pack-bg)" />
          {/* Cosmic starburst rays radiating from center */}
          <g fill="#ffffff" opacity="0.14">
            <polygon points="210,34 0,0 48,0" />
            <polygon points="210,34 94,0 144,0" />
            <polygon points="210,34 186,0 232,0" />
            <polygon points="210,34 276,0 326,0" />
            <polygon points="210,34 372,0 420,0" />
            <polygon points="210,34 420,42 420,68" />
            <polygon points="210,34 290,68 238,68" />
            <polygon points="210,34 182,68 128,68" />
            <polygon points="210,34 0,68 0,40" />
          </g>
          <rect width="420" height="68" fill="url(#pack-core)" />
          {/* Crisp diamond sparkles */}
          <path d="M44 16 L47.5 25 L56.5 28.5 L47.5 32 L44 41 L40.5 32 L31.5 28.5 L40.5 25 Z" fill="#7df9ff" opacity="0.92" />
          <path d="M362 18 L365 26 L373 29 L365 32 L362 40 L359 32 L351 29 L359 26 Z" fill="#ffe97f" opacity="0.9" />
          <path d="M108 42 L110 47 L115 49 L110 51 L108 56 L106 51 L101 49 L106 47 Z" fill="#ff9ef1" opacity="0.88" />
          <path d="M312 10 L314 15 L319 17 L314 19 L312 24 L310 19 L305 17 L310 15 Z" fill="#ffffff" opacity="0.85" />
          <circle cx="80" cy="18" r="2" fill="#ffffff" opacity="0.78" />
          <circle cx="338" cy="52" r="2.2" fill="#8df5ff" opacity="0.85" />
          <rect width="420" height="68" fill="#100833" opacity="0.16" />
        </svg>
      );

    case 'tabletop':
      // Blueprint paper + tabletop mat & dice chalk sketch
      return (
        <svg viewBox="0 0 210 56" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="bp-tt" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e6ce6" />
              <stop offset="100%" stopColor="#2f86f7" />
            </linearGradient>
            <pattern id="bp-grid-tt" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M16 0 L0 0 0 16" fill="none" stroke="#9fd3ff" strokeWidth="0.75" opacity="0.45" />
            </pattern>
          </defs>
          <rect width="210" height="56" fill="url(#bp-tt)" />
          <rect width="210" height="56" fill="url(#bp-grid-tt)" />
          {/* Chalk sketch: tabletop playmat lanes on left */}
          <g fill="none" stroke="#d8f0ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.5">
            <rect x="8" y="10" width="38" height="36" rx="3" strokeDasharray="3 2" />
            <line x1="20" y1="10" x2="20" y2="46" />
            <line x1="33" y1="10" x2="33" y2="46" />
            <line x1="8" y1="28" x2="46" y2="28" />
          </g>
          {/* Chalk sketch: heart counter + die on right */}
          <g fill="none" stroke="#d8f0ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.52">
            <path d="M182 32 C174 26 174 16 182 21 C190 16 190 26 182 32 Z" />
            <rect x="164" y="28" width="14" height="14" rx="2.5" transform="rotate(-12 171 35)" />
            <circle cx="169" cy="33" r="1" fill="#d8f0ff" />
            <circle cx="173" cy="37" r="1" fill="#d8f0ff" />
          </g>
          <rect width="210" height="56" fill="#0d3c91" opacity="0.16" />
        </svg>
      );

    case 'card-designer':
      // Blueprint paper + card frame & pencil chalk sketch
      return (
        <svg viewBox="0 0 210 56" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="bp-cd" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1b63d9" />
              <stop offset="100%" stopColor="#358ff9" />
            </linearGradient>
            <pattern id="bp-grid-cd" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M16 0 L0 0 0 16" fill="none" stroke="#9fd3ff" strokeWidth="0.75" opacity="0.45" />
            </pattern>
          </defs>
          <rect width="210" height="56" fill="url(#bp-cd)" />
          <rect width="210" height="56" fill="url(#bp-grid-cd)" />
          {/* Chalk sketch: card frame on left */}
          <g fill="none" stroke="#d8f0ff" strokeWidth="1.5" strokeLinecap="round" opacity="0.52">
            <rect x="10" y="9" width="28" height="38" rx="3" transform="rotate(-6 24 28)" />
            <rect x="14" y="13" width="20" height="16" rx="1.5" transform="rotate(-6 24 28)" />
            <line x1="15" y1="34" x2="32" y2="32" transform="rotate(-6 24 28)" />
            <line x1="15" y1="39" x2="28" y2="37.5" transform="rotate(-6 24 28)" />
          </g>
          {/* Chalk sketch: drafting compass / pencil on right */}
          <g fill="none" stroke="#d8f0ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.5">
            <path d="M174 44 L194 12 L200 16 L180 48 L172 50 Z" />
            <line x1="191" y1="16" x2="197" y2="20" />
            <path d="M164 42 Q170 46 174 44" strokeDasharray="2 2" />
          </g>
          <rect width="210" height="56" fill="#0d3c91" opacity="0.16" />
        </svg>
      );

    case 'instructions':
      // Blueprint paper + open rulebook chalk sketch
      return (
        <svg viewBox="0 0 210 56" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="bp-in" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2371ec" />
              <stop offset="100%" stopColor="#1b59c9" />
            </linearGradient>
            <pattern id="bp-grid-in" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M16 0 L0 0 0 16" fill="none" stroke="#9fd3ff" strokeWidth="0.75" opacity="0.45" />
            </pattern>
          </defs>
          <rect width="210" height="56" fill="url(#bp-in)" />
          <rect width="210" height="56" fill="url(#bp-grid-in)" />
          {/* Chalk sketch: open rulebook left */}
          <g fill="none" stroke="#d8f0ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.52">
            <path d="M10 15 Q20 12 29 17 L29 44 Q20 39 10 42 Z" />
            <path d="M48 15 Q38 12 29 17 L29 44 Q38 39 48 42 Z" />
            <line x1="14" y1="22" x2="24" y2="23" />
            <line x1="14" y1="28" x2="24" y2="29" />
            <line x1="34" y1="23" x2="44" y2="22" />
            <line x1="34" y1="29" x2="44" y2="28" />
          </g>
          {/* Chalk sketch: checkmarks/notes right */}
          <g fill="none" stroke="#d8f0ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.46">
            <circle cx="182" cy="18" r="10" strokeDasharray="3 2" />
            <path d="M177 18 L181 22 L188 14" />
            <line x1="168" y1="36" x2="196" y2="36" />
            <line x1="172" y1="42" x2="192" y2="42" />
          </g>
          <rect width="210" height="56" fill="#0d3c91" opacity="0.16" />
        </svg>
      );

    case 'database':
      // Blueprint paper + stacked database / card-index chalk sketch
      return (
        <svg viewBox="0 0 210 56" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="bp-db" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e68df" />
              <stop offset="100%" stopColor="#2888f0" />
            </linearGradient>
            <pattern id="bp-grid-db" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M16 0 L0 0 0 16" fill="none" stroke="#9fd3ff" strokeWidth="0.75" opacity="0.45" />
            </pattern>
          </defs>
          <rect width="210" height="56" fill="url(#bp-db)" />
          <rect width="210" height="56" fill="url(#bp-grid-db)" />
          {/* Chalk sketch: stacked database cylinders left */}
          <g fill="none" stroke="#d8f0ff" strokeWidth="1.5" strokeLinecap="round" opacity="0.5">
            <ellipse cx="26" cy="16" rx="14" ry="5" />
            <path d="M12 16 L12 27 A14 5 0 0 0 40 27 L40 16" />
            <path d="M12 27 L12 38 A14 5 0 0 0 40 38 L40 27" />
          </g>
          {/* Chalk sketch: card-index tabs right */}
          <g fill="none" stroke="#d8f0ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.5">
            <rect x="164" y="13" width="34" height="30" rx="2" />
            <path d="M164 13 L168 8 L180 8 L182 13" />
            <line x1="170" y1="22" x2="192" y2="22" />
            <line x1="170" y1="28" x2="192" y2="28" />
            <line x1="170" y1="34" x2="186" y2="34" />
          </g>
          <rect width="210" height="56" fill="#0d3c91" opacity="0.16" />
        </svg>
      );

    case 'tut-lvl-1':
      // Sunlit meadow & slingshot basics
      return (
        <svg viewBox="0 0 420 92" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="tut1-sky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1fa2e8" />
              <stop offset="58%" stopColor="#6ed4f5" />
              <stop offset="100%" stopColor="#c5f2b4" />
            </linearGradient>
            <linearGradient id="tut1-hill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#86d147" />
              <stop offset="100%" stopColor="#3e8c26" />
            </linearGradient>
          </defs>
          <rect width="420" height="92" fill="url(#tut1-sky)" />
          <polygon points="36,0 92,0 164,92 84,92" fill="#ffffff" opacity="0.15" />
          <circle cx="378" cy="24" r="34" fill="#fff5b8" opacity="0.45" />
          <path d="M0 64 Q85 38 190 62 T420 50 L420 92 L0 92 Z" fill="#63b53c" opacity="0.72" />
          <path d="M0 72 Q120 48 250 74 T420 62 L420 92 L0 92 Z" fill="url(#tut1-hill)" />
          <g transform="translate(20,16)" opacity="0.88">
            <rect x="14" y="34" width="8" height="36" rx="3.5" fill="#703e1a" />
            <path d="M18 38 L22 10 Q23 5 27 6 Q31 7 29 12 L22 38 Z" fill="#5c3012" />
            <path d="M14 38 L10 13 Q9 8 14 7 Q18 7 18 12 L20 37 Z" fill="#9a5928" />
            <rect x="8" y="10" width="11" height="5.5" rx="2" transform="rotate(-8 13 12)" fill="#c62828" />
            <rect x="20" y="9" width="11" height="5.5" rx="2" transform="rotate(9 25 11)" fill="#a81b1b" />
          </g>
          <g transform="translate(352,22)" opacity="0.9">
            <circle cx="24" cy="24" r="21" fill="#e53935" />
            <circle cx="24" cy="24" r="14" fill="#ffffff" />
            <circle cx="24" cy="24" r="7.5" fill="#e53935" />
          </g>
          <rect width="420" height="92" fill="#0d354f" opacity="0.2" />
        </svg>
      );

    case 'tut-lvl-2':
      // Golden amber workshop & eggs / resources
      return (
        <svg viewBox="0 0 420 92" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="tut2-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d97706" />
              <stop offset="52%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <radialGradient id="tut2-glow" cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#92400e" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="420" height="92" fill="url(#tut2-bg)" />
          <rect width="420" height="92" fill="url(#tut2-glow)" />
          <polygon points="78,0 132,0 182,92 114,92" fill="#fff3b0" opacity="0.16" />
          <polygon points="270,0 326,0 368,92 298,92" fill="#fff3b0" opacity="0.12" />
          <rect x="0" y="72" width="420" height="20" fill="#7c3e12" opacity="0.55" />
          <ellipse cx="44" cy="52" rx="18" ry="23" transform="rotate(-14 44 52)" fill="#fde68a" stroke="#92400e" strokeWidth="2.5" opacity="0.88" />
          <ellipse cx="38" cy="41" rx="4.5" ry="7.5" transform="rotate(-14 38 41)" fill="#ffffff" opacity="0.65" />
          <g transform="translate(352,20)" opacity="0.9">
            <circle cx="24" cy="24" r="21" fill="#e2e8f0" stroke="#64748b" strokeWidth="2.5" />
            <circle cx="24" cy="24" r="14" fill="none" stroke="#94a3b8" strokeWidth="2" />
            <ellipse cx="17" cy="15" rx="6" ry="3" transform="rotate(-28 17 15)" fill="#ffffff" opacity="0.7" />
          </g>
          <path d="M104 16 L106.5 22 L112.5 24.5 L106.5 27 L104 33 L101.5 27 L95.5 24.5 L101.5 22 Z" fill="#fef9c3" opacity="0.9" />
          <path d="M318 62 L320 67 L325 69 L320 71 L318 76 L316 71 L311 69 L316 67 Z" fill="#fef9c3" opacity="0.85" />
          <rect width="420" height="92" fill="#451a03" opacity="0.18" />
        </svg>
      );

    case 'tut-lvl-3':
      // Royal teal-indigo tactical traits banner
      return (
        <svg viewBox="0 0 420 92" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="tut3-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1d4ed8" />
              <stop offset="50%" stopColor="#0f766e" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
          <rect width="420" height="92" fill="url(#tut3-bg)" />
          <polygon points="0,0 148,0 92,92 0,92" fill="#38bdf8" opacity="0.14" />
          <polygon points="282,0 420,0 420,92 238,92" fill="#2dd4bf" opacity="0.15" />
          <g transform="translate(22,20)" opacity="0.85">
            <path d="M22 4 C31 8 38 10 42 10 L40 31 C39 43 30 50 22 54 C14 50 5 43 4 31 L2 10 C6 10 13 8 22 4 Z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="2.5" />
            <path d="M22 14 L22 42 M13 28 L31 28" stroke="#e0f2fe" strokeWidth="3.5" strokeLinecap="round" />
          </g>
          <g transform="translate(356,18)" opacity="0.9">
            <polygon points="26,2 8,32 22,32 18,54 38,22 24,22" fill="#fde047" stroke="#ca8a04" strokeWidth="2" strokeLinejoin="round" />
          </g>
          <circle cx="96" cy="22" r="2.2" fill="#bae6fd" opacity="0.8" />
          <circle cx="326" cy="72" r="2.5" fill="#99f6e4" opacity="0.8" />
          <rect width="420" height="92" fill="#082f49" opacity="0.2" />
        </svg>
      );

    case 'tut-lvl-4':
      // Electric magenta-crimson React burst banner
      return (
        <svg viewBox="0 0 420 92" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="tut4-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6b21a8" />
              <stop offset="52%" stopColor="#be185d" />
              <stop offset="100%" stopColor="#dc2626" />
            </linearGradient>
            <radialGradient id="tut4-core" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#fda4af" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#4c0519" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="420" height="92" fill="url(#tut4-bg)" />
          <g fill="#ffffff" opacity="0.12">
            <polygon points="210,46 0,0 56,0" />
            <polygon points="210,46 112,0 162,0" />
            <polygon points="210,46 254,0 310,0" />
            <polygon points="210,46 364,0 420,0" />
            <polygon points="210,46 420,44 420,92" />
            <polygon points="210,46 290,92 228,92" />
            <polygon points="210,46 168,92 108,92" />
            <polygon points="210,46 0,92 0,48" />
          </g>
          <rect width="420" height="92" fill="url(#tut4-core)" />
          <g transform="translate(22,18)" opacity="0.9">
            <polygon points="24,2 30,19 48,19 33,30 39,48 24,37 9,48 15,30 0,19 18,19" fill="#fde047" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
          </g>
          <g transform="translate(362,14)" opacity="0.92">
            <path d="M18 4 L30 4 L25 39 L20 39 Z" fill="#fff7ed" stroke="#450a0a" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="22.5" cy="52" r="5.5" fill="#fde047" stroke="#450a0a" strokeWidth="2.5" />
          </g>
          <rect width="420" height="92" fill="#2e1065" opacity="0.16" />
        </svg>
      );

    case 'start-bot':
      // Vibrant fiery amber-red-gold battle banner
      return (
        <svg viewBox="0 0 420 72" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="sbot-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#c2410c" />
              <stop offset="48%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#ca8a04" />
            </linearGradient>
            <radialGradient id="sbot-glow" cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#7c2d12" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="420" height="72" fill="url(#sbot-bg)" />
          <g fill="#ffffff" opacity="0.14">
            <polygon points="0,0 74,0 24,72 0,72" />
            <polygon points="94,0 132,0 82,72 44,72" />
            <polygon points="322,0 374,0 326,72 274,72" />
            <polygon points="392,0 420,0 420,72 344,72" />
          </g>
          <rect width="420" height="72" fill="url(#sbot-glow)" />
          <path d="M0 54 Q110 38 220 56 T420 46 L420 72 L0 72 Z" fill="#7c2d12" opacity="0.28" />
          <path d="M52 14 L54.5 20 L60.5 22.5 L54.5 25 L52 31 L49.5 25 L43.5 22.5 L49.5 20 Z" fill="#fef9c3" opacity="0.88" />
          <path d="M368 40 L370 45 L375 47 L370 49 L368 54 L366 49 L361 47 L366 45 Z" fill="#fef9c3" opacity="0.82" />
        </svg>
      );

    case 'find-match':
      // Vibrant sky-blue to emerald arena banner
      return (
        <svg viewBox="0 0 420 72" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="fmat-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="52%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#16a34a" />
            </linearGradient>
            <radialGradient id="fmat-glow" cx="50%" cy="38%" r="55%">
              <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#0c4a6e" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="420" height="72" fill="url(#fmat-bg)" />
          <g fill="#ffffff" opacity="0.16">
            <polygon points="16,0 82,0 132,72 58,72" />
            <polygon points="338,0 404,0 362,72 288,72" />
          </g>
          <rect width="420" height="72" fill="url(#fmat-glow)" />
          <path d="M0 54 Q96 36 212 56 T420 42 L420 72 L0 72 Z" fill="#15803d" opacity="0.42" />
          <path d="M46 18 L48.5 24 L54.5 26.5 L48.5 29 L46 35 L43.5 29 L37.5 26.5 L43.5 24 Z" fill="#fff7b8" opacity="0.9" />
          <path d="M372 14 L374 19 L379 21 L374 23 L372 28 L370 23 L365 21 L370 19 Z" fill="#fff7b8" opacity="0.86" />
        </svg>
      );

    case 'create-room':
      // Rich royal indigo-violet private clubhouse banner with warm amber crest rays & key motif
      return (
        <svg viewBox="0 0 280 62" preserveAspectRatio="xMidYMid slice" className="reloaded-art-svg" aria-hidden="true">
          <defs>
            <linearGradient id="croom-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4338ca" />
              <stop offset="50%" stopColor="#7c3aed" />
              <stop offset="100%" stopColor="#a21caf" />
            </linearGradient>
            <radialGradient id="croom-glow" cx="50%" cy="35%" r="58%">
              <stop offset="0%" stopColor="#f5d0fe" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#312e81" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="280" height="62" fill="url(#croom-bg)" />
          {/* Soft diagonal comic rays */}
          <g fill="#ffffff" opacity="0.13">
            <polygon points="0,0 56,0 16,62 0,62" />
            <polygon points="78,0 108,0 68,62 38,62" />
            <polygon points="208,0 248,0 212,62 174,62" />
            <polygon points="258,0 280,0 280,62 232,62" />
          </g>
          <rect width="280" height="62" fill="url(#croom-glow)" />
          {/* Stylized private room hills/drape */}
          <path d="M0 46 Q70 34 140 48 T280 40 L280 62 L0 62 Z" fill="#312e81" opacity="0.34" />
          {/* Subtle golden key silhouette tucked left */}
          <g transform="translate(14,17) rotate(-22)" fill="#fde68a" opacity="0.38">
            <circle cx="8" cy="10" r="6" fill="none" stroke="#fde68a" strokeWidth="3.2" />
            <rect x="13" y="8.5" width="16" height="3.2" rx="1.4" />
            <rect x="22" y="11" width="2.8" height="4.5" rx="0.8" />
            <rect x="26.5" y="11" width="2.6" height="3.5" rx="0.8" />
          </g>
          {/* Crisp diamond sparkles */}
          <path d="M244 13 L246.2 18 L251.2 20.2 L246.2 22.4 L244 27.4 L241.8 22.4 L236.8 20.2 L241.8 18 Z" fill="#fef08a" opacity="0.88" />
          <path d="M262 36 L263.4 39.2 L266.6 40.6 L263.4 42 L262 45.2 L260.6 42 L257.4 40.6 L260.6 39.2 Z" fill="#e0f2fe" opacity="0.82" />
          <circle cx="48" cy="48" r="1.8" fill="#fdf4ff" opacity="0.72" />
        </svg>
      );
  }
}

interface ReloadedBaseProps {
  variant: ReloadedVariant;
  className?: string;
  children: React.ReactNode;
  peeking?: React.ReactNode;
  testId?: string;
  ariaLabel?: string;
  ariaExpanded?: boolean;
  disabled?: boolean;
  dataStart?: boolean;
}

type ReloadedButtonProps =
  | (ReloadedBaseProps & {
      href?: undefined;
      onClick?: () => void;
    })
  | (ReloadedBaseProps & {
      href: string;
      target?: string;
      rel?: string;
      onClick?: () => void;
    });

export function ReloadedButton(props: ReloadedButtonProps) {
  const { variant, className = '', children, peeking, testId, ariaLabel, ariaExpanded, disabled, dataStart } = props;
  const geo = PANEL_GEOMETRY[variant];
  const isUtility =
    variant === 'tabletop' ||
    variant === 'card-designer' ||
    variant === 'instructions' ||
    variant === 'database';

  const innerContent = (
    <>
      <span className="reloaded-btn-frame" aria-hidden="true">
        {/* Layer 1: Pure white outer comic frame (ZERO black outline around the white border) */}
        <span
          className="reloaded-btn-outer"
          style={{ clipPath: geo.outerPolygon }}
        />
        {/* Layer 2: Clean 4-point quadrilateral inner art window */}
        <span
          className="reloaded-btn-inner"
          style={{ clipPath: geo.innerQuad }}
        >
          <PanelArtwork variant={variant} />
        </span>
      </span>

      {/* Button text centered safely inside the inner window */}
      <span className="reloaded-btn-content" style={geo.textInsetStyle}>
        {children}
      </span>

      {/* Layer 3: Optional peeking character rendered outside all clipped layers */}
      {peeking}
    </>
  );

  const classes = `reloaded-btn reloaded-btn-${variant} ${isUtility ? 'is-utility' : 'is-primary'} ${className}`.trim();

  if (props.href !== undefined) {
    return (
      <a
        href={props.href}
        target={props.target}
        rel={props.rel}
        className={classes}
        data-testid={testId}
        aria-label={ariaLabel}
        onClick={props.onClick}
      >
        {innerContent}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      data-testid={testId}
      data-start={dataStart ? 'true' : undefined}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      disabled={disabled}
      onClick={props.onClick}
    >
      {innerContent}
    </button>
  );
}
