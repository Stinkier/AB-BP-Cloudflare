import assert from 'node:assert/strict';
import test from 'node:test';
import { CARDS, type Side } from './cards';
import { DECKS } from './decks';
import {
  OPTION_CARD_KEYS,
  RULES,
  act,
  newGame,
  nextDeadline,
  other,
  takeEvents,
  tick,
  view,
  type GameState,
  type UnitInstance,
} from './engine';

function mk(eggs = 10, turn: Side = 'B'): GameState {
  const S = newGame({
    seed: 42,
    now: 0,
    noTimer: true,
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
  });
  assert.equal(act(S, 'B', { type: 'mulligan', uids: [] }, 10).ok, true);
  assert.equal(act(S, 'P', { type: 'mulligan', uids: [] }, 20).ok, true);
  Object.assign(S, {
    round: eggs,
    turn,
    first: turn,
    passed: { B: false, P: false },
    eggs: { B: eggs, P: eggs },
    maxEggs: { B: eggs, P: eggs },
  });
  S.players.B.hand = [];
  S.players.P.hand = [];
  S.players.B.lanes = [null, null, null, null];
  S.players.P.lanes = [null, null, null, null];
  S.players.B.sigils = [null, null];
  S.players.P.sigils = [null, null];
  S.players.B.discard = [];
  S.players.P.discard = [];
  S.pending = null;
  S.playUndo = null;
  takeEvents(S);
  return S;
}

function give(S: GameState, side: Side, key: string): number {
  const uid = ++S.uidc;
  S.players[side].hand.push({ uid, key });
  return uid;
}

function put(S: GameState, side: Side, lane: number, key: string): UnitInstance {
  const d = CARDS[key];
  assert.ok(d, `unknown card key: ${key}`);
  const u: UnitInstance = {
    uid: ++S.uidc,
    key,
    atk: d.atk ?? 0,
    hp: d.hp ?? 1,
    tmpAtk: 0,
    stunRound: 0,
    pierce: !!d.piercing,
    token: !!d.token,
    enteredSeq: (S.seq = (S.seq || 0) + 1),
    effects: [],
  };
  S.players[side].lanes[lane - 1] = u;
  return u;
}

function putDiscard(S: GameState, side: Side, key: string): number {
  const uid = ++S.uidc;
  S.players[side].discard.push({ uid, key });
  return uid;
}

test('Split-card options gray out unselectable targets and support play-undo Cancel', () => {
  const S = mk(10, 'B');
  // 1 friendly bird and 0 enemy pigs: m:0 (pig) is disabled, m:1 (bird) and m:2 (Nest) are enabled
  put(S, 'B', 1, 'red');
  const energUid = give(S, 'B', 'energonicons');
  const startEggs = S.eggs.B;
  const playRes = act(S, 'B', { type: 'play', uid: energUid }, 100);
  assert.equal(playRes.ok, true);
  assert.equal(S.pending?.ui?.kind, 'splitCards');
  assert.equal(S.pending?.ui?.canCancel, true);
  assert.equal(S.pending?.ui?.splitOptions?.length, 3);
  assert.equal(S.pending?.ui?.splitOptions?.[0]?.disabled, true);
  assert.equal(S.pending?.ui?.splitOptions?.[1]?.disabled, false);
  assert.equal(S.pending?.ui?.splitOptions?.[2]?.disabled, false);
  assert.deepEqual(
    S.pending?.options.map((o) => o.key),
    ['m:1', 'm:2']
  );

  // Cancel restores Energonicons to hand and refunds eggs completely
  const cancelRes = act(S, 'B', { type: 'cancelPlay' }, 110);
  assert.equal(cancelRes.ok, true);
  assert.equal(S.pending, null);
  assert.equal(S.eggs.B, startEggs);
  assert.equal(S.players.B.hand.some((c) => c.uid === energUid), true);
  assert.equal(S.players.B.discard.length, 0);
});

test('Avian Academy allows Cancel on step 1/4 but forbids Cancel on step 2/4', () => {
  const S = mk(10, 'B');
  put(S, 'B', 1, 'red');
  const aaUid = give(S, 'B', 'avian_academy');

  assert.equal(act(S, 'B', { type: 'play', uid: aaUid }, 100).ok, true);
  assert.equal(S.pending?.ui?.kind, 'splitCards');
  assert.equal(S.pending?.ui?.stepIndex, 1);
  assert.equal(S.pending?.ui?.stepTotal, 4);
  assert.equal(S.pending?.ui?.canCancel, true);

  // Pick step 1 (m:3 — give Nest +2 Hp)
  assert.equal(act(S, 'B', { type: 'choose', key: 'm:3' }, 110).ok, true);
  assert.equal(S.pending?.ui?.stepIndex, 2);
  assert.equal(S.pending?.ui?.canCancel, false);

  // Attempting to cancel on step 2/4 is rejected by the engine
  const badCancel = act(S, 'B', { type: 'cancelPlay' }, 120);
  assert.equal(badCancel.ok, false);
});

