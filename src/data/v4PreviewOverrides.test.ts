import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, COLLECTIBLE_CARD_KEYS, publicCards } from '../game/cards';
import { newGame, view } from '../game/engine';
import { getStarterSavedDecks, validateDeckList } from '../game/deckUtils';
import { DRAFT_PACKAGES, getSideDraftPool } from '../game/draft';
import { createReplayRecorder, finalizeReplay } from '../replay/replayRecorder';
import { validateReplayData } from '../replay/replaySerialization';
import {
  PRE_RELEASE_BADGE_LABEL,
  PRE_RELEASE_NAME,
  PRE_RELEASE_ON_LABEL,
  PRE_RELEASE_TRY_LABEL,
} from '../utils/preRelease';
import {
  getQueuePartitionKey,
  getRoomPreviewMismatchError,
  parseIsV4Preview,
  sameRuleset,
} from '../utils/previewIsolation';
import {
  V4_PREVIEW_NEW_CARDS,
  V4_PREVIEW_OVERRIDES,
  getActiveCard,
  getActiveCatalog,
  getActiveCollectibleCardKeys,
  getActivePublicCards,
  getDisplayPublicCards,
  isCardRemovedInPreview,
  isPreviewOnlyCard,
  type CardDefinition,
  type V4CardOverride,
} from './v4PreviewOverrides';

function starterList(side: 'B' | 'P'): [string, number][] {
  const found = getStarterSavedDecks().find((d) => d.side === side);
  assert.ok(found, `missing starter deck for ${side}`);
  return found.list.map(([k, q]) => [k, q] as [string, number]);
}

const MOCK_BIRD_KEY = starterList('B')[0][0];
const MOCK_NEW_KEY = 'v4_mock_new_bird';

function makeMockNewCard(): CardDefinition {
  return {
    name: 'Mock V4 Bird',
    side: 'B',
    type: 'unit',
    cost: 3,
    rarity: 'R',
    atk: 3,
    hp: 4,
    emoji: '🐦',
    text: 'Guard.',
    traits: ['guard'],
    guard: true,
  };
}

function makeMockOverrides(): Record<string, V4CardOverride> {
  return {
    [MOCK_BIRD_KEY]: {
      changeType: 'buff',
      name: 'Boosted Test Bird',
      cost: 9,
      atk: 7,
      hp: 8,
      text: 'Guard. Piercing.',
      traits: ['guard', 'piercing'],
      diffSummary: '2|2 → 7|8',
      note: 'Mock test override',
    },
    very_angry: {
      changeType: 'removed',
      removed: true,
      note: 'Mock removed card for Phase 1 test',
    },
  };
}

