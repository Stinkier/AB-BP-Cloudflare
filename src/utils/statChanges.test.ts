import assert from 'node:assert/strict';
import test from 'node:test';
import type { ActiveEffect, PlayerView, UnitView } from '../game/engine';
import { computeUnitStatChanges } from './statChanges';

function mkUnit(
  uid: number,
  atk: number,
  hp: number,
  baseAtk = atk,
  baseHp = hp,
  effects: ActiveEffect[] = [],
  key = 'red'
): UnitView {
  return {
    uid,
    key,
    atk,
    baseAtk,
    hp,
    baseHp,
    shielded: false,
    pierce: false,
    guard: false,
    repel: false,
    stunned: false,
    token: false,
    effects,
  };
}

function mkView(meLanes: (UnitView | null)[], oppLanes: (UnitView | null)[]): PlayerView {
  return {
    gameId: 'g1',
    side: 'B',
    maxHand: 10,
    phase: 'play',
    round: 1,
    turn: 'B',
    first: 'B',
    passed: { B: false, P: false },
    winner: null,
    endReason: null,
    strikes: { me: 0, opp: 0, max: 3 },
    timer: null,
    eggs: 1,
    maxEggs: 1,
    mull: null,
    reactOk: null,
    reactStarted: false,
    musicSeed: 1,
    reactCount: 0,
    me: { name: 'Birds', hp: 20, deck: 30, discard: [], hand: [], lanes: meLanes, sigils: [null, null] },
    opp: { name: 'Pigs', hp: 20, deck: 30, discard: [], handCount: 4, lanes: oppLanes, sigils: [null, null], eggs: 1 },
    pending: null,
    log: [],
  };
}

test('computeUnitStatChanges detects increases and reductions separately', () => {
  const prev = mkView([mkUnit(1, 3, 4), mkUnit(2, 2, 2), null, null], [mkUnit(3, 4, 4), null, null, null]);
  const next = mkView([mkUnit(1, 1, 4), mkUnit(2, 4, 3), null, null], [mkUnit(3, 3, 3), null, null, null]);

  const res = computeUnitStatChanges(prev, next);
  assert.equal(res.hasIncrease, true);
  assert.equal(res.hasDecrease, true);
  assert.equal(res.playIncreaseSound, true);
  assert.equal(res.playDecreaseSound, true);
  assert.deepEqual(res.bounces, {
    'me:1': { atk: true, hp: false },
    'me:2': { atk: true, hp: true },
    'opp:1': { atk: true, hp: true },
  });
});

test('computeUnitStatChanges avoids double-triggering HP debuff on combat hit, while catching Dahlia Atk drop', () => {
  // Unit 10 (Dahlia): 4|4 takes 2 hit damage -> becomes 2|2
  // Unit 11 (Red): 1|3 takes 1 hit damage -> becomes 1|2
  const prev = mkView([mkUnit(10, 4, 4, 4, 4, [], 'dahlia'), mkUnit(11, 1, 3), null, null], [null, null, null, null]);
  const next = mkView([mkUnit(10, 2, 2, 4, 4, [], 'dahlia'), mkUnit(11, 1, 2, 1, 3), null, null], [null, null, null, null]);

  const hitMap = new Map<number, number>([
    [10, 2],
    [11, 1],
  ]);

  const res = computeUnitStatChanges(prev, next, hitMap);
  assert.equal(res.hasIncrease, false);
  assert.equal(res.hasDecrease, true);
  assert.equal(res.playIncreaseSound, false);
  assert.equal(res.playDecreaseSound, true);
  assert.deepEqual(res.bounces, {
    'me:1': { atk: true, hp: false },
  });
});

test('computeUnitStatChanges suppresses debuff sound when one-round buff expires', () => {
  const prev = mkView(
    [mkUnit(20, 3, 3, 1, 3, [{ source: 'Super seeds', text: '+2 Atk this round', temporary: true }]), null, null, null],
    [null, null, null, null]
  );
  const next = mkView([mkUnit(20, 1, 3, 1, 3, []), null, null, null], [null, null, null, null]);

  const res = computeUnitStatChanges(prev, next);
  assert.equal(res.hasDecrease, true);
  assert.equal(res.playDecreaseSound, false);
  assert.equal(res.playIncreaseSound, false);
  assert.deepEqual(res.bounces, {
    'me:1': { atk: true, hp: false },
  });
});

test('computeUnitStatChanges suppresses debuff sound when passive aura from another card expires, even alongside combat damage', () => {
  // Unit 21 had Samba bird (+2 Atk) + Energize (+3 Atk) -> 6|3; Samba bird died + took 1 hit damage -> 4|2
  const prev = mkView(
    [
      mkUnit(21, 6, 3, 1, 3, [
        { source: 'Samba bird', text: '+2 Atk' },
        { source: 'Energize', text: '+3 Atk' },
      ]),
      null,
      null,
      null,
    ],
    [null, null, null, null]
  );
  const next = mkView(
    [mkUnit(21, 4, 2, 1, 3, [{ source: 'Energize', text: '+3 Atk' }]), null, null, null],
    [null, null, null, null]
  );

  const hitMap = new Map<number, number>([[21, 1]]);
  const res = computeUnitStatChanges(prev, next, hitMap);
  assert.equal(res.hasDecrease, true);
  assert.equal(res.playDecreaseSound, false);
  assert.deepEqual(res.bounces, {
    'me:1': { atk: true, hp: false },
  });
});

test('computeUnitStatChanges still plays debuff sound when real debuff is applied alongside an expired buff', () => {
  const prev = mkView(
    [mkUnit(22, 3, 3, 1, 3, [{ source: 'Samba bird', text: '+2 Atk' }]), null, null, null],
    [null, null, null, null]
  );
  const next = mkView(
    [mkUnit(22, 0, 3, 1, 3, [{ source: 'Desert pig', text: '-2 Atk' }]), null, null, null],
    [null, null, null, null]
  );

  const res = computeUnitStatChanges(prev, next);
  assert.equal(res.playDecreaseSound, true);
  assert.deepEqual(res.bounces, {
    'me:1': { atk: true, hp: false },
  });
});

test('computeUnitStatChanges plays boost sound when a newly played unit receives a buff or passive aura', () => {
  const prev = mkView([null, null, null, null], [null, null, null, null]);
  const next = mkView(
    [mkUnit(30, 3, 3, 1, 3, [{ source: 'Samba bird', text: '+2 Atk' }]), null, null, null],
    [null, null, null, null]
  );

  const res = computeUnitStatChanges(prev, next);
  assert.equal(res.playIncreaseSound, true);
  assert.equal(res.playDecreaseSound, false);
});