test('Night Vision Goggles supports single-step reorder and forbids Cancel after hidden reveal', () => {
  const S = mk(6, 'B');
  const nvgUid = give(S, 'B', 'night_vision_goggles');
  // Seed 3 distinct cards on top of Pig's deck (top of deck is the END of the array)
  const top1 = { uid: ++S.uidc, key: 'minion_pig' };
  const top2 = { uid: ++S.uidc, key: 'desert_pig' };
  const top3 = { uid: ++S.uidc, key: 'umbrella_pig' };
  S.players.P.deck = [...S.players.P.deck, top3, top2, top1];

  assert.equal(act(S, 'B', { type: 'play', uid: nvgUid }, 100).ok, true);
  assert.equal(S.pending?.ui?.kind, 'deckReorder');
  assert.equal(S.pending?.ui?.canCancel, false);
  assert.deepEqual(
    S.pending?.ui?.cards?.map((c) => c.uid),
    [top1.uid, top2.uid, top3.uid]
  );

  // Cancel must fail because hidden deck cards were revealed
  assert.equal(act(S, 'B', { type: 'cancelPlay' }, 105).ok, false);

  // Tampered UIDs must fail
  assert.equal(act(S, 'B', { type: 'choose', key: `reorder:${top3.uid},${top1.uid},999999` }, 108).ok, false);

  // Reorder to [top3 (Top), top1 (2nd), top2 (3rd)] => end of deck array is [top2, top1, top3]
  const res = act(S, 'B', { type: 'choose', key: `reorder:${top3.uid},${top1.uid},${top2.uid}` }, 110);
  assert.equal(res.ok, true);
  assert.equal(S.pending, null);
  const topThreeAfter = [
    S.players.P.deck[S.players.P.deck.length - 1].uid,
    S.players.P.deck[S.players.P.deck.length - 2].uid,
    S.players.P.deck[S.players.P.deck.length - 3].uid,
  ];
  assert.deepEqual(topThreeAfter, [top3.uid, top1.uid, top2.uid]);
});

test('Gaia & AT-ST reveal deck cards with deckPeek UI and disallow Cancel', () => {
  const S1 = mk(8, 'B');
  assert.match(CARDS.gaia.text, /put 1 in your hand/);
  assert.doesNotMatch(CARDS.gaia.text, /keep 1/i);
  const gaiaUid = give(S1, 'B', 'gaia');
  assert.equal(act(S1, 'B', { type: 'play', uid: gaiaUid, lane: 1 }, 100).ok, true);
  assert.equal(S1.pending?.ui?.kind, 'deckPeekKeep');
  assert.equal(S1.pending?.ui?.canCancel, false);
  assert.equal(S1.pending?.ui?.cards?.length, 4);
  assert.match(S1.pending?.prompt || '', /put in your hand/i);
  assert.match(S1.pending?.ui?.title || '', /put in your hand/i);
  assert.equal(S1.pending?.ui?.cardActionLabel, 'Put in hand');
  assert.equal(act(S1, 'B', { type: 'cancelPlay' }, 105).ok, false);

  const S2 = mk(8, 'P');
  const atstUid = give(S2, 'P', 'at_st');
  assert.equal(act(S2, 'P', { type: 'play', uid: atstUid, lane: 1 }, 100).ok, true);
  assert.equal(S2.pending?.ui?.kind, 'deckPeekView');
  assert.equal(S2.pending?.ui?.canCancel, false);
  assert.equal(S2.pending?.ui?.cards?.length, 3);
  assert.equal(act(S2, 'P', { type: 'cancelPlay' }, 105).ok, false);
});

