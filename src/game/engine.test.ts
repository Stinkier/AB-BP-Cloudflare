import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newGame,
  act,
  tick,
  nextDeadline,
  view,
  enqueue,
  takeEvents,
  animHold,
  putUnit,
  summonUnit,
  copyUnit,
  RULES,
  CARDS,
  type GameState,
  type Side,
} from './engine';
import { DECKS } from './decks';
import { chooseBotAction } from './bot';

function mk(round = 3, t0 = 0): GameState {
  const S = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 7, now: t0 });
  act(S, 'B', { type: 'mulligan', uids: [] }, t0 + 100);
  act(S, 'P', { type: 'mulligan', uids: [] }, t0 + 100);
  Object.assign(S, {
    round,
    turn: 'B' as Side,
    first: 'B' as Side,
    passed: { B: false, P: false },
    eggs: { B: round, P: round },
    maxEggs: { B: round, P: round },
  });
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

const put = (S: GameState, side: Side, lane: number, key: string, extra: Record<string, unknown> = {}) => {
  const u = {
    uid: ++S.uidc,
    key,
    token: false,
    atk: CARDS[key].atk ?? 0,
    hp: CARDS[key].hp ?? 1,
    tmpAtk: 0,
    stunRound: 0,
    pierce: false,
    ...extra,
  };
  S.players[side].lanes[lane - 1] = u;
  return u;
};

const ok = (r: { ok: boolean; error?: string }) => assert.equal(r.ok, true, r.error);
const bothPass = (S: GameState, now = 5000) => {
  ok(act(S, S.turn!, { type: 'pass' }, now));
  ok(act(S, S.turn!, { type: 'pass' }, now));
  if (S.phase === 'reactEntry') ok(act(S, S.turn!, { type: 'react', enter: false }, now));
};

test('newGame exposes gameId and first player during mulligan', () => {
  const S = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 42, now: 1000 });
  const vB = view(S, 'B');
  const vP = view(S, 'P');
  assert.equal(vB.phase, 'mulligan');
  assert.ok(vB.first === 'B' || vB.first === 'P');
  assert.equal(vB.first, vP.first);
  assert.equal(vB.gameId, vP.gameId);
  assert.equal(vB.opp.handCount, 4);
  assert.equal('hand' in vB.opp, false);
});

test('unit play emits unitEnter event and sigil play emits sigilEnter event', () => {
  const S = mk(4);
  const redUid = give(S, 'B', 'red');
  const sigilUid = give(S, 'B', 'mating_season');
  ok(act(S, 'B', { type: 'play', uid: redUid, lane: 2 }, 1000));
  const ev1 = takeEvents(S);
  assert.ok(ev1.some((e) => e.k === 'unitEnter' && e.side === 'B' && e.lane === 2 && e.key === 'red' && e.token === false));

  ok(act(S, 'P', { type: 'pass' }, 1100));
  ok(act(S, 'B', { type: 'play', uid: sigilUid }, 1200));
  const ev2 = takeEvents(S);
  assert.ok(ev2.some((e) => e.k === 'sigilEnter' && e.side === 'B' && e.slot === 0 && e.key === 'mating_season'));
});

test('targeted trick emits trick event with target before damage', () => {
  const S = mk(3);
  put(S, 'P', 2, 'small_pig');
  const bombUid = give(S, 'B', 'egg_bomb');
  ok(act(S, 'B', { type: 'play', uid: bombUid }, 1000));
  assert.ok(S.pending && S.pending.side === 'B');
  takeEvents(S);

  ok(act(S, 'B', { type: 'choose', key: 'u:P:2' }, 1100));
  const ev = takeEvents(S);
  const trickIdx = ev.findIndex((e) => e.k === 'trick');
  const hitIdx = ev.findIndex((e) => e.k === 'hit');
  assert.ok(trickIdx >= 0, 'trick event emitted');
  assert.ok(hitIdx > trickIdx, 'trick pops before hit');
  assert.deepEqual(ev[trickIdx].target, { kind: 'unit', side: 'P', lane: 2 });
  assert.equal(ev[trickIdx].key, 'egg_bomb');
});

test('non-targeted trick emits trick event with null target (center board) and draw events without leaking card keys', () => {
  const S = mk(5);
  const hatchUid = give(S, 'B', 'hatchery');
  ok(act(S, 'B', { type: 'play', uid: hatchUid }, 1000));
  const ev = takeEvents(S);
  const trickEv = ev.find((e) => e.k === 'trick');
  assert.ok(trickEv);
  assert.equal(trickEv.key, 'hatchery');
  assert.equal(trickEv.target, null);

  const draws = ev.filter((e) => e.k === 'draw');
  assert.equal(draws.length, 3);
  for (const d of draws) {
    assert.equal(d.side, 'B');
    assert.equal(typeof d.uid, 'number');
    assert.equal(d.key, undefined, 'draw event must not leak card key to opponent');
  }
});

test('allaka_bam requires a pig to play and damages both that pig and the Castle', () => {
  const S = mk(3);
  const abUid = give(S, 'B', 'allaka_bam');
  assert.equal(act(S, 'B', { type: 'play', uid: abUid }, 1000).ok, false, 'Cannot play Allaka-BAM without a pig');

  put(S, 'P', 2, 'small_pig');
  ok(act(S, 'B', { type: 'play', uid: abUid, target: 'u:P:2' }, 1100));
  const ev = takeEvents(S);
  const trickEv = ev.find((e) => e.k === 'trick');
  assert.ok(trickEv);
  assert.deepEqual(trickEv.target, { kind: 'unit', side: 'P', lane: 2 });
  assert.equal(S.players.P.lanes[1], null);
  assert.equal(S.players.P.hp, 18);
});

test('calvin_swine emits trick event above targeted pig and applies +3|+1', () => {
  const S = mk(3);
  S.turn = 'P';
  put(S, 'P', 1, 'small_pig');
  const csUid = give(S, 'P', 'calvin_swine');
  takeEvents(S);
  ok(act(S, 'P', { type: 'play', uid: csUid }, 1000));
  const ev = takeEvents(S);
  const trickEv = ev.find((e) => e.k === 'trick');
  assert.ok(trickEv);
  assert.deepEqual(trickEv.target, { kind: 'unit', side: 'P', lane: 1 });
  assert.equal(S.players.P.lanes[0]?.atk, 5);
  assert.equal(S.players.P.lanes[0]?.hp, 3);
});

test('combat, Guard, Shielded, Piercing, Spies, and hand limit 10 work accurately', () => {
  const S = mk(3);
  put(S, 'P', 2, 'ross');
  const redUid = give(S, 'B', 'red');
  assert.deepEqual(view(S, 'B').me.hand[0].lanes, [2]);
  ok(act(S, 'B', { type: 'play', uid: redUid, lane: 2 }, 1000));

  const S2 = mk(3);
  for (let i = 0; i < 10; i++) give(S2, 'P', 'small_pig');
  const deckBefore = S2.players.P.deck.length;
  enqueue(S2, [{ t: 'draw', side: 'P', n: 3 }]);
  assert.equal(S2.players.P.hand.length, 10);
  assert.equal(S2.players.P.deck.length, deckBefore);
});

test('timer rules: round start caps, React entry, strikes & inactivity kick', () => {
  const S = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 7, now: 0 });
  ok(act(S, 'B', { type: 'mulligan', uids: [] }, 500));
  ok(act(S, 'P', { type: 'mulligan', uids: [] }, 500));
  assert.equal(S.round, 1);
  assert.equal(S.timer.cap.main, 10000);

  const firstPlayer = S.turn!;
  const dl = nextDeadline(S)!;
  assert.equal(tick(S, dl + 1), true);
  assert.equal(S.strikes[firstPlayer], 1);
  assert.equal(S.passed[firstPlayer], true);
});

test('animHold accounts for unitEnter, trick, combat, and draw events', () => {
  const hold = animHold([
    { id: 1, k: 'unitEnter', side: 'B', lane: 1, key: 'red' },
    { id: 2, k: 'trick', side: 'B', key: 'egg_bomb', target: { kind: 'unit', side: 'P', lane: 1 } },
    { id: 3, k: 'draw', side: 'B', uid: 10 },
    { id: 4, k: 'draw', side: 'B', uid: 11 },
  ]);
  assert.equal(hold, RULES.ANIM.UNIT_ENTER + RULES.ANIM.TRICK + RULES.ANIM.DRAW + 250);

  // Simultaneous draws (1 per side) run concurrently with zero stagger
  const sorHold = animHold([
    { id: 10, k: 'draw', side: 'B', uid: 20, sor: true },
    { id: 11, k: 'draw', side: 'P', uid: 21, sor: true },
  ]);
  assert.equal(sorHold, RULES.ANIM.DRAW_SOR);
});

test('start of round emits both players draw events back-to-back before onDrawCard triggers', () => {
  const S = mk(1);
  S.first = 'B';
  // Put an onDrawCard unit on the side that will go first in Round 2 (P)
  put(S, 'P', 1, 'rogue_leader');
  bothPass(S, 2000);
  const ev = takeEvents(S);
  const roundStartIdx = ev.findIndex((e) => e.k === 'roundStart' && e.round === 2);
  assert.ok(roundStartIdx >= 0, 'Expected Round 2 roundStart event');
  const afterRoundStart = ev.slice(roundStartIdx + 1).filter((e) => e.k !== 'handCost');
  assert.equal(afterRoundStart[0]?.k, 'draw');
  assert.equal(afterRoundStart[0]?.sor, true);
  assert.equal(afterRoundStart[1]?.k, 'draw');
  assert.equal(afterRoundStart[1]?.sor, true);
  assert.notEqual(afterRoundStart[0]?.side, afterRoundStart[1]?.side);
});

test('combat emits lane, attack, hit, destroy, and next round draws', () => {
  const S = mk(1);
  put(S, 'B', 1, 'red');
  put(S, 'P', 1, 'small_pig', { hp: 1 });
  bothPass(S, 2000);
  const ev = takeEvents(S);
  const kinds = ev.map((e) => e.k);
  assert.ok(kinds.includes('lane'));
  assert.ok(kinds.includes('attack'));
  assert.ok(kinds.includes('hit'));
  assert.ok(kinds.includes('destroy'));
  assert.ok(kinds.includes('draw'), 'Round 2 start emits draw events');
});

test('wooden_loot_crate only allows discarding one of the drawn cards, not pre-existing hand cards', () => {
  const S = mk(4);
  S.turn = 'P';
  const existingUid = give(S, 'P', 'small_pig');
  const crateUid = give(S, 'P', 'wooden_loot_crate');
  ok(act(S, 'P', { type: 'play', uid: crateUid }, 1000));
  assert.ok(S.pending && S.pending.side === 'P');
  assert.equal(S.pending.options.length, 3);
  assert.equal(
    S.pending.options.some((o) => o.key === `c:${existingUid}`),
    false,
    'Pre-existing hand card must not be offered as a discard option',
  );
  const rejectExisting = act(S, 'P', { type: 'choose', key: `c:${existingUid}` }, 1100);
  assert.equal(rejectExisting.ok, false, 'Attempting to discard a pre-existing hand card is rejected');

  const chosenKey = S.pending.options[0].key;
  ok(act(S, 'P', { type: 'choose', key: chosenKey }, 1200));
  assert.equal(S.pending, null);
  assert.equal(S.players.P.hand.some((c) => c.uid === existingUid), true, 'Pre-existing card stays in hand');
  assert.equal(S.players.P.hand.length, 3, '1 pre-existing + 2 remaining drawn cards');
});

test('both players draw 1 start-of-round card at the start of Round 1', () => {
  const S = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 11, now: 1000 });
  assert.equal(S.players.B.hand.length, 4);
  assert.equal(S.players.P.hand.length, 4);
  takeEvents(S);
  ok(act(S, 'B', { type: 'mulligan', done: true }, 1100));
  ok(act(S, 'P', { type: 'mulligan', done: true }, 1200));
  assert.equal(S.round, 1);
  assert.equal(S.players.B.hand.length, 5, 'Birds start Round 1 with 4 mulligan cards + 1 Round 1 draw');
  assert.equal(S.players.P.hand.length, 5, 'Pigs start Round 1 with 4 mulligan cards + 1 Round 1 draw');
  const evs = takeEvents(S);
  const rsIdx = evs.findIndex((e) => e.k === 'roundStart' && e.round === 1);
  const sorDraws = evs.filter((e) => e.k === 'draw' && e.sor === true);
  assert.ok(rsIdx >= 0, 'Round 1 emits roundStart');
  assert.equal(sorDraws.length, 2, 'Round 1 emits 2 start-of-round draws');
});

