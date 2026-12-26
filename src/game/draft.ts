import { type PublicCard, type Rarity, type Side } from './cards';
import {
  V4_PREVIEW_NEW_CARDS,
  V4_PREVIEW_OVERRIDES,
  getActiveCatalog,
  getActiveCollectibleCardKeys,
  isCardRemovedInPreview,
  type CardDefinition,
  type V4CardOverride,
} from '../data/v4PreviewOverrides';

export type DraftTargetWins = 2 | 3 | 4 | 5;

export const DRAFT_TARGET_WINS_OPTIONS: readonly DraftTargetWins[] = [2, 3, 4, 5];

export function parseDraftTargetWins(v: unknown, fallback: DraftTargetWins = 3): DraftTargetWins {
  const n = Number(v);
  if (n === 2 || n === 3 || n === 4 || n === 5) return n;
  return fallback;
}

export interface DraftPackage {
  id: string;
  side: Side;
  name: string;
  cards: [string, string, string, string, string]; // 1L, 1R, 3C
}

export const DRAFT_BANLIST: Record<Side, readonly string[]> = {
  B: ['the_cellar_of_dynamite', 'speed_dating', 'portal_network', 'tatooine'],
  P: ['octopus_pig', 'the_pork_star', 'pirate'],
};

export const DRAFT_BANLIST_SET: ReadonlySet<string> = new Set([
  ...DRAFT_BANLIST.B,
  ...DRAFT_BANLIST.P,
]);

export const DRAFT_PACKAGES: Record<Side, readonly DraftPackage[]> = {
  B: [
    {
      id: 'B_aggro',
      side: 'B',
      name: 'Aggro',
      cards: ['the_eggspark', 'shroud_of_anger', 'santa_terence', 'boulder_bros', 'jewel'],
    },
    {
      id: 'B_midrange',
      side: 'B',
      name: 'Midrange',
      cards: ['red_the_hero', 'golden_chili', 'pink_potion', 'sleepwalking_bomb', 'red_optimus_prime'],
    },
    {
      id: 'B_control',
      side: 'B',
      name: 'Control',
      cards: ['mighty_dragon', 'golden_duck', 'hot_chili', 'princess', 'mirror_image'],
    },
    {
      id: 'B_trades',
      side: 'B',
      name: 'Trades',
      cards: ['terence_as_heatwave', 'rainbird', 'samurai', 'beatrice', 'duel_of_honor'],
    },
    {
      id: 'B_mighty_eagle',
      side: 'B',
      name: 'Mighty Eagle',
      cards: ['mighty_eagle', 'knight', 'flood_of_hatchlings', 'mighty_eagles_mountain', 'mighty_eagles_sword'],
    },
    {
      id: 'B_enrage',
      side: 'B',
      name: 'Enrage',
      cards: ['master_yoda', 'luiz', 'hatchling_red', 'flower_sprouts', 'the_mighty_eagle_song'],
    },
    {
      id: 'B_finale',
      side: 'B',
      name: 'Finale',
      cards: ['captn', 'hatchling_silver', 'dagobah', 'jar_jar_wings', 'gardening_terence'],
    },
    {
      id: 'B_stun',
      side: 'B',
      name: 'Stun',
      cards: ['dogzilla', 'frost_savage', 'bard', 'hard_blow', 'ice_bird'],
    },
    {
      id: 'B_swarm',
      side: 'B',
      name: 'Swarm',
      cards: ['chain_reaction', 'kit_fisto', 'skateboard_blues', 'redkin_skywalker', 'whip_up'],
    },
    {
      id: 'B_ramp',
      side: 'B',
      name: 'Ramp',
      cards: ['golden_egg', 'courtney', 'wizard', 'druid', 'matilda'],
    },
  ],
  P: [
    {
      id: 'P_aggro',
      side: 'P',
      name: 'Aggro',
      cards: ['apple_vendor_pig', 'vigorous_training', 'tiny_snow_pig', 'gale', 'minion_pig'],
    },
    {
      id: 'P_midrange',
      side: 'P',
      name: 'Midrange',
      cards: ['chemist_pig', 'happy_birthday', 'pig_pen', 'knight_pig', 'pigtrooper'],
    },
    {
      id: 'P_control',
      side: 'P',
      name: 'Control',
      cards: ['professor_pig', 'mass_explosion', 'bird_flu', 'forest_pigmies', 'eagle_dectector'],
    },
    {
      id: 'P_zombie',
      side: 'P',
      name: 'Zombie',
      cards: ['necromancer', 'graveyard', 'pharaoh_pig', 'ships_kobald', 'zombie_pig'],
    },
    {
      id: 'P_pillage',
      side: 'P',
      name: 'Pillage',
      cards: ['tie_fighter', 'cross_portal', 'plunger_bow', 'tie_fighter_pilot', 'shark_pigs'],
    },
    {
      id: 'P_tricks',
      side: 'P',
      name: 'Tricks',
      cards: ['dynamite_pig', 'righty', 'jester_pig', 'chef_pig', 'dynamite'],
    },
    {
      id: 'P_copies',
      side: 'P',
      name: 'Copies',
      cards: ['copypig', 'painter_pig', 'blue_potion', 'dancing_pigs', 'leprechaun_pig'],
    },
    {
      id: 'P_hand',
      side: 'P',
      name: 'Hand',
      cards: ['landfill', 'rogue_leader', 'opera_pig', 'dummy_opera_bird', 'alien_tnt'],
    },
    {
      id: 'P_shrink',
      side: 'P',
      name: 'Shrink',
      cards: ['survival_of_the_fittest', 'overwhelm', 'weaken', 'desert_pig', 'bird_trap'],
    },
    {
      id: 'P_self_damage',
      side: 'P',
      name: 'Self-damage',
      cards: ['lard_vader', 'marine_knight', 'crackdown', 'haunted_claw', 'tnt_rocket'],
    },
  ],
};

