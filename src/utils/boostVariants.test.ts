import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBoostCardVariants } from './boostVariants';
import { tokenizeCardDesc } from './cardText';
import { getActiveCard } from '../data/v4PreviewOverrides';
import { act, newGame, type GameState } from '../game/engine';
import { DECKS } from '../game/decks';

test('buildBoostCardVariants: Royal guard renders 2-cost 2|3 vs 5-cost 5|6 with no text', () => {
  const rg = getActiveCard('royal_guard', true)!;
  const variants = buildBoostCardVariants(rg, rg.boost!, rg.cost, 'P');
  assert.deepEqual(variants.normal, { text: '', cost: 2, atk: 2, hp: 3 });
  assert.deepEqual(variants.boosted, { text: '', cost: 5, atk: 5, hp: 6 });
});

test('buildBoostCardVariants: Off duty Matilda formats non-resource Boost as Play: [cost] in order to [effect].', () => {
  const odm = getActiveCard('off_duty_matilda', true)!;
  const variants = buildBoostCardVariants(odm, odm.boost!, odm.cost, 'B');
  assert.deepEqual(variants.normal, { text: '', cost: 3, atk: 4, hp: 3 });
  assert.equal(variants.boosted.cost, 3);
  assert.equal(variants.boosted.atk, 4);
  assert.equal(variants.boosted.hp, 3);
  assert.equal(variants.boosted.text, 'Play: discard a card in order to draw a card.');
  assert.ok(!/boost/i.test(variants.normal.text));
  assert.ok(!/boost/i.test(variants.boosted.text));
  assert.ok(!variants.boosted.text.slice('Play:'.length).includes(':'), 'no colon between cost and effect');
});

test('buildBoostCardVariants: non-resource Boost on Tricks formats as [Cost] in order to [effect]. with no colon', () => {
  const trick = {
    type: 'trick' as const,
    cost: 2,
    text: 'Recall a bird. Boost—discard a card: recall all birds instead.',
  };
  const v = buildBoostCardVariants(
    trick,
    { cost: { kind: 'discard', count: 1 }, replace: true, task: { t: 'recallTarget', scope: 'allEnemyUnits' } },
    2,
    'B'
  );
  assert.equal(v.normal.text, 'Recall a bird.');
  assert.equal(v.boosted.text, 'Discard a card in order to recall all birds.');
  assert.ok(!v.boosted.text.includes(':'));

  const additiveTrick = {
    type: 'trick' as const,
    cost: 1,
    text: 'Deal -2 Hp to a bird. Boost—discard a card: draw 2 cards.',
  };
  const v2 = buildBoostCardVariants(
    additiveTrick,
    { cost: { kind: 'discard', count: 1 }, task: { t: 'draw', n: 2 } },
    1,
    'B'
  );
  assert.equal(v2.normal.text, 'Deal -2 Hp to a bird.');
  assert.equal(v2.boosted.text, 'Deal -2 Hp to a bird. Discard a card in order to draw 2 cards.');
  assert.ok(!v2.boosted.text.includes(':'));

  const nonResStatUnit = {
    type: 'unit' as const,
    cost: 2,
    atk: 2,
    hp: 3,
    text: 'Boost—discard a card: give this +2|+2.',
  };
  const v3 = buildBoostCardVariants(
    nonResStatUnit,
    { cost: { kind: 'discard', count: 1 }, task: { t: 'modStats', scope: 'self', atk: 2, hp: 2 } },
    2,
    'B'
  );
  assert.deepEqual(v3.normal, { text: '', cost: 2, atk: 2, hp: 3 });
  assert.deepEqual(v3.boosted, { text: 'Play: discard a card.', cost: 2, atk: 4, hp: 5 });
});

test('buildBoostCardVariants: rewrites "instead" sentences cleanly for future cards', () => {
  // Single-sentence "instead" trick (user's exact example)
  const recallTrick = {
    type: 'trick' as const,
    cost: 3,
    text: 'Recall a bird. Boost 5 eggs: recall all birds instead.',
  };
  const v1 = buildBoostCardVariants(
    recallTrick,
    { cost: { kind: 'resource', amount: 5 }, replace: true, task: { t: 'recallTarget', scope: 'enemyUnit' } },
    3,
    'B'
  );
  assert.deepEqual(v1.normal, { text: 'Recall a bird.', cost: 3, atk: undefined, hp: undefined });
  assert.deepEqual(v1.boosted, { text: 'Recall all birds.', cost: 8, atk: undefined, hp: undefined });

  // Multi-sentence "instead" replaces only the matching sentence
  const multiTrick = {
    type: 'trick' as const,
    cost: 2,
    text: 'Draw a card. Deal -2 Hp to a bird. Boost 3 eggs: deal -4 Hp to all birds instead.',
  };
  const v2 = buildBoostCardVariants(
    multiTrick,
    { cost: { kind: 'resource', amount: 3 }, replace: true, task: { t: 'dealDamage', scope: 'allEnemyUnits', amount: 4 } },
    2,
    'B'
  );
  assert.equal(v2.normal.text, 'Draw a card. Deal -2 Hp to a bird.');
  assert.equal(v2.boosted.text, 'Draw a card. Deal -4 Hp to all birds.');
  assert.equal(v2.boosted.cost, 5);

  // Bare stat-pair replacement
  const statTrick = {
    type: 'trick' as const,
    cost: 1,
    text: 'Give a bird +1|+1. Boost 2 eggs: +4|+4 instead.',
  };
  const v3 = buildBoostCardVariants(
    statTrick,
    { cost: { kind: 'resource', amount: 2 }, replace: true, task: { t: 'modStats', scope: 'ownUnit', atk: 4, hp: 4 } },
    1,
    'B'
  );
  assert.equal(v3.normal.text, 'Give a bird +1|+1.');
  assert.equal(v3.boosted.text, 'Give a bird +4|+4.');
  assert.equal(v3.boosted.cost, 3);

  // Additive resource Boost keeps base sentence and appends Boost clause
  const addTrick = {
    type: 'trick' as const,
    cost: 2,
    text: 'Deal -2 Hp to a bird. Boost 3 eggs: draw 2 cards.',
  };
  const v4 = buildBoostCardVariants(
    addTrick,
    { cost: { kind: 'resource', amount: 3 }, task: { t: 'draw', n: 2 } },
    2,
    'B'
  );
  assert.equal(v4.normal.text, 'Deal -2 Hp to a bird.');
  assert.equal(v4.boosted.text, 'Deal -2 Hp to a bird. Draw 2 cards.');
  assert.equal(v4.boosted.cost, 5);
});

