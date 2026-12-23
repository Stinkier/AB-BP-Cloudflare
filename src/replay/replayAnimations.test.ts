import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { publicCards } from '../game/cards';
import { scaleAnimMs } from '../utils/animSpeed';
import { deriveReplayStepAnimations } from './replayAnimations';
import { REPLAY_LONG_CADENCE_MS, REPLAY_NORMAL_CADENCE_MS, getStepCadenceMs } from './replayPlayback';
import type { ReplayData, ReplaySideSnapshot, ReplaySnapshot, ReplayStep } from './replayTypes';

const ALL_CARDS = publicCards();

function emptySideSnap(name: string, hp = 20): ReplaySideSnapshot {
  return {
    name,
    hp,
    coins: 2,
    maxCoins: 2,
    hand: [],
    deckCount: 26,
    discardCount: 0,
    lanes: [null, null, null, null, null],
    sigils: [null, null],
    passed: false,
  };
}

function makeSnap(
  round: number,
  enginePhase: ReplaySnapshot['enginePhase'],
  overrides?: {
    pigsHp?: number;
    birdsHp?: number;
    pigsHand?: ReplaySideSnapshot['hand'];
    birdsHand?: ReplaySideSnapshot['hand'];
    pigsLanes?: ReplaySideSnapshot['lanes'];
    birdsLanes?: ReplaySideSnapshot['lanes'];
    pigsSigils?: ReplaySideSnapshot['sigils'];
  }
): ReplaySnapshot {
  return {
    round,
    enginePhase,
    firstPlayer: 'pigs',
    activeTurn: 'pigs',
    pigs: {
      ...emptySideSnap('Pigs', overrides?.pigsHp ?? 20),
      ...(overrides?.pigsHand ? { hand: overrides.pigsHand } : {}),
      ...(overrides?.pigsLanes ? { lanes: overrides.pigsLanes } : {}),
      ...(overrides?.pigsSigils ? { sigils: overrides.pigsSigils } : {}),
    },
    birds: {
      ...emptySideSnap('Birds', overrides?.birdsHp ?? 20),
      ...(overrides?.birdsHand ? { hand: overrides.birdsHand } : {}),
      ...(overrides?.birdsLanes ? { lanes: overrides.birdsLanes } : {}),
    },
  };
}

function makeReplay(steps: ReplayStep[]): ReplayData {
  return {
    version: 1,
    gameId: 'anim-test-1',
    mode: 'Standard (Bot)',
    date: '2026-12-15T23:00:00.000Z',
    firstPlayer: 'pigs',
    pigPlayerName: 'Pigs',
    birdPlayerName: 'Bird Bot',
    winner: 'pigs',
    endReason: null,
    totalRounds: 2,
    steps,
  };
}

