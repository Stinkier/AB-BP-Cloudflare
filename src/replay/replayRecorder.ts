import { CARDS, type PublicCard, type Side, type TraitKind } from '../game/cards';
import { getActivePublicCards } from '../data/v4PreviewOverrides';
import {
  act,
  tick,
  view,
  withEngineTrace,
  type ActionInput,
  type EngineTraceBaseHeal,
  type EngineTraceBaseHit,
  type EngineTraceEvent,
  type EngineTraceStatDelta,
  type EngineTraceUnitEnterInfo,
  type EngineTraceUnitSnap,
  type GameEvent,
  type GameState,
  type UnitView,
} from '../game/engine';
import {
  REPLAY_FORMAT_VERSION,
  type ReplayDamageEntry,
  type ReplayData,
  type ReplayFormat,
  type ReplayHandCardSnapshot,
  type ReplayMode,
  type ReplayPhase,
  type ReplayRecorderMeta,
  type ReplayRecorderState,
  type ReplaySide,
  type ReplaySideSnapshot,
  type ReplaySigilSnapshot,
  type ReplaySnapshot,
  type ReplayStep,
  type ReplayUnitSnapshot,
  type ReplayWinCause,
} from './replayTypes';

export function toReplaySide(side: Side): ReplaySide {
  return side === 'P' ? 'pigs' : 'birds';
}

export function toReplayWinner(winner: GameState['winner']): ReplaySide | 'draw' | null {
  if (winner === 'P') return 'pigs';
  if (winner === 'B') return 'birds';
  if (winner === 'draw') return 'draw';
  return null;
}

export function formatReplayMode(format: ReplayFormat, vsBot: boolean): ReplayMode {
  const opp = vsBot ? 'Bot' : 'PvP';
  if (format === 'singleton') return `Singleton (${opp})`;
  if (format === 'draft') return `Draft (${opp})`;
  return `Standard (${opp})`;
}

function cardName(key: string): string {
  return CARDS[key]?.name || key;
}

function baseWord(side: Side): string {
  return side === 'P' ? 'Castle' : 'Nest';
}

function phaseForState(S: GameState): ReplayPhase {
  if (S.winner || S.phase === 'over') return 'game_end';
  if (S.phase === 'mulligan') return 'mulligan';
  if (S.phase === 'combat') return 'combat';
  return 'action';
}

function extractUnitTraits(u: UnitView): TraitKind[] {
  const traits: TraitKind[] = [];
  if (u.shielded) traits.push('shielded');
  if (u.pierce) traits.push('piercing');
  if (u.guard) traits.push('guard');
  if (u.repel) traits.push('repel');
  if (u.bubble) traits.push('bubble');
  if (u.lifesteal) traits.push('lifesteal');
  if (u.ward) traits.push('ward');
  return traits;
}

function cloneUnitSnapshot(
  u: UnitView | null,
  activeCards: Record<string, PublicCard>
): ReplayUnitSnapshot | null {
  if (!u) return null;
  const k = u.copiedKey || u.key;
  return {
    uid: u.uid,
    key: u.key,
    name: activeCards[k]?.name || cardName(k),
    atk: u.atk,
    baseAtk: u.baseAtk,
    ...(u.hasAtk != null ? { hasAtk: u.hasAtk } : {}),
    hp: u.hp,
    baseHp: u.baseHp,
    traits: extractUnitTraits(u),
    ...(u.wardLabel ? { wardLabel: u.wardLabel } : {}),
    stunned: u.stunned,
    token: u.token,
    ...(u.madeBy ? { madeBy: u.madeBy } : {}),
    ...(u.copiedKey ? { copiedKey: u.copiedKey } : {}),
    modifiers: (u.effects || []).map((ef) => (ef.source ? `${ef.source}: ${ef.text}` : ef.text)),
  };
}

function buildSideSnapshot(S: GameState, side: Side): ReplaySideSnapshot {
  const pv = view(S, side);
  const ps = S.players[side];
  const activeCards = getActivePublicCards(Boolean(S.isV4Preview));
  const hand: ReplayHandCardSnapshot[] = pv.me.hand.map((c) => ({
    uid: c.uid,
    key: c.key,
    name: activeCards[c.key]?.name || cardName(c.key),
    cost: c.cost,
  }));
  const lanes: (ReplayUnitSnapshot | null)[] = pv.me.lanes.map((u) => cloneUnitSnapshot(u, activeCards));
  const sigils: (ReplaySigilSnapshot | null)[] = pv.me.sigils.map((s, idx) => {
    if (!s) return null;
    const rawSigil = ps.sigils[idx];
    return {
      uid: rawSigil?.uid ?? idx + 1,
      key: s.key,
      name: activeCards[s.key]?.name || cardName(s.key),
      sigilType: s.sigilType,
      cd: s.cd,
      ...(s.progress != null ? { progress: s.progress } : {}),
    };
  });
  return {
    name: ps.name,
    hp: ps.hp,
    coins: S.eggs[side],
    maxCoins: S.maxEggs[side],
    hand,
    deckCount: ps.deck.length,
    discardCount: ps.discard.length,
    lanes,
    sigils,
    passed: !!S.passed[side],
  };
}

export function captureReplaySnapshot(S: GameState): ReplaySnapshot {
  const activeRaw = S.pending?.side ?? S.turn;
  return {
    round: S.round,
    enginePhase: S.phase,
    firstPlayer: toReplaySide(S.first),
    activeTurn: activeRaw ? toReplaySide(activeRaw) : null,
    pigs: buildSideSnapshot(S, 'P'),
    birds: buildSideSnapshot(S, 'B'),
  };
}

function findUnitInState(S: GameState, uid: number): { side: Side; lane: number; key: string } | null {
  for (const side of ['B', 'P'] as Side[]) {
    for (let i = 0; i < S.players[side].lanes.length; i++) {
      const u = S.players[side].lanes[i];
      if (u && u.uid === uid) return { side, lane: i + 1, key: u.copiedKey || u.key };
    }
  }
  return null;
}

function getLiveUnitStats(S: GameState, uid: number): { atk: number; hp: number } | null {
  for (const side of ['B', 'P'] as Side[]) {
    const pv = view(S, side);
    for (const u of pv.me.lanes) {
      if (u && u.uid === uid) return { atk: u.atk, hp: u.hp };
    }
  }
  return null;
}

