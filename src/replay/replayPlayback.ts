import type { Side } from '../game/cards';
import { isLowHpState } from '../utils/audioManifest';
import type { ReplayData, ReplaySide, ReplayStep } from './replayTypes';

export const REPLAY_NORMAL_CADENCE_MS = 950;
export const REPLAY_LONG_CADENCE_MS = 1300;

export function clampStepIndex(steps: readonly ReplayStep[], index: number): number {
  const maxIdx = Math.max(0, steps.length - 1);
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(maxIdx, Math.floor(index)));
}

export function stepBackIndex(steps: readonly ReplayStep[], currentIndex: number): number {
  return clampStepIndex(steps, currentIndex - 1);
}

export function stepForwardIndex(steps: readonly ReplayStep[], currentIndex: number): number {
  return clampStepIndex(steps, currentIndex + 1);
}

function findRoundStartIndex(steps: readonly ReplayStep[], targetRound: number): number | null {
  if (targetRound <= 0) return 0;
  const exact = steps.findIndex((s) => s.round === targetRound && s.isRoundStart);
  if (exact >= 0) return exact;
  const fallback = steps.findIndex((s) => s.round === targetRound);
  return fallback >= 0 ? fallback : null;
}

/**
 * Last round jump target:
 * - If currently past the start of the current round, jump back to THIS round's `isRoundStart` step.
 * - If already on the current round's `isRoundStart` step (or in round 0), jump back to the
 *   previous round's `isRoundStart` step (or step 0 Starting Hand if on Round 1 / Round 0).
 */
export function findLastRoundTarget(steps: readonly ReplayStep[], currentIndex: number): number {
  if (steps.length <= 1) return 0;
  const curIdx = clampStepIndex(steps, currentIndex);
  if (curIdx <= 0) return 0;

  const curStep = steps[curIdx];
  const curRound = curStep.round;

  if (curRound <= 0) {
    return 0;
  }

  const curRoundStartIdx = findRoundStartIndex(steps, curRound);
  if (curRoundStartIdx != null && curIdx > curRoundStartIdx) {
    return curRoundStartIdx;
  }

  // Already at the start of `curRound`: step back to previous round's start (or step 0 if Round 1)
  if (curRound <= 1) {
    return 0;
  }

  for (let i = curIdx - 1; i >= 0; i--) {
    if (steps[i].isRoundStart && steps[i].round < curRound) {
      return i;
    }
  }
  return 0;
}

/**
 * Next round jump target:
 * - Jump forward to the `isRoundStart` step of the next round (or the final step if on the last round).
 */
export function findNextRoundTarget(steps: readonly ReplayStep[], currentIndex: number): number {
  if (steps.length <= 1) return 0;
  const lastIdx = steps.length - 1;
  const curIdx = clampStepIndex(steps, currentIndex);
  if (curIdx >= lastIdx) return lastIdx;

  const curRound = steps[curIdx].round;
  for (let i = curIdx + 1; i <= lastIdx; i++) {
    if (steps[i].isRoundStart && steps[i].round > curRound) {
      return i;
    }
  }
  return lastIdx;
}

/**
 * Cadence delay while auto-playing from `step` to the next step:
 * ~1300ms for round starts and combat steps; ~950ms for normal plays/draws/mulligan.
 */
export function getStepCadenceMs(step: ReplayStep | undefined): number {
  if (!step) return REPLAY_NORMAL_CADENCE_MS;
  if (step.isRoundStart || step.sfxCue === 'round_start' || step.phase === 'combat') {
    return REPLAY_LONG_CADENCE_MS;
  }
  return REPLAY_NORMAL_CADENCE_MS;
}