test('Join the Pork side presents available pigs directly without mentioning mill or discard pile', () => {
  const S = mk(8, 'P');
  const p1 = { uid: ++S.uidc, key: 'desert_pig' };
  const p2 = { uid: ++S.uidc, key: 'minion_pig' };
  const t1 = { uid: ++S.uidc, key: 'missile_strike' };
  const t2 = { uid: ++S.uidc, key: 'missile_strike' };
  // Top of deck is end of array
  S.players.P.deck = [t2, p2, t1, p1];
  const jpsUid = give(S, 'P', 'join_the_pork_side');
  assert.equal(act(S, 'P', { type: 'play', uid: jpsUid }, 100).ok, true);
  assert.equal(S.pending?.ui?.kind, 'deckPeekKeep');
  assert.equal(S.pending?.ui?.cardActionLabel, 'Summon');
  assert.equal(S.pending?.ui?.discardOwner, undefined);
  assert.deepEqual(
    S.pending?.ui?.cards?.map((c) => c.key),
    ['desert_pig', 'minion_pig'],
  );
  assert.doesNotMatch(S.pending?.prompt || '', /mill|discard/i);
  assert.doesNotMatch(S.pending?.ui?.title || '', /mill|discard/i);
  assert.doesNotMatch(S.pending?.ui?.subtitle || '', /mill|discard/i);
});

test('Thunderbird uses Yes/No -> handPick loop; Cancel allowed before 1st discard and blocked after', () => {
  const S = mk(8, 'B');
  const enemyPig = put(S, 'P', 1, 'desert_pig');
  const initialPigHp = enemyPig.hp;
  const tbUid = give(S, 'B', 'thunderbird');
  const fodder1 = give(S, 'B', 'red');
  const fodder2 = give(S, 'B', 'chuck');

  assert.equal(act(S, 'B', { type: 'play', uid: tbUid, lane: 1 }, 100).ok, true);
  assert.equal(S.pending?.ui?.kind, 'yesNo');
  assert.equal(S.pending?.ui?.canCancel, true);

  // Test Cancel before 1st discard works and restores Thunderbird
  assert.equal(act(S, 'B', { type: 'cancelPlay' }, 105).ok, true);
  assert.equal(S.players.B.lanes[0], null);
  assert.equal(S.players.B.hand.some((c) => c.uid === tbUid), true);

  // Replay Thunderbird, click Yes -> pick card -> loop asks Yes/No again without Cancel
  assert.equal(act(S, 'B', { type: 'play', uid: tbUid, lane: 1 }, 110).ok, true);
  assert.equal(act(S, 'B', { type: 'choose', key: 'tb:yes' }, 115).ok, true);
  assert.equal(S.pending?.ui?.kind, 'handPick');
  assert.equal(S.pending?.ui?.canCancel, true);

  assert.equal(act(S, 'B', { type: 'choose', key: `c:${fodder1}` }, 120).ok, true);
  // After 1st discard, asks Yes/No again, and Cancel is now forbidden
  assert.equal(S.pending?.ui?.kind, 'yesNo');
  assert.equal(S.pending?.ui?.canCancel, false);
  assert.equal(act(S, 'B', { type: 'cancelPlay' }, 125).ok, false);

  // Choose No to finish: 1 discarded card deals -1 Hp to all enemies
  assert.equal(act(S, 'B', { type: 'choose', key: 'opt:done' }, 130).ok, true);
  assert.equal(S.pending, null);
  assert.equal(S.players.B.hand.some((c) => c.uid === fodder2), true);
  const pigAfter = S.players.P.lanes[0];
  assert.ok(pigAfter);
  assert.equal(pigAfter.hp, initialPigHp - 1);
});

test('Swimming Terence anchors directly to its lane and allows Cancel on Play', () => {
  const S = mk(8, 'B');
  const stUid = give(S, 'B', 'swimming_terence');

  assert.equal(act(S, 'B', { type: 'play', uid: stUid, lane: 2 }, 100).ok, true);
  assert.equal(S.pending?.ui?.kind, 'anchoredChoice');
  assert.equal(S.pending?.ui?.canCancel, true);
  assert.deepEqual(S.pending?.ui?.anchor, { kind: 'unit', side: 'B', laneOrSlot: 2 });

  // Cancel removes Swimming Terence from lane 2 and refunds it to hand
  assert.equal(act(S, 'B', { type: 'cancelPlay' }, 110).ok, true);
  assert.equal(S.players.B.lanes[1], null);
  assert.equal(S.players.B.hand.some((c) => c.uid === stUid), true);
});

