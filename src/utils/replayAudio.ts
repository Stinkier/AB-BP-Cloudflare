import type { Side } from '../game/cards';
import type { ReplayCombatHitSfxPlan } from '../replay/replayAnimations';
import {
  classifyReplayStepAudio,
  resolveReplayMusicDirective,
  type ReplaySoundAction,
  type ReplayStepTransitionKind,
} from '../replay/replayPlayback';
import type { ReplayData, ReplayStep } from '../replay/replayTypes';
import {
  musicEngine,
  playBaseCheerSound,
  playBaseHitSound,
  playBubbleBreakSound,
  playCardDrawSound,
  playEffectDestroySound,
  playImpactSound,
  playPiercingBaseImpact,
  playPiercingUnitImpact,
  playReactThunderSound,
  playRoundStartMelody,
  playShieldedHitSounds,
  playSigilPopSound,
  playStatBoostSound,
  playStatDebuffSound,
  playStunSound,
  playTrickSound,
  playUiDismiss,
  playUiGenSelect,
  playUiTabSelect,
  playUnitDestroyedSound,
  playUnitPopSound,
} from './audio';

let lethalBaseAudioUntilMs = 0;
let pendingGameOverTimer: number | null = null;
let gameOverTransitionSeq = 0;

function markLethalBaseAudio(durationMs: number): void {
  if (durationMs <= 0) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  lethalBaseAudioUntilMs = Math.max(lethalBaseAudioUntilMs, now + durationMs);
}

export function cancelPendingReplayGameOverMusic(resetLethalWindow = true): void {
  gameOverTransitionSeq += 1;
  if (pendingGameOverTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingGameOverTimer);
    pendingGameOverTimer = null;
  }
  if (resetLethalWindow) {
    lethalBaseAudioUntilMs = 0;
  }
}

export function playReplayCardDrawSfx(): void {
  playCardDrawSound();
}

export interface ReplaySfxExecutionResult {
  baseHitDurationMs: number;
  effectDestroyDurationMs: number;
  maxDurationMs: number;
  reactThunderMs: number;
}

function executeSoundActions(actions: readonly ReplaySoundAction[]): ReplaySfxExecutionResult {
  let baseHitDurationMs = 0;
  let effectDestroyDurationMs = 0;
  let maxDurationMs = 0;
  let reactThunderMs = 0;
  let shieldedDurationMs = 0;
  const hasUnifiedShielded = actions.some((a) => a.kind === 'shielded_hit');

  for (const act of actions) {
    switch (act.kind) {
      case 'ui_click':
        playUiTabSelect();
        break;
      case 'ui_dismiss':
        playUiDismiss();
        break;
      case 'mulligan_swap':
        playUiGenSelect();
        break;
      case 'round_start':
        playRoundStartMelody();
        break;
      case 'card_draw': {
        const n = act.isSor ? 1 : Math.max(1, act.count ?? 1);
        for (let k = 0; k < n; k++) {
          playCardDrawSound();
        }
        break;
      }
      case 'unit_play':
        playUnitPopSound();
        break;
      case 'sigil_play':
        playSigilPopSound();
        break;
      case 'trick_play':
        playTrickSound();
        break;
      case 'react_enter': {
        const d = playReactThunderSound();
        reactThunderMs = Math.max(reactThunderMs, d);
        maxDurationMs = Math.max(maxDurationMs, d);
        break;
      }
      case 'effect_destroy': {
        const d = playEffectDestroySound(act.count ?? 1);
        effectDestroyDurationMs = Math.max(effectDestroyDurationMs, d);
        maxDurationMs = Math.max(maxDurationMs, d);
        break;
      }
      case 'stun': {
        const d = playStunSound(act.count ?? 1);
        maxDurationMs = Math.max(maxDurationMs, d);
        break;
      }
      case 'bubble_break': {
        const d = playBubbleBreakSound(act.count ?? 1);
        maxDurationMs = Math.max(maxDurationMs, d);
        break;
      }
      case 'shielded_hit': {
        const d = playShieldedHitSounds(act.count ?? 1);
        shieldedDurationMs = Math.max(shieldedDurationMs, d);
        maxDurationMs = Math.max(maxDurationMs, d);
        break;
      }
      case 'impact': {
        const d = playImpactSound(act.count ?? 1);
        maxDurationMs = Math.max(maxDurationMs, d);
        break;
      }
      case 'unit_destroy': {
        const d = playUnitDestroyedSound(act.sides);
        maxDurationMs = Math.max(maxDurationMs, d);
        break;
      }
      case 'base_hit': {
        if (hasUnifiedShielded && act.shielded) {
          baseHitDurationMs = Math.max(baseHitDurationMs, shieldedDurationMs);
          if (act.lethal) {
            const d = playBaseHitSound({ lethal: true, count: act.count });
            baseHitDurationMs = Math.max(baseHitDurationMs, d);
            maxDurationMs = Math.max(maxDurationMs, d);
            markLethalBaseAudio(d);
          }
        } else {
          const d = playBaseHitSound({
            lethal: act.lethal,
            shielded: act.shielded,
            count: act.count,
          });
          baseHitDurationMs = Math.max(baseHitDurationMs, d);
          maxDurationMs = Math.max(maxDurationMs, d);
          if (act.lethal) {
            markLethalBaseAudio(d);
          }
        }
        break;
      }
      case 'stat_boost':
        playStatBoostSound();
        break;
      case 'stat_debuff':
        playStatDebuffSound();
        break;
      case 'game_end':
        // Handled cleanly by musicEngine.playGameOverMusic in syncReplayStepMusic
        break;
    }
  }

  return { baseHitDurationMs, effectDestroyDurationMs, maxDurationMs, reactThunderMs };
}

