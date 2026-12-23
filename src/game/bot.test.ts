import test from 'node:test';
import assert from 'node:assert/strict';
import { act, CARDS, newGame, takeEvents, view, type ActionInput, type GameState, type PlayerView, type Side } from './engine';
import { DECKS } from './decks';
import { chooseBotAction } from './bot';
import { analyzeDeckProfile, BOT_DECK_REGISTRY, pickBotDeck, resolveBotDeckProfile } from './botDecks';

/** Exact replica of the legacy dumb bot for head-to-head benchmarking. */
function legacyBotAction(v: PlayerView): ActionInput | null {
  if (!v || v.winner) return null;
  if (v.phase === 'mulligan') {
    if (!v.mull || v.mull.done) return null;
    if (v.mull.used < 2) {
      const expensive = v.me.hand.find((h) => h.cost >= 4);
      if (expensive) return { type: 'mulligan', swap: expensive.uid };
    }
    return { type: 'mulligan', done: true };
  }
  if (v.phase === 'reactEntry') {
    if (v.turn !== v.side) return null;
    if (v.reactOk && Math.random() < 0.6) return { type: 'react', enter: true };
    return { type: 'react', enter: false };
  }
  if (v.pending) {
    if (!v.pending.mine) return null;
    const opts = v.pending.options;
    const enemyUnit = opts.find((o) => o.kind === 'unit' && o.side !== v.side);
    if (enemyUnit) return { type: 'choose', key: enemyUnit.key };
    const enemyBase = opts.find((o) => o.kind === 'base' && o.side !== v.side);
    if (enemyBase) return { type: 'choose', key: enemyBase.key };
    return { type: 'choose', key: opts[0].key };
  }
  if (v.turn !== v.side || v.passed[v.side]) return null;
  const fallbackPass: ActionInput = v.phase === 'react' && !v.reactStarted ? { type: 'react', enter: false } : { type: 'pass' };
  const playable = v.me.hand.filter((h) => h.ok);
  if (!playable.length) return fallbackPass;
  playable.sort((a, b) => b.cost - a.cost);
  const pick = playable[0];
  if (pick.lanes && pick.lanes.length) {
    const blockingLane = pick.lanes.find((l) => v.opp.lanes[l - 1] !== null);
    const lane = blockingLane ?? pick.lanes[0];
    return { type: 'play', uid: pick.uid, lane };
  }
  if (CARDS[pick.key]?.type === 'trick' && Math.random() < 0.15) return fallbackPass;
  return { type: 'play', uid: pick.uid };
}

function mk(round = 4, side: Side = 'B', oppPassed = true): GameState {
  const S = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 42, now: 0, noTimer: true });
  act(S, 'B', { type: 'mulligan', uids: [] }, 100);
  act(S, 'P', { type: 'mulligan', uids: [] }, 100);
  const opp: Side = side === 'B' ? 'P' : 'B';
  Object.assign(S, {
    round,
    phase: 'play',
    turn: side,
    first: side,
    passed: { B: opp === 'B' && oppPassed, P: opp === 'P' && oppPassed },
    eggs: { B: round, P: round },
    maxEggs: { B: round, P: round },
  });
  S.players.B.hand = [];
  S.players.P.hand = [];
  takeEvents(S);
  return S;
}

function give(S: GameState, side: Side, key: string): number {
  const c = { uid: ++S.uidc, key };
  S.players[side].hand.push(c);
  return c.uid;
}

function put(S: GameState, side: Side, lane: number, key: string, extra: Record<string, unknown> = {}) {
  const u = {
    uid: ++S.uidc,
    key,
    token: false,
    atk: CARDS[key].atk ?? 0,
    hp: CARDS[key].hp ?? 1,
    tmpAtk: 0,
    stunRound: 0,
    pierce: false,
    enteredSeq: ++S.seq,
    ...extra,
  };
  S.players[side].lanes[lane - 1] = u;
  return u;
}

