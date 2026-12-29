import assert from 'node:assert/strict';
import test from 'node:test';
import { CARDS, publicCards, type PublicCard } from '../game/cards';
import { DECKS } from '../game/decks';
import {
  act,
  filterEventsForSide,
  newGame,
  putUnit,
  takeEvents,
  view,
  type GameState,
  type Side,
  type UnitView,
} from '../game/engine';
import {
  buildBoardInspectSequence,
  buildHandInspectSequence,
  getCardGlossaryItems,
  resolveLiveInspectItem,
} from './cardGlossary';

const PUB: Record<string, PublicCard> = publicCards();

test('getCardGlossaryItems matches exact user definitions and side-aware traits', () => {
  const knightItems = getCardGlossaryItems(PUB.knight);
  assert.deepEqual(
    knightItems.map((it) => it.id),
    ['trait:guard', 'trait:shielded']
  );
  assert.equal(knightItems[0].description, 'Pigs must be played in this lane, if able.');
  assert.equal(knightItems[1].description, 'all damage taken by this is reduced by 1.');

  const pigGuard = Object.values(PUB).find((c) => c.side === 'P' && c.traits.includes('guard'));
  assert.ok(pigGuard);
  assert.equal(
    getCardGlossaryItems(pigGuard).find((it) => it.id === 'trait:guard')?.description,
    'Birds must be played in this lane, if able.'
  );

  const birdPierce = Object.values(PUB).find((c) => c.side === 'B' && c.traits.includes('piercing'));
  assert.ok(birdPierce);
  assert.equal(
    getCardGlossaryItems(birdPierce).find((it) => it.id === 'trait:piercing')?.description,
    'when this attacks a pig, it also attacks the Castle.'
  );

  const pigPierce = Object.values(PUB).find((c) => c.side === 'P' && c.traits.includes('piercing'));
  assert.ok(pigPierce);
  assert.equal(
    getCardGlossaryItems(pigPierce).find((it) => it.id === 'trait:piercing')?.description,
    'when this attacks a bird, it also attacks the Nest.'
  );

  const pigRepel = Object.values(PUB).find((c) => c.side === 'P' && c.traits.includes('repel'));
  assert.ok(pigRepel);
  assert.equal(
    getCardGlossaryItems(pigRepel).find((it) => it.id === 'trait:repel')?.description,
    'On the round this is played, enemy Birds cannot enter this lane unless no other lanes are available.'
  );

  const birdRepel = Object.values(PUB).find((c) => c.side === 'B' && c.traits.includes('repel'));
  assert.ok(birdRepel);
  assert.equal(
    getCardGlossaryItems(birdRepel).find((it) => it.id === 'trait:repel')?.description,
    'On the round this is played, enemy Pigs cannot enter this lane unless no other lanes are available.'
  );

  // Bubble, Lifesteal (dynamic Nest/Castle), and Ward exact descriptions
  assert.equal(
    getCardGlossaryItems(PUB.red, { traits: ['bubble'] }).find((it) => it.id === 'trait:bubble')?.description,
    'The next time this would take damage, ignore it and remove Bubble.'
  );
  assert.equal(
    getCardGlossaryItems(PUB.red, { traits: ['lifesteal'] }).find((it) => it.id === 'trait:lifesteal')?.description,
    'When this deals damage, give your Nest that much Hp (up to its starting Hp).'
  );
  const pigCard = Object.values(PUB).find((c) => c.side === 'P' && c.type === 'unit');
  assert.ok(pigCard);
  assert.equal(
    getCardGlossaryItems(pigCard, { traits: ['lifesteal'] }).find((it) => it.id === 'trait:lifesteal')?.description,
    'When this deals damage, give your Castle that much Hp (up to its starting Hp).'
  );
  assert.equal(
    getCardGlossaryItems(PUB.red, { traits: ['ward'] }).find((it) => it.id === 'trait:ward')?.description,
    'Your opponent must pay the listed cost to target this with Tricks or Purple on-play abilities.'
  );
  assert.equal(
    getCardGlossaryItems(PUB.red, { traits: ['ward'] }).find((it) => it.id === 'trait:ward')?.wardBadge,
    'special'
  );
  const wardOneCard = { ...PUB.red, traits: ['ward' as const], ward: { kind: 'resource' as const, amount: 1 } };
  const wardOneItem = getCardGlossaryItems(wardOneCard).find((it) => it.id === 'trait:ward');
  assert.equal(wardOneItem?.label, 'Ward 1');
  assert.equal(wardOneItem?.wardBadge, '1');
  assert.equal(
    wardOneItem?.description,
    'Your opponent must pay 1 extra egg/snout to target this with Tricks or Purple on-play abilities.'
  );
});

