import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDescScale,
  getTitleScale,
  groupCardDescNodes,
  isWardOneValue,
  stripStandaloneWardOne,
  tokenizeCardDesc,
} from './cardText';
import { CARDS } from '../game/cards';

test('tokenizeCardDesc parses +3 Atk, 2|3 stat pairs, and standalone Atk|Hp / Hp / Atk / eggs / snouts', () => {
  const tokens = tokenizeCardDesc(CARDS.energize.text);
  assert.deepEqual(tokens, [
    { kind: 'text', value: 'Birds have ' },
    { kind: 'atk', value: '+3' },
    { kind: 'text', value: '. ' },
    { kind: 'play', value: 'Play:' },
    { kind: 'text', value: ' make a ' },
    { kind: 'statPair', atk: '2', hp: '3' },
    { kind: 'text', value: ' bird.' },
  ]);

  // Standalone Hp on Mighty dragon
  assert.deepEqual(tokenizeCardDesc(CARDS.mighty_dragon.text), [
    { kind: 'play', value: 'Play:' },
    { kind: 'text', value: ' deal damage to the Castle equal to half its ' },
    { kind: 'hp', value: '' },
    { kind: 'text', value: ', rounded up.' },
  ]);

  // Standalone Atk|Hp on Hot dog vendor
  assert.deepEqual(tokenizeCardDesc(CARDS.hot_dog_vendor.text), [
    { kind: 'trigger', value: 'Finale:' },
    { kind: 'text', value: ' ' },
    { kind: 'action', value: 'summon' },
    { kind: 'text', value: ' this back with half its base ' },
    { kind: 'statPair', atk: '', hp: '' },
    { kind: 'text', value: ', rounded down.' },
  ]);

  // Standalone snouts on King smack XXL
  assert.deepEqual(tokenizeCardDesc(CARDS.king_smack_xxl.text), [
    { kind: 'text', value: 'Spend any number of ' },
    { kind: 'snout', value: '' },
    { kind: 'text', value: ' to deal that much damage to target bird.' },
  ]);

  // Quoted "Egg bomb" stays plain text, while 1 egg and -2 Hp still tokenize
  assert.deepEqual(tokenizeCardDesc(CARDS.hazel.text), [
    { kind: 'trigger', value: 'Finale:' },
    { kind: 'text', value: ' add an "Egg bomb" to your hand. (' },
    { kind: 'egg', value: '1' },
    { kind: 'text', value: ', Trick, deal ' },
    { kind: 'hp', value: '-2' },
    { kind: 'text', value: ' to any target)' },
  ]);
});

