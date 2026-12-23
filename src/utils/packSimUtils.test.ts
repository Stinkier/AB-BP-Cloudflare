import test from 'node:test';
import assert from 'node:assert/strict';
import { publicCards } from '../game/cards';
import {
  DIGITAL_BATCH_SIZE,
  DIGITAL_GUARANTEED_ODDS,
  DIGITAL_PITY_THRESHOLD,
  DIGITAL_STANDARD_ODDS,
  PACK_SIM_STORAGE_KEY,
  PHYSICAL_BATCH_SIZE,
  PHYSICAL_GUARANTEED_ODDS,
  PHYSICAL_STANDARD_ODDS,
  buildCollectiblePackPool,
  computeModeOddsSummary,
  computePoolCollectionStats,
  createInitialPackSimStats,
  formatRaritySummary,
  getSlotOdds,
  isDudPack,
  isNextDigitalPackGuaranteed,
  openSimulatedBatch,
  openSimulatedPack,
  resetModeSessionStats,
  rollRarity,
  sanitizePackSimStats,
} from './packSimUtils';

function makeRng(seq: number[]): () => number {
  let i = 0;
  return () => {
    const val = seq[i % seq.length];
    i++;
    return val;
  };
}

test('collectible pool excludes tokens and supports All / Birds Only / Pigs Only filters', () => {
  const cards = publicCards();
  const allPool = buildCollectiblePackPool(cards, 'all');
  const birdsPool = buildCollectiblePackPool(cards, 'B');
  const pigsPool = buildCollectiblePackPool(cards, 'P');

  assert.ok(allPool.C.length > 0 && allPool.R.length > 0 && allPool.L.length > 0);
  assert.equal(birdsPool.C.length + pigsPool.C.length, allPool.C.length);
  assert.equal(birdsPool.R.length + pigsPool.R.length, allPool.R.length);
  assert.equal(birdsPool.L.length + pigsPool.L.length, allPool.L.length);

  for (const key of [...birdsPool.C, ...birdsPool.R, ...birdsPool.L]) {
    assert.equal(cards[key].token, false);
    assert.equal(cards[key].side, 'B');
  }
  for (const key of [...pigsPool.C, ...pigsPool.R, ...pigsPool.L]) {
    assert.equal(cards[key].token, false);
    assert.equal(cards[key].side, 'P');
  }
});

test('slot odds match exact Digital and Physical specs and expected math is exact', () => {
  assert.deepEqual(getSlotOdds('digital', 0), DIGITAL_STANDARD_ODDS);
  assert.deepEqual(getSlotOdds('digital', 4), DIGITAL_STANDARD_ODDS);
  assert.deepEqual(getSlotOdds('digital', 5), DIGITAL_GUARANTEED_ODDS);

  assert.deepEqual(getSlotOdds('physical', 0), PHYSICAL_STANDARD_ODDS);
  assert.deepEqual(getSlotOdds('physical', 9), PHYSICAL_STANDARD_ODDS);
  assert.deepEqual(getSlotOdds('physical', 10), PHYSICAL_GUARANTEED_ODDS);
  assert.deepEqual(getSlotOdds('physical', 11), PHYSICAL_GUARANTEED_ODDS);

  const dSum = computeModeOddsSummary('digital');
  assert.ok(Math.abs(dSum.expectedCommon - 5 * 0.875) < 1e-9);
  assert.ok(Math.abs(dSum.expectedRare - (5 * 0.115 + 0.875)) < 1e-9);
  assert.ok(Math.abs(dSum.expectedLegendary - (5 * 0.01 + 0.125)) < 1e-9);
  assert.ok(Math.abs(dSum.dudProbability - Math.pow(0.875, 5) * 0.875) < 1e-9);

  const pSum = computeModeOddsSummary('physical');
  assert.ok(Math.abs(pSum.expectedCommon - 10 * 0.892) < 1e-9);
  assert.ok(Math.abs(pSum.expectedRare - (10 * 0.1 + 2 * 0.95)) < 1e-9);
  assert.ok(Math.abs(pSum.expectedLegendary - (10 * 0.008 + 2 * 0.05)) < 1e-9);
  assert.ok(Math.abs(pSum.dudProbability - Math.pow(0.892, 10) * Math.pow(0.95, 2)) < 1e-9);
});