function runBotTurnUntilPassOrEnd(S: GameState, side: Side) {
  let steps = 0;
  while (!S.winner && steps++ < 20) {
    const v = view(S, side);
    const a = chooseBotAction(v);
    if (!a) break;
    const res = act(S, side, a, 1000 + steps * 50);
    assert.equal(res.ok, true, `Illegal bot action ${JSON.stringify(a)}: ${!res.ok ? res.error : ''}`);
    if (a.type === 'pass') {
      if (S.phase === 'reactEntry' && S.turn) {
        act(S, S.turn, { type: 'react', enter: false }, 1000 + steps * 50 + 10);
      }
      break;
    }
  }
}

function playFullGame(
  seed: number,
  botB: (v: PlayerView) => ActionInput | null,
  botP: (v: PlayerView) => ActionInput | null,
  deckB: [string, number][] = DECKS.B.list,
  deckP: [string, number][] = DECKS.P.list
): { winner: Side | 'draw' | null; rounds: number; maxMs: number; totalMs: number; calls: number } {
  const S = newGame({ deckB, deckP, seed, now: 0, noTimer: true });
  let steps = 0;
  let maxMs = 0;
  let totalMs = 0;
  let calls = 0;

  while (!S.winner && steps++ < 400) {
    let acted = false;
    for (const side of ['B', 'P'] as Side[]) {
      if (S.winner) break;
      const v = view(S, side);
      const t0 = performance.now();
      const a = (side === 'B' ? botB : botP)(v);
      const dt = performance.now() - t0;
      if (a) {
        if ((side === 'B' ? botB : botP) === chooseBotAction) {
          if (dt > maxMs) maxMs = dt;
          totalMs += dt;
          calls++;
        }
        const res = act(S, side, a, steps * 100);
        assert.equal(res.ok, true, `Seed ${seed} side ${side} illegal action ${JSON.stringify(a)}: ${!res.ok ? res.error : ''}`);
        acted = true;
        break;
      }
    }
    if (!acted) break;
  }
  return { winner: S.winner, rounds: S.round, maxMs, totalMs, calls };
}

// ---------------------------------------------------------------------------
// 1. Exact Multi-Card Lethal Puzzles
// ---------------------------------------------------------------------------

test('finds exact multi-card Birds lethal: Boulder Bros -> Santa Terence -> Egg Bomb', () => {
  const S = mk(6, 'B', true);
  S.players.P.hp = 6; // Boulder Bros (2 birds) + Santa (+1 = 3 dmg) + Egg Bomb (2) = 5? Add 1 bird on board -> Santa deals 4 + Egg Bomb 2 = 6 EXACT pre-combat lethal!
  put(S, 'B', 1, 'red');
  put(S, 'P', 1, 'foreman_pig_lockdown'); // blocks Red
  const bb = give(S, 'B', 'boulder_bros'); // 2 eggs -> +2 birds (total 3)
  const st = give(S, 'B', 'santa_terence'); // 3 eggs -> total 4 birds -> 4 Castle dmg!
  const eb = give(S, 'B', 'egg_bomb'); // 1 egg -> 2 Castle dmg = 6 total!

  const first = chooseBotAction(view(S, 'B'));
  assert.ok(first && first.type === 'play');
  // Must play Boulder Bros BEFORE Santa Terence (or Egg Bomb + Boulder before Santa), never Santa before Boulder!
  assert.notEqual(first.uid, st, 'Must not play Santa Terence before Boulder Bros when sequencing lethal');
  assert.ok(first.uid === bb || first.uid === eb);

  runBotTurnUntilPassOrEnd(S, 'B');
  assert.equal(S.winner, 'B', 'Bot must execute exact 6-damage multi-card lethal');
});

