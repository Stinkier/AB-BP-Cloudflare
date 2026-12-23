import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, type Side } from './cards';
import { DECKS } from './decks';
import { act, costOf, effHp, newGame, putSigil, putUnit, view, type GameState } from './engine';
import { scaleAnimMs } from '../utils/animSpeed';

function mk(round = 6, turn: Side = 'B'): GameState {
  const S = newGame({
    seed: 42,
    now: 0,
    noTimer: true,
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
  });
  ok(act(S, 'B', { type: 'mulligan', uids: [] }, 10));
  ok(act(S, 'P', { type: 'mulligan', uids: [] }, 20));
  S.phase = 'play';
  S.round = round;
  S.turn = turn;
  S.first = turn;
  S.passed = { B: false, P: false };
  S.eggs = { B: round + 4, P: round + 4 };
  S.maxEggs = { B: round + 4, P: round + 4 };
  S.players.B.hand = [];
  S.players.P.hand = [];
  S.players.B.lanes = [null, null, null, null];
  S.players.P.lanes = [null, null, null, null];
  S.players.B.sigils = [null, null];
  S.players.P.sigils = [null, null];
  S.events = [];
  return S;
}

function give(S: GameState, side: Side, key: string): number {
  const uid = ++S.uidc;
  S.players[side].hand.push({ uid, key });
  return uid;
}

function ok(r: { ok: boolean; error?: string }, msg?: string) {
  assert.equal(r.ok, true, msg || `expected ok, got error: ${r.error}`);
}

function resolveAll(S: GameState, limit = 20) {
  let guard = 0;
  while (S.pending && guard++ < limit) {
    ok(act(S, S.pending.side, { type: 'choose', key: S.pending.options[0].key }, 2000 + guard));
  }
  assert.equal(S.pending, null, 'pending prompts should resolve cleanly');
}

function advanceCombat(S: GameState, t0 = 500) {
  let t = t0;
  if (S.phase === 'play' && S.turn) {
    ok(act(S, S.turn, { type: 'pass' }, t++));
    if (S.phase === 'play' && S.turn) {
      ok(act(S, S.turn, { type: 'pass' }, t++));
    }
  }
  let guard = 0;
  while (S.phase === 'reactEntry' && S.turn && guard++ < 4) {
    ok(act(S, S.turn, { type: 'react', enter: false }, t++));
  }
  resolveAll(S);
}

test('Token cards have no "Token." body text while keeping real ability text', () => {
  const tokens = Object.entries(CARDS).filter(([, c]) => c.token);
  assert.ok(tokens.length >= 25, 'expected token definitions');
  for (const [key, card] of tokens) {
    assert.equal(/\bToken\./i.test(card.text), false, `${key} should not contain "Token." in body text`);
    if (key === 'pig_3_3_pharaoh') {
      assert.equal(card.text, 'Finale: make a 2|1 pig here.');
    } else {
      assert.equal(card.text, '', `${key} should have empty body text`);
    }
  }
});

test('Trash collector pig emits reveal + drawn card key, while normal draws hide card key', () => {
  const S = mk(4, 'P');
  const topKey = 'dynamite';
  S.players.P.deck.push({ uid: ++S.uidc, key: topKey });
  const tcUid = give(S, 'P', 'trash_collector_pig');
  S.events = [];

  ok(act(S, 'P', { type: 'play', uid: tcUid, lane: 1 }, 100));
  const revealEv = S.events.find((e) => e.k === 'draw' && e.side === 'P');
  assert.ok(revealEv, 'Trash collector pig emits a draw event');
  assert.equal(revealEv?.reveal, true, 'Trash collector pig marks draw event as revealed');
  assert.equal(revealEv?.key, topKey, 'Trash collector pig exposes drawn card key for Bird player');

  // Non-reveal draw must NOT leak key or set reveal
  S.turn = 'P';
  S.events = [];
  S.players.P.deck.push({ uid: ++S.uidc, key: 'cabbage' });
  const chrUid = give(S, 'P', 'chronicler_pig');
  ok(act(S, 'P', { type: 'play', uid: chrUid, lane: 2 }, 101));
  const normalEv = S.events.find((e) => e.k === 'draw' && e.side === 'P');
  assert.ok(normalEv, 'Chronicler pig emits a draw event');
  assert.equal(normalEv?.reveal, undefined, 'normal draw must not set reveal');
  assert.equal(normalEv?.key, undefined, 'normal draw must not leak card key');
});