// Cards 6–25: 12C + 6R + 2L (+ Starter Package 3C + 1R + 1L = 15C + 7R + 3L = 25 cards)
export const INITIAL_PICK_SCHEDULE: readonly Rarity[] = [
  'C', 'C', 'R', 'C', 'R', 'C', 'L', 'C', 'R', 'C',
  'C', 'R', 'C', 'L', 'C', 'R', 'C', 'R', 'C', 'C',
];

// Between-game Evolution Draft upgrades: 1 Common, 1 Rare, 1 Legendary, then up to 2 optional cuts
export const UPGRADE_PICK_SCHEDULE: readonly Rarity[] = ['C', 'R', 'L'];

export const DRAFT_TIMERS = {
  PACKAGE_MS: 60_000,
  PICK_INITIAL_MS: 30_000,
  PICK_INCREMENT_MS: 12_000,
  PICK_CAP_MS: 30_000,
  CUT_MS: 60_000,
  POST_GAME_MS: 15_000,
  MAX_CUTS: 2,
} as const;

export type PlayerDraftPhase =
  | 'package'
  | 'pick'
  | 'upgrade_pick'
  | 'upgrade_cut'
  | 'ready';

export type DraftRunStage =
  | 'initial_draft'
  | 'playing'
  | 'post_game'
  | 'upgrade'
  | 'series_over';

export interface PlayerDraftState {
  side: Side;
  phase: PlayerDraftPhase;
  packageOptions: string[]; // 3 package IDs
  packageId: string | null;
  packageName: string | null;
  deck: string[]; // singleton card keys
  remainingPool: string[]; // unburned, non-banned pool for this player
  currentOffer: string[]; // up to 3 offered card keys (already burned from remainingPool)
  currentRarity: Rarity | null;
  pickIndex: number; // 0-based index into current schedule (0..19 for initial, 0..2 for upgrade)
  deadlineAt: number | null;
  timerCapMs: number;
  lastAutoPicked: string | null;
}

export interface DraftRunState {
  targetWins: DraftTargetWins;
  stage: DraftRunStage;
  gameNumber: number; // 1-based match index
  upgradeRound: number; // 0 during initial draft, 1 before game 2, etc.
  seriesScore: Record<Side, number>;
  seriesWinner: Side | null;
  forfeitBy: Side | null;
  lastGameWinner: Side | 'draw' | null;
  nextGameReady: Record<Side, boolean>;
  postGameDeadlineAt: number | null;
  autoContinuePostGame: boolean;
  musicSeed: number;
  noTimer: boolean;
  timeScale: number;
  isV4Preview?: boolean;
  players: Record<Side, PlayerDraftState>;
}

export interface DraftPlayerView {
  targetWins: DraftTargetWins;
  stage: DraftRunStage;
  gameNumber: number;
  upgradeRound: number;
  seriesScore: Record<Side, number>;
  seriesWinner: Side | null;
  forfeitBy: Side | null;
  lastGameWinner: Side | 'draw' | null;
  nextGameReady: { me: boolean; opp: boolean };
  postGameDeadlineAt: number | null;
  musicSeed: number;
  noTimer: boolean;
  isV4Preview?: boolean;
  me: {
    side: Side;
    phase: PlayerDraftPhase;
    packageOptions: DraftPackage[];
    packageId: string | null;
    packageName: string | null;
    deck: string[];
    currentOffer: string[];
    currentRarity: Rarity | null;
    nextRarity: Rarity | 'cut' | null;
    pickNumber: number; // 1-based display (1..20 or 1..3)
    pickTotal: number; // 20 or 3
    deadlineAt: number | null;
    timerCapMs: number;
    maxCuts: number;
    lastAutoPicked: string | null;
  };
  opponent: {
    side: Side;
    phase: PlayerDraftPhase;
    statusText: string;
    shortStatus: string;
    ready: boolean;
  };
}

