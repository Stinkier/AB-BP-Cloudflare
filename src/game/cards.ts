import { CARD_CATALOG } from './cardCatalog';
import { ABILITY_OVERRIDES } from './cardAbilities';
import { getExpansionYear, type ExpansionYear } from './expansionYears';

export type Side = 'B' | 'P';
export type CardType = 'unit' | 'trick' | 'sigil';
export type Rarity = 'C' | 'R' | 'L';
export type TraitKind = 'piercing' | 'guard' | 'repel' | 'shielded' | 'bubble' | 'lifesteal' | 'ward';
export type SigilType = 'countdown' | 'charge' | 'quest';

/** Extra cost used by Ward traits and Boost on-play triggers. */
export type ExtraCostSpec =
  | { kind: 'resource'; amount: number }
  | { kind: 'discard'; count: number }
  | { kind: 'baseDmg'; amount: number }
  | { kind: 'destroyOwn'; count?: number };

export type WardSpec = ExtraCostSpec;

export interface BoostSpec {
  cost: ExtraCostSpec;
  /** Effect executed when Boost is paid. */
  task: TaskSpec;
  /** If true, replaces the card's base `play` task instead of running in addition to it. */
  replace?: boolean;
  /** Optional custom text for the standard play option in the Boost prompt. */
  normalLabel?: string;
  /** Optional custom text for the boosted play option in the Boost prompt. */
  boostLabel?: string;
}

export interface SurgeSpec {
  /** Minimum total resources available at any point this round (peak). */
  minResources: number;
  task: TaskSpec;
}

export interface ChainSpec {
  /** Minimum number of cards played from hand earlier this round (defaults to 1). */
  minCards: number;
  task: TaskSpec;
}

export function normalizeChainSpec(chain?: TaskSpec | ChainSpec): { minCards: number; task: TaskSpec } | null {
  if (!chain) return null;
  if ('task' in chain && chain.task) {
    return { minCards: Math.max(1, chain.minCards ?? 1), task: chain.task };
  }
  return { minCards: 1, task: chain as TaskSpec };
}

export interface SigilUseSpec {
  task: TaskSpec;
  /** Maximum times this Charge Sigil's Use: ability can be activated per round. Defaults to 1. */
  usesPerRound?: number;
  /** Optional extra cost required to activate Use:. */
  cost?: ExtraCostSpec;
  /** Optional condition that must hold to activate Use:. */
  cond?: ConditionKind;
  condVal?: number;
  /** Optional prerequisite checked before Use: can be activated. */
  needs?:
    | 'ownUnit'
    | 'enemyUnit'
    | 'deckCard'
    | 'anyUnit'
    | 'twoOwnUnits'
    | 'twoAnyTargets'
    | 'discardCard'
    | 'ownDiscardUnit'
    | 'ownDiscardUnitMax4'
    | 'ownDiscardCosts12'
    | 'ownDiscardAny'
    | 'enemyLaneWithOpenOwn'
    | 'enemyUnitMax2AtkOpenLane'
    | 'ownAndEnemyUnit'
    | 'openLane'
    | 'twoTargets';
}

export function formatExtraCost(cost: ExtraCostSpec, payerSide?: Side): string {
  if (cost.kind === 'resource') {
    const resWord = payerSide === 'P' ? (cost.amount === 1 ? 'snout' : 'snouts') : payerSide === 'B' ? (cost.amount === 1 ? 'egg' : 'eggs') : String(cost.amount);
    return payerSide ? `${cost.amount} ${resWord}` : `${cost.amount}`;
  }
  if (cost.kind === 'discard') {
    return cost.count === 1 ? 'discard a card' : `discard ${cost.count} cards`;
  }
  if (cost.kind === 'baseDmg') {
    const baseWord = payerSide === 'P' ? 'your Castle' : payerSide === 'B' ? 'your Nest' : 'your base';
    return `deal -${cost.amount} Hp to ${baseWord}`;
  }
  const n = cost.count ?? 1;
  const unitWord = payerSide === 'P' ? (n === 1 ? 'pig' : 'pigs') : payerSide === 'B' ? (n === 1 ? 'bird' : 'birds') : n === 1 ? 'ally' : 'allies';
  return n === 1 ? `destroy a ${unitWord}` : `destroy ${n} ${unitWord}`;
}

