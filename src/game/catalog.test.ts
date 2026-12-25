import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, COLLECTIBLE_CARD_KEYS, publicCards } from './cards';
import { DECKS } from './decks';

test('catalog contains all 591 collectible cards (295 Birds + 296 Pigs) with updated Draft-era cards', () => {
  assert.equal(COLLECTIBLE_CARD_KEYS.length, 591);
  const birds = COLLECTIBLE_CARD_KEYS.filter((k) => CARDS[k].side === 'B');
  const pigs = COLLECTIBLE_CARD_KEYS.filter((k) => CARDS[k].side === 'P');
  assert.equal(birds.length, 295);
  assert.equal(pigs.length, 296);

  assert.equal(CARDS.portal_network.text, 'Playing a card no longer ends your turn.');
  assert.equal(CARDS.portal_network.countdown, 2);
  assert.equal(CARDS.summon.name, 'Reinforcements');
  assert.equal(CARDS.survival_of_the_fittest.name, 'Survival of the fittest');
  assert.equal(CARDS.survival_of_the_fittest.side, 'P');
  assert.equal(CARDS.survival_of_the_fittest.cost, 4);
  assert.equal(CARDS.survival_of_the_fittest.rarity, 'L');
  assert.equal(CARDS.survival_of_the_fittest.type, 'trick');

  const pub = publicCards();
  for (const key of COLLECTIBLE_CARD_KEYS) {
    assert.ok(pub[key], `Missing public card for ${key}`);
    assert.ok(!pub[key].token, `Collectible card ${key} should not be a token`);
  }
});

test('all Start of round and When destroyed phrases are globally converted to Rally and Finale', () => {
  for (const key of COLLECTIBLE_CARD_KEYS) {
    const text = CARDS[key].text;
    assert.equal(
      /start of round/i.test(text),
      false,
      `Card ${key} (${CARDS[key].name}) still contains "Start of round": ${text}`
    );
    assert.equal(
      /when destroyed/i.test(text),
      false,
      `Card ${key} (${CARDS[key].name}) still contains "When destroyed": ${text}`
    );
  }
  assert.ok(CARDS.mass_explosion.text.includes('Finale effects'));
});

test('Sigils are cleanly partitioned into Countdown, Charge (2), and Quest (6 including The Pork Star)', () => {
  const sigils = COLLECTIBLE_CARD_KEYS.map((k) => ({ key: k, card: CARDS[k] })).filter(
    ({ card }) => card.type === 'sigil'
  );
  assert.ok(sigils.length >= 25, 'Should have all Sigils from both CSVs');

  const quests = sigils.filter(({ card }) => card.sigilType === 'quest');
  const charges = sigils.filter(({ card }) => card.sigilType === 'charge');
  const countdowns = sigils.filter(({ card }) => card.sigilType === 'countdown');

  assert.equal(quests.length, 6);
  assert.deepEqual(
    quests.map(({ card }) => card.name).sort(),
    ['Dagobah', 'Destruct-o-meter', 'Egg of wonders', 'Speed dating', 'The Cellar of Dynamite', 'The Pork Star']
  );
  for (const { card } of quests) {
    assert.equal(card.countdown, '∞');
  }

  assert.equal(charges.length, 2);
  assert.deepEqual(
    charges.map(({ card }) => card.name).sort(),
    ['Aura of Fortitude', 'Cloud city']
  );
  assert.equal(CARDS.aura_of_fortitude.charges, 3);
  assert.equal(CARDS.aura_of_fortitude.text, 'Auto-use: when the Nest takes damage, ignore it.');
  assert.equal(CARDS.cloud_city.charges, 4);
  assert.equal(CARDS.cloud_city.text, 'Auto-use: after you play a bird, give it +1|+1.');

  // Every countdown sigil has a valid numeric countdown or ∞ and no trailing "Countdown:" in text
  for (const { key, card } of countdowns) {
    assert.ok(
      typeof card.countdown === 'number' || card.countdown === '∞',
      `Countdown sigil ${key} missing countdown`
    );
    assert.equal(/countdown\s*:/i.test(card.text), false, `Countdown sigil ${key} should strip Countdown: X`);
  }
  assert.equal(CARDS.the_pork_star.sigilType, 'quest');
  assert.equal(CARDS.the_pork_star.text, 'Quest: spend 7 snouts or more on a card, 3 times. Reward: you win the game.');
  assert.equal(
    CARDS.the_cellar_of_dynamite.text,
    'Quest: spend 1, 2, 3, 4, 5, 6, 7, 8, and 9 eggs on separate cards. Reward: you win the game.'
  );
  assert.equal(CARDS.old_nesting_burrows.cost, 3);
  assert.equal(CARDS.old_nesting_burrows.text, 'Your left-most bird has +3 Atk.');
  assert.equal(CARDS.old_nesting_burrows.countdown, 3);
  assert.equal(CARDS.emblem_of_the_underdog.cost, 3);
  assert.equal(CARDS.emblem_of_the_underdog.text, 'While there are 2 or less pigs, those pigs have +2 Atk.');
  assert.equal(CARDS.emblem_of_the_underdog.sigilType, 'countdown');
  assert.equal(CARDS.emblem_of_the_underdog.countdown, 3);
});

