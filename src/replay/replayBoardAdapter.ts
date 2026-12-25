import type { PublicCard, Side } from '../game/cards';
import type { ActiveEffect, HandCardView, PlayerView, SigilView, UnitView } from '../game/engine';
import type { DisplayBoardState } from '../components/BoardView';
import type { InspectCardItem } from '../utils/cardGlossary';
import type {
  ReplayData,
  ReplayHandCardSnapshot,
  ReplaySide,
  ReplaySideSnapshot,
  ReplaySigilSnapshot,
  ReplayStep,
  ReplayUnitSnapshot,
} from './replayTypes';

export function fromReplaySide(side: ReplaySide): Side {
  return side === 'pigs' ? 'P' : 'B';
}

function parseModifierEffect(raw: string): ActiveEffect {
  const sep = raw.indexOf(': ');
  if (sep > 0) {
    return { source: raw.slice(0, sep), text: raw.slice(sep + 2) };
  }
  return { source: 'Effect', text: raw };
}

export function replayUnitToUnitView(
  u: ReplayUnitSnapshot | null,
  cards: Record<string, PublicCard>
): UnitView | null {
  if (!u) return null;
  const traitSet = new Set(u.traits);
  const def = cards[u.copiedKey || u.key];
  return {
    uid: u.uid,
    key: u.key,
    atk: u.atk,
    baseAtk: u.baseAtk,
    ...(u.hasAtk != null ? { hasAtk: u.hasAtk } : {}),
    hp: u.hp,
    baseHp: u.baseHp,
    shielded: traitSet.has('shielded'),
    pierce: traitSet.has('piercing'),
    guard: traitSet.has('guard'),
    repel: traitSet.has('repel'),
    repelActive: traitSet.has('repel'),
    bubble: traitSet.has('bubble'),
    lifesteal: traitSet.has('lifesteal'),
    ...(traitSet.has('ward') ? { ward: def?.ward ?? null } : {}),
    ...(u.wardLabel ? { wardLabel: u.wardLabel } : {}),
    stunned: u.stunned,
    token: u.token,
    ...(u.madeBy ? { madeBy: u.madeBy } : {}),
    ...(u.copiedKey ? { copiedKey: u.copiedKey } : {}),
    effects: u.modifiers.map(parseModifierEffect),
  };
}

export function replaySigilToSigilView(s: ReplaySigilSnapshot | null): SigilView | null {
  if (!s) return null;
  return {
    key: s.key,
    cd: s.cd,
    sigilType: s.sigilType,
    ...(s.progress != null ? { progress: s.progress } : {}),
    canUseNow: false,
  };
}

export interface ReplayBoardViewModel {
  step: ReplayStep;
  stepIndex: number;
  perspectiveSide: Side;
  oppSide: Side;
  bottomSideSnap: ReplaySideSnapshot;
  topSideSnap: ReplaySideSnapshot;
  view: PlayerView;
  displayBoard: DisplayBoardState;
  discardCounts: { me: number; opp: number };
}

