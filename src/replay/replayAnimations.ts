import type { PublicCard, Side } from '../game/cards';
import type { DisplayBoardState } from '../components/BoardView';
import { buildReplayBoardView } from './replayBoardAdapter';
import type { ReplayData, ReplaySide, ReplaySideSnapshot, ReplayStep } from './replayTypes';

export const REPLAY_LUNGE_TO_CONTACT_MS = 150;
export const REPLAY_LUNGE_HOLD_MS = 700;
export const REPLAY_LUNGE_RETURN_MS = REPLAY_LUNGE_TO_CONTACT_MS + REPLAY_LUNGE_HOLD_MS; // 850ms (matches live A.ATTACK)
export const REPLAY_RETURN_TRANSITION_MS = 0; // Matches live gameplay (no CSS return transition on .card)
export const REPLAY_DESTROY_SETTLE_MS = 60;
export const REPLAY_COMBAT_DESTROY_DELAY_MS =
  REPLAY_LUNGE_RETURN_MS + REPLAY_DESTROY_SETTLE_MS; // 910ms (matches live A.ATTACK + immediate destroy beat)
export const REPLAY_HIT_DESTROY_DELAY_MS = 500; // Matches live A.HIT before destroy on damage kills
export const REPLAY_EFFECT_DESTROY_DELAY_MS = 1280; // Matches live Math.max(450, effDur) before Bird/Pig destroyed
export const REPLAY_SMOKE_DURATION_MS = 880;
export const REPLAY_PIERCE_CARRYOVER_DELAY_MS = 120;
export const REPLAY_BASE_CHEER_DELAY_MS = 380;

export interface ReplayFloatDmgPlan {
  owner: 'me' | 'opp';
  lane?: number;
  isBase?: boolean;
  isHeal?: boolean;
  amount: number;
}

export interface ReplayTrickPopupPlan {
  cardKey: string;
  targetOwner?: 'me' | 'opp';
  targetLane?: number;
  targetBase?: boolean;
}

export interface ReplayDrawEventPlan {
  owner: 'me' | 'opp';
  cardSide: Side;
  uid?: number;
  cardKey?: string;
  cost?: number;
  handIndex: number;
  isSor: boolean;
  srcOwner?: 'me' | 'opp';
  srcLane?: number;
}

export interface ReplayRecallEventPlan {
  owner: 'me' | 'opp';
  lane: number;
  cardKey: string;
  cardSide: Side;
  toOwner: 'me' | 'opp';
  vanished: boolean;
}

export interface ReplayCombatHitSfxPlan {
  normalUnitHits: number;
  shieldedHits: number;
  bubbleBreaks: number;
  piercingUnitHits: number;
  piercingShieldedUnits: number;
  hasPiercingBaseCarryover: boolean;
  baseHitAmount: number;
  baseHitLethal: boolean;
  baseHitShielded: boolean;
  baseHitOwner?: 'me' | 'opp';
}

export interface ReplayStepAnimationPlan {
  enteringUnits: string[];
  enteringSigils: string[];
  bouncedSigils: string[];
  boostedStats: Record<string, { atk?: boolean; hp?: boolean }>;
  combatHitBoosts: Record<string, { atk?: boolean; hp?: boolean }>;
  lungingUnits: Record<string, string>;
  strikeBoard: DisplayBoardState | null;
  contactBoard: DisplayBoardState | null;
  pierceBoard: DisplayBoardState | null;
  impactBoard: DisplayBoardState | null;
  trickPopup: ReplayTrickPopupPlan | null;
  drawEvents: ReplayDrawEventPlan[];
  recallEvents: ReplayRecallEventPlan[];
  floatDamages: ReplayFloatDmgPlan[];
  smokeSlots: string[];
  destroyedSides: Side[];
  hitSfx: ReplayCombatHitSfxPlan | null;
  baseCheerSides: Side[];
  isEffectDestroy: boolean;
  roundBanner: number | null;
  isReactEnter: boolean;
  contactDelayMs: number;
  lungeReturnDelayMs: number;
  destroyDelayMs: number;
  stepDurationMs: number;
}

function toOwner(side: ReplaySide, perspectiveSide: Side): 'me' | 'opp' {
  const engineSide: Side = side === 'pigs' ? 'P' : 'B';
  return engineSide === perspectiveSide ? 'me' : 'opp';
}

function toEngineSide(owner: 'me' | 'opp', perspectiveSide: Side): Side {
  const oppSide: Side = perspectiveSide === 'P' ? 'B' : 'P';
  return owner === 'me' ? perspectiveSide : oppSide;
}

function cloneDisplayBoard(board: DisplayBoardState): DisplayBoardState {
  return {
    me: {
      lanes: board.me.lanes.map((u) => (u ? { ...u } : null)),
      sigils: board.me.sigils.map((s) => (s ? { ...s } : null)),
      hp: board.me.hp,
      discard: [...board.me.discard],
    },
    opp: {
      lanes: board.opp.lanes.map((u) => (u ? { ...u } : null)),
      sigils: board.opp.sigils.map((s) => (s ? { ...s } : null)),
      hp: board.opp.hp,
      discard: [...board.opp.discard],
    },
  };
}

function findUnitInSnap(
  snapSide: ReplaySideSnapshot,
  uid: number
): { lane: number; unit: NonNullable<ReplaySideSnapshot['lanes'][number]> } | null {
  for (let i = 0; i < snapSide.lanes.length; i++) {
    const u = snapSide.lanes[i];
    if (u && u.uid === uid) return { lane: i + 1, unit: u };
  }
  return null;
}

function parseCombatLaneNumber(logLine: string): number | null {
  const m = /^L(\d+):/.exec(logLine.trim());
  if (!m) return null;
  const lane = Number(m[1]);
  return lane >= 1 && lane <= 5 ? lane : null;
}