function formatTargetChoice(S: GameState, target: string): string {
  const parts = target.split(':');
  if (parts[0] === 'b') {
    const s = parts[1] as Side;
    return baseWord(s);
  }
  if (parts[0] === 'u') {
    const s = parts[1] as Side;
    const lane = Number(parts[2]);
    const u = S.players[s]?.lanes[lane - 1];
    return u ? `${cardName(u.copiedKey || u.key)} (L${lane})` : `${s === 'P' ? 'Pig' : 'Bird'} L${lane}`;
  }
  return target;
}

function formatSignedDelta(atkDelta: number, hpDelta: number): string {
  if (atkDelta !== 0 && hpDelta !== 0) {
    const a = `${atkDelta > 0 ? '+' : ''}${atkDelta}⬟`;
    const h = `${hpDelta > 0 ? '+' : ''}${hpDelta}❤`;
    return `${a}|${h}`;
  }
  if (atkDelta !== 0) return `${atkDelta > 0 ? '+' : ''}${atkDelta}⬟`;
  if (hpDelta !== 0) return `${hpDelta > 0 ? '+' : ''}${hpDelta}❤`;
  return '';
}

function formatStatDeltaEntry(sd: EngineTraceStatDelta, includeLane: boolean): string {
  const name = cardName(sd.key);
  const laneTag = includeLane && sd.lane ? ` (L${sd.lane})` : '';
  const after = `${sd.atkAfter}⬟|${sd.hpAfter}❤`;

  if (sd.swapStats) {
    return `${name}${laneTag} Swapped Atk|Hp → ${after}`;
  }
  if (sd.clearHp) {
    return `${name}${laneTag} Cleared Hp → ${after}`;
  }

  const descParts: string[] = [];
  if (sd.isSet) {
    descParts.push('Set');
  } else {
    const statPart = formatSignedDelta(sd.atkDelta, sd.hpDelta);
    if (statPart) descParts.push(statPart);
  }
  if (sd.traitsAdded?.length) {
    for (const tr of sd.traitsAdded) descParts.push(`+${tr}`);
  }
  if (sd.traitsRemoved?.length) {
    for (const tr of sd.traitsRemoved) descParts.push(`-${tr}`);
  }

  const changeStr = descParts.length ? descParts.join(', ') : 'Updated';
  const tempSuffix = sd.temporary ? ' (this round)' : '';
  return `${name}${laneTag} ${changeStr}${tempSuffix} → ${after}`;
}

function formatBaseHitEntry(bh: EngineTraceBaseHit): string {
  const bWord = baseWord(bh.side);
  if (bh.amount === 0) {
    if (bh.shielded) return `${bWord} -0❤ (Shielded) → ${bh.hpAfter}❤`;
    return `${bWord} -0❤ (blocked) → ${bh.hpAfter}❤`;
  }
  const pierceTag = bh.piercing ? ' (Piercing)' : '';
  return `${bWord} -${bh.amount}❤${pierceTag} → ${bh.hpAfter}❤`;
}

function formatBaseHealEntry(h: EngineTraceBaseHeal): string {
  return `${baseWord(h.side)} +${h.amount}❤ → ${h.hpAfter}❤`;
}

function formatUnitHitOutcome(
  S: GameState,
  uid: number,
  evEvents: EngineTraceEvent[] extends never ? never : readonly {
    k: string;
    uid?: number;
    amount?: number;
    shielded?: boolean;
    bubblePop?: boolean;
  }[],
  prevUnits: Record<number, EngineTraceUnitSnap>,
  includeLane: boolean
): string {
  const prevU = prevUnits[uid];
  const live = getLiveUnitStats(S, uid);
  const name = prevU?.name || (findUnitInState(S, uid)?.key ? cardName(findUnitInState(S, uid)!.key) : 'Unit');
  const laneTag = includeLane && prevU?.lane ? ` (L${prevU.lane})` : '';
  const unitHits = evEvents.filter((e) => e.k === 'hit' && e.uid === uid);
  const totalDmg = unitHits.reduce((sum, h) => sum + (h.amount ?? 0), 0);
  const poppedBubble =
    unitHits.some((h) => h.bubblePop) || evEvents.some((e) => e.k === 'bubblePop' && e.uid === uid);
  const hadShield = unitHits.some((h) => h.shielded);
  const afterStats = live ? `${live.atk}⬟|${live.hp}❤` : `${prevU?.atk ?? 0}⬟|0❤ 💀`;

  if (poppedBubble && totalDmg === 0) {
    return `${name}${laneTag} Bubble popped (0❤) → ${afterStats}`;
  }
  if (unitHits.length > 0 && totalDmg === 0) {
    if (hadShield) return `${name}${laneTag} -0❤ (Shielded) → ${afterStats}`;
    return `${name}${laneTag} -0❤ (blocked) → ${afterStats}`;
  }
  if (totalDmg > 0) {
    return `${name}${laneTag} -${totalDmg}❤ → ${afterStats}`;
  }
  if (poppedBubble) {
    return `${name}${laneTag} Bubble popped (0❤) → ${afterStats}`;
  }
  return `${name}${laneTag} → ${afterStats}`;
}