test('getCardGlossaryItems covers triggers & keywords and omits Use:, Charges, Countdown', () => {
  const playCard = Object.values(PUB).find((c) => /\bPlay:/i.test(c.text));
  assert.ok(playCard);
  assert.equal(
    getCardGlossaryItems(playCard).find((it) => it.id === 'kw:play')?.description,
    'triggers once when this card is played (including via Summon or when made as a token).'
  );

  const rallyCard = Object.values(PUB).find((c) => /\bRally:/i.test(c.text));
  assert.ok(rallyCard);
  assert.equal(
    getCardGlossaryItems(rallyCard).find((it) => it.id === 'kw:rally')?.description,
    'triggers after a round begins.'
  );

  const finaleCard = Object.values(PUB).find((c) => /\bFinale:/i.test(c.text));
  assert.ok(finaleCard);
  assert.equal(
    getCardGlossaryItems(finaleCard).find((it) => it.id === 'kw:finale')?.description,
    'triggers when this is destroyed, resolving before it leaves the Battlefield.'
  );

  const recallCard = Object.values(PUB).find((c) => /\brecall\b/i.test(c.text));
  assert.ok(recallCard);
  assert.equal(
    getCardGlossaryItems(recallCard).find((it) => it.id === 'kw:recall')?.description,
    "remove all counters, then return it to the owner's hand. It cannot be played again this round. If the owner's hand is full, put it in their discard pile instead."
  );

  const stunCard = Object.values(PUB).find((c) => /\bstun/i.test(c.text));
  assert.ok(stunCard);
  assert.equal(
    getCardGlossaryItems(stunCard).find((it) => it.id === 'kw:stun')?.description,
    "can't attack this round."
  );

  // Countdown & Charge sigils should NOT emit Countdown/Charges glossary boxes
  const countdownSigil = PUB.energize;
  assert.ok(!getCardGlossaryItems(countdownSigil).some((it) => it.id === 'kw:countdown'));

  const chargeSigil = PUB.cloud_city;
  const chargeItems = getCardGlossaryItems(chargeSigil);
  assert.ok(chargeItems.some((it) => it.id === 'kw:auto_use'));
  assert.ok(!chargeItems.some((it) => it.id === 'kw:charge'));
  assert.ok(!chargeItems.some((it) => it.id === 'kw:use'));

  const questSigil = PUB.dagobah;
  const questItem = getCardGlossaryItems(questSigil).find((it) => it.id === 'kw:quest');
  assert.equal(questItem?.label, 'Quest & Reward');
  assert.equal(questItem?.description, 'Complete the Quest to gain the Reward and destroy this sigil.');

  // Live granted traits + live stunned status
  const liveItems = getCardGlossaryItems(PUB.red, { traits: ['piercing'], stunned: true });
  assert.ok(liveItems.some((it) => it.id === 'trait:piercing'));
  assert.ok(liveItems.some((it) => it.id === 'kw:stun'));

  // Non-keywords like Excess and React must not generate tooltips
  const excessCard = Object.values(PUB).find((c) => /\bexcess\b/i.test(c.text));
  assert.ok(excessCard);
  assert.ok(!getCardGlossaryItems(excessCard).some((it) => it.id === 'kw:excess'));
  const reactCard = Object.values(PUB).find((c) => /\breact\b/i.test(c.text));
  if (reactCard) {
    assert.ok(!getCardGlossaryItems(reactCard).some((it) => it.id === 'kw:react'));
  }

  // Copy & Exact copy tooltips clarify that copies create tokens
  const exactCopyItem = getCardGlossaryItems(PUB.illusionist).find((it) => it.id === 'kw:exact_copy');
  assert.equal(exactCopyItem?.label, 'Exact copy');
  assert.match(exactCopyItem?.description ?? '', /^creates a token/i);

  const copyItem = getCardGlossaryItems(PUB.duplication_station).find((it) => it.id === 'kw:copy');
  assert.equal(copyItem?.label, 'Copy');
  assert.match(copyItem?.description ?? '', /^creates a token/i);
  assert.ok(!getCardGlossaryItems(PUB.copypig).some((it) => it.id === 'kw:copy'));
});

