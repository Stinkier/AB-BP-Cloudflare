import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  REPLAY_LONG_CADENCE_MS,
  REPLAY_NORMAL_CADENCE_MS,
  classifyReplayStepAudio,
  findLastRoundTarget,
  findNextRoundTarget,
  getStepCadenceMs,
  resolveReplayMusicDirective,
  stepBackIndex,
  stepForwardIndex,
} from './replayPlayback';
import type { ReplayData, ReplaySideSnapshot, ReplaySnapshot, ReplayStep } from './replayTypes';

function emptySideSnap(name: string, hp = 20): ReplaySideSnapshot {
  return {
    name,
    hp,
    coins: 0,
    maxCoins: 0,
    hand: [],
    deckCount: 30,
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
      ...(overrides?.pigsLanes ? { lanes: overrides.pigsLanes } : {}),
      ...(overrides?.pigsSigils ? { sigils: overrides.pigsSigils } : {}),
    },
    birds: {
      ...emptySideSnap('Birds', overrides?.birdsHp ?? 20),
      ...(overrides?.birdsLanes ? { lanes: overrides.birdsLanes } : {}),
    },
  };
}

function sampleMultiRoundReplay(): ReplayData {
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
  const pigSigil = {
    uid: 301,
    key: 'pig_tinker_lab',
    name: 'Tinker Lab',
    sigilType: 'countdown' as const,
    cd: 2,
  };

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
      round: 0,
      phase: 'mulligan',
      isRoundStart: false,
      logLine: 'Pigs swapped Small pig for Corporal pig',
      sfxCue: 'mulligan',
      mulliganSwap: {
        side: 'pigs',
        oldKey: 'small_pig',
        oldName: 'Small pig',
        newKey: 'corporal_pig',
        newName: 'Corporal pig',
      },
      snapshot: makeSnap(0, 'mulligan'),
    },
    {
      index: 2,
      round: 1,
      phase: 'round_start',
      isRoundStart: true,
      logLine: 'Round 1 — Pigs go first',
      sfxCue: 'round_start',
      snapshot: makeSnap(1, 'play'),
    },
    {
      index: 3,
      round: 1,
      phase: 'round_start',
      isRoundStart: false,
      logLine: 'Pigs drew Small pig',
      sfxCue: 'card_draw',
      snapshot: makeSnap(1, 'play'),
    },
    {
      index: 4,
      round: 1,
      phase: 'action',
      isRoundStart: false,
      logLine: 'Pigs Small pig ↓ L2',
      sfxCue: 'card_play',
      snapshot: makeSnap(1, 'play', { pigsLanes: [null, pigUnit, null, null, null] }),
    },
    {
      index: 5,
      round: 1,
      phase: 'action',
      isRoundStart: false,
      logLine: 'Pigs Tinker Lab ✨',
      sfxCue: 'card_play',
      snapshot: makeSnap(1, 'play', {
        pigsLanes: [null, pigUnit, null, null, null],
        pigsSigils: [pigSigil, null],
      }),
    },
    {
      index: 6,
      round: 1,
      phase: 'action',
      isRoundStart: false,
      logLine: 'Birds PASS',
      snapshot: makeSnap(1, 'play', {
        pigsLanes: [null, pigUnit, null, null, null],
        pigsSigils: [pigSigil, null],
      }),
    },
    {
      index: 7,
      round: 1,
      phase: 'combat',
      isRoundStart: false,
      logLine: 'Pigs FIGHT!',
      sfxCue: 'combat',
      snapshot: makeSnap(1, 'combat', {
        pigsLanes: [null, pigUnit, null, null, null],
        birdsLanes: [null, birdUnit, null, null, null],
      }),
    },
    {
      index: 8,
      round: 1,
      phase: 'combat',
      isRoundStart: false,
      logLine: 'L2: Small pig & Red ⚔, Small pig → 2⬟|0❤, Red → 2⬟|0❤, Nest 20❤ → 18❤',
      sfxCue: 'combat',
      snapshot: makeSnap(1, 'combat', { birdsHp: 18 }),
    },
    {
      index: 9,
      round: 2,
      phase: 'round_start',
      isRoundStart: true,
      logLine: 'Round 2 — Birds go first',
      sfxCue: 'round_start',
      snapshot: makeSnap(2, 'play', { birdsHp: 18 }),
    },
    {
      index: 10,
      round: 2,
      phase: 'action',
      isRoundStart: false,
      logLine: 'Birds ⚡ Enters React!',
      sfxCue: 'effect',
      snapshot: makeSnap(2, 'react', { birdsHp: 4 }),
    },
    {
      index: 11,
      round: 2,
      phase: 'game_end',
      isRoundStart: false,
      logLine: 'Pigs wins!',
      sfxCue: 'win',
      snapshot: makeSnap(2, 'over', { birdsHp: 0 }),
    },
  ];

  return {
    version: 1,
    gameId: 'playback-test-1',
    mode: 'Standard (Bot)',
    date: '2026-12-15T00:00:00.000Z',
    firstPlayer: 'pigs',
    pigPlayerName: 'Pigs',
    birdPlayerName: 'Birds',
    winner: 'pigs',
    endReason: null,
    totalRounds: 2,
    steps,
  };
}