function shuffleCopy<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function getSideDraftPool(
  side: Side,
  isV4Preview = false,
  overridesMap: Record<string, V4CardOverride> = V4_PREVIEW_OVERRIDES,
  newCardsMap: Record<string, CardDefinition> = V4_PREVIEW_NEW_CARDS
): string[] {
  const catalog = getActiveCatalog(isV4Preview, overridesMap, newCardsMap);
  const keys = getActiveCollectibleCardKeys(isV4Preview, overridesMap, newCardsMap);
  return keys.filter(
    (k) =>
      catalog[k]?.side === side &&
      !catalog[k]?.token &&
      !DRAFT_BANLIST_SET.has(k) &&
      !isCardRemovedInPreview(k, isV4Preview, overridesMap)
  );
}

export function getPackageById(side: Side, id: string): DraftPackage | undefined {
  return DRAFT_PACKAGES[side].find((p) => p.id === id);
}

/**
 * Generates a 3-card pack of the requested rarity from `remainingPool` respecting:
 * 1. All 3 cards match `rarity` and are distinct unburned cards.
 * 2. At least 1 card is a unit (`type === 'unit'`).
 * 3. At most 1 card costs 6 or more (`cost >= 6`).
 *    (Not mutually exclusive: a 6+ cost unit satisfies BOTH constraints.)
 * 4. Fallback: if impossible, relax the 6+ cost cap first, then relax the unit requirement.
 */
export function generatePack(
  remainingPool: readonly string[],
  rarity: Rarity,
  rng: () => number = Math.random,
  isV4Preview = false
): { offer: string[]; nextPool: string[] } {
  const catalog = getActiveCatalog(isV4Preview);
  const sameRarity = shuffleCopy(
    remainingPool.filter(
      (k) => catalog[k]?.rarity === rarity && !isCardRemovedInPreview(k, isV4Preview)
    ),
    rng
  );

  let chosen: string[] | null = null;

  const isUnit = (k: string) => catalog[k]?.type === 'unit';
  const isHigh = (k: string) => (catalog[k]?.cost ?? 0) >= 6;

  const findCombo = (requireUnit: boolean, capHigh: boolean): string[] | null => {
    const n = sameRarity.length;
    if (n < 3) return null;
    // Fast random-order scan over buckets so every valid card has fair exposure
    const lowUnits = sameRarity.filter((k) => isUnit(k) && !isHigh(k));
    const highUnits = sameRarity.filter((k) => isUnit(k) && isHigh(k));
    const lowNon = sameRarity.filter((k) => !isUnit(k) && !isHigh(k));
    const highNon = sameRarity.filter((k) => !isUnit(k) && isHigh(k));

    if (!requireUnit && !capHigh) {
      return sameRarity.slice(0, 3);
    }

    if (requireUnit && !capHigh) {
      const units = shuffleCopy([...lowUnits, ...highUnits], rng);
      if (units.length === 0) return null;
      const firstUnit = units[0];
      const others = sameRarity.filter((k) => k !== firstUnit);
      if (others.length < 2) return null;
      return shuffleCopy([firstUnit, others[0], others[1]], rng);
    }

    if (requireUnit && capHigh) {
      // Valid templates with >= 1 unit and <= 1 high-cost card:
      // Enumerate valid combinations via shuffled candidates (quick bounded search;
      // falls back to explicit bucket construction if random tries miss).
      const validPick = (a: string, b: string, c: string) => {
        const unitCnt = (isUnit(a) ? 1 : 0) + (isUnit(b) ? 1 : 0) + (isUnit(c) ? 1 : 0);
        const highCnt = (isHigh(a) ? 1 : 0) + (isHigh(b) ? 1 : 0) + (isHigh(c) ? 1 : 0);
        return unitCnt >= 1 && highCnt <= 1;
      };

      // Try 48 random draws from shuffled sameRarity first for natural distribution
      for (let attempt = 0; attempt < 48; attempt++) {
        const i = Math.floor(rng() * n);
        let j = Math.floor(rng() * (n - 1));
        if (j >= i) j++;
        let kIdx = Math.floor(rng() * (n - 2));
        const lo = Math.min(i, j);
        const hi = Math.max(i, j);
        if (kIdx >= lo) kIdx++;
        if (kIdx >= hi) kIdx++;
        const a = sameRarity[i];
        const b = sameRarity[j];
        const c = sameRarity[kIdx];
        if (validPick(a, b, c)) return [a, b, c];
      }

      // Deterministic constructive fallback across bucket templates
      const lowAll = shuffleCopy([...lowUnits, ...lowNon], rng);
      // Case A: 1 high unit + 2 low cards (any type)
      if (highUnits.length >= 1 && lowAll.length >= 2) {
        return shuffleCopy([highUnits[0], lowAll[0], lowAll[1]], rng);
      }
      // Case B: 1 low unit + 2 other low cards
      if (lowUnits.length >= 1 && lowAll.length >= 3) {
        const u = lowUnits[0];
        const rest = lowAll.filter((k) => k !== u);
        return shuffleCopy([u, rest[0], rest[1]], rng);
      }
      // Case C: 1 low unit + 1 low card + 1 high non-unit
      if (lowUnits.length >= 1 && lowAll.length >= 2 && highNon.length >= 1) {
        const u = lowUnits[0];
        const otherLow = lowAll.find((k) => k !== u)!;
        return shuffleCopy([u, otherLow, highNon[0]], rng);
      }
      return null;
    }

    return null;
  };

  // Strict -> relax 6+ cap first -> relax unit requirement -> whatever remains
  chosen =
    findCombo(true, true) ||
    findCombo(true, false) ||
    findCombo(false, false) ||
    (sameRarity.length > 0 ? sameRarity.slice(0, Math.min(3, sameRarity.length)) : null);

  if (!chosen || chosen.length === 0) {
    const safeRemaining = remainingPool.filter((k) => !isCardRemovedInPreview(k, isV4Preview));
    const anyLeft = shuffleCopy(safeRemaining, rng).slice(0, Math.min(3, safeRemaining.length));
    chosen = anyLeft;
  }

  const burned = new Set(chosen);
  const nextPool = remainingPool.filter((k) => !burned.has(k));
  return { offer: chosen, nextPool };
}