function parseCombatAttackers(logLine: string): string[] {
  const colonIdx = logLine.indexOf(':');
  if (colonIdx < 0) return [];
  const rest = logLine.slice(colonIdx + 1);
  const swordIdx = rest.indexOf('⚔');
  if (swordIdx < 0) return [];
  const beforeSword = rest.slice(0, swordIdx).trim();
  const segments = beforeSword.split(',');
  const attackSegment = (segments[segments.length - 1] || '').trim();
  if (!attackSegment) return [];
  return attackSegment
    .split('&')
    .map((s) => s.trim())
    .filter(Boolean);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseBonusAttacker(logLine: string): string | null {
  const firstLine = logLine.split('\n')[0].trim();
  const m = /^⚡\s+(?:(?:Rally|Finale|Before combat)\s*·\s*)?(.+?)\s+⚔/.exec(firstLine);
  if (!m) return null;
  return m[1].replace(/\s*\(L\d+\)\s*$/, '').trim();
}

function parseUnitRecall(logLine: string, unitName: string): { recalled: boolean; vanished: boolean } {
  const re = new RegExp(`${escapeRegExp(unitName)}(?:\\s+\\(L\\d+\\))?\\s+↩\\s+(Hand|Deck)`);
  const m = re.exec(logLine);
  if (!m) return { recalled: false, vanished: false };
  return { recalled: true, vanished: m[1] === 'Deck' };
}

function parseBaseDamageFromLog(logLine: string, rSide: ReplaySide): number | null {
  const baseLabel = rSide === 'birds' ? 'Nest' : 'Castle';
  const re = new RegExp(`(?:^|[\\s,→:])${baseLabel}\\s+-(\\d+)❤`, 'g');
  let total = 0;
  let matched = false;
  let m: RegExpExecArray | null;
  while ((m = re.exec(logLine)) !== null) {
    matched = true;
    total += Number(m[1]);
  }
  return matched ? total : null;
}

function isBaseHitShieldedInLog(logLine: string, rSide: ReplaySide): boolean {
  const baseLabel = rSide === 'birds' ? 'Nest' : 'Castle';
  const re = new RegExp(`${baseLabel}\\s+-\\d+❤\\s+\\(Shielded\\)`);
  return re.test(logLine);
}

function parseBaseHealFromLog(logLine: string, rSide: ReplaySide): number | null {
  const baseLabel = rSide === 'birds' ? 'Nest' : 'Castle';
  const re = new RegExp(`(?:^|[\\s,→:])${baseLabel}\\s+\\+(\\d+)❤`, 'g');
  let total = 0;
  let matched = false;
  let m: RegExpExecArray | null;
  while ((m = re.exec(logLine)) !== null) {
    matched = true;
    total += Number(m[1]);
  }
  return matched ? total : null;
}

function parseUnitDamageFromLog(
  logLine: string,
  unitName: string,
  lane: number,
  altLane?: number,
  sideOrderIndex = 0
): number | null {
  const escaped = escapeRegExp(unitName);
  const lanes = altLane != null && altLane !== lane ? `(?:${lane}|${altLane})` : `${lane}`;
  const re = new RegExp(`(?:^|\\n\\s*|,\\s*|:\\s+|→\\s*)${escaped}(?:\\s+\\(L${lanes}\\))?\\s+-(\\d+)❤`, 'g');
  const matches: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(logLine)) !== null) {
    matches.push(Number(m[1]));
  }
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];
  return matches[sideOrderIndex] ?? matches[0];
}

function detectPlayedTrick(
  step: ReplayStep,
  prevStep: ReplayStep,
  perspectiveSide: Side,
  cards: Record<string, PublicCard>
): ReplayTrickPopupPlan | null {
  if (step.sfxCue !== 'card_play') return null;
  if (step.logLine.includes(' ↓ L') || step.logLine.includes('✨ (Use)')) return null;

  const actorSide: ReplaySide =
    step.actor ??
    (step.snapshot.pigs.hand.length < prevStep.snapshot.pigs.hand.length
      ? 'pigs'
      : 'birds');
  const prevHand = prevStep.snapshot[actorSide].hand;
  const curUids = new Set(step.snapshot[actorSide].hand.map((c) => c.uid));
  const spentTrick = prevHand.find((h) => !curUids.has(h.uid) && cards[h.key]?.type === 'trick');
  const fallbackByName =
    spentTrick ??
    prevHand.find((h) => cards[h.key]?.type === 'trick' && step.logLine.includes(h.name));

  if (!fallbackByName) return null;

  const plan: ReplayTrickPopupPlan = { cardKey: fallbackByName.key };
  const arrowIdx = step.logLine.indexOf('→');
  if (arrowIdx >= 0) {
    const targetText = step.logLine.slice(arrowIdx + 1).trim();
    const laneMatch = /\(L(\d+)\)\s*$/.exec(targetText);
    if (laneMatch) {
      const targetLane = Number(laneMatch[1]);
      const targetName = targetText.slice(0, laneMatch.index).trim();
      for (const rSide of ['pigs', 'birds'] as const) {
        const u = prevStep.snapshot[rSide].lanes[targetLane - 1];
        if (u && u.name === targetName) {
          plan.targetOwner = toOwner(rSide, perspectiveSide);
          plan.targetLane = targetLane;
          break;
        }
      }
      if (!plan.targetOwner) {
        const oppSide: ReplaySide = actorSide === 'pigs' ? 'birds' : 'pigs';
        if (prevStep.snapshot[oppSide].lanes[targetLane - 1]) {
          plan.targetOwner = toOwner(oppSide, perspectiveSide);
          plan.targetLane = targetLane;
        } else if (prevStep.snapshot[actorSide].lanes[targetLane - 1]) {
          plan.targetOwner = toOwner(actorSide, perspectiveSide);
          plan.targetLane = targetLane;
        }
      }
    } else if (targetText === 'Nest' || targetText === 'Castle') {
      const targetSide: ReplaySide = targetText === 'Nest' ? 'birds' : 'pigs';
      plan.targetOwner = toOwner(targetSide, perspectiveSide);
      plan.targetBase = true;
    }
  }
  return plan;
}

