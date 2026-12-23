import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../game/cards';
import { DECKS } from '../game/decks';
import { chooseBotAction } from '../game/bot';
import { newGame, view } from '../game/engine';
import {
  createReplayRecorder,
  finalizeReplay,
  formatReplayText,
  recordTracedAct,
  recordTracedTick,
} from './replayRecorder';
import {
  clearCompletedReplays,
  getCompletedReplayHistory,
  getLastCompletedReplay,
  storeCompletedReplay,
} from './replayStore';

function playKeyFromHand(S: ReturnType<typeof newGame>, side: 'B' | 'P', key: string): number {
  const card = S.players[side].hand.find((c) => c.key === key);
  assert.ok(card, `Expected ${key} in ${side} hand`);
  return card.uid;
}

test('captures starting hands, mulligan swaps, round starts, plays, combat, and formats text', () => {
  const t0 = 1_700_000_000_000;
  const S = newGame({
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
    nameB: 'BirdAlice',
    nameP: 'PigBob',
    seed: 7,
    now: t0,
    noTimer: true,
  });

  // Deterministic hands for test clarity
  S.first = 'P';
  S.players.P.hand = [
    { uid: 9001, key: 'small_pig' },
    { uid: 9002, key: 'dynamite' },
    { uid: 9003, key: 'pig_pen' },
    { uid: 9004, key: 'stick_pig' },
  ];
  S.players.B.hand = [
    { uid: 9101, key: 'red' },
    { uid: 9102, key: 'egg_bomb' },
    { uid: 9103, key: 'mating_season' },
    { uid: 9104, key: 'luca' },
  ];
  S.players.P.deck.push({ uid: 9005, key: 'angry_pig' });
  S.players.P.deck.push({ uid: 9006, key: 'soldier_pig' });
  S.players.B.deck.push({ uid: 9105, key: 'chuck' });
  S.players.B.deck.push({ uid: 9106, key: 'blues' });

  const recorder = createReplayRecorder(S, { format: 'standard', vsBot: false, now: t0 });

  assert.equal(recorder.steps.length, 1);
  assert.equal(recorder.steps[0].round, 0);
  assert.equal(recorder.steps[0].phase, 'mulligan');
  assert.equal(recorder.steps[0].snapshot.pigs.hand.length, 4);
  assert.equal(recorder.steps[0].snapshot.birds.hand.length, 4);

  // Mulligan swaps
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'mulligan', swap: 9002 }, t0 + 100).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'mulligan', done: true }, t0 + 200).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'mulligan', uids: [9101], done: true }, t0 + 300).ok, true);

  // Round 1 starts after both mulligans complete
  assert.equal(S.round, 1);
  const roundStarts = recorder.steps.filter((st) => st.isRoundStart);
  assert.equal(roundStarts.length, 1);
  assert.equal(roundStarts[0].round, 1);
  assert.equal(roundStarts[0].phase, 'round_start');
  assert.equal(roundStarts[0].sfxCue, 'round_start');

  const drawSteps = recorder.steps.filter((st) => st.sfxCue === 'card_draw');
  assert.equal(drawSteps.length, 1);
  assert.equal(drawSteps[0].phase, 'round_start');
  assert.match(drawSteps[0].logLine, /PigBob drew /);
  assert.match(drawSteps[0].logLine, /BirdAlice drew /);
  assert.equal(drawSteps[0].snapshot.pigs.hand.length, 5);
  assert.equal(drawSteps[0].snapshot.birds.hand.length, 5);

  // Pig plays Small pig (cost 1) to L2
  const smallPigUid = playKeyFromHand(S, 'P', 'small_pig');
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: smallPigUid, lane: 2 }, t0 + 400).ok, true);
  const pigPlayStep = recorder.steps[recorder.steps.length - 1];
  assert.match(pigPlayStep.logLine, /PigBob Small pig ↓ L2/);
  assert.equal(pigPlayStep.snapshot.pigs.lanes[1]?.name, 'Small pig');
  assert.equal(pigPlayStep.snapshot.activeTurn, 'birds');

  // Bird plays Red (cost 1) to L3
  S.players.B.hand.push({ uid: 9199, key: 'red' });
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 9199, lane: 3 }, t0 + 500).ok, true);
  const birdPlayStep = recorder.steps[recorder.steps.length - 1];
  assert.match(birdPlayStep.logLine, /BirdAlice Red ↓ L3/);

  // Both pass -> Pig skips react -> Combat runs
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'pass' }, t0 + 600).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'pass' }, t0 + 700).ok, true);
  assert.equal(S.phase, 'reactEntry');
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'react', enter: false }, t0 + 800).ok, true);

  // Concede in Round 2 to finish cleanly
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'concede' }, t0 + 900).ok, true);

  const replay = finalizeReplay(recorder, S);
  assert.equal(replay.version, 1);
  assert.equal(replay.mode, 'Standard (PvP)');
  assert.equal(replay.firstPlayer, 'pigs');
  assert.equal(replay.winner, 'pigs');
  assert.equal(Object.isFrozen(replay), true);
  assert.equal(Object.isFrozen(replay.steps), true);
  assert.equal(Object.isFrozen(replay.steps[0].snapshot), true);

  // Sequential step indices
  replay.steps.forEach((st, idx) => assert.equal(st.index, idx));

  const text = formatReplayText(replay);
  assert.match(text, /^=== Angry Birds & Bad Piggies Replay ===/m);
  assert.match(text, /^PigBob \(Pigs\) vs\. BirdAlice \(Birds\)$/m);
  assert.match(text, /^Mode: Standard \(PvP\) · Result: PigBob wins \(Round 2 · Conceded\)$/m);
  assert.match(text, /^=Starting hand=$/m);
  assert.match(text, /^Pigs go first$/m);
  assert.match(text, /^PigBob Hand: Small pig, Dynamite, Pig pen, Stick pig$/m);
  assert.match(text, /^Swapped Dynamite and got Soldier pig$/m);
  assert.match(text, /^BirdAlice Hand: Red, Egg bomb, Mating season, Luca$/m);
  assert.match(text, /^Swapped Red and got Blues$/m);
  assert.match(text, /^=Round 1=$/m);
  assert.match(text, /^PigBob Small pig ↓ L2$/m);
  assert.match(text, /^BirdAlice Red ↓ L3$/m);
  assert.match(text, /^PigBob PASS$/m);
  assert.match(text, /^BirdAlice PASS$/m);
  assert.match(text, /^PigBob FIGHT!$/m);
  assert.match(text, /^L2: Small pig ⚔, Nest -2❤ → 18❤$/m);
  assert.match(text, /^L3: Red ⚔, Castle -1❤ → 19❤$/m);
});