export type ReplaySoundAction =
  | { kind: 'ui_click' }
  | { kind: 'ui_dismiss' }
  | { kind: 'mulligan_swap' }
  | { kind: 'round_start' }
  | { kind: 'card_draw'; count?: number; isSor?: boolean }
  | { kind: 'unit_play' }
  | { kind: 'sigil_play' }
  | { kind: 'trick_play' }
  | { kind: 'react_enter' }
  | { kind: 'effect_destroy'; count?: number }
  | { kind: 'stun'; count?: number }
  | { kind: 'impact'; count?: number }
  | { kind: 'shielded_hit'; count?: number }
  | { kind: 'bubble_break'; count?: number }
  | { kind: 'unit_destroy'; sides: Side[] }
  | { kind: 'base_hit'; lethal: boolean; shielded?: boolean; count?: number }
  | { kind: 'stat_boost' }
  | { kind: 'stat_debuff' }
  | { kind: 'game_end' };

export type ReplayStepTransitionKind = 'back' | 'forward' | 'round_jump';

function didNewSigilEnter(prevStep: ReplayStep | undefined, step: ReplayStep): boolean {
  if (!prevStep) return false;
  for (const sideKey of ['pigs', 'birds'] as const) {
    const prevSigs = prevStep.snapshot[sideKey].sigils;
    const curSigs = step.snapshot[sideKey].sigils;
    for (let i = 0; i < curSigs.length; i++) {
      const a = prevSigs[i];
      const b = curSigs[i];
      if (b && (!a || a.uid !== b.uid || a.key !== b.key)) {
        return true;
      }
    }
  }
  return false;
}

function didNewUnitEnter(prevStep: ReplayStep | undefined, step: ReplayStep): boolean {
  if (!prevStep) return false;
  for (const sideKey of ['pigs', 'birds'] as const) {
    const prevUids = new Set(
      prevStep.snapshot[sideKey].lanes.filter((u): u is NonNullable<typeof u> => !!u).map((u) => u.uid)
    );
    for (const u of step.snapshot[sideKey].lanes) {
      if (u && !prevUids.has(u.uid)) return true;
    }
  }
  return false;
}

function countRemovedSigils(prevStep: ReplayStep | undefined, step: ReplayStep): number {
  if (!prevStep) return 0;
  let removed = 0;
  for (const sideKey of ['pigs', 'birds'] as const) {
    const prevSigs = prevStep.snapshot[sideKey].sigils;
    const curSigs = step.snapshot[sideKey].sigils;
    const curUids = new Set(curSigs.filter((s): s is NonNullable<typeof s> => !!s).map((s) => s.uid));
    for (const ps of prevSigs) {
      if (ps && !curUids.has(ps.uid)) removed++;
    }
  }
  return removed;
}

function countDrawnCards(prevStep: ReplayStep | undefined, step: ReplayStep): number {
  if (prevStep) {
    let added = 0;
    for (const sideKey of ['pigs', 'birds'] as const) {
      const prevUids = new Set(prevStep.snapshot[sideKey].hand.map((c) => c.uid));
      for (const c of step.snapshot[sideKey].hand) {
        if (!prevUids.has(c.uid)) added++;
      }
    }
    if (added > 0) return added;
  }
  let lineTotal = 0;
  for (const line of step.logLine.split('\n')) {
    const idx = line.indexOf('drew ');
    if (idx >= 0) {
      const rest = line.slice(idx + 5).trim();
      const parts = rest.split(',').map((s) => s.trim()).filter(Boolean);
      lineTotal += parts.length;
    }
  }
  if (lineTotal > 0) return lineTotal;
  return 1;
}

interface DestroyedUnitInfo {
  side: Side;
  rSide: ReplaySide;
  lane: number;
  name: string;
  hadDamage: boolean;
}