function hadCombatInRound(replay: ReplayData, targetStep: ReplayStep): boolean {
  for (let i = targetStep.index; i >= 0; i--) {
    const s = replay.steps[i];
    if (!s || s.round < targetStep.round) break;
    if (s.round !== targetStep.round) continue;
    if (
      s.phase === 'combat' &&
      (s.snapshot.pigs.lanes.some(Boolean) ||
        s.snapshot.birds.lanes.some(Boolean) ||
        /^L\d+:/.test(s.logLine.trim()) ||
        s.logLine.includes('⚔'))
    ) {
      return true;
    }
  }
  return false;
}

export function syncReplayInitialMusic(
  replay: ReplayData,
  initialStep: ReplayStep | undefined,
  perspectiveSide: Side,
  musicSeed?: number
): void {
  cancelPendingReplayGameOverMusic(true);
  if (!initialStep) return;
  const directive = resolveReplayMusicDirective(replay, initialStep, perspectiveSide, false);
  if (directive.mode === 'mulligan') {
    musicEngine.enterMulliganMusic(directive.gameId, directive.perspectiveSide, musicSeed);
  } else if (directive.mode === 'combat') {
    musicEngine.enterCombatMusic(directive.gameId, directive.round, directive.lowHp, musicSeed);
  } else if (directive.mode === 'react') {
    musicEngine.enterReactMusic(directive.gameId, directive.round, musicSeed);
  } else if (directive.mode === 'round') {
    musicEngine.enterRoundMusic(directive.gameId, directive.round, directive.lowHp, 'direct', musicSeed);
  }
}