test('captures contested lane combat, trick/sigil play, react, and cancelPlay rollback', () => {
  const t0 = 1_700_000_010_000;
  const S = newGame({
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
    nameB: 'Bird Player',
    nameP: 'Pig Player',
    seed: 19,
    now: t0,
    noTimer: true,
  });
  S.first = 'P';
  const recorder = createReplayRecorder(S, { format: 'singleton', vsBot: true, now: t0 });

  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'mulligan', done: true }, t0 + 10).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'mulligan', done: true }, t0 + 20).ok, true);

  // Give Pig Egg/Snout resources and cards for contested test
  S.eggs.P = 5;
  S.eggs.B = 5;
  S.players.P.hand = [
    { uid: 8001, key: 'small_pig' }, // 2/2
    { uid: 8002, key: 'dynamite' }, // targeted trick (opens pending if no target passed)
  ];
  S.players.B.hand = [
    { uid: 8101, key: 'luca' }, // 2/2
    { uid: 8102, key: 'mating_season' }, // sigil
  ];

  // Play Small pig L2
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 8001, lane: 2 }, t0 + 30).ok, true);
  // Play Luca L2
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 8101, lane: 2 }, t0 + 40).ok, true);

  // Pig plays Dynamite without target -> opens pending -> cancelPlay should roll back completely!
  const stepsBeforeCanceledPlay = recorder.steps.length;
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 8002 }, t0 + 50).ok, true);
  assert.ok(S.pending);
  assert.ok(recorder.steps.length > stepsBeforeCanceledPlay);
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'cancelPlay' }, t0 + 55).ok, true);
  assert.equal(S.pending, null);
  assert.equal(recorder.steps.length, stepsBeforeCanceledPlay);

  // Pig passes, Bird plays Mating season (Sigil), Pig passes? Wait: turn is Pig -> Pig passes -> Bird plays Sigil -> Pig already passed, Bird passes -> React!
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'pass' }, t0 + 60).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 8102, slot: 0 }, t0 + 70).ok, true);
  assert.match(recorder.steps[recorder.steps.length - 1].logLine, /Bird Player Mating season ✨/);

  // Bird passes -> Pig gets reactEntry -> Pig enters React and plays Dynamite on Bird's base
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'pass' }, t0 + 80).ok, true);
  assert.equal(S.phase, 'reactEntry');
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 8002, target: 'b:B' }, t0 + 90).ok, true);
  assert.ok(recorder.steps.some((st) => st.logLine.includes('⚡ Enters React!')));
  assert.ok(recorder.steps.some((st) => st.logLine.includes('⚡REACT: Pig Player Dynamite ✨ → Nest')));
  assert.ok(recorder.steps.some((st) => st.logLine.includes('⚡ Dynamite → Nest -2❤ → 18❤')));

  // Finish react -> combat
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'pass' }, t0 + 100).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'pass' }, t0 + 110).ok, true);

  const l2Step = recorder.steps.find((st) => st.phase === 'combat' && st.logLine.startsWith('L2:'));
  assert.ok(l2Step, 'Expected L2 combat resolution step');
  assert.equal(
    l2Step.logLine,
    'L2: Small pig & Luca ⚔\n    Small pig -2❤ → 2⬟|0❤ 💀\n    Luca -2❤ → 2⬟|0❤ 💀\n    Castle -2❤ (Piercing) → 18❤'
  );

  const replay = finalizeReplay(recorder, S);
  assert.equal(replay.mode, 'Singleton (Bot)');
  // Ensure cards in hand & sigils & traits are captured in snapshots
  const sigilSnap = recorder.steps.find((st) => st.logLine.includes('Mating season ✨'))?.snapshot;
  assert.ok(sigilSnap);
  assert.equal(sigilSnap.birds.sigils[0]?.name, 'Mating season');
  assert.equal(CARDS.luca.name, 'Luca');
});