test('Eagle detector deals -1 Hp to tokens created via token, makeToken, and dramaticEntrance', () => {
  // 1) TASKS.token (surviving): Energize creates a 2|3 bird token -> Eagle detector deals -1 Hp (down to 2 Hp)
  const S1 = mk(6, 'B');
  putSigil(S1, 'P', 0, 'eagle_dectector');
  const enUid = give(S1, 'B', 'energize');
  ok(act(S1, 'B', { type: 'play', uid: enUid }, 100));
  ok(act(S1, 'B', { type: 'choose', key: 'l:2' }, 101));
  const energizeTok = S1.players.B.lanes[1];
  assert.ok(energizeTok, '2|3 bird token created in lane 2');
  assert.equal(effHp(S1, 'B', energizeTok!), 2, 'Eagle detector dealt -1 Hp to Energize token');

  // 1b) TASKS.token (lethal on 1-Hp token): Boulder bros creates a 1|1 bird token -> Eagle detector destroys it
  const S1b = mk(6, 'B');
  putSigil(S1b, 'P', 0, 'eagle_dectector');
  const bbUid = give(S1b, 'B', 'boulder_bros');
  ok(act(S1b, 'B', { type: 'play', uid: bbUid, lane: 1 }, 100));
  ok(act(S1b, 'B', { type: 'choose', key: 'l:2' }, 101));
  assert.equal(S1b.players.B.lanes[1], null, 'Eagle detector destroyed 1|1 Boulder bros token');

  // 2) TASKS.token (here: true Finale): Spies (1|1) dies to Eagle detector -> Finale spawns 2|1 bird here -> Eagle detector destroys it too!
  const S2 = mk(6, 'B');
  putSigil(S2, 'P', 0, 'eagle_dectector');
  const spUid = give(S2, 'B', 'spies');
  ok(act(S2, 'B', { type: 'play', uid: spUid, lane: 1 }, 100));
  assert.equal(S2.players.B.lanes[0], null, 'Eagle detector destroyed Spies AND its 2|1 Finale token');

  // 3) TASKS.dramaticEntrance: creates 1|1 bird token -> Eagle detector kills it AND Dramatic entrance respects Umbrella pig trick immunity!
  const S3 = mk(6, 'B');
  putSigil(S3, 'P', 0, 'eagle_dectector');
  putUnit(S3, 'P', 1, 'umbrella_pig');
  const deUid = give(S3, 'B', 'dramatic_entrance');
  ok(act(S3, 'B', { type: 'play', uid: deUid }, 100));
  ok(act(S3, 'B', { type: 'choose', key: 'l:1' }, 101));
  assert.equal(S3.players.B.lanes[0], null, 'Eagle detector destroys Dramatic entrance 1|1 bird token');
  assert.equal(effHp(S3, 'P', S3.players.P.lanes[0]!), CARDS.umbrella_pig.hp, 'Umbrella pig is unaffected by Dramatic entrance trick damage');

  // 4) TASKS.makeToken: Call in the flock makes two 2|2 bird tokens -> Eagle detector deals -1 Hp to both (down to 1 Hp)!
  const S4 = mk(6, 'B');
  putSigil(S4, 'P', 0, 'eagle_dectector');
  const cifUid = give(S4, 'B', 'call_in_the_flock');
  ok(act(S4, 'B', { type: 'play', uid: cifUid }, 100));
  ok(act(S4, 'B', { type: 'choose', key: 'l:1' }, 101));
  ok(act(S4, 'B', { type: 'choose', key: 'l:2' }, 102));
  assert.equal(effHp(S4, 'B', S4.players.B.lanes[0]!), 1, 'Eagle detector dealt -1 Hp to first Call in the flock 2|2 token');
  assert.equal(effHp(S4, 'B', S4.players.B.lanes[1]!), 1, 'Eagle detector dealt -1 Hp to second Call in the flock 2|2 token');

  // 5) onAllyPlayed also fires for TASKS.token (Arianna gets +1 Atk for Gary +1 Atk for each of its two 1|1 tokens = +3 Atk)
  const S5 = mk(6, 'B');
  putUnit(S5, 'B', 1, 'arianna');
  const garyUid = give(S5, 'B', 'gary');
  ok(act(S5, 'B', { type: 'play', uid: garyUid, lane: 4 }, 100));
  ok(act(S5, 'B', { type: 'choose', key: 'l:2' }, 101));
  // Lane 3 is the only remaining open lane, so token 2 auto-places there
  assert.equal(S5.players.B.lanes[0]?.atk, (CARDS.arianna.atk ?? 2) + 3, 'Arianna triggers onAllyPlayed for Gary and both tokens created via TASKS.token');
});