export function buildReplayBoardView(
  replay: ReplayData,
  stepIndex: number,
  perspectiveSide: Side,
  cards: Record<string, PublicCard>
): ReplayBoardViewModel {
  const maxIdx = Math.max(0, replay.steps.length - 1);
  const clampedIdx = Math.max(0, Math.min(maxIdx, Math.floor(stepIndex)));
  const step = replay.steps[clampedIdx];
  const snap = step.snapshot;
  const oppSide: Side = perspectiveSide === 'B' ? 'P' : 'B';

  const bottomSideSnap = perspectiveSide === 'P' ? snap.pigs : snap.birds;
  const topSideSnap = perspectiveSide === 'P' ? snap.birds : snap.pigs;

  const meLanes = bottomSideSnap.lanes.map((u) => replayUnitToUnitView(u, cards));
  const oppLanes = topSideSnap.lanes.map((u) => replayUnitToUnitView(u, cards));
  const meSigils = bottomSideSnap.sigils.map(replaySigilToSigilView);
  const oppSigils = topSideSnap.sigils.map(replaySigilToSigilView);

  const meHand: HandCardView[] = bottomSideSnap.hand.map((c) => ({
    uid: c.uid,
    key: c.key,
    cost: c.cost,
    ok: false,
    lanes: null,
    sigilSlots: null,
    targets: null,
    castAnywhere: false,
  }));

  const passed: Record<Side, boolean> = {
    B: snap.birds.passed,
    P: snap.pigs.passed,
  };

  const view: PlayerView = {
    gameId: replay.gameId,
    side: perspectiveSide,
    maxHand: 10,
    phase: snap.enginePhase,
    round: snap.round,
    turn: snap.activeTurn ? fromReplaySide(snap.activeTurn) : null,
    first: fromReplaySide(snap.firstPlayer),
    passed,
    winner: null,
    endReason: null,
    strikes: { me: 0, opp: 0, max: 3 },
    timer: null,
    eggs: bottomSideSnap.coins,
    maxEggs: bottomSideSnap.maxCoins,
    mull: null,
    reactOk: null,
    reactStarted: snap.enginePhase === 'react',
    musicSeed: 0,
    reactCount: 0,
    me: {
      name: bottomSideSnap.name,
      hp: bottomSideSnap.hp,
      deck: bottomSideSnap.deckCount,
      discard: [],
      sigils: meSigils,
      lanes: meLanes,
      hand: meHand,
    },
    opp: {
      name: topSideSnap.name,
      hp: topSideSnap.hp,
      deck: topSideSnap.deckCount,
      handCount: topSideSnap.hand.length,
      discard: [],
      sigils: oppSigils,
      lanes: oppLanes,
      eggs: topSideSnap.coins,
    },
    pending: null,
    log: [],
  };

  const displayBoard: DisplayBoardState = {
    me: {
      lanes: meLanes,
      sigils: meSigils,
      hp: bottomSideSnap.hp,
      discard: [],
    },
    opp: {
      lanes: oppLanes,
      sigils: oppSigils,
      hp: topSideSnap.hp,
      discard: [],
    },
  };

  return {
    step,
    stepIndex: clampedIdx,
    perspectiveSide,
    oppSide,
    bottomSideSnap,
    topSideSnap,
    view,
    displayBoard,
    discardCounts: {
      me: bottomSideSnap.discardCount,
      opp: topSideSnap.discardCount,
    },
  };
}

export function buildReplayHandInspectSequence(
  hand: readonly ReplayHandCardSnapshot[],
  cards: Record<string, PublicCard>,
  startIndex: number,
  playerName: string
): { items: InspectCardItem[]; startIndex: number } {
  const items: InspectCardItem[] = [];
  let mappedStart = 0;

  hand.forEach((h, i) => {
    const def = cards[h.key];
    if (!def) return;
    if (i === startIndex) mappedStart = items.length;
    const effects: ActiveEffect[] = [];
    if (h.cost !== def.cost) {
      const diff = h.cost - def.cost;
      const singular = def.side === 'B' ? 'egg' : 'snout';
      const plural = def.side === 'B' ? 'eggs' : 'snouts';
      const diffRes = Math.abs(diff) === 1 ? singular : plural;
      const baseRes = def.cost === 1 ? singular : plural;
      effects.push({
        source: 'Cost modifier',
        text: `${diff > 0 ? `+${diff}` : `${diff}`} ${diffRes} (base cost: ${def.cost} ${baseRes})`,
      });
    }
    items.push({
      id: `replay-hand:${h.uid}`,
      key: h.key,
      cost: h.cost,
      effects: effects.length > 0 ? effects : undefined,
      contextLabel: `${playerName}'s Hand · ${i + 1}/${hand.length}`,
    });
  });

  return {
    items,
    startIndex: Math.max(0, Math.min(Math.max(0, items.length - 1), mappedStart)),
  };
}