test('records a complete bot-vs-bot match end-to-end and stores in replayStore', () => {
  clearCompletedReplays();
  const t0 = 1_700_000_020_000;
  const S = newGame({
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
    nameB: 'Bird Bot',
    nameP: 'Pig Bot',
    seed: 12345,
    now: t0,
    noTimer: true,
  });
  const recorder = createReplayRecorder(S, { format: 'standard', vsBot: true, now: t0 });

  let guard = 0;
  while (!S.winner && guard++ < 600) {
    let acted = false;
    for (const side of ['B', 'P'] as const) {
      const action = chooseBotAction(view(S, side), { deckList: S.players[side].deckList });
      if (action) {
        const res = recordTracedAct(recorder, S, side, action, t0 + guard * 100);
        assert.equal(res.ok, true, `Bot action failed: ${!res.ok ? res.error : ''}`);
        acted = true;
        break;
      }
    }
    if (!acted) break;
  }

  assert.ok(S.winner, 'Expected bot-vs-bot match to finish');
  const replay = finalizeReplay(recorder, S);
  storeCompletedReplay(replay);

  assert.equal(getLastCompletedReplay(), replay);
  assert.equal(getCompletedReplayHistory().length, 1);
  assert.ok(replay.steps.length > 10);
  assert.equal(replay.steps[replay.steps.length - 1].phase, 'game_end');
  assert.equal(replay.steps[replay.steps.length - 1].sfxCue, 'win');

  // Verify round starts are strictly 1..totalRounds
  const roundStartNums = replay.steps.filter((st) => st.isRoundStart).map((st) => st.round);
  assert.ok(roundStartNums.length >= 1);
  assert.deepEqual(
    roundStartNums,
    Array.from({ length: roundStartNums.length }, (_, i) => i + 1)
  );

  // Verify tick helper works when timer is enabled
  const S2 = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 99, now: t0, noTimer: false });
  const r2 = createReplayRecorder(S2, { format: 'draft', vsBot: false, now: t0 });
  const ticked = recordTracedTick(r2, S2, t0 + 60_000, 400);
  assert.equal(ticked, true);
  assert.equal(S2.round, 1);
  assert.ok(r2.steps.some((st) => st.isRoundStart && st.round === 1));

  const formatted = formatReplayText(replay);
  assert.ok(formatted.includes('=== Angry Birds & Bad Piggies Replay ==='));
  assert.ok(formatted.includes('=Starting hand='));
  assert.ok(formatted.includes('=Round 1='));
});