test('Copypig keeps its card identity on board, recall, discard, and bottom-deck while copying target abilities', () => {
  // 1) Copying Chemist pig: keeps key="copypig", grants adjacent pig Piercing, returns as "copypig" when recalled
  const S1 = mk(8, 'P');
  putUnit(S1, 'P', 1, 'chemist_pig');
  putUnit(S1, 'P', 3, 'small_pig');
  const cp1 = give(S1, 'P', 'copypig');
  ok(act(S1, 'P', { type: 'play', uid: cp1, lane: 2 }, 100));
  ok(act(S1, 'P', { type: 'choose', key: 'u:P:1' }, 101));

  const cpUnit = S1.players.P.lanes[1]!;
  assert.equal(cpUnit.key, 'copypig', 'Copypig retains key copypig on board');
  assert.equal(cpUnit.copiedKey, 'chemist_pig', 'Copypig records copiedKey chemist_pig');
  const vP = view(S1, 'P');
  assert.equal(vP.me.lanes[2]?.pierce, true, 'Copypig copying Chemist pig gives adjacent Small pig Piercing');

  // Recall Copypig via Monster Red -> hand receives copypig, NOT chemist_pig!
  S1.turn = 'B';
  const recallBird = give(S1, 'B', 'monster_red');
  ok(act(S1, 'B', { type: 'play', uid: recallBird, lane: 1 }, 102));
  ok(act(S1, 'B', { type: 'choose', key: 'u:P:2' }, 103));
  assert.equal(S1.players.P.lanes[1], null, 'Copypig left the board');
  assert.equal(S1.players.P.hand.some((c) => c.key === 'copypig'), true, 'Recalled Copypig returns to hand as copypig');
  assert.equal(S1.players.P.hand.some((c) => c.key === 'chemist_pig'), false, 'Recalled Copypig must NOT become chemist_pig');

  // 2) Copying Leprechaun pig: triggers Leprechaun pig Finale (draw 1) AND goes to discard as "copypig"!
  const S2 = mk(8, 'P');
  putUnit(S2, 'P', 1, 'leprechaun_pig');
  const cp2 = give(S2, 'P', 'copypig');
  ok(act(S2, 'P', { type: 'play', uid: cp2, lane: 2 }, 200));
  assert.equal(S2.players.P.lanes[1]?.copiedKey, 'leprechaun_pig');
  const handBeforeDeath = S2.players.P.hand.length;
  S2.turn = 'B';
  const killUid = give(S2, 'B', 'hammer'); // deals 3 damage
  ok(act(S2, 'B', { type: 'play', uid: killUid }, 201));
  ok(act(S2, 'B', { type: 'choose', key: 'u:P:2' }, 202));
  assert.equal(S2.players.P.lanes[1], null, 'Copypig was destroyed');
  assert.equal(S2.players.P.hand.length, handBeforeDeath + 1, 'Copypig triggered copied Leprechaun pig Finale draw');
  assert.equal(S2.players.P.discard.some((c) => c.key === 'copypig'), true, 'Destroyed Copypig goes to discard as copypig');
  assert.equal(S2.players.P.discard.some((c) => c.key === 'leprechaun_pig'), false, 'Destroyed Copypig must NOT be leprechaun_pig in discard');

  // 3) Copying Chef pig: reduces Pig Trick costs by 1 while on board
  const S3 = mk(8, 'P');
  putUnit(S3, 'P', 1, 'chef_pig');
  const cp3 = give(S3, 'P', 'copypig');
  ok(act(S3, 'P', { type: 'play', uid: cp3, lane: 2 }, 300));
  // Both Chef pig and Copypig (copying Chef pig) reduce Pig Trick cost by 1 each => -2 total
  const discounted = costOf(S3, 'P', { key: 'survival_of_the_fittest' });
  assert.equal(discounted, Math.max(1, CARDS.survival_of_the_fittest.cost - 2), 'Copypig copies Chef pig trick cost aura');

  // 4) Copying Bunny pig: Finale puts "copypig" at bottom of deck (not bunny_pig!)
  const S4 = mk(8, 'P');
  putUnit(S4, 'P', 1, 'bunny_pig');
  const cp4 = give(S4, 'P', 'copypig');
  ok(act(S4, 'P', { type: 'play', uid: cp4, lane: 2 }, 400));
  S4.turn = 'B';
  const zapUid = give(S4, 'B', 'hammer');
  ok(act(S4, 'B', { type: 'play', uid: zapUid }, 401));
  ok(act(S4, 'B', { type: 'choose', key: 'u:P:2' }, 402));
  assert.equal(S4.players.P.deck[0]?.key, 'copypig', 'Bunny-copied Copypig goes to bottom of deck as copypig');

  // 5) "a different target pig" prevents targeting another Copypig (no infinite loop!)
  const S5 = mk(8, 'P');
  putUnit(S5, 'P', 1, 'copypig');
  const cp5 = give(S5, 'P', 'copypig');
  ok(act(S5, 'P', { type: 'play', uid: cp5, lane: 2 }, 500));
  assert.equal(S5.pending, null, 'Copypig must NOT target another Copypig');
  assert.equal(S5.players.P.lanes[1]?.copiedKey, undefined, 'Second Copypig has no copiedKey when only another Copypig is on board');

  // 6) Gains traits (base + granted) and triggers target pig's Play: ability (e.g., Desert pig -2 Atk to enemy bird)
  const S6 = mk(8, 'P');
  const ter = putUnit(S6, 'B', 1, 'terence')!;
  const startAtk = ter.atk;
  const dp = putUnit(S6, 'P', 1, 'desert_pig')!;
  dp.grantedTraits = ['guard', 'shielded'];
  const cp6 = give(S6, 'P', 'copypig');
  ok(act(S6, 'P', { type: 'play', uid: cp6, lane: 2 }, 600));
  // Auto-targets sole different pig (Desert pig), triggers Desert pig Play: (auto-targets sole enemy bird Terence)
  const cp6Unit = S6.players.P.lanes[1]!;
  assert.equal(cp6Unit.copiedKey, 'desert_pig');
  assert.equal(cp6Unit.grantedTraits?.includes('guard'), true, 'Copypig gained target pig Guard trait');
  assert.equal(cp6Unit.grantedTraits?.includes('shielded'), true, 'Copypig gained target pig Shielded trait');
  assert.equal(S6.players.B.lanes[0]?.atk, Math.max(0, startAtk - 2), 'Copypig triggered Desert pig Play: ability (-2 Atk to Terence)');
});

