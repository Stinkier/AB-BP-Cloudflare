import test from 'node:test';
import assert from 'node:assert/strict';
import { publicCards } from './cards';
import { DECKS } from './decks';
import {
  addCardToDeck,
  computeCostDistribution,
  convertDeckListFormat,
  deckTotalCards,
  decodeDeckCode,
  encodeDeckCode,
  filterCollectionCards,
  formatDeckJson,
  formatDeckText,
  getDeckRules,
  normalizeDeckList,
  paginateDecks,
  parseDeckImport,
  removeCardFromDeck,
  toggleDeckFormatWithBackup,
  validateDeckList,
  type SavedDeck,
} from './deckUtils';

const CARDS = publicCards();

test('deck validation enforces 39-41 size range, max 3 copies, and no Bird/Pig mixing', () => {
  // Starter decks (40 cards) are valid
  const birdVal = validateDeckList('B', DECKS.B.list, CARDS);
  assert.equal(birdVal.valid, true);
  assert.equal(birdVal.total, 40);

  // 39 cards valid
  const list39 = removeCardFromDeck(DECKS.B.list, 'red', 'B', CARDS);
  assert.equal(validateDeckList('B', list39, CARDS).valid, true);
  assert.equal(validateDeckList('B', list39, CARDS).total, 39);

  // 38 cards invalid
  const list38 = removeCardFromDeck(list39, 'red', 'B', CARDS);
  const res38 = validateDeckList('B', list38, CARDS);
  assert.equal(res38.valid, false);
  assert.equal(res38.total, 38);
  assert.match(res38.statusLabel, /Need 1 more/);

  // 41 cards valid
  const list41 = addCardToDeck(DECKS.B.list, 'red_the_hero', 'B', CARDS);
  assert.equal(validateDeckList('B', list41, CARDS).valid, true);
  assert.equal(validateDeckList('B', list41, CARDS).total, 41);

  // 42 cards invalid
  const list42 = addCardToDeck(list41, 'red_the_hero', 'B', CARDS);
  const res42 = validateDeckList('B', list42, CARDS);
  assert.equal(res42.valid, false);
  assert.equal(res42.total, 42);
  assert.match(res42.statusLabel, /1 over max/);

  // Max 3 copies enforced by addCardToDeck and validateDeckList
  const after4thRed = addCardToDeck(DECKS.B.list, 'red', 'B', CARDS);
  assert.equal(after4thRed.find(([k]) => k === 'red')?.[1], 3);
  const overCopy = validateDeckList('B', [...DECKS.B.list.slice(0, 12), ['red', 4]], CARDS);
  assert.equal(overCopy.valid, false);

  // Mixing sides rejected
  const mixed = validateDeckList('B', [...list39, ['small_pig', 1]], CARDS);
  assert.equal(mixed.valid, false);
  assert.ok(mixed.errors.some((e) => /Cannot mix/i.test(e)));
  // addCardToDeck refuses wrong side
  const refused = addCardToDeck(list39, 'small_pig', 'B', CARDS);
  assert.equal(refused.some(([k]) => k === 'small_pig'), false);
});

test('computeCostDistribution merges 0/1 into 0-1 and 7/8/9 into 7+', () => {
  // Find a 0-cost, 1-cost, 4-cost, 7-cost, and 9-cost Bird card
  const c0 = Object.entries(CARDS).find(([, c]) => c.side === 'B' && !c.token && c.cost === 0)?.[0];
  const c1 = 'red'; // cost 1
  const c4 = 'rainbird'; // cost 4
  const c7 = Object.entries(CARDS).find(([, c]) => c.side === 'B' && !c.token && c.cost === 7)?.[0];
  const c89 = Object.entries(CARDS).find(([, c]) => c.side === 'B' && !c.token && c.cost >= 8)?.[0];
  assert.ok(c0 && c7 && c89, 'Expected 0, 7, and 8/9 cost Bird cards in catalog');

  const dist = computeCostDistribution(
    [
      [c0, 2],
      [c1, 3],
      [c4, 1],
      [c7, 2],
      [c89, 1],
    ],
    CARDS
  );

  const byKey = Object.fromEntries(dist.buckets.map((b) => [b.key, b.count]));
  assert.equal(byKey['0-1'], 5);
  assert.equal(byKey['2'], 0);
  assert.equal(byKey['4'], 1);
  assert.equal(byKey['7+'], 3);
  assert.equal(dist.maxCount, 5);
  assert.equal(dist.total, 9);
});