export function formatWardBadge(ward?: WardSpec | null, rawText?: string | null): string {
  if (ward) {
    if (ward.kind === 'resource') return String(ward.amount);
    if (ward.kind === 'discard') return `-${ward.count}🃏`;
    if (ward.kind === 'baseDmg') return `-${ward.amount}`;
    return '✕';
  }
  if (rawText) {
    const trimmed = rawText.trim();
    if (/^\d+$/.test(trimmed)) return trimmed;
    if (trimmed) return '—';
  }
  return '';
}

export function parseWardInput(raw?: string | null): WardSpec | null {
  const s = (raw || '').trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) {
    const n = Math.max(0, Math.min(99, parseInt(s, 10)));
    return n > 0 ? { kind: 'resource', amount: n } : null;
  }
  const disc = /discard\s+(?:(\d+)|a)\s+card/i.exec(s);
  if (disc) {
    return { kind: 'discard', count: disc[1] ? Math.max(1, parseInt(disc[1], 10)) : 1 };
  }
  const baseDmg = /(-?\d+)\s*hp/i.exec(s);
  if (baseDmg) {
    return { kind: 'baseDmg', amount: Math.max(1, Math.abs(parseInt(baseDmg[1], 10))) };
  }
  return null;
}

export type TargetScope =
  | 'any'
  | 'enemy'
  | 'enemyUnit'
  | 'ownUnit'
  | 'otherOwnUnit'
  | 'anyUnit'
  | 'otherUnit'
  | 'self'
  | 'sameLaneEnemy'
  | 'adjacentEnemy'
  | 'allEnemies'
  | 'allEnemyUnits'
  | 'allOwnUnits'
  | 'allOtherOwnUnits'
  | 'allUnits'
  | 'everything'
  | 'adjacentOwn'
  | 'leftOwn'
  | 'leftmostEnemy'
  | 'lowestAtkEnemy'
  | 'lowestHpEnemy'
  | 'lowestHpEnemyOrBase'
  | 'greatestAndLowestAtkEnemy'
  | 'playedUnit';

export type ConditionKind =
  | 'noEnemyInLane'
  | 'enemyInLane'
  | 'noOtherAllies'
  | 'hasSigil'
  | 'minEggs'
  | 'surgePeak'
  | 'scout'
  | 'chain'
  | 'leftmostLane'
  | 'rightmostLane'
  | 'allyMinAtk'
  | 'notFirstCard'
  | 'unspentLastRound'
  | 'emptyHand'
  | 'noEggsLeft'
  | 'allyDestroyedRecent'
  | 'fromHand'
  | 'evenRound'
  | 'baseHpMax'
  | 'deckMax'
  | 'sameLaneTrigger'
  | 'adjacentLaneTrigger'
  | 'playedUnitMaxAtk'
  | 'hasOwnUnit';