export function syncReplayStepMusic(opts: {
  replay: ReplayData;
  step: ReplayStep;
  prevStep?: ReplayStep;
  perspectiveSide: Side;
  transition: ReplayStepTransitionKind;
  musicSeed?: number;
  reactDelayMs?: number;
}): void {
  const { replay, step, prevStep, perspectiveSide, transition, musicSeed, reactDelayMs } = opts;
  const directive = resolveReplayMusicDirective(
    replay,
    step,
    perspectiveSide,
    transition !== 'back',
    prevStep
  );

  if (directive.mode === 'game_over') {
    cancelPendingReplayGameOverMusic(false);
    const seq = ++gameOverTransitionSeq;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const remainingMs =
      transition === 'forward' ? Math.max(0, Math.round(lethalBaseAudioUntilMs - now)) : 0;

    if (remainingMs > 0 && typeof window !== 'undefined') {
      pendingGameOverTimer = window.setTimeout(() => {
        pendingGameOverTimer = null;
        if (seq !== gameOverTransitionSeq) return;
        lethalBaseAudioUntilMs = 0;
        musicEngine.playGameOverMusic(directive.gameId, directive.winner, musicSeed);
      }, remainingMs);
    } else {
      lethalBaseAudioUntilMs = 0;
      musicEngine.playGameOverMusic(directive.gameId, directive.winner, musicSeed);
    }
    return;
  }

  cancelPendingReplayGameOverMusic(transition !== 'forward');

  if (directive.mode === 'mulligan') {
    musicEngine.enterMulliganMusic(directive.gameId, directive.perspectiveSide, musicSeed);
  } else if (directive.mode === 'combat') {
    musicEngine.enterCombatMusic(directive.gameId, directive.round, directive.lowHp, musicSeed);
  } else if (directive.mode === 'react') {
    if (directive.delayed && transition === 'forward') {
      musicEngine.enterReactMusicDelayed(
        directive.gameId,
        reactDelayMs ?? 1040,
        directive.round,
        musicSeed
      );
    } else {
      musicEngine.enterReactMusic(directive.gameId, directive.round, musicSeed);
    }
  } else {
    const from: 'mulligan' | 'combat' | 'empty_combat' | 'react' | 'direct' =
      prevStep?.phase === 'combat'
        ? 'combat'
        : prevStep?.logLine.startsWith('⏰') && prevStep.round < directive.round && hadCombatInRound(replay, prevStep)
          ? 'combat'
          : prevStep?.snapshot.enginePhase === 'react'
            ? 'react'
            : prevStep && prevStep.round <= 0
              ? 'mulligan'
              : prevStep && prevStep.round > 0 && prevStep.round < directive.round && transition === 'forward'
                ? 'empty_combat'
                : 'direct';
    musicEngine.enterRoundMusic(directive.gameId, directive.round, directive.lowHp, from, musicSeed);
  }
}

export function syncReplayStepSfx(opts: {
  step: ReplayStep;
  prevStep: ReplayStep | undefined;
  transition: ReplayStepTransitionKind;
  excludeKinds?: readonly ReplaySoundAction['kind'][];
}): ReplaySfxExecutionResult {
  const actions = classifyReplayStepAudio(opts.step, opts.prevStep, opts.transition);
  const excluded = opts.excludeKinds ? new Set(opts.excludeKinds) : null;
  const filtered = excluded ? actions.filter((a) => !excluded.has(a.kind)) : actions;
  return executeSoundActions(filtered);
}

export function syncReplayStepAudio(opts: {
  replay: ReplayData;
  step: ReplayStep;
  prevStep: ReplayStep | undefined;
  perspectiveSide: Side;
  transition: ReplayStepTransitionKind;
  musicSeed?: number;
  reactDelayMs?: number;
  excludeKinds?: readonly ReplaySoundAction['kind'][];
}): ReplaySfxExecutionResult {
  const res = syncReplayStepSfx(opts);
  const effectiveReactDelay =
    opts.reactDelayMs ?? (res.reactThunderMs > 0 ? Math.max(980, res.reactThunderMs + 180) : 1040);
  syncReplayStepMusic({ ...opts, reactDelayMs: effectiveReactDelay });
  return res;
}

/**
 * Beat 2 combat contact audio: fires immediate attack / shield / pierce / bubble / base-hit SFX.
 * Mirrors live App.tsx combat batching cleanly so shielded base hits play Metal once (+ Base defeated if lethal).
 */