function formatCombatLaneLine(
  S: GameState,
  ev: Extract<EngineTraceEvent, { kind: 'combat_lane' }>
): string {
  const L = ev.lane;
  const order: Side[] = S.first === 'P' ? ['P', 'B'] : ['B', 'P'];
  const unitSnapBySideLane = (side: Side, lane: number): EngineTraceUnitSnap | undefined =>
    Object.values(ev.prevUnits).find((u) => u.side === side && u.lane === lane);

  // Detect Guardian intercept moves into lane L
  const interceptMoves = ev.events.filter((e) => e.k === 'unitMove' && e.lane === L);

  // Build ordered attacker names
  const attackSides = new Set<Side>();
  for (const e of ev.events) {
    if (e.k === 'attack' && e.side) attackSides.add(e.side);
  }
  const attackerNames: string[] = [];
  for (const s of order) {
    if (!attackSides.has(s)) continue;
    const movedIn = interceptMoves.find((m) => m.side === s);
    if (movedIn?.key) {
      attackerNames.push(cardName(movedIn.key));
      continue;
    }
    const prevU = unitSnapBySideLane(s, L);
    if (prevU) {
      attackerNames.push(prevU.name);
      continue;
    }
    const curU = S.players[s].lanes[L - 1];
    if (curU) attackerNames.push(cardName(curU.copiedKey || curU.key));
  }

  const headerParts: string[] = [];
  for (const mv of interceptMoves) {
    if (mv.key) {
      const fromLane = mv.fromLane ?? (mv.uid != null ? ev.prevUnits[mv.uid]?.lane : undefined);
      headerParts.push(fromLane != null ? `${cardName(mv.key)} L${fromLane} → L${L}` : `${cardName(mv.key)} → L${L}`);
    }
  }
  if (attackerNames.length > 0) {
    headerParts.push(`${attackerNames.join(' & ')} ⚔`);
  }

  // Unit outcomes: collect all hit / bubblePop / destroy / recall / statDelta units in deterministic order
  const affectedUids: number[] = [];
  const addUid = (uid: number | undefined) => {
    if (uid != null && !affectedUids.includes(uid)) affectedUids.push(uid);
  };
  for (const e of ev.events) {
    if (e.k === 'hit' || e.k === 'bubblePop' || e.k === 'recall') {
      addUid(e.uid);
    }
  }
  for (const sd of ev.statDeltas ?? []) {
    addUid(sd.uid);
  }
  for (const e of ev.events) {
    if (e.k === 'destroy' && e.side && e.lane) {
      const prevU = unitSnapBySideLane(e.side, e.lane);
      if (prevU) addUid(prevU.uid);
    }
  }

  affectedUids.sort((a, b) => {
    const ua = ev.prevUnits[a];
    const ub = ev.prevUnits[b];
    if (!ua || !ub) return 0;
    if (ua.side !== ub.side) return ua.side === order[0] ? -1 : 1;
    return ua.lane - ub.lane;
  });

  const outcomes: string[] = [];

  for (const uid of affectedUids) {
    const prevU = ev.prevUnits[uid];
    const name = prevU?.name || (findUnitInState(S, uid)?.key ? cardName(findUnitInState(S, uid)!.key) : 'Unit');
    const recallEv = ev.events.find((e) => e.k === 'recall' && e.uid === uid);
    if (recallEv) {
      outcomes.push(`${name} ↩ ${recallEv.vanished ? 'Deck' : 'Hand'}`);
      continue;
    }
    const hadHitOrBubble = ev.events.some((e) => (e.k === 'hit' || e.k === 'bubblePop') && e.uid === uid);
    if (hadHitOrBubble || !getLiveUnitStats(S, uid)) {
      outcomes.push(formatUnitHitOutcome(S, uid, ev.events, ev.prevUnits, false));
      continue;
    }
    const sd = ev.statDeltas?.find((s) => s.uid === uid);
    if (sd) {
      outcomes.push(formatStatDeltaEntry(sd, false));
    }
  }

  // Base HP hits (using exact pre-clamp trace data when available)
  if (ev.baseHits && ev.baseHits.length > 0) {
    for (const bh of ev.baseHits) {
      outcomes.push(formatBaseHitEntry(bh));
    }
  } else {
    for (const bSide of [order[1], order[0]] as Side[]) {
      const prevHp = ev.prevBaseHp[bSide];
      const nextHp = S.players[bSide].hp;
      const baseHitsForSide = ev.events.filter((e) => e.k === 'basehit' && e.side === bSide);
      if (nextHp !== prevHp) {
        const summedDmg = baseHitsForSide.reduce((s, e) => s + (e.amount ?? 0), 0) || prevHp - nextHp;
        const anyPiercing = baseHitsForSide.some((e) => e.piercing);
        outcomes.push(`${baseWord(bSide)} -${summedDmg}❤${anyPiercing ? ' (Piercing)' : ''} → ${nextHp}❤`);
      } else if (baseHitsForSide.some((e) => (e.amount ?? 0) === 0)) {
        const anyShielded = baseHitsForSide.some((e) => e.shielded);
        if (affectedUids.length === 0 || anyShielded) {
          outcomes.push(`${baseWord(bSide)} -0❤ (${anyShielded ? 'Shielded' : 'blocked'}) → ${nextHp}❤`);
        }
      }
    }
  }

  // Base heals (e.g., Lifesteal during combat)
  for (const h of ev.baseHeals ?? []) {
    outcomes.push(formatBaseHealEntry(h));
  }

  const header = `L${L}: ${headerParts.join(', ')}`;
  if (outcomes.length === 0) return header;
  if (outcomes.length === 1) return `${header}, ${outcomes[0]}`;
  return `${header}\n${outcomes.map((o) => `    ${o}`).join('\n')}`;
}

function formatTokenLabel(name: string): string {
  return /\btoken$/i.test(name) ? name : `${name} token`;
}

function formatUnitEnterOutcome(ue: EngineTraceUnitEnterInfo): string {
  const name = cardName(ue.key);
  if (ue.token || ue.summonOrigin === 'token') {
    return `+${formatTokenLabel(name)} → L${ue.lane}`;
  }
  switch (ue.summonOrigin) {
    case 'discard':
      return `Summoned ${name} → L${ue.lane} (from Discard)`;
    case 'hand':
      return `Summoned ${name} → L${ue.lane} (from Hand)`;
    case 'copy':
      return `Summoned ${name} → L${ue.lane} (Copy)`;
    case 'revive':
      return `Revived ${name} → L${ue.lane}`;
    case 'put':
      return `Put ${name} → L${ue.lane}`;
    default:
      return `Summoned ${name} → L${ue.lane}`;
  }
}

function formatEffectSourceLabel(
  S: GameState,
  ev: Extract<EngineTraceEvent, { kind: 'effect' }>
): string {
  const rawSrc =
    ev.src ||
    (ev.srcCardKey ? cardName(ev.srcCardKey) : '') ||
    (ev.side ? S.players[ev.side].name : 'Effect');
  const hookPrefix =
    ev.traceHook === 'rally' && !rawSrc.startsWith('Rally')
      ? 'Rally · '
      : ev.traceHook === 'finale' && !rawSrc.startsWith('Finale')
        ? 'Finale · '
        : ev.traceHook === 'beforeCombat'
          ? 'Before combat · '
          : '';
  const laneTag = ev.srcLane != null ? ` (L${ev.srcLane})` : '';
  return `${hookPrefix}${rawSrc}${laneTag}`;
}