function estimateCombatAudioEndMs(
  hitSfx: ReplayCombatHitSfxPlan | null,
  baseCheerSides: readonly Side[]
): number {
  if (!hitSfx) return 0;
  const contactMs = REPLAY_LUNGE_TO_CONTACT_MS;
  const baseDur = hitSfx.baseHitLethal
    ? 1278
    : hitSfx.baseHitShielded
      ? 909
      : hitSfx.baseHitAmount > 0
        ? 686
        : 0;
  const immediateDur = Math.max(
    hitSfx.bubbleBreaks > 0 ? 320 : 0,
    hitSfx.shieldedHits > 0 || (!hitSfx.hasPiercingBaseCarryover && hitSfx.baseHitShielded) ? 909 : 0,
    hitSfx.normalUnitHits > 0 ? 180 : 0,
    !hitSfx.hasPiercingBaseCarryover ? baseDur : 0,
    hitSfx.hasPiercingBaseCarryover && hitSfx.piercingUnitHits > 0 ? 952 : 0
  );
  const pierceEnd = hitSfx.hasPiercingBaseCarryover
    ? contactMs + REPLAY_PIERCE_CARRYOVER_DELAY_MS + Math.max(1705, baseDur)
    : 0;
  const cheerDur = baseCheerSides.includes('B') ? 1965 : baseCheerSides.length > 0 ? 877 : 0;
  const baseStart = hitSfx.hasPiercingBaseCarryover
    ? contactMs + REPLAY_PIERCE_CARRYOVER_DELAY_MS
    : contactMs;
  const cheerEnd = cheerDur > 0 ? baseStart + Math.max(320, baseDur) + cheerDur : 0;
  return Math.max(contactMs + immediateDur, pierceEnd, cheerEnd);
}