test('finds exact Pigs finisher sequencing: Turbo Charge -> Big Boss lethal', () => {
  const S = mk(8, 'P', true);
  S.players.B.hp = 12;
  put(S, 'P', 1, 'small_pig'); // 2 Atk
  put(S, 'P', 2, 'large_pig_skywarp'); // 4 Atk
  // Total 6 Atk. Turbo Charge (2 snouts) doubles them to 4 + 8 = 12 Atk!
  // Then Big Boss (6 snouts) gives ALL pigs a bonus attack -> 4 + 8 + 2 = 14 damage IMMEDIATELY!
  const tc = give(S, 'P', 'turbo_charge');
  give(S, 'P', 'big_boss');

  const first = chooseBotAction(view(S, 'P'));
  assert.ok(first && first.type === 'play' && first.uid === tc, 'Must cast Turbo Charge BEFORE Big Boss for immediate lethal');

  runBotTurnUntilPassOrEnd(S, 'P');
  assert.equal(S.winner, 'P', 'Bot must execute Turbo Charge -> Big Boss lethal');
});

test('finds Energize -> Chuck Bumblebee combo lethal', () => {
  const S = mk(7, 'B', true);
  S.players.P.hp = 9;
  put(S, 'P', 1, 'small_pig'); // 2|2
  const en = give(S, 'B', 'energize'); // 5 eggs: +3 Atk to all birds + 2|3 token
  give(S, 'B', 'chuck_bumblebee'); // 2 eggs: enters as 5|2, bonus attacks Castle in empty lane for 5, then attacks in combat for 5 = 10!

  const first = chooseBotAction(view(S, 'B'));
  assert.ok(first && first.type === 'play' && first.uid === en, 'Must play Energize BEFORE Chuck Bumblebee');

  runBotTurnUntilPassOrEnd(S, 'B');
  assert.equal(S.winner, 'B', 'Bot must win with Energize + Chuck Bumblebee');
});

test('finds Lane 1 race lethal BEFORE Lane 4 enemy kills us', () => {
  const S = mk(3, 'B', true);
  S.players.B.hp = 4; // Enemy Ninja Master in lane 4 would kill our Nest!
  S.players.P.hp = 3; // Unblocked 3-Atk bird in Lane 1/2/3 wins BEFORE Lane 4 resolves!
  put(S, 'P', 4, 'ninja_master'); // 6|5 in Lane 4
  give(S, 'B', 'bubbles'); // 3|1

  const a = chooseBotAction(view(S, 'B'));
  assert.ok(a && a.type === 'play');
  assert.ok(a.lane && a.lane < 4, `Must place attacker in Lane 1-3 (chose ${a.lane}) to kill Castle before Lane 4 resolves`);
});

test('uses Allaka-BAM before killing last pig with Egg Bomb for exact lethal', () => {
  const S = mk(3, 'B', true);
  S.players.P.hp = 4;
  put(S, 'P', 1, 'small_pig'); // 2|2 - the ONLY pig on board!
  const ab = give(S, 'B', 'allaka_bam'); // 2 eggs: needs a pig -> 2 to pig + 2 to Castle
  give(S, 'B', 'egg_bomb'); // 1 egg: 2 to Castle -> total 4 lethal!

  const first = chooseBotAction(view(S, 'B'));
  assert.ok(first && first.type === 'play' && first.uid === ab, 'Must play Allaka-BAM BEFORE Egg Bomb while a pig exists');
  runBotTurnUntilPassOrEnd(S, 'B');
  assert.equal(S.winner, 'B');
});

// ---------------------------------------------------------------------------
// 2. Survival, Shielded Math, Sequencing & Lane Order
// ---------------------------------------------------------------------------

test('respects Shielded math: does NOT waste Egg Bomb thinking it kills Large Pig Skywarp (4|2 Shielded)', () => {
  const S = mk(2, 'B', true);
  S.players.B.hp = 14;
  S.players.P.hp = 18;
  put(S, 'P', 1, 'large_pig_skywarp'); // 4|2 Shielded -> Egg bomb only deals 1!
  put(S, 'P', 2, 'ross'); // 3|1 Guard -> Egg bomb cleanly kills Ross!
  give(S, 'B', 'egg_bomb');

  const a = chooseBotAction(view(S, 'B'));
  assert.ok(a && a.type === 'play');
  assert.equal(a.target, 'u:P:2', 'Must kill unshielded 3|1 Ross instead of dealing 1 to Shielded Skywarp');
});