describe('replayAnimations', () => {
  const pigUnit = {
    uid: 101,
    key: 'small_pig',
    name: 'Small pig',
    atk: 2,
    baseAtk: 2,
    hp: 2,
    baseHp: 2,
    traits: [] as const,
    stunned: false,
    token: false,
    modifiers: [] as const,
  };
  const birdUnit = {
    uid: 201,
    key: 'red',
    name: 'Red',
    atk: 2,
    baseAtk: 2,
    hp: 2,
    baseHp: 2,
    traits: [] as const,
    stunned: false,
    token: false,
    modifiers: [] as const,
  };

  it('detects entering units, entering sigils, and trick popups on forward steps only', () => {
    const steps: ReplayStep[] = [
      {
        index: 0,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs drew Small pig',
        sfxCue: 'card_draw',
        snapshot: makeSnap(1, 'play', {
          pigsHand: [
            { uid: 101, key: 'small_pig', name: 'Small pig', cost: 2 },
            { uid: 102, key: 'dynamite', name: 'Dynamite', cost: 2 },
          ],
        }),
      },
      {
        index: 1,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs Small pig ↓ L2',
        sfxCue: 'card_play',
        snapshot: makeSnap(1, 'play', {
          pigsHand: [{ uid: 102, key: 'dynamite', name: 'Dynamite', cost: 2 }],
          pigsLanes: [null, pigUnit, null, null, null],
        }),
      },
      {
        index: 2,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs Dynamite ✨ → Red (L2)',
        sfxCue: 'card_play',
        snapshot: makeSnap(1, 'play', {
          pigsHand: [],
          pigsLanes: [null, pigUnit, null, null, null],
          pigsSigils: [{ uid: 301, key: 'pig_tinker_lab', name: 'Tinker Lab', sigilType: 'countdown', cd: 2 }, null],
        }),
      },
    ];
    const replay = makeReplay(steps);

    const playPlan = deriveReplayStepAnimations(replay, 1, 0, 'P', ALL_CARDS);
    assert.deepEqual(playPlan.enteringUnits, ['me:2']);
    assert.equal(playPlan.trickPopup, null);

    // Rewinding backward should emit zero animations
    const rewindPlan = deriveReplayStepAnimations(replay, 0, 1, 'P', ALL_CARDS);
    assert.deepEqual(rewindPlan.enteringUnits, []);
    assert.deepEqual(rewindPlan.lungingUnits, {});

    const trickAndSigilPlan = deriveReplayStepAnimations(replay, 2, 1, 'P', ALL_CARDS);
    assert.deepEqual(trickAndSigilPlan.enteringSigils, ['me:0']);
    assert.equal(trickAndSigilPlan.trickPopup?.cardKey, 'dynamite');
    assert.equal(trickAndSigilPlan.trickPopup?.targetLane, 2);
  });

  it('produces strikeBoard lunge, damage numbers, and smoke on combat lane steps (unit-vs-unit and unit-vs-base)', () => {
    const steps: ReplayStep[] = [
      {
        index: 0,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs FIGHT!',
        sfxCue: 'combat',
        snapshot: makeSnap(1, 'combat', {
          pigsLanes: [null, pigUnit, null, null, null],
          birdsLanes: [null, birdUnit, null, null, null],
        }),
      },
      {
        index: 1,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'L2: Small pig & Red ⚔, Small pig → 2⬟|0❤, Red → 2⬟|0❤',
        sfxCue: 'combat',
        snapshot: makeSnap(1, 'combat'),
      },
      {
        index: 2,
        round: 2,
        phase: 'combat',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs FIGHT!',
        sfxCue: 'combat',
        snapshot: makeSnap(2, 'combat', {
          pigsLanes: [null, null, pigUnit, null, null],
        }),
      },
      {
        index: 3,
        round: 2,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'L3: Small pig ⚔, Nest 20❤ → 18❤',
        sfxCue: 'combat',
        snapshot: makeSnap(2, 'combat', {
          birdsHp: 18,
          pigsLanes: [null, null, pigUnit, null, null],
        }),
      },
    ];
    const replay = makeReplay(steps);

    // Contested lane L2 from Pigs perspective: both units trade & die
    const unitTradePlan = deriveReplayStepAnimations(replay, 1, 0, 'P', ALL_CARDS);
    assert.deepEqual(unitTradePlan.lungingUnits, {
      'me:2': 'headbutt-up',
      'opp:2': 'headbutt-down',
    });
    assert.ok(unitTradePlan.strikeBoard, 'strikeBoard retains dying units during lunge phase');
    assert.equal(unitTradePlan.strikeBoard?.me.lanes[1]?.key, 'small_pig');
    assert.equal(unitTradePlan.strikeBoard?.me.lanes[1]?.hp, 2);
    assert.equal(unitTradePlan.strikeBoard?.opp.lanes[1]?.key, 'red');
    // impactBoard keeps defeated units visible at 0 HP for the beat before smoke
    assert.ok(unitTradePlan.impactBoard, 'impactBoard present for 3-beat combat');
    assert.equal(unitTradePlan.impactBoard?.me.lanes[1]?.hp, 0);
    assert.equal(unitTradePlan.impactBoard?.opp.lanes[1]?.hp, 0);
    assert.deepEqual(unitTradePlan.smokeSlots.sort(), ['me:2', 'opp:2']);
    assert.deepEqual(unitTradePlan.destroyedSides.sort(), ['B', 'P']);
    assert.equal(unitTradePlan.floatDamages.length, 2);
    assert.equal(unitTradePlan.hitSfx?.normalUnitHits, 2);
    assert.ok(unitTradePlan.contactDelayMs > 0);
    assert.ok(unitTradePlan.lungeReturnDelayMs > unitTradePlan.contactDelayMs);
    assert.ok(unitTradePlan.destroyDelayMs > unitTradePlan.lungeReturnDelayMs);
    assert.ok(unitTradePlan.stepDurationMs > unitTradePlan.destroyDelayMs + 800);

    // Unblocked base attack in L3 (no unit died -> no destroy delay, shorter than lethal combat)
    const baseAttackPlan = deriveReplayStepAnimations(replay, 3, 2, 'P', ALL_CARDS);
    assert.deepEqual(baseAttackPlan.lungingUnits, { 'me:3': 'headbutt-castle' });
    assert.deepEqual(baseAttackPlan.floatDamages, [{ owner: 'opp', isBase: true, amount: 2 }]);
    assert.equal(baseAttackPlan.destroyDelayMs, 0);
    assert.equal(baseAttackPlan.destroyedSides.length, 0);
    assert.equal(baseAttackPlan.hitSfx?.baseHitAmount, 2);
    assert.equal(baseAttackPlan.impactBoard?.opp.hp, 18);
    assert.ok(baseAttackPlan.stepDurationMs < unitTradePlan.stepDurationMs);
  });

  it('handles Guard intercept dying in combat lane and piercing carryover hitSfx', () => {
    const guardPig = { ...pigUnit, uid: 105, key: 'guard_pig', name: 'Guard pig', atk: 2, hp: 2, traits: ['guard'] as const };
    const pierceBird = { ...birdUnit, uid: 205, key: 'chuck', name: 'Chuck', atk: 3, hp: 4, traits: ['piercing'] as const };
    const steps: ReplayStep[] = [
      {
        index: 0,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'Pigs FIGHT!',
        sfxCue: 'combat',
        snapshot: makeSnap(1, 'combat', {
          pigsLanes: [guardPig, null, null, null, null],
          birdsLanes: [null, pierceBird, null, null, null],
        }),
      },
      {
        index: 1,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'L2: Guard pig ↩ L2, Guard pig & Chuck ⚔, Guard pig → 2⬟|0❤, Chuck → 3⬟|2❤, Castle 20❤ → 19❤',
        sfxCue: 'combat',
        snapshot: makeSnap(1, 'combat', {
          pigsHp: 19,
          pigsLanes: [null, null, null, null, null],
          birdsLanes: [null, { ...pierceBird, hp: 2 }, null, null, null],
        }),
      },
    ];
    const replay = makeReplay(steps);
    const plan = deriveReplayStepAnimations(replay, 1, 0, 'P', ALL_CARDS);

    assert.deepEqual(plan.lungingUnits, { 'me:2': 'headbutt-up', 'opp:2': 'headbutt-down' });
    assert.deepEqual(plan.smokeSlots, ['me:2']);
    assert.deepEqual(plan.destroyedSides, ['P']);
    assert.equal(plan.impactBoard?.me.lanes[1]?.hp, 0);
    assert.equal(plan.impactBoard?.opp.lanes[1]?.hp, 2);
    assert.equal(plan.impactBoard?.me.hp, 19);
    assert.equal(plan.hitSfx?.piercingUnitHits, 1);
    assert.equal(plan.hitSfx?.hasPiercingBaseCarryover, true);
    assert.equal(plan.hitSfx?.baseHitAmount, 1);
  });

  it('scales auto-playback cadence cleanly from 0.5x to 2.0x animation speed', () => {
    const normalStep: ReplayStep = {
      index: 0,
      round: 1,
      phase: 'action',
      isRoundStart: false,
      logLine: 'Pigs PASS',
      snapshot: makeSnap(1, 'play'),
    };
    const combatStep: ReplayStep = {
      index: 1,
      round: 1,
      phase: 'combat',
      isRoundStart: false,
      logLine: 'L1: Small pig ⚔, Nest 20❤ → 18❤',
      sfxCue: 'combat',
      snapshot: makeSnap(1, 'combat'),
    };

    assert.equal(scaleAnimMs(getStepCadenceMs(normalStep), 1.0), REPLAY_NORMAL_CADENCE_MS);
    assert.equal(scaleAnimMs(getStepCadenceMs(normalStep), 2.0), Math.round(REPLAY_NORMAL_CADENCE_MS / 2));
    assert.equal(scaleAnimMs(getStepCadenceMs(normalStep), 0.5), REPLAY_NORMAL_CADENCE_MS * 2);
    assert.equal(scaleAnimMs(getStepCadenceMs(combatStep), 1.5), Math.round(REPLAY_LONG_CADENCE_MS / 1.5));
  });

  it('matches live 850ms lunge pause, detects 4+ base cheer, round banner, and React trigger splash', () => {
    const heavyPig = { ...pigUnit, uid: 199, atk: 4, hp: 3 };
    const steps: ReplayStep[] = [
      {
        index: 0,
        round: 0,
        phase: 'mulligan',
        isRoundStart: false,
        logLine: 'Pigs go first',
        sfxCue: 'mulligan',
        snapshot: makeSnap(0, 'mulligan'),
      },
      {
        index: 1,
        round: 1,
        phase: 'round_start',
        isRoundStart: true,
        logLine: 'Round 1 — Pigs go first',
        sfxCue: 'round_start',
        snapshot: makeSnap(1, 'play', { pigsLanes: [heavyPig, null, null, null, null] }),
      },
      {
        index: 2,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'L1: Small pig ⚔, Nest 20❤ → 16❤',
        sfxCue: 'combat',
        snapshot: makeSnap(1, 'combat', {
          birdsHp: 16,
          pigsLanes: [heavyPig, null, null, null, null],
        }),
      },
      {
        index: 3,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        logLine: 'Birds ⚡ Enters React!',
        sfxCue: 'effect',
        snapshot: makeSnap(1, 'react', {
          birdsHp: 5,
          pigsLanes: [heavyPig, null, null, null, null],
        }),
      },
    ];
    const replay = makeReplay(steps);

    const roundPlan = deriveReplayStepAnimations(replay, 1, 0, 'P', ALL_CARDS);
    assert.equal(roundPlan.roundBanner, 1);
    assert.equal(roundPlan.stepDurationMs, 1250);

    const heavyHitPlan = deriveReplayStepAnimations(replay, 2, 1, 'P', ALL_CARDS);
    assert.equal(heavyHitPlan.contactDelayMs, 150);
    assert.equal(heavyHitPlan.lungeReturnDelayMs, 850); // 150ms out + 700ms pause = 850ms live A.ATTACK
    assert.deepEqual(heavyHitPlan.baseCheerSides, ['P']); // Nest took 4 damage -> Pigs cheer

    const reactPlan = deriveReplayStepAnimations(replay, 3, 2, 'P', ALL_CARDS);
    assert.equal(reactPlan.isReactEnter, true);
    assert.equal(reactPlan.stepDurationMs, 1150);
  });

  it('shows full pre-clamp excess damage numbers on defeated units and Nest/Castle (via recorded damages and logLine fallback)', () => {
    const lowPig = { ...pigUnit, uid: 111, hp: 1 };
    const strongBird = { ...birdUnit, uid: 211, atk: 3, hp: 4 };
    const lethalBird = { ...birdUnit, uid: 212, atk: 4, hp: 3 };

    const steps: ReplayStep[] = [
      {
        index: 0,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'Pigs FIGHT!',
        sfxCue: 'combat',
        snapshot: makeSnap(1, 'combat', {
          pigsHp: 2,
          birdsHp: 1,
          pigsLanes: [lowPig, null, null, null, null],
          birdsLanes: [strongBird, lethalBird, null, null, null],
        }),
      },
      // Step 1: 1 HP Small pig takes 3 damage via step.damages AND 1 HP Nest takes 3 damage via logLine fallback
      {
        index: 1,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'L1: Small pig & Red ⚔\n    Small pig -3❤ → 2⬟|0❤ 💀\n    Red -2❤ → 3⬟|2❤\n    Nest -3❤ → 0❤',
        sfxCue: 'combat',
        damages: [
          { side: 'pigs', lane: 1, amount: 3 },
          { side: 'birds', lane: 1, amount: 2 },
        ],
        snapshot: makeSnap(1, 'combat', {
          pigsHp: 2,
          birdsHp: 0,
          pigsLanes: [null, null, null, null, null],
          birdsLanes: [{ ...strongBird, hp: 2 }, lethalBird, null, null, null],
        }),
      },
      // Step 2: 2 HP Castle takes 4 excess damage (logLine fallback only -> also triggers 4+ base cheer!)
      {
        index: 2,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'L2: Red ⚔, Castle -4❤ → 0❤',
        sfxCue: 'combat',
        snapshot: makeSnap(1, 'combat', {
          pigsHp: 0,
          birdsHp: 0,
          pigsLanes: [null, null, null, null, null],
          birdsLanes: [{ ...strongBird, hp: 2 }, lethalBird, null, null, null],
        }),
      },
    ];
    const replay = makeReplay(steps);

    // From Pigs perspective ('me' = pigs, 'opp' = birds)
    const unitAndNestPlan = deriveReplayStepAnimations(replay, 1, 0, 'P', ALL_CARDS);
    assert.deepEqual(
      unitAndNestPlan.floatDamages.find((f) => f.owner === 'me' && f.lane === 1),
      { owner: 'me', lane: 1, amount: 3 },
      '1 HP Pig taking 3 damage should display -3, not -1'
    );
    assert.deepEqual(
      unitAndNestPlan.floatDamages.find((f) => f.owner === 'opp' && f.isBase),
      { owner: 'opp', isBase: true, amount: 3 },
      '1 HP Nest taking 3 damage should display -3, not -1'
    );

    const castlePlan = deriveReplayStepAnimations(replay, 2, 1, 'P', ALL_CARDS);
    assert.deepEqual(
      castlePlan.floatDamages.find((f) => f.owner === 'me' && f.isBase),
      { owner: 'me', isBase: true, amount: 4 },
      '2 HP Castle taking 4 damage should display -4, not -2'
    );
    assert.equal(castlePlan.hitSfx?.baseHitAmount, 4);
    assert.deepEqual(castlePlan.baseCheerSides, ['B'], '4 excess damage on 2 HP Castle triggers Birds cheer');
  });

  it('stages contactBoard (pop bubble / non-piercing base), pierceBoard (piercing base), and impactBoard + combatHitBoosts (surviving unit HP drop at 850ms)', () => {
    const bubblePig = { ...pigUnit, uid: 120, atk: 2, hp: 2, traits: ['bubble'] as const };
    const pierceBird = { ...birdUnit, uid: 220, key: 'chuck', name: 'Chuck', atk: 3, hp: 5, traits: ['piercing'] as const };

    const steps: ReplayStep[] = [
      {
        index: 0,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'Pigs FIGHT!',
        sfxCue: 'combat',
        snapshot: makeSnap(1, 'combat', {
          pigsHp: 20,
          birdsHp: 20,
          pigsLanes: [bubblePig, null, null, null, null],
          birdsLanes: [pierceBird, null, null, null, null],
        }),
      },
      {
        index: 1,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'L1: Small pig & Chuck ⚔, Small pig Bubble popped (0❤), Chuck -2❤ → 3⬟|3❤, Castle -0❤ (Shielded)',
        sfxCue: 'combat',
        damages: [
          { side: 'birds', lane: 1, amount: 2 },
        ],
        snapshot: makeSnap(1, 'combat', {
          pigsHp: 19,
          birdsHp: 20,
          pigsLanes: [{ ...bubblePig, traits: [] }, null, null, null, null],
          birdsLanes: [{ ...pierceBird, hp: 3 }, null, null, null, null],
        }),
      },
    ];
    const replay = makeReplay(steps);
    const plan = deriveReplayStepAnimations(replay, 1, 0, 'P', ALL_CARDS);

    // At t=150ms contact: defender Bubble popped, but Chuck's HP and Piercing Castle HP are NOT dropped yet
    assert.equal(plan.contactBoard?.me.lanes[0]?.bubble, false);
    assert.equal(plan.contactBoard?.opp.lanes[0]?.hp, 5);
    assert.equal(plan.contactBoard?.me.hp, 20);
    // At t=270ms pierce carryover: Castle HP updates while Chuck's HP waits until lunge return
    assert.equal(plan.pierceBoard?.me.hp, 19);
    assert.equal(plan.pierceBoard?.opp.lanes[0]?.hp, 5);
    // At t=850ms return: impactBoard updates Chuck's HP and combatHitBoosts bounces HP
    assert.equal(plan.impactBoard?.opp.lanes[0]?.hp, 3);
    assert.deepEqual(plan.boostedStats, {});
    assert.deepEqual(plan.combatHitBoosts, { 'opp:1': { hp: true } });
    assert.equal(plan.hitSfx?.baseHitShielded, true);
  });

  it('plans drawEvents, recallEvents, and distinguishes byEffect vs damage destroyDelayMs', () => {
    const dyingPig = { ...pigUnit, uid: 130, hp: 2 };
    const steps: ReplayStep[] = [
      {
        index: 0,
        round: 1,
        phase: 'round_start',
        isRoundStart: true,
        logLine: 'Round 1 — Pigs go first',
        sfxCue: 'round_start',
        snapshot: makeSnap(1, 'play', { pigsLanes: [dyingPig, null, null, null, null] }),
      },
      {
        index: 1,
        round: 1,
        phase: 'round_start',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs drew Small pig, Corporal pig\nBirds drew Red',
        sfxCue: 'card_draw',
        snapshot: makeSnap(1, 'play', {
          pigsLanes: [dyingPig, null, null, null, null],
          pigsHand: [
            { uid: 1, key: 'small_pig', name: 'Small pig', cost: 2 },
            { uid: 2, key: 'corporal_pig', name: 'Corporal pig', cost: 3 },
          ],
          birdsHand: [{ uid: 3, key: 'red', name: 'Red', cost: 1 }],
        }),
      },
      {
        index: 2,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        actor: 'birds',
        logLine: 'Birds ⚡ Hot Chili Destroyed Small pig (L1) 💀',
        sfxCue: 'effect',
        snapshot: makeSnap(1, 'play'),
      },
      {
        index: 3,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs Small pig (L1) ↩ Hand',
        sfxCue: 'effect',
        snapshot: makeSnap(1, 'play'),
      },
    ];
    const replay = makeReplay(steps);

    const drawPlan = deriveReplayStepAnimations(replay, 1, 0, 'P', ALL_CARDS);
    assert.equal(drawPlan.drawEvents.length, 3);
    assert.equal(drawPlan.drawEvents.filter((d) => d.owner === 'me').length, 2);
    assert.equal(drawPlan.drawEvents.filter((d) => d.owner === 'opp').length, 1);
    assert.deepEqual(
      drawPlan.drawEvents.map((d) => d.uid),
      [1, 2, 3]
    );
    assert.equal(drawPlan.drawEvents.every((d) => d.isSor), true);
    assert.equal(drawPlan.stepDurationMs, 760);

    // Hot Chili byEffect kill keeps dying unit at pre-death HP on impactBoard and uses longer 1280ms effect destroy delay
    const effKillPlan = deriveReplayStepAnimations(replay, 2, 1, 'P', ALL_CARDS);
    assert.equal(effKillPlan.isEffectDestroy, true);
    assert.equal(effKillPlan.destroyDelayMs, 1280);
    assert.equal(effKillPlan.impactBoard?.me.lanes[0]?.hp, 2);

    // Recall creates a silent card-return flight
    const recallReplay = makeReplay([
      steps[1],
      steps[3],
    ]);
    const recallPlan = deriveReplayStepAnimations(recallReplay, 1, 0, 'P', ALL_CARDS);
    assert.equal(recallPlan.recallEvents.length, 1);
    assert.equal(recallPlan.recallEvents[0]?.lane, 1);
    assert.equal(recallPlan.recallEvents[0]?.vanished, false);
    assert.equal(recallPlan.smokeSlots.length, 0);
  });

  it('shows green +# only on Nest/Castle heals, never on Birds or Pigs, and does not pop-enter moved units', () => {
    const tusken = { ...pigUnit, uid: 150, key: 'tusken_raider', name: 'Tusken Raider', atk: 3, hp: 3 };
    const steps: ReplayStep[] = [
      {
        index: 0,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs Tusken Raider ↓ L1',
        sfxCue: 'card_play',
        snapshot: makeSnap(1, 'play', {
          pigsHp: 14,
          birdsHp: 16,
          pigsLanes: [tusken, null, null, null, null],
          birdsLanes: [birdUnit, null, null, null, null],
        }),
      },
      // Step 1: Unit HP increase (+2❤ on Tusken Raider) & Bird Atk/HP increase -> ONLY stat bounce, NO green +# floatDamages
      {
        index: 1,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs ⚡ Tusken Raider (L1) +2❤ → 3⬟|5❤',
        sfxCue: 'effect',
        snapshot: makeSnap(1, 'play', {
          pigsHp: 14,
          birdsHp: 16,
          pigsLanes: [{ ...tusken, hp: 5 }, null, null, null, null],
          birdsLanes: [{ ...birdUnit, atk: 3, hp: 3 }, null, null, null, null],
        }),
      },
      // Step 2: Castle heals +3❤ & Nest heals +2❤ -> green +# floatDamages on bases ONLY
      {
        index: 2,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs ⚡ Castle +3❤ → 17❤, Nest +2❤ → 18❤',
        sfxCue: 'effect',
        snapshot: makeSnap(1, 'play', {
          pigsHp: 17,
          birdsHp: 18,
          pigsLanes: [{ ...tusken, hp: 5 }, null, null, null, null],
          birdsLanes: [{ ...birdUnit, atk: 3, hp: 3 }, null, null, null, null],
        }),
      },
      // Step 3: Tusken Raider moves L1 -> L3 -> must NOT trigger enteringUnits pop-in
      {
        index: 3,
        round: 1,
        phase: 'action',
        isRoundStart: false,
        actor: 'pigs',
        logLine: 'Pigs ⚡ Tusken Raider L1 → L3',
        sfxCue: 'effect',
        snapshot: makeSnap(1, 'play', {
          pigsHp: 17,
          birdsHp: 18,
          pigsLanes: [null, null, { ...tusken, hp: 5 }, null, null],
          birdsLanes: [{ ...birdUnit, atk: 3, hp: 3 }, null, null, null, null],
        }),
      },
      // Step 4: Shielded Castle takes 0 damage in combat -> shows gray 0 base float damage
      {
        index: 4,
        round: 1,
        phase: 'combat',
        isRoundStart: false,
        logLine: 'L1: Red ⚔, Castle -0❤ (Shielded) → 17❤',
        sfxCue: 'combat',
        snapshot: makeSnap(1, 'combat', {
          pigsHp: 17,
          birdsHp: 18,
          pigsLanes: [null, null, { ...tusken, hp: 5 }, null, null],
          birdsLanes: [{ ...birdUnit, atk: 3, hp: 3 }, null, null, null, null],
        }),
      },
    ];
    const replay = makeReplay(steps);

    const unitHealPlan = deriveReplayStepAnimations(replay, 1, 0, 'P', ALL_CARDS);
    assert.deepEqual(unitHealPlan.floatDamages, [], 'Unit HP increases must NEVER show green +# floating numbers');
    assert.deepEqual(unitHealPlan.boostedStats, {
      'me:1': { hp: true },
      'opp:1': { atk: true, hp: true },
    });

    const baseHealPlan = deriveReplayStepAnimations(replay, 2, 1, 'P', ALL_CARDS);
    assert.deepEqual(baseHealPlan.floatDamages, [
      { owner: 'me', isBase: true, isHeal: true, amount: 3 },
      { owner: 'opp', isBase: true, isHeal: true, amount: 2 },
    ]);

    const movePlan = deriveReplayStepAnimations(replay, 3, 2, 'P', ALL_CARDS);
    assert.deepEqual(movePlan.enteringUnits, [], 'Moved units must NOT replay the enter pop animation');

    const shieldedBasePlan = deriveReplayStepAnimations(replay, 4, 3, 'P', ALL_CARDS);
    assert.deepEqual(shieldedBasePlan.floatDamages, [{ owner: 'me', isBase: true, amount: 0 }]);
  });
});