function scaledMs(ms: number, timeScale: number): number {
  return Math.max(200, Math.round(ms * (timeScale > 0 ? timeScale : 1)));
}

function createInitialPlayerState(
  side: Side,
  now: number,
  noTimer: boolean,
  timeScale: number,
  rng: () => number,
  isV4Preview = false
): PlayerDraftState {
  const pkgChoices = shuffleCopy(DRAFT_PACKAGES[side], rng)
    .slice(0, 3)
    .map((p) => p.id);
  const pkgCap = scaledMs(DRAFT_TIMERS.PACKAGE_MS, timeScale);
  return {
    side,
    phase: 'package',
    packageOptions: pkgChoices,
    packageId: null,
    packageName: null,
    deck: [],
    remainingPool: getSideDraftPool(side, isV4Preview),
    currentOffer: [],
    currentRarity: null,
    pickIndex: 0,
    deadlineAt: noTimer ? null : now + pkgCap,
    timerCapMs: pkgCap,
    lastAutoPicked: null,
  };
}

export function newDraftRun(opts: {
  targetWins: DraftTargetWins;
  now?: number;
  noTimer?: boolean;
  autoContinuePostGame?: boolean;
  musicSeed?: number;
  timeScale?: number;
  rng?: () => number;
  isV4Preview?: boolean;
}): DraftRunState {
  const now = opts.now ?? Date.now();
  const noTimer = !!opts.noTimer;
  const autoContinuePostGame = opts.autoContinuePostGame ?? !noTimer;
  const timeScale = opts.timeScale ?? 1;
  const rng = opts.rng ?? Math.random;
  const isV4Preview = Boolean(opts.isV4Preview);
  const musicSeed = (opts.musicSeed ?? Math.floor(rng() * 2 ** 32)) >>> 0;

  return {
    targetWins: opts.targetWins,
    stage: 'initial_draft',
    gameNumber: 1,
    upgradeRound: 0,
    seriesScore: { B: 0, P: 0 },
    seriesWinner: null,
    forfeitBy: null,
    lastGameWinner: null,
    nextGameReady: { B: false, P: false },
    postGameDeadlineAt: null,
    autoContinuePostGame,
    musicSeed,
    noTimer,
    timeScale,
    isV4Preview,
    players: {
      B: createInitialPlayerState('B', now, noTimer, timeScale, rng, isV4Preview),
      P: createInitialPlayerState('P', now, noTimer, timeScale, rng, isV4Preview),
    },
  };
}

function dealNextOffer(
  p: PlayerDraftState,
  schedule: readonly Rarity[],
  rng: () => number,
  isV4Preview = false
) {
  const rarity = schedule[p.pickIndex];
  const { offer, nextPool } = generatePack(p.remainingPool, rarity, rng, isV4Preview);
  p.remainingPool = nextPool;
  p.currentOffer = offer;
  p.currentRarity = rarity;
}