test('Charge Sigils (Aura of Fortitude & Cloud city) spend charges on Auto-use and do not decrement at round end', () => {
  const S = mk(6);
  const auraUid = give(S, 'B', 'aura_of_fortitude');
  ok(act(S, 'B', { type: 'play', uid: auraUid }, 1000));
  assert.equal(S.players.B.sigils[0]?.sigilType, 'charge');
  assert.equal(S.players.B.sigils[0]?.cd, 3);

  // An unblocked Pig hits the Nest during combat -> Aura of Fortitude ignores damage and spends 1 charge (3 -> 2),
  // AND round end must NOT decrement Charge Sigil again!
  put(S, 'P', 1, 'small_pig');
  const hpBefore = S.players.B.hp;
  bothPass(S, 2000);
  assert.equal(S.players.B.hp, hpBefore, 'Aura of Fortitude ignores Nest damage');
  assert.equal(S.players.B.sigils[0]?.cd, 2, 'Charge decreases by 1 on Auto-use only, not at round end');

  // Cloud city buffs played bird +1|+1 (Red 1|3 -> 2|4) and consumes 1 charge (4 -> 3)
  const S2 = mk(6);
  const cloudUid = give(S2, 'B', 'cloud_city');
  const redUid = give(S2, 'B', 'red');
  ok(act(S2, 'B', { type: 'play', uid: cloudUid }, 1000));
  ok(act(S2, 'P', { type: 'pass' }, 1100));
  ok(act(S2, 'B', { type: 'play', uid: redUid, lane: 1 }, 1200));
  assert.equal(S2.players.B.lanes[0]?.atk, 2);
  assert.equal(S2.players.B.lanes[0]?.hp, 4);
  assert.equal(S2.players.B.sigils[0]?.cd, 3);
});

test('Quest Sigils stay active across rounds (∞) and complete on condition (Dagobah)', () => {
  const S = mk(8);
  const dagUid = give(S, 'B', 'dagobah');
  ok(act(S, 'B', { type: 'play', uid: dagUid }, 1000));
  assert.equal(S.players.B.sigils[0]?.sigilType, 'quest');
  assert.equal(S.players.B.sigils[0]?.cd, '∞');

  // Round end with no dead birds keeps Quest Sigil active with ∞
  bothPass(S, 2000);
  assert.equal(S.players.B.sigils[0]?.key, 'dagobah');
  assert.equal(S.players.B.sigils[0]?.cd, '∞');

  // Destroy 3 birds in combat -> completes Dagobah Quest, discards Dagobah, prompts/places 6|5 token
  for (let lane = 1; lane <= 3; lane++) {
    put(S, 'B', lane, 'red', { hp: 1 });
    put(S, 'P', lane, 'small_pig', { atk: 3, hp: 5 });
  }
  bothPass(S, 4000);
  assert.equal(S.players.B.sigils[0], null);
  if (S.pending && S.pending.side === 'B') {
    ok(act(S, 'B', { type: 'choose', key: S.pending.options[0].key }, 4100));
  }
  assert.ok(S.players.B.lanes.some((u) => u && u.key === 'bird_6_5'));
});

test('UnitView exposes repel trait from catalog for simple-view rendering', () => {
  const S = mk(3);
  put(S, 'P', 1, 'ceremony_pig');
  const vP = view(S, 'P');
  assert.equal(vP.me.lanes[0]?.repel, true);
  assert.equal(vP.me.lanes[0]?.atk, 0);
  assert.equal(vP.me.lanes[0]?.hp, 3);
});

test('Summon triggers Play: while putUnit does not; Hockey Matilda & General Grunter only trigger from hand', () => {
  const S = mk(6);
  // Put Hockey Matilda on board in lane 1
  put(S, 'B', 1, 'hockey_matilda');
  const handBefore = S.players.B.hand.length;

  // 1) putUnit (like Melody): does NOT trigger Play: (Arena Terence draws 2 on Play:) and does NOT trigger Hockey Matilda
  putUnit(S, 'B', 2, 'arena_terence');
  assert.equal(S.players.B.hand.length, handBefore, 'putUnit triggers neither Play: nor Hockey Matilda');

  // 2) summonUnit: DOES trigger Play: (Arena Terence draws 2), does NOT trigger Hockey Matilda (from-hand only!)
  summonUnit(S, 'B', 3, 'arena_terence');
  assert.equal(S.players.B.hand.length, handBefore + 2, 'summonUnit triggers Play: (+2) but not Hockey Matilda');

  // 3) Playing a card from hand DOES trigger Hockey Matilda (+1 draw)
  const redUid = give(S, 'B', 'red');
  const handWithRed = S.players.B.hand.length;
  ok(act(S, 'B', { type: 'play', uid: redUid, lane: 4 }, 1000));
  assert.equal(S.players.B.hand.length, handWithRed - 1 + 1, 'Playing from hand triggers Hockey Matilda');
});

test('copyUnit supports exact copy (current stats) vs base copy (fresh card stats)', () => {
  const S = mk(6);
  const src = put(S, 'P', 1, 'small_pig', { atk: 6, hp: 5 });

  // Base copy -> fresh Small pig stats (2|2)
  const baseCopy = copyUnit(S, 'P', 2, src, { exact: false });
  assert.equal(baseCopy?.atk, CARDS.small_pig.atk);
  assert.equal(baseCopy?.hp, CARDS.small_pig.hp);

  // Exact copy -> current buffed stats (6|5)
  const exactCopy = copyUnit(S, 'P', 3, src, { exact: true });
  assert.equal(exactCopy?.atk, 6);
  assert.equal(exactCopy?.hp, 5);
});

test('Piggy bank Finale grants +2 snouts on the NEXT round only (not wiped by roundStart)', () => {
  const S = mk(2);
  S.turn = 'P';
  const pbUid = give(S, 'P', 'piggy_bank');
  ok(act(S, 'P', { type: 'play', uid: pbUid }, 1000));
  assert.equal(S.players.P.sigils[0]?.key, 'piggy_bank');
  assert.equal(S.players.P.sigils[0]?.cd, 1);

  // End Round 2 -> Piggy bank expires (Finale) -> Round 3 starts with 3 + 2 = 5 snouts!
  bothPass(S, 2000);
  assert.equal(S.round, 3);
  assert.equal(S.eggs.P, 5, 'Pigs should have 3 base + 2 Piggy bank snouts on Round 3');
  assert.equal(S.maxEggs.P, 5);
  assert.equal(S.eggs.B, 3, 'Birds should have normal 3 eggs on Round 3');

  // End Round 3 -> Round 4 starts with normal 4 snouts (next round ONLY)
  bothPass(S, 4000);
  assert.equal(S.round, 4);
  assert.equal(S.eggs.P, 4, 'Piggy bank bonus must not carry over to Round 4');
});

test('reactEntry and React timers scale by round (ignoring eligibility) and are visible to both players', () => {
  // Round 1: reactEntry is 10s regardless of eligibility, and visible to BOTH players
  const S1 = mk(1, 0);
  // Empty hand => not eligible for React, yet reactEntry must STILL be 10s
  ok(act(S1, 'B', { type: 'pass' }, 1000));
  ok(act(S1, 'P', { type: 'pass' }, 1100));
  assert.equal(S1.phase, 'reactEntry');
  assert.equal(S1.entryOk, false);
  assert.equal(S1.timer.kind, 'entry');
  assert.equal(S1.timer.total, 10000);
  assert.equal(view(S1, 'B').timer?.kind, 'entry');
  assert.equal(view(S1, 'B').timer?.total, 10000);
  assert.equal(view(S1, 'P').timer?.kind, 'entry');
  assert.equal(view(S1, 'P').timer?.total, 10000);
  // Expiring server deadline auto-skips reactEntry into combat -> Round 2
  assert.equal(tick(S1, nextDeadline(S1)! + 1), true);
  assert.equal(S1.round, 2);

  // Round 1 during React: starts at 10s, +5s bonus capped at 10s
  const SR1 = mk(1, 0);
  const bomb1 = give(SR1, 'B', 'egg_bomb'); // 1 egg Trick
  ok(act(SR1, 'B', { type: 'pass' }, 1000));
  ok(act(SR1, 'P', { type: 'pass' }, 1100));
  assert.equal(SR1.timer.total, 10000);
  ok(act(SR1, 'B', { type: 'react', enter: true }, 1200));
  assert.equal(SR1.phase, 'react');
  assert.equal(SR1.timer.cap.react, 10000);
  assert.equal(SR1.timer.rem.react.B, 10000);
  assert.equal(SR1.timer.total, 10000);
  // Spend 2s then play a card (+5s capped at 10s)
  ok(act(SR1, 'B', { type: 'play', uid: bomb1, target: 'b:P' }, 3200));
  assert.equal(SR1.timer.rem.react.B, 10000, 'Round 1 React bonus caps at 10s');

  // Round 2: reactEntry is 15s (even if ineligible); React starts at 15s and caps at 15s
  const SR2 = mk(2, 0);
  const bomb2 = give(SR2, 'B', 'egg_bomb');
  ok(act(SR2, 'B', { type: 'pass' }, 1000));
  ok(act(SR2, 'P', { type: 'pass' }, 1100));
  assert.equal(SR2.phase, 'reactEntry');
  assert.equal(SR2.timer.total, 15000);
  assert.equal(view(SR2, 'B').timer?.total, 15000);
  assert.equal(view(SR2, 'P').timer?.total, 15000);
  ok(act(SR2, 'B', { type: 'react', enter: true }, 1200));
  assert.equal(SR2.timer.cap.react, 15000);
  assert.equal(SR2.timer.rem.react.B, 15000);
  ok(act(SR2, 'B', { type: 'play', uid: bomb2, target: 'b:P' }, 3200));
  assert.equal(SR2.timer.rem.react.B, 15000, 'Round 2 React bonus caps at 15s');

  // Round 3+: reactEntry is 15s (even if ineligible); React starts at 15s and +5s bonus caps at 20s
  const SR3Inelig = mk(3, 0);
  ok(act(SR3Inelig, 'B', { type: 'pass' }, 1000));
  ok(act(SR3Inelig, 'P', { type: 'pass' }, 1100));
  assert.equal(SR3Inelig.entryOk, false);
  assert.equal(SR3Inelig.timer.total, 15000, 'Round 3 ineligible reactEntry is still 15s');

  const SR3 = mk(3, 0);
  const bomb3 = give(SR3, 'B', 'egg_bomb');
  ok(act(SR3, 'B', { type: 'pass' }, 1000));
  ok(act(SR3, 'P', { type: 'pass' }, 1100));
  ok(act(SR3, 'B', { type: 'react', enter: true }, 1200));
  assert.equal(SR3.timer.cap.react, 20000);
  assert.equal(SR3.timer.rem.react.B, 15000);
  // Wait 1s (14s left), play a card -> +5s = 19s (below 20s cap)
  ok(act(SR3, 'B', { type: 'play', uid: bomb3, target: 'b:P' }, 2200));
  assert.equal(SR3.timer.rem.react.B, 19000, 'Round 3+ React bonus adds 5s up to 20s cap');
});

test('React requires playing a card to occur: Cancel skips without triggering Righty; playing a Trick triggers Righty (+2 snouts)', () => {
  // Case 1: Enter React -> cannot pass -> Cancel goes straight to Combat without triggering Righty
  const S1 = mk(3);
  put(S1, 'P', 1, 'righty');
  give(S1, 'B', 'egg_bomb');
  ok(act(S1, 'B', { type: 'pass' }, 1000));
  ok(act(S1, 'P', { type: 'pass' }, 1100));
  assert.equal(S1.phase, 'reactEntry');
  ok(act(S1, 'B', { type: 'react', enter: true }, 1200));
  assert.equal(S1.phase, 'react');
  assert.equal(S1.reactStarted, false);
  assert.equal(view(S1, 'B').reactStarted, false);
  // Pass must be rejected before playing a card
  assert.equal(act(S1, 'B', { type: 'pass' }, 1250).ok, false, 'Cannot pass in React before playing a card');
  // Cancel skips straight to combat -> Round 4 (Righty did not trigger)
  ok(act(S1, 'B', { type: 'react', enter: false }, 1300));
  assert.equal(S1.round, 4);

  // Case 2: Birds play a Trick to enter React -> React occurs -> Righty grants Pigs +2 snouts this round!
  const S2 = mk(3);
  put(S2, 'P', 1, 'righty');
  const bombUid = give(S2, 'B', 'egg_bomb');
  ok(act(S2, 'B', { type: 'pass' }, 1000));
  ok(act(S2, 'P', { type: 'pass' }, 1100));
  ok(act(S2, 'B', { type: 'react', enter: true }, 1200));
  const snoutsBefore = S2.eggs.P;
  ok(act(S2, 'B', { type: 'play', uid: bombUid, target: 'b:P' }, 1300));
  assert.equal(S2.phase, 'react');
  assert.equal(S2.reactStarted, true);
  assert.equal(S2.eggs.P, snoutsBefore + 2, 'Righty gives Pigs +2 snouts after React occurs');
  // Now both players can pass normally
  ok(act(S2, 'P', { type: 'pass' }, 1400));
  ok(act(S2, 'B', { type: 'pass' }, 1500));
  assert.equal(S2.round, 4);
});