test('Arena Terence makes BOTH players draw 2 cards', () => {
  const S = mk(6, 'B');
  const bBefore = S.players.B.hand.length;
  const pBefore = S.players.P.hand.length;
  const atUid = give(S, 'B', 'arena_terence');
  ok(act(S, 'B', { type: 'play', uid: atUid, lane: 1 }, 100));
  assert.equal(S.players.B.hand.length, bBefore + 2, 'Birds drew 2 cards');
  assert.equal(S.players.P.hand.length, pBefore + 2, 'Pigs also drew 2 cards');
});

test('Duplication station summons the copied bird even when 2+ lanes are open', () => {
  const S = mk(6, 'B');
  putSigil(S, 'B', 0, 'duplication_station');
  const redUid = give(S, 'B', 'red');
  ok(act(S, 'B', { type: 'play', uid: redUid, lane: 1 }, 100));
  // Lanes 2, 3, 4 are open -> Duplication station prompts for a lane and MUST summon Red there!
  assert.ok(S.pending && S.pending.side === 'B', 'Duplication station prompts for lane when multiple lanes open');
  ok(act(S, 'B', { type: 'choose', key: 'l:3' }, 101));
  assert.equal(S.players.B.lanes[2]?.key, 'red', 'Duplication station summoned a copy of Red in lane 3');
  assert.equal(S.players.B.sigils[0], null, 'Duplication station was destroyed after triggering');
});

test('Porcula and Dark shaman only trigger when THEY destroy a bird, not from other kills', () => {
  const S = mk(8, 'P');
  putUnit(S, 'P', 1, 'porcula');
  putUnit(S, 'P', 2, 'dark_shaman');
  putUnit(S, 'B', 3, 'bird_1_1'); // 1|1 bird in lane 3
  const handBefore = S.players.P.hand.length;

  // Destroy bird_1_1 with Dynamite (NOT Porcula or Dark shaman)
  const dynUid = give(S, 'P', 'dynamite');
  ok(act(S, 'P', { type: 'play', uid: dynUid }, 100));
  ok(act(S, 'P', { type: 'choose', key: 'u:B:3' }, 101));
  assert.equal(S.players.B.lanes[2], null, 'Bird token destroyed by Dynamite');
  assert.equal(S.players.P.hand.length, handBefore, 'Porcula must NOT draw when Dynamite kills a bird');
  assert.equal(S.players.P.lanes[2], null, 'Dark shaman must NOT make a token when Dynamite kills a bird');

  // Now put 1|1 birds in front of Porcula (lane 1) and Dark shaman (lane 2) and run combat
  putUnit(S, 'B', 1, 'bird_1_1');
  putUnit(S, 'B', 2, 'bird_1_1');
  advanceCombat(S, 200);
  // Both Birds & Pigs also drew 1 card on start of next round, so check Porcula draw (+2 total) & Dark shaman token!
  assert.ok(
    S.players.P.lanes.some((u) => u && u.key === 'pig_1_2'),
    'Dark shaman made a 1|2 pig token when it destroyed a bird in combat'
  );
  assert.ok(
    S.players.P.hand.length >= handBefore + 2,
    'Porcula drew a card when it destroyed a bird in combat'
  );
});