export function pickDraftPackage(
  run: DraftRunState,
  side: Side,
  packageId: string,
  now = Date.now(),
  rng: () => number = Math.random,
  auto = false
): { ok: boolean; error?: string } {
  if (run.stage !== 'initial_draft') return { ok: false, error: 'Not in starter package phase.' };
  const p = run.players[side];
  if (p.phase !== 'package') return { ok: false, error: 'Starter package already chosen.' };
  if (!p.packageOptions.includes(packageId)) return { ok: false, error: 'Invalid starter package.' };
  const pkg = getPackageById(side, packageId);
  if (!pkg) return { ok: false, error: 'Unknown starter package.' };

  p.packageId = pkg.id;
  p.packageName = pkg.name;
  p.deck = [...pkg.cards];
  const pkgSet = new Set(pkg.cards);
  p.remainingPool = p.remainingPool.filter((k) => !pkgSet.has(k));
  p.phase = 'pick';
  p.pickIndex = 0;
  p.lastAutoPicked = auto ? pkg.name : null;

  dealNextOffer(p, INITIAL_PICK_SCHEDULE, rng, Boolean(run.isV4Preview));

  const pickCap = scaledMs(DRAFT_TIMERS.PICK_INITIAL_MS, run.timeScale);
  p.timerCapMs = pickCap;
  p.deadlineAt = run.noTimer ? null : now + pickCap;
  return { ok: true };
}

export function pickDraftCard(
  run: DraftRunState,
  side: Side,
  cardKey: string,
  now = Date.now(),
  rng: () => number = Math.random,
  auto = false
): { ok: boolean; error?: string; bothReady?: boolean } {
  const p = run.players[side];
  const isInitial = run.stage === 'initial_draft' && p.phase === 'pick';
  const isUpgrade = run.stage === 'upgrade' && p.phase === 'upgrade_pick';
  if (!isInitial && !isUpgrade) return { ok: false, error: 'Not currently picking a card.' };
  if (!p.currentOffer.includes(cardKey)) return { ok: false, error: 'Card is not in the current offer.' };

  p.deck.push(cardKey);
  p.lastAutoPicked = auto ? cardKey : null;
  p.pickIndex += 1;

  const schedule = isInitial ? INITIAL_PICK_SCHEDULE : UPGRADE_PICK_SCHEDULE;
  if (p.pickIndex < schedule.length) {
    dealNextOffer(p, schedule, rng, Boolean(run.isV4Preview));
    if (!run.noTimer) {
      const rem = p.deadlineAt != null ? Math.max(0, p.deadlineAt - now) : 0;
      const inc = scaledMs(DRAFT_TIMERS.PICK_INCREMENT_MS, run.timeScale);
      const cap = scaledMs(DRAFT_TIMERS.PICK_CAP_MS, run.timeScale);
      const nextMs = Math.min(cap, rem + inc);
      p.timerCapMs = cap;
      p.deadlineAt = now + nextMs;
    }
    return { ok: true, bothReady: false };
  }

  // Finished the pick schedule for this phase
  p.currentOffer = [];
  p.currentRarity = null;

  if (isInitial) {
    p.phase = 'ready';
    p.deadlineAt = null;
    const bothReady = run.players.B.phase === 'ready' && run.players.P.phase === 'ready';
    return { ok: true, bothReady };
  }

  // Finished 3 upgrade picks -> enter mandatory cut step (cut 2 cards)
  p.phase = 'upgrade_cut';
  const cutCap = scaledMs(DRAFT_TIMERS.CUT_MS, run.timeScale);
  p.timerCapMs = cutCap;
  p.deadlineAt = run.noTimer ? null : now + cutCap;
  return { ok: true, bothReady: false };
}

export function confirmDraftCuts(
  run: DraftRunState,
  side: Side,
  cutKeys: readonly string[],
  auto = false
): { ok: boolean; error?: string; bothReady?: boolean } {
  if (run.stage !== 'upgrade') return { ok: false, error: 'Not in upgrade cut phase.' };
  const p = run.players[side];
  if (p.phase !== 'upgrade_cut') return { ok: false, error: 'Not currently cutting cards.' };

  const requiredCuts = Math.min(DRAFT_TIMERS.MAX_CUTS, Math.max(0, p.deck.length - 1));
  const uniqueCuts = [...new Set(cutKeys)];
  if (uniqueCuts.length !== requiredCuts) {
    return { ok: false, error: `You must cut exactly ${requiredCuts} cards.` };
  }
  const deckSet = new Set(p.deck);
  for (const k of uniqueCuts) {
    if (!deckSet.has(k)) {
      return { ok: false, error: 'Cut card is not in your deck.' };
    }
  }

  const cutSet = new Set(uniqueCuts);
  p.deck = p.deck.filter((k) => !cutSet.has(k));
  p.phase = 'ready';
  p.deadlineAt = null;
  p.lastAutoPicked = auto ? 'cuts_auto' : null;

  const bothReady = run.players.B.phase === 'ready' && run.players.P.phase === 'ready';
  return { ok: true, bothReady };
}

export function markMatchStarted(run: DraftRunState) {
  run.stage = 'playing';
  run.lastGameWinner = null;
  run.nextGameReady = { B: false, P: false };
  run.postGameDeadlineAt = null;
  run.players.B.deadlineAt = null;
  run.players.P.deadlineAt = null;
}