function detectDestroyedUnits(prevStep: ReplayStep | undefined, step: ReplayStep): DestroyedUnitInfo[] {
  if (!prevStep) return [];
  const destroyed: DestroyedUnitInfo[] = [];
  const damageSlots = new Set<string>();
  for (const d of step.damages ?? []) {
    if (!d.isBase && d.lane != null && d.amount > 0) {
      damageSlots.add(`${d.side}:${d.lane}`);
    }
  }

  const checkSide = (rSide: ReplaySide, engineSide: Side) => {
    const prevLanes = prevStep.snapshot[rSide].lanes;
    const curLanes = step.snapshot[rSide].lanes;
    for (let i = 0; i < prevLanes.length; i++) {
      const pu = prevLanes[i];
      if (!pu) continue;
      const cu = curLanes[i];
      const stillOnBoard = curLanes.some((u) => u && u.uid === pu.uid);
      if ((!cu || cu.uid !== pu.uid) && !stillOnBoard) {
        const escaped = pu.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const recallRe = new RegExp(`${escaped}(?:\\s+\\(L\\d+\\))?\\s+↩\\s+(?:Hand|Deck)`);
        if (!recallRe.test(step.logLine)) {
          const lane = i + 1;
          const hitLogRe = new RegExp(`${escaped}(?:\\s+\\(L${lane}\\))?\\s+(?:-\\d+❤|→\\s*\\d+⬟\\|0❤)`);
          const hadDamage = damageSlots.has(`${rSide}:${lane}`) || hitLogRe.test(step.logLine);
          destroyed.push({ side: engineSide, rSide, lane, name: pu.name, hadDamage });
        }
      }
    }
  };
  checkSide('pigs', 'P');
  checkSide('birds', 'B');
  return destroyed;
}

function detectDestroyedSides(prevStep: ReplayStep | undefined, step: ReplayStep): Side[] {
  return detectDestroyedUnits(prevStep, step).map((d) => d.side);
}

function detectBaseDamage(
  prevStep: ReplayStep | undefined,
  step: ReplayStep
): { hit: boolean; lethal: boolean; shielded: boolean; count: number } {
  if (!prevStep) return { hit: false, lethal: false, shielded: false, count: 0 };
  const pigRecorded = (step.damages ?? []).some((d) => d.isBase && d.side === 'pigs' && d.amount > 0);
  const birdRecorded = (step.damages ?? []).some((d) => d.isBase && d.side === 'birds' && d.amount > 0);
  const pigDrop = step.snapshot.pigs.hp < prevStep.snapshot.pigs.hp || pigRecorded;
  const birdDrop = step.snapshot.birds.hp < prevStep.snapshot.birds.hp || birdRecorded;
  const castleShieldZero = /Castle\s+-0❤\s+\(Shielded\)/.test(step.logLine);
  const nestShieldZero = /Nest\s+-0❤\s+\(Shielded\)/.test(step.logLine);
  const castleShielded = castleShieldZero || /Castle\s+-\d+❤\s+\(Shielded\)/.test(step.logLine);
  const nestShielded = nestShieldZero || /Nest\s+-\d+❤\s+\(Shielded\)/.test(step.logLine);
  const count =
    (pigDrop || castleShieldZero ? 1 : 0) +
    (birdDrop || nestShieldZero ? 1 : 0);
  const hit = pigDrop || birdDrop;
  const lethal =
    (pigDrop && step.snapshot.pigs.hp <= 0) ||
    (birdDrop && step.snapshot.birds.hp <= 0);
  return {
    hit,
    lethal,
    shielded: castleShielded || nestShielded,
    count,
  };
}