function formatEffectLine(
  S: GameState,
  ev: Extract<EngineTraceEvent, { kind: 'effect' }>
): string | null {
  const srcLabel = formatEffectSourceLabel(S, ev);

  if (ev.taskType === 'bonusAttack') {
    const outcomes: string[] = [];
    const hitUids: number[] = [];
    for (const e of ev.events) {
      if (e.k === 'hit' && e.uid != null && !hitUids.includes(e.uid)) {
        hitUids.push(e.uid);
      }
    }
    for (const uid of hitUids) {
      outcomes.push(formatUnitHitOutcome(S, uid, ev.events, ev.prevUnits, true));
    }
    if (ev.baseHits && ev.baseHits.length > 0) {
      for (const bh of ev.baseHits) outcomes.push(formatBaseHitEntry(bh));
    } else {
      for (const bSide of ['B', 'P'] as Side[]) {
        if (S.players[bSide].hp !== ev.prevBaseHp[bSide]) {
          const drop = ev.prevBaseHp[bSide] - S.players[bSide].hp;
          outcomes.push(`${baseWord(bSide)} -${drop}❤ → ${S.players[bSide].hp}❤`);
        }
      }
    }
    for (const h of ev.baseHeals ?? []) {
      outcomes.push(formatBaseHealEntry(h));
    }
    return `⚡ ${srcLabel} ⚔${outcomes.length ? `, ${outcomes.join(', ')}` : ''}`;
  }

  // Round-end countdown Sigil ticks & expirations
  if (ev.taskType === 'roundEnd') {
    const sigilParts: string[] = [];
    for (const tk of ev.sigilTicks ?? []) {
      if (tk.cd > 0) {
        sigilParts.push(`${cardName(tk.key)} (${tk.prevCd}⏳ → ${tk.cd}⏳)`);
      }
    }
    for (const sd of ev.sigilDestroys ?? []) {
      sigilParts.push(`${cardName(sd.key)} ${sd.expired ? 'expired' : '💀'}`);
    }

    const extraParts: string[] = [];
    for (const e of ev.events) {
      if (e.k === 'unitMove' && e.key && e.lane) {
        const fromL = e.fromLane ?? (e.uid != null ? ev.prevUnits[e.uid]?.lane : undefined);
        extraParts.push(fromL != null ? `${cardName(e.key)} L${fromL} → L${e.lane}` : `${cardName(e.key)} → L${e.lane}`);
      } else if (e.k === 'recall' && e.key) {
        const laneTag = e.lane ? ` (L${e.lane})` : '';
        extraParts.push(`${cardName(e.key)}${laneTag} ↩ ${e.vanished ? 'Deck' : 'Hand'}`);
      } else if (e.k === 'discard' && e.key && e.side) {
        extraParts.push(`${S.players[e.side].name} discarded ${cardName(e.key)}`);
      }
    }

    if (sigilParts.length > 0 && extraParts.length === 0) {
      return `⏰ ${sigilParts.join(', ')}`;
    }
    const combined = [
      ...(sigilParts.length ? [`⏰ ${sigilParts.join(', ')}`] : []),
      ...extraParts,
    ];
    if (combined.length > 0) return combined.join(' · ');
    return null;
  }

  const parts: string[] = [];
  const seenHitUids = new Set<number>();
  const enteredUids = new Set<number>();

  if (ev.unitEnters && ev.unitEnters.length > 0) {
    for (const ue of ev.unitEnters) {
      enteredUids.add(ue.uid);
      parts.push(formatUnitEnterOutcome(ue));
    }
  } else {
    for (const e of ev.events) {
      if (e.k === 'unitEnter' && e.key && e.lane) {
        if (e.uid != null) enteredUids.add(e.uid);
        parts.push(
          e.token
            ? `+${formatTokenLabel(cardName(e.key))} → L${e.lane}`
            : `Summoned ${cardName(e.key)} → L${e.lane}`
        );
      }
    }
  }

  for (const e of ev.events) {
    if (e.k === 'unitMove' && e.key && e.lane) {
      const fromLane = e.fromLane ?? (e.uid != null ? ev.prevUnits[e.uid]?.lane : undefined);
      parts.push(fromLane != null ? `${cardName(e.key)} L${fromLane} → L${e.lane}` : `${cardName(e.key)} → L${e.lane}`);
    } else if (e.k === 'recall' && e.key) {
      const laneTag = e.lane ? ` (L${e.lane})` : '';
      parts.push(`${cardName(e.key)}${laneTag} ↩ ${e.vanished ? 'Deck' : 'Hand'}`);
    } else if (e.k === 'sigilEnter' && e.key) {
      parts.push(`${cardName(e.key)} ✨`);
    } else if (e.k === 'questProgress' && e.key) {
      if (e.completed) parts.push(`${cardName(e.key)} ✨ (Complete)`);
      else parts.push(`${cardName(e.key)} (${e.progress}/${e.goal})`);
    } else if (e.k === 'stun' && e.key && e.lane) {
      parts.push(`${cardName(e.key)} (L${e.lane}) Stunned`);
    } else if (e.k === 'hit' && e.uid != null) {
      if (!seenHitUids.has(e.uid)) {
        seenHitUids.add(e.uid);
        parts.push(formatUnitHitOutcome(S, e.uid, ev.events, ev.prevUnits, true));
      }
    } else if (e.k === 'bubblePop' && e.uid != null) {
      if (!seenHitUids.has(e.uid)) {
        seenHitUids.add(e.uid);
        parts.push(formatUnitHitOutcome(S, e.uid, ev.events, ev.prevUnits, true));
      }
    } else if (e.k === 'destroy' && e.key && e.lane) {
      const prevU = e.side ? Object.values(ev.prevUnits).find((u) => u.side === e.side && u.lane === e.lane) : undefined;
      if (!prevU || !seenHitUids.has(prevU.uid)) {
        parts.push(`${cardName(e.key)} (L${e.lane}) 💀`);
      }
    } else if (e.k === 'discard' && e.key && e.side) {
      parts.push(`${S.players[e.side].name} discarded ${cardName(e.key)}`);
    }
  }

  // Sigil destructions (uses ev.sigilDestroys if present, else fallback to events)
  if (ev.sigilDestroys && ev.sigilDestroys.length > 0) {
    for (const sd of ev.sigilDestroys) {
      parts.push(`${cardName(sd.key)} ${sd.expired ? 'expired' : '💀'}`);
    }
  } else {
    for (const e of ev.events) {
      if (e.k === 'sigilDestroy' && e.key) {
        parts.push(`${cardName(e.key)} 💀`);
      }
    }
  }

  // Explicit stat & trait deltas only (passive aura recalculations are intentionally omitted)
  for (const sd of ev.statDeltas ?? []) {
    if (seenHitUids.has(sd.uid)) continue;
    parts.push(formatStatDeltaEntry(sd, true));
  }

  // Base hits (exact pre-clamp)
  if (ev.baseHits && ev.baseHits.length > 0) {
    for (const bh of ev.baseHits) {
      parts.push(formatBaseHitEntry(bh));
    }
  } else {
    for (const bSide of ['B', 'P'] as Side[]) {
      if (S.players[bSide].hp !== ev.prevBaseHp[bSide]) {
        const delta = ev.prevBaseHp[bSide] - S.players[bSide].hp;
        if (delta > 0) {
          parts.push(`${baseWord(bSide)} -${delta}❤ → ${S.players[bSide].hp}❤`);
        }
      }
    }
  }

  // Base heals (exact pre-clamp)
  if (ev.baseHeals && ev.baseHeals.length > 0) {
    for (const bh of ev.baseHeals) {
      parts.push(formatBaseHealEntry(bh));
    }
  } else {
    for (const bSide of ['B', 'P'] as Side[]) {
      if (S.players[bSide].hp > ev.prevBaseHp[bSide]) {
        const gain = S.players[bSide].hp - ev.prevBaseHp[bSide];
        parts.push(`${baseWord(bSide)} +${gain}❤ → ${S.players[bSide].hp}❤`);
      }
    }
  }

  for (const s of ['B', 'P'] as Side[]) {
    const delta = ev.eggDelta[s];
    if (delta !== 0) {
      const unitWord = s === 'B' ? (Math.abs(delta) === 1 ? 'egg' : 'eggs') : Math.abs(delta) === 1 ? 'snout' : 'snouts';
      parts.push(`${delta > 0 ? '+' : ''}${delta} ${unitWord}`);
    }
  }

  if (parts.length === 0) return null;
  return `⚡ ${srcLabel} → ${parts.join(', ')}`;
}