test('Ward cards state their cost in ability text and tokenize number with egg icon', () => {
  assert.equal(getActiveCard('umbrella_pig', true)!.text, 'Ward 1 egg.');
  assert.equal(getActiveCard('ghost', true)!.text, 'Ward 1 egg.');
  assert.equal(getActiveCard('banshee', true)!.text, 'Ward 2 eggs.');
  assert.equal(getActiveCard('sword_spirit', true)!.text, 'The Castle has Ward 1 egg.');

  assert.deepEqual(tokenizeCardDesc('Ward 1 egg.'), [
    { kind: 'trait', trait: 'ward', value: 'Ward' },
    { kind: 'text', value: ' ' },
    { kind: 'egg', value: '1' },
    { kind: 'text', value: '.' },
  ]);
  assert.deepEqual(tokenizeCardDesc('Ward 2 eggs.'), [
    { kind: 'trait', trait: 'ward', value: 'Ward' },
    { kind: 'text', value: ' ' },
    { kind: 'egg', value: '2' },
    { kind: 'text', value: '.' },
  ]);
});

test('engine chooseBoost hides header and emits clean Royal guard variant stats', () => {
  const S: GameState = newGame({ seed: 42, isV4Preview: true, deckB: DECKS.B.list, deckP: DECKS.P.list });
  S.phase = 'play';
  S.turn = 'P';
  S.eggs.P = 8;
  S.players.P.hand = [{ uid: ++S.uidc, key: 'royal_guard' }];
  const rgUid = S.players.P.hand[0].uid;

  const res = act(S, 'P', { type: 'play', uid: rgUid, lane: 1 }, 100);
  assert.equal(res.ok, true);
  assert.equal(S.pending?.ui?.kind, 'splitCards');
  assert.equal(S.pending?.ui?.hideHeader, true);
  assert.deepEqual(S.pending?.ui?.splitOptions, [
    { key: 'boost:no', text: '', cost: 2, atk: 2, hp: 3, disabled: false },
    { key: 'boost:yes', text: '', cost: 5, atk: 5, hp: 6, disabled: false },
  ]);
});

test('engine chooseBoost shows unplayable Boost option as disabled and unselectable', () => {
  // Royal guard with only 3 snouts total (cannot pay +3 Boost after paying 2)
  const S: GameState = newGame({ seed: 43, isV4Preview: true, deckB: DECKS.B.list, deckP: DECKS.P.list });
  S.phase = 'play';
  S.turn = 'P';
  S.eggs.P = 3;
  S.players.P.hand = [{ uid: ++S.uidc, key: 'royal_guard' }];
  const rgUid = S.players.P.hand[0].uid;

  assert.equal(act(S, 'P', { type: 'play', uid: rgUid, lane: 1 }, 100).ok, true);
  assert.equal(S.pending?.ui?.kind, 'splitCards');
  assert.equal(S.pending?.ui?.hideHeader, true);
  assert.deepEqual(S.pending?.ui?.splitOptions, [
    { key: 'boost:no', text: '', cost: 2, atk: 2, hp: 3, disabled: false },
    { key: 'boost:yes', text: '', cost: 5, atk: 5, hp: 6, disabled: true },
  ]);
  assert.deepEqual(
    S.pending?.options.map((o) => o.key),
    ['boost:no']
  );
  // Attempting to select the disabled Boost variant is rejected
  assert.equal(act(S, 'P', { type: 'choose', key: 'boost:yes' }, 110).ok, false);
  // Selecting the enabled normal variant succeeds cleanly
  assert.equal(act(S, 'P', { type: 'choose', key: 'boost:no' }, 120).ok, true);
  assert.equal(S.players.P.lanes[0]?.atk, 2);
  assert.equal(S.players.P.lanes[0]?.hp, 3);
  assert.equal(S.pending, null);

  // Off duty Matilda with 0 other cards in hand shows Boosted variant disabled
  const SO: GameState = newGame({ seed: 44, isV4Preview: true, deckB: DECKS.B.list, deckP: DECKS.P.list });
  SO.phase = 'play';
  SO.turn = 'B';
  SO.eggs.B = 5;
  SO.players.B.hand = [{ uid: ++SO.uidc, key: 'off_duty_matilda' }];
  const odmUid = SO.players.B.hand[0].uid;

  assert.equal(act(SO, 'B', { type: 'play', uid: odmUid, lane: 1 }, 100).ok, true);
  assert.equal(SO.pending?.ui?.splitOptions?.[0]?.disabled, false);
  assert.equal(SO.pending?.ui?.splitOptions?.[1]?.disabled, true);
  assert.equal(SO.pending?.ui?.splitOptions?.[1]?.text, 'Play: discard a card in order to draw a card.');
  assert.equal(act(SO, 'B', { type: 'choose', key: 'boost:yes' }, 110).ok, false);
});