test('filterCollectionCards supports multi-select Type, Rarity, and Cost (0-9)', () => {
  const multiCost = filterCollectionCards(CARDS, 'B', {
    query: '',
    types: ['unit', 'trick'],
    rarities: ['R', 'L'],
    costs: [0, 7, 8, 9],
  });
  assert.ok(multiCost.length > 0);
  for (const { card } of multiCost) {
    assert.equal(card.side, 'B');
    assert.ok(card.type === 'unit' || card.type === 'trick');
    assert.ok(card.rarity === 'R' || card.rarity === 'L');
    assert.ok([0, 7, 8, 9].includes(card.cost));
  }

  const multiSet = filterCollectionCards(CARDS, 'B', {
    query: '',
    types: [],
    rarities: [],
    costs: [],
    sets: ["'17", "'20"],
  });
  assert.ok(multiSet.length > 0);
  for (const { card } of multiSet) {
    assert.equal(card.side, 'B');
    assert.ok(card.expansionYear === "'17" || card.expansionYear === "'20");
  }
});

test('paginateDecks places "New deck" in the first empty slot across 3x2 pages', () => {
  const mkDeck = (i: number): SavedDeck => ({
    id: `d${i}`,
    name: `Deck ${i}`,
    side: 'B',
    list: DECKS.B.list,
    updatedAt: i,
  });

  // 2 decks -> page 0 has 2 decks, slot 2 = 'new', slots 3-5 = 'empty'
  const p2 = paginateDecks([mkDeck(1), mkDeck(2)], 0);
  assert.equal(p2.totalPages, 1);
  assert.equal(p2.slots[0].kind, 'deck');
  assert.equal(p2.slots[1].kind, 'deck');
  assert.equal(p2.slots[2].kind, 'new');
  assert.equal(p2.slots[3].kind, 'empty');

  // Exactly 6 decks -> page 0 has 6 decks, page 1 has 'new' in slot 0
  const six = Array.from({ length: 6 }, (_, i) => mkDeck(i + 1));
  const p6a = paginateDecks(six, 0);
  assert.equal(p6a.totalPages, 2);
  assert.ok(p6a.slots.every((s) => s.kind === 'deck'));
  const p6b = paginateDecks(six, 1);
  assert.equal(p6b.slots[0].kind, 'new');
  assert.equal(p6b.slots[1].kind, 'empty');
});

