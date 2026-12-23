import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MIN_ALARM_DELAY_MS,
  STUCK_ALARM_BACKOFF_MS,
  computeNextAlarm,
} from './alarmScheduler';
import {
  markMatchStarted,
  newDraftRun,
  nextDraftDeadline,
  recordDraftMatchResult,
  runBotDraftForSide,
  tickDraft,
} from './draft';

test('computeNextAlarm picks earliest future deadline with a 250ms minimum floor', () => {
  const now = 1_000_000;
  const plan = computeNextAlarm({
    now,
    cleanupAt: now + 6 * 3600_000,
    gameDeadlineAt: now + 10_000,
    draftDeadlineAt: null,
    botMoveAt: now + 800,
  });
  assert.equal(plan.nextAlarmAt, now + 800);
  assert.equal(plan.nextStuckCount, 0);
  assert.equal(plan.droppedStuckSubDeadlines, false);

  // Tight deadline near now is floored to MIN_ALARM_DELAY_MS (never 25ms)
  const tight = computeNextAlarm({
    now,
    cleanupAt: now + 6 * 3600_000,
    gameDeadlineAt: now + 10,
    draftDeadlineAt: null,
    botMoveAt: null,
  });
  assert.equal(tight.nextAlarmAt, now + MIN_ALARM_DELAY_MS);
});

test('computeNextAlarm backs off and trips circuit breaker on stuck past sub-deadlines', () => {
  const cleanupAt = 10_000_000;
  const stuckPastDeadline = 1_000_000;
  let now = 1_000_500;
  let stuckCount = 0;

  for (let i = 0; i < STUCK_ALARM_BACKOFF_MS.length; i++) {
    const plan = computeNextAlarm({
      now,
      cleanupAt,
      gameDeadlineAt: null,
      draftDeadlineAt: stuckPastDeadline,
      botMoveAt: null,
      fromAlarm: true,
      stuckCount,
    });
    assert.equal(plan.nextStuckCount, i + 1);
    assert.equal(plan.droppedStuckSubDeadlines, false);
    assert.equal(plan.nextAlarmAt, now + STUCK_ALARM_BACKOFF_MS[i]);
    now = plan.nextAlarmAt!;
    stuckCount = plan.nextStuckCount;
  }

  // Next no-op wake trips the circuit breaker and falls back to cleanupAt only
  const tripped = computeNextAlarm({
    now,
    cleanupAt,
    gameDeadlineAt: null,
    draftDeadlineAt: stuckPastDeadline,
    botMoveAt: null,
    fromAlarm: true,
    stuckCount,
  });
  assert.equal(tripped.droppedStuckSubDeadlines, true);
  assert.equal(tripped.nextAlarmAt, cleanupAt);
});

test('computeNextAlarm returns null once room passes cleanupAt', () => {
  const now = 5_000_000;
  const plan = computeNextAlarm({
    now,
    cleanupAt: now - 10,
    gameDeadlineAt: now - 500,
    draftDeadlineAt: now - 500,
    botMoveAt: now - 500,
    fromAlarm: true,
    stuckCount: 0,
  });
  assert.equal(plan.nextAlarmAt, null);
});

test('PvP Draft post_game deadline resolves cleanly into upgrade without sticking in the past', () => {
  const t0 = 1_000_000;
  const run = newDraftRun({ targetWins: 3, now: t0, noTimer: false });
  runBotDraftForSide(run, 'B', t0);
  runBotDraftForSide(run, 'P', t0);
  markMatchStarted(run);

  const t1 = t0 + 60_000;
  const res = recordDraftMatchResult(run, 'B', t1);
  assert.equal(res.seriesOver, false);
  assert.equal(run.stage, 'post_game');

  const dl = nextDraftDeadline(run);
  assert.ok(dl != null && dl > t1, 'expected a future post_game auto-continue deadline');

  // When alarm wakes at dl + 400, tickDraft transitions to upgrade and advances deadline into the future
  const wakeAt = dl! + 400;
  const tickRes = tickDraft(run, wakeAt, 400);
  assert.equal(tickRes.enteredUpgrade, true);
  assert.equal(run.stage, 'upgrade');
  assert.equal(run.postGameDeadlineAt, null);

  const nextDl = nextDraftDeadline(run);
  assert.ok(nextDl != null && nextDl > wakeAt, 'upgrade deadline must be strictly in the future');
});

test('tickDraft clears stranded expired player deadlineAt when no pick/cut action is available', () => {
  const t0 = 1_000_000;
  const run = newDraftRun({ targetWins: 3, now: t0, noTimer: false });
  // Simulate corrupted state: player already ready or empty offer, yet deadlineAt left in the past
  run.players.B.phase = 'ready';
  run.players.B.deadlineAt = t0 - 5000;
  run.players.P.phase = 'pick';
  run.players.P.currentOffer = [];
  run.players.P.deadlineAt = t0 - 5000;

  const tickRes = tickDraft(run, t0, 400);
  assert.equal(tickRes.changed, true);
  assert.equal(run.players.B.deadlineAt, null);
  assert.equal(run.players.P.deadlineAt, null);
  assert.equal(nextDraftDeadline(run), null);
});
