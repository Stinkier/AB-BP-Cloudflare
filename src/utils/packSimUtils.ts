import { publicCards, type PublicCard, type Rarity, type Side } from '../game/cards';

export type PackMode = 'digital' | 'physical';
export type PoolFilter = 'all' | Side; // 'all' | 'B' (Birds Only) | 'P' (Pigs Only)

export const PACK_SIM_STORAGE_KEY = 'abbp_pack_sim_v1';

// =============================================================================
// EDIT DROP RATES & PITY HERE (decimals summing to 1.00 = 100%)
// Changes here automatically update both pack rolls and the Odds & Info modal.
// =============================================================================
export const DIGITAL_PITY_THRESHOLD = 12; // 11 consecutive misses -> 12th pack guaranteed Legendary
export const DIGITAL_BATCH_SIZE = 5;
export const PHYSICAL_BATCH_SIZE = 24;
export const MAX_COPIES_BEFORE_EXCESS = 3;

export interface SlotOdds {
  common: number;
  rare: number;
  legendary: number;
}

/** Digital 6-Card Pack — Slots 1–5 (5 standard slots) */
export const DIGITAL_STANDARD_ODDS: SlotOdds = {
  common: 0.875,
  rare: 0.115,
  legendary: 0.01,
};

/** Digital 6-Card Pack — Slot 6 (1 guaranteed Rare+ slot) */
export const DIGITAL_GUARANTEED_ODDS: SlotOdds = {
  common: 0,
  rare: 0.875,
  legendary: 0.125,
};

/** Physical 12-Card Pack — Slots 1–10 (10 standard slots) */
export const PHYSICAL_STANDARD_ODDS: SlotOdds = {
  common: 0.892,
  rare: 0.1,
  legendary: 0.008,
};

/** Physical 12-Card Pack — Slots 11–12 (2 guaranteed Rare+ slots) */
export const PHYSICAL_GUARANTEED_ODDS: SlotOdds = {
  common: 0,
  rare: 0.95,
  legendary: 0.05,
};

// =============================================================================

export interface ModeSessionStats {
  packsOpened: number;
  commons: number;
  rares: number;
  legendaries: number;
  packsWithLegendary: number;
  dudPacks: number; // Exact 5C+1R (Digital) or 10C+2R (Physical)
  cardCounts: Record<string, number>; // cardKey -> copies pulled in this simulator mode
}

export interface PackSimStats {
  digitalPityCount: number; // 0..11 consecutive Digital packs without a Legendary
  digital: ModeSessionStats;
  physical: ModeSessionStats;
  // Legacy top-level mirror fields retained for clean backward compatibility
  digitalPacksOpened: number;
  physicalPacksOpened: number;
  totalCardsOpened: number;
  totalLegendaries: number;
}

export interface OpenedCard {
  id: string;
  key: string;
  card: PublicCard;
  slotIndex: number; // Original rolled slot index (0-based)
  rarity: Rarity;
  guaranteedRarePlus: boolean;
  upgradedByPity: boolean;
}

export interface OpenedPackResult {
  mode: PackMode;
  poolFilter: PoolFilter;
  cards: OpenedCard[]; // Reveal order: first-to-last slot order (guaranteed Rare+ slots last)
  counts: {
    C: number;
    R: number;
    L: number;
  };
  pityTriggered: boolean;
  pityBefore: number;
  pityAfter: number;
  isDud: boolean;
  openedAt: number;
}

export interface BatchOpenResult {
  mode: PackMode;
  poolFilter: PoolFilter;
  packCount: number;
  packs: OpenedPackResult[];
  allCards: OpenedCard[]; // Sorted C -> R -> L across the batch, or inspectable by rarity
  legendaries: OpenedCard[];
  counts: {
    C: number;
    R: number;
    L: number;
  };
  packsWithLegendary: number;
  dudPacks: number;
  pityTriggers: number;
  pityBefore: number;
  pityAfter: number;
  openedAt: number;
}

export interface PackPool {
  C: string[];
  R: string[];
  L: string[];
}

export interface ExpectedOddsSummary {
  standardSlots: number;
  guaranteedSlots: number;
  standardOdds: SlotOdds;
  guaranteedOdds: SlotOdds;
  expectedCommon: number;
  expectedRare: number;
  expectedLegendary: number;
  dudProbability: number; // P(exact min roll: 5C+1R or 10C+2R)
  naturalLegendaryPackProb: number; // P(>=1 natural Legendary in a single pack)
}