export function recordDraftMatchResult(
  run: DraftRunState,
  winner: Side | 'draw',
  now = Date.now()
): { seriesOver: boolean } {
  if (run.stage !== 'playing') return { seriesOver: run.stage === 'series_over' };
  run.lastGameWinner = winner;
  if (winner === 'B' || winner === 'P') {
    run.seriesScore[winner] += 1;
    if (run.seriesScore[winner] >= run.targetWins) {
      run.seriesWinner = winner;
      run.stage = 'series_over';
      run.nextGameReady = { B: false, P: false };
      run.postGameDeadlineAt = null;
      return { seriesOver: true };
    }
  }
  run.stage = 'post_game';
  run.nextGameReady = { B: false, P: false };
  run.postGameDeadlineAt =
    !run.noTimer && run.autoContinuePostGame
      ? now + scaledMs(DRAFT_TIMERS.POST_GAME_MS, run.timeScale)
      : null;
  return { seriesOver: false };
}

export function beginUpgradePhase(
  run: DraftRunState,
  now = Date.now(),
  rng: () => number = Math.random
): boolean {
  if (run.stage !== 'post_game') return false;
  run.stage = 'upgrade';
  run.gameNumber += 1;
  run.upgradeRound += 1;
  run.nextGameReady = { B: false, P: false };
  run.postGameDeadlineAt = null;
  const pickCap = scaledMs(DRAFT_TIMERS.PICK_INITIAL_MS, run.timeScale);

  for (const s of ['B', 'P'] as Side[]) {
    const p = run.players[s];
    p.phase = 'upgrade_pick';
    p.pickIndex = 0;
    p.lastAutoPicked = null;
    dealNextOffer(p, UPGRADE_PICK_SCHEDULE, rng, Boolean(run.isV4Preview));
    p.timerCapMs = pickCap;
    p.deadlineAt = run.noTimer ? null : now + pickCap;
  }
  return true;
}

export function forfeitDraft(run: DraftRunState, side: Side): void {
  if (run.stage === 'series_over') return;
  const opp: Side = side === 'B' ? 'P' : 'B';
  run.forfeitBy = side;
  run.seriesWinner = opp;
  run.stage = 'series_over';
  run.postGameDeadlineAt = null;
  run.players.B.deadlineAt = null;
  run.players.P.deadlineAt = null;
}

export function tickDraft(
  run: DraftRunState,
  now = Date.now(),
  graceMs = 300,
  rng: () => number = Math.random
): { changed: boolean; bothReady: boolean; enteredUpgrade: boolean } {
  if (run.noTimer) {
    return { changed: false, bothReady: false, enteredUpgrade: false };
  }
  if (run.stage === 'post_game') {
    if (run.postGameDeadlineAt != null && now >= run.postGameDeadlineAt + graceMs) {
      const entered = beginUpgradePhase(run, now, rng);
      if (!entered) {
        run.postGameDeadlineAt = null;
      }
      return { changed: true, bothReady: false, enteredUpgrade: entered };
    }
    return { changed: false, bothReady: false, enteredUpgrade: false };
  }
  if (run.stage !== 'initial_draft' && run.stage !== 'upgrade') {
    return { changed: false, bothReady: false, enteredUpgrade: false };
  }
  let changed = false;
  let guard = 0;
  while (guard++ < 30) {
    let stepped = false;
    for (const s of ['B', 'P'] as Side[]) {
      const p = run.players[s];
      if (p.deadlineAt == null || now < p.deadlineAt + graceMs) continue;
      if (p.phase === 'package' && p.packageOptions.length > 0) {
        const pick = p.packageOptions[Math.floor(rng() * p.packageOptions.length)];
        pickDraftPackage(run, s, pick, p.deadlineAt, rng, true);
        changed = true;
        stepped = true;
      } else if ((p.phase === 'pick' || p.phase === 'upgrade_pick') && p.currentOffer.length > 0) {
        const pick = p.currentOffer[Math.floor(rng() * p.currentOffer.length)];
        pickDraftCard(run, s, pick, p.deadlineAt, rng, true);
        changed = true;
        stepped = true;
      } else if (p.phase === 'upgrade_cut') {
        const requiredCuts = Math.min(DRAFT_TIMERS.MAX_CUTS, Math.max(0, p.deck.length - 1));
        const autoCuts = shuffleCopy(p.deck, rng).slice(0, requiredCuts);
        confirmDraftCuts(run, s, autoCuts, true);
        changed = true;
        stepped = true;
      } else {
        // Safety valve: never leave an expired deadlineAt stranded in the past
        p.deadlineAt = null;
        if (p.phase !== 'ready') p.phase = 'ready';
        changed = true;
        stepped = true;
      }
    }
    if (!stepped) break;
  }
  const bothReady = run.players.B.phase === 'ready' && run.players.P.phase === 'ready';
  return { changed, bothReady, enteredUpgrade: false };
}