test('tokenizeCardDesc color-codes Play purple, triggers deep teal, actions burnt orange, Quest/Reward green, and Traits with color+symbol', () => {
  // Auto-use:, Use:, Before combat: are deep teal ('trigger'), NOT purple ('play')
  assert.deepEqual(tokenizeCardDesc(CARDS.aura_of_fortitude.text), [
    { kind: 'trigger', value: 'Auto-use:' },
    { kind: 'text', value: ' when the Nest takes damage, ignore it.' },
  ]);
  assert.deepEqual(tokenizeCardDesc('Use: deal -1 hp to a pig.'), [
    { kind: 'trigger', value: 'Use:' },
    { kind: 'text', value: ' deal ' },
    { kind: 'hp', value: '-1' },
    { kind: 'text', value: ' to a pig.' },
  ]);
  assert.deepEqual(tokenizeCardDesc('Before combat: stun, recall, or do a bonus attack.'), [
    { kind: 'trigger', value: 'Before combat:' },
    { kind: 'text', value: ' ' },
    { kind: 'action', value: 'stun' },
    { kind: 'text', value: ', ' },
    { kind: 'action', value: 'recall' },
    { kind: 'text', value: ', or do a ' },
    { kind: 'action', value: 'bonus attack' },
    { kind: 'text', value: '.' },
  ]);

  // Summon is burnt orange ('action')
  assert.deepEqual(tokenizeCardDesc(CARDS.happy_birthday.text), [
    { kind: 'action', value: 'Summon' },
    { kind: 'text', value: ' 2 pigs that cost ' },
    { kind: 'snout', value: '4' },
    { kind: 'text', value: ' or less from your discard pile.' },
  ]);
  assert.deepEqual(tokenizeCardDesc(CARDS.second_life.text), [
    { kind: 'text', value: 'Give target bird "' },
    { kind: 'trigger', value: 'Finale:' },
    { kind: 'text', value: ' ' },
    { kind: 'action', value: 'summon' },
    { kind: 'text', value: ' this back on the board without this ability".' },
  ]);

  // Pig snot: +2 Atk and inline Shielded trait
  assert.deepEqual(tokenizeCardDesc(CARDS.pig_snot.text), [
    { kind: 'text', value: 'Give up to 2 target pigs ' },
    { kind: 'atk', value: '+2' },
    { kind: 'text', value: ' and ' },
    { kind: 'trait', trait: 'shielded', value: 'Shielded' },
    { kind: 'text', value: ' this round.' },
  ]);

  // Charged Chuck: Shielded innate trait stripped; inline Piercing tokenized as trait
  assert.deepEqual(CARDS.charged_chuck.traits, ['shielded']);
  assert.deepEqual(tokenizeCardDesc(CARDS.charged_chuck.text), [
    { kind: 'play', value: 'Play:' },
    { kind: 'text', value: ' if you had ' },
    { kind: 'egg', value: '9' },
    { kind: 'text', value: ' or more this round, give this ' },
    { kind: 'trait', trait: 'piercing', value: 'Piercing' },
    { kind: 'text', value: '.' },
  ]);

  // Quest: / Reward: green
  assert.deepEqual(tokenizeCardDesc('Quest: play 4 birds. Reward: draw 2 cards.'), [
    { kind: 'quest', value: 'Quest:' },
    { kind: 'text', value: ' play 4 birds. ' },
    { kind: 'quest', value: 'Reward:' },
    { kind: 'text', value: ' draw 2 cards.' },
  ]);

  // Rainbird: standalone hp + numbered 4 hp both become hp symbols
  assert.deepEqual(tokenizeCardDesc(CARDS.rainbird.text), [
    { kind: 'trigger', value: 'Rally:' },
    { kind: 'text', value: ' set the ' },
    { kind: 'hp', value: '' },
    { kind: 'text', value: ' of this to ' },
    { kind: 'hp', value: '4' },
    { kind: 'text', value: '.' },
  ]);

  // Countdown: is no longer color-coded
  assert.deepEqual(tokenizeCardDesc('Countdown: 2'), [
    { kind: 'text', value: 'Countdown: 2' },
  ]);

  // Prose "before combat" (without colon, e.g. in the Before combat: tooltip) stays plain text
  assert.deepEqual(tokenizeCardDesc('triggers before combat begins, after both players pass.'), [
    { kind: 'text', value: 'triggers before combat begins, after both players pass.' },
  ]);

  // "Play and Before combat:" tokenizes Play as purple ('play') and Before combat: as teal ('trigger')
  assert.deepEqual(tokenizeCardDesc('Play and Before combat: fill your board with 1|1 pigs.'), [
    { kind: 'play', value: 'Play' },
    { kind: 'text', value: ' and ' },
    { kind: 'trigger', value: 'Before combat:' },
    { kind: 'text', value: ' fill your board with ' },
    { kind: 'statPair', atk: '1', hp: '1' },
    { kind: 'text', value: ' pigs.' },
  ]);
});

test('groupCardDescNodes attaches trailing punctuation to preceding inline tokens so periods never orphan', () => {
  const nodes = groupCardDescNodes(tokenizeCardDesc(CARDS.charged_chuck.text));
  const last = nodes[nodes.length - 1];
  assert.equal(last.type, 'cluster');
  if (last.type === 'cluster') {
    assert.deepEqual(last.token, { kind: 'trait', trait: 'piercing', value: 'Piercing' });
    assert.equal(last.trail, '.');
  }

  const rainNodes = groupCardDescNodes(tokenizeCardDesc(CARDS.rainbird.text));
  const lastRain = rainNodes[rainNodes.length - 1];
  assert.equal(lastRain.type, 'cluster');
  if (lastRain.type === 'cluster') {
    assert.deepEqual(lastRain.token, { kind: 'hp', value: '4' });
    assert.equal(lastRain.trail, '.');
  }

  const secondLifeNodes = groupCardDescNodes(tokenizeCardDesc(CARDS.second_life.text));
  const finaleCluster = secondLifeNodes.find((n) => n.type === 'cluster' && n.token.kind === 'trigger' && n.token.value === 'Finale:');
  assert.ok(finaleCluster && finaleCluster.type === 'cluster' && finaleCluster.lead === '"');
});