export interface PoolCollectionStats {
  uniqueCollected: number;
  poolTotal: number;
  excessCopies: number;
}

export const RARITY_SORT_ORDER: Record<Rarity, number> = {
  C: 0,
  R: 1,
  L: 2,
};

export const RARITY_LABELS: Record<Rarity, string> = {
  C: 'Common',
  R: 'Rare',
  L: 'Legendary',
};

export const POOL_FILTER_LABELS: Record<PoolFilter, string> = {
  all: 'All Cards',
  B: 'Birds Only',
  P: 'Pigs Only',
};

export function createInitialModeStats(): ModeSessionStats {
  return {
    packsOpened: 0,
    commons: 0,
    rares: 0,
    legendaries: 0,
    packsWithLegendary: 0,
    dudPacks: 0,
    cardCounts: {},
  };
}

export function createInitialPackSimStats(): PackSimStats {
  return {
    digitalPityCount: 0,
    digital: createInitialModeStats(),
    physical: createInitialModeStats(),
    digitalPacksOpened: 0,
    physicalPacksOpened: 0,
    totalCardsOpened: 0,
    totalLegendaries: 0,
  };
}

function clampNonNegInt(v: unknown, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(max, Math.floor(v)));
}

function sanitizeCardCounts(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const count = clampNonNegInt(val);
    if (count > 0 && key.length > 0 && key.length <= 120) {
      out[key] = count;
    }
  }
  return out;
}

function sanitizeModeStats(raw: unknown, fallbackPacks = 0): ModeSessionStats {
  if (!raw || typeof raw !== 'object') {
    const base = createInitialModeStats();
    base.packsOpened = clampNonNegInt(fallbackPacks);
    return base;
  }
  const obj = raw as Partial<ModeSessionStats>;
  return {
    packsOpened: clampNonNegInt(obj.packsOpened),
    commons: clampNonNegInt(obj.commons),
    rares: clampNonNegInt(obj.rares),
    legendaries: clampNonNegInt(obj.legendaries),
    packsWithLegendary: clampNonNegInt(obj.packsWithLegendary),
    dudPacks: clampNonNegInt(obj.dudPacks),
    cardCounts: sanitizeCardCounts(obj.cardCounts),
  };
}

function syncLegacyMirrors(stats: PackSimStats): PackSimStats {
  const digitalTotal = stats.digital.commons + stats.digital.rares + stats.digital.legendaries;
  const physicalTotal = stats.physical.commons + stats.physical.rares + stats.physical.legendaries;
  return {
    ...stats,
    digitalPacksOpened: stats.digital.packsOpened,
    physicalPacksOpened: stats.physical.packsOpened,
    totalCardsOpened: digitalTotal + physicalTotal,
    totalLegendaries: stats.digital.legendaries + stats.physical.legendaries,
  };
}

export function sanitizePackSimStats(raw: unknown): PackSimStats {
  const base = createInitialPackSimStats();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<PackSimStats>;

  const hasPerMode = Boolean(obj.digital || obj.physical);
  const digital = sanitizeModeStats(obj.digital, hasPerMode ? 0 : obj.digitalPacksOpened ?? 0);
  const physical = sanitizeModeStats(obj.physical, hasPerMode ? 0 : obj.physicalPacksOpened ?? 0);

  return syncLegacyMirrors({
    digitalPityCount: clampNonNegInt(obj.digitalPityCount, DIGITAL_PITY_THRESHOLD - 1),
    digital,
    physical,
    digitalPacksOpened: digital.packsOpened,
    physicalPacksOpened: physical.packsOpened,
    totalCardsOpened: 0,
    totalLegendaries: 0,
  });
}

export function resetModeSessionStats(stats: PackSimStats, mode: PackMode): PackSimStats {
  const next: PackSimStats = {
    ...stats,
    digitalPityCount: mode === 'digital' ? 0 : stats.digitalPityCount,
    digital: mode === 'digital' ? createInitialModeStats() : { ...stats.digital, cardCounts: { ...stats.digital.cardCounts } },
    physical: mode === 'physical' ? createInitialModeStats() : { ...stats.physical, cardCounts: { ...stats.physical.cardCounts } },
  };
  return syncLegacyMirrors(next);
}

