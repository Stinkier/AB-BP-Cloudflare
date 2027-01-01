import {
  CARDS,
  TOKEN_SPECS,
  formatExtraCost,
  formatWardBadge,
  normalizeChainSpec,
  type CardDef,
  type CardType,
  type ConditionKind,
  type ExtraCostSpec,
  type Side,
  type SigilType,
  type TargetScope,
  type TaskSpec,
  type TraitKind,
  type WardSpec,
} from './cards';
import { getActiveCard, getActiveCatalog } from '../data/v4PreviewOverrides';
import { buildBoostCardVariants } from '../utils/boostVariants';
export type { Side };

export const RULES = {
  START_HAND: 4,
  MULLIGAN_SWAPS: 3,
  MAX_HAND: 10,
  DRAW_PER_ROUND: 1,
  BASE_HP: 20,
  LANES: 4,
  SIGIL_SLOTS: 2,
  MAX_ROUNDS: 20,
  ANIM: {
    LANE: 320,
    ATTACK: 850,
    HIT: 500,
    DESTROY: 500,
    UNIT_ENTER: 380,
    SIGIL_ENTER: 380,
    SIGIL_CD: 520,
    TRICK: 680,
    DRAW: 1000,
    DRAW_SOR: 1250,
    QUEST_COMPLETE: 750,
    RECALL: 480,
    STUN: 240,
    CAP: 8000,
  },
  TIMER: {
    MAIN_START: [10, 15, 20, 25, 30],
    PLAY_BONUS: 5,
    OPTION_PLAY_BONUS: 10,
    REACT_ENTRY: [10, 15],
    REACT_START: [10, 15],
    REACT_CAP: [10, 15, 20],
    STRIKES_TO_KICK: 3,
    PROMPT: 10,
    MULLIGAN: 30,
  },
};

/**
 * The 24 option cards that previously required the retired Cyan choice box.
 * Playing one refunds OPTION_PLAY_BONUS (10s) to the round timer instead of PLAY_BONUS (5s).
 */
export const OPTION_CARD_KEYS: ReadonlySet<string> = new Set([
  'secret_meeting',
  'waiter_chuck',
  'thunderbird',
  'jumbled_hatchlings',
  'swimming_terence',
  'revive',
  'avian_academy',
  'energonicons',
  'gaia',
  'balanced_pigs',
  'imperial_probe_droid',
  'at_st',
  'assembly_line',
  'join_the_pork_side',
  'recruit',
  'king_smack_xxl',
  'pig_drone',
  'at_at',
  'royal_guard',
  'happy_birthday',
  'night_vision_goggles',
  'gardener_pig',
  'necromancer',
  'call_undead',
]);

export interface CardInstance {
  uid: number;
  key: string;
  origKey?: string;
  noPlayRound?: number;
  costDelta?: number;
  setCost?: number;
  roundCostDelta?: { round: number; delta: number };
  discardOnRound?: number;
  drawWatch?: { kind: 'drawAnother' | 'buffUnit'; round: number; unitUid?: number; atk?: number; hp?: number };
}

export interface ActiveEffect {
  source: string;
  text: string;
  temporary?: boolean;
}

export interface AtkMod {
  kind: 'add' | 'set' | 'double';
  amount: number;
  expiresEndOfRound?: boolean;
}

export interface UnitInstance {
  uid: number;
  key: string;
  origKey?: string;
  copiedKey?: string;
  token: boolean;
  madeBy?: string;
  baseAtk?: number;
  atkMods?: AtkMod[];
  hasAtk?: boolean;
  atk: number;
  hp: number;
  tmpAtk: number;
  tmpHp?: number;
  stunRound: number;
  stunUntilRound?: number;
  pierce: boolean;
  bubble?: boolean;
  lifesteal?: boolean;
  ward?: WardSpec | null;
  grantedTraits?: TraitKind[];
  tmpTraits?: TraitKind[];
  cantMultiTarget?: boolean;
  cantDamageBase?: boolean;
  dmgImmuneRound?: number;
  ignoreFirstDmg?: boolean;
  ignoreFirstDmgUsed?: boolean;
  flatDmgReduce?: number;
  dmgCap?: number;
  combatOnlyDmg?: boolean;
  rallySelfDmg?: number;
  reviveOnce?: boolean;
  protectedByUid?: number;
  markedStunUid?: number;
  drawUnstunLeft?: number;
  storedCard?: CardInstance & { ownerSide?: Side };
  linkedHandCardUid?: number;
  lockedHandUid?: number;
  playedFromHand?: boolean;
  playedRound?: number;
  damageCount?: number;
  nextRoundHpBuff?: number;
  stolenFrom?: Side;
  stolenFromLane?: number;
  halfBaseAtk?: number;
  halfBaseHp?: number;
  firstBaseHitRound?: number;
  wizardTriggered?: boolean;
  effects?: ActiveEffect[];
  enteredSeq?: number;
}

export interface StoredUnitSnapshot {
  key: string;
  origKey?: string;
  copiedKey?: string;
  baseAtk?: number;
  atkMods?: AtkMod[];
  hasAtk?: boolean;
  atk: number;
  hp: number;
  tmpAtk: number;
  pierce: boolean;
  bubble?: boolean;
  lifesteal?: boolean;
  ward?: WardSpec | null;
  cantMultiTarget?: boolean;
  grantedTraits?: TraitKind[];
  effects: ActiveEffect[];
}

export interface SigilInstance {
  uid: number;
  key: string;
  sigilType: SigilType;
  cd: number | '∞';
  progress?: number;
  progressMask?: number;
  markedUid?: number;
  storedUnit?: StoredUnitSnapshot;
  counter?: number;
  usedRound?: number;
  usesThisRound?: number;
  enteredSeq?: number;
}

export interface PlayerState {
  name: string;
  hp: number;
  startHp?: number;
  baseWard?: WardSpec | null;
  deck: CardInstance[];
  deckList?: [string, number][];
  hand: CardInstance[];
  discard: CardInstance[];
  sigils: (SigilInstance | null)[];
  lanes: (UnitInstance | null)[];
}

export interface PendingOption {
  key: string;
  kind: 'unit' | 'base' | 'lane' | 'card' | 'choice' | 'sigil';
  side?: Side;
  lane?: number;
  slot?: number;
  uid?: number;
  cardKey?: string;
  label: string;
  wardCostLabel?: string;
  wardSpec?: WardSpec;
  wardBadgeText?: string;
  wardTargetUid?: number;
  wardLethal?: boolean;
}

export interface DisabledWardTarget {
  key: string;
  kind: 'unit' | 'base';
  side: Side;
  lane?: number;
  label: string;
  badge: string;
  spec: WardSpec;
}

export interface WardTargetMeta {
  spec: WardSpec;
  label: string;
  badge: string;
  affordable: boolean;
  lethal: boolean;
}

export interface SplitCardOption {
  key: string;
  text: string;
  disabled?: boolean;
  cost?: number;
  atk?: number;
  hp?: number;
}

export interface DeckRevealCard {
  uid: number;
  key: string;
  optionKey?: string;
  rankLabel?: string;
}

export interface PendingUiSpec {
  kind:
    | 'splitCards'
    | 'deckPeekKeep'
    | 'deckPeekView'
    | 'deckReorder'
    | 'discardPick'
    | 'wardDiscard'
    | 'spendX'
    | 'yesNo'
    | 'anchoredChoice'
    | 'deckTopReveal'
    | 'boardTarget'
    | 'handPick';
  sourceCardKey?: string;
  sourceType?: 'unit' | 'trick' | 'sigil';
  canCancel?: boolean;
  hideHeader?: boolean;
  title?: string;
  subtitle?: string;
  stepIndex?: number;
  stepTotal?: number;
  splitOptions?: SplitCardOption[];
  cards?: DeckRevealCard[];
  cardActionLabel?: string;
  spendResource?: 'eggs' | 'snouts';
  spendMax?: number;
  spendPerUnitLabel?: string;
  discardOwner?: Side;
  anchor?: { kind: 'unit' | 'sigil'; side: Side; laneOrSlot: number };
  allowBottom?: boolean;
  disabledWardTargets?: DisabledWardTarget[];
}

export interface PendingPrompt {
  side: Side;
  prompt: string;
  options: PendingOption[];
  ui?: PendingUiSpec;
}

export type TrickTarget =
  | { kind: 'unit'; side: Side; lane: number }
  | { kind: 'base'; side: Side }
  | null;

export interface GameEvent {
  id: number;
  k:
    | 'lane'
    | 'attack'
    | 'hit'
    | 'basehit'
    | 'baseHeal'
    | 'statChange'
    | 'unitMove'
    | 'destroy'
    | 'sigilCd'
    | 'sigilDestroy'
    | 'stun'
    | 'recall'
    | 'unitEnter'
    | 'sigilEnter'
    | 'trick'
    | 'draw'
    | 'discard'
    | 'roundStart'
    | 'questProgress'
    | 'bubblePop'
    | 'wardPaid'
    | 'handCost';
  side?: Side;
  lane?: number;
  fromSide?: Side;
  fromLane?: number;
  slot?: number;
  fxGroup?: number;
  srcKind?: 'deck' | 'hand' | 'unit' | 'sigil' | 'discard';
  srcSide?: Side;
  srcLane?: number;
  srcSlot?: number;
  amount?: number;
  key?: string;
  uid?: number;
  tgt?: 'unit' | 'base';
  bonus?: boolean;
  token?: boolean;
  target?: TrickTarget;
  sor?: boolean;
  round?: number;
  progress?: number;
  goal?: number;
  costPlayed?: number;
  completed?: boolean;
  atk?: number;
  hp?: number;
  hasAtk?: boolean;
  prevAtk?: number;
  prevHp?: number;
  shielded?: boolean;
  piercing?: boolean;
  guard?: boolean;
  repel?: boolean;
  repelActive?: boolean;
  bubble?: boolean;
  bubblePop?: boolean;
  lifesteal?: boolean;
  ward?: WardSpec | null;
  stunned?: boolean;
  isIncrease?: boolean;
  isDecrease?: boolean;
  isAttack?: boolean;
  lethal?: boolean;
  byEffect?: boolean;
  origOwner?: Side;
  vanished?: boolean;
  reveal?: boolean;
  cd?: number;
  targetKey?: string;
  handCosts?: Record<number, number>;
}

export interface Task extends TaskSpec {
  side?: Side;
  lane?: number;
  uid?: number;
  choice?: string;
  step?: number;
  trickKey?: string;
  fromTrick?: boolean;
  isPurplePlay?: boolean;
  deadAttackPlan?: PlannedAttack;
  wardPaidUids?: number[];
  sourceLifesteal?: boolean;
  boosted?: boolean;
  baseCostPaid?: number;
  cardType?: CardType;
  priorPlayedThisRound?: number;
  skipQuestCostRecord?: boolean;
  extraCost?: ExtraCostSpec;
  trickDmgBonus?: number;
  sor?: boolean;
  fromLane?: number;
  toLane?: number;
  key?: string;
  origKey?: string;
  token?: boolean;
  drawnUids?: number[];
  chosenKeys?: string[];
  remaining?: number;
  targetSide?: Side;
  targetLane?: number;
  targetSlot?: number;
  targetUid?: number;
  sourceLane?: number;
  overrideAtk?: number;
  overrideHp?: number;
  selfAtk?: number;
  dmgDealt?: number;
  markedUid?: number;
  storedUnit?: StoredUnitSnapshot;
  optionUids?: number[];
  spawnedUids?: number[];
  skipPlayTrigger?: boolean;
  fromPlay?: boolean;
  card?: CardInstance;
  spentResource?: number;
  preChoice?: string;
  isTargetedTrick?: boolean;
  mustKillForOpenLane?: boolean;
  mustOpenLane?: boolean;
  forCardKey?: string;
  sourceCardKey?: string;
  sourceType?: 'unit' | 'trick' | 'sigil';
  subStep?: number;
  summonedAny?: boolean;
  pickIndex?: number;
  pickTotal?: number;
  traceHook?: 'rally' | 'finale' | 'beforeCombat';
  fxGroup?: number;
  traceSrc?: string;
  startingReactNow?: boolean;
  paladinHeal?: number;
  queuedBuffs?: { atk: number; hp: number; roundOnly?: boolean; round: number; src: string }[];
  linkedHandCardUid?: number;
  copiedKey?: string;
  copiedTraits?: {
    pierce?: boolean;
    bubble?: boolean;
    lifesteal?: boolean;
    ward?: WardSpec;
    grantedTraits?: TraitKind[];
    tmpTraits?: TraitKind[];
  };
  preferredLane?: number;
}

export interface DeferredTriggerEntry {
  kind: 'unit' | 'sigil';
  lane: number;
  seq: number;
  task: Task;
  pairedAfter?: Task;
}

export interface NextCostMod {
  target: 'any' | 'unit' | 'trick';
  delta: number;
  roundOnly?: boolean;
  round: number;
  minCost?: number;
}

export interface RoundCostAura {
  target: 'unit' | 'trick' | 'any';
  delta: number;
  minCost?: number;
}

export interface GameState {
  v: number;
  gameId: string;
  ts: number;
  seed: number;
  musicSeed: number;
  reactCount: number;
  uidc: number;
  seq: number;
  round: number;
  phase: 'mulligan' | 'play' | 'reactEntry' | 'react' | 'combat' | 'over';
  first: Side;
  turn: Side | null;
  passed: Record<Side, boolean>;
  eggs: Record<Side, number>;
  maxEggs: Record<Side, number>;
  peakEggsThisRound?: Record<Side, number>;
  nextRoundEggs: Record<Side, number>;
  playedThisRound?: Record<Side, number>;
  playedFromHandThisRound?: Record<Side, number>;
  unitsPlayedThisRound?: Record<Side, number>;
  drawnThisRound?: Record<Side, number>;
  eggsSpentThisRound?: Record<Side, number>;
  unspentLastRound?: Record<Side, number>;
  destroyedRound?: Record<Side, number>;
  destroyedLastRound?: Record<Side, boolean>;
  baseDmgRound?: Record<Side, number>;
  baseDmgLastRound?: Record<Side, boolean>;
  baseShieldRound?: Record<Side, number>;
  nextRoundBaseHeal?: Record<Side, number>;
  roundCardCap?: Record<Side, number | null>;
  nextRoundCardCap?: Record<Side, number | null>;
  nextCostMods?: Record<Side, NextCostMod[]>;
  roundCostAuras?: Record<Side, RoundCostAura[]>;
  nextCardCostsBaseHp?: Record<Side, boolean>;
  nextCardHealBase?: Record<Side, number>;
  extraTurn?: Record<Side, boolean>;
  reverseCombatRound?: number;
  portalTechUsedRound?: Record<Side, number>;
  nextUnitBuff?: Record<Side, { atk: number; hp: number; roundOnly?: boolean; round: number; src: string }[]>;
  nextTrickDmgBonus?: Record<Side, number>;
  fireOrbPlayed?: Record<Side, number>;
  reactUnitAllowed?: Record<Side, { round: number; count: number }>;
  winner: Side | 'draw' | null;
  endReason: 'inactivity' | 'concede' | 'round_limit' | null;
  pending: PendingPrompt | null;
  stack: Task[];
  roundBeforeCombatTasks?: Task[];
  deferPlayCostTriggers?: DeferredTriggerEntry[] | null;
  playUndo?: { side: Side; snapshot: string; logLen: number } | null;
  log: string[];
  events: GameEvent[];
  evNext: number;
  lastHandCosts?: Record<Side, Record<number, number>>;
  entryOk: boolean;
  reactStarted: boolean;
  mull: Record<Side, { used: number; done: boolean }>;
  firstPass: Side | null;
  strikes: Record<Side, number>;
  noTimer: boolean;
  mullDeadline: number;
  timer: {
    kind: 'mull' | 'main' | 'react' | 'entry' | 'prompt' | null;
    side: Side | null;
    deadline: number | null;
    total: number;
    key?: string | null;
    rem: { main: Record<Side, number>; react: Record<Side, number> };
    cap: { main: number; react: number };
  };
  isV4Preview?: boolean;
  players: Record<Side, PlayerState>;
}

export interface UnitView {
  uid: number;
  key: string;
  atk: number;
  baseAtk: number;
  hasAtk?: boolean;
  hp: number;
  baseHp: number;
  shielded: boolean;
  pierce: boolean;
  guard: boolean;
  repel: boolean;
  repelActive?: boolean;
  bubble?: boolean;
  lifesteal?: boolean;
  ward?: WardSpec | null;
  wardLabel?: string;
  stunned: boolean;
  token: boolean;
  madeBy?: string;
  copiedKey?: string;
  cantMultiTarget?: boolean;
  effects: ActiveEffect[];
}

export interface HandCardView {
  uid: number;
  key: string;
  cost: number;
  ok: boolean;
  recalledThisRound?: boolean;
  locked?: boolean;
  lanes: number[] | null;
  sigilSlots: number[] | null;
  targets: string[] | null;
  targetWardCosts?: Record<string, string>;
  targetWardMeta?: Record<string, WardTargetMeta>;
  disabledWardTargets?: Record<string, DisabledWardTarget>;
  castAnywhere: boolean;
}

export interface SigilView {
  key: string;
  cd: number | '∞';
  sigilType: SigilType;
  progress?: number;
  progressMask?: number;
  canUseNow?: boolean;
  usesLeftThisRound?: number;
}

export interface PlayerView {
  gameId: string;
  side: Side;
  maxHand: number;
  phase: GameState['phase'];
  round: number;
  turn: Side | null;
  first: Side;
  passed: Record<Side, boolean>;
  winner: Side | 'draw' | null;
  endReason: GameState['endReason'];
  strikes: { me: number; opp: number; max: number };
  timer: { kind: string | null; side: Side | null; deadline: number; total: number } | null;
  eggs: number;
  maxEggs: number;
  peakEggsThisRound?: number;
  playedFromHandThisRound?: number;
  playedThisRound?: number;
  unspentLastRound?: number;
  allyDestroyedRecent?: boolean;
  allyDestroyedLastRound?: boolean;
  oppBaseDmgLastRound?: boolean;
  mull: { done: boolean; oppDone: boolean; max: number; used: number } | null;
  reactOk: boolean | null;
  reactStarted: boolean;
  musicSeed: number;
  reactCount: number;
  me: {
    name: string;
    hp: number;
    deck: number;
    discard: string[];
    discardUids?: number[];
    sigils: (SigilView | null)[];
    lanes: (UnitView | null)[];
    hand: HandCardView[];
  };
  opp: {
    name: string;
    hp: number;
    deck: number;
    handCount: number;
    discard: string[];
    discardUids?: number[];
    sigils: (SigilView | null)[];
    lanes: (UnitView | null)[];
    eggs: number;
  };
  isV4Preview?: boolean;
  pending: { mine: true; prompt: string; options: PendingOption[]; ui?: PendingUiSpec } | { mine: false } | null;
  log: string[];
}

export const other = (s: Side): Side => (s === 'B' ? 'P' : 'B');
const unitEffKey = (u: { key: string; copiedKey?: string }): string => u.copiedKey || u.key;
const activeCards = (S?: { isV4Preview?: boolean } | null): Record<string, CardDef> => getActiveCatalog(Boolean(S?.isV4Preview));
const unitDef = (u: { key: string; copiedKey?: string }, S?: { isV4Preview?: boolean } | null): CardDef => getActiveCard(u.copiedKey || u.key, Boolean(S?.isV4Preview))!;
const NAME = (u: { key: string }, S?: { isV4Preview?: boolean } | null): string => getActiveCard(u.key, Boolean(S?.isV4Preview))?.name || u.key;
const LATE_COST_SCOPES = new Set(['ownCost1To0', 'allCostLe1To2', 'firstOwnUnit0', 'ownUnitSet1']);
const SIDE_WORD: Record<Side, string> = { B: 'bird', P: 'pig' };
const BASE_WORD: Record<Side, string> = { B: 'Nest', P: 'Castle' };

// ---------------------------------------------------------------- utilities
function rnd(S: GameState): number {
  S.seed = (S.seed + 0x6d2b79f5) >>> 0;
  let t = S.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle<T>(S: GameState, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(S) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function log(S: GameState, msg: string) {
  S.log.push(msg);
  if (S.log.length > 150) S.log.splice(0, S.log.length - 150);
}

export interface EngineTraceUnitSnap {
  uid: number;
  key: string;
  name: string;
  side: Side;
  lane: number;
  atk: number;
  hp: number;
  shielded?: boolean;
  piercing?: boolean;
  guard?: boolean;
  repel?: boolean;
  bubble?: boolean;
  lifesteal?: boolean;
  wardKey?: string;
  stunned?: boolean;
}

export type EngineTraceSummonOrigin = 'play' | 'token' | 'discard' | 'hand' | 'copy' | 'revive' | 'put';
export type EngineTraceWinCause = 'base_hp' | 'concede' | 'inactivity' | 'deck_out' | 'round_limit' | 'quest';

export interface EngineTraceBaseHit {
  side: Side;
  amount: number;
  prevHp: number;
  hpAfter: number;
  piercing?: boolean;
  shielded?: boolean;
  blocked?: boolean;
}

export interface EngineTraceBaseHeal {
  side: Side;
  amount: number;
  hpAfter: number;
  capped?: boolean;
}

export interface EngineTraceStatDelta {
  uid: number;
  key: string;
  side: Side;
  lane: number;
  prevAtk: number;
  atkAfter: number;
  atkDelta: number;
  prevHp: number;
  hpAfter: number;
  hpDelta: number;
  traitsAdded?: string[];
  traitsRemoved?: string[];
  temporary?: boolean;
  isSet?: boolean;
  clearHp?: boolean;
  swapStats?: boolean;
}

export interface EngineTraceUnitEnterInfo {
  uid: number;
  key: string;
  side: Side;
  lane: number;
  token: boolean;
  atk: number;
  hp: number;
  summonOrigin?: EngineTraceSummonOrigin;
}

export interface EngineTraceSigilTick {
  side: Side;
  key: string;
  prevCd: number;
  cd: number;
  sigilType: SigilType;
}

export interface EngineTraceSigilDestroy {
  side: Side;
  key: string;
  expired?: boolean;
}

export type EngineTraceEvent =
  | { kind: 'mulligan_swap'; side: Side; oldKey: string; newKey: string }
  | { kind: 'react_enter'; side: Side }
  | { kind: 'fight'; side: Side }
  | {
      kind: 'play_card';
      side: Side;
      cardKey: string;
      cardType: CardType;
      lane?: number;
      slot?: number;
      target?: string;
      uid?: number;
      paidCost?: number;
      baseCost?: number;
      inReact?: boolean;
      paidBaseHp?: boolean;
    }
  | {
      kind: 'boost_card';
      side: Side;
      uid: number;
      cardKey: string;
      extraResource: number;
      extraCostLabel?: string;
    }
  | { kind: 'use_sigil'; side: Side; cardKey: string; slot: number; inReact?: boolean }
  | { kind: 'pass'; side: Side }
  | { kind: 'draw'; side: Side; cardKeys: string[]; sor: boolean; src?: string }
  | {
      kind: 'round_start';
      round: number;
      first: Side;
      baseHeals?: EngineTraceBaseHeal[];
      statDeltas?: EngineTraceStatDelta[];
    }
  | {
      kind: 'combat_lane';
      lane: number;
      events: GameEvent[];
      prevBaseHp: Record<Side, number>;
      prevUnits: Record<number, EngineTraceUnitSnap>;
      baseHits?: EngineTraceBaseHit[];
      baseHeals?: EngineTraceBaseHeal[];
      statDeltas?: EngineTraceStatDelta[];
    }
  | {
      kind: 'effect';
      taskType: string;
      side?: Side;
      src?: string;
      srcLane?: number;
      srcCardKey?: string;
      srcType?: 'unit' | 'trick' | 'sigil';
      traceHook?: 'rally' | 'finale' | 'beforeCombat';
      events: GameEvent[];
      prevBaseHp: Record<Side, number>;
      prevUnits: Record<number, EngineTraceUnitSnap>;
      eggDelta: Record<Side, number>;
      baseHits?: EngineTraceBaseHit[];
      baseHeals?: EngineTraceBaseHeal[];
      statDeltas?: EngineTraceStatDelta[];
      unitEnters?: EngineTraceUnitEnterInfo[];
      sigilTicks?: EngineTraceSigilTick[];
      sigilDestroys?: EngineTraceSigilDestroy[];
    }
  | { kind: 'after_action' }
  | { kind: 'game_end'; winner: Side | 'draw'; endReason: GameState['endReason']; winCause?: EngineTraceWinCause };

interface TraceTaskBuffer {
  baseHits: EngineTraceBaseHit[];
  baseHeals: EngineTraceBaseHeal[];
  statDeltas: EngineTraceStatDelta[];
  unitEnters: EngineTraceUnitEnterInfo[];
  sigilTicks: EngineTraceSigilTick[];
  sigilDestroys: EngineTraceSigilDestroy[];
}

function createTraceTaskBuffer(): TraceTaskBuffer {
  return {
    baseHits: [],
    baseHeals: [],
    statDeltas: [],
    unitEnters: [],
    sigilTicks: [],
    sigilDestroys: [],
  };
}

export type EngineTraceListener = (S: GameState, ev: EngineTraceEvent) => void;
let activeTraceListener: EngineTraceListener | null = null;
let activeTraceTaskSrc: string | undefined = undefined;
let activeTraceTaskBuffer: TraceTaskBuffer | null = null;
let activeSummonOrigin: EngineTraceSummonOrigin | undefined = undefined;
let activeWinCause: EngineTraceWinCause | undefined = undefined;
const pendingPlayTraceMeta = new Map<
  number,
  { paidCost: number; baseCost: number; inReact: boolean; paidBaseHp?: boolean }
>();

export function withEngineTrace<T>(listener: EngineTraceListener, fn: () => T): T {
  const prev = activeTraceListener;
  const prevWinCause = activeWinCause;
  const prevSummonOrigin = activeSummonOrigin;
  const prevBuf = activeTraceTaskBuffer;
  activeTraceListener = listener;
  activeWinCause = undefined;
  try {
    return fn();
  } finally {
    activeTraceListener = prev;
    activeWinCause = prevWinCause;
    activeSummonOrigin = prevSummonOrigin;
    activeTraceTaskBuffer = prevBuf;
    if (!prev) pendingPlayTraceMeta.clear();
  }
}

function traceEmit(S: GameState, ev: EngineTraceEvent) {
  if (activeTraceListener) activeTraceListener(S, ev);
}

function withTraceSummonOrigin<T>(origin: EngineTraceSummonOrigin, fn: () => T): T {
  if (!activeTraceListener) return fn();
  const prev = activeSummonOrigin;
  activeSummonOrigin = origin;
  try {
    return fn();
  } finally {
    activeSummonOrigin = prev;
  }
}

function traceRecordStatDelta(
  S: GameState,
  side: Side,
  lane: number,
  u: UnitInstance,
  prevAtk: number,
  prevHp: number,
  extra: {
    atkDelta: number;
    hpDelta: number;
    traitsAdded?: string[];
    traitsRemoved?: string[];
    temporary?: boolean;
    isSet?: boolean;
    clearHp?: boolean;
    swapStats?: boolean;
  }
) {
  if (!activeTraceListener || !activeTraceTaskBuffer) return;
  const atkAfter = Math.max(0, effAtk(S, side, u));
  const hpAfter = Math.max(0, effHp(S, side, u));
  activeTraceTaskBuffer.statDeltas.push({
    uid: u.uid,
    key: u.key,
    side,
    lane,
    prevAtk,
    atkAfter,
    atkDelta: extra.atkDelta,
    prevHp,
    hpAfter,
    hpDelta: extra.hpDelta,
    ...(extra.traitsAdded?.length ? { traitsAdded: extra.traitsAdded } : {}),
    ...(extra.traitsRemoved?.length ? { traitsRemoved: extra.traitsRemoved } : {}),
    ...(extra.temporary ? { temporary: true } : {}),
    ...(extra.isSet ? { isSet: true } : {}),
    ...(extra.clearHp ? { clearHp: true } : {}),
    ...(extra.swapStats ? { swapStats: true } : {}),
  });
}

function captureTraceUnits(beforeSnap: BoardSnap, S?: { isV4Preview?: boolean } | null): Record<number, EngineTraceUnitSnap> {
  const out: Record<number, EngineTraceUnitSnap> = {};
  for (const [uid, u] of beforeSnap.units) {
    out[uid] = {
      uid,
      key: u.key,
      name: activeCards(S)[u.key]?.name || u.key,
      side: u.side,
      lane: u.lane,
      atk: u.atk,
      hp: u.hp,
      shielded: u.shielded,
      piercing: u.piercing,
      guard: u.guard,
      repel: u.repel,
      bubble: u.bubble,
      lifesteal: u.lifesteal,
      wardKey: u.wardKey || undefined,
      stunned: u.stunned,
    };
  }
  return out;
}
const HAND_COST_TRIGGER_EVENTS = new Set<GameEvent['k']>([
  'unitEnter',
  'destroy',
  'recall',
  'sigilEnter',
  'sigilDestroy',
  'draw',
  'discard',
  'basehit',
  'baseHeal',
  'roundStart',
  'trick',
  'unitMove',
  'statChange',
]);

function computeHandCosts(S: GameState, side: Side): Record<number, number> {
  const out: Record<number, number> = {};
  const P = S.players?.[side];
  if (!P) return out;
  for (const c of P.hand) {
    if (!activeCards(S)[c.key]) continue;
    out[c.uid] = costOf(S, side, c);
  }
  return out;
}

function emitLiveHandCosts(S: GameState) {
  if (!S.players?.B || !S.players?.P) return;
  if (S.phase === 'mulligan') {
    S.lastHandCosts = { B: computeHandCosts(S, 'B'), P: computeHandCosts(S, 'P') };
    return;
  }
  if (!S.lastHandCosts) {
    S.lastHandCosts = { B: {}, P: {} };
  }
  for (const side of ['B', 'P'] as Side[]) {
    const cur = computeHandCosts(S, side);
    const prev = S.lastHandCosts[side] || {};
    let changed = false;
    for (const uidStr of Object.keys(cur)) {
      const uid = Number(uidStr);
      if (prev[uid] !== cur[uid]) {
        changed = true;
        break;
      }
    }
    S.lastHandCosts[side] = cur;
    if (changed) {
      S.events.push({ id: S.evNext++, k: 'handCost', side, handCosts: cur });
      if (S.events.length > 500) S.events.splice(0, 250);
    }
  }
}

export function filterEventsForSide(events: GameEvent[], side: Side): GameEvent[] {
  return events.filter((e) => e.k !== 'handCost' || e.side === side);
}

let fxGroupSeq = 0;
let activeFxGroup: number | undefined;

function withNewFxGroup<T>(fn: () => T): T {
  const prevFx = activeFxGroup;
  activeFxGroup = ++fxGroupSeq;
  try {
    return fn();
  } finally {
    activeFxGroup = prevFx;
  }
}

function emit(S: GameState, ev: Omit<GameEvent, 'id'>) {
  const stamped =
    activeFxGroup !== undefined && ev.fxGroup === undefined && ev.k !== 'handCost'
      ? { ...ev, fxGroup: activeFxGroup }
      : ev;
  S.events.push({ id: S.evNext++, ...stamped });
  if (S.events.length > 500) S.events.splice(0, 250);
  if (HAND_COST_TRIGGER_EVENTS.has(ev.k)) {
    emitLiveHandCosts(S);
  }
}
function emitUnitEnter(S: GameState, side: Side, lane: number, unit: UnitInstance, token: boolean) {
  const atk = Math.max(0, effAtk(S, side, unit));
  const hp = Math.max(0, effHp(S, side, unit));
  if (activeTraceListener && activeTraceTaskBuffer) {
    activeTraceTaskBuffer.unitEnters.push({
      uid: unit.uid,
      key: unit.key,
      side,
      lane,
      token,
      atk,
      hp,
      summonOrigin: token ? 'token' : activeSummonOrigin,
    });
  }
  emit(S, {
    k: 'unitEnter',
    side,
    lane,
    key: unit.key,
    uid: unit.uid,
    token,
    atk,
    hp,
    shielded: isShielded(S, side, unit),
    piercing: isPiercing(S, side, lane, unit),
    guard: isGuard(unit, S, side),
    repel: isRepel(unit, S),
    repelActive: isRepel(unit, S) && unit.playedRound === S.round,
    bubble: hasBubble(unit),
    lifesteal: hasLifesteal(unit, S),
    ward: getUnitWard(unit, S),
    stunned: isStunned(S, unit),
    hasAtk: unitHasAtk(unit, S),
  });
}

interface BoardUnitSnap {
  uid: number;
  key: string;
  side: Side;
  lane: number;
  atk: number;
  hp: number;
  hasAtk: boolean;
  shielded: boolean;
  piercing: boolean;
  guard: boolean;
  repel: boolean;
  repelActive: boolean;
  bubble: boolean;
  lifesteal: boolean;
  wardKey: string;
  stunned: boolean;
  effects: ActiveEffect[];
}

interface BoardSnap {
  units: Map<number, BoardUnitSnap>;
  baseHp: Record<Side, number>;
}

function parseEffectStatDeltaForEvent(text: string): { atk: number; hp: number } {
  const pair = text.match(/^([+-]\d+)\|([+-]\d+)/);
  if (pair) return { atk: Number(pair[1]), hp: Number(pair[2]) };
  const atkOnly = text.match(/^([+-]\d+)\s+Atk\b/i);
  if (atkOnly) return { atk: Number(atkOnly[1]), hp: 0 };
  const hpOnly = text.match(/^([+-]\d+)\s+hp\b/i);
  if (hpOnly) return { atk: 0, hp: Number(hpOnly[1]) };
  return { atk: 0, hp: 0 };
}

function sumExpiredEffectDeltas(oldEffects: ActiveEffect[], nextEffects: ActiveEffect[]) {
  const remaining = new Map<string, number>();
  for (const ef of nextEffects) {
    const sig = `${ef.source}\u0000${ef.text}\u0000${ef.temporary ? '1' : '0'}`;
    remaining.set(sig, (remaining.get(sig) ?? 0) + 1);
  }
  let expiredPosAtk = 0;
  let expiredNegAtk = 0;
  let expiredPosHp = 0;
  let expiredNegHp = 0;
  for (const ef of oldEffects) {
    const sig = `${ef.source}\u0000${ef.text}\u0000${ef.temporary ? '1' : '0'}`;
    const count = remaining.get(sig) ?? 0;
    if (count > 0) {
      remaining.set(sig, count - 1);
      continue;
    }
    const { atk, hp } = parseEffectStatDeltaForEvent(ef.text);
    if (atk > 0) expiredPosAtk += atk;
    else if (atk < 0) expiredNegAtk += -atk;
    if (hp > 0) expiredPosHp += hp;
    else if (hp < 0) expiredNegHp += -hp;
  }
  return { expiredPosAtk, expiredNegAtk, expiredPosHp, expiredNegHp };
}

function wardSnapKey(w: WardSpec | null | undefined): string {
  if (!w) return '';
  const n = w.kind === 'discard' || w.kind === 'destroyOwn' ? (w.count ?? 1) : w.amount;
  return `${w.kind}:${n}`;
}

function captureBoardSnap(S: GameState): BoardSnap {
  const units = new Map<number, BoardUnitSnap>();
  for (const side of ['B', 'P'] as Side[]) {
    S.players[side].lanes.forEach((u, idx) => {
      if (!u) return;
      const lane = idx + 1;
      units.set(u.uid, {
        uid: u.uid,
        key: u.key,
        side,
        lane,
        atk: Math.max(0, effAtk(S, side, u)),
        hp: Math.max(0, effHp(S, side, u)),
        hasAtk: unitHasAtk(u, S),
        shielded: isShielded(S, side, u),
        piercing: isPiercing(S, side, lane, u),
        guard: isGuard(u, S, side),
        repel: isRepel(u, S),
        repelActive: isRepel(u, S) && u.playedRound === S.round,
        bubble: hasBubble(u),
        lifesteal: hasLifesteal(u, S),
        wardKey: wardSnapKey(getUnitWard(u, S)),
        stunned: isStunned(S, u),
        effects: activeEffectsOf(S, side, lane, u),
      });
    });
  }
  return { units, baseHp: { B: S.players.B.hp, P: S.players.P.hp } };
}

function emitBoardDelta(S: GameState, before: BoardSnap, beforeEvId: number, isRoundEnd = false) {
  const hitDmgByUid = new Map<number, number>();
  const stunnedUids = new Set<number>();
  const baseHealedBefore: Record<Side, number> = { B: 0, P: 0 };
  const baseline = new Map<number, BoardUnitSnap>();
  for (const [k, v] of before.units) baseline.set(k, { ...v });

  for (const ev of S.events) {
    if (ev.id < beforeEvId) continue;
    if (ev.k === 'hit' && ev.uid != null && (ev.amount ?? 0) > 0) {
      hitDmgByUid.set(ev.uid, (hitDmgByUid.get(ev.uid) ?? 0) + (ev.amount ?? 0));
    } else if (ev.k === 'stun' && ev.uid != null) {
      stunnedUids.add(ev.uid);
    } else if (ev.k === 'unitEnter' && ev.uid != null && ev.side && ev.lane && ev.key) {
      baseline.set(ev.uid, {
        uid: ev.uid,
        key: ev.key,
        side: ev.side,
        lane: ev.lane,
        atk: ev.atk ?? (activeCards(S)[ev.key]?.atk ?? 0),
        hp: ev.hp ?? (activeCards(S)[ev.key]?.hp ?? 1),
        hasAtk: ev.hasAtk ?? activeCards(S)[ev.key]?.atk != null,
        shielded: !!ev.shielded,
        piercing: !!ev.piercing,
        guard: !!ev.guard,
        repel: !!ev.repel,
        repelActive: !!ev.repelActive,
        bubble: !!ev.bubble,
        lifesteal: !!ev.lifesteal,
        wardKey: wardSnapKey(ev.ward),
        stunned: !!ev.stunned,
        effects: [],
      });
    } else if (ev.k === 'unitMove' && ev.uid != null && ev.side && ev.lane != null) {
      const b = baseline.get(ev.uid);
      if (b) {
        b.side = ev.side;
        b.lane = ev.lane;
      }
    } else if (ev.k === 'statChange' && ev.uid != null) {
      const b = baseline.get(ev.uid);
      if (b) {
        if (ev.atk != null) b.atk = ev.atk;
        if (ev.hp != null) b.hp = ev.hp;
        if (ev.hasAtk != null) b.hasAtk = ev.hasAtk;
        if (ev.shielded != null) b.shielded = ev.shielded;
        if (ev.piercing != null) b.piercing = ev.piercing;
        if (ev.guard != null) b.guard = ev.guard;
        if (ev.repel != null) b.repel = ev.repel;
        if (ev.repelActive != null) b.repelActive = ev.repelActive;
        if (ev.bubble != null) b.bubble = ev.bubble;
        if (ev.lifesteal != null) b.lifesteal = ev.lifesteal;
        if (ev.ward !== undefined) b.wardKey = wardSnapKey(ev.ward);
        if (ev.stunned != null) b.stunned = ev.stunned;
        hitDmgByUid.delete(ev.uid);
      }
    } else if (ev.k === 'baseHeal' && ev.side && ev.amount) {
      baseHealedBefore[ev.side] += ev.amount;
    }
  }

  for (const side of ['B', 'P'] as Side[]) {
    const netHeal = S.players[side].hp - before.baseHp[side] - baseHealedBefore[side];
    if (netHeal > 0) {
      emit(S, {
        k: 'baseHeal',
        side,
        amount: netHeal,
        hp: S.players[side].hp,
      });
    }
  }

  const after = captureBoardSnap(S);
  for (const [uid, cur] of after.units) {
    const prev = baseline.get(uid);
    if (!prev) continue;

    if (cur.side !== prev.side || cur.lane !== prev.lane) {
      emit(S, {
        k: 'unitMove',
        uid,
        key: cur.key,
        fromSide: prev.side,
        fromLane: prev.lane,
        side: cur.side,
        lane: cur.lane,
      });
    }

    const hitDmg = hitDmgByUid.get(uid) ?? 0;
    const expectedHpAfterHit = Math.max(0, prev.hp - hitDmg);
    const atkChanged = cur.atk !== prev.atk;
    const hpChanged = cur.hp !== expectedHpAfterHit;
    const hasAtkChanged = cur.hasAtk !== prev.hasAtk;
    const traitsChanged =
      cur.shielded !== prev.shielded ||
      cur.piercing !== prev.piercing ||
      cur.guard !== prev.guard ||
      cur.repel !== prev.repel ||
      cur.repelActive !== prev.repelActive ||
      cur.bubble !== prev.bubble ||
      cur.lifesteal !== prev.lifesteal ||
      cur.wardKey !== prev.wardKey;
    const stunChanged = cur.stunned !== prev.stunned && !(cur.stunned && stunnedUids.has(uid));

    if (!atkChanged && !hpChanged && !hasAtkChanged && !traitsChanged && !stunChanged) continue;

    const atkDelta = cur.atk - prev.atk;
    const hpDelta = cur.hp - expectedHpAfterHit;
    const expired = sumExpiredEffectDeltas(prev.effects, cur.effects);
    const uOnBoard = S.players[cur.side].lanes[cur.lane - 1];
    const effK = uOnBoard ? unitEffKey(uOnBoard) : cur.key;
    const ignoresAtkAura = effK === 'dahlia' || effK === 'dahila' || effK === 'giant_muscle_pig';

    const isIncrease =
      !isRoundEnd &&
      ((atkDelta > 0 && atkDelta > expired.expiredNegAtk) || (hpDelta > 0 && hpDelta > expired.expiredNegHp));
    const isDecrease =
      !isRoundEnd &&
      ((atkDelta < 0 && -atkDelta > (ignoresAtkAura ? 0 : expired.expiredPosAtk)) ||
        (hpDelta < 0 && -hpDelta > expired.expiredPosHp));

    emit(S, {
      k: 'statChange',
      side: cur.side,
      lane: cur.lane,
      uid,
      key: cur.key,
      atk: cur.atk,
      hp: cur.hp,
      hasAtk: cur.hasAtk,
      prevAtk: prev.atk,
      prevHp: expectedHpAfterHit,
      shielded: cur.shielded,
      piercing: cur.piercing,
      guard: cur.guard,
      repel: cur.repel,
      repelActive: cur.repelActive,
      bubble: cur.bubble,
      lifesteal: cur.lifesteal,
      ward: uOnBoard ? getUnitWard(uOnBoard, S) : null,
      stunned: cur.stunned,
      isIncrease,
      isDecrease,
    });
  }
  emitLiveHandCosts(S);
}

export function takeEvents(S: GameState): GameEvent[] {
  const out = S.events;
  S.events = [];
  return out;
}
export function animHold(list: GameEvent[]): number {
  const A = RULES.ANIM;
  const sameFx = (a: GameEvent, b: GameEvent) => a.fxGroup === b.fxGroup;
  let ms = 0;
  for (let i = 0; i < list.length; i++) {
    const cur = list[i];
    const k = cur.k;
    if (k === 'lane') ms += A.LANE;
    else if (k === 'attack') {
      while (i + 1 < list.length && list[i + 1].k === 'attack' && sameFx(cur, list[i + 1])) i++;
      while (i + 1 < list.length && (list[i + 1].k === 'hit' || list[i + 1].k === 'basehit') && sameFx(cur, list[i + 1])) i++;
      ms += A.ATTACK;
    } else if (k === 'hit' || k === 'basehit') {
      while (i + 1 < list.length && (list[i + 1].k === 'hit' || list[i + 1].k === 'basehit') && sameFx(cur, list[i + 1])) i++;
      ms += A.HIT;
    } else if (k === 'statChange') {
      let visible = !!(cur.isIncrease || cur.isDecrease);
      while (i + 1 < list.length && list[i + 1].k === 'statChange' && sameFx(cur, list[i + 1])) {
        i++;
        if (list[i].isIncrease || list[i].isDecrease) visible = true;
      }
      if (visible && i + 1 < list.length) {
        ms += list[i + 1].fxGroup !== cur.fxGroup ? 380 : 260;
      }
    } else if (k === 'baseHeal') {
      while (i + 1 < list.length && list[i + 1].k === 'baseHeal' && sameFx(cur, list[i + 1])) i++;
      if (i + 1 < list.length) {
        ms += list[i + 1].fxGroup !== cur.fxGroup ? 380 : 220;
      }
    } else if (k === 'unitMove') {
      while (i + 1 < list.length && list[i + 1].k === 'unitMove' && sameFx(cur, list[i + 1])) i++;
      ms += 180;
    } else if (k === 'destroy') {
      while (i + 1 < list.length && list[i + 1].k === 'destroy' && sameFx(cur, list[i + 1])) i++;
      ms += A.DESTROY;
    } else if (k === 'sigilCd') {
      while (i + 1 < list.length && list[i + 1].k === 'sigilCd' && sameFx(cur, list[i + 1])) i++;
      ms += A.SIGIL_CD;
    } else if (k === 'sigilDestroy') {
      while (i + 1 < list.length && list[i + 1].k === 'sigilDestroy' && sameFx(cur, list[i + 1])) i++;
      ms += A.DESTROY;
    } else if (k === 'stun') {
      while (i + 1 < list.length && list[i + 1].k === 'stun' && sameFx(cur, list[i + 1])) i++;
      ms += A.STUN;
    } else if (k === 'recall') {
      while (i + 1 < list.length && list[i + 1].k === 'recall' && sameFx(cur, list[i + 1])) i++;
      ms += A.RECALL;
    } else if (k === 'unitEnter') ms += A.UNIT_ENTER;
    else if (k === 'sigilEnter') ms += A.SIGIL_ENTER;
    else if (k === 'trick') ms += A.TRICK;
    else if (k === 'questProgress' && list[i].completed) ms += A.QUEST_COMPLETE;
    else if (k === 'draw') {
      let isSor = !!cur.sor;
      let countB = cur.side === 'B' ? 1 : 0;
      let countP = cur.side === 'P' ? 1 : 0;
      while (i + 1 < list.length && list[i + 1].k === 'draw' && sameFx(cur, list[i + 1])) {
        i++;
        if (list[i].sor) isSor = true;
        if (list[i].side === 'B') countB++;
        else if (list[i].side === 'P') countP++;
      }
      const maxPerSide = Math.max(countB, countP, 1);
      ms += isSor ? A.DRAW_SOR : A.DRAW + (maxPerSide - 1) * 250;
    }
  }
  return Math.min(ms, A.CAP);
}
const holdSince = (S: GameState, id0: number) => animHold(S.events.filter((e) => e.id >= id0));

function pushSeq(S: GameState, tasks: Task[]) {
  for (let i = tasks.length - 1; i >= 0; i--) S.stack.push(tasks[i]);
}

function mkPlayer(S: GameState, name: string, list: [string, number][], startHp = RULES.BASE_HP): PlayerState {
  const deck: CardInstance[] = [];
  for (const [key, n] of list) for (let i = 0; i < n; i++) deck.push({ uid: ++S.uidc, key });
  shuffle(S, deck);
  return {
    name,
    hp: startHp,
    startHp,
    deck,
    deckList: list.map(([k, n]) => [k, n]),
    hand: [],
    discard: [],
    sigils: Array(RULES.SIGIL_SLOTS).fill(null),
    lanes: Array(RULES.LANES).fill(null),
  };
}

function formatStatEffect(atk?: number, hp?: number, suffix = ''): string {
  const a = atk ?? 0;
  const h = hp ?? 0;
  const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  let core = '';
  if (a !== 0 && h !== 0) core = `${fmt(a)}|${fmt(h)}`;
  else if (a !== 0) core = `${fmt(a)} Atk`;
  else if (h !== 0) core = `${fmt(h)} hp`;
  return suffix ? `${core} ${suffix}`.trim() : core;
}

function pushUnitEffect(u: UnitInstance, effect: ActiveEffect) {
  if (!u.effects) u.effects = [];
  u.effects.push(effect);
}

/**
 * Physical-card identity helpers: whenever a card enters the discard pile, hand,
 * or deck, it reverts to its original physical card (stripping copied/transformed
 * identity and stale hand/board modifiers).
 */
function originalCardKey(c: { key: string; origKey?: string }): string {
  return c.origKey || c.key;
}
function toOriginalCard(c: { uid: number; key: string; origKey?: string }): CardInstance {
  return { uid: c.uid, key: originalCardKey(c) };
}
function pushDiscard(P: PlayerState, c: { uid: number; key: string; origKey?: string }) {
  P.discard.push(toOriginalCard(c));
}
function discardFrom(
  S: GameState,
  side: Side,
  c: { uid: number; key: string; origKey?: string },
  srcKind: 'hand' | 'deck'
) {
  const orig = toOriginalCard(c);
  S.players[side].discard.push(orig);
  emit(S, { k: 'discard', side, uid: orig.uid, key: orig.key, srcKind });
}

function mkUnit(S: GameState, key: string, { uid, token = false, madeBy }: { uid?: number; token?: boolean; madeBy?: string } = {}): UnitInstance {
  const d = activeCards(S)[key];
  S.seq = (S.seq || 0) + 1;
  const baseA = d.atk ?? 0;
  return {
    uid: uid ?? ++S.uidc,
    key,
    token,
    ...(madeBy ? { madeBy } : {}),
    baseAtk: baseA,
    atkMods: [],
    hasAtk: d.atk != null,
    atk: baseA,
    hp: d.hp ?? 1,
    tmpAtk: 0,
    tmpHp: 0,
    stunRound: 0,
    pierce: false,
    bubble: !!d.bubble,
    lifesteal: !!d.lifesteal,
    ward: d.ward ? { ...d.ward } : null,
    drawUnstunLeft: d.entersStunnedUntilDraws ?? 0,
    effects: [],
    enteredSeq: S.seq,
  };
}

export function newGame({
  deckB,
  deckP,
  nameB = 'Birds',
  nameP = 'Pigs',
  seed,
  now = Date.now(),
  timeScale = 1,
  noTimer = false,
  startHp,
  isV4Preview = false,
}: {
  deckB: [string, number][];
  deckP: [string, number][];
  nameB?: string;
  nameP?: string;
  seed?: number;
  now?: number;
  timeScale?: number;
  noTimer?: boolean;
  startHp?: number | { B?: number; P?: number };
  isV4Preview?: boolean;
}): GameState {
  const initialSeed = (seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0;
  const ts = timeScale > 0 ? timeScale : 1;
  const startHpB = typeof startHp === 'number' ? startHp : (startHp?.B ?? RULES.BASE_HP);
  const startHpP = typeof startHp === 'number' ? startHp : (startHp?.P ?? RULES.BASE_HP);
  const S: GameState = {
    v: 2,
    gameId: `g_${initialSeed}_${now}`,
    ts,
    seed: initialSeed,
    musicSeed: initialSeed,
    reactCount: 0,
    uidc: 0,
    seq: 0,
    round: 0,
    phase: 'mulligan',
    first: 'B',
    turn: null,
    passed: { B: false, P: false },
    eggs: { B: 0, P: 0 },
    maxEggs: { B: 0, P: 0 },
    peakEggsThisRound: { B: 0, P: 0 },
    nextRoundEggs: { B: 0, P: 0 },
    playedThisRound: { B: 0, P: 0 },
    playedFromHandThisRound: { B: 0, P: 0 },
    unitsPlayedThisRound: { B: 0, P: 0 },
    drawnThisRound: { B: 0, P: 0 },
    eggsSpentThisRound: { B: 0, P: 0 },
    unspentLastRound: { B: 0, P: 0 },
    destroyedRound: { B: 0, P: 0 },
    destroyedLastRound: { B: false, P: false },
    baseDmgRound: { B: 0, P: 0 },
    baseShieldRound: { B: 0, P: 0 },
    nextRoundBaseHeal: { B: 0, P: 0 },
    roundCardCap: { B: null, P: null },
    nextRoundCardCap: { B: null, P: null },
    nextCostMods: { B: [], P: [] },
    roundCostAuras: { B: [], P: [] },
    nextCardCostsBaseHp: { B: false, P: false },
    nextCardHealBase: { B: 0, P: 0 },
    extraTurn: { B: false, P: false },
    reverseCombatRound: 0,
    portalTechUsedRound: { B: 0, P: 0 },
    nextUnitBuff: { B: [], P: [] },
    nextTrickDmgBonus: { B: 0, P: 0 },
    fireOrbPlayed: { B: 0, P: 0 },
    reactUnitAllowed: { B: { round: 0, count: 0 }, P: { round: 0, count: 0 } },
    winner: null,
    endReason: null,
    pending: null,
    stack: [],
    log: [],
    events: [],
    evNext: 1,
    entryOk: false,
    reactStarted: false,
    mull: { B: { used: 0, done: false }, P: { used: 0, done: false } },
    firstPass: null,
    strikes: { B: 0, P: 0 },
    noTimer: !!noTimer,
    isV4Preview: Boolean(isV4Preview),
    mullDeadline: noTimer ? 0 : now + Math.round(RULES.TIMER.MULLIGAN * 1000 * ts),
    timer: {
      kind: null,
      side: null,
      deadline: null,
      total: 0,
      rem: { main: { B: 0, P: 0 }, react: { B: 0, P: 0 } },
      cap: { main: 0, react: Math.round(RULES.TIMER.REACT_CAP[0] * 1000 * ts) },
    },
    players: {} as Record<Side, PlayerState>,
  };
  S.players.B = mkPlayer(S, nameB, deckB, startHpB);
  S.players.P = mkPlayer(S, nameP, deckP, startHpP);
  for (const s of ['B', 'P'] as Side[]) drawCards(S, s, RULES.START_HAND, true);
  S.first = rnd(S) < 0.5 ? 'B' : 'P';
  log(S, `Coin flip: ${S.players[S.first].name} goes first! Mulligan: swap up to ${RULES.MULLIGAN_SWAPS} cards, then press Ready.`);
  syncClock(S, now);
  return S;
}

function drawCardsList(
  S: GameState,
  side: Side,
  n: number,
  quiet = false,
  sor = false,
  opts: {
    fromBottom?: boolean;
    reveal?: boolean;
    deferOnDraw?: Task[];
    deferOnDrawEntries?: { entry: DeferredTriggerEntry; count: number }[];
  } = {}
): CardInstance[] {
  const P = S.players[side];
  const drawn: CardInstance[] = [];
  let blocked = false;
  for (let i = 0; i < n; i++) {
    if (!P.deck.length) break;
    if (P.hand.length >= RULES.MAX_HAND) {
      blocked = true;
      break;
    }
    const card = opts.fromBottom ? P.deck.shift()! : P.deck.pop()!;
    P.hand.push(card);
    drawn.push(card);
    if (!quiet) {
      // Only include card.key in public broadcast events when explicitly revealed (e.g. Trash collector pig).
      emit(S, {
        k: 'draw',
        side,
        uid: card.uid,
        ...(sor ? { sor: true } : {}),
        ...(opts.reveal ? { reveal: true, key: card.key } : {}),
      });
    }
  }
  if (!quiet) {
    if (drawn.length) {
      // Revealing/drawing cards from hidden deck makes the current play irreversible.
      S.playUndo = null;
      if (!S.drawnThisRound) S.drawnThisRound = { B: 0, P: 0 };
      S.drawnThisRound[side] += drawn.length;
      if (opts.reveal) {
        log(S, `${P.name} draws and reveals ${drawn.map((c) => activeCards(S)[c.key]?.name || c.key).join(', ')}.`);
      } else {
        log(S, `${P.name} draws ${drawn.length} card${drawn.length > 1 ? 's' : ''}.`);
      }
      // Decrement draw-based stun counters (e.g., Prisoner pig)
      for (const { u } of unitsOf(S, side)) {
        if (u.drawUnstunLeft && u.drawUnstunLeft > 0) {
          u.drawUnstunLeft = Math.max(0, u.drawUnstunLeft - drawn.length);
          if (u.drawUnstunLeft === 0) {
            log(S, `${NAME(u, S)} is no longer stunned!`);
          }
        }
      }
      // Trigger onDrawCard listeners (Tricksters, Rogue leader) once per card drawn.
      // Group simultaneous draws per listener so drawing 2 cards with 1 Rogue leader fires
      // both -1s simultaneously, while 2 distinct Rogue leaders trigger one after another.
      if (drawn.length > 0) {
        const entries = collectBoardTriggerEntries(S, 'onDrawCard', { onlySide: side });
        if (opts.deferOnDrawEntries) {
          for (const entry of entries) {
            opts.deferOnDrawEntries.push({ entry, count: drawn.length });
          }
        } else {
          const onDrawTasks: Task[] = [];
          const listeners = sortTriggerEntries(entries, S.reverseCombatRound === S.round);
          for (const listener of listeners) {
            const listenerFxGroup = ++fxGroupSeq;
            for (let k = 0; k < drawn.length; k++) {
              onDrawTasks.push({ ...listener, fxGroup: listenerFxGroup });
            }
          }
          if (onDrawTasks.length) {
            if (opts.deferOnDraw) opts.deferOnDraw.push(...onDrawTasks);
            else pushSeq(S, onDrawTasks);
          }
        }
      }
      traceEmit(S, {
        kind: 'draw',
        side,
        cardKeys: drawn.map((c) => c.key),
        sor,
        src: activeTraceTaskSrc,
      });
    }
    if (blocked) log(S, `${P.name}'s hand is full (${RULES.MAX_HAND}) - no card drawn.`);
  }
  return drawn;
}

function drawCards(S: GameState, side: Side, n: number, quiet = false, sor = false): number {
  return drawCardsList(S, side, n, quiet, sor).length;
}

// ---------------------------------------------------------------- board queries
const unitsOf = (S: GameState, side: Side) =>
  S.players[side].lanes.map((u, i) => (u ? { u, side, lane: i + 1 } : null)).filter(Boolean) as { u: UnitInstance; side: Side; lane: number }[];
const allUnits = (S: GameState) => [...unitsOf(S, 'B'), ...unitsOf(S, 'P')];
const hasSigil = (S: GameState, side: Side, key: string) => S.players[side].sigils.some((s) => s && s.key === key);
const hasUnitKey = (S: GameState, side: Side, key: string) => S.players[side].lanes.some((u) => u && unitEffKey(u) === key);

// Perspective lane helpers: Birds view 1->4 left-to-right; Pigs view 4->1 left-to-right
const leftmostLane = (side: Side) => (side === 'B' ? 1 : RULES.LANES);
const rightmostLane = (side: Side) => (side === 'B' ? RULES.LANES : 1);
const stepRight = (side: Side, lane: number) => (side === 'B' ? lane + 1 : lane - 1);
const stepLeft = (side: Side, lane: number) => (side === 'B' ? lane - 1 : lane + 1);
const leftToRightLanes = (side: Side) => (side === 'B' ? [1, 2, 3, 4] : [4, 3, 2, 1]);

function resolveTokenForSide(
  spec: keyof typeof TOKEN_SPECS,
  targetSide: Side,
  S?: { isV4Preview?: boolean } | null
): { key: string; overrideAtk?: number; overrideHp?: number } {
  const baseKey = TOKEN_SPECS[spec];
  const baseDef = activeCards(S)[baseKey];
  if (!baseDef || baseDef.side === targetSide) return { key: baseKey };
  const flippedKey =
    targetSide === 'P'
      ? baseKey.replace(/^bird_/, 'pig_')
      : baseKey.replace(/^pig_/, 'bird_');
  if (flippedKey !== baseKey && activeCards(S)[flippedKey]?.token && activeCards(S)[flippedKey].side === targetSide) {
    return { key: flippedKey };
  }
  return {
    key: targetSide === 'P' ? 'pig_1_1' : 'bird_1_1',
    overrideAtk: baseDef.atk ?? 1,
    overrideHp: baseDef.hp ?? 1,
  };
}

const CARD_KEY_FLIP: Record<string, Partial<Record<Side, string>>> = {
  egg_bomb: { P: 'dynamite' },
  dynamite: { B: 'egg_bomb' },
};

function flipCardKeyForSide(cardKey: string, side: Side): string {
  return CARD_KEY_FLIP[cardKey]?.[side] ?? cardKey;
}

function syncPeakEggs(S: GameState, side: Side) {
  if (!S.peakEggsThisRound) S.peakEggsThisRound = { B: S.maxEggs.B, P: S.maxEggs.P };
  const cur = Math.max(S.eggs[side], S.maxEggs[side]);
  if (cur > S.peakEggsThisRound[side]) S.peakEggsThisRound[side] = cur;
}

function roundPeakEggs(S: GameState, side: Side): number {
  return Math.max(S.peakEggsThisRound?.[side] ?? 0, S.maxEggs[side], S.eggs[side]);
}

function isSurgeCondMet(peakEggs: number, minResources: number): boolean {
  return peakEggs >= minResources;
}

function isScoutCondMet(priorPlayedFromHand: number): boolean {
  return priorPlayedFromHand === 0;
}

function isChainCondMet(priorPlayedFromHand: number, minCards: number): boolean {
  return priorPlayedFromHand >= Math.max(1, minCards);
}

function isAllyDestroyedRecent(S: GameState, side: Side): boolean {
  const dr = S.destroyedRound?.[side] ?? 0;
  return dr > 0 && dr >= S.round - 1;
}

function isOppBaseDmgLastRound(S: GameState, side: Side): boolean {
  const opp = other(side);
  return Boolean(S.baseDmgLastRound?.[opp] || (S.baseDmgRound?.[opp] === S.round - 1 && S.round > 1));
}

type HandCondView = Pick<
  PlayerView,
  | 'eggs'
  | 'maxEggs'
  | 'round'
  | 'peakEggsThisRound'
  | 'playedFromHandThisRound'
  | 'playedThisRound'
  | 'unspentLastRound'
  | 'allyDestroyedRecent'
  | 'allyDestroyedLastRound'
  | 'oppBaseDmgLastRound'
  | 'isV4Preview'
  | 'me'
>;

function isCondSelfCostModMet(
  view: HandCondView,
  kind: NonNullable<CardDef['selfCostMod']>['kind']
): boolean {
  switch (kind) {
    case 'allyDestroyedLastRound0':
      return Boolean(view.allyDestroyedLastRound);
    case 'noAllies0':
      return view.me.lanes.every((u) => !u);
    case 'min2Allies0':
      return view.me.lanes.filter(Boolean).length >= 2;
    case 'min8Hand1':
      return view.me.hand.length >= 8;
    case 'oppBaseDmgLastRound':
      return Boolean(view.oppBaseDmgLastRound);
    case 'ownBaseHpLe10':
      return view.me.hp <= 10;
    default:
      return false;
  }
}

function evalPrePlayCond(
  view: HandCondView,
  cond: ConditionKind,
  condVal: number | undefined,
  cardCost?: number
): boolean | null {
  const peak = Math.max(view.peakEggsThisRound ?? 0, view.maxEggs, view.eggs);
  const priorPlayed = view.playedFromHandThisRound ?? 0;
  switch (cond) {
    case 'surgePeak':
      return isSurgeCondMet(peak, condVal ?? 0);
    case 'scout':
      return isScoutCondMet(priorPlayed);
    case 'chain':
      return isChainCondMet(priorPlayed, condVal ?? 1);
    case 'minEggs':
      return view.maxEggs >= (condVal ?? 0);
    case 'hasSigil':
      return view.me.sigils.some(Boolean);
    case 'noOtherAllies':
      // Played from hand means the unit is not on the board yet, so all current allies are "other".
      return view.me.lanes.every((u) => !u);
    case 'hasOwnUnit':
      return view.me.lanes.some(Boolean);
    case 'allyMinAtk':
      return view.me.lanes.some((u) => !!u && u.atk >= (condVal ?? 0));
    case 'baseHpMax':
      return view.me.hp <= (condVal ?? 0);
    case 'deckMax':
      return view.me.deck <= (condVal ?? 0);
    case 'evenRound':
      return view.round > 0 && view.round % 2 === 0;
    case 'emptyHand':
      return view.me.hand.length === 1;
    case 'noEggsLeft':
      return cardCost != null ? view.eggs - cardCost === 0 : null;
    case 'notFirstCard':
      // S.playedThisRound increments when this card is played before evalCondition checks >= 2.
      return (view.playedThisRound ?? 0) >= 1;
    case 'unspentLastRound':
      return (view.unspentLastRound ?? 0) > 0;
    case 'allyDestroyedRecent':
      return Boolean(view.allyDestroyedRecent);
    // Post-placement, target-dependent, and from-hand self-damage checks are excluded from the hand fire aura.
    case 'leftmostLane':
    case 'rightmostLane':
    case 'noEnemyInLane':
    case 'enemyInLane':
    case 'sameLaneTrigger':
    case 'adjacentLaneTrigger':
    case 'playedUnitMaxAtk':
    case 'fromHand':
      return null;
  }
}

function isKeywordTaskSatisfied(
  view: HandCondView,
  task: TaskSpec,
  cardCost?: number
): boolean {
  if (task.cond) {
    return evalPrePlayCond(view, task.cond, task.condVal, cardCost) === true;
  }
  return true;
}

function hasSatisfiedCondInPlayTask(
  view: HandCondView,
  task: TaskSpec,
  cardCost?: number
): boolean {
  if (task.cond && evalPrePlayCond(view, task.cond, task.condVal, cardCost) === true) {
    return true;
  }
  if (task.destroyIfCond && evalPrePlayCond(view, task.destroyIfCond, task.destroyIfCondVal, cardCost) === true) {
    return true;
  }
  if (task.t === 'winIfEmptyDeck' && view.me.deck === 0) {
    return true;
  }
  if (task.then?.some((sub) => hasSatisfiedCondInPlayTask(view, sub, cardCost))) return true;
  if (task.elseTask && hasSatisfiedCondInPlayTask(view, task.elseTask, cardCost)) return true;
  if (task.choices?.some((c) => hasSatisfiedCondInPlayTask(view, c.task, cardCost))) return true;
  return false;
}

/**
 * Pure read-only UI check reusing the engine's condition rules for ALL pre-play conditional effects:
 * - Conditional deployment/cost modifiers (Witch, Ambush, Egg pigs, Old helmet pig, etc.)
 * - Scout, Chain, and Surge (including nested ifs) across Units, Sigils, and Tricks
 * - Conditional Play:/Trick effects (including destroyIfCond, winIfEmptyDeck, nested then/elseTask/choices, e.g. Pirate, Toy Slingshot)
 * Explicitly excludes Boost, unconditional Play:, ongoing conditional while-effects (condSelfAtk like Poppy),
 * linear scaling cost mods, and post-placement/from-hand checks (Pigtrooper, Snowtrooper, Scary Matilda).
 */
export function isHandCondPlayActive(
  view: HandCondView,
  cardKey: string,
  cardCost?: number
): boolean {
  const def = getActiveCard(cardKey, Boolean(view.isV4Preview));
  if (!def) return false;
  const peak = Math.max(view.peakEggsThisRound ?? 0, view.maxEggs, view.eggs);
  const priorPlayed = view.playedFromHandThisRound ?? 0;

  if (def.selfCostMod && isCondSelfCostModMet(view, def.selfCostMod.kind)) {
    return true;
  }
  if (def.surge && isSurgeCondMet(peak, def.surge.minResources) && isKeywordTaskSatisfied(view, def.surge.task, cardCost)) {
    return true;
  }
  if (def.scout && isScoutCondMet(priorPlayed) && isKeywordTaskSatisfied(view, def.scout, cardCost)) {
    return true;
  }
  const chainSpec = normalizeChainSpec(def.chain);
  if (chainSpec && isChainCondMet(priorPlayed, chainSpec.minCards) && isKeywordTaskSatisfied(view, chainSpec.task, cardCost)) {
    return true;
  }
  if (def.play && hasSatisfiedCondInPlayTask(view, def.play, cardCost)) {
    return true;
  }
  return false;
}

function getStartHp(P: PlayerState): number {
  return P.startHp ?? RULES.BASE_HP;
}

function healBaseCapped(S: GameState, side: Side, amount: number, srcLabel?: string): number {
  if (amount <= 0) return 0;
  const P = S.players[side];
  const cap = getStartHp(P);
  if (P.hp >= cap) return 0;
  const nextHp = Math.min(cap, P.hp + amount);
  const healed = nextHp - P.hp;
  if (healed > 0) {
    P.hp = nextHp;
    if (activeTraceListener && activeTraceTaskBuffer) {
      activeTraceTaskBuffer.baseHeals.push({
        side,
        amount,
        hpAfter: P.hp,
        capped: amount > healed,
      });
    }
    emit(S, { k: 'baseHeal', side, amount: healed, hp: P.hp });
    log(S, `${srcLabel ? `${srcLabel} heals` : 'Heals'} ${BASE_WORD[side]} by +${healed} Hp (${P.hp} total).`);
  }
  return healed;
}

const hasBubble = (u: UnitInstance): boolean => !!u.bubble;
const hasLifesteal = (u: UnitInstance, S: GameState): boolean =>
  !!u.lifesteal ||
  !!unitDef(u, S)?.lifesteal ||
  unitDef(u, S)?.lifestealBaseCap != null ||
  !!u.grantedTraits?.includes('lifesteal') ||
  !!u.tmpTraits?.includes('lifesteal');
const getUnitWard = (u: UnitInstance, S: GameState): WardSpec | null => u.ward ?? unitDef(u, S)?.ward ?? null;

const hasTrait = (u: UnitInstance, tr: TraitKind, S: GameState) => {
  if (tr === 'bubble') return hasBubble(u);
  if (tr === 'lifesteal') return hasLifesteal(u, S);
  if (tr === 'ward') return !!getUnitWard(u, S);
  return !!unitDef(u, S)[tr] || !!u.grantedTraits?.includes(tr) || !!u.tmpTraits?.includes(tr);
};
const isStunned = (S: GameState, u: UnitInstance) =>
  u.stunRound === S.round || (u.stunUntilRound != null && u.stunUntilRound >= S.round) || (u.drawUnstunLeft ?? 0) > 0;
function isHandCardLocked(S: GameState, side: Side, cardUid: number): boolean {
  return unitsOf(S, side).some((x) => x.u.lockedHandUid === cardUid);
}
const isGuard = (u: UnitInstance, S: GameState, side?: Side) => {
  if (hasTrait(u, 'guard', S)) return true;
  if (side) {
    return S.players[side].lanes.some((a) => a && a.uid !== u.uid && unitDef(a, S)?.grantOtherAlliesGuard);
  }
  return false;
};
const isRepel = (u: UnitInstance, S: GameState) => hasTrait(u, 'repel', S);

function evalCondition(
  S: GameState,
  side: Side,
  ctx: {
    lane?: number;
    uid?: number;
    targetSide?: Side;
    targetLane?: number;
    targetUid?: number;
    priorPlayedThisRound?: number;
  },
  cond: ConditionKind,
  condVal?: number
): boolean {
  const opp = other(side);
  switch (cond) {
    case 'noEnemyInLane':
      return !!ctx.lane && !S.players[opp].lanes[ctx.lane - 1];
    case 'enemyInLane':
      return !!ctx.lane && !!S.players[opp].lanes[ctx.lane - 1];
    case 'noOtherAllies':
      return unitsOf(S, side).filter((x) => x.u.uid !== ctx.uid).length === 0;
    case 'hasSigil':
      return S.players[side].sigils.some(Boolean);
    case 'minEggs':
      return S.maxEggs[side] >= (condVal ?? 0);
    case 'surgePeak':
      return isSurgeCondMet(roundPeakEggs(S, side), condVal ?? 0);
    case 'scout':
      return isScoutCondMet(ctx.priorPlayedThisRound ?? (S.playedFromHandThisRound?.[side] ?? 0));
    case 'chain':
      return isChainCondMet(ctx.priorPlayedThisRound ?? (S.playedFromHandThisRound?.[side] ?? 0), condVal ?? 1);
    case 'leftmostLane':
      return ctx.lane === leftmostLane(side);
    case 'rightmostLane':
      return ctx.lane === rightmostLane(side);
    case 'allyMinAtk':
      return unitsOf(S, side).some((x) => effAtk(S, side, x.u) >= (condVal ?? 0));
    case 'notFirstCard':
      return (S.playedThisRound?.[side] ?? 0) >= 2;
    case 'unspentLastRound':
      return (S.unspentLastRound?.[side] ?? 0) > 0;
    case 'emptyHand':
      return S.players[side].hand.length === 0;
    case 'noEggsLeft':
      return S.eggs[side] === 0;
    case 'allyDestroyedRecent':
      return isAllyDestroyedRecent(S, side);
    case 'fromHand': {
      const u = ctx.lane ? S.players[side].lanes[ctx.lane - 1] : null;
      return !!(u && u.uid === ctx.uid && u.playedFromHand);
    }
    case 'evenRound':
      return S.round > 0 && S.round % 2 === 0;
    case 'baseHpMax':
      return S.players[side].hp <= (condVal ?? 0);
    case 'deckMax':
      return S.players[side].deck.length <= (condVal ?? 0);
    case 'sameLaneTrigger': {
      const myLane = findUnitLane(S, side, ctx.uid, ctx.lane);
      return !!myLane && ctx.targetLane === myLane;
    }
    case 'adjacentLaneTrigger': {
      const myLane = findUnitLane(S, side, ctx.uid, ctx.lane);
      return !!myLane && ctx.targetLane != null && Math.abs(ctx.targetLane - myLane) === 1;
    }
    case 'playedUnitMaxAtk': {
      if (!ctx.targetSide || !ctx.targetLane) return false;
      const tu = S.players[ctx.targetSide].lanes[ctx.targetLane - 1];
      return !!(tu && effAtk(S, ctx.targetSide, tu) <= (condVal ?? 0));
    }
    case 'hasOwnUnit':
      return unitsOf(S, side).length > 0;
    default:
      return false;
  }
}

function extraCardDamage(S: GameState, side: Side, sourceUid?: number, trickBonus = 0): number {
  let bonus = trickBonus;
  for (const { u } of unitsOf(S, side)) {
    if (sourceUid != null && u.uid === sourceUid) continue;
    const b = unitDef(u, S)?.otherCardsDmgBonus;
    if (b) bonus += b;
  }
  return bonus;
}

function passiveBonus(
  S: GameState,
  side: Side,
  u: UnitInstance
): { atk: number; posAtk: number; negAtk: number; hp: number } {
  let posAtk = 0;
  let negAtk = 0;
  let hp = 0;
  const addPassiveAtk = (delta: number) => {
    if (delta > 0) posAtk += delta;
    else if (delta < 0) negAtk += -delta;
  };
  const opp = other(side);
  const myLanes = S.players[side].lanes;
  if (side === 'B' && hasSigil(S, 'B', 'energize')) addPassiveAtk(3);
  let ownCount = 0;
  let uIdx = -1;
  for (let i = 0; i < myLanes.length; i++) {
    const ally = myLanes[i];
    if (!ally) continue;
    ownCount++;
    if (ally.uid === u.uid) uIdx = i;
  }
  const lane = uIdx >= 0 ? uIdx + 1 : 0;
  let leftmostOwnLane = -1;

  for (const s of S.players[side].sigils) {
    if (!s) continue;
    const aura = activeCards(S)[s.key]?.passiveAura;
    if (aura) {
      if (aura.atk) addPassiveAtk(aura.atk);
      if (aura.hp) hp += aura.hp;
    }
    const ca = activeCards(S)[s.key]?.condAura;
    if (ca) {
      if (ca.kind === 'leftmostOwn') {
        if (leftmostOwnLane < 0) {
          leftmostOwnLane = leftToRightLanes(side).find((l) => !!myLanes[l - 1]) ?? 0;
        }
        if (lane > 0 && lane === leftmostOwnLane) {
          if (ca.atk) addPassiveAtk(ca.atk);
          if (ca.hp) hp += ca.hp;
        }
      } else if (ca.kind === 'max2OwnUnits' && ownCount <= 2) {
        if (ca.atk) addPassiveAtk(ca.atk);
        if (ca.hp) hp += ca.hp;
      }
    }
  }
  // Enemy passive debuff auras from sigils (e.g., Weaken: Birds have -2 Atk)
  for (const s of S.players[opp].sigils) {
    if (!s) continue;
    const ea = activeCards(S)[s.key]?.enemyPassiveAura;
    if (ea) {
      if (ea.atk) addPassiveAtk(ea.atk);
      if (ea.hp) hp += ea.hp;
    }
  }
  for (let allyIdx = 0; allyIdx < myLanes.length; allyIdx++) {
    const ally = myLanes[allyIdx];
    if (!ally) continue;
    const isToRight = side === 'B' ? uIdx > allyIdx : uIdx < allyIdx;
    if (unitEffKey(ally) === 'samba_bird' && uIdx >= 0 && isToRight) {
      addPassiveAtk(2);
    }
    const aura = unitDef(ally, S)?.passiveAura;
    if (!aura) continue;
    if (aura.includeSelf === false && ally.uid === u.uid) continue;
    if (aura.atk) addPassiveAtk(aura.atk);
    if (aura.hp) hp += aura.hp;
  }
  // Self dynamic auras (e.g., Robo-Tilda: +1 Atk per card drawn this round)
  const selfDef = unitDef(u, S);
  const selfCondAura = selfDef?.condAura;
  if (selfCondAura?.kind === 'perDrawnThisRound') {
    const drawn = S.drawnThisRound?.[side] ?? 0;
    if (selfCondAura.atk) addPassiveAtk(selfCondAura.atk * drawn);
    if (selfCondAura.hp) hp += selfCondAura.hp * drawn;
  }
  // Self conditional Atk passives (Samantha, Willow, Poppy, Muscle pig, Crocodile pigs, Window washer pig)
  const condAtk = selfDef?.condSelfAtk;
  if (condAtk && lane > 0 && evalCondition(S, side, { lane, uid: u.uid }, condAtk.cond)) {
    addPassiveAtk(condAtk.atk);
  }
  // Opposing-lane Atk debuff aura (Bat pig)
  if (lane > 0) {
    const oppUnit = S.players[opp].lanes[lane - 1];
    const laneAura = oppUnit ? unitDef(oppUnit, S)?.laneEnemyAtkAura : undefined;
    if (laneAura) addPassiveAtk(laneAura);
  }
  return { atk: posAtk - negAtk, posAtk, negAtk, hp };
}

function activeEffectsOf(S: GameState, side: Side, lane: number, u: UnitInstance): ActiveEffect[] {
  const out: ActiveEffect[] = [];
  const opp = other(side);
  if (u.effects && u.effects.length) {
    for (const ef of u.effects) out.push({ ...ef });
  }
  // Dynamic passive auras from sigils
  if (side === 'B' && hasSigil(S, 'B', 'energize')) {
    out.push({ source: activeCards(S).energize?.name || 'Energize', text: '+3 Atk' });
  }
  if (side === 'B' && hasSigil(S, 'B', 'sharp_beaks') && !u.cantMultiTarget) {
    out.push({ source: activeCards(S).sharp_beaks?.name || 'Sharp beaks', text: 'Piercing' });
  }
  const ownUnits = unitsOf(S, side);
  const leftmostOwnLane = leftToRightLanes(side).find((l) => !!S.players[side].lanes[l - 1]) ?? 0;
  for (const s of S.players[side].sigils) {
    if (!s) continue;
    const aura = activeCards(S)[s.key]?.passiveAura;
    if (aura && (aura.atk || aura.hp)) {
      out.push({ source: activeCards(S)[s.key].name, text: formatStatEffect(aura.atk, aura.hp) });
    }
    const ca = activeCards(S)[s.key]?.condAura;
    if (ca) {
      if (ca.kind === 'leftmostOwn' && lane === leftmostOwnLane) {
        out.push({ source: activeCards(S)[s.key].name, text: formatStatEffect(ca.atk, ca.hp) });
      } else if (ca.kind === 'max2OwnUnits' && ownUnits.length <= 2) {
        out.push({ source: activeCards(S)[s.key].name, text: formatStatEffect(ca.atk, ca.hp) });
      }
    }
  }
  for (const s of S.players[opp].sigils) {
    if (!s) continue;
    const ea = activeCards(S)[s.key]?.enemyPassiveAura;
    if (ea && (ea.atk || ea.hp)) {
      out.push({ source: activeCards(S)[s.key].name, text: formatStatEffect(ea.atk, ea.hp) });
    }
  }
  // Dynamic passive auras from allied units
  const uIdx = lane - 1;
  S.players[side].lanes.forEach((ally, allyIdx) => {
    if (!ally) return;
    const allyEff = unitEffKey(ally);
    const allyDef = unitDef(ally, S);
    const isToRight = side === 'B' ? uIdx > allyIdx : uIdx < allyIdx;
    if (allyEff === 'samba_bird' && isToRight) {
      out.push({ source: NAME(ally, S), text: '+2 Atk' });
    }
    if (allyEff === 'altruistic_matilda' && ally.uid !== u.uid) {
      out.push({ source: NAME(ally, S), text: 'Shielded' });
    }
    if (allyEff === 'chemist_pig' && Math.abs(allyIdx - uIdx) === 1 && !u.cantMultiTarget) {
      out.push({ source: NAME(ally, S), text: 'Piercing' });
    }
    if (allyDef?.grantOtherAlliesGuard && ally.uid !== u.uid) {
      out.push({ source: NAME(ally, S), text: 'Guard' });
    }
    const aura = allyDef?.passiveAura;
    if (aura && (aura.atk || aura.hp)) {
      if (aura.includeSelf === false && ally.uid === u.uid) return;
      out.push({ source: NAME(ally, S), text: formatStatEffect(aura.atk, aura.hp) });
    }
  });
  const selfDef = unitDef(u, S);
  const selfCondAura = selfDef?.condAura;
  if (selfCondAura?.kind === 'perDrawnThisRound' && (S.drawnThisRound?.[side] ?? 0) > 0) {
    const n = (S.drawnThisRound?.[side] ?? 0) * (selfCondAura.atk ?? 1);
    out.push({ source: NAME(u, S), text: formatStatEffect(n, 0, 'this round'), temporary: true });
  }
  const condAtk = selfDef?.condSelfAtk;
  if (condAtk && evalCondition(S, side, { lane, uid: u.uid }, condAtk.cond)) {
    out.push({ source: NAME(u, S), text: formatStatEffect(condAtk.atk, 0) });
  }
  const oppUnit = S.players[opp].lanes[uIdx];
  const oppLaneAura = oppUnit ? unitDef(oppUnit, S)?.laneEnemyAtkAura : undefined;
  if (oppUnit && oppLaneAura) {
    out.push({ source: NAME(oppUnit, S), text: formatStatEffect(oppLaneAura, 0) });
  }
  if (u.protectedByUid && S.players[side].lanes.some((a) => a && a.uid === u.protectedByUid)) {
    out.push({ source: NAME(u, S), text: "Can't take damage" });
  }
  if (u.dmgImmuneRound === S.round || (side === 'P' && hasSigil(S, 'P', 'super_glue'))) {
    out.push({ source: 'Protected', text: "Can't take damage this round", temporary: true });
  }
  if (u.stolenFrom) {
    out.push({ source: 'Controlled', text: 'Returns at end of round', temporary: true });
  }
  if (u.nextRoundHpBuff && u.nextRoundHpBuff > 0) {
    out.push({ source: 'Poached eggs', text: `+${u.nextRoundHpBuff} Hp next round` });
  }
  if (u.rallySelfDmg && u.rallySelfDmg > 0) {
    out.push({ source: 'Rally', text: `Deal -${u.rallySelfDmg} Hp to this` });
  }
  if (u.reviveOnce) {
    out.push({ source: 'Second life', text: 'Finale: summon this without this ability' });
  }
  if (u.cantMultiTarget && !(u.effects || []).some((e) => /can't attack multiple targets/i.test(e.text))) {
    out.push({ source: 'Restriction', text: "This can't attack multiple targets" });
  }
  if (isStunned(S, u)) {
    out.push({
      source: 'Stunned',
      text: u.drawUnstunLeft && u.drawUnstunLeft > 0 ? `Draw ${u.drawUnstunLeft} more to unstun` : "Can't attack this round",
      temporary: !(u.drawUnstunLeft && u.drawUnstunLeft > 0),
    });
  }
  return out;
}

function ensureAtkModsInit(u: UnitInstance) {
  if (!u.atkMods) {
    const baseA = u.baseAtk != null ? u.baseAtk : u.atk;
    u.baseAtk = baseA;
    u.atkMods = [];
    if (u.tmpAtk) {
      const amt = u.tmpAtk < 0 ? -Math.min(Math.max(0, baseA), -u.tmpAtk) : u.tmpAtk;
      if (amt !== 0) {
        u.atkMods.push({ kind: 'add', amount: amt, expiresEndOfRound: true });
      }
    }
  } else if (u.atkMods.length === 0 && u.baseAtk !== u.atk) {
    u.baseAtk = u.atk;
  }
}

export function evalLayer1Atk(
  u: { baseAtk?: number; atk: number; atkMods?: AtkMod[] },
  posPassive: number,
  skipTemp = false
): number {
  let val = u.baseAtk != null ? u.baseAtk : u.atk;
  const mods = u.atkMods;
  if (!mods || !mods.length) return val;
  for (const mod of mods) {
    if (skipTemp && mod.expiresEndOfRound) continue;
    if (mod.kind === 'add') {
      val = Math.max(-posPassive, val + mod.amount);
    } else if (mod.kind === 'set') {
      val = Math.max(0, mod.amount);
    } else if (mod.kind === 'double') {
      val = Math.max(-posPassive, 2 * val + posPassive);
    }
  }
  return val;
}

function syncCachedAtk(u: UnitInstance) {
  const perm = evalLayer1Atk(u, 0, true);
  const all = evalLayer1Atk(u, 0, false);
  u.atk = Math.max(0, perm);
  u.tmpAtk = all - perm;
}

function unitHasAtk(u: UnitInstance, S?: { isV4Preview?: boolean } | null): boolean {
  return Boolean(u.hasAtk || activeCards(S)[u.key]?.atk != null);
}

function setBaseAtkReset(u: UnitInstance, newBaseAtk: number, markHasAtk = true) {
  u.baseAtk = newBaseAtk;
  u.atkMods = [];
  u.atk = newBaseAtk;
  u.tmpAtk = 0;
  if (markHasAtk) u.hasAtk = true;
}

function applyAtkMod(S: GameState, side: Side, u: UnitInstance, mod: AtkMod) {
  ensureAtkModsInit(u);
  const pb = passiveBonus(S, side, u);
  const posPassive = pb.posAtk;
  if (mod.kind === 'add') {
    if (mod.amount === 0) return;
    let amount = mod.amount;
    if (amount > 0) {
      u.hasAtk = true;
    } else if (amount < 0) {
      const curPosTotal = Math.max(0, evalLayer1Atk(u, posPassive) + posPassive);
      if (curPosTotal > 0) u.hasAtk = true;
      amount = -Math.min(curPosTotal, -amount);
    }
    u.atkMods!.push({
      kind: 'add',
      amount,
      ...(mod.expiresEndOfRound ? { expiresEndOfRound: true } : {}),
    });
  } else if (mod.kind === 'set') {
    u.hasAtk = true;
    u.atkMods!.push({
      kind: 'set',
      amount: Math.max(0, mod.amount),
      ...(mod.expiresEndOfRound ? { expiresEndOfRound: true } : {}),
    });
  } else if (mod.kind === 'double') {
    if (evalLayer1Atk(u, posPassive) + posPassive > 0) u.hasAtk = true;
    u.atkMods!.push({
      kind: 'double',
      amount: 0,
      ...(mod.expiresEndOfRound ? { expiresEndOfRound: true } : {}),
    });
  }
  syncCachedAtk(u);
}

function effAtk(S: GameState, side: Side, u: UnitInstance): number {
  const effK = unitEffKey(u);
  if (effK === 'dahila' || effK === 'dahlia' || effK === 'giant_muscle_pig') {
    return Math.max(0, effHp(S, side, u));
  }
  ensureAtkModsInit(u);
  const pb = passiveBonus(S, side, u);
  const raw = Math.max(0, evalLayer1Atk(u, pb.posAtk) + pb.posAtk - pb.negAtk);
  const ud = unitDef(u, S);
  let res = ud?.cantGainAtk
    ? Math.min(u.copiedKey ? (u.baseAtk ?? u.atk) : (ud.atk ?? 0), raw)
    : raw;
  if (ud?.maxAtkCap != null) {
    res = Math.min(ud.maxAtkCap, res);
  }
  if (res > 0) u.hasAtk = true;
  return res;
}
export function effHp(S: GameState, side: Side, u: UnitInstance): number {
  const pb = passiveBonus(S, side, u);
  return u.hp + (u.tmpHp || 0) + pb.hp;
}
function isShielded(S: GameState, side: Side, u: UnitInstance): boolean {
  return hasTrait(u, 'shielded', S) || hasUnitKey(S, side, 'altruistic_matilda');
}
function isPiercing(S: GameState, side: Side, lane: number, u: UnitInstance): boolean {
  if (u.cantMultiTarget) return false;
  if (hasTrait(u, 'piercing', S) || u.pierce) return true;
  if (side === 'B' && hasSigil(S, 'B', 'sharp_beaks')) return true;
  for (const dl of [lane - 1, lane + 1]) {
    const n = S.players[side].lanes[dl - 1];
    if (dl >= 1 && dl <= RULES.LANES && n && unitEffKey(n) === 'chemist_pig') return true;
  }
  return false;
}
function isLaneRepelled(S: GameState, enteringSide: Side, lane: number): boolean {
  const opp = other(enteringSide);
  const e = S.players[opp].lanes[lane - 1];
  return !!(e && isRepel(e, S) && e.playedRound === S.round);
}
function filterRepelLanes(S: GameState, enteringSide: Side, lanes: number[]): number[] {
  if (lanes.length <= 1) return lanes;
  const nonRepelled = lanes.filter((l) => !isLaneRepelled(S, enteringSide, l));
  return nonRepelled.length ? nonRepelled : lanes;
}
function openLanes(S: GameState, side: Side): number[] {
  const open: number[] = [];
  for (let l = 1; l <= RULES.LANES; l++) if (!S.players[side].lanes[l - 1]) open.push(l);
  return open;
}
function isLaneBlockedByEnemyPlay(S: GameState, enteringSide: Side, lane: number, unitAtk: number): boolean {
  const opp = other(enteringSide);
  const e = S.players[opp].lanes[lane - 1];
  const maxBlk = e ? unitDef(e, S)?.blockEnemyPlayMaxAtk : undefined;
  return maxBlk != null && unitAtk <= maxBlk;
}
function canEnterSpecificLane(
  S: GameState,
  enteringSide: Side,
  lane: number,
  opts: { isPlay?: boolean; unitAtk?: number } = {}
): boolean {
  if (lane < 1 || lane > RULES.LANES) return false;
  if (S.players[enteringSide].lanes[lane - 1]) return false;
  if (opts.isPlay && opts.unitAtk != null && isLaneBlockedByEnemyPlay(S, enteringSide, lane, opts.unitAtk)) {
    return false;
  }
  if (!isLaneRepelled(S, enteringSide, lane)) return true;
  // Repel blocks entry into this lane unless no other legal lanes are available
  return !openLanes(S, enteringSide).some(
    (l) => l !== lane && !(opts.isPlay && opts.unitAtk != null && isLaneBlockedByEnemyPlay(S, enteringSide, l, opts.unitAtk))
  );
}
function legalLanes(S: GameState, side: Side, cardKey?: string, overrideAtk?: number): number[] {
  const open = openLanes(S, side);
  const opp = other(side);
  const unitAtk =
    overrideAtk != null ? overrideAtk : cardKey && activeCards(S)[cardKey]?.type === 'unit' ? (activeCards(S)[cardKey].atk ?? 0) : undefined;
  let allowed = open;
  // Filter lanes blocked by enemy lane-play restrictions (Scary Terence, Helipig)
  if (unitAtk != null) {
    allowed = allowed.filter((l) => !isLaneBlockedByEnemyPlay(S, side, l, unitAtk));
  }
  // Repel: on the round a unit with Repel is played, enemy units cannot enter that lane
  // unless no other lanes are available.
  allowed = filterRepelLanes(S, side, allowed);
  // Tusken Raider: can only be played in your left-most open lane
  if (cardKey && activeCards(S)[cardKey]?.leftmostOpenOnly) {
    const leftFirst = leftToRightLanes(side).find((l) => allowed.includes(l));
    return leftFirst != null ? [leftFirst] : [];
  }
  const guarded = allowed.filter((l) => {
    const e = S.players[opp].lanes[l - 1];
    return e && isGuard(e, S, opp);
  });
  return guarded.length ? guarded : allowed;
}
function hasPlayCost(d: (typeof CARDS)[string] | undefined): boolean {
  return !!(d && (d.playCostDiscard || d.playCostOwnDmg || d.playCostDestroyOwn || d.playCostCopyOwn));
}
function canPlayUnitAfterVacatingLane(S: GameState, side: Side, laneToVacate: number, cardKey: string): boolean {
  const cardAtk = activeCards(S)[cardKey]?.atk ?? 0;
  const oppU = S.players[other(side)].lanes[laneToVacate - 1];
  const maxBlk = oppU ? unitDef(oppU, S)?.blockEnemyPlayMaxAtk : undefined;
  return !(maxBlk != null && cardAtk <= maxBlk);
}
function willPlayCostDmgOpenLegalLane(
  S: GameState,
  side: Side,
  lane: number,
  amount: number,
  cardKey: string,
  noRedirect = false
): boolean {
  const u = S.players[side].lanes[lane - 1];
  if (!u || amount <= 0) return false;
  const ud = unitDef(u, S);
  if (side === 'P' && hasSigil(S, 'P', 'super_glue')) return false;
  if (u.dmgImmuneRound === S.round) return false;
  if (ud?.dmgImmuneOddRound && S.round % 2 === 1) return false;
  if (u.protectedByUid && S.players[side].lanes.some((a) => a && a.uid === u.protectedByUid)) return false;
  if (ud?.combatOnlyDmg || u.combatOnlyDmg) return false;
  if (hasBubble(u)) return false;
  let dmg = amount;
  if (isShielded(S, side, u)) dmg = Math.max(0, dmg - 1);
  const flatRed = (ud?.flatDmgReduce ?? 0) + (u.flatDmgReduce ?? 0);
  if (flatRed > 0) dmg = Math.max(0, dmg - flatRed);
  const cap = u.dmgCap ?? ud?.dmgCap;
  if (cap != null && dmg > cap) dmg = cap;
  if ((ud?.ignoreFirstDmg || u.ignoreFirstDmg) && !u.ignoreFirstDmgUsed && dmg > 0) dmg = 0;
  const before = Math.max(effHp(S, side, u), 0);
  const allyFloor = ud?.floorHpWhileOtherAlly;
  if (allyFloor != null && unitsOf(S, side).some((x) => x.u.uid !== u.uid)) {
    dmg = Math.min(dmg, Math.max(0, before - allyFloor));
  }
  if (dmg < before || dmg <= 0) return false;
  if (!noRedirect) {
    const savior = unitsOf(S, side)
      .filter((x) => x.u.uid !== u.uid && unitDef(x.u, S)?.redirectAllyLethal)
      .sort((a, b) => a.lane - b.lane || enterOrder(a.u) - enterOrder(b.u))[0];
    if (savior) {
      return willPlayCostDmgOpenLegalLane(S, side, savior.lane, amount, cardKey, true);
    }
  }
  return canPlayUnitAfterVacatingLane(S, side, lane, cardKey);
}
export function costOf(
  S: GameState,
  side: Side,
  card: { key: string; uid?: number; setCost?: number; costDelta?: number; roundCostDelta?: { round: number; delta: number } }
): number {
  const d = activeCards(S)[card.key];
  const opp = other(side);
  const P = S.players[side];
  let c = card.setCost != null ? card.setCost : d.cost;
  if (d.costPerCreature) c -= allUnits(S).length;

  // Self dynamic cost modifiers
  if (d.selfCostMod) {
    switch (d.selfCostMod.kind) {
      case 'allyDestroyedLastRound0':
        if (S.destroyedLastRound?.[side]) c = 0;
        break;
      case 'perDiscardUnit':
        c -= P.discard.filter((x) => activeCards(S)[x.key]?.type === 'unit').length;
        break;
      case 'perPlayedThisRound':
        c -= S.playedThisRound?.[side] ?? 0;
        break;
      case 'perOtherHand': {
        const otherInHand = P.hand.filter((x) => card.uid == null || x.uid !== card.uid).length;
        c -= otherInHand;
        break;
      }
      case 'noAllies0':
        if (unitsOf(S, side).length === 0) c = 0;
        break;
      case 'min2Allies0':
        if (unitsOf(S, side).length >= 2) c = 0;
        break;
      case 'min8Hand1':
        if (P.hand.length >= 8) c = 1;
        break;
      case 'oppBaseDmgLastRound':
        if (isOppBaseDmgLastRound(S, side)) c -= d.selfCostMod.amount ?? 2;
        break;
      case 'ownBaseHpLe10':
        if (P.hp <= 10) c -= d.selfCostMod.amount ?? 3;
        break;
      case 'perDiscardTrick':
        c -= P.discard.filter((x) => activeCards(S)[x.key]?.type === 'trick').length;
        break;
      case 'perLostBaseHp':
        c -= Math.max(0, RULES.BASE_HP - P.hp);
        break;
    }
  }

  if (card.costDelta) c += card.costDelta;
  if (card.roundCostDelta && card.roundCostDelta.round === S.round) c += card.roundCostDelta.delta;

  // Board cost auras (units + sigils on both sides)
  const applyAura = (aura: NonNullable<typeof d.costAura>, ownerSide: Side) => {
    const isOwn = ownerSide === side;
    switch (aura.scope) {
      case 'ownUnit':
        if (isOwn && d.type === 'unit') {
          const next = c + (aura.delta ?? 0);
          c = aura.minCost != null ? (c >= aura.minCost ? Math.max(aura.minCost, next) : next) : next;
        }
        break;
      case 'ownCard':
        if (isOwn) c += aura.delta ?? 0;
        break;
      case 'ownTrick':
        if (isOwn && d.type === 'trick') {
          const next = c + (aura.delta ?? 0);
          c = aura.minCost != null ? (c >= aura.minCost ? Math.max(aura.minCost, next) : next) : next;
        }
        break;
      case 'allTrick':
        if (d.type === 'trick') c += aura.delta ?? 0;
        break;
      case 'ownUnitSet1':
        if (isOwn && d.type === 'unit') c = 1;
        break;
      case 'firstOwnUnit0':
        if (isOwn && d.type === 'unit' && (S.unitsPlayedThisRound?.[side] ?? 0) === 0) c = 0;
        break;
      case 'ownCost1To0':
        if (isOwn && c === 1) c = 0;
        break;
      case 'allCostLe1To2':
        if (c <= 1) c = 2;
        break;
    }
  };

  // Apply additive / set auras first, then floor/override auras (Ruby, Will, Tatooine, Piglantis)
  const allAuras: { aura: NonNullable<typeof d.costAura>; ownerSide: Side }[] = [];
  for (const s of ['B', 'P'] as Side[]) {
    for (const { u } of unitsOf(S, s)) {
      const a = unitDef(u, S)?.costAura;
      if (a) allAuras.push({ aura: a, ownerSide: s });
    }
    for (const sig of S.players[s].sigils) {
      if (!sig) continue;
      const a = activeCards(S)[sig.key]?.costAura;
      if (a) allAuras.push({ aura: a, ownerSide: s });
    }
  }
  for (const item of allAuras) {
    if (!LATE_COST_SCOPES.has(item.aura.scope)) applyAura(item.aura, item.ownerSide);
  }
  // Round cost auras (e.g., King Pig as Bludgeon)
  for (const ra of S.roundCostAuras?.[side] || []) {
    if (ra.target === 'any' || ra.target === d.type) {
      const next = c + ra.delta;
      c = ra.minCost != null ? (c >= ra.minCost ? Math.max(ra.minCost, next) : next) : next;
    }
  }
  // Next-card one-shot cost mods (Medic Red, Scouting Blues, Hammer, Burping pig, Pig Starscream)
  for (const nm of S.nextCostMods?.[side] || []) {
    if (nm.roundOnly && nm.round !== S.round) continue;
    if (nm.target === 'any' || nm.target === d.type) {
      const next = c + nm.delta;
      c = nm.minCost != null ? (c >= nm.minCost ? Math.max(nm.minCost, next) : next) : next;
    }
  }
  // Late override auras (Piglantis -> 1, Ruby 1->0, Will <=1->2, Tatooine first bird -> 0)
  for (const item of allAuras) {
    if (LATE_COST_SCOPES.has(item.aura.scope)) applyAura(item.aura, item.ownerSide);
  }

  return Math.max(0, c);
}

function spendSigilCharge(S: GameState, side: Side, slotIdx: number) {
  const P = S.players[side];
  const s = P.sigils[slotIdx];
  if (!s || s.sigilType !== 'charge' || typeof s.cd !== 'number') return;
  s.cd--;
  emit(S, { k: 'sigilCd', side, slot: slotIdx, key: s.key, uid: s.uid, cd: Math.max(0, s.cd) });
  if (s.cd <= 0) {
    const beforeSigSnap = captureBoardSnap(S);
    const beforeSigEvId = S.evNext;
    P.discard.push({ uid: s.uid, key: s.key });
    P.sigils[slotIdx] = null;
    if (activeTraceListener && activeTraceTaskBuffer) {
      activeTraceTaskBuffer.sigilDestroys.push({ side, key: s.key, expired: false });
    }
    emit(S, { k: 'sigilDestroy', side, slot: slotIdx, key: s.key });
    emitBoardDelta(S, beforeSigSnap, beforeSigEvId, false);
    log(S, `${activeCards(S)[s.key].name} runs out of charges.`);
    if (activeCards(S)[s.key]?.death) {
      pushSeq(S, [
        {
          ...activeCards(S)[s.key].death!,
          side,
          uid: s.uid,
          markedUid: s.markedUid,
          storedUnit: s.storedUnit,
          src: activeCards(S)[s.key].name,
          sourceCardKey: s.key,
          sourceType: 'sigil',
          traceHook: 'finale',
        },
      ]);
    }
  }
}

function completeQuestSigil(S: GameState, side: Side, slotIdx: number, rewardTasks: Task[]) {
  const P = S.players[side];
  const s = P.sigils[slotIdx];
  if (!s) return;
  P.discard.push({ uid: s.uid, key: s.key });
  P.sigils[slotIdx] = null;
  log(S, `${activeCards(S)[s.key].name} Quest complete!`);
  if (rewardTasks.length) pushSeq(S, rewardTasks);
}

function countCostMaskBits(mask: number): number {
  let n = 0;
  for (let i = 0; i < 9; i++) {
    if (mask & (1 << i)) n++;
  }
  return n;
}

function noteDamageForQuests(S: GameState, dmg: number) {
  if (dmg <= 0) return;
  const P = S.players.B;
  P.sigils.forEach((s, idx) => {
    if (!s || s.key !== 'destruct_o_meter') return;
    s.progress = (s.progress || 0) + dmg;
    const completed = s.progress >= 8;
    emit(S, {
      k: 'questProgress',
      side: 'B',
      slot: idx,
      key: s.key,
      progress: Math.min(8, s.progress),
      goal: 8,
      completed,
    });
    if (completed) {
      completeQuestSigil(S, 'B', idx, [{ t: 'draw', side: 'B', n: 2 }]);
    }
  });
}

function recordQuestOnCardPlay(
  S: GameState,
  side: Side,
  cardUid: number,
  cardType: 'unit' | 'trick' | 'sigil',
  spentCost: number,
  opts: { onlyCostQuests?: boolean } = {}
) {
  const P = S.players[side];
  if (side === 'B') {
    P.sigils.forEach((s, sIdx) => {
      if (!s || s.uid === cardUid) return;
      if (!opts.onlyCostQuests && s.key === 'speed_dating') {
        s.progress = (s.progress || 0) + 1;
        const completed = s.progress >= 4;
        emit(S, {
          k: 'questProgress',
          side: 'B',
          slot: sIdx,
          key: s.key,
          progress: Math.min(4, s.progress),
          goal: 4,
          completed,
        });
        if (completed) {
          completeQuestSigil(S, 'B', sIdx, [{ t: 'buffAllPigs', side: 'B', atk: 2, hp: 1, src: 'Speed dating' }]);
        }
      } else if (s.key === 'egg_of_wonders' && cardType === 'trick' && spentCost > 0) {
        s.progress = (s.progress || 0) + spentCost;
        const completed = s.progress >= 4;
        emit(S, {
          k: 'questProgress',
          side: 'B',
          slot: sIdx,
          key: s.key,
          progress: Math.min(4, s.progress),
          goal: 4,
          completed,
        });
        if (completed) {
          completeQuestSigil(S, 'B', sIdx, [{ t: 'token', spec: 'bird_4_5', side: 'B', src: activeCards(S)[s.key].name }]);
        }
      } else if (s.key === 'the_cellar_of_dynamite' && spentCost >= 1 && spentCost <= 9) {
        const bit = 1 << (spentCost - 1);
        const prevMask = s.progressMask || 0;
        if ((prevMask & bit) === 0) {
          s.progressMask = prevMask | bit;
          const doneCount = countCostMaskBits(s.progressMask);
          s.progress = doneCount;
          const completed = s.progressMask === 0b111111111;
          emit(S, {
            k: 'questProgress',
            side: 'B',
            slot: sIdx,
            key: s.key,
            progress: doneCount,
            goal: 9,
            costPlayed: spentCost,
            completed,
          });
          if (completed) {
            P.discard.push({ uid: s.uid, key: s.key });
            P.sigils[sIdx] = null;
            S.winner = 'B';
            S.phase = 'over';
            S.pending = null;
            S.stack = [];
            if (activeTraceListener) activeWinCause = 'quest';
            log(S, 'The Cellar of Dynamite Quest complete — Birds win the game!');
          }
        }
      }
    });
  } else {
    P.sigils.forEach((s, sIdx) => {
      if (!s || s.uid === cardUid) return;
      if (s.key === 'the_pork_star' && spentCost >= 7) {
        s.progress = (s.progress || 0) + 1;
        const completed = s.progress >= 3;
        emit(S, {
          k: 'questProgress',
          side: 'P',
          slot: sIdx,
          key: s.key,
          progress: Math.min(3, s.progress),
          goal: 3,
          completed,
        });
        if (completed) {
          P.discard.push({ uid: s.uid, key: s.key });
          P.sigils[sIdx] = null;
          S.winner = 'P';
          S.phase = 'over';
          S.pending = null;
          S.stack = [];
          if (activeTraceListener) activeWinCause = 'quest';
          log(S, 'The Pork Star Quest complete — Pigs win the game!');
        }
      }
    });
  }
}

// ---------------------------------------------------------------- damage & death
interface DamageOpts {
  isCombat?: boolean;
  floorHp?: number;
  attackerSide?: Side;
  attackerUid?: number;
  attackerLane?: number;
  sourceSide?: Side;
  sourceLifesteal?: boolean;
  sourceName?: string;
  fromEnemyTrick?: boolean;
  isAttack?: boolean;
  piercing?: boolean;
  noRedirect?: boolean;
  noToothswinger?: boolean;
}

function applyLifestealBase(
  S: GameState,
  side: Side,
  uid: number | undefined,
  dmg: number,
  opts?: { sourceLifesteal?: boolean; sourceName?: string }
) {
  if (dmg <= 0) return;
  const att = uid != null ? S.players[side].lanes.find((x) => x && x.uid === uid) : undefined;
  const hasLs = (att ? hasLifesteal(att, S) : false) || !!opts?.sourceLifesteal;
  if (!hasLs) return;
  healBaseCapped(S, side, dmg, att ? NAME(att, S) : opts?.sourceName || 'Lifesteal');
}

function isUnitTrickImmune(S: GameState, targetSide: Side, u: UnitInstance, casterSide: Side, fromTrick?: boolean): boolean {
  return !!(fromTrick && targetSide !== casterSide && unitDef(u, S)?.trickImmune);
}

function isBaseTrickImmune(S: GameState, targetSide: Side, casterSide: Side, fromTrick?: boolean): boolean {
  return !!(fromTrick && targetSide !== casterSide && unitsOf(S, targetSide).some((x) => unitDef(x.u, S)?.baseTrickImmune));
}

function damageUnit(
  S: GameState,
  side: Side,
  lane: number,
  amount: number,
  srcLabel?: string,
  opts?: DamageOpts
): { dealt: number; excess: number; killed: boolean } {
  const u = S.players[side].lanes[lane - 1];
  if (!u) return { dealt: 0, excess: 0, killed: false };
  const emitZeroHit = (extraEv?: Partial<GameEvent>) => {
    emit(S, {
      k: 'hit',
      side,
      lane,
      uid: u.uid,
      amount: 0,
      ...(opts?.piercing ? { piercing: true } : {}),
      ...(opts?.isAttack ? { isAttack: true } : {}),
      ...extraEv,
    });
  };
  // Pipeline Stage 1: incoming damage must be >= 1 (0-damage events do NOT pop Bubble)
  if (amount <= 0) {
    emitZeroHit();
    return { dealt: 0, excess: 0, killed: false };
  }
  const ud = unitDef(u, S);
  if (opts?.fromEnemyTrick && ud?.trickImmune) {
    log(S, `${NAME(u, S)} is unaffected by enemy tricks.`);
    emitZeroHit();
    return { dealt: 0, excess: 0, killed: false };
  }
  if (side === 'P' && hasSigil(S, 'P', 'super_glue')) {
    log(S, `${NAME(u, S)} cannot take damage (Super glue).`);
    emitZeroHit();
    return { dealt: 0, excess: 0, killed: false };
  }
  if (u.dmgImmuneRound === S.round) {
    log(S, `${NAME(u, S)} cannot take damage this round.`);
    emitZeroHit();
    return { dealt: 0, excess: 0, killed: false };
  }
  if (ud?.dmgImmuneOddRound && S.round % 2 === 1) {
    log(S, `${NAME(u, S)} cannot take damage on odd-numbered rounds.`);
    emitZeroHit();
    return { dealt: 0, excess: 0, killed: false };
  }
  if (u.protectedByUid && S.players[side].lanes.some((a) => a && a.uid === u.protectedByUid)) {
    log(S, `${NAME(u, S)} cannot take damage while its protector is alive.`);
    emitZeroHit();
    return { dealt: 0, excess: 0, killed: false };
  }
  if ((ud?.combatOnlyDmg || u.combatOnlyDmg) && !opts?.isCombat) {
    log(S, `${NAME(u, S)} can only take damage from attacks.`);
    emitZeroHit();
    return { dealt: 0, excess: 0, killed: false };
  }
  // Pipeline Stage 2: Bubble pops and negates damage to 0 BEFORE Shielded/modifiers and suppresses all damage triggers
  if (hasBubble(u)) {
    u.bubble = false;
    log(S, `${NAME(u, S)}'s Bubble pops and negates ${amount} damage${srcLabel ? ' from ' + srcLabel : ''}!`);
    emitZeroHit({ bubblePop: true });
    return { dealt: 0, excess: 0, killed: false };
  }
  // Pipeline Stage 3: Damage Modifiers & Reductions (Shielded, flat reductions, caps), floored at 0
  let dmg = amount;
  const wasShielded = isShielded(S, side, u);
  if (wasShielded) dmg = Math.max(0, dmg - 1);
  const flatRed = (ud?.flatDmgReduce ?? 0) + (u.flatDmgReduce ?? 0);
  if (flatRed > 0) dmg = Math.max(0, dmg - flatRed);
  const cap = u.dmgCap ?? ud?.dmgCap;
  if (cap != null && dmg > cap) dmg = cap;
  if ((ud?.ignoreFirstDmg || u.ignoreFirstDmg) && !u.ignoreFirstDmgUsed && dmg > 0) {
    u.ignoreFirstDmgUsed = true;
    log(S, `${NAME(u, S)} ignores the damage!`);
    dmg = 0;
  }
  const before = Math.max(effHp(S, side, u), 0);
  let effectiveFloor = opts?.floorHp;
  const allyFloor = ud?.floorHpWhileOtherAlly;
  if (allyFloor != null && unitsOf(S, side).some((x) => x.u.uid !== u.uid)) {
    effectiveFloor = effectiveFloor != null ? Math.max(effectiveFloor, allyFloor) : allyFloor;
  }
  if (effectiveFloor != null) {
    const maxAllowed = Math.max(0, before - effectiveFloor);
    dmg = Math.min(dmg, maxAllowed);
  }
  // Super Bomb: when a different bird takes lethal damage, this takes that damage instead
  if (!opts?.noRedirect && dmg >= before && dmg > 0) {
    const savior = unitsOf(S, side)
      .filter((x) => x.u.uid !== u.uid && unitDef(x.u, S)?.redirectAllyLethal)
      .sort((a, b) => a.lane - b.lane || enterOrder(a.u) - enterOrder(b.u))[0];
    if (savior) {
      log(S, `${NAME(savior.u, S)} intercepts lethal damage meant for ${NAME(u, S)}!`);
      return damageUnit(S, side, savior.lane, amount, srcLabel, { ...opts, noRedirect: true });
    }
  }

  // Pipeline Stage 4: Apply Final Damage and fire damage-based triggers using this final number
  u.hp -= dmg;
  const excess = Math.max(0, dmg - before);
  const survived = effHp(S, side, u) > 0;
  log(S, `${NAME(u, S)} (${SIDE_WORD[side]}, lane ${lane}) takes ${dmg}${srcLabel ? ' from ' + srcLabel : ''}.`);
  emit(S, {
    k: 'hit',
    side,
    lane,
    uid: u.uid,
    amount: dmg,
    ...(wasShielded ? { shielded: true } : {}),
    ...(opts?.piercing ? { piercing: true } : {}),
    ...(opts?.isAttack ? { isAttack: true } : {}),
  });
  if (side === 'P' && dmg > 0) noteDamageForQuests(S, dmg);

  // Reactive damage triggers
  if (dmg > 0) {
    u.damageCount = (u.damageCount || 0) + 1;
    const uSeq = enterOrder(u);
    const reactEntries: DeferredTriggerEntry[] = [];
    // Black ninja: after taking damage 3 times, destroy it
    if (ud.destroyAfterHits && u.damageCount >= ud.destroyAfterHits && survived) {
      reactEntries.push({
        kind: 'unit',
        lane,
        seq: uSeq,
        task: { t: 'destroyTarget', scope: 'self', side, lane, uid: u.uid, src: NAME(u, S), sourceType: 'unit' },
      });
    }
    if (ud.onTakeDamage) {
      const task: Task = { ...ud.onTakeDamage, side, lane, uid: u.uid, src: NAME(u, S), sourceType: 'unit' };
      if (!survived && task.t === 'bonusAttack' && canUnitAttack(S, side, u)) {
        const plan = makeAttack(S, side, lane, u, S.players[other(side)].lanes[lane - 1]);
        plan.sourceLifesteal = !!u.lifesteal;
        task.deadAttackPlan = plan;
      }
      reactEntries.push({ kind: 'unit', lane, seq: uSeq, task });
    }
    if (survived && ud.onTakeDamageSurvive) {
      reactEntries.push({
        kind: 'unit',
        lane,
        seq: uSeq,
        task: { ...ud.onTakeDamageSurvive, side, lane, uid: u.uid, src: NAME(u, S), sourceType: 'unit' },
      });
    }
    // Board-wide ally damage listeners (Berserker, Luiz)
    reactEntries.push(
      ...collectBoardTriggerEntries(S, 'onAnyAllyDamage', {
        onlySide: side,
        targetSide: side,
        targetLane: lane,
        targetUid: u.uid,
      })
    );
    if (survived) {
      reactEntries.push(
        ...collectBoardTriggerEntries(S, 'onAnyAllyDamageSurvive', {
          onlySide: side,
          targetSide: side,
          targetLane: lane,
          targetUid: u.uid,
        })
      );
    }
    const dealerSide = opts?.attackerSide ?? opts?.sourceSide;
    // Jabba the Hog: when you damage an enemy unit, reduce its Atk by dmg
    if (dealerSide && dealerSide !== side) {
      reactEntries.push(
        ...collectBoardTriggerEntries(S, 'onAnyEnemyUnitDamaged', {
          onlySide: dealerSide,
          targetSide: side,
          targetLane: lane,
          targetUid: u.uid,
          dmgDealt: dmg,
        })
      );
    }
    const runLifesteal = () => {
      if (opts?.attackerSide && (opts.attackerUid != null || opts.sourceLifesteal)) {
        applyLifestealBase(S, opts.attackerSide, opts.attackerUid, dmg, {
          sourceLifesteal: opts.sourceLifesteal,
          sourceName: opts.sourceName || srcLabel,
        });
      } else if (opts?.sourceLifesteal && opts.sourceSide) {
        applyLifestealBase(S, opts.sourceSide, undefined, dmg, {
          sourceLifesteal: true,
          sourceName: opts.sourceName || srcLabel,
        });
      }
    };
    if (activePostDamage) activePostDamage.push(runLifesteal);
    else runLifesteal();
    if (opts?.attackerSide && opts.attackerUid != null) {
      const att = S.players[opts.attackerSide].lanes.find((x) => x && x.uid === opts.attackerUid);
      if (att) {
        const attLane = S.players[opts.attackerSide].lanes.findIndex((x) => x && x.uid === att.uid) + 1;
        const attSeq = enterOrder(att);
        const ad = unitDef(att, S);
        if (ad.onDealDamage) {
          reactEntries.push({
            kind: 'unit',
            lane: attLane,
            seq: attSeq,
            task: { ...ad.onDealDamage, side: opts.attackerSide, lane: attLane, uid: att.uid, src: NAME(att, S), sourceType: 'unit' },
          });
        }
        if (opts.attackerSide !== side && ad.onDamageEnemyUnit) {
          reactEntries.push({
            kind: 'unit',
            lane: attLane,
            seq: attSeq,
            task: {
              ...ad.onDamageEnemyUnit,
              side: opts.attackerSide,
              lane: attLane,
              uid: att.uid,
              src: NAME(att, S),
              sourceType: 'unit',
              targetSide: side,
              targetLane: lane,
              targetUid: u.uid,
            },
          });
        }
        // Porcula / Dark shaman: when THIS destroys an enemy unit
        if (!survived && opts.attackerSide !== side && ad.onSelfDestroyEnemy) {
          reactEntries.push({
            kind: 'unit',
            lane: attLane,
            seq: attSeq,
            task: {
              ...ad.onSelfDestroyEnemy,
              side: opts.attackerSide,
              lane: attLane,
              uid: att.uid,
              src: NAME(att, S),
              sourceType: 'unit',
            },
          });
        }
        // Terence as Heatwave: when this destroys a pig and survives, bonus attack
        if (!survived && opts.attackerSide !== side && effHp(S, opts.attackerSide, att) > 0 && ad.onSelfDestroyEnemySurvive) {
          reactEntries.push({
            kind: 'unit',
            lane: attLane,
            seq: attSeq,
            task: {
              ...ad.onSelfDestroyEnemySurvive,
              side: opts.attackerSide,
              lane: attLane,
              uid: att.uid,
              src: NAME(att, S),
              sourceType: 'unit',
            },
          });
        }
      }
    }
    // The Toothswinger: when Pig deals excess damage to a bird, it goes to the Nest (separate trigger/fxGroup)
    if (excess > 0 && side === 'B' && dealerSide === 'P' && !opts?.noToothswinger && hasSigil(S, 'P', 'the_toothswinger')) {
      const fireToothswinger = () =>
        withNewFxGroup(() => {
          damageBase(S, 'B', excess, 'The Toothswinger (excess)', { sourceSide: 'P' });
        });
      if (activePostDamage) activePostDamage.push(fireToothswinger);
      else fireToothswinger();
    }
    recordOrPushEntries(S, reactEntries);
  }
  return { dealt: dmg, excess, killed: !survived };
}

function collectOnAttackBaseTasks(S: GameState, side: Side, opts?: DamageOpts): Task[] {
  if (!opts?.isAttack || !opts.attackerSide || opts.attackerUid == null || S.players[side].hp <= 0) return [];
  const att = S.players[opts.attackerSide].lanes.find((x) => x && x.uid === opts.attackerUid);
  if (!att) return [];
  const ad = unitDef(att, S);
  if (!ad?.onAttackBase) return [];
  const attLane = S.players[opts.attackerSide].lanes.findIndex((x) => x && x.uid === att.uid) + 1;
  return [{ ...ad.onAttackBase, side: opts.attackerSide, lane: attLane, uid: att.uid, src: NAME(att, S) }];
}

function damageBase(S: GameState, side: Side, amount: number, srcLabel?: string, opts?: DamageOpts): { dealt: number } {
  const emitZeroBaseHit = () => {
    emit(S, {
      k: 'basehit',
      side,
      amount: 0,
      ...(opts?.piercing ? { piercing: true } : {}),
      ...(opts?.isAttack ? { isAttack: true } : {}),
    });
  };
  if (amount <= 0) {
    emitZeroBaseHit();
    return { dealt: 0 };
  }
  if (opts?.fromEnemyTrick && unitsOf(S, side).some((x) => unitDef(x.u, S)?.baseTrickImmune)) {
    log(S, `${BASE_WORD[side]} is unaffected by enemy tricks.`);
    emitZeroBaseHit();
    return { dealt: 0 };
  }
  if (side === 'P' && hasSigil(S, 'P', 'guard_pigs')) {
    log(S, `Guard pigs prevents ${amount} damage to the Castle.`);
    if (activeTraceListener && activeTraceTaskBuffer) {
      activeTraceTaskBuffer.baseHits.push({
        side,
        amount: 0,
        prevHp: S.players[side].hp,
        hpAfter: S.players[side].hp,
        piercing: !!opts?.piercing,
        blocked: true,
      });
    }
    emitZeroBaseHit();
    const atkTasks = collectOnAttackBaseTasks(S, side, opts);
    if (atkTasks.length) pushSeq(S, atkTasks);
    return { dealt: 0 };
  }
  // Knight: when the Nest takes damage, this takes that damage instead
  if (!opts?.noRedirect) {
    const protector = unitsOf(S, side)
      .filter((x) => unitDef(x.u, S)?.redirectOwnBaseDmg)
      .sort((a, b) => a.lane - b.lane || enterOrder(a.u) - enterOrder(b.u))[0];
    if (protector) {
      log(S, `${NAME(protector.u, S)} takes ${amount} damage instead of the ${BASE_WORD[side]}!`);
      const res = damageUnit(S, side, protector.lane, amount, srcLabel, { ...opts, noRedirect: true, piercing: false });
      return { dealt: res.dealt };
    }
  }
  if (side === 'B') {
    const auraIdx = S.players.B.sigils.findIndex((s) => s && s.key === 'aura_of_fortitude');
    if (auraIdx >= 0) {
      log(S, `Aura of Fortitude ignores ${amount} damage to the Nest.`);
      if (activeTraceListener && activeTraceTaskBuffer) {
        activeTraceTaskBuffer.baseHits.push({
          side,
          amount: 0,
          prevHp: S.players[side].hp,
          hpAfter: S.players[side].hp,
          piercing: !!opts?.piercing,
          blocked: true,
        });
      }
      emitZeroBaseHit();
      const spendAura = () => {
        const curIdx = S.players.B.sigils.findIndex((s) => s && s.key === 'aura_of_fortitude');
        if (curIdx >= 0) spendSigilCharge(S, 'B', curIdx);
      };
      if (activePostDamage) activePostDamage.push(spendAura);
      else spendAura();
      const atkTasks = collectOnAttackBaseTasks(S, side, opts);
      if (atkTasks.length) pushSeq(S, atkTasks);
      return { dealt: 0 };
    }
  }
  let dmg = amount;
  // Jewel: when the Castle takes damage, it takes 1 extra damage
  for (const { u } of unitsOf(S, other(side))) {
    const extra = unitDef(u, S)?.baseDmgExtra;
    if (extra && dmg > 0) dmg += extra;
  }
  const wasBaseShielded =
    hasUnitKey(S, side, 'altruistic_matilda') || S.baseShieldRound?.[side] === S.round;
  if (hasUnitKey(S, side, 'altruistic_matilda')) dmg = Math.max(0, dmg - 1);
  if (S.baseShieldRound?.[side] === S.round) dmg = Math.max(0, dmg - 1);
  // Emblem of Resilience: Castle takes 1 less damage per each pig on the board
  if (side === 'P') {
    const resCount = S.players.P.sigils.filter((s) => s && s.key === 'emblem_of_resilience').length;
    if (resCount > 0) dmg = Math.max(0, dmg - resCount * unitsOf(S, 'P').length);
  }
  // Base damage cap (e.g., Professor pig: Castle can't take more than 1 damage at a time)
  for (const { u } of unitsOf(S, side)) {
    const bcap = unitDef(u, S)?.baseDmgCap;
    if (bcap != null && dmg > bcap) dmg = bcap;
  }
  const P = S.players[side];
  const prevHp = P.hp;
  P.hp = Math.max(0, P.hp - dmg);
  if (activeTraceListener && activeTraceTaskBuffer) {
    activeTraceTaskBuffer.baseHits.push({
      side,
      amount: dmg,
      prevHp,
      hpAfter: P.hp,
      piercing: !!opts?.piercing,
      shielded: wasBaseShielded,
      blocked: dmg === 0 && amount > 0 && !wasBaseShielded,
    });
  }
  log(S, `${BASE_WORD[side]} takes ${dmg}${srcLabel ? ' from ' + srcLabel : ''} (${P.hp} left).`);
  emit(S, {
    k: 'basehit',
    side,
    amount: dmg,
    ...(wasBaseShielded ? { shielded: true } : {}),
    ...(P.hp <= 0 && dmg > 0 ? { lethal: true } : {}),
    ...(opts?.piercing ? { piercing: true } : {}),
    ...(opts?.isAttack ? { isAttack: true } : {}),
  });
  if (dmg > 0) {
    if (!S.baseDmgRound) S.baseDmgRound = { B: 0, P: 0 };
    S.baseDmgRound[side] = S.round;
    if (side === 'P') noteDamageForQuests(S, dmg);
  }

  if (S.players[side].hp > 0) {
    const reactEntries: DeferredTriggerEntry[] = [];
    if (dmg > 0) {
      // Bad hair Chuck: when the Nest takes damage, give this +2 Atk
      reactEntries.push(...collectBoardTriggerEntries(S, 'onOwnBaseDamage', { onlySide: side }));
      if (opts?.attackerSide && (opts.attackerUid != null || opts.sourceLifesteal)) {
        applyLifestealBase(S, opts.attackerSide, opts.attackerUid, dmg, {
          sourceLifesteal: opts.sourceLifesteal,
          sourceName: opts.sourceName || srcLabel,
        });
      } else if (opts?.sourceLifesteal && opts.sourceSide) {
        applyLifestealBase(S, opts.sourceSide, undefined, dmg, {
          sourceLifesteal: true,
          sourceName: opts.sourceName || srcLabel,
        });
      }
      if (opts?.attackerSide && opts.attackerUid != null) {
        const att = S.players[opts.attackerSide].lanes.find((x) => x && x.uid === opts.attackerUid);
        if (att) {
          const attLane = S.players[opts.attackerSide].lanes.findIndex((x) => x && x.uid === att.uid) + 1;
          const ad = unitDef(att, S);
          if (ad.onDealDamage) {
            reactEntries.push({
              kind: 'unit',
              lane: attLane,
              seq: enterOrder(att),
              task: { ...ad.onDealDamage, side: opts.attackerSide, lane: attLane, uid: att.uid, src: NAME(att, S), sourceType: 'unit' },
            });
          }
        }
      }
    }
    // Fire onAttackBase even if Shielded Nest / damage reduction brought attack damage to 0
    for (const atkTask of collectOnAttackBaseTasks(S, side, opts)) {
      const att = atkTask.side && atkTask.uid != null ? S.players[atkTask.side].lanes.find((x) => x && x.uid === atkTask.uid) : null;
      reactEntries.push({
        kind: 'unit',
        lane: atkTask.lane ?? 99,
        seq: att ? enterOrder(att) : 0,
        task: { ...atkTask, sourceType: 'unit' },
      });
    }
    recordOrPushEntries(S, reactEntries);
  }
  return { dealt: dmg };
}

const enterOrder = (x: { enteredSeq?: number; uid: number }) => x.enteredSeq ?? x.uid;

let activeTriggerBatch: DeferredTriggerEntry[] | null = null;
let activePostDamage: (() => void)[] | null = null;
function collectDeferredTriggers<T>(S: GameState, fn: () => T): { result: T; entries: DeferredTriggerEntry[] } {
  if (S.deferPlayCostTriggers || activeTriggerBatch) {
    return { result: fn(), entries: [] };
  }
  const entries: DeferredTriggerEntry[] = [];
  const postDmg: (() => void)[] = [];
  activeTriggerBatch = entries;
  activePostDamage = postDmg;
  let result: T;
  try {
    result = fn();
    activePostDamage = null;
    for (const cb of postDmg) cb();
  } finally {
    activePostDamage = null;
    activeTriggerBatch = null;
  }
  return { result, entries };
}

function recordOrPushEntries(S: GameState, entries: DeferredTriggerEntry[]) {
  if (!entries.length) return;
  if (S.deferPlayCostTriggers) {
    S.deferPlayCostTriggers.push(...entries);
  } else if (activeTriggerBatch) {
    activeTriggerBatch.push(...entries);
  } else {
    pushSeq(S, sortTriggerEntries(entries, S.reverseCombatRound === S.round));
  }
}

function sortTriggerEntries(entries: DeferredTriggerEntry[], reverseLanes = false): Task[] {
  const units = entries
    .filter((e) => e.kind === 'unit')
    .sort((a, b) => (reverseLanes ? b.lane - a.lane : a.lane - b.lane) || a.seq - b.seq);
  const sigils = entries.filter((e) => e.kind === 'sigil').sort((a, b) => a.seq - b.seq);
  return [...units, ...sigils].flatMap((e) => (e.pairedAfter ? [e.task, e.pairedAfter] : [e.task]));
}

function collectBoardTriggerEntries(
  S: GameState,
  hook:
    | 'sor'
    | 'beforeCombat'
    | 'onPlayCard'
    | 'onPlayCardFromHand'
    | 'onPlayTrick'
    | 'onAllyPlayed'
    | 'onEnemyPlayed'
    | 'onDrawCard'
    | 'onDestroyEnemy'
    | 'onAllyDestroyed'
    | 'onOtherAllyDestroyed'
    | 'onOwnBaseDamage'
    | 'onAnyAllyDamage'
    | 'onAnyAllyDamageSurvive'
    | 'onAnyEnemyUnitDamaged'
    | 'onAllyAttack'
    | 'onAllyAttackUnit'
    | 'onEnemyAttackUnit'
    | 'onEnemyPass'
    | 'onAllyMove'
    | 'onStunEnemy',
  opts: {
    onlySide?: Side;
    excludeUid?: number;
    targetSide?: Side;
    targetLane?: number;
    targetUid?: number;
    key?: string;
    token?: boolean;
    dmgDealt?: number;
  } = {}
): DeferredTriggerEntry[] {
  const out: DeferredTriggerEntry[] = [];
  const sides: Side[] = opts.onlySide ? [opts.onlySide] : ['B', 'P'];
  const extraCtx: Partial<Task> = {
    ...(opts.targetSide ? { targetSide: opts.targetSide } : {}),
    ...(opts.targetLane ? { targetLane: opts.targetLane } : {}),
    ...(opts.targetUid != null ? { targetUid: opts.targetUid } : {}),
    ...(opts.key ? { key: opts.key } : {}),
    ...(opts.token != null ? { token: opts.token } : {}),
    ...(opts.dmgDealt != null ? { dmgDealt: opts.dmgDealt } : {}),
  };
  for (const side of sides) {
    S.players[side].lanes.forEach((u, i) => {
      if (!u || u.uid === opts.excludeUid) return;
      const spec = unitDef(u, S)[hook];
      if (spec) {
        out.push({
          kind: 'unit',
          lane: i + 1,
          seq: enterOrder(u),
          task: {
            ...spec,
            side,
            lane: i + 1,
            uid: u.uid,
            src: NAME(u, S),
            sourceCardKey: u.copiedKey || u.key,
            sourceType: 'unit',
            ...(hook === 'sor' ? { traceHook: 'rally' as const } : hook === 'beforeCombat' ? { traceHook: 'beforeCombat' as const } : {}),
            ...extraCtx,
          },
        });
      }
    });
    S.players[side].sigils.forEach((s) => {
      if (!s || s.uid === opts.excludeUid) return;
      const spec = activeCards(S)[s.key][hook];
      if (spec) {
        out.push({
          kind: 'sigil',
          lane: 99,
          seq: enterOrder(s),
          task: {
            ...spec,
            side,
            uid: s.uid,
            src: activeCards(S)[s.key].name,
            sourceCardKey: s.key,
            sourceType: 'sigil',
            ...(hook === 'sor' ? { traceHook: 'rally' as const } : hook === 'beforeCombat' ? { traceHook: 'beforeCombat' as const } : {}),
            ...extraCtx,
          },
        });
      }
    });
  }
  return out;
}

/** Collect board-wide triggered abilities in official Rule 3 priority order:
 *  1) Birds/Pigs by combat lane order (1..4), tiebreak by enteredSeq (who entered first)
 *  2) Sigils across both players by enteredSeq (who entered first) */
function collectBoardTriggers(
  S: GameState,
  hook: Parameters<typeof collectBoardTriggerEntries>[1],
  opts: Parameters<typeof collectBoardTriggerEntries>[2] = {}
): Task[] {
  return sortTriggerEntries(collectBoardTriggerEntries(S, hook, opts), S.reverseCombatRound === S.round);
}

function applyStunToUnit(S: GameState, side: Side, lane: number, stunNextRound = false, srcLabel?: string): boolean {
  const u = S.players[side].lanes[lane - 1];
  if (!u) return false;
  const baseRound = stunNextRound ? S.round + 1 : S.round;
  u.stunRound = baseRound;
  const doubled = unitsOf(S, other(side)).some((x) => unitDef(x.u, S)?.doubleStunDuration);
  if (doubled) {
    u.stunUntilRound = Math.max(u.stunUntilRound ?? 0, baseRound + 1);
  }
  log(
    S,
    `${NAME(u, S)} (${SIDE_WORD[side]}, lane ${lane}) is stunned${doubled ? ' for 2 rounds' : stunNextRound ? ' next round' : ''}${srcLabel ? ` by ${srcLabel}` : ''}.`
  );
  emit(S, { k: 'stun', side, lane, key: u.key, uid: u.uid });
  // Trigger onStunEnemy on opposing side (e.g., Frost savage)
  const stunListeners = collectBoardTriggers(S, 'onStunEnemy', {
    onlySide: other(side),
    targetSide: side,
    targetLane: lane,
    targetUid: u.uid,
  });
  if (stunListeners.length) pushSeq(S, stunListeners);
  return true;
}

function destroyUnitsBatch(
  S: GameState,
  targets: { side: Side; lane: number }[],
  opts: { noFinale?: boolean; byEffect?: boolean } = {}
) {
  const dying: { side: Side; lane: number; u: UnitInstance; seq: number; snapAtk: number; snapLifesteal: boolean }[] = [];
  for (const { side, lane } of targets) {
    const u = S.players[side].lanes[lane - 1];
    if (u) dying.push({ side, lane, u, seq: enterOrder(u), snapAtk: effAtk(S, side, u), snapLifesteal: hasLifesteal(u, S) });
  }
  if (!dying.length) return;
  // Advanced Rules B.2: birds/pigs trigger in combat lane order (1..4 or 4..1 if reversed); same-lane tie goes to whichever entered first
  const revLanes = S.reverseCombatRound === S.round;
  dying.sort((a, b) => (revLanes ? b.lane - a.lane : a.lane - b.lane) || a.seq - b.seq);

  const triggerEntries: DeferredTriggerEntry[] = [];
  const actuallyDestroyed: { side: Side; lane: number; u: UnitInstance }[] = [];
  const hasChemSpill = !opts.noFinale && (hasSigil(S, 'B', 'chemical_spill') || hasSigil(S, 'P', 'chemical_spill'));
  const beforeDestroySnap = captureBoardSnap(S);
  const beforeDestroyEvId = S.evNext;

  for (const { side, lane, u, seq: uSeq, snapAtk, snapLifesteal } of dying) {
    const P = S.players[side];
    const origOwner: Side = u.stolenFrom ?? side;
    const origP = S.players[origOwner];
    const d = unitDef(u, S);
    // Striped bird ("Finale: recall this instead"): intercept before discard if original owner's hand has room
    if (!opts.noFinale && d.death?.t === 'recallSelfInstead' && !u.token && origP.hand.length < RULES.MAX_HAND) {
      P.lanes[lane - 1] = null;
      const origKey = originalCardKey(u);
      origP.hand.push({ ...toOriginalCard(u), noPlayRound: S.round });
      log(S, `${NAME(u, S)} returns to ${origP.name}'s hand instead of being destroyed.`);
      emit(S, { k: 'recall', side, lane, key: origKey, uid: u.uid, origOwner });
      continue;
    }
    // Bunny pig ("Finale: put this at the bottom of your deck instead")
    if (!opts.noFinale && d.death?.t === 'bottomDeckInstead' && !u.token) {
      P.lanes[lane - 1] = null;
      const origKey = originalCardKey(u);
      origP.deck.unshift(toOriginalCard(u));
      log(S, `${NAME(u, S)} goes to the bottom of ${origP.name}'s deck instead of being destroyed.`);
      emit(S, { k: 'recall', side, lane, key: origKey, uid: u.uid, origOwner, vanished: true });
      continue;
    }
    P.lanes[lane - 1] = null;
    const isHotDogReviving =
      !opts.noFinale &&
      d.death?.t === 'hotDogVendorRevive' &&
      Math.floor((u.halfBaseHp ?? (u.copiedKey ? u.hp : (d.hp ?? 8))) / 2) > 0;
    const deferDiscardAfterFinale = !u.token && !S.deferPlayCostTriggers && !opts.noFinale && !!d.death && !isHotDogReviving;
    if (!u.token && !isHotDogReviving && !deferDiscardAfterFinale) {
      pushDiscard(origP, u);
    }
    if (!S.destroyedRound) S.destroyedRound = { B: 0, P: 0 };
    S.destroyedRound[side] = S.round;
    actuallyDestroyed.push({ side, lane, u });
    log(S, `${NAME(u, S)} (${SIDE_WORD[side]}, lane ${lane}) is destroyed.`);
    emit(S, { k: 'destroy', side, lane, key: originalCardKey(u), ...(opts.byEffect ? { byEffect: true } : {}) });
    if (!opts.noFinale) {
      if (d.death && d.death.t !== 'recallSelfInstead' && d.death.t !== 'bottomDeckInstead') {
        if (d.death.t === 'hotDogVendorRevive') {
          const prevAtk = u.halfBaseAtk ?? (u.copiedKey ? u.atk : (d.atk ?? 8));
          const prevHp = u.halfBaseHp ?? (u.copiedKey ? u.hp : (d.hp ?? 8));
          const nextAtk = Math.floor(prevAtk / 2);
          const nextHp = Math.floor(prevHp / 2);
          if (nextHp > 0) {
            triggerEntries.push({
              kind: 'unit',
              lane,
              seq: uSeq,
              task: {
                t: 'hotDogVendorRevive',
                side,
                lane,
                uid: u.uid,
                key: u.key,
                origKey: originalCardKey(u),
                targetSide: origOwner,
                token: u.token,
                overrideAtk: nextAtk,
                overrideHp: nextHp,
                src: NAME(u, S),
                sourceType: 'unit',
                traceHook: 'finale',
              },
            });
          }
        } else {
          triggerEntries.push({
            kind: 'unit',
            lane,
            seq: uSeq,
            task: {
              ...d.death,
              side,
              lane,
              uid: u.uid,
              src: NAME(u, S),
              sourceCardKey: u.copiedKey || u.key,
              sourceType: 'unit',
              selfAtk: snapAtk,
              sourceLifesteal: snapLifesteal,
              traceHook: 'finale',
              ...(u.storedCard
                ? { key: u.storedCard.key, targetUid: u.storedCard.uid, targetSide: u.storedCard.ownerSide }
                : {}),
              ...(u.linkedHandCardUid != null ? { linkedHandCardUid: u.linkedHandCardUid } : {}),
            },
            ...(deferDiscardAfterFinale
              ? {
                  pairedAfter: {
                    t: 'commitDiscard',
                    side: origOwner,
                    uid: u.uid,
                    key: originalCardKey(u),
                  },
                }
              : {}),
          });
        }
      }
      if (u.reviveOnce) {
        triggerEntries.push({
          kind: 'unit',
          lane,
          seq: uSeq,
          task: { t: 'reviveUnitNoAbility', side, lane, key: u.key, src: 'Second life', sourceType: 'unit' },
        });
      }
      if (hasChemSpill) {
        const chemSig = (['B', 'P'] as Side[])
          .flatMap((cs) => S.players[cs].sigils.filter((s): s is SigilInstance => !!s && s.key === 'chemical_spill'))
          .sort((a, b) => enterOrder(a) - enterOrder(b))[0];
        triggerEntries.push({
          kind: 'sigil',
          lane: 99,
          seq: chemSig ? enterOrder(chemSig) : uSeq,
          task: { t: 'dealDamage', scope: 'allUnits', amount: 1, side, lane, uid: u.uid, src: 'Chemical spill', sourceType: 'sigil' },
        });
      }
    }
  }
  emitBoardDelta(S, beforeDestroySnap, beforeDestroyEvId, false);

  // Trigger onDestroyEnemy (Dark shaman, Porcula, Thunder Chuck, Soldier pig),
  // onAllyDestroyed (Fake Chuck, Vengeful crest, Scrap machine), and onOtherAllyDestroyed (Chieftain, Cap'tn)
  for (const { side, lane, u } of actuallyDestroyed) {
    triggerEntries.push(
      ...collectBoardTriggerEntries(S, 'onDestroyEnemy', { onlySide: other(side) }),
      ...collectBoardTriggerEntries(S, 'onAllyDestroyed', {
        onlySide: side,
        excludeUid: u.uid,
        targetSide: side,
        targetLane: lane,
        targetUid: u.uid,
        key: u.key,
        token: u.token,
      }),
      ...collectBoardTriggerEntries(S, 'onOtherAllyDestroyed', {
        onlySide: side,
        excludeUid: u.uid,
        targetSide: side,
        targetLane: lane,
        targetUid: u.uid,
        key: u.key,
        token: u.token,
      })
    );
  }

  // B.3.2b: sigils trigger AFTER all birds/pigs, in the order they entered the board
  const activeSigils: { side: Side; s: SigilInstance; seq: number }[] = [];
  for (const side of ['B', 'P'] as Side[]) {
    for (const s of S.players[side].sigils) {
      if (s) activeSigils.push({ side, s, seq: enterOrder(s) });
    }
  }
  activeSigils.sort((a, b) => a.seq - b.seq);

  for (const { side: sSide, s, seq: sSeq } of activeSigils) {
    if (sSide === 'P' && s.key === 'graveyard') {
      for (const { side, lane, u } of actuallyDestroyed) {
        if (side === 'P' && !u.token) {
          triggerEntries.push({
            kind: 'sigil',
            lane: 99,
            seq: sSeq,
            task: { t: 'token', spec: 'pig_2_1', side, lane, here: true, src: activeCards(S)[s.key].name, sourceType: 'sigil' },
          });
        }
      }
    }
    if (sSide === 'B' && s.key === 'dagobah') {
      const deadBirds = actuallyDestroyed.filter((d) => d.side === 'B').length;
      if (deadBirds > 0) {
        const slotIdx = S.players.B.sigils.findIndex((x) => x && x.uid === s.uid);
        s.progress = (s.progress || 0) + deadBirds;
        const completed = s.progress >= 3;
        if (slotIdx >= 0) {
          emit(S, {
            k: 'questProgress',
            side: 'B',
            slot: slotIdx,
            key: s.key,
            progress: Math.min(3, s.progress),
            goal: 3,
            completed,
          });
        }
        if (completed && slotIdx >= 0) {
          S.players.B.discard.push({ uid: s.uid, key: s.key });
          S.players.B.sigils[slotIdx] = null;
          log(S, `${activeCards(S)[s.key].name} Quest complete!`);
          triggerEntries.push({
            kind: 'sigil',
            lane: 99,
            seq: sSeq,
            task: { t: 'token', spec: 'bird_6_5', side: 'B', src: activeCards(S)[s.key].name, sourceType: 'sigil' },
          });
        }
      }
    }
  }
  if (S.deferPlayCostTriggers) {
    S.deferPlayCostTriggers.push(...triggerEntries);
    if (allUnits(S).length > 0) pushSeq(S, [{ t: 'deathCheck' }]);
    return;
  }
  if (activeTriggerBatch) {
    activeTriggerBatch.push(...triggerEntries);
    return;
  }
  const nextTasks = sortTriggerEntries(triggerEntries, S.reverseCombatRound === S.round);
  // If a passive buffer died in this batch, schedule a separate deathCheck event so newly lethal units die in a 2nd batch
  if (allUnits(S).length > 0) nextTasks.push({ t: 'deathCheck' });
  if (nextTasks.length) pushSeq(S, nextTasks);
}

function destroyUnit(S: GameState, side: Side, lane: number, opts: { noFinale?: boolean; byEffect?: boolean } = {}) {
  destroyUnitsBatch(S, [{ side, lane }], { byEffect: true, ...opts });
}

/** Move an existing unit to another open lane: preserves identity/enteredSeq and does NOT trigger Play or onPlayCard. */
export function moveUnit(S: GameState, side: Side, fromLane: number, toLane: number): boolean {
  if (fromLane === toLane || fromLane < 1 || fromLane > RULES.LANES || toLane < 1 || toLane > RULES.LANES) return false;
  const P = S.players[side];
  const u = P.lanes[fromLane - 1];
  if (!u || P.lanes[toLane - 1]) return false;
  const beforeSnap = captureBoardSnap(S);
  const beforeEvId = S.evNext;
  P.lanes[toLane - 1] = u;
  P.lanes[fromLane - 1] = null;
  emit(S, { k: 'unitMove', uid: u.uid, key: u.key, fromSide: side, fromLane, side, lane: toLane });
  emitBoardDelta(S, beforeSnap, beforeEvId, false);
  log(S, `${NAME(u, S)} moves from lane ${fromLane} to lane ${toLane}.`);
  const moveListeners = collectBoardTriggers(S, 'onAllyMove', {
    onlySide: side,
    targetSide: side,
    targetLane: toLane,
    targetUid: u.uid,
  });
  if (moveListeners.length) pushSeq(S, moveListeners);
  return true;
}

/** Put a bird/pig directly onto the board (e.g., Melody): does NOT count as playing (no Play or onPlayCard triggers). */
export function putUnit(
  S: GameState,
  side: Side,
  lane: number,
  key: string,
  opts: { uid?: number; token?: boolean; overrideAtk?: number; overrideHp?: number; halfBaseAtk?: number; halfBaseHp?: number } = {}
): UnitInstance | null {
  if (lane < 1 || lane > RULES.LANES) return null;
  const P = S.players[side];
  if (P.lanes[lane - 1]) return null;
  const beforeSnap = captureBoardSnap(S);
  const beforeEvId = S.evNext;
  const unit = withTraceSummonOrigin('put', () => {
    const created = mkUnit(S, key, opts);
    created.playedRound = S.round;
    if (opts.overrideAtk != null) {
      setBaseAtkReset(created, opts.overrideAtk, opts.overrideAtk > 0 || activeCards(S)[key]?.atk != null);
    }
    if (opts.overrideHp != null) created.hp = opts.overrideHp;
    if (opts.halfBaseAtk != null) created.halfBaseAtk = opts.halfBaseAtk;
    if (opts.halfBaseHp != null) created.halfBaseHp = opts.halfBaseHp;
    P.lanes[lane - 1] = created;
    emitUnitEnter(S, side, lane, created, !!opts.token);
    return created;
  });
  emitBoardDelta(S, beforeSnap, beforeEvId, false);
  log(S, `${NAME(unit, S)} is put into lane ${lane}.`);
  return unit;
}

/**
 * Summon a bird/pig onto the board for free: DOES count as playing a card
 * (triggers its Play: ability and general onPlayCard listeners, but NOT
 * "from your hand" listeners such as Hockey Matilda / General Grunter).
 */
export function summonUnit(
  S: GameState,
  side: Side,
  lane: number,
  key: string,
  opts: {
    uid?: number;
    token?: boolean;
    madeBy?: string;
    stunned?: boolean;
    exactFrom?: UnitInstance | StoredUnitSnapshot;
    overrideAtk?: number;
    overrideHp?: number;
    halfBaseAtk?: number;
    halfBaseHp?: number;
    noDrain?: boolean;
    skipPlayTrigger?: boolean;
  } = {}
): UnitInstance | null {
  if (lane < 1 || lane > RULES.LANES) return null;
  const P = S.players[side];
  if (P.lanes[lane - 1]) return null;
  const d = activeCards(S)[key];
  const unit = mkUnit(S, key, { uid: opts.uid, token: opts.token, madeBy: opts.madeBy });
  unit.playedRound = S.round;
  const onPlayEntries = collectUnitOnPlayTriggerEntries(S, side, unit.uid, lane, unit.key, false);
  if (opts.exactFrom) {
    if (opts.exactFrom.origKey) unit.origKey = opts.exactFrom.origKey;
    if (opts.exactFrom.copiedKey) unit.copiedKey = opts.exactFrom.copiedKey;
    const copiedHasAtk = Boolean(
      opts.exactFrom.hasAtk ?? (opts.exactFrom.atk > 0 || activeCards(S)[opts.exactFrom.key]?.atk != null)
    );
    if (opts.exactFrom.atkMods) {
      unit.baseAtk = opts.exactFrom.baseAtk ?? opts.exactFrom.atk;
      unit.atkMods = opts.exactFrom.atkMods.map((m) => ({ ...m }));
      unit.hasAtk = copiedHasAtk;
      syncCachedAtk(unit);
    } else {
      setBaseAtkReset(unit, opts.exactFrom.atk, copiedHasAtk);
      if (opts.exactFrom.tmpAtk) {
        unit.atkMods!.push({ kind: 'add', amount: opts.exactFrom.tmpAtk, expiresEndOfRound: true });
        if (opts.exactFrom.tmpAtk > 0) unit.hasAtk = true;
        syncCachedAtk(unit);
      }
    }
    unit.hp = opts.exactFrom.hp;
    unit.pierce = opts.exactFrom.pierce;
    if (opts.exactFrom.bubble != null) unit.bubble = opts.exactFrom.bubble;
    if (opts.exactFrom.lifesteal != null) unit.lifesteal = opts.exactFrom.lifesteal;
    if (opts.exactFrom.ward !== undefined) unit.ward = opts.exactFrom.ward ? { ...opts.exactFrom.ward } : null;
    if (opts.exactFrom.cantMultiTarget) {
      unit.cantMultiTarget = true;
      unit.pierce = false;
    }
    if ('stunRound' in opts.exactFrom) unit.stunRound = opts.exactFrom.stunRound;
    if (opts.exactFrom.grantedTraits) unit.grantedTraits = [...opts.exactFrom.grantedTraits];
    unit.effects = (opts.exactFrom.effects || []).map((ef) => ({ ...ef }));
  }
  if (opts.overrideAtk != null) {
    const keepHasAtk = opts.exactFrom
      ? Boolean(unit.hasAtk || opts.overrideAtk > 0)
      : opts.overrideAtk > 0 || d?.atk != null;
    setBaseAtkReset(unit, opts.overrideAtk, keepHasAtk);
  }
  if (opts.overrideHp != null) unit.hp = opts.overrideHp;
  if (opts.halfBaseAtk != null) unit.halfBaseAtk = opts.halfBaseAtk;
  if (opts.halfBaseHp != null) unit.halfBaseHp = opts.halfBaseHp;
  if (opts.stunned) unit.stunRound = S.round;
  const beforeSummonSnap = captureBoardSnap(S);
  const beforeSummonEvId = S.evNext;
  P.lanes[lane - 1] = unit;
  emitUnitEnter(S, side, lane, unit, !!opts.token);
  const queuedNextBuffs = consumeQueuedNextUnitBuffs(S, side);
  emitBoardDelta(S, beforeSummonSnap, beforeSummonEvId, false);
  log(S, `${NAME(unit, S)} is summoned into lane ${lane}.`);
  const priorPlayedFromHand = S.playedFromHandThisRound?.[side] ?? 0;
  if (!opts.token) {
    if (!S.playedThisRound) S.playedThisRound = { B: 0, P: 0 };
    S.playedThisRound[side] = (S.playedThisRound[side] ?? 0) + 1;
  }
  const tasks: Task[] = [];
  if (d && !opts.skipPlayTrigger && !opts.exactFrom?.copiedKey) {
    tasks.push(
      ...buildPurpleOnPlayTasks(S, {
        side,
        cardKey: key,
        uid: unit.uid,
        lane,
        cardType: 'unit',
        priorPlayed: priorPlayedFromHand,
        spentResource: 0,
        isSummon: true,
      })
    );
  }
  // Step 5 (B.2.5 / B.3.1 / B.3.2): All triggered abilities (including Cloud city & queued buffs) resolve AFTER Purple on-play
  tasks.push(...sortTriggerEntries(onPlayEntries, S.reverseCombatRound === S.round));
  if (queuedNextBuffs.length) {
    tasks.push({ t: 'applyQueuedNextUnitBuffsTask', side, targetUid: unit.uid, targetLane: lane, queuedBuffs: queuedNextBuffs });
  }
  if (tasks.length) {
    if (opts.noDrain) pushSeq(S, tasks);
    else enqueue(S, tasks);
  }
  return unit;
}

function collectCloudCityTriggerEntries(
  S: GameState,
  side: Side,
  unitUid: number,
  lane: number
): DeferredTriggerEntry[] {
  if (side !== 'B') return [];
  const entries: DeferredTriggerEntry[] = [];
  S.players.B.sigils.forEach((s) => {
    if (!s || s.key !== 'cloud_city') return;
    entries.push({
      kind: 'sigil',
      lane: 99,
      seq: enterOrder(s),
      task: {
        t: 'cloudCityAutoUse',
        side: 'B',
        uid: s.uid,
        targetSide: 'B',
        targetLane: lane,
        targetUid: unitUid,
        src: activeCards(S).cloud_city.name,
        sourceCardKey: 'cloud_city',
        sourceType: 'sigil',
      },
    });
  });
  return entries;
}

function collectUnitOnPlayTriggerEntries(
  S: GameState,
  side: Side,
  unitUid: number,
  lane: number,
  cardKey: string,
  fromHand: boolean
): DeferredTriggerEntry[] {
  return [
    ...collectBoardTriggerEntries(S, 'onPlayCard', { onlySide: side, excludeUid: unitUid }),
    ...(fromHand ? collectBoardTriggerEntries(S, 'onPlayCardFromHand', { onlySide: side, excludeUid: unitUid }) : []),
    ...collectBoardTriggerEntries(S, 'onAllyPlayed', {
      onlySide: side,
      excludeUid: unitUid,
      targetSide: side,
      targetLane: lane,
      targetUid: unitUid,
      key: cardKey,
    }),
    ...collectBoardTriggerEntries(S, 'onEnemyPlayed', {
      onlySide: other(side),
      targetSide: side,
      targetLane: lane,
      targetUid: unitUid,
      key: cardKey,
    }),
    ...collectCloudCityTriggerEntries(S, side, unitUid, lane),
  ];
}

function consumeQueuedNextUnitBuffs(
  S: GameState,
  side: Side
): { atk: number; hp: number; roundOnly?: boolean; round: number; src: string }[] {
  const q = S.nextUnitBuff?.[side];
  if (!q || !q.length) return [];
  return q.splice(0, q.length);
}

function applyQueuedNextUnitBuffsList(
  S: GameState,
  side: Side,
  unit: UnitInstance,
  list: { atk: number; hp: number; roundOnly?: boolean; round: number; src: string }[]
) {
  if (!list.length) return;
  const uLane = S.players[side].lanes.findIndex((x) => x && x.uid === unit.uid) + 1;
  for (const b of list) {
    if (b.roundOnly && b.round !== S.round) continue;
    const prevA = effAtk(S, side, unit);
    const prevH = Math.max(0, effHp(S, side, unit));
    if (b.roundOnly) {
      if (b.atk) applyAtkMod(S, side, unit, { kind: 'add', amount: b.atk, expiresEndOfRound: true });
      if (b.hp) unit.tmpHp = (unit.tmpHp || 0) + b.hp;
      pushUnitEffect(unit, { source: b.src, text: formatStatEffect(b.atk, b.hp, 'this round'), temporary: true });
    } else {
      if (b.atk) applyAtkMod(S, side, unit, { kind: 'add', amount: b.atk });
      if (b.hp) unit.hp += b.hp;
      pushUnitEffect(unit, { source: b.src, text: formatStatEffect(b.atk, b.hp) });
    }
    if (uLane > 0) {
      traceRecordStatDelta(S, side, uLane, unit, prevA, prevH, {
        atkDelta: b.atk || 0,
        hpDelta: b.hp || 0,
        temporary: !!b.roundOnly,
      });
    }
    log(S, `${b.src} gives ${NAME(unit, S)} ${formatStatEffect(b.atk, b.hp)}.`);
  }
}

/**
 * Make a copy of a unit onto the board (counts as playing a card via summonUnit):
 * - exact = true: copies existing state (current Atk|Hp, temporary Atk, granted Piercing, stun)
 * - exact = false: copies base card state as if duplicating the fresh card
 */
export function copyUnit(
  S: GameState,
  side: Side,
  lane: number,
  source: UnitInstance,
  opts: { exact?: boolean; overrideAtk?: number; overrideHp?: number; noDrain?: boolean; madeBy?: string } = {}
): UnitInstance | null {
  return summonUnit(S, side, lane, source.key, {
    token: true,
    madeBy: opts.madeBy,
    exactFrom: opts.exact ? source : undefined,
    overrideAtk: opts.overrideAtk,
    overrideHp: opts.overrideHp,
    noDrain: opts.noDrain,
  });
}

/** Put a sigil directly onto the board without counting as playing (no Play/onPlayCard triggers). */
export function putSigil(S: GameState, side: Side, slot: number, key: string, opts: { uid?: number } = {}): SigilInstance | null {
  if (slot < 0 || slot >= RULES.SIGIL_SLOTS) return null;
  const P = S.players[side];
  if (P.sigils[slot]) return null;
  const d = activeCards(S)[key];
  const sigilType: SigilType = d.sigilType || 'countdown';
  const initialCd: number | '∞' = sigilType === 'charge' ? (d.charges ?? 1) : (d.countdown ?? 1);
  S.seq = (S.seq || 0) + 1;
  const sigil: SigilInstance = { uid: opts.uid ?? ++S.uidc, key, sigilType, cd: initialCd, enteredSeq: S.seq };
  const beforePutSnap = captureBoardSnap(S);
  const beforePutEvId = S.evNext;
  P.sigils[slot] = sigil;
  emit(S, { k: 'sigilEnter', side, slot, key, uid: sigil.uid });
  emitBoardDelta(S, beforePutSnap, beforePutEvId, false);
  log(S, `${d.name} is put into a sigil slot.`);
  return sigil;
}

function recallUnit(
  S: GameState,
  side: Side,
  lane: number,
  opts: { costDelta?: number; setCost?: number; playableThisRound?: boolean } = {}
) {
  const P = S.players[side];
  const u = P.lanes[lane - 1];
  if (!u) return null;
  const beforeRecallSnap = captureBoardSnap(S);
  const beforeRecallEvId = S.evNext;
  const origOwner: Side = u.stolenFrom ?? side;
  const origP = S.players[origOwner];
  P.lanes[lane - 1] = null;
  if (u.token) {
    log(S, `${NAME(u, S)} vanishes when recalled.`);
    emit(S, { k: 'recall', side, lane, key: u.key, uid: u.uid, origOwner, vanished: true });
    emitBoardDelta(S, beforeRecallSnap, beforeRecallEvId, false);
    return 'discarded';
  }
  const origKey = originalCardKey(u);
  if (origP.hand.length >= RULES.MAX_HAND) {
    pushDiscard(origP, u);
    log(S, `${NAME(u, S)} cannot return to ${origP.name}'s full hand and is discarded.`);
    emit(S, { k: 'recall', side, lane, key: origKey, uid: u.uid, origOwner, vanished: true });
    emitBoardDelta(S, beforeRecallSnap, beforeRecallEvId, false);
    return 'discarded';
  }
  const card: CardInstance = {
    ...toOriginalCard(u),
    ...(opts.playableThisRound ? {} : { noPlayRound: S.round }),
    ...(opts.costDelta != null ? { costDelta: opts.costDelta } : {}),
    ...(opts.setCost != null ? { setCost: opts.setCost } : {}),
  };
  origP.hand.push(card);
  log(S, `${NAME(u, S)} returns to ${origP.name}'s hand.`);
  emit(S, { k: 'recall', side, lane, key: origKey, uid: u.uid, origOwner });
  emitBoardDelta(S, beforeRecallSnap, beforeRecallEvId, false);
  return 'recalled';
}
export function enqueue(S: GameState, tasks: Task[]) {
  pushSeq(S, tasks);
  drain(S);
}

function checkDeaths(S: GameState) {
  const dying: { side: Side; lane: number }[] = [];
  for (let l = 1; l <= RULES.LANES; l++) {
    for (const side of ['B', 'P'] as Side[]) {
      const u = S.players[side].lanes[l - 1];
      if (u && effHp(S, side, u) <= 0) dying.push({ side, lane: l });
    }
  }
  if (dying.length) destroyUnitsBatch(S, dying);
}
function checkWin(S: GameState) {
  if (S.winner) return;
  const b = S.players.B.hp <= 0;
  const p = S.players.P.hp <= 0;
  if (b && p) S.winner = 'draw';
  else if (b) S.winner = 'P';
  else if (p) S.winner = 'B';
  if (S.winner) {
    S.phase = 'over';
    S.pending = null;
    S.stack = [];
    S.deferPlayCostTriggers = null;
    log(S, S.winner === 'draw' ? 'Both bases fall - draw!' : `${S.players[S.winner].name} wins!`);
  }
}

// ---------------------------------------------------------------- attacks
interface PlannedAttack {
  side: Side;
  lane: number;
  uid: number;
  name: string;
  amount: number;
  hitUnit: boolean;
  pierce: boolean;
  excess: boolean;
  cantDamageBase: boolean;
  cleaveAdjacent: boolean;
  cleaveRightUnit: boolean;
  cleaveLeftUnit: boolean;
  attackAdjacentLanes: boolean;
  attackOnlyAdjacentLanes: boolean;
  attackAllLanes: boolean;
  doubleAttack: boolean;
  attackLowestHpEnemy: boolean;
  sourceLifesteal?: boolean;
  darkShamanStealMaxHp?: number;
}

function canUnitAttack(S: GameState, side: Side, u: UnitInstance): boolean {
  if (isStunned(S, u)) return false;
  if (effAtk(S, side, u) <= 0) return false;
  if (side === 'P' && hasSigil(S, 'B', 'blizzard')) return false;
  const d = unitDef(u, S);
  if (d.cantAttackMinHp != null && effHp(S, side, u) >= d.cantAttackMinHp) return false;
  if (d.cantAttackAlone && unitsOf(S, side).length <= 1) return false;
  return true;
}

/** Guardian intercept: before an enemy attacks an empty lane, move Guardian into that lane. */
function checkGuardianIntercept(S: GameState, attackerSide: Side, attackLane: number) {
  const defSide = other(attackerSide);
  if (!canEnterSpecificLane(S, defSide, attackLane)) return;
  const guardians = unitsOf(S, defSide).filter(
    ({ u, lane }) => lane !== attackLane && unitDef(u, S)?.onEnemyBeforeAttack?.t === 'guardianIntercept'
  );
  if (!guardians.length) return;
  guardians.sort((a, b) => a.lane - b.lane || enterOrder(a.u) - enterOrder(b.u));
  const g = guardians[0];
  moveUnit(S, defSide, g.lane, attackLane);
}

function makeAttack(S: GameState, side: Side, lane: number, u: UnitInstance, enemy: UnitInstance | null): PlannedAttack {
  const d = unitDef(u, S);
  const noMulti = !!u.cantMultiTarget;
  return {
    side,
    lane,
    uid: u.uid,
    name: NAME(u, S),
    amount: effAtk(S, side, u),
    hitUnit: !!enemy,
    pierce: isPiercing(S, side, lane, u),
    excess: !!d.excess && !noMulti,
    cantDamageBase: !!d.cantDamageBase || !!u.cantDamageBase,
    cleaveAdjacent: !!d.cleaveAdjacent && !noMulti,
    cleaveRightUnit: !!d.cleaveRightUnit && !noMulti,
    cleaveLeftUnit: !!d.cleaveLeftUnit && !noMulti,
    attackAdjacentLanes: !!d.attackAdjacentLanes && !noMulti,
    attackOnlyAdjacentLanes: !!d.attackOnlyAdjacentLanes && !noMulti,
    attackAllLanes: !!d.attackAllLanes && !noMulti,
    doubleAttack: !!d.doubleAttack,
    attackLowestHpEnemy: !!d.attackLowestHpEnemy,
    ...(d.darkShamanStealMaxHp != null ? { darkShamanStealMaxHp: d.darkShamanStealMaxHp } : {}),
  };
}

function applyAttack(S: GameState, a: PlannedAttack, repeatPass = false) {
  if (a.amount <= 0) return;
  const { entries: deferredAttackEntries } = collectDeferredTriggers(S, () => {
  const d = other(a.side);
  const dmgOpts: DamageOpts = {
    isCombat: true,
    attackerSide: a.side,
    attackerUid: a.uid,
    attackerLane: a.lane,
    sourceSide: a.side,
    isAttack: true,
    ...(a.sourceLifesteal ? { sourceLifesteal: true, sourceName: a.name } : {}),
  };
  const attackedDefenders: { side: Side; lane: number; uid: number }[] = [];

  const strikeLane = (targetLane: number, labelSuffix = '', useExcess = a.excess, usePierce = a.pierce) => {
    if (targetLane < 1 || targetLane > RULES.LANES) return;
    const target = S.players[d].lanes[targetLane - 1];
    if (target) {
      attackedDefenders.push({ side: d, lane: targetLane, uid: target.uid });
      // V4 Dark Shaman: when attacking a bird with <=3 Hp, make a pig with its Atk|Hp, then destroy that bird instead
      if (a.darkShamanStealMaxHp != null && effHp(S, d, target) <= a.darkShamanStealMaxHp) {
        const snapAtk = effAtk(S, d, target);
        const snapHp = Math.max(1, effHp(S, d, target));
        const open = legalLanes(S, a.side, TOKEN_SPECS.pig_1_1, snapAtk);
        if (open.length <= 1) {
          if (open.length === 1) {
            withTraceSummonOrigin('token', () => {
              summonUnit(S, a.side, open[0], TOKEN_SPECS.pig_1_1, {
                token: true,
                madeBy: a.name,
                overrideAtk: snapAtk,
                overrideHp: snapHp,
                noDrain: true,
              });
            });
          }
          destroyUnit(S, d, targetLane);
        } else {
          pushSeq(S, [
            {
              t: 'darkShamanSteal',
              side: a.side,
              lane: a.lane,
              uid: a.uid,
              targetSide: d,
              targetLane,
              targetUid: target.uid,
              overrideAtk: snapAtk,
              overrideHp: snapHp,
              src: a.name,
            },
          ]);
        }
        return;
      }
      const isPiercingStrike = !!(usePierce && !a.cantDamageBase);
      const r = damageUnit(S, d, targetLane, a.amount, a.name + labelSuffix, {
        ...dmgOpts,
        piercing: isPiercingStrike,
        noToothswinger: useExcess && !a.cantDamageBase,
      });
      if (useExcess && r.excess > 0 && !a.cantDamageBase) {
        damageBase(S, d, r.excess, a.name + ' (excess)', dmgOpts);
      }
      if (isPiercingStrike) {
        damageBase(S, d, a.amount, a.name + ' (piercing)', { ...dmgOpts, piercing: true });
      }
    } else if (!a.cantDamageBase) {
      damageBase(S, d, a.amount, a.name + labelSuffix, dmgOpts);
    } else {
      emit(S, { k: 'basehit', side: d, amount: 0, isAttack: true });
    }
  };

  // Ultra fat pig: when adjacent birds attack, they attack this instead
  const adjRedirect = unitsOf(S, d)
    .filter((x) => Math.abs(x.lane - a.lane) === 1 && unitDef(x.u, S)?.redirectAdjEnemyAttacks)
    .sort((x, y) => x.lane - y.lane || enterOrder(x.u) - enterOrder(y.u))[0];

  if (adjRedirect) {
    log(S, `${NAME(adjRedirect.u, S)} redirects ${a.name}'s attack!`);
    strikeLane(adjRedirect.lane, '');
  } else if (a.attackLowestHpEnemy) {
    // Shaman: attacks the lowest Hp enemy (units + enemy base)
    const enemies = unitsOf(S, d);
    const minUnitHp = enemies.length ? Math.min(...enemies.map((x) => effHp(S, d, x.u))) : Infinity;
    if (enemies.length && minUnitHp <= S.players[d].hp) {
      const target = enemies.find((x) => effHp(S, d, x.u) === minUnitHp)!;
      strikeLane(target.lane, '');
    } else if (!a.cantDamageBase) {
      damageBase(S, d, a.amount, a.name, dmgOpts);
    } else {
      emit(S, { k: 'basehit', side: d, amount: 0, isAttack: true });
    }
  } else if (a.attackAllLanes) {
    for (let l = 1; l <= RULES.LANES; l++) strikeLane(l, l === a.lane ? '' : ' (all lanes)');
  } else if (a.attackOnlyAdjacentLanes) {
    for (const adjLane of [a.lane - 1, a.lane + 1]) {
      if (adjLane >= 1 && adjLane <= RULES.LANES) strikeLane(adjLane, ' (adjacent)');
    }
  } else {
    // Standard primary lane attack
    if (a.hitUnit) {
      strikeLane(a.lane, '');
    } else if (!a.cantDamageBase) {
      damageBase(S, d, a.amount, a.name, dmgOpts);
    } else {
      emit(S, { k: 'basehit', side: d, amount: 0, isAttack: true });
    }
    if (a.attackAdjacentLanes) {
      for (const adjLane of [a.lane - 1, a.lane + 1]) {
        if (adjLane >= 1 && adjLane <= RULES.LANES) strikeLane(adjLane, ' (adjacent)');
      }
    }
    if (a.cleaveAdjacent) {
      for (const adjLane of [a.lane - 1, a.lane + 1]) {
        if (adjLane >= 1 && adjLane <= RULES.LANES && S.players[d].lanes[adjLane - 1]) {
          const t = S.players[d].lanes[adjLane - 1]!;
          attackedDefenders.push({ side: d, lane: adjLane, uid: t.uid });
          damageUnit(S, d, adjLane, a.amount, a.name + ' (cleave)', dmgOpts);
        }
      }
    }
    if (a.cleaveRightUnit) {
      const rl = stepRight(a.side, a.lane);
      if (rl >= 1 && rl <= RULES.LANES && S.players[d].lanes[rl - 1]) {
        const t = S.players[d].lanes[rl - 1]!;
        attackedDefenders.push({ side: d, lane: rl, uid: t.uid });
        damageUnit(S, d, rl, a.amount, a.name + ' (right)', dmgOpts);
      }
    }
    if (a.cleaveLeftUnit) {
      const ll = stepLeft(a.side, a.lane);
      if (ll >= 1 && ll <= RULES.LANES && S.players[d].lanes[ll - 1]) {
        const t = S.players[d].lanes[ll - 1]!;
        attackedDefenders.push({ side: d, lane: ll, uid: t.uid });
        damageUnit(S, d, ll, a.amount, a.name + ' (left)', dmgOpts);
      }
    }
  }

  // Attack-related triggers (collected and sorted in B.3.2 order)
  const triggerEntries: DeferredTriggerEntry[] = [];
  const attUnit = S.players[a.side].lanes.find((x) => x && x.uid === a.uid);
  const attLane = attUnit ? S.players[a.side].lanes.findIndex((x) => x && x.uid === attUnit.uid) + 1 : a.lane;
  if (attUnit) {
    const ad = unitDef(attUnit, S);
    const attSeq = enterOrder(attUnit);
    if (ad.onAttack) {
      triggerEntries.push({
        kind: 'unit',
        lane: attLane,
        seq: attSeq,
        task: { ...ad.onAttack, side: a.side, lane: attLane, uid: attUnit.uid, src: a.name, sourceType: 'unit' },
      });
    }
    if (ad.onAttackSurvive && effHp(S, a.side, attUnit) > 0) {
      triggerEntries.push({
        kind: 'unit',
        lane: attLane,
        seq: attSeq,
        task: { ...ad.onAttackSurvive, side: a.side, lane: attLane, uid: attUnit.uid, src: a.name, sourceType: 'unit' },
      });
    }
    if (ad.onAfterAttack) {
      triggerEntries.push({
        kind: 'unit',
        lane: attLane,
        seq: attSeq,
        task: { ...ad.onAfterAttack, side: a.side, lane: attLane, uid: attUnit.uid, src: a.name, sourceType: 'unit' },
      });
    }
  }
  // Warhog: when another pig attacks, deal -1 Hp to any birds in this lane
  triggerEntries.push(...collectBoardTriggerEntries(S, 'onAllyAttack', { onlySide: a.side, excludeUid: a.uid }));

  // Defender-specific attack triggers (Mirror reflection, Darth Moar, Hambo)
  const seenDef = new Set<number>();
  for (const def of attackedDefenders) {
    if (seenDef.has(def.uid)) continue;
    seenDef.add(def.uid);
    const defUnit = S.players[def.side].lanes[def.lane - 1];
    if (defUnit && defUnit.uid === def.uid) {
      const dd = unitDef(defUnit, S);
      if (dd.onAfterAttacked) {
        triggerEntries.push({
          kind: 'unit',
          lane: def.lane,
          seq: enterOrder(defUnit),
          task: { ...dd.onAfterAttacked, side: def.side, lane: def.lane, uid: def.uid, src: NAME(defUnit, S), sourceType: 'unit' },
        });
      }
      // Darth Moar: when a pig attacks a bird, destroy that bird
      triggerEntries.push(
        ...collectBoardTriggerEntries(S, 'onAllyAttackUnit', {
          onlySide: a.side,
          targetSide: def.side,
          targetLane: def.lane,
          targetUid: def.uid,
        })
      );
    }
    // Hambo: when a bird attacks a pig, deal -1 Hp to the Nest
    triggerEntries.push(
      ...collectBoardTriggerEntries(S, 'onEnemyAttackUnit', {
        onlySide: def.side,
        targetSide: def.side,
        targetLane: def.lane,
        targetUid: def.uid,
      })
    );
  }
  recordOrPushEntries(S, triggerEntries);

  // Double attack (Blu and Jewel)
  if (a.doubleAttack && !repeatPass && !S.winner) {
    const stillHere = S.players[a.side].lanes.find((x) => x && x.uid === a.uid);
    if (stillHere && effHp(S, a.side, stillHere) > 0) {
      const curLane = S.players[a.side].lanes.findIndex((x) => x && x.uid === stillHere.uid) + 1;
      const curEnemy = S.players[d].lanes[curLane - 1];
      applyAttack(S, makeAttack(S, a.side, curLane, stillHere, curEnemy), true);
    }
  }
  });
  if (deferredAttackEntries.length) {
    pushSeq(S, sortTriggerEntries(deferredAttackEntries, S.reverseCombatRound === S.round));
  }
}

// ---------------------------------------------------------------- target helpers
const unitKey = (side: Side, lane: number) => `u:${side}:${lane}`;
const baseKey = (side: Side) => `b:${side}`;
function parseChoiceTarget(key: string): TrickTarget {
  const parts = key.split(':');
  if (parts[0] === 'u') return { kind: 'unit', side: parts[1] as Side, lane: +parts[2] };
  if (parts[0] === 'b') return { kind: 'base', side: parts[1] as Side };
  return null;
}
export function formatWardBoardBadge(ward: WardSpec, casterSide: Side): string {
  if (ward.kind === 'resource') {
    return `+${ward.amount} ${casterSide === 'B' ? '🥚' : '🐽'}`;
  }
  if (ward.kind === 'baseDmg') {
    return `-${ward.amount} ${casterSide === 'B' ? '🪹' : '🏰'}`;
  }
  if (ward.kind === 'discard') {
    return `Discard ${ward.count}`;
  }
  return `Sac ${ward.count ?? 1}`;
}

function unitOption(
  S: GameState,
  side: Side,
  lane: number,
  wardInfo?: { label?: string; spec?: WardSpec; badge?: string; targetUid?: number; lethal?: boolean } | string
): PendingOption {
  const u = S.players[side].lanes[lane - 1]!;
  const labelText = typeof wardInfo === 'string' ? wardInfo : wardInfo?.label;
  const spec = typeof wardInfo === 'object' && wardInfo?.spec ? wardInfo.spec : undefined;
  const badge = typeof wardInfo === 'object' && wardInfo?.badge ? wardInfo.badge : undefined;
  const targetUid = typeof wardInfo === 'object' && wardInfo?.targetUid ? wardInfo.targetUid : undefined;
  const lethal = typeof wardInfo === 'object' ? wardInfo?.lethal : undefined;
  return {
    key: unitKey(side, lane),
    kind: 'unit',
    side,
    lane,
    label: `${NAME(u, S)} (${SIDE_WORD[side]}, lane ${lane})${labelText ? ` [${labelText}]` : ''}`,
    ...(labelText ? { wardCostLabel: labelText } : {}),
    ...(spec ? { wardSpec: spec } : {}),
    ...(badge ? { wardBadgeText: badge } : {}),
    ...(targetUid ? { wardTargetUid: targetUid } : {}),
    ...(lethal ? { wardLethal: true } : {}),
  };
}

function isWardActiveForTask(t: Task): boolean {
  return !!(t.fromTrick || t.isPurplePlay);
}

function getEffectiveBaseWard(S: GameState, side: Side): WardSpec | null {
  if (S.players[side].baseWard) return S.players[side].baseWard!;
  for (const { u } of unitsOf(S, side)) {
    const bw = unitDef(u, S)?.baseWard;
    if (bw) return bw;
  }
  return null;
}

function getTargetWard(S: GameState, casterSide: Side, targetKey: string): { ward: WardSpec; targetUid: number } | null {
  const parts = targetKey.split(':');
  if (parts[0] === 'u') {
    const ts = parts[1] as Side;
    const tl = +parts[2];
    if (ts === casterSide) return null;
    const u = S.players[ts].lanes[tl - 1];
    if (!u) return null;
    const w = getUnitWard(u, S);
    return w ? { ward: w, targetUid: u.uid } : null;
  }
  if (parts[0] === 'b') {
    const ts = parts[1] as Side;
    if (ts === casterSide) return null;
    const w = getEffectiveBaseWard(S, ts);
    return w ? { ward: w, targetUid: ts === 'B' ? -1 : -2 } : null;
  }
  return null;
}

function canAffordExtraCost(
  S: GameState,
  side: Side,
  cost: ExtraCostSpec,
  opts?: { excludeHandUid?: number; reservedEggs?: number; reservedHp?: number }
): boolean {
  const P = S.players[side];
  if (cost.kind === 'resource') {
    return S.eggs[side] - (opts?.reservedEggs ?? 0) >= cost.amount;
  }
  if (cost.kind === 'discard') {
    const avail = P.hand.filter((c) => opts?.excludeHandUid == null || c.uid !== opts.excludeHandUid).length;
    return avail >= cost.count;
  }
  if (cost.kind === 'baseDmg') {
    return P.hp - (opts?.reservedHp ?? 0) >= cost.amount;
  }
  if (cost.kind === 'destroyOwn') {
    return unitsOf(S, side).length >= (cost.count ?? 1);
  }
  return true;
}

function isWardBaseDmgLethal(
  S: GameState,
  casterSide: Side,
  ward: WardSpec,
  opts?: { reservedHp?: number }
): boolean {
  if (ward.kind !== 'baseDmg') return false;
  const effHp = S.players[casterSide].hp - (opts?.reservedHp ?? 0);
  return effHp <= ward.amount;
}

function canAffordWardForTarget(
  S: GameState,
  casterSide: Side,
  targetKey: string,
  opts?: { wardPaidUids?: number[]; excludeHandUid?: number; reservedEggs?: number; reservedHp?: number }
): { ok: boolean; ward: WardSpec | null; targetUid: number; label?: string; badge?: string; lethal?: boolean } {
  const found = getTargetWard(S, casterSide, targetKey);
  if (!found) return { ok: true, ward: null, targetUid: 0 };
  if (opts?.wardPaidUids?.includes(found.targetUid)) {
    return { ok: true, ward: null, targetUid: found.targetUid };
  }
  const ok = canAffordExtraCost(S, casterSide, found.ward, opts);
  return {
    ok,
    ward: found.ward,
    targetUid: found.targetUid,
    label: `Ward: ${formatExtraCost(found.ward, casterSide)}`,
    badge: formatWardBoardBadge(found.ward, casterSide),
    lethal: isWardBaseDmgLethal(S, casterSide, found.ward, opts),
  };
}

function payInstantExtraCost(S: GameState, side: Side, cost: ExtraCostSpec, srcLabel: string): boolean {
  if (cost.kind === 'resource') {
    if (S.eggs[side] < cost.amount) return false;
    S.eggs[side] -= cost.amount;
    if (!S.eggsSpentThisRound) S.eggsSpentThisRound = { B: 0, P: 0 };
    S.eggsSpentThisRound[side] += cost.amount;
    log(S, `${S.players[side].name} pays ${formatExtraCost(cost, side)} (${srcLabel}).`);
    return true;
  }
  if (cost.kind === 'baseDmg') {
    damageBase(S, side, cost.amount, srcLabel, { sourceSide: other(side) });
    return true;
  }
  return false;
}

function emitWardPaid(S: GameState, targetKey: string, ward: WardSpec) {
  const parts = targetKey.split(':');
  if (parts[0] === 'u') {
    emit(S, { k: 'wardPaid', side: parts[1] as Side, lane: +parts[2], targetKey, ward });
  } else if (parts[0] === 'b') {
    emit(S, { k: 'wardPaid', side: parts[1] as Side, targetKey, ward });
  }
}

function ensureWardPaid(S: GameState, t: Task, targetKey: string): { pendingPay?: true; ok?: true } {
  if (!t.side || !isWardActiveForTask(t)) return { ok: true };
  const found = getTargetWard(S, t.side, targetKey);
  if (!found) return { ok: true };
  const paid = t.wardPaidUids || (t.wardPaidUids = []);
  if (paid.includes(found.targetUid)) return { ok: true };
  paid.push(found.targetUid);
  if (found.ward.kind === 'resource' || found.ward.kind === 'baseDmg') {
    emitWardPaid(S, targetKey, found.ward);
    if (found.ward.kind === 'baseDmg' && !S.deferPlayCostTriggers && S.stack.length > 0) {
      S.deferPlayCostTriggers = [];
    }
    payInstantExtraCost(S, t.side, found.ward, 'Ward');
    return { ok: true };
  }
  emitWardPaid(S, targetKey, found.ward);
  // Non-instant Ward cost (discard / destroyOwn): resolve payExtraCost first, then re-run this task with choice locked
  pushSeq(S, [
    { t: 'payExtraCost', side: t.side, extraCost: found.ward, src: 'Ward', sourceCardKey: t.sourceCardKey, sourceType: t.sourceType },
    { ...t, choice: targetKey, wardPaidUids: paid },
  ]);
  return { pendingPay: true };
}

function computeDisabledWardTargetsForTask(S: GameState, t: Task, ask: PendingPrompt): DisabledWardTarget[] {
  if (!isWardActiveForTask(t) || !t.side) return [];
  const side = t.side;
  const opp = other(side);
  const existingKeys = new Set(ask.options.map((o) => o.key));
  const excludedKeys = new Set(t.chosenKeys || []);
  const scope = t.scope;
  const includeUnits =
    ask.options.some((o) => o.kind === 'unit') ||
    scope === 'enemy' ||
    scope === 'enemyUnit' ||
    scope === 'any' ||
    scope === 'anyUnit' ||
    scope === 'otherUnit';
  const includeBase =
    ask.options.some((o) => o.kind === 'base') || scope === 'enemy' || scope === 'any';
  const out: DisabledWardTarget[] = [];
  if (includeUnits) {
    for (const { lane, u } of unitsOf(S, opp)) {
      if (isUnitTrickImmune(S, opp, u, side, t.fromTrick)) continue;
      if (t.maxAtk != null && effAtk(S, opp, u) > t.maxAtk) continue;
      if (t.minAtk != null && effAtk(S, opp, u) < t.minAtk) continue;
      if (t.exactAtk != null && effAtk(S, opp, u) !== t.exactAtk) continue;
      if (t.maxCombinedStats != null && effAtk(S, opp, u) + Math.max(0, effHp(S, opp, u)) > t.maxCombinedStats) continue;
      if (t.notPlayedThisRound && u.playedRound === S.round) continue;
      const k = unitKey(opp, lane);
      if (existingKeys.has(k) || excludedKeys.has(k)) continue;
      const w = canAffordWardForTarget(S, side, k, { wardPaidUids: t.wardPaidUids });
      if (w.ward && !w.ok) {
        out.push({
          key: k,
          kind: 'unit',
          side: opp,
          lane,
          label: `${NAME(u, S)} (${SIDE_WORD[opp]}, lane ${lane})`,
          badge: w.badge || formatWardBoardBadge(w.ward, side),
          spec: w.ward,
        });
      }
    }
  }
  if (includeBase && !isBaseTrickImmune(S, opp, side, t.fromTrick)) {
    const k = baseKey(opp);
    if (!existingKeys.has(k) && !excludedKeys.has(k)) {
      const w = canAffordWardForTarget(S, side, k, { wardPaidUids: t.wardPaidUids });
      if (w.ward && !w.ok) {
        out.push({
          key: k,
          kind: 'base',
          side: opp,
          label: BASE_WORD[opp],
          badge: w.badge || formatWardBoardBadge(w.ward, side),
          spec: w.ward,
        });
      }
    }
  }
  return out;
}

function anyTargets(
  S: GameState,
  opts?: {
    casterSide?: Side;
    fromTrick?: boolean;
    checkWard?: boolean;
    wardPaidUids?: number[];
    excludeHandUid?: number;
    reservedEggs?: number;
    reservedHp?: number;
  }
): PendingOption[] {
  const out: PendingOption[] = [];
  const enforceWard = !!(opts?.casterSide && (opts.checkWard || opts.fromTrick));
  for (const { side, lane, u } of allUnits(S)) {
    if (opts?.casterSide && isUnitTrickImmune(S, side, u, opts.casterSide, opts.fromTrick)) continue;
    const k = unitKey(side, lane);
    let wardInfo: { label?: string; spec?: WardSpec; badge?: string; targetUid?: number; lethal?: boolean } | undefined;
    if (enforceWard && opts?.casterSide) {
      const w = canAffordWardForTarget(S, opts.casterSide, k, opts);
      if (!w.ok) continue;
      if (w.ward) {
        wardInfo = { label: w.label, spec: w.ward, badge: w.badge, targetUid: w.targetUid, lethal: w.lethal };
      }
    }
    out.push(unitOption(S, side, lane, wardInfo));
  }
  for (const side of ['B', 'P'] as Side[]) {
    if (opts?.casterSide && isBaseTrickImmune(S, side, opts.casterSide, opts.fromTrick)) continue;
    const k = baseKey(side);
    let wardInfo: { label?: string; spec?: WardSpec; badge?: string; targetUid?: number; lethal?: boolean } | undefined;
    if (enforceWard && opts?.casterSide) {
      const w = canAffordWardForTarget(S, opts.casterSide, k, opts);
      if (!w.ok) continue;
      if (w.ward) {
        wardInfo = { label: w.label, spec: w.ward, badge: w.badge, targetUid: w.targetUid, lethal: w.lethal };
      }
    }
    out.push({
      key: k,
      kind: 'base',
      side,
      label: `${BASE_WORD[side]}${wardInfo?.label ? ` [${wardInfo.label}]` : ''}`,
      ...(wardInfo?.label ? { wardCostLabel: wardInfo.label } : {}),
      ...(wardInfo?.spec ? { wardSpec: wardInfo.spec } : {}),
      ...(wardInfo?.badge ? { wardBadgeText: wardInfo.badge } : {}),
      ...(wardInfo?.targetUid ? { wardTargetUid: wardInfo.targetUid } : {}),
      ...(wardInfo?.lethal ? { wardLethal: true } : {}),
    });
  }
  return out;
}
function applyDamageKey(S: GameState, key: string, amount: number, src?: string, opts?: DamageOpts): { dealt: number; killed: boolean } {
  const parts = key.split(':');
  if (parts[0] === 'u') {
    const r = damageUnit(S, parts[1] as Side, +parts[2], amount, src, opts);
    return { dealt: r.dealt, killed: r.killed };
  }
  if (parts[0] === 'b') {
    const r = damageBase(S, parts[1] as Side, amount, src, opts);
    return { dealt: r.dealt, killed: false };
  }
  return { dealt: 0, killed: false };
}
function laneOptions(_S: GameState, side: Side, lanes: number[], crossSide = false): PendingOption[] {
  return lanes.map((l) => ({
    key: crossSide ? `l:${side}:${l}` : `l:${l}`,
    kind: 'lane',
    side,
    lane: l,
    label: `Lane ${l}${crossSide ? ` (${SIDE_WORD[side]})` : ''}`,
  }));
}
function parseLaneChoice(choice: string): number {
  const parts = choice.split(':');
  return parts.length >= 3 ? +parts[2] : +parts[1];
}
function findUnit(S: GameState, t: Task): UnitInstance | null {
  if (!t.side) return null;
  if (t.lane) {
    const u = S.players[t.side].lanes[t.lane - 1];
    if (u && (t.uid == null || u.uid === t.uid)) return u;
  }
  if (t.uid != null) {
    return S.players[t.side].lanes.find((u) => u && u.uid === t.uid) || null;
  }
  return null;
}
function findUnitLane(S: GameState, side: Side, uid?: number, fallbackLane?: number): number | null {
  if (uid != null) {
    const idx = S.players[side].lanes.findIndex((u) => u && u.uid === uid);
    if (idx >= 0) return idx + 1;
  }
  if (fallbackLane && S.players[side].lanes[fallbackLane - 1]) return fallbackLane;
  return null;
}

function isTargetedScope(scope?: TargetScope): boolean {
  return (
    scope === 'any' ||
    scope === 'enemy' ||
    scope === 'enemyUnit' ||
    scope === 'ownUnit' ||
    scope === 'otherOwnUnit' ||
    scope === 'anyUnit' ||
    scope === 'otherUnit'
  );
}

function scopeOptions(
  S: GameState,
  side: Side,
  scope: TargetScope,
  opts: {
    excludeUid?: number;
    excludeCardKey?: string;
    excludeKeys?: Set<string>;
    maxAtk?: number;
    minAtk?: number;
    exactAtk?: number;
    maxCombinedStats?: number;
    notPlayedThisRound?: boolean;
    fromTrick?: boolean;
    checkWard?: boolean;
    wardPaidUids?: number[];
    excludeHandUid?: number;
    reservedEggs?: number;
    reservedHp?: number;
  } = {}
): PendingOption[] {
  const opp = other(side);
  const out: PendingOption[] = [];
  // Ward only applies to explicit targeting scopes (never extreme/non-targeting scopes like lowestHpEnemy)
  const enforceWard = !!(isTargetedScope(scope) && (opts.checkWard || opts.fromTrick));
  const allowUnit = (s: Side, u: UnitInstance) => {
    if (opts.excludeUid != null && u.uid === opts.excludeUid) return false;
    if (opts.excludeCardKey && (u.key === opts.excludeCardKey || unitEffKey(u) === opts.excludeCardKey)) return false;
    if (isUnitTrickImmune(S, s, u, side, opts.fromTrick)) return false;
    const a = effAtk(S, s, u);
    const h = Math.max(0, effHp(S, s, u));
    if (opts.maxAtk != null && a > opts.maxAtk) return false;
    if (opts.minAtk != null && a < opts.minAtk) return false;
    if (opts.exactAtk != null && a !== opts.exactAtk) return false;
    if (opts.maxCombinedStats != null && a + h > opts.maxCombinedStats) return false;
    if (opts.notPlayedThisRound && u.playedRound === S.round) return false;
    return true;
  };
  const pushU = (s: Side, lane: number, u: UnitInstance) => {
    if (!allowUnit(s, u)) return;
    const k = unitKey(s, lane);
    if (opts.excludeKeys?.has(k)) return;
    let wardInfo: { label?: string; spec?: WardSpec; badge?: string; targetUid?: number; lethal?: boolean } | undefined;
    if (enforceWard) {
      const w = canAffordWardForTarget(S, side, k, opts);
      if (!w.ok) return;
      if (w.ward) {
        wardInfo = { label: w.label, spec: w.ward, badge: w.badge, targetUid: w.targetUid, lethal: w.lethal };
      }
    }
    out.push(unitOption(S, s, lane, wardInfo));
  };
  const pushB = (s: Side) => {
    if (isBaseTrickImmune(S, s, side, opts.fromTrick)) return;
    const k = baseKey(s);
    if (opts.excludeKeys?.has(k)) return;
    let wardInfo: { label?: string; spec?: WardSpec; badge?: string; targetUid?: number; lethal?: boolean } | undefined;
    if (enforceWard) {
      const w = canAffordWardForTarget(S, side, k, opts);
      if (!w.ok) return;
      if (w.ward) {
        wardInfo = { label: w.label, spec: w.ward, badge: w.badge, targetUid: w.targetUid, lethal: w.lethal };
      }
    }
    out.push({
      key: k,
      kind: 'base',
      side: s,
      label: `${BASE_WORD[s]}${wardInfo?.label ? ` [${wardInfo.label}]` : ''}`,
      ...(wardInfo?.label ? { wardCostLabel: wardInfo.label } : {}),
      ...(wardInfo?.spec ? { wardSpec: wardInfo.spec } : {}),
      ...(wardInfo?.badge ? { wardBadgeText: wardInfo.badge } : {}),
      ...(wardInfo?.targetUid ? { wardTargetUid: wardInfo.targetUid } : {}),
      ...(wardInfo?.lethal ? { wardLethal: true } : {}),
    });
  };
  switch (scope) {
    case 'any':
      for (const { side: s, lane, u } of allUnits(S)) pushU(s, lane, u);
      pushB('B');
      pushB('P');
      break;
    case 'enemy':
      for (const { lane, u } of unitsOf(S, opp)) pushU(opp, lane, u);
      pushB(opp);
      break;
    case 'enemyUnit':
      for (const { lane, u } of unitsOf(S, opp)) pushU(opp, lane, u);
      break;
    case 'ownUnit':
      for (const { lane, u } of unitsOf(S, side)) pushU(side, lane, u);
      break;
    case 'otherOwnUnit':
      for (const { lane, u } of unitsOf(S, side)) pushU(side, lane, u);
      break;
    case 'anyUnit':
    case 'otherUnit':
      for (const { side: s, lane, u } of allUnits(S)) pushU(s, lane, u);
      break;
    case 'lowestAtkEnemy': {
      const enemies = unitsOf(S, opp).filter((x) => allowUnit(opp, x.u));
      if (!enemies.length) break;
      const minA = Math.min(...enemies.map((x) => effAtk(S, opp, x.u)));
      for (const x of enemies) {
        if (effAtk(S, opp, x.u) === minA) pushU(opp, x.lane, x.u);
      }
      break;
    }
    case 'lowestHpEnemy': {
      const enemies = unitsOf(S, opp).filter((x) => allowUnit(opp, x.u));
      if (!enemies.length) break;
      const minH = Math.min(...enemies.map((x) => effHp(S, opp, x.u)));
      for (const x of enemies) {
        if (effHp(S, opp, x.u) === minH) pushU(opp, x.lane, x.u);
      }
      break;
    }
    case 'lowestHpEnemyOrBase': {
      const enemies = unitsOf(S, opp).filter((x) => allowUnit(opp, x.u));
      const baseAllowed = !isBaseTrickImmune(S, opp, side, opts.fromTrick);
      const baseHp = baseAllowed ? S.players[opp].hp : Infinity;
      const minUnitH = enemies.length ? Math.min(...enemies.map((x) => effHp(S, opp, x.u))) : Infinity;
      const minH = Math.min(minUnitH, baseHp);
      if (minH === Infinity) break;
      for (const x of enemies) {
        if (effHp(S, opp, x.u) === minH) pushU(opp, x.lane, x.u);
      }
      if (baseAllowed && baseHp === minH) pushB(opp);
      break;
    }
  }
  return out;
}

function pushThenTasks(S: GameState, t: Task) {
  if (!t.then || !t.then.length) return;
  const subs: Task[] = t.then.map((sub) => ({
    ...sub,
    side: t.side,
    lane: t.lane,
    uid: t.uid,
    src: sub.src || t.src,
    sourceCardKey: t.sourceCardKey,
    sourceType: t.sourceType,
    fromTrick: t.fromTrick,
    isPurplePlay: t.isPurplePlay,
    wardPaidUids: t.wardPaidUids,
    sourceLifesteal: t.sourceLifesteal,
    priorPlayedThisRound: t.priorPlayedThisRound,
    trickDmgBonus: t.trickDmgBonus,
  }));
  pushSeq(S, subs);
}

function resolveBroadcastUnits(
  S: GameState,
  side: Side,
  t: Task,
  scope: TargetScope,
  includeTrickImmune = false
): { side: Side; lane: number; u: UnitInstance }[] {
  const opp = other(side);
  const myLane = findUnitLane(S, side, t.uid, t.lane) ?? t.lane ?? 0;
  const filterTrick = (list: { side: Side; lane: number; u: UnitInstance }[]) =>
    t.fromTrick && !includeTrickImmune ? list.filter((x) => !isUnitTrickImmune(S, x.side, x.u, side, true)) : list;
  switch (scope) {
    case 'self': {
      const u = findUnit(S, t);
      const l = findUnitLane(S, side, t.uid, t.lane);
      return u && l ? [{ side, lane: l, u }] : [];
    }
    case 'playedUnit': {
      if (!t.targetSide) return [];
      if (t.targetUid != null) {
        const idx = S.players[t.targetSide].lanes.findIndex((x) => x && x.uid === t.targetUid);
        if (idx >= 0) return [{ side: t.targetSide, lane: idx + 1, u: S.players[t.targetSide].lanes[idx]! }];
      }
      if (t.targetLane) {
        const tu = S.players[t.targetSide].lanes[t.targetLane - 1];
        if (tu) return [{ side: t.targetSide, lane: t.targetLane, u: tu }];
      }
      return [];
    }
    case 'sameLaneEnemy': {
      if (t.targetSide && t.targetLane) {
        const tu = S.players[t.targetSide].lanes[t.targetLane - 1];
        if (tu && (t.targetUid == null || tu.uid === t.targetUid)) {
          return filterTrick([{ side: t.targetSide, lane: t.targetLane, u: tu }]);
        }
        if (t.targetUid != null) {
          const foundIdx = S.players[t.targetSide].lanes.findIndex((x) => x && x.uid === t.targetUid);
          if (foundIdx >= 0) {
            return filterTrick([{ side: t.targetSide, lane: foundIdx + 1, u: S.players[t.targetSide].lanes[foundIdx]! }]);
          }
        }
        return [];
      }
      if (!myLane) return [];
      const eu = S.players[opp].lanes[myLane - 1];
      return eu ? filterTrick([{ side: opp, lane: myLane, u: eu }]) : [];
    }
    case 'adjacentEnemy': {
      if (!myLane) return [];
      const out: { side: Side; lane: number; u: UnitInstance }[] = [];
      for (const l of [myLane - 1, myLane + 1]) {
        if (l >= 1 && l <= RULES.LANES) {
          const eu = S.players[opp].lanes[l - 1];
          if (eu) out.push({ side: opp, lane: l, u: eu });
        }
      }
      return filterTrick(out);
    }
    case 'allEnemyUnits':
    case 'allEnemies':
      return filterTrick(unitsOf(S, opp));
    case 'allOwnUnits':
      return unitsOf(S, side);
    case 'allOtherOwnUnits':
      return unitsOf(S, side).filter((x) => x.u.uid !== t.uid);
    case 'allUnits':
    case 'everything':
      return filterTrick(allUnits(S));
    case 'adjacentOwn': {
      if (!myLane) return [];
      const out: { side: Side; lane: number; u: UnitInstance }[] = [];
      for (const l of [myLane - 1, myLane + 1]) {
        if (l >= 1 && l <= RULES.LANES) {
          const u = S.players[side].lanes[l - 1];
          if (u) out.push({ side, lane: l, u });
        }
      }
      return out;
    }
    case 'leftOwn': {
      if (!myLane) return [];
      return unitsOf(S, side).filter((x) => (side === 'B' ? x.lane < myLane : x.lane > myLane));
    }
    case 'leftmostEnemy': {
      for (const l of leftToRightLanes(side)) {
        const eu = S.players[opp].lanes[l - 1];
        if (eu) return filterTrick([{ side: opp, lane: l, u: eu }]);
      }
      return [];
    }
    case 'greatestAndLowestAtkEnemy': {
      const enemies = filterTrick(unitsOf(S, opp));
      if (!enemies.length) return [];
      const atks = enemies.map((x) => effAtk(S, opp, x.u));
      const maxA = Math.max(...atks);
      const minA = Math.min(...atks);
      return enemies.filter((x) => {
        const a = effAtk(S, opp, x.u);
        return a === maxA || a === minA;
      });
    }
    default:
      return [];
  }
}

function applyStatModToUnit(S: GameState, side: Side, lane: number, u: UnitInstance, t: Task, srcName: string) {
  if (t.side && isUnitTrickImmune(S, side, u, t.side, t.fromTrick)) {
    log(S, `${NAME(u, S)} is unaffected by enemy tricks.`);
    return;
  }
  const tracePrevAtk = activeTraceListener ? effAtk(S, side, u) : 0;
  const tracePrevHp = activeTraceListener ? Math.max(0, effHp(S, side, u)) : 0;
  let traceAtkDelta = 0;
  let traceHpDelta = 0;
  const traceTraitsAdded: string[] = [];
  let traceIsSet = false;
  let traceClearHp = false;
  let traceSwapStats = false;

  let deltaAtk = t.atk ?? 0;
  let deltaHp = t.hp ?? 0;

  if (t.multiTargetPenaltyAtk != null) {
    const ud = unitDef(u, S);
    const isMulti =
      isPiercing(S, side, lane, u) ||
      (!u.cantMultiTarget &&
        !!(
          ud?.cleaveAdjacent ||
          ud?.cleaveRightUnit ||
          ud?.cleaveLeftUnit ||
          ud?.attackAdjacentLanes ||
          ud?.attackOnlyAdjacentLanes ||
          ud?.attackAllLanes
        ));
    if (isMulti) deltaAtk = t.multiTargetPenaltyAtk;
  }
  if (t.atkPerDiscardUnit) {
    const cnt = S.players[side].discard.filter((c) => activeCards(S)[c.key]?.type === 'unit').length;
    deltaAtk += cnt * t.atkPerDiscardUnit;
  }
  if (t.atkPerHandCard) {
    deltaAtk += S.players[side].hand.length * t.atkPerHandCard;
  }
  if (t.hpPerHandCard) {
    deltaHp += S.players[side].hand.length * t.hpPerHandCard;
  }
  if (t.atkPerOtherPlayedThisRound) {
    const othersPlayed = Math.max(0, (S.playedThisRound?.[side] ?? 1) - 1);
    deltaAtk += othersPlayed * t.atkPerOtherPlayedThisRound;
  }
  if (t.atkPerOtherAlly) {
    const otherAllies = unitsOf(S, side).filter((x) => x.u.uid !== u.uid).length;
    deltaAtk += otherAllies * t.atkPerOtherAlly;
  }
  if (t.atkPerUnspentEggs) {
    deltaAtk += S.eggs[side] * t.atkPerUnspentEggs;
  }
  if (t.dmgDealt != null && t.t === 'jabbaReduceAtk') {
    deltaAtk = -t.dmgDealt;
  }
  if (t.clearHpCounters) {
    const baseHp = activeCards(S)[u.key].hp ?? 1;
    u.hp = baseHp;
    u.tmpHp = 0;
    traceClearHp = true;
    log(S, `${srcName} removes all Hp counters on ${NAME(u, S)} (now ${baseHp} Hp).`);
  }
  if (t.setToBaseHp) {
    const baseHp = activeCards(S)[u.key].hp ?? 1;
    const pb = passiveBonus(S, side, u);
    u.hp = baseHp - pb.hp;
    u.tmpHp = 0;
    traceClearHp = true;
    log(S, `${srcName} sets ${NAME(u, S)}'s Hp to its base Hp (${baseHp}).`);
  }
  if (t.swapStats) {
    const curAtk = effAtk(S, side, u);
    const curHp = Math.max(0, effHp(S, side, u));
    const pb = passiveBonus(S, side, u);
    applyAtkMod(S, side, u, { kind: 'set', amount: Math.max(0, curHp - pb.atk) });
    u.hp = curAtk - pb.hp - (u.tmpHp || 0);
    pushUnitEffect(u, { source: srcName, text: 'Swapped Atk|Hp' });
    traceSwapStats = true;
    log(S, `${srcName} swaps ${NAME(u, S)}'s Atk and Hp.`);
  }
  if (t.setAtk != null) {
    applyAtkMod(S, side, u, { kind: 'set', amount: Math.max(0, t.setAtk) });
    traceIsSet = true;
  }
  if (t.setHp != null) {
    const pb = passiveBonus(S, side, u);
    u.hp = t.setHp - pb.hp;
    u.tmpHp = 0;
    traceIsSet = true;
  }
  if (t.setAtk != null || t.setHp != null) {
    const txt =
      t.setAtk != null && t.setHp != null
        ? `Set to ${t.setAtk}|${t.setHp}`
        : t.setAtk != null
          ? `Set Atk to ${t.setAtk}`
          : `Set Hp to ${t.setHp}`;
    pushUnitEffect(u, { source: srcName, text: txt });
    log(S, `${srcName}: ${NAME(u, S)} ${txt.toLowerCase()}.`);
  }
  if (t.minAtk != null) {
    const cur = effAtk(S, side, u);
    if (cur < t.minAtk) {
      const diff = t.minAtk - cur;
      applyAtkMod(S, side, u, { kind: 'add', amount: diff });
      traceAtkDelta += diff;
      pushUnitEffect(u, { source: srcName, text: `Raised Atk to ${t.minAtk}` });
    }
  }
  if (t.minHp != null) {
    const cur = effHp(S, side, u);
    if (cur < t.minHp) {
      const diff = t.minHp - cur;
      u.hp += diff;
      traceHpDelta += diff;
      pushUnitEffect(u, { source: srcName, text: `Raised Hp to ${t.minHp}` });
    }
  }
  if (deltaAtk !== 0 || deltaHp !== 0) {
    if (t.temporary) {
      if (deltaAtk !== 0) applyAtkMod(S, side, u, { kind: 'add', amount: deltaAtk, expiresEndOfRound: true });
      u.tmpHp = (u.tmpHp || 0) + deltaHp;
      pushUnitEffect(u, { source: srcName, text: formatStatEffect(deltaAtk, deltaHp, 'this round'), temporary: true });
    } else {
      if (deltaAtk !== 0) applyAtkMod(S, side, u, { kind: 'add', amount: deltaAtk });
      u.hp += deltaHp;
      pushUnitEffect(u, { source: srcName, text: formatStatEffect(deltaAtk, deltaHp) });
    }
    traceAtkDelta += deltaAtk;
    traceHpDelta += deltaHp;
    log(S, `${NAME(u, S)} gets ${formatStatEffect(deltaAtk, deltaHp)}${t.temporary ? ' this round' : ''}.`);
  }
  if (t.nextRoundHp) {
    u.nextRoundHpBuff = (u.nextRoundHpBuff || 0) + t.nextRoundHp;
    log(S, `${NAME(u, S)} will gain +${t.nextRoundHp} Hp next round.`);
  }
  if (t.dmgImmuneThisRound) {
    u.dmgImmuneRound = S.round;
    traceTraitsAdded.push('Damage-immune');
    log(S, `${NAME(u, S)} cannot take damage this round.`);
  }
  if (t.cantMultiTarget) {
    u.cantMultiTarget = true;
    u.pierce = false;
    pushUnitEffect(u, { source: srcName, text: "This can't attack multiple targets" });
    traceTraitsAdded.push("Can't multi-target");
    log(S, `${NAME(u, S)} gains "This can't attack multiple targets".`);
  }
  if (t.cantDamageBase) {
    u.cantDamageBase = true;
    pushUnitEffect(u, { source: srcName, text: `Can't attack ${BASE_WORD[other(side)]}` });
    traceTraitsAdded.push(`Can't attack ${BASE_WORD[other(side)]}`);
  }
  if (t.grantTraits && t.grantTraits.length) {
    const targetArr = t.temporary ? (u.tmpTraits = u.tmpTraits || []) : (u.grantedTraits = u.grantedTraits || []);
    for (const tr of t.grantTraits) {
      if (tr === 'bubble') {
        // Non-stacking: granting Bubble to a unit that already has Bubble has no effect
        if (!u.bubble) {
          u.bubble = true;
          pushUnitEffect(u, { source: srcName, text: 'Bubble' });
          traceTraitsAdded.push('Bubble');
          log(S, `${NAME(u, S)} gains Bubble.`);
        }
        continue;
      }
      if (tr === 'lifesteal') {
        if (!hasLifesteal(u, S)) {
          if (t.temporary) {
            if (!targetArr.includes('lifesteal')) targetArr.push('lifesteal');
          } else {
            u.lifesteal = true;
          }
          pushUnitEffect(u, { source: srcName, text: 'Lifesteal', temporary: t.temporary });
          traceTraitsAdded.push('Lifesteal');
          log(S, `${NAME(u, S)} gains Lifesteal.`);
        }
        continue;
      }
      if (!targetArr.includes(tr)) targetArr.push(tr);
      const trLabel = tr[0].toUpperCase() + tr.slice(1);
      pushUnitEffect(u, { source: srcName, text: trLabel, temporary: t.temporary });
      traceTraitsAdded.push(trLabel);
    }
  }
  if (t.grantWard) {
    u.ward = { ...t.grantWard };
    const badge = formatWardBadge(t.grantWard);
    pushUnitEffect(u, { source: srcName, text: `Ward ${badge}` });
    traceTraitsAdded.push(`Ward ${badge}`);
    log(S, `${NAME(u, S)} gains Ward (${formatExtraCost(t.grantWard, other(side))}).`);
  }
  if (t.rallySelfDmg) {
    u.rallySelfDmg = (u.rallySelfDmg || 0) + t.rallySelfDmg;
    traceTraitsAdded.push(`Rally -${t.rallySelfDmg}❤`);
    log(S, `${NAME(u, S)} gains "Rally: deal -${t.rallySelfDmg} Hp to this".`);
  }
  if (t.reviveOnce) {
    u.reviveOnce = true;
    traceTraitsAdded.push('Second life');
    log(S, `${NAME(u, S)} gains Second life.`);
  }
  if (
    traceAtkDelta !== 0 ||
    traceHpDelta !== 0 ||
    traceTraitsAdded.length > 0 ||
    traceIsSet ||
    traceClearHp ||
    traceSwapStats
  ) {
    traceRecordStatDelta(S, side, lane, u, tracePrevAtk, tracePrevHp, {
      atkDelta: traceAtkDelta,
      hpDelta: traceHpDelta,
      traitsAdded: traceTraitsAdded,
      temporary: !!t.temporary,
      isSet: traceIsSet,
      clearHp: traceClearHp,
      swapStats: traceSwapStats,
    });
  }
  if (t.stun) {
    applyStunToUnit(S, side, lane, !!t.stunNextRound, srcName);
  }
  if (t.bonusAttackAfter) {
    pushSeq(S, [{ t: 'bonusAttack', side, lane, uid: u.uid, src: srcName }]);
  }
  if (t.minAtkAfterBuff != null && effAtk(S, side, u) >= t.minAtkAfterBuff) {
    pushSeq(S, [{ t: 'draw', side: t.side!, n: 1, src: srcName }]);
  }
}

function checkWizardTriggers(S: GameState, side: Side) {
  if (S.maxEggs[side] < 8) return;
  S.players[side].lanes.forEach((u, i) => {
    if (u && unitEffKey(u) === 'wizard' && !u.wizardTriggered) {
      u.wizardTriggered = true;
      const prevA = effAtk(S, side, u);
      const prevH = Math.max(0, effHp(S, side, u));
      applyAtkMod(S, side, u, { kind: 'add', amount: 2 });
      u.hp += 2;
      pushUnitEffect(u, { source: 'Wizard', text: '+2|+2' });
      traceRecordStatDelta(S, side, i + 1, u, prevA, prevH, { atkDelta: 2, hpDelta: 2 });
      log(S, 'Wizard reaches 8 eggs and gets +2|+2!');
    }
  });
}

/**
 * Build all Purple on-play tasks (Play:, Boost, Surge, Scout:, Chain:) for a played or summoned card.
 * Shared `wardPaidUids` ensures a single card/ability hitting the same Ward unit multiple times pays Ward once.
 */
function buildPurpleOnPlayTasks(
  S: GameState,
  opts: {
    side: Side;
    cardKey: string;
    uid: number;
    lane?: number;
    cardType: CardType;
    priorPlayed: number;
    spentResource: number;
    fromTrick?: boolean;
    trickKey?: string;
    trickDmgBonus?: number;
    preChoice?: string;
    srcOverride?: string;
    isSummon?: boolean;
    skipPlayTrigger?: boolean;
  }
): Task[] {
  const d = activeCards(S)[opts.cardKey];
  if (!d || opts.skipPlayTrigger) return [];
  const tasks: Task[] = [];
  const wardPaidUids: number[] = [];
  const srcName = opts.srcOverride || d.name;

  const wrapPurple = (spec: TaskSpec, usePreChoice = false): Task => ({
    ...spec,
    side: opts.side,
    lane: opts.lane,
    uid: opts.uid,
    src: spec.src || srcName,
    sourceCardKey: opts.cardKey,
    sourceType: opts.cardType,
    isPurplePlay: true,
    wardPaidUids,
    priorPlayedThisRound: opts.priorPlayed,
    ...(opts.fromTrick ? { fromTrick: true, trickDmgBonus: opts.trickDmgBonus ?? 0 } : {}),
    ...(usePreChoice && opts.trickKey ? { trickKey: opts.trickKey } : {}),
    ...(usePreChoice && opts.preChoice ? { choice: opts.preChoice } : {}),
    ...(opts.cardKey === 'jumbled_hatchlings' ? { amount2: opts.spentResource } : {}),
  });

  let preChoiceUsed = false;

  if (d.boost) {
    tasks.push({
      t: 'chooseBoost',
      side: opts.side,
      lane: opts.lane,
      uid: opts.uid,
      key: opts.cardKey,
      cardType: opts.cardType,
      baseCostPaid: opts.spentResource,
      priorPlayedThisRound: opts.priorPlayed,
      fromTrick: opts.fromTrick,
      trickKey: opts.trickKey,
      trickDmgBonus: opts.trickDmgBonus,
      preChoice: opts.preChoice,
      wardPaidUids,
      src: srcName,
      sourceCardKey: opts.cardKey,
      sourceType: opts.cardType,
      isPurplePlay: true,
      isTargetedTrick: !!opts.trickKey,
      skipQuestCostRecord: !!opts.srcOverride,
    });
    preChoiceUsed = true;
  } else if (d.play) {
    tasks.push(wrapPurple(d.play, true));
    preChoiceUsed = true;
  }

  if (d.surge && isSurgeCondMet(roundPeakEggs(S, opts.side), d.surge.minResources)) {
    tasks.push(wrapPurple(d.surge.task, !preChoiceUsed));
    preChoiceUsed = true;
  }
  if (d.scout && isScoutCondMet(opts.priorPlayed)) {
    tasks.push(wrapPurple(d.scout, !preChoiceUsed));
    preChoiceUsed = true;
  }
  const chainSpec = normalizeChainSpec(d.chain);
  if (chainSpec && isChainCondMet(opts.priorPlayed, chainSpec.minCards)) {
    tasks.push(wrapPurple(chainSpec.task, !preChoiceUsed));
    preChoiceUsed = true;
  }

  return tasks;
}

export function canUseSigil(S: GameState, side: Side, slotIdx: number): boolean {
  if (S.winner || S.pending) return false;
  if (S.turn !== side || S.passed[side]) return false;
  // Allowed during Action OR active React turn; NOT allowed to enter React or during reactEntry
  if (!(S.phase === 'play' || (S.phase === 'react' && S.reactStarted))) return false;
  if (slotIdx < 0 || slotIdx >= RULES.SIGIL_SLOTS) return false;
  const s = S.players[side].sigils[slotIdx];
  if (!s || s.sigilType !== 'charge' || typeof s.cd !== 'number' || s.cd <= 0) return false;
  const useSpec = activeCards(S)[s.key]?.use;
  if (!useSpec) return false;
  const maxUses = useSpec.usesPerRound ?? 1;
  const used = s.usedRound === S.round ? (s.usesThisRound ?? 0) : 0;
  if (used >= maxUses) return false;
  if (useSpec.cost && !canAffordExtraCost(S, side, useSpec.cost)) return false;
  if (useSpec.cond && !evalCondition(S, side, { uid: s.uid }, useSpec.cond, useSpec.condVal)) return false;
  // If Use: requires a target, ensure at least one legal target exists (Teal trigger -> Ward bypassed)
  const ut = useSpec.task;
  if (ut.scope && isTargetedScope(ut.scope)) {
    const opts = scopeOptions(S, side, ut.scope, {
      maxAtk: ut.maxAtk,
      minAtk: ut.minAtk,
      exactAtk: ut.exactAtk,
      maxCombinedStats: ut.maxCombinedStats,
      notPlayedThisRound: ut.notPlayedThisRound,
    });
    if (!opts.length) return false;
  }
  return true;
}

function isSingleTargetTrick(d: (typeof CARDS)[string] | undefined): boolean {
  if (!d || d.type !== 'trick' || !d.play || d.boost) return false;
  const pt = d.play.t;
  if (
    pt === 'damageAny' ||
    pt === 'allakaBam' ||
    pt === 'buffPig' ||
    pt === 'didgeridork' ||
    pt === 'kingSmackXxl' ||
    pt === 'makeCopies' ||
    pt === 'flockOfBirds' ||
    pt === 'stealUnit'
  ) {
    return true;
  }
  if (pt === 'dealDamage' || pt === 'siphon') {
    return isTargetedScope(d.play.scope) && !d.play.chainAmounts && !d.play.repeat && !d.play.repeatPerPlayedThisRound;
  }
  if (pt === 'modStats') {
    return isTargetedScope(d.play.scope) && !d.play.dualDiff;
  }
  if (pt === 'stunUnit' || pt === 'recallTarget' || pt === 'destroyTarget') {
    return isTargetedScope(d.play.scope);
  }
  return false;
}

// ---------------------------------------------------------------- tasks
const TARGETED_TRICK_TASKS = new Set(['damageAny', 'allakaBam', 'buffPig', 'didgeridork', 'kingSmackXxl', 'makeCopies', 'flockOfBirds', 'stealUnit']);

const TASKS: Record<string, (S: GameState, t: Task) => { ask: PendingPrompt } | void> = {
  roundStart(S) {
    if (S.round > 0) S.first = other(S.first);
    // Magician Blues: you always go second each round
    const bSecond = unitsOf(S, 'B').some((x) => unitDef(x.u, S)?.alwaysGoSecond);
    const pSecond = unitsOf(S, 'P').some((x) => unitDef(x.u, S)?.alwaysGoSecond);
    if (bSecond && !pSecond) S.first = 'P';
    else if (pSecond && !bSecond) S.first = 'B';

    S.round++;
    // Advanced Rules B.6: Round 20 Limit — automatically ends in a tie
    if (S.round >= RULES.MAX_ROUNDS) {
      S.phase = 'over';
      S.winner = 'draw';
      S.endReason = 'round_limit';
      S.stack = [];
      S.pending = null;
      log(S, `--- Round ${S.round} --- Round 20 limit reached. Game ends in a tie!`);
      return;
    }
    S.phase = 'play';
    S.reactStarted = false;
    S.playedThisRound = { B: 0, P: 0 };
    S.playedFromHandThisRound = { B: 0, P: 0 };
    S.unitsPlayedThisRound = { B: 0, P: 0 };
    S.drawnThisRound = { B: 0, P: 0 };
    S.eggsSpentThisRound = { B: 0, P: 0 };
    S.roundCostAuras = { B: [], P: [] };
    S.extraTurn = { B: false, P: false };
    S.roundCardCap = { B: S.nextRoundCardCap?.B ?? null, P: S.nextRoundCardCap?.P ?? null };
    S.nextRoundCardCap = { B: null, P: null };
    S.eggs = { B: S.round, P: S.round };
    S.maxEggs = { B: S.round, P: S.round };
    for (const side of ['B', 'P'] as Side[]) {
      const bonus = S.nextRoundEggs?.[side] || 0;
      if (bonus !== 0) {
        S.eggs[side] = Math.max(0, S.eggs[side] + bonus);
        S.maxEggs[side] = Math.max(0, S.maxEggs[side] + bonus);
        const absB = Math.abs(bonus);
        const resWord = side === 'B' ? 'egg' : 'snout';
        log(S, `${S.players[side].name} ${bonus > 0 ? 'gains +' : 'loses '}${absB} ${resWord}${absB > 1 ? 's' : ''} for this round.`);
      }
      const heal = S.nextRoundBaseHeal?.[side] || 0;
      if (heal > 0) {
        S.players[side].hp += heal;
        if (activeTraceListener && activeTraceTaskBuffer) {
          activeTraceTaskBuffer.baseHeals.push({ side, amount: heal, hpAfter: S.players[side].hp });
        }
        log(S, `${BASE_WORD[side]} gains +${heal} Hp (${S.players[side].hp} total).`);
      }
      // Scary Red: discard cards marked for discard on this round
      const P = S.players[side];
      for (let i = P.hand.length - 1; i >= 0; i--) {
        if (P.hand[i].discardOnRound === S.round) {
          const disc = P.hand.splice(i, 1)[0];
          discardFrom(S, side, disc, 'hand');
          log(S, `${P.name} discards ${activeCards(S)[originalCardKey(disc)].name} (Scary Red).`);
        }
      }
    }
    S.nextRoundEggs = { B: 0, P: 0 };
    S.nextRoundBaseHeal = { B: 0, P: 0 };
    S.peakEggsThisRound = { B: S.maxEggs.B, P: S.maxEggs.P };
    // Poached eggs: apply next-round Hp buffs to surviving units
    for (const { u, side: uSide, lane: uLane } of allUnits(S)) {
      if (u.nextRoundHpBuff && u.nextRoundHpBuff > 0) {
        const prevA = effAtk(S, uSide, u);
        const prevH = Math.max(0, effHp(S, uSide, u));
        const buffAmt = u.nextRoundHpBuff;
        u.hp += buffAmt;
        pushUnitEffect(u, { source: 'Poached eggs', text: `+${buffAmt} Hp` });
        traceRecordStatDelta(S, uSide, uLane, u, prevA, prevH, { atkDelta: 0, hpDelta: buffAmt });
        log(S, `${NAME(u, S)} gains +${buffAmt} Hp.`);
        u.nextRoundHpBuff = 0;
      }
    }
    S.roundBeforeCombatTasks = [];
    S.passed = { B: false, P: false };
    S.firstPass = null;
    const ms = mainMs(S, S.round);
    S.timer.kind = null;
    S.timer.side = null;
    S.timer.deadline = null;
    S.timer.key = null;
    S.timer.cap.main = ms;
    S.timer.rem.main = { B: ms, P: ms };
    S.turn = S.first;
    emit(S, { k: 'roundStart', round: S.round });
    log(S, `--- Round ${S.round} --- ${S.players[S.first].name} goes first.`);
    const tasks: Task[] = [];
    // Both players draw their start-of-round card simultaneously (first player still checked first for rules/triggers)
    tasks.push({ t: 'draw', side: S.first, to: 'both', n: RULES.DRAW_PER_ROUND, sor: true });
    // Advanced Rules B.2: Rally triggers — Birds/Pigs in combat lane order (tie: enteredSeq), then Sigils by enteredSeq
    const sorEntries = collectBoardTriggerEntries(S, 'sor');
    // Include granted Rally self-damage (Matey, Poison cloud) as unit entries BEFORE sigils
    for (const side of ['B', 'P'] as Side[]) {
      S.players[side].lanes.forEach((u, i) => {
        if (u && u.rallySelfDmg && u.rallySelfDmg > 0) {
          sorEntries.push({
            kind: 'unit',
            lane: i + 1,
            seq: enterOrder(u),
            task: {
              t: 'dealDamage',
              scope: 'self',
              amount: u.rallySelfDmg,
              side,
              lane: i + 1,
              uid: u.uid,
              src: 'Rally',
              traceHook: 'rally',
              traceSrc: NAME(u, S),
            },
          });
        }
      });
    }
    tasks.push(...sortTriggerEntries(sorEntries, S.reverseCombatRound === S.round));
    pushSeq(S, tasks);
  },

  roundEnd(S) {
    S.roundBeforeCombatTasks = [];
    S.unspentLastRound = { B: S.eggs.B, P: S.eggs.P };
    S.destroyedLastRound = { B: S.destroyedRound?.B === S.round, P: S.destroyedRound?.P === S.round };
    S.baseDmgLastRound = { B: S.baseDmgRound?.B === S.round, P: S.baseDmgRound?.P === S.round };
    S.nextTrickDmgBonus = { B: 0, P: 0 };
    S.roundCostAuras = { B: [], P: [] };
    S.extraTurn = { B: false, P: false };

    // Queen pig: carry over up to N unspent snouts/eggs to next round
    for (const side of ['B', 'P'] as Side[]) {
      const carryCap = unitsOf(S, side).reduce((sum, x) => sum + (unitDef(x.u, S)?.carryOverEggs ?? 0), 0);
      if (carryCap > 0 && S.eggs[side] > 0) {
        const carry = Math.min(carryCap, S.eggs[side]);
        if (!S.nextRoundEggs) S.nextRoundEggs = { B: 0, P: 0 };
        S.nextRoundEggs[side] += carry;
        log(S, `${S.players[side].name} carries over ${carry} unspent ${side === 'B' ? 'egg' : 'snout'}${carry > 1 ? 's' : ''}.`);
      }
      if (S.nextUnitBuff) {
        S.nextUnitBuff[side] = S.nextUnitBuff[side].filter((b) => !b.roundOnly);
      }
      if (S.nextCostMods) {
        S.nextCostMods[side] = S.nextCostMods[side].filter((m) => !m.roundOnly);
      }
      for (const c of S.players[side].hand) {
        if (c.roundCostDelta && c.roundCostDelta.round <= S.round) c.roundCostDelta = undefined;
      }
    }

    // B.1.5a: All Countdown sigils lose 1 countdown simultaneously, destroying any at 0 and queuing their Finale: triggers
    const ticked: { side: Side; idx: number; s: SigilInstance }[] = [];
    const expiring: { side: Side; idx: number; s: SigilInstance; seq: number }[] = [];
    for (const side of ['B', 'P'] as Side[]) {
      S.players[side].sigils.forEach((s, i) => {
        if (!s || s.sigilType !== 'countdown' || typeof s.cd !== 'number') return;
        s.cd--;
        ticked.push({ side, idx: i, s });
        if (s.cd <= 0) expiring.push({ side, idx: i, s, seq: enterOrder(s) });
      });
    }
    for (const { side, idx, s } of ticked) {
      if (activeTraceListener && activeTraceTaskBuffer) {
        activeTraceTaskBuffer.sigilTicks.push({
          side,
          key: s.key,
          prevCd: (s.cd as number) + 1,
          cd: Math.max(0, s.cd as number),
          sigilType: s.sigilType,
        });
      }
      emit(S, { k: 'sigilCd', side, slot: idx, key: s.key, uid: s.uid, cd: Math.max(0, s.cd as number) });
    }
    expiring.sort((a, b) => a.seq - b.seq);
    const expiryTasks: Task[] = [];
    for (const { side, idx, s } of expiring) {
      const P = S.players[side];
      P.discard.push({ uid: s.uid, key: s.key });
      P.sigils[idx] = null;
      if (activeTraceListener && activeTraceTaskBuffer) {
        activeTraceTaskBuffer.sigilDestroys.push({ side, key: s.key, expired: true });
      }
      emit(S, { k: 'sigilDestroy', side, slot: idx, key: s.key });
      log(S, `${activeCards(S)[s.key].name} expires.`);
      if (activeCards(S)[s.key].death) {
        expiryTasks.push({
          ...activeCards(S)[s.key].death!,
          side,
          uid: s.uid,
          src: activeCards(S)[s.key].name,
          sourceCardKey: s.key,
          sourceType: 'sigil',
          traceHook: 'finale',
          markedUid: s.markedUid,
          storedUnit: s.storedUnit,
        });
      }
    }

    // B.1.5b: Expire temporary "this round" modifiers, Repel/Stun, and return temporary Take control of units (A.3.7d)
    for (const { u } of allUnits(S)) {
      ensureAtkModsInit(u);
      u.atkMods = u.atkMods!.filter((m) => !m.expiresEndOfRound);
      syncCachedAtk(u);
      u.tmpHp = 0;
      u.tmpTraits = [];
      u.dmgImmuneRound = 0;
      if (u.effects && u.effects.length) {
        u.effects = u.effects.filter((ef) => !ef.temporary);
      }
    }
    // Reset round-scoped quests (e.g. Speed dating)
    for (const s of S.players.B.sigils) {
      if (s && s.key === 'speed_dating') s.progress = 0;
    }

    // A.3.7d: Return temporary controlled units (DJ pig, Pig plot potion) to owner's left-most open lane,
    // or destroy them (sending to owner's discard) if all of the owner's lanes are full.
    const stolenToReturn: { curSide: Side; lane: number; origSide: Side; u: UnitInstance }[] = [];
    for (const side of ['B', 'P'] as Side[]) {
      S.players[side].lanes.forEach((u, i) => {
        if (u && u.stolenFrom) {
          stolenToReturn.push({ curSide: side, lane: i + 1, origSide: u.stolenFrom, u });
        }
      });
    }
    const stolenFullDestroy: { side: Side; lane: number }[] = [];
    for (const item of stolenToReturn) {
      const origP = S.players[item.origSide];
      const origLane = item.u.stolenFromLane;
      const dest =
        S.isV4Preview && origLane != null && origLane >= 1 && origLane <= RULES.LANES && !origP.lanes[origLane - 1]
          ? origLane
          : leftToRightLanes(item.origSide).find((l) => !origP.lanes[l - 1]) ?? null;
      if (dest) {
        S.players[item.curSide].lanes[item.lane - 1] = null;
        item.u.stolenFrom = undefined;
        item.u.stolenFromLane = undefined;
        origP.lanes[dest - 1] = item.u;
        emit(S, {
          k: 'unitMove',
          uid: item.u.uid,
          key: item.u.key,
          fromSide: item.curSide,
          fromLane: item.lane,
          side: item.origSide,
          lane: dest,
        });
        log(S, `${NAME(item.u, S)} returns to ${origP.name}'s lane ${dest}.`);
      } else if (S.isV4Preview) {
        // V4 Take control rule: if all owner lanes are full, move to owner's discard without counting as destroyed
        S.players[item.curSide].lanes[item.lane - 1] = null;
        item.u.stolenFrom = undefined;
        item.u.stolenFromLane = undefined;
        if (!item.u.token) {
          origP.discard.push(toOriginalCard(item.u));
        }
        emit(S, {
          k: 'destroy',
          side: item.curSide,
          lane: item.lane,
          key: item.u.key,
          uid: item.u.uid,
          origOwner: item.origSide,
          vanished: !!item.u.token,
        });
        log(S, `${NAME(item.u, S)} has no open lane to return to and goes to ${origP.name}'s discard pile.`);
      } else {
        stolenFullDestroy.push({ side: item.curSide, lane: item.lane });
      }
    }
    if (stolenFullDestroy.length) {
      destroyUnitsBatch(S, stolenFullDestroy, { byEffect: true });
    }
    pushSeq(S, [...expiryTasks, { t: 'roundStart' }]);
  },

  afterAction(S, t) {
    if (S.deferPlayCostTriggers && S.deferPlayCostTriggers.length > 0) {
      const deferred = S.deferPlayCostTriggers;
      S.deferPlayCostTriggers = null;
      const tasks = sortTriggerEntries(deferred, S.reverseCombatRound === S.round);
      if (tasks.length) {
        pushSeq(S, [...tasks, t]);
        return;
      }
    } else if (S.deferPlayCostTriggers) {
      S.deferPlayCostTriggers = null;
    }
    if (S.phase !== 'play' && S.phase !== 'react') return;
    if (t.fromPlay && t.side) {
      // Magnet: immediately play another card
      if (S.extraTurn?.[t.side]) {
        S.extraTurn[t.side] = false;
        S.turn = t.side;
        return;
      }
      // Portal network: play as many cards as you want on your turn
      if (!S.passed[t.side] && hasSigil(S, t.side, 'portal_network')) {
        S.turn = t.side;
        return;
      }
    }
    if (S.passed.B && S.passed.P) {
      if (S.phase === 'play' && S.firstPass) {
        S.phase = 'reactEntry';
        S.turn = S.firstPass;
        S.entryOk = reactEligible(S, S.firstPass);
        log(S, `${S.players[S.turn].name} passed first and may enter React.`);
        return;
      }
      startCombat(S);
      return;
    }
    const o = other(t.side!);
    S.turn = S.passed[o] ? t.side! : o;
  },

  combatLane(S, t) {
    const L = t.lane!;
    // Check Guardian intercept before combat attacks are locked in
    const ubPre = S.players.B.lanes[L - 1];
    const upPre = S.players.P.lanes[L - 1];
    if (upPre && canUnitAttack(S, 'P', upPre) && !ubPre) {
      checkGuardianIntercept(S, 'P', L);
    }
    if (ubPre && canUnitAttack(S, 'B', ubPre) && !upPre) {
      checkGuardianIntercept(S, 'B', L);
    }
    const ub = S.players.B.lanes[L - 1];
    const up = S.players.P.lanes[L - 1];
    const plan: PlannedAttack[] = [];
    if (ub && canUnitAttack(S, 'B', ub)) plan.push(makeAttack(S, 'B', L, ub, up));
    if (up && canUnitAttack(S, 'P', up)) plan.push(makeAttack(S, 'P', L, up, ub));
    if (plan.length) emit(S, { k: 'lane', lane: L });
    for (const a of plan) emit(S, { k: 'attack', side: a.side, lane: L, tgt: a.hitUnit ? 'unit' : 'base' });
    const { entries: laneTriggers } = collectDeferredTriggers(S, () => {
      for (const a of plan) applyAttack(S, a);
    });
    if (laneTriggers.length) {
      pushSeq(S, sortTriggerEntries(laneTriggers, S.reverseCombatRound === S.round));
    }
  },

  bonusAttack(S, t) {
    const u = findUnit(S, t);
    const lane = t.side ? findUnitLane(S, t.side, t.uid, t.lane) : null;
    if (!u || !t.side || !lane || !canUnitAttack(S, t.side, u)) {
      if (!u && t.deadAttackPlan && t.side && t.lane) {
        if (t.side === 'P' && hasSigil(S, 'B', 'blizzard')) {
          pushThenTasks(S, t);
          return;
        }
        checkGuardianIntercept(S, t.side, t.lane);
        const en = S.players[other(t.side)].lanes[t.lane - 1];
        const plan: PlannedAttack = { ...t.deadAttackPlan, lane: t.lane, hitUnit: !!en };
        log(S, `${plan.name} makes a bonus attack!`);
        emit(S, { k: 'attack', side: t.side, lane: t.lane, tgt: en ? 'unit' : 'base', bonus: true });
        applyAttack(S, plan);
        pushThenTasks(S, { ...t, lane: t.lane });
        return;
      }
      pushThenTasks(S, t);
      return;
    }
    checkGuardianIntercept(S, t.side, lane);
    log(S, `${NAME(u, S)} makes a bonus attack!`);
    const en = S.players[other(t.side)].lanes[lane - 1];
    emit(S, { k: 'attack', side: t.side, lane, tgt: en ? 'unit' : 'base', bonus: true });
    applyAttack(S, makeAttack(S, t.side, lane, u, en));
    pushThenTasks(S, { ...t, lane });
  },

  allBonus(S, t) {
    const tasks: Task[] = [];
    const anchorLane = t.adjacentOnly ? findUnitLane(S, t.side!, t.uid, t.lane) : null;
    for (const { u, lane } of unitsOf(S, t.side!)) {
      if (t.adjacentOnly && anchorLane != null && Math.abs(lane - anchorLane) > 1) continue;
      tasks.push({ t: 'bonusAttack', side: t.side, lane, uid: u.uid });
    }
    pushSeq(S, tasks);
  },

  damageAny(S, t) {
    const bonus = extraCardDamage(S, t.side!, t.uid, t.trickDmgBonus ?? 0);
    const amt = (t.amount ?? 0) + (t.amount ? bonus : 0);
    if (!t.choice) {
      const opts = anyTargets(S, {
        casterSide: t.side!,
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) return;
      return {
        ask: {
          side: t.side!,
          prompt: `${t.src || 'Effect'}: choose a target for ${amt} damage`,
          options: opts,
        },
      };
    }
    if (ensureWardPaid(S, t, t.choice).pendingPay) return;
    if (t.trickKey) {
      emit(S, { k: 'trick', side: t.side!, key: t.trickKey, target: parseChoiceTarget(t.choice) });
    }
    const res = applyDamageKey(S, t.choice, amt, t.src, {
      sourceSide: t.side!,
      sourceLifesteal: t.sourceLifesteal,
      sourceName: t.src,
      fromEnemyTrick: !!t.fromTrick,
      attackerSide: t.fromTrick ? undefined : t.side,
      attackerUid: t.fromTrick ? undefined : t.uid,
      attackerLane: t.lane,
    });
    if (t.siphon && res.dealt > 0) {
      healBaseCapped(S, t.side!, res.dealt, t.src || 'Siphon');
    }
  },

  damageBase(S, t) {
    const bonus = extraCardDamage(S, t.side!, t.uid, t.trickDmgBonus ?? 0);
    const amt = (t.amount ?? 0) + (t.amount ? bonus : 0);
    const dOpts: DamageOpts = {
      sourceSide: t.side!,
      sourceLifesteal: t.sourceLifesteal,
      sourceName: t.src,
      fromEnemyTrick: !!t.fromTrick,
      attackerSide: t.fromTrick ? undefined : t.side,
      attackerUid: t.fromTrick ? undefined : t.uid,
      attackerLane: t.lane,
    };
    let dealt = 0;
    if (t.to === 'both') {
      dealt += damageBase(S, t.side!, amt, t.src, dOpts).dealt;
      dealt += damageBase(S, other(t.side!), amt, t.src, dOpts).dealt;
    } else {
      const side = t.to === 'enemy' ? other(t.side!) : t.side!;
      dealt += damageBase(S, side, amt, t.src, dOpts).dealt;
    }
    if (t.siphon && dealt > 0) {
      healBaseCapped(S, t.side!, dealt, t.src || 'Siphon');
    }
    pushThenTasks(S, t);
  },

  allakaBam(S, t) {
    const opp = other(t.side!);
    const opts = scopeOptions(S, t.side!, 'enemyUnit', {
      fromTrick: t.fromTrick,
      checkWard: isWardActiveForTask(t),
      wardPaidUids: t.wardPaidUids,
    });
    if (!opts.length) return; // Rule 4: must target a pig for the "and" clause to deal damage to the Castle
    if (!t.choice) {
      return {
        ask: {
          side: t.side!,
          prompt: 'Allaka-BAM: choose a pig to hit (the Castle is hit too)',
          options: opts,
        },
      };
    }
    if (ensureWardPaid(S, t, t.choice).pendingPay) return;
    const bonus = extraCardDamage(S, t.side!, t.uid, t.trickDmgBonus ?? 0);
    const target: TrickTarget = parseChoiceTarget(t.choice);
    emit(S, { k: 'trick', side: t.side!, key: t.trickKey || 'allaka_bam', target });
    applyDamageKey(S, t.choice, 2 + bonus, 'Allaka-BAM', { sourceSide: t.side!, fromEnemyTrick: !!t.fromTrick });
    damageBase(S, opp, 2 + bonus, 'Allaka-BAM', { sourceSide: t.side!, fromEnemyTrick: !!t.fromTrick });
  },

  santa(S, t) {
    const n = unitsOf(S, t.side!).length;
    const bonus = n > 0 ? extraCardDamage(S, t.side!, t.uid, t.trickDmgBonus ?? 0) : 0;
    damageBase(S, other(t.side!), n + bonus, 'Santa Terence', {
      sourceSide: t.side!,
      attackerSide: t.side!,
      attackerUid: t.uid,
      attackerLane: t.lane,
    });
  },

  windblade(S, t) {
    const u = findUnit(S, t);
    if (!u) return;
    const lane = findUnitLane(S, t.side!, t.uid, t.lane) ?? 1;
    const n = unitsOf(S, t.side!).filter((x) => x.u.uid !== u.uid).length;
    if (n) {
      const prevA = effAtk(S, t.side!, u);
      const prevH = Math.max(0, effHp(S, t.side!, u));
      applyAtkMod(S, t.side!, u, { kind: 'add', amount: n });
      u.hp += n;
      pushUnitEffect(u, { source: NAME(u, S), text: formatStatEffect(n, n) });
      traceRecordStatDelta(S, t.side!, lane, u, prevA, prevH, { atkDelta: n, hpDelta: n });
      log(S, `${NAME(u, S)} gets +${n}|+${n}.`);
    }
  },

  chargedChuck(S, t) {
    const u = findUnit(S, t);
    const lane = findUnitLane(S, t.side!, t.uid, t.lane) ?? 1;
    if (u && S.maxEggs[t.side!] >= 9) {
      const prevA = effAtk(S, t.side!, u);
      const prevH = Math.max(0, effHp(S, t.side!, u));
      u.pierce = true;
      pushUnitEffect(u, { source: NAME(u, S), text: 'Piercing' });
      traceRecordStatDelta(S, t.side!, lane, u, prevA, prevH, {
        atkDelta: 0,
        hpDelta: 0,
        traitsAdded: ['Piercing'],
      });
      log(S, 'Charged Chuck gains Piercing.');
    }
  },

  rainbird(S, t) {
    const u = findUnit(S, t);
    const lane = findUnitLane(S, t.side!, t.uid, t.lane) ?? 1;
    if (u) {
      const prevA = effAtk(S, t.side!, u);
      const prevH = Math.max(0, effHp(S, t.side!, u));
      u.hp = 4;
      traceRecordStatDelta(S, t.side!, lane, u, prevA, prevH, {
        atkDelta: 0,
        hpDelta: Math.max(0, effHp(S, t.side!, u)) - prevH,
        isSet: true,
      });
    }
  },

  eggBonus(S, t) {
    if (
      t.cond &&
      !evalCondition(
        S,
        t.side!,
        { lane: t.lane, uid: t.uid, targetSide: t.targetSide, targetLane: t.targetLane, targetUid: t.targetUid },
        t.cond,
        t.condVal
      )
    ) {
      return;
    }
    S.eggs[t.side!] += t.n!;
    S.maxEggs[t.side!] += t.n!;
    syncPeakEggs(S, t.side!);
    log(S, `${t.src}: +${t.n} ${t.side === 'B' ? 'egg' : 'snout'}.`);
    checkWizardTriggers(S, t.side!);
    pushThenTasks(S, t);
  },

  nextRoundEggBonus(S, t) {
    if (!S.nextRoundEggs) S.nextRoundEggs = { B: 0, P: 0 };
    const tgt = t.to === 'enemy' ? other(t.side!) : t.side!;
    const n = t.n ?? 0;
    S.nextRoundEggs[tgt] += n;
    const absN = Math.abs(n);
    log(S, `${t.src}: ${S.players[tgt].name} ${n >= 0 ? 'gets +' : 'loses '}${absN} ${tgt === 'B' ? 'egg' : 'snout'}${absN > 1 ? 's' : ''} next round.`);
    pushThenTasks(S, t);
  },

  reactOccurred(S) {
    const righties = unitsOf(S, 'P').filter((x) => unitEffKey(x.u) === 'righty');
    for (const { u } of righties) {
      S.eggs.P += 2;
      S.maxEggs.P += 2;
      syncPeakEggs(S, 'P');
      log(S, `${NAME(u, S)}: +2 snouts this round.`);
    }
  },

  tmpAtk(S, t) {
    const u = findUnit(S, t);
    const lane = findUnitLane(S, t.side!, t.uid, t.lane) ?? 1;
    if (u) {
      const prevA = effAtk(S, t.side!, u);
      const prevH = Math.max(0, effHp(S, t.side!, u));
      applyAtkMod(S, t.side!, u, { kind: 'add', amount: t.n!, expiresEndOfRound: true });
      pushUnitEffect(u, {
        source: t.src || NAME(u, S),
        text: formatStatEffect(t.n!, 0, 'this round'),
        temporary: true,
      });
      traceRecordStatDelta(S, t.side!, lane, u, prevA, prevH, {
        atkDelta: t.n!,
        hpDelta: 0,
        temporary: true,
      });
      log(S, `${NAME(u, S)} gets +${t.n} Atk this round.`);
    }
  },

  turbo(S, t) {
    const srcName = t.src || 'Turbo charge';
    for (const { u, lane } of unitsOf(S, t.side!)) {
      const prevA = effAtk(S, t.side!, u);
      const prevH = Math.max(0, effHp(S, t.side!, u));
      const gain = prevA;
      applyAtkMod(S, t.side!, u, { kind: 'double', amount: 0, expiresEndOfRound: true });
      if (gain > 0) {
        pushUnitEffect(u, {
          source: srcName,
          text: formatStatEffect(gain, 0, 'this round'),
          temporary: true,
        });
        traceRecordStatDelta(S, t.side!, lane, u, prevA, prevH, {
          atkDelta: gain,
          hpDelta: 0,
          temporary: true,
        });
      }
    }
    log(S, "Turbo charge doubles your pigs' Atk this round.");
  },

  buffPig(S, t) {
    const mine = unitsOf(S, t.side!);
    if (!mine.length) return;
    if (!t.choice) {
      return {
        ask: {
          side: t.side!,
          prompt: `Choose a ${SIDE_WORD[t.side!]} to get +${t.atk}|+${t.hp}`,
          options: mine.map((x) => unitOption(S, t.side!, x.lane)),
        },
      };
    }
    const lane = +t.choice.split(':')[2];
    emit(S, { k: 'trick', side: t.side!, key: t.trickKey || 'calvin_swine', target: { kind: 'unit', side: t.side!, lane } });
    const u = S.players[t.side!].lanes[lane - 1];
    if (u) {
      const prevA = effAtk(S, t.side!, u);
      const prevH = Math.max(0, effHp(S, t.side!, u));
      if (t.atk) applyAtkMod(S, t.side!, u, { kind: 'add', amount: t.atk });
      u.hp += t.hp!;
      const srcName = (t.trickKey && activeCards(S)[t.trickKey]?.name) || t.src || 'Buff';
      pushUnitEffect(u, { source: srcName, text: formatStatEffect(t.atk, t.hp) });
      traceRecordStatDelta(S, t.side!, lane, u, prevA, prevH, {
        atkDelta: t.atk || 0,
        hpDelta: t.hp || 0,
      });
      log(S, `${NAME(u, S)} gets +${t.atk}|+${t.hp}.`);
    }
  },

  buffAllPigs(S, t) {
    const srcName = (t.trickKey && activeCards(S)[t.trickKey]?.name) || t.src || 'Buff';
    for (const { u, lane } of unitsOf(S, t.side!)) {
      const prevA = effAtk(S, t.side!, u);
      const prevH = Math.max(0, effHp(S, t.side!, u));
      if (t.atk) applyAtkMod(S, t.side!, u, { kind: 'add', amount: t.atk });
      u.hp += t.hp!;
      pushUnitEffect(u, { source: srcName, text: formatStatEffect(t.atk, t.hp) });
      traceRecordStatDelta(S, t.side!, lane, u, prevA, prevH, {
        atkDelta: t.atk || 0,
        hpDelta: t.hp || 0,
      });
    }
    log(S, `All your ${SIDE_WORD[t.side!]}s get +${t.atk}|+${t.hp}.`);
  },

  desert(S, t) {
    const opts = scopeOptions(S, t.side!, 'enemyUnit', {
      fromTrick: t.fromTrick,
      checkWard: isWardActiveForTask(t),
      wardPaidUids: t.wardPaidUids,
    });
    if (!opts.length) return;
    if (!t.choice) {
      return {
        ask: {
          side: t.side!,
          prompt: 'Desert pig: choose a bird to get -2 Atk',
          options: opts,
        },
      };
    }
    if (ensureWardPaid(S, t, t.choice).pendingPay) return;
    const lane = +t.choice.split(':')[2];
    const targetSide = other(t.side!);
    const u = S.players[targetSide].lanes[lane - 1];
    if (u) {
      const prevA = effAtk(S, targetSide, u);
      const prevH = Math.max(0, effHp(S, targetSide, u));
      applyAtkMod(S, targetSide, u, { kind: 'add', amount: -2 });
      pushUnitEffect(u, { source: t.src || 'Desert pig', text: '-2 Atk' });
      traceRecordStatDelta(S, targetSide, lane, u, prevA, prevH, { atkDelta: -2, hpDelta: 0 });
      log(S, `${NAME(u, S)} gets -2 Atk.`);
    }
  },

  draw(S, t) {
    const side = t.side!;
    if (t.cond && !evalCondition(S, side, { lane: t.lane, uid: t.uid }, t.cond, t.condVal)) {
      pushThenTasks(S, t);
      return;
    }
    const drawForSide = (
      targetSide: Side,
      deferOnDraw?: Task[],
      deferOnDrawEntries?: { entry: DeferredTriggerEntry; count: number }[]
    ) => {
      let count = t.n ?? 1;
      if (t.untilHand != null) {
        count = Math.max(0, t.untilHand - S.players[targetSide].hand.length);
      } else if (t.perDamagedAlly) {
        const damaged = unitsOf(S, targetSide).filter(({ u }) => effHp(S, targetSide, u) < (activeCards(S)[u.key].hp ?? 1)).length;
        count = (t.n ?? 1) + damaged;
      }
      const drawn =
        count > 0
          ? drawCardsList(S, targetSide, count, false, !!t.sor, {
              fromBottom: !!t.fromBottom,
              reveal: !!t.reveal,
              deferOnDraw,
              deferOnDrawEntries,
            })
          : [];
      for (const c of drawn) {
        if (t.drawWatch) {
          c.drawWatch = {
            kind: t.drawWatch,
            round: S.round,
            unitUid: t.uid,
            atk: t.atk,
            hp: t.hp,
          };
        }
        if (t.discardOnNextRound) {
          c.discardOnRound = S.round + 1;
        }
        if (t.drawCostDeltaThisRound != null) {
          c.roundCostDelta = {
            round: S.round,
            delta: (c.roundCostDelta?.round === S.round ? c.roundCostDelta.delta : 0) + t.drawCostDeltaThisRound,
          };
        }
      }
      if (t.linkDiscardOnUnitDeath && drawn.length > 0 && t.uid != null) {
        const selfU = findUnit(S, t);
        if (selfU) selfU.linkedHandCardUid = drawn[0].uid;
      }
    };
    if (t.to === 'both') {
      const rawOnDraw: { entry: DeferredTriggerEntry; count: number }[] = [];
      drawForSide(side, undefined, rawOnDraw);
      if (!S.winner) drawForSide(other(side), undefined, rawOnDraw);
      if (rawOnDraw.length) {
        const revLanes = S.reverseCombatRound === S.round;
        const unitDraws = rawOnDraw
          .filter((x) => x.entry.kind === 'unit')
          .sort((a, b) => (revLanes ? b.entry.lane - a.entry.lane : a.entry.lane - b.entry.lane) || a.entry.seq - b.entry.seq);
        const sigilDraws = rawOnDraw
          .filter((x) => x.entry.kind === 'sigil')
          .sort((a, b) => a.entry.seq - b.entry.seq);
        const deferredOnDraw: Task[] = [];
        for (const item of [...unitDraws, ...sigilDraws]) {
          const listenerFxGroup = ++fxGroupSeq;
          for (let k = 0; k < item.count; k++) {
            deferredOnDraw.push({ ...item.entry.task, fxGroup: listenerFxGroup });
          }
        }
        if (deferredOnDraw.length) pushSeq(S, deferredOnDraw);
      }
    } else if (t.to === 'enemy') {
      drawForSide(other(side));
    } else {
      drawForSide(side);
    }
    pushThenTasks(S, t);
  },

  recall(S, t) {
    recallUnit(S, t.side!, t.lane!);
  },

  lootCrate(S, t) {
    // Rule 4 ("then"): 2 separate triggered actions; discard must be 1 of the cards drawn by Wooden loot crate
    const drawn = drawCardsList(S, t.side!, 3);
    if (drawn.length > 0) {
      pushSeq(S, [{ t: 'lootCrateDiscard', side: t.side, uid: t.uid, src: t.src, drawnUids: drawn.map((c) => c.uid) }]);
    }
  },

  lootCrateDiscard(S, t) {
    const P = S.players[t.side!];
    const allowed = new Set(t.drawnUids || []);
    const choices = P.hand.filter((c) => allowed.has(c.uid));
    if (!choices.length) return;
    if (!t.choice) {
      return {
        ask: {
          side: t.side!,
          prompt: 'Wooden loot crate: discard 1 of the drawn cards',
          options: choices.map((c) => ({ key: `c:${c.uid}`, kind: 'card', uid: c.uid, cardKey: c.key, label: activeCards(S)[c.key].name })),
        },
      };
    }
    const uid = +t.choice.split(':')[1];
    if (!allowed.has(uid)) return;
    const i = P.hand.findIndex((c) => c.uid === uid);
    if (i >= 0) {
      const c = P.hand.splice(i, 1)[0];
      discardFrom(S, t.side!, c, 'hand');
      log(S, `${P.name} discards ${activeCards(S)[originalCardKey(c)].name}.`);
    }
  },

  token(S, t) {
    const P = S.players[t.side!];
    const resolved = resolveTokenForSide(t.spec!, t.side!, S);
    const key = resolved.key;
    const tokenAtk = resolved.overrideAtk ?? activeCards(S)[key]?.atk ?? 0;
    let lane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!lane) {
      if (t.here) {
        if (!t.lane || !canEnterSpecificLane(S, t.side!, t.lane, { isPlay: true, unitAtk: tokenAtk })) return;
        lane = t.lane;
      } else {
        const lanes = legalLanes(S, t.side!, key, tokenAtk);
        if (!lanes.length) return;
        if (lanes.length === 1) lane = lanes[0];
        else {
          return {
            ask: {
              side: t.side!,
              prompt: `Choose a lane for the new ${activeCards(S)[key].name}`,
              options: laneOptions(S, t.side!, lanes),
            },
          };
        }
      }
    }
    const unit = mkUnit(S, key, { token: true, madeBy: t.src });
    unit.playedRound = S.round;
    const onPlayEntries = collectUnitOnPlayTriggerEntries(S, t.side!, unit.uid, lane, unit.key, false);
    if (resolved.overrideAtk != null) setBaseAtkReset(unit, resolved.overrideAtk);
    if (resolved.overrideHp != null) unit.hp = resolved.overrideHp;
    P.lanes[lane - 1] = unit;
    emitUnitEnter(S, t.side!, lane, unit, true);
    const queuedNextBuffs = consumeQueuedNextUnitBuffs(S, t.side!);
    log(S, `A ${unit.atk}|${unit.hp} ${SIDE_WORD[t.side!]} token appears in lane ${lane}.`);
    const purpleTasks = buildPurpleOnPlayTasks(S, {
      side: t.side!,
      cardKey: key,
      uid: unit.uid,
      lane,
      cardType: 'unit',
      priorPlayed: S.playedFromHandThisRound?.[t.side!] ?? 0,
      spentResource: 0,
      isSummon: true,
    });
    const followUps: Task[] = [
      ...purpleTasks,
      ...sortTriggerEntries(onPlayEntries, S.reverseCombatRound === S.round),
      ...(queuedNextBuffs.length
        ? [{ t: 'applyQueuedNextUnitBuffsTask', side: t.side!, targetUid: unit.uid, targetLane: lane, queuedBuffs: queuedNextBuffs }]
        : []),
    ];
    if (t.count && t.count > 1) {
      followUps.push({ t: 'token', spec: t.spec, side: t.side, count: t.count - 1, src: t.src });
    }
    if (followUps.length) pushSeq(S, followUps);
  },

  moveUnit(S, t) {
    if (t.side && t.fromLane && t.toLane) moveUnit(S, t.side, t.fromLane, t.toLane);
  },

  putUnit(S, t) {
    if (t.side && t.lane && t.key) putUnit(S, t.side, t.lane, t.key, { uid: t.uid, token: !!t.token });
  },

  deathCheck() {
    // Runs as a separate follow-up check after a destruction batch (e.g., if a passive HP buffer just died)
  },

  // =========================================================================
  // SHARED ABILITY PRIMITIVES (1-10)
  // =========================================================================

  // Primitive 1: Direct Damage, AoE, Excess, Floor, Splash, Chain, Repeat
  dealDamage(S, t) {
    const side = t.side!;
    const opp = other(side);
    const srcName = t.src || 'Damage';
    if (
      t.cond &&
      !evalCondition(
        S,
        side,
        { lane: t.lane, uid: t.uid, priorPlayedThisRound: t.priorPlayedThisRound },
        t.cond,
        t.condVal
      )
    ) {
      pushThenTasks(S, t);
      return;
    }

    const extra = extraCardDamage(S, side, t.uid, t.trickDmgBonus ?? 0);
    const dmgCtx: DamageOpts = {
      sourceSide: side,
      sourceLifesteal: t.sourceLifesteal,
      sourceName: srcName,
      fromEnemyTrick: !!t.fromTrick,
      attackerSide: t.fromTrick ? undefined : side,
      attackerUid: t.fromTrick ? undefined : t.uid,
      attackerLane: t.lane,
    };
    const enforceWard = isWardActiveForTask(t);

    // Mode A: Chain lightning [3, 2, 1] on distinct targets (optionally any target with Skip/Done)
    if (t.chainAmounts && t.chainAmounts.length) {
      const step = t.step ?? 0;
      const chosen = t.chosenKeys ?? [];
      if (step >= t.chainAmounts.length) {
        pushThenTasks(S, t);
        return;
      }
      if (t.chainOptional && t.choice === 'skip:chain') {
        log(S, `${S.players[side].name} stops ${srcName} after ${chosen.length} target${chosen.length === 1 ? '' : 's'}.`);
        pushThenTasks(S, t);
        return;
      }
      const amt = t.chainAmounts[step] + extra;
      const opts = scopeOptions(S, side, t.scope || 'enemy', {
        excludeKeys: new Set(chosen),
        fromTrick: t.fromTrick,
        checkWard: enforceWard,
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) {
        pushThenTasks(S, t);
        return;
      }
      if (!t.choice) {
        if (t.chainOptional) {
          const skipLabel = step === 0 ? 'Skip' : 'Done';
          const askOpts: PendingOption[] = [
            ...opts,
            { key: 'skip:chain', kind: 'choice', label: skipLabel },
          ];
          return {
            ask: {
              side,
              prompt: `${srcName} (${step + 1}/${t.chainAmounts.length}): choose a target for -${amt} Hp`,
              options: askOpts,
              ui: {
                kind: 'boardTarget',
                sourceCardKey: t.sourceCardKey || t.trickKey,
                sourceType: t.sourceType || (t.fromTrick ? 'trick' : undefined),
                stepIndex: step + 1,
                stepTotal: t.chainAmounts.length,
                title: `${srcName}: Choose a target for -${amt} Hp`,
                subtitle:
                  step === 0
                    ? `Up to ${t.chainAmounts.length} separate targets — or Skip.`
                    : `${chosen.length} struck — choose another target, or Done.`,
              },
            },
          };
        }
        return { ask: { side, prompt: `${srcName}: choose enemy ${step + 1} for ${amt} damage`, options: opts } };
      }
      if (ensureWardPaid(S, t, t.choice).pendingPay) return;
      const res = applyDamageKey(S, t.choice, amt, srcName, dmgCtx);
      if (t.siphon && res.dealt > 0) {
        healBaseCapped(S, side, res.dealt, srcName);
      }
      if (step + 1 < t.chainAmounts.length) {
        pushSeq(S, [{ ...t, step: step + 1, chosenKeys: [...chosen, t.choice], choice: undefined, wardPaidUids: t.wardPaidUids }]);
      } else {
        pushThenTasks(S, t);
      }
      return;
    }

    // Compute base damage
    let baseAmt = t.amount ?? 0;
    if (t.dmgPerDiscardUnit) {
      const unitCount = S.players[side].discard.filter((c) => activeCards(S)[c.key]?.type === 'unit').length;
      baseAmt = unitCount * t.dmgPerDiscardUnit;
    }
    if (t.dmgPerHandCard) {
      baseAmt = S.players[side].hand.length * t.dmgPerHandCard;
    }
    if (t.dmgEqualSelfAtk) {
      const selfU = findUnit(S, t);
      baseAmt = t.selfAtk ?? (selfU ? effAtk(S, side, selfU) : 0);
    }
    if (t.dmgHalfEnemyBase) {
      const halfAmt = Math.ceil(S.players[opp].hp / 2);
      const total = halfAmt > 0 ? halfAmt + extra : 0;
      const r = damageBase(S, opp, total, srcName, dmgCtx);
      if (t.siphon && r.dealt > 0) healBaseCapped(S, side, r.dealt, srcName);
      pushThenTasks(S, t);
      return;
    }
    let superweaponSigil: SigilInstance | null = null;
    if (t.scalingDmgInc && t.uid != null) {
      superweaponSigil = S.players[side].sigils.find((s) => s && s.uid === t.uid) || null;
      if (superweaponSigil) {
        baseAmt = superweaponSigil.counter ?? (t.amount ?? 2);
      }
    }
    const finalAmt = baseAmt > 0 ? baseAmt + extra : 0;
    const scope = t.scope || 'any';

    // Mode B/C: Targeted scopes + lowestHpEnemyOrBase (auto if 1, pick if tied)
    let effectiveRepeat: number | undefined;
    if (t.repeat != null) {
      effectiveRepeat = t.repeat;
    } else if (t.repeatPerPlayedThisRound) {
      effectiveRepeat = Math.max(1, S.playedThisRound?.[side] ?? 1);
    } else if (t.repeatOnlyPerDiscardUnit) {
      const pigCount = S.players[side].discard.filter((c) => activeCards(S)[c.key]?.type === 'unit').length;
      if (pigCount <= 0) {
        pushThenTasks(S, t);
        return;
      }
      effectiveRepeat = pigCount;
    }

    if (isTargetedScope(scope) || scope === 'lowestHpEnemyOrBase') {
      const excludeUid = scope === 'otherOwnUnit' || scope === 'otherUnit' ? t.uid : undefined;
      let opts = scopeOptions(S, side, scope, {
        excludeUid,
        fromTrick: t.fromTrick,
        checkWard: enforceWard,
        wardPaidUids: t.wardPaidUids,
      });
      if (t.mustKillForOpenLane && t.forCardKey) {
        opts = opts.filter(
          (o) => o.side === side && o.lane != null && willPlayCostDmgOpenLegalLane(S, side, o.lane, finalAmt, t.forCardKey!)
        );
      }
      if (!opts.length) {
        pushThenTasks(S, t);
        return;
      }
      let choice = t.choice;
      if (!choice) {
        if (scope === 'lowestHpEnemyOrBase' && opts.length === 1) {
          choice = opts[0].key;
        } else {
          return {
            ask: {
              side,
              prompt: t.damageEverythingElse
                ? `${srcName}: choose a target to spare from -${finalAmt} Hp to everything else`
                : t.siphon
                  ? `${srcName}: choose a target to Siphon ${finalAmt} Hp from`
                  : `${srcName}: choose a target for ${finalAmt} damage`,
              options: opts,
            },
          };
        }
      }
      if (isTargetedScope(scope) && ensureWardPaid(S, t, choice).pendingPay) return;
      if (t.trickKey && !effectiveRepeat) {
        emit(S, { k: 'trick', side, key: t.trickKey, target: parseChoiceTarget(choice) });
      }
      if (superweaponSigil && t.scalingDmgInc) {
        superweaponSigil.counter = baseAmt + t.scalingDmgInc;
      }
      const stackBeforeDamage = S.stack.length;
      const parts = choice.split(':');
      let killed = false;
      let totalSiphonDealt = 0;
      const runPrimaryAndSplash = () => {
        if (parts[0] === 'u') {
          const ts = parts[1] as Side;
          const tl = +parts[2];
          if (t.destroyIfCond && evalCondition(S, side, { lane: t.lane, uid: t.uid }, t.destroyIfCond, t.destroyIfCondVal)) {
            destroyUnit(S, ts, tl);
            killed = true;
          } else {
            const res = damageUnit(S, ts, tl, finalAmt, srcName, {
              ...dmgCtx,
              floorHp: t.floorHp,
            });
            totalSiphonDealt += res.dealt;
            killed = res.killed;
            const targetUnit = S.players[ts].lanes[tl - 1];
            if (targetUnit) {
              if (t.atk) {
                applyAtkMod(S, ts, targetUnit, { kind: 'add', amount: t.atk });
                pushUnitEffect(targetUnit, { source: srcName, text: formatStatEffect(t.atk, 0) });
                log(S, `${NAME(targetUnit, S)} gets ${formatStatEffect(t.atk, 0)}.`);
              }
              if (t.rallySelfDmg) {
                targetUnit.rallySelfDmg = (targetUnit.rallySelfDmg || 0) + t.rallySelfDmg;
                log(S, `${NAME(targetUnit, S)} gains "Rally: deal -${t.rallySelfDmg} Hp to this".`);
              }
              if (t.stun) {
                applyStunToUnit(S, ts, tl, !!t.stunNextRound, srcName);
              }
            }
            if (res.excess > 0 && t.excessTo) {
              if (t.excessTo === 'enemyBase') {
                withNewFxGroup(() => damageBase(S, opp, res.excess, `${srcName} (excess)`, dmgCtx));
              } else if (t.excessTo === 'ownBase') {
                withNewFxGroup(() => damageBase(S, side, res.excess, `${srcName} (excess)`, dmgCtx));
              } else if (t.excessTo === 'rightEnemy') {
                const rl = stepRight(side, tl);
                if (rl >= 1 && rl <= RULES.LANES && S.players[ts].lanes[rl - 1]) {
                  withNewFxGroup(() => damageUnit(S, ts, rl, res.excess, `${srcName} (excess)`, dmgCtx));
                }
              } else if (t.excessTo === 'rightEnemyChain') {
                let curLane = stepRight(side, tl);
                let rem = res.excess;
                while (rem > 0 && curLane >= 1 && curLane <= RULES.LANES) {
                  if (S.players[ts].lanes[curLane - 1]) {
                    const laneToHit = curLane;
                    const dmgToDeal = rem;
                    const nr = withNewFxGroup(() => damageUnit(S, ts, laneToHit, dmgToDeal, `${srcName} (excess)`, dmgCtx));
                    rem = nr.excess;
                  }
                  curLane = stepRight(side, curLane);
                }
              }
            }
          }
        } else if (parts[0] === 'b') {
          const r = damageBase(S, parts[1] as Side, finalAmt, srcName, dmgCtx);
          totalSiphonDealt += r.dealt;
        }

        // Splash to all other enemies (Smoke bomb, Dynamites — single "and" sentence, simultaneous with primary target)
        if (t.splashOtherAmount != null) {
          const splashAmt = t.splashOtherAmount + extra;
          for (const { lane } of unitsOf(S, opp)) {
            if (unitKey(opp, lane) !== choice) {
              const sr = damageUnit(S, opp, lane, splashAmt, srcName, dmgCtx);
              totalSiphonDealt += sr.dealt;
            }
          }
          if (baseKey(opp) !== choice) {
            const br = damageBase(S, opp, splashAmt, srcName, dmgCtx);
            totalSiphonDealt += br.dealt;
          }
        }
      };

      if (t.damageEverythingElse) {
        const { entries: allDmgEntries } = collectDeferredTriggers(S, () => {
          for (const s of [side, opp] as Side[]) {
            for (const { lane } of unitsOf(S, s)) {
              if (unitKey(s, lane) !== choice) {
                const dr = damageUnit(S, s, lane, finalAmt, srcName, dmgCtx);
                totalSiphonDealt += dr.dealt;
              }
            }
          }
          for (const s of [side, opp] as Side[]) {
            if (baseKey(s) !== choice) {
              const br = damageBase(S, s, finalAmt, srcName, dmgCtx);
              totalSiphonDealt += br.dealt;
            }
          }
        });
        if (allDmgEntries.length) pushSeq(S, sortTriggerEntries(allDmgEntries, S.reverseCombatRound === S.round));
      } else if (t.splashOtherAmount != null) {
        const { entries: splashEntries } = collectDeferredTriggers(S, runPrimaryAndSplash);
        if (splashEntries.length) pushSeq(S, sortTriggerEntries(splashEntries, S.reverseCombatRound === S.round));
      } else {
        runPrimaryAndSplash();
      }

      if (t.siphon && totalSiphonDealt > 0) {
        healBaseCapped(S, side, totalSiphonDealt, srcName);
      }

      const followUps: Task[] = [];
      if (killed && t.ifDestroyed) {
        followUps.push({ ...t.ifDestroyed, side, lane: t.lane, uid: t.uid, src: srcName, fromTrick: t.fromTrick, isPurplePlay: t.isPurplePlay, wardPaidUids: t.wardPaidUids });
      }
      if (!killed && parts[0] === 'u' && t.ifSurvived) {
        followUps.push({ ...t.ifSurvived, side, lane: t.lane, uid: t.uid, src: srcName, fromTrick: t.fromTrick, isPurplePlay: t.isPurplePlay, wardPaidUids: t.wardPaidUids });
      }
      if (effectiveRepeat && effectiveRepeat > 1) {
        followUps.push({
          ...t,
          repeat: effectiveRepeat - 1,
          repeatPerPlayedThisRound: false,
          repeatOnlyPerDiscardUnit: false,
          choice: undefined,
          trickKey: undefined,
          wardPaidUids: t.wardPaidUids,
        });
      } else if (t.then && t.then.length) {
        for (const sub of t.then) {
          followUps.push({
            ...sub,
            side,
            lane: t.lane,
            uid: t.uid,
            src: sub.src || srcName,
            sourceCardKey: t.sourceCardKey,
            sourceType: t.sourceType,
            fromTrick: t.fromTrick,
            isPurplePlay: t.isPurplePlay,
            wardPaidUids: t.wardPaidUids,
            sourceLifesteal: t.sourceLifesteal,
            trickDmgBonus: t.trickDmgBonus,
          });
        }
      }
      if (followUps.length) {
        // Section B.3: Period (.) opens a trigger window before Sentence 2 / post-period repeats
        if (S.stack.length > stackBeforeDamage && (t.then?.length || t.repeatOnlyPerDiscardUnit || t.repeatPerPlayedThisRound)) {
          S.stack.splice(stackBeforeDamage, 0, ...[...followUps].reverse());
        } else {
          pushSeq(S, followUps);
        }
      }
      return;
    }

    // Mode D: Broadcast / Auto scopes
    const targets = resolveBroadcastUnits(S, side, t, scope, true);
    if (t.destroySelfSigil && t.uid != null) {
      if (!targets.length) return;
      const sIdx = S.players[side].sigils.findIndex((s) => s && s.uid === t.uid);
      if (sIdx < 0) return;
      const sig = S.players[side].sigils[sIdx]!;
      S.players[side].discard.push({ uid: sig.uid, key: sig.key });
      S.players[side].sigils[sIdx] = null;
      emit(S, { k: 'sigilDestroy', side, slot: sIdx, key: sig.key });
      log(S, `${activeCards(S)[sig.key].name} is destroyed.`);
    }
    let killedCount = 0;
    let totalBroadcastDealt = 0;
    const { entries: broadcastEntries } = collectDeferredTriggers(S, () => {
      for (const target of targets) {
        const res = damageUnit(S, target.side, target.lane, finalAmt, srcName, {
          ...dmgCtx,
          floorHp: t.floorHp,
        });
        totalBroadcastDealt += res.dealt;
        if (res.killed) killedCount++;
      }
      if (scope === 'allEnemies') {
        totalBroadcastDealt += damageBase(S, opp, finalAmt, srcName, dmgCtx).dealt;
      } else if (scope === 'everything') {
        totalBroadcastDealt += damageBase(S, 'B', finalAmt, srcName, dmgCtx).dealt;
        totalBroadcastDealt += damageBase(S, 'P', finalAmt, srcName, dmgCtx).dealt;
      }
    });
    if (broadcastEntries.length) pushSeq(S, sortTriggerEntries(broadcastEntries, S.reverseCombatRound === S.round));
    if (t.siphon && totalBroadcastDealt > 0) {
      healBaseCapped(S, side, totalBroadcastDealt, srcName);
    }

    const postTasks: Task[] = [];
    if (t.tokenPerKill && killedCount > 0) {
      postTasks.push({ t: 'makeToken', spec: t.tokenPerKill, side, count: killedCount, src: srcName });
    }
    if (t.repeatIfDestroyed && killedCount > 0) {
      postTasks.push({ ...t, choice: undefined });
    } else if (t.then && t.then.length) {
      for (const sub of t.then) {
        postTasks.push({
          ...sub,
          side,
          lane: t.lane,
          uid: t.uid,
          src: sub.src || srcName,
          sourceCardKey: t.sourceCardKey,
          sourceType: t.sourceType,
          fromTrick: t.fromTrick,
          isPurplePlay: t.isPurplePlay,
          wardPaidUids: t.wardPaidUids,
          sourceLifesteal: t.sourceLifesteal,
          trickDmgBonus: t.trickDmgBonus,
        });
      }
    }
    if (postTasks.length) pushSeq(S, postTasks);
  },

  // Action (Burnt Orange): Siphon X Hp from [target(s)] — deals damage through full pipeline, heals base by summed actual damage dealt (capped at startHp)
  siphon(S, t) {
    return TASKS.dealDamage(S, { ...t, t: 'dealDamage', siphon: true });
  },

  blowtorch(S, t) {
    const side = t.side!;
    const opp = other(side);
    const amt = 4 + extraCardDamage(S, side, t.uid, t.trickDmgBonus ?? 0);
    const dOpts: DamageOpts = { sourceSide: side, fromEnemyTrick: !!t.fromTrick };
    if (!t.step) {
      const heads = rnd(S) < 0.5;
      if (!heads) {
        log(S, `Blowtorch flips TAILS — deals ${amt} damage to the ${BASE_WORD[opp]}!`);
        damageBase(S, opp, amt, 'Blowtorch', dOpts);
        return;
      }
      log(S, 'Blowtorch flips HEADS!');
      const opts = scopeOptions(S, side, 'enemyUnit', {
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) {
        log(S, 'Blowtorch: no enemy targets.');
        return;
      }
      t.step = 1;
      if (opts.length === 1) {
        if (ensureWardPaid(S, t, opts[0].key).pendingPay) return;
        applyDamageKey(S, opts[0].key, amt, 'Blowtorch', dOpts);
        return;
      }
      return {
        ask: {
          side,
          prompt: `Blowtorch (Heads!): choose a ${SIDE_WORD[opp]} for ${amt} damage`,
          options: opts,
        },
      };
    }
    if (t.choice) {
      if (ensureWardPaid(S, t, t.choice).pendingPay) return;
      applyDamageKey(S, t.choice, amt, 'Blowtorch', dOpts);
    }
  },

  firecrackers(S, t) {
    const side = t.side!;
    const step = t.step ?? 0;
    const chosen = t.chosenKeys ?? [];
    if (step >= 5) return;
    const amt = 1 + extraCardDamage(S, side, t.uid, t.trickDmgBonus ?? 0);
    // On the 5th hit, if all 4 previous hits went to the same target, require a different target (2+ targets rule)
    const distinct = new Set(chosen);
    const excludeKeys = step === 4 && distinct.size === 1 ? distinct : undefined;
    const opts = scopeOptions(S, side, 'any', {
      excludeKeys,
      fromTrick: t.fromTrick,
      checkWard: isWardActiveForTask(t),
      wardPaidUids: t.wardPaidUids,
    });
    if (!opts.length) return;
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `Firecrackers (${step + 1}/5): choose a target for ${amt} damage`,
          options: opts,
        },
      };
    }
    if (ensureWardPaid(S, t, t.choice).pendingPay) return;
    applyDamageKey(S, t.choice, amt, 'Firecrackers', { sourceSide: side, fromEnemyTrick: !!t.fromTrick });
    if (step + 1 < 5) {
      pushSeq(S, [{ ...t, step: step + 1, chosenKeys: [...chosen, t.choice], choice: undefined, wardPaidUids: t.wardPaidUids }]);
    }
  },

  kingSmackXxl(S, t) {
    const side = t.side!;
    const opts = scopeOptions(S, side, 'enemyUnit', {
      fromTrick: t.fromTrick,
      checkWard: isWardActiveForTask(t),
      wardPaidUids: t.wardPaidUids,
    });
    if (!t.step) {
      if (!opts.length) return;
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: 'King smack XXL: choose a bird to damage',
            options: opts,
          },
        };
      }
      if (ensureWardPaid(S, t, t.choice).pendingPay) return;
      const targetKey = t.choice;
      const avail = S.eggs[side];
      if (avail <= 0) {
        emit(S, { k: 'trick', side, key: 'king_smack_xxl', target: parseChoiceTarget(targetKey) });
        log(S, 'King smack XXL spends 0 snouts (0 damage).');
        return;
      }
      pushSeq(S, [
        {
          ...t,
          step: 1,
          chosenKeys: [targetKey],
          choice: undefined,
          wardPaidUids: t.wardPaidUids,
        },
      ]);
      return;
    }
    const targetKey = t.chosenKeys?.[0];
    if (!targetKey) return;
    const avail = S.eggs[side];
    if (!t.choice) {
      const spendOpts: PendingOption[] = [];
      for (let x = 0; x <= avail; x++) {
        spendOpts.push({
          key: `x:${x}`,
          kind: 'choice',
          label: `Spend ${x} snout${x === 1 ? '' : 's'}`,
        });
      }
      return {
        ask: {
          side,
          prompt: `King smack XXL: choose how many snouts to spend (up to ${avail})`,
          options: spendOpts,
          ui: {
            kind: 'spendX',
            sourceCardKey: 'king_smack_xxl',
            sourceType: 'trick',
            title: 'How many snouts to spend?',
            subtitle: `Deal -1 Hp to the target bird for each snout spent (up to ${avail}).`,
            spendResource: 'snouts',
            spendMax: avail,
            spendPerUnitLabel: 'damage',
          },
        },
      };
    }
    const spent = Math.max(0, Math.min(avail, +t.choice.split(':')[1] || 0));
    S.eggs[side] -= spent;
    if (!S.eggsSpentThisRound) S.eggsSpentThisRound = { B: 0, P: 0 };
    S.eggsSpentThisRound[side] += spent;
    emit(S, { k: 'trick', side, key: 'king_smack_xxl', target: parseChoiceTarget(targetKey) });
    log(S, `King smack XXL spends ${spent} snout${spent === 1 ? '' : 's'}!`);
    // Quest check with ACTUAL snouts spent (The Pork Star counts 7+ snouts!)
    recordQuestOnCardPlay(S, side, t.uid || 0, 'trick', spent, { onlyCostQuests: true });
    if (S.winner) return;
    if (spent > 0) {
      const bonus = extraCardDamage(S, side, t.uid, t.trickDmgBonus ?? 0);
      applyDamageKey(S, targetKey, spent + bonus, 'King smack XXL', { sourceSide: side, fromEnemyTrick: !!t.fromTrick });
    }
  },

  setNextTrickDmgBonus(S, t) {
    const side = t.side!;
    if (!S.nextTrickDmgBonus) S.nextTrickDmgBonus = { B: 0, P: 0 };
    S.nextTrickDmgBonus[side] += t.amount ?? 0;
    log(S, `${t.src}: next trick this round deals +${t.amount} damage per target.`);
  },

  // Primitive 2: Stat Buffs, Debuffs, Temp Modifiers, Stat-Setting, Modals
  modStats(S, t) {
    const side = t.side!;
    const srcName = (t.trickKey && activeCards(S)[t.trickKey]?.name) || t.src || 'Effect';
    if (t.cond && !evalCondition(S, side, { lane: t.lane, uid: t.uid, targetSide: t.targetSide, targetLane: t.targetLane, targetUid: t.targetUid }, t.cond, t.condVal)) {
      pushThenTasks(S, t);
      return;
    }

    // Special Wizard once-only check
    if (t.scope === 'self' && t.cond === 'minEggs') {
      const selfU = findUnit(S, t);
      if (selfU && unitEffKey(selfU) === 'wizard') {
        if (selfU.wizardTriggered) return;
        selfU.wizardTriggered = true;
      }
    }

    const scope = t.scope || 'self';

    // Dual different targets (Revitalization, Pig snot)
    if (t.dualDiff) {
      const step = t.step ?? 0;
      const chosen = t.chosenKeys ?? [];
      if (step >= 2) {
        pushThenTasks(S, t);
        return;
      }
      if (t.upToTwo && step > 0 && t.choice === 'opt:done') {
        pushThenTasks(S, t);
        return;
      }
      const opts = scopeOptions(S, side, scope, {
        excludeKeys: new Set(chosen),
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) {
        pushThenTasks(S, t);
        return;
      }
      if (!t.choice) {
        const askOpts =
          t.upToTwo && step > 0
            ? [...opts, { key: 'opt:done', kind: 'choice' as const, label: 'Done (1 target)' }]
            : opts;
        return {
          ask: {
            side,
            prompt:
              t.upToTwo && step > 0
                ? `${srcName}: choose target 2 of 2, or Done`
                : `${srcName}: choose target ${step + 1} of 2`,
            options: askOpts,
          },
        };
      }
      if (ensureWardPaid(S, t, t.choice).pendingPay) return;
      const parts = t.choice.split(':');
      if (parts[0] === 'u') {
        const ts = parts[1] as Side;
        const tl = +parts[2];
        const u = S.players[ts].lanes[tl - 1];
        if (u) applyStatModToUnit(S, ts, tl, u, t, srcName);
      } else if (parts[0] === 'b' && t.hp) {
        const bs = parts[1] as Side;
        S.players[bs].hp += t.hp;
        log(S, `${BASE_WORD[bs]} gains +${t.hp} Hp (${S.players[bs].hp} total).`);
      }
      if (step + 1 < 2) {
        pushSeq(S, [{ ...t, step: step + 1, chosenKeys: [...chosen, t.choice], choice: undefined, wardPaidUids: t.wardPaidUids }]);
      } else {
        pushThenTasks(S, t);
      }
      return;
    }

    if (isTargetedScope(scope)) {
      const excludeUid = scope === 'otherOwnUnit' || scope === 'otherUnit' ? t.uid : undefined;
      const excludeCardKey = t.gainTraitsAndAbilities ? (t.sourceCardKey || 'copypig') : undefined;
      const opts = scopeOptions(S, side, scope, {
        excludeUid,
        excludeCardKey,
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) {
        pushThenTasks(S, t);
        return;
      }
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: `${srcName}: choose a target`,
            options: opts,
          },
        };
      }
      if (ensureWardPaid(S, t, t.choice).pendingPay) return;
      if (t.trickKey) {
        emit(S, { k: 'trick', side, key: t.trickKey, target: parseChoiceTarget(t.choice) });
      }
      const parts = t.choice.split(':');
      if (parts[0] === 'u') {
        const ts = parts[1] as Side;
        const tl = +parts[2];
        const u = S.players[ts].lanes[tl - 1];
        if (u) {
          if (t.copyTargetStats) {
            const selfU = findUnit(S, t);
            if (selfU) {
              const selfLane = findUnitLane(S, side, selfU.uid, t.lane) ?? 1;
              const prevA = effAtk(S, side, selfU);
              const prevH = Math.max(0, effHp(S, side, selfU));
              const targetA = effAtk(S, ts, u);
              const targetH = Math.max(1, effHp(S, ts, u));
              const pb = passiveBonus(S, side, selfU);
              applyAtkMod(S, side, selfU, { kind: 'set', amount: Math.max(0, targetA - pb.atk) });
              selfU.hp = targetH - pb.hp;
              selfU.tmpHp = 0;
              pushUnitEffect(selfU, { source: srcName, text: `Set to ${targetA}|${targetH}` });
              traceRecordStatDelta(S, side, selfLane, selfU, prevA, prevH, {
                atkDelta: targetA - prevA,
                hpDelta: targetH - prevH,
                isSet: true,
              });
              log(S, `${NAME(selfU, S)} copies ${NAME(u, S)}'s stats (${targetA}|${targetH}).`);
            }
          } else if (t.gainTraitsAndAbilities || t.becomeCopyWithStats) {
            const selfU = findUnit(S, t);
            if (selfU) {
              const effKey = unitEffKey(u);
              const td = activeCards(S)[effKey];
              selfU.copiedKey = effKey;
              if (t.becomeCopyWithStats) {
                setBaseAtkReset(selfU, t.becomeCopyWithStats.atk);
                selfU.hp = t.becomeCopyWithStats.hp;
                selfU.tmpHp = 0;
              }
              if (td.piercing || u.pierce) selfU.pierce = true;
              if (hasBubble(u)) selfU.bubble = true;
              if (hasLifesteal(u, S)) selfU.lifesteal = true;
              const tw = getUnitWard(u, S);
              if (tw) selfU.ward = { ...tw };
              if (u.grantedTraits?.length) {
                const cur = (selfU.grantedTraits = selfU.grantedTraits || []);
                for (const tr of u.grantedTraits) {
                  if (!cur.includes(tr)) cur.push(tr);
                }
              }
              if (u.tmpTraits?.length) {
                const cur = (selfU.tmpTraits = selfU.tmpTraits || []);
                for (const tr of u.tmpTraits) {
                  if (!cur.includes(tr)) cur.push(tr);
                }
              }
              pushUnitEffect(selfU, {
                source: srcName,
                text: td.text ? `Gained ${td.name}: ${td.text}` : `Gained ${td.name}'s traits & abilities`,
              });
              log(S, `${srcName} gains the traits and abilities of ${td.name}.`);
              const nextTasks: Task[] = [];
              // Copypig copies ALL Purple on-play variants (Play:, Boost, Surge, Scout:, Chain:)
              if (t.gainTraitsAndAbilities && effKey !== 'copypig' && effKey !== selfU.key) {
                const selfLane = S.players[side].lanes.findIndex((x) => x && x.uid === selfU.uid) + 1;
                nextTasks.push(
                  ...buildPurpleOnPlayTasks(S, {
                    side,
                    cardKey: effKey,
                    uid: selfU.uid,
                    lane: selfLane || t.lane,
                    cardType: 'unit',
                    priorPlayed: t.priorPlayedThisRound ?? Math.max(0, (S.playedFromHandThisRound?.[side] ?? 1) - 1),
                    spentResource: 0,
                    srcOverride: srcName,
                  })
                );
              }
              if (t.then?.length) {
                for (const sub of t.then) {
                  nextTasks.push({
                    ...sub,
                    side: t.side,
                    lane: t.lane,
                    uid: t.uid,
                    src: t.src,
                    sourceCardKey: t.sourceCardKey,
                    sourceType: t.sourceType,
                    isPurplePlay: t.isPurplePlay,
                    wardPaidUids: t.wardPaidUids,
                  });
                }
              }
              if (nextTasks.length) pushSeq(S, nextTasks);
              return;
            }
          } else {
            applyStatModToUnit(S, ts, tl, u, t, srcName);
            if (t.markOnSigil && t.uid != null) {
              const sig = S.players[side].sigils.find((s) => s && s.uid === t.uid);
              if (sig) sig.markedUid = u.uid;
            }
          }
        }
      } else if (parts[0] === 'b' && t.hp) {
        const bs = parts[1] as Side;
        S.players[bs].hp += t.hp;
        if (activeTraceListener && activeTraceTaskBuffer) {
          activeTraceTaskBuffer.baseHeals.push({ side: bs, amount: t.hp, hpAfter: S.players[bs].hp });
        }
        log(S, `${BASE_WORD[bs]} gains +${t.hp} Hp (${S.players[bs].hp} total).`);
      }
      pushThenTasks(S, t);
      return;
    }

    // Broadcast scopes
    const targets = resolveBroadcastUnits(S, side, t, scope);
    const destroySigilNow = () => {
      if (!t.destroySelfSigil || t.uid == null) return true;
      const sIdx = S.players[side].sigils.findIndex((s) => s && s.uid === t.uid);
      if (sIdx < 0) return false;
      const sig = S.players[side].sigils[sIdx]!;
      S.players[side].discard.push({ uid: sig.uid, key: sig.key });
      S.players[side].sigils[sIdx] = null;
      if (activeTraceListener && activeTraceTaskBuffer) {
        activeTraceTaskBuffer.sigilDestroys.push({ side, key: sig.key, expired: false });
      }
      emit(S, { k: 'sigilDestroy', side, slot: sIdx, key: sig.key });
      log(S, `${activeCards(S)[sig.key].name} is destroyed.`);
      return true;
    };
    if (t.destroySelfSigil && t.uid != null) {
      if (!targets.length) return;
      if (S.players[side].sigils.findIndex((s) => s && s.uid === t.uid) < 0) return;
      if (!S.isV4Preview) {
        destroySigilNow();
      }
    }
    for (const target of targets) {
      if (t.filterMaxAtk != null && effAtk(S, target.side, target.u) > t.filterMaxAtk) continue;
      applyStatModToUnit(S, target.side, target.lane, target.u, t, srcName);
    }
    if (t.destroySelfSigil && t.uid != null && S.isV4Preview) {
      destroySigilNow();
    }
    pushThenTasks(S, t);
  },

  didgeridork(S, t) {
    const side = t.side!;
    const mine = unitsOf(S, side);
    if (!mine.length) return;
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: 'Didgeridork: choose a bird to get +3 Hp, then +3 Atk this round',
          options: mine.map((x) => unitOption(S, side, x.lane)),
        },
      };
    }
    const lane = +t.choice.split(':')[2];
    emit(S, { k: 'trick', side, key: t.trickKey || 'didgeridork', target: { kind: 'unit', side, lane } });
    const u = S.players[side].lanes[lane - 1];
    if (u) {
      const prevA = effAtk(S, side, u);
      const prevH = Math.max(0, effHp(S, side, u));
      u.hp += 3;
      applyAtkMod(S, side, u, { kind: 'add', amount: 3, expiresEndOfRound: true });
      pushUnitEffect(u, { source: 'Didgeridork', text: '+3 Hp' });
      pushUnitEffect(u, { source: 'Didgeridork', text: '+3 Atk this round', temporary: true });
      traceRecordStatDelta(S, side, lane, u, prevA, prevH, { atkDelta: 3, hpDelta: 3, temporary: true });
      log(S, `${NAME(u, S)} gets +3 Hp and +3 Atk this round.`);
    }
  },

  modalChoice(S, t) {
    const side = t.side!;
    const choices = t.choices || [];
    if (!choices.length) return;
    const total = t.chooseCount ?? 1;
    const remaining = t.remaining ?? total;
    if (remaining <= 0) {
      pushThenTasks(S, t);
      return;
    }
    const stepIndex = total - remaining + 1;
    if (stepIndex > 1) {
      // Once the first sub-choice of a multi-choice card has resolved, play cannot be undone.
      S.playUndo = null;
    }
    const srcKey = t.sourceCardKey || findUnit(S, t)?.key;
    const srcType = t.sourceType || (srcKey ? activeCards(S)[srcKey]?.type : undefined);
    if (!t.choice) {
      const isAnchoredTerence = srcKey === 'swimming_terence';
      if (isAnchoredTerence) {
        const myLane = findUnitLane(S, side, t.uid, t.lane) || 1;
        return {
          ask: {
            side,
            prompt: `${t.src || 'Swimming Terence'}: choose for this round`,
            options: choices.map((c, idx) => ({
              key: `m:${idx}`,
              kind: 'choice' as const,
              label: idx === 0 ? '+1 Atk' : 'Shielded',
            })),
            ui: {
              kind: 'anchoredChoice',
              sourceCardKey: 'swimming_terence',
              sourceType: 'unit',
              title: 'Swimming Terence',
              subtitle: 'Choose for this round',
              anchor: { kind: 'unit', side, laneOrSlot: myLane },
            },
          },
        };
      }
      const splitOptions: SplitCardOption[] = choices.map((c, idx) => ({
        key: `m:${idx}`,
        text: c.text || c.label,
        disabled: !canPickModalChoice(S, side, c.task, t),
      }));
      const enabledOptions: PendingOption[] = choices
        .map((c, idx) => ({ c, idx }))
        .filter(({ idx }) => !splitOptions[idx].disabled)
        .map(({ c, idx }) => ({ key: `m:${idx}`, kind: 'choice' as const, label: c.label }));
      if (!enabledOptions.length) {
        if (t.fromTrick && srcKey && stepIndex === 1) {
          emit(S, { k: 'trick', side, key: srcKey, target: null });
        }
        pushThenTasks(S, t);
        return;
      }
      return {
        ask: {
          side,
          prompt: `${t.src || 'Choose'}${remaining > 1 ? ` (${remaining} left)` : ''}:`,
          options: enabledOptions,
          ui: {
            kind: 'splitCards',
            sourceCardKey: srcKey,
            sourceType: srcType,
            title: total > 1 ? `Choose one (${stepIndex}/${total})` : 'Choose one',
            stepIndex,
            stepTotal: total,
            splitOptions,
          },
        },
      };
    }
    const idx = +t.choice.split(':')[1];
    const picked = choices[idx];
    const nextTasks: Task[] = [];
    if (picked) {
      nextTasks.push({
        ...picked.task,
        side,
        lane: t.lane,
        uid: t.uid,
        src: picked.task.src || t.src,
        sourceCardKey: srcKey,
        sourceType: srcType,
        fromTrick: t.fromTrick,
        trickKey: t.fromTrick ? srcKey : undefined,
        trickDmgBonus: t.trickDmgBonus,
      });
    }
    if (remaining > 1) {
      nextTasks.push({ ...t, sourceCardKey: srcKey, sourceType: srcType, remaining: remaining - 1, choice: undefined });
    } else if (t.then && t.then.length) {
      for (const sub of t.then) {
        nextTasks.push({
          ...sub,
          side,
          lane: t.lane,
          uid: t.uid,
          src: sub.src || t.src,
          sourceCardKey: srcKey,
          sourceType: srcType,
          fromTrick: t.fromTrick,
        });
      }
    }
    if (nextTasks.length) pushSeq(S, nextTasks);
  },

  queueNextUnitBuff(S, t) {
    const side = t.side!;
    if (!t.nextUnitBuff) return;
    if (!S.nextUnitBuff) S.nextUnitBuff = { B: [], P: [] };
    S.nextUnitBuff[side].push({
      atk: t.nextUnitBuff.atk,
      hp: t.nextUnitBuff.hp,
      roundOnly: t.nextUnitBuff.roundOnly,
      round: S.round,
      src: t.src || 'Buff',
    });
    log(S, `${t.src}: next ${SIDE_WORD[side]} played gets ${formatStatEffect(t.nextUnitBuff.atk, t.nextUnitBuff.hp)}.`);
  },

  spendOptional(S, t) {
    const side = t.side!;
    const cost = t.spendCost ?? 0;
    const u = findUnit(S, t);
    if (!u || S.eggs[side] < cost) return;
    if (!t.choice) {
      const resWord = side === 'B' ? 'egg' : 'snout';
      const statTxt = formatStatEffect(t.atk, t.hp);
      return {
        ask: {
          side,
          prompt: `${t.src}: spend ${cost} ${resWord}${cost === 1 ? '' : 's'} for ${statTxt}?`,
          options: [
            { key: 'opt:yes', kind: 'choice', label: 'Yes' },
            { key: 'opt:no', kind: 'choice', label: 'No' },
          ],
          ui: {
            kind: 'yesNo',
            sourceCardKey: t.sourceCardKey || 'royal_guard',
            sourceType: t.sourceType || 'unit',
            title: `Spend ${cost} ${resWord}${cost === 1 ? '' : 's'} to give this ${statTxt}?`,
          },
        },
      };
    }
    if (t.choice === 'opt:yes' && S.eggs[side] >= cost) {
      S.eggs[side] -= cost;
      const lane = findUnitLane(S, side, t.uid, t.lane) || 1;
      applyStatModToUnit(S, side, lane, u, { t: 'modStats', atk: t.atk, hp: t.hp }, t.src || NAME(u, S));
    }
  },

  modSigil(S, t) {
    const side = t.side!;
    // Strict Counter Separation: countdown modifiers only hit countdown sigils, charge modifiers only hit charge sigils,
    // 'both' (e.g. Gardener pig) hits countdown or charge (adjusting each by its own counter type); Quest sigils are ALWAYS immune.
    const counterTarget = t.counterTarget ?? 'countdown';
    const matchesSigil = (s: SigilInstance | null): s is SigilInstance => {
      if (!s || typeof s.cd !== 'number') return false;
      if (s.sigilType === 'quest') return false;
      if (counterTarget === 'both') return s.sigilType === 'countdown' || s.sigilType === 'charge';
      return s.sigilType === counterTarget;
    };
    const applyDelta = (sSide: Side, slot: number, delta: number) => {
      const sig = S.players[sSide].sigils[slot];
      if (!sig || typeof sig.cd !== 'number') return;
      const noun = sig.sigilType === 'charge' ? 'charge' : 'countdown';
      sig.cd = sig.cd + delta;
      emit(S, { k: 'sigilCd', side: sSide, slot, key: sig.key, uid: sig.uid, cd: Math.max(0, sig.cd) });
      log(S, `${t.src} gives ${activeCards(S)[sig.key].name} ${delta > 0 ? `+${delta}` : delta} ${noun} (${Math.max(0, sig.cd)} left).`);
      if (sig.cd <= 0) {
        const P = S.players[sSide];
        P.discard.push({ uid: sig.uid, key: sig.key });
        P.sigils[slot] = null;
        emit(S, { k: 'sigilDestroy', side: sSide, slot, key: sig.key });
        log(S, `${activeCards(S)[sig.key].name} expires.`);
        if (activeCards(S)[sig.key].death) {
          pushSeq(S, [
            {
              ...activeCards(S)[sig.key].death!,
              side: sSide,
              uid: sig.uid,
              markedUid: sig.markedUid,
              storedUnit: sig.storedUnit,
              src: activeCards(S)[sig.key].name,
              sourceCardKey: sig.key,
              sourceType: 'sigil',
            },
          ]);
        }
      }
    };

    if (!t.step) {
      const opts: PendingOption[] = [];
      for (const sSide of ['B', 'P'] as Side[]) {
        S.players[sSide].sigils.forEach((s, idx) => {
          if (matchesSigil(s)) {
            opts.push({
              key: `s:${sSide}:${idx}`,
              kind: 'sigil',
              side: sSide,
              slot: idx,
              label: `${activeCards(S)[s.key].name} (${sSide === side ? 'Yours' : "Opp's"}, ${s.cd} ${s.sigilType === 'charge' ? 'chg' : 'cd'})`,
            });
          }
        });
      }
      if (!opts.length) return;
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: `${t.src}: choose a Sigil to adjust`,
            options: opts,
            ui: {
              kind: 'boardTarget',
              sourceCardKey: t.sourceCardKey || 'gardener_pig',
              sourceType: t.sourceType || 'unit',
              title: 'Choose a Sigil to adjust',
            },
          },
        };
      }
      const parts = t.choice.split(':');
      const sSide = parts[1] as Side;
      const slot = +parts[2];
      if (t.amount != null) {
        applyDelta(sSide, slot, t.amount);
        return;
      }
      pushSeq(S, [{ ...t, step: 1, targetSide: sSide, targetSlot: slot, choice: undefined }]);
      return;
    }
    const sSide = t.targetSide!;
    const slot = t.targetSlot!;
    const sig = S.players[sSide].sigils[slot];
    if (!sig || typeof sig.cd !== 'number') return;
    const noun = sig.sigilType === 'charge' ? 'charge' : 'countdown';
    const nounCap = sig.sigilType === 'charge' ? 'Charge' : 'Countdown';
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `${t.src}: adjust ${activeCards(S)[sig.key].name}`,
          options: [
            { key: 'd:+1', kind: 'choice', label: `+1 ${nounCap}` },
            { key: 'd:-1', kind: 'choice', label: `-1 ${nounCap}` },
          ],
          ui: {
            kind: 'anchoredChoice',
            sourceCardKey: t.sourceCardKey || 'gardener_pig',
            sourceType: t.sourceType || 'unit',
            title: activeCards(S)[sig.key].name,
            subtitle: `Adjust ${noun}`,
            anchor: { kind: 'sigil', side: sSide, laneOrSlot: slot },
          },
        },
      };
    }
    const delta = t.choice === 'd:+1' ? 1 : -1;
    applyDelta(sSide, slot, delta);
  },

  // Primitive 3: Token Generation & Summon
  makeToken(S, t) {
    const side = t.side!;
    const targetSide: Side = t.owner === 'opp' ? other(side) : side;
    const P = S.players[targetSide];
    const resolved = t.cardKey && !t.spec ? { key: t.cardKey } : resolveTokenForSide(t.spec!, targetSide, S);
    const key = resolved.key;
    const placement = t.placement || (t.here ? 'here' : 'choose');
    const crossSide = targetSide !== side;
    const spawned = [...(t.spawnedUids || [])];
    const spawnTasks: Task[] = [];

    const spawnOne = (lane: number) => {
      if (P.lanes[lane - 1]) return null;
      const unit = mkUnit(S, key, { token: true, madeBy: t.src });
      unit.playedRound = S.round;
      const onPlayEntries = collectUnitOnPlayTriggerEntries(S, targetSide, unit.uid, lane, unit.key, false);
      const finalAtk = t.overrideAtk ?? resolved.overrideAtk;
      const finalHp = t.overrideHp ?? resolved.overrideHp;
      if (finalAtk != null) setBaseAtkReset(unit, finalAtk);
      if (finalHp != null) unit.hp = finalHp;
      if (t.stun) unit.stunRound = S.round;
      P.lanes[lane - 1] = unit;
      spawned.push(unit.uid);
      emitUnitEnter(S, targetSide, lane, unit, true);
      const queuedNextBuffs = consumeQueuedNextUnitBuffs(S, targetSide);
      if (t.linkProtectOwner && t.uid != null) {
        const ownerU = findUnit(S, t);
        if (ownerU) ownerU.protectedByUid = unit.uid;
      }
      log(S, `A ${unit.atk}|${unit.hp} ${SIDE_WORD[targetSide]} token appears in lane ${lane}.`);
      const purpleTasks = buildPurpleOnPlayTasks(S, {
        side: targetSide,
        cardKey: key,
        uid: unit.uid,
        lane,
        cardType: 'unit',
        priorPlayed: S.playedFromHandThisRound?.[targetSide] ?? 0,
        spentResource: 0,
        isSummon: true,
      });
      spawnTasks.push(
        ...purpleTasks,
        ...sortTriggerEntries(onPlayEntries, S.reverseCombatRound === S.round),
        ...(queuedNextBuffs.length
          ? [{ t: 'applyQueuedNextUnitBuffsTask', side: targetSide, targetUid: unit.uid, targetLane: lane, queuedBuffs: queuedNextBuffs }]
          : [])
      );
      return unit;
    };

    const finishTokens = () => {
      const trailing: Task[] = [...spawnTasks];
      if (t.bonusAttackAfter && spawned.length) {
        for (const uid of spawned) {
          trailing.push({ t: 'bonusAttack', side: targetSide, uid, src: t.src });
        }
      }
      if (trailing.length) pushSeq(S, trailing);
      pushThenTasks(S, t);
    };

    const tokenAtk = t.overrideAtk ?? resolved.overrideAtk ?? activeCards(S)[key]?.atk ?? 0;

    if (placement === 'here') {
      if (t.lane && canEnterSpecificLane(S, targetSide, t.lane, { isPlay: true, unitAtk: tokenAtk })) spawnOne(t.lane);
      finishTokens();
      return;
    }
    if (placement === 'rightLane') {
      if (t.lane) {
        const rl = stepRight(side, t.lane);
        if (canEnterSpecificLane(S, targetSide, rl, { isPlay: true, unitAtk: tokenAtk })) spawnOne(rl);
      }
      finishTokens();
      return;
    }
    if (placement === 'eachOtherLane') {
      const candidates: number[] = [];
      for (let l = 1; l <= RULES.LANES; l++) {
        if (l !== t.lane && !P.lanes[l - 1] && !isLaneBlockedByEnemyPlay(S, targetSide, l, tokenAtk)) candidates.push(l);
      }
      for (const l of candidates) {
        if (!isLaneRepelled(S, targetSide, l)) spawnOne(l);
      }
      for (const l of candidates) {
        if (canEnterSpecificLane(S, targetSide, l, { isPlay: true, unitAtk: tokenAtk })) spawnOne(l);
      }
      finishTokens();
      return;
    }
    if (placement === 'eachOpenLane') {
      const candidates = openLanes(S, targetSide).filter((l) => !isLaneBlockedByEnemyPlay(S, targetSide, l, tokenAtk));
      for (const l of candidates) {
        if (!isLaneRepelled(S, targetSide, l)) spawnOne(l);
      }
      for (const l of candidates) {
        if (canEnterSpecificLane(S, targetSide, l, { isPlay: true, unitAtk: tokenAtk })) spawnOne(l);
      }
      finishTokens();
      return;
    }
    if (placement === 'eachEnemy') {
      const opp = other(targetSide);
      const candidates: number[] = [];
      for (let l = 1; l <= RULES.LANES; l++) {
        if (S.players[opp].lanes[l - 1] && !P.lanes[l - 1] && !isLaneBlockedByEnemyPlay(S, targetSide, l, tokenAtk)) {
          candidates.push(l);
        }
      }
      for (const l of candidates) {
        if (!isLaneRepelled(S, targetSide, l)) spawnOne(l);
      }
      for (const l of candidates) {
        if (canEnterSpecificLane(S, targetSide, l, { isPlay: true, unitAtk: tokenAtk })) spawnOne(l);
      }
      finishTokens();
      return;
    }

    let lanes: number[];
    if (placement === 'inFrontOfEnemy') {
      const opp = other(targetSide);
      lanes = [];
      for (let l = 1; l <= RULES.LANES; l++) {
        if (S.players[opp].lanes[l - 1] && canEnterSpecificLane(S, targetSide, l, { isPlay: true, unitAtk: tokenAtk })) {
          lanes.push(l);
        }
      }
      const guarded = lanes.filter((l) => {
        const e = S.players[opp].lanes[l - 1];
        return e && isGuard(e, S, opp);
      });
      if (guarded.length) lanes = guarded;
    } else {
      lanes = legalLanes(S, targetSide, key, tokenAtk);
    }

    let chosenLane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!chosenLane) {
      if (!lanes.length) {
        finishTokens();
        return;
      }
      if (lanes.length === 1) {
        chosenLane = lanes[0];
      } else {
        const dispAtk = t.overrideAtk ?? resolved.overrideAtk ?? activeCards(S)[key].atk;
        const dispHp = t.overrideHp ?? resolved.overrideHp ?? activeCards(S)[key].hp;
        return {
          ask: {
            side,
            prompt: `${t.src || 'Token'}: choose a lane for the ${dispAtk}|${dispHp} ${SIDE_WORD[targetSide]}`,
            options: laneOptions(S, targetSide, lanes, crossSide),
          },
        };
      }
    }
    spawnOne(chosenLane);
    if (t.count && t.count > 1) {
      pushSeq(S, [...spawnTasks, { ...t, count: t.count - 1, spawnedUids: spawned, choice: undefined }]);
    } else {
      finishTokens();
    }
  },

  summonDiscard(S, t) {
    const side = t.side!;
    const P = S.players[side];
    // Secret meeting: summonDiscardCosts = [1, 2]
    const costList = t.summonDiscardCosts;
    const exactCost = costList && costList.length ? costList[0] : undefined;

    if (!t.step) {
      const pickIndex = t.pickIndex ?? 1;
      const pickTotal =
        t.pickTotal ??
        (costList
          ? Math.max(
              1,
              costList.filter((reqCost) =>
                P.discard.some((c) => {
                  const cd = activeCards(S)[c.key];
                  return cd && cd.type === 'unit' && cd.cost === reqCost && legalLanes(S, side, c.key).length > 0;
                })
              ).length
            )
          : t.count ?? 1);
      if (t.summonedAny) {
        S.playUndo = null;
      }
      const discUnits = P.discard.filter((c) => {
        const cd = activeCards(S)[c.key];
        if (!cd || cd.type !== 'unit') return false;
        if (exactCost != null && cd.cost !== exactCost) return false;
        if (t.maxCost != null && cd.cost > t.maxCost) return false;
        return legalLanes(S, side, c.key).length > 0;
      });
      if (!discUnits.length) {
        if (costList && costList.length > 1) {
          pushSeq(S, [{ ...t, summonDiscardCosts: costList.slice(1), step: 0, pickIndex, pickTotal, choice: undefined }]);
        } else {
          if (!t.summonedAny && t.sourceType === 'trick' && t.sourceCardKey) {
            emit(S, { k: 'trick', side, key: t.sourceCardKey, target: null });
          }
          pushThenTasks(S, t);
        }
        return;
      }
      if (!t.choice) {
        const costHint = exactCost != null ? ` (${exactCost}-cost)` : t.maxCost != null ? ` (cost ≤ ${t.maxCost})` : '';
        const stepSuffix = pickTotal > 1 ? ` (${pickIndex}/${pickTotal})` : '';
        return {
          ask: {
            side,
            prompt: `${t.src}: choose a ${SIDE_WORD[side]}${costHint} from your discard pile to summon`,
            options: discUnits.map((c) => ({ key: `c:${c.uid}`, kind: 'card', uid: c.uid, cardKey: c.key, label: activeCards(S)[c.key].name })),
            ui: {
              kind: 'discardPick',
              sourceCardKey: t.sourceCardKey,
              sourceType: t.sourceType,
              discardOwner: side,
              title: `Choose a ${SIDE_WORD[side]}${costHint} to summon${stepSuffix}`,
              stepIndex: pickIndex,
              stepTotal: pickTotal,
            },
          },
        };
      }
      const chosenUid = +t.choice.split(':')[1];
      const idx = P.discard.findIndex((c) => c.uid === chosenUid);
      if (idx < 0) return;
      const chosenCard = P.discard[idx];
      const copies = t.summonCopies ?? 1;
      if (!t.summonCopies) {
        P.discard.splice(idx, 1);
      }
      pushSeq(S, [
        {
          ...t,
          step: 1,
          key: chosenCard.key,
          targetUid: !t.summonCopies ? chosenCard.uid : undefined,
          remaining: copies,
          pickIndex,
          pickTotal,
          choice: undefined,
        },
      ]);
      return;
    }
    const rem = t.remaining ?? 1;
    const lanes = t.key ? legalLanes(S, side, t.key) : [];
    if (!t.key || rem <= 0 || !lanes.length) {
      if (!t.summonedAny && t.sourceType === 'trick' && t.sourceCardKey) {
        emit(S, { k: 'trick', side, key: t.sourceCardKey, target: null });
      }
      pushThenTasks(S, t);
      return;
    }
    let lane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!lane) {
      if (lanes.length === 1) lane = lanes[0];
      else {
        return {
          ask: {
            side,
            prompt: `${t.src}: choose a lane to summon ${activeCards(S)[t.key].name}`,
            options: laneOptions(S, side, lanes),
            ui: {
              kind: 'boardTarget',
              sourceCardKey: t.sourceCardKey,
              sourceType: t.sourceType,
              title: `Choose a lane for ${activeCards(S)[t.key].name}`,
            },
          },
        };
      }
    }
    const followUps: Task[] = [];
    const nextPickIndex = (t.pickIndex ?? 1) + 1;
    const pickTotal = t.pickTotal ?? (costList ? costList.length : t.count ?? 1);
    if (rem > 1) {
      S.playUndo = null;
      followUps.push({ ...t, remaining: rem - 1, summonedAny: true, targetUid: undefined, choice: undefined });
    } else if (costList && costList.length > 1) {
      S.playUndo = null;
      followUps.push({ ...t, summonDiscardCosts: costList.slice(1), step: 0, summonedAny: true, pickIndex: nextPickIndex, pickTotal, key: undefined, targetUid: undefined, choice: undefined });
    } else if (t.count && t.count > 1) {
      S.playUndo = null;
      followUps.push({ ...t, count: t.count - 1, step: 0, summonedAny: true, pickIndex: nextPickIndex, pickTotal, key: undefined, targetUid: undefined, choice: undefined });
    } else if (t.then && t.then.length) {
      for (const sub of t.then) {
        followUps.push({ ...sub, side, lane: t.lane, uid: t.uid, targetUid: t.targetUid, src: sub.src || t.src, sourceCardKey: t.sourceCardKey, sourceType: t.sourceType });
      }
    }
    if (followUps.length) pushSeq(S, followUps);
    withTraceSummonOrigin('discard', () => {
      summonUnit(S, side, lane, t.key!, { uid: t.targetUid, noDrain: true });
    });
  },

  copySummonedUnit(S, t) {
    const side = t.side!;
    if (t.targetUid == null) return;
    const found = S.players[side].lanes.find((u) => u && u.uid === t.targetUid);
    if (!found) return;
    const lanes = legalLanes(S, side, found.key);
    if (!lanes.length) return;
    let lane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!lane) {
      if (lanes.length === 1) lane = lanes[0];
      else {
        return {
          ask: {
            side,
            prompt: `${t.src}: choose a lane for the copy of ${activeCards(S)[found.key].name}`,
            options: laneOptions(S, side, lanes),
          },
        };
      }
    }
    withTraceSummonOrigin('copy', () => {
      summonUnit(S, side, lane, found.key, { token: true, madeBy: t.src, noDrain: true });
    });
  },

  reviveUnitNoAbility(S, t) {
    const side = t.side!;
    if (!t.key) return;
    const unitAtk = activeCards(S)[t.key]?.atk ?? 0;
    let lane = t.lane && canEnterSpecificLane(S, side, t.lane, { isPlay: true, unitAtk }) ? t.lane : null;
    if (!lane) {
      const lanes = legalLanes(S, side, t.key, unitAtk);
      if (!lanes.length) return;
      lane = lanes[0];
    }
    withTraceSummonOrigin('revive', () => {
      summonUnit(S, side, lane, t.key!, { noDrain: true });
    });
  },

  makeCopies(S, t) {
    const side = t.side!;
    const count = t.remaining ?? t.copyCount ?? 1;
    const copyAtkFor = (u: UnitInstance): number => {
      if (t.copyStats?.atk != null) return t.copyStats.atk;
      if (t.exactCopy) {
        const curA = effAtk(S, side, u);
        return t.halfRoundUp ? Math.ceil(curA / 2) : curA;
      }
      return activeCards(S)[u.key]?.atk ?? 0;
    };
    if (!t.step) {
      const srcU = findUnit(S, t);
      const srcDefName = (srcU && activeCards(S)[srcU.key]?.name) || t.src;
      const mine = unitsOf(S, side).filter(
        (x) =>
          (t.scope !== 'otherOwnUnit' ||
            (x.u.uid !== t.uid && (!srcDefName || activeCards(S)[x.u.key]?.name !== srcDefName))) &&
          legalLanes(S, side, x.u.key, copyAtkFor(x.u)).length > 0
      );
      if (!mine.length) return;
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: `${t.src}: choose a ${SIDE_WORD[side]} to copy`,
            options: mine.map((x) => unitOption(S, side, x.lane)),
          },
        };
      }
      const lane = +t.choice.split(':')[2];
      const u = S.players[side].lanes[lane - 1];
      if (!u) return;
      if (t.trickKey) {
        emit(S, { k: 'trick', side, key: t.trickKey, target: { kind: 'unit', side, lane } });
      }
      let snap: StoredUnitSnapshot | undefined;
      let oAtk = t.copyStats?.atk;
      let oHp = t.copyStats?.hp;
      if (t.exactCopy) {
        const curA = effAtk(S, side, u);
        const curH = Math.max(1, effHp(S, side, u));
        snap = {
          key: u.key,
          ...(u.copiedKey ? { copiedKey: u.copiedKey } : {}),
          atk: curA,
          hasAtk: unitHasAtk(u, S),
          hp: curH,
          tmpAtk: 0,
          pierce: isPiercing(S, side, lane, u),
          bubble: hasBubble(u),
          lifesteal: hasLifesteal(u, S),
          ward: getUnitWard(u, S),
          ...(u.cantMultiTarget ? { cantMultiTarget: true } : {}),
          grantedTraits: u.grantedTraits ? [...u.grantedTraits] : [],
          effects: (u.effects || []).filter((e) => !e.temporary).map((e) => ({ ...e })),
        };
        if (t.halfRoundUp) {
          oAtk = Math.ceil(curA / 2);
          oHp = Math.max(1, Math.ceil(curH / 2));
        }
      }
      pushSeq(S, [
        {
          ...t,
          step: 1,
          key: u.key,
          storedUnit: snap,
          overrideAtk: oAtk,
          overrideHp: oHp,
          remaining: count,
          choice: undefined,
          trickKey: undefined,
        },
      ]);
      return;
    }
    const effectiveCopyAtk = t.overrideAtk ?? t.copyStats?.atk ?? t.storedUnit?.atk ?? (t.key ? activeCards(S)[t.key]?.atk ?? 0 : undefined);
    const lanes = t.key ? legalLanes(S, side, t.key, effectiveCopyAtk) : [];
    if (!t.key || count <= 0 || !lanes.length) return;
    let lane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!lane) {
      if (lanes.length === 1) lane = lanes[0];
      else {
        return {
          ask: {
            side,
            prompt: `${t.src}: choose a lane for ${activeCards(S)[t.key].name} copy`,
            options: laneOptions(S, side, lanes),
          },
        };
      }
    }
    if (count > 1) {
      pushSeq(S, [{ ...t, remaining: count - 1, choice: undefined }]);
    }
    withTraceSummonOrigin('copy', () => {
      summonUnit(S, side, lane, t.key!, {
        token: true,
        madeBy: t.src,
        exactFrom: t.storedUnit,
        overrideAtk: t.overrideAtk ?? t.copyStats?.atk,
        overrideHp: t.overrideHp ?? t.copyStats?.hp,
        noDrain: true,
      });
    });
  },

  dramaticEntrance(S, t) {
    const side = t.side!;
    const opp = other(side);
    const lanes = legalLanes(S, side, TOKEN_SPECS.bird_1_1, 1);
    if (!lanes.length) return;
    let lane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!lane) {
      if (lanes.length === 1) lane = lanes[0];
      else {
        return {
          ask: {
            side,
            prompt: 'Dramatic entrance: choose a lane (make a 1|1 bird and deal -2 Hp to any pig there)',
            options: laneOptions(S, side, lanes),
          },
        };
      }
    }
    const bonus = extraCardDamage(S, side, t.uid, t.trickDmgBonus ?? 0);
    const P = S.players[side];
    const unit = mkUnit(S, TOKEN_SPECS.bird_1_1, { token: true, madeBy: t.src || 'Dramatic entrance' });
    unit.playedRound = S.round;
    const onPlayEntries = collectUnitOnPlayTriggerEntries(S, side, unit.uid, lane, unit.key, false);
    P.lanes[lane - 1] = unit;
    emitUnitEnter(S, side, lane, unit, true);
    const queuedNextBuffs = consumeQueuedNextUnitBuffs(S, side);
    log(S, `Dramatic entrance: a 1|1 bird appears in lane ${lane}.`);
    if (S.players[opp].lanes[lane - 1]) {
      damageUnit(S, opp, lane, 2 + bonus, 'Dramatic entrance', { sourceSide: side, fromEnemyTrick: !!t.fromTrick });
    }
    const purpleTasks = buildPurpleOnPlayTasks(S, {
      side,
      cardKey: TOKEN_SPECS.bird_1_1,
      uid: unit.uid,
      lane,
      cardType: 'unit',
      priorPlayed: S.playedFromHandThisRound?.[side] ?? 0,
      spentResource: 0,
      isSummon: true,
    });
    const followUps: Task[] = [
      ...purpleTasks,
      ...sortTriggerEntries(onPlayEntries, S.reverseCombatRound === S.round),
      ...(queuedNextBuffs.length
        ? [{ t: 'applyQueuedNextUnitBuffsTask', side, targetUid: unit.uid, targetLane: lane, queuedBuffs: queuedNextBuffs }]
        : []),
    ];
    if (followUps.length) pushSeq(S, followUps);
  },

  // Primitive 4: Draw, Discard, Hand-Add & Deck Manipulation
  drawKeepDiscard(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (!t.step) {
      const drawn = drawCardsList(S, side, t.n ?? 3);
      if (drawn.length <= (t.keepCount ?? 1)) return;
      pushSeq(S, [{ ...t, step: 1, drawnUids: drawn.map((c) => c.uid), choice: undefined }]);
      return;
    }
    const allowed = new Set(t.drawnUids || []);
    const candidates = P.hand.filter((c) => allowed.has(c.uid));
    if (candidates.length <= 1) return;
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `${t.src}: choose 1 drawn card to KEEP (others are discarded)`,
          options: candidates.map((c) => ({ key: `c:${c.uid}`, kind: 'card', uid: c.uid, cardKey: c.key, label: activeCards(S)[c.key].name })),
        },
      };
    }
    const keepUid = +t.choice.split(':')[1];
    for (const c of candidates) {
      if (c.uid === keepUid) continue;
      const idx = P.hand.findIndex((x) => x.uid === c.uid);
      if (idx >= 0) {
        const removed = P.hand.splice(idx, 1)[0];
        discardFrom(S, side, removed, 'hand');
        log(S, `${P.name} discards ${activeCards(S)[originalCardKey(removed)].name}.`);
      }
    }
  },

  addCardToHand(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (!t.cardKey) return;
    const cardKey = flipCardKeyForSide(t.cardKey, side);
    if (!activeCards(S)[cardKey]) return;
    if (P.hand.length >= RULES.MAX_HAND) {
      log(S, `${P.name}'s hand is full — cannot add ${activeCards(S)[cardKey].name}.`);
      return;
    }
    const added: CardInstance = { uid: ++S.uidc, key: cardKey };
    P.hand.push(added);
    emit(S, {
      k: 'draw',
      side,
      uid: added.uid,
      ...(t.lane != null
        ? { srcKind: 'unit' as const, srcSide: side, srcLane: t.lane }
        : t.targetSlot != null
          ? { srcKind: 'sigil' as const, srcSide: side, srcSlot: t.targetSlot }
          : {}),
    });
    log(S, `${P.name} adds ${activeCards(S)[cardKey].name} to hand.`);
    pushThenTasks(S, t);
  },

  discardCards(S, t) {
    const side = t.side!;
    const opp = other(side);
    const mode = t.discardMode || 'hand';
    const count = t.remaining ?? t.count ?? 1;

    if (mode === 'allHand') {
      const P = S.players[side];
      const n = P.hand.length;
      while (P.hand.length) discardFrom(S, side, P.hand.pop()!, 'hand');
      if (n) log(S, `${P.name} discards their hand (${n} card${n === 1 ? '' : 's'}).`);
      pushThenTasks(S, t);
      return;
    }
    if (mode === 'deckTop') {
      const P = S.players[side];
      let milled = 0;
      for (let i = 0; i < count && P.deck.length > 0; i++) {
        const c = P.deck.pop()!;
        discardFrom(S, side, c, 'deck');
        milled++;
      }
      if (milled) log(S, `${P.name} discards the top ${milled} card${milled > 1 ? 's' : ''} of their deck.`);
      pushThenTasks(S, t);
      return;
    }
    if (mode === 'bothDeckTop') {
      for (const s of [side, opp] as Side[]) {
        const P = S.players[s];
        let milled = 0;
        for (let i = 0; i < count && P.deck.length > 0; i++) {
          discardFrom(S, s, P.deck.pop()!, 'deck');
          milled++;
        }
        if (milled) log(S, `${P.name} discards the top ${milled} card${milled > 1 ? 's' : ''} of their deck.`);
      }
      pushThenTasks(S, t);
      return;
    }
    if (mode === 'ownDeckTopOpt') {
      const P = S.players[side];
      if (!P.deck.length) return;
      S.playUndo = null;
      const top = P.deck[P.deck.length - 1];
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: `${t.src}: top of your deck is ${activeCards(S)[top.key].name}. Discard it?`,
            options: [
              { key: 'opt:discard', kind: 'choice', label: 'Discard' },
              { key: 'opt:keep', kind: 'choice', label: 'Leave on Top' },
            ],
            ui: {
              kind: 'deckTopReveal',
              sourceCardKey: t.sourceCardKey || 'pig_drone',
              sourceType: t.sourceType || 'unit',
              canCancel: false,
              title: 'Top of your deck',
              subtitle: 'Discard this card or leave it on top?',
              cards: [{ uid: top.uid, key: top.key, rankLabel: 'Top' }],
            },
          },
        };
      }
      if (t.choice === 'opt:discard') {
        const c = P.deck.pop()!;
        discardFrom(S, side, c, 'deck');
        log(S, `${t.src} discards ${activeCards(S)[originalCardKey(c)].name} from ${P.name}'s deck.`);
      } else {
        log(S, `${t.src} leaves the top card of ${P.name}'s deck.`);
      }
      return;
    }
    if (mode === 'oppDeckTopOpt') {
      const OP = S.players[opp];
      if (!OP.deck.length) return;
      S.playUndo = null;
      const top = OP.deck[OP.deck.length - 1];
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: `${t.src}: top of ${OP.name}'s deck is ${activeCards(S)[top.key].name}. Discard it?`,
            options: [
              { key: 'opt:discard', kind: 'choice', label: 'Discard' },
              { key: 'opt:keep', kind: 'choice', label: 'Leave on Top' },
            ],
            ui: {
              kind: 'deckTopReveal',
              sourceCardKey: t.sourceCardKey || 'imperial_probe_droid',
              sourceType: t.sourceType || 'unit',
              canCancel: false,
              title: `Top of ${OP.name}'s deck`,
              subtitle: 'Discard this card or leave it on top?',
              cards: [{ uid: top.uid, key: top.key, rankLabel: 'Top' }],
            },
          },
        };
      }
      if (t.choice === 'opt:discard') {
        const c = OP.deck.pop()!;
        discardFrom(S, opp, c, 'deck');
        log(S, `${t.src} discards ${activeCards(S)[originalCardKey(c)].name} from ${OP.name}'s deck.`);
      } else {
        log(S, `${t.src} leaves the top card of ${OP.name}'s deck.`);
      }
      return;
    }
    if (mode === 'oppHand') {
      const OP = S.players[opp];
      if (!OP.hand.length || count <= 0) {
        pushThenTasks(S, t);
        return;
      }
      if (!t.choice) {
        return {
          ask: {
            side: opp,
            prompt: `${t.src}: choose a card to discard`,
            options: OP.hand.map((c) => ({ key: `c:${c.uid}`, kind: 'card', uid: c.uid, cardKey: c.key, label: activeCards(S)[c.key].name })),
          },
        };
      }
      const uid = +t.choice.split(':')[1];
      const idx = OP.hand.findIndex((c) => c.uid === uid);
      if (idx >= 0) {
        const c = OP.hand.splice(idx, 1)[0];
        discardFrom(S, opp, c, 'hand');
        log(S, `${OP.name} discards ${activeCards(S)[originalCardKey(c)].name}.`);
      }
      if (count > 1) pushSeq(S, [{ ...t, remaining: count - 1, choice: undefined }]);
      else pushThenTasks(S, t);
      return;
    }

    // 'hand', 'storeFaceDown', or 'lockHandCard'
    const P = S.players[side];
    if (!P.hand.length || count <= 0) {
      pushThenTasks(S, t);
      return;
    }
    if ((mode === 'storeFaceDown' || mode === 'lockHandCard') && !findUnit(S, t)) {
      pushThenTasks(S, t);
      return;
    }
    if (!t.choice) {
      const unlocked = mode === 'lockHandCard' ? P.hand.filter((c) => !isHandCardLocked(S, side, c.uid)) : P.hand;
      const pool = unlocked.length ? unlocked : P.hand;
      const isWardDiscard = mode === 'hand' && t.src === 'Ward';
      return {
        ask: {
          side,
          prompt:
            mode === 'lockHandCard'
              ? `${t.src || 'Minion pig'}: choose a card in your hand to lock while this is on the board`
              : mode === 'storeFaceDown'
                ? `${t.src || 'Minion pig'}: choose a card to put face-down under this`
                : isWardDiscard
                  ? `Ward Cost: Discard ${count === 1 ? '1 card' : `${count} cards`}`
                  : `${t.src || 'Discard'}: choose a card to discard`,
          options: pool.map((c) => ({ key: `c:${c.uid}`, kind: 'card', uid: c.uid, cardKey: c.key, label: activeCards(S)[c.key].name })),
          ...(isWardDiscard
            ? {
                ui: {
                  kind: 'wardDiscard' as const,
                  sourceCardKey: t.sourceCardKey,
                  sourceType: t.sourceType,
                  canCancel: true,
                  title: count === 1 ? 'Ward Cost: Discard 1 card' : `Ward Cost: Discard ${count} cards`,
                  subtitle: 'Select a card from your hand to pay the Ward cost.',
                  cards: pool.map((c) => ({ uid: c.uid, key: c.key, optionKey: `c:${c.uid}` })),
                },
              }
            : {}),
        },
      };
    }
    const uid = +t.choice.split(':')[1];
    const idx = P.hand.findIndex((c) => c.uid === uid);
    if (idx >= 0) {
      if (mode === 'lockHandCard') {
        const u = findUnit(S, t);
        if (u) {
          u.lockedHandUid = P.hand[idx].uid;
          log(S, `${P.name} locks ${activeCards(S)[P.hand[idx].key].name} while ${t.src || 'Minion pig'} is on the board.`);
        }
      } else if (mode === 'storeFaceDown') {
        const u = findUnit(S, t);
        if (u) {
          const c = P.hand.splice(idx, 1)[0];
          u.storedCard = toOriginalCard(c);
          log(S, `${P.name} puts a card face-down under ${t.src || 'Minion pig'}.`);
        }
      } else {
        const c = P.hand.splice(idx, 1)[0];
        discardFrom(S, side, c, 'hand');
        log(S, `${P.name} discards ${activeCards(S)[originalCardKey(c)].name}.`);
        if (t.healEqualDiscardCost) {
          const heal = activeCards(S)[originalCardKey(c)].cost;
          if (heal > 0) {
            P.hp += heal;
            log(S, `${BASE_WORD[side]} gains +${heal} Hp (${P.hp} total).`);
          }
        }
      }
    }
    if (count > 1) pushSeq(S, [{ ...t, remaining: count - 1, choice: undefined }]);
    else pushThenTasks(S, t);
  },

  returnStoredCard(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (!t.key) return;
    if (P.hand.length >= RULES.MAX_HAND) {
      P.discard.push({ uid: t.targetUid ?? ++S.uidc, key: t.key });
      log(S, `${P.name}'s hand is full — stored card goes to discard.`);
      return;
    }
    const card: CardInstance = { uid: t.targetUid ?? ++S.uidc, key: t.key };
    P.hand.push(card);
    emit(S, {
      k: 'draw',
      side,
      uid: card.uid,
      ...(t.lane != null ? { srcKind: 'unit' as const, srcSide: side, srcLane: t.lane } : {}),
    });
    log(S, `${P.name} returns ${activeCards(S)[card.key].name} to hand.`);
  },

  thunderbird(S, t) {
    const side = t.side!;
    const opp = other(side);
    const P = S.players[side];
    const discarded = t.step ?? 0;
    const subStep = t.subStep ?? 0; // 0 = ask Yes/No, 1 = pick card from hand
    const finish = (n: number) => {
      if (n <= 0) return;
      const dmg = n + extraCardDamage(S, side, t.uid, 0);
      const { entries: tbEntries } = collectDeferredTriggers(S, () => {
        for (const { lane } of unitsOf(S, opp)) damageUnit(S, opp, lane, dmg, 'Thunderbird');
        damageBase(S, opp, dmg, 'Thunderbird');
      });
      if (tbEntries.length) pushSeq(S, sortTriggerEntries(tbEntries, S.reverseCombatRound === S.round));
    };
    if (discarded >= 3 || !P.hand.length) {
      finish(discarded);
      return;
    }
    if (discarded > 0) {
      S.playUndo = null;
    }
    if (subStep === 0) {
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt:
              discarded === 0
                ? 'Thunderbird: discard a card? (up to 3)'
                : `Thunderbird: discard another card? (${discarded}/3 discarded)`,
            options: [
              { key: 'tb:yes', kind: 'choice', label: 'Yes' },
              { key: 'opt:done', kind: 'choice', label: 'No' },
            ],
            ui: {
              kind: 'yesNo',
              sourceCardKey: 'thunderbird',
              sourceType: 'unit',
              title: discarded === 0 ? 'Discard a card?' : 'Discard another card?',
              subtitle:
                discarded === 0
                  ? 'Discard up to 3 cards to deal that much damage to all enemies.'
                  : `${discarded}/3 discarded so far. Deal -${discarded} Hp to all enemies if you stop now.`,
              stepIndex: discarded,
              stepTotal: 3,
            },
          },
        };
      }
      if (t.choice === 'opt:done') {
        finish(discarded);
        return;
      }
      if (t.choice === 'tb:yes') {
        pushSeq(S, [{ ...t, step: discarded, subStep: 1, choice: undefined }]);
        return;
      }
    }
    // subStep === 1: highlight hand cards to discard 1 card
    if (!t.choice) {
      const opts: PendingOption[] = P.hand.map((c) => ({
        key: `c:${c.uid}`,
        kind: 'card' as const,
        uid: c.uid,
        cardKey: c.key,
        label: activeCards(S)[c.key].name,
      }));
      return {
        ask: {
          side,
          prompt: `Thunderbird: choose a card to discard (${discarded + 1}/3)`,
          options: opts,
          ui: {
            kind: 'handPick',
            sourceCardKey: 'thunderbird',
            sourceType: 'unit',
            title: `Choose a card to discard (${discarded + 1}/3)`,
          },
        },
      };
    }
    const uid = +t.choice.split(':')[1];
    const idx = P.hand.findIndex((c) => c.uid === uid);
    if (idx >= 0) {
      S.playUndo = null;
      const c = P.hand.splice(idx, 1)[0];
      discardFrom(S, side, c, 'hand');
      log(S, `${P.name} discards ${activeCards(S)[originalCardKey(c)].name} for Thunderbird.`);
      pushSeq(S, [{ ...t, step: discarded + 1, subStep: 0, choice: undefined }]);
    } else {
      finish(discarded);
    }
  },

  fireOrb(S, t) {
    const side = t.side!;
    if (!S.fireOrbPlayed) S.fireOrbPlayed = { B: 0, P: 0 };
    const prior = S.fireOrbPlayed[side];
    const dmg = 3 + prior + extraCardDamage(S, side, t.uid, t.trickDmgBonus ?? 0);
    if (!t.choice) {
      const opts = anyTargets(S, {
        casterSide: side,
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) return;
      return {
        ask: {
          side,
          prompt: `Fire orb: choose a target for ${dmg} damage`,
          options: opts,
        },
      };
    }
    if (ensureWardPaid(S, t, t.choice).pendingPay) return;
    emit(S, { k: 'trick', side, key: 'fire_orb', target: parseChoiceTarget(t.choice) });
    applyDamageKey(S, t.choice, dmg, 'Fire orb', { sourceSide: side, fromEnemyTrick: !!t.fromTrick });
    S.fireOrbPlayed[side] = prior + 1;
    // Shuffle this Fire orb from discard back into deck
    const P = S.players[side];
    const dIdx = P.discard.findIndex((c) => c.uid === t.uid);
    if (dIdx >= 0) {
      const card = P.discard.splice(dIdx, 1)[0];
      P.deck.push(toOriginalCard(card));
      shuffle(S, P.deck);
      log(S, 'Fire orb is shuffled back into the deck.');
    }
  },

  gaiaLook(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (!P.deck.length) return;
    S.playUndo = null;
    const topCount = Math.min(4, P.deck.length);
    const topCards = P.deck.slice(P.deck.length - topCount).reverse();
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: 'Gaia: choose 1 of the top 4 cards to put in your hand (rest shuffle into deck)',
          options: topCards.map((c) => ({ key: `c:${c.uid}`, kind: 'card', uid: c.uid, cardKey: c.key, label: activeCards(S)[c.key].name })),
          ui: {
            kind: 'deckPeekKeep',
            sourceCardKey: 'gaia',
            sourceType: 'unit',
            canCancel: false,
            title: 'Choose 1 card to put in your hand',
            subtitle: 'The remaining cards shuffle back into your deck.',
            cardActionLabel: 'Put in hand',
            cards: topCards.map((c) => ({ uid: c.uid, key: c.key, optionKey: `c:${c.uid}` })),
          },
        },
      };
    }
    const keepUid = +t.choice.split(':')[1];
    const idx = P.deck.findIndex((c) => c.uid === keepUid);
    if (idx >= 0) {
      const kept = toOriginalCard(P.deck.splice(idx, 1)[0]);
      if (P.hand.length < RULES.MAX_HAND) {
        P.hand.push(kept);
        emit(S, { k: 'draw', side, uid: kept.uid });
        log(S, `Gaia puts ${activeCards(S)[kept.key].name} into ${P.name}'s hand.`);
      } else {
        P.deck.push(kept);
        log(S, `${P.name}'s hand is full — Gaia shuffles it back into the deck.`);
      }
    }
    shuffle(S, P.deck);
  },

  energyDrain(S, t) {
    const side = t.side!;
    const P = S.players[side];
    const discarded = P.hand.length;
    while (P.hand.length) {
      discardFrom(S, side, P.hand.pop()!, 'hand');
    }
    if (discarded > 0) log(S, `${P.name} discards ${discarded} card${discarded === 1 ? '' : 's'} for Energy drain.`);
    drawCardsList(S, side, discarded + 1);
  },

  salvageBottom(S, t) {
    const side = t.side!;
    const P = S.players[side];
    const n = t.count ?? 2;
    let moved = 0;
    for (let i = 0; i < n && P.hand.length < RULES.MAX_HAND; i++) {
      const idx = P.discard.findIndex((c) => c.uid !== t.uid);
      if (idx < 0) break;
      const c = toOriginalCard(P.discard.splice(idx, 1)[0]);
      P.hand.push(c);
      emit(S, { k: 'draw', side, uid: c.uid, srcKind: 'discard', srcSide: side });
      moved++;
    }
    if (moved) log(S, `Salvage returns ${moved} card${moved === 1 ? '' : 's'} from the bottom of the discard pile.`);
  },

  joinThePorkSide(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (!t.step) {
      S.playUndo = null;
      const milledUnits: CardInstance[] = [];
      let milled = 0;
      const millCount = S.isV4Preview ? 5 : 4;
      for (let i = 0; i < millCount && P.deck.length > 0; i++) {
        const c = toOriginalCard(P.deck.pop()!);
        discardFrom(S, side, c, 'deck');
        milled++;
        if (activeCards(S)[c.key]?.type === 'unit' && legalLanes(S, side, c.key).length > 0) milledUnits.push(c);
      }
      if (milled) log(S, `Join the pork side discards ${milled} cards from the deck.`);
      if (!milledUnits.length) {
        emit(S, { k: 'trick', side, key: 'join_the_pork_side', target: null });
        return;
      }
      pushSeq(S, [{ ...t, step: 1, optionUids: milledUnits.map((c) => c.uid), choice: undefined }]);
      return;
    }
    if (t.step === 1) {
      const allowed = new Set(t.optionUids || []);
      const choices = P.discard.filter((c) => allowed.has(c.uid) && legalLanes(S, side, c.key).length > 0);
      if (!choices.length) return;
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: 'Join the Pork side: choose a pig to summon',
            options: choices.map((c) => ({ key: `c:${c.uid}`, kind: 'card', uid: c.uid, cardKey: c.key, label: activeCards(S)[c.key].name })),
            ui: {
              kind: 'deckPeekKeep',
              sourceCardKey: 'join_the_pork_side',
              sourceType: 'trick',
              canCancel: false,
              title: 'Choose a pig to summon',
              cardActionLabel: 'Summon',
              cards: choices.map((c) => ({ uid: c.uid, key: c.key, optionKey: `c:${c.uid}` })),
            },
          },
        };
      }
      const chosenUid = +t.choice.split(':')[1];
      const idx = P.discard.findIndex((c) => c.uid === chosenUid);
      if (idx < 0) return;
      const card = P.discard.splice(idx, 1)[0];
      pushSeq(S, [{ ...t, step: 2, key: card.key, targetUid: card.uid, choice: undefined }]);
      return;
    }
    const lanes = t.key ? legalLanes(S, side, t.key) : [];
    if (!t.key || !lanes.length) return;
    let lane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!lane) {
      if (lanes.length === 1) lane = lanes[0];
      else {
        return {
          ask: {
            side,
            prompt: `Join the pork side: choose a lane for ${activeCards(S)[t.key].name}`,
            options: laneOptions(S, side, lanes),
            ui: {
              kind: 'boardTarget',
              sourceCardKey: 'join_the_pork_side',
              sourceType: 'trick',
              canCancel: false,
              title: `Choose a lane for ${activeCards(S)[t.key].name}`,
            },
          },
        };
      }
    }
    withTraceSummonOrigin('discard', () => {
      summonUnit(S, side, lane, t.key!, { uid: t.targetUid, noDrain: true });
    });
  },

  pirateSwapDiscardDeck(S, t) {
    const side = t.side!;
    const P = S.players[side];
    shuffle(S, P.discard);
    const oldDeck = P.deck;
    P.deck = P.discard;
    P.discard = oldDeck;
    log(S, `Pirate captain shuffles ${P.name}'s discard pile and swaps it with their deck.`);
  },

  allowReactUnit(S, t) {
    const side = t.side!;
    if (!S.reactUnitAllowed) S.reactUnitAllowed = { B: { round: 0, count: 0 }, P: { round: 0, count: 0 } };
    const cur = S.reactUnitAllowed[side];
    S.reactUnitAllowed[side] = { round: S.round, count: (cur.round === S.round ? cur.count : 0) + 1 };
    log(S, `${S.players[side].name} may play a ${SIDE_WORD[side]} during React this round.`);
    pushThenTasks(S, t);
  },

  salvageChooseUnit(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (P.hand.length >= RULES.MAX_HAND) return;
    const discUnits = P.discard.filter((c) => activeCards(S)[c.key]?.type === 'unit');
    if (!discUnits.length) return;
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `${t.src}: choose a ${SIDE_WORD[side]} from your discard pile to return to hand`,
          options: discUnits.map((c) => ({ key: `c:${c.uid}`, kind: 'card', uid: c.uid, cardKey: c.key, label: activeCards(S)[c.key].name })),
          ui: {
            kind: 'discardPick',
            sourceCardKey: t.sourceCardKey || 'necromancer',
            sourceType: t.sourceType || 'unit',
            discardOwner: side,
            title: `Choose a ${SIDE_WORD[side]} to return to hand`,
          },
        },
      };
    }
    const uid = +t.choice.split(':')[1];
    const idx = P.discard.findIndex((c) => c.uid === uid);
    if (idx >= 0) {
      const c = toOriginalCard(P.discard.splice(idx, 1)[0]);
      P.hand.push(c);
      emit(S, { k: 'draw', side, uid: c.uid, srcKind: 'discard', srcSide: side });
      log(S, `${t.src} returns ${activeCards(S)[c.key].name} to ${P.name}'s hand.`);
    }
  },

  // Primitive 5: Stun, Recall, Lane Movement & Swapping
  stunUnit(S, t) {
    const side = t.side!;
    const srcName = (t.trickKey && activeCards(S)[t.trickKey]?.name) || t.src || 'Stun';
    const scope = t.scope || 'enemyUnit';

    const hitOne = (ts: Side, tl: number) => {
      const u = S.players[ts].lanes[tl - 1];
      if (!u) return;
      if (isUnitTrickImmune(S, ts, u, side, t.fromTrick)) return;
      if (t.destroyIfStunned && isStunned(S, u)) {
        destroyUnit(S, ts, tl);
        return;
      }
      applyStunToUnit(S, ts, tl, !!t.stunNextRound, srcName);
      if (t.rememberStunTarget && t.uid != null) {
        const selfU = findUnit(S, t);
        if (selfU) selfU.markedStunUid = u.uid;
      }
    };

    if (isTargetedScope(scope) || scope === 'lowestAtkEnemy' || scope === 'lowestHpEnemy') {
      const excludeUid = scope === 'otherOwnUnit' || scope === 'otherUnit' ? t.uid : undefined;
      const opts = scopeOptions(S, side, scope, {
        excludeUid,
        maxAtk: t.maxAtk,
        exactAtk: t.exactAtk,
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) {
        pushThenTasks(S, t);
        return;
      }
      let choice = t.choice;
      if (!choice) {
        if ((scope === 'lowestAtkEnemy' || scope === 'lowestHpEnemy') && opts.length === 1) {
          choice = opts[0].key;
        } else {
          return { ask: { side, prompt: `${srcName}: choose a target to stun`, options: opts } };
        }
      }
      if (isTargetedScope(scope) && ensureWardPaid(S, t, choice).pendingPay) return;
      if (t.trickKey) {
        emit(S, { k: 'trick', side, key: t.trickKey, target: parseChoiceTarget(choice) });
      }
      const parts = choice.split(':');
      if (parts[0] === 'u') hitOne(parts[1] as Side, +parts[2]);
      pushThenTasks(S, t);
      return;
    }

    const targets = resolveBroadcastUnits(S, side, t, scope);
    for (const target of targets) {
      const a = effAtk(S, target.side, target.u);
      if (t.maxAtk != null && a > t.maxAtk) continue;
      if (t.exactAtk != null && a !== t.exactAtk) continue;
      hitOne(target.side, target.lane);
    }
    pushThenTasks(S, t);
  },

  dogzillaRestun(S, t) {
    const side = t.side!;
    const u = findUnit(S, t);
    if (!u || !u.markedStunUid) return;
    const opp = other(side);
    const idx = S.players[opp].lanes.findIndex((e) => e && e.uid === u.markedStunUid);
    if (idx >= 0) {
      applyStunToUnit(S, opp, idx + 1, false, 'Dogzilla');
    }
  },

  recallTarget(S, t) {
    const side = t.side!;
    const srcName = (t.trickKey && activeCards(S)[t.trickKey]?.name) || t.src || 'Recall';
    const scope = t.scope || 'enemyUnit';
    const rOpts = {
      costDelta: t.recallCostDelta,
      setCost: t.recallSetCost,
      playableThisRound: t.recallPlayableThisRound,
    };

    const doRecall = (ts: Side, tl: number) => {
      const targetU = S.players[ts].lanes[tl - 1];
      if (!targetU) return;
      if (isUnitTrickImmune(S, ts, targetU, side, t.fromTrick)) return;
      const snapAtk = effAtk(S, ts, targetU);
      const snapHp = Math.max(1, effHp(S, ts, targetU));
      recallUnit(S, ts, tl, rOpts);
      if (t.spec && !S.players[ts].lanes[tl - 1]) {
        pushSeq(S, [{ t: 'makeToken', spec: t.spec, side: ts, lane: tl, placement: 'here', src: srcName }]);
      } else if (t.spawnSameStats && !S.players[ts].lanes[tl - 1]) {
        const tokSpec = ts === 'B' ? 'bird_1_1' : 'pig_1_1';
        pushSeq(S, [
          {
            t: 'makeToken',
            spec: tokSpec,
            side: ts,
            lane: tl,
            placement: 'here',
            overrideAtk: snapAtk,
            overrideHp: snapHp,
            src: srcName,
          },
        ]);
      }
    };

    if (isTargetedScope(scope)) {
      const excludeUid = scope === 'otherOwnUnit' || scope === 'otherUnit' ? t.uid : undefined;
      const opts = scopeOptions(S, side, scope, {
        excludeUid,
        maxAtk: t.maxAtk,
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) {
        pushThenTasks(S, t);
        return;
      }
      if (!t.choice) {
        return { ask: { side, prompt: `${srcName}: choose a target to recall`, options: opts } };
      }
      if (ensureWardPaid(S, t, t.choice).pendingPay) return;
      if (t.trickKey) {
        emit(S, { k: 'trick', side, key: t.trickKey, target: parseChoiceTarget(t.choice) });
      }
      const parts = t.choice.split(':');
      if (parts[0] === 'u') doRecall(parts[1] as Side, +parts[2]);
      pushThenTasks(S, t);
      return;
    }

    const targets = resolveBroadcastUnits(S, side, t, scope);
    for (const target of targets) {
      doRecall(target.side, target.lane);
    }
    pushThenTasks(S, t);
  },

  recallSelfInstead() {
    // Handled directly inside destroyUnitsBatch before discard
  },

  moveUnitTask(S, t) {
    const side = t.side!;
    const opp = other(side);
    const srcName = (t.trickKey && activeCards(S)[t.trickKey]?.name) || t.src || 'Move';
    const scope = t.scope || 'ownUnit';
    const mode = t.moveMode || 'anyOpen';

    // Automatic single-target move modes (left1, toThisLane)
    if (mode === 'left1') {
      const targets = resolveBroadcastUnits(S, side, t, scope);
      for (const target of targets) {
        const dest = stepLeft(side, target.lane);
        if (canEnterSpecificLane(S, target.side, dest)) {
          moveUnit(S, target.side, target.lane, dest);
        }
      }
      pushThenTasks(S, t);
      return;
    }

    if (mode === 'toThisLane') {
      const myLane = findUnitLane(S, side, t.uid, t.lane);
      if (!myLane || !canEnterSpecificLane(S, opp, myLane)) {
        pushThenTasks(S, t);
        return;
      }
      const enemies = unitsOf(S, opp).filter((x) => x.lane !== myLane);
      if (!enemies.length) {
        pushThenTasks(S, t);
        return;
      }
      let choice = t.choice;
      if (!choice) {
        if (enemies.length === 1) choice = unitKey(opp, enemies[0].lane);
        else {
          return {
            ask: {
              side,
              prompt: `${srcName}: choose a ${SIDE_WORD[opp]} to pull into lane ${myLane}`,
              options: enemies.map((x) => unitOption(S, opp, x.lane)),
            },
          };
        }
      }
      const fromLane = +choice.split(':')[2];
      moveUnit(S, opp, fromLane, myLane);
      pushThenTasks(S, t);
      return;
    }

    const computeMoveDests = (mSide: Side, originLane: number): number[] => {
      const open = openLanes(S, mSide);
      if (mode === 'inFrontOfEnemy') {
        const enemySide = other(mSide);
        return open.filter((l) => !!S.players[enemySide].lanes[l - 1] && canEnterSpecificLane(S, mSide, l));
      }
      if (mode === 'adjacent') {
        return open.filter((l) => Math.abs(l - originLane) === 1 && canEnterSpecificLane(S, mSide, l));
      }
      return filterRepelLanes(S, mSide, open);
    };

    // Step 1: pick unit to move (unless scope === 'self')
    if (!t.step) {
      let targetSide: Side;
      let fromLane: number;
      if (scope === 'self') {
        const l = findUnitLane(S, side, t.uid, t.lane);
        if (!l) return;
        targetSide = side;
        fromLane = l;
      } else {
        const excludeUid = scope === 'otherOwnUnit' || scope === 'otherUnit' ? t.uid : undefined;
        // Filter to units whose side actually has a legal destination lane
        const allOpts = scopeOptions(S, side, scope, {
          excludeUid,
          fromTrick: t.fromTrick,
          checkWard: isWardActiveForTask(t),
          wardPaidUids: t.wardPaidUids,
        }).filter((opt) => {
          if (opt.kind !== 'unit' || !opt.side || !opt.lane) return false;
          return computeMoveDests(opt.side, opt.lane).length > 0;
        });
        if (!allOpts.length) {
          pushThenTasks(S, t);
          return;
        }
        let choice = t.choice;
        if (!choice) {
          return { ask: { side, prompt: `${srcName}: choose a unit to move`, options: allOpts } };
        }
        if (ensureWardPaid(S, t, choice).pendingPay) return;
        const parts = choice.split(':');
        targetSide = parts[1] as Side;
        fromLane = +parts[2];
      }

      const destLanes = computeMoveDests(targetSide, fromLane);
      if (!destLanes.length) {
        // Sling scope still buffs even if no open lane? Rule 4: playCheck guarantees open lane in front of enemy
        const u = S.players[targetSide].lanes[fromLane - 1];
        if (u && (t.atk || t.hp)) applyStatModToUnit(S, targetSide, fromLane, u, t, srcName);
        pushThenTasks(S, t);
        return;
      }
      if (destLanes.length === 1) {
        const dest = destLanes[0];
        moveUnit(S, targetSide, fromLane, dest);
        const moved = S.players[targetSide].lanes[dest - 1];
        if (moved) {
          if (t.atk || t.hp) applyStatModToUnit(S, targetSide, dest, moved, t, srcName);
          if (t.bonusAttackAfter) {
            pushSeq(S, [{ t: 'bonusAttack', side: targetSide, lane: dest, uid: moved.uid, src: srcName }]);
          }
        }
        pushThenTasks(S, t);
        return;
      }
      pushSeq(S, [{ ...t, step: 1, targetSide, sourceLane: fromLane, choice: undefined }]);
      return;
    }

    // Step 2: choose destination lane
    const targetSide = t.targetSide!;
    const fromLane = t.sourceLane!;
    const u = S.players[targetSide].lanes[fromLane - 1];
    if (!u) return;
    const destLanes = computeMoveDests(targetSide, fromLane);
    if (!destLanes.length) return;
    const crossSide = targetSide !== side;
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `${srcName}: choose a destination lane for ${NAME(u, S)}`,
          options: laneOptions(S, targetSide, destLanes, crossSide),
        },
      };
    }
    const dest = parseLaneChoice(t.choice);
    moveUnit(S, targetSide, fromLane, dest);
    const moved = S.players[targetSide].lanes[dest - 1];
    if (moved) {
      if (t.atk || t.hp) applyStatModToUnit(S, targetSide, dest, moved, t, srcName);
      if (t.bonusAttackAfter) {
        pushSeq(S, [{ t: 'bonusAttack', side: targetSide, lane: dest, uid: moved.uid, src: srcName }]);
      }
    }
    pushThenTasks(S, t);
  },

  swapUnits(S, t) {
    const side = t.side!;
    const srcName = t.src || 'Swap';
    // Charged Matilda: swap self with another own unit
    if (t.scope === 'otherOwnUnit') {
      const myLane = findUnitLane(S, side, t.uid, t.lane);
      if (!myLane) return;
      const others = unitsOf(S, side).filter((x) => x.lane !== myLane);
      if (!others.length) return;
      let choice = t.choice;
      if (!choice) {
        if (others.length === 1) choice = unitKey(side, others[0].lane);
        else {
          return {
            ask: {
              side,
              prompt: `${srcName}: choose another ${SIDE_WORD[side]} to swap places with`,
              options: others.map((x) => unitOption(S, side, x.lane)),
            },
          };
        }
      }
      const otherLane = +choice.split(':')[2];
      const P = S.players[side];
      const a = P.lanes[myLane - 1];
      const b = P.lanes[otherLane - 1];
      if (a && b) {
        P.lanes[myLane - 1] = b;
        P.lanes[otherLane - 1] = a;
        log(S, `${NAME(a, S)} and ${NAME(b, S)} swap lanes (${myLane} <-> ${otherLane}).`);
      }
      return;
    }

    // Umbrella ziplines: choose 2 own units to swap (and optionally buff both)
    const mine = unitsOf(S, side);
    if (mine.length < 2) return;
    if (!t.step) {
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: `${srcName}: choose first ${SIDE_WORD[side]} to swap`,
            options: mine.map((x) => unitOption(S, side, x.lane)),
          },
        };
      }
      const lane1 = +t.choice.split(':')[2];
      pushSeq(S, [{ ...t, step: 1, sourceLane: lane1, choice: undefined }]);
      return;
    }
    const lane1 = t.sourceLane!;
    const remaining = mine.filter((x) => x.lane !== lane1);
    if (!remaining.length) return;
    let choice = t.choice;
    if (!choice) {
      if (remaining.length === 1) choice = unitKey(side, remaining[0].lane);
      else {
        return {
          ask: {
            side,
            prompt: `${srcName}: choose second ${SIDE_WORD[side]} to swap`,
            options: remaining.map((x) => unitOption(S, side, x.lane)),
          },
        };
      }
    }
    const lane2 = +choice.split(':')[2];
    const P = S.players[side];
    const u1 = P.lanes[lane1 - 1];
    const u2 = P.lanes[lane2 - 1];
    if (u1 && u2) {
      P.lanes[lane1 - 1] = u2;
      P.lanes[lane2 - 1] = u1;
      log(S, `${NAME(u1, S)} and ${NAME(u2, S)} swap lanes (${lane1} <-> ${lane2}).`);
      if (t.atk || t.hp) {
        applyStatModToUnit(S, side, lane2, u1, t, srcName);
        applyStatModToUnit(S, side, lane1, u2, t, srcName);
      }
    }
  },

  birdquake(S, t) {
    const side = t.side!;
    const opp = other(side);
    const enemies = unitsOf(S, opp).filter((x) => !isUnitTrickImmune(S, opp, x.u, side, !!t.fromTrick));
    if (S.isV4Preview) {
      const toDestroy: { side: Side; lane: number }[] = [];
      const toStun: number[] = [];
      for (const { u, lane } of enemies) {
        const a = effAtk(S, opp, u);
        if (a <= 3) toDestroy.push({ side: opp, lane });
        else toStun.push(lane);
      }
      if (toDestroy.length) destroyUnitsBatch(S, toDestroy, { byEffect: true });
      for (const lane of toStun) applyStunToUnit(S, opp, lane, false, 'Birdquake');
      return;
    }
    for (const { u, lane } of enemies) {
      const a = effAtk(S, opp, u);
      if (a <= 3) {
        recallUnit(S, opp, lane);
      } else {
        applyStunToUnit(S, opp, lane, false, 'Birdquake');
      }
    }
  },

  guardianIntercept() {
    // Handled directly inside checkGuardianIntercept before combat/bonus attacks
  },

  tieFighterMove(S, t) {
    const side = t.side!;
    const u = findUnit(S, t);
    const lane = findUnitLane(S, side, t.uid, t.lane);
    if (!u || !lane || u.firstBaseHitRound === S.round) return;
    u.firstBaseHitRound = S.round;
    pushSeq(S, [{ t: 'moveUnitTask', scope: 'self', moveMode: 'anyOpen', side, lane, uid: u.uid, src: 'TIE fighter' }]);
  },

  recruit(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (!t.step) {
      const drawn = drawCardsList(S, side, 3);
      const pigs = drawn.filter((c) => activeCards(S)[c.key]?.type === 'unit' && legalLanes(S, side, c.key).length > 0).map((c) => c.uid);
      if (!pigs.length) {
        emit(S, { k: 'trick', side, key: 'recruit', target: null });
        return;
      }
      pushSeq(S, [{ ...t, step: 1, drawnUids: pigs, choice: undefined }]);
      return;
    }
    const queue = (t.drawnUids || []).filter((uid) => {
      const c = P.hand.find((h) => h.uid === uid);
      return !!(c && legalLanes(S, side, c.key).length > 0);
    });
    if (!queue.length) return;
    const curUid = queue[0];
    const card = P.hand.find((c) => c.uid === curUid)!;
    const lanes = legalLanes(S, side, card.key);
    if (!lanes.length) return;
    if (t.step === 1) {
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: `Recruit: summon ${activeCards(S)[card.key].name} stunned?`,
            options: [
              { key: 'opt:yes', kind: 'choice', label: 'Summon Stunned' },
              { key: 'opt:no', kind: 'choice', label: 'Keep in Hand' },
            ],
            ui: {
              kind: 'deckTopReveal',
              sourceCardKey: 'recruit',
              sourceType: 'trick',
              canCancel: false,
              title: 'Summon stunned?',
              subtitle: 'Or keep this pig in your hand.',
              cards: [{ uid: card.uid, key: card.key }],
            },
          },
        };
      }
      if (t.choice === 'opt:yes') {
        pushSeq(S, [{ ...t, step: 2, drawnUids: queue, choice: undefined }]);
      } else if (queue.length > 1) {
        pushSeq(S, [{ ...t, step: 1, drawnUids: queue.slice(1), choice: undefined }]);
      }
      return;
    }
    // Step 2: choose lane to summon stunned
    let lane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!lane) {
      if (lanes.length === 1) lane = lanes[0];
      else {
        return {
          ask: {
            side,
            prompt: `Recruit: choose a lane for ${activeCards(S)[card.key].name}`,
            options: laneOptions(S, side, lanes),
            ui: {
              kind: 'boardTarget',
              sourceCardKey: 'recruit',
              sourceType: 'trick',
              canCancel: false,
              title: `Choose a lane for ${activeCards(S)[card.key].name}`,
            },
          },
        };
      }
    }
    const hIdx = P.hand.findIndex((c) => c.uid === curUid);
    if (hIdx >= 0) {
      const removed = P.hand.splice(hIdx, 1)[0];
      if (queue.length > 1) {
        pushSeq(S, [{ ...t, step: 1, drawnUids: queue.slice(1), choice: undefined }]);
      }
      withTraceSummonOrigin('hand', () => {
        summonUnit(S, side, lane, removed.key, { uid: removed.uid, stunned: true, noDrain: true });
      });
    }
  },

  // Primitive 6: Destroy
  destroyTarget(S, t) {
    const side = t.side!;
    const srcName = (t.trickKey && activeCards(S)[t.trickKey]?.name) || t.src || 'Destroy';
    if (t.cond && !evalCondition(S, side, { lane: t.lane, uid: t.uid }, t.cond, t.condVal)) {
      pushThenTasks(S, t);
      return;
    }
    const scope = t.scope || 'enemyUnit';
    if (isTargetedScope(scope)) {
      const excludeUid = scope === 'otherOwnUnit' || scope === 'otherUnit' ? t.uid : undefined;
      let opts = scopeOptions(S, side, scope, {
        excludeUid,
        maxAtk: t.maxAtk,
        minAtk: t.minAtk,
        exactAtk: t.exactAtk,
        maxCombinedStats: t.maxCombinedStats,
        notPlayedThisRound: t.notPlayedThisRound,
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      });
      if (t.mustOpenLane && t.forCardKey) {
        opts = opts.filter(
          (o) => o.side === side && o.lane != null && canPlayUnitAfterVacatingLane(S, side, o.lane, t.forCardKey!)
        );
      }
      if (!opts.length) {
        pushThenTasks(S, t);
        return;
      }
      if (!t.choice) {
        return { ask: { side, prompt: `${srcName}: choose a target to destroy`, options: opts } };
      }
      if (ensureWardPaid(S, t, t.choice).pendingPay) return;
      if (t.trickKey) {
        emit(S, { k: 'trick', side, key: t.trickKey, target: parseChoiceTarget(t.choice) });
      }
      const parts = t.choice.split(':');
      let destroyed = false;
      if (parts[0] === 'u') {
        const ts = parts[1] as Side;
        const tl = +parts[2];
        const targetU = S.players[ts].lanes[tl - 1];
        if (targetU && t.destroyBelowTargetAtk) {
          const threshold = effAtk(S, ts, targetU);
          const toDestroy: { side: Side; lane: number }[] = [];
          for (const s of ['B', 'P'] as Side[]) {
            for (let l = 1; l <= RULES.LANES; l++) {
              const u = S.players[s].lanes[l - 1];
              if (u && effAtk(S, s, u) < threshold && !isUnitTrickImmune(S, s, u, side, t.fromTrick)) {
                toDestroy.push({ side: s, lane: l });
              }
            }
          }
          log(S, `${srcName}: destroying all units with less than ${threshold} Atk.`);
          if (toDestroy.length) {
            destroyUnitsBatch(S, toDestroy, { noFinale: t.noFinale, byEffect: true });
            destroyed = true;
          }
        } else if (targetU) {
          const snapA = effAtk(S, ts, targetU);
          const snapH = Math.max(0, effHp(S, ts, targetU));
          if (t.storeDestroyedOnSigil && t.uid != null) {
            const sig = S.players[side].sigils.find((s) => s && s.uid === t.uid);
            if (sig) {
              sig.storedUnit = {
                key: targetU.key,
                ...(targetU.origKey ? { origKey: targetU.origKey } : {}),
                ...(targetU.copiedKey ? { copiedKey: targetU.copiedKey } : {}),
                atk: snapA,
                hasAtk: unitHasAtk(targetU, S),
                hp: Math.max(1, snapH),
                tmpAtk: 0,
                pierce: isPiercing(S, ts, tl, targetU),
                bubble: hasBubble(targetU),
                lifesteal: hasLifesteal(targetU, S),
                ward: getUnitWard(targetU, S),
                ...(targetU.cantMultiTarget ? { cantMultiTarget: true } : {}),
                grantedTraits: targetU.grantedTraits ? [...targetU.grantedTraits] : [],
                effects: (targetU.effects || []).filter((e) => !e.temporary).map((e) => ({ ...e })),
              };
            }
          }
          if (t.storeDestroyedOnUnit && t.uid != null) {
            const selfU = findUnit(S, t);
            if (selfU) selfU.storedCard = { ...toOriginalCard(targetU), ownerSide: targetU.stolenFrom ?? ts };
          }
          if (t.adjStun) {
            for (const adj of [tl - 1, tl + 1]) {
              if (adj >= 1 && adj <= RULES.LANES && S.players[ts].lanes[adj - 1]) {
                applyStunToUnit(S, ts, adj, false, srcName);
              }
            }
          }
          destroyUnit(S, ts, tl, { noFinale: t.noFinale });
          destroyed = true;
          if (t.destroyAndGainStats) {
            const selfU = findUnit(S, t);
            const selfLane = findUnitLane(S, side, t.uid, t.lane) ?? 1;
            if (selfU) {
              const prevA = effAtk(S, side, selfU);
              const prevH = Math.max(0, effHp(S, side, selfU));
              if (snapA) applyAtkMod(S, side, selfU, { kind: 'add', amount: snapA });
              selfU.hp += snapH;
              pushUnitEffect(selfU, { source: srcName, text: formatStatEffect(snapA, snapH) });
              traceRecordStatDelta(S, side, selfLane, selfU, prevA, prevH, { atkDelta: snapA, hpDelta: snapH });
              log(S, `${NAME(selfU, S)} gains +${snapA}|+${snapH}.`);
            }
          }
        }
      }
      if (destroyed && t.destroyInOrderTo) {
        pushSeq(S, [
          {
            ...t.destroyInOrderTo,
            side,
            lane: t.lane,
            uid: t.uid,
            src: t.destroyInOrderTo.src || srcName,
            fromTrick: t.fromTrick,
            trickDmgBonus: t.trickDmgBonus,
          },
        ]);
      }
      pushThenTasks(S, t);
      return;
    }

    const targets = resolveBroadcastUnits(S, side, t, scope).filter((x) => {
      const a = effAtk(S, x.side, x.u);
      const h = Math.max(0, effHp(S, x.side, x.u));
      if (t.maxAtk != null && a > t.maxAtk) return false;
      if (t.minAtk != null && a < t.minAtk) return false;
      if (t.exactAtk != null && a !== t.exactAtk) return false;
      if (t.maxCombinedStats != null && a + h > t.maxCombinedStats) return false;
      if (t.notPlayedThisRound && x.u.playedRound === S.round) return false;
      return true;
    });
    if (targets.length) {
      destroyUnitsBatch(
        S,
        targets.map((x) => ({ side: x.side, lane: x.lane })),
        { noFinale: t.noFinale, byEffect: true }
      );
    }
    if (t.destroySigils) {
      for (const sSide of ['B', 'P'] as Side[]) {
        S.players[sSide].sigils.forEach((sig, i) => {
          if (!sig) return;
          S.players[sSide].discard.push({ uid: sig.uid, key: sig.key });
          S.players[sSide].sigils[i] = null;
          emit(S, { k: 'sigilDestroy', side: sSide, slot: i, key: sig.key });
          log(S, `${activeCards(S)[sig.key].name} is destroyed.`);
          if (!t.noFinale && activeCards(S)[sig.key].death) {
            pushSeq(S, [
              {
                ...activeCards(S)[sig.key].death!,
                side: sSide,
                uid: sig.uid,
                src: activeCards(S)[sig.key].name,
                markedUid: sig.markedUid,
                storedUnit: sig.storedUnit,
              },
            ]);
          }
        });
      }
    }
    pushThenTasks(S, t);
  },

  // Primitive 7: Heal Base
  healBase(S, t) {
    const side = t.side!;
    if (t.setBaseHp != null) {
      const tgt = t.to === 'enemy' ? other(side) : side;
      S.players[tgt].hp = t.setBaseHp;
      log(S, `${BASE_WORD[tgt]}'s Hp is set to ${t.setBaseHp}.`);
      pushThenTasks(S, t);
      return;
    }
    let amt = t.amount ?? 0;
    if (t.healPerDiscardTrick) {
      const trickCount = S.players[side].discard.filter(
        (c) => c.uid !== t.uid && activeCards(S)[c.key]?.type === 'trick'
      ).length;
      amt = trickCount * t.healPerDiscardTrick;
    }
    if (amt > 0) {
      if (t.to === 'both') {
        S.players.B.hp += amt;
        S.players.P.hp += amt;
        if (activeTraceListener && activeTraceTaskBuffer) {
          activeTraceTaskBuffer.baseHeals.push({ side: 'B', amount: amt, hpAfter: S.players.B.hp });
          activeTraceTaskBuffer.baseHeals.push({ side: 'P', amount: amt, hpAfter: S.players.P.hp });
        }
        log(S, `Both bases gain +${amt} Hp.`);
      } else {
        const tgt = t.to === 'enemy' ? other(side) : side;
        S.players[tgt].hp += amt;
        if (activeTraceListener && activeTraceTaskBuffer) {
          activeTraceTaskBuffer.baseHeals.push({ side: tgt, amount: amt, hpAfter: S.players[tgt].hp });
        }
        log(S, `${BASE_WORD[tgt]} gains +${amt} Hp (${S.players[tgt].hp} total).`);
      }
    }
    pushThenTasks(S, t);
  },

  // Primitive 8: Grant Trait / Damage Immunity
  grantTrait(S, t) {
    const side = t.side!;
    const srcName = t.src || 'Trait';
    const scope = t.scope || 'self';
    if (isTargetedScope(scope)) {
      const checkWard = isWardActiveForTask(t);
      const opts = scopeOptions(S, side, scope, {
        fromTrick: !!t.fromTrick,
        checkWard,
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) return;
      if (!t.choice) {
        const singleWard = opts.length === 1 && checkWard ? getTargetWard(S, side, opts[0].key) : null;
        if (opts.length === 1 && !singleWard) {
          t.choice = opts[0].key;
        } else {
          return {
            ask: {
              side,
              prompt: `${srcName}: choose a target`,
              options: opts,
              ui: {
                kind: 'boardTarget',
                sourceCardKey: t.sourceCardKey,
                sourceType: t.sourceType,
              },
            },
          };
        }
      }
      if (checkWard) {
        const wp = ensureWardPaid(S, t, t.choice);
        if (wp.pendingPay) return;
      }
      const parts = t.choice.split(':');
      if (parts[0] === 'u') {
        const ts = parts[1] as Side;
        const tl = +parts[2];
        const u = S.players[ts].lanes[tl - 1];
        if (u) applyStatModToUnit(S, ts, tl, u, t, srcName);
      }
      pushThenTasks(S, t);
      return;
    }
    const targets = resolveBroadcastUnits(S, side, t, scope);
    for (const target of targets) {
      applyStatModToUnit(S, target.side, target.lane, target.u, t, srcName);
    }
    pushThenTasks(S, t);
  },

  setDmgImmune(S, t) {
    const side = t.side!;
    const scope = t.scope || 'self';
    const targets = resolveBroadcastUnits(S, side, t, scope);
    for (const target of targets) {
      target.u.dmgImmuneRound = S.round;
      log(S, `${NAME(target.u, S)} cannot take damage this round.`);
    }
    pushThenTasks(S, t);
  },

  // =========================================================================
  // PASS 2 SPECIALIZED TASKS (Families 6-10)
  // =========================================================================

  jumbledHatchlings(S, t) {
    const side = t.side!;
    const avail = S.eggs[side];
    const baseCostPaid = t.amount2 ?? 1;
    if (avail <= 0) {
      recordQuestOnCardPlay(S, side, t.uid || 0, 'unit', baseCostPaid, { onlyCostQuests: true });
      return;
    }
    if (!t.choice) {
      const opts: PendingOption[] = [];
      for (let x = 0; x <= avail; x++) {
        opts.push({ key: `x:${x}`, kind: 'choice', label: `Spend ${x} egg${x === 1 ? '' : 's'} (+${x}|+${x})` });
      }
      return {
        ask: {
          side,
          prompt: `Jumbled Hatchlings: choose extra eggs to spend (up to ${avail})`,
          options: opts,
          ui: {
            kind: 'spendX',
            sourceCardKey: 'jumbled_hatchlings',
            sourceType: 'unit',
            title: 'How many extra eggs to spend?',
            subtitle: `Gain +1|+1 for each extra egg spent (up to ${avail}).`,
            spendResource: 'eggs',
            spendMax: avail,
            spendPerUnitLabel: '+1|+1',
          },
        },
      };
    }
    const spent = Math.max(0, Math.min(avail, +t.choice.split(':')[1] || 0));
    if (spent > 0) {
      S.eggs[side] -= spent;
      if (!S.eggsSpentThisRound) S.eggsSpentThisRound = { B: 0, P: 0 };
      S.eggsSpentThisRound[side] += spent;
      const u = findUnit(S, t);
      const lane = findUnitLane(S, side, t.uid, t.lane) ?? 1;
      if (u) {
        const prevA = effAtk(S, side, u);
        const prevH = Math.max(0, effHp(S, side, u));
        applyAtkMod(S, side, u, { kind: 'add', amount: spent });
        u.hp += spent;
        pushUnitEffect(u, { source: 'Jumbled Hatchlings', text: formatStatEffect(spent, spent) });
        traceRecordStatDelta(S, side, lane, u, prevA, prevH, { atkDelta: spent, hpDelta: spent });
        log(S, `Jumbled Hatchlings spends ${spent} extra egg${spent === 1 ? '' : 's'} and gets +${spent}|+${spent}.`);
      }
    }
    recordQuestOnCardPlay(S, side, t.uid || 0, 'unit', baseCostPaid + spent, { onlyCostQuests: true });
  },

  mutualFight(S, t) {
    const side = t.side!;
    const opp = other(side);
    const srcName = t.src || 'Fight';

    const executeFight = (aSide: Side, aLane: number, bSide: Side, bLane: number) => {
      const uA = S.players[aSide].lanes[aLane - 1];
      const uB = S.players[bSide].lanes[bLane - 1];
      if (!uA || !uB) return;
      const atkA = effAtk(S, aSide, uA);
      const atkB = effAtk(S, bSide, uB);
      log(S, `${NAME(uA, S)} and ${NAME(uB, S)} attack each other!`);
      if (atkA > 0) {
        damageUnit(S, bSide, bLane, atkA, NAME(uA, S), {
          isCombat: true,
          isAttack: true,
          sourceSide: aSide,
          attackerSide: aSide,
          attackerUid: uA.uid,
          attackerLane: aLane,
        });
      }
      if (atkB > 0) {
        damageUnit(S, aSide, aLane, atkB, NAME(uB, S), {
          isCombat: true,
          isAttack: true,
          sourceSide: bSide,
          attackerSide: bSide,
          attackerUid: uB.uid,
          attackerLane: bLane,
        });
      }
    };

    // Grand Moff Tarkin: trigger-based self vs played enemy unit
    if (t.scope === 'self' && t.useTriggerTarget) {
      const myLane = findUnitLane(S, side, t.uid, t.lane);
      if (!myLane || !t.targetSide || !t.targetLane) return;
      const tu = S.players[t.targetSide].lanes[t.targetLane - 1];
      if (!tu || (t.targetUid != null && tu.uid !== t.targetUid)) return;
      executeFight(side, myLane, t.targetSide, t.targetLane);
      return;
    }

    // Samurai: self vs chosen enemy unit
    if (t.scope === 'self') {
      const myLane = findUnitLane(S, side, t.uid, t.lane);
      if (!myLane) return;
      const opts = scopeOptions(S, side, 'enemyUnit', {
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      });
      if (!opts.length) return;
      if (!t.choice) {
        return { ask: { side, prompt: `${srcName}: choose an enemy to fight`, options: opts } };
      }
      if (ensureWardPaid(S, t, t.choice).pendingPay) return;
      const parts = t.choice.split(':');
      if (parts[0] === 'u') executeFight(side, myLane, parts[1] as Side, +parts[2]);
      return;
    }

    // Duel of honor: step 0 pick own unit, step 1 pick enemy unit
    if (!t.step) {
      const ownOpts = scopeOptions(S, side, 'ownUnit', { fromTrick: t.fromTrick });
      if (!ownOpts.length) return;
      if (!t.choice) {
        return { ask: { side, prompt: `${srcName}: choose your ${SIDE_WORD[side]}`, options: ownOpts } };
      }
      pushSeq(S, [{ ...t, step: 1, chosenKeys: [t.choice], choice: undefined }]);
      return;
    }
    const ownKey = t.chosenKeys?.[0];
    if (!ownKey) return;
    const enOpts = scopeOptions(S, side, 'enemyUnit', {
      fromTrick: t.fromTrick,
      checkWard: isWardActiveForTask(t),
      wardPaidUids: t.wardPaidUids,
    });
    if (!enOpts.length) return;
    if (!t.choice) {
      return { ask: { side, prompt: `${srcName}: choose an enemy ${SIDE_WORD[opp]}`, options: enOpts } };
    }
    if (ensureWardPaid(S, t, t.choice).pendingPay) return;
    const pA = ownKey.split(':');
    const pB = t.choice.split(':');
    if (pA[0] === 'u' && pB[0] === 'u') {
      executeFight(pA[1] as Side, +pA[2], pB[1] as Side, +pB[2]);
    }
  },

  flockOfBirds(S, t) {
    const side = t.side!;
    const opp = other(side);
    const mine = unitsOf(S, side);
    if (!mine.length) return;
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `Flock of birds: choose a ${SIDE_WORD[side]} to destroy`,
          options: mine.map((x) => unitOption(S, side, x.lane)),
        },
      };
    }
    const lane = +t.choice.split(':')[2];
    const u = S.players[side].lanes[lane - 1];
    if (!u) return;
    emit(S, { k: 'trick', side, key: t.trickKey || 'flock_of_birds', target: { kind: 'unit', side, lane } });
    const atk = effAtk(S, side, u);
    const dmg = atk + (atk > 0 ? extraCardDamage(S, side, t.uid, t.trickDmgBonus ?? 0) : 0);
    destroyUnit(S, side, lane);
    const dOpts: DamageOpts = { sourceSide: side, fromEnemyTrick: !!t.fromTrick };
    const { entries: flockEntries } = collectDeferredTriggers(S, () => {
      for (const { lane: el } of unitsOf(S, opp)) {
        damageUnit(S, opp, el, dmg, 'Flock of birds', dOpts);
      }
      damageBase(S, opp, dmg, 'Flock of birds', dOpts);
    });
    if (flockEntries.length) pushSeq(S, sortTriggerEntries(flockEntries, S.reverseCombatRound === S.round));
  },

  markTargetOnSigil(S, t) {
    const side = t.side!;
    const opts = scopeOptions(S, side, t.scope || 'enemyUnit', {
      checkWard: isWardActiveForTask(t),
      wardPaidUids: t.wardPaidUids,
    });
    if (!opts.length) return;
    if (!t.choice) {
      return { ask: { side, prompt: `${t.src}: choose a target to mark`, options: opts } };
    }
    if (ensureWardPaid(S, t, t.choice).pendingPay) return;
    const parts = t.choice.split(':');
    if (parts[0] === 'u') {
      const ts = parts[1] as Side;
      const tl = +parts[2];
      const u = S.players[ts].lanes[tl - 1];
      const sig = S.players[side].sigils.find((s) => s && s.uid === t.uid);
      if (u && sig) {
        sig.markedUid = u.uid;
        log(S, `${t.src} marks ${NAME(u, S)}.`);
      }
    }
  },

  destroyMarkedUnit(S, t) {
    if (t.markedUid == null) return;
    for (const s of ['B', 'P'] as Side[]) {
      const idx = S.players[s].lanes.findIndex((u) => u && u.uid === t.markedUid);
      if (idx >= 0) {
        destroyUnit(S, s, idx + 1);
        return;
      }
    }
  },

  dramaticReturnFinale(S, t) {
    const side = t.side!;
    if (!t.storedUnit) return;
    const lanes = legalLanes(S, side, t.storedUnit.key, t.storedUnit.atk + 3);
    if (!lanes.length) return;
    let lane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!lane) {
      if (lanes.length === 1) lane = lanes[0];
      else {
        return {
          ask: {
            side,
            prompt: `Dramatic return: choose a lane for ${activeCards(S)[t.storedUnit.key].name}`,
            options: laneOptions(S, side, lanes),
          },
        };
      }
    }
    withTraceSummonOrigin('copy', () => {
      summonUnit(S, side, lane, t.storedUnit!.key, {
        token: true,
        madeBy: t.src || 'Dramatic return',
        exactFrom: t.storedUnit,
        overrideAtk: t.storedUnit!.atk + 3,
        overrideHp: t.storedUnit!.hp + (S.isV4Preview ? 2 : 4),
        noDrain: true,
      });
    });
  },

  melodyFinale(S, t) {
    const side = t.side!;
    const returnSide = t.targetSide ?? other(side);
    if (!t.key) return;
    const lanes = filterRepelLanes(S, returnSide, openLanes(S, returnSide));
    if (!lanes.length) return;
    let lane = t.choice ? parseLaneChoice(t.choice) : null;
    if (!lane) {
      if (lanes.length === 1) lane = lanes[0];
      else {
        return {
          ask: {
            side: returnSide,
            prompt: `Melody: choose a lane to put ${activeCards(S)[t.key].name} back`,
            options: laneOptions(S, returnSide, lanes),
          },
        };
      }
    }
    putUnit(S, returnSide, lane, t.key, { uid: t.targetUid });
  },

  destroyOwnBase(S, t) {
    const side = t.side!;
    const prevHp = S.players[side].hp;
    S.players[side].hp = 0;
    log(S, `${t.src} destroys the ${BASE_WORD[side]}!`);
    if (prevHp > 0) {
      emit(S, { k: 'basehit', side, amount: prevHp, lethal: true });
    }
  },

  commitDiscard(S, t) {
    if (!t.side || !t.key) return;
    S.players[t.side].discard.push({ uid: t.uid ?? ++S.uidc, key: t.key });
  },

  hotDogVendorRevive(S, t) {
    const side = t.side!;
    if (!t.key) return;
    const reviveAtk = t.overrideAtk ?? activeCards(S)[t.key]?.atk ?? 0;
    const lane =
      t.lane && canEnterSpecificLane(S, side, t.lane, { isPlay: true, unitAtk: reviveAtk })
        ? t.lane
        : legalLanes(S, side, t.key, reviveAtk)[0] ?? null;
    if (!lane) {
      if (!t.token) {
        const origSide = t.targetSide ?? side;
        S.players[origSide].discard.push({ uid: t.uid ?? ++S.uidc, key: t.origKey || t.key });
      }
      return;
    }
    withTraceSummonOrigin('revive', () => {
      summonUnit(S, side, lane, t.key!, {
        overrideAtk: t.overrideAtk,
        overrideHp: t.overrideHp,
        halfBaseAtk: t.overrideAtk,
        halfBaseHp: t.overrideHp,
        noDrain: true,
      });
    });
  },

  captnRevive(S, t) {
    const side = t.side!;
    if (t.token || !t.key || !t.targetLane) return;
    if (!canEnterSpecificLane(S, side, t.targetLane, { isPlay: true, unitAtk: 1 })) return;
    withTraceSummonOrigin('revive', () => {
      summonUnit(S, side, t.targetLane!, t.key!, {
        token: true,
        madeBy: t.src || "Capt'n",
        overrideAtk: 1,
        overrideHp: 1,
        noDrain: true,
      });
    });
  },

  dupStationTrigger(S, t) {
    const side = t.side!;
    let copyKey = t.key;
    if (!copyKey && t.targetSide && t.targetUid != null) {
      const found = S.players[t.targetSide].lanes.find((x) => x && x.uid === t.targetUid);
      if (found) copyKey = found.key;
    }
    if (!copyKey && t.targetSide && t.targetLane) {
      const found = S.players[t.targetSide].lanes[t.targetLane - 1];
      if (found) copyKey = found.key;
    }
    const lanes = copyKey ? legalLanes(S, side, copyKey) : [];
    if (!copyKey || !lanes.length) return;

    const destroyDupSigil = (): string | null => {
      const sIdx = S.players[side].sigils.findIndex((s) => s && s.uid === t.uid);
      if (sIdx < 0) return null;
      const sig = S.players[side].sigils[sIdx]!;
      const sigName = activeCards(S)[sig.key].name;
      S.players[side].discard.push({ uid: sig.uid, key: sig.key });
      S.players[side].sigils[sIdx] = null;
      if (activeTraceListener && activeTraceTaskBuffer) {
        activeTraceTaskBuffer.sigilDestroys.push({ side, key: sig.key, expired: false });
      }
      emit(S, { k: 'sigilDestroy', side, slot: sIdx, key: sig.key });
      log(S, `${sigName} is destroyed to copy ${activeCards(S)[copyKey!].name}.`);
      return sigName;
    };

    if (S.isV4Preview) {
      // V4 order: make the copy first, then destroy Duplication station
      const sIdx = S.players[side].sigils.findIndex((s) => s && s.uid === t.uid);
      if (sIdx < 0) return;
      let lane: number | null = t.choice ? parseLaneChoice(t.choice) : null;
      if (!lane) {
        if (lanes.length === 1) {
          lane = lanes[0];
        } else {
          return {
            ask: {
              side,
              prompt: `Duplication station: choose a lane for ${activeCards(S)[copyKey].name}`,
              options: laneOptions(S, side, lanes),
            },
          };
        }
      }
      withTraceSummonOrigin('copy', () => {
        summonUnit(S, side, lane!, copyKey!, { token: true, madeBy: t.src || 'Duplication station', noDrain: true });
      });
      destroyDupSigil();
      return;
    }

    if (!t.step) {
      const sigName = destroyDupSigil();
      if (!sigName) return;
      if (lanes.length === 1) {
        withTraceSummonOrigin('copy', () => {
          summonUnit(S, side, lanes[0], copyKey!, { token: true, madeBy: t.src || sigName, noDrain: true });
        });
        return;
      }
      pushSeq(S, [{ ...t, step: 1, key: copyKey, choice: undefined }]);
      return;
    }
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `Duplication station: choose a lane for ${activeCards(S)[copyKey].name}`,
          options: laneOptions(S, side, lanes),
        },
      };
    }
    const lane = parseLaneChoice(t.choice);
    withTraceSummonOrigin('copy', () => {
      summonUnit(S, side, lane, copyKey!, { token: true, madeBy: t.src || 'Duplication station', noDrain: true });
    });
  },

  stealUnit(S, t) {
    const side = t.side!;
    const opp = other(side);
    const srcName = t.src || 'Steal';

    const validDestLanes = (stolenLane: number): number[] => {
      const open = openLanes(S, side);
      const nonRepelled = open.filter((l) => l === stolenLane || !isLaneRepelled(S, side, l));
      const repelledSafe = nonRepelled.length ? nonRepelled : open;
      if (t.stealInFrontOfEnemy) {
        return repelledSafe.filter((l) => l !== stolenLane && !!S.players[opp].lanes[l - 1]);
      }
      return repelledSafe;
    };

    if (!t.step) {
      const opts = scopeOptions(S, side, 'enemyUnit', {
        maxAtk: t.maxAtk,
        fromTrick: t.fromTrick,
        checkWard: isWardActiveForTask(t),
        wardPaidUids: t.wardPaidUids,
      }).filter((o) => o.lane != null && validDestLanes(o.lane).length > 0);
      if (!opts.length) return;
      if (!t.choice) {
        return { ask: { side, prompt: `${srcName}: choose a ${SIDE_WORD[opp]} to take control of`, options: opts } };
      }
      if (ensureWardPaid(S, t, t.choice).pendingPay) return;
      const fromLane = +t.choice.split(':')[2];
      if (t.trickKey) {
        emit(S, { k: 'trick', side, key: t.trickKey, target: { kind: 'unit', side: opp, lane: fromLane } });
      }
      const dests = validDestLanes(fromLane);
      if (!dests.length) return;
      if (dests.length === 1) {
        const stolen = S.players[opp].lanes[fromLane - 1];
        if (!stolen) return;
        S.players[opp].lanes[fromLane - 1] = null;
        stolen.stolenFrom = stolen.stolenFrom ?? opp;
        stolen.stolenFromLane = stolen.stolenFromLane ?? fromLane;
        S.players[side].lanes[dests[0] - 1] = stolen;
        log(S, `${srcName} takes control of ${NAME(stolen, S)} in lane ${dests[0]} this round!`);
        return;
      }
      pushSeq(S, [{ ...t, step: 1, sourceLane: fromLane, choice: undefined, trickKey: undefined }]);
      return;
    }
    const fromLane = t.sourceLane!;
    const stolen = S.players[opp].lanes[fromLane - 1];
    if (!stolen) return;
    const dests = validDestLanes(fromLane);
    if (!dests.length) return;
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `${srcName}: choose a lane for controlled ${NAME(stolen, S)}`,
          options: laneOptions(S, side, dests),
        },
      };
    }
    const dest = parseLaneChoice(t.choice);
    S.players[opp].lanes[fromLane - 1] = null;
    stolen.stolenFrom = stolen.stolenFrom ?? opp;
    stolen.stolenFromLane = stolen.stolenFromLane ?? fromLane;
    S.players[side].lanes[dest - 1] = stolen;
    log(S, `${srcName} takes control of ${NAME(stolen, S)} in lane ${dest} this round!`);
  },

  lookOwnDeckTop(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (!P.deck.length) return;
    S.playUndo = null;
    const n = Math.min(t.count ?? 3, P.deck.length);
    const top = P.deck.slice(P.deck.length - n).reverse();
    if (!t.choice) {
      const names = top.map((c, i) => `${i + 1}. ${activeCards(S)[c.key].name}`).join(', ');
      return {
        ask: {
          side,
          prompt: `${t.src}: top ${n} of your deck — ${names}`,
          options: [{ key: 'opt:ok', kind: 'choice', label: 'Got it' }],
          ui: {
            kind: 'deckPeekView',
            sourceCardKey: t.sourceCardKey || 'at_st',
            sourceType: t.sourceType || 'unit',
            canCancel: false,
            title: 'Top of your deck',
            cards: top.map((c, i) => ({
              uid: c.uid,
              key: c.key,
              rankLabel: i === 0 ? 'Top' : i === 1 ? '2nd' : '3rd',
            })),
          },
        },
      };
    }
    log(S, `${P.name} peeks at the top ${n} cards of their deck.`);
  },

  reorderOppDeckTop(S, t) {
    const side = t.side!;
    const opp = other(side);
    const OP = S.players[opp];
    const n = Math.min(3, OP.deck.length);
    if (n === 0) return;
    S.playUndo = null;
    const topSlice = OP.deck.slice(OP.deck.length - n);
    const topToBottom = [...topSlice].reverse(); // index 0 = top of deck (drawn next)

    if (S.isV4Preview && t.choice && t.choice.startsWith('reorderTB:')) {
      const [topPart, botPart = ''] = t.choice.slice('reorderTB:'.length).split('|');
      const topUids = topPart ? topPart.split(',').map((x) => Number(x)) : [];
      const botUids = botPart ? botPart.split(',').map((x) => Number(x)) : [];
      const allUids = [...topUids, ...botUids];
      const byUid = new Map(topSlice.map((c) => [c.uid, c]));
      if (allUids.length === n && new Set(allUids).size === n && allUids.every((u) => byUid.has(u))) {
        OP.deck.splice(OP.deck.length - n, n);
        const topCards = topUids.map((u) => byUid.get(u)!);
        const botCards = botUids.map((u) => byUid.get(u)!);
        if (topCards.length) OP.deck.push(...topCards.reverse());
        if (botCards.length) OP.deck.unshift(...botCards.reverse());
        log(
          S,
          `${S.players[side].name} places ${topCards.length} card${topCards.length === 1 ? '' : 's'} on top and ${botCards.length} on bottom of ${OP.name}'s deck.`
        );
        return;
      }
    }

    if (n === 1 && !S.isV4Preview) {
      if (!t.choice) {
        return {
          ask: {
            side,
            prompt: `Night vision goggles: top of ${OP.name}'s deck is ${activeCards(S)[topToBottom[0].key].name}`,
            options: [{ key: 'opt:ok', kind: 'choice', label: 'Got it' }],
            ui: {
              kind: 'deckPeekView',
              sourceCardKey: 'night_vision_goggles',
              sourceType: 'trick',
              canCancel: false,
              title: `Top of ${OP.name}'s deck`,
              cards: [{ uid: topToBottom[0].uid, key: topToBottom[0].key, rankLabel: 'Top' }],
            },
          },
        };
      }
      log(S, `Night vision goggles: top of ${OP.name}'s deck is ${activeCards(S)[topToBottom[0].key].name}.`);
      return;
    }

    if (t.choice && t.choice.startsWith('reorder:')) {
      const uids = t.choice
        .slice('reorder:'.length)
        .split(',')
        .map((x) => Number(x));
      const byUid = new Map(topSlice.map((c) => [c.uid, c]));
      if (uids.length === n && new Set(uids).size === n && uids.every((u) => byUid.has(u))) {
        const finalTopToBottom = uids.map((u) => byUid.get(u)!);
        OP.deck.splice(OP.deck.length - n, n, ...finalTopToBottom.reverse());
        log(S, `${S.players[side].name} reorders the top ${n} cards of ${OP.name}'s deck.`);
        return;
      }
    }

    // Backward-compatible legacy sequential c:uid choice path
    if (t.choice && t.choice.startsWith('c:')) {
      const nextChosen = [...(t.chosenKeys || []), t.choice];
      const chosenIds = nextChosen.map((k) => +k.split(':')[1]);
      const rem = topSlice.filter((c) => !chosenIds.includes(c.uid));
      if (rem.length <= 1) {
        const finalTopToBottom = [...chosenIds.map((uid) => topSlice.find((c) => c.uid === uid)!), ...rem];
        OP.deck.splice(OP.deck.length - n, n, ...finalTopToBottom.reverse());
        log(S, `${S.players[side].name} reorders the top ${n} cards of ${OP.name}'s deck.`);
        return;
      }
      pushSeq(S, [{ ...t, chosenKeys: nextChosen, choice: undefined }]);
      return;
    }

    const defaultKey = S.isV4Preview
      ? `reorderTB:${topToBottom.map((c) => c.uid).join(',')}|`
      : `reorder:${topToBottom.map((c) => c.uid).join(',')}`;
    return {
      ask: {
        side,
        prompt: S.isV4Preview
          ? `Night vision goggles: place the top ${n} card${n === 1 ? '' : 's'} of ${OP.name}'s deck on top or bottom`
          : `Night vision goggles: reorder the top ${n} cards of ${OP.name}'s deck`,
        options: [{ key: defaultKey, kind: 'choice', label: 'Confirm' }],
        ui: {
          kind: 'deckReorder',
          sourceCardKey: 'night_vision_goggles',
          sourceType: 'trick',
          canCancel: false,
          ...(S.isV4Preview ? { allowBottom: true } : {}),
          title: S.isV4Preview
            ? `Top ${n} card${n === 1 ? '' : 's'} of ${OP.name}'s deck`
            : `Reorder top ${n} cards of ${OP.name}'s deck`,
          subtitle: S.isV4Preview
            ? 'Choose Top or Bottom and arrange the order, then tap Confirm.'
            : 'Use the arrows to arrange the cards, then tap Confirm.',
          cards: topToBottom.map((c, i) => ({
            uid: c.uid,
            key: c.key,
            rankLabel: i === 0 ? 'Top' : i === 1 ? '2nd' : '3rd',
          })),
        },
      },
    };
  },

  setNextCostMod(S, t) {
    const side = t.side!;
    if (!t.nextCostMod) return;
    const tgt = t.nextCostMod.opp ? other(side) : side;
    if (!S.nextCostMods) S.nextCostMods = { B: [], P: [] };
    S.nextCostMods[tgt].push({
      target: t.nextCostMod.target,
      delta: t.nextCostMod.delta,
      roundOnly: t.nextCostMod.roundOnly,
      round: S.round,
      minCost: t.nextCostMod.minCost,
    });
    const dir = t.nextCostMod.delta < 0 ? `${Math.abs(t.nextCostMod.delta)} less` : `${t.nextCostMod.delta} more`;
    log(S, `${t.src}: ${S.players[tgt].name}'s next ${t.nextCostMod.target} costs ${dir}.`);
    pushThenTasks(S, t);
  },

  setRoundCostAura(S, t) {
    const side = t.side!;
    if (!t.roundCostAura) return;
    if (!S.roundCostAuras) S.roundCostAuras = { B: [], P: [] };
    S.roundCostAuras[side].push({ ...t.roundCostAura });
    log(S, `${t.src}: ${SIDE_WORD[side]}s cost less this round.`);
    pushThenTasks(S, t);
  },

  setNextRoundCardCap(S, t) {
    const side = t.side!;
    const tgt = t.to === 'enemy' ? other(side) : side;
    if (!S.nextRoundCardCap) S.nextRoundCardCap = { B: null, P: null };
    S.nextRoundCardCap[tgt] = t.nextRoundCardCap ?? 2;
    log(S, `${t.src}: ${S.players[tgt].name} can only play ${S.nextRoundCardCap[tgt]} cards next round.`);
    pushThenTasks(S, t);
  },

  setNextRoundBaseHeal(S, t) {
    const side = t.side!;
    const tgt = t.to === 'enemy' ? other(side) : side;
    if (!S.nextRoundBaseHeal) S.nextRoundBaseHeal = { B: 0, P: 0 };
    S.nextRoundBaseHeal[tgt] += t.nextRoundBaseHeal ?? 0;
    log(S, `${t.src}: ${BASE_WORD[tgt]} will gain +${t.nextRoundBaseHeal} Hp next round.`);
    pushThenTasks(S, t);
  },

  setBaseShield(S, t) {
    const side = t.side!;
    if (!S.baseShieldRound) S.baseShieldRound = { B: 0, P: 0 };
    S.baseShieldRound[side] = S.round;
    log(S, `${BASE_WORD[side]} has Shielded this round.`);
    pushThenTasks(S, t);
  },

  grantExtraTurn(S, t) {
    const side = t.side!;
    if (!S.extraTurn) S.extraTurn = { B: false, P: false };
    S.extraTurn[side] = true;
    log(S, `${S.players[side].name} may immediately play another card!`);
    pushThenTasks(S, t);
  },

  setCostBaseHpNext(S, t) {
    const side = t.side!;
    if (!S.nextCardCostsBaseHp) S.nextCardCostsBaseHp = { B: false, P: false };
    S.nextCardCostsBaseHp[side] = true;
    log(S, `${S.players[side].name}'s next card costs ${BASE_WORD[side]} Hp instead of snouts.`);
    pushThenTasks(S, t);
  },

  setNextCardHealBase(S, t) {
    const side = t.side!;
    if (!S.nextCardHealBase) S.nextCardHealBase = { B: 0, P: 0 };
    S.nextCardHealBase[side]++;
    log(S, `${t.src}: next card played will heal the ${BASE_WORD[side]} by its cost.`);
    pushThenTasks(S, t);
  },

  setReverseCombat(S, t) {
    S.reverseCombatRound = S.round;
    log(S, `${t.src}: combat this round goes right-to-left (lanes 4 -> 1)!`);
    pushThenTasks(S, t);
  },

  restoreSpentEggs(S, t) {
    const side = t.side!;
    if (S.isV4Preview) {
      const peak = roundPeakEggs(S, side);
      if (S.eggs[side] !== peak) {
        S.eggs[side] = peak;
        log(S, `${t.src} sets ${S.players[side].name}'s ${side === 'B' ? 'eggs' : 'snouts'} to ${peak}.`);
      }
      pushThenTasks(S, t);
      return;
    }
    const spent = S.eggsSpentThisRound?.[side] || 0;
    if (spent > 0) {
      S.eggs[side] += spent;
      syncPeakEggs(S, side);
      S.eggsSpentThisRound![side] = 0;
      log(S, `${t.src} restores ${spent} ${side === 'B' ? 'egg' : 'snout'}${spent === 1 ? '' : 's'}!`);
    }
    pushThenTasks(S, t);
  },

  discardLinkedHandCard(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (t.linkedHandCardUid == null) return;
    const idx = P.hand.findIndex((c) => c.uid === t.linkedHandCardUid);
    if (idx >= 0) {
      const c = P.hand.splice(idx, 1)[0];
      discardFrom(S, side, c, 'hand');
      log(S, `${t.src || 'Scary Red'} Finale discards ${activeCards(S)[originalCardKey(c)].name}.`);
    }
  },

  deckPeekKeep(S, t) {
    const side = t.side!;
    const P = S.players[side];
    if (!P.deck.length) return;
    S.playUndo = null;
    const topCount = Math.min(t.count ?? 3, P.deck.length);
    const topCards = P.deck.slice(P.deck.length - topCount).reverse();
    const srcName = t.src || 'Choose your bird';
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `${srcName}: choose 1 of the top ${topCount} cards to put in your hand`,
          options: topCards.map((c) => ({
            key: `c:${c.uid}`,
            kind: 'card',
            uid: c.uid,
            cardKey: c.key,
            label: activeCards(S)[c.key].name,
          })),
          ui: {
            kind: 'deckPeekKeep',
            sourceCardKey: t.sourceCardKey || 'choose_your_bird',
            sourceType: t.sourceType || 'trick',
            canCancel: false,
            title: 'Choose 1 card to put in your hand',
            subtitle:
              t.restTo === 'bottom'
                ? 'The remaining cards go to the bottom of your deck.'
                : 'The remaining cards shuffle back into your deck.',
            cards: topCards.map((c) => ({ uid: c.uid, key: c.key, optionKey: `c:${c.uid}` })),
          },
        },
      };
    }
    const keepUid = +t.choice.split(':')[1];
    const slice = P.deck.splice(P.deck.length - topCount, topCount);
    const keptIdx = slice.findIndex((c) => c.uid === keepUid);
    const kept = keptIdx >= 0 ? toOriginalCard(slice.splice(keptIdx, 1)[0]) : null;
    if (kept) {
      if (P.hand.length < RULES.MAX_HAND) {
        P.hand.push(kept);
        emit(S, { k: 'draw', side, uid: kept.uid });
        log(S, `${srcName} puts ${activeCards(S)[kept.key].name} into ${P.name}'s hand.`);
      } else {
        slice.push(kept);
        log(S, `${P.name}'s hand is full — ${srcName} returns it to the deck.`);
      }
    }
    const rest = slice.map(toOriginalCard);
    if (t.restTo === 'bottom') {
      if (rest.length) P.deck.unshift(...rest);
    } else {
      if (rest.length) P.deck.push(...rest);
      shuffle(S, P.deck);
    }
  },

  firecrackersV4(S, t) {
    const side = t.side!;
    const opp = other(side);
    const P = S.players[side];
    S.playUndo = null;
    const n = t.count ?? 4;
    let milled = 0;
    let tricks = 0;
    for (let i = 0; i < n && P.deck.length > 0; i++) {
      const c = toOriginalCard(P.deck.pop()!);
      discardFrom(S, side, c, 'deck');
      milled++;
      if (activeCards(S)[c.key]?.type === 'trick') tricks++;
    }
    emit(S, { k: 'trick', side, key: t.trickKey || 'firecrackers', target: null });
    log(S, `Firecrackers discards ${milled} card${milled === 1 ? '' : 's'} (${tricks} Trick${tricks === 1 ? '' : 's'}).`);
    if (tricks > 0) {
      const dmg = tricks + extraCardDamage(S, side, t.uid, t.trickDmgBonus ?? 0);
      const dmgCtx: DamageOpts = {
        sourceSide: side,
        sourceLifesteal: t.sourceLifesteal,
        sourceName: 'Firecrackers',
        fromEnemyTrick: !!t.fromTrick,
      };
      const { entries: fcEntries } = collectDeferredTriggers(S, () => {
        for (const { lane } of unitsOf(S, opp)) {
          damageUnit(S, opp, lane, dmg, 'Firecrackers', dmgCtx);
        }
        damageBase(S, opp, dmg, 'Firecrackers', dmgCtx);
      });
      if (fcEntries.length) pushSeq(S, sortTriggerEntries(fcEntries, S.reverseCombatRound === S.round));
    }
    pushThenTasks(S, t);
  },

  scheduleBeforeCombatThisRound(S, t) {
    if (!t.deferredTask) return;
    if (!S.roundBeforeCombatTasks) S.roundBeforeCombatTasks = [];
    S.roundBeforeCombatTasks.push({
      ...t.deferredTask,
      side: t.side,
      lane: t.lane,
      uid: t.uid,
      src: t.src || 'Agent pig',
      sourceCardKey: t.sourceCardKey || 'agent_pig',
      sourceType: t.sourceType || 'unit',
      traceHook: 'beforeCombat',
    });
    log(S, `${t.src || 'Agent pig'} will trigger before combat this round.`);
  },

  darkShamanSteal(S, t) {
    const side = t.side!;
    const targetSide = t.targetSide ?? other(side);
    const snapAtk = t.overrideAtk ?? 1;
    const snapHp = Math.max(1, t.overrideHp ?? 1);
    const lanes = legalLanes(S, side, TOKEN_SPECS.pig_1_1, snapAtk);
    let chosenLane: number | null = t.choice ? parseLaneChoice(t.choice) : null;
    if (!chosenLane && lanes.length > 1) {
      return {
        ask: {
          side,
          prompt: `${t.src || 'Dark Shaman'}: choose a lane for the ${snapAtk}|${snapHp} pig`,
          options: laneOptions(S, side, lanes),
        },
      };
    }
    if (!chosenLane && lanes.length === 1) chosenLane = lanes[0];
    if (chosenLane != null) {
      withTraceSummonOrigin('token', () => {
        summonUnit(S, side, chosenLane!, TOKEN_SPECS.pig_1_1, {
          token: true,
          madeBy: t.src || 'Dark Shaman',
          overrideAtk: snapAtk,
          overrideHp: snapHp,
          noDrain: true,
        });
      });
    }
    const targetLane =
      t.targetUid != null
        ? S.players[targetSide].lanes.findIndex((x) => x && x.uid === t.targetUid) + 1
        : (t.targetLane ?? 0);
    if (targetLane >= 1 && targetLane <= RULES.LANES && S.players[targetSide].lanes[targetLane - 1]) {
      destroyUnit(S, targetSide, targetLane);
    }
  },

  loseOppEggs(S, t) {
    const opp = other(t.side!);
    const loss = t.n ?? 1;
    S.eggs[opp] = Math.max(0, S.eggs[opp] - loss);
    log(S, `${t.src}: ${S.players[opp].name} loses ${loss} ${opp === 'B' ? 'egg' : 'snout'}${loss === 1 ? '' : 's'} this round.`);
    pushThenTasks(S, t);
  },

  winIfEmptyDeck(S, t) {
    const side = t.side!;
    if (S.players[side].deck.length === 0) {
      S.winner = side;
      S.phase = 'over';
      S.pending = null;
      S.stack = [];
      if (activeTraceListener) activeWinCause = 'deck_out';
      log(S, `${t.src}: ${S.players[side].name}'s deck is empty — ${S.players[side].name} wins the game!`);
    }
  },

  jabbaReduceAtk(S, t) {
    if (!t.targetSide || !t.targetLane || !t.dmgDealt) return;
    const u = S.players[t.targetSide].lanes[t.targetLane - 1];
    if (!u || (t.targetUid != null && u.uid !== t.targetUid)) return;
    applyStatModToUnit(S, t.targetSide, t.targetLane, u, t, t.src || 'Jabba the Hog');
  },

  bottomDeckInstead() {
    // Handled directly inside destroyUnitsBatch before discard
  },

  payExtraCost(S, t) {
    const side = t.side!;
    const cost = t.extraCost;
    if (!cost) return;
    if (cost.kind === 'resource' || cost.kind === 'baseDmg') {
      payInstantExtraCost(S, side, cost, t.src || 'Cost');
      return;
    }
    if (cost.kind === 'discard') {
      pushSeq(S, [
        {
          t: 'discardCards',
          discardMode: 'hand',
          count: Math.max(1, cost.count),
          side,
          src: t.src || 'Cost',
          sourceCardKey: t.sourceCardKey,
          sourceType: t.sourceType,
        },
      ]);
      return;
    }
    if (cost.kind === 'destroyOwn') {
      const count = Math.max(1, cost.count ?? 1);
      const seq: Task[] = [];
      for (let i = 0; i < count; i++) {
        seq.push({
          t: 'destroyTarget',
          scope: 'ownUnit',
          side,
          src: t.src || 'Cost',
          sourceCardKey: t.sourceCardKey,
          sourceType: t.sourceType,
        });
      }
      pushSeq(S, seq);
    }
  },

  chooseBoost(S, t) {
    const side = t.side!;
    const cardKey = t.key || t.sourceCardKey;
    if (!cardKey) return;
    const d = activeCards(S)[cardKey];
    if (!d || !d.boost) return;
    const boost = d.boost;
    const srcName = t.src || d.name;
    const cardType = t.cardType || d.type;
    const canAfford = canAffordExtraCost(S, side, boost.cost);
    const costStr = formatExtraCost(boost.cost, side);

    if (!t.choice) {
      const baseTargets = cardType === 'trick' && d.play ? trickTaskTargets(S, side, d.play) : null;
      const normalDisabled = baseTargets != null && baseTargets.length === 0;
      let boostDisabled = !canAfford;
      if (!boostDisabled && cardType === 'trick') {
        if (boost.replace) {
          const boostWardOpts = {
            reservedEggs: boost.cost.kind === 'resource' ? boost.cost.amount : 0,
            reservedHp: boost.cost.kind === 'baseDmg' ? boost.cost.amount : 0,
          };
          const bt = trickTaskTargets(S, side, boost.task, boostWardOpts);
          boostDisabled = bt != null && bt.length === 0;
        } else if (normalDisabled) {
          boostDisabled = true;
        }
      }
      const enabledOptions: PendingOption[] = [];
      if (!normalDisabled) enabledOptions.push({ key: 'boost:no', kind: 'choice', label: 'Play Normally' });
      if (!boostDisabled) enabledOptions.push({ key: 'boost:yes', kind: 'choice', label: `Boost (+${costStr})` });
      if (!enabledOptions.length) {
        if (!t.skipQuestCostRecord) {
          recordQuestOnCardPlay(S, side, t.uid ?? 0, cardType, t.baseCostPaid ?? 0, { onlyCostQuests: true });
        }
        return;
      }
      const variants = buildBoostCardVariants(d, boost, t.baseCostPaid ?? d.cost, side);
      return {
        ask: {
          side,
          prompt: `${srcName}: choose variant`,
          options: enabledOptions,
          ui: {
            kind: 'splitCards',
            hideHeader: true,
            sourceCardKey: cardKey,
            sourceType: cardType,
            splitOptions: [
              {
                key: 'boost:no',
                text: variants.normal.text,
                cost: variants.normal.cost,
                atk: variants.normal.atk,
                hp: variants.normal.hp,
                disabled: normalDisabled,
              },
              {
                key: 'boost:yes',
                text: variants.boosted.text,
                cost: variants.boosted.cost,
                atk: variants.boosted.atk,
                hp: variants.boosted.hp,
                disabled: boostDisabled,
              },
            ],
          },
        },
      };
    }

    const wardPaidUids = t.wardPaidUids || [];
    const wrap = (spec: TaskSpec, usePreChoice = false, boosted = false): Task => ({
      ...spec,
      side,
      lane: t.lane,
      uid: t.uid,
      src: spec.src || srcName,
      sourceCardKey: cardKey,
      sourceType: cardType,
      isPurplePlay: true,
      boosted,
      wardPaidUids,
      priorPlayedThisRound: t.priorPlayedThisRound,
      ...(t.fromTrick ? { fromTrick: true, trickDmgBonus: t.trickDmgBonus ?? 0 } : {}),
      ...(usePreChoice && t.trickKey ? { trickKey: t.trickKey } : {}),
      ...(usePreChoice && t.preChoice ? { choice: t.preChoice } : {}),
    });

    if (t.choice === 'boost:yes' && canAfford) {
      const seq: Task[] = [];
      const extraResource = boost.cost.kind === 'resource' ? boost.cost.amount : 0;
      const finalCost = (t.baseCostPaid ?? 0) + extraResource;
      if (boost.cost.kind === 'resource' || boost.cost.kind === 'baseDmg') {
        payInstantExtraCost(S, side, boost.cost, `${srcName} Boost`);
      } else {
        seq.push({
          t: 'payExtraCost',
          side,
          extraCost: boost.cost,
          src: `${srcName} Boost`,
          sourceCardKey: cardKey,
          sourceType: cardType,
        });
      }
      if (!t.skipQuestCostRecord) {
        recordQuestOnCardPlay(S, side, t.uid ?? 0, cardType, finalCost, { onlyCostQuests: true });
      }
      log(S, `${S.players[side].name} boosts ${srcName}!`);
      traceEmit(S, {
        kind: 'boost_card',
        side,
        uid: t.uid ?? 0,
        cardKey,
        extraResource,
        ...(extraResource === 0 ? { extraCostLabel: costStr } : {}),
      });
      if (d.play && !boost.replace) {
        seq.push(wrap(d.play, true, true));
        seq.push(wrap(boost.task, false, true));
      } else {
        seq.push(wrap(boost.task, true, true));
      }
      if (seq.length) pushSeq(S, seq);
      return;
    }

    if (!t.skipQuestCostRecord) {
      recordQuestOnCardPlay(S, side, t.uid ?? 0, cardType, t.baseCostPaid ?? 0, { onlyCostQuests: true });
    }
    if (d.play) {
      pushSeq(S, [wrap(d.play, true, false)]);
    }
  },

  spendSigilChargeTask(S, t) {
    if (!t.side || t.targetSlot == null) return;
    const s = S.players[t.side].sigils[t.targetSlot];
    if (!s || (t.uid != null && s.uid !== t.uid)) return;
    spendSigilCharge(S, t.side, t.targetSlot);
  },

  cloudCityAutoUse(S, t) {
    const sigIdx = S.players.B.sigils.findIndex((s) => s && s.key === 'cloud_city' && (t.uid == null || s.uid === t.uid));
    if (sigIdx < 0) return;
    const u =
      t.targetUid != null
        ? S.players.B.lanes.find((x) => x && x.uid === t.targetUid) ?? null
        : t.targetLane != null
          ? S.players.B.lanes[t.targetLane - 1]
          : null;
    if (!u) return;
    const uLane = S.players.B.lanes.findIndex((x) => x && x.uid === u.uid) + 1;
    const beforeSnap = captureBoardSnap(S);
    const beforeEvId = S.evNext;
    const prevA = effAtk(S, 'B', u);
    const prevH = Math.max(0, effHp(S, 'B', u));
    applyAtkMod(S, 'B', u, { kind: 'add', amount: 1 });
    u.hp += 1;
    pushUnitEffect(u, { source: 'Cloud city', text: '+1|+1' });
    log(S, `Cloud city gives ${NAME(u, S)} +1|+1.`);
    if (uLane > 0) {
      traceRecordStatDelta(S, 'B', uLane, u, prevA, prevH, { atkDelta: 1, hpDelta: 1 });
    }
    emitBoardDelta(S, beforeSnap, beforeEvId, false);
    spendSigilCharge(S, 'B', sigIdx);
  },

  applyQueuedNextUnitBuffsTask(S, t) {
    if (!t.side || !t.queuedBuffs?.length) return;
    const u =
      t.targetUid != null
        ? S.players[t.side].lanes.find((x) => x && x.uid === t.targetUid) ?? null
        : t.targetLane != null
          ? S.players[t.side].lanes[t.targetLane - 1]
          : null;
    if (!u) return;
    applyQueuedNextUnitBuffsList(S, t.side, u, t.queuedBuffs);
  },

  // V4 Copypig Step 2 ("In order to play this, gain the ability of a different target pig.")
  playCostCopyOwn(S, t) {
    const side = t.side!;
    const srcName = t.src || 'Copypig';
    const excludeCardKey = t.sourceCardKey || 'copypig';
    const opts = scopeOptions(S, side, 'otherOwnUnit', {
      excludeUid: t.uid,
      excludeCardKey,
      fromTrick: false,
      checkWard: false,
    });
    if (!opts.length) return;
    if (!t.choice) {
      return {
        ask: {
          side,
          prompt: `${srcName}: choose a pig to copy`,
          options: opts,
        },
      };
    }
    const parts = t.choice.split(':');
    if (parts[0] !== 'u') return;
    const ts = parts[1] as Side;
    const tl = +parts[2];
    const u = S.players[ts].lanes[tl - 1];
    if (!u) return;
    const effKey = unitEffKey(u);
    const tw = getUnitWard(u, S);
    const copiedTraits = {
      pierce: !!activeCards(S)[effKey]?.piercing || !!u.pierce,
      bubble: hasBubble(u),
      lifesteal: hasLifesteal(u, S),
      ward: tw ? { ...tw } : undefined,
      grantedTraits: u.grantedTraits?.length ? [...u.grantedTraits] : undefined,
      tmpTraits: u.tmpTraits?.length ? [...u.tmpTraits] : undefined,
    };
    const pendingComplete = [...S.stack].reverse().find((x) => x.t === 'completePlayUnit' && x.card?.uid === t.uid);
    if (pendingComplete) {
      pendingComplete.copiedKey = effKey;
      pendingComplete.copiedTraits = copiedTraits;
    }
  },

  // Section B.2 Step 3 -> 4 -> 5 for Units with additional play costs ("In order to play this...")
  completePlayUnit(S, t) {
    const side = t.side!;
    const card = t.card!;
    const d = activeCards(S)[card.key];
    const P = S.players[side];
    const lanes = legalLanes(S, side, card.key);
    if (!lanes.length) {
      pendingPlayTraceMeta.delete(card.uid);
      const deferred = S.deferPlayCostTriggers || [];
      S.deferPlayCostTriggers = null;
      if (deferred.length) pushSeq(S, sortTriggerEntries(deferred, S.reverseCombatRound === S.round));
      return;
    }
    let lane: number;
    if (t.choice) {
      lane = parseLaneChoice(t.choice);
    } else if (t.preferredLane != null && lanes.includes(t.preferredLane)) {
      lane = t.preferredLane;
    } else if (lanes.length === 1) {
      lane = lanes[0];
    } else {
      return {
        ask: {
          side,
          prompt: `${d.name}: choose a lane`,
          options: laneOptions(S, side, lanes),
        },
      };
    }

    // B.1.3b: If this card initiated the React Phase, trigger "When React begins" now (once committed, before resolution)
    if (t.startingReactNow) {
      TASKS.reactOccurred(S, { t: 'reactOccurred' });
    }

    // Step 3: Collect surviving board on-play listeners BEFORE placing the card (never self-triggers,
    // and units destroyed in Step 2 are already off the board so they never trigger).
    const onPlayEntries = collectUnitOnPlayTriggerEntries(S, side, card.uid, lane, card.key, true);

    const newUnit = mkUnit(S, card.key, { uid: card.uid });
    newUnit.playedFromHand = true;
    newUnit.playedRound = S.round;
    if (t.copiedKey) {
      const td = activeCards(S)[t.copiedKey];
      newUnit.copiedKey = t.copiedKey;
      if (t.copiedTraits?.pierce) newUnit.pierce = true;
      if (t.copiedTraits?.bubble) newUnit.bubble = true;
      if (t.copiedTraits?.lifesteal) newUnit.lifesteal = true;
      if (t.copiedTraits?.ward) newUnit.ward = { ...t.copiedTraits.ward };
      if (t.copiedTraits?.grantedTraits?.length) newUnit.grantedTraits = [...t.copiedTraits.grantedTraits];
      if (t.copiedTraits?.tmpTraits?.length) newUnit.tmpTraits = [...t.copiedTraits.tmpTraits];
      pushUnitEffect(newUnit, {
        source: d.name,
        text: td?.text ? `Gained ${td.name}: ${td.text}` : `Gained ${td?.name || t.copiedKey}'s ability`,
      });
      log(S, `${d.name} gains the ability of ${td?.name || t.copiedKey}.`);
    }
    P.lanes[lane - 1] = newUnit;
    emitUnitEnter(S, side, lane, newUnit, false);
    const queuedNextBuffs = consumeQueuedNextUnitBuffs(S, side);
    const playMeta = pendingPlayTraceMeta.get(card.uid);
    pendingPlayTraceMeta.delete(card.uid);
    traceEmit(S, {
      kind: 'play_card',
      side,
      cardKey: card.key,
      cardType: 'unit',
      lane,
      uid: card.uid,
      paidCost: playMeta?.paidCost ?? t.spentResource ?? d.cost,
      baseCost: playMeta?.baseCost ?? d.cost,
      inReact: playMeta?.inReact ?? S.phase === 'react',
      paidBaseHp: playMeta?.paidBaseHp,
    });

    const isVariableSpendCard = card.key === 'jumbled_hatchlings' || !!d.boost;
    if (!isVariableSpendCard) {
      recordQuestOnCardPlay(S, side, card.uid, d.type, t.spentResource ?? 0);
    } else {
      recordQuestOnCardPlay(S, side, card.uid, d.type, 0);
    }

    // Release Step 2 deferred triggers now that Step 3 entry is complete
    const deferred = S.deferPlayCostTriggers || [];
    S.deferPlayCostTriggers = null;

    const nextTasks: Task[] = [];
    // Step 4: Card's Purple on-play abilities (Play:, Boost, Surge, Scout:, Chain:)
    const effectivePlayKey = newUnit.copiedKey && newUnit.copiedKey !== card.key ? newUnit.copiedKey : card.key;
    nextTasks.push(
      ...buildPurpleOnPlayTasks(S, {
        side,
        cardKey: effectivePlayKey,
        uid: card.uid,
        lane,
        cardType: 'unit',
        priorPlayed: t.priorPlayedThisRound ?? Math.max(0, (S.playedFromHandThisRound?.[side] ?? 1) - 1),
        spentResource: t.spentResource ?? 0,
        srcOverride: newUnit.copiedKey ? d.name : undefined,
      })
    );
    // Step 5: All queued Step 2 triggers + Step 3 on-play triggers in B.3.2 priority order
    nextTasks.push(...sortTriggerEntries([...deferred, ...onPlayEntries], S.reverseCombatRound === S.round));
    if (queuedNextBuffs.length) {
      nextTasks.push({ t: 'applyQueuedNextUnitBuffsTask', side, targetUid: card.uid, targetLane: lane, queuedBuffs: queuedNextBuffs });
    }
    if (t.paladinHeal && t.paladinHeal > 0) {
      nextTasks.push({ t: 'healBase', to: 'self', side, amount: t.paladinHeal, src: 'Paladin' });
    }
    if (card.drawWatch && card.drawWatch.round === S.round) {
      if (card.drawWatch.kind === 'drawAnother') {
        nextTasks.push({ t: 'draw', side, n: 1, src: 'Lake of wizz' });
      } else if (card.drawWatch.kind === 'buffUnit' && card.drawWatch.unitUid != null) {
        nextTasks.push({
          t: 'modStats',
          scope: 'self',
          side,
          uid: card.drawWatch.unitUid,
          atk: card.drawWatch.atk ?? 1,
          hp: card.drawWatch.hp ?? 1,
          src: 'Scary Chuck',
        });
      }
    }
    if (nextTasks.length) pushSeq(S, nextTasks);
  },

  // Section B.2 Step 3 -> 4 -> 5 for Tricks with additional play costs ("In order to play this...")
  completePlayTrick(S, t) {
    const side = t.side!;
    const card = t.card!;
    const d = activeCards(S)[card.key];
    const P = S.players[side];

    // B.1.3b: Trigger "When React begins" once committed, before initiating Trick resolves
    if (t.startingReactNow) {
      TASKS.reactOccurred(S, { t: 'reactOccurred' });
    }

    const deferred = S.deferPlayCostTriggers || [];
    S.deferPlayCostTriggers = null;

    const onPlayEntries: DeferredTriggerEntry[] = [
      ...collectBoardTriggerEntries(S, 'onPlayCard', { onlySide: side, excludeUid: card.uid }),
      ...collectBoardTriggerEntries(S, 'onPlayCardFromHand', { onlySide: side, excludeUid: card.uid }),
      ...collectBoardTriggerEntries(S, 'onPlayTrick', { onlySide: side, excludeUid: card.uid }),
    ];

    pushDiscard(P, card);
    const defersTrickFlash =
      !!d.boost ||
      (d.play &&
        (d.play.t === 'modalChoice' ||
          d.play.t === 'summonDiscard' ||
          d.play.t === 'reorderOppDeckTop' ||
          d.play.t === 'joinThePorkSide' ||
          d.play.t === 'recruit'));
    if (!t.isTargetedTrick && !defersTrickFlash) {
      emit(S, { k: 'trick', side, key: card.key, target: null });
    }
    const playMeta = pendingPlayTraceMeta.get(card.uid);
    pendingPlayTraceMeta.delete(card.uid);
    traceEmit(S, {
      kind: 'play_card',
      side,
      cardKey: card.key,
      cardType: 'trick',
      target: t.preChoice,
      uid: card.uid,
      paidCost: playMeta?.paidCost ?? t.spentResource ?? d.cost,
      baseCost: playMeta?.baseCost ?? d.cost,
      inReact: playMeta?.inReact ?? S.phase === 'react',
      paidBaseHp: playMeta?.paidBaseHp,
    });

    const isVariableSpendCard = card.key === 'king_smack_xxl' || !!d.boost;
    if (!isVariableSpendCard) {
      recordQuestOnCardPlay(S, side, card.uid, d.type, t.spentResource ?? 0);
    } else {
      recordQuestOnCardPlay(S, side, card.uid, d.type, 0);
    }

    const nextTasks: Task[] = [];
    nextTasks.push(
      ...buildPurpleOnPlayTasks(S, {
        side,
        cardKey: card.key,
        uid: card.uid,
        cardType: 'trick',
        priorPlayed: t.priorPlayedThisRound ?? Math.max(0, (S.playedFromHandThisRound?.[side] ?? 1) - 1),
        spentResource: t.spentResource ?? 0,
        fromTrick: true,
        trickKey: t.isTargetedTrick ? card.key : undefined,
        trickDmgBonus: t.trickDmgBonus ?? 0,
        preChoice: t.preChoice,
      })
    );
    nextTasks.push(...sortTriggerEntries([...deferred, ...onPlayEntries], S.reverseCombatRound === S.round));
    if (t.paladinHeal && t.paladinHeal > 0) {
      nextTasks.push({ t: 'healBase', to: 'self', side, amount: t.paladinHeal, src: 'Paladin' });
    }
    if (card.drawWatch && card.drawWatch.round === S.round) {
      if (card.drawWatch.kind === 'drawAnother') {
        nextTasks.push({ t: 'draw', side, n: 1, src: 'Lake of wizz' });
      } else if (card.drawWatch.kind === 'buffUnit' && card.drawWatch.unitUid != null) {
        nextTasks.push({
          t: 'modStats',
          scope: 'self',
          side,
          uid: card.drawWatch.unitUid,
          atk: card.drawWatch.atk ?? 1,
          hp: card.drawWatch.hp ?? 1,
          src: 'Scary Chuck',
        });
      }
    }
    if (nextTasks.length) pushSeq(S, nextTasks);
  },
};

// ---------------------------------------------------------------- turn timer
let NOW = 0;
const sec = (S: GameState, n: number) => Math.round(n * 1000 * (S.ts || 1));
const mainMs = (S: GameState, round: number) =>
  sec(S, RULES.TIMER.MAIN_START[Math.min(Math.max(round, 1), RULES.TIMER.MAIN_START.length) - 1]);
const reactEntryMs = (S: GameState, round: number) =>
  sec(S, RULES.TIMER.REACT_ENTRY[Math.min(Math.max(round, 1), RULES.TIMER.REACT_ENTRY.length) - 1]);
const reactStartMs = (S: GameState, round: number) =>
  sec(S, RULES.TIMER.REACT_START[Math.min(Math.max(round, 1), RULES.TIMER.REACT_START.length) - 1]);
const reactCapMs = (S: GameState, round: number) =>
  sec(S, RULES.TIMER.REACT_CAP[Math.min(Math.max(round, 1), RULES.TIMER.REACT_CAP.length) - 1]);

function wantedClock(S: GameState): { kind: 'mull' | 'main' | 'react' | 'entry' | 'prompt'; side: Side | null; key?: string } | null {
  if (S.winner || S.noTimer) return null;
  if (S.phase === 'mulligan') return S.mull.B.done && S.mull.P.done ? null : { kind: 'mull', side: null };
  if (S.pending) {
    if (S.phase === 'play' || S.phase === 'react') return { kind: S.phase === 'react' ? 'react' : 'main', side: S.pending.side };
    return { kind: 'prompt', side: S.pending.side, key: S.pending.prompt + '|' + S.stack.length };
  }
  if (S.phase === 'play') return { kind: 'main', side: S.turn };
  if (S.phase === 'react') return { kind: 'react', side: S.turn };
  if (S.phase === 'reactEntry') return { kind: 'entry', side: S.turn };
  return null;
}
function stopClock(S: GameState, now: number) {
  const T = S.timer;
  if ((T.kind === 'main' || T.kind === 'react') && T.side && T.deadline != null) {
    T.rem[T.kind][T.side] = Math.max(0, T.deadline - now);
  }
  T.kind = null;
  T.side = null;
  T.deadline = null;
  T.total = 0;
  T.key = null;
}
function startClock(S: GameState, w: { kind: 'mull' | 'main' | 'react' | 'entry' | 'prompt'; side: Side | null; key?: string }, now: number) {
  const T = S.timer;
  const R = RULES.TIMER;
  T.kind = w.kind;
  T.side = w.side;
  T.key = w.key || null;
  if ((w.kind === 'main' || w.kind === 'react') && w.side) {
    T.deadline = now + T.rem[w.kind][w.side];
    T.total = T.cap[w.kind];
  } else if (w.kind === 'entry') {
    T.total = reactEntryMs(S, S.round);
    T.deadline = now + T.total;
  } else if (w.kind === 'prompt') {
    T.total = sec(S, R.PROMPT);
    T.deadline = now + T.total;
  } else {
    T.deadline = S.mullDeadline;
    T.total = sec(S, R.MULLIGAN);
  }
}
function syncClock(S: GameState, now: number, startAt = now) {
  const w = wantedClock(S);
  const T = S.timer;
  if (w && T.kind === w.kind && T.side === w.side && (T.key || null) === (w.key || null)) return;
  stopClock(S, now);
  if (w) startClock(S, w, startAt);
}
function grantBonus(S: GameState, side: Side, now: number, cardKey?: string) {
  const dom = S.phase === 'react' ? 'react' : 'main';
  stopClock(S, now);
  const bonus = cardKey && OPTION_CARD_KEYS.has(cardKey) ? RULES.TIMER.OPTION_PLAY_BONUS : RULES.TIMER.PLAY_BONUS;
  S.timer.rem[dom][side] = Math.min(S.timer.cap[dom], S.timer.rem[dom][side] + sec(S, bonus));
}
export function nextDeadline(S: GameState): number | null {
  return S.winner || S.noTimer ? null : S.timer.deadline;
}

function autoChoose(S: GameState) {
  const p = S.pending;
  if (!p) return;
  const opt = p.options.find((o) => o.side && o.side !== p.side) || p.options[0];
  if (!opt || S.stack.length === 0) {
    S.pending = null;
    drain(S);
    return;
  }
  log(S, `${S.players[p.side].name} ran out of time - an option was chosen automatically.`);
  S.stack[S.stack.length - 1].choice = opt.key;
  S.pending = null;
  drain(S);
}
function strike(S: GameState, side: Side) {
  S.strikes[side]++;
  log(S, `${S.players[side].name} gets an inactivity strike (${S.strikes[side]}/${RULES.TIMER.STRIKES_TO_KICK}).`);
  if (S.strikes[side] >= RULES.TIMER.STRIKES_TO_KICK && !S.winner) {
    S.winner = other(side);
    S.endReason = 'inactivity';
    S.phase = 'over';
    S.pending = null;
    S.stack = [];
    S.deferPlayCostTriggers = null;
    log(S, `${S.players[side].name} was kicked for inactivity. ${S.players[S.winner].name} wins!`);
  }
}

export function tick(S: GameState, now = Date.now(), graceMs = 0): boolean {
  const T = S.timer;
  if (S.winner || S.noTimer || T.deadline == null || now - graceMs < T.deadline) return false;
  NOW = now;
  const prevWinner = S.winner;
  const id0 = S.evNext;
  const prevDeadline = T.deadline;
  const kind = T.kind;
  const side = T.side;
  if (kind === 'mull') {
    for (const s of ['B', 'P'] as Side[]) {
      if (!S.mull[s].done) {
        log(S, `${S.players[s].name} ran out of time - keeping their hand.`);
        actInner(S, s, { type: 'mulligan', done: true });
      }
    }
  } else if (kind === 'entry' && side) {
    log(S, `${S.players[side].name} did not enter React.`);
    actInner(S, side, { type: 'react', enter: false });
  } else if (kind === 'prompt') {
    autoChoose(S);
  } else if ((kind === 'main' || kind === 'react') && side) {
    log(S, `${S.players[side].name} ran out of time.`);
    if (S.pending && S.pending.side === side) autoChoose(S);
    if (!S.winner && kind === 'react' && !S.reactStarted) {
      log(S, `${S.players[side].name} did not play a card to enter React.`);
      startCombat(S, side);
      drain(S);
    } else if (!S.winner && !S.passed[side] && (S.phase === 'play' || S.phase === 'react')) {
      doPass(S, side);
    }
    strike(S, side);
  }
  syncClock(S, now, now + holdSince(S, id0));
  if (!S.winner && T.deadline === prevDeadline && T.deadline != null && T.deadline <= now) {
    // Safety valve: if syncClock returned early on an unchanged expired deadline, force a fresh clock sync
    stopClock(S, now);
    const w = wantedClock(S);
    if (w) startClock(S, w, now + Math.max(1000, holdSince(S, id0)));
  }
  if (!prevWinner && S.winner) {
    const winCause: EngineTraceWinCause =
      activeWinCause ??
      (S.endReason === 'concede'
        ? 'concede'
        : S.endReason === 'inactivity'
          ? 'inactivity'
          : S.endReason === 'round_limit'
            ? 'round_limit'
            : 'base_hp');
    traceEmit(S, { kind: 'game_end', winner: S.winner, endReason: S.endReason, winCause });
  }
  return true;
}

function enterReact(S: GameState, side: Side) {
  S.phase = 'react';
  S.reactStarted = false;
  S.passed = { B: false, P: false };
  const startMs = reactStartMs(S, S.round);
  S.timer.cap.react = reactCapMs(S, S.round);
  S.timer.rem.react = { B: startMs, P: startMs };
  log(S, `${S.players[side].name} prepares to enter React.`);
}
function doPass(S: GameState, side: Side) {
  S.passed[side] = true;
  if (S.phase === 'play' && !S.firstPass) S.firstPass = side;
  log(S, `${S.players[side].name} passes.`);
  traceEmit(S, { kind: 'pass', side });
  const passListeners = collectBoardTriggers(S, 'onEnemyPass', { onlySide: other(side) });
  if (!S.stack.length && !S.pending) {
    pushSeq(S, [...passListeners, { t: 'afterAction', side }]);
    drain(S);
  } else {
    if (!S.stack.some((t) => t.t === 'afterAction')) S.stack.unshift({ t: 'afterAction', side });
    if (passListeners.length) pushSeq(S, passListeners);
  }
}
function startCombat(S: GameState, initiator?: Side) {
  S.phase = 'combat';
  log(S, '=== Combat ===');
  traceEmit(S, { kind: 'fight', side: initiator ?? S.turn ?? S.firstPass ?? S.first });
  const tasks: Task[] = [];
  // Rule 3: Before Combat effects trigger before Combat lanes (units by lane/enteredSeq, then sigils by enteredSeq)
  tasks.push(...collectBoardTriggers(S, 'beforeCombat'));
  if (S.roundBeforeCombatTasks?.length) {
    tasks.push(...S.roundBeforeCombatTasks);
    S.roundBeforeCombatTasks = [];
  }
  if (S.reverseCombatRound === S.round) {
    for (let l = RULES.LANES; l >= 1; l--) tasks.push({ t: 'combatLane', lane: l });
  } else {
    for (let l = 1; l <= RULES.LANES; l++) tasks.push({ t: 'combatLane', lane: l });
  }
  tasks.push({ t: 'roundEnd' });
  pushSeq(S, tasks);
}

// ---------------------------------------------------------------- play-undo & choice UI helpers
function canPickModalChoice(S: GameState, side: Side, sub: TaskSpec, parent: Task): boolean {
  const opp = other(side);
  if (sub.t === 'dealDamage') {
    if (sub.scope === 'enemyUnit') {
      return unitsOf(S, opp).some((x) => !isUnitTrickImmune(S, opp, x.u, side, !!parent.fromTrick));
    }
    if (sub.scope === 'ownUnit') return unitsOf(S, side).length > 0;
  }
  if (sub.t === 'modStats') {
    if (sub.scope === 'ownUnit' || sub.scope === 'allOwnUnits') return unitsOf(S, side).length > 0;
    if (sub.scope === 'enemyUnit') {
      return unitsOf(S, opp).some((x) => !isUnitTrickImmune(S, opp, x.u, side, !!parent.fromTrick));
    }
  }
  if (sub.t === 'draw') {
    const P = S.players[side];
    return P.deck.length > 0 && P.hand.length < RULES.MAX_HAND;
  }
  if (sub.t === 'makeToken' && sub.spec) {
    const targetSide = sub.owner === 'opp' ? opp : side;
    const res = resolveTokenForSide(sub.spec, targetSide, S);
    return legalLanes(S, targetSide, res.key, res.overrideAtk).length > 0;
  }
  return true;
}

function capturePlayUndo(S: GameState, side: Side) {
  const { events: _events, log: _log, playUndo: _undo, ...rest } = S;
  void _events;
  void _log;
  void _undo;
  S.playUndo = {
    side,
    snapshot: JSON.stringify(rest),
    logLen: S.log.length,
  };
}

function restorePlayUndo(S: GameState) {
  const undo = S.playUndo;
  if (!undo) return;
  const restored = JSON.parse(undo.snapshot) as Partial<GameState>;
  const keepEvNext = S.evNext;
  const keepLog = S.log.slice(0, undo.logLen);
  // Clear keys added since snapshot
  for (const k of Object.keys(S) as (keyof GameState)[]) {
    if (k === 'events' || k === 'evNext' || k === 'log') continue;
    if (!(k in restored)) {
      delete (S as unknown as Record<string, unknown>)[k];
    }
  }
  Object.assign(S, restored);
  S.events = [];
  S.evNext = keepEvNext;
  S.log = keepLog;
  S.playUndo = null;
  S.pending = null;
  S.stack = [];
}

function enrichPendingUi(S: GameState, t: Task, ask: PendingPrompt): PendingUiSpec {
  const undoable = Boolean(S.playUndo && S.playUndo.side === ask.side);
  const srcKey = ask.ui?.sourceCardKey || t.sourceCardKey || t.trickKey;
  const srcType = ask.ui?.sourceType || t.sourceType || (srcKey && activeCards(S)[srcKey]?.type) || undefined;
  if (ask.ui) {
    return {
      ...ask.ui,
      sourceCardKey: srcKey,
      sourceType: srcType,
      canCancel: ask.ui.canCancel === false ? false : undoable,
    };
  }
  const handUids = new Set(S.players[ask.side].hand.map((c) => c.uid));
  const isHandPick =
    ask.options.length > 0 &&
    ask.options.every((o) => o.kind === 'card' && o.uid != null && handUids.has(o.uid));
  return {
    kind: isHandPick ? 'handPick' : 'boardTarget',
    sourceCardKey: srcKey,
    sourceType: srcType,
    canCancel: undoable,
    title: ask.prompt,
  };
}

// ---------------------------------------------------------------- main loop
const TRACE_SKIP_EFFECT_TASKS = new Set([
  'draw',
  'roundStart',
  'combatLane',
  'afterAction',
  'completePlayUnit',
  'completePlayTrick',
  'deathCheck',
  'commitDiscard',
  'reactOccurred',
]);

function drain(S: GameState) {
  let guard = 0;
  while (!S.pending && !S.winner && S.stack.length) {
    if (++guard > 3000) throw new Error('engine: task stack runaway');
    const t = S.stack.pop()!;
    const h = TASKS[t.t];
    if (!h) throw new Error('engine: unknown task ' + t.t);
    const beforeSnap = captureBoardSnap(S);
    const beforeEvId = S.evNext;
    const tracing = activeTraceListener !== null;
    const prevUnits = tracing ? captureTraceUnits(beforeSnap, S) : undefined;
    const prevEggs = tracing ? { B: S.eggs.B, P: S.eggs.P } : undefined;
    const prevNextEggs = tracing ? { B: S.nextRoundEggs.B, P: S.nextRoundEggs.P } : undefined;
    const prevTaskSrc = activeTraceTaskSrc;
    const prevTaskBuffer = activeTraceTaskBuffer;
    const taskBuf = tracing ? createTraceTaskBuffer() : null;
    const prevFxGroup = activeFxGroup;
    const taskFxGroup = t.fxGroup ?? ++fxGroupSeq;
    const emitDeltaInGroup = () => {
      const savedFx = activeFxGroup;
      activeFxGroup = taskFxGroup;
      try {
        emitBoardDelta(S, beforeSnap, beforeEvId, t.t === 'roundEnd');
      } finally {
        activeFxGroup = savedFx;
      }
    };
    activeTraceTaskSrc = tracing ? (t.traceSrc || t.src) : undefined;
    activeTraceTaskBuffer = taskBuf;
    activeFxGroup = taskFxGroup;
    let r: { ask: PendingPrompt } | void;
    try {
      r = h(S, t);
    } finally {
      activeTraceTaskSrc = prevTaskSrc;
      activeTraceTaskBuffer = prevTaskBuffer;
      activeFxGroup = prevFxGroup;
    }
    if (r && r.ask) {
      emitDeltaInGroup();
      const ui = enrichPendingUi(S, t, r.ask);
      const disabledWardTargets = computeDisabledWardTargetsForTask(S, t, r.ask);
      const hasWardOption = r.ask.options.some((o) => Boolean(o.wardSpec || o.wardCostLabel));
      const nextOptions = [...r.ask.options];
      const nextUi = disabledWardTargets.length > 0 ? { ...ui, disabledWardTargets } : ui;
      if (
        t.isPurplePlay &&
        !t.fromTrick &&
        hasWardOption &&
        nextUi.kind !== 'wardDiscard' &&
        nextUi.kind !== 'splitCards' &&
        !nextOptions.some((o) => o.key === 'skip:ability')
      ) {
        nextOptions.push({ key: 'skip:ability', kind: 'choice', label: 'Skip Ability' });
      }
      const shouldAutoPickSingle =
        nextOptions.length === 1 &&
        nextUi.kind !== 'deckPeekView' &&
        nextUi.kind !== 'deckReorder' &&
        nextUi.kind !== 'wardDiscard' &&
        !(nextUi.kind === 'splitCards' && nextUi.hideHeader);
      if (shouldAutoPickSingle) {
        t.choice = nextOptions[0].key;
        S.stack.push(t);
        continue;
      }
      S.stack.push(t);
      S.pending = { side: r.ask.side, prompt: r.ask.prompt, options: nextOptions, ui: nextUi };
      break;
    }
    // Instant win check: the moment a Nest/Castle reaches 0 HP, the game ends before any subsequent death/triggered effects
    checkWin(S);
    const resolvedSrcLane =
      tracing && t.side && (t.lane != null || t.uid != null) && t.sourceType !== 'trick' && t.sourceType !== 'sigil'
        ? (findUnitLane(S, t.side, t.uid, t.lane) ?? (t.uid != null ? prevUnits?.[t.uid]?.lane : undefined) ?? t.lane)
        : undefined;
    const effectMeta = tracing && taskBuf
      ? {
          ...(resolvedSrcLane != null ? { srcLane: resolvedSrcLane } : {}),
          ...(t.sourceCardKey ? { srcCardKey: t.sourceCardKey } : {}),
          ...(t.sourceType ? { srcType: t.sourceType } : {}),
          ...(t.traceHook ? { traceHook: t.traceHook } : {}),
          ...(taskBuf.baseHits.length ? { baseHits: taskBuf.baseHits } : {}),
          ...(taskBuf.baseHeals.length ? { baseHeals: taskBuf.baseHeals } : {}),
          ...(taskBuf.statDeltas.length ? { statDeltas: taskBuf.statDeltas } : {}),
          ...(taskBuf.unitEnters.length ? { unitEnters: taskBuf.unitEnters } : {}),
          ...(taskBuf.sigilTicks.length ? { sigilTicks: taskBuf.sigilTicks } : {}),
          ...(taskBuf.sigilDestroys.length ? { sigilDestroys: taskBuf.sigilDestroys } : {}),
        }
      : {};
    if (S.winner) {
      emitDeltaInGroup();
      if (tracing && t.t === 'combatLane' && prevUnits) {
        const laneEvents = S.events.filter((e) => e.id >= beforeEvId);
        if (laneEvents.some((e) => e.k === 'attack' || e.k === 'unitMove')) {
          traceEmit(S, {
            kind: 'combat_lane',
            lane: t.lane!,
            events: laneEvents,
            prevBaseHp: beforeSnap.baseHp,
            prevUnits,
            ...(taskBuf?.baseHits.length ? { baseHits: taskBuf.baseHits } : {}),
            ...(taskBuf?.baseHeals.length ? { baseHeals: taskBuf.baseHeals } : {}),
            ...(taskBuf?.statDeltas.length ? { statDeltas: taskBuf.statDeltas } : {}),
          });
        }
      } else if (tracing && !TRACE_SKIP_EFFECT_TASKS.has(t.t) && prevUnits && prevEggs && prevNextEggs) {
        const taskEvents = S.events.filter((e) => e.id >= beforeEvId);
        const eggDelta: Record<Side, number> = {
          B: S.eggs.B - prevEggs.B + (S.nextRoundEggs.B - prevNextEggs.B),
          P: S.eggs.P - prevEggs.P + (S.nextRoundEggs.P - prevNextEggs.P),
        };
        if (
          taskEvents.some((e) => e.k !== 'handCost') ||
          eggDelta.B !== 0 ||
          eggDelta.P !== 0 ||
          S.players.B.hp !== beforeSnap.baseHp.B ||
          S.players.P.hp !== beforeSnap.baseHp.P ||
          (taskBuf &&
            (taskBuf.baseHits.length > 0 ||
              taskBuf.baseHeals.length > 0 ||
              taskBuf.statDeltas.length > 0 ||
              taskBuf.unitEnters.length > 0 ||
              taskBuf.sigilTicks.length > 0 ||
              taskBuf.sigilDestroys.length > 0))
        ) {
          traceEmit(S, {
            kind: 'effect',
            taskType: t.t,
            side: t.side,
            src: t.traceSrc || t.src || (t.sourceCardKey ? activeCards(S)[t.sourceCardKey]?.name : undefined),
            events: taskEvents,
            prevBaseHp: beforeSnap.baseHp,
            prevUnits,
            eggDelta,
            ...effectMeta,
          });
        }
      }
      break;
    }
    checkDeaths(S);
    checkWin(S);
    emitDeltaInGroup();
    if (tracing) {
      if (t.t === 'roundStart') {
        traceEmit(S, {
          kind: 'round_start',
          round: S.round,
          first: S.first,
          ...(taskBuf?.baseHeals.length ? { baseHeals: taskBuf.baseHeals } : {}),
          ...(taskBuf?.statDeltas.length ? { statDeltas: taskBuf.statDeltas } : {}),
        });
      } else if (t.t === 'combatLane' && prevUnits) {
        const laneEvents = S.events.filter((e) => e.id >= beforeEvId);
        if (laneEvents.some((e) => e.k === 'attack' || e.k === 'unitMove')) {
          traceEmit(S, {
            kind: 'combat_lane',
            lane: t.lane!,
            events: laneEvents,
            prevBaseHp: beforeSnap.baseHp,
            prevUnits,
            ...(taskBuf?.baseHits.length ? { baseHits: taskBuf.baseHits } : {}),
            ...(taskBuf?.baseHeals.length ? { baseHeals: taskBuf.baseHeals } : {}),
            ...(taskBuf?.statDeltas.length ? { statDeltas: taskBuf.statDeltas } : {}),
          });
        }
      } else if (t.t === 'afterAction') {
        traceEmit(S, { kind: 'after_action' });
      } else if (!TRACE_SKIP_EFFECT_TASKS.has(t.t) && prevUnits && prevEggs && prevNextEggs) {
        const taskEvents = S.events.filter((e) => e.id >= beforeEvId);
        const eggDelta: Record<Side, number> = {
          B: S.eggs.B - prevEggs.B + (S.nextRoundEggs.B - prevNextEggs.B),
          P: S.eggs.P - prevEggs.P + (S.nextRoundEggs.P - prevNextEggs.P),
        };
        const hasVisibleEvent =
          t.t === 'roundEnd'
            ? taskEvents.some(
                (e) =>
                  e.k === 'sigilDestroy' ||
                  e.k === 'sigilCd' ||
                  e.k === 'recall' ||
                  e.k === 'unitMove' ||
                  e.k === 'baseHeal' ||
                  e.k === 'basehit' ||
                  e.k === 'destroy' ||
                  e.k === 'hit' ||
                  e.k === 'questProgress' ||
                  (e.k === 'statChange' && (e.isIncrease || e.isDecrease))
              )
            : t.t === 'spendSigilChargeTask'
              ? taskEvents.some((e) => e.k === 'sigilDestroy')
              : taskEvents.some((e) => e.k !== 'handCost' && (e.k !== 'statChange' || e.isIncrease || e.isDecrease));
        if (
          hasVisibleEvent ||
          eggDelta.B !== 0 ||
          eggDelta.P !== 0 ||
          S.players.B.hp !== beforeSnap.baseHp.B ||
          S.players.P.hp !== beforeSnap.baseHp.P ||
          (taskBuf &&
            (taskBuf.baseHits.length > 0 ||
              taskBuf.baseHeals.length > 0 ||
              taskBuf.statDeltas.length > 0 ||
              taskBuf.unitEnters.length > 0 ||
              taskBuf.sigilDestroys.length > 0))
        ) {
          traceEmit(S, {
            kind: 'effect',
            taskType: t.t,
            side: t.side,
            src: t.traceSrc || t.src || (t.sourceCardKey ? activeCards(S)[t.sourceCardKey]?.name : undefined),
            events: taskEvents,
            prevBaseHp: beforeSnap.baseHp,
            prevUnits,
            eggDelta,
            ...effectMeta,
          });
        }
      }
    }
  }
  if (!S.pending && !S.stack.length) {
    S.playUndo = null;
  }
}

function trickTaskTargets(
  S: GameState,
  side: Side,
  spec: TaskSpec,
  wardOpts?: { excludeHandUid?: number; reservedEggs?: number; reservedHp?: number }
): string[] | null {
  const pt = spec.t;
  const opp = other(side);
  if (pt === 'damageAny' || pt === 'fireOrb') {
    return anyTargets(S, { casterSide: side, fromTrick: true, checkWard: true, ...wardOpts }).map((o) => o.key);
  }
  if (pt === 'allakaBam' || pt === 'kingSmackXxl') {
    return unitsOf(S, opp)
      .filter((x) => !isUnitTrickImmune(S, opp, x.u, side, true) && canAffordWardForTarget(S, side, unitKey(opp, x.lane), wardOpts).ok)
      .map((x) => unitKey(opp, x.lane));
  }
  if (pt === 'makeCopies') {
    return unitsOf(S, side)
      .filter((x) => {
        const copyAtk =
          spec.copyStats?.atk != null
            ? spec.copyStats.atk
            : spec.exactCopy
              ? spec.halfRoundUp
                ? Math.ceil(effAtk(S, side, x.u) / 2)
                : effAtk(S, side, x.u)
              : (activeCards(S)[x.u.key]?.atk ?? 0);
        return legalLanes(S, side, x.u.key, copyAtk).length > 0;
      })
      .map((x) => unitKey(side, x.lane));
  }
  if (pt === 'buffPig' || pt === 'didgeridork' || pt === 'flockOfBirds') {
    return unitsOf(S, side).map((x) => unitKey(side, x.lane));
  }
  if (pt === 'stealUnit') {
    return scopeOptions(S, side, 'enemyUnit', { maxAtk: spec.maxAtk, fromTrick: true, checkWard: true, ...wardOpts })
      .filter((o) => {
        if (o.lane == null) return false;
        const open = openLanes(S, side);
        return spec.stealInFrontOfEnemy ? open.some((l) => l !== o.lane && !!S.players[opp].lanes[l - 1]) : open.length > 0;
      })
      .map((o) => o.key);
  }
  if ((pt === 'dealDamage' || pt === 'siphon') && isTargetedScope(spec.scope) && !spec.chainAmounts && !spec.repeat && !spec.repeatPerPlayedThisRound) {
    return scopeOptions(S, side, spec.scope!, { fromTrick: true, checkWard: true, ...wardOpts }).map((o) => o.key);
  }
  if ((pt === 'modStats' || pt === 'grantTrait') && isTargetedScope(spec.scope) && !spec.dualDiff) {
    return scopeOptions(S, side, spec.scope!, { fromTrick: true, checkWard: true, ...wardOpts }).map((o) => o.key);
  }
  if ((pt === 'stunUnit' || pt === 'recallTarget' || pt === 'destroyTarget') && isTargetedScope(spec.scope)) {
    return scopeOptions(S, side, spec.scope!, {
      maxAtk: spec.maxAtk,
      minAtk: spec.minAtk,
      exactAtk: spec.exactAtk,
      maxCombinedStats: spec.maxCombinedStats,
      notPlayedThisRound: spec.notPlayedThisRound,
      fromTrick: true,
      checkWard: true,
      ...wardOpts,
    }).map((o) => o.key);
  }
  return null;
}

function trickTargets(
  S: GameState,
  side: Side,
  key: string,
  wardOpts?: { excludeHandUid?: number; reservedEggs?: number; reservedHp?: number }
): string[] | null {
  const d = activeCards(S)[key];
  if (!d || d.type !== 'trick') return null;
  // Tricks with Boost open the Boost modal before targeting
  if (d.boost) return null;
  if (d.play) return trickTaskTargets(S, side, d.play, wardOpts);
  return null;
}

function trickTargetWardInfo(
  S: GameState,
  side: Side,
  targets: string[] | null | undefined,
  wardOpts?: { excludeHandUid?: number; reservedEggs?: number; reservedHp?: number }
): {
  costs?: Record<string, string>;
  meta?: Record<string, WardTargetMeta>;
  disabled?: Record<string, DisabledWardTarget>;
} {
  if (!targets || !targets.length) return {};
  const opp = other(side);
  let costs: Record<string, string> | undefined;
  let meta: Record<string, WardTargetMeta> | undefined;
  let disabled: Record<string, DisabledWardTarget> | undefined;
  for (const k of targets) {
    const w = canAffordWardForTarget(S, side, k, wardOpts);
    if (w.ward && w.label) {
      if (!costs) costs = {};
      if (!meta) meta = {};
      costs[k] = w.label;
      meta[k] = {
        spec: w.ward,
        label: w.label,
        badge: w.badge || formatWardBoardBadge(w.ward, side),
        affordable: w.ok,
        lethal: !!w.lethal,
      };
    }
  }
  const targetSet = new Set(targets);
  for (const { lane, u } of unitsOf(S, opp)) {
    const k = unitKey(opp, lane);
    if (targetSet.has(k) || isUnitTrickImmune(S, opp, u, side, true)) continue;
    const w = canAffordWardForTarget(S, side, k, wardOpts);
    if (w.ward && !w.ok) {
      if (!disabled) disabled = {};
      disabled[k] = {
        key: k,
        kind: 'unit',
        side: opp,
        lane,
        label: `${NAME(u, S)} (${SIDE_WORD[opp]}, lane ${lane})`,
        badge: w.badge || formatWardBoardBadge(w.ward, side),
        spec: w.ward,
      };
    }
  }
  return { costs, meta, disabled };
}

function canPlayUnitInReact(S: GameState, side: Side): boolean {
  const allow = S.reactUnitAllowed?.[side];
  if (allow && allow.round === S.round && allow.count > 0) return true;
  if (
    S.portalTechUsedRound?.[side] !== S.round &&
    unitsOf(S, side).some((x) => unitDef(x.u, S)?.allowReactUnitPassive)
  ) {
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- commands
function playCheck(
  S: GameState,
  side: Side,
  card: CardInstance
): {
  ok: boolean;
  cost: number;
  lanes?: number[];
  sigilSlots?: number[];
  targets?: string[] | null;
  targetWardCosts?: Record<string, string>;
  targetWardMeta?: Record<string, WardTargetMeta>;
  disabledWardTargets?: Record<string, DisabledWardTarget>;
  castAnywhere?: boolean;
} {
  const d = activeCards(S)[card.key];
  const P = S.players[side];
  const opp = other(side);
  const cost = costOf(S, side, card);
  if (card.noPlayRound === S.round) return { ok: false, cost };
  if (isHandCardLocked(S, side, card.uid)) return { ok: false, cost };
  // R2-Egg2 card cap
  const cap = S.roundCardCap?.[side];
  if (cap != null && (S.playedThisRound?.[side] ?? 0) >= cap) return { ok: false, cost };
  // King pig: pay with Castle Hp instead of snouts
  const payingBaseHp = !!S.nextCardCostsBaseHp?.[side];
  if (payingBaseHp) {
    if (cost > P.hp) return { ok: false, cost };
  } else {
    if (cost > S.eggs[side]) return { ok: false, cost };
  }
  // Additional play costs (Rule 4)
  if (d.playCostDiscard && P.hand.length < 1 + d.playCostDiscard) return { ok: false, cost };
  if (d.playCostOwnDmg && !P.lanes.some(Boolean)) return { ok: false, cost };
  if (d.playCostDestroyOwn && unitsOf(S, side).length < d.playCostDestroyOwn) return { ok: false, cost };
  if (d.playCostCopyOwn && !unitsOf(S, side).some((x) => x.u.key !== card.key && unitEffKey(x.u) !== card.key)) {
    return { ok: false, cost };
  }

  if (d.type === 'unit') {
    const lanes = legalLanes(S, side, card.key);
    if (hasPlayCost(d)) {
      if (lanes.length > 0) return { ok: true, cost, castAnywhere: true };
      // Section B.1 Step 1: full board is legal if paying the additional play cost opens a legal lane
      if (d.playCostDestroyOwn) {
        const canOpen = unitsOf(S, side).some((x) => canPlayUnitAfterVacatingLane(S, side, x.lane, card.key));
        return canOpen ? { ok: true, cost, castAnywhere: true } : { ok: false, cost };
      }
      if (d.playCostOwnDmg) {
        const canOpen = unitsOf(S, side).some((x) =>
          willPlayCostDmgOpenLegalLane(S, side, x.lane, d.playCostOwnDmg!, card.key)
        );
        return canOpen ? { ok: true, cost, castAnywhere: true } : { ok: false, cost };
      }
      return { ok: false, cost };
    }
    return { ok: lanes.length > 0, cost, lanes };
  }
  if (d.type === 'sigil') {
    const sigilSlots: number[] = [];
    P.sigils.forEach((s, i) => {
      if (!s) sigilSlots.push(i);
    });
    return { ok: sigilSlots.length > 0, cost, sigilSlots };
  }
  // Ward reservation context: resources/hand left AFTER paying the Trick's base cost
  const wardOpts = {
    excludeHandUid: card.uid,
    reservedEggs: payingBaseHp ? 0 : cost,
    reservedHp: payingBaseHp ? cost : 0,
  };
  const hasAffordableEnemyUnit = () =>
    unitsOf(S, opp).some(
      (x) => !isUnitTrickImmune(S, opp, x.u, side, true) && canAffordWardForTarget(S, side, unitKey(opp, x.lane), wardOpts).ok
    );
  const hasAffordableAnyUnit = () =>
    allUnits(S).some(
      (x) => !isUnitTrickImmune(S, x.side, x.u, side, true) && canAffordWardForTarget(S, side, unitKey(x.side, x.lane), wardOpts).ok
    );

  // Rule B.2.1a / B.2.1b: Targeted tricks require legal targets; untargeted tricks are always legal even if they affect nothing
  if (d.needs === 'ownUnit' && !P.lanes.some(Boolean)) return { ok: false, cost };
  if (d.needs === 'enemyUnit' && !hasAffordableEnemyUnit()) return { ok: false, cost };
  if (d.needs === 'anyUnit' && !hasAffordableAnyUnit()) return { ok: false, cost };
  if (d.needs === 'ownAndEnemyUnit' && (!P.lanes.some(Boolean) || !hasAffordableEnemyUnit())) {
    return { ok: false, cost };
  }
  if (d.needs === 'twoOwnUnits' && unitsOf(S, side).length < 2) return { ok: false, cost };
  if (d.needs === 'twoAnyTargets' && anyTargets(S, { casterSide: side, fromTrick: true, checkWard: true, ...wardOpts }).length < 2) {
    return { ok: false, cost };
  }
  if (d.needs === 'twoTargets' && anyTargets(S, { casterSide: side, fromTrick: true, checkWard: true, ...wardOpts }).length < 2) {
    return { ok: false, cost };
  }
  if (d.needs === 'deckCard' && (P.deck.length === 0 || P.hand.length - 1 >= RULES.MAX_HAND)) return { ok: false, cost };
  if (d.needs === 'discardCard' && P.hand.length < 2) return { ok: false, cost };
  const playTokenSpec = (): { key: string; atk: number } | null => {
    const pt = d.play;
    if (!pt) return null;
    if (pt.t === 'dramaticEntrance') return { key: TOKEN_SPECS.bird_1_1, atk: 1 };
    if (pt.t === 'makeToken' && pt.owner !== 'opp' && pt.spec) {
      const res = resolveTokenForSide(pt.spec, side, S);
      return { key: res.key, atk: res.overrideAtk ?? activeCards(S)[res.key]?.atk ?? 0 };
    }
    if (pt.t === 'token' && pt.spec) {
      const res = resolveTokenForSide(pt.spec, side, S);
      return { key: res.key, atk: res.overrideAtk ?? activeCards(S)[res.key]?.atk ?? 0 };
    }
    return null;
  };
  if (d.needs === 'ownDiscardUnit' && !P.discard.some((c) => activeCards(S)[c.key]?.type === 'unit' && legalLanes(S, side, c.key).length > 0)) {
    return { ok: false, cost };
  }
  if (
    d.needs === 'ownDiscardUnitMax4' &&
    !P.discard.some((c) => activeCards(S)[c.key]?.type === 'unit' && activeCards(S)[c.key].cost <= 4 && legalLanes(S, side, c.key).length > 0)
  ) {
    return { ok: false, cost };
  }
  if (d.needs === 'ownDiscardCosts12') {
    const c1 = P.discard.filter((c) => activeCards(S)[c.key]?.type === 'unit' && activeCards(S)[c.key].cost === 1);
    const c2 = P.discard.filter((c) => activeCards(S)[c.key]?.type === 'unit' && activeCards(S)[c.key].cost === 2);
    const pairable = c1.some((a) => {
      const la = legalLanes(S, side, a.key);
      if (!la.length) return false;
      return c2.some((b) => {
        const lb = legalLanes(S, side, b.key);
        return lb.length > 0 && new Set([...la, ...lb]).size >= 2;
      });
    });
    if (!pairable) return { ok: false, cost };
  }
  if (d.needs === 'ownDiscardAny' && (P.discard.length === 0 || P.hand.length - 1 >= RULES.MAX_HAND)) return { ok: false, cost };
  if (d.needs === 'enemyLaneWithOpenOwn') {
    const tok = playTokenSpec();
    const okLane = unitsOf(S, opp).some((e) =>
      canEnterSpecificLane(S, side, e.lane, tok ? { isPlay: true, unitAtk: tok.atk } : {})
    );
    if (!okLane) return { ok: false, cost };
  }
  if (
    d.needs === 'enemyUnitMax2AtkOpenLane' &&
    (!unitsOf(S, opp).some(
      (e) =>
        effAtk(S, opp, e.u) <= 2 &&
        !isUnitTrickImmune(S, opp, e.u, side, true) &&
        canAffordWardForTarget(S, side, unitKey(opp, e.lane), wardOpts).ok
    ) ||
      !openLanes(S, side).length)
  ) {
    return { ok: false, cost };
  }
  if (d.needs === 'openLane') {
    const tok = playTokenSpec();
    const lanes = tok ? legalLanes(S, side, tok.key, tok.atk) : legalLanes(S, side);
    if (lanes.length === 0) return { ok: false, cost };
  }
  if (d.play?.t === 'makeCopies') {
    const copyTargets = trickTaskTargets(S, side, d.play, wardOpts);
    if (!copyTargets || copyTargets.length === 0) return { ok: false, cost };
  }
  if (d.play?.t === 'moveUnitTask') {
    const moveSide = d.play.scope === 'enemyUnit' ? opp : side;
    const open = openLanes(S, moveSide);
    if (d.play.moveMode === 'inFrontOfEnemy') {
      if (!open.some((l) => !!S.players[other(moveSide)].lanes[l - 1] && canEnterSpecificLane(S, moveSide, l))) {
        return { ok: false, cost };
      }
    } else if (open.length === 0) {
      return { ok: false, cost };
    }
  }
  if (d.boost) {
    // Boost Tricks open the Boost modal first, but still require at least one legal play path
    const baseTargets = d.play ? trickTaskTargets(S, side, d.play, wardOpts) : null;
    const baseOk = !baseTargets || baseTargets.length > 0;
    let boostOk = false;
    if (d.boost.replace && canAffordExtraCost(S, side, d.boost.cost, wardOpts)) {
      const boostWardOpts = {
        ...wardOpts,
        reservedEggs: wardOpts.reservedEggs + (d.boost.cost.kind === 'resource' ? d.boost.cost.amount : 0),
        reservedHp: wardOpts.reservedHp + (d.boost.cost.kind === 'baseDmg' ? d.boost.cost.amount : 0),
      };
      const bt = trickTaskTargets(S, side, d.boost.task, boostWardOpts);
      boostOk = !bt || bt.length > 0;
    }
    if (!baseOk && !boostOk) return { ok: false, cost };
    return { ok: true, cost, targets: null, castAnywhere: true };
  }
  const targets = trickTargets(S, side, card.key, wardOpts);
  if (targets && targets.length === 0) return { ok: false, cost };
  const wi = trickTargetWardInfo(S, side, targets, wardOpts);
  return {
    ok: true,
    cost,
    targets,
    ...(wi.costs ? { targetWardCosts: wi.costs } : {}),
    ...(wi.meta ? { targetWardMeta: wi.meta } : {}),
    ...(wi.disabled ? { disabledWardTargets: wi.disabled } : {}),
    castAnywhere: !targets,
  };
}
function reactEligible(S: GameState, side: Side): boolean {
  const allowUnit = canPlayUnitInReact(S, side);
  return S.players[side].hand.some((c) => !activeCards(S)[c.key].noReact && (allowUnit || activeCards(S)[c.key].type !== 'unit') && playCheck(S, side, c).ok);
}
export function playInfo(
  S: GameState,
  side: Side,
  card: CardInstance
): {
  ok: boolean;
  cost?: number;
  lanes?: number[];
  sigilSlots?: number[];
  targets?: string[] | null;
  targetWardCosts?: Record<string, string>;
  targetWardMeta?: Record<string, WardTargetMeta>;
  disabledWardTargets?: Record<string, DisabledWardTarget>;
  castAnywhere?: boolean;
} {
  if (S.winner || (S.phase !== 'play' && S.phase !== 'react') || S.pending || S.turn !== side || S.passed[side]) return { ok: false };
  const r = playCheck(S, side, card);
  if (S.phase === 'react') {
    if (activeCards(S)[card.key].noReact) return { ok: false, cost: r.cost };
    if (activeCards(S)[card.key].type === 'unit' && !canPlayUnitInReact(S, side)) return { ok: false, cost: r.cost };
  }
  return r;
}

export interface ActionInput {
  type: 'play' | 'pass' | 'choose' | 'cancelPlay' | 'concede' | 'mulligan' | 'react' | 'useSigil';
  uid?: number;
  lane?: number;
  slot?: number;
  target?: string;
  key?: string;
  uids?: number[];
  enter?: boolean;
  swap?: number;
  done?: boolean;
}

const ok = () => ({ ok: true as const });
const err = (error: string) => ({ ok: false as const, error });

export function act(S: GameState, side: Side, a: ActionInput, now = Date.now()) {
  NOW = now;
  const prevWinner = S.winner;
  if (!S.lastHandCosts) {
    S.lastHandCosts = { B: computeHandCosts(S, 'B'), P: computeHandCosts(S, 'P') };
  }
  const id0 = S.evNext;
  const res = actInner(S, side, a);
  if (res.ok) {
    if (a.type !== 'concede') S.strikes[side] = 0;
    syncClock(S, now, now + holdSince(S, id0));
    if (!prevWinner && S.winner) {
      const winCause: EngineTraceWinCause =
        activeWinCause ??
        (S.endReason === 'concede'
          ? 'concede'
          : S.endReason === 'inactivity'
            ? 'inactivity'
            : S.endReason === 'round_limit'
              ? 'round_limit'
              : 'base_hp');
      traceEmit(S, { kind: 'game_end', winner: S.winner, endReason: S.endReason, winCause });
    }
  }
  return res;
}

function actInner(S: GameState, side: Side, a: ActionInput) {
  if (S.winner) return err('The game is over.');
  if (a.type === 'concede') {
    S.winner = other(side);
    S.endReason = 'concede';
    S.phase = 'over';
    S.pending = null;
    S.stack = [];
    S.deferPlayCostTriggers = null;
    log(S, `${S.players[side].name} concedes.`);
    return ok();
  }

  if (S.phase === 'mulligan') {
    if (a.type !== 'mulligan') return err('Mulligan first.');
    const M = S.mull[side];
    const P = S.players[side];
    if (M.done) return err('You are already ready.');
    const swaps = a.swap != null ? [Number(a.swap)] : Array.isArray(a.uids) ? [...new Set(a.uids.map(Number))] : [];
    if (!swaps.length && !a.done && !Array.isArray(a.uids)) return err('Swap a card or press Ready.');
    if (M.used + swaps.length > RULES.MULLIGAN_SWAPS) return err(`You can swap at most ${RULES.MULLIGAN_SWAPS} cards.`);
    if (!swaps.every((u) => P.hand.some((c) => c.uid === u))) return err('Invalid card.');
    for (const uid of swaps) {
      const i = P.hand.findIndex((c) => c.uid === uid);
      const fresh = P.deck.pop();
      if (!fresh) continue;
      const old = P.hand[i];
      P.hand[i] = fresh;
      // Rule 1: mulliganed card goes to the bottom of the deck (index 0), never shuffled back in
      P.deck.unshift(toOriginalCard(old));
      M.used++;
      traceEmit(S, { kind: 'mulligan_swap', side, oldKey: old.key, newKey: fresh.key });
    }
    if (a.done || Array.isArray(a.uids)) M.done = true;
    if (S.mull.B.done && S.mull.P.done) {
      log(S, 'Mulligans done. The game begins!');
      pushSeq(S, [{ t: 'roundStart' }]);
      drain(S);
    }
    return ok();
  }

  if (S.pending) {
    if (a.type === 'cancelPlay') {
      if (S.pending.side !== side) return err('Opponent is choosing.');
      if (!S.playUndo || S.playUndo.side !== side || S.pending.ui?.canCancel === false) {
        return err('This play can no longer be canceled.');
      }
      pendingPlayTraceMeta.clear();
      restorePlayUndo(S);
      return ok();
    }
    if (a.type !== 'choose') return err('Make your choice first.');
    if (S.pending.side !== side) return err('Opponent is choosing.');
    let validChoice = S.pending.options.some((o) => o.key === a.key);
    if (!validChoice && S.pending.ui?.kind === 'deckReorder' && a.key?.startsWith('reorder:') && S.pending.ui.cards) {
      const uids = a.key
        .slice('reorder:'.length)
        .split(',')
        .map((x) => Number(x));
      const expected = new Set(S.pending.ui.cards.map((c) => c.uid));
      if (uids.length === expected.size && new Set(uids).size === expected.size && uids.every((u) => expected.has(u))) {
        validChoice = true;
      }
    }
    if (
      !validChoice &&
      S.pending.ui?.kind === 'deckReorder' &&
      S.pending.ui.allowBottom &&
      a.key?.startsWith('reorderTB:') &&
      S.pending.ui.cards
    ) {
      const [topPart, botPart = ''] = a.key.slice('reorderTB:'.length).split('|');
      const topUids = topPart ? topPart.split(',').map((x) => Number(x)) : [];
      const botUids = botPart ? botPart.split(',').map((x) => Number(x)) : [];
      const allUids = [...topUids, ...botUids];
      const expected = new Set(S.pending.ui.cards.map((c) => c.uid));
      if (allUids.length === expected.size && new Set(allUids).size === expected.size && allUids.every((u) => expected.has(u))) {
        validChoice = true;
      }
    }
    if (!validChoice) return err('Invalid choice.');
    if (a.key === 'skip:ability') {
      const skipped = S.stack.pop();
      if (skipped) {
        log(S, `${S.players[side].name} skips ${skipped.src || 'ability'} (declines Ward cost).`);
      }
      S.pending = null;
      drain(S);
      return ok();
    }
    S.stack[S.stack.length - 1].choice = a.key;
    S.pending = null;
    drain(S);
    return ok();
  }
  if (a.type === 'choose' || a.type === 'cancelPlay') return err('Nothing to choose.');

  if (S.phase === 'reactEntry') {
    if (S.turn !== side) return err('Not your decision.');
    if (a.type === 'react' && !a.enter) {
      log(S, `${S.players[side].name} skips React.`);
      startCombat(S, side);
      drain(S);
      return ok();
    }
    if (a.type === 'react') {
      if (!S.entryOk) return err('You have no Trick or Sigil you can play in React.');
      enterReact(S, side);
      return ok();
    }
    if (a.type !== 'play') return err('Enter React or skip to combat first.');
    const c = S.players[side].hand.find((x) => x.uid === Number(a.uid));
    if (!c || activeCards(S)[c.key].noReact || (activeCards(S)[c.key].type === 'unit' && !canPlayUnitInReact(S, side)) || !playCheck(S, side, c).ok) {
      return err('You can only play eligible Tricks and Sigils in React.');
    }
    enterReact(S, side);
  }
  if (S.phase === 'react' && !S.reactStarted && a.type === 'react' && !a.enter) {
    if (S.turn !== side) return err('Not your decision.');
    log(S, `${S.players[side].name} cancels React.`);
    startCombat(S, side);
    drain(S);
    return ok();
  }
  if (a.type === 'react') return err('React is not available right now.');

  if (S.turn !== side) return err('Not your turn.');
  if (S.passed[side]) return err('You already passed.');

  if (a.type === 'pass') {
    if (S.phase === 'react' && !S.reactStarted) {
      return err('Play a Trick or Sigil to enter React, or press Cancel.');
    }
    doPass(S, side);
    return ok();
  }

  if (a.type === 'useSigil') {
    const slot = Number(a.slot);
    if (!canUseSigil(S, side, slot)) return err('You cannot activate that Sigil right now.');
    const P = S.players[side];
    const s = P.sigils[slot]!;
    const d = activeCards(S)[s.key];
    const useSpec = d.use!;
    capturePlayUndo(S, side);
    if (s.usedRound !== S.round) {
      s.usedRound = S.round;
      s.usesThisRound = 0;
    }
    s.usesThisRound = (s.usesThisRound ?? 0) + 1;
    log(S, `${P.name} activates ${d.name}.`);
    traceEmit(S, { kind: 'use_sigil', side, cardKey: s.key, slot, inReact: S.phase === 'react' });
    const tasks: Task[] = [];
    if (useSpec.cost) {
      if (useSpec.cost.kind === 'resource' || useSpec.cost.kind === 'baseDmg') {
        payInstantExtraCost(S, side, useSpec.cost, `${d.name} Use`);
      } else {
        tasks.push({
          t: 'payExtraCost',
          side,
          extraCost: useSpec.cost,
          src: `${d.name} Use`,
          sourceCardKey: s.key,
          sourceType: 'sigil',
        });
      }
    }
    tasks.push({
      ...useSpec.task,
      side,
      uid: s.uid,
      targetSlot: slot,
      src: useSpec.task.src || d.name,
      sourceCardKey: s.key,
      sourceType: 'sigil',
      isPurplePlay: false,
      fromTrick: false,
    });
    // Spend 1 Charge AFTER the Use: ability resolves; at 0 Charges, destroy Sigil & trigger Finale:
    tasks.push({
      t: 'spendSigilChargeTask',
      side,
      uid: s.uid,
      targetSlot: slot,
      src: d.name,
      sourceCardKey: s.key,
      sourceType: 'sigil',
    });
    // Activating a Charge Sigil's Use: ability does NOT end the player's turn (no afterAction).
    pushSeq(S, tasks);
    drain(S);
    return ok();
  }

  if (a.type === 'play') {
    const P = S.players[side];
    const idx = P.hand.findIndex((c) => c.uid === Number(a.uid));
    if (idx < 0) return err('That card is not in your hand.');
    const card = P.hand[idx];
    const info = playInfo(S, side, card);
    if (!info.ok || info.cost == null) return err('You cannot play that card right now.');
    const d = activeCards(S)[card.key];
    const hasCostStep = hasPlayCost(d);
    const lane = Number(a.lane);
    if (d.type === 'unit' && !hasCostStep && (!info.lanes || !info.lanes.includes(lane))) return err('Choose a legal lane.');
    let sigilSlot = -1;
    if (d.type === 'sigil') {
      sigilSlot = a.slot != null ? Number(a.slot) : P.sigils.findIndex((s) => !s);
      if (!Number.isInteger(sigilSlot) || sigilSlot < 0 || sigilSlot >= RULES.SIGIL_SLOTS || P.sigils[sigilSlot]) {
        return err('Choose an open sigil slot.');
      }
    }
    let preChoice: string | undefined;
    if (d.type === 'trick' && a.target != null) {
      const payingBaseHp = !!S.nextCardCostsBaseHp?.[side];
      const validTargets = trickTargets(S, side, card.key, {
        excludeHandUid: card.uid,
        reservedEggs: payingBaseHp ? 0 : info.cost,
        reservedHp: payingBaseHp ? info.cost : 0,
      });
      if (!validTargets || !validTargets.includes(String(a.target))) {
        return err('Choose a valid target.');
      }
      preChoice = String(a.target);
    }
    // Capture a clean pre-play snapshot so pending choices can be cleanly canceled back to hand.
    capturePlayUndo(S, side);
    // Collect existing board listeners BEFORE placing the played card (B.2.3: card never self-triggers)
    const onPlayListeners: Task[] =
      hasCostStep && (d.type === 'unit' || d.type === 'trick')
        ? []
        : sortTriggerEntries(
            d.type === 'unit'
              ? collectUnitOnPlayTriggerEntries(S, side, card.uid, lane, card.key, true)
              : [
                  ...collectBoardTriggerEntries(S, 'onPlayCard', { onlySide: side, excludeUid: card.uid }),
                  ...collectBoardTriggerEntries(S, 'onPlayCardFromHand', { onlySide: side, excludeUid: card.uid }),
                  ...(d.type === 'trick' ? collectBoardTriggerEntries(S, 'onPlayTrick', { onlySide: side, excludeUid: card.uid }) : []),
                ],
            S.reverseCombatRound === S.round
          );

    // Pay card cost (King pig pays with Castle Hp instead of snouts)
    const paidBaseHp = !!S.nextCardCostsBaseHp?.[side];
    let spentResource = info.cost;
    if (paidBaseHp) {
      S.nextCardCostsBaseHp![side] = false;
      P.hp = Math.max(0, P.hp - info.cost);
      spentResource = 0;
      log(S, `${P.name} pays ${info.cost} ${BASE_WORD[side]} Hp for ${d.name} (${P.hp} left).`);
    } else {
      S.eggs[side] -= info.cost;
      if (!S.eggsSpentThisRound) S.eggsSpentThisRound = { B: 0, P: 0 };
      S.eggsSpentThisRound[side] += info.cost;
    }

    // Consume one-shot nextCostMods that applied to this card
    if (S.nextCostMods?.[side]?.length) {
      S.nextCostMods[side] = S.nextCostMods[side].filter((m) => {
        if (m.roundOnly && m.round !== S.round) return false;
        return !(m.target === 'any' || m.target === d.type);
      });
    }

    // Paladin ("Play: after you play your next card from your hand, give the Nest Hp equal to its cost.")
    // Captured now, resolved in Step 5 after Purple on-play / Trick resolution (B.2.5 / B.3.1)
    let paladinHeal = 0;
    if (S.nextCardHealBase?.[side]) {
      paladinHeal = info.cost * S.nextCardHealBase[side];
      S.nextCardHealBase[side] = 0;
    }

    // Capture count of prior cards played from hand BEFORE incrementing for Scout: / Chain:
    if (!S.playedThisRound) S.playedThisRound = { B: 0, P: 0 };
    S.playedThisRound[side]++;
    if (!S.playedFromHandThisRound) S.playedFromHandThisRound = { B: 0, P: 0 };
    const priorPlayed = S.playedFromHandThisRound[side];
    S.playedFromHandThisRound[side]++;
    if (d.type === 'unit') {
      if (!S.unitsPlayedThisRound) S.unitsPlayedThisRound = { B: 0, P: 0 };
      S.unitsPlayedThisRound[side]++;
    }
    if (S.phase === 'react' && d.type === 'unit') {
      if (S.reactUnitAllowed?.[side]?.round === S.round && S.reactUnitAllowed[side].count > 0) {
        S.reactUnitAllowed[side].count--;
      } else if (unitsOf(S, side).some((x) => unitDef(x.u, S)?.allowReactUnitPassive)) {
        if (!S.portalTechUsedRound) S.portalTechUsedRound = { B: 0, P: 0 };
        S.portalTechUsedRound[side] = S.round;
      }
    }
    grantBonus(S, side, NOW, card.key);
    P.hand.splice(idx, 1);
    log(S, `${P.name} plays ${d.name}.`);
    const tasks: Task[] = [];

    const inReactPlay = S.phase === 'react';
    const startingReactNow = inReactPlay && !S.reactStarted;
    if (startingReactNow) {
      S.reactStarted = true;
      S.reactCount = (S.reactCount || 0) + 1;
      log(S, `${S.players[side].name} enters React!`);
      traceEmit(S, { kind: 'react_enter', side });
    }

    // Section B.2: Cards with additional play costs ("In order to play this...") pay all costs
    // BEFORE entering the board; Finale / After triggers from paying costs wait until Step 5.
    if (hasCostStep && (d.type === 'unit' || d.type === 'trick')) {
      if (activeTraceListener) {
        pendingPlayTraceMeta.set(card.uid, {
          paidCost: info.cost,
          baseCost: d.cost,
          inReact: inReactPlay,
          paidBaseHp,
        });
      }
      S.deferPlayCostTriggers = [];
      const noOpenLaneNow = d.type === 'unit' && legalLanes(S, side, card.key).length === 0;
      if (d.playCostDiscard) {
        tasks.push({ t: 'discardCards', discardMode: 'hand', count: d.playCostDiscard, side, src: d.name });
      }
      if (d.playCostOwnDmg) {
        tasks.push({
          t: 'dealDamage',
          scope: 'otherOwnUnit',
          amount: d.playCostOwnDmg,
          side,
          uid: card.uid,
          src: d.name,
          mustKillForOpenLane: noOpenLaneNow,
          forCardKey: card.key,
        });
      }
      if (d.playCostDestroyOwn) {
        tasks.push({
          t: 'destroyTarget',
          scope: 'otherOwnUnit',
          side,
          uid: card.uid,
          src: d.name,
          mustOpenLane: noOpenLaneNow,
          forCardKey: card.key,
        });
      }
      if (d.playCostCopyOwn) {
        tasks.push({
          t: 'playCostCopyOwn',
          side,
          uid: card.uid,
          sourceCardKey: card.key,
          src: d.name,
        });
      }
      if (d.type === 'unit') {
        tasks.push({
          t: 'completePlayUnit',
          side,
          card,
          spentResource,
          priorPlayedThisRound: priorPlayed,
          startingReactNow,
          paladinHeal,
          preferredLane: Number.isInteger(lane) && lane >= 1 && lane <= RULES.LANES ? lane : undefined,
        });
      } else {
        const trickBonus = S.nextTrickDmgBonus?.[side] || 0;
        if (S.nextTrickDmgBonus) S.nextTrickDmgBonus[side] = 0;
        const isTargeted = d.play ? TARGETED_TRICK_TASKS.has(d.play.t) || isSingleTargetTrick(d) : false;
        tasks.push({
          t: 'completePlayTrick',
          side,
          card,
          spentResource,
          priorPlayedThisRound: priorPlayed,
          trickDmgBonus: trickBonus,
          preChoice,
          isTargetedTrick: isTargeted,
          startingReactNow,
          paladinHeal,
        });
      }
      tasks.push({ t: 'afterAction', side, fromPlay: true });
      pushSeq(S, tasks);
      drain(S);
      return ok();
    }

    // Additional costs on sigils (if ever added) resolve before main effect
    if (d.playCostDiscard) {
      tasks.push({ t: 'discardCards', discardMode: 'hand', count: d.playCostDiscard, side, src: d.name });
    }
    if (d.playCostOwnDmg) {
      tasks.push({ t: 'dealDamage', scope: 'otherOwnUnit', amount: d.playCostOwnDmg, side, uid: card.uid, src: d.name });
    }
    if (d.playCostDestroyOwn) {
      tasks.push({ t: 'destroyTarget', scope: 'otherOwnUnit', side, uid: card.uid, src: d.name });
    }

    // B.1.3b: Trigger "When React begins" (e.g., Righty) immediately upon entering React, BEFORE initiating card resolves
    if (startingReactNow) {
      tasks.push({ t: 'reactOccurred' });
    }

    const beforePlaySnap = captureBoardSnap(S);
    const beforePlayEvId = S.evNext;
    let queuedNextBuffs: { atk: number; hp: number; roundOnly?: boolean; round: number; src: string }[] = [];
    if (d.type === 'unit') {
      const newUnit = mkUnit(S, card.key, { uid: card.uid });
      newUnit.playedFromHand = true;
      newUnit.playedRound = S.round;
      P.lanes[lane - 1] = newUnit;
      emitUnitEnter(S, side, lane, newUnit, false);
      queuedNextBuffs = consumeQueuedNextUnitBuffs(S, side);
      tasks.push(
        ...buildPurpleOnPlayTasks(S, {
          side,
          cardKey: card.key,
          uid: card.uid,
          lane,
          cardType: 'unit',
          priorPlayed,
          spentResource,
        })
      );
      emitBoardDelta(S, beforePlaySnap, beforePlayEvId, false);
      traceEmit(S, {
        kind: 'play_card',
        side,
        cardKey: card.key,
        cardType: 'unit',
        lane,
        uid: card.uid,
        paidCost: info.cost,
        baseCost: d.cost,
        inReact: inReactPlay,
        paidBaseHp,
      });
    } else if (d.type === 'sigil') {
      S.seq = (S.seq || 0) + 1;
      const sigilType: SigilType = d.sigilType || 'countdown';
      const initialCd: number | '∞' = sigilType === 'charge' ? (d.charges ?? 1) : (d.countdown ?? 1);
      P.sigils[sigilSlot] = {
        uid: card.uid,
        key: card.key,
        sigilType,
        cd: initialCd,
        enteredSeq: S.seq,
        ...(sigilType === 'quest' ? { progress: 0, progressMask: 0 } : {}),
      };
      emit(S, { k: 'sigilEnter', side, slot: sigilSlot, key: card.key, uid: card.uid });
      emitBoardDelta(S, beforePlaySnap, beforePlayEvId, false);
      traceEmit(S, {
        kind: 'play_card',
        side,
        cardKey: card.key,
        cardType: 'sigil',
        slot: sigilSlot,
        uid: card.uid,
        paidCost: info.cost,
        baseCost: d.cost,
        inReact: inReactPlay,
        paidBaseHp,
      });
      tasks.push(
        ...buildPurpleOnPlayTasks(S, {
          side,
          cardKey: card.key,
          uid: card.uid,
          cardType: 'sigil',
          priorPlayed,
          spentResource,
        })
      );
    } else {
      pushDiscard(P, card);
      // Consume any queued "next trick deals +X damage" bonus (Band pigs)
      const trickBonus = S.nextTrickDmgBonus?.[side] || 0;
      if (S.nextTrickDmgBonus) S.nextTrickDmgBonus[side] = 0;
      const isTargeted = d.play ? TARGETED_TRICK_TASKS.has(d.play.t) || isSingleTargetTrick(d) : false;
      const defersTrickFlash =
        !!d.boost ||
        (d.play &&
          (d.play.t === 'modalChoice' ||
            d.play.t === 'summonDiscard' ||
            d.play.t === 'reorderOppDeckTop' ||
            d.play.t === 'joinThePorkSide' ||
            d.play.t === 'recruit'));
      if (!isTargeted && !defersTrickFlash) {
        emit(S, { k: 'trick', side, key: card.key, target: null });
      }
      emitBoardDelta(S, beforePlaySnap, beforePlayEvId, false);
      traceEmit(S, {
        kind: 'play_card',
        side,
        cardKey: card.key,
        cardType: 'trick',
        target: preChoice,
        uid: card.uid,
        paidCost: info.cost,
        baseCost: d.cost,
        inReact: inReactPlay,
        paidBaseHp,
      });
      tasks.push(
        ...buildPurpleOnPlayTasks(S, {
          side,
          cardKey: card.key,
          uid: card.uid,
          cardType: 'trick',
          priorPlayed,
          spentResource,
          fromTrick: true,
          trickKey: isTargeted ? card.key : undefined,
          trickDmgBonus: trickBonus,
          preChoice,
        })
      );
    }

    // Track Quest Sigils on card play using ACTUAL spent resource
    // Variable-cost cards (King smack XXL, Jumbled Hatchlings, Boost cards) record their final spent cost once chosen.
    const isVariableSpendCard = card.key === 'king_smack_xxl' || card.key === 'jumbled_hatchlings' || !!d.boost;
    if (!isVariableSpendCard) {
      recordQuestOnCardPlay(S, side, card.uid, d.type, spentResource);
    } else {
      // Speed dating still counts the card play immediately; cost quests check once X / Boost is paid
      recordQuestOnCardPlay(S, side, card.uid, d.type, 0);
    }
    // Step 5 (B.2.5 / B.3.1 / B.3.2): Played card's Purple on-play runs first, then triggered board listeners (units lane/seq -> sigils seq)
    tasks.push(...onPlayListeners);
    if (queuedNextBuffs.length && d.type === 'unit') {
      tasks.push({ t: 'applyQueuedNextUnitBuffsTask', side, targetUid: card.uid, targetLane: lane, queuedBuffs: queuedNextBuffs });
    }
    if (paladinHeal > 0) {
      tasks.push({ t: 'healBase', to: 'self', side, amount: paladinHeal, src: 'Paladin' });
    }
    // Check draw-watch triggers (Lake of wizz, Scary Chuck)
    if (card.drawWatch && card.drawWatch.round === S.round) {
      if (card.drawWatch.kind === 'drawAnother') {
        tasks.push({ t: 'draw', side, n: 1, src: 'Lake of wizz' });
      } else if (card.drawWatch.kind === 'buffUnit' && card.drawWatch.unitUid != null) {
        tasks.push({
          t: 'modStats',
          scope: 'self',
          side,
          uid: card.drawWatch.unitUid,
          atk: card.drawWatch.atk ?? 1,
          hp: card.drawWatch.hp ?? 1,
          src: 'Scary Chuck',
        });
      }
    }
    tasks.push({ t: 'afterAction', side, fromPlay: true });
    pushSeq(S, tasks);
    drain(S);
    return ok();
  }
  return err('Unknown action.');
}

// ---------------------------------------------------------------- views
export function view(S: GameState, side: Side): PlayerView {
  const op = other(side);
  const me = S.players[side];
  const en = S.players[op];
  const uv = (s: Side, l: number, u: UnitInstance | null): UnitView | null => {
    if (!u) return null;
    const uWard = getUnitWard(u, S);
    return {
      uid: u.uid,
      key: u.key,
      atk: Math.max(0, effAtk(S, s, u)),
      baseAtk: activeCards(S)[u.key].atk ?? 0,
      hasAtk: unitHasAtk(u, S),
      hp: Math.max(0, effHp(S, s, u)),
      baseHp: activeCards(S)[u.key].hp ?? 1,
      shielded: isShielded(S, s, u),
      pierce: isPiercing(S, s, l, u),
      guard: isGuard(u, S, s),
      repel: isRepel(u, S),
      repelActive: isRepel(u, S) && u.playedRound === S.round,
      bubble: hasBubble(u),
      lifesteal: hasLifesteal(u, S),
      ward: uWard ?? null,
      ...(uWard ? { wardLabel: formatWardBadge(uWard) } : {}),
      stunned: isStunned(S, u),
      token: u.token,
      ...(u.madeBy ? { madeBy: u.madeBy } : {}),
      ...(u.copiedKey ? { copiedKey: u.copiedKey } : {}),
      ...(u.cantMultiTarget ? { cantMultiTarget: true } : {}),
      effects: activeEffectsOf(S, s, l, u),
    };
  };
  const lanes = (s: Side) => S.players[s].lanes.map((u, i) => uv(s, i + 1, u));
  const sig = (P: PlayerState, isMe: boolean): (SigilView | null)[] =>
    P.sigils.map((s, idx) => {
      if (!s) return null;
      const useSpec = activeCards(S)[s.key]?.use;
      const maxUses = useSpec ? (useSpec.usesPerRound ?? 1) : 0;
      const used = s.usedRound === S.round ? (s.usesThisRound ?? 0) : 0;
      return {
        key: s.key,
        cd: s.cd,
        sigilType: s.sigilType,
        progress: s.progress,
        progressMask: s.progressMask,
        ...(isMe && useSpec
          ? {
              canUseNow: canUseSigil(S, side, idx),
              usesLeftThisRound: Math.max(0, maxUses - used),
            }
          : {}),
      };
    });
  return {
    gameId: S.gameId,
    side,
    maxHand: RULES.MAX_HAND,
    phase: S.phase,
    round: S.round,
    turn: S.turn,
    first: S.first,
    passed: { ...S.passed },
    winner: S.winner,
    endReason: S.endReason,
    strikes: { me: S.strikes[side], opp: S.strikes[op], max: RULES.TIMER.STRIKES_TO_KICK },
    timer:
      !S.noTimer && S.timer.deadline != null && !S.winner
        ? { kind: S.timer.kind, side: S.timer.side, deadline: S.timer.deadline, total: S.timer.total }
        : null,
    eggs: S.eggs[side],
    maxEggs: S.maxEggs[side],
    peakEggsThisRound: roundPeakEggs(S, side),
    playedFromHandThisRound: S.playedFromHandThisRound?.[side] ?? 0,
    playedThisRound: S.playedThisRound?.[side] ?? 0,
    unspentLastRound: S.unspentLastRound?.[side] ?? 0,
    allyDestroyedRecent: isAllyDestroyedRecent(S, side),
    allyDestroyedLastRound: Boolean(S.destroyedLastRound?.[side]),
    oppBaseDmgLastRound: isOppBaseDmgLastRound(S, side),
    mull: S.phase === 'mulligan' ? { done: S.mull[side].done, oppDone: S.mull[op].done, max: RULES.MULLIGAN_SWAPS, used: S.mull[side].used } : null,
    reactOk: S.phase === 'reactEntry' && S.turn === side ? !!S.entryOk : null,
    reactStarted: !!S.reactStarted,
    musicSeed: S.musicSeed,
    reactCount: S.reactCount || 0,
    isV4Preview: Boolean(S.isV4Preview),
    me: {
      name: me.name,
      hp: me.hp,
      deck: me.deck.length,
      discard: me.discard.map((c) => c.key),
      discardUids: me.discard.map((c) => c.uid),
      sigils: sig(me, true),
      lanes: lanes(side),
      hand: me.hand.map((c) => {
        const i = playInfo(S, side, c);
        const entry = S.phase === 'reactEntry' && S.turn === side && !S.winner;
        const rc =
          entry && !activeCards(S)[c.key].noReact && (canPlayUnitInReact(S, side) || activeCards(S)[c.key].type !== 'unit')
            ? playCheck(S, side, c)
            : null;
        const recalledThisRound = c.noPlayRound === S.round;
        const locked = isHandCardLocked(S, side, c.uid);
        const okPlay = recalledThisRound || locked ? false : entry ? !!rc?.ok : !!i.ok;
        const meta = entry ? rc : i;
        return {
          uid: c.uid,
          key: c.key,
          cost: meta?.cost ?? i.cost ?? costOf(S, side, c),
          ok: okPlay,
          ...(recalledThisRound ? { recalledThisRound: true } : {}),
          ...(locked ? { locked: true } : {}),
          lanes: okPlay && meta?.lanes ? meta.lanes : null,
          sigilSlots: okPlay && meta?.sigilSlots ? meta.sigilSlots : null,
          targets: okPlay && meta?.targets ? meta.targets : null,
          ...(okPlay && meta?.targetWardCosts ? { targetWardCosts: meta.targetWardCosts } : {}),
          ...(okPlay && meta?.targetWardMeta ? { targetWardMeta: meta.targetWardMeta } : {}),
          ...(okPlay && meta?.disabledWardTargets ? { disabledWardTargets: meta.disabledWardTargets } : {}),
          castAnywhere: !!(okPlay && meta?.castAnywhere),
        };
      }),
    },
    opp: {
      name: en.name,
      hp: en.hp,
      deck: en.deck.length,
      handCount: en.hand.length,
      discard: en.discard.map((c) => c.key),
      discardUids: en.discard.map((c) => c.uid),
      sigils: sig(en, false),
      lanes: lanes(op),
      eggs: S.eggs[op],
    },
    pending: S.pending
      ? S.pending.side === side
        ? { mine: true, prompt: S.pending.prompt, options: S.pending.options, ui: S.pending.ui }
        : { mine: false }
      : null,
    log: S.log.slice(-40),
  };
}

export function legalActions(S: GameState, side: Side): ActionInput[] {
  if (S.winner) return [];
  if (S.phase === 'mulligan') return S.mull[side].done ? [] : [{ type: 'mulligan', uids: [] }];
  if (S.phase === 'reactEntry') {
    return S.turn === side ? (S.entryOk ? [{ type: 'react', enter: true }, { type: 'react', enter: false }] : [{ type: 'react', enter: false }]) : [];
  }
  if (S.pending) return S.pending.side === side ? S.pending.options.map((o) => ({ type: 'choose', key: o.key })) : [];
  if (S.turn !== side || S.passed[side]) return [];
  const out: ActionInput[] = [S.phase === 'react' && !S.reactStarted ? { type: 'react', enter: false } : { type: 'pass' }];
  for (let slot = 0; slot < RULES.SIGIL_SLOTS; slot++) {
    if (canUseSigil(S, side, slot)) out.push({ type: 'useSigil', slot });
  }
  for (const c of S.players[side].hand) {
    const i = playInfo(S, side, c);
    if (!i.ok) continue;
    if (i.lanes) for (const lane of i.lanes) out.push({ type: 'play', uid: c.uid, lane });
    else out.push({ type: 'play', uid: c.uid });
  }
  return out;
}

export { CARDS };