describe('replayPlayback', () => {
  it('clamps stepBackIndex and stepForwardIndex cleanly', () => {
    const { steps } = sampleMultiRoundReplay();
    assert.equal(stepBackIndex(steps, 0), 0);
    assert.equal(stepBackIndex(steps, 5), 4);
    assert.equal(stepForwardIndex(steps, 5), 6);
    assert.equal(stepForwardIndex(steps, steps.length - 1), steps.length - 1);
  });

  it('computes Last round targets accurately from mulligan, mid-round, round start, and game_end', () => {
    const { steps } = sampleMultiRoundReplay();
    // Step 0 -> 0
    assert.equal(findLastRoundTarget(steps, 0), 0);
    // Step 1 (mulligan swap) -> 0 (Starting Hand)
    assert.equal(findLastRoundTarget(steps, 1), 0);
    // Step 2 (Round 1 isRoundStart) -> 0 (Starting Hand)
    assert.equal(findLastRoundTarget(steps, 2), 0);
    // Step 5 (mid Round 1) -> 2 (Round 1 isRoundStart)
    assert.equal(findLastRoundTarget(steps, 5), 2);
    // Step 8 (Round 1 combat) -> 2 (Round 1 isRoundStart)
    assert.equal(findLastRoundTarget(steps, 8), 2);
    // Step 9 (Round 2 isRoundStart) -> 2 (Round 1 isRoundStart)
    assert.equal(findLastRoundTarget(steps, 9), 2);
    // Step 10 (mid Round 2) -> 9 (Round 2 isRoundStart)
    assert.equal(findLastRoundTarget(steps, 10), 9);
    // Step 11 (game_end in Round 2) -> 9 (Round 2 isRoundStart)
    assert.equal(findLastRoundTarget(steps, 11), 9);
  });

  it('computes Next round targets accurately from any round and clamps to final step on last round', () => {
    const { steps } = sampleMultiRoundReplay();
    assert.equal(findNextRoundTarget(steps, 0), 2); // Starting Hand -> Round 1 start
    assert.equal(findNextRoundTarget(steps, 1), 2); // Mulligan swap -> Round 1 start
    assert.equal(findNextRoundTarget(steps, 2), 9); // Round 1 start -> Round 2 start
    assert.equal(findNextRoundTarget(steps, 6), 9); // Mid Round 1 -> Round 2 start
    assert.equal(findNextRoundTarget(steps, 9), 11); // Last round start -> Final step
    assert.equal(findNextRoundTarget(steps, 10), 11); // Mid last round -> Final step
    assert.equal(findNextRoundTarget(steps, 11), 11); // Final step stays clamped
  });

  it('uses ~950ms cadence for normal steps and ~1300ms for round starts and combats', () => {
    const { steps } = sampleMultiRoundReplay();
    assert.equal(getStepCadenceMs(steps[0]), REPLAY_NORMAL_CADENCE_MS);
    assert.equal(getStepCadenceMs(steps[1]), REPLAY_NORMAL_CADENCE_MS);
    assert.equal(getStepCadenceMs(steps[2]), REPLAY_LONG_CADENCE_MS); // round_start
    assert.equal(getStepCadenceMs(steps[3]), REPLAY_NORMAL_CADENCE_MS); // draw
    assert.equal(getStepCadenceMs(steps[4]), REPLAY_NORMAL_CADENCE_MS); // unit play
    assert.equal(getStepCadenceMs(steps[7]), REPLAY_LONG_CADENCE_MS); // combat FIGHT!
    assert.equal(getStepCadenceMs(steps[8]), REPLAY_LONG_CADENCE_MS); // combat lane
    assert.equal(getStepCadenceMs(steps[9]), REPLAY_LONG_CADENCE_MS); // Round 2 start
  });

  it('classifies step audio accurately for back, round jumps, and forward steps', () => {
    const { steps } = sampleMultiRoundReplay();

    // Rewinding must never trigger combat or card SFX
    assert.deepEqual(classifyReplayStepAudio(steps[8], steps[9], 'back'), [{ kind: 'ui_click' }]);
    assert.deepEqual(classifyReplayStepAudio(steps[4], steps[5], 'back'), [{ kind: 'ui_click' }]);

    // Round jump onto Round Start triggers round_start melody + card_draw cue
    assert.deepEqual(classifyReplayStepAudio(steps[9], steps[4], 'round_jump'), [
      { kind: 'round_start' },
      { kind: 'card_draw' },
    ]);

    // Forward steps
    assert.deepEqual(classifyReplayStepAudio(steps[1], steps[0], 'forward'), [{ kind: 'mulligan_swap' }]);
    assert.deepEqual(classifyReplayStepAudio(steps[2], steps[1], 'forward'), [{ kind: 'round_start' }]);
    assert.deepEqual(classifyReplayStepAudio(steps[3], steps[2], 'forward'), [{ kind: 'card_draw' }]);
    assert.deepEqual(classifyReplayStepAudio(steps[4], steps[3], 'forward'), [{ kind: 'unit_play' }]);
    assert.deepEqual(classifyReplayStepAudio(steps[5], steps[4], 'forward'), [{ kind: 'sigil_play' }]);
    assert.deepEqual(classifyReplayStepAudio(steps[6], steps[5], 'forward'), [{ kind: 'ui_dismiss' }]);
    assert.deepEqual(classifyReplayStepAudio(steps[7], steps[6], 'forward'), [{ kind: 'ui_dismiss' }]);

    const laneCombatAudio = classifyReplayStepAudio(steps[8], steps[7], 'forward');
    assert.ok(laneCombatAudio.some((a) => a.kind === 'impact'));
    assert.ok(laneCombatAudio.some((a) => a.kind === 'unit_destroy' && a.sides.includes('P') && a.sides.includes('B')));
    assert.ok(laneCombatAudio.some((a) => a.kind === 'base_hit' && !a.lethal));

    assert.deepEqual(classifyReplayStepAudio(steps[10], steps[9], 'forward'), [{ kind: 'react_enter' }]);
    assert.deepEqual(classifyReplayStepAudio(steps[11], steps[10], 'forward'), [{ kind: 'game_end' }]);
  });

  it('resolves music directives cleanly across Mulligan, Round tiers, Low HP, and Game End', () => {
    const replay = sampleMultiRoundReplay();
    const { steps } = replay;

    assert.deepEqual(resolveReplayMusicDirective(replay, steps[0], 'B', true), {
      mode: 'mulligan',
      gameId: replay.gameId,
      perspectiveSide: 'B',
    });

    assert.deepEqual(resolveReplayMusicDirective(replay, steps[4], 'B', true), {
      mode: 'round',
      gameId: replay.gameId,
      round: 1,
      lowHp: false,
    });

    assert.deepEqual(resolveReplayMusicDirective(replay, steps[7], 'B', true), {
      mode: 'combat',
      gameId: replay.gameId,
      round: 1,
      lowHp: false,
    });

    assert.deepEqual(resolveReplayMusicDirective(replay, steps[10], 'B', true), {
      mode: 'react',
      gameId: replay.gameId,
      round: 2,
      delayed: true,
    });

    assert.deepEqual(resolveReplayMusicDirective(replay, steps[11], 'B', true), {
      mode: 'game_over',
      gameId: replay.gameId,
      winner: 'P',
    });

    // Stat boost/debuff effect classification
    const preBoostStep = steps[4];
    const postBoostStep: ReplayStep = {
      ...preBoostStep,
      index: 99,
      logLine: 'Pigs ⚡ Small pig +1⬟/+1❤',
      sfxCue: 'effect',
      snapshot: makeSnap(1, 'play', {
        pigsLanes: [
          null,
          { ...preBoostStep.snapshot.pigs.lanes[1]!, atk: 3, hp: 3 },
          null,
          null,
          null,
        ],
      }),
    };
    assert.deepEqual(classifyReplayStepAudio(postBoostStep, preBoostStep, 'forward'), [
      { kind: 'stat_boost' },
    ]);
  });

  it('never fires game_over fanfare prematurely on lethal combat/effect steps before game_end', () => {
    const replay = sampleMultiRoundReplay();
    const combatStart = replay.steps[7];
    const lethalCombatStep: ReplayStep = {
      ...replay.steps[8],
      logLine: 'L2: Small pig ⚔, Nest -2❤ → 0❤',
      sfxCue: 'combat',
      phase: 'combat',
      snapshot: makeSnap(1, 'over', { birdsHp: 0 }),
    };
    const gameEndStep = replay.steps[11];

    // Lethal combat step still resolves to 'combat' music (NOT 'game_over'), waiting for game_end step
    assert.deepEqual(resolveReplayMusicDirective(replay, lethalCombatStep, 'P', true, combatStart), {
      mode: 'combat',
      gameId: replay.gameId,
      round: 1,
      lowHp: true,
    });
    assert.deepEqual(resolveReplayMusicDirective(replay, gameEndStep, 'P', true, lethalCombatStep), {
      mode: 'game_over',
      gameId: replay.gameId,
      winner: 'P',
    });

    // Post-combat clock expiration stays in combat music; silent countdown tick emits no SFX
    const postCombatClock: ReplayStep = {
      index: 9,
      round: 1,
      phase: 'action',
      isRoundStart: false,
      logLine: '⏰ Tinker Lab (1⌛)',
      sfxCue: 'effect',
      snapshot: replay.steps[8].snapshot,
    };
    assert.deepEqual(resolveReplayMusicDirective(replay, postCombatClock, 'P', true, lethalCombatStep), {
      mode: 'combat',
      gameId: replay.gameId,
      round: 1,
      lowHp: false,
    });
    assert.deepEqual(classifyReplayStepAudio(postCombatClock, lethalCombatStep, 'forward'), []);
  });

  it('distinguishes ✨ (Use) sigil clicks, summons, silent recalls, byEffect vs damage kills, and bubble/shield hits', () => {
    const { steps } = sampleMultiRoundReplay();
    const baseStep = steps[5];
    const baseUnit = baseStep.snapshot.pigs.lanes[1]!;

    // ✨ (Use) charge sigil without entering a new sigil plays ui_click
    const useSigilStep: ReplayStep = {
      ...baseStep,
      index: 10,
      logLine: 'Pigs Tinker Lab ✨ (Use)',
      sfxCue: 'card_play',
    };
    assert.deepEqual(classifyReplayStepAudio(useSigilStep, baseStep, 'forward'), [{ kind: 'ui_click' }]);

    // Summoning a token/unit via effect plays unit_play
    const summonStep: ReplayStep = {
      ...baseStep,
      index: 11,
      logLine: 'Pigs ⚡ Summoned +Pig token → L3',
      sfxCue: 'effect',
      snapshot: makeSnap(1, 'play', {
        pigsLanes: [
          null,
          baseUnit,
          { ...baseUnit, uid: 199, name: 'Pig token', token: true },
          null,
          null,
        ],
        pigsSigils: baseStep.snapshot.pigs.sigils,
      }),
    };
    assert.deepEqual(classifyReplayStepAudio(summonStep, baseStep, 'forward'), [{ kind: 'unit_play' }]);

    // Recall (↩ Hand) is silent
    const recallStep: ReplayStep = {
      ...baseStep,
      index: 12,
      logLine: 'Pigs ⚡ Small pig (L2) ↩ Hand',
      sfxCue: 'effect',
      snapshot: makeSnap(1, 'play', { pigsSigils: baseStep.snapshot.pigs.sigils }),
    };
    assert.deepEqual(classifyReplayStepAudio(recallStep, baseStep, 'forward'), []);

    // Damage kill in effect step plays impact + unit_destroy (NOT effect_destroy)
    const damageKillStep: ReplayStep = {
      ...baseStep,
      index: 13,
      logLine: 'Pigs ⚡ Small pig (L2) -2❤ → 2⬟|0❤ 💀',
      sfxCue: 'effect',
      damages: [{ side: 'pigs', lane: 2, amount: 2 }],
      snapshot: makeSnap(1, 'play', { pigsSigils: baseStep.snapshot.pigs.sigils }),
    };
    const damageKillSfx = classifyReplayStepAudio(damageKillStep, baseStep, 'forward');
    assert.ok(!damageKillSfx.some((a) => a.kind === 'effect_destroy'));
    assert.ok(damageKillSfx.some((a) => a.kind === 'impact'));
    assert.ok(damageKillSfx.some((a) => a.kind === 'unit_destroy' && a.sides[0] === 'P'));

    // True byEffect destroy (Hot Chili style, no -X❤) plays effect_destroy + unit_destroy
    const effectKillStep: ReplayStep = {
      ...baseStep,
      index: 14,
      logLine: 'Birds ⚡ Hot Chili Destroyed Small pig (L2) 💀',
      sfxCue: 'effect',
      snapshot: makeSnap(1, 'play', { pigsSigils: baseStep.snapshot.pigs.sigils }),
    };
    const effectKillSfx = classifyReplayStepAudio(effectKillStep, baseStep, 'forward');
    assert.ok(effectKillSfx.some((a) => a.kind === 'effect_destroy'));
    assert.ok(effectKillSfx.some((a) => a.kind === 'unit_destroy' && a.sides[0] === 'P'));

    // Shielded + Bubble combat hits classify bubble_break and shielded_hit
    const combatStart = steps[7];
    const shieldedBubbleCombat: ReplayStep = {
      ...steps[8],
      logLine: 'L2: Small pig -0❤ (Shielded), Red Bubble popped (0❤)',
      sfxCue: 'combat',
    };
    const sbSfx = classifyReplayStepAudio(shieldedBubbleCombat, combatStart, 'forward');
    assert.ok(sbSfx.some((a) => a.kind === 'bubble_break'));
    assert.ok(sbSfx.some((a) => a.kind === 'shielded_hit'));

    // Multi-draw emits count > 1
    const preDraw = makeSnap(1, 'play');
    const postDraw: ReplayStep = {
      index: 15,
      round: 1,
      phase: 'round_start',
      isRoundStart: false,
      logLine: 'Pigs drew Small pig, Corporal pig',
      sfxCue: 'card_draw',
      snapshot: {
        ...preDraw,
        pigs: {
          ...preDraw.pigs,
          hand: [
            { uid: 1, key: 'small_pig', name: 'Small pig', cost: 2 },
            { uid: 2, key: 'corporal_pig', name: 'Corporal pig', cost: 3 },
          ],
        },
      },
    };
    assert.deepEqual(classifyReplayStepAudio(postDraw, steps[2], 'forward'), [
      { kind: 'card_draw', count: 2, isSor: true },
    ]);

    // Combat step with post-attack unit buff (e.g. Tusken Raider +2|+1) or Lifesteal base heal emits stat_boost
    const combatBuffStep: ReplayStep = {
      ...steps[8],
      logLine: 'L2: Small pig ⚔, Nest -2❤ → 18❤, Castle +2❤ → 20❤',
      sfxCue: 'combat',
      snapshot: makeSnap(1, 'combat', {
        birdsHp: 18,
        pigsHp: 20,
        pigsLanes: [null, { ...baseUnit, atk: 4, hp: 3 }, null, null, null],
      }),
    };
    const combatBuffPre: ReplayStep = {
      ...combatStart,
      snapshot: makeSnap(1, 'combat', {
        birdsHp: 20,
        pigsHp: 18,
        pigsLanes: [null, baseUnit, null, null, null],
      }),
    };
    const cbAudio = classifyReplayStepAudio(combatBuffStep, combatBuffPre, 'forward');
    assert.ok(cbAudio.some((a) => a.kind === 'stat_boost'));
  });
});