export function createReplayRecorder(
  initialState: GameState,
  meta: ReplayRecorderMeta
): ReplayRecorderState {
  const firstPlayer = toReplaySide(initialState.first);
  const firstLine = firstPlayer === 'pigs' ? 'Pigs go first' : 'Birds go first';
  const recorder: ReplayRecorderState = {
    version: REPLAY_FORMAT_VERSION,
    gameId: initialState.gameId,
    mode: formatReplayMode(meta.format, meta.vsBot),
    date: new Date(meta.now ?? initialState.ts ?? Date.now()).toISOString(),
    firstPlayer,
    pigPlayerName: initialState.players.P.name,
    birdPlayerName: initialState.players.B.name,
    winner: toReplayWinner(initialState.winner),
    endReason: initialState.endReason,
    totalRounds: initialState.round,
    isV4Preview: Boolean(meta.isV4Preview ?? initialState.isV4Preview),
    undoCheckpoint: null,
    steps: [],
  };
  recorder.steps.push({
    index: 0,
    round: 0,
    phase: 'mulligan',
    isRoundStart: false,
    logLine: firstLine,
    sfxCue: 'mulligan',
    actor: firstPlayer,
    snapshot: captureReplaySnapshot(initialState),
  });
  return recorder;
}

function pushStep(
  recorder: ReplayRecorderState,
  step: Omit<ReplayStep, 'index'>
): void {
  recorder.steps.push({
    ...step,
    index: recorder.steps.length,
  });
}

function reindexSteps(steps: ReplayStep[]): void {
  for (let i = 0; i < steps.length; i++) {
    if (steps[i].index !== i) {
      steps[i] = { ...steps[i], index: i };
    }
  }
}

interface PlayCardMeta {
  stepIdx: number;
  baseCost: number;
  paidCost: number;
}

const RECORDER_PLAY_META = new WeakMap<ReplayRecorderState, Map<number, PlayCardMeta>>();

function getPlayMetaMap(recorder: ReplayRecorderState): Map<number, PlayCardMeta> {
  let map = RECORDER_PLAY_META.get(recorder);
  if (!map) {
    map = new Map();
    RECORDER_PLAY_META.set(recorder, map);
  }
  return map;
}

interface TraceRecorderCtx {
  lastActionStepIdx: number | null;
  playMetaByUid: Map<number, PlayCardMeta>;
}

function insertCostAndBoostIntoPlayLine(
  line: string,
  oldCost: number,
  newCost: number,
  baseCost: number,
  extraResource: number
): string {
  const markerIdx =
    line.indexOf(' ↓ L') >= 0
      ? line.indexOf(' ↓ L')
      : line.indexOf(' ✨') >= 0
        ? line.indexOf(' ✨')
        : line.length;
  let prefix = line.slice(0, markerIdx);
  const suffix = line.slice(markerIdx);

  if (extraResource > 0) {
    const oldCostTag = ` (${oldCost}💰)`;
    if (prefix.endsWith(oldCostTag)) {
      prefix = prefix.slice(0, -oldCostTag.length);
    }
    if (newCost !== baseCost) {
      prefix += ` (${newCost}💰)`;
    }
  }
  if (!prefix.endsWith(' (Boosted)')) {
    prefix += ' (Boosted)';
  }
  return `${prefix}${suffix}`;
}

function extractStepDamages(
  events: readonly GameEvent[],
  baseHits?: readonly EngineTraceBaseHit[]
): ReplayDamageEntry[] | undefined {
  const unitMap = new Map<string, ReplayDamageEntry>();
  for (const e of events) {
    if (e.k === 'hit' && e.side && e.lane != null && (e.amount ?? 0) > 0) {
      const rSide = toReplaySide(e.side);
      const key = `${rSide}:${e.lane}`;
      const existing = unitMap.get(key);
      if (existing) {
        unitMap.set(key, { ...existing, amount: existing.amount + (e.amount ?? 0) });
      } else {
        unitMap.set(key, { side: rSide, lane: e.lane, amount: e.amount ?? 0 });
      }
    }
  }

  const baseMap = new Map<ReplaySide, number>();
  if (baseHits && baseHits.length > 0) {
    for (const bh of baseHits) {
      if (bh.amount > 0) {
        const rSide = toReplaySide(bh.side);
        baseMap.set(rSide, (baseMap.get(rSide) ?? 0) + bh.amount);
      }
    }
  } else {
    for (const e of events) {
      if (e.k === 'basehit' && e.side && (e.amount ?? 0) > 0) {
        const rSide = toReplaySide(e.side);
        baseMap.set(rSide, (baseMap.get(rSide) ?? 0) + (e.amount ?? 0));
      }
    }
  }

  const out: ReplayDamageEntry[] = [...unitMap.values()];
  for (const [rSide, amount] of baseMap.entries()) {
    if (amount > 0) {
      out.push({ side: rSide, isBase: true, amount });
    }
  }
  return out.length > 0 ? out : undefined;
}