test('sequences Boulder Bros BEFORE Silver Windblade for 5|5 instead of 3|3', () => {
  const S = mk(5, 'B', true);
  const bb = give(S, 'B', 'boulder_bros'); // 2 eggs -> 2 birds
  give(S, 'B', 'silver_windblade'); // 3 eggs -> +2|+2 = 5|5!

  const first = chooseBotAction(view(S, 'B'));
  assert.ok(first && first.type === 'play' && first.uid === bb, 'Must play Boulder Bros BEFORE Silver Windblade');
});

test('places Chemist Pig adjacent to big Pig for Piercing value', () => {
  const S = mk(4, 'P', true);
  put(S, 'P', 2, 'ninja_master'); // 6|5 in Lane 2
  put(S, 'B', 2, 'red'); // 1|3 blocking Ninja Master
  give(S, 'P', 'chemist_pig'); // 2|4: Adjacent pigs have Piercing!

  const a = chooseBotAction(view(S, 'P'));
  assert.ok(a && a.type === 'play');
  assert.ok(a.lane === 1 || a.lane === 3, `Must place Chemist Pig adjacent to Lane 2 (chose Lane ${a.lane})`);
});

test('protects lethal survival by blocking or removing lethal attacker', () => {
  const S = mk(2, 'B', true);
  S.players.B.hp = 3;
  S.players.P.hp = 15;
  put(S, 'P', 3, 'desert_pig'); // 3|2 lethal attacker in Lane 3!
  give(S, 'B', 'red'); // 1|3 blocker

  const a = chooseBotAction(view(S, 'B'));
  assert.ok(a && a.type === 'play' && a.lane === 3, 'Must block lethal attacker in Lane 3 to survive');
});

// ---------------------------------------------------------------------------
// 3. Card Retention & React Discipline
// ---------------------------------------------------------------------------

test('does NOT waste Egg Bomb on 20-HP Castle on Turn 1', () => {
  const S = mk(1, 'B', false);
  S.players.B.hp = 20;
  S.players.P.hp = 20;
  give(S, 'B', 'egg_bomb');
  give(S, 'B', 'rainbird');
  give(S, 'B', 'hatchery');

  const a = chooseBotAction(view(S, 'B'));
  assert.deepEqual(a, { type: 'pass' }, 'Should pass and save Egg Bomb instead of pinging 20-HP Castle');
});

test('passes first in Play phase to hold React priority with reactive trick when opponent has eggs', () => {
  const S = mk(2, 'P', false);
  S.eggs.P = 2;
  S.eggs.B = 2;
  put(S, 'P', 1, 'large_pig_skywarp'); // 4|2 Shielded (safe from 1-shot Egg Bomb!)
  put(S, 'B', 2, 'luca'); // 2|1
  give(S, 'P', 'calvin_swine'); // reactive buff trick!
  give(S, 'B', 'red'); // opponent has cards in hand

  const a = chooseBotAction(view(S, 'P'));
  assert.deepEqual(a, { type: 'pass' }, 'Should pass first to hold React priority with Calvin Swine while Birds still have eggs');
});

test('enters React when profitable (killing an enemy unit) and skips React when nothing good to cast', () => {
  // Case A: profitable React (Egg bomb kills 3|1 Ross!)
  const S1 = mk(1, 'B', true);
  S1.phase = 'reactEntry';
  S1.turn = 'B';
  S1.entryOk = true;
  S1.firstPass = 'B';
  S1.passed = { B: true, P: true };
  put(S1, 'P', 1, 'ross');
  give(S1, 'B', 'egg_bomb');
  assert.deepEqual(chooseBotAction(view(S1, 'B')), { type: 'react', enter: true });

  // Case B: wasteful React (only Egg bomb, empty board, Castle at 20 HP)
  const S2 = mk(1, 'B', true);
  S2.phase = 'reactEntry';
  S2.turn = 'B';
  S2.entryOk = true;
  S2.firstPass = 'B';
  S2.passed = { B: true, P: true };
  give(S2, 'B', 'egg_bomb');
  assert.deepEqual(chooseBotAction(view(S2, 'B')), { type: 'react', enter: false });
});