test('Very angry gives +2 Atk to all multi-target attackers and +3 Atk to single-target birds', () => {
  const S = mk(10, 'B');
  S.eggs.B = 20;
  const red = putUnit(S, 'B', 1, 'red')!; // single-target (1|3)
  const blues = putUnit(S, 'B', 2, 'blues')!; // attackAdjacentLanes (1|5)
  const sb = putUnit(S, 'B', 3, 'space_bubbles')!; // cleaveRightUnit (3|3)
  const mage = putUnit(S, 'B', 4, 'mage')!; // attackAllLanes (1|2)

  const va1 = give(S, 'B', 'very_angry');
  ok(act(S, 'B', { type: 'play', uid: va1 }, 100));
  ok(act(S, 'B', { type: 'choose', key: 'u:B:1' }, 101));
  assert.equal(red.atk, (CARDS.red.atk ?? 2) + 3, 'Single-target Red gets +3 Atk');

  S.turn = 'B';
  const va2 = give(S, 'B', 'very_angry');
  ok(act(S, 'B', { type: 'play', uid: va2 }, 102));
  ok(act(S, 'B', { type: 'choose', key: 'u:B:2' }, 103));
  assert.equal(blues.atk, (CARDS.blues.atk ?? 1) + 2, 'Multi-target Blues gets +2 Atk');

  S.turn = 'B';
  const va3 = give(S, 'B', 'very_angry');
  ok(act(S, 'B', { type: 'play', uid: va3 }, 104));
  ok(act(S, 'B', { type: 'choose', key: 'u:B:3' }, 105));
  assert.equal(sb.atk, (CARDS.space_bubbles.atk ?? 3) + 2, 'Cleave Space bubbles gets +2 Atk');

  S.turn = 'B';
  const va4 = give(S, 'B', 'very_angry');
  ok(act(S, 'B', { type: 'play', uid: va4 }, 106));
  ok(act(S, 'B', { type: 'choose', key: 'u:B:4' }, 107));
  assert.equal(mage.atk, (CARDS.mage.atk ?? 1) + 2, 'All-lane Mage gets +2 Atk');
});

test('onAttackBase triggers even when Altruistic Matilda shields the Nest to 0 damage', () => {
  const S = mk(6, 'P');
  // Altruistic Matilda in lane 4 shields Nest (-1 damage taken)
  putUnit(S, 'B', 4, 'altruistic_matilda');
  // TIE fighter pilot (1|2, "When this attacks the Nest, draw a card.") in open lane 1
  putUnit(S, 'P', 1, 'tie_fighter_pilot');
  const pHandBefore = S.players.P.hand.length;
  const nestHpBefore = S.players.B.hp;

  advanceCombat(S, 100);

  // Nest took 0 damage from 1-Atk TIE fighter pilot, yet TIE fighter pilot drew 1 (+ 1 start-of-round draw = +2)
  assert.equal(S.players.B.hp, nestHpBefore, 'Shielded Nest took 0 damage from 1-Atk pig');
  assert.equal(S.players.P.hand.length, pHandBefore + 2, 'TIE fighter pilot triggered onAttackBase despite 0 damage + SOR draw');
});

test('Gardener pig expiring Decoy egg preserves markedUid and destroys the marked unit', () => {
  const S = mk(6, 'B');
  putUnit(S, 'P', 1, 'terence');
  const deUid = give(S, 'B', 'decoy_egg');
  ok(act(S, 'B', { type: 'play', uid: deUid }, 100));
  // Mark Pig lane 1 (auto-targeted since it is the only enemy unit)
  resolveAll(S);
  // Set Decoy egg countdown to 1 so Gardener pig -1 expires it immediately
  S.players.B.sigils[0]!.cd = 1;

  S.turn = 'P';
  const gpUid = give(S, 'P', 'gardener_pig');
  ok(act(S, 'P', { type: 'play', uid: gpUid, lane: 2 }, 101));
  ok(act(S, 'P', { type: 'choose', key: 'd:-1' }, 103));
  assert.equal(S.players.B.sigils[0], null, 'Decoy egg expired');
  assert.equal(S.players.P.lanes[0], null, 'Decoy egg Finale destroyed its marked unit when expired by Gardener pig');
});

test('Reinforcements (summon) is legal per Rule B.2.1b when all Pig lanes are full and affects nothing', () => {
  const S = mk(4, 'P');
  putUnit(S, 'P', 1, 'small_pig');
  putUnit(S, 'P', 2, 'small_pig');
  putUnit(S, 'P', 3, 'small_pig');
  putUnit(S, 'P', 4, 'small_pig');
  const sumUid = give(S, 'P', 'summon');
  const vP = view(S, 'P');
  const cardView = vP.me.hand.find((h) => h.uid === sumUid);
  assert.equal(cardView?.ok, true, 'Reinforcements is an untargeted trick and remains legal when all Pig lanes are full');
  ok(act(S, 'P', { type: 'play', uid: sumUid }, 100));
  assert.deepEqual(
    S.players.P.lanes.map((u) => u?.key),
    ['small_pig', 'small_pig', 'small_pig', 'small_pig'],
    'Playing Reinforcements on a full board affects nothing'
  );
});

test('Survival of the fittest destroys units simultaneously and respects enemy trick immunity', () => {
  const S = mk(8, 'P');
  putUnit(S, 'P', 1, 'big_boss'); // 6|6
  putUnit(S, 'B', 1, 'red'); // 2|2
  putUnit(S, 'B', 2, 'ghost'); // 4|3, unaffected by enemy tricks!
  const sofUid = give(S, 'P', 'survival_of_the_fittest');
  ok(act(S, 'P', { type: 'play', uid: sofUid }, 100));

  assert.equal(S.players.B.lanes[0], null, 'Red (< 6 Atk) was destroyed');
  assert.equal(S.players.B.lanes[1]?.key, 'ghost', 'Ghost survived because it is unaffected by enemy tricks');
  assert.equal(S.players.P.lanes[0]?.key, 'big_boss', 'Big boss survived');
});