function mkMockUnit(key: string, uid: number): UnitView {
  const def = CARDS[key];
  assert.ok(def, `unknown card key: ${key}`);
  return {
    uid,
    key,
    atk: def.atk ?? 1,
    hp: def.hp ?? 1,
    baseAtk: def.atk ?? 1,
    baseHp: def.hp ?? 1,
    token: !!def.token,
    stunned: false,
    pierce: !!def.traits?.includes('piercing'),
    guard: !!def.traits?.includes('guard'),
    repel: !!def.traits?.includes('repel'),
    shielded: !!def.traits?.includes('shielded'),
    effects: [],
  };
}

test('buildBoardInspectSequence follows exact left/right and inner-sigil-first ordering (Birds)', () => {
  const board = {
    me: {
      lanes: [mkMockUnit('red', 1), mkMockUnit('chuck', 2), null, mkMockUnit('bomb', 3)],
      sigils: [
        { key: 'energize', cd: 2, sigilType: 'countdown' as const }, // slot 0 = inner
        { key: 'sharp_beaks', cd: 3, sigilType: 'countdown' as const }, // slot 1 = outer
      ],
    },
    opp: {
      lanes: [mkMockUnit('small_pig', 4), mkMockUnit('knight_pig', 5), mkMockUnit('helmet_pig', 6), null],
      sigils: [
        { key: 'pig_pen', cd: 2, sigilType: 'countdown' as const }, // slot 0 = outer
        { key: 'battle_cry', cd: 1, sigilType: 'countdown' as const }, // slot 1 = inner
      ],
    },
  };

  const seq = buildBoardInspectSequence(board, 'B', PUB, { kind: 'unit', owner: 'me', lane: 1 });
  assert.deepEqual(
    seq.items.map((it) => it.id),
    [
      'sigil:me:1',
      'sigil:me:0',
      'unit:me:1',
      'unit:opp:1',
      'unit:opp:2',
      'unit:me:2',
      'unit:opp:3',
      'unit:me:4',
      'sigil:opp:1',
      'sigil:opp:0',
    ]
  );
  assert.equal(seq.startIndex, 2);
});

test('buildBoardInspectSequence skips straight to next lane opp priority when no enemy opposes, and mirrors for Pigs', () => {
  const board = {
    me: {
      lanes: [mkMockUnit('small_pig', 1), null, mkMockUnit('knight_pig', 2), mkMockUnit('helmet_pig', 3)],
      sigils: [null, null],
    },
    opp: {
      lanes: [null, mkMockUnit('red', 4), mkMockUnit('chuck', 5), null],
      sigils: [null, null],
    },
  };

  const seq = buildBoardInspectSequence(board, 'P', PUB, { kind: 'unit', owner: 'me', lane: 4 });
  assert.deepEqual(
    seq.items.map((it) => it.id),
    ['unit:me:4', 'unit:opp:3', 'unit:me:3', 'unit:opp:2', 'unit:me:1']
  );
  assert.equal(seq.startIndex, 0);
});