test('Necromancer opens discardPick UI with discardUids aligned in PlayerView and supports Cancel', () => {
  const S = mk(8, 'P');
  const deadPigUid = putDiscard(S, 'P', 'desert_pig');
  const deadPig2Uid = putDiscard(S, 'P', 'small_pig');
  const trickUid = putDiscard(S, 'P', 'dynamite');
  const necroUid = give(S, 'P', 'necromancer');

  assert.equal(act(S, 'P', { type: 'play', uid: necroUid, lane: 1 }, 100).ok, true);
  assert.equal(S.pending?.ui?.kind, 'discardPick');
  assert.equal(S.pending?.ui?.discardOwner, 'P');
  assert.equal(S.pending?.ui?.canCancel, true);

  const pv = view(S, 'P');
  assert.deepEqual(pv.me.discardUids, [deadPigUid, deadPig2Uid, trickUid]);
  assert.equal(pv.pending?.mine, true);
  if (pv.pending?.mine) {
    assert.equal(pv.pending.options.some((o) => o.key === `c:${deadPigUid}`), true);
    assert.equal(pv.pending.options.some((o) => o.key === `c:${deadPig2Uid}`), true);
    assert.equal(pv.pending.options.some((o) => o.key === `c:${trickUid}`), false);
  }

  // Cancel restores Necromancer
  assert.equal(act(S, 'P', { type: 'cancelPlay' }, 110).ok, true);
  assert.equal(S.players.P.lanes[0], null);
  assert.equal(S.players.P.hand.some((c) => c.uid === necroUid), true);
  assert.equal(other('P'), 'B');
});

test('Single remaining option auto-chooses automatically (Chain Lightning, empty-board Energonicons) while deck peeks still pause', () => {
  // 1) Chain Lightning with 2 pigs + Castle (3 enemies total): prompts for 1st (3 dmg) and 2nd (2 dmg), then auto-picks sole remaining enemy (Castle) for 3rd hit (1 dmg)
  const S1 = mk(8, 'B');
  const pig1 = put(S1, 'P', 1, 'big_boss');
  pig1.hp = 6;
  const pig2 = put(S1, 'P', 2, 'big_boss');
  pig2.hp = 6;
  const castleBefore = S1.players.P.hp;
  const clUid = give(S1, 'B', 'chain_lightning');

  assert.equal(act(S1, 'B', { type: 'play', uid: clUid }, 100).ok, true);
  assert.equal(S1.pending?.options.length, 3, 'Prompts when 3 enemy targets exist (2 pigs + Castle)');
  assert.equal(act(S1, 'B', { type: 'choose', key: 'u:P:1' }, 110).ok, true);
  assert.equal(S1.pending?.options.length, 2, 'Prompts when 2 enemy targets remain');
  assert.equal(act(S1, 'B', { type: 'choose', key: 'u:P:2' }, 115).ok, true);
  assert.equal(S1.pending, null, '3rd Chain Lightning hit auto-targets sole remaining enemy (Castle) without prompting');
  assert.equal(pig1.hp, 3, 'First chosen pig took 3 damage');
  assert.equal(pig2.hp, 4, 'Second chosen pig took 2 damage');
  assert.equal(S1.players.P.hp, castleBefore - 1, 'Sole remaining enemy (Castle) automatically took 1 damage');

  // 2) Energonicons on empty board: only m:2 (+3 Nest Hp) is legal, so it auto-resolves immediately
  const S2 = mk(8, 'B');
  const nestBefore = S2.players.B.hp;
  const energUid = give(S2, 'B', 'energonicons');
  assert.equal(act(S2, 'B', { type: 'play', uid: energUid }, 100).ok, true);
  assert.equal(S2.pending, null, 'Sole legal split option auto-resolved');
  assert.equal(S2.players.B.hp, nestBefore + 3);
});