test('does NOT waste Big Boss on an empty board', () => {
  const S = mk(6, 'P', true);
  S.players.B.hp = 18;
  S.players.P.hp = 18;
  give(S, 'P', 'big_boss');
  give(S, 'P', 'turbo_charge');

  const a = chooseBotAction(view(S, 'P'));
  assert.deepEqual(a, { type: 'pass' }, 'Should hold Big Boss instead of playing a 6-cost 2|2 on an empty board');
});

// ---------------------------------------------------------------------------
// 4. Smart Pending Prompts & Mulligan
// ---------------------------------------------------------------------------

test('Wooden Loot Crate discards the least useful card (e.g. unplayable 6-drop on Round 3)', () => {
  const S = mk(3, 'P', true);
  S.eggs.P = 3;
  const crate = give(S, 'P', 'wooden_loot_crate');
  // Stack top 3 cards of deck so we know exact drawn cards: small_pig, dynamite, big_boss
  S.players.P.deck.push(
    { uid: ++S.uidc, key: 'big_boss' },
    { uid: ++S.uidc, key: 'dynamite' },
    { uid: ++S.uidc, key: 'small_pig' }
  );
  const res = act(S, 'P', { type: 'play', uid: crate }, 100);
  assert.equal(res.ok, true);
  assert.ok(S.pending && S.pending.side === 'P');

  const choice = chooseBotAction(view(S, 'P'));
  assert.ok(choice && choice.type === 'choose');
  const chosenOpt = S.pending.options.find((o) => o.key === choice.key);
  assert.equal(chosenOpt?.label, 'Big boss', 'Should discard slow 6-cost Big boss over playable 1-drops on Round 3');
});

test('Mulligan keeps Mating Season & 1-drops and swaps expensive 5+ drops', () => {
  const S = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 9, now: 0, noTimer: true });
  S.players.B.hand = [
    { uid: 901, key: 'red' },
    { uid: 902, key: 'mating_season' },
    { uid: 903, key: 'quail_gon_jinn' },
    { uid: 904, key: 'red_the_hero' },
  ];
  const a = chooseBotAction(view(S, 'B'));
  assert.ok(a && a.type === 'mulligan' && (a.swap === 903 || a.swap === 904), 'Must swap expensive 6-7 cost card, not Red or Mating Season');
});

// ---------------------------------------------------------------------------
// 5. Head-to-Head Tournament Benchmark (Smart Bot vs Legacy Bot) & Speed
// ---------------------------------------------------------------------------

test('Smart Bot crushes Legacy Bot as both Birds and Pigs with fast decision times', () => {
  const GAMES_PER_SIDE = 40;
  let smartAsBirdsWins = 0;
  let smartAsPigsWins = 0;
  let maxDecisionMs = 0;
  let totalDecisionMs = 0;
  let totalCalls = 0;

  for (let i = 0; i < GAMES_PER_SIDE; i++) {
    const rB = playFullGame(1000 + i, chooseBotAction, legacyBotAction);
    if (rB.winner === 'B') smartAsBirdsWins++;
    if (rB.maxMs > maxDecisionMs) maxDecisionMs = rB.maxMs;
    totalDecisionMs += rB.totalMs;
    totalCalls += rB.calls;

    const rP = playFullGame(2000 + i, legacyBotAction, chooseBotAction);
    if (rP.winner === 'P') smartAsPigsWins++;
    if (rP.maxMs > maxDecisionMs) maxDecisionMs = rP.maxMs;
    totalDecisionMs += rP.totalMs;
    totalCalls += rP.calls;
  }

  const avgMs = totalDecisionMs / Math.max(1, totalCalls);
  console.log(
    `[Tournament] Smart Birds vs Legacy Pigs: ${smartAsBirdsWins}/${GAMES_PER_SIDE} (${((smartAsBirdsWins / GAMES_PER_SIDE) * 100).toFixed(1)}%)`
  );
  console.log(
    `[Tournament] Smart Pigs vs Legacy Birds: ${smartAsPigsWins}/${GAMES_PER_SIDE} (${((smartAsPigsWins / GAMES_PER_SIDE) * 100).toFixed(1)}%)`
  );
  console.log(
    `[Perf] Avg decision: ${avgMs.toFixed(2)}ms | Max decision: ${maxDecisionMs.toFixed(2)}ms (${totalCalls} calls)`
  );

  assert.ok(smartAsBirdsWins >= GAMES_PER_SIDE * 0.8, `Smart Birds should win >=80% vs legacy (got ${smartAsBirdsWins}/${GAMES_PER_SIDE})`);
  assert.ok(smartAsPigsWins >= GAMES_PER_SIDE * 0.8, `Smart Pigs should win >=80% vs legacy (got ${smartAsPigsWins}/${GAMES_PER_SIDE})`);
  assert.ok(avgMs < 15, `Average bot decision should be < 15ms (got ${avgMs.toFixed(2)}ms)`);
});