export function loadPackSimStats(): PackSimStats {
  if (typeof window === 'undefined') return createInitialPackSimStats();
  try {
    const raw = window.localStorage.getItem(PACK_SIM_STORAGE_KEY);
    if (!raw) return createInitialPackSimStats();
    return sanitizePackSimStats(JSON.parse(raw));
  } catch {
    return createInitialPackSimStats();
  }
}

export function savePackSimStats(stats: PackSimStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PACK_SIM_STORAGE_KEY, JSON.stringify(sanitizePackSimStats(stats)));
  } catch {
    /* ignore storage errors */
  }
}

export function buildCollectiblePackPool(
  cardsMap: Record<string, PublicCard> = publicCards(),
  filter: PoolFilter = 'all'
): PackPool {
  const pool: PackPool = { C: [], R: [], L: [] };
  for (const [key, card] of Object.entries(cardsMap)) {
    if (card.token) continue;
    if (filter !== 'all' && card.side !== filter) continue;
    if (card.rarity === 'L') pool.L.push(key);
    else if (card.rarity === 'R') pool.R.push(key);
    else pool.C.push(key);
  }
  return pool;
}

export function getPoolTotalCount(pool: PackPool): number {
  return pool.C.length + pool.R.length + pool.L.length;
}

export function computePoolCollectionStats(
  modeStats: ModeSessionStats,
  pool: PackPool
): PoolCollectionStats {
  const allowedKeys = new Set<string>([...pool.C, ...pool.R, ...pool.L]);
  let uniqueCollected = 0;
  let excessCopies = 0;

  for (const key of allowedKeys) {
    const count = modeStats.cardCounts[key] ?? 0;
    if (count > 0) uniqueCollected++;
    if (count > MAX_COPIES_BEFORE_EXCESS) {
      excessCopies += count - MAX_COPIES_BEFORE_EXCESS;
    }
  }

  return {
    uniqueCollected,
    poolTotal: allowedKeys.size,
    excessCopies,
  };
}

export function rollRarity(odds: SlotOdds, rng: () => number = Math.random): Rarity {
  const r = rng();
  if (r < odds.common) return 'C';
  if (r < odds.common + odds.rare) return 'R';
  return 'L';
}

export function getPackSize(mode: PackMode): number {
  return mode === 'digital' ? 6 : 12;
}

export function getBatchSize(mode: PackMode): number {
  return mode === 'digital' ? DIGITAL_BATCH_SIZE : PHYSICAL_BATCH_SIZE;
}

export function isGuaranteedRareSlot(mode: PackMode, slotIndex: number): boolean {
  return mode === 'digital' ? slotIndex === 5 : slotIndex >= 10;
}

export function getSlotOdds(mode: PackMode, slotIndex: number): SlotOdds {
  if (mode === 'digital') {
    return isGuaranteedRareSlot(mode, slotIndex) ? DIGITAL_GUARANTEED_ODDS : DIGITAL_STANDARD_ODDS;
  }
  return isGuaranteedRareSlot(mode, slotIndex) ? PHYSICAL_GUARANTEED_ODDS : PHYSICAL_STANDARD_ODDS;
}

export function isDudPack(mode: PackMode, counts: { C: number; R: number; L: number }): boolean {
  if (mode === 'digital') {
    return counts.C === 5 && counts.R === 1 && counts.L === 0;
  }
  return counts.C === 10 && counts.R === 2 && counts.L === 0;
}

export function computeModeOddsSummary(mode: PackMode): ExpectedOddsSummary {
  const standardSlots = mode === 'digital' ? 5 : 10;
  const guaranteedSlots = mode === 'digital' ? 1 : 2;
  const standardOdds = mode === 'digital' ? DIGITAL_STANDARD_ODDS : PHYSICAL_STANDARD_ODDS;
  const guaranteedOdds = mode === 'digital' ? DIGITAL_GUARANTEED_ODDS : PHYSICAL_GUARANTEED_ODDS;

  const expectedCommon = standardSlots * standardOdds.common + guaranteedSlots * guaranteedOdds.common;
  const expectedRare = standardSlots * standardOdds.rare + guaranteedSlots * guaranteedOdds.rare;
  const expectedLegendary =
    standardSlots * standardOdds.legendary + guaranteedSlots * guaranteedOdds.legendary;

  const dudProbability =
    Math.pow(standardOdds.common, standardSlots) * Math.pow(guaranteedOdds.rare, guaranteedSlots);
  const probNoNaturalLeg =
    Math.pow(1 - standardOdds.legendary, standardSlots) *
    Math.pow(1 - guaranteedOdds.legendary, guaranteedSlots);

  return {
    standardSlots,
    guaranteedSlots,
    standardOdds,
    guaranteedOdds,
    expectedCommon,
    expectedRare,
    expectedLegendary,
    dudProbability,
    naturalLegendaryPackProb: 1 - probNoNaturalLeg,
  };
}