test('every key in V4_PREVIEW_OVERRIDES matches a valid card key in CARDS and exact V4 labels are exported', () => {
  const overrideKeys = Object.keys(V4_PREVIEW_OVERRIDES);
  assert.ok(overrideKeys.length > 0, 'Phase 2A Bird overrides should be populated');
  for (const key of overrideKeys) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(CARDS, key),
      `V4_PREVIEW_OVERRIDES contains unknown card key: ${key}`
    );
  }
  assert.deepEqual(Object.keys(V4_PREVIEW_NEW_CARDS), []);
  assert.equal(PRE_RELEASE_NAME, 'Version 4 Pre-Release');
  assert.equal(PRE_RELEASE_TRY_LABEL, 'Try Version 4 Pre-Release');
  assert.equal(PRE_RELEASE_ON_LABEL, 'Version 4 Pre-Release: On');
  assert.equal(PRE_RELEASE_BADGE_LABEL, 'V4');

  // Verify key Phase 2A overrides apply cleanly via default active catalog without mutating CARDS
  const preview = getActiveCatalog(true);
  const previewPublic = getActivePublicCards(true);
  assert.equal(preview.treasure_hunters.bubble, true);
  assert.equal(preview.treasure_hunters.text, '');
  assert.equal(preview.preistess.lifesteal, true);
  assert.equal(preview.preistess.hp, 7);
  assert.equal(preview.hatchling.atk, 1);
  assert.equal(preview.hatchling.hp, 2);
  assert.equal(preview.space_eagle.atk, 5);
  assert.equal(preview.space_eagle.hp, 5);
  assert.equal(preview.space_eagle.guard, true);
  assert.equal(preview.the_cellar_of_dynamite.countdown, undefined);
  assert.equal(preview.the_cellar_of_dynamite.cost, 4);
  for (const liveKey of [
    'dagobah',
    'speed_dating',
    'destruct_o_meter',
    'egg_of_wonders',
    'aura_of_fortitude',
    'cloud_city',
    'the_pork_star',
  ]) {
    assert.equal(liveKey in V4_PREVIEW_OVERRIDES, false, `${liveKey} should not be in V4_PREVIEW_OVERRIDES`);
  }
  assert.equal(preview.aura_of_fortitude.sigilType, 'charge');
  assert.equal(preview.aura_of_fortitude.charges, 3);
  assert.equal(preview.cloud_city.sigilType, 'charge');
  assert.equal(preview.cloud_city.charges, 4);
  assert.equal(isCardRemovedInPreview('very_angry', true), true);
  assert.equal(isCardRemovedInPreview('very_angry', false), false);
  assert.equal(previewPublic.very_angry, undefined);

  // Verify key Phase 2B Pig overrides apply cleanly without mutating CARDS
  assert.equal(preview.summon.name, 'Reinforcements');
  assert.equal(preview.bubble.name, 'Space bubble');
  assert.equal(previewPublic.the_pork_star.countdown, '∞');
  assert.equal(preview.pig_drone.countdown, 4);
  assert.equal(preview.giant_muscle_pig.atk, 8);
  assert.equal(preview.giant_muscle_pig.hp, 8);
  assert.equal(preview.royal_guard_epic.hp, 5);
  assert.equal(preview.royal_guard_epic.shielded, true);
  assert.equal(preview.royal_guard_epic.lifesteal, true);
  assert.equal(preview.royal_guard_epic.text, '');
  assert.equal(preview.at_at.cost, 3);
  assert.equal(preview.at_at.atk, 2);
  assert.equal(preview.at_at.hp, 3);
  assert.equal(preview.at_at.rarity, 'C');
  assert.equal(preview.space_pig.bubble, true);
  assert.equal(preview.space_pig.piercing, undefined);
  assert.deepEqual(preview.umbrella_pig.ward, { kind: 'resource', amount: 1 });
  assert.deepEqual(preview.ghost.ward, { kind: 'resource', amount: 1 });
  assert.deepEqual(preview.banshee.ward, { kind: 'resource', amount: 2 });
  assert.equal(preview.banshee.hp, 6);
  assert.equal(preview.swimmer_pig.cost, 4);
  assert.equal(preview.swimmer_pig.atk, 3);
  assert.equal(preview.swimmer_pig.hp, 5);

  // Base live V3 CARDS remains untouched
  assert.equal(CARDS.hatchling.atk, 2);
  assert.equal(CARDS.hatchling.hp, 1);
  assert.equal(CARDS.preistess.hp, 6);
  assert.equal(CARDS.dagobah.countdown, '∞');
  assert.equal(CARDS.treasure_hunters.bubble, undefined);
  assert.equal(CARDS.bubble.name, 'Bubble');
  assert.equal(CARDS.the_pork_star.countdown, '∞');
  assert.equal(CARDS.at_at.rarity, 'R');
  assert.equal(CARDS.space_pig.piercing, true);
  assert.equal(CARDS.space_pig.bubble, undefined);
  assert.equal(CARDS.royal_guard_epic.lifesteal, undefined);
  assert.equal(CARDS.banshee.hp, 7);
  assert.equal(CARDS.banshee.ward, undefined);
  assert.ok(getActivePublicCards(false).very_angry);
});

test('getActiveCatalog(false) and live helpers stay 100% untouched even with mock overrides and new cards', () => {
  const baseCardSnapshot = structuredClone(CARDS[MOCK_BIRD_KEY]);
  const mockOverrides = makeMockOverrides();
  const mockNewCards = { [MOCK_NEW_KEY]: makeMockNewCard() };

  assert.equal(getActiveCatalog(false, mockOverrides, mockNewCards), CARDS);
  assert.equal(getActiveCard(MOCK_BIRD_KEY, false, mockOverrides, mockNewCards), CARDS[MOCK_BIRD_KEY]);
  assert.equal(getActiveCard(MOCK_NEW_KEY, false, mockOverrides, mockNewCards), undefined);
  assert.equal(getActiveCollectibleCardKeys(false, mockOverrides, mockNewCards), COLLECTIBLE_CARD_KEYS);

  const livePublic = getActivePublicCards(false, mockOverrides, mockNewCards);
  const untouchedPublic = publicCards();
  assert.equal(livePublic[MOCK_BIRD_KEY].name, untouchedPublic[MOCK_BIRD_KEY].name);
  assert.equal(livePublic[MOCK_BIRD_KEY].cost, untouchedPublic[MOCK_BIRD_KEY].cost);
  assert.equal(livePublic[MOCK_NEW_KEY], undefined);
  if (CARDS.very_angry) {
    assert.ok(livePublic.very_angry, 'removed card remains present in Live V3');
  }
  assert.equal(isCardRemovedInPreview('very_angry', false, mockOverrides), false);
  assert.deepEqual(CARDS[MOCK_BIRD_KEY], baseCardSnapshot);
});