test('mid-combat Bubbles Finale snipes lethal unacted Pig in Lane 3 rather than already-fought Pig in Lane 1', () => {
  const S = mk(4, 'B', true);
  S.players.B.hp = 4; // Lane 1 Small Pig drops Nest 4 -> 2; Lane 3 Small Pig (2|2) will kill us if Bubbles doesn't snipe it!
  S.players.P.hp = 14;
  put(S, 'P', 1, 'small_pig'); // Already fights in Lane 1 (Nest 4 -> 2)
  put(S, 'B', 2, 'bubbles'); // 3|1 in Lane 2
  put(S, 'P', 2, 'desert_pig'); // 3|2 in Lane 2 -> kills Bubbles!
  put(S, 'P', 3, 'small_pig'); // 2|2 in Lane 3 -> LETHAL if Bubbles doesn't snipe it!

  // Pass both sides to enter combat -> Lane 2 kills Bubbles -> triggers mid-combat pending prompt!
  act(S, 'B', { type: 'pass' }, 100);
  if (S.phase === 'reactEntry') act(S, S.turn!, { type: 'react', enter: false }, 200);
  assert.equal(S.phase, 'combat');
  assert.ok(S.pending && S.pending.side === 'B', 'Bubbles Finale should trigger mid-combat prompt');

  const choice = chooseBotAction(view(S, 'B'));
  assert.equal(choice?.key, 'u:P:3', 'Must snipe unacted lethal Pig in Lane 3 before Lane 3 resolves');
});

test('pending Boulder Bros token placement looks ahead and leaves open lane for Chuck Bumblebee in hand', () => {
  const S = mk(4, 'B', true);
  S.players.B.hp = 12;
  S.players.P.hp = 12;
  put(S, 'B', 1, 'red'); // Lane 1 occupied
  put(S, 'P', 2, 'small_pig'); // 2|2 in Lane 2 — prime target for Chuck Bumblebee (2|2 bonus attack)!
  put(S, 'B', 4, 'luca'); // Lane 4 occupied -> only Lanes 2 & 3 open!
  // Wait: if we play Boulder Bros in Lane 3, token only has Lane 2; instead put Red in 1, Pig in 2, leave 2, 3, 4 open!
  S.players.B.lanes[3] = null;
  const bb = give(S, 'B', 'boulder_bros'); // 2 eggs
  give(S, 'B', 'chuck_bumblebee'); // 2 eggs -> wants Lane 2 to snipe 2|2 Small Pig for free!

  // Play Boulder Bros in Lane 4 -> pending prompt asks Lane 2 or Lane 3 for the 1|1 token
  const res = act(S, 'B', { type: 'play', uid: bb, lane: 4 }, 100);
  assert.equal(res.ok, true);
  assert.ok(S.pending && S.pending.side === 'B');

  const choice = chooseBotAction(view(S, 'B'));
  assert.equal(choice?.key, 'l:3', 'Should place 1|1 token in Lane 3 so Chuck Bumblebee can snipe Lane 2 Small Pig');
});