export function playReplayContactHitAudio(hitSfx: ReplayCombatHitSfxPlan): {
  hasPiercingCarryover: boolean;
  baseHitDurationMs: number;
  maxDurationMs: number;
} {
  let maxDurationMs = 0;
  let baseHitDurationMs = 0;

  if (hitSfx.bubbleBreaks > 0) {
    maxDurationMs = Math.max(maxDurationMs, playBubbleBreakSound(hitSfx.bubbleBreaks));
  }

  if (hitSfx.hasPiercingBaseCarryover && hitSfx.piercingUnitHits > 0) {
    const dur = playPiercingUnitImpact({
      unitCount: hitSfx.piercingUnitHits,
      shieldedUnitCount: hitSfx.piercingShieldedUnits,
    });
    return {
      hasPiercingCarryover: true,
      baseHitDurationMs: 0,
      maxDurationMs: Math.max(maxDurationMs, dur),
    };
  }

  const totalShielded =
    hitSfx.shieldedHits + hitSfx.piercingShieldedUnits + (hitSfx.baseHitShielded ? 1 : 0);
  if (totalShielded > 0) {
    const sDur = playShieldedHitSounds(totalShielded);
    maxDurationMs = Math.max(maxDurationMs, sDur);
    if (hitSfx.baseHitShielded) {
      baseHitDurationMs = Math.max(baseHitDurationMs, sDur);
    }
  }

  const normalHits =
    hitSfx.normalUnitHits + Math.max(0, hitSfx.piercingUnitHits - hitSfx.piercingShieldedUnits);
  if (normalHits > 0) {
    maxDurationMs = Math.max(maxDurationMs, playImpactSound(normalHits));
  }

  if (hitSfx.baseHitShielded) {
    if (hitSfx.baseHitLethal) {
      const defDur = playBaseHitSound({ lethal: true, count: 1 });
      baseHitDurationMs = Math.max(baseHitDurationMs, defDur);
      maxDurationMs = Math.max(maxDurationMs, defDur);
      markLethalBaseAudio(defDur);
    }
  } else if (hitSfx.baseHitAmount > 0 || hitSfx.baseHitLethal) {
    const bDur = playBaseHitSound({ lethal: hitSfx.baseHitLethal, count: 1 });
    baseHitDurationMs = Math.max(baseHitDurationMs, bDur);
    maxDurationMs = Math.max(maxDurationMs, bDur);
    if (hitSfx.baseHitLethal) {
      markLethalBaseAudio(bDur);
    }
  }

  return { hasPiercingCarryover: false, baseHitDurationMs, maxDurationMs };
}

/**
 * Delayed piercing carryover SFX (Auracurse + Base hit / Base defeated / Shielded Metal)
 * fired 120ms (scaled) after contact.
 */
export function playReplayPiercingCarryoverAudio(hitSfx: ReplayCombatHitSfxPlan): {
  auraDurationMs: number;
  baseHitDurationMs: number;
} {
  if (hitSfx.baseHitAmount > 0 || hitSfx.baseHitLethal || hitSfx.baseHitShielded) {
    const res = playPiercingBaseImpact({
      lethal: hitSfx.baseHitLethal,
      shielded: hitSfx.baseHitShielded,
      baseCount: 1,
    });
    if (hitSfx.baseHitLethal) {
      markLethalBaseAudio(Math.max(res.auraDurationMs, res.baseHitDurationMs));
    }
    return res;
  }
  return { auraDurationMs: 0, baseHitDurationMs: 0 };
}

/**
 * Delayed 4+ base damage cheer SFX (Pig cheer on Nest 4+ hit, Bird cheer on Castle 4+ hit).
 */
export function playReplayBaseCheerAudio(
  sides: readonly Side[],
  opts?: { wasLethalBase?: boolean }
): number {
  let maxDur = 0;
  for (const s of sides) {
    const d = playBaseCheerSound(s);
    if (d > maxDur) maxDur = d;
  }
  if (opts?.wasLethalBase && maxDur > 0) {
    markLethalBaseAudio(maxDur);
  }
  return maxDur;
}

/**
 * Beat 3 destruction SFX: plays Bird/Pig destroyed sound (Destroy effects already fired Destroyed 1-3 on Beat 1).
 */
export function playReplayDestroyedAudio(
  sides: readonly Side[],
  opts?: { isEffectDestroy?: boolean }
): void {
  if (opts?.isEffectDestroy) {
    playEffectDestroySound(Math.max(1, sides.length));
  }
  if (sides.length > 0) {
    playUnitDestroyedSound(sides);
  }
}