test('24 retired-Cyan-box option cards refund +10s to the round timer instead of +5s', () => {
  assert.equal(OPTION_CARD_KEYS.size, 24);
  for (const key of OPTION_CARD_KEYS) {
    assert.ok(CARDS[key], `OPTION_CARD_KEYS contains valid card: ${key}`);
  }
  assert.equal(RULES.TIMER.PLAY_BONUS, 5);
  assert.equal(RULES.TIMER.OPTION_PLAY_BONUS, 10);

  // Set up a timed Round 5 game (30s main cap)
  const makeTimedRound5 = (): GameState => {
    const S = newGame({
      seed: 99,
      now: 1000,
      noTimer: false,
      deckB: DECKS.B.list,
      deckP: DECKS.P.list,
    });
    assert.equal(act(S, 'B', { type: 'mulligan', uids: [] }, 1010).ok, true);
    assert.equal(act(S, 'P', { type: 'mulligan', uids: [] }, 1020).ok, true);
    S.round = 5;
    S.turn = 'B';
    S.first = 'B';
    S.passed = { B: false, P: false };
    S.eggs = { B: 10, P: 10 };
    S.maxEggs = { B: 10, P: 10 };
    S.players.B.hand = [];
    S.players.P.hand = [];
    S.players.B.lanes = [null, null, null, null];
    S.players.P.lanes = [null, null, null, null];
    S.timer.cap.main = 30_000;
    S.timer.rem.main.B = 10_000;
    S.timer.kind = 'main';
    S.timer.side = 'B';
    S.timer.total = 30_000;
    S.timer.deadline = 10_000 + 10_000; // 10s left at t = 10_000
    return S;
  };

  // Normal card (Red) played at t = 10_000 -> +5s -> 15_000ms remaining
  const SNormal = makeTimedRound5();
  const redUid = give(SNormal, 'B', 'red');
  assert.equal(act(SNormal, 'B', { type: 'play', uid: redUid, lane: 1 }, 10_000).ok, true);
  assert.equal(SNormal.timer.rem.main.B, 15_000);

  // Option card (Swimming Terence) played at t = 10_000 -> +10s -> 20_000ms remaining
  const SOption = makeTimedRound5();
  const stUid = give(SOption, 'B', 'swimming_terence');
  assert.equal(act(SOption, 'B', { type: 'play', uid: stUid, lane: 1 }, 10_000).ok, true);
  assert.equal(SOption.timer.rem.main.B, 20_000);
});

test('Combat pause for a Finale choice (Bubbles) arms a 10s prompt timer, and noTimer disables all timers including Mulligan and combat prompts', () => {
  assert.equal(RULES.TIMER.PROMPT, 10);

  const setupBubblesCombat = (noTimer: boolean) => {
    const S = newGame({
      seed: 77,
      now: 1000,
      noTimer,
      deckB: DECKS.B.list,
      deckP: DECKS.P.list,
    });
    if (noTimer) {
      assert.equal(view(S, 'B').timer, null, 'noTimer disables Mulligan timer');
      assert.equal(nextDeadline(S), null, 'noTimer has no Mulligan deadline');
      assert.equal(tick(S, 1_000_000, 0), false, 'noTimer Mulligan never auto-expires');
    } else {
      assert.equal(view(S, 'B').timer?.kind, 'mull');
    }
    assert.equal(act(S, 'B', { type: 'mulligan', uids: [] }, 1010).ok, true);
    assert.equal(act(S, 'P', { type: 'mulligan', uids: [] }, 1020).ok, true);
    S.round = 3;
    S.turn = 'B';
    S.first = 'B';
    S.passed = { B: false, P: false };
    S.eggs = { B: 0, P: 0 };
    S.players.B.hand = [];
    S.players.P.hand = [];
    S.players.B.lanes = [null, null, null, null];
    S.players.P.lanes = [null, null, null, null];
    // Bubbles (1|1 Finale: deal 2 dmg to a target) in lane 1 vs Pig (2|2) in lane 1 + Pig in lane 2
    put(S, 'B', 1, 'bubbles');
    put(S, 'P', 1, 'small_pig');
    const pig2 = put(S, 'P', 2, 'desert_pig');
    pig2.hp = 4;
    // Both pass -> reactEntry -> skip -> combat -> Bubbles dies and pauses combat with Finale prompt
    assert.equal(act(S, 'B', { type: 'pass' }, 2000).ok, true);
    assert.equal(act(S, 'P', { type: 'pass' }, 2100).ok, true);
    assert.equal(S.phase, 'reactEntry');
    assert.equal(act(S, 'B', { type: 'react', enter: false }, 2200).ok, true);
    return S;
  };

  const STimed = setupBubblesCombat(false);
  assert.equal(STimed.phase, 'combat');
  assert.ok(STimed.pending, 'Combat paused for Bubbles Finale choice');
  const tv = view(STimed, 'B').timer;
  assert.ok(tv, 'Combat prompt timer is active');
  assert.equal(tv?.kind, 'prompt');
  assert.equal(tv?.total, 10_000);

  const SNoTimer = setupBubblesCombat(true);
  assert.equal(SNoTimer.phase, 'combat');
  assert.ok(SNoTimer.pending, 'Combat paused for Bubbles Finale choice');
  assert.equal(view(SNoTimer, 'B').timer, null, 'noTimer disables combat prompt timer too');
  assert.equal(nextDeadline(SNoTimer), null);
  assert.equal(tick(SNoTimer, 1_000_000, 0), false);
});