test('getActiveCatalog(true) merges stat, cost, text, trait overrides and new cards without mutating base CARDS', () => {
  const baseCardSnapshot = structuredClone(CARDS[MOCK_BIRD_KEY]);
  const mockOverrides = makeMockOverrides();
  const mockNewCards = { [MOCK_NEW_KEY]: makeMockNewCard() };

  const previewCatalog = getActiveCatalog(true, mockOverrides, mockNewCards);
  const merged = previewCatalog[MOCK_BIRD_KEY];

  assert.equal(merged.name, 'Boosted Test Bird');
  assert.equal(merged.cost, 9);
  assert.equal(merged.atk, 7);
  assert.equal(merged.hp, 8);
  assert.equal(merged.text, 'Guard. Piercing.');
  assert.deepEqual(merged.traits, ['guard', 'piercing']);
  assert.equal(merged.guard, true);
  assert.equal(merged.piercing, true);

  // Base catalog entry must remain unmutated
  assert.deepEqual(CARDS[MOCK_BIRD_KEY], baseCardSnapshot);

  // New expansion card is included in Preview catalog & public cards
  assert.ok(previewCatalog[MOCK_NEW_KEY]);
  assert.equal(previewCatalog[MOCK_NEW_KEY].name, 'Mock V4 Bird');
  assert.equal(previewCatalog[MOCK_NEW_KEY].guard, true);

  const previewPublic = getActivePublicCards(true, mockOverrides, mockNewCards);
  assert.ok(previewPublic[MOCK_NEW_KEY]);
  assert.equal(previewPublic[MOCK_BIRD_KEY].cost, 9);
});

test('removed cards are excluded from Preview pools and flagged in Deck Builder validation', () => {
  const mockOverrides = makeMockOverrides();
  const mockNewCards = { [MOCK_NEW_KEY]: makeMockNewCard() };

  assert.equal(isCardRemovedInPreview('very_angry', true, mockOverrides), true);

  const previewPublic = getActivePublicCards(true, mockOverrides, mockNewCards);
  assert.equal(previewPublic.very_angry, undefined);

  const previewCollectible = getActiveCollectibleCardKeys(true, mockOverrides, mockNewCards);
  assert.equal(previewCollectible.includes('very_angry'), false);
  assert.equal(previewCollectible.includes(MOCK_NEW_KEY), true);

  // Display map still includes removed card metadata for warning badges in saved decks
  const previewDisplay = getDisplayPublicCards(true, mockOverrides, mockNewCards);
  if (CARDS.very_angry) {
    assert.ok(previewDisplay.very_angry);
  }

  // Draft pool excludes removed cards and includes V4 new cards in Preview Mode
  const liveBirdPool = getSideDraftPool('B', false, mockOverrides, mockNewCards);
  const previewBirdPool = getSideDraftPool('B', true, mockOverrides, mockNewCards);
  const livePigPool = getSideDraftPool('P', false, mockOverrides, mockNewCards);
  const previewPigPool = getSideDraftPool('P', true, mockOverrides, mockNewCards);
  assert.equal(liveBirdPool.includes(MOCK_NEW_KEY), false);
  assert.equal(previewBirdPool.includes(MOCK_NEW_KEY), true);
  assert.equal(previewPigPool.includes('very_angry'), false);
  if (CARDS.very_angry && CARDS.very_angry.side === 'B') {
    assert.equal(previewBirdPool.includes('very_angry'), false);
  }
  assert.equal(liveBirdPool.includes('very_angry'), Boolean(CARDS.very_angry?.side === 'B' && !CARDS.very_angry?.token));
  assert.equal(livePigPool.includes('very_angry'), Boolean(CARDS.very_angry?.side === 'P' && !CARDS.very_angry?.token));

  // Verify no existing DRAFT_PACKAGES card is marked removed in V4_PREVIEW_OVERRIDES
  for (const side of ['B', 'P'] as const) {
    for (const pkg of DRAFT_PACKAGES[side]) {
      for (const cardKey of pkg.cards) {
        assert.equal(isCardRemovedInPreview(cardKey, true, V4_PREVIEW_OVERRIDES), false);
        assert.notEqual(cardKey, 'very_angry');
      }
    }
  }

  // Deck validation flags removed card in Preview Mode
  const removedSide = CARDS.very_angry?.side ?? 'P';
  const baseList = starterList(removedSide);
  baseList[0] = ['very_angry', 1];
  const validation = validateDeckList(removedSide, baseList, previewPublic, 'normal', {
    isV4Preview: true,
    overridesMap: mockOverrides,
    newCardsMap: mockNewCards,
  });
  assert.equal(validation.valid, false);
  assert.deepEqual(validation.removedCards, ['very_angry']);
  assert.equal(validation.statusLabel, 'Removed card');
});