test('Cards entering discard or hand revert to clean original physical cards', () => {
  // 1) Discarding a card with hand modifiers (costDelta/setCost/noPlayRound/origKey) strips them in discard
  const S1 = mk(6, 'P');
  const modUid = ++S1.uidc;
  S1.players.P.hand.push({
    uid: modUid,
    key: 'fat_pig',
    origKey: 'copypig',
    costDelta: -2,
    setCost: 1,
    noPlayRound: 6,
    discardOnRound: 6,
  });
  const dynUid = give(S1, 'P', 'trash_collector_pig');
  // Discard via Thunderbird-style / discardCards task using a card with discard play cost or Scary Red roundStart
  S1.round = 5;
  advanceCombat(S1, 100); // triggers roundStart for round 6 -> discards card with discardOnRound === 6
  const discarded = S1.players.P.discard.find((c) => c.uid === modUid);
  assert.ok(discarded, 'card moved to discard pile');
  assert.equal(discarded?.key, 'copypig', 'reverted to original physical card key');
  assert.equal(discarded?.origKey, undefined, 'origKey stripped in discard');
  assert.equal(discarded?.costDelta, undefined, 'costDelta stripped in discard');
  assert.equal(discarded?.setCost, undefined, 'setCost stripped in discard');
  assert.equal(discarded?.noPlayRound, undefined, 'noPlayRound stripped in discard');
  assert.equal(discarded?.discardOnRound, undefined, 'discardOnRound stripped in discard');
  void dynUid;

  // 2) Recalling or destroying a transformed unit (with origKey set) puts original card into hand/discard
  const S2 = mk(8, 'P');
  const u = putUnit(S2, 'P', 2, 'big_boss')!;
  u.origKey = 'small_pig';
  S2.turn = 'B';
  const mrUid = give(S2, 'B', 'monster_red');
  ok(act(S2, 'B', { type: 'play', uid: mrUid, lane: 1 }, 200));
  const recalled = S2.players.P.hand.find((c) => c.uid === u.uid);
  assert.ok(recalled, 'unit returned to hand');
  assert.equal(recalled?.key, 'small_pig', 'recalled unit reverted to its original card');
  assert.equal(recalled?.origKey, undefined, 'origKey cleared in hand');

  const u2 = putUnit(S2, 'P', 3, 'big_boss')!;
  u2.origKey = 'copypig';
  S2.turn = 'B';
  const killUid = give(S2, 'B', 'dynamite'); // won't matter, use high damage or destroy
  void killUid;
  const smUid = give(S2, 'B', 'super_mighty_eagle'); // or simply deal lethal via laser_beam/etc.
  void smUid;
  u2.hp = 1;
  const hamUid = give(S2, 'B', 'hammer');
  ok(act(S2, 'B', { type: 'play', uid: hamUid, target: 'u:P:3' }, 202));
  const disc2 = S2.players.P.discard.find((c) => c.uid === u2.uid);
  assert.ok(disc2, 'destroyed unit moved to discard');
  assert.equal(disc2?.key, 'copypig', 'destroyed transformed unit reverted to original card in discard');
});