test('trait extraction, Dahlia 4|4, Righty replacing 2-cost Grand Moff Tarkin, and 11 base-no-Atk units', () => {
  assert.deepEqual(CARDS.captain_namaka.traits, ['guard', 'piercing', 'shielded']);
  assert.equal(CARDS.captain_namaka.text, '');

  assert.deepEqual(CARDS.matilda_nautica.traits, ['piercing', 'shielded']);
  assert.equal(CARDS.matilda_nautica.name, 'Matilda as Nautica');
  assert.equal(CARDS.matilda_nautica.text, 'Play: give this +1 Atk this round.');

  assert.deepEqual(CARDS.sleeping_terence.traits, ['guard']);
  assert.equal(CARDS.sleeping_terence.text, "This can't damage the Castle.");

  // 2-cost Grand Moff Tarkin replaced by Righty; 5-cost Grand Moff Tarkin kept
  assert.equal(CARDS.grand_moff_tarkin, undefined);
  assert.equal(CARDS.righty.name, 'Righty');
  assert.equal(CARDS.righty.cost, 2);
  assert.equal(CARDS.righty.atk, 1);
  assert.equal(CARDS.righty.hp, 1);
  assert.equal(CARDS.righty.text, 'When the React phase begins, gain +2 snouts this round only.');
  assert.equal(CARDS.grand_moff_tarkin_5.name, 'Grand Moff Tarkin');
  assert.equal(CARDS.grand_moff_tarkin_5.cost, 5);

  // Dahlia is 4|4 base card; Giant Muscle pig is 7|7 base card
  assert.equal(CARDS.dahila.name, 'Dahlia');
  assert.equal(CARDS.dahila.atk, 4);
  assert.equal(CARDS.dahila.hp, 4);
  assert.equal(CARDS.giant_muscle_pig.atk, 7);
  assert.equal(CARDS.giant_muscle_pig.hp, 7);
  assert.equal(CARDS.criminal_bomb.text, 'Play: deal -3 Hp to the Nest.');
  assert.equal(CARDS.knight.text, 'When the Nest takes damage, this takes that damage instead.');

  // Updated card wordings & spelling fixes
  assert.equal(
    CARDS.moa_windu.text,
    'After you play a bird with 3 Atk or less, give all birds with 3 Atk or less +1 Atk.'
  );
  assert.equal(
    CARDS.gardener_pig.text,
    'Play: give target Sigil +1 countdown, -1 countdown, +1 charge, or -1 charge.'
  );
  assert.equal(CARDS.piggy_bank.text, 'Finale: gain +2 snouts next round only.');
  assert.equal(CARDS.shaman.text, 'When this attacks, it attacks the lowest Hp enemy instead.');
  assert.equal(CARDS.pigtrooper.text, 'Play: if this is in your left-most lane, give this +1|+1.');
  assert.equal(CARDS.snowtrooper.text, 'Play: if this is in your right-most lane, give this +1|+1.');
  assert.equal(CARDS.magnet.text, 'Playing this does not end your turn. Gain +1 snouts this round only.');
  assert.equal(CARDS.tusken_raider.cost, 3);
  assert.equal(CARDS.tusken_raider.rarity, 'C');
  assert.equal(CARDS.tusken_raider.atk, 3);
  assert.equal(CARDS.tusken_raider.hp, 3);
  assert.equal(CARDS.tusken_raider.text, 'After this attacks the Nest and survives, give this +2|+1.');
  assert.equal(CARDS.tusken_raider.leftmostOpenOnly, undefined);
  assert.equal(CARDS.matilda.text, 'Rally: gain +1 egg this round only.');
  assert.equal(CARDS.illusionist.text, 'Play: make an exact copy of a different target bird with half of its Atk|Hp, rounded up.');
  assert.equal(CARDS.dynamites.text, 'Deal -2 Hp to target enemy and -1 Hp to all other enemies.');
  assert.equal(CARDS.bubbles_jazz.text, 'All damage taken by this is reduced by 2.');
  assert.equal(CARDS.turbo_charge.text, 'Double the Atk of all pigs this round.');
  assert.equal(CARDS.hatchling_silver.text, 'Finale: make a 7|5 bird here.');
  assert.equal(CARDS.preistess.name, 'Priestess');
  assert.equal(CARDS.noble_sacrafice.name, 'Noble sacrifice');

  // 10 base-no-Atk units have undefined/null atk (distinct from base-Atk units reduced to 0)
  const pub = publicCards();
  const noAtkUnits = COLLECTIBLE_CARD_KEYS.filter(
    (k) => CARDS[k].type === 'unit' && pub[k].atk === null
  );
  assert.equal(noAtkUnits.length, 10);
  assert.equal(pub.ceremony_pig.atk, null);
  assert.equal(CARDS.ceremony_pig.hp, 3);
  assert.deepEqual(CARDS.ceremony_pig.traits, ['repel']);
});