function analyzeEffectHits(prevStep: ReplayStep | undefined, step: ReplayStep) {
  const bubbleMatches = step.logLine.match(/Bubble popped \(0❤\)|\(Bubble\)/g) ?? [];
  const bubbleBreaks = bubbleMatches.length;

  const baseShieldMatches = step.logLine.match(/(?:Nest|Castle)\s+-\d+❤\s+\(Shielded\)/g) ?? [];
  const allShieldMatches = step.logLine.match(/-\d+❤\s+\(Shielded\)/g) ?? [];
  const shieldedHits = allShieldMatches.length;

  let normalUnitHits = 0;
  if (step.damages) {
    for (const d of step.damages) {
      if (!d.isBase && d.amount > 0) normalUnitHits++;
    }
  }
  if (normalUnitHits === 0) {
    const unitHitMatches = step.logLine.match(/-[1-9]\d*❤/g) ?? [];
    const baseHitMatches = step.logLine.match(/(?:Nest|Castle)\s+-[1-9]\d*❤/g) ?? [];
    normalUnitHits = Math.max(0, unitHitMatches.length - baseHitMatches.length);
  }
  if (normalUnitHits === 0 && prevStep) {
    for (const rSide of ['pigs', 'birds'] as const) {
      for (const curU of step.snapshot[rSide].lanes) {
        if (!curU) continue;
        const prevU = prevStep.snapshot[rSide].lanes.find((u) => u && u.uid === curU.uid);
        if (prevU && curU.hp < prevU.hp && !step.logLine.includes('Cleared Hp') && !step.logLine.includes(' Set ')) {
          normalUnitHits++;
        }
      }
    }
  }

  return {
    bubbleBreaks,
    shieldedHits,
    shieldedBaseCount: baseShieldMatches.length,
    normalUnitHits,
  };
}

function detectStatOrHealDirections(
  prevStep: ReplayStep | undefined,
  step: ReplayStep
): { up: boolean; down: boolean } {
  if (!prevStep) return { up: false, down: false };
  let up = false;
  let down = false;
  const nonHitHpChange = step.logLine.includes('Cleared Hp') || /\bSet\b/.test(step.logLine);
  for (const rSide of ['pigs', 'birds'] as const) {
    const prevSide = prevStep.snapshot[rSide];
    const curSide = step.snapshot[rSide];
    if (curSide.hp > prevSide.hp) up = true;
    const prevByUid = new Map<number, { atk: number; hp: number }>();
    for (const u of prevSide.lanes) {
      if (u) prevByUid.set(u.uid, { atk: u.atk, hp: u.hp });
    }
    for (const u of curSide.lanes) {
      if (!u) continue;
      const prevU = prevByUid.get(u.uid);
      if (!prevU) continue;
      if (u.atk > prevU.atk || u.hp > prevU.hp) up = true;
      if (u.atk < prevU.atk || (nonHitHpChange && u.hp < prevU.hp)) down = true;
    }
  }
  return { up, down };
}

/**
 * Classifies which SFX cues should trigger when moving onto `step` via Back, Next/Auto-play, or Round Jump.
 */
