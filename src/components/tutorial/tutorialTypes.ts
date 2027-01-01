import { publicCards, type PublicCard, type Side } from '../../game/cards';

const BASE_CARDS: Record<string, PublicCard> = publicCards();

/**
 * Tutorial-scoped card catalog.
 * Applies the confirmed Level 3 Postman pig preview stats (3 Snouts, 2|5)
 * inside the tutorial only without modifying the main game's balance.
 */
export const TUT_CARDS: Record<string, PublicCard> = {
  ...BASE_CARDS,
  ...(BASE_CARDS.postman_pig
    ? {
        postman_pig: {
          ...BASE_CARDS.postman_pig,
          cost: 3,
          atk: 2,
          hp: 5,
        },
      }
    : {}),
};

export const BASE_ANIM = {
  LANE: 320,
  ATTACK: 850,
  HIT: 500,
  DESTROY: 500,
  STUN: 240,
  RECALL: 480,
  UNIT_ENTER: 380,
  SIGIL_ENTER: 380,
  TRICK: 680,
  DRAW: 1000,
  DRAW_SOR: 1250,
};

export const SMOKE_PUFFS: [string, string, string, string][] = [
  ['-42px', '-9px', '42px', '0ms'],
  ['-27px', '-35px', '48px', '25ms'],
  ['4px', '-42px', '54px', '5ms'],
  ['34px', '-27px', '44px', '40ms'],
  ['43px', '8px', '49px', '15ms'],
  ['13px', '27px', '55px', '55ms'],
  ['-25px', '25px', '46px', '35ms'],
  ['0px', '0px', '62px', '0ms'],
];

export const REACT_SPARKLES = [
  { glyph: '✦', tx: '-132px', ty: '-58px', sz: '26px', col: '#fff59d', rot: '-140deg', delay: '0ms' },
  { glyph: '★', tx: '-92px', ty: '-92px', sz: '22px', col: '#ffd54f', rot: '160deg', delay: '25ms' },
  { glyph: '✧', tx: '-26px', ty: '-104px', sz: '24px', col: '#ffffff', rot: '-120deg', delay: '10ms' },
  { glyph: '★', tx: '48px', ty: '-96px', sz: '23px', col: '#ffca28', rot: '150deg', delay: '30ms' },
  { glyph: '✦', tx: '116px', ty: '-68px', sz: '27px', col: '#fff59d', rot: '170deg', delay: '0ms' },
  { glyph: '✧', tx: '148px', ty: '-6px', sz: '21px', col: '#80deea', rot: '-150deg', delay: '40ms' },
  { glyph: '★', tx: '124px', ty: '58px', sz: '25px', col: '#ffb74d', rot: '135deg', delay: '20ms' },
  { glyph: '✦', tx: '58px', ty: '92px', sz: '24px', col: '#ffffff', rot: '-160deg', delay: '35ms' },
  { glyph: '✧', tx: '-16px', ty: '98px', sz: '22px', col: '#fff176', rot: '145deg', delay: '15ms' },
  { glyph: '★', tx: '-88px', ty: '82px', sz: '25px', col: '#ffd54f', rot: '-130deg', delay: '25ms' },
  { glyph: '✦', tx: '-144px', ty: '24px', sz: '23px', col: '#80deea', rot: '165deg', delay: '35ms' },
  { glyph: '✧', tx: '-152px', ty: '-20px', sz: '20px', col: '#ffb74d', rot: '-145deg', delay: '10ms' },
];

export const LEVEL_3_OPENING_HAND = ['red', 'luca', 'mighty_eagle', 'flood_of_hatchlings'] as const;
export const LEVEL_4_OPENING_HAND = ['vincent', 'skateboard_red', 'mighty_eagle', 'space_eagle'] as const;

export interface TutUnit {
  uid: number;
  key: string;
  atk: number;
  hp: number;
  baseAtk?: number;
}

export interface TutSigil {
  uid: number;
  key: string;
  cd: number;
}

export interface TutHandCard {
  uid: number;
  key: string;
}

export interface FloatDmgFx {
  id: number;
  x: number;
  y: number;
  amount: number;
  isBase: boolean;
  isZero?: boolean;
}

export interface SmokeFx {
  id: number;
  x: number;
  y: number;
}

export interface TrickPopFx {
  id: number;
  cardKey: string;
  x: number;
  y: number;
}

export interface DrawFlyFx {
  id: number;
  uid: number;
  side: Side;
  isMe: boolean;
  cardKey: string | null;
  fromX: number;
  fromY: number;
  dx: number;
  dy: number;
  width: number;
  height: number;
  durationMs: number;
}

export interface RecallFlyFx {
  id: number;
  side: Side;
  toMe: boolean;
  cardKey: string;
  fromX: number;
  fromY: number;
  dx: number;
  dy: number;
  width: number;
  height: number;
  startScale?: number;
  durationMs: number;
}

export interface SpotlightState {
  selectors: string[];
  interactive: boolean;
}

export interface SpotlightRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
}

export interface PromptState {
  lines: string[];
  tapToContinue: boolean;
  clickable: boolean;
}

export interface PassButtonState {
  mode: 'inactive' | 'yellow' | 'green';
  label: 'Pass' | 'Fight!';
}

export interface ReactButtonState {
  visible: boolean;
  enabled: boolean;
}

export type TrickType =
  | ''
  | 'allaka_bam_l2_r2'
  | 'allaka_bam_l2_r8'
  | 'duel_of_honor'
  | 'energize'
  | 'whip_up'
  | 'stella_pull'
  | 'allaka_bam_l3'
  | 'chain_lightning'
  | 'allaka_bam_l4';

export interface TrickContext {
  active: boolean;
  type: TrickType;
  step: number;
  target1: number | null;
}

export interface TutorialEngineState {
  level: number;
  round: number;
  step: string;
  processing: boolean;
  nestHp: number;
  castleHp: number;
  currentEggs: number;
  maxEggs: number;
  botSnouts: number;
  botHasPassed: boolean;
  botHandCount: number;
  playerBoard: (TutUnit | null)[];
  botBoard: (TutUnit | null)[];
  playerSigils: (TutSigil | null)[];
  botSigils: (TutSigil | null)[];
  hand: TutHandCard[];
  playerDiscard: string[];
  botDiscard: string[];
  selectedCardKey: string | null;
  trickContext: TrickContext;
  awaitingZoomKey: string | null;
  awaitingZoomHint: string | null;
  zoomOpenedForKey: string | null;
  pendingSigilKey: string | null;

  // Opening hand swap trackers (Levels 3 & 4)
  swapHand: string[];
  swapsLeft: number;
  swapIntroDone: boolean;
  l3SwapCount: number;
  l4SwappedKeys: Set<string>;

  // Level 1 dynamic lanes
  l1BombLane: number;
  l1SkateLane: number;

  // Level 2 dynamic lanes
  l2W: number;
  l2C: number;
  l2T: number;
  l2B: number;
  l2SpeedChuckLane: number;

  // Level 3 dynamic lanes
  l3R1Lane: number;
  l3R2PigLane: number;
  l3L1: number;
  l3L2: number;
  l3L3: number;
  l3L4: number;

  // Level 4 dynamic lanes
  l4R2Lane: number;
  l4R3Lane: number;
}

export function splitPromptLines(text: string): string[] {
  return text
    .split(' / ')
    .map((line) => line.trim())
    .filter(Boolean);
}
