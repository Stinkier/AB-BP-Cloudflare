import { PRE_RELEASE_NAME } from './preRelease';

export type RulesetQueueKey = 'live' | 'v4_preview';

/** Parse an incoming query/message flag into a strict boolean. */
export function parseIsV4Preview(value: unknown): boolean {
  if (value === true || value === 1) return true;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    return v === '1' || v === 'true' || v === 'v4' || v === 'v4_preview';
  }
  return false;
}

/** Matchmaking queue partition key for Live V3 vs Version 4 Pre-Release. */
export function getQueuePartitionKey(isV4Preview: boolean): RulesetQueueKey {
  return isV4Preview ? 'v4_preview' : 'live';
}

/** True if two matchmaking entries belong to the exact same ruleset partition. */
export function sameRuleset(a: { isV4Preview?: boolean }, b: { isV4Preview?: boolean }): boolean {
  return Boolean(a.isV4Preview) === Boolean(b.isV4Preview);
}

/**
 * Returns a clear user-facing error message when a player tries to join a private room
 * using the opposite Version 4 Pre-Release setting, or null if the rulesets match.
 */
export function getRoomPreviewMismatchError(
  roomIsV4Preview: boolean,
  joinerIsV4Preview: boolean
): string | null {
  const roomFlag = Boolean(roomIsV4Preview);
  const joinerFlag = Boolean(joinerIsV4Preview);
  if (roomFlag === joinerFlag) return null;
  if (roomFlag) {
    return `This room uses ${PRE_RELEASE_NAME}. Turn ${PRE_RELEASE_NAME} ON in Announcements to join.`;
  }
  return `This room uses the live V3 ruleset. Turn ${PRE_RELEASE_NAME} OFF in Announcements to join.`;
}