function mkMainGame(t0 = 0): GameState {
  const S = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 7, now: t0 });
  act(S, 'B', { type: 'mulligan', uids: [] }, t0 + 100);
  act(S, 'P', { type: 'mulligan', uids: [] }, t0 + 100);
  Object.assign(S, {
    round: 8,
    turn: 'B' as Side,
    first: 'B' as Side,
    passed: { B: false, P: false },
    eggs: { B: 20, P: 20 },
    maxEggs: { B: 20, P: 20 },
  });
  S.players.P.hp = 50;
  S.players.B.hand = [];
  S.players.P.hand = [];
  takeEvents(S);
  return S;
}

const give = (S: GameState, side: Side, key: string) => {
  const c = { uid: ++S.uidc, key };
  S.players[side].hand.push(c);
  return c.uid;
};

test('engine UnitView.effects tracks applied buffs, temporary buffs, and live passive auras', () => {
  const S = mkMainGame();

  const uSamba = give(S, 'B', 'samba_bird');
  const uRed = give(S, 'B', 'red');
  const uMatilda = give(S, 'B', 'altruistic_matilda');
  const uSeeds = give(S, 'B', 'super_seeds');
  const uSpaceEagle = give(S, 'B', 'space_eagle');

  assert.equal(act(S, 'B', { type: 'play', uid: uSamba, lane: 1 }, 200).ok, true);
  assert.equal(act(S, 'P', { type: 'pass' }, 250).ok, true);
  assert.equal(act(S, 'B', { type: 'play', uid: uRed, lane: 2 }, 300).ok, true);
  assert.equal(act(S, 'B', { type: 'play', uid: uMatilda, lane: 3 }, 400).ok, true);

  assert.equal(act(S, 'B', { type: 'play', uid: uSeeds }, 500).ok, true);
  assert.equal(act(S, 'B', { type: 'choose', key: 'u:B:2' }, 600).ok, true);
  assert.equal(act(S, 'B', { type: 'play', uid: uSpaceEagle, lane: 4 }, 700).ok, true);

  const pv = view(S, 'B');
  const redView = pv.me.lanes[1];
  const eagleView = pv.me.lanes[3];
  assert.ok(redView);
  assert.ok(eagleView);

  const redSources = redView.effects.map((e) => e.source);
  assert.ok(redSources.includes('Super seeds'));
  assert.ok(redSources.includes('Samba bird'));
  assert.ok(redSources.includes('Altruistic Matilda'));
  assert.equal(redView.atk, (CARDS.red.atk ?? 0) + 2 + 2);

  assert.ok(eagleView.effects.some((e) => e.source === 'Space Eagle' && e.temporary));
  assert.equal(eagleView.atk, (CARDS.space_eagle.atk ?? 0) + 2 + 2);

  // Pass Birds -> skip reactEntry if prompted -> combat & roundEnd run
  assert.equal(act(S, 'B', { type: 'pass' }, 900).ok, true);
  if (S.phase === 'reactEntry' && S.turn) {
    assert.equal(act(S, S.turn, { type: 'react', enter: false }, 950).ok, true);
  }

  const pvAfter = view(S, 'B');
  const redAfter = pvAfter.me.lanes[1];
  const eagleAfter = pvAfter.me.lanes[3];
  assert.ok(redAfter);
  assert.ok(eagleAfter);
  assert.ok(redAfter.effects.some((e) => e.source === 'Super seeds'));
  assert.ok(redAfter.effects.some((e) => e.source === 'Samba bird'));
  assert.ok(!eagleAfter.effects.some((e) => e.source === 'Space Eagle'));
  assert.equal(eagleAfter.atk, (CARDS.space_eagle.atk ?? 0) + 2);
});