function handleTraceEvent(
  recorder: ReplayRecorderState,
  S: GameState,
  ev: EngineTraceEvent,
  ctx: TraceRecorderCtx
): void {
  recorder.totalRounds = Math.max(recorder.totalRounds, S.round);

  switch (ev.kind) {
    case 'mulligan_swap': {
      const oldName = cardName(ev.oldKey);
      const newName = cardName(ev.newKey);
      const side = toReplaySide(ev.side);
      const playerName = S.players[ev.side].name;
      pushStep(recorder, {
        round: 0,
        phase: 'mulligan',
        isRoundStart: false,
        actor: side,
        mulliganSwap: {
          side,
          oldKey: ev.oldKey,
          oldName,
          newKey: ev.newKey,
          newName,
        },
        logLine: `${playerName} swapped ${oldName} for ${newName}`,
        sfxCue: 'mulligan',
        snapshot: captureReplaySnapshot(S),
      });
      ctx.lastActionStepIdx = null;
      return;
    }

    case 'round_start': {
      const firstSide = toReplaySide(ev.first);
      const firstLabel = firstSide === 'pigs' ? 'Pigs' : 'Birds';
      const snap = captureReplaySnapshot(S);
      pushStep(recorder, {
        round: ev.round,
        phase: 'round_start',
        isRoundStart: true,
        actor: firstSide,
        logLine: `Round ${ev.round} — ${firstLabel} go first`,
        sfxCue: 'round_start',
        snapshot: snap,
      });
      const rStartParts: string[] = [];
      for (const sd of ev.statDeltas ?? []) {
        rStartParts.push(formatStatDeltaEntry(sd, true));
      }
      for (const bh of ev.baseHeals ?? []) {
        rStartParts.push(formatBaseHealEntry(bh));
      }
      if (rStartParts.length > 0) {
        pushStep(recorder, {
          round: ev.round,
          phase: 'round_start',
          isRoundStart: false,
          actor: firstSide,
          logLine: `⚡ Round ${ev.round} start → ${rStartParts.join(', ')}`,
          sfxCue: 'effect',
          snapshot: snap,
        });
      }
      ctx.lastActionStepIdx = null;
      return;
    }

    case 'draw': {
      if (!ev.cardKeys.length) return;
      const playerName = S.players[ev.side].name;
      const names = ev.cardKeys.map(cardName).join(', ');
      const side = toReplaySide(ev.side);
      const logLine = ev.sor
        ? `${playerName} drew ${names}`
        : `⚡ ${ev.src ? `${ev.src} → ` : ''}${playerName} drew ${names}`;
      const prev = recorder.steps[recorder.steps.length - 1];
      if (
        ev.sor &&
        prev &&
        prev.round === S.round &&
        prev.phase === 'round_start' &&
        prev.sfxCue === 'card_draw' &&
        prev.actor !== side
      ) {
        recorder.steps[recorder.steps.length - 1] = {
          ...prev,
          logLine: `${prev.logLine}\n${logLine}`,
          snapshot: captureReplaySnapshot(S),
        };
        ctx.lastActionStepIdx = null;
        return;
      }
      pushStep(recorder, {
        round: S.round,
        phase: ev.sor ? 'round_start' : phaseForState(S),
        isRoundStart: false,
        actor: side,
        logLine,
        sfxCue: 'card_draw',
        snapshot: captureReplaySnapshot(S),
      });
      ctx.lastActionStepIdx = null;
      return;
    }

    case 'react_enter': {
      const playerName = S.players[ev.side].name;
      pushStep(recorder, {
        round: S.round,
        phase: 'action',
        isRoundStart: false,
        actor: toReplaySide(ev.side),
        logLine: `${playerName} ⚡ Enters React!`,
        sfxCue: 'effect',
        snapshot: captureReplaySnapshot(S),
      });
      ctx.lastActionStepIdx = null;
      return;
    }

    case 'play_card': {
      const playerName = S.players[ev.side].name;
      const name = cardName(ev.cardKey);
      const reactPrefix = ev.inReact ? '⚡REACT: ' : '';
      const activeCards = getActivePublicCards(Boolean(S.isV4Preview));
      const baseCost = ev.baseCost ?? activeCards[ev.cardKey]?.cost ?? CARDS[ev.cardKey]?.cost ?? 0;
      const paidCost = ev.paidCost ?? baseCost;
      const costTag = paidCost !== baseCost ? ` (${paidCost}💰)` : '';
      let actionPart: string;
      if (ev.cardType === 'unit' && ev.lane != null) {
        actionPart = `↓ L${ev.lane}`;
      } else if (ev.cardType === 'trick' && ev.target) {
        actionPart = `✨ → ${formatTargetChoice(S, ev.target)}`;
      } else {
        actionPart = '✨';
      }
      const logLine = `${reactPrefix}${playerName} ${name}${costTag} ${actionPart}`;
      const stepIdx = recorder.steps.length;
      pushStep(recorder, {
        round: S.round,
        phase: 'action',
        isRoundStart: false,
        actor: toReplaySide(ev.side),
        logLine,
        sfxCue: 'card_play',
        snapshot: captureReplaySnapshot(S),
      });
      if (ev.uid != null) {
        ctx.playMetaByUid.set(ev.uid, { stepIdx, baseCost, paidCost });
      }
      ctx.lastActionStepIdx = stepIdx;
      return;
    }

    case 'boost_card': {
      const meta = ctx.playMetaByUid.get(ev.uid);
      if (meta && meta.stepIdx < recorder.steps.length && recorder.steps[meta.stepIdx]) {
        const newCost = meta.paidCost + ev.extraResource;
        const updatedLine = insertCostAndBoostIntoPlayLine(
          recorder.steps[meta.stepIdx].logLine,
          meta.paidCost,
          newCost,
          meta.baseCost,
          ev.extraResource
        );
        recorder.steps[meta.stepIdx] = {
          ...recorder.steps[meta.stepIdx],
          logLine: updatedLine,
          snapshot: captureReplaySnapshot(S),
        };
        meta.paidCost = newCost;
      }
      return;
    }

    case 'use_sigil': {
      const playerName = S.players[ev.side].name;
      const name = cardName(ev.cardKey);
      const reactPrefix = ev.inReact ? '⚡REACT: ' : '';
      pushStep(recorder, {
        round: S.round,
        phase: 'action',
        isRoundStart: false,
        actor: toReplaySide(ev.side),
        logLine: `${reactPrefix}${playerName} ${name} ✨ (Use)`,
        sfxCue: 'card_play',
        snapshot: captureReplaySnapshot(S),
      });
      ctx.lastActionStepIdx = recorder.steps.length - 1;
      return;
    }

    case 'pass': {
      const playerName = S.players[ev.side].name;
      pushStep(recorder, {
        round: S.round,
        phase: 'action',
        isRoundStart: false,
        actor: toReplaySide(ev.side),
        logLine: `${playerName} PASS`,
        snapshot: captureReplaySnapshot(S),
      });
      ctx.lastActionStepIdx = recorder.steps.length - 1;
      return;
    }

    case 'fight': {
      const playerName = S.players[ev.side].name;
      pushStep(recorder, {
        round: S.round,
        phase: 'combat',
        isRoundStart: false,
        actor: toReplaySide(ev.side),
        logLine: `${playerName} FIGHT!`,
        sfxCue: 'combat',
        snapshot: captureReplaySnapshot(S),
      });
      ctx.lastActionStepIdx = null;
      return;
    }

    case 'combat_lane': {
      const logLine = formatCombatLaneLine(S, ev);
      const damages = extractStepDamages(ev.events, ev.baseHits);
      pushStep(recorder, {
        round: S.round,
        phase: 'combat',
        isRoundStart: false,
        logLine,
        sfxCue: 'combat',
        ...(damages ? { damages } : {}),
        snapshot: captureReplaySnapshot(S),
      });
      ctx.lastActionStepIdx = null;
      return;
    }

    case 'effect': {
      const logLine = formatEffectLine(S, ev);
      if (!logLine) return;
      const damages = extractStepDamages(ev.events, ev.baseHits);
      pushStep(recorder, {
        round: S.round,
        phase: phaseForState(S),
        isRoundStart: false,
        ...(ev.side ? { actor: toReplaySide(ev.side) } : {}),
        logLine,
        sfxCue: ev.taskType === 'bonusAttack' ? 'combat' : 'effect',
        ...(damages ? { damages } : {}),
        snapshot: captureReplaySnapshot(S),
      });
      ctx.lastActionStepIdx = null;
      return;
    }

    case 'after_action': {
      if (ctx.lastActionStepIdx != null && recorder.steps[ctx.lastActionStepIdx]) {
        recorder.steps[ctx.lastActionStepIdx] = {
          ...recorder.steps[ctx.lastActionStepIdx],
          snapshot: captureReplaySnapshot(S),
        };
      }
      ctx.lastActionStepIdx = null;
      return;
    }

    case 'game_end': {
      recorder.winner = toReplayWinner(ev.winner);
      recorder.endReason = ev.endReason;
      const winCause: ReplayWinCause =
        ev.winCause ??
        (ev.endReason === 'concede'
          ? 'concede'
          : ev.endReason === 'inactivity'
            ? 'inactivity'
            : ev.endReason === 'round_limit'
              ? 'round_limit'
              : 'base_hp');
      recorder.winCause = winCause;
      recorder.totalRounds = Math.max(recorder.totalRounds, S.round);

      let logLine: string;
      if (ev.winner === 'draw') {
        logLine =
          winCause === 'round_limit' || ev.endReason === 'round_limit'
            ? `Round ${S.round} limit reached — Draw!`
            : 'Draw!';
      } else {
        const winName = S.players[ev.winner].name;
        const loseSide: Side = ev.winner === 'B' ? 'P' : 'B';
        const loseName = S.players[loseSide].name;
        if (winCause === 'concede') {
          logLine = `Conceded — ${loseName} concedes · ${winName} wins!`;
        } else if (winCause === 'inactivity') {
          logLine = `Timed out — ${loseName} timed out · ${winName} wins!`;
        } else if (winCause === 'deck_out') {
          logLine = `Decked out — ${winName} wins!`;
        } else if (winCause === 'quest') {
          logLine = `Quest complete — ${winName} wins!`;
        } else {
          logLine = `${winName} wins!`;
        }
      }
      pushStep(recorder, {
        round: S.round,
        phase: 'game_end',
        isRoundStart: false,
        ...(ev.winner !== 'draw' ? { actor: toReplaySide(ev.winner) } : {}),
        logLine,
        sfxCue: 'win',
        snapshot: captureReplaySnapshot(S),
      });
      ctx.lastActionStepIdx = null;
      return;
    }
  }
}

