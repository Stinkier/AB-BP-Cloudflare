import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { musicEngine } from './audio';
import {
  cancelPendingReplayGameOverMusic,
  playReplayBaseCheerAudio,
  playReplayContactHitAudio,
  syncReplayInitialMusic,
  syncReplayStepMusic,
} from './replayAudio';
import type { ReplayData, ReplaySideSnapshot, ReplaySnapshot, ReplayStep } from '../replay/replayTypes';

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

function makeSnap(round: number, enginePhase: ReplaySnapshot['enginePhase'], birdsHp = 20): ReplaySnapshot {
  return {
    round,
    enginePhase,
    firstPlayer: 'pigs',
    activeTurn: 'pigs',
    pigs: emptySideSnap('Pigs', 20),
    birds: emptySideSnap('Birds', birdsHp),
  };
}

function makeSampleReplay(): ReplayData {
  const steps: ReplayStep[] = [
    {
      index: 0,
      round: 1,
      phase: 'combat',
      isRoundStart: false,
      logLine: 'Pigs FIGHT!',
      sfxCue: 'combat',
      snapshot: makeSnap(1, 'combat', 2),
    },
    {
      index: 1,
      round: 1,
      phase: 'combat',
      isRoundStart: false,
      logLine: 'L1: Small pig ⚔, Nest -4❤ → 0❤',
      sfxCue: 'combat',
      snapshot: makeSnap(1, 'over', 0),
    },
    {
      index: 2,
      round: 1,
      phase: 'game_end',
      isRoundStart: false,
      logLine: 'Pigs wins!',
      sfxCue: 'win',
      snapshot: makeSnap(1, 'over', 0),
    },
  ];
  return {
    version: 1,
    gameId: 'replay-audio-order-test',
    mode: 'Standard (Bot)',
    date: '2026-12-17T00:00:00.000Z',
    firstPlayer: 'pigs',
    pigPlayerName: 'Pigs',
    birdPlayerName: 'Birds',
    winner: 'pigs',
    endReason: null,
    totalRounds: 1,
    steps,
  };
}

describe('replayAudio sequential timing', () => {
  it('defers game_over win fanfare until lethal base_defeated (+ 4+ cheer) finishes', async () => {
    const replay = makeSampleReplay();
    const origPlayGameOver = musicEngine.playGameOverMusic;
    const origEnterCombat = musicEngine.enterCombatMusic;
    const origWindow = globalThis.window;

    let scheduledDelay: number | null = null;
    let scheduledFn: (() => void) | null = null;
    let nextTimerId = 100;
    const cleared: number[] = [];
    const gameOverCalls: { gameId: string; winner: string }[] = [];

    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      setTimeout: (fn: () => void, ms: number) => {
        scheduledDelay = ms;
        scheduledFn = fn;
        return ++nextTimerId;
      },
      clearTimeout: (id: number) => {
        cleared.push(id);
      },
    };
    musicEngine.enterCombatMusic = () => {};
    musicEngine.playGameOverMusic = (gameId, winner) => {
      gameOverCalls.push({ gameId, winner });
    };

    try {
      syncReplayInitialMusic(replay, replay.steps[0], 'P');

      // Moving onto the lethal combat step keeps combat music and does not fire game_over
      syncReplayStepMusic({
        replay,
        step: replay.steps[1],
        prevStep: replay.steps[0],
        perspectiveSide: 'P',
        transition: 'forward',
      });
      assert.equal(gameOverCalls.length, 0);

      // Fire lethal base_defeated SFX (~1278ms) and trailing 4+ cheer (~877ms)
      const contactRes = playReplayContactHitAudio({
        normalUnitHits: 0,
        shieldedHits: 0,
        bubbleBreaks: 0,
        piercingUnitHits: 0,
        piercingShieldedUnits: 0,
        hasPiercingBaseCarryover: false,
        baseHitAmount: 4,
        baseHitLethal: true,
        baseHitShielded: false,
        baseHitOwner: 'opp',
      });
      assert.ok(contactRes.baseHitDurationMs >= 1000, 'lethal base_defeated duration reported');

      const cheerDur = playReplayBaseCheerAudio(['P'], { wasLethalBase: true });
      assert.ok(cheerDur > 0);

      // Stepping immediately forward into game_end MUST schedule playGameOverMusic instead of firing simultaneously
      syncReplayStepMusic({
        replay,
        step: replay.steps[2],
        prevStep: replay.steps[1],
        perspectiveSide: 'P',
        transition: 'forward',
      });
      assert.equal(gameOverCalls.length, 0, 'win fanfare must wait until base_defeated/cheer finishes');
      assert.ok(scheduledDelay !== null && scheduledDelay >= 800, `expected delay >= 800ms, got ${scheduledDelay}`);
      assert.ok(scheduledFn);

      // Completing the timer triggers playGameOverMusic once
      (scheduledFn as () => void)();
      assert.deepEqual(gameOverCalls, [{ gameId: replay.gameId, winner: 'P' }]);

      // Rewinding/cancelling clears any pending game_over fanfare
      playReplayContactHitAudio({
        normalUnitHits: 0,
        shieldedHits: 0,
        bubbleBreaks: 0,
        piercingUnitHits: 0,
        piercingShieldedUnits: 0,
        hasPiercingBaseCarryover: false,
        baseHitAmount: 2,
        baseHitLethal: true,
        baseHitShielded: false,
        baseHitOwner: 'opp',
      });
      syncReplayStepMusic({
        replay,
        step: replay.steps[2],
        prevStep: replay.steps[1],
        perspectiveSide: 'P',
        transition: 'forward',
      });
      cancelPendingReplayGameOverMusic(true);
      assert.ok(cleared.length > 0);
    } finally {
      cancelPendingReplayGameOverMusic(true);
      musicEngine.playGameOverMusic = origPlayGameOver;
      musicEngine.enterCombatMusic = origEnterCombat;
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
  });
});