test('starter decks reference only valid catalog keys and total 40 cards each', () => {
  for (const side of ['B', 'P'] as const) {
    let total = 0;
    for (const [key, qty] of DECKS[side].list) {
      assert.ok(CARDS[key], `Starter deck ${side} references unknown key ${key}`);
      assert.equal(CARDS[key].side, side);
      total += qty;
    }
    assert.equal(total, 40);
  }
});

test('wording updates: Leonard spelling, Energonicons, here, exact 8 Summon cards, from-hand listeners, target/any target sweep', () => {
  assert.equal(CARDS.leonard.name, 'Leonard');
  assert.equal(CARDS.lenoard, undefined);
  assert.equal(CARDS.energonicons.text, 'Deal -2 Hp to target pig, give target bird +1|+1, or give the Nest +3 Hp.');

  for (const key of COLLECTIBLE_CARD_KEYS) {
    assert.equal(
      /in its place/i.test(CARDS[key].text),
      false,
      `Card ${key} still says "in its place": ${CARDS[key].text}`
    );
    assert.equal(
      /\banything\b/i.test(CARDS[key].text),
      false,
      `Card ${key} still says "anything": ${CARDS[key].text}`
    );
    assert.equal(
      /\bhp\b/.test(CARDS[key].text),
      false,
      `Card ${key} still contains lowercase "hp": ${CARDS[key].text}`
    );
  }
  assert.equal(CARDS.mynhogs.text, 'Finale: deal -3 Hp to any birds in this lane.');
  assert.equal(CARDS.graveyard.text, 'After a non-token pig gets destroyed, make a 2|1 pig here.');
  assert.equal(CARDS.zombie_pig.text, 'Finale: make a 2|1 pig here.');
  assert.equal(CARDS.zombie_knight.text, 'Finale: make a 3|2 pig here.');
  assert.equal(CARDS.mighty_falcon.text, 'Recall target bird, then make a 4|3 bird here.');
  assert.equal(CARDS.painter_pig.text, 'Play: recall a different target pig. Make a pig with its Atk|Hp here.');
  assert.equal(CARDS.striped_bird.text, 'Finale: recall this.');
  assert.equal(CARDS.bunny_pig.text, 'Finale: put this at the bottom of your deck.');
  assert.equal(CARDS.cross_portal.text, 'You can play 1 pig to enter or during React this round. Draw a card.');
  assert.equal(CARDS.portal_technician.text, "You can play 1 pig to enter or during React each round. Play: this can't take damage this round.");
  assert.equal(CARDS.chain_lightning.text, 'Deal -3 Hp, -2 Hp, and -1 Hp to up to 3 different target enemies.');
  assert.equal(CARDS.piggy_air_force.text, 'Destroy, recall, and stun up to 3 target birds (one effect each).');
  assert.equal(CARDS.porcula.text, 'When this destroys a bird, draw a card.');
  assert.equal(CARDS.dark_shaman.text, 'When this destroys a bird, make a 1|2 pig.');
  assert.equal(CARDS.hambo.text, 'When a bird attacks a pig, deal -1 Hp to the Nest.');
  assert.equal(CARDS.warhog.text, 'After another pig attacks, deal -1 Hp to any birds in this lane.');

  const summonKeys = COLLECTIBLE_CARD_KEYS.filter((k) => /\bsummon\b/i.test(CARDS[k].text)).sort();
  assert.deepEqual(summonKeys, [
    'call_undead',
    'happy_birthday',
    'hot_dog_vendor',
    'join_the_pork_side',
    'recruit',
    'revive',
    'second_life',
    'secret_meeting',
  ]);
  assert.equal(/\bsummon\b/i.test(CARDS.melody.text), false);
  assert.equal(CARDS.hockey_matilda.text, 'After you play a card from your hand, draw a card.');
  assert.equal(CARDS.general_grunter.text, 'After you play a card from your hand, give this +2 Atk this round.');

  // Quantities use lowest/greatest instead of least/most
  assert.equal(CARDS.cobalt_plateaus.text, 'Finale: destroy the highest and lowest Atk pigs.');
  assert.equal(CARDS.monster_chuck.text, 'Play: stun the lowest Atk pig.');
  assert.equal(CARDS.dynamite_pig.text, 'When you play a Trick, deal -2 Hp to the lowest Hp enemy.');
  for (const key of COLLECTIBLE_CARD_KEYS) {
    assert.equal(/\bleast\b/i.test(CARDS[key].text), false, `Card ${key} still contains "least": ${CARDS[key].text}`);
  }
});