test('Helipig and Scary Terence enforce play restrictions on tokens, summons, copies, and playCheck (while allowing moves)', () => {
  // 1) Helipig (blocks Birds with <= 2 Atk) blocks Boulder bros 1|1 token (TASKS.token) in Helipig's lane
  const S1 = mk(8, 'B');
  putUnit(S1, 'P', 1, 'helipig');
  putUnit(S1, 'B', 2, 'red');
  putUnit(S1, 'B', 3, 'red');
  const bbUid = give(S1, 'B', 'boulder_bros'); // 3|2, Play: make a 1|1 bird
  // Boulder bros has 3 Atk so it CAN be played in lane 4, leaving ONLY lane 1 (facing Helipig) open
  ok(act(S1, 'B', { type: 'play', uid: bbUid, lane: 4 }, 100));
  assert.equal(S1.players.B.lanes[0], null, 'Helipig blocked Boulder bros 1|1 token from entering lane 1');

  // 2) Helipig blocks Dramatic entrance (targeted lane) playCheck and blocks Call in the flock tokens from entering lane 1
  const S2 = mk(8, 'B');
  putUnit(S2, 'P', 1, 'helipig');
  putUnit(S2, 'B', 2, 'red');
  putUnit(S2, 'B', 3, 'red');
  putUnit(S2, 'B', 4, 'red');
  const cifUid = give(S2, 'B', 'call_in_the_flock'); // untargeted: makes two 2|2 birds
  const deUid = give(S2, 'B', 'dramatic_entrance'); // targeted lane: makes a 1|1 bird
  const v2 = view(S2, 'B');
  assert.equal(v2.me.hand.find((h) => h.uid === cifUid)?.ok, true, 'Call in the flock (untargeted) is still legal per Rule B.2.1b');
  assert.equal(v2.me.hand.find((h) => h.uid === deUid)?.ok, false, 'Dramatic entrance (targeted) unplayable when only Helipig lane is open');

  // Playing Call in the flock with only Helipig lane open spawns 0 tokens
  const S2b = mk(8, 'B');
  putUnit(S2b, 'P', 1, 'helipig');
  putUnit(S2b, 'B', 2, 'red');
  putUnit(S2b, 'B', 3, 'red');
  putUnit(S2b, 'B', 4, 'red');
  const cifOnlyHelipig = give(S2b, 'B', 'call_in_the_flock');
  ok(act(S2b, 'B', { type: 'play', uid: cifOnlyHelipig }, 100));
  assert.equal(S2b.players.B.lanes[0], null, 'Helipig still blocks Call in the flock tokens from entering lane 1');

  // When lane 2 is also open, Call in the flock spawns ONLY in lane 2 (not lane 1 in front of Helipig)
  S2.players.B.lanes[1] = null;
  ok(act(S2, 'B', { type: 'play', uid: cifUid }, 101));
  assert.equal(view(S2, 'B').me.lanes[1]?.key, 'bird_2_2', 'First 2|2 token spawns in non-Helipig lane 2');
  assert.equal(view(S2, 'B').me.lanes[0], null, 'Second 2|2 token is blocked from Helipig lane 1');

  // 3) Helipig blocks Spies Finale 2|1 token (TASKS.token here: true)
  const S3 = mk(8, 'B');
  putUnit(S3, 'P', 1, 'helipig');
  putUnit(S3, 'B', 1, 'spies'); // 1|1, Finale: make a 2|1 bird here
  S3.turn = 'P';
  const dyn = give(S3, 'P', 'dynamite');
  ok(act(S3, 'P', { type: 'play', uid: dyn, target: 'u:B:1' }, 100));
  assert.equal(S3.players.B.lanes[0], null, 'Helipig blocked Spies 2|1 Finale token in lane 1');

  // 4) Scary Terence (blocks Pigs with <= 3 Atk) blocks Front line (2|2 pigs in front of each bird) from spawning in lane 1
  const S4 = mk(8, 'P');
  putUnit(S4, 'B', 1, 'scary_terence');
  const flUid = give(S4, 'P', 'front_line');
  assert.equal(view(S4, 'P').me.hand.find((h) => h.uid === flUid)?.ok, true, 'Front line (untargeted) is legal per Rule B.2.1b even when only Scary Terence is on board');
  // Add Red in lane 2 -> Front line ONLY spawns a 2|2 pig in lane 2 (not lane 1!)
  putUnit(S4, 'B', 2, 'red');
  ok(act(S4, 'P', { type: 'play', uid: flUid }, 100));
  assert.equal(S4.players.P.lanes[0], null, 'Scary Terence blocked Front line 2|2 pig in lane 1');
  assert.equal(S4.players.P.lanes[1]?.key, 'pig_2_2', 'Front line spawned 2|2 pig in lane 2');

  // 5) Scary Terence blocks Blue potion (1|1 copies) when only Scary Terence lane is open
  const S5 = mk(8, 'P');
  putUnit(S5, 'B', 1, 'scary_terence');
  putUnit(S5, 'P', 2, 'small_pig'); // 1|1
  putUnit(S5, 'P', 3, 'fat_pig'); // 3|4
  putUnit(S5, 'P', 4, 'big_boss'); // 6|6
  // Only lane 1 is open (facing Scary Terence)
  const bpUid = give(S5, 'P', 'blue_potion'); // make two 1|1 copies
  assert.equal(view(S5, 'P').me.hand.find((h) => h.uid === bpUid)?.ok, false, 'Blue potion unplayable when only Scary Terence lane is open');

  // 6) Moving an already-on-board unit (Guardian intercept) is NOT playing, so Helipig must NOT block Guardian moving into lane 1
  const S6 = mk(8, 'B');
  putUnit(S6, 'P', 1, 'helipig'); // 3|5, blocks Birds <= 2 Atk from being played
  putUnit(S6, 'B', 3, 'guardian'); // 1|5, moves into empty lane before enemy attacks
  advanceCombat(S6, 100);
  assert.equal(S6.players.B.lanes[0]?.key, 'guardian', 'Guardian (1 Atk) still moves into Helipig lane because moving is not playing');
});

