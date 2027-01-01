import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CARDS, publicCards } from './cards';
import { DECKS } from './decks';
import { getStarterSavedDecks, validateDeckList } from './deckUtils';
import { DRAFT_PACKAGES, generatePack, getSideDraftPool } from './draft';
import { newGame } from './engine';
import {
  V4_PREVIEW_OVERRIDES,
  getActiveCatalog,
  getActiveCollectibleCardKeys,
  getActivePublicCards,
  isCardRemovedInPreview,
} from '../data/v4PreviewOverrides';
import {
  buildCollectiblePackPool,
  createInitialPackSimStats,
  openSimulatedPack,
} from '../utils/packSimUtils';
import {
  getQueuePartitionKey,
  getRoomPreviewMismatchError,
  parseIsV4Preview,
  sameRuleset,
} from '../utils/previewIsolation';
import { createReplayRecorder, finalizeReplay } from '../replay/replayRecorder';
import { decodeReplayPayload, encodeReplayPayload, validateReplayData } from '../replay/replaySerialization';

function makeDeterministicRng(seed = 1337): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Audit 1: V4_PREVIEW_OVERRIDES catalog integrity and untouched Live V3 CARDS', () => {
  const overrideEntries = Object.entries(V4_PREVIEW_OVERRIDES);
  assert.equal(overrideEntries.length, 159, 'expected exactly 159 V4 override entries after Siphon retrofits');

  const liveCatalogSnapshot = structuredClone(CARDS);
  const liveActive = getActiveCatalog(false);
  assert.equal(liveActive, CARDS, 'getActiveCatalog(false) must return untouched CARDS reference');

  for (const [key, override] of overrideEntries) {
    assert.ok(Object.prototype.hasOwnProperty.call(CARDS, key), `unknown override key: ${key}`);
    assert.ok(
      typeof override.diffSummary === 'string' && override.diffSummary.trim().length > 0,
      `missing diffSummary for ${key}`
    );
    assert.equal(override.diffSummary.includes('undefined'), false, `bad diffSummary for ${key}`);
    assert.equal(override.diffSummary.includes('null'), false, `bad diffSummary for ${key}`);
  }

  // Trigger preview catalog build, then assert live V3 CARDS and publicCards() remain 100% unchanged
  const previewCatalog = getActiveCatalog(true);
  assert.ok(Object.keys(previewCatalog).length >= Object.keys(CARDS).length);
  assert.deepEqual(getActiveCatalog(false), liveCatalogSnapshot);
  assert.deepEqual(getActivePublicCards(false), publicCards());
});

