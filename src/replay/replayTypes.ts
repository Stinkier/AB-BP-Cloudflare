import type { PublicCard, SigilType, TraitKind } from '../game/cards';
import type { GameState } from '../game/engine';

export const REPLAY_FORMAT_VERSION = 2 as const;

export type ReplaySide = 'pigs' | 'birds';

export type ReplayFormat = 'standard' | 'singleton' | 'draft';

export type ReplayMode =
  | 'Standard (PvP)'
  | 'Standard (Bot)'
  | 'Singleton (PvP)'
  | 'Singleton (Bot)'
  | 'Draft (PvP)'
  | 'Draft (Bot)';

export type ReplayPhase = 'mulligan' | 'round_start' | 'action' | 'combat' | 'game_end';

export type ReplaySfxCue =
  | 'round_start'
  | 'card_draw'
  | 'card_play'
  | 'effect'
  | 'combat'
  | 'win'
  | 'mulligan';

export interface ReplayUnitSnapshot {
  readonly uid: number;
  readonly key: string;
  readonly name: string;
  readonly atk: number;
  readonly baseAtk: number;
  readonly hasAtk?: boolean;
  readonly hp: number;
  readonly baseHp: number;
  readonly traits: readonly TraitKind[];
  readonly wardLabel?: string;
  readonly stunned: boolean;
  readonly token: boolean;
  readonly madeBy?: string;
  readonly copiedKey?: string;
  readonly modifiers: readonly string[];
}

export interface ReplaySigilSnapshot {
  readonly uid: number;
  readonly key: string;
  readonly name: string;
  readonly sigilType: SigilType;
  readonly cd: number | '∞';
  readonly progress?: number;
}

export interface ReplayHandCardSnapshot {
  readonly uid: number;
  readonly key: string;
  readonly name: string;
  readonly cost: number;
}

export interface ReplaySideSnapshot {
  readonly name: string;
  readonly hp: number;
  readonly coins: number;
  readonly maxCoins: number;
  readonly hand: readonly ReplayHandCardSnapshot[];
  readonly deckCount: number;
  readonly discardCount: number;
  readonly lanes: readonly (ReplayUnitSnapshot | null)[];
  readonly sigils: readonly (ReplaySigilSnapshot | null)[];
  readonly passed: boolean;
}

export interface ReplaySnapshot {
  readonly round: number;
  readonly enginePhase: GameState['phase'];
  readonly firstPlayer: ReplaySide;
  readonly activeTurn: ReplaySide | null;
  readonly pigs: ReplaySideSnapshot;
  readonly birds: ReplaySideSnapshot;
}

export interface ReplayDamageEntry {
  readonly side: ReplaySide;
  readonly lane?: number;
  readonly isBase?: boolean;
  readonly amount: number;
}

export interface ReplayStep {
  readonly index: number;
  readonly round: number;
  readonly phase: ReplayPhase;
  readonly isRoundStart: boolean;
  readonly logLine: string;
  readonly sfxCue?: ReplaySfxCue;
  readonly actor?: ReplaySide;
  readonly damages?: readonly ReplayDamageEntry[];
  readonly mulliganSwap?: {
    readonly side: ReplaySide;
    readonly oldKey: string;
    readonly oldName: string;
    readonly newKey: string;
    readonly newName: string;
  };
  readonly snapshot: ReplaySnapshot;
}

export type ReplayWinCause = 'base_hp' | 'concede' | 'inactivity' | 'deck_out' | 'round_limit' | 'quest';

export interface ReplayData {
  readonly version: typeof REPLAY_FORMAT_VERSION;
  readonly gameId: string;
  readonly mode: ReplayMode;
  readonly date: string;
  readonly firstPlayer: ReplaySide;
  readonly pigPlayerName: string;
  readonly birdPlayerName: string;
  readonly winner: ReplaySide | 'draw' | null;
  readonly endReason: GameState['endReason'];
  readonly winCause?: ReplayWinCause;
  readonly totalRounds: number;
  readonly isV4Preview?: boolean;
  /** Frozen card definitions captured at match time so old replays remain accurate after balance/stat changes. */
  readonly cardDefs?: Readonly<Record<string, PublicCard>>;
  readonly steps: readonly ReplayStep[];
}

export interface ReplayRecorderMeta {
  readonly format: ReplayFormat;
  readonly vsBot: boolean;
  readonly isV4Preview?: boolean;
  readonly now?: number;
}

export interface ReplayRecorderState {
  version: typeof REPLAY_FORMAT_VERSION;
  gameId: string;
  mode: ReplayMode;
  date: string;
  firstPlayer: ReplaySide;
  pigPlayerName: string;
  birdPlayerName: string;
  winner: ReplaySide | 'draw' | null;
  endReason: GameState['endReason'];
  winCause?: ReplayWinCause;
  totalRounds: number;
  isV4Preview?: boolean;
  undoCheckpoint: number | null;
  steps: ReplayStep[];
}