export function recordTracedAct(
  recorder: ReplayRecorderState | null | undefined,
  S: GameState,
  side: Side,
  action: ActionInput,
  now = Date.now()
): { ok: true } | { ok: false; error: string } {
  if (!recorder) return act(S, side, action, now);

  const prevStepLen = recorder.steps.length;
  const prevUndoCheckpoint = recorder.undoCheckpoint;
  if (action.type !== 'cancelPlay' && !S.playUndo && (action.type === 'play' || action.type === 'useSigil')) {
    recorder.undoCheckpoint = prevStepLen;
  }

  const ctx: TraceRecorderCtx = { lastActionStepIdx: null, playMetaByUid: getPlayMetaMap(recorder) };
  const res = withEngineTrace(
    (curState, traceEv) => handleTraceEvent(recorder, curState, traceEv, ctx),
    () => act(S, side, action, now)
  );

  if (!res.ok) {
    recorder.steps.length = prevStepLen;
    recorder.undoCheckpoint = prevUndoCheckpoint;
    reindexSteps(recorder.steps);
    return res;
  }

  if (action.type === 'cancelPlay' && prevUndoCheckpoint != null) {
    recorder.steps.length = prevUndoCheckpoint;
    recorder.undoCheckpoint = null;
    reindexSteps(recorder.steps);
  } else if (!S.pending && !S.playUndo) {
    recorder.undoCheckpoint = null;
  }

  return res;
}

export function recordTracedTick(
  recorder: ReplayRecorderState | null | undefined,
  S: GameState,
  now = Date.now(),
  graceMs = 0
): boolean {
  if (!recorder) return tick(S, now, graceMs);

  const ctx: TraceRecorderCtx = { lastActionStepIdx: null, playMetaByUid: getPlayMetaMap(recorder) };
  return withEngineTrace(
    (curState, traceEv) => handleTraceEvent(recorder, curState, traceEv, ctx),
    () => tick(S, now, graceMs)
  );
}

export function syncReplayFinalOutcome(recorder: ReplayRecorderState, S: GameState): void {
  if (!S.winner) return;
  recorder.winner = toReplayWinner(S.winner);
  recorder.endReason = S.endReason;
  recorder.totalRounds = Math.max(recorder.totalRounds, S.round);
  if (recorder.steps.some((st) => st.phase === 'game_end')) return;
  const fallbackCause: ReplayWinCause =
    recorder.winCause ??
    (S.endReason === 'concede'
      ? 'concede'
      : S.endReason === 'inactivity'
        ? 'inactivity'
        : S.endReason === 'round_limit'
          ? 'round_limit'
          : 'base_hp');
  handleTraceEvent(
    recorder,
    S,
    { kind: 'game_end', winner: S.winner, endReason: S.endReason, winCause: fallbackCause },
    { lastActionStepIdx: null, playMetaByUid: new Map() }
  );
}