test('Audit 2: Very Angry is safely excluded across all V4 pools, packs, drafts, and starter content', () => {
  assert.equal(isCardRemovedInPreview('very_angry', true), true);
  assert.equal(isCardRemovedInPreview('very_angry', false), false);

  // Collection & Deck Builder picker
  assert.equal(getActivePublicCards(true).very_angry, undefined);
  assert.ok(getActivePublicCards(false).very_angry);
  assert.equal(getActiveCollectibleCardKeys(true).includes('very_angry'), false);
  assert.equal(getActiveCollectibleCardKeys(false).includes('very_angry'), true);

  // Starter decks, DECKS presets, and Draft packages never contain very_angry
  for (const starter of getStarterSavedDecks()) {
    assert.equal(
      starter.list.some(([k]) => k === 'very_angry'),
      false,
      `starter deck ${starter.name} must not contain very_angry`
    );
  }
  for (const [deckKey, deck] of Object.entries(DECKS)) {
    assert.equal(
      deck.list.some(([k]) => k === 'very_angry'),
      false,
      `preset deck ${deckKey} must not contain very_angry`
    );
  }
  for (const side of ['B', 'P'] as const) {
    for (const pkg of DRAFT_PACKAGES[side]) {
      assert.equal(
        pkg.cards.includes('very_angry'),
        false,
        `draft package ${pkg.id} (${side}) must not contain very_angry`
      );
    }
  }

  // Deck Builder validation flags very_angry in V4 Preview
  const v4Cards = getActivePublicCards(true);
  const removedSide = CARDS.very_angry.side;
  const starter = getStarterSavedDecks().find((d) => d.side === removedSide)!;
  const listWithVeryAngry = starter.list.map(([k, q], i) =>
    i === 0 ? (['very_angry', 1] as [string, number]) : ([k, q] as [string, number])
  );
  const checkV4 = validateDeckList(removedSide, listWithVeryAngry, v4Cards, 'normal', { isV4Preview: true });
  assert.equal(checkV4.valid, false);
  assert.deepEqual(checkV4.removedCards, ['very_angry']);

  // Pack Simulator pools & opened packs
  for (const filter of ['all', 'B', 'P'] as const) {
    const poolV4 = buildCollectiblePackPool(v4Cards, filter);
    assert.equal(poolV4.C.includes('very_angry'), false);
    assert.equal(poolV4.R.includes('very_angry'), false);
    assert.equal(poolV4.L.includes('very_angry'), false);
  }
  const v3AllPool = buildCollectiblePackPool(getActivePublicCards(false), 'all');
  const v3AllKeys = [...v3AllPool.C, ...v3AllPool.R, ...v3AllPool.L];
  assert.equal(v3AllKeys.includes('very_angry'), true);

  const rng = makeDeterministicRng(42);
  const v4AllPool = buildCollectiblePackPool(v4Cards, 'all');
  let simStats = createInitialPackSimStats();
  for (let i = 0; i < 50; i++) {
    const { result, nextStats } = openSimulatedPack('digital', simStats, {
      cardsMap: v4Cards,
      pool: v4AllPool,
      poolFilter: 'all',
      rng,
    });
    simStats = nextStats;
    assert.equal(result.cards.some((c) => c.key === 'very_angry'), false);
  }

  // Draft pools & empty-rarity fallback safety
  assert.equal(getSideDraftPool('B', true).includes('very_angry'), false);
  assert.equal(getSideDraftPool('P', true).includes('very_angry'), false);
  assert.equal(getSideDraftPool(removedSide, false).includes('very_angry'), true);

  const fallbackOffer = generatePack(['very_angry', 'lily', 'stella'], 'L', rng, true).offer;
  assert.equal(fallbackOffer.includes('very_angry'), false);
});

test('Audit 3: AT-AT rarity/cost/stat override applies in V4 Pack Sim and Draft, stays Rare in Live V3', () => {
  const v3Public = getActivePublicCards(false);
  const v4Public = getActivePublicCards(true);

  assert.equal(v3Public.at_at.rarity, 'R');
  assert.equal(v3Public.at_at.cost, 2);
  assert.equal(v3Public.at_at.atk, 1);
  assert.equal(v3Public.at_at.hp, 3);

  assert.equal(v4Public.at_at.rarity, 'C');
  assert.equal(v4Public.at_at.cost, 3);
  assert.equal(v4Public.at_at.atk, 2);
  assert.equal(v4Public.at_at.hp, 3);

  const packV3 = buildCollectiblePackPool(v3Public, 'P');
  const packV4 = buildCollectiblePackPool(v4Public, 'P');
  assert.equal(packV3.R.includes('at_at'), true);
  assert.equal(packV3.C.includes('at_at'), false);
  assert.equal(packV4.R.includes('at_at'), false);
  assert.equal(packV4.C.includes('at_at'), true);

  // Draft pack generation respects overridden rarity when >= 3 cards of that rarity exist
  const draftPoolP = getSideDraftPool('P', true);
  const v4Cat = getActiveCatalog(true);
  const v3Cat = getActiveCatalog(false);
  const rareOnlyV4 = [...draftPoolP.filter((k) => v4Cat[k].rarity === 'R'), 'at_at'];
  const commonOnlyV4 = ['at_at', 'battle_droid', 'ross'];
  const rareOnlyV3 = ['at_at', 'scarecrow_pig', 'matey'].filter((k) => v3Cat[k].rarity === 'R');

  const rng = makeDeterministicRng(99);
  for (let i = 0; i < 20; i++) {
    assert.equal(generatePack(rareOnlyV4, 'R', rng, true).offer.includes('at_at'), false);
  }
  assert.equal(generatePack(commonOnlyV4, 'C', rng, true).offer.includes('at_at'), true);
  if (rareOnlyV3.length >= 3) {
    assert.equal(generatePack(rareOnlyV3, 'R', rng, false).offer.includes('at_at'), true);
  }
  assert.equal(generatePack(['at_at', 'battle_droid', 'ross'], 'C', rng, false).offer.includes('at_at'), false);
});