test('custom decks with non-starter catalog cards (Charge/Quest Sigils, custom tricks/units) play cleanly', () => {
  const customB: [string, number][] = [
    ['red', 3], ['whip_up', 3], ['spies', 3], ['boulder_bros', 3], ['cloud_city', 2],
    ['aura_of_fortitude', 2], ['dagobah', 2], ['hockey_matilda', 2], ['slow_mo_chuck', 2],
    ['space_terence', 2], ['mighty_eagle', 2], ['power_potion', 3], ['super_seeds', 3],
    ['shroud_of_anger', 2], ['rocket_bird', 3], ['arena_terence', 3],
  ];
  const customP: [string, number][] = [
    ['small_pig', 3], ['dynamite', 3], ['zombie_pig', 3], ['trojan_egg', 3], ['cabbage', 3],
    ['glass_wood_and_tnt', 3], ['pyropig', 3], ['angry_pig', 3], ['general_grunter', 2],
    ['porkchop_express', 2], ['herd_mentality', 2], ['catapult', 2], ['emperor_piglatine', 2],
    ['summon', 3], ['chronicler_pig', 3],
  ];
  for (let i = 0; i < 6; i++) {
    const r = playFullGame(7000 + i, chooseBotAction, chooseBotAction, customB, customP);
    assert.ok(r.winner === 'B' || r.winner === 'P' || r.winner === 'draw', `Custom deck game ${i} must finish cleanly`);
  }
});

test('Smart Bot mirror self-play completes cleanly with zero illegal actions', () => {
  let birdsWins = 0;
  let pigsWins = 0;
  for (let i = 0; i < 16; i++) {
    const r = playFullGame(5000 + i, chooseBotAction, chooseBotAction);
    assert.ok(r.winner === 'B' || r.winner === 'P' || r.winner === 'draw', `Mirror game ${i} must finish cleanly`);
    if (r.winner === 'B') birdsWins++;
    if (r.winner === 'P') pigsWins++;
  }
  console.log(`[Mirror Self-Play] Smart Birds ${birdsWins} - ${pigsWins} Smart Pigs`);
});

test('botDecks analyzes custom decklists, parses text strategy guides, and integrates cleanly with chooseBotAction', () => {
  // 1. Starter registry lookup and tier fallback
  assert.ok(BOT_DECK_REGISTRY.length >= 2);
  const easyB = pickBotDeck('B', 'easy');
  const hardP = pickBotDeck('P', 'hard'); // falls back gracefully until Hard decks are added
  assert.equal(easyB.side, 'B');
  assert.equal(hardP.side, 'P');

  // 2. Aggro low-curve deck + text guide parsing
  const aggroDeck: [string, number][] = [
    ['red', 3], ['spies', 3], ['whip_up', 3], ['boulder_bros', 3], ['chuck_bumblebee', 3],
    ['egg_bomb', 3], ['allaka_bam', 3], ['luca', 3], ['hatchling_red', 3], ['energize', 2],
    ['golden_chili', 3], ['turbo_charge', 2],
  ];
  const aggroProf = analyzeDeckProfile(
    aggroDeck,
    'B',
    undefined,
    'Fast aggro Birds list. Mulligan for Hatchling Red and Red. Save Golden chili for React and use Energize as your finisher.'
  );
  assert.equal(aggroProf.archetype, 'aggro');
  assert.ok(aggroProf.aggression > 1.15);
  assert.ok((aggroProf.mulliganKeep.hatchling_red ?? 0) > 0);
  assert.ok(aggroProf.finishers.includes('energize'));
  assert.ok(aggroProf.holdForReactKeys.includes('golden_chili'));

  // 3. Control / ramp high-curve deck classification
  const rampDeck: [string, number][] = [
    ['mating_season', 3], ['nursery', 3], ['red', 3], ['egg_bomb', 3], ['allaka_bam', 3],
    ['altruistic_matilda', 3], ['rainbird', 3], ['mighty_eagle', 3], ['space_terence', 3],
    ['quail_gon_jinn', 3], ['aura_of_fortitude', 2],
  ];
  const rampProf = analyzeDeckProfile(rampDeck, 'B');
  assert.equal(rampProf.archetype, 'ramp');
  assert.ok(rampProf.keyEngines.includes('mating_season'));
  assert.ok(rampProf.proactiveSigilKeys.includes('mating_season'));

  // 4. Bot plays a full game cleanly with deckList-driven profile resolution
  const resolvedStarter = resolveBotDeckProfile({ side: 'B', deckList: DECKS.B.list });
  assert.equal(resolvedStarter?.deckId, 'starter_birds');
  const r = playFullGame(
    9010,
    (v) => chooseBotAction(v, { deckList: DECKS.B.list }),
    (v) => chooseBotAction(v, { deckList: DECKS.P.list })
  );
  assert.ok(r.winner === 'B' || r.winner === 'P' || r.winner === 'draw');
});