export function deriveReplayStepAnimations(
  replay: ReplayData,
  stepIndex: number,
  prevStepIndex: number | undefined,
  perspectiveSide: Side,
  cards: Record<string, PublicCard>
): ReplayStepAnimationPlan {
  const empty: ReplayStepAnimationPlan = {
    enteringUnits: [],
    enteringSigils: [],
    bouncedSigils: [],
    boostedStats: {},
    combatHitBoosts: {},
    lungingUnits: {},
    strikeBoard: null,
    contactBoard: null,
    pierceBoard: null,
    impactBoard: null,
    trickPopup: null,
    drawEvents: [],
    recallEvents: [],
    floatDamages: [],
    smokeSlots: [],
    destroyedSides: [],
    hitSfx: null,
    baseCheerSides: [],
    isEffectDestroy: false,
    roundBanner: null,
    isReactEnter: false,
    contactDelayMs: 0,
    lungeReturnDelayMs: 0,
    destroyDelayMs: 0,
    stepDurationMs: 750,
  };

  if (prevStepIndex == null || stepIndex <= prevStepIndex) {
    return empty;
  }

  const step = replay.steps[stepIndex];
  const prevStep = replay.steps[prevStepIndex];
  if (!step || !prevStep) return empty;

  const enteringUnits: string[] = [];
  const enteringSigils: string[] = [];
  const bouncedSigils: string[] = [];
  const boostedStats: Record<string, { atk?: boolean; hp?: boolean }> = {};
  const combatHitBoosts: Record<string, { atk?: boolean; hp?: boolean }> = {};
  const lungingUnits: Record<string, string> = {};
  const floatDamages: ReplayFloatDmgPlan[] = [];
  const smokeSlots: string[] = [];
  const destroyedSides: Side[] = [];
  const drawEvents: ReplayDrawEventPlan[] = [];
  const recallEvents: ReplayRecallEventPlan[] = [];
  const deadSlotSnapshots = new Map<string, { rSide: ReplaySide; lane: number; prevLane: number; hadDamage: boolean }>();

  let strikeBoard: DisplayBoardState | null = null;
  let contactBoard: DisplayBoardState | null = null;
  let pierceBoard: DisplayBoardState | null = null;
  let impactBoard: DisplayBoardState | null = null;

  const combatLane = step.phase === 'combat' ? parseCombatLaneNumber(step.logLine) : null;
  const isBonusCombat = combatLane == null && step.sfxCue === 'combat' && step.logLine.includes('⚔');

  const recordedUnitDamages = new Map<string, number>();
  const recordedBaseDamages = new Map<ReplaySide, number>();
  if (step.damages) {
    for (const d of step.damages) {
      if (d.amount <= 0) continue;
      if (d.isBase) {
        recordedBaseDamages.set(d.side, (recordedBaseDamages.get(d.side) ?? 0) + d.amount);
      } else if (d.lane != null) {
        const key = `${d.side}:${d.lane}`;
        recordedUnitDamages.set(key, (recordedUnitDamages.get(key) ?? 0) + d.amount);
      }
    }
  }
  const consumedRecordedUnits = new Set<string>();
  const firstPlayer = step.snapshot.firstPlayer;
  const popBubbleSlotKeys = new Set<string>();

  // 1. Detect entering units, stat boosts, damage, recalls, and destroyed slots
  for (const rSide of ['pigs', 'birds'] as const) {
    const owner = toOwner(rSide, perspectiveSide);
    const engineSide = toEngineSide(owner, perspectiveSide);
    const prevSideSnap = prevStep.snapshot[rSide];
    const curSideSnap = step.snapshot[rSide];
    const sideOrderIndex = rSide === firstPlayer ? 0 : 1;

    for (let i = 0; i < curSideSnap.lanes.length; i++) {
      const lane = i + 1;
      const slotKey = `${owner}:${lane}`;
      const prevU = prevSideSnap.lanes[i];
      const curU = curSideSnap.lanes[i];

      if (curU) {
        const prevLoc = findUnitInSnap(prevSideSnap, curU.uid);
        const recKey = `${rSide}:${lane}`;
        const recDmg = recordedUnitDamages.get(recKey);
        if (!prevLoc) {
          enteringUnits.push(slotKey);
          if (recDmg != null && recDmg > 0) {
            consumedRecordedUnits.add(recKey);
            floatDamages.push({ owner, lane, amount: recDmg });
          }
        } else {
          const movedLanes = prevLoc.lane !== lane;
          const altLane = movedLanes ? prevLoc.lane : undefined;
          const atkChanged = curU.atk !== prevLoc.unit.atk;
          const hpIncreased = curU.hp > prevLoc.unit.hp;
          const hpDecreased = curU.hp < prevLoc.unit.hp;
          const hadBubbleBefore = prevLoc.unit.traits.includes('bubble');
          const lostBubble = hadBubbleBefore && !curU.traits.includes('bubble');
          if (lostBubble) popBubbleSlotKeys.add(slotKey);

          const isCombatStep = combatLane != null || isBonusCombat;
          if (atkChanged || hpIncreased || (!isCombatStep && hpDecreased && curU.hp > 0)) {
            boostedStats[slotKey] = {
              ...(atkChanged ? { atk: true } : {}),
              ...(hpIncreased || (!isCombatStep && hpDecreased && curU.hp > 0) ? { hp: true } : {}),
            };
          }
          if (isCombatStep && hpDecreased && curU.hp > 0) {
            combatHitBoosts[slotKey] = { hp: true };
          }

          if (recDmg != null && recDmg > 0) {
            consumedRecordedUnits.add(recKey);
            floatDamages.push({ owner, lane, amount: recDmg });
          } else if (hpDecreased) {
            const parsed = parseUnitDamageFromLog(step.logLine, curU.name, lane, altLane, sideOrderIndex);
            const nonHitHpChange =
              (step.logLine.includes('Cleared Hp') || /\bSet\b/.test(step.logLine)) && parsed == null;
            if (!nonHitHpChange) {
              floatDamages.push({
                owner,
                lane,
                amount: parsed ?? prevLoc.unit.hp - curU.hp,
              });
            }
          } else if (!isCombatStep) {
            const parsed = parseUnitDamageFromLog(step.logLine, curU.name, lane, altLane, sideOrderIndex);
            if (parsed === 0 || (lostBubble && step.logLine.includes('Bubble popped'))) {
              floatDamages.push({
                owner,
                lane,
                amount: 0,
              });
            }
          }
        }
      } else if (prevU) {
        const movedElsewhere = curSideSnap.lanes.some((u) => u && u.uid === prevU.uid);
        const recallInfo = parseUnitRecall(step.logLine, prevU.name);
        if (recallInfo.recalled && !movedElsewhere) {
          recallEvents.push({
            owner,
            lane,
            cardKey: prevU.copiedKey || prevU.key,
            cardSide: engineSide,
            toOwner: owner,
            vanished: recallInfo.vanished,
          });
        } else if (!movedElsewhere) {
          // If Guard intercepted into combatLane and died there, render 0❤ & smoke in combatLane
          const interceptedToCombat =
            combatLane != null &&
            combatLane !== lane &&
            (step.logLine.includes(`${prevU.name} ↩ L${combatLane}`) ||
              step.logLine.includes(`${prevU.name} L${lane} → L${combatLane}`));
          const visualLane = interceptedToCombat ? combatLane : lane;
          const visualSlotKey = `${owner}:${visualLane}`;
          const recVisualKey = `${rSide}:${visualLane}`;
          const recPrevKey = `${rSide}:${lane}`;
          const recDmg = recordedUnitDamages.get(recVisualKey) ?? recordedUnitDamages.get(recPrevKey);
          const parsed =
            recDmg != null && recDmg > 0
              ? recDmg
              : parseUnitDamageFromLog(step.logLine, prevU.name, lane, visualLane, sideOrderIndex);
          const legacyZeroHpRe = new RegExp(
            `(?:^|\\n\\s*|,\\s*|:\\s+|→\\s*)${escapeRegExp(prevU.name)}(?:\\s+\\(L(?:${lane}|${visualLane})\\))?\\s+→\\s*\\d+⬟\\|0❤`
          );
          const hadDamage =
            (recDmg != null && recDmg > 0) ||
            parsed != null ||
            combatLane != null ||
            isBonusCombat ||
            legacyZeroHpRe.test(step.logLine);

          if (recDmg != null && recDmg > 0) {
            consumedRecordedUnits.add(
              recordedUnitDamages.has(recVisualKey) ? recVisualKey : recPrevKey
            );
            floatDamages.push({
              owner,
              lane: visualLane,
              amount: recDmg,
            });
          } else {
            const dmgAmt = parsed ?? prevU.hp;
            if (hadDamage && dmgAmt > 0) {
              floatDamages.push({
                owner,
                lane: visualLane,
                amount: dmgAmt,
              });
            }
          }
          smokeSlots.push(visualSlotKey);
          destroyedSides.push(engineSide);
          deadSlotSnapshots.set(visualSlotKey, {
            rSide,
            lane: visualLane,
            prevLane: lane,
            hadDamage,
          });
        }
      }
    }

    // Sigils enter & countdown/progress bounce
    for (let s = 0; s < curSideSnap.sigils.length; s++) {
      const prevSig = prevSideSnap.sigils[s];
      const curSig = curSideSnap.sigils[s];
      if (!curSig) continue;
      const sigKey = `${owner}:${s}`;
      if (!prevSig || prevSig.uid !== curSig.uid || prevSig.key !== curSig.key) {
        enteringSigils.push(sigKey);
      } else if (prevSig.cd !== curSig.cd || prevSig.progress !== curSig.progress) {
        bouncedSigils.push(sigKey);
      }
    }

    // Base HP changes (exact pre-clamp damage first, then snapshot diff)
    const recordedBaseDmg = recordedBaseDamages.get(rSide);
    const parsedBaseDmg = recordedBaseDmg == null ? parseBaseDamageFromLog(step.logLine, rSide) : null;
    const resolvedBaseDmg =
      recordedBaseDmg != null && recordedBaseDmg > 0
        ? recordedBaseDmg
        : parsedBaseDmg != null && parsedBaseDmg > 0
          ? parsedBaseDmg
          : curSideSnap.hp < prevSideSnap.hp
            ? prevSideSnap.hp - curSideSnap.hp
            : 0;

    if (resolvedBaseDmg > 0) {
      floatDamages.push({
        owner,
        isBase: true,
        amount: resolvedBaseDmg,
      });
    } else if (parsedBaseDmg === 0 || isBaseHitShieldedInLog(step.logLine, rSide)) {
      floatDamages.push({
        owner,
        isBase: true,
        amount: 0,
      });
    }

    const parsedBaseHeal = parseBaseHealFromLog(step.logLine, rSide);
    const resolvedBaseHeal =
      parsedBaseHeal != null && parsedBaseHeal > 0
        ? parsedBaseHeal
        : resolvedBaseDmg === 0 && curSideSnap.hp > prevSideSnap.hp
          ? curSideSnap.hp - prevSideSnap.hp
          : 0;
    if (resolvedBaseHeal > 0) {
      floatDamages.push({
        owner,
        isBase: true,
        isHeal: true,
        amount: resolvedBaseHeal,
      });
    }
  }

  for (const [recKey, amt] of recordedUnitDamages.entries()) {
    if (consumedRecordedUnits.has(recKey) || amt <= 0) continue;
    const [rSideStr, laneStr] = recKey.split(':');
    const rSide = rSideStr as ReplaySide;
    const lane = Number(laneStr);
    const owner = toOwner(rSide, perspectiveSide);
    if (!floatDamages.some((f) => !f.isBase && f.owner === owner && f.lane === lane)) {
      floatDamages.push({ owner, lane, amount: amt });
    }
  }

  // Card draw slide plan (matches App.tsx spawnDrawAnimation)
  if (step.sfxCue === 'card_draw') {
    const isSor = step.phase === 'round_start';
    const srcMatch = /^⚡\s+.+?\(L(\d+)\)/.exec(step.logLine);
    const srcLane = srcMatch ? Number(srcMatch[1]) : undefined;
    const srcOwner = step.actor ? toOwner(step.actor, perspectiveSide) : undefined;
    for (const rSide of ['pigs', 'birds'] as const) {
      const owner = toOwner(rSide, perspectiveSide);
      const cardSide = toEngineSide(owner, perspectiveSide);
      const prevUids = new Set(prevStep.snapshot[rSide].hand.map((c) => c.uid));
      step.snapshot[rSide].hand.forEach((c, idx) => {
        if (!prevUids.has(c.uid)) {
          drawEvents.push({
            owner,
            cardSide,
            uid: c.uid,
            cardKey: c.key,
            cost: c.cost,
            handIndex: idx,
            isSor,
            ...(srcLane != null && srcOwner ? { srcOwner, srcLane } : {}),
          });
        }
      });
    }
    if (drawEvents.length === 0) {
      const targetSide: ReplaySide = step.actor ?? 'pigs';
      const owner = toOwner(targetSide, perspectiveSide);
      const cardSide = toEngineSide(owner, perspectiveSide);
      const drewIdx = step.logLine.indexOf('drew ');
      const count =
        drewIdx >= 0
          ? Math.max(1, step.logLine.slice(drewIdx + 5).split(',').map((s) => s.trim()).filter(Boolean).length)
          : 1;
      for (let d = 0; d < count; d++) {
        drawEvents.push({ owner, cardSide, handIndex: d, isSor });
      }
    }
  }

  // 2. Detect Attack / Lunge animations for combat_lane and bonusAttack steps
  let hitSfx: ReplayCombatHitSfxPlan | null = null;
  const piercingBaseOwners = new Set<'me' | 'opp'>();

  if (combatLane != null) {
    const attackers = parseCombatAttackers(step.logLine);
    if (attackers.length > 0) {
      const prevBoard = buildReplayBoardView(replay, prevStepIndex, perspectiveSide, cards).displayBoard;
      const laneIdx = combatLane - 1;
      const attackingSides: ReplaySide[] = [];

      const checkAndSetLunge = (rSide: ReplaySide) => {
        const oppSide: ReplaySide = rSide === 'pigs' ? 'birds' : 'pigs';
        const owner = toOwner(rSide, perspectiveSide);
        let u = prevStep.snapshot[rSide].lanes[laneIdx];
        if (!u) {
          const curU = step.snapshot[rSide].lanes[laneIdx];
          if (curU) {
            u = curU;
            const curBoard = buildReplayBoardView(replay, stepIndex, perspectiveSide, cards).displayBoard;
            prevBoard[owner].lanes[laneIdx] = curBoard[owner].lanes[laneIdx];
          } else {
            const movedIdx = prevStep.snapshot[rSide].lanes.findIndex(
              (cand, idx) =>
                cand &&
                attackers.includes(cand.name) &&
                idx !== laneIdx &&
                !step.snapshot[rSide].lanes[idx]
            );
            if (movedIdx >= 0) {
              u = prevStep.snapshot[rSide].lanes[movedIdx];
              prevBoard[owner].lanes[laneIdx] = prevBoard[owner].lanes[movedIdx];
              prevBoard[owner].lanes[movedIdx] = null;
            }
          }
        }
        if (!u) return;
        const unitName = u.name || cards[u.copiedKey || u.key]?.name;
        const matchesAttacker =
          (unitName && attackers.includes(unitName)) || attackers.length >= 2;
        if (!matchesAttacker) return;
        attackingSides.push(rSide);

        const hadOppInPrev = !!prevStep.snapshot[oppSide].lanes[laneIdx];
        const hasOppInCur = !!step.snapshot[oppSide].lanes[laneIdx];
        const oppInterceptedAndDied = deadSlotSnapshots.has(`${toOwner(oppSide, perspectiveSide)}:${combatLane}`);
        const targetIsUnit = hadOppInPrev || hasOppInCur || oppInterceptedAndDied;
        const cls = targetIsUnit
          ? owner === 'me'
            ? 'headbutt-up'
            : 'headbutt-down'
          : owner === 'me'
            ? 'headbutt-castle'
            : 'headbutt-nest';
        lungingUnits[`${owner}:${combatLane}`] = cls;
      };
      checkAndSetLunge('pigs');
      checkAndSetLunge('birds');

      if (Object.keys(lungingUnits).length > 0) {
        strikeBoard = prevBoard;

        // Synthesize zero-damage float popups on shielded/bubble surviving defenders when hit
        let normalUnitHits = 0;
        let shieldedHits = 0;
        let bubbleBreaks = 0;
        let piercingUnitHits = 0;
        let piercingShieldedUnits = 0;
        let hasPiercingBaseCarryover = false;
        let baseHitAmount = 0;
        let baseHitLethal = false;
        let baseHitShielded = false;
        let baseHitOwner: 'me' | 'opp' | undefined;

        for (const atkSide of attackingSides) {
          const defSide: ReplaySide = atkSide === 'pigs' ? 'birds' : 'pigs';
          const defOwner = toOwner(defSide, perspectiveSide);
          const atkU =
            prevStep.snapshot[atkSide].lanes[laneIdx] ??
            step.snapshot[atkSide].lanes[laneIdx];
          const atkAmt = atkU?.atk ?? 0;
          const atkPiercing = !!atkU?.traits.includes('piercing');

          // Find defending unit in this lane (either pre-step, moved in, or intercepted-and-died)
          const deadDef = deadSlotSnapshots.get(`${defOwner}:${combatLane}`);
          const defU =
            prevStep.snapshot[defSide].lanes[laneIdx] ??
            (deadDef ? prevStep.snapshot[defSide].lanes[deadDef.prevLane - 1] : null) ??
            step.snapshot[defSide].lanes[laneIdx];

          if (defU) {
            const defCurU = step.snapshot[defSide].lanes[laneIdx];
            const hadBubble = defU.traits.includes('bubble');
            const poppedBubble =
              hadBubble &&
              (step.logLine.includes(`${defU.name} Bubble popped`) ||
                step.logLine.includes(`${defU.name} (L${combatLane}) Bubble popped`) ||
                (step.logLine.includes(`${defU.name} →`) && step.logLine.includes('(Bubble)')) ||
                (defCurU != null && !defCurU.traits.includes('bubble') && atkAmt > 0));
            const defShielded = defU.traits.includes('shielded') || step.logLine.includes(`${defU.name} -0❤ (Shielded)`);
            const defDamaged = !defCurU || defCurU.hp < defU.hp;

            if (poppedBubble) {
              bubbleBreaks++;
              popBubbleSlotKeys.add(`${defOwner}:${combatLane}`);
              if (!floatDamages.some((f) => !f.isBase && f.owner === defOwner && f.lane === combatLane)) {
                floatDamages.push({ owner: defOwner, lane: combatLane, amount: 0 });
              }
            } else if (atkAmt > 0 || defDamaged) {
              if (atkPiercing) {
                piercingUnitHits++;
                if (defShielded) piercingShieldedUnits++;
              } else if (defShielded) {
                shieldedHits++;
                if (!floatDamages.some((f) => !f.isBase && f.owner === defOwner && f.lane === combatLane)) {
                  floatDamages.push({ owner: defOwner, lane: combatLane, amount: 0 });
                }
              } else if (defDamaged) {
                normalUnitHits++;
              }
            }

            const preClampBaseDmg =
              recordedBaseDamages.get(defSide) ??
              floatDamages.find((f) => f.isBase && !f.isHeal && f.owner === defOwner)?.amount ??
              Math.max(0, prevStep.snapshot[defSide].hp - step.snapshot[defSide].hp);
            if (preClampBaseDmg > 0 || isBaseHitShieldedInLog(step.logLine, defSide)) {
              baseHitAmount += preClampBaseDmg;
              baseHitLethal = baseHitLethal || step.snapshot[defSide].hp <= 0;
              baseHitShielded = baseHitShielded || isBaseHitShieldedInLog(step.logLine, defSide);
              baseHitOwner = defOwner;
              if (atkPiercing) {
                hasPiercingBaseCarryover = true;
                piercingBaseOwners.add(defOwner);
              }
            }
          } else {
            const preClampBaseDmg =
              recordedBaseDamages.get(defSide) ??
              floatDamages.find((f) => f.isBase && !f.isHeal && f.owner === defOwner)?.amount ??
              Math.max(0, prevStep.snapshot[defSide].hp - step.snapshot[defSide].hp);
            const baseShieldZero = isBaseHitShieldedInLog(step.logLine, defSide);
            if (preClampBaseDmg > 0 || step.logLine.includes('(blocked)') || baseShieldZero) {
              baseHitAmount += Math.max(0, preClampBaseDmg);
              baseHitLethal = baseHitLethal || step.snapshot[defSide].hp <= 0;
              baseHitShielded = baseHitShielded || baseShieldZero;
              baseHitOwner = defOwner;
            }
          }
        }

        hitSfx = {
          normalUnitHits,
          shieldedHits,
          bubbleBreaks,
          piercingUnitHits,
          piercingShieldedUnits,
          hasPiercingBaseCarryover,
          baseHitAmount,
          baseHitLethal,
          baseHitShielded,
          baseHitOwner,
        };
      }
    }
  } else if (isBonusCombat) {
    const attackerName = parseBonusAttacker(step.logLine);
    if (attackerName) {
      const prevBoard = buildReplayBoardView(replay, prevStepIndex, perspectiveSide, cards).displayBoard;
      let normalUnitHits = 0;
      let shieldedHits = 0;
      let bubbleBreaks = 0;
      let baseHitAmount = 0;
      let baseHitLethal = false;
      let baseHitShielded = false;
      let baseHitOwner: 'me' | 'opp' | undefined;

      for (const rSide of ['pigs', 'birds'] as const) {
        const owner = toOwner(rSide, perspectiveSide);
        const oppSide: ReplaySide = rSide === 'pigs' ? 'birds' : 'pigs';
        const defOwner = toOwner(oppSide, perspectiveSide);
        for (let i = 0; i < prevStep.snapshot[rSide].lanes.length; i++) {
          const u = prevStep.snapshot[rSide].lanes[i];
          if (u && u.name === attackerName && !u.stunned) {
            const lane = i + 1;
            const oppUnit = prevStep.snapshot[oppSide].lanes[i];
            const targetIsUnit = !!oppUnit || (step.snapshot[oppSide].hp === prevStep.snapshot[oppSide].hp && !isBaseHitShieldedInLog(step.logLine, oppSide));
            lungingUnits[`${owner}:${lane}`] = targetIsUnit
              ? owner === 'me'
                ? 'headbutt-up'
                : 'headbutt-down'
              : owner === 'me'
                ? 'headbutt-castle'
                : 'headbutt-nest';
            if (oppUnit) {
              if (oppUnit.traits.includes('bubble')) {
                bubbleBreaks++;
                popBubbleSlotKeys.add(`${defOwner}:${lane}`);
              } else if (oppUnit.traits.includes('shielded')) {
                shieldedHits++;
              } else {
                normalUnitHits++;
              }
            } else {
              const preClampBaseDmg =
                recordedBaseDamages.get(oppSide) ??
                floatDamages.find((f) => f.isBase && !f.isHeal && f.owner === defOwner)?.amount ??
                Math.max(0, prevStep.snapshot[oppSide].hp - step.snapshot[oppSide].hp);
              const baseShieldZero = isBaseHitShieldedInLog(step.logLine, oppSide);
              if (preClampBaseDmg > 0 || baseShieldZero) {
                baseHitAmount += Math.max(0, preClampBaseDmg);
                baseHitLethal = baseHitLethal || step.snapshot[oppSide].hp <= 0;
                baseHitShielded = baseHitShielded || baseShieldZero;
                baseHitOwner = defOwner;
              }
            }
          }
        }
      }
      if (Object.keys(lungingUnits).length > 0) {
        strikeBoard = prevBoard;
        hitSfx = {
          normalUnitHits,
          shieldedHits,
          bubbleBreaks,
          piercingUnitHits: 0,
          piercingShieldedUnits: 0,
          hasPiercingBaseCarryover: false,
          baseHitAmount,
          baseHitLethal,
          baseHitShielded,
          baseHitOwner,
        };
      }
    }
  }

  // 3. Build intermediate boards:
  //    - contactBoard (t=150ms): pops Bubble & updates non-piercing Base HP (Unit HPs & Piercing Base HP remain untouched until return/carryover!)
  //    - pierceBoard (t=270ms): updates Piercing Base HP too
  //    - impactBoard (t=850ms return or non-combat Beat 1): updates Unit HPs (keeps defeated units visible at 0❤ until Beat 3)
  const hasLunges = Object.keys(lungingUnits).length > 0;
  const hasDestruction = smokeSlots.length > 0;

  if (hasLunges || hasDestruction) {
    const curBoard = buildReplayBoardView(replay, stepIndex, perspectiveSide, cards).displayBoard;
    const prevBoardForStages =
      strikeBoard ?? buildReplayBoardView(replay, prevStepIndex, perspectiveSide, cards).displayBoard;

    if (hasLunges && strikeBoard) {
      const cBoard = cloneDisplayBoard(prevBoardForStages);
      for (const slotKey of popBubbleSlotKeys) {
        const [ow, lnStr] = slotKey.split(':');
        const laneIdx = Number(lnStr) - 1;
        const ownerKey = ow as 'me' | 'opp';
        if (cBoard[ownerKey].lanes[laneIdx]) {
          cBoard[ownerKey].lanes[laneIdx] = { ...cBoard[ownerKey].lanes[laneIdx]!, bubble: false };
        }
      }
      for (const ownerKey of ['me', 'opp'] as const) {
        if (!piercingBaseOwners.has(ownerKey) && curBoard[ownerKey].hp < cBoard[ownerKey].hp) {
          cBoard[ownerKey].hp = curBoard[ownerKey].hp;
        }
      }
      contactBoard = cBoard;

      if (hitSfx?.hasPiercingBaseCarryover) {
        const pBoard = cloneDisplayBoard(cBoard);
        for (const ownerKey of piercingBaseOwners) {
          pBoard[ownerKey].hp = curBoard[ownerKey].hp;
        }
        pierceBoard = pBoard;
      }
    }

    if (hasDestruction) {
      for (const [, info] of deadSlotSnapshots.entries()) {
        const owner = toOwner(info.rSide, perspectiveSide);
        const targetIdx = info.lane - 1;
        const sourceIdx = info.prevLane - 1;
        const dyingUnit =
          prevBoardForStages[owner].lanes[targetIdx] ??
          prevBoardForStages[owner].lanes[sourceIdx];
        if (dyingUnit && !curBoard[owner].lanes[targetIdx]) {
          curBoard[owner].lanes[targetIdx] = {
            ...dyingUnit,
            hp: info.hadDamage ? 0 : dyingUnit.hp,
            bubble: false,
          };
        }
      }
    }
    impactBoard = curBoard;
  }

  // 4. Detect Trick card popups
  const trickPopup = detectPlayedTrick(step, prevStep, perspectiveSide, cards);

  // 5. Compute base cheer sides (4+ Nest damage -> Pigs cheer, 4+ Castle damage -> Birds cheer),
  //    Round Start banner, and React splash
  const baseCheerSides: Side[] = [];
  const nestOwner = toOwner('birds', perspectiveSide);
  const castleOwner = toOwner('pigs', perspectiveSide);
  const nestDrop =
    recordedBaseDamages.get('birds') ??
    floatDamages.find((f) => f.isBase && !f.isHeal && f.owner === nestOwner)?.amount ??
    prevStep.snapshot.birds.hp - step.snapshot.birds.hp;
  const castleDrop =
    recordedBaseDamages.get('pigs') ??
    floatDamages.find((f) => f.isBase && !f.isHeal && f.owner === castleOwner)?.amount ??
    prevStep.snapshot.pigs.hp - step.snapshot.pigs.hp;
  if (nestDrop >= 4) baseCheerSides.push('P');
  if (castleDrop >= 4) baseCheerSides.push('B');

  const roundBanner =
    (step.isRoundStart || step.sfxCue === 'round_start') && step.round > 0 ? step.round : null;
  const isReactEnter = step.logLine.includes('Enters React!');

  // 6. Compute step beat delays & auto-playback hold duration (matching live App.tsx 1:1)
  const anyByEffectUnitDeath = Array.from(deadSlotSnapshots.values()).some((d) => !d.hadDamage);
  const anySigilExpiredOrDestroyed =
    prevStep.snapshot.pigs.sigils.some((s, idx) => s && step.snapshot.pigs.sigils[idx]?.uid !== s.uid) ||
    prevStep.snapshot.birds.sigils.some((s, idx) => s && step.snapshot.birds.sigils[idx]?.uid !== s.uid);
  const isEffectDestroy = !hasLunges && hasDestruction && (anyByEffectUnitDeath || anySigilExpiredOrDestroyed);

  const contactDelayMs = hasLunges ? REPLAY_LUNGE_TO_CONTACT_MS : 0;
  const lungeReturnDelayMs = hasLunges ? REPLAY_LUNGE_RETURN_MS : 0;
  const combatAudioEndMs = hasLunges ? estimateCombatAudioEndMs(hitSfx, baseCheerSides) : 0;
  const destroyDelayMs = hasDestruction
    ? hasLunges
      ? Math.max(REPLAY_COMBAT_DESTROY_DELAY_MS, combatAudioEndMs)
      : isEffectDestroy
        ? REPLAY_EFFECT_DESTROY_DELAY_MS
        : REPLAY_HIT_DESTROY_DELAY_MS
    : 0;

  const anyBaseLethal =
    (prevStep.snapshot.birds.hp > 0 && step.snapshot.birds.hp <= 0) ||
    (prevStep.snapshot.pigs.hp > 0 && step.snapshot.pigs.hp <= 0);
  const nonCombatBaseHitDur = anyBaseLethal
    ? 1278
    : prevStep.snapshot.birds.hp > step.snapshot.birds.hp ||
        prevStep.snapshot.pigs.hp > step.snapshot.pigs.hp
      ? (isBaseHitShieldedInLog(step.logLine, 'birds') || isBaseHitShieldedInLog(step.logLine, 'pigs') ? 909 : 686)
      : 0;
  const cheerDur = baseCheerSides.includes('B') ? 1965 : baseCheerSides.length > 0 ? 877 : 0;
  const nonCombatCheerEnd =
    baseCheerSides.length > 0 ? Math.max(320, nonCombatBaseHitDur) + cheerDur : 0;

  let stepDurationMs = 750;
  if (hasLunges && hasDestruction) {
    stepDurationMs = destroyDelayMs + REPLAY_SMOKE_DURATION_MS + 250;
  } else if (hasLunges) {
    stepDurationMs = Math.max(1400, lungeReturnDelayMs + 370, combatAudioEndMs + 180);
  } else if (hasDestruction) {
    stepDurationMs = Math.max(destroyDelayMs + REPLAY_SMOKE_DURATION_MS + 200, nonCombatCheerEnd + 150, anyBaseLethal ? 1450 : 0);
  } else if (isReactEnter) {
    stepDurationMs = 1150;
  } else if (roundBanner != null) {
    stepDurationMs = 1250;
  } else if (drawEvents.length > 0) {
    const isSor = drawEvents.some((d) => d.isSor);
    const meCount = drawEvents.filter((d) => d.owner === 'me').length;
    const oppCount = drawEvents.filter((d) => d.owner === 'opp').length;
    const maxPerSide = Math.max(meCount, oppCount, 1);
    stepDurationMs = isSor ? 760 : 680 + Math.max(0, maxPerSide - 1) * 150;
  } else if (step.logLine.startsWith('⏰')) {
    const prevCombat = prevStep.phase === 'combat';
    stepDurationMs = Math.max(
      prevCombat ? 1000 : 520,
      anySigilExpiredOrDestroyed ? (prevCombat ? 1327 : 720) : 0
    );
  } else if (anyBaseLethal || nonCombatCheerEnd > 0) {
    stepDurationMs = Math.max(900, nonCombatBaseHitDur + 180, nonCombatCheerEnd + 150);
  } else if (recallEvents.length > 0) {
    stepDurationMs = 600;
  } else if (trickPopup != null) {
    stepDurationMs = 900;
  } else if (enteringUnits.length > 0 || enteringSigils.length > 0) {
    stepDurationMs = 800;
  }

  return {
    enteringUnits,
    enteringSigils,
    bouncedSigils,
    boostedStats,
    combatHitBoosts,
    lungingUnits,
    strikeBoard,
    contactBoard,
    pierceBoard,
    impactBoard,
    trickPopup,
    drawEvents,
    recallEvents,
    floatDamages,
    smokeSlots,
    destroyedSides,
    hitSfx,
    baseCheerSides,
    isEffectDestroy,
    roundBanner,
    isReactEnter,
    contactDelayMs,
    lungeReturnDelayMs,
    destroyDelayMs,
    stepDurationMs,
  };
}