export interface TaskSpec {
  t: string;
  amount?: number;
  amount2?: number;
  src?: string;
  spec?: keyof typeof TOKEN_SPECS;
  here?: boolean;
  count?: number;
  n?: number;
  to?: 'enemy' | 'self' | 'both';
  atk?: number;
  hp?: number;
  // Shared primitive extensions (Primitives 1-10)
  scope?: TargetScope;
  temporary?: boolean;
  floorHp?: number;
  excessTo?: 'enemyBase' | 'rightEnemy' | 'rightEnemyChain' | 'ownBase';
  repeat?: number;
  chainAmounts?: number[];
  chainOptional?: boolean;
  splashOtherAmount?: number;
  damageEverythingElse?: boolean;
  minTargets?: number;
  cond?: ConditionKind;
  condVal?: number;
  setAtk?: number;
  setHp?: number;
  minAtk?: number;
  minHp?: number;
  maxAtk?: number;
  exactAtk?: number;
  maxCost?: number;
  maxCombinedStats?: number;
  notPlayedThisRound?: boolean;
  swapStats?: boolean;
  clearHpCounters?: boolean;
  cantMultiTarget?: boolean;
  cantDamageBase?: boolean;
  grantTraits?: TraitKind[];
  grantWard?: WardSpec;
  siphon?: boolean;
  counterTarget?: 'countdown' | 'charge' | 'both';
  stun?: boolean;
  stunNextRound?: boolean;
  destroyIfStunned?: boolean;
  rememberStunTarget?: boolean;
  recall?: boolean;
  recallCostDelta?: number;
  recallSetCost?: number;
  recallPlayableThisRound?: boolean;
  moveMode?: 'anyOpen' | 'toThisLane' | 'inFrontOfEnemy' | 'swap' | 'adjacent' | 'left1';
  owner?: 'self' | 'opp';
  placement?: 'choose' | 'here' | 'inFrontOfEnemy' | 'eachEnemy' | 'eachOtherLane' | 'eachOpenLane' | 'rightLane';
  linkProtectOwner?: boolean;
  bonusAttackAfter?: boolean;
  cardKey?: string;
  untilHand?: number;
  perDamagedAlly?: boolean;
  fromBottom?: boolean;
  reveal?: boolean;
  keepCount?: number;
  maxCount?: number;
  discardMode?:
    | 'hand'
    | 'drawn'
    | 'deckTop'
    | 'bothDeckTop'
    | 'oppHand'
    | 'allHand'
    | 'storeFaceDown'
    | 'lockHandCard'
    | 'oppDeckTopOpt'
    | 'ownDeckTopOpt';
  filterSide?: 'own' | 'enemy' | 'any';
  filterType?: CardType;
  maxHp?: number;
  spendCost?: number;
  rallySelfDmg?: number;
  reviveOnce?: boolean;
  ifDestroyed?: TaskSpec;
  ifSurvived?: TaskSpec;
  repeatIfDestroyed?: boolean;
  tokenPerKill?: keyof typeof TOKEN_SPECS;
  then?: TaskSpec[];
  elseTask?: TaskSpec;
  choices?: { label: string; text?: string; task: TaskSpec }[];
  chooseCount?: number;
  drawWatch?: 'drawAnother' | 'buffUnit';
  nextUnitBuff?: { atk: number; hp: number; roundOnly?: boolean };
  nextTrickDmgBonus?: number;
  costDelta?: number;
  dmgPerDiscardUnit?: number;
  dmgPerHandCard?: number;
  dmgEqualSelfAtk?: boolean;
  dmgHalfEnemyBase?: boolean;
  repeatPerPlayedThisRound?: boolean;
  repeatOnlyPerDiscardUnit?: boolean;
  destroyIfCond?: ConditionKind;
  destroyIfCondVal?: number;
  healPerDiscardTrick?: number;
  atkPerDiscardUnit?: number;
  atkPerHandCard?: number;
  hpPerHandCard?: number;
  atkPerOtherPlayedThisRound?: number;
  atkPerOtherAlly?: number;
  atkPerUnspentEggs?: number;
  nextRoundHp?: number;
  dmgImmuneThisRound?: boolean;
  minAtkAfterBuff?: number;
  copyCount?: number;
  copyStats?: { atk: number; hp: number };
  exactCopy?: boolean;
  halfRoundUp?: boolean;
  copyTargetStats?: boolean;
  becomeCopyWithStats?: { atk: number; hp: number };
  gainTraitsAndAbilities?: boolean;
  summonStunned?: boolean;
  summonCopies?: number;
  summonDiscardCosts?: number[];
  spawnSameStats?: boolean;
  adjStun?: boolean;
  dualDiff?: boolean;
  multiTargetPenaltyAtk?: number;
  noFinale?: boolean;
  destroySigils?: boolean;
  destroyAndGainStats?: boolean;
  destroyInOrderTo?: TaskSpec;
  destroySelfSigil?: boolean;
  markOnSigil?: boolean;
  storeDestroyedOnSigil?: boolean;
  storeDestroyedOnUnit?: boolean;
  discardOnNextRound?: boolean;
  drawCostDeltaThisRound?: number;
  nextCostMod?: { target: 'any' | 'unit' | 'trick'; delta: number; roundOnly?: boolean; opp?: boolean; minCost?: number };
  roundCostAura?: { target: 'unit' | 'trick' | 'any'; delta: number; minCost?: number };
  nextRoundCardCap?: number;
  nextRoundBaseHeal?: number;
  setBaseHp?: number;
  baseShieldThisRound?: boolean;
  extraTurn?: boolean;
  costBaseHpNext?: boolean;
  healEqualDiscardCost?: boolean;
  nextCardHealBase?: boolean;
  stealInFrontOfEnemy?: boolean;
  scalingDmgInc?: number;
  useTriggerTarget?: boolean;
  filterMaxAtk?: number;
  destroyBelowTargetAtk?: boolean;
  linkDiscardOnUnitDeath?: boolean;
  upToTwo?: boolean;
  adjacentOnly?: boolean;
  restTo?: 'bottom' | 'shuffle';
  setToBaseHp?: boolean;
  deferredTask?: TaskSpec;
}