test('Rage chili and Betrayal have exact updated text, grant "This can\'t attack multiple targets", and disable Piercing + multi-target attacks', () => {
  // 1) Exact card text checks
  assert.equal(
    CARDS.rage_chili.text,
    'Give target bird +4|+2 and "this can\'t attack multiple targets".',
    'Rage chili card text matches exact wording'
  );
  assert.equal(
    CARDS.betrayal.text,
    'Give target bird +5|+5 and "this can\'t attack multiple targets". Deal -3 Hp to the Nest.',
    'Betrayal card text matches exact wording'
  );

  // 2) Rage chili disables Piercing (both innate Piercing and Sharp beaks aura) and records exact effect text
  const S1 = mk(8, 'B');
  putSigil(S1, 'B', 0, 'sharp_beaks');
  const piercer = putUnit(S1, 'B', 1, 'chuck')!; // innate Piercing
  putUnit(S1, 'P', 1, 'big_boss'); // 6|6 pig to absorb combat hit
  const rcUid = give(S1, 'B', 'rage_chili');
  ok(act(S1, 'B', { type: 'play', uid: rcUid }, 100));

  const vB = view(S1, 'B');
  const unitV = vB.me.lanes[0]!;
  assert.equal(unitV.pierce, false, 'Rage chili removes Piercing even with innate Piercing + Sharp beaks');
  assert.equal(unitV.cantMultiTarget, true, 'UnitView exposes cantMultiTarget');
  assert.ok(
    unitV.effects.some((e) => e.text === "This can't attack multiple targets"),
    'Active effects display "This can\'t attack multiple targets"'
  );
  assert.equal(
    unitV.effects.some((e) => e.source === 'Focused'),
    false,
    'Old "Focused" wording is no longer used'
  );

  const castleBefore = S1.players.P.hp;
  advanceCombat(S1, 200);
  assert.equal(S1.players.P.hp, castleBefore, 'Castle took 0 piercing damage because Piercing is disabled');
  void piercer;

  // 3) Betrayal disables "When this attacks, also attack..." (Blues attackAdjacentLanes + Space bubbles cleaveRightUnit)
  const S2 = mk(10, 'B');
  S2.eggs.B = 20;
  putUnit(S2, 'B', 2, 'blues'); // 1|5, attackAdjacentLanes
  putUnit(S2, 'P', 1, 'fat_pig'); // adjacent left
  putUnit(S2, 'P', 2, 'big_boss'); // same lane (6|6)
  putUnit(S2, 'P', 3, 'fat_pig'); // adjacent right
  const nestBefore = S2.players.B.hp;
  const betUid = give(S2, 'B', 'betrayal');
  ok(act(S2, 'B', { type: 'play', uid: betUid }, 100));
  assert.equal(S2.players.B.hp, nestBefore - 3, 'Betrayal dealt -3 Hp to the Nest');

  const adjLeftHpBefore = effHp(S2, 'P', S2.players.P.lanes[0]!);
  const adjRightHpBefore = effHp(S2, 'P', S2.players.P.lanes[2]!);
  advanceCombat(S2, 200);
  assert.equal(S2.players.P.lanes[1], null, 'Blues (+5|+5 = 6 Atk) still attacked and destroyed Big boss in its own lane');
  assert.equal(effHp(S2, 'P', S2.players.P.lanes[0]!), adjLeftHpBefore, 'Adjacent left pig took 0 damage from Blues');
  assert.equal(effHp(S2, 'P', S2.players.P.lanes[2]!), adjRightHpBefore, 'Adjacent right pig took 0 damage from Blues');

  // 4) Rage chili disables Space bubbles cleaveRightUnit AND Mage attackAllLanes
  const S3 = mk(10, 'B');
  S3.eggs.B = 20;
  putUnit(S3, 'B', 1, 'space_bubbles'); // 3|3, cleaveRightUnit
  putUnit(S3, 'P', 1, 'big_boss'); // 6|6 (will die to 3+4=7 Atk)
  putUnit(S3, 'P', 2, 'fat_pig'); // 3|4 (must NOT be hit by cleaveRightUnit)
  const rc2 = give(S3, 'B', 'rage_chili');
  ok(act(S3, 'B', { type: 'play', uid: rc2 }, 100));
  const rightBefore = effHp(S3, 'P', S3.players.P.lanes[1]!);
  advanceCombat(S3, 200);
  assert.equal(S3.players.P.lanes[0], null, 'Space bubbles destroyed pig in its own lane');
  assert.equal(effHp(S3, 'P', S3.players.P.lanes[1]!), rightBefore, 'Space bubbles did NOT cleave pig to the right');
});

test('Animation speed toggle scales pause durations (including 1000ms post-combat pause)', () => {
  assert.equal(scaleAnimMs(1000, 1), 1000, '1.0x preserves 1000ms pause');
  assert.equal(scaleAnimMs(1000, 2), 500, '2.0x halves 1000ms post-combat pause to 500ms');
  assert.equal(scaleAnimMs(1000, 1.5), 667, '1.5x scales 1000ms pause to 667ms');
  assert.equal(scaleAnimMs(1000, 0.5), 2000, '0.5x doubles 1000ms pause to 2000ms');
});