function pickCardKeyForRarity(
  rarity: Rarity,
  pool: PackPool,
  usedKeys: Set<string>,
  rng: () => number
): string {
  const candidates = pool[rarity];
  if (candidates.length === 0) {
    throw new Error(`No collectible cards available for rarity ${rarity}`);
  }
  const unused = candidates.filter((k) => !usedKeys.has(k));
  const source = unused.length > 0 ? unused : candidates;
  const idx = Math.min(source.length - 1, Math.floor(rng() * source.length));
  return source[idx];
}

export function openSimulatedPack(
  mode: PackMode,
  currentStats: PackSimStats,
  options?: {
    cardsMap?: Record<string, PublicCard>;
    pool?: PackPool;
    poolFilter?: PoolFilter;
    rng?: () => number;
    now?: number;
    packUid?: string;
  }
): { result: OpenedPackResult; nextStats: PackSimStats } {
  const cardsMap = options?.cardsMap ?? publicCards();
  const poolFilter = options?.poolFilter ?? 'all';
  const pool = options?.pool ?? buildCollectiblePackPool(cardsMap, poolFilter);
  const rng = options?.rng ?? Math.random;
  const now = options?.now ?? Date.now();
  const packUid = options?.packUid ?? String(now);
  const packSize = getPackSize(mode);
  const pityBefore = currentStats.digitalPityCount;

  // 1. Roll rarities for each slot using the exact specified odds
  const rolledRarities: Rarity[] = [];
  for (let i = 0; i < packSize; i++) {
    rolledRarities.push(rollRarity(getSlotOdds(mode, i), rng));
  }

  // 2. Digital-only 12-pack Legendary pity check
  let pityTriggered = false;
  let upgradedSlotIndex = -1;
  if (mode === 'digital' && pityBefore >= DIGITAL_PITY_THRESHOLD - 1) {
    const hasNaturalLegendary = rolledRarities.includes('L');
    if (!hasNaturalLegendary) {
      rolledRarities[5] = 'L';
      pityTriggered = true;
      upgradedSlotIndex = 5;
    }
  }

  // 3. Pick distinct collectible card keys within this pack (no cross-pack duplicate protection)
  const usedKeys = new Set<string>();
  const rolledCards: OpenedCard[] = rolledRarities.map((rarity, slotIndex) => {
    const key = pickCardKeyForRarity(rarity, pool, usedKeys, rng);
    usedKeys.add(key);
    return {
      id: `${packUid}-${slotIndex}-${key}`,
      key,
      card: cardsMap[key],
      slotIndex,
      rarity,
      guaranteedRarePlus: isGuaranteedRareSlot(mode, slotIndex),
      upgradedByPity: slotIndex === upgradedSlotIndex,
    };
  });

  // 4. Reveal in exact first-to-last pack slot order (guaranteed Rare+ slots are last)
  const orderedCards = rolledCards;

  const counts = {
    C: orderedCards.filter((c) => c.rarity === 'C').length,
    R: orderedCards.filter((c) => c.rarity === 'R').length,
    L: orderedCards.filter((c) => c.rarity === 'L').length,
  };
  const dud = isDudPack(mode, counts);

  // 5. Update isolated per-mode simulator stats
  const hasLegendary = counts.L > 0;
  let pityAfter = pityBefore;
  if (mode === 'digital') {
    pityAfter = hasLegendary ? 0 : Math.min(DIGITAL_PITY_THRESHOLD - 1, pityBefore + 1);
  }

  const prevModeStats = currentStats[mode];
  const nextCardCounts = { ...prevModeStats.cardCounts };
  for (const item of orderedCards) {
    nextCardCounts[item.key] = (nextCardCounts[item.key] ?? 0) + 1;
  }

  const nextModeStats: ModeSessionStats = {
    packsOpened: prevModeStats.packsOpened + 1,
    commons: prevModeStats.commons + counts.C,
    rares: prevModeStats.rares + counts.R,
    legendaries: prevModeStats.legendaries + counts.L,
    packsWithLegendary: prevModeStats.packsWithLegendary + (hasLegendary ? 1 : 0),
    dudPacks: prevModeStats.dudPacks + (dud ? 1 : 0),
    cardCounts: nextCardCounts,
  };

  const nextStats = syncLegacyMirrors({
    ...currentStats,
    digitalPityCount: pityAfter,
    digital: mode === 'digital' ? nextModeStats : currentStats.digital,
    physical: mode === 'physical' ? nextModeStats : currentStats.physical,
  });

  return {
    result: {
      mode,
      poolFilter,
      cards: orderedCards,
      counts,
      pityTriggered,
      pityBefore,
      pityAfter,
      isDud: dud,
      openedAt: now,
    },
    nextStats,
  };
}

