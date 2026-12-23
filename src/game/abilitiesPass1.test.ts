import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, type Side } from './cards';
import { DECKS } from './decks';
import { act, newGame, takeEvents, view, type GameState, type UnitInstance } from './engine';
import { chooseBotAction } from './bot';
import { getQuestProgressInfo } from '../utils/cardGlossary';

function ok(r: { ok: boolean; error?: string }) {
  assert.equal(r.ok, true, r.error || 'expected ok');
}

function mk(round = 6, first: Side = 'B'): GameState {
  const S = newGame({
    seed: 7,
    now: 0,
    noTimer: true,
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
  });
  ok(act(S, 'B', { type: 'mulligan', uids: [] }, 10));
  ok(act(S, 'P', { type: 'mulligan', uids: [] }, 20));
  Object.assign(S, {
    round,
    turn: first,
    first,
    passed: { B: false, P: false },
    eggs: { B: round, P: round },
    maxEggs: { B: round, P: round },
  });
  S.players.B.hand = [];
  S.players.P.hand = [];
  takeEvents(S);
  return S;
}

function give(S: GameState, side: Side, key: string, extra?: Partial<{ costDelta: number; setCost: number }>): number {
  const uid = ++S.uidc;
  S.players[side].hand.push({ uid, key, ...(extra || {}) });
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

function resolveAllPending(S: GameState, side: Side, pick?: (keys: string[]) => string) {
  let guard = 0;
  while (S.pending && S.pending.side === side && !S.winner && guard++ < 15) {
    const keys = S.pending.options.map((o) => o.key);
    const chosen = pick ? pick(keys) : keys[0];
    ok(act(S, side, { type: 'choose', key: chosen }, 500 + guard));
  }
}

// ===========================================================================
// 1. QUEST SIGILS: ACTUAL-COST RULE, BITMASK, PROGRESS EVENTS & TOOLTIP INFO
// ===========================================================================

test('The Pork Star checks actual snouts spent: discounted 7-cost does NOT count, King smack XXL spending 7+ DOES count', () => {
  const S = mk(10, 'P');
  S.eggs.P = 50;
  S.maxEggs.P = 50;
  const ps = give(S, 'P', 'the_pork_star');
  ok(act(S, 'P', { type: 'play', uid: ps }, 100));
  ok(act(S, 'B', { type: 'pass' }, 110));

  // Put a high-Hp bird on board so King smack XXL has a target
  const bird = put(S, 'B', 1, 'terence');
  bird.hp = 20;

  // 1) Discounted 7-cost Pig (Jango Fatt) played for 5 snouts -> must NOT advance The Pork Star!
  takeEvents(S);
  const discountedPig = give(S, 'P', 'jango_fatt', { setCost: 5 });
  ok(act(S, 'P', { type: 'play', uid: discountedPig, lane: 1 }, 120));
  resolveAllPending(S, 'P');
  assert.equal(S.players.P.sigils[0]?.progress, 0, 'discounted 7-cost card played for 5 must not count');
  assert.equal(takeEvents(S).some((e) => e.k === 'questProgress'), false);

  // 2) Full-cost 7-snout Pig -> counts (1/3) and emits questProgress
  const fullPig = give(S, 'P', 'jango_fatt');
  ok(act(S, 'P', { type: 'play', uid: fullPig, lane: 2 }, 130));
  resolveAllPending(S, 'P');
  assert.equal(S.players.P.sigils[0]?.progress, 1);
  const ev1 = takeEvents(S).find((e) => e.k === 'questProgress');
  assert.equal(ev1?.progress, 1);
  assert.equal(ev1?.goal, 3);
  assert.equal(ev1?.completed, false);

  // Verify tooltip progress info
  const pView = view(S, 'P');
  const qInfo = getQuestProgressInfo(pView.me.sigils[0]!);
  assert.ok(qInfo);
  assert.equal(qInfo.progress, 1);
  assert.equal(qInfo.goal, 3);
  assert.match(qInfo.label, /1\/3/);

  // 3) King smack XXL spending 5 snouts -> does NOT count
  bird.hp = 20;
  const kxxl1 = give(S, 'P', 'king_smack_xxl');
  ok(act(S, 'P', { type: 'play', uid: kxxl1, target: 'u:B:1' }, 140));
  assert.ok(S.pending?.options.some((o) => o.key === 'x:5'));
  ok(act(S, 'P', { type: 'choose', key: 'x:5' }, 145));
  assert.equal(S.players.P.sigils[0]?.progress, 1, 'King smack XXL spending 5 snouts must not count');
  assert.equal(bird.hp, 15);
  takeEvents(S);

  // 4) King smack XXL spending 7 snouts -> COUNTS (2/3)!
  const kxxl2 = give(S, 'P', 'king_smack_xxl');
  ok(act(S, 'P', { type: 'play', uid: kxxl2, target: 'u:B:1' }, 150));
  ok(act(S, 'P', { type: 'choose', key: 'x:7' }, 155));
  assert.equal(S.players.P.sigils[0]?.progress, 2, 'King smack XXL spending 7 snouts must count');
  const ev2 = takeEvents(S).find((e) => e.k === 'questProgress');
  assert.equal(ev2?.progress, 2);
  assert.equal(ev2?.goal, 3);
  assert.equal(bird.hp, 8);

  // 5) Final 7-snout card -> 3/3 completed & Pigs win!
  const fullPig2 = give(S, 'P', 'jango_fatt');
  ok(act(S, 'P', { type: 'play', uid: fullPig2, lane: 3 }, 160));
  assert.equal(S.winner, 'P');
  const evFinal = takeEvents(S).find((e) => e.k === 'questProgress');
  assert.equal(evFinal?.progress, 3);
  assert.equal(evFinal?.goal, 3);
  assert.equal(evFinal?.completed, true);
});

test('The Cellar of Dynamite tracks actual eggs spent 1..9 in bitmask, avoids duplicate flashes, and wins at 9', () => {
  const S = mk(10, 'B');
  S.eggs.B = 60;
  S.maxEggs.B = 60;
  const cellar = give(S, 'B', 'the_cellar_of_dynamite');
  ok(act(S, 'B', { type: 'play', uid: cellar }, 100));
  ok(act(S, 'P', { type: 'pass' }, 110));
  takeEvents(S);

  // Play a 4-egg trick discounted to 1 egg -> marks cost 1 (actual eggs spent!), not 4
  const discTrick = give(S, 'B', 'hatchery', { setCost: 1 });
  ok(act(S, 'B', { type: 'play', uid: discTrick }, 120));
  assert.equal(S.players.B.sigils[0]?.progress, 1);
  assert.equal(S.players.B.sigils[0]?.progressMask, 1 << 0);
  const ev1 = takeEvents(S).find((e) => e.k === 'questProgress');
  assert.equal(ev1?.costPlayed, 1);
  assert.equal(ev1?.completed, false);

  // Playing another 1-egg card -> NO duplicate progress or flash!
  const dup1 = give(S, 'B', 'egg_bomb');
  ok(act(S, 'B', { type: 'play', uid: dup1, target: 'b:P' }, 130));
  assert.equal(S.players.B.sigils[0]?.progress, 1);
  assert.equal(takeEvents(S).some((e) => e.k === 'questProgress'), false);

  // Check getQuestProgressInfo checklist mask for 1..9
  const bView = view(S, 'B');
  const qInfo = getQuestProgressInfo(bView.me.sigils[0]!);
  assert.ok(qInfo);
  assert.equal(qInfo.progress, 1);
  assert.equal(qInfo.goal, 9);
  assert.equal(qInfo.progressMask, 1 << 0);
  assert.equal(((qInfo.progressMask ?? 0) & (1 << 0)) !== 0, true);
  assert.equal(((qInfo.progressMask ?? 0) & (1 << 1)) !== 0, false);

  // Play costs 2..9 via setCost tricks
  for (let cost = 2; cost <= 9; cost++) {
    takeEvents(S);
    const uid = give(S, 'B', 'egg_bomb', { setCost: cost });
    S.players.P.hp = 40;
    ok(act(S, 'B', { type: 'play', uid, target: 'b:P' }, 140 + cost * 5));
    const ev = takeEvents(S).find((e) => e.k === 'questProgress');
    assert.equal(ev?.costPlayed, cost);
    assert.equal(ev?.completed, cost === 9);
  }
  assert.equal(S.winner, 'B');
});

// ===========================================================================
// 2. FAMILY 1 — DIRECT DAMAGE, SPLASH, EXCESS, MITIGATION
// ===========================================================================

test('Family 1: Hot sauce leaves unit at 1 Hp minimum, Bowcaster sends excess to right pig, Hatchling bomb boosts card dmg', () => {
  const S = mk(10, 'B');
  S.eggs.B = 20;
  const pig1 = put(S, 'P', 1, 'small_pig'); // lane 1
  pig1.hp = 3;
  const pig2 = put(S, 'P', 2, 'small_pig'); // Bird's right pig = lane 2
  pig2.hp = 10;

  // Hot sauce deals 4 damage, can't reduce unit below 1 Hp
  const hs = give(S, 'B', 'hot_sauce');
  ok(act(S, 'B', { type: 'play', uid: hs, target: 'u:P:1' }, 100));
  assert.equal(S.players.P.lanes[0]?.hp, 1, 'Hot sauce must leave pig at 1 Hp');

  ok(act(S, 'P', { type: 'pass' }, 110));

  // Put Hatchling bomb (+1 card damage) and cast Bowcaster (8 dmg + 1 = 9 dmg -> 1 kills pig1, 8 excess hits pig2!)
  put(S, 'B', 3, 'hatchling_bomb');
  const bc = give(S, 'B', 'bowcaster');
  ok(act(S, 'B', { type: 'play', uid: bc, target: 'u:P:1' }, 120));
  assert.equal(S.players.P.lanes[0], null, 'pig1 dies to Bowcaster');
  assert.equal(pig2.hp, 2, '8 excess damage from Bowcaster (8+1-1) spills onto right pig');
});

test('Family 1: Prince Porky caps damage at 3, Scuba pig ignores non-combat dmg, Bubbles Jazz reduces dmg by 2', () => {
  const S = mk(10, 'B');
  S.eggs.B = 20;
  const porky = put(S, 'P', 1, 'prince_porky');
  porky.hp = 10;
  const scuba = put(S, 'P', 2, 'scuba_pig');
  scuba.hp = 5;
  const jazz = put(S, 'B', 3, 'bubbles_jazz');
  jazz.hp = 8;

  // Scuba pig ignores Egg bomb (non-combat trick damage)
  const eb = give(S, 'B', 'egg_bomb');
  ok(act(S, 'B', { type: 'play', uid: eb, target: 'u:P:2' }, 100));
  assert.equal(scuba.hp, 5, 'Scuba pig must take 0 non-combat damage');

  // Pigs cast King smack XXL for 5 on Bubbles Jazz -> reduced by 2 -> takes 3 damage
  const kxxl = give(S, 'P', 'king_smack_xxl');
  S.eggs.P = 10;
  ok(act(S, 'P', { type: 'play', uid: kxxl, target: 'u:B:3' }, 110));
  ok(act(S, 'P', { type: 'choose', key: 'x:5' }, 115));
  assert.equal(jazz.hp, 5, 'Bubbles Jazz reduces damage by 2 (5 -> 3)');

  // Prince Porky caps 6 combat damage to 3
  const strongBird = put(S, 'B', 1, 'terence');
  strongBird.atk = 6;
  strongBird.hp = 10;
  ok(act(S, 'B', { type: 'pass' }, 120));
  ok(act(S, 'P', { type: 'pass' }, 130));
  if (S.phase === 'reactEntry') ok(act(S, S.turn!, { type: 'react', enter: false }, 135));
  assert.equal(porky.hp, 7, 'Prince Porky caps incoming damage to 3');
});

test('Family 1: Firecrackers deals 5x1 damage and enforces at least 2 distinct targets', () => {
  const S = mk(10, 'B');
  S.eggs.B = 10;
  const pig = put(S, 'P', 1, 'small_pig'); // unshielded target
  pig.hp = 10;
  const fc = give(S, 'B', 'firecrackers');
  ok(act(S, 'B', { type: 'play', uid: fc }, 100));

  // Pick pig 4 times in a row
  for (let i = 0; i < 4; i++) {
    assert.ok(S.pending?.options.some((o) => o.key === 'u:P:1'));
    ok(act(S, 'B', { type: 'choose', key: 'u:P:1' }, 110 + i));
  }
  // On the 5th pick, u:P:1 MUST be excluded to enforce 2+ distinct targets!
  assert.ok(S.pending);
  assert.equal(S.pending.options.some((o) => o.key === 'u:P:1'), false, '5th Firecrackers pick must exclude sole repeated target');
  ok(act(S, 'B', { type: 'choose', key: 'b:P' }, 120));
  assert.equal(S.pending, null);
  assert.equal(pig.hp, 6);
  assert.equal(S.players.P.hp, 19);
});

// ===========================================================================
// 3. FAMILY 2 — STAT MODS, PERSPECTIVE LANES, MODAL, SIGIL MOD, WIZARD
// ===========================================================================

test('Family 2: Pigtrooper (Pig left-most = lane 4), Snowtrooper (Pig right-most = lane 1), Wizard once-only at 8 eggs', () => {
  const S = mk(8, 'P');
  S.eggs.P = 12;
  const pt4 = give(S, 'P', 'pigtrooper'); // 2|1 -> Play: +1|+1 in Pig left-most lane (lane 4)!
  ok(act(S, 'P', { type: 'play', uid: pt4, lane: 4 }, 100));
  assert.equal(S.players.P.lanes[3]?.atk, 3, 'Pigtrooper gets +1|+1 in lane 4');
  assert.equal(S.players.P.lanes[3]?.hp, 2);

  ok(act(S, 'B', { type: 'pass' }, 105));
  const pt2 = give(S, 'P', 'pigtrooper'); // NOT in lane 4 -> stays 2|1
  ok(act(S, 'P', { type: 'play', uid: pt2, lane: 2 }, 110));
  assert.equal(S.players.P.lanes[1]?.atk, 2, 'Pigtrooper in lane 2 does not trigger');

  const st1 = give(S, 'P', 'snowtrooper'); // 2|1 -> Play: +1|+1 in Pig right-most lane (lane 1)!
  ok(act(S, 'P', { type: 'play', uid: st1, lane: 1 }, 115));
  assert.equal(S.players.P.lanes[0]?.atk, 3, 'Snowtrooper gets +1|+1 in lane 1');
  assert.equal(S.players.P.lanes[0]?.hp, 2);

  // Wizard: once you have 8 eggs, gets +2|+2 ONCE only
  const S2 = mk(8, 'B');
  S2.eggs.B = 12;
  S2.maxEggs.B = 12;
  const wizUid = give(S2, 'B', 'wizard');
  ok(act(S2, 'B', { type: 'play', uid: wizUid, lane: 2 }, 200));
  const wiz = S2.players.B.lanes[1]!;
  const baseAtk = CARDS.wizard.atk ?? 0;
  const baseHp = CARDS.wizard.hp ?? 1;
  assert.equal(wiz.atk, baseAtk + 2, 'Wizard triggers at 8+ eggs');
  assert.equal(wiz.hp, baseHp + 2);
  assert.equal(wiz.wizardTriggered, true);

  // Pass through combat to next round with 9+ eggs -> Wizard must NOT trigger a second time!
  ok(act(S2, 'P', { type: 'pass' }, 210));
  ok(act(S2, 'B', { type: 'pass' }, 220));
  if (S2.phase === 'reactEntry') ok(act(S2, S2.turn!, { type: 'react', enter: false }, 225));
  assert.equal(S2.players.B.lanes[1]?.atk, baseAtk + 2, 'Wizard must not trigger twice');
});

test('Family 2: Gardener pig modifies sigil countdown, Energonicons modal resolves 2 choices, Didgeridork splits perm/temp stats', () => {
  const S = mk(8, 'B');
  S.eggs.B = 20;
  const ms = give(S, 'B', 'mating_season');
  ok(act(S, 'B', { type: 'play', uid: ms }, 100));
  const cdBefore = S.players.B.sigils[0]?.cd as number;
  assert.equal(cdBefore, CARDS.mating_season.countdown);

  // Pigs play Gardener pig to reduce Birds' Mating Season by 1 (auto-selects the only Sigil s:B:0)
  S.eggs.P = 10;
  const gp = give(S, 'P', 'gardener_pig');
  ok(act(S, 'P', { type: 'play', uid: gp, lane: 1 }, 110));
  assert.ok(S.pending?.options.some((o) => o.key === 'd:-1'));
  ok(act(S, 'P', { type: 'choose', key: 'd:-1' }, 120));
  assert.equal(S.players.B.sigils[0]?.cd, cdBefore - 1, 'Gardener pig decremented Mating Season countdown');

  // Birds play Didgeridork on Red -> +3 Hp permanently, +3 Atk this round
  const red = put(S, 'B', 2, 'red');
  const hpBefore = red.hp;
  const didge = give(S, 'B', 'didgeridork');
  ok(act(S, 'B', { type: 'play', uid: didge, target: 'u:B:2' }, 130));
  assert.equal(red.hp, hpBefore + 3);
  assert.equal(red.tmpAtk, 3);

  // Energonicons modal (2 picks)
  ok(act(S, 'P', { type: 'pass' }, 140));
  const en = give(S, 'B', 'energonicons');
  ok(act(S, 'B', { type: 'play', uid: en }, 150));
  assert.ok(S.pending && S.pending.options.every((o) => o.kind === 'choice'));
  ok(act(S, 'B', { type: 'choose', key: 'm:0' }, 155));
  resolveAllPending(S, 'B');
  assert.equal(S.pending, null);
});

// ===========================================================================
// 4. FAMILY 3 — TOKENS, OPPONENT-SIDE TOKENS, REVIVE, COPY
// ===========================================================================

test('Family 3: Beatrice spawns Guard token on opponent lane and Revive summons from discard', () => {
  const S = mk(10, 'B');
  S.eggs.B = 25;

  // Beatrice spawns 0|3 Guard Pig token on Pig's lane 3!
  const beatrice = give(S, 'B', 'beatrice');
  ok(act(S, 'B', { type: 'play', uid: beatrice, lane: 1 }, 100));
  assert.ok(S.pending?.options.some((o) => o.key === 'l:P:3'));
  ok(act(S, 'B', { type: 'choose', key: 'l:P:3' }, 105));
  assert.ok(S.players.P.lanes[2], 'Beatrice spawned token on opponent lane 3');
  assert.equal(S.players.P.lanes[2]?.token, true);

  ok(act(S, 'P', { type: 'pass' }, 110));

  // Revive summons the only Bird in discard pile; because Beatrice's token has Guard in lane 3, both single options auto-resolve into lane 3!
  S.players.B.discard.push({ uid: ++S.uidc, key: 'terence' });
  const rev = give(S, 'B', 'revive');
  ok(act(S, 'B', { type: 'play', uid: rev }, 120));
  assert.equal(S.pending, null);
  assert.equal(S.players.B.lanes[2]?.key, 'terence', 'Terence summoned into Guarded lane 3');
});

// ===========================================================================
// 5. FAMILY 4 — DRAW/TUTOR, DISCARD COST, FIRE ORB, CROSS PORTAL
// ===========================================================================

test('Family 4: Choose your bird draws 3 & keeps 1, Fire orb escalates (3->4) & shuffles back, Cross portal allows React unit', () => {
  const S = mk(10, 'B');
  S.eggs.B = 25;
  S.players.B.deck.push({ uid: ++S.uidc, key: 'terence' });
  S.players.B.deck.push({ uid: ++S.uidc, key: 'red' });
  S.players.B.deck.push({ uid: ++S.uidc, key: 'bubbles' });

  const cyb = give(S, 'B', 'choose_your_bird');
  ok(act(S, 'B', { type: 'play', uid: cyb }, 100));
  assert.equal(S.pending?.options.length, 3);
  const terenceOpt = S.pending!.options.find((o) => o.cardKey === 'terence')!;
  ok(act(S, 'B', { type: 'choose', key: terenceOpt.key }, 105));
  assert.equal(S.players.B.hand.some((c) => c.key === 'terence'), true);
  assert.equal(S.players.B.discard.length >= 2, true);

  ok(act(S, 'P', { type: 'pass' }, 110));

  // Fire orb: first cast deals 3, shuffles back; second cast deals 4!
  const hp0 = S.players.P.hp;
  const fo1 = give(S, 'B', 'fire_orb');
  ok(act(S, 'B', { type: 'play', uid: fo1, target: 'b:P' }, 120));
  assert.equal(S.players.P.hp, hp0 - 3, 'first Fire orb deals 3 damage');
  assert.equal(S.players.B.deck.some((c) => c.key === 'fire_orb'), true);

  const fo2 = give(S, 'B', 'fire_orb');
  ok(act(S, 'B', { type: 'play', uid: fo2, target: 'b:P' }, 130));
  assert.equal(S.players.P.hp, hp0 - 7, 'second Fire orb deals 4 damage (3+4=7 total)');

  // Cross portal allows playing a unit during React!
  const S3 = mk(6, 'P');
  S3.eggs.B = 10;
  const cp3 = give(S3, 'B', 'cross_portal');
  const red3 = give(S3, 'B', 'red');
  ok(act(S3, 'P', { type: 'play', uid: give(S3, 'P', 'small_pig'), lane: 4 }, 210));
  ok(act(S3, 'B', { type: 'play', uid: cp3 }, 215));
  ok(act(S3, 'P', { type: 'play', uid: give(S3, 'P', 'small_pig'), lane: 3 }, 220));
  ok(act(S3, 'B', { type: 'pass' }, 225)); // Birds pass FIRST -> Birds get React!
  ok(act(S3, 'P', { type: 'pass' }, 230));
  assert.equal(S3.phase, 'reactEntry');
  assert.equal(S3.turn, 'B');
  assert.equal(S3.entryOk, true, 'Cross portal enables React entry with a Bird in hand');
  assert.equal(view(S3, 'B').me.hand.find((h) => h.uid === red3)?.ok, true, 'Bird is playable in reactEntry via Cross portal');
  ok(act(S3, 'B', { type: 'react', enter: true }, 235));
  ok(act(S3, 'B', { type: 'play', uid: red3, lane: 1 }, 240));
  assert.equal(S3.players.B.lanes[0]?.key, 'red');
});

// ===========================================================================
// 6. FAMILY 5 — STUN, RECALL, SWAP, STRIPED BIRD, PRISONER PIG, GUARDIAN
// ===========================================================================

test('Family 5: Cordon Bleugh gives -1 Atk then stuns exact 1-Atk pigs, Striped bird recalls instead of dying, Prisoner pig unstuns on 3 draws', () => {
  const S = mk(10, 'B');
  S.eggs.B = 20;
  S.eggs.P = 20;
  const atk2 = put(S, 'P', 1, 'small_pig');
  atk2.atk = 2; // after -1 Atk -> 1 Atk -> STUNNED!
  const atk1 = put(S, 'P', 2, 'small_pig');
  atk1.atk = 1; // after -1 Atk -> 0 Atk -> NOT stunned!
  const atk4 = put(S, 'P', 3, 'small_pig');
  atk4.atk = 4; // after -1 Atk -> 3 Atk -> NOT stunned!

  const cb = give(S, 'B', 'cordon_bleugh');
  ok(act(S, 'B', { type: 'play', uid: cb }, 100));
  assert.equal(atk2.atk, 1);
  assert.equal(view(S, 'P').me.lanes[0]?.stunned, true, '2-Atk pig becomes 1 Atk and is stunned');
  assert.equal(view(S, 'P').me.lanes[1]?.stunned, false, '1-Atk pig becomes 0 Atk and is NOT stunned');
  assert.equal(view(S, 'P').me.lanes[2]?.stunned, false, '4-Atk pig becomes 3 Atk and is NOT stunned');

  // Striped bird Finale: recalls itself to hand instead of dying!
  S.players.B.hand = [];
  const sb = put(S, 'B', 3, 'striped_bird');
  sb.hp = 1;
  const dyn = give(S, 'P', 'dynamite');
  ok(act(S, 'P', { type: 'play', uid: dyn, target: 'u:B:3' }, 120));
  assert.equal(S.players.B.lanes[2], null);
  assert.equal(S.players.B.hand.some((c) => c.key === 'striped_bird'), true, 'Striped bird recalled to hand');
  assert.equal(S.players.B.discard.some((c) => c.key === 'striped_bird'), false, 'Striped bird did not go to discard');

  // Prisoner pig starts stunned, unstuns after drawing 3 cards
  ok(act(S, 'B', { type: 'pass' }, 125));
  const ppUid = give(S, 'P', 'prisoner_pig');
  ok(act(S, 'P', { type: 'play', uid: ppUid, lane: 4 }, 130));
  assert.equal(view(S, 'P').me.lanes[3]?.stunned, true);
  // Draw 3 cards via Wooden loot crate
  const wlc = give(S, 'P', 'wooden_loot_crate');
  ok(act(S, 'P', { type: 'play', uid: wlc }, 140));
  resolveAllPending(S, 'P');
  assert.equal(view(S, 'P').me.lanes[3]?.stunned, false, 'Prisoner pig unstuns after 3 card draws');
});

test('Family 5: Charged Matilda swaps places with another bird, Guardian intercepts lethal attack on adjacent bird', () => {
  const S = mk(10, 'B');
  S.eggs.B = 20;
  put(S, 'B', 1, 'red');
  put(S, 'B', 3, 'terence');

  // Charged Matilda played in lane 2 swaps places with lane 1 (Red)!
  const cm = give(S, 'B', 'charged_matilda');
  ok(act(S, 'B', { type: 'play', uid: cm, lane: 2 }, 100));
  ok(act(S, 'B', { type: 'choose', key: 'u:B:1' }, 105));
  assert.equal(S.players.B.lanes[0]?.key, 'charged_matilda');
  assert.equal(S.players.B.lanes[1]?.key, 'red');

  // Guardian moves in front of an attacking pig in an open lane!
  const S2 = mk(8, 'B');
  const guard = put(S2, 'B', 2, 'guardian'); // lane 2, while lane 1 is open
  const guardHpBefore = guard.hp;
  const killer = put(S2, 'P', 1, 'small_pig');
  killer.atk = 4;
  killer.hp = 8;
  const nestBefore = S2.players.B.hp;

  ok(act(S2, 'B', { type: 'pass' }, 120));
  ok(act(S2, 'P', { type: 'pass' }, 125));
  if (S2.phase === 'reactEntry') ok(act(S2, S2.turn!, { type: 'react', enter: false }, 130));
  assert.equal(S2.players.B.hp, nestBefore, 'Guardian jumped in front of the pig, saving the Nest');
  assert.equal(S2.players.B.lanes[0]?.key, 'guardian', 'Guardian moved into lane 1');
  assert.equal(S2.players.B.lanes[1], null, 'Guardian left lane 2');
  assert.ok((S2.players.B.lanes[0]?.hp ?? 0) < guardHpBefore, 'Guardian absorbed the pig attack');
});

// ===========================================================================
// 7. SOLO BOT COMPATIBILITY WITH ALL NEW PENDING PROMPT KINDS
// ===========================================================================

test('Solo Bot cleanly resolves modal choices, King smack XXL spend, Gardener Pig sigils, Beatrice opp-lane, and keep-card prompts', () => {
  // 1) King smack XXL spend prompt
  const S = mk(10, 'P');
  S.eggs.P = 10;
  const bird = put(S, 'B', 1, 'terence');
  bird.hp = 4;
  const kxxl = give(S, 'P', 'king_smack_xxl');
  ok(act(S, 'P', { type: 'play', uid: kxxl, target: 'u:B:1' }, 100));
  const botAct1 = chooseBotAction(view(S, 'P'));
  assert.ok(botAct1 && botAct1.type === 'choose' && botAct1.key?.startsWith('x:'));
  ok(act(S, 'P', botAct1, 105));
  assert.equal(S.pending, null);
  assert.equal(S.players.B.lanes[0], null, 'Bot spent enough snouts to kill Terence');

  // 2) Beatrice opponent-lane prompt
  const S2 = mk(6, 'B');
  S2.eggs.B = 10;
  const bUid = give(S2, 'B', 'beatrice');
  ok(act(S2, 'B', { type: 'play', uid: bUid, lane: 1 }, 110));
  const botAct2 = chooseBotAction(view(S2, 'B'));
  assert.ok(botAct2 && botAct2.type === 'choose' && botAct2.key?.startsWith('l:P:'));
  ok(act(S2, 'B', botAct2, 115));
  assert.equal(S2.pending, null);

  // 3) Energonicons modal prompt
  const S3 = mk(8, 'B');
  S3.eggs.B = 10;
  put(S3, 'B', 1, 'red');
  put(S3, 'P', 1, 'small_pig');
  const enUid = give(S3, 'B', 'energonicons');
  ok(act(S3, 'B', { type: 'play', uid: enUid }, 120));
  let guard = 0;
  while (S3.pending && guard++ < 10) {
    const ba = chooseBotAction(view(S3, S3.pending.side));
    assert.ok(ba, 'Bot must always answer pending modal choices');
    ok(act(S3, S3.pending.side, ba, 125 + guard));
  }
  assert.equal(S3.pending, null);

  // 4) Choose your bird keep-1 prompt
  const S4 = mk(8, 'B');
  S4.eggs.B = 10;
  S4.players.B.deck.push({ uid: ++S4.uidc, key: 'terence' });
  S4.players.B.deck.push({ uid: ++S4.uidc, key: 'red' });
  S4.players.B.deck.push({ uid: ++S4.uidc, key: 'egg_bomb' });
  const cybUid = give(S4, 'B', 'choose_your_bird');
  ok(act(S4, 'B', { type: 'play', uid: cybUid }, 130));
  const botAct4 = chooseBotAction(view(S4, 'B'));
  assert.ok(botAct4 && botAct4.type === 'choose');
  ok(act(S4, 'B', botAct4, 135));
  assert.equal(S4.pending, null);
  assert.equal(S4.players.B.hand.length, 1);
});