export function classifyReplayStepAudio(
  step: ReplayStep,
  prevStep: ReplayStep | undefined,
  transition: ReplayStepTransitionKind
): ReplaySoundAction[] {
  if (transition === 'back') {
    return [{ kind: 'ui_click' }];
  }

  if (transition === 'round_jump') {
    if (step.isRoundStart || step.sfxCue === 'round_start') {
      return [{ kind: 'round_start' }, { kind: 'card_draw' }];
    }
    if (step.phase === 'game_end' || step.sfxCue === 'win') {
      return [{ kind: 'game_end' }];
    }
    return [{ kind: 'ui_click' }];
  }

  // Forward (Next button or Auto-playback)
  if (step.phase === 'game_end' || step.sfxCue === 'win') {
    return [{ kind: 'game_end' }];
  }

  if (step.isRoundStart || step.sfxCue === 'round_start') {
    return [{ kind: 'round_start' }];
  }

  switch (step.sfxCue) {
    case 'mulligan':
      return [step.mulliganSwap ? { kind: 'mulligan_swap' } : { kind: 'ui_click' }];

    case 'card_draw': {
      const count = countDrawnCards(prevStep, step);
      return [count > 1 ? { kind: 'card_draw', count, isSor: step.phase === 'round_start' } : { kind: 'card_draw' }];
    }

    case 'card_play': {
      if (step.logLine.includes(' ↓ L')) {
        return [{ kind: 'unit_play' }];
      }
      if (step.logLine.includes('✨ (Use)')) {
        return [didNewSigilEnter(prevStep, step) ? { kind: 'sigil_play' } : { kind: 'ui_click' }];
      }
      if (didNewSigilEnter(prevStep, step)) {
        return [{ kind: 'sigil_play' }];
      }
      return [{ kind: 'trick_play' }];
    }

    case 'effect': {
      if (step.logLine.includes('Enters React!')) {
        return [{ kind: 'react_enter' }];
      }
      if (step.logLine.startsWith('⏰')) {
        const actions: ReplaySoundAction[] = [];
        const removedSigils = countRemovedSigils(prevStep, step);
        const expiredMatches = (step.logLine.match(/\bexpired\b/g) ?? []).length;
        const destroyCount = Math.max(removedSigils, expiredMatches);
        if (destroyCount > 0) {
          actions.push(destroyCount > 1 ? { kind: 'effect_destroy', count: destroyCount } : { kind: 'effect_destroy' });
        }
        const destroyed = detectDestroyedSides(prevStep, step);
        if (destroyed.length > 0) actions.push({ kind: 'unit_destroy', sides: destroyed });
        return actions;
      }

      const actions: ReplaySoundAction[] = [];
      const hitInfo = analyzeEffectHits(prevStep, step);
      const baseDmg = detectBaseDamage(prevStep, step);
      const destroyedUnits = detectDestroyedUnits(prevStep, step);
      const removedSigils = countRemovedSigils(prevStep, step);
      const byEffectUnitCount = destroyedUnits.filter((d) => !d.hadDamage).length;
      const byEffectTotal =
        byEffectUnitCount +
        removedSigils +
        (removedSigils === 0 && byEffectUnitCount === 0 && /\bexpired\b/.test(step.logLine) ? 1 : 0);

      if (byEffectTotal > 0) {
        actions.push(byEffectTotal > 1 ? { kind: 'effect_destroy', count: byEffectTotal } : { kind: 'effect_destroy' });
      }
      const stunCount = (step.logLine.match(/\bStunned\b/gi) ?? []).length;
      if (stunCount > 0) {
        actions.push(stunCount > 1 ? { kind: 'stun', count: stunCount } : { kind: 'stun' });
      }
      if (hitInfo.bubbleBreaks > 0) {
        actions.push(hitInfo.bubbleBreaks > 1 ? { kind: 'bubble_break', count: hitInfo.bubbleBreaks } : { kind: 'bubble_break' });
      }
      if (hitInfo.shieldedHits > 0) {
        actions.push(hitInfo.shieldedHits > 1 ? { kind: 'shielded_hit', count: hitInfo.shieldedHits } : { kind: 'shielded_hit' });
      }
      if (hitInfo.normalUnitHits > 0 || step.logLine.includes('⚔')) {
        actions.push(hitInfo.normalUnitHits > 1 ? { kind: 'impact', count: hitInfo.normalUnitHits } : { kind: 'impact' });
      }
      if (destroyedUnits.length > 0) {
        actions.push({ kind: 'unit_destroy', sides: destroyedUnits.map((d) => d.side) });
      }
      if (baseDmg.hit) {
        actions.push({
          kind: 'base_hit',
          lethal: baseDmg.lethal,
          ...(baseDmg.shielded ? { shielded: true } : {}),
          ...(baseDmg.count > 1 ? { count: baseDmg.count } : {}),
        });
      }
      if (didNewUnitEnter(prevStep, step)) {
        actions.push({ kind: 'unit_play' });
      }
      if (didNewSigilEnter(prevStep, step)) {
        actions.push({ kind: 'sigil_play' });
      }
      const stats = detectStatOrHealDirections(prevStep, step);
      if (stats.up) actions.push({ kind: 'stat_boost' });
      if (stats.down) actions.push({ kind: 'stat_debuff' });
      return actions;
    }

    case 'combat': {
      if (step.logLine.endsWith('FIGHT!')) {
        return [{ kind: 'ui_dismiss' }];
      }
      const actions: ReplaySoundAction[] = [];
      const hitInfo = analyzeEffectHits(prevStep, step);
      if (hitInfo.bubbleBreaks > 0) {
        actions.push(hitInfo.bubbleBreaks > 1 ? { kind: 'bubble_break', count: hitInfo.bubbleBreaks } : { kind: 'bubble_break' });
      }
      if (hitInfo.shieldedHits > 0) {
        actions.push(hitInfo.shieldedHits > 1 ? { kind: 'shielded_hit', count: hitInfo.shieldedHits } : { kind: 'shielded_hit' });
      }
      if (step.logLine.includes('⚔') || hitInfo.normalUnitHits > 0) {
        actions.push(hitInfo.normalUnitHits > 1 ? { kind: 'impact', count: hitInfo.normalUnitHits } : { kind: 'impact' });
      }
      const destroyed = detectDestroyedSides(prevStep, step);
      if (destroyed.length > 0) actions.push({ kind: 'unit_destroy', sides: destroyed });
      const baseDmg = detectBaseDamage(prevStep, step);
      if (baseDmg.hit || hitInfo.shieldedBaseCount > 0) {
        actions.push({
          kind: 'base_hit',
          lethal: baseDmg.lethal,
          ...(baseDmg.shielded ? { shielded: true } : {}),
        });
      }
      const stats = detectStatOrHealDirections(prevStep, step);
      if (stats.up) actions.push({ kind: 'stat_boost' });
      if (stats.down) actions.push({ kind: 'stat_debuff' });
      if (actions.length === 0) actions.push({ kind: 'impact' });
      return actions;
    }

    default:
      if (step.logLine.endsWith('PASS')) {
        return [{ kind: 'ui_dismiss' }];
      }
      return [{ kind: 'ui_click' }];
  }
}