test('2 Cloud citys both trigger (+1|+1 and -1 charge each) on played birds AND Gary tokens', () => {
  const S = mkMainGame();
  const uCC1 = give(S, 'B', 'cloud_city');
  const uCC2 = give(S, 'B', 'cloud_city');
  const uGary = give(S, 'B', 'gary');

  assert.equal(act(S, 'B', { type: 'play', uid: uCC1 }, 200).ok, true);
  assert.equal(act(S, 'P', { type: 'pass' }, 250).ok, true);
  assert.equal(act(S, 'B', { type: 'play', uid: uCC2 }, 300).ok, true);

  // Both Cloud citys start at 4 charges
  assert.equal(S.players.B.sigils[0]?.cd, 4);
  assert.equal(S.players.B.sigils[1]?.cd, 4);

  // Play Gary in lane 1 -> per B.3.1, Gary's Purple Play: ability resolves BEFORE Cloud city triggers on Gary,
  // so Gary pauses at base stats (4|4) and both Cloud citys still have 4 charges while prompting for Gary's 1st token.
  assert.equal(act(S, 'B', { type: 'play', uid: uGary, lane: 1 }, 400).ok, true);
  assert.equal(S.players.B.lanes[0]?.atk, CARDS.gary.atk ?? 0);
  assert.equal(S.players.B.lanes[0]?.hp, CARDS.gary.hp ?? 0);
  assert.equal(S.players.B.sigils[0]?.cd, 4);
  assert.equal(S.players.B.sigils[1]?.cd, 4);

  // Place Gary's 1st token in lane 2 -> BOTH Cloud citys buff it (+2|+2 -> 3|3) and drop to 3 charges!
  assert.ok(S.pending && S.pending.side === 'B');
  assert.equal(act(S, 'B', { type: 'choose', key: 'l:2' }, 500).ok, true);
  assert.equal(S.players.B.lanes[1]?.key, 'bird_1_1');
  assert.equal(S.players.B.lanes[1]?.atk, 3);
  assert.equal(S.players.B.lanes[1]?.hp, 3);
  assert.equal(S.players.B.sigils[0]?.cd, 3);
  assert.equal(S.players.B.sigils[1]?.cd, 3);

  // Place Gary's 2nd token in lane 3 -> BOTH Cloud citys buff the 2nd token (+2|+2 -> 3|3, charges 2),
  // then Gary's Play: finishes so BOTH Cloud citys buff Gary (+2|+2 -> 6|6) and drop to 1 charge!
  assert.ok(S.pending && S.pending.side === 'B');
  assert.equal(act(S, 'B', { type: 'choose', key: 'l:3' }, 600).ok, true);
  assert.equal(S.players.B.lanes[2]?.key, 'bird_1_1');
  assert.equal(S.players.B.lanes[2]?.atk, 3);
  assert.equal(S.players.B.lanes[2]?.hp, 3);
  assert.equal(S.players.B.lanes[0]?.atk, (CARDS.gary.atk ?? 0) + 2);
  assert.equal(S.players.B.lanes[0]?.hp, (CARDS.gary.hp ?? 0) + 2);
  assert.equal(S.players.B.sigils[0]?.cd, 1);
  assert.equal(S.players.B.sigils[1]?.cd, 1);
});

test('2 Graveyards only spawn ONE 2|1 pig in the destroyed lane; 2nd fizzles instead of spilling over', () => {
  const S = mkMainGame();
  const uG1 = give(S, 'P', 'graveyard');
  const uG2 = give(S, 'P', 'graveyard');
  const uBomb = give(S, 'B', 'egg_bomb');

  // Switch turn to P to play 2 Graveyards, plus put a non-token Small pig in lane 2
  S.turn = 'P';
  assert.equal(act(S, 'P', { type: 'play', uid: uG1 }, 200).ok, true);
  assert.equal(act(S, 'B', { type: 'pass' }, 250).ok, true);
  assert.equal(act(S, 'P', { type: 'play', uid: uG2 }, 300).ok, true);
  putUnit(S, 'P', 2, 'small_pig', { token: false });

  // Give turn back to B to destroy Small pig in lane 2 with Egg bomb
  S.passed.B = false;
  S.turn = 'B';
  assert.equal(act(S, 'B', { type: 'play', uid: uBomb }, 400).ok, true);
  assert.equal(act(S, 'B', { type: 'choose', key: 'u:P:2' }, 450).ok, true);

  // Only lane 2 should have a 2|1 pig token; lanes 1, 3, 4 MUST remain empty!
  assert.equal(S.players.P.lanes[0], null);
  assert.equal(S.players.P.lanes[1]?.key, 'pig_2_1');
  assert.equal(S.players.P.lanes[2], null);
  assert.equal(S.players.P.lanes[3], null);
});