test('rollRarity hits exact probability boundaries', () => {
  assert.equal(rollRarity(DIGITAL_STANDARD_ODDS, () => 0.0), 'C');
  assert.equal(rollRarity(DIGITAL_STANDARD_ODDS, () => 0.8749), 'C');
  assert.equal(rollRarity(DIGITAL_STANDARD_ODDS, () => 0.875), 'R');
  assert.equal(rollRarity(DIGITAL_STANDARD_ODDS, () => 0.9899), 'R');
  assert.equal(rollRarity(DIGITAL_STANDARD_ODDS, () => 0.99), 'L');

  assert.equal(rollRarity(DIGITAL_GUARANTEED_ODDS, () => 0.0), 'R');
  assert.equal(rollRarity(DIGITAL_GUARANTEED_ODDS, () => 0.8749), 'R');
  assert.equal(rollRarity(DIGITAL_GUARANTEED_ODDS, () => 0.875), 'L');

  assert.equal(rollRarity(PHYSICAL_STANDARD_ODDS, () => 0.8919), 'C');
  assert.equal(rollRarity(PHYSICAL_STANDARD_ODDS, () => 0.892), 'R');
  assert.equal(rollRarity(PHYSICAL_STANDARD_ODDS, () => 0.9919), 'R');
  assert.equal(rollRarity(PHYSICAL_STANDARD_ODDS, () => 0.992), 'L');

  assert.equal(rollRarity(PHYSICAL_GUARANTEED_ODDS, () => 0.9499), 'R');
  assert.equal(rollRarity(PHYSICAL_GUARANTEED_ODDS, () => 0.95), 'L');
});

test('reveal order follows exact first-to-last pack slot order with guaranteed Rare+ slots last', () => {
  const cards = publicCards();
  const pool = buildCollectiblePackPool(cards, 'B');
  // Slots 0..4: L, R, C, L, C; slot 5 (guaranteed Rare+): R
  const rng = makeRng([0.995, 0.9, 0.1, 0.995, 0.2, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]);
  const { result } = openSimulatedPack('digital', createInitialPackSimStats(), {
    cardsMap: cards,
    pool,
    poolFilter: 'B',
    rng,
    now: 1234,
  });

  assert.equal(result.cards.length, 6);
  assert.equal(result.poolFilter, 'B');
  assert.equal(new Set(result.cards.map((c) => c.key)).size, 6);
  assert.ok(result.cards.every((c) => c.card.side === 'B'));

  // Exact rolled slot order preserved: L, R, C, L, C, R
  assert.deepEqual(
    result.cards.map((c) => c.slotIndex),
    [0, 1, 2, 3, 4, 5]
  );
  assert.deepEqual(
    result.cards.map((c) => c.rarity),
    ['L', 'R', 'C', 'L', 'C', 'R']
  );
  assert.deepEqual(
    result.cards.map((c) => c.guaranteedRarePlus),
    [false, false, false, false, false, true]
  );
  assert.equal(result.counts.C, 2);
  assert.equal(result.counts.R, 2);
  assert.equal(result.counts.L, 2);
});

test('dud pack detection matches exact min rolls for Digital and Physical', () => {
  assert.equal(isDudPack('digital', { C: 5, R: 1, L: 0 }), true);
  assert.equal(isDudPack('digital', { C: 4, R: 2, L: 0 }), false);
  assert.equal(isDudPack('digital', { C: 5, R: 0, L: 1 }), false);
  assert.equal(isDudPack('physical', { C: 10, R: 2, L: 0 }), true);
  assert.equal(isDudPack('physical', { C: 9, R: 3, L: 0 }), false);
  assert.equal(isDudPack('physical', { C: 10, R: 1, L: 1 }), false);
});

test('Digital 12-pack pity increments on misses, guarantees Legendary on 12th pack, and resets', () => {
  const cards = publicCards();
  const pool = buildCollectiblePackPool(cards);
  const alwaysLow = () => 0.05;

  let stats = createInitialPackSimStats();
  for (let i = 0; i < DIGITAL_PITY_THRESHOLD - 1; i++) {
    const out = openSimulatedPack('digital', stats, { cardsMap: cards, pool, rng: alwaysLow, now: i });
    assert.equal(out.result.counts.L, 0);
    assert.equal(out.result.isDud, true);
    assert.equal(out.result.pityTriggered, false);
    assert.equal(out.nextStats.digitalPityCount, i + 1);
    stats = out.nextStats;
  }

  assert.equal(stats.digitalPityCount, 11);
  assert.equal(stats.digital.dudPacks, 11);
  assert.equal(isNextDigitalPackGuaranteed(stats), true);

  const twelfth = openSimulatedPack('digital', stats, { cardsMap: cards, pool, rng: alwaysLow, now: 12 });
  assert.equal(twelfth.result.counts.L, 1);
  assert.equal(twelfth.result.pityTriggered, true);
  assert.equal(twelfth.result.isDud, false);
  assert.equal(twelfth.result.cards[5].rarity, 'L');
  assert.equal(twelfth.result.cards[5].upgradedByPity, true);
  assert.equal(twelfth.nextStats.digitalPityCount, 0);
  assert.equal(twelfth.nextStats.digital.packsWithLegendary, 1);
  assert.equal(twelfth.nextStats.digital.dudPacks, 11);
  assert.equal(isNextDigitalPackGuaranteed(twelfth.nextStats), false);
});

