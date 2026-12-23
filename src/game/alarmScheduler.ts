/**
 * Safe alarm scheduling & anti-loop circuit breaker shared by the Cloudflare
 * Durable Object (`Game`) and Node.js `GameRoom`.
 *
 * Guarantees that an unhandled or stuck past deadline can NEVER trigger a tight
 * 25ms alarm spin loop:
 *  - Enforces a minimum future alarm delay (`MIN_ALARM_DELAY_MS`).
 *  - If an alarm wakes up and a sub-deadline is STILL <= now after the alarm
 *    handler ran without making progress, backs off exponentially and eventually
 *    drops the stuck sub-deadlines in favor of room `cleanupAt`.
 */

export const MIN_ALARM_DELAY_MS = 250;
export const STUCK_ALARM_BACKOFF_MS: readonly number[] = [
  1_000,
  5_000,
  30_000,
  5 * 60_000,
];

export interface AlarmCandidates {
  now: number;
  cleanupAt: number | null;
  gameDeadlineAt: number | null;
  draftDeadlineAt: number | null;
  botMoveAt: number | null;
  /** True when called at the end of an alarm handler that did not save new state */
  fromAlarm?: boolean;
  /** Number of consecutive alarms that ended with an unresolved past sub-deadline */
  stuckCount?: number;
}

export interface AlarmPlan {
  /** Epoch ms to schedule the next alarm for, or null if no alarm should be set */
  nextAlarmAt: number | null;
  /** Updated consecutive stuck-alarm counter */
  nextStuckCount: number;
  /** True when the circuit breaker dropped stuck sub-deadlines and fell back to cleanupAt */
  droppedStuckSubDeadlines: boolean;
}

function validTimestamp(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

export function computeNextAlarm(c: AlarmCandidates): AlarmPlan {
  const now = c.now;
  const cleanupAt = validTimestamp(c.cleanupAt);

  // Room is already past its cleanup deadline — caller should expire/delete it and clear alarms.
  if (cleanupAt != null && now >= cleanupAt) {
    return {
      nextAlarmAt: null,
      nextStuckCount: 0,
      droppedStuckSubDeadlines: false,
    };
  }

  const subDeadlines: number[] = [];
  const g = validTimestamp(c.gameDeadlineAt);
  const d = validTimestamp(c.draftDeadlineAt);
  const b = validTimestamp(c.botMoveAt);
  if (g != null) subDeadlines.push(g);
  if (d != null) subDeadlines.push(d);
  if (b != null) subDeadlines.push(b);

  const earliestSub = subDeadlines.length > 0 ? Math.min(...subDeadlines) : null;

  // Circuit breaker: alarm() already ran at `now`, yet a sub-deadline is STILL <= now.
  if (c.fromAlarm && earliestSub != null && earliestSub <= now) {
    const nextStuck = (c.stuckCount ?? 0) + 1;
    if (nextStuck > STUCK_ALARM_BACKOFF_MS.length) {
      // Stop waking up on the stuck sub-deadline; only wake up for room cleanup.
      return {
        nextAlarmAt: cleanupAt != null ? Math.max(cleanupAt, now + MIN_ALARM_DELAY_MS) : null,
        nextStuckCount: nextStuck,
        droppedStuckSubDeadlines: true,
      };
    }
    const backoffAt = now + STUCK_ALARM_BACKOFF_MS[nextStuck - 1];
    const targetAt = cleanupAt != null ? Math.min(cleanupAt, backoffAt) : backoffAt;
    return {
      nextAlarmAt: Math.max(targetAt, now + MIN_ALARM_DELAY_MS),
      nextStuckCount: nextStuck,
      droppedStuckSubDeadlines: false,
    };
  }

  // Normal path: schedule for the earliest future deadline, floored at MIN_ALARM_DELAY_MS.
  let at = Infinity;
  if (cleanupAt != null) at = Math.min(at, cleanupAt);
  if (earliestSub != null) at = Math.min(at, earliestSub);

  if (!Number.isFinite(at)) {
    return {
      nextAlarmAt: null,
      nextStuckCount: 0,
      droppedStuckSubDeadlines: false,
    };
  }

  return {
    nextAlarmAt: Math.max(at, now + MIN_ALARM_DELAY_MS),
    nextStuckCount: 0,
    droppedStuckSubDeadlines: false,
  };
}