test('Recalled card cannot be played again that round and is flagged unplayable/recalledThisRound in PlayerView', () => {
  const S = mkMainGame();
  putUnit(S, 'B', 1, 'red', { token: false });
  const chuckUid = give(S, 'B', 'chuck');
  const trampUid = give(S, 'P', 'trampoline');

  // Pigs play Trampoline recalling Bird's Red back to Bird's hand
  S.turn = 'P';
  assert.equal(act(S, 'P', { type: 'play', uid: trampUid, target: 'u:B:1' }, 200).ok, true);

  // Now it's Bird's turn in the same round with 10 eggs
  assert.equal(S.turn, 'B');
  const bv = view(S, 'B');
  const recalledRed = bv.me.hand.find((h) => h.key === 'red');
  const playableChuck = bv.me.hand.find((h) => h.uid === chuckUid);
  assert.ok(recalledRed);
  assert.ok(playableChuck);
  assert.equal(recalledRed.ok, false, 'Recalled Red must be unplayable (grayed out) this round');
  assert.equal(recalledRed.recalledThisRound, true, 'Recalled Red is flagged recalledThisRound');
  assert.equal(playableChuck.ok, true, 'Other affordable cards in hand remain playable');
  assert.equal(playableChuck.recalledThisRound, undefined);

  // Hand inspection shows the temporary Recalled effect
  const inspectSeq = buildHandInspectSequence(bv, PUB, recalledRed.uid);
  const inspected = inspectSeq.items[inspectSeq.startIndex];
  assert.ok(inspected.effects?.some((e) => e.source === 'Recalled'));

  // Next round, Red becomes playable again and recalledThisRound clears
  S.round += 1;
  const bvNext = view(S, 'B');
  const redNext = bvNext.me.hand.find((h) => h.uid === recalledRed.uid);
  assert.equal(redNext?.ok, true);
  assert.equal(redNext?.recalledThisRound, undefined);
});

test('Red, the hero emits live handCost updates on play, summon, combat deaths, and recall; side-filtered privately', () => {
  const S = mkMainGame();
  const heroUid = give(S, 'B', 'red_the_hero');
  const boulderUid = give(S, 'B', 'boulder_bros');
  takeEvents(S);

  // Playing Boulder bros puts Boulder bros in lane 1 (7 -> 6) and prompts for token lane; picking lane 2 drops cost (6 -> 5)
  assert.equal(act(S, 'B', { type: 'play', uid: boulderUid, lane: 1 }, 100).ok, true);
  assert.equal(act(S, 'B', { type: 'choose', key: 'l:2' }, 120).ok, true);
  const playEvs = takeEvents(S);
  const heroPlayCosts = playEvs
    .filter((e) => e.k === 'handCost' && e.side === 'B')
    .map((e) => e.handCosts?.[heroUid]);
  assert.deepEqual(heroPlayCosts, [6, 5], 'Red, the hero cost should step 7 -> 6 -> 5 as unit and token enter');

  // Side filtering must strip Bird handCost events from Pig opponent
  const pigFiltered = filterEventsForSide(playEvs, 'P');
  assert.equal(pigFiltered.some((e) => e.k === 'handCost' && e.side === 'B'), false);

  // Put enemy pigs in lanes 1 and 2 to trade and destroy units across Combat lanes
  S.turn = 'P';
  const pig1Uid = give(S, 'P', 'minion_pig');
  assert.equal(act(S, 'P', { type: 'play', uid: pig1Uid, lane: 1 }, 200).ok, true);
  const pigEnterEvs = takeEvents(S);
  assert.equal(
    pigEnterEvs.find((e) => e.k === 'handCost' && e.side === 'B')?.handCosts?.[heroUid],
    4,
    'Playing an enemy pig immediately drops Red, the hero cost from 5 to 4'
  );

  // Give both sides lethal trades in lane 1 and lane 2, then resolve Combat
  const pig2 = putUnit(S, 'P', 2, 'minion_pig', { token: false });
  assert.ok(pig2);
  S.players.B.lanes[0]!.atk = 5;
  S.players.B.lanes[0]!.hp = 1;
  S.players.P.lanes[0]!.atk = 5;
  S.players.P.lanes[0]!.hp = 1;
  S.players.B.lanes[1]!.atk = 5;
  S.players.B.lanes[1]!.hp = 1;
  S.players.P.lanes[1]!.atk = 5;
  S.players.P.lanes[1]!.hp = 1;
  takeEvents(S);

  // Both sides pass (and decline React if offered) to trigger Combat
  S.turn = 'B';
  assert.equal(act(S, 'B', { type: 'pass' }, 300).ok, true);
  assert.equal(act(S, 'P', { type: 'pass' }, 350).ok, true);
  if (S.phase === 'reactEntry') {
    assert.equal(act(S, S.turn, { type: 'react', enter: false }, 380).ok, true);
  }
  const combatEvs = takeEvents(S);
  const combatHeroCosts = combatEvs
    .filter((e) => e.k === 'handCost' && e.side === 'B')
    .map((e) => e.handCosts?.[heroUid]);
  // As all 4 units die across lanes 1 & 2, Red, the hero's cost must tick up progressively all the way back to 7
  assert.ok(combatHeroCosts.length >= 2, `Multiple live handCost events should fire during Combat as units die, got: ${JSON.stringify(combatHeroCosts)}`);
  assert.equal(combatHeroCosts[combatHeroCosts.length - 1], 7, 'Final cost after board wipe must return to 7');
  for (let i = 1; i < combatHeroCosts.length; i++) {
    assert.ok((combatHeroCosts[i] ?? 0) >= (combatHeroCosts[i - 1] ?? 0), 'Cost should monotonically rise as units die');
  }
});