test('batch opening updates pity pack-by-pack for Digital 5-pack and isolates Physical 24-pack box', () => {
  const cards = publicCards();
  const pool = buildCollectiblePackPool(cards);
  const alwaysLow = () => 0.05;

  // Digital 5-pack batch starting at pity 9 -> hits pity on 3rd pack of batch (index 2), ends at pity 2
  const startStats = { ...createInitialPackSimStats(), digitalPityCount: 9 };
  const dBatch = openSimulatedBatch('digital', DIGITAL_BATCH_SIZE, startStats, {
    cardsMap: cards,
    pool,
    rng: alwaysLow,
    now: 500,
  });
  assert.equal(dBatch.result.packCount, 5);
  assert.equal(dBatch.result.allCards.length, 30);
  assert.equal(dBatch.result.pityTriggers, 1);
  assert.equal(dBatch.result.packsWithLegendary, 1);
  assert.equal(dBatch.result.dudPacks, 4);
  assert.equal(dBatch.result.pityAfter, 2);
  assert.equal(dBatch.nextStats.digitalPityCount, 2);
  assert.equal(dBatch.nextStats.digital.packsOpened, 5);

  // Physical 24-pack box leaves Digital pity untouched at 2
  const pBatch = openSimulatedBatch('physical', PHYSICAL_BATCH_SIZE, dBatch.nextStats, {
    cardsMap: cards,
    pool,
    rng: () => 0.05,
    now: 600,
  });
  assert.equal(pBatch.result.packCount, 24);
  assert.equal(pBatch.result.allCards.length, 288);
  assert.equal(pBatch.result.pityTriggers, 0);
  assert.equal(pBatch.result.dudPacks, 24);
  assert.equal(pBatch.nextStats.digitalPityCount, 2);
  assert.equal(pBatch.nextStats.physical.packsOpened, 24);
  assert.equal(pBatch.nextStats.physical.dudPacks, 24);
  assert.equal(pBatch.nextStats.digital.packsOpened, 5);
});

test('pool collection stats compute unique cards and excess copies beyond 3x', () => {
  const cards = publicCards();
  const birdsPool = buildCollectiblePackPool(cards, 'B');
  const pigsPool = buildCollectiblePackPool(cards, 'P');
  const sampleBird1 = birdsPool.C[0];
  const sampleBird2 = birdsPool.R[0];
  const samplePig = pigsPool.C[0];

  const modeStats = {
    packsOpened: 2,
    commons: 10,
    rares: 2,
    legendaries: 0,
    packsWithLegendary: 0,
    dudPacks: 2,
    cardCounts: {
      [sampleBird1]: 5, // 2 excess beyond 3x
      [sampleBird2]: 3, // 0 excess
      [samplePig]: 7, // 4 excess (excluded from Birds Only)
    },
  };

  const bStats = computePoolCollectionStats(modeStats, birdsPool);
  assert.equal(bStats.uniqueCollected, 2);
  assert.equal(bStats.poolTotal, birdsPool.C.length + birdsPool.R.length + birdsPool.L.length);
  assert.equal(bStats.excessCopies, 2);
});

test('resetModeSessionStats resets only selected mode and sanitization handles legacy payloads', () => {
  assert.equal(PACK_SIM_STORAGE_KEY, 'abbp_pack_sim_v1');
  const legacy = sanitizePackSimStats({
    digitalPityCount: 999,
    digitalPacksOpened: 4,
    physicalPacksOpened: 2,
  });
  assert.equal(legacy.digitalPityCount, 11);
  assert.equal(legacy.digital.packsOpened, 4);
  assert.equal(legacy.physical.packsOpened, 2);

  const afterResetDigital = resetModeSessionStats(legacy, 'digital');
  assert.equal(afterResetDigital.digitalPityCount, 0);
  assert.equal(afterResetDigital.digital.packsOpened, 0);
  assert.equal(afterResetDigital.physical.packsOpened, 2);

  assert.equal(formatRaritySummary({ C: 4, R: 1, L: 1 }), '4 Common · 1 Rare · 1 Legendary');
});