test('V4_PREVIEW_NEW_CARDS are flagged as Pre-Release only in Live V3 deck validation and valid in Preview Mode', () => {
  const mockNewCards = { [MOCK_NEW_KEY]: makeMockNewCard() };
  assert.equal(isPreviewOnlyCard(MOCK_NEW_KEY, mockNewCards), true);
  assert.equal(isPreviewOnlyCard(MOCK_BIRD_KEY, mockNewCards), false);

  const deckList = starterList('B');
  if (deckList[0][1] > 1) {
    deckList[0] = [deckList[0][0], deckList[0][1] - 1];
    deckList.push([MOCK_NEW_KEY, 1]);
  } else {
    deckList[0] = [MOCK_NEW_KEY, 1];
  }

  const liveCards = getActivePublicCards(false, {}, mockNewCards);
  const liveValidation = validateDeckList('B', deckList, liveCards, 'normal', {
    isV4Preview: false,
    newCardsMap: mockNewCards,
  });
  assert.equal(liveValidation.valid, false);
  assert.deepEqual(liveValidation.previewOnlyCards, [MOCK_NEW_KEY]);
  assert.equal(liveValidation.statusLabel, 'Pre-Release only');

  const previewCards = getActivePublicCards(true, {}, mockNewCards);
  const previewValidation = validateDeckList('B', deckList, previewCards, 'normal', {
    isV4Preview: true,
    newCardsMap: mockNewCards,
  });
  assert.equal(previewValidation.valid, true);
  assert.deepEqual(previewValidation.previewOnlyCards, undefined);
});

test('engine GameState, PlayerView, and ReplayData preserve isV4Preview flag', () => {
  const deckB = starterList('B');
  const deckP = starterList('P');
  const liveGame = newGame({ seed: 101, deckB, deckP, nameB: 'Birds', nameP: 'Pigs' });
  assert.equal(liveGame.isV4Preview, false);
  assert.equal(view(liveGame, 'B').isV4Preview, false);

  const previewGame = newGame({ seed: 102, deckB, deckP, nameB: 'Birds', nameP: 'Pigs', isV4Preview: true });
  assert.equal(previewGame.isV4Preview, true);
  assert.equal(view(previewGame, 'B').isV4Preview, true);
  assert.equal(view(previewGame, 'P').isV4Preview, true);

  const liveReplay = finalizeReplay(
    createReplayRecorder(liveGame, { format: 'standard', vsBot: true, isV4Preview: false }),
    liveGame
  );
  assert.equal(liveReplay.isV4Preview, undefined);
  assert.equal(validateReplayData(JSON.parse(JSON.stringify(liveReplay))), true);

  const previewReplay = finalizeReplay(
    createReplayRecorder(previewGame, { format: 'standard', vsBot: true, isV4Preview: true }),
    previewGame
  );
  assert.equal(previewReplay.isV4Preview, true);
  const roundTripped = JSON.parse(JSON.stringify(previewReplay));
  assert.equal(validateReplayData(roundTripped), true);
  assert.equal(roundTripped.isV4Preview, true);
});

test('multiplayer isolation helpers partition queues and reject mismatched rooms clearly', () => {
  assert.equal(parseIsV4Preview('1'), true);
  assert.equal(parseIsV4Preview('true'), true);
  assert.equal(parseIsV4Preview(true), true);
  assert.equal(parseIsV4Preview('v4_preview'), true);
  assert.equal(parseIsV4Preview('0'), false);
  assert.equal(parseIsV4Preview(false), false);
  assert.equal(parseIsV4Preview(undefined), false);

  assert.equal(getQueuePartitionKey(false), 'live');
  assert.equal(getQueuePartitionKey(true), 'v4_preview');

  assert.equal(sameRuleset({ isV4Preview: false }, { isV4Preview: undefined }), true);
  assert.equal(sameRuleset({ isV4Preview: true }, { isV4Preview: true }), true);
  assert.equal(sameRuleset({ isV4Preview: true }, { isV4Preview: false }), false);

  assert.equal(getRoomPreviewMismatchError(false, false), null);
  assert.equal(getRoomPreviewMismatchError(true, true), null);

  const needOn = getRoomPreviewMismatchError(true, false);
  assert.ok(needOn && needOn.includes(PRE_RELEASE_NAME) && needOn.includes('ON'));

  const needOff = getRoomPreviewMismatchError(false, true);
  assert.ok(needOff && needOff.includes(PRE_RELEASE_NAME) && needOff.includes('OFF'));
});