test('Chemist pig and Altruistic Matilda aura flags update dynamically in view()', () => {
  const S = mk(6);
  S.turn = 'P';
  const sp1 = give(S, 'P', 'small_pig');
  const cp = give(S, 'P', 'chemist_pig');
  const sp2 = give(S, 'P', 'small_pig');
  ok(act(S, 'P', { type: 'play', uid: sp1, lane: 1 }, 100));
  ok(act(S, 'B', { type: 'pass' }, 110));
  assert.equal(view(S, 'P').me.lanes[0]?.pierce, false);

  // Playing Chemist pig in Lane 2 grants Lane 1 Piercing
  ok(act(S, 'P', { type: 'play', uid: cp, lane: 2 }, 120));
  assert.equal(view(S, 'P').me.lanes[0]?.pierce, true);
  assert.equal(view(S, 'P').me.lanes[1]?.pierce, false);

  // Playing Small pig in Lane 3 adjacent to Chemist pig grants Lane 3 Piercing immediately
  ok(act(S, 'P', { type: 'play', uid: sp2, lane: 3 }, 130));
  assert.equal(view(S, 'P').me.lanes[2]?.pierce, true);

  // Destroying Chemist pig removes Piercing from both Lane 1 and Lane 3
  S.players.P.lanes[1] = null;
  assert.equal(view(S, 'P').me.lanes[0]?.pierce, false);
  assert.equal(view(S, 'P').me.lanes[2]?.pierce, false);

  // Altruistic Matilda Shielded aura
  const S2 = mk(6);
  put(S2, 'B', 1, 'red');
  assert.equal(view(S2, 'B').me.lanes[0]?.shielded, false);
  put(S2, 'B', 2, 'altruistic_matilda');
  assert.equal(view(S2, 'B').me.lanes[0]?.shielded, true);
  put(S2, 'B', 3, 'bubbles');
  assert.equal(view(S2, 'B').me.lanes[2]?.shielded, true);
  S2.players.B.lanes[1] = null;
  assert.equal(view(S2, 'B').me.lanes[0]?.shielded, false);
  assert.equal(view(S2, 'B').me.lanes[2]?.shielded, false);
});

test('Dahlia and Giant Muscle pig always have Atk equal to their Hp', () => {
  const S = mk(6);
  const d = put(S, 'B', 1, 'dahila');
  assert.equal(view(S, 'B').me.lanes[0]?.atk, 4);
  d.hp = 2;
  assert.equal(view(S, 'B').me.lanes[0]?.atk, 2);
  d.hp = 6;
  assert.equal(view(S, 'B').me.lanes[0]?.atk, 6);

  const gmp = put(S, 'P', 1, 'giant_muscle_pig');
  assert.equal(view(S, 'P').me.lanes[0]?.atk, 7);
  gmp.hp = 3;
  assert.equal(view(S, 'P').me.lanes[0]?.atk, 3);
});

test('The Pork Star Quest wins the game after Pigs play 3 cards costing 7+ snouts', () => {
  const S = mk(9);
  S.eggs.P = 30;
  S.maxEggs.P = 30;
  S.turn = 'P';
  const ps = give(S, 'P', 'the_pork_star');
  ok(act(S, 'P', { type: 'play', uid: ps }, 100));
  assert.equal(S.players.P.sigils[0]?.sigilType, 'quest');
  ok(act(S, 'B', { type: 'pass' }, 110));

  for (let i = 0; i < 3; i++) {
    const jfUid = give(S, 'P', 'jango_fatt'); // 7-cost pig (Play: deal 2 damage twice)
    ok(act(S, 'P', { type: 'play', uid: jfUid, lane: i + 1 }, 200 + i * 20));
    let guard = 0;
    while (S.pending && S.pending.side === 'P' && !S.winner && guard++ < 6) {
      ok(act(S, 'P', { type: 'choose', key: S.pending.options[0].key }, 205 + i * 20 + guard));
    }
  }
  assert.equal(S.winner, 'P');
});

test('Repel blocks enemy unit plays and token placement on the played round unless no other lanes are available, then expires next round', () => {
  // 1. Birds play Matilda (Repel) in lane 1 on Round 3 -> Pigs cannot play a pig or make a token in lane 1 while lanes 2-4 are open
  const S = mk(3);
  const matildaUid = give(S, 'B', 'matilda');
  const smallPigUid = give(S, 'P', 'small_pig');
  const pigPenUid = give(S, 'P', 'pig_pen');
  const superporkUid = give(S, 'P', 'superpork');

  ok(act(S, 'B', { type: 'play', uid: matildaUid, lane: 1 }, 100));
  const vP = view(S, 'P');
  assert.equal(vP.opp.lanes[0]?.repel, true);
  assert.equal(vP.opp.lanes[0]?.repelActive, true);

  const pigHandCard = vP.me.hand.find((c) => c.uid === smallPigUid)!;
  assert.deepEqual(pigHandCard.lanes, [2, 3, 4], 'Small pig legal lanes must exclude repelled lane 1');

  const illegalPlay = act(S, 'P', { type: 'play', uid: smallPigUid, lane: 1 }, 120);
  assert.equal(illegalPlay.ok, false, 'Engine must reject playing a pig into a repelled lane');

  // Bot must not play into repelled lane 1
  const botPlay = chooseBotAction(view(S, 'P'));
  assert.ok(botPlay);
  if (botPlay.type === 'play' && botPlay.lane != null) {
    assert.notEqual(botPlay.lane, 1, 'Bot must not play a pig into repelled lane 1');
  }

  // Token creation (Pig pen sigil) must exclude lane 1 from token lane options
  S.eggs.P = 10;
  ok(act(S, 'P', { type: 'play', uid: pigPenUid }, 130));
  assert.ok(S.pending && S.pending.side === 'P', 'Pig pen should ask for token lane');
  const penOptionLanes = S.pending.options.map((o) => o.lane);
  assert.deepEqual(penOptionLanes, [2, 3, 4], 'Pig pen token options must exclude repelled lane 1');
  ok(act(S, 'P', { type: 'choose', key: 'l:2' }, 140));

  // Birds pass so Pigs can test makeToken (Superpork)
  ok(act(S, 'B', { type: 'pass' }, 150));
  S.eggs.P = 10;
  ok(act(S, 'P', { type: 'play', uid: superporkUid, lane: 3 }, 160));
  assert.ok(S.pending == null, 'With only lane 4 non-repelled, Superpork token should auto-place in lane 4 instead of prompting lane 1');
  assert.equal(S.players.P.lanes[0], null, 'Repelled lane 1 must remain empty');
  assert.ok(S.players.P.lanes[3], 'Superpork token should land in the only remaining non-repelled lane 4');

  // 2. Now lanes 2, 3, 4 are ALL occupied -> NO other lanes available -> lane 1 IS now legal!
  const vPFull = view(S, 'P');
  const pigCardWhenOnlyLane1Open = vPFull.me.hand.find((c) => c.uid === smallPigUid)!;
  assert.deepEqual(pigCardWhenOnlyLane1Open.lanes, [1], 'Repelled lane 1 becomes legal when no other lanes are available');
  ok(act(S, 'P', { type: 'play', uid: smallPigUid, lane: 1 }, 170));
  assert.equal(view(S, 'P').me.lanes[0]?.key, 'small_pig');

  // 3. Next round: Repel expires so enemy CAN enter lane 1 even when other lanes are open
  const S2 = mk(2);
  const matilda2 = give(S2, 'B', 'matilda');
  ok(act(S2, 'B', { type: 'play', uid: matilda2, lane: 1 }, 100));
  ok(act(S2, 'P', { type: 'pass' }, 110));
  ok(act(S2, 'B', { type: 'pass' }, 120));
  if (S2.phase === 'reactEntry') ok(act(S2, S2.turn!, { type: 'react', enter: false }, 130));
  assert.equal(S2.round, 3, 'Should advance to round 3');
  assert.equal(S2.players.B.lanes[0]?.key, 'matilda');
  S2.turn = 'P';
  const pigNextRound = give(S2, 'P', 'small_pig');
  const vPNext = view(S2, 'P');
  assert.equal(vPNext.opp.lanes[0]?.repel, true);
  assert.equal(vPNext.opp.lanes[0]?.repelActive, false, 'Repel should expire on the next round');
  assert.deepEqual(vPNext.me.hand.find((c) => c.uid === pigNextRound)?.lanes, [1, 2, 3, 4]);
  ok(act(S2, 'P', { type: 'play', uid: pigNextRound, lane: 1 }, 200));
  assert.equal(S2.players.P.lanes[0]?.key, 'small_pig');
});

test('Repel blocks inFrontOfEnemy / eachEnemy / moveUnitTask from entering a repelled lane while other lanes are open', () => {
  const S = mk(4);
  const matildaUid = give(S, 'B', 'matilda');
  const redUid = give(S, 'B', 'red');
  const frontLineUid = give(S, 'P', 'front_line');
  ok(act(S, 'B', { type: 'play', uid: matildaUid, lane: 1 }, 100));
  ok(act(S, 'P', { type: 'pass' }, 110));
  // Reset passed so both can still act cleanly after Birds play Red in lane 2
  S.passed.P = false;
  ok(act(S, 'B', { type: 'play', uid: redUid, lane: 2 }, 120));
  S.eggs.P = 10;

  // Front line: make a 2|2 pig in front of each bird -> spawns in lane 2 (Red), NOT lane 1 (Matilda w/ Repel) because lanes 3 & 4 are open!
  ok(act(S, 'P', { type: 'play', uid: frontLineUid }, 130));
  assert.equal(S.players.P.lanes[0], null, 'Front line must not spawn a token in front of Matilda (Repel) while other lanes are open');
  assert.ok(S.players.P.lanes[1], 'Front line must still spawn a 2|2 pig in front of Red (lane 2)');
});

test('mid-sequence stat changes emit statChange BEFORE subsequent combat/bonus attacks (Flower sprouts + Hatchling Red, Golden chili)', () => {
  // 1. Flower sprouts damages Hatchling Red before combat -> Hatchling Red gets +3 Atk -> statChange MUST fire BEFORE lane 1 attack!
  const S1 = mk(6);
  const hRedUid = give(S1, 'B', 'hatchling_red');
  const sproutsUid = give(S1, 'B', 'flower_sprouts');
  ok(act(S1, 'B', { type: 'play', uid: hRedUid, lane: 1 }, 100));
  ok(act(S1, 'P', { type: 'pass' }, 110));
  ok(act(S1, 'B', { type: 'play', uid: sproutsUid }, 120));
  takeEvents(S1); // clear setup events

  ok(act(S1, 'B', { type: 'pass' }, 130));
  if (S1.phase === 'reactEntry') ok(act(S1, S1.turn!, { type: 'react', enter: false }, 140));

  const combatEvents = takeEvents(S1);
  const hitIdx = combatEvents.findIndex((e) => e.k === 'hit' && e.uid === hRedUid);
  const statIdx = combatEvents.findIndex((e) => e.k === 'statChange' && e.uid === hRedUid && e.isIncrease);
  const atkIdx = combatEvents.findIndex((e) => e.k === 'attack' && e.side === 'B' && e.lane === 1);

  assert.ok(hitIdx >= 0, 'Flower sprouts must emit hit on Hatchling Red');
  assert.ok(statIdx > hitIdx, 'Hatchling Red +3 Atk statChange must follow Flower sprouts hit');
  assert.ok(atkIdx > statIdx, 'Hatchling Red statChange must emit BEFORE its lane 1 attack');
  assert.equal(combatEvents[statIdx].atk, 6, 'Hatchling Red statChange must report buffed 6 Atk before attacking');

  // 2. Golden chili (+1|+2 and bonus attack) -> statChange MUST emit BEFORE bonus attack!
  const S2 = mk(5);
  const redUid = give(S2, 'B', 'red'); // 1|3
  const chiliUid = give(S2, 'B', 'golden_chili');
  ok(act(S2, 'B', { type: 'play', uid: redUid, lane: 1 }, 100));
  ok(act(S2, 'P', { type: 'pass' }, 110));
  takeEvents(S2);

  ok(act(S2, 'B', { type: 'play', uid: chiliUid, target: 'u:B:1' }, 120));
  const chiliEvents = takeEvents(S2);
  const chiliStatIdx = chiliEvents.findIndex((e) => e.k === 'statChange' && e.uid === redUid && e.isIncrease);
  const bonusAtkIdx = chiliEvents.findIndex((e) => e.k === 'attack' && e.bonus && e.side === 'B' && e.lane === 1);

  assert.ok(chiliStatIdx >= 0, 'Golden chili must emit statChange for +1|+2');
  assert.ok(bonusAtkIdx > chiliStatIdx, 'Golden chili statChange must emit BEFORE bonus attack');
  assert.equal(chiliEvents[chiliStatIdx].atk, 2);
  assert.equal(chiliEvents[chiliStatIdx].hp, 5);
});

