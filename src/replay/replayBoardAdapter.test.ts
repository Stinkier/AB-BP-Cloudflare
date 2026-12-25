import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { publicCards } from '../game/cards';
import { buildBoardInspectSequence } from '../utils/cardGlossary';
import {
  buildReplayBoardView,
  buildReplayHandInspectSequence,
  replayUnitToUnitView,
} from './replayBoardAdapter';
import type { ReplayData } from './replayTypes';

const CARDS = publicCards();

function sampleReplay(): ReplayData {
  return {
    version: 1,
    gameId: 'test-game-1',
    mode: 'Standard (Bot)',
    date: '2026-12-15T00:00:00.000Z',
    firstPlayer: 'pigs',
    pigPlayerName: 'King Pig',
    birdPlayerName: 'Red Player',
    winner: 'birds',
    endReason: null,
    totalRounds: 2,
    steps: [
      {
        index: 0,
        round: 0,
        phase: 'mulligan',
        isRoundStart: false,
        logLine: 'Pigs go first',
        sfxCue: 'mulligan',
        snapshot: {
          round: 0,
          enginePhase: 'mulligan',
          firstPlayer: 'pigs',
          activeTurn: 'pigs',
          pigs: {
            name: 'King Pig',
            hp: 20,
            coins: 0,
            maxCoins: 0,
            hand: [
              { uid: 1, key: 'small_pig', name: 'Small pig', cost: 1 },
              { uid: 2, key: 'corporal_pig', name: 'Corporal pig', cost: 2 },
            ],
            deckCount: 28,
            discardCount: 0,
            lanes: [null, null, null, null, null],
            sigils: [null, null],
            passed: false,
          },
          birds: {
            name: 'Red Player',
            hp: 20,
            coins: 0,
            maxCoins: 0,
            hand: [
              { uid: 3, key: 'red', name: 'Red', cost: 1 },
              { uid: 4, key: 'chuck', name: 'Chuck', cost: 2 },
              { uid: 5, key: 'blues', name: 'The Blues', cost: 2 },
            ],
            deckCount: 27,
            discardCount: 0,
            lanes: [null, null, null, null, null],
            sigils: [null, null],
            passed: false,
          },
        },
      },
      {
        index: 1,
        round: 2,
        phase: 'action',
        isRoundStart: false,
        logLine: 'Red Player Red ↓ L3',
        sfxCue: 'card_play',
        actor: 'birds',
        snapshot: {
          round: 2,
          enginePhase: 'play',
          firstPlayer: 'pigs',
          activeTurn: 'pigs',
          pigs: {
            name: 'King Pig',
            hp: 17,
            coins: 2,
            maxCoins: 3,
            hand: [{ uid: 2, key: 'corporal_pig', name: 'Corporal pig', cost: 2 }],
            deckCount: 25,
            discardCount: 3,
            lanes: [
              null,
              {
                uid: 1,
                key: 'small_pig',
                name: 'Small pig',
                atk: 3,
                baseAtk: 2,
                hp: 2,
                baseHp: 2,
                traits: ['shielded', 'guard'],
                wardLabel: 'Tricks',
                stunned: true,
                token: false,
                modifiers: ['Chef Pig: +1 ATK', 'Frozen'],
              },
              null,
              null,
              null,
            ],
            sigils: [
              {
                uid: 50,
                key: 'pig_tinker_lab',
                name: 'Tinker Lab',
                sigilType: 'countdown',
                cd: 1,
                progress: 2,
              },
              null,
            ],
            passed: true,
          },
          birds: {
            name: 'Red Player',
            hp: 19,
            coins: 1,
            maxCoins: 3,
            hand: [
              { uid: 4, key: 'chuck', name: 'Chuck', cost: 1 },
              { uid: 5, key: 'blues', name: 'The Blues', cost: CARDS.blues.cost },
            ],
            deckCount: 24,
            discardCount: 4,
            lanes: [
              null,
              null,
              {
                uid: 3,
                key: 'red',
                name: 'Red',
                atk: 2,
                baseAtk: 2,
                hp: 3,
                baseHp: 3,
                traits: ['piercing'],
                stunned: false,
                token: false,
                modifiers: [],
              },
              null,
              null,
            ],
            sigils: [null, null],
            passed: false,
          },
        },
      },
    ],
  };
}