export interface CardDef {
  type: CardType;
  side: Side;
  name: string;
  cost: number;
  rarity?: Rarity;
  expansionYear?: ExpansionYear | string;
  atk?: number;
  hp?: number;
  sigilType?: SigilType;
  countdown?: number | '∞';
  charges?: number;
  traits?: TraitKind[];
  emoji: string;
  text: string;
  token?: boolean;
  piercing?: boolean;
  shielded?: boolean;
  guard?: boolean;
  repel?: boolean;
  bubble?: boolean;
  lifesteal?: boolean;
  ward?: WardSpec;
  excess?: boolean;
  costPerCreature?: boolean;
  cantDamageBase?: boolean;
  cleaveAdjacent?: boolean;
  cleaveRightUnit?: boolean;
  cleaveLeftUnit?: boolean;
  attackAdjacentLanes?: boolean;
  attackOnlyAdjacentLanes?: boolean;
  attackAllLanes?: boolean;
  doubleAttack?: boolean;
  attackLowestHpEnemy?: boolean;
  dmgCap?: number;
  combatOnlyDmg?: boolean;
  flatDmgReduce?: number;
  ignoreFirstDmg?: boolean;
  otherCardsDmgBonus?: number;
  baseDmgCap?: number;
  entersStunnedUntilDraws?: number;
  noReact?: boolean;
  leftmostOpenOnly?: boolean;
  trickImmune?: boolean;
  baseTrickImmune?: boolean;
  baseWard?: WardSpec;
  dmgImmuneOddRound?: boolean;
  floorHpWhileOtherAlly?: number;
  cantGainAtk?: boolean;
  maxAtkCap?: number;
  doubleStunDuration?: boolean;
  darkShamanStealMaxHp?: number;
  cantAttackMinHp?: number;
  cantAttackAlone?: boolean;
  blockEnemyPlayMaxAtk?: number;
  lifestealBaseCap?: number;
  destroyAfterHits?: number;
  costAura?: {
    scope:
      | 'ownUnit'
      | 'ownCard'
      | 'ownTrick'
      | 'allTrick'
      | 'allCostLe1To2'
      | 'ownCost1To0'
      | 'firstOwnUnit0'
      | 'ownUnitSet1';
    delta?: number;
    minCost?: number;
  };
  selfCostMod?: {
    kind:
      | 'allyDestroyedLastRound0'
      | 'perDiscardUnit'
      | 'perPlayedThisRound'
      | 'perOtherHand'
      | 'noAllies0'
      | 'min2Allies0'
      | 'min8Hand1'
      | 'oppBaseDmgLastRound'
      | 'ownBaseHpLe10'
      | 'perDiscardTrick'
      | 'perLostBaseHp';
    amount?: number;
  };
  enemyPassiveAura?: { atk?: number; hp?: number };
  condAura?: { kind: 'leftmostOwn' | 'max2OwnUnits' | 'perDrawnThisRound'; atk?: number; hp?: number };
  grantOtherAlliesGuard?: boolean;
  baseDmgExtra?: number;
  redirectOwnBaseDmg?: boolean;
  redirectAllyLethal?: boolean;
  redirectAdjEnemyAttacks?: boolean;
  allowReactUnitPassive?: boolean;
  carryOverEggs?: number;
  alwaysGoSecond?: boolean;
  needs?:
    | 'ownUnit'
    | 'enemyUnit'
    | 'deckCard'
    | 'anyUnit'
    | 'twoOwnUnits'
    | 'twoAnyTargets'
    | 'discardCard'
    | 'ownDiscardUnit'
    | 'ownDiscardUnitMax4'
    | 'ownDiscardCosts12'
    | 'ownDiscardAny'
    | 'enemyLaneWithOpenOwn'
    | 'enemyUnitMax2AtkOpenLane'
    | 'ownAndEnemyUnit'
    | 'openLane'
    | 'twoTargets';
  playCostDiscard?: number;
  playCostOwnDmg?: number;
  playCostDestroyOwn?: number;
  playCostCopyOwn?: boolean;
  play?: TaskSpec;
  boost?: BoostSpec;
  surge?: SurgeSpec;
  scout?: TaskSpec;
  chain?: TaskSpec | ChainSpec;
  use?: SigilUseSpec;
  death?: TaskSpec;
  sor?: TaskSpec;
  beforeCombat?: TaskSpec;
  onPlayCard?: TaskSpec;
  onPlayCardFromHand?: TaskSpec;
  onPlayTrick?: TaskSpec;
  onAllyPlayed?: TaskSpec;
  onEnemyPlayed?: TaskSpec;
  onDrawCard?: TaskSpec;
  onTakeDamage?: TaskSpec;
  onTakeDamageSurvive?: TaskSpec;
  onDealDamage?: TaskSpec;
  onDamageEnemyUnit?: TaskSpec;
  onAnyEnemyUnitDamaged?: TaskSpec;
  onAttack?: TaskSpec;
  onAttackSurvive?: TaskSpec;
  onAttackBase?: TaskSpec;
  onAfterAttack?: TaskSpec;
  onAfterAttacked?: TaskSpec;
  onAllyAttack?: TaskSpec;
  onAllyAttackUnit?: TaskSpec;
  onEnemyAttackUnit?: TaskSpec;
  onDestroyEnemy?: TaskSpec;
  onSelfDestroyEnemy?: TaskSpec;
  onSelfDestroyEnemySurvive?: TaskSpec;
  onAllyDestroyed?: TaskSpec;
  onOtherAllyDestroyed?: TaskSpec;
  onOwnBaseDamage?: TaskSpec;
  onAnyAllyDamage?: TaskSpec;
  onAnyAllyDamageSurvive?: TaskSpec;
  onStunEnemy?: TaskSpec;
  onEnemyBeforeAttack?: TaskSpec;
  onEnemyPass?: TaskSpec;
  onAllyMove?: TaskSpec;
  passiveAura?: { atk?: number; hp?: number; includeSelf?: boolean };
  condSelfAtk?: { cond: ConditionKind; atk: number };
  laneEnemyAtkAura?: number;
}