test('Audit 4: server.ts, worker.entry.ts, and Replays strictly isolate V4 Preview vs Live V3', async () => {
  // Helper contract
  assert.equal(parseIsV4Preview('1'), true);
  assert.equal(parseIsV4Preview('true'), true);
  assert.equal(parseIsV4Preview('0'), false);
  assert.equal(parseIsV4Preview(undefined), false);
  assert.equal(sameRuleset({ isV4Preview: true }, { isV4Preview: false }), false);
  assert.equal(sameRuleset({ isV4Preview: true }, { isV4Preview: true }), true);
  assert.notEqual(getQueuePartitionKey(true), getQueuePartitionKey(false));
  assert.ok(getRoomPreviewMismatchError(true, false));
  assert.equal(getRoomPreviewMismatchError(true, true), null);

  // Both server.ts and cloudflare/src/worker.entry.ts enforce queue & room isolation
  for (const relPath of ['server.ts', 'cloudflare/src/worker.entry.ts']) {
    const src = fs.readFileSync(relPath, 'utf8');
    assert.ok(src.includes('sameRuleset'), `${relPath} must use sameRuleset for matchmaking queues`);
    assert.ok(src.includes('parseIsV4Preview'), `${relPath} must parse isV4Preview on join/requests`);
    assert.ok(src.includes('getRoomPreviewMismatchError'), `${relPath} must reject mismatched room joins`);
    assert.ok(src.includes("code: 'preview_mismatch'"), `${relPath} must emit preview_mismatch error code`);
    assert.ok(src.includes('getActivePublicCards('), `${relPath} must scope /api/cards & room cards by ruleset`);
    assert.ok(src.includes('isV4Preview:'), `${relPath} must propagate isV4Preview into deck validation/state`);
  }

  // ReplayView resolves card map from the saved replay's isV4Preview flag
  const replayViewSrc = fs.readFileSync('src/components/ReplayView.tsx', 'utf8');
  assert.ok(
    replayViewSrc.includes('getActivePublicCards(Boolean(replay.isV4Preview))'),
    'ReplayView must render cards using replay.isV4Preview'
  );

  // Replay serialization round-trips both isV4Preview: true and false
  const deckP = DECKS.P.list.map(([k, q]) => [k, q] as [string, number]);
  const deckB = DECKS.B.list.map(([k, q]) => [k, q] as [string, number]);

  for (const flag of [false, true]) {
    const state = newGame({
      seed: flag ? 202 : 201,
      deckB,
      deckP,
      nameB: 'Birds',
      nameP: 'Pigs',
      isV4Preview: flag,
    });
    const rec = createReplayRecorder(state, {
      format: 'standard',
      vsBot: true,
      isV4Preview: flag,
    });
    const replay = finalizeReplay(rec, state);
    assert.equal(Boolean(replay.isV4Preview), flag);

    const encoded = await encodeReplayPayload(replay);
    const decoded = await decodeReplayPayload(encoded);
    assert.equal(validateReplayData(decoded), true);
    assert.equal(Boolean(decoded.isV4Preview), flag);
  }
});