describe('replayBoardAdapter', () => {
  it('maps step 0 correctly for bird and pig perspectives with playable controls disabled', () => {
    const replay = sampleReplay();

    const birdView = buildReplayBoardView(replay, 0, 'B', CARDS);
    assert.equal(birdView.stepIndex, 0);
    assert.equal(birdView.bottomSideSnap.name, 'Red Player');
    assert.equal(birdView.topSideSnap.name, 'King Pig');
    assert.equal(birdView.view.me.hand.length, 3);
    assert.equal(birdView.view.opp.handCount, 2);
    assert.equal(birdView.view.mull, null);
    assert.equal(birdView.view.pending, null);
    assert.equal(birdView.view.reactOk, null);
    assert.equal(birdView.view.winner, null);
    assert.ok(birdView.view.me.hand.every((c) => c.ok === false));

    const pigView = buildReplayBoardView(replay, -5, 'P', CARDS);
    assert.equal(pigView.stepIndex, 0);
    assert.equal(pigView.bottomSideSnap.name, 'King Pig');
    assert.equal(pigView.topSideSnap.name, 'Red Player');
    assert.equal(pigView.view.me.hand.length, 2);
    assert.equal(pigView.view.opp.handCount, 3);
  });

  it('converts lane units, sigils, coins, and discard counts accurately without interactive flags', () => {
    const replay = sampleReplay();
    const vm = buildReplayBoardView(replay, 99, 'B', CARDS);

    assert.equal(vm.stepIndex, 1);
    assert.equal(vm.view.round, 2);
    assert.equal(vm.view.eggs, 1);
    assert.equal(vm.view.maxEggs, 3);
    assert.equal(vm.view.opp.eggs, 2);
    assert.deepEqual(vm.discardCounts, { me: 4, opp: 3 });
    assert.deepEqual(vm.view.passed, { B: false, P: true });

    const redUnit = vm.displayBoard.me.lanes[2];
    assert.ok(redUnit);
    assert.equal(redUnit.key, 'red');
    assert.equal(redUnit.pierce, true);

    const pigUnit = vm.displayBoard.opp.lanes[1];
    assert.ok(pigUnit);
    assert.equal(pigUnit.atk, 3);
    assert.equal(pigUnit.shielded, true);
    assert.equal(pigUnit.guard, true);
    assert.equal(pigUnit.stunned, true);
    assert.equal(pigUnit.wardLabel, 'Tricks');
    assert.deepEqual(pigUnit.effects, [
      { source: 'Chef Pig', text: '+1 ATK' },
      { source: 'Effect', text: 'Frozen' },
    ]);

    const pigSigil = vm.displayBoard.opp.sigils[0];
    assert.ok(pigSigil);
    assert.equal(pigSigil.key, 'pig_tinker_lab');
    assert.equal(pigSigil.cd, 1);
    assert.equal(pigSigil.progress, 2);
    assert.equal(pigSigil.canUseNow, false);
  });

  it('builds inspect sequences for replay hands including cost modifiers', () => {
    const replay = sampleReplay();
    const birdHand = replay.steps[1].snapshot.birds.hand;
    const seq = buildReplayHandInspectSequence(birdHand, CARDS, 0, 'Red Player');

    assert.equal(seq.items.length, 2);
    assert.equal(seq.startIndex, 0);
    assert.equal(seq.items[0].key, 'chuck');
    assert.equal(seq.items[0].cost, 1);
    assert.equal(seq.items[0].contextLabel, "Red Player's Hand · 1/2");
    assert.ok(seq.items[0].effects && seq.items[0].effects[0].source === 'Cost modifier');
    assert.match(seq.items[0].effects[0].text, /-4 eggs \(base cost: 5 eggs\)/);
    assert.equal(seq.items[1].effects, undefined);
  });

  it('preserves token and madeBy metadata for replay board inspection', () => {
    const unitView = replayUnitToUnitView(
      {
        uid: 501,
        key: 'red',
        name: 'Red',
        atk: 1,
        baseAtk: 1,
        hasAtk: true,
        hp: 2,
        baseHp: 3,
        traits: [],
        stunned: false,
        token: true,
        madeBy: 'Illusionist',
        modifiers: [],
      },
      CARDS
    );
    assert.ok(unitView);
    assert.equal(unitView.token, true);
    assert.equal(unitView.madeBy, 'Illusionist');

    const replay = sampleReplay();
    const vm = buildReplayBoardView(replay, 1, 'B', CARDS);
    vm.displayBoard.me.lanes[0] = unitView;
    const seq = buildBoardInspectSequence(vm.displayBoard, 'B', CARDS, {
      kind: 'unit',
      owner: 'me',
      lane: 1,
    });
    const inspected = seq.items[seq.startIndex];
    assert.equal(inspected.isToken, true);
    assert.equal(inspected.madeBy, 'Illusionist');
  });
});