export interface PublicCard {
  name: string;
  side: Side;
  type: CardType;
  cost: number;
  rarity: Rarity;
  expansionYear?: ExpansionYear | string;
  atk: number | null;
  hp: number | null;
  emoji: string;
  text: string;
  sigilType: SigilType | null;
  countdown: number | '∞' | null;
  charges: number | null;
  traits: TraitKind[];
  ward?: WardSpec | null;
  wardText?: string | null;
  token: boolean;
}

export const TOKEN_SPECS = {
  bird_1_1: 'bird_1_1',
  bird_2_1: 'bird_2_1',
  bird_2_2: 'bird_2_2',
  bird_2_3: 'bird_2_3',
  bird_3_2: 'bird_3_2',
  bird_3_3: 'bird_3_3',
  bird_3_4: 'bird_3_4',
  bird_4_2: 'bird_4_2',
  bird_4_3: 'bird_4_3',
  bird_4_5: 'bird_4_5',
  bird_6_5: 'bird_6_5',
  bird_6_6: 'bird_6_6',
  bird_7_5: 'bird_7_5',
  pig_0_1_guard: 'pig_0_1_guard',
  pig_1_1: 'pig_1_1',
  pig_1_2: 'pig_1_2',
  pig_2_1: 'pig_2_1',
  pig_2_2: 'pig_2_2',
  pig_2_3: 'pig_2_3',
  pig_3_2: 'pig_3_2',
  pig_3_3: 'pig_3_3',
  pig_3_3_pharaoh: 'pig_3_3_pharaoh',
  pig_3_4: 'pig_3_4',
  pig_4_3: 'pig_4_3',
  pig_5_5: 'pig_5_5',
  pig_7_5: 'pig_7_5',
} as const;