export function nextDraftDeadline(run: DraftRunState | null): number | null {
  if (!run || run.noTimer) return null;
  if (run.stage === 'post_game') return run.postGameDeadlineAt;
  if (run.stage !== 'initial_draft' && run.stage !== 'upgrade') return null;
  const times: number[] = [];
  for (const s of ['B', 'P'] as Side[]) {
    const d = run.players[s].deadlineAt;
    if (d != null) times.push(d);
  }
  return times.length > 0 ? Math.min(...times) : null;
}

export function toDeckList(keys: readonly string[]): [string, number][] {
  return keys.map((k) => [k, 1]);
}

function formatOpponentStatus(p: PlayerDraftState): { statusText: string; shortStatus: string } {
  switch (p.phase) {
    case 'package':
      return { statusText: 'Opponent: Picking Package', shortStatus: 'Pkg' };
    case 'pick':
      return {
        statusText: `Opponent: Pick ${Math.min(p.pickIndex + 1, INITIAL_PICK_SCHEDULE.length)}/${INITIAL_PICK_SCHEDULE.length}`,
        shortStatus: `${Math.min(p.pickIndex + 1, INITIAL_PICK_SCHEDULE.length)} of ${INITIAL_PICK_SCHEDULE.length}`,
      };
    case 'upgrade_pick':
      return {
        statusText: `Opponent: Upgrade ${Math.min(p.pickIndex + 1, UPGRADE_PICK_SCHEDULE.length)}/${UPGRADE_PICK_SCHEDULE.length}`,
        shortStatus: `${Math.min(p.pickIndex + 1, UPGRADE_PICK_SCHEDULE.length)} of ${UPGRADE_PICK_SCHEDULE.length}`,
      };
    case 'upgrade_cut':
      return { statusText: 'Opponent: Cutting Cards', shortStatus: 'Cutting' };
    case 'ready':
      return { statusText: 'Opponent: Ready', shortStatus: 'Ready' };
  }
}

export function buildDraftView(run: DraftRunState, side: Side): DraftPlayerView {
  const oppSide: Side = side === 'B' ? 'P' : 'B';
  const me = run.players[side];
  const opp = run.players[oppSide];

  const isUpgrade = me.phase === 'upgrade_pick' || me.phase === 'upgrade_cut' || run.stage === 'upgrade';
  const schedule = isUpgrade ? UPGRADE_PICK_SCHEDULE : INITIAL_PICK_SCHEDULE;
  let nextRarity: Rarity | 'cut' | null = null;
  if (me.phase === 'pick') {
    nextRarity = me.pickIndex + 1 < INITIAL_PICK_SCHEDULE.length ? INITIAL_PICK_SCHEDULE[me.pickIndex + 1] : null;
  } else if (me.phase === 'upgrade_pick') {
    nextRarity =
      me.pickIndex + 1 < UPGRADE_PICK_SCHEDULE.length ? UPGRADE_PICK_SCHEDULE[me.pickIndex + 1] : 'cut';
  }

  const pkgObjects = me.packageOptions
    .map((id) => getPackageById(side, id))
    .filter((x): x is DraftPackage => Boolean(x));

  const oppFmt = formatOpponentStatus(opp);

  return {
    targetWins: run.targetWins,
    stage: run.stage,
    gameNumber: run.gameNumber,
    upgradeRound: run.upgradeRound,
    seriesScore: { ...run.seriesScore },
    isV4Preview: Boolean(run.isV4Preview),
    seriesWinner: run.seriesWinner,
    forfeitBy: run.forfeitBy,
    lastGameWinner: run.lastGameWinner,
    nextGameReady: {
      me: run.nextGameReady[side],
      opp: run.nextGameReady[oppSide],
    },
    postGameDeadlineAt: run.noTimer ? null : run.postGameDeadlineAt,
    musicSeed: run.musicSeed,
    noTimer: run.noTimer,
    me: {
      side,
      phase: me.phase,
      packageOptions: pkgObjects,
      packageId: me.packageId,
      packageName: me.packageName,
      deck: [...me.deck],
      currentOffer: [...me.currentOffer],
      currentRarity: me.currentRarity,
      nextRarity,
      pickNumber: Math.min(me.pickIndex + 1, schedule.length),
      pickTotal: schedule.length,
      deadlineAt: run.noTimer ? null : me.deadlineAt,
      timerCapMs: me.timerCapMs,
      maxCuts: DRAFT_TIMERS.MAX_CUTS,
      lastAutoPicked: me.lastAutoPicked,
    },
    opponent: {
      side: oppSide,
      phase: opp.phase,
      statusText: oppFmt.statusText,
      shortStatus: oppFmt.shortStatus,
      ready: opp.phase === 'ready',
    },
  };
}

// ============================================================================
// Lightweight Bot Drafting & Cutting Heuristic
// ============================================================================