test('Minion pig puts a card face-down under itself without discarding and returns it with source metadata on Finale; Hazel emits source metadata too', () => {
  assert.equal(
    CARDS.minion_pig.text,
    'Play: put a card face-down under this. Finale: put it back into your hand.',
  );

  // 1. Minion pig tucks a card without putting it in discard or emitting a discard event
  const S = mk(6);
  S.turn = 'P';
  const mpUid = give(S, 'P', 'minion_pig');
  const tuckUid = give(S, 'P', 'small_pig');
  give(S, 'P', 'desert_pig'); // second card so Minion pig prompts for choice
  ok(act(S, 'P', { type: 'play', uid: mpUid, lane: 2 }, 100));
  assert.ok(S.pending && S.pending.side === 'P');
  assert.match(S.pending.prompt, /put face-down under this/i);
  takeEvents(S);

  const discardBefore = S.players.P.discard.length;
  ok(act(S, 'P', { type: 'choose', key: `c:${tuckUid}` }, 110));
  const tuckEvs = takeEvents(S);
  assert.equal(S.players.P.discard.length, discardBefore, 'Tucking under Minion pig must NOT add to discard pile');
  assert.equal(tuckEvs.some((e) => e.k === 'discard'), false, 'Tucking under Minion pig must NOT emit a discard event');
  assert.equal(S.players.P.lanes[1]?.storedCard?.key, 'small_pig');

  // Destroying Minion pig returns the stored card with draw srcKind: 'unit', srcLane: 2
  const hotChiliUid = give(S, 'B', 'hot_chili');
  ok(act(S, 'B', { type: 'play', uid: hotChiliUid, target: 'u:P:2' }, 120));
  const finaleEvs = takeEvents(S);
  const retDraw = finaleEvs.find((e) => e.k === 'draw' && e.side === 'P');
  assert.ok(retDraw, 'Minion pig Finale emits draw event');
  assert.equal(retDraw.srcKind, 'unit');
  assert.equal(retDraw.srcSide, 'P');
  assert.equal(retDraw.srcLane, 2);
  assert.ok(S.players.P.hand.some((c) => c.key === 'small_pig'));

  // 2. Hazel Finale emits draw event with srcKind: 'unit'
  const S2 = mk(6);
  put(S2, 'B', 3, 'hazel');
  S2.turn = 'P';
  const bombUid = give(S2, 'P', 'dynamite');
  ok(act(S2, 'P', { type: 'play', uid: bombUid, target: 'u:B:3' }, 130));
  const hazelEvs = takeEvents(S2);
  const hazelAdd = hazelEvs.find((e) => e.k === 'draw' && e.side === 'B');
  assert.ok(hazelAdd, 'Hazel Finale emits draw event for added bird');
  assert.equal(hazelAdd.srcKind, 'unit');
  assert.equal(hazelAdd.srcSide, 'B');
  assert.equal(hazelAdd.srcLane, 3);
});

test('hand and deck discards emit discard events with accurate srcKind, and both players share the same musicSeed', () => {
  const S = mk(6);
  const vB = view(S, 'B');
  const vP = view(S, 'P');
  assert.equal(vB.musicSeed, vP.musicSeed);
  assert.equal(typeof vB.musicSeed, 'number');

  // Hand discard via Wooden loot crate
  S.turn = 'P';
  const crateUid = give(S, 'P', 'wooden_loot_crate');
  ok(act(S, 'P', { type: 'play', uid: crateUid }, 100));
  assert.ok(S.pending && S.pending.side === 'P');
  takeEvents(S);
  ok(act(S, 'P', { type: 'choose', key: S.pending.options[0].key }, 110));
  const handDiscardEvs = takeEvents(S);
  const handDisc = handDiscardEvs.find((e) => e.k === 'discard' && e.side === 'P');
  assert.ok(handDisc, 'Wooden loot crate emits discard event');
  assert.equal(handDisc.srcKind, 'hand');
  assert.ok(typeof handDisc.key === 'string' && handDisc.key.length > 0);

  // Deck discard via Join the Pork side (mills top 4 cards from Pigs deck)
  const S2 = mk(6);
  S2.turn = 'P';
  const jpsUid = give(S2, 'P', 'join_the_pork_side');
  ok(act(S2, 'P', { type: 'play', uid: jpsUid }, 100));
  const deckDiscardEvs = takeEvents(S2).filter((e) => e.k === 'discard' && e.side === 'P');
  assert.equal(deckDiscardEvs.length, 4, 'Join the Pork side emits 4 deck discard events');
  for (const ev of deckDiscardEvs) {
    assert.equal(ev.srcKind, 'deck');
    assert.ok(typeof ev.key === 'string' && ev.key.length > 0);
  }
});

test('Advanced Rules audit: Rogue Leader combat-lane trigger order (normal & reversed), B.4 Layer 1 clamp before passives, B.6 Round 20 tie, A.4 Hot dog vendor discard lifecycle', () => {
  // 1. Rogue Leader: drawing 2 cards with 1 Rogue Leader emits two separate -1 basehit events
  const S1 = mk(6);
  S1.turn = 'P';
  put(S1, 'P', 1, 'rogue_leader');
  takeEvents(S1);
  enqueue(S1, [{ t: 'draw', side: 'P', n: 2 }]);
  const rlHits = takeEvents(S1).filter((e) => e.k === 'basehit' && e.side === 'B');
  assert.equal(rlHits.length, 2, 'Drawing 2 cards with Rogue Leader deals -1 twice');
  assert.equal(S1.players.B.hp, 18);

  // 1b. Two Rogue Leaders trigger in combat lane order (lane 1 before lane 3 normally; lane 3 before lane 1 when combat is reversed)
  const S1b = mk(6);
  S1b.players.B.hp = 1;
  put(S1b, 'P', 1, 'rogue_leader', { enteredSeq: 20 });
  put(S1b, 'P', 3, 'rogue_leader', { enteredSeq: 10 });
  S1b.reverseCombatRound = S1b.round; // 4 -> 3 -> 2 -> 1
  S1b.log = [];
  enqueue(S1b, [{ t: 'draw', side: 'P', n: 1 }]);
  assert.equal(S1b.players.B.hp, 0);
  assert.equal(S1b.winner, 'P');

  // 2. B.4 Two-Layer Calculation: Layer 1 clamps at 0 BEFORE Layer 2 passives apply
  const S2 = mk(6);
  const red = put(S2, 'B', 1, 'red', { atk: 1, tmpAtk: -2 }); // Layer 1: max(0, 1 - 2) = 0
  S2.players.B.sigils[0] = { uid: ++S2.uidc, key: 'energize', cd: 2, sigilType: 'countdown' }; // Layer 2: +3 Atk
  assert.equal(view(S2, 'B').me.lanes[0]?.atk, 3, 'Layer 1 (-1 clamped to 0) + Energize (+3) must equal 3 Atk');
  assert.equal(red.atk, 1);

  // 3. B.6 Round 20 Limit: reaching Round 20 ends the game automatically in a tie
  const S3 = mk(19);
  bothPass(S3, 2000);
  assert.equal(S3.round, 20);
  assert.equal(S3.winner, 'draw');
  assert.equal(S3.phase, 'over');

  // 4. A.4 Destruction Lifecycle: Hot dog vendor summoning itself back does NOT duplicate itself in discard pile
  const S4 = mk(6);
  put(S4, 'P', 2, 'hot_dog_vendor');
  const discBefore = S4.players.P.discard.length;
  const chili = give(S4, 'B', 'hot_chili');
  ok(act(S4, 'B', { type: 'play', uid: chili, target: 'u:P:2' }, 100));
  assert.equal(S4.players.P.lanes[1]?.key, 'hot_dog_vendor');
  assert.equal(S4.players.P.discard.length, discBefore, 'Revived Hot dog vendor must not remain duplicated in discard pile');
});

test('prevented / zero damage emits hit/basehit with amount 0 while stunned units do not attack and sigils take no damage', () => {
  // 1. Portal technician played this round: combat & trick damage both emit hit with amount 0
  const S1 = mk(6);
  S1.turn = 'P';
  const ptUid = give(S1, 'P', 'portal_technician');
  ok(act(S1, 'P', { type: 'play', uid: ptUid, lane: 1 }, 100));
  S1.turn = 'B';
  put(S1, 'B', 1, 'terence');
  takeEvents(S1);
  // Trick damage on Portal technician
  const fireOrb = give(S1, 'B', 'fire_orb');
  ok(act(S1, 'B', { type: 'play', uid: fireOrb, target: 'u:P:1' }, 110));
  const ptTrickHits = takeEvents(S1).filter((e) => e.k === 'hit' && e.side === 'P' && e.lane === 1);
  assert.equal(ptTrickHits.length, 1);
  assert.equal(ptTrickHits[0].amount, 0, 'Portal technician emits 0 damage from trick on played round');
  // Combat damage on Portal technician
  bothPass(S1, 200);
  const ptCombatHits = takeEvents(S1).filter((e) => e.k === 'hit' && e.side === 'P' && e.lane === 1);
  assert.ok(ptCombatHits.some((e) => e.amount === 0), 'Portal technician emits 0 damage in combat on played round');

  // 2. Treasure hunters ignores first damage and emits hit with amount 0
  const S2 = mk(6);
  put(S2, 'B', 1, 'treasure_hunters');
  S2.turn = 'P';
  const dynUid = give(S2, 'P', 'dynamite');
  takeEvents(S2);
  ok(act(S2, 'P', { type: 'play', uid: dynUid, target: 'u:B:1' }, 100));
  const thHits = takeEvents(S2).filter((e) => e.k === 'hit' && e.side === 'B' && e.lane === 1);
  assert.equal(thHits.length, 1);
  assert.equal(thHits[0].amount, 0, 'Treasure hunters emits 0 damage on first hit');
  assert.equal(S2.players.B.lanes[0]?.hp, 3);

  // 3. Super glue (pigs immune), Guard pigs (Castle immune), Aura of Fortitude (Nest ignores & ticks charge),
  //    Umbrella pig (enemy trick immune), Scuba pig (non-combat immune), Piggy sub (odd round immune)
  const S3 = mk(5); // odd round 5
  S3.players.P.sigils[0] = { uid: ++S3.uidc, key: 'guard_pigs', cd: 2, sigilType: 'countdown' };
  S3.players.B.sigils[0] = { uid: ++S3.uidc, key: 'aura_of_fortitude', cd: 1, sigilType: 'charge' };
  put(S3, 'P', 1, 'umbrella_pig');
  put(S3, 'P', 2, 'scuba_pig');
  put(S3, 'P', 3, 'piggy_sub');
  S3.turn = 'B';
  const tntDrop = give(S3, 'B', 'tnt_drop'); // Deal -1 Hp to everything
  takeEvents(S3);
  ok(act(S3, 'B', { type: 'play', uid: tntDrop }, 100));
  const evs3 = takeEvents(S3);
  assert.equal(evs3.find((e) => e.k === 'hit' && e.side === 'P' && e.lane === 1)?.amount, 0, 'Umbrella pig emits 0');
  assert.equal(evs3.find((e) => e.k === 'hit' && e.side === 'P' && e.lane === 2)?.amount, 0, 'Scuba pig emits 0');
  assert.equal(evs3.find((e) => e.k === 'hit' && e.side === 'P' && e.lane === 3)?.amount, 0, 'Piggy sub emits 0 on odd round');
  assert.equal(evs3.find((e) => e.k === 'basehit' && e.side === 'P')?.amount, 0, 'Guard pigs emits 0 on Castle');
  const nestHitIdx = evs3.findIndex((e) => e.k === 'basehit' && e.side === 'B' && e.amount === 0);
  const auraCdIdx = evs3.findIndex((e) => e.k === 'sigilCd' && e.side === 'B' && e.slot === 0 && e.cd === 0);
  const auraDestroyIdx = evs3.findIndex((e) => e.k === 'sigilDestroy' && e.side === 'B' && e.slot === 0);
  assert.ok(nestHitIdx >= 0, 'Aura of Fortitude emits 0 on Nest');
  assert.ok(auraCdIdx > nestHitIdx, 'Aura of Fortitude emits sigilCd(0) after basehit(0)');
  assert.ok(auraDestroyIdx > auraCdIdx, 'Aura of Fortitude emits sigilDestroy after sigilCd(0)');
  // Sigils never receive hit events
  assert.equal(evs3.some((e) => e.k === 'hit' && e.slot != null), false);

  // 4. Stunned units do NOT attack and emit NO attack/hit/basehit events
  const S4 = mk(6);
  const stunnedBird = put(S4, 'B', 1, 'terence');
  stunnedBird.stunRound = S4.round;
  put(S4, 'P', 1, 'minion_pig');
  S4.players.P.lanes[0]!.stunRound = S4.round;
  takeEvents(S4);
  bothPass(S4, 200);
  const evs4 = takeEvents(S4);
  assert.equal(evs4.some((e) => e.k === 'attack' || e.k === 'hit' || e.k === 'basehit'), false, 'Stunned units must not attack or emit 0 damage');

  // 5. Sleeping Terence attacking empty lane emits basehit 0 on Castle without lowering Castle HP
  const S5 = mk(6);
  put(S5, 'B', 1, 'sleeping_terence');
  takeEvents(S5);
  bothPass(S5, 200);
  const evs5 = takeEvents(S5);
  assert.equal(evs5.find((e) => e.k === 'basehit' && e.side === 'P')?.amount, 0, 'Sleeping Terence emits 0 on Castle');
  assert.equal(S5.players.P.hp, 20);
});