test('getTitleScale and getDescScale shrink long names and long descriptions cleanly', () => {
  assert.equal(getTitleScale('Red'), 1);
  assert.ok(getTitleScale('Mighty eagle, Alpha trion') < 0.72);
  assert.ok(getTitleScale('A very extraordinarily long title name') >= 0.44);

  assert.equal(getDescScale('Short text.', 0), 1);
  assert.equal(getDescScale('A'.repeat(130), 0), 0.75);
  assert.ok(getDescScale('A'.repeat(95), 2) <= getDescScale('A'.repeat(95), 0));
});

test('updated card wordings (Energonicons, Leonard, here, Summon, Hockey Matilda, General Grunter)', () => {
  assert.equal(CARDS.energonicons.text, 'Deal -2 Hp to target pig, give target bird +1|+1, or give the Nest +3 Hp.');
  assert.equal(CARDS.leonard.name, 'Leonard');
  assert.equal(CARDS.spies.text, 'Finale: make a 2|1 bird here.');
  assert.equal(CARDS.zombie_pig.text, 'Finale: make a 2|1 pig here.');
  assert.equal(CARDS.zombie_knight.text, 'Finale: make a 3|2 pig here.');
  assert.equal(CARDS.graveyard.text, 'After a non-token pig gets destroyed, make a 2|1 pig here.');
  assert.equal(CARDS.mynhogs.text, 'Finale: deal -3 Hp to any birds in this lane.');
  assert.equal(CARDS.hockey_matilda.text, 'After you play a card from your hand, draw a card.');
  assert.equal(CARDS.general_grunter.text, 'After you play a card from your hand, give this +2 Atk this round.');

  // Magnet: inline snout token (+1 snouts) + clean grouping
  assert.equal(CARDS.magnet.text, 'Playing this does not end your turn. Gain +1 snouts.');
  const magnetTokens = tokenizeCardDesc(CARDS.magnet.text);
  assert.deepEqual(magnetTokens, [
    { kind: 'text', value: 'Playing this does not end your turn. Gain ' },
    { kind: 'snout', value: '+1' },
    { kind: 'text', value: '.' },
  ]);
  const magnetNodes = groupCardDescNodes(magnetTokens);
  assert.ok(magnetNodes.some((n) => n.type === 'cluster' && n.token.kind === 'snout' && n.token.value === '+1'));
});

test('isWardOneValue and stripStandaloneWardOne obey the 2-badge + plain-inline Ward rules', () => {
  assert.equal(isWardOneValue('1'), true);
  assert.equal(isWardOneValue('1 egg'), true);
  assert.equal(isWardOneValue('1 snout.'), true);
  assert.equal(isWardOneValue(''), true);
  assert.equal(isWardOneValue('2'), false);
  assert.equal(isWardOneValue('2 eggs'), false);
  assert.equal(isWardOneValue('special'), false);
  assert.equal(isWardOneValue('discard a card'), false);

  assert.equal(stripStandaloneWardOne('Ward 1 egg.', true), '');
  assert.equal(stripStandaloneWardOne('Ward 1 snout', true), '');
  assert.equal(stripStandaloneWardOne('Ward 1. Play: draw a card.', true), 'Play: draw a card.');
  assert.equal(stripStandaloneWardOne('Play: draw a card. Ward 1 egg.', true), 'Play: draw a card.');
  assert.equal(stripStandaloneWardOne('Ward 1 egg.', false), 'Ward 1 egg.');
  assert.equal(stripStandaloneWardOne('Ward 2 eggs.', true), 'Ward 2 eggs.');
  assert.equal(stripStandaloneWardOne('Ward—discard a card.', true), 'Ward—discard a card.');
  assert.equal(stripStandaloneWardOne('The Castle has Ward 1 egg.', true), 'The Castle has Ward 1 egg.');
  assert.equal(stripStandaloneWardOne('Give target bird Ward 1.', true), 'Give target bird Ward 1.');
});