test('deck sharing round-trips via compact Code, Plain Text, and JSON', () => {
  const sample = { name: 'Storm Birds', side: 'B' as const, list: DECKS.B.list };

  // Compact binary share code (ABBP2-)
  const code = encodeDeckCode(sample, CARDS);
  assert.ok(code.startsWith('ABBP2-'));
  assert.ok(code.length < 80, `Expected compact code (<80 chars), got ${code.length}: ${code}`);
  const fromCode = decodeDeckCode(code, CARDS);
  assert.equal(fromCode.ok, true);
  assert.equal(fromCode.deck?.name, 'Storm Birds');
  assert.equal(fromCode.deck?.side, 'B');
  assert.equal(validateDeckList('B', fromCode.deck!.list, CARDS).total, 40);

  // Unnamed machine-transport code is even shorter
  const unnamedCode = encodeDeckCode(sample, CARDS, { includeName: false });
  assert.ok(unnamedCode.length < code.length);
  const fromUnnamed = decodeDeckCode(unnamedCode, CARDS);
  assert.equal(fromUnnamed.ok, true);
  assert.equal(validateDeckList('B', fromUnnamed.deck!.list, CARDS).total, 40);

  // Truncated / corrupted code is rejected by checksum
  assert.equal(decodeDeckCode(code.slice(0, -2), CARDS).ok, false);

  // Plain text
  const txt = formatDeckText(sample, CARDS);
  assert.match(txt, /^# Storm Birds \(Bird Cards · 40 cards\)/);
  assert.match(txt, /3x \[1\] Red/);
  const fromTxt = parseDeckImport(txt, CARDS);
  assert.equal(fromTxt.ok, true);
  assert.equal(fromTxt.deck?.name, 'Storm Birds');
  assert.equal(validateDeckList('B', fromTxt.deck!.list, CARDS).total, 40);

  // JSON
  const json = formatDeckJson(sample, CARDS);
  const fromJson = parseDeckImport(json, CARDS);
  assert.equal(fromJson.ok, true);
  assert.equal(fromJson.deck?.name, 'Storm Birds');
  assert.equal(validateDeckList('B', fromJson.deck!.list, CARDS).total, 40);

  // Direct share URL (?d=)
  const shareLink = `https://example.com/?d=${code}`;
  const fromLink = parseDeckImport(shareLink, CARDS);
  assert.equal(fromLink.ok, true);
  assert.equal(fromLink.deck?.name, 'Storm Birds');
  assert.equal(validateDeckList('B', fromLink.deck!.list, CARDS).total, 40);

  // Reject mixed Bird/Pig text list
  const mixedText = '3x Red\n3x Small pig';
  const badMix = parseDeckImport(mixedText, CARDS);
  assert.equal(badMix.ok, false);
  assert.match(badMix.error || '', /mix/i);
});

test('Singleton deck rules enforce 29-30 size range, max 1 copy, format conversion, and sharing round-trip', () => {
  const birdKeys = Object.entries(CARDS)
    .filter(([, c]) => c.side === 'B' && !c.token)
    .map(([k]) => k);
  assert.ok(birdKeys.length >= 31, 'Expected at least 31 collectible Bird cards');

  const list28: [string, number][] = birdKeys.slice(0, 28).map((k) => [k, 1]);
  const list29: [string, number][] = birdKeys.slice(0, 29).map((k) => [k, 1]);
  const list30: [string, number][] = birdKeys.slice(0, 30).map((k) => [k, 1]);
  const list31: [string, number][] = birdKeys.slice(0, 31).map((k) => [k, 1]);

  // 28 invalid, 29 and 30 valid, 31 invalid
  const res28 = validateDeckList('B', list28, CARDS, 'singleton');
  assert.equal(res28.valid, false);
  assert.match(res28.statusLabel, /Need 1 more/);

  assert.equal(validateDeckList('B', list29, CARDS, 'singleton').valid, true);
  assert.equal(validateDeckList('B', list30, CARDS, 'singleton').valid, true);

  const res31 = validateDeckList('B', list31, CARDS, 'singleton');
  assert.equal(res31.valid, false);
  assert.match(res31.statusLabel, /1 over max/);

  // Max 1 copy enforced by validateDeckList and addCardToDeck
  const dupList: [string, number][] = [[birdKeys[0], 2], ...birdKeys.slice(1, 29).map((k): [string, number] => [k, 1])];
  const resDup = validateDeckList('B', dupList, CARDS, 'singleton');
  assert.equal(resDup.valid, false);
  assert.match(resDup.statusLabel, /Max 1 copy/);

  const afterDupAdd = addCardToDeck(list29, birdKeys[0], 'B', CARDS, 'singleton');
  assert.equal(afterDupAdd.find(([k]) => k === birdKeys[0])?.[1], 1);

  // Convert Normal starter deck (40 cards with duplicates) to Singleton trims duplicates to x1
  const converted = convertDeckListFormat(DECKS.B.list, 'B', 'singleton', CARDS);
  assert.ok(converted.trimmedCopies > 0);
  assert.ok(converted.list.every(([, q]) => q === 1));
  assert.equal(converted.list.length, DECKS.B.list.length);

  // Converting back to Normal preserves cards and allows adding a 2nd copy
  const backToNormal = convertDeckListFormat(converted.list, 'B', 'normal', CARDS);
  assert.equal(backToNormal.trimmedCopies, 0);
  const withTwo = addCardToDeck(backToNormal.list, backToNormal.list[0][0], 'B', CARDS, 'normal');
  assert.equal(withTwo.find(([k]) => k === backToNormal.list[0][0])?.[1], 2);

  // Singleton sharing round-trips via compact binary Code (ABBP2-...), Plain Text, JSON, and URL
  const sample = { name: 'One-Of Flock', side: 'B' as const, list: list30, format: 'singleton' as const };
  const code = encodeDeckCode(sample, CARDS);
  assert.ok(code.startsWith('ABBP2-'));
  assert.ok(code.length < 90, `Expected compact singleton code (<90 chars), got ${code.length}: ${code}`);
  const fromCode = decodeDeckCode(code, CARDS);
  assert.equal(fromCode.ok, true);
  assert.equal(fromCode.deck?.format, 'singleton');
  assert.equal(validateDeckList('B', fromCode.deck!.list, CARDS, 'singleton').valid, true);

  const txt = formatDeckText(sample, CARDS);
  assert.match(txt, /Singleton/);
  const fromTxt = parseDeckImport(txt, CARDS);
  assert.equal(fromTxt.ok, true);
  assert.equal(fromTxt.deck?.format, 'singleton');
  assert.equal(validateDeckList('B', fromTxt.deck!.list, CARDS, 'singleton').total, 30);

  const json = formatDeckJson(sample, CARDS);
  const fromJson = parseDeckImport(json, CARDS);
  assert.equal(fromJson.ok, true);
  assert.equal(fromJson.deck?.format, 'singleton');
  assert.equal(validateDeckList('B', fromJson.deck!.list, CARDS, 'singleton').total, 30);
});

test('Standard format label and toggleDeckFormatWithBackup revert cleanly when unmodified', () => {
  assert.equal(getDeckRules('normal').label, 'Standard');
  assert.equal(getDeckRules('singleton').label, 'Singleton');

  const original: [string, number][] = normalizeDeckList(DECKS.B.list, 'B', CARDS, 'normal');
  const originalTotal = deckTotalCards(original);
  assert.equal(originalTotal, 40);

  // Standard -> Singleton saves original backup and trims duplicates
  const toSingleton = toggleDeckFormatWithBackup(
    { side: 'B', format: 'normal', list: original, savedStandardList: null },
    'singleton',
    CARDS
  );
  assert.equal(toSingleton.format, 'singleton');
  assert.ok(toSingleton.trimmedCopies > 0);
  assert.ok(toSingleton.savedStandardList !== null);
  assert.ok(toSingleton.list.every(([, q]) => q === 1));
  assert.equal(deckTotalCards(toSingleton.savedStandardList!), originalTotal);

  // No-op when toggling to already-active format preserves backup
  const noop = toggleDeckFormatWithBackup(
    { side: 'B', ...toSingleton },
    'singleton',
    CARDS
  );
  assert.equal(noop.format, 'singleton');
  assert.equal(noop.savedStandardList, toSingleton.savedStandardList);

  // Singleton -> Standard with no further changes restores original deck and clears backup
  const reverted = toggleDeckFormatWithBackup(
    { side: 'B', ...toSingleton },
    'normal',
    CARDS
  );
  assert.equal(reverted.format, 'normal');
  assert.equal(reverted.reverted, true);
  assert.equal(reverted.restoredCopies, toSingleton.trimmedCopies);
  assert.equal(reverted.savedStandardList, null);
  assert.equal(deckTotalCards(reverted.list), originalTotal);
  assert.deepEqual(reverted.list, original);

  // Repeated cycle works again
  const toSingletonAgain = toggleDeckFormatWithBackup(
    { side: 'B', ...reverted },
    'singleton',
    CARDS
  );
  const revertedAgain = toggleDeckFormatWithBackup(
    { side: 'B', ...toSingletonAgain },
    'normal',
    CARDS
  );
  assert.equal(revertedAgain.reverted, true);
  assert.deepEqual(revertedAgain.list, original);

  // Editing in Singleton (clears backup) -> toggling back to Standard keeps edited list
  const editedSingletonList = removeCardFromDeck(toSingleton.list, toSingleton.list[0][0], 'B', CARDS, 'singleton');
  const backAfterEdit = toggleDeckFormatWithBackup(
    { side: 'B', format: 'singleton', list: editedSingletonList, savedStandardList: null },
    'normal',
    CARDS
  );
  assert.equal(backAfterEdit.format, 'normal');
  assert.equal(backAfterEdit.reverted, false);
  assert.equal(backAfterEdit.restoredCopies, 0);
  assert.deepEqual(backAfterEdit.list, editedSingletonList);
});