export type ReplayMusicDirective =
  | { mode: 'mulligan'; gameId: string; perspectiveSide: Side }
  | { mode: 'round'; gameId: string; round: number; lowHp: boolean }
  | { mode: 'combat'; gameId: string; round: number; lowHp: boolean }
  | { mode: 'react'; gameId: string; round: number; delayed: boolean }
  | { mode: 'game_over'; gameId: string; winner: Side | 'draw' };

export function toEngineWinner(winner: ReplayData['winner']): Side | 'draw' {
  if (winner === 'pigs') return 'P';
  if (winner === 'birds') return 'B';
  return 'draw';
}

export function resolveReplayMusicDirective(
  replay: ReplayData,
  step: ReplayStep,
  perspectiveSide: Side,
  allowGameOverFanfare: boolean,
  prevStep?: ReplayStep
): ReplayMusicDirective {
  if (allowGameOverFanfare && (step.phase === 'game_end' || step.sfxCue === 'win')) {
    return {
      mode: 'game_over',
      gameId: replay.gameId,
      winner: toEngineWinner(replay.winner),
    };
  }

  if (step.round <= 0 || step.phase === 'mulligan') {
    return {
      mode: 'mulligan',
      gameId: replay.gameId,
      perspectiveSide,
    };
  }

  const lowHp = isLowHpState(step.snapshot.pigs.hp, step.snapshot.birds.hp);

  if (step.snapshot.enginePhase === 'react' || step.logLine.includes('Enters React!')) {
    return {
      mode: 'react',
      gameId: replay.gameId,
      round: step.round,
      delayed: step.logLine.includes('Enters React!'),
    };
  }

  const isPostCombatClock = prevStep?.phase === 'combat' && step.logLine.startsWith('⏰');
  const hasUnits =
    step.snapshot.pigs.lanes.some(Boolean) ||
    step.snapshot.birds.lanes.some(Boolean) ||
    /^L\d+:/.test(step.logLine.trim()) ||
    step.logLine.includes('⚔');
  if (
    (step.phase === 'combat' && (hasUnits || step.logLine.endsWith('FIGHT!') || prevStep?.phase === 'combat')) ||
    isPostCombatClock
  ) {
    return {
      mode: 'combat',
      gameId: replay.gameId,
      round: step.round,
      lowHp,
    };
  }

  return {
    mode: 'round',
    gameId: replay.gameId,
    round: step.round,
    lowHp,
  };
}
