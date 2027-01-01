import { REPLAY_FORMAT_VERSION, type ReplayData } from './replayTypes';

const MAX_REPLAY_HISTORY = 20;

let lastCompletedReplay: ReplayData | null = null;
const replayHistory: ReplayData[] = [];

export function storeCompletedReplay(replay: ReplayData): void {
  if (!replay || replay.version !== REPLAY_FORMAT_VERSION) return;
  lastCompletedReplay = replay;
  const existingIdx = replayHistory.findIndex((r) => r.gameId === replay.gameId);
  if (existingIdx >= 0) {
    replayHistory[existingIdx] = replay;
  } else {
    replayHistory.unshift(replay);
    if (replayHistory.length > MAX_REPLAY_HISTORY) {
      replayHistory.length = MAX_REPLAY_HISTORY;
    }
  }
}

export function getLastCompletedReplay(): ReplayData | null {
  return lastCompletedReplay;
}

export function getCompletedReplayHistory(): readonly ReplayData[] {
  return replayHistory;
}

export function clearCompletedReplays(): void {
  lastCompletedReplay = null;
  replayHistory.length = 0;
}