test('bot holds Redkin Skywalker on Round 1 with a full hand instead of playing a 0|3, and plays it when hand is low', () => {
  const S = newGame({ seed: 4242, now: 0, noTimer: true, deckB: DECKS.B.list, deckP: DECKS.P.list });
  act(S, 'B', { type: 'mulligan', uids: [] }, 10);
  act(S, 'P', { type: 'mulligan', uids: [] }, 20);
  S.phase = 'play';
  S.round = 1;
  S.turn = 'B';
  S.eggs.B = 1;
  S.maxEggs.B = 1;
  S.eggs.P = 1;
  S.maxEggs.P = 1;
  S.players.B.hand = [
    { uid: 9101, key: 'redkin_skywalker' },
    { uid: 9102, key: 'boulder_bros' },
    { uid: 9103, key: 'chuck_bumblebee' },
    { uid: 9104, key: 'santa_terence' },
    { uid: 9105, key: 'energize' },
  ];

  const aFull = chooseBotAction(view(S, 'B'));
  assert.equal(aFull?.type, 'pass', 'Bot should not dump Redkin Skywalker as a 0|3 on Round 1 with 5 cards');

  // With only Redkin Skywalker left in hand, it enters as a 4|3 for 1 egg and should be played
  S.round = 3;
  S.eggs.B = 3;
  S.maxEggs.B = 3;
  S.players.B.hand = [{ uid: 9101, key: 'redkin_skywalker' }];
  const aLow = chooseBotAction(view(S, 'B'));
  assert.equal(aLow?.type, 'play');
  assert.equal(aLow?.uid, 9101);

  // Mulligan: swaps Redkin Skywalker in an expensive hand, but keeps it if the rest of the hand is cheap and dumpable
  const SHeavy = newGame({ seed: 4243, now: 0, noTimer: true, deckB: DECKS.B.list, deckP: DECKS.P.list });
  SHeavy.players.B.hand = [
    { uid: 9201, key: 'redkin_skywalker' },
    { uid: 9202, key: 'boulder_bros' },
    { uid: 9203, key: 'chuck_bumblebee' },
    { uid: 9204, key: 'red' },
  ];
  // Cheap hand (costs 1, 1, 2, 2 -> otherSum = 5, otherMax = 2): keeps Redkin and finishes mulligan
  const mCheap = chooseBotAction(view(SHeavy, 'B'));
  assert.equal(mCheap?.type, 'mulligan');
  assert.equal(mCheap?.done, true, 'Bot should keep Redkin Skywalker when the rest of the opening hand is cheap');

  SHeavy.players.B.hand = [
    { uid: 9201, key: 'redkin_skywalker' },
    { uid: 9202, key: 'red' },
    { uid: 9203, key: 'santa_terence' },
    { uid: 9204, key: 'mating_season' },
  ];
  const mExpensive = chooseBotAction(view(SHeavy, 'B'));
  assert.equal(mExpensive?.type, 'mulligan');
  assert.equal(mExpensive?.swap, 9201, 'Bot should swap Redkin Skywalker when opening hand has heavier cards');
});