export function openSimulatedBatch(
  mode: PackMode,
  packCount: number,
  currentStats: PackSimStats,
  options?: {
    cardsMap?: Record<string, PublicCard>;
    pool?: PackPool;
    poolFilter?: PoolFilter;
    rng?: () => number;
    now?: number;
  }
): { result: BatchOpenResult; nextStats: PackSimStats } {
  const cardsMap = options?.cardsMap ?? publicCards();
  const poolFilter = options?.poolFilter ?? 'all';
  const pool = options?.pool ?? buildCollectiblePackPool(cardsMap, poolFilter);
  const rng = options?.rng ?? Math.random;
  const now = options?.now ?? Date.now();
  const pityBefore = currentStats.digitalPityCount;

  let statsCursor = currentStats;
  const packs: OpenedPackResult[] = [];
  const allCommons: OpenedCard[] = [];
  const allRares: OpenedCard[] = [];
  const allLegendaries: OpenedCard[] = [];
  let packsWithLegendary = 0;
  let dudPacks = 0;
  let pityTriggers = 0;

  for (let i = 0; i < packCount; i++) {
    const { result, nextStats } = openSimulatedPack(mode, statsCursor, {
      cardsMap,
      pool,
      poolFilter,
      rng,
      now,
      packUid: `${now}-b${i}`,
    });
    statsCursor = nextStats;
    packs.push(result);
    if (result.counts.L > 0) packsWithLegendary++;
    if (result.isDud) dudPacks++;
    if (result.pityTriggered) pityTriggers++;
    for (const card of result.cards) {
      if (card.rarity === 'L') allLegendaries.push(card);
      else if (card.rarity === 'R') allRares.push(card);
      else allCommons.push(card);
    }
  }

  // Present Legendaries first inside the full batch list for quick scanning
  const allCards = [...allLegendaries, ...allRares, ...allCommons];

  return {
    result: {
      mode,
      poolFilter,
      packCount,
      packs,
      allCards,
      legendaries: allLegendaries,
      counts: {
        C: allCommons.length,
        R: allRares.length,
        L: allLegendaries.length,
      },
      packsWithLegendary,
      dudPacks,
      pityTriggers,
      pityBefore,
      pityAfter: statsCursor.digitalPityCount,
      openedAt: now,
    },
    nextStats: statsCursor,
  };
}

export function formatRaritySummary(counts: { C: number; R: number; L: number }): string {
  const parts: string[] = [];
  if (counts.C > 0) parts.push(`${counts.C} Common`);
  if (counts.R > 0) parts.push(`${counts.R} Rare`);
  if (counts.L > 0) parts.push(`${counts.L} Legendary`);
  return parts.join(' · ');
}

export function formatPercent(value: number, digits = 1): string {
  const pct = value * 100;
  return `${pct.toFixed(digits)}%`;
}

export function isNextDigitalPackGuaranteed(stats: PackSimStats): boolean {
  return stats.digitalPityCount >= DIGITAL_PITY_THRESHOLD - 1;
}

export function getDigitalPityDisplay(stats: PackSimStats): string {
  return `Legendary Pity: ${stats.digitalPityCount} / ${DIGITAL_PITY_THRESHOLD}`;
}