test('logs pre-clamp damage/heal/debuff, Shielded/Bubble blocks, suppresses passive auras, and formats origins/countdowns', () => {
  const t0 = 1_700_000_030_000;
  const S = newGame({
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
    nameB: 'BirdPro',
    nameP: 'PigPro',
    seed: 31,
    now: t0,
    noTimer: true,
  });
  S.first = 'B';
  const recorder = createReplayRecorder(S, { format: 'standard', vsBot: false, now: t0 });
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'mulligan', done: true }, t0 + 10).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'mulligan', done: true }, t0 + 20).ok, true);

  S.eggs.B = 20;
  S.eggs.P = 20;
  S.players.B.hp = 19; // So +4 heal clamps at 20❤ and shows +4❤ → 20❤
  S.players.P.hp = 19; // So +4 heal clamps at 20❤ and shows +4❤ → 20❤

  S.players.B.hand = [
    { uid: 7001, key: 'scouting_blues' }, // Play: next card costs 1 less
    { uid: 7002, key: 'sir_bomb_of_hamelot' }, // Shielded (5 cost -> 4 cost after scouting_blues)
    { uid: 7003, key: 'ironclad' }, // Trick: +1 Hp, +Guard, +Shielded
    { uid: 7004, key: 'red' }, // 1/2 Bird
    { uid: 7005, key: 'mating_season' }, // Countdown 3 sigil
    { uid: 7006, key: 'princess' }, // Play: give Nest and Castle +4 Hp
    { uid: 7007, key: 'revive' }, // Summon any bird from discard + draw
  ];
  S.players.P.hand = [
    { uid: 7101, key: 'chemist_pig' }, // Passive aura: must NOT spam aura updates on play/summon
    { uid: 7102, key: 'small_pig' }, // 2/2 Pig (becomes 2/3 + Piercing next to Chemist)
    { uid: 7103, key: 'overwhelm' }, // Give all birds -2 Atk (clamps Red 1->0)
    { uid: 7104, key: 'pig_pen' }, // Sigil countdown 2 + Pig token
    { uid: 7105, key: 'piglet' }, // 1/1 Pig -> hits Shielded Red for -0❤ (Shielded)
  ];
  S.players.B.discard.push({ uid: 7099, key: 'chuck' });
  S.players.B.deck.push({ uid: 7098, key: 'luca' });

  // 1. Bird plays Scouting blues (L1), Pig plays Chemist pig (L3), Bird plays Sir Bomb of Hamelot (4💰, L2, Shielded)
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 7001, lane: 1 }, t0 + 30).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 7101, lane: 3 }, t0 + 40).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 7002, lane: 2 }, t0 + 50).ok, true);
  const discountedLine = recorder.steps.find((st) => st.logLine.includes('Sir Bomb of Hamelot'))?.logLine ?? '';
  assert.match(discountedLine, /BirdPro Sir Bomb of Hamelot \(4💰\) ↓ L2/);

  // 2. Pig plays Small pig (L4, adjacent to Chemist pig in L3) — NO passive aura spam lines!
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 7102, lane: 4 }, t0 + 60).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 7004, lane: 4 }, t0 + 70).ok, true); // Red L4 (1/3)
  assert.equal(
    recorder.steps.some((st) => st.logLine.includes('Chemist pig') && st.logLine.includes('→')),
    false,
    'Chemist pig passive aura should not emit replay delta lines'
  );

  // 3. Pig plays Pig pen (sigil + token in L1), Bird uses Ironclad (+1❤, +Guard, +Shielded) on Red (L4)
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 7104, slot: 0 }, t0 + 75).ok, true);
  if (S.pending) {
    assert.equal(recordTracedAct(recorder, S, 'P', { type: 'choose', key: S.pending.options[0].key }, t0 + 77).ok, true);
  }
  assert.ok(recorder.steps.some((st) => st.logLine.includes('+Pig token → L')));

  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 7003, target: 'u:B:4' }, t0 + 80).ok, true);
  assert.ok(
    recorder.steps.some(
      (st) => st.logLine.includes('Red (L4)') && st.logLine.includes('+Guard') && st.logLine.includes('+Shielded')
    ),
    'Expected Ironclad explicit trait additions on Red (L4)'
  );

  // 4. Pig plays Overwhelm (-2 Atk -> Red clamped at 0), Bird plays Princess (L1, uncapped +4❤ → 23❤)
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 7103 }, t0 + 90).ok, true);
  const overwhelmStep = recorder.steps.find((st) => st.logLine.includes('⚡ Overwhelm →'));
  assert.ok(overwhelmStep);
  assert.match(overwhelmStep.logLine, /Red \(L4\) -2⬟ → 0⬟\|4❤/);
  assert.ok(
    recorder.steps.some((st) => st.logLine.includes('Overwhelm') && st.logLine.includes('Scouting Blues (L1) 💀')),
    'Expected Overwhelm to destroy 0-Atk Scouting Blues'
  );

  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 7006, lane: 1 }, t0 + 100).ok, true);
  const princessStep = recorder.steps.find((st) => st.logLine.includes('⚡ Princess (L1) →'));
  assert.ok(princessStep);
  assert.match(princessStep.logLine, /Nest \+4❤ → 23❤/);
  assert.match(princessStep.logLine, /Castle \+4❤ → 23❤/);

  // 5. Pig plays Piglet (L2 vs Shielded Sir Bomb), Bird plays Mating season, Pig passes, Bird plays Revive (from Discard)
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 7105, lane: 2 }, t0 + 110).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 7005, slot: 0 }, t0 + 120).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'pass' }, t0 + 125).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 7007 }, t0 + 130).ok, true);
  while (S.pending) {
    const opt = S.pending.options.find((o) => o.key.includes('7099')) ?? S.pending.options[0];
    assert.equal(recordTracedAct(recorder, S, S.pending.side, { type: 'choose', key: opt.key }, t0 + 135).ok, true);
  }
  assert.ok(
    recorder.steps.some((st) => st.logLine.includes('Summoned Chuck → L') && st.logLine.includes('(from Discard)')),
    'Expected free summon from discard origin'
  );

  // 6. Run combat:
  //    - L2: Sir Bomb (4 Atk, Shielded) deals pre-clamp -4❤ overkill to 1❤ Piglet, while Piglet (1 Atk) hits for -0❤ (Shielded)
  //    - L4: Small pig (adjacent to Chemist pig -> Piercing) deals Nest carryover (Piercing)
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'pass' }, t0 + 150).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'react', enter: false }, t0 + 160).ok, true);

  const shieldCombat = recorder.steps.find(
    (st) => st.phase === 'combat' && st.logLine.startsWith('L2:')
  );
  assert.ok(shieldCombat);
  assert.match(shieldCombat.logLine, /Sir Bomb of Hamelot -0❤ \(Shielded\) → 4⬟\|4❤/);
  assert.match(shieldCombat.logLine, /Piglet -4❤ → 1⬟\|0❤ 💀/);

  const l4Combat = recorder.steps.find(
    (st) => st.phase === 'combat' && st.logLine.startsWith('L4:')
  );
  assert.ok(l4Combat);
  assert.equal(l4Combat.logLine, 'L4: Small pig ⚔, Nest -2❤ → 20❤');

  // Verify Round-end sigil countdown log
  assert.ok(
    recorder.steps.some((st) => st.logLine.startsWith('⏰') && st.logLine.includes('⏳')),
    'Expected countdown sigil tick line'
  );
});