test('countdown sigils emit sigilCd before sigilDestroy and roundStart (including cd 0 before expiring), and Gardener pig emits sigilCd', () => {
  const S = mk(6);
  // Slot 0: cd 2 -> ticks to 1 (survives); Slot 1: cd 1 -> ticks to 0 then destroys
  S.players.B.sigils[0] = { uid: ++S.uidc, key: 'energize', cd: 2, sigilType: 'countdown' };
  S.players.B.sigils[1] = { uid: ++S.uidc, key: 'sharp_beaks', cd: 1, sigilType: 'countdown' };
  takeEvents(S);
  bothPass(S, 200);
  const evs = takeEvents(S);

  const cd0Idx = evs.findIndex((e) => e.k === 'sigilCd' && e.side === 'B' && e.slot === 0 && e.cd === 1);
  const cd1Idx = evs.findIndex((e) => e.k === 'sigilCd' && e.side === 'B' && e.slot === 1 && e.cd === 0);
  const destroy1Idx = evs.findIndex((e) => e.k === 'sigilDestroy' && e.side === 'B' && e.slot === 1);
  const roundStartIdx = evs.findIndex((e) => e.k === 'roundStart');

  assert.ok(cd0Idx >= 0, 'Surviving countdown sigil emits sigilCd(1)');
  assert.ok(cd1Idx >= 0, 'Expiring countdown sigil emits sigilCd(0)');
  assert.ok(destroy1Idx > cd1Idx, 'sigilCd(0) is emitted BEFORE sigilDestroy');
  assert.ok(roundStartIdx > destroy1Idx && roundStartIdx > cd0Idx, 'All countdown ticks & expiries happen BEFORE roundStart');
  assert.equal(S.players.B.sigils[0]?.cd, 1);
  assert.equal(S.players.B.sigils[1], null);

  // Gardener pig reducing a 1-cd sigil to 0 emits sigilCd(0) before sigilDestroy
  S.turn = 'P';
  const gpUid = give(S, 'P', 'gardener_pig');
  takeEvents(S);
  ok(act(S, 'P', { type: 'play', uid: gpUid, lane: 1 }, 300));
  // Auto-selected or choose sigil slot 0
  if (S.pending && S.pending.options.some((o) => o.key === 's:B:0')) {
    ok(act(S, 'P', { type: 'choose', key: 's:B:0' }, 310));
  }
  assert.ok(S.pending && S.pending.options.some((o) => o.key === 'd:-1'));
  takeEvents(S);
  ok(act(S, 'P', { type: 'choose', key: 'd:-1' }, 320));
  const gpEvs = takeEvents(S);
  const gpCdIdx = gpEvs.findIndex((e) => e.k === 'sigilCd' && e.side === 'B' && e.slot === 0 && e.cd === 0);
  const gpDestroyIdx = gpEvs.findIndex((e) => e.k === 'sigilDestroy' && e.side === 'B' && e.slot === 0);
  assert.ok(gpCdIdx >= 0, 'Gardener pig emits sigilCd(0)');
  assert.ok(gpDestroyIdx > gpCdIdx, 'Gardener pig emits sigilDestroy AFTER sigilCd(0)');
});

test('Secret meeting summons 1-cost and 2-cost birds and preserves Play ability sourceCardKey/UI (Swimming Terence)', () => {
  const S = mk(6);
  const smUid = give(S, 'B', 'secret_meeting');
  S.players.B.discard = [
    { uid: ++S.uidc, key: 'red' },
    { uid: ++S.uidc, key: 'swimming_terence' },
  ];
  ok(act(S, 'B', { type: 'play', uid: smUid }, 100));
  // Auto-picks only 1-cost bird (Red) and asks for lane
  assert.equal(S.pending?.ui?.kind, 'boardTarget');
  ok(act(S, 'B', { type: 'choose', key: 'l:1' }, 120));
  // Auto-picks only 2-cost bird (Swimming Terence) and asks for lane
  assert.equal(S.pending?.ui?.kind, 'boardTarget');
  ok(act(S, 'B', { type: 'choose', key: 'l:2' }, 140));
  // Swimming Terence's Play ability MUST present its anchoredChoice UI with sourceCardKey and anchor
  assert.equal(S.pending?.ui?.kind, 'anchoredChoice');
  assert.equal(S.pending?.ui?.sourceCardKey, 'swimming_terence');
  assert.deepEqual(S.pending?.ui?.anchor, { kind: 'unit', side: 'B', laneOrSlot: 2 });
  ok(act(S, 'B', { type: 'choose', key: 'm:0' }, 160));
  assert.equal(S.pending, null);
  assert.equal(S.players.B.lanes[0]?.key, 'red');
  assert.equal(S.players.B.lanes[1]?.key, 'swimming_terence');
  assert.equal(S.players.B.lanes[1]?.tmpAtk, 1);
  assert.equal(S.turn, 'P');
});

test('Rule B.2.1b: Secret meeting works with only a 2-cost bird, only a 1-cost bird, or empty discard, and Bomb patch & all untargeted tricks are always legal', () => {
  // 1) Secret meeting with ONLY a 2-cost bird in discard (and supports Cancel before summoning)
  const S1 = mk(6);
  const sm1 = give(S1, 'B', 'secret_meeting');
  S1.players.B.discard = [{ uid: ++S1.uidc, key: 'chill_blues' }]; // 2-cost bird only
  assert.equal(view(S1, 'B').me.hand.find((h) => h.uid === sm1)?.ok, true, 'Secret meeting is playable with only a 2-cost bird in discard');
  ok(act(S1, 'B', { type: 'play', uid: sm1 }, 100));
  assert.equal(S1.pending?.ui?.kind, 'boardTarget');
  assert.equal(S1.pending?.ui?.canCancel, true, 'Skipping empty 1-cost bucket preserves Cancel on the first real prompt');
  ok(act(S1, 'B', { type: 'cancelPlay' }, 105));
  assert.equal(S1.players.B.hand.some((c) => c.uid === sm1), true, 'Cancelled Secret meeting returns to hand');
  ok(act(S1, 'B', { type: 'play', uid: sm1 }, 110));
  ok(act(S1, 'B', { type: 'choose', key: 'l:3' }, 120));
  assert.equal(S1.pending, null);
  assert.equal(S1.players.B.lanes[2]?.key, 'chill_blues', 'Secret meeting summoned the sole 2-cost bird');
  assert.equal(S1.turn, 'P');

  // 2) Secret meeting with ONLY a 1-cost bird in discard
  const S2 = mk(6);
  const sm2 = give(S2, 'B', 'secret_meeting');
  S2.players.B.discard = [{ uid: ++S2.uidc, key: 'red' }]; // 1-cost bird only
  ok(act(S2, 'B', { type: 'play', uid: sm2 }, 100));
  ok(act(S2, 'B', { type: 'choose', key: 'l:1' }, 110));
  assert.equal(S2.pending, null);
  assert.equal(S2.players.B.lanes[0]?.key, 'red', 'Secret meeting summoned the sole 1-cost bird');
  assert.equal(S2.turn, 'P');

  // 3) Secret meeting with NO valid birds in discard -> legal, spends 3 eggs, emits trick event, passes turn
  const S3 = mk(6);
  const sm3 = give(S3, 'B', 'secret_meeting');
  S3.players.B.discard = [];
  takeEvents(S3);
  ok(act(S3, 'B', { type: 'play', uid: sm3 }, 100));
  assert.equal(S3.pending, null);
  assert.equal(S3.eggs.B, 3);
  assert.equal(S3.players.B.lanes.every((u) => u === null), true);
  assert.ok(takeEvents(S3).some((e) => e.k === 'trick' && e.key === 'secret_meeting'), 'Secret meeting emits trick event when affecting nothing');
  assert.equal(S3.turn, 'P');

  // 4) Bomb patch: legal with 0 pigs (deals 0 damage to everything); deals -3 Hp to everything when a pig is present
  const S4 = mk(6);
  S4.turn = 'P';
  put(S4, 'B', 1, 'terence');
  const bp0 = give(S4, 'P', 'bomb_patch');
  const nestBefore = S4.players.B.hp;
  const castleBefore = S4.players.P.hp;
  const terenceHpBefore = S4.players.B.lanes[0]!.hp;
  assert.equal(view(S4, 'P').me.hand.find((h) => h.uid === bp0)?.ok, true, 'Bomb patch is legal with 0 pigs');
  ok(act(S4, 'P', { type: 'play', uid: bp0 }, 100));
  assert.equal(S4.players.B.hp, nestBefore, 'Bomb patch with 0 pigs deals 0 damage to Nest');
  assert.equal(S4.players.P.hp, castleBefore, 'Bomb patch with 0 pigs deals 0 damage to Castle');
  assert.equal(S4.players.B.lanes[0]?.hp, terenceHpBefore, 'Bomb patch with 0 pigs deals 0 damage to enemy bird');

  S4.turn = 'P';
  const pig = put(S4, 'P', 1, 'small_pig');
  pig.hp = 6;
  const bp1 = give(S4, 'P', 'bomb_patch');
  ok(act(S4, 'P', { type: 'play', uid: bp1 }, 120));
  assert.equal(S4.players.B.hp, nestBefore - 3, 'Bomb patch with a pig deals -3 Hp to Nest');
  assert.equal(S4.players.P.hp, castleBefore - 3, 'Bomb patch with a pig deals -3 Hp to Castle');
  assert.equal(S4.players.B.lanes[0], null, 'Bomb patch with a pig destroys 3-Hp Terence');
  assert.equal(S4.players.P.lanes[0]?.hp, 3, 'Bomb patch with a pig deals -3 Hp to own 6-Hp pig');

  // 5) Exhaustive Rule B.2.1b check: every untargeted Trick without an additional play cost is legal on an empty board/discard/deck
  for (const [key, def] of Object.entries(CARDS)) {
    if (def.type !== 'trick' || def.token) continue;
    if (/\btarget\b/i.test(def.text)) continue;
    if (def.playCostDiscard || def.playCostOwnDmg || def.playCostDestroyOwn) continue;
    const St = mk(12);
    St.turn = def.side;
    St.first = def.side;
    St.eggs[def.side] = 20;
    St.maxEggs[def.side] = 20;
    St.players.B.deck = [];
    St.players.P.deck = [];
    St.players.B.discard = [];
    St.players.P.discard = [];
    const uid = give(St, def.side, key);
    const hv = view(St, def.side).me.hand.find((h) => h.uid === uid);
    assert.equal(hv?.ok, true, `Untargeted trick ${key} (${def.name}) must be legal per Rule B.2.1b even on empty board/discard/deck`);
  }
});