function scoreCardForBot(cardKey: string, currentDeck: readonly string[], isV4Preview = false): number {
  const catalog = getActiveCatalog(isV4Preview);
  const c = catalog[cardKey];
  if (!c) return 0;

  let units = 0;
  let earlyUnits = 0;
  let highCards = 0;
  for (const k of currentDeck) {
    const dc = catalog[k];
    if (!dc) continue;
    if (dc.type === 'unit') {
      units++;
      if (dc.cost <= 3) earlyUnits++;
    }
    if (dc.cost >= 6) highCards++;
  }
  const deckLen = Math.max(1, currentDeck.length);
  const unitRatio = units / deckLen;

  let score = 0;

  // Base power evaluation
  if (c.type === 'unit') {
    const atk = c.atk ?? 0;
    const hp = c.hp ?? 1;
    const statScore = (atk * 1.15 + hp * 0.95) / Math.max(1, c.cost + 0.5);
    score += 4.5 + statScore * 2.2;
    if (c.traits?.length) score += c.traits.length * 0.7;
    if (c.text && c.text.trim().length > 0) score += 0.9;
    // Encourage healthy ~68% unit ratio
    if (unitRatio < 0.68) score += 2.6;
    // Encourage playable early curve (costs 1–3)
    if (c.cost >= 1 && c.cost <= 3 && earlyUnits < 9) score += 2.1;
    if (c.cost === 4 || c.cost === 5) score += 0.6;
  } else if (c.type === 'trick') {
    score += 3.8;
    if (c.cost <= 3) score += 1.2;
    if (unitRatio < 0.58) score -= 1.8;
  } else {
    // Sigil
    score += 3.3;
    if (c.cost <= 3) score += 0.8;
    if (unitRatio < 0.6) score -= 2.0;
  }

  // Rarity slight bonus
  if (c.rarity === 'L') score += 1.4;
  else if (c.rarity === 'R') score += 0.6;

  // Penalize top-heavy 6+ cost bloat
  if (c.cost >= 6) {
    score -= highCards >= 3 ? 3.2 : 0.8;
  }
  if (c.cost >= 8) {
    score -= 1.4;
  }

  return score;
}

export function runBotDraftForSide(
  run: DraftRunState,
  botSide: Side,
  now = Date.now(),
  rng: () => number = Math.random
): boolean {
  const p = run.players[botSide];
  let acted = false;
  let guard = 0;

  while (guard++ < 35) {
    if (run.stage === 'initial_draft' && p.phase === 'package') {
      // Score packages lightly with randomness so bot plays varied archetypes
      let bestId = p.packageOptions[0];
      let bestScore = -Infinity;
      for (const id of p.packageOptions) {
        const pkg = getPackageById(botSide, id);
        if (!pkg) continue;
        const val =
          pkg.cards.reduce((sum, k) => sum + scoreCardForBot(k, [], Boolean(run.isV4Preview)), 0) / pkg.cards.length +
          rng() * 3.5;
        if (val > bestScore) {
          bestScore = val;
          bestId = id;
        }
      }
      pickDraftPackage(run, botSide, bestId, now, rng);
      acted = true;
      continue;
    }

    if (
      (run.stage === 'initial_draft' && p.phase === 'pick') ||
      (run.stage === 'upgrade' && p.phase === 'upgrade_pick')
    ) {
      if (p.currentOffer.length === 0) break;
      let bestKey = p.currentOffer[0];
      let bestScore = -Infinity;
      for (const k of p.currentOffer) {
        const sc = scoreCardForBot(k, p.deck, Boolean(run.isV4Preview)) + rng() * 0.6;
        if (sc > bestScore) {
          bestScore = sc;
          bestKey = k;
        }
      }
      pickDraftCard(run, botSide, bestKey, now, rng);
      acted = true;
      continue;
    }

    if (run.stage === 'upgrade' && p.phase === 'upgrade_cut') {
      // Cut the 2 weakest / most off-curve cards
      const scored = p.deck
        .map((k) => ({
          k,
          sc: scoreCardForBot(k, p.deck.filter((x) => x !== k), Boolean(run.isV4Preview)),
        }))
        .sort((a, b) => a.sc - b.sc);
      const cuts = scored.slice(0, Math.min(DRAFT_TIMERS.MAX_CUTS, scored.length)).map((x) => x.k);
      confirmDraftCuts(run, botSide, cuts);
      acted = true;
      continue;
    }

    break;
  }

  return acted;
}

export function sortDraftDeckKeys(
  keys: readonly string[],
  cardMap: Record<string, PublicCard>
): string[] {
  return [...keys].sort((a, b) => {
    const ca = cardMap[a];
    const cb = cardMap[b];
    return (ca?.cost ?? 0) - (cb?.cost ?? 0) || (ca?.name || a).localeCompare(cb?.name || b);
  });
}