export type EngineOverride = Partial<
  Pick<
    CardDef,
    | 'excess'
    | 'costPerCreature'
    | 'cantDamageBase'
    | 'cleaveAdjacent'
    | 'cleaveRightUnit'
    | 'cleaveLeftUnit'
    | 'attackAdjacentLanes'
    | 'attackOnlyAdjacentLanes'
    | 'attackAllLanes'
    | 'doubleAttack'
    | 'attackLowestHpEnemy'
    | 'dmgCap'
    | 'baseWard'
    | 'maxAtkCap'
    | 'doubleStunDuration'
    | 'darkShamanStealMaxHp'
    | 'combatOnlyDmg'
    | 'flatDmgReduce'
    | 'ignoreFirstDmg'
    | 'otherCardsDmgBonus'
    | 'baseDmgCap'
    | 'entersStunnedUntilDraws'
    | 'noReact'
    | 'leftmostOpenOnly'
    | 'trickImmune'
    | 'baseTrickImmune'
    | 'dmgImmuneOddRound'
    | 'floorHpWhileOtherAlly'
    | 'cantGainAtk'
    | 'cantAttackMinHp'
    | 'cantAttackAlone'
    | 'blockEnemyPlayMaxAtk'
    | 'lifestealBaseCap'
    | 'destroyAfterHits'
    | 'costAura'
    | 'selfCostMod'
    | 'enemyPassiveAura'
    | 'condAura'
    | 'grantOtherAlliesGuard'
    | 'baseDmgExtra'
    | 'redirectOwnBaseDmg'
    | 'redirectAllyLethal'
    | 'redirectAdjEnemyAttacks'
    | 'allowReactUnitPassive'
    | 'carryOverEggs'
    | 'alwaysGoSecond'
    | 'needs'
    | 'playCostDiscard'
    | 'playCostOwnDmg'
    | 'playCostDestroyOwn'
    | 'playCostCopyOwn'
    | 'bubble'
    | 'lifesteal'
    | 'ward'
    | 'play'
    | 'boost'
    | 'surge'
    | 'scout'
    | 'chain'
    | 'use'
    | 'death'
    | 'sor'
    | 'beforeCombat'
    | 'onPlayCard'
    | 'onPlayCardFromHand'
    | 'onPlayTrick'
    | 'onAllyPlayed'
    | 'onEnemyPlayed'
    | 'onDrawCard'
    | 'onTakeDamage'
    | 'onTakeDamageSurvive'
    | 'onDealDamage'
    | 'onDamageEnemyUnit'
    | 'onAnyEnemyUnitDamaged'
    | 'onAttack'
    | 'onAttackSurvive'
    | 'onAttackBase'
    | 'onAfterAttack'
    | 'onAfterAttacked'
    | 'onAllyAttack'
    | 'onAllyAttackUnit'
    | 'onEnemyAttackUnit'
    | 'onDestroyEnemy'
    | 'onSelfDestroyEnemy'
    | 'onSelfDestroyEnemySurvive'
    | 'onAllyDestroyed'
    | 'onOtherAllyDestroyed'
    | 'onOwnBaseDamage'
    | 'onAnyAllyDamage'
    | 'onAnyAllyDamageSurvive'
    | 'onStunEnemy'
    | 'onEnemyBeforeAttack'
    | 'onEnemyPass'
    | 'onAllyMove'
    | 'passiveAura'
    | 'condSelfAtk'
    | 'laneEnemyAtkAura'
  >
>;