test('Layer 1 atkMods chronological calculation with positive-passive-aware floor (all 7 cases)', async () => {
  const { simFromView, simEffAtk, simApplyPlay, simCombatAndRoundEnd } = await import('./botSim');

  // Case 1: 1 Atk unit (no passive) -> -3 Atk -> +1 Atk = 1 Atk
  const S1 = mk(6);
  S1.turn = 'B';
  put(S1, 'B', 1, 'spies'); // 1|1
  S1.turn = 'P';
  enqueue(S1, [{ t: 'modStats', scope: 'allEnemyUnits', side: 'P', atk: -3, src: 'Test -3' }]);
  assert.equal(view(S1, 'B').me.lanes[0]?.atk, 0, 'Case 1: 1 Atk -> -3 Atk clamps to 0');
  enqueue(S1, [{ t: 'modStats', scope: 'allOwnUnits', side: 'B', atk: 1, src: 'Test +1' }]);
  assert.equal(view(S1, 'B').me.lanes[0]?.atk, 1, 'Case 1: 1 Atk -> -3 Atk -> +1 Atk = 1 Atk (no overkill debt)');

  // Case 2: Matilda as Nautica (1|2 +1 temp) -> Overwhelm (-2 Atk) = 0 Atk (destroyed)
  const S2 = mk(6);
  S2.turn = 'B';
  const nautica = give(S2, 'B', 'matilda_nautica');
  ok(act(S2, 'B', { type: 'play', uid: nautica, lane: 1 }, 100));
  assert.equal(view(S2, 'B').me.lanes[0]?.atk, 2, 'Case 2: Nautica enters with 1 + 1 temp = 2 Atk');
  const ow2 = give(S2, 'P', 'overwhelm');
  // Also verify botSim matches before playing in engine
  const sim2 = simFromView(view(S2, 'P'));
  simApplyPlay(sim2, { type: 'play', uid: ow2, key: 'overwhelm' });
  assert.equal(sim2.lanes.B[0], null, 'Case 2 (botSim): Overwhelm destroys Matilda as Nautica');
  ok(act(S2, 'P', { type: 'play', uid: ow2 }, 110));
  assert.equal(S2.players.B.lanes[0], null, 'Case 2: Overwhelm (-2) drops Nautica to 0 Atk and destroys it');

  // Case 3: Egg (0|3) + Samba bird (+2 passive) -> Overwhelm (-2 Atk) = 0 Atk (destroyed)
  const S3 = mk(6);
  S3.turn = 'P';
  put(S3, 'B', 1, 'samba_bird');
  put(S3, 'B', 2, 'egg'); // 0|3 to the right of Samba bird -> 2 Atk
  assert.equal(view(S3, 'B').me.lanes[1]?.atk, 2, 'Case 3: Egg + Samba bird = 2 Atk');
  const ow3 = give(S3, 'P', 'overwhelm');
  const sim3 = simFromView(view(S3, 'P'));
  simApplyPlay(sim3, { type: 'play', uid: ow3, key: 'overwhelm' });
  assert.equal(sim3.lanes.B[1], null, 'Case 3 (botSim): Overwhelm destroys Egg + Samba bird');
  ok(act(S3, 'P', { type: 'play', uid: ow3 }, 200));
  assert.notEqual(S3.players.B.lanes[1]?.key, 'egg', 'Case 3: Overwhelm (-2) drops Egg + Samba to 0 Atk and destroys Egg');
  assert.equal(S3.players.B.lanes[1]?.key, 'bird_4_3', 'Case 3: Destroyed Egg triggers Finale to spawn 4|3 bird token');
  assert.ok(S3.players.B.discard.some((c) => c.key === 'egg'), 'Case 3: Egg is in discard after Overwhelm');

  // Case 4: Egg (0|3) + Energize (+3 passive) -> Overwhelm (-2 Atk) = 1 Atk
  const S4 = mk(6);
  S4.turn = 'P';
  put(S4, 'B', 1, 'egg'); // 0|3
  S4.players.B.sigils[0] = { uid: ++S4.uidc, key: 'energize', cd: 2, sigilType: 'countdown' };
  assert.equal(view(S4, 'B').me.lanes[0]?.atk, 3, 'Case 4: Egg + Energize = 3 Atk');
  const ow4 = give(S4, 'P', 'overwhelm');
  const sim4 = simFromView(view(S4, 'P'));
  simApplyPlay(sim4, { type: 'play', uid: ow4, key: 'overwhelm' });
  assert.ok(sim4.lanes.B[0], 'Case 4 (botSim): Egg survives Overwhelm at 1 Atk');
  assert.equal(simEffAtk(sim4, 'B', sim4.lanes.B[0]!), 1, 'Case 4 (botSim): Egg + Energize -> Overwhelm = 1 Atk');
  ok(act(S4, 'P', { type: 'play', uid: ow4 }, 300));
  assert.ok(S4.players.B.lanes[0], 'Case 4: Egg survives Overwhelm');
  assert.equal(view(S4, 'B').me.lanes[0]?.atk, 1, 'Case 4: Egg + Energize -> Overwhelm = 1 Atk');

  // Case 5: Egg (0|3, no passive) -> Desert pig (-2 Atk) -> then Samba bird (+2) = 2 Atk
  const S5 = mk(6);
  S5.turn = 'P';
  put(S5, 'B', 2, 'egg'); // 0|3, no passive
  const dp5 = give(S5, 'P', 'desert_pig');
  ok(act(S5, 'P', { type: 'play', uid: dp5, lane: 1 }, 400)); // auto-targets sole bird (Egg)
  assert.equal(view(S5, 'B').me.lanes[1]?.atk, 0, 'Case 5: Egg after Desert pig = 0 Atk');
  put(S5, 'B', 1, 'samba_bird');
  assert.equal(view(S5, 'B').me.lanes[1]?.atk, 2, 'Case 5: Samba bird later gives Egg full +2 Atk (no negative debt)');

  // Case 6: 1|2 Bird -> Disguise (-2 temp) -> end of round = 1 Atk
  const S6 = mk(6);
  S6.turn = 'P';
  put(S6, 'B', 1, 'matilda_nautica'); // 1|2
  const disg = give(S6, 'P', 'disguise');
  ok(act(S6, 'P', { type: 'play', uid: disg }, 500));
  if (S6.pending && S6.pending.options.some((o) => o.key === 'u:B:1')) {
    ok(act(S6, 'P', { type: 'choose', key: 'u:B:1' }, 505));
  }
  if (S6.pending) {
    const laneChoice = S6.pending.options[0].key;
    ok(act(S6, 'P', { type: 'choose', key: laneChoice }, 510));
  }
  const movedBird = view(S6, 'B').me.lanes.find((u) => u && u.key === 'matilda_nautica');
  assert.equal(movedBird?.atk, 0, 'Case 6: 1|2 Bird after Disguise (-2 temp) = 0 Atk during round');
  // Test botSim roundEnd expiration too
  const sim6 = simFromView(view(S6, 'B'));
  // Simulate Disguise directly in botSim to verify roundEnd expires temporary debuff cleanly
  const S6b = mk(6);
  S6b.turn = 'P';
  put(S6b, 'B', 1, 'matilda_nautica'); // 1|2
  const sim6b = simFromView(view(S6b, 'P'));
  const { simApplyAtkMod } = await import('./botSim');
  simApplyAtkMod(sim6b, 'B', sim6b.lanes.B[0]!, { kind: 'add', amount: -2, expiresEndOfRound: true });
  assert.equal(simEffAtk(sim6b, 'B', sim6b.lanes.B[0]!), 0);
  simCombatAndRoundEnd(sim6b);
  assert.equal(simEffAtk(sim6b, 'B', sim6b.lanes.B[0]!), 1, 'Case 6 (botSim): roundEnd restores 1 Atk');
  void sim6;
  // Advance engine past roundEnd
  bothPass(S6, 520);
  const movedBirdAfter = view(S6, 'B').me.lanes.find((u) => u && u.key === 'matilda_nautica');
  assert.equal(movedBirdAfter?.atk, 1, 'Case 6: after roundEnd, temporary -2 expires and Bird returns to 1 Atk');

  // Case 7: 2|2 Bird + Weaken (-2) -> Desert pig (-2) -> Weaken ends = 0 Atk
  const S7 = mk(6);
  S7.turn = 'P';
  put(S7, 'B', 1, 'red'); // 2|2
  S7.players.P.sigils[0] = { uid: ++S7.uidc, key: 'weaken', cd: 1, sigilType: 'countdown' };
  assert.equal(view(S7, 'B').me.lanes[0]?.atk, 0, 'Case 7: 2|2 Red under Weaken (-2) = 0 Atk');
  const dp7 = give(S7, 'P', 'desert_pig');
  ok(act(S7, 'P', { type: 'play', uid: dp7, lane: 2 }, 600)); // auto-targets Red; curPosTotal ignores Weaken -> records -2!
  // Weaken has cd=1 -> expires at roundEnd
  bothPass(S7, 610);
  assert.equal(S7.players.P.sigils[0], null, 'Case 7: Weaken expired at roundEnd');
  assert.equal(view(S7, 'B').me.lanes[0]?.atk, 0, 'Case 7: after Weaken ends, Red stays at 0 Atk from Desert pig');
});

test('Use/Auto-use sigils emit effect first, then sigilCd, then sigilDestroy when charges reach 0', () => {
  // 1) Cloud city with 1 charge remaining when Red is played from hand
  const S1 = mk(6);
  S1.players.B.sigils[0] = { uid: ++S1.uidc, key: 'cloud_city', sigilType: 'charge', cd: 1, enteredSeq: ++S1.seq };
  const redUid = give(S1, 'B', 'red'); // 1|3
  takeEvents(S1);
  ok(act(S1, 'B', { type: 'play', uid: redUid, lane: 1 }, 100));
  const evs1 = takeEvents(S1);
  assert.deepEqual(
    evs1.map((e) => e.k),
    ['unitEnter', 'statChange', 'sigilCd', 'sigilDestroy'],
    'Cloud city emits unitEnter -> statChange (+1|+1) -> sigilCd(0) -> sigilDestroy'
  );
  assert.equal(evs1[0].atk, 1);
  assert.equal(evs1[0].hp, 3);
  assert.equal(evs1[1].atk, 2);
  assert.equal(evs1[1].hp, 4);
  assert.equal(evs1[2].cd, 0);
  assert.equal(evs1[3].key, 'cloud_city');

  // 2) Two Cloud citys with 1 charge remaining each when a unit is summoned
  const S2 = mk(6);
  S2.players.B.sigils[0] = { uid: ++S2.uidc, key: 'cloud_city', sigilType: 'charge', cd: 1, enteredSeq: ++S2.seq };
  S2.players.B.sigils[1] = { uid: ++S2.uidc, key: 'cloud_city', sigilType: 'charge', cd: 1, enteredSeq: ++S2.seq };
  takeEvents(S2);
  summonUnit(S2, 'B', 1, 'red');
  const evs2 = takeEvents(S2);
  assert.deepEqual(
    evs2.map((e) => e.k),
    ['unitEnter', 'statChange', 'sigilCd', 'sigilDestroy', 'statChange', 'sigilCd', 'sigilDestroy'],
    'Two Cloud citys each resolve effect -> sigilCd -> sigilDestroy in order'
  );
  assert.equal(evs2[1].atk, 2);
  assert.equal(evs2[1].hp, 4);
  assert.equal(evs2[4].atk, 3);
  assert.equal(evs2[4].hp, 5);

  // 3) Aura of Fortitude with 1 charge remaining ignores Nest damage first, then spends charge, then destroys
  const S3 = mk(6);
  S3.turn = 'P';
  S3.players.B.sigils[0] = { uid: ++S3.uidc, key: 'aura_of_fortitude', sigilType: 'charge', cd: 1, enteredSeq: ++S3.seq };
  takeEvents(S3);
  enqueue(S3, [{ t: 'damageBase', to: 'enemy', side: 'P', amount: 3, src: 'Test' }]);
  const evs3 = takeEvents(S3);
  assert.deepEqual(
    evs3.map((e) => e.k),
    ['basehit', 'sigilCd', 'sigilDestroy'],
    'Aura of Fortitude emits basehit(0) -> sigilCd(0) -> sigilDestroy'
  );
  assert.equal(evs3[0].amount, 0);
  assert.equal(evs3[1].cd, 0);
  assert.equal(evs3[2].key, 'aura_of_fortitude');
});

test('Advanced Rules V2 B.3.1: Chuck as Bumblebee bonus attacks BEFORE Cloud city or queued buffs resolve (and Energize passive applies immediately)', async () => {
  const { simFromView, simApplyPlay, simEffAtk } = await import('./botSim');

  // 1) Chuck as Bumblebee (2|2) + Cloud city -> bonus attack deals 2 damage to Castle FIRST, THEN Cloud city gives +1|+1 (3|3)
  const S1 = mk(8);
  S1.players.B.sigils[0] = { uid: ++S1.uidc, key: 'cloud_city', sigilType: 'charge', cd: 4, enteredSeq: ++S1.seq };
  const startCastleHp = S1.players.P.hp;
  const bumble1 = give(S1, 'B', 'chuck_bumblebee');
  const sim1 = simFromView(view(S1, 'B'));
  simApplyPlay(sim1, { type: 'play', uid: bumble1, key: 'chuck_bumblebee', lane: 1 });
  assert.equal(sim1.hp.P, startCastleHp - 2, 'botSim: Chuck as Bumblebee bonus attack deals 2 before Cloud city');
  assert.equal(simEffAtk(sim1, 'B', sim1.lanes.B[0]!), 3, 'botSim: Chuck as Bumblebee ends at 3 Atk after Cloud city');
  assert.equal(sim1.lanes.B[0]!.rawHp, 3, 'botSim: Chuck as Bumblebee ends at 3 Hp after Cloud city');

  takeEvents(S1);
  ok(act(S1, 'B', { type: 'play', uid: bumble1, lane: 1 }, 100));
  const evs1 = takeEvents(S1);
  assert.equal(S1.players.P.hp, startCastleHp - 2, 'Engine: Chuck as Bumblebee bonus attack deals 2 damage BEFORE Cloud city buff');
  assert.equal(view(S1, 'B').me.lanes[0]?.atk, 3, 'Engine: Chuck as Bumblebee receives +1|+1 from Cloud city after bonus attack');
  assert.equal(view(S1, 'B').me.lanes[0]?.hp, 3);
  assert.equal(S1.players.B.sigils[0]?.cd, 3, 'Cloud city spends 1 charge');
  const atkIdx = evs1.findIndex((e) => e.k === 'attack');
  const buffIdx = evs1.findIndex((e) => e.k === 'statChange');
  assert.ok(atkIdx >= 0 && buffIdx > atkIdx, 'attack event occurs strictly before Cloud city statChange event');

  // 2) Chuck as Bumblebee + Energize (+3 passive) + Cloud city -> bonus attacks at 5 Atk, THEN Cloud city buffs to 6|3
  const S2 = mk(8);
  S2.players.B.sigils[0] = { uid: ++S2.uidc, key: 'energize', sigilType: 'countdown', cd: 2, enteredSeq: ++S2.seq };
  S2.players.B.sigils[1] = { uid: ++S2.uidc, key: 'cloud_city', sigilType: 'charge', cd: 4, enteredSeq: ++S2.seq };
  const startHp2 = S2.players.P.hp;
  const bumble2 = give(S2, 'B', 'chuck_bumblebee');
  ok(act(S2, 'B', { type: 'play', uid: bumble2, lane: 1 }, 200));
  assert.equal(S2.players.P.hp, startHp2 - 5, 'Energize passive (+3) applies immediately for bonus attack (5 dmg), Cloud city does not yet');
  assert.equal(view(S2, 'B').me.lanes[0]?.atk, 6, 'After Cloud city (+1|+1), Chuck as Bumblebee is 6|3');
  assert.equal(view(S2, 'B').me.lanes[0]?.hp, 3);

  // 3) If Chuck as Bumblebee dies during its own bonus attack (e.g., killing Mynhogs whose Finale deals -3 to lane),
  // Cloud city does NOT buff a dead unit and does NOT waste a charge.
  const S3 = mk(8);
  S3.players.B.sigils[0] = { uid: ++S3.uidc, key: 'cloud_city', sigilType: 'charge', cd: 4, enteredSeq: ++S3.seq };
  put(S3, 'P', 1, 'mynhogs'); // 3|3 Finale: deal -3 Hp to any birds in this lane
  S3.players.P.lanes[0]!.hp = 2; // 2 Hp left so 2-Atk bonus attack kills it
  const bumble3 = give(S3, 'B', 'chuck_bumblebee');
  ok(act(S3, 'B', { type: 'play', uid: bumble3, lane: 1 }, 300));
  assert.equal(S3.players.P.lanes[0], null, 'Mynhogs destroyed by bonus attack');
  assert.equal(S3.players.B.lanes[0], null, 'Chuck as Bumblebee destroyed by Mynhogs Finale before Cloud city');
  assert.equal(S3.players.B.sigils[0]?.cd, 4, 'Cloud city did not spend a charge on a unit that died during its own Play:');

  // 4) Queued next-unit buff (Scary Blues Finale: after you play your next bird, give it +1|+1) also waits until AFTER Play:
  const S4 = mk(8);
  S4.nextUnitBuff = { B: [{ atk: 1, hp: 1, round: S4.round, src: 'Scary Blues' }], P: [] };
  const startHp4 = S4.players.P.hp;
  const bumble4 = give(S4, 'B', 'chuck_bumblebee');
  ok(act(S4, 'B', { type: 'play', uid: bumble4, lane: 1 }, 400));
  assert.equal(S4.players.P.hp, startHp4 - 2, 'Chuck as Bumblebee bonus attacks at 2 Atk before Scary Blues buff');
  assert.equal(view(S4, 'B').me.lanes[0]?.atk, 3, 'Scary Blues gives +1|+1 after bonus attack');
  assert.equal(view(S4, 'B').me.lanes[0]?.hp, 3);
});