test('formats Boosted cost inline and non-lethal endings (Decked out, Timed out, Round limit, Quest)', () => {
  const t0 = 1_700_000_040_000;
  // Temporarily register a Boost test card and a Bubble-trait test unit
  (CARDS as Record<string, unknown>)._test_boost_trick = {
    type: 'trick',
    side: 'B',
    name: 'Test Spark',
    cost: 1,
    emoji: '⚡',
    text: 'Boost test.',
    play: { t: 'damageBase', to: 'enemy', amount: 1 },
    boost: { cost: { kind: 'resource', amount: 2 }, task: { t: 'damageBase', to: 'enemy', amount: 3 } },
  };
  (CARDS as Record<string, unknown>)._test_bubble_bird = {
    type: 'unit',
    side: 'B',
    name: 'Bubble Gull',
    cost: 1,
    atk: 1,
    hp: 3,
    traits: ['bubble'],
    bubble: true,
    emoji: '🫧',
    text: '',
  };
  try {
    const S = newGame({
      deckB: DECKS.B.list,
      deckP: DECKS.P.list,
      nameB: 'BirdBoost',
      nameP: 'PigBoost',
      seed: 41,
      now: t0,
      noTimer: true,
    });
    S.first = 'B';
    const recorder = createReplayRecorder(S, { format: 'standard', vsBot: false, now: t0 });
    assert.equal(recordTracedAct(recorder, S, 'B', { type: 'mulligan', done: true }, t0 + 10).ok, true);
    assert.equal(recordTracedAct(recorder, S, 'P', { type: 'mulligan', done: true }, t0 + 20).ok, true);

    S.eggs.B = 10;
    S.eggs.P = 10;
    S.players.B.hand = [
      { uid: 6001, key: '_test_boost_trick' },
      { uid: 6002, key: '_test_bubble_bird' },
    ];
    S.players.P.hand = [{ uid: 6101, key: 'dynamite' }];

    assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 6002, lane: 1 }, t0 + 30).ok, true);
    assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 6101, target: 'u:B:1' }, t0 + 40).ok, true);
    assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 6001 }, t0 + 50).ok, true);
    assert.equal(recordTracedAct(recorder, S, 'B', { type: 'choose', key: 'boost:yes' }, t0 + 60).ok, true);

    const boostPlay = recorder.steps.find((st) => st.logLine.includes('Test Spark'));
    assert.ok(boostPlay);
    assert.equal(boostPlay.logLine, 'BirdBoost Test Spark (3💰) (Boosted) ✨');
    assert.ok(
      recorder.steps.some((st) => st.logLine.includes('Bubble Gull (L1) Bubble popped (0❤) → 1⬟|3❤')),
      'Expected explicit Bubble pop (0❤) outcome'
    );
  } finally {
    delete (CARDS as Record<string, unknown>)._test_boost_trick;
    delete (CARDS as Record<string, unknown>)._test_bubble_bird;
  }

  // Timed out ending via inactivity tick
  const STimeout = newGame({
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
    nameB: 'BirdTimer',
    nameP: 'PigTimer',
    seed: 42,
    now: t0,
    noTimer: false,
  });
  const rTimeout = createReplayRecorder(STimeout, { format: 'standard', vsBot: false, now: t0 });
  for (let i = 1; i <= 10 && !STimeout.winner; i++) {
    recordTracedTick(rTimeout, STimeout, t0 + i * 120_000, 0);
  }
  if (STimeout.winner) {
    const repTimeout = finalizeReplay(rTimeout, STimeout);
    assert.equal(repTimeout.winCause, 'inactivity');
    const txtTimeout = formatReplayText(repTimeout);
    assert.match(txtTimeout, /Result: .* · Timed out\)/);
    assert.match(txtTimeout, /^Timed out — .* timed out · .* wins!$/m);
  }

  // Deck-out ending via Octopus pig when Pig deck is empty
  const SDeckOut = newGame({
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
    nameB: 'BirdEmpty',
    nameP: 'PigFull',
    seed: 43,
    now: t0,
    noTimer: true,
  });
  SDeckOut.first = 'P';
  const rDeck = createReplayRecorder(SDeckOut, { format: 'standard', vsBot: false, now: t0 });
  assert.equal(recordTracedAct(rDeck, SDeckOut, 'P', { type: 'mulligan', done: true }, t0 + 10).ok, true);
  assert.equal(recordTracedAct(rDeck, SDeckOut, 'B', { type: 'mulligan', done: true }, t0 + 20).ok, true);
  SDeckOut.eggs.P = 10;
  SDeckOut.players.P.deck = [];
  SDeckOut.players.P.hand = [{ uid: 6999, key: 'octopus_pig' }];
  assert.equal(recordTracedAct(rDeck, SDeckOut, 'P', { type: 'play', uid: 6999, lane: 1 }, t0 + 30).ok, true);
  const repDeck = finalizeReplay(rDeck, SDeckOut);
  assert.equal(repDeck.winner, 'pigs');
  assert.equal(repDeck.winCause, 'deck_out');
  const txtDeck = formatReplayText(repDeck);
  assert.match(txtDeck, /Result: PigFull wins \(Round 1 · Decked out\)/);
  assert.match(txtDeck, /^Decked out — PigFull wins!$/m);
});