/** Declarative engine behaviors layered on top of the 590-card catalog. */
const ENGINE_OVERRIDES: Record<string, EngineOverride> = {
  // ---------------- BIRD STARTERS & KEY CARDS ----------------
  egg_bomb: { play: { t: 'damageAny', amount: 2, src: 'Egg bomb' } },
  whip_up: { play: { t: 'damageAny', amount: 1, src: 'Whip up' } },
  mighty_eagle: { play: { t: 'damageAny', amount: 9, src: 'Mighty eagle' } },
  space_terence: { play: { t: 'damageAny', amount: 3, src: 'Space Terence' } },
  rogues: { play: { t: 'damageAny', amount: 1, src: 'Rogues' } },
  spies: { death: { t: 'token', spec: 'bird_2_1', here: true } },
  chuck_bumblebee: { play: { t: 'bonusAttack' } },
  mating_season: { sor: { t: 'eggBonus', n: 1 } },
  nursery: { sor: { t: 'eggBonus', n: 2 } },
  matilda: { sor: { t: 'eggBonus', n: 1 } },
  courtney: { sor: { t: 'eggBonus', n: 2 } },
  allaka_bam: { needs: 'enemyUnit', play: { t: 'allakaBam' } },
  boulder_bros: { play: { t: 'token', spec: 'bird_1_1' } },
  bubbles: { death: { t: 'damageAny', amount: 2, src: 'Bubbles' } },
  santa_terence: { play: { t: 'santa' } },
  silver_windblade: { play: { t: 'windblade' } },
  hatchery: { play: { t: 'draw', n: 3 } },
  flock_power: { play: { t: 'draw', n: 2 } },
  rainbird: { sor: { t: 'rainbird' } },
  charged_chuck: { play: { t: 'chargedChuck' } },
  gary: { play: { t: 'token', spec: 'bird_1_1', count: 2 } },
  energize: { play: { t: 'token', spec: 'bird_2_3' } },
  battle_cry: { passiveAura: { atk: 1 }, play: { t: 'damageBase', to: 'enemy', amount: 3 } },
  quail_gon_jinn: { death: { t: 'damageBase', to: 'enemy', amount: 4 } },
  pet_blue: { death: { t: 'damageBase', to: 'enemy', amount: 3 } },
  red_the_hero: { costPerCreature: true },
  matilda_nautica: { play: { t: 'tmpAtk', n: 1 } },
  space_eagle: { play: { t: 'tmpAtk', n: 2 } },
  leonard: { sor: { t: 'damageAny', amount: 2, src: 'Leonard' } },
  hockey_matilda: { onPlayCardFromHand: { t: 'draw', n: 1 } },
  shroud_of_anger: { play: { t: 'buffAllPigs', atk: 2, hp: 0 } },
  dream_cloud: { play: { t: 'buffAllPigs', atk: 1, hp: 2 } },
  power_potion: { needs: 'ownUnit', play: { t: 'buffPig', atk: 1, hp: 2 } },
  super_seeds: { needs: 'ownUnit', play: { t: 'buffPig', atk: 2, hp: 2 } },
  giant_growth: { needs: 'ownUnit', play: { t: 'buffPig', atk: 3, hp: 5 } },
  slow_mo_chuck: { beforeCombat: { t: 'bonusAttack' } },
  rocket_bird: { play: { t: 'draw', n: 1 }, death: { t: 'draw', n: 1 } },
  arena_terence: { play: { t: 'draw', n: 2, to: 'both' } },

  // ---------------- PIG STARTERS & KEY CARDS ----------------
  dynamite: { play: { t: 'damageAny', amount: 2, src: 'Dynamite' } },
  glass_wood_and_tnt: { play: { t: 'damageAny', amount: 4, src: 'Glass, Wood, & TNT' } },
  stick_pig: { play: { t: 'tmpAtk', n: 2 } },
  turbo_charge: { play: { t: 'turbo' } },
  calvin_swine: { needs: 'ownUnit', play: { t: 'buffPig', atk: 3, hp: 1 } },
  cabbage: { needs: 'ownUnit', play: { t: 'buffPig', atk: 2, hp: 4 } },
  leprechaun_pig: { death: { t: 'draw', n: 1 } },
  desert_pig: { play: { t: 'desert' } },
  wooden_loot_crate: { play: { t: 'lootCrate' } },
  vigorous_training: { play: { t: 'buffAllPigs', atk: 3, hp: 2 } },
  pig_pen: { play: { t: 'token', spec: 'pig_2_2' }, sor: { t: 'token', spec: 'pig_2_2' } },
  summon: { play: { t: 'token', spec: 'pig_2_2' } },
  zombie_pig: { death: { t: 'token', spec: 'pig_2_1', here: true } },
  trojan_egg: { death: { t: 'token', spec: 'pig_2_1', here: true } },
  foreman_pig_lockdown: { sor: { t: 'bonusAttack' } },
  emperor_piglatine: { play: { t: 'bonusAttack' } },
  jetpack_pig: { death: { t: 'damageAny', amount: 4, src: 'Jetpack pig' } },
  ninja_master: { excess: true },
  big_boss: { play: { t: 'allBonus' } },
  herd_mentality: { passiveAura: { atk: 1 } },
  catapult: { sor: { t: 'damageBase', to: 'enemy', amount: 1 } },
  little_turret: { sor: { t: 'damageBase', to: 'enemy', amount: 1 } },
  pyropig: { play: { t: 'damageBase', to: 'enemy', amount: 3 } },
  angry_pig: { death: { t: 'damageBase', to: 'enemy', amount: 2 } },
  porkchop_express: { play: { t: 'draw', n: 1 }, sor: { t: 'draw', n: 1 } },
  treasure_chest: { play: { t: 'draw', n: 2 } },
  call_aid: { play: { t: 'draw', n: 4 } },
  general_grunter: { onPlayCardFromHand: { t: 'tmpAtk', n: 2 } },
  chronicler_pig: { play: { t: 'draw', n: 1 } },
  ceremony_pig: { sor: { t: 'draw', n: 1 } },
  apple_vendor_pig: { play: { t: 'eggBonus', n: 2 } },
  piggy_bank: { death: { t: 'nextRoundEggBonus', n: 2 } },
  zeta: { sor: { t: 'damageAny', amount: 5, src: 'Zeta' } },
  ...ABILITY_OVERRIDES,
};

const builtCards: Record<string, CardDef> = {};

for (const [key, entry] of Object.entries(CARD_CATALOG)) {
  const ov = ENGINE_OVERRIDES[key] ?? {};
  const traits = [...(entry.traits ?? [])];
  if (ov.bubble && !traits.includes('bubble')) traits.push('bubble');
  if (ov.lifesteal && !traits.includes('lifesteal')) traits.push('lifesteal');
  const wardSpec = ov.ward ?? entry.ward;
  if (wardSpec && !traits.includes('ward')) traits.push('ward');
  builtCards[key] = {
    type: entry.type,
    side: entry.side,
    name: entry.name,
    cost: entry.cost,
    rarity: entry.rarity,
    atk: entry.atk,
    hp: entry.hp,
    sigilType: entry.sigilType,
    countdown: entry.countdown,
    charges: entry.charges,
    traits: traits.length ? traits : undefined,
    piercing: traits.includes('piercing') || undefined,
    guard: traits.includes('guard') || undefined,
    repel: traits.includes('repel') || undefined,
    shielded: traits.includes('shielded') || undefined,
    bubble: traits.includes('bubble') || undefined,
    lifesteal: traits.includes('lifesteal') || undefined,
    ward: wardSpec,
    emoji: entry.emoji,
    text: entry.text,
    ...ov,
    expansionYear: getExpansionYear({ ...entry, expansionYear: undefined }, key),
  };
}