test('Full-card inspect shows live modified cost + base cost tooltip in hand, but printed base cost on battlefield', () => {
  const S = mkMainGame();
  const heroUid = give(S, 'B', 'red_the_hero');
  putUnit(S, 'B', 1, 'red', { token: false });
  putUnit(S, 'P', 1, 'minion_pig', { token: false });
  const bv = view(S, 'B');

  // In hand: Red, the hero should show live discounted cost (5) and note printed base cost (7 eggs) in tooltip
  const handSeq = buildHandInspectSequence(bv, PUB, heroUid);
  const handItem = handSeq.items[handSeq.startIndex];
  assert.equal(handItem.cost, 5);
  assert.ok(
    handItem.effects?.some((ef) => ef.source === 'Cost modifier' && ef.text.includes('-2') && ef.text.includes('base cost: 7')),
    `Expected cost modifier tooltip noting base cost 7, got: ${JSON.stringify(handItem.effects)}`
  );

  // Live override while animating updates ZoomModal hand item immediately
  const liveItem = resolveLiveInspectItem(handItem, bv, { me: bv.me, opp: bv.opp }, PUB, { [heroUid]: 6 });
  assert.equal(liveItem.cost, 6);
  assert.ok(
    liveItem.effects?.some((ef) => ef.text.includes('-1') && ef.text.includes('base cost: 7')),
    `Expected live updated cost modifier tooltip, got: ${JSON.stringify(liveItem.effects)}`
  );

  // On battlefield: Red, the hero must NOT carry modified play cost (cost must be undefined -> printed base cost 7)
  putUnit(S, 'B', 2, 'red_the_hero', { token: false });
  const bvBoard = view(S, 'B');
  const boardSeq = buildBoardInspectSequence(
    { me: bvBoard.me, opp: bvBoard.opp },
    'B',
    PUB,
    { kind: 'unit', owner: 'me', lane: 2 }
  );
  const boardHero = boardSeq.items[boardSeq.startIndex];
  assert.equal(boardHero.key, 'red_the_hero');
  assert.equal(boardHero.cost, undefined, 'Battlefield unit full card must use printed base cost');
});