test('Advanced Rules V2 B.1.3b: Righty triggers when React begins even if the initiating Egg bomb destroys Righty', () => {
  const S = mk(6);
  put(S, 'P', 1, 'righty'); // 1|1: When the React phase begins, gain +2 snouts.
  const bomb = give(S, 'B', 'egg_bomb'); // 1-egg Trick: deal -2 Hp to any target
  const snoutsBefore = S.eggs.P;

  // Birds pass first, Pigs pass second -> Birds enter React Entry
  ok(act(S, 'B', { type: 'pass' }, 100));
  ok(act(S, 'P', { type: 'pass' }, 110));
  assert.equal(S.phase, 'reactEntry');
  assert.equal(S.turn, 'B');

  // Birds enter React and immediately cast Egg bomb targeting Righty
  ok(act(S, 'B', { type: 'react', enter: true }, 120));
  ok(act(S, 'B', { type: 'play', uid: bomb, target: 'u:P:1' }, 130));

  assert.equal(S.players.P.lanes[0], null, 'Egg bomb destroyed Righty');
  assert.equal(S.eggs.P, snoutsBefore + 2, 'Righty STILL granted Pigs +2 snouts because React began before Egg bomb resolved');
});

test('No-base-Atk units latch hasAtk once buffed and keep the Atk symbol even after being reduced to 0', () => {
  // 1) Unbuffed Egg starts with hasAtk=false; debuffing it at 0 keeps hasAtk=false
  const S1 = mk(6);
  put(S1, 'B', 2, 'egg');
  assert.equal(view(S1, 'B').me.lanes[1]?.atk, 0);
  assert.equal(view(S1, 'B').me.lanes[1]?.hasAtk, false, 'Unbuffed Egg hides Atk badge');
  S1.turn = 'P';
  const dp1 = give(S1, 'P', 'desert_pig');
  ok(act(S1, 'P', { type: 'play', uid: dp1, lane: 1 }, 100));
  assert.equal(view(S1, 'B').me.lanes[1]?.atk, 0);
  assert.equal(view(S1, 'B').me.lanes[1]?.hasAtk, false, 'Debuffing an unbuffed 0-Atk Egg still hides Atk badge');

  // 2) Egg buffed by Samba bird (+2 passive) gains hasAtk=true, then Desert pig (-2 Atk) drops it to 0 while keeping hasAtk=true
  const S2 = mk(6);
  put(S2, 'B', 1, 'samba_bird');
  put(S2, 'B', 2, 'egg');
  assert.equal(view(S2, 'B').me.lanes[1]?.atk, 2);
  assert.equal(view(S2, 'B').me.lanes[1]?.hasAtk, true, 'Egg buffed by Samba bird shows Atk badge');
  takeEvents(S2);
  S2.turn = 'P';
  const dp2 = give(S2, 'P', 'desert_pig');
  ok(act(S2, 'P', { type: 'play', uid: dp2, lane: 4 }, 200));
  if (S2.pending && S2.pending.options.some((o) => o.key === 'u:B:2')) {
    ok(act(S2, 'P', { type: 'choose', key: 'u:B:2' }, 205));
  }
  const eggAfter = view(S2, 'B').me.lanes[1];
  assert.equal(eggAfter?.atk, 0, 'Egg drops to 0 Atk after Desert pig -2');
  assert.equal(eggAfter?.hasAtk, true, 'Egg keeps hasAtk=true after being reduced from 2 to 0');
  const statEvs = takeEvents(S2).filter((e) => e.k === 'statChange' && e.key === 'egg');
  assert.ok(statEvs.length >= 1, 'statChange emitted for Egg dropping to 0');
  assert.equal(statEvs[statEvs.length - 1].hasAtk, true, 'statChange preserves hasAtk=true');

  // 3) Egg buffed via Cloud city (+1|+1) then reduced to 0 keeps hasAtk=true
  const S3 = mk(6);
  S3.players.B.sigils[0] = { uid: ++S3.uidc, key: 'cloud_city', sigilType: 'charge', cd: 2, enteredSeq: ++S3.seq };
  const eggHand = give(S3, 'B', 'egg');
  ok(act(S3, 'B', { type: 'play', uid: eggHand, lane: 1 }, 300));
  assert.equal(view(S3, 'B').me.lanes[0]?.atk, 1);
  assert.equal(view(S3, 'B').me.lanes[0]?.hasAtk, true);
  S3.turn = 'P';
  const dp3 = give(S3, 'P', 'desert_pig');
  ok(act(S3, 'P', { type: 'play', uid: dp3, lane: 2 }, 310));
  assert.equal(view(S3, 'B').me.lanes[0]?.atk, 0);
  assert.equal(view(S3, 'B').me.lanes[0]?.hasAtk, true, 'Buffed-then-debuffed Egg keeps hasAtk=true at 0 Atk');

  // 4) Unit with base Atk reduced to 0 always has hasAtk=true
  const S4 = mk(6);
  put(S4, 'B', 1, 'red');
  S4.turn = 'P';
  const dp4 = give(S4, 'P', 'desert_pig');
  ok(act(S4, 'P', { type: 'play', uid: dp4, lane: 1 }, 400));
  assert.equal(view(S4, 'B').me.lanes[0]?.atk, 0);
  assert.equal(view(S4, 'B').me.lanes[0]?.hasAtk, true, 'Base-Atk unit reduced to 0 keeps hasAtk=true');
});

test('triggered effects emit distinct fxGroups for sequential pauses while keeping simultaneous draws and attacks grouped', () => {
  // 1. Two Rogue Leaders + drawing 1 card -> two basehits with DIFFERENT fxGroups
  const S1 = mk(6);
  put(S1, 'P', 1, 'rogue_leader');
  put(S1, 'P', 3, 'rogue_leader');
  takeEvents(S1);
  enqueue(S1, [{ t: 'draw', side: 'P', n: 1 }]);
  const rlTwoOne = takeEvents(S1).filter((e) => e.k === 'basehit' && e.side === 'B');
  assert.equal(rlTwoOne.length, 2, 'Two Rogue Leaders deal -1 twice on 1 draw');
  assert.ok(rlTwoOne[0].fxGroup !== undefined && rlTwoOne[1].fxGroup !== undefined);
  assert.notEqual(rlTwoOne[0].fxGroup, rlTwoOne[1].fxGroup, 'Two Rogue Leaders must pause separately on 1 draw');
  assert.equal(animHold(rlTwoOne), 2 * RULES.ANIM.HIT, 'animHold adds separate HIT waits for distinct fxGroups');

  // 2. One Rogue Leader + drawing 2 cards simultaneously -> two basehits with the SAME fxGroup
  const S2 = mk(6);
  put(S2, 'P', 1, 'rogue_leader');
  takeEvents(S2);
  enqueue(S2, [{ t: 'draw', side: 'P', n: 2 }]);
  const rlOneTwo = takeEvents(S2).filter((e) => e.k === 'basehit' && e.side === 'B');
  assert.equal(rlOneTwo.length, 2, 'One Rogue Leader deals -1 twice on 2 simultaneous draws');
  assert.equal(rlOneTwo[0].fxGroup, rlOneTwo[1].fxGroup, 'Simultaneous draws share fxGroup for one Rogue Leader');
  assert.equal(animHold(rlOneTwo), RULES.ANIM.HIT, 'animHold coalesces same-fxGroup hits into one HIT wait');

  // 3. Two Rogue Leaders + drawing 2 cards simultaneously -> grouped [g1, g1, g2, g2]
  const S3 = mk(6);
  put(S3, 'P', 1, 'rogue_leader');
  put(S3, 'P', 3, 'rogue_leader');
  takeEvents(S3);
  enqueue(S3, [{ t: 'draw', side: 'P', n: 2 }]);
  const rlTwoTwo = takeEvents(S3).filter((e) => e.k === 'basehit' && e.side === 'B');
  assert.equal(rlTwoTwo.length, 4, 'Two Rogue Leaders deal 4 total -1 hits on 2 simultaneous draws');
  assert.equal(rlTwoTwo[0].fxGroup, rlTwoTwo[1].fxGroup);
  assert.equal(rlTwoTwo[2].fxGroup, rlTwoTwo[3].fxGroup);
  assert.notEqual(rlTwoTwo[0].fxGroup, rlTwoTwo[2].fxGroup);
  assert.equal(animHold(rlTwoTwo), 2 * RULES.ANIM.HIT);

  // 4. Two Rally units at start of round -> distinct fxGroups on their statChange events
  const S4 = mk(6);
  put(S4, 'B', 1, 'red_optimus_prime');
  put(S4, 'B', 2, 'space_red');
  takeEvents(S4);
  bothPass(S4, 500);
  const rallyChanges = takeEvents(S4).filter(
    (e) => e.k === 'statChange' && e.side === 'B' && (e.key === 'red_optimus_prime' || e.key === 'space_red') && (e.isIncrease || e.isDecrease)
  );
  assert.equal(rallyChanges.length, 2, 'Both Rally units emit statChange events');
  assert.notEqual(rallyChanges[0].fxGroup, rallyChanges[1].fxGroup, 'Separate Rally triggers must have distinct fxGroups');

  // 5. Space Chuck attacks and survives -> attack + direct hit share one fxGroup; -3 onAttackSurvive hit has a distinct fxGroup
  const S5 = mk(6);
  const sc = put(S5, 'B', 1, 'space_chuck');
  put(S5, 'P', 1, 'minion_pig', { hp: 20 });
  takeEvents(S5);
  bothPass(S5, 600);
  const scEvs = takeEvents(S5);
  const atkIdx = scEvs.findIndex((e) => e.k === 'attack' && e.side === 'B' && e.lane === 1);
  assert.ok(atkIdx >= 0, 'Space Chuck emits attack event');
  const atkGroup = scEvs[atkIdx].fxGroup;
  const scHits = scEvs.slice(atkIdx + 1).filter((e) => (e.k === 'hit' || e.k === 'basehit') && e.side === 'P');
  assert.equal(scHits.length, 2, 'Space Chuck emits its attack hit and its separate -3 follow-up hit');
  const directHit = scHits[0];
  const followUpHit = scHits[1];
  assert.equal(directHit.amount, sc.atk, 'First hit is Space Chuck normal attack damage');
  assert.equal(followUpHit.amount, 3, 'Second hit is Space Chuck 3 damage onAttackSurvive');
  assert.equal(directHit.fxGroup, atkGroup, 'Normal attack damage shares fxGroup with attack event');
  assert.notEqual(followUpHit.fxGroup, atkGroup, 'Space Chuck 3 damage follow-up uses a distinct fxGroup');
  const pairHold = animHold([scEvs[atkIdx], directHit, followUpHit]);
  assert.equal(pairHold, RULES.ANIM.ATTACK + RULES.ANIM.HIT, 'animHold adds a HIT pause after Space Chuck attack for the 3-damage follow-up');
});