// Engine token definitions
const TOKEN_CARDS: Record<string, CardDef> = {
  bird_1_1: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 1, hp: 1, emoji: '🐦', text: '' },
  bird_2_1: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 2, hp: 1, emoji: '🐦', text: '' },
  bird_2_2: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 2, hp: 2, emoji: '🐦', text: '' },
  bird_2_3: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 2, hp: 3, emoji: '🐦', text: '' },
  bird_3_2: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 3, hp: 2, emoji: '🐦', text: '' },
  bird_3_3: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 3, hp: 3, emoji: '🐦', text: '' },
  bird_3_4: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 3, hp: 4, emoji: '🐦', text: '' },
  bird_4_2: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 4, hp: 2, emoji: '🐦', text: '' },
  bird_4_3: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 4, hp: 3, emoji: '🐦', text: '' },
  bird_4_5: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 4, hp: 5, emoji: '🐦', text: '' },
  bird_6_5: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 6, hp: 5, emoji: '🐦', text: '' },
  bird_6_6: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 6, hp: 6, emoji: '🐦', text: '' },
  bird_7_5: { type: 'unit', side: 'B', name: 'Bird token', token: true, cost: 0, atk: 7, hp: 5, emoji: '🐦', text: '' },
  pig_0_1_guard: {
    type: 'unit',
    side: 'P',
    name: 'Pig token',
    token: true,
    cost: 0,
    atk: 0,
    hp: 1,
    traits: ['guard'],
    guard: true,
    emoji: '🐷',
    text: '',
  },
  pig_1_1: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 1, hp: 1, emoji: '🐷', text: '' },
  pig_1_2: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 1, hp: 2, emoji: '🐷', text: '' },
  pig_2_1: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 2, hp: 1, emoji: '🐷', text: '' },
  pig_2_2: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 2, hp: 2, emoji: '🐷', text: '' },
  pig_2_3: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 2, hp: 3, emoji: '🐷', text: '' },
  pig_3_2: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 3, hp: 2, emoji: '🐷', text: '' },
  pig_3_3: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 3, hp: 3, emoji: '🐷', text: '' },
  pig_3_3_pharaoh: {
    type: 'unit',
    side: 'P',
    name: 'Pig token',
    token: true,
    cost: 0,
    atk: 3,
    hp: 3,
    emoji: '🐷',
    text: 'Finale: make a 2|1 pig here.',
    death: { t: 'token', spec: 'pig_2_1', here: true },
  },
  pig_3_4: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 3, hp: 4, emoji: '🐷', text: '' },
  pig_4_3: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 4, hp: 3, emoji: '🐷', text: '' },
  pig_5_5: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 5, hp: 5, emoji: '🐷', text: '' },
  pig_7_5: { type: 'unit', side: 'P', name: 'Pig token', token: true, cost: 0, atk: 7, hp: 5, emoji: '🐷', text: '' },
};

export const COLLECTIBLE_CARD_KEYS: string[] = Object.keys(CARD_CATALOG);

export const CARDS: Record<string, CardDef> = {
  ...builtCards,
  ...TOKEN_CARDS,
};

export function publicCards(): Record<string, PublicCard> {
  const out: Record<string, PublicCard> = {};
  for (const [k, c] of Object.entries(CARDS)) {
    out[k] = {
      name: c.name,
      side: c.side,
      type: c.type,
      cost: c.cost,
      rarity: c.rarity || 'C',
      expansionYear: c.token ? undefined : (c.expansionYear ?? getExpansionYear(c, k)),
      atk: c.atk ?? null,
      hp: c.hp ?? null,
      emoji: c.emoji,
      text: c.text,
      sigilType: c.sigilType ?? (c.type === 'sigil' ? 'countdown' : null),
      countdown: c.countdown ?? null,
      charges: c.charges ?? null,
      traits: c.traits ?? [],
      ward: c.ward ?? null,
      token: !!c.token,
    };
  }
  return out;
}