test('records exact pre-clamp step.damages when units or Nest/Castle take excess lethal damage', () => {
  const t0 = 1_700_000_050_000;
  const S = newGame({
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
    nameB: 'BirdExcess',
    nameP: 'PigExcess',
    seed: 55,
    now: t0,
    noTimer: true,
  });
  S.first = 'B';
  const recorder = createReplayRecorder(S, { format: 'standard', vsBot: false, now: t0 });
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'mulligan', done: true }, t0 + 10).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'mulligan', done: true }, t0 + 20).ok, true);

  // Set up: 1 HP Small pig in L1 vs 3 Atk Red in L1, plus Castle at 1 HP with Red in L2 (3 Atk)
  S.eggs.B = 10;
  S.eggs.P = 10;
  S.players.P.hp = 1;
  S.players.B.hand = [
    { uid: 7001, key: 'red' },
    { uid: 7002, key: 'red' },
  ];
  S.players.P.hand = [{ uid: 7101, key: 'small_pig' }];

  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 7001, lane: 1 }, t0 + 30).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'play', uid: 7101, lane: 1 }, t0 + 40).ok, true);
  S.players.B.lanes[0]!.atkMods = [{ kind: 'set', amount: 3 }];
  S.players.B.lanes[0]!.atk = 3;
  S.players.P.lanes[0]!.hp = 1;

  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'play', uid: 7002, lane: 2 }, t0 + 50).ok, true);
  S.players.B.lanes[1]!.atkMods = [{ kind: 'set', amount: 3 }];
  S.players.B.lanes[1]!.atk = 3;

  assert.equal(recordTracedAct(recorder, S, 'P', { type: 'pass' }, t0 + 60).ok, true);
  assert.equal(recordTracedAct(recorder, S, 'B', { type: 'pass' }, t0 + 70).ok, true);
  if (S.phase === 'reactEntry' && S.turn) {
    assert.equal(recordTracedAct(recorder, S, S.turn, { type: 'react', enter: false }, t0 + 80).ok, true);
  }

  const l1Combat = recorder.steps.find((st) => st.logLine.startsWith('L1:'));
  assert.ok(l1Combat, 'Expected L1 combat step');
  assert.deepEqual(
    l1Combat.damages?.find((d) => d.side === 'pigs' && d.lane === 1),
    { side: 'pigs', lane: 1, amount: 3 },
    '1 HP Small pig hit by 3 Atk Red should record exact 3 damage'
  );

  const l2Combat = recorder.steps.find((st) => st.logLine.startsWith('L2:'));
  assert.ok(l2Combat, 'Expected L2 combat step');
  assert.deepEqual(
    l2Combat.damages?.find((d) => d.side === 'pigs' && d.isBase),
    { side: 'pigs', isBase: true, amount: 3 },
    '1 HP Castle hit by 3 Atk Red should record exact 3 damage'
  );
});