function deepFreeze<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    const val = (obj as Record<string, unknown>)[key];
    if (val !== null && typeof val === 'object' && !Object.isFrozen(val)) {
      deepFreeze(val);
    }
  }
  return obj;
}

function collectFrozenCardDefs(
  steps: readonly ReplayStep[],
  isV4Preview: boolean
): Record<string, PublicCard> {
  const primary = getActivePublicCards(isV4Preview);
  const fallback = isV4Preview ? getActivePublicCards(false) : primary;
  const defs: Record<string, PublicCard> = {};
  const addKey = (key: string | undefined) => {
    if (!key || defs[key]) return;
    const def = primary[key] ?? fallback[key];
    if (def) defs[key] = structuredClone(def);
  };
  for (const step of steps) {
    if (step.mulliganSwap) {
      addKey(step.mulliganSwap.oldKey);
      addKey(step.mulliganSwap.newKey);
    }
    for (const side of [step.snapshot.pigs, step.snapshot.birds]) {
      for (const h of side.hand) addKey(h.key);
      for (const u of side.lanes) {
        if (!u) continue;
        addKey(u.key);
        addKey(u.copiedKey);
      }
      for (const s of side.sigils) {
        if (s) addKey(s.key);
      }
    }
  }
  return defs;
}

export function finalizeReplay(recorder: ReplayRecorderState, S?: GameState): ReplayData {
  if (S) syncReplayFinalOutcome(recorder, S);
  const clonedSteps: ReplayStep[] = structuredClone(recorder.steps);
  const cardDefs = collectFrozenCardDefs(clonedSteps, Boolean(recorder.isV4Preview));
  const data: ReplayData = {
    version: REPLAY_FORMAT_VERSION,
    gameId: recorder.gameId,
    mode: recorder.mode,
    date: recorder.date,
    firstPlayer: recorder.firstPlayer,
    pigPlayerName: recorder.pigPlayerName,
    birdPlayerName: recorder.birdPlayerName,
    winner: recorder.winner,
    endReason: recorder.endReason,
    ...(recorder.winCause ? { winCause: recorder.winCause } : {}),
    totalRounds: recorder.totalRounds,
    ...(recorder.isV4Preview ? { isV4Preview: true } : {}),
    ...(Object.keys(cardDefs).length > 0 ? { cardDefs } : {}),
    steps: clonedSteps,
  };
  return deepFreeze(data);
}

export function formatReplayResultSummary(replay: ReplayData): string {
  const causeLabel =
    replay.winCause === 'concede' || replay.endReason === 'concede'
      ? 'Conceded'
      : replay.winCause === 'inactivity' || replay.endReason === 'inactivity'
        ? 'Timed out'
        : replay.winCause === 'deck_out'
          ? 'Decked out'
          : replay.winCause === 'quest'
            ? 'Quest complete'
            : replay.winCause === 'round_limit' || replay.endReason === 'round_limit'
              ? 'Round limit'
              : null;

  const suffix = causeLabel ? ` · ${causeLabel}` : '';

  if (replay.winner === 'pigs') {
    return `${replay.pigPlayerName} wins (Round ${replay.totalRounds}${suffix})`;
  }
  if (replay.winner === 'birds') {
    return `${replay.birdPlayerName} wins (Round ${replay.totalRounds}${suffix})`;
  }
  if (replay.winner === 'draw') {
    return `Draw (Round ${replay.totalRounds}${suffix})`;
  }
  return `In progress (Round ${replay.totalRounds})`;
}

export function formatReplayText(replay: ReplayData): string {
  const lines: string[] = [];

  // Header
  lines.push('=== Angry Birds & Bad Piggies Replay ===');
  lines.push(`${replay.pigPlayerName} (Pigs) vs. ${replay.birdPlayerName} (Birds)`);
  lines.push(`Mode: ${replay.mode} · Result: ${formatReplayResultSummary(replay)}`);

  // =Starting hand=
  lines.push('');
  lines.push('=Starting hand=');
  lines.push(replay.firstPlayer === 'pigs' ? 'Pigs go first' : 'Birds go first');

  const firstSnap = replay.steps[0]?.snapshot;
  const pigHandNames = firstSnap ? firstSnap.pigs.hand.map((c) => c.name).join(', ') : '';
  const birdHandNames = firstSnap ? firstSnap.birds.hand.map((c) => c.name).join(', ') : '';

  const pigSwaps = replay.steps.filter((s) => s.round === 0 && s.mulliganSwap?.side === 'pigs');
  const birdSwaps = replay.steps.filter((s) => s.round === 0 && s.mulliganSwap?.side === 'birds');

  lines.push(`${replay.pigPlayerName} Hand: ${pigHandNames}`);
  for (const sw of pigSwaps) {
    if (sw.mulliganSwap) {
      lines.push(`Swapped ${sw.mulliganSwap.oldName} and got ${sw.mulliganSwap.newName}`);
    }
  }
  lines.push(`${replay.birdPlayerName} Hand: ${birdHandNames}`);
  for (const sw of birdSwaps) {
    if (sw.mulliganSwap) {
      lines.push(`Swapped ${sw.mulliganSwap.oldName} and got ${sw.mulliganSwap.newName}`);
    }
  }

  // Rounds 1+
  let currentRound = 0;
  let sawFightInRound = false;
  let emittedCombatBreak = false;

  for (const step of replay.steps) {
    if (step.round === 0) continue;

    if (step.isRoundStart || step.round !== currentRound) {
      currentRound = step.round;
      sawFightInRound = false;
      emittedCombatBreak = false;
      lines.push('');
      lines.push(`=Round ${currentRound}=`);
      if (step.isRoundStart && step.phase === 'round_start') {
        continue;
      }
    }

    if (step.phase === 'combat' && step.logLine.endsWith('FIGHT!')) {
      lines.push(step.logLine);
      sawFightInRound = true;
      emittedCombatBreak = false;
      continue;
    }

    if (step.phase === 'combat' && sawFightInRound && !emittedCombatBreak) {
      lines.push('');
      emittedCombatBreak = true;
    }

    if (step.phase === 'game_end') {
      lines.push('');
      lines.push(step.logLine);
      continue;
    }

    lines.push(step.logLine);
  }

  return lines.join('\n');
}