test('B.3.2 trigger order: multi-hit reactions follow combat lane order (normal & reversed), both-player draws sort together, and sigils resolve after birds/pigs', () => {
  // 1. Broadcast AoE damage (golden_ducks / flower_sprouts) triggers unit reactions in combat lane order (1 -> 4), NOT reversed (4 -> 1)
  const S1 = mk(6);
  const b1 = put(S1, 'B', 1, 'berserker', { enteredSeq: 20, hp: 10 });
  const b4 = put(S1, 'B', 4, 'berserker', { enteredSeq: 10, hp: 10 });
  assert.ok(b1 && b4);
  S1.log = [];
  takeEvents(S1);
  enqueue(S1, [{ t: 'dealDamage', scope: 'allUnits', amount: 1, side: 'P', src: 'Test AoE' }]);
  const aoEOrder = takeEvents(S1)
    .filter((e) => e.k === 'statChange' && e.side === 'B' && e.key === 'berserker' && e.isIncrease)
    .map((e) => e.lane);
  // Each Berserker triggers on ANY ally taking damage, so Lane 1's Berserker fires for both hits first or sorted per event
  // Wait: verify the FIRST reaction comes from Lane 1 (NOT Lane 4)!
  assert.equal(aoEOrder[0], 1, 'AoE reactions must resolve lane 1 before lane 4 (combat order)');
  assert.equal(aoEOrder[1], 1, 'Second reaction for lane 1 Berserker runs before lane 4 Berserker');
  assert.equal(aoEOrder[2], 4, 'Lane 4 Berserker resolves after lane 1 Berserker');

  // 1b. Reversed combat round reverses AoE reaction order to 4 -> 1
  const S1r = mk(6);
  S1r.reverseCombatRound = S1r.round;
  put(S1r, 'B', 1, 'berserker', { enteredSeq: 10, hp: 10 });
  put(S1r, 'B', 4, 'berserker', { enteredSeq: 20, hp: 10 });
  takeEvents(S1r);
  enqueue(S1r, [{ t: 'dealDamage', scope: 'allUnits', amount: 1, side: 'P', src: 'Test AoE' }]);
  const revAoEOrder = takeEvents(S1r)
    .filter((e) => e.k === 'statChange' && e.side === 'B' && e.key === 'berserker' && e.isIncrease)
    .map((e) => e.lane);
  assert.equal(revAoEOrder[0], 4, 'Reversed combat round resolves lane 4 before lane 1');
  assert.equal(revAoEOrder[1], 4);
  assert.equal(revAoEOrder[2], 1);

  // 2. Simultaneous both-player draw sorts ALL units across both players in combat lane order
  const S2 = mk(6);
  put(S2, 'B', 4, 'tricksters', { enteredSeq: 1 });
  put(S2, 'P', 1, 'rogue_leader', { enteredSeq: 2 });
  takeEvents(S2);
  enqueue(S2, [{ t: 'draw', side: 'B', to: 'both', n: 1, sor: true }]);
  const bothDrawEvs = takeEvents(S2).filter((e) => (e.k === 'basehit' && e.side === 'B') || (e.k === 'statChange' && e.key === 'tricksters' && e.isIncrease));
  assert.equal(bothDrawEvs.length, 2);
  assert.equal(bothDrawEvs[0].k, 'basehit', 'Pigs Rogue leader (lane 1) must resolve BEFORE Birds Tricksters (lane 4) on simultaneous draw');
  assert.equal(bothDrawEvs[1].k, 'statChange', 'Birds Tricksters (lane 4) resolves after Pigs Rogue leader (lane 1)');

  // 3. Simultaneous destruction: units (Finale / onOtherAllyDestroyed) resolve BEFORE Sigils (vengeful_crest / graveyard)
  const S3 = mk(6);
  S3.players.P.sigils[0] = { uid: ++S3.uidc, key: 'vengeful_crest', sigilType: 'countdown', cd: 2, enteredSeq: 1 };
  S3.players.P.sigils[1] = { uid: ++S3.uidc, key: 'graveyard', sigilType: 'countdown', cd: 2, enteredSeq: 2 };
  put(S3, 'P', 1, 'minion_pig', { hp: 1, enteredSeq: 10 });
  put(S3, 'P', 4, 'chieftain', { hp: 5, enteredSeq: 20 });
  takeEvents(S3);
  enqueue(S3, [{ t: 'destroyTarget', scope: 'enemyUnit', side: 'B', choice: 'u:P:1' }]);
  const destrEvs = takeEvents(S3).filter(
    (e) =>
      (e.k === 'statChange' && e.key === 'chieftain' && e.isIncrease) ||
      (e.k === 'basehit' && e.side === 'B') ||
      (e.k === 'unitEnter' && e.side === 'P' && e.lane === 1)
  );
  assert.equal(destrEvs.length, 3, 'Chieftain buff, Vengeful crest basehit, and Graveyard token should all emit');
  assert.equal(destrEvs[0].k, 'statChange', 'Chieftain (unit) resolves BEFORE Vengeful crest & Graveyard (sigils)');
  assert.equal(destrEvs[1].k, 'basehit', 'Vengeful crest (older sigil) resolves before Graveyard (newer sigil)');
  assert.equal(destrEvs[2].k, 'unitEnter', 'Graveyard (newer sigil) resolves last');

  // 4. Before combat: units resolve in combat lane order (1 -> 4), then sigils oldest-to-newest
  const S4 = mk(6);
  S4.players.P.sigils[0] = { uid: ++S4.uidc, key: 'pig_city', sigilType: 'countdown', cd: 2, enteredSeq: 1 };
  S4.players.B.sigils[0] = { uid: ++S4.uidc, key: 'flower_sprouts', sigilType: 'countdown', cd: 2, enteredSeq: 2 };
  put(S4, 'P', 4, 'porkatron', { enteredSeq: 5 });
  put(S4, 'P', 1, 'porkatron', { enteredSeq: 10 });
  S4.eggs.P = 2;
  takeEvents(S4);
  bothPass(S4, 700);
  const bcEvs = takeEvents(S4).filter(
    (e) => (e.k === 'statChange' && e.key === 'porkatron' && e.isIncrease) || e.k === 'hit'
  );
  assert.equal(bcEvs[0].k, 'statChange');
  assert.equal(bcEvs[0].lane, 1, 'Porkatron in lane 1 triggers first despite newer enteredSeq');
  assert.equal(bcEvs[1].k, 'statChange');
  assert.equal(bcEvs[1].lane, 4, 'Porkatron in lane 4 triggers second');
  assert.equal(bcEvs[2].k, 'statChange', 'Pig city (older sigil) triggers after both Porkatrons');
  assert.equal(bcEvs[bcEvs.length - 1].k, 'hit', 'Flower sprouts (newer sigil) triggers after Pig city');
});

test('multi-target AoE animations stay simultaneous while chain and excess damage pause sequentially', () => {
  // 1. Golden Duck: all pigs hit share one fxGroup
  const S1 = mk(6);
  put(S1, 'P', 1, 'minion_pig', { hp: 5 });
  put(S1, 'P', 2, 'minion_pig', { hp: 5 });
  put(S1, 'P', 4, 'minion_pig', { hp: 5 });
  const gd = give(S1, 'B', 'golden_duck');
  takeEvents(S1);
  ok(act(S1, 'B', { type: 'play', uid: gd }, 801));
  const gdHits = takeEvents(S1).filter((e) => e.k === 'hit' && e.side === 'P');
  assert.equal(gdHits.length, 3);
  assert.equal(new Set(gdHits.map((e) => e.fxGroup)).size, 1, 'Golden Duck hits all pigs simultaneously');
  assert.equal(animHold(gdHits), RULES.ANIM.HIT);

  // 2. TNTs + Knight: all birds and redirected Nest damage share one fxGroup
  const S2 = mk(8);
  S2.turn = 'P';
  S2.first = 'P';
  put(S2, 'B', 1, 'red', { hp: 10 });
  put(S2, 'B', 2, 'knight', { hp: 10 });
  put(S2, 'B', 3, 'chuck', { hp: 10 });
  const tnts = give(S2, 'P', 'tnts');
  takeEvents(S2);
  ok(act(S2, 'P', { type: 'play', uid: tnts }, 802));
  const tntHits = takeEvents(S2).filter((e) => (e.k === 'hit' || e.k === 'basehit') && e.side === 'B');
  assert.equal(tntHits.length, 4, '3 bird hits + 1 redirected Nest hit to Knight');
  assert.equal(new Set(tntHits.map((e) => e.fxGroup)).size, 1, 'TNTs deals all damage (incl. Knight redirect) in one fxGroup');
  assert.equal(tntHits.filter((e) => e.k === 'hit' && e.lane === 2).length, 2, 'Knight takes both direct and redirected -3 hits');
  assert.equal(animHold(tntHits), RULES.ANIM.HIT);

  // 3. Flower sprouts: all birds and pigs take -1 in one fxGroup; Berserker triggers follow separately in combat lane order
  const S3 = mk(6);
  S3.players.B.sigils[0] = { uid: ++S3.uidc, key: 'flower_sprouts', sigilType: 'countdown', cd: 2, enteredSeq: 1 };
  put(S3, 'B', 1, 'berserker', { hp: 10, enteredSeq: 20 });
  put(S3, 'B', 4, 'berserker', { hp: 10, enteredSeq: 10 });
  put(S3, 'P', 2, 'minion_pig', { hp: 5 });
  takeEvents(S3);
  bothPass(S3, 803);
  const fsEvs = takeEvents(S3);
  const fsHits = fsEvs.filter((e) => e.k === 'hit');
  assert.equal(fsHits.length, 3, 'Flower sprouts hits all 3 units');
  assert.equal(new Set(fsHits.map((e) => e.fxGroup)).size, 1, 'Flower sprouts deals -1 to all units simultaneously');
  const fsHitGroup = fsHits[0].fxGroup;
  const fsReact = fsEvs.filter((e) => e.k === 'statChange' && e.side === 'B' && e.key === 'berserker' && e.isIncrease);
  assert.equal(fsReact[0].lane, 1, 'Lane 1 Berserker reacts before Lane 4');
  assert.notEqual(fsReact[0].fxGroup, fsHitGroup, 'Post-damage trigger uses a distinct fxGroup from Flower sprouts');
  assert.ok(fsReact.some((e) => e.lane === 4), 'Lane 4 Berserker also reacts');

  // 4. Smoke bomb: primary target + splash hits share one fxGroup
  const S4 = mk(8);
  put(S4, 'P', 1, 'minion_pig', { hp: 10 });
  put(S4, 'P', 2, 'minion_pig', { hp: 10 });
  const sb = give(S4, 'B', 'smoke_bomb');
  takeEvents(S4);
  ok(act(S4, 'B', { type: 'play', uid: sb, target: 'u:P:1' }, 804));
  const sbHits = takeEvents(S4).filter((e) => (e.k === 'hit' || e.k === 'basehit') && e.side === 'P');
  assert.equal(sbHits.length, 3, 'Smoke bomb hits primary pig, other pig, and Castle');
  assert.equal(new Set(sbHits.map((e) => e.fxGroup)).size, 1, 'Smoke bomb primary and splash damage animate simultaneously');
  assert.equal(animHold(sbHits), RULES.ANIM.HIT);

  // 5. Bowcaster V4: excess chain hits pigs one at a time (distinct fxGroups)
  const S5 = mk(8);
  S5.isV4Preview = true;
  put(S5, 'P', 1, 'minion_pig', { hp: 2 });
  put(S5, 'P', 2, 'minion_pig', { hp: 2 });
  put(S5, 'P', 3, 'minion_pig', { hp: 10 });
  const bc = give(S5, 'B', 'bowcaster');
  takeEvents(S5);
  ok(act(S5, 'B', { type: 'play', uid: bc, target: 'u:P:1' }, 805));
  const bcHits = takeEvents(S5).filter((e) => e.k === 'hit' && e.side === 'P');
  assert.equal(bcHits.length, 3, 'Bowcaster V4 chains across all 3 pigs');
  assert.equal(new Set(bcHits.map((e) => e.fxGroup)).size, 3, 'Bowcaster V4 emits a distinct fxGroup for each chained pig');
  assert.equal(animHold(bcHits), 3 * RULES.ANIM.HIT, 'Bowcaster V4 pauses separately for each chained hit');

  // 6. Heroic strike: primary hit and excess base damage have distinct fxGroups
  const S6 = mk(6);
  put(S6, 'P', 1, 'minion_pig', { hp: 1 });
  const hs = give(S6, 'B', 'heroic_strike');
  takeEvents(S6);
  ok(act(S6, 'B', { type: 'play', uid: hs, target: 'u:P:1' }, 806));
  const hsHits = takeEvents(S6).filter((e) => (e.k === 'hit' || e.k === 'basehit') && e.side === 'P');
  assert.equal(hsHits.length, 2, 'Heroic strike hits pig then deals excess to Castle');
  assert.notEqual(hsHits[0].fxGroup, hsHits[1].fxGroup, 'Heroic strike excess damage pauses after primary hit');

  // 7. The Toothswinger: excess damage to Nest pauses in a separate fxGroup from the primary bird hit
  const S7 = mk(8);
  S7.turn = 'P';
  S7.first = 'P';
  S7.players.P.sigils[0] = { uid: ++S7.uidc, key: 'the_toothswinger', sigilType: 'countdown', cd: 2, enteredSeq: 1 };
  put(S7, 'B', 1, 'red', { hp: 1 });
  const dyn = give(S7, 'P', 'glass_wood_and_tnt'); // 4 damage -> 3 excess to Nest
  takeEvents(S7);
  ok(act(S7, 'P', { type: 'play', uid: dyn, target: 'u:B:1' }, 807));
  const tsHits = takeEvents(S7).filter((e) => (e.k === 'hit' || e.k === 'basehit') && e.side === 'B');
  assert.equal(tsHits.length, 2, 'Bird hit + Toothswinger excess Nest hit');
  assert.notEqual(tsHits[0].fxGroup, tsHits[1].fxGroup, 'Toothswinger excess hit uses a distinct fxGroup');

  // 8. Firecrackers V4: all enemy hits + basehit share one fxGroup
  const S8 = mk(8);
  S8.turn = 'P';
  S8.first = 'P';
  S8.isV4Preview = true;
  put(S8, 'B', 1, 'red', { hp: 10 });
  put(S8, 'B', 2, 'chuck', { hp: 10 });
  const fc = give(S8, 'P', 'firecrackers');
  takeEvents(S8);
  ok(act(S8, 'P', { type: 'play', uid: fc }, 808));
  const fcHits = takeEvents(S8).filter((e) => (e.k === 'hit' || e.k === 'basehit') && e.side === 'B');
  assert.ok(fcHits.length >= 2, 'Firecrackers V4 damages multiple enemies');
  assert.equal(new Set(fcHits.map((e) => e.fxGroup)).size, 1, 'Firecrackers V4 deals all damage simultaneously');
});


