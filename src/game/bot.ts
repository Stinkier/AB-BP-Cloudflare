import { TOKEN_SPECS, type CardDef, type Side } from './cards';
import { getActiveCatalog } from '../data/v4PreviewOverrides';

const activeCards = (ctx?: { isV4Preview?: boolean } | null): Record<string, CardDef> => getActiveCatalog(Boolean(ctx?.isV4Preview));
import { other, RULES, type ActionInput, type HandCardView, type PendingOption, type PlayerView } from './engine';
import { resolveBotDeckProfile, type BotDeckProfile } from './botDecks';
import {
  cloneSim,
  simApplyAtkMod,
  simApplyPlay,
  simApplyTargetDamage,
  simApplyUseSigil,
  simCheckDeaths,
  simCombatAndRoundEnd,
  simCostOf,
  simDamageBase,
  simDamageUnit,
  simEffAtk,
  simEffHp,
  simFromView,
  simHasSigil,
  simHealBaseCapped,
  simIsPiercing,
  simIsShielded,
  simLegalLanes,
  simTaskValue,
  simUnitOngoingThreat,
  simUnitsOf,
  type SimAction,
  type SimSigil,
  type SimState,
  type SimUnit,
} from './botSim';

export interface BotDecisionOptions {
  deckId?: string;
  deckList?: [string, number][];
  deckProfile?: BotDeckProfile;
}

const WIN_SCORE = 100000;
const LOSS_SCORE = -100000;
const DRAW_SCORE = -8000;

const COMBO_ENABLERS = new Set([
  'boulder_bros',
  'energize',
  'calvin_swine',
  'turbo_charge',
  'vigorous_training',
  'graveyard',
  'pig_pen',
  'chemist_pig',
  'red',
  'spies',
  'small_pig',
  'stick_pig',
  'luca',
  'egg_bomb',
  'dynamite',
  'allaka_bam',
  'cloud_city',
  'hockey_matilda',
  'general_grunter',
]);

const PROACTIVE_NON_COMBAT_SIGILS = new Set([
  'mating_season',
  'nursery',
  'cloud_city',
  'aura_of_fortitude',
  'dagobah',
  'destruct_o_meter',
  'egg_of_wonders',
  'speed_dating',
  'the_cellar_of_dynamite',
  'porkchop_express',
  'catapult',
]);

const DRAW_TRICKS = new Set(['hatchery', 'wooden_loot_crate', 'flock_power', 'treasure_chest', 'call_aid']);

// ---------------------------------------------------------------------------
// Card Retention & Mulligan Valuation
// ---------------------------------------------------------------------------

/** Value of keeping a card in hand for future rounds (prevents wasting tricks/finishers). */
function cardHandKeepValue(key: string, st: SimState, profile?: BotDeckProfile): number {
  const d = activeCards(st)[key];
  if (!d) return 2.8;
  const handSize = st.myHand.length;
  const myUnits = simUnitsOf(st, st.me).length;
  // Cards are slightly more precious when hand is low, less precious near max hand (10)
  const handScale = handSize <= 2 ? 1.12 : handSize >= 7 ? 0.8 : 1.0;
  const lowPressure = st.hp[st.opp] > 6 && st.hp[st.me] > 6;

  let base = 3.1;
  switch (key) {
    case 'egg_bomb':
    case 'dynamite':
      base = 4.4;
      break;
    case 'allaka_bam':
      base = 4.9;
      break;
    case 'calvin_swine':
      base = 4.5;
      break;
    case 'turbo_charge':
      base = lowPressure && myUnits <= 1 ? 7.8 : 5.6;
      break;
    case 'vigorous_training':
      base = lowPressure && myUnits <= 1 ? 8.6 : 5.8;
      break;
    case 'energize':
      base = lowPressure && myUnits === 0 ? 9.6 : 6.0;
      break;
    case 'big_boss':
      // Never burn our 6-cost board-wide finisher as a naked 2|2 on an empty board unless needed for lethal/survival
      base = lowPressure && myUnits === 0 ? 15.5 : myUnits === 1 && lowPressure ? 8.2 : 6.2;
      break;
    case 'chuck_bumblebee':
      base = 4.5;
      break;
    case 'santa_terence':
      base = 4.2;
      break;
    case 'silver_windblade':
      base = 4.3;
      break;
    case 'desert_pig':
      base = 4.2;
      break;
    case 'mating_season':
      base = st.round <= 4 ? 4.4 : 1.9;
      break;
    case 'graveyard':
      base = st.round <= 5 ? 4.1 : 2.7;
      break;
    case 'pig_pen':
      base = 4.6;
      break;
    case 'hatchery':
      base = 4.0;
      break;
    case 'wooden_loot_crate':
      base = 3.9;
      break;
    case 'altruistic_matilda':
      base = 5.0;
      break;
    case 'rainbird':
      base = 4.5;
      break;
    case 'charged_chuck':
      base = st.maxEggs[st.me] >= 8 ? 5.2 : 4.2;
      break;
    case 'quail_gon_jinn':
      base = 5.2;
      break;
    case 'red_the_hero':
      base = 4.6;
      break;
    case 'foreman_pig_lockdown':
      base = 5.2;
      break;
    case 'jetpack_pig':
      base = 5.1;
      break;
    case 'ninja_master':
      base = 5.3;
      break;
    case 'chemist_pig':
      base = 4.4;
      break;
    case 'mighty_eagle':
      base = 6.2;
      break;
    case 'glass_wood_and_tnt':
      base = 5.0;
      break;
    case 'redkin_skywalker':
      // Redkin loses 1 Atk per other card in hand — save it until hand shrinks so it enters as a 3|3 or 4|3 instead of a 0|3!
      base = handSize >= 4 ? 6.8 : handSize === 3 ? 5.4 : handSize === 2 ? 3.8 : 2.6;
      break;
    default: {
      if (d.type === 'trick') {
        if (d.play?.t === 'damageAny' || d.play?.t === 'buffPig' || d.play?.t === 'buffAllPigs') base = 4.3;
        else if (d.play?.t === 'draw') base = 3.8;
        else base = 3.6;
      } else if (d.type === 'unit') {
        base = 2.9 + Math.min(2.2, d.cost * 0.38);
      } else {
        base = 3.4;
      }
      break;
    }
  }

  if (profile) {
    const keepBonus = profile.keepInHandBonus[key];
    if (keepBonus) base += keepBonus;
    if (lowPressure && profile.finishers.includes(key) && myUnits === 0 && d.type !== 'unit') {
      base += 1.4;
    }
    // If this card is a combo payoff whose enabler is currently in hand (and not on board yet), slightly prefer holding it for the combo
    if (lowPressure && profile.comboPairs.length > 0) {
      for (const pair of profile.comboPairs) {
        if (pair.payoff === key && pair.playEnablerFirst) {
          const enablerInHand = st.myHand.some((c) => c.key === pair.enabler);
          const enablerOnBoard =
            simUnitsOf(st, st.me).some((x) => x.u.key === pair.enabler) || simHasSigil(st, st.me, pair.enabler);
          if (enablerInHand && !enablerOnBoard) {
            base += 0.85;
            break;
          }
        }
      }
    }
    base *= profile.cardAdvantageWeight;
  }

  // In late-game lethal races, holding cards matters less than closing the game
  if (st.hp[st.opp] <= 6) base *= 0.78;
  return base * handScale;
}

/** Separate curve-aware value used ONLY when choosing which card to discard (e.g., Wooden loot crate). */
function discardKeepValue(key: string, baseSt: SimState, dupIdx: number, profile?: BotDeckProfile): number {
  const d = activeCards(baseSt)[key];
  if (!d) return 1.0;
  const cost = simCostOf(baseSt, key);
  let val = 3.5;

  // Curve fit: strongly value cards playable NOW or NEXT round, penalize bricks 2+ rounds away!
  if (cost <= baseSt.eggs[baseSt.me]) val += 3.0;
  else if (cost <= baseSt.round + 1) val += 2.2;
  else if (cost === baseSt.round + 2) val -= 0.4;
  else val -= 2.4 * (cost - baseSt.round - 1);

  // Intrinsic power tier
  if (key === 'egg_bomb' || key === 'dynamite' || key === 'allaka_bam') val += 2.2;
  else if (key === 'small_pig' || key === 'stick_pig' || key === 'spies' || key === 'red') val += 1.4;
  else if (key === 'large_pig_skywarp' || key === 'desert_pig' || key === 'calvin_swine' || key === 'boulder_bros' || key === 'chuck_bumblebee') val += 1.6;
  else if (key === 'pig_pen' && baseSt.round >= 3 && baseSt.round <= 6) val += 1.9;
  else if (key === 'vigorous_training' && baseSt.round >= 3) val += 1.5;
  else if (key === 'mating_season') val += baseSt.round <= 3 ? 2.4 : -2.6;
  else if (key === 'graveyard') val += baseSt.round <= 4 ? 1.4 : -1.5;
  else if (key === 'turbo_charge' && simUnitsOf(baseSt, baseSt.me).length < 2) val -= 1.6;
  else if (key === 'big_boss' && simUnitsOf(baseSt, baseSt.me).length < 2) val -= 1.5;

  if (profile) {
    if (profile.keyEngines.includes(key) && baseSt.round <= 5) val += 1.4;
    if (profile.finishers.includes(key) && baseSt.round >= 4) val += 1.5;
    const kb = profile.keepInHandBonus[key];
    if (kb) val += Math.min(2.0, kb * 0.7);
  }

  // Redundant duplicate penalty
  if (dupIdx >= 1) val -= 1.1 * dupIdx;
  return val;
}

/** Score a card's usefulness in the opening hand during Mulligan. Positive = keep, negative = swap. */
function mulliganKeepScore(
  v: PlayerView,
  card: HandCardView,
  hand: HandCardView[],
  side: Side,
  goingFirst: boolean,
  profile?: BotDeckProfile
): number {
  const key = card.key;
  const d = activeCards(v)[key];
  if (!d) return -5;

  const cost = d.cost;
  const dupCountBefore = hand.filter((h) => h.key === key && h.uid < card.uid).length;
  const oneDropUnits = hand.filter((h) => activeCards(v)[h.key]?.type === 'unit' && activeCards(v)[h.key]?.cost <= 1).length;
  const earlyUnits = hand.filter((h) => activeCards(v)[h.key]?.type === 'unit' && activeCards(v)[h.key]?.cost <= 2).length;
  const threeDropsBefore = hand.filter((h) => activeCards(v)[h.key]?.cost === 3 && h.uid < card.uid).length;

  const profKeep = profile?.mulliganKeep[key] ?? 0;
  const profToss = profile?.mulliganToss[key] ?? 0;

  // Never keep 4+ cost cards in opening hand unless explicitly marked as a high-priority guide keep
  if (cost >= 4) {
    if (profKeep >= 4.0 && dupCountBefore === 0) return profKeep - 2.0;
    return -10 - cost - profToss;
  }

  // Specific dead-early combo/situational cards
  if (key === 'turbo_charge') return -9;
  if (key === 'wooden_loot_crate') return -7;
  if (key === 'calvin_swine') {
    // Only keep 1 copy if we already have at least one 1-drop pig to curve into it
    if (dupCountBefore === 0 && oneDropUnits >= 1) return 1.5;
    return -4.5;
  }

  // Ramp sigil Mating Season is Birds' #1 turn-2 snowball
  if (key === 'mating_season' || key === 'nursery') {
    if (dupCountBefore === 0) return 9.0;
    return -5.0; // toss duplicate Mating Season
  }

  // Graveyard is great early for Pigs if we have pigs to trigger it
  if (key === 'graveyard') {
    if (dupCountBefore === 0 && earlyUnits >= 1) return 5.5;
    if (dupCountBefore === 0) return 1.0;
    return -5.0;
  }

  // 1-cost removal tricks
  if (key === 'egg_bomb' || key === 'dynamite') {
    if (dupCountBefore >= 1) return earlyUnits >= 2 ? 0.2 : -4.0;
    return goingFirst ? 2.8 : 5.2; // even stronger going second!
  }

  // Allaka-BAM
  if (key === 'allaka_bam') {
    if (dupCountBefore >= 1) return -4.5;
    if (earlyUnits >= 1 || !goingFirst) return 3.2;
    return -1.5;
  }

  // 1-cost units: ALWAYS premium for Turn 1 tempo!
  if (d.type === 'unit' && cost <= 1) {
    if (key === 'redkin_skywalker') {
      // Normally mulliganed, but worth keeping (1 copy) if the rest of the hand is cheap enough to dump quickly
      if (dupCountBefore === 0) {
        const otherCards = hand.filter((h) => h.uid !== card.uid);
        const otherCosts = otherCards.map((h) => activeCards(v)[h.key]?.cost ?? 9);
        const otherMax = otherCosts.length ? Math.max(...otherCosts) : 0;
        const otherSum = otherCosts.reduce((a, b) => a + b, 0);
        if (otherCards.length > 0 && otherMax <= 2 && otherSum <= 5) {
          return 2.2;
        }
      }
      return -4.5;
    }
    if (key === 'small_pig' || key === 'stick_pig' || key === 'spies' || key === 'red') {
      if (dupCountBefore >= 2) return 0.5;
      return 7.5 - dupCountBefore * 1.2;
    }
    return 5.5 - dupCountBefore * 1.5;
  }

  // 2-cost units: core curve!
  if (d.type === 'unit' && cost === 2) {
    let s = 5.8 - dupCountBefore * 2.2;
    if (key === 'boulder_bros' || key === 'chuck_bumblebee' || key === 'leprechaun_pig' || key === 'ross') {
      s += 1.4;
    }
    if (key === 'luca') s += 0.8;
    // If we have 0 one-drops and already two 2-drops, slightly trim extras to fish for a 1-drop
    if (oneDropUnits === 0 && dupCountBefore >= 1) s -= 2.5;
    return s;
  }

  // 3-cost units: keep AT MOST ONE strong 3-drop if we already have early plays
  if (d.type === 'unit' && cost === 3) {
    if (threeDropsBefore >= 1) return -5.0;
    if (earlyUnits === 0 && !hand.some((h) => h.key === 'mating_season')) return -3.0;
    if (key === 'large_pig_skywarp' || key === 'desert_pig' || key === 'silver_windblade' || key === 'santa_terence') {
      return 2.6;
    }
    if (key === 'bubbles') return side === 'B' && earlyUnits >= 1 ? 1.8 : -1.5;
    return earlyUnits >= 2 ? 1.2 : -2.5;
  }

  const applyProfileAdj = (baseScore: number): number => {
    if (!profile) return baseScore;
    let s = baseScore;
    if (dupCountBefore === 0 && profKeep > 0) s += profKeep;
    if (profToss > 0) s -= profToss;
    if (profile.archetype === 'aggro') {
      if (d.type === 'unit' && cost <= 1) s += 1.2;
      if (cost >= 3 && dupCountBefore === 0 && oneDropUnits === 0) s -= 1.5;
    } else if (profile.archetype === 'control' || profile.archetype === 'trick_synergy') {
      if (d.type === 'trick' && cost <= 2 && dupCountBefore === 0) s += 1.4;
    }
    return s;
  };

  // Other 1-2 cost tricks/sigils from custom decks
  if (cost <= 2) return applyProfileAdj(dupCountBefore === 0 ? 1.8 : -3.5);
  return applyProfileAdj(-4.0);
}

function chooseMulliganAction(v: PlayerView, profile?: BotDeckProfile): ActionInput | null {
  if (!v.mull || v.mull.done) return null;
  if (v.mull.used >= v.mull.max) return { type: 'mulligan', done: true };

  const goingFirst = v.first === v.side;
  let worstCard: HandCardView | null = null;
  let worstScore = 0; // only swap cards scoring below 0

  for (const h of v.me.hand) {
    const baseScore = mulliganKeepScore(v, h, v.me.hand, v.side, goingFirst, profile);
    let score = baseScore;
    if (profile && activeCards(v)[h.key]?.cost < 4) {
      const dupBefore = v.me.hand.filter((c) => c.key === h.key && c.uid < h.uid).length;
      if (dupBefore === 0 && profile.mulliganKeep[h.key] && baseScore > -8 && baseScore < 9) {
        score += profile.mulliganKeep[h.key] * 0.5;
      }
      if (profile.mulliganToss[h.key]) {
        score -= profile.mulliganToss[h.key];
      }
    }
    if (score < worstScore) {
      worstScore = score;
      worstCard = h;
    }
  }

  if (worstCard) {
    return { type: 'mulligan', swap: worstCard.uid };
  }
  return { type: 'mulligan', done: true };
}

// ---------------------------------------------------------------------------
// Board & State Evaluation (Post-Combat + Round-End)
// ---------------------------------------------------------------------------

function lifeCurve(hp: number): number {
  if (hp <= 0) return -100;
  let val = hp * 1.2;
  // Convex penalty as life drops into burst/lethal danger range
  if (hp < 10) val -= (10 - hp) * 0.52;
  if (hp < 6) val -= (6 - hp) * 1.15;
  if (hp <= 2) val -= (3 - hp) * 2.1;
  return val;
}

function evaluateUnit(st: SimState, side: Side, lane: number, u: SimUnit): number {
  const opp = other(side);
  const effAtk = simEffAtk(st, side, u);
  let effHp = simEffHp(st, side, u);
  if (effHp <= 0) return 0;

  // Rainbird heals back to 4 HP at start of next round!
  if (u.key === 'rainbird' && effHp < 4) {
    effHp = 4;
  }

  const shielded = simIsShielded(st, side, u);
  const piercing = simIsPiercing(st, side, lane, u);
  const d = activeCards(st)[u.key];

  // Core presence + stats
  let val = 1.05 + effAtk * 1.55 + Math.min(effHp, 7) * 1.15 + Math.max(0, effHp - 7) * 0.45;

  // Surviving the ubiquitous 2-damage removal breakpoint (Egg bomb / Dynamite / Allaka-BAM)
  if (effHp >= 3 || (shielded && effHp >= 2)) {
    val += 0.85;
  }

  // Keyword traits & combat modifiers
  if (shielded) val += 1.65 + Math.min(effHp, 5) * 0.4;
  if (u.bubble) val += 2.2 + effAtk * 0.35;
  if (u.lifesteal && effAtk > 0) val += Math.min(effAtk, 5) * (st.hp[side] < 16 ? 1.15 : 0.6);
  if (u.ward) val += 1.35 + (u.ward.kind === 'resource' ? u.ward.amount * 0.45 : 0.8);
  if (piercing && !d?.cantDamageBase) val += 1.1 + effAtk * 0.48;
  if (d?.excess && !d?.cantDamageBase) val += effAtk * 0.42;
  if (d?.guard) val += 0.85;
  if (d?.repel && u.repelActive) val += 0.65;
  if (d?.trickImmune) val += 0.9;
  if (d?.flatDmgReduce) val += d.flatDmgReduce * 1.1;
  if (d?.dmgCap != null) val += 1.4;
  if (d?.cantDamageBase) val -= effAtk * 0.35;

  // Attack-dependent triggers (only relevant when unit can actually deal combat damage)
  if (effAtk > 0) {
    if (d?.doubleAttack) val += effAtk * 0.95;
    if (d?.attackAllLanes) val += effAtk * 1.15;
    else if (d?.cleaveAdjacent || d?.cleaveLeftUnit || d?.cleaveRightUnit || d?.attackAdjacentLanes) {
      val += effAtk * 0.55;
    }
    if (d?.lifestealBaseCap) val += Math.min(effAtk, d.lifestealBaseCap) * 0.65;
    if (d?.onAttack) val += simTaskValue(d.onAttack, st, side) * 0.65;
    if (d?.onAttackSurvive) val += simTaskValue(d.onAttackSurvive, st, side) * 0.55;
    if (d?.onAttackBase && !d?.cantDamageBase) val += simTaskValue(d.onAttackBase, st, side) * 0.6;
    if (d?.onDealDamage) val += simTaskValue(d.onDealDamage, st, side) * 0.65;
    if (d?.onDamageEnemyUnit) val += simTaskValue(d.onDamageEnemyUnit, st, side) * 0.6;
    if (d?.onDestroyEnemy) val += simTaskValue(d.onDestroyEnemy, st, side) * 0.55;
    if (u.key === 'foreman_pig_lockdown') {
      // Rally: free bonus attack every round!
      val += 1.0 + effAtk * 1.05 + (piercing ? effAtk * 0.35 : 0);
    } else if (u.key === 'slow_mo_chuck' || d?.beforeCombat?.t === 'bonusAttack') {
      val += 0.9 + effAtk * 0.95;
    }
  }

  // Ongoing passive / aura / Rally / on-play / on-draw / on-damage engine value (INDEPENDENT of effAtk!)
  const ongoingThreat = simUnitOngoingThreat(st, side, lane, u);
  val += ongoingThreat;
  if (u.key === 'altruistic_matilda') {
    // Prefer keeping Matilda in a safer/later lane so she doesn't die before other lanes fight
    val += lane * 0.12;
  }

  // Finale (death trigger) value across the full 590-card catalog
  switch (u.key) {
    case 'spies':
    case 'zombie_pig':
    case 'trojan_egg':
      val += 2.35; // Finale: 2|1 token
      break;
    case 'bubbles':
      val += 2.55; // Finale: 2 dmg to anything
      break;
    case 'jetpack_pig':
      val += 4.4; // Finale: 4 dmg to anything
      break;
    case 'quail_gon_jinn':
      val += 3.3 + (st.hp[opp] <= 8 ? 1.8 : 0); // Finale: 4 to Castle
      break;
    case 'pet_blue':
      val += 2.4 + (st.hp[opp] <= 6 ? 1.2 : 0);
      break;
    case 'angry_pig':
      val += 1.6 + (st.hp[opp] <= 5 ? 0.9 : 0);
      break;
    case 'leprechaun_pig':
    case 'rocket_bird':
      val += 2.25; // Finale: draw 1
      break;
    case 'piggy_bank':
      val += 1.8;
      break;
    default:
      if (d?.death) {
        val += Math.min(4.2, simTaskValue(d.death, st, side) * 0.85);
      }
      break;
  }

  // Open-lane initiative & earlier-lane race tie-breaker
  const oppUnit = st.lanes[opp][lane - 1];
  if (!oppUnit && effAtk > 0 && !d?.cantDamageBase) {
    val += effAtk * 0.28 + (5 - lane) * 0.04 * effAtk;
  }

  return val;
}

function evaluateSigil(st: SimState, side: Side, s: SimSigil): number {
  const cd = typeof s.cd === 'number' ? s.cd : 3;
  if (s.sigilType === 'countdown' && cd <= 0) return 0;

  const myUnits = simUnitsOf(st, side).length;
  switch (s.key) {
    case 'mating_season': {
      // Games typically end around Round 7-9; ramp is huge on Rounds 2-3 and fades sharply after Round 4
      const usefulTurns = Math.min(cd, Math.max(0, 7 - st.round));
      const perTurn = Math.max(0.4, 2.25 - st.round * 0.24);
      const chuckBonus = side === st.me && st.myHand.some((c) => c.key === 'charged_chuck') ? 0.9 : 0;
      return usefulTurns * perTurn + chuckBonus;
    }
    case 'nursery': {
      const usefulTurns = Math.min(cd, Math.max(0, 7 - st.round));
      const perTurn = Math.max(0.7, 3.8 - st.round * 0.36);
      return usefulTurns * perTurn;
    }
    case 'graveyard': {
      const nonTokens = simUnitsOf(st, side).filter((x) => !x.u.token).length;
      const usefulTurns = Math.min(cd, Math.max(1, 8 - st.round));
      return usefulTurns * (1.75 + nonTokens * 0.55);
    }
    case 'pig_pen': {
      const openSlots = Math.max(1, RULES.LANES - myUnits);
      const slotFactor = openSlots >= 2 ? 1.05 : 0.72;
      return cd * 3.55 * slotFactor;
    }
    case 'aura_of_fortitude':
      return cd * (st.hp[side] <= 10 ? 3.2 : 2.1);
    case 'cloud_city':
      return cd * 1.9;
    case 'herd_mentality':
    case 'battle_cry':
      return cd * (1.1 + myUnits * 0.85);
    case 'sharp_beaks':
      return cd * (1.3 + myUnits * 0.75);
    case 'porkchop_express':
      return cd * 2.85;
    case 'catapult':
      return cd * (1.15 + (st.hp[other(side)] <= 8 ? 0.5 : 0));
    case 'dagobah':
      return 3.0 + s.progress * 1.8;
    case 'destruct_o_meter':
      return 2.6 + s.progress * 0.45;
    case 'egg_of_wonders':
      return 2.8 + s.progress * 1.0;
    case 'speed_dating':
      return 2.2 + s.progress * 0.7;
    case 'the_cellar_of_dynamite':
      return 1.5;
    default: {
      const sd = activeCards(st)[s.key];
      if (!sd) return cd * 1.2;
      const turns = Math.min(cd, Math.max(1, 8 - st.round));
      let perTurn = 0.85;
      if (sd.sor) perTurn += simTaskValue(sd.sor, st, side) * 0.9;
      if (sd.passiveAura) {
        perTurn += ((sd.passiveAura.atk ?? 0) * 0.9 + (sd.passiveAura.hp ?? 0) * 0.7) * (myUnits + 0.8);
      }
      if (sd.enemyPassiveAura) {
        perTurn += (Math.abs(sd.enemyPassiveAura.atk ?? 0) + Math.abs(sd.enemyPassiveAura.hp ?? 0)) * (simUnitsOf(st, other(side)).length + 0.7);
      }
      if (sd.costAura) perTurn += 1.8;
      if (sd.onPlayCard || sd.onPlayCardFromHand || sd.onPlayTrick || sd.onAllyPlayed || sd.onDrawCard || sd.onAllyDestroyed) {
        perTurn += 1.4;
      }
      if (sd.sigilType === 'quest') {
        return 2.4 + s.progress * 0.9;
      }
      if (sd.sigilType === 'charge' && sd.use) {
        return cd * Math.min(3.4, 0.35 + simTaskValue(sd.use.task, st, side) * 0.62);
      }
      return turns * Math.min(4.2, perTurn);
    }
  }
}

/**
 * Evaluate a post-combat + post-round-end SimState from `st.me`'s perspective.
 * `preCombat` is the state immediately before combat (after our planned plays).
 */
export function evaluateState(post: SimState, preCombat: SimState, profile?: BotDeckProfile): number {
  const me = post.me;
  const opp = post.opp;

  if (post.winner === me) {
    // Prefer lower pre-combat opponent HP & higher total damage (harder to stop with React tricks!) and fewer cards spent
    return (
      WIN_SCORE -
      preCombat.hp[opp] * 8 +
      post.baseDmgDealt[me] * 3 -
      post.cardsPlayedFromHand * 25 +
      post.hp[me] * 5
    );
  }
  if (post.winner === opp) {
    return LOSS_SCORE - post.hp[opp] * 25;
  }
  if (post.winner === 'draw') {
    return DRAW_SCORE;
  }

  let score = 0;

  // 1. Life totals (non-linear urgency, subtly shaped by deck aggression)
  const aggro = profile?.aggression ?? 1.0;
  const myLifeWeight = aggro < 1.0 ? 1.0 + (1.0 - aggro) * 0.65 : 1.0;
  const oppLifeWeight = aggro > 1.0 ? 1.0 + (aggro - 1.0) * 0.85 : 1.0 - (1.0 - aggro) * 0.35;
  score += lifeCurve(post.hp[me]) * myLifeWeight - lifeCurve(post.hp[opp]) * oppLifeWeight;

  // Extra fear when our HP is in instant burn/lethal range and opponent still has cards
  if (post.handCount[opp] > 0) {
    if (post.hp[me] === 1) score -= 13.5;
    else if (post.hp[me] === 2) score -= 8.8;
    else if (post.hp[me] === 3) score -= 4.8;
    else if (post.hp[me] === 4) score -= 2.4;
  }

  // 2. Surviving units on board
  let myUnitCount = 0;
  let oppUnitCount = 0;
  let oppMaxOpenAtk = 0;
  const boardPreserve = profile?.boardPreservationWeight ?? 1.0;
  for (let l = 1; l <= RULES.LANES; l++) {
    const myU = post.lanes[me][l - 1];
    if (myU) {
      myUnitCount++;
      let unitVal = evaluateUnit(post, me, l, myU) * boardPreserve;
      if (profile && profile.keyEngines.includes(myU.key)) {
        unitVal += 1.0;
      }
      score += unitVal;
    }
    const opU = post.lanes[opp][l - 1];
    if (opU) {
      oppUnitCount++;
      score -= evaluateUnit(post, opp, l, opU);
      const opEffAtk = simEffAtk(post, opp, opU);
      const opOngoing = simUnitOngoingThreat(post, opp, l, opU);
      // Extra urgency against leaving enemy passive/aura/Rally engines alive — especially 0-Atk engines
      // that will sit safely generating value every turn unless actively removed or contested!
      if (opOngoing >= 2.2) {
        score -= opOngoing * 0.24 + (!myU && opEffAtk === 0 ? 0.65 : 0);
      }
      if (!myU || simIsPiercing(post, opp, l, opU) || activeCards(post)[opU.key]?.excess) {
        if (!activeCards(post)[opU.key]?.cantDamageBase) {
          oppMaxOpenAtk = Math.max(oppMaxOpenAtk, opEffAtk);
        }
      }
    }
  }

  // Board-wide finisher awareness: leaving multiple enemy bodies alive invites Energize / Vigorous Training / Turbo Charge / Big Boss blowouts!
  if (oppUnitCount >= 2 && post.handCount[opp] > 0) {
    const perExtra = opp === 'P' ? (post.round >= 4 ? 1.35 : 0.65) : post.round >= 4 ? 1.15 : 0.55;
    score -= (oppUnitCount - 1) * perExtra;
  }
  // Reward keeping bodies on board when WE hold board-wide finishers/synergies in hand!
  if (myUnitCount >= 1) {
    const hasBoardPayoff = post.myHand.some(
      (c) =>
        c.key === 'big_boss' ||
        c.key === 'vigorous_training' ||
        c.key === 'turbo_charge' ||
        c.key === 'energize' ||
        c.key === 'santa_terence' ||
        c.key === 'silver_windblade' ||
        !!profile?.finishers.includes(c.key)
    );
    if (hasBoardPayoff) {
      score += Math.min(myUnitCount, 3) * 0.65;
    }
  }

  // 3. Surviving sigils (with post-round-end countdowns)
  for (const s of post.sigils[me]) {
    if (s) {
      let sigVal = evaluateSigil(post, me, s);
      if (profile && profile.keyEngines.includes(s.key)) sigVal += 0.9;
      score += sigVal;
    }
  }
  for (const s of post.sigils[opp]) {
    if (s) score -= evaluateSigil(post, opp, s);
  }

  // 3b. Deck-specific combo synergy bonuses (enabler live on board alongside payoff in hand or on board)
  if (profile && profile.comboPairs.length > 0) {
    for (const pair of profile.comboPairs) {
      const hasEnablerOnBoard =
        post.lanes[me].some((u) => u && u.key === pair.enabler) ||
        post.sigils[me].some((s) => s && s.key === pair.enabler);
      if (!hasEnablerOnBoard) continue;
      const hasPayoffReady =
        post.myHand.some((c) => c.key === pair.payoff) ||
        post.lanes[me].some((u) => u && u.key === pair.payoff);
      if (hasPayoffReady) {
        score += (pair.bonus ?? 1.2) * 0.55;
      }
    }
  }

  // 4. Hand retention value + extra card draws
  for (const c of post.myHand) {
    score += cardHandKeepValue(c.key, post, profile);
  }
  const caWeight = profile?.cardAdvantageWeight ?? 1.0;
  const myDrawWorth = (post.hp[me] <= 5 ? 2.4 : post.handCount[me] >= 8 ? 2.1 : 3.35) * caWeight;
  score += post.extraDraws[me] * myDrawWorth;
  score -= post.extraDraws[opp] * 3.25;

  // 5. Play-phase opponent-response & React-trap awareness
  if (preCombat.phase === 'play' && preCombat.eggs[opp] >= 1 && preCombat.handCount[opp] >= 1) {
    if (!preCombat.passed[opp]) {
      // Opponent hasn't passed yet: can still play units or tricks
      let hasOpenGuard = false;
      let otherOpenAtk = 0;
      for (let l = 1; l <= RULES.LANES; l++) {
        const u = preCombat.lanes[me][l - 1];
        const e = preCombat.lanes[opp][l - 1];
        if (!u || e) continue;
        if (activeCards(post)[u.key]?.guard) hasOpenGuard = true;
        else otherOpenAtk += simEffAtk(preCombat, me, u);
      }
      if (hasOpenGuard && otherOpenAtk >= 2) {
        score += Math.min(2.2, 0.7 + otherOpenAtk * 0.25);
      }

      // Slight caution for buffing a fragile <=2 HP unit while opponent still has removal mana open
      for (let l = 1; l <= RULES.LANES; l++) {
        const u = preCombat.lanes[me][l - 1];
        if (!u) continue;
        if (u.rawAtk > u.baseAtk + 1 && simEffHp(preCombat, me, u) <= 2 && !simIsShielded(preCombat, me, u)) {
          score -= 1.35;
        }
      }
    } else {
      // Opponent PASSED FIRST and has eggs + cards -> Opponent holds REACT priority!
      const oppEggs = preCombat.eggs[opp];
      if (opp === 'B') {
        if (oppEggs >= 2 && myUnitCount > 0 && post.hp[me] <= 4) score -= 2.4; // Allaka-BAM risk
        if (oppEggs >= 5) {
          // Energize (+3 Atk all Birds + 2|3 token) React threat!
          const preBirds = simUnitsOf(preCombat, 'B').length;
          if (preBirds >= 2) score -= preBirds * 1.15;
          if (post.hp[me] <= preBirds * 3 + 3) score -= 2.2;
        }
      } else {
        // Pigs hold React priority: Dynamite (1), Calvin Swine / Turbo Charge (2), Vigorous Training (4)
        if (oppEggs >= 2 && oppMaxOpenAtk >= 3) {
          score -= oppMaxOpenAtk * 0.45; // Turbo Charge / Calvin Swine blowout threat on unblocked/piercing Pig
        }
        if (oppEggs >= 4) {
          const prePigs = simUnitsOf(preCombat, 'P').length;
          if (prePigs >= 2) score -= prePigs * 0.95; // Vigorous Training React threat
        }
      }
    }
  }

  return score;
}

function evalWithCombat(st: SimState, startLane = 1, profile?: BotDeckProfile): number {
  const copy = cloneSim(st);
  simCombatAndRoundEnd(copy, startLane);
  return evaluateState(copy, st, profile);
}

// ---------------------------------------------------------------------------
// Candidate Action Generation & Multi-Card Beam Search
// ---------------------------------------------------------------------------

function generateCandidateActions(st: SimState): SimAction[] {
  const side = st.me;
  const opp = st.opp;
  const out: SimAction[] = [];
  const seenKeys = new Set<string>();

  // Charge Sigil Use: activations (do not end turn)
  for (let slot = 0; slot < st.sigils[side].length; slot++) {
    const s = st.sigils[side][slot];
    if (s && s.canUseNow && s.sigilType === 'charge' && typeof s.cd === 'number' && s.cd > 0) {
      out.push({ type: 'useSigil', slot, key: s.key });
    }
  }

  const isDepth0 = st.cardsPlayedFromHand === 0;
  for (const c of st.myHand) {
    if (seenKeys.has(c.key)) continue;
    const d = activeCards(st)[c.key];
    if (!d) continue;
    if (isDepth0 && !c.ok) continue;
    const cost = simCostOf(st, c.key);
    if (!isDepth0 && cost > st.eggs[side]) continue;
    if (st.phase === 'react' && d.noReact) continue;
    if (d.playCostDiscard && st.handCount[side] - 1 < d.playCostDiscard) continue;
    if (d.playCostOwnDmg && !st.lanes[side].some(Boolean)) continue;
    if (d.playCostDestroyOwn && simUnitsOf(st, side).length < d.playCostDestroyOwn) continue;
    if (d.playCostCopyOwn && !simUnitsOf(st, side).some(({ u }) => u.key !== c.key)) continue;

    if (d.type === 'unit') {
      const hasPlayCost = !!(d.playCostDiscard || d.playCostOwnDmg || d.playCostDestroyOwn || d.playCostCopyOwn);
      const allowUnitInReact =
        (isDepth0 && c.ok && (!!c.lanes?.length || !!c.castAnywhere)) ||
        simUnitsOf(st, side).some(({ u }) => !!activeCards(st)[u.key]?.allowReactUnitPassive);
      if (st.phase === 'react' && !allowUnitInReact) continue;
      const lanes = isDepth0 && c.lanes ? c.lanes : simLegalLanes(st, side, c.key);
      if (hasPlayCost) {
        seenKeys.add(c.key);
        if (lanes.length > 0) {
          for (const lane of lanes) {
            out.push({ type: 'play', uid: c.uid, key: c.key, lane });
          }
        } else if (d.playCostDestroyOwn || d.playCostOwnDmg) {
          out.push({ type: 'play', uid: c.uid, key: c.key });
        }
        continue;
      }
      if (!lanes.length) continue;
      seenKeys.add(c.key);
      for (const lane of lanes) {
        out.push({ type: 'play', uid: c.uid, key: c.key, lane });
      }
    } else if (d.type === 'sigil') {
      const slot = st.sigils[side].findIndex((s) => !s);
      if (slot < 0) continue;
      seenKeys.add(c.key);
      out.push({ type: 'play', uid: c.uid, key: c.key, slot });
    } else {
      // Trick
      if (!isDepth0) {
        if (d.needs === 'ownUnit' && !st.lanes[side].some(Boolean)) continue;
        if (d.needs === 'enemyUnit' && !st.lanes[opp].some(Boolean)) continue;
        if (d.needs === 'anyUnit' && !st.lanes[side].some(Boolean) && !st.lanes[opp].some(Boolean)) continue;
        if (d.needs === 'ownAndEnemyUnit' && (!st.lanes[side].some(Boolean) || !st.lanes[opp].some(Boolean))) continue;
        if (d.needs === 'openLane' && simLegalLanes(st, side).length === 0) continue;
        if (d.needs === 'twoOwnUnits' && simUnitsOf(st, side).length < 2) continue;
        if (d.needs === 'deckCard' && (st.deck[side] <= 0 || st.handCount[side] - 1 >= RULES.MAX_HAND)) continue;
        if (d.needs === 'discardCard' && st.handCount[side] < 2) continue;
        if (
          (d.needs === 'ownDiscardUnit' ||
            d.needs === 'ownDiscardUnitMax4' ||
            d.needs === 'ownDiscardCosts12' ||
            d.needs === 'ownDiscardAny') &&
          !c.ok
        ) {
          continue;
        }
        if (d.needs === 'enemyLaneWithOpenOwn' && !simUnitsOf(st, opp).some((e) => !st.lanes[side][e.lane - 1])) continue;
        if (
          d.needs === 'enemyUnitMax2AtkOpenLane' &&
          (!simUnitsOf(st, opp).some((e) => simEffAtk(st, opp, e.u) <= 2) || simLegalLanes(st, side).length === 0)
        ) {
          continue;
        }
        if (d.playCostDiscard && st.handCount[side] - 1 < d.playCostDiscard) continue;
        if (d.playCostOwnDmg && !st.lanes[side].some(Boolean)) continue;
      }
      seenKeys.add(c.key);

      const pt = d.play?.t;
      if (isDepth0 && c.targets && c.targets.length > 0) {
        // Depth 0: strictly use exact legal targets from PlayerView (respects trick immunity, Ward & Pass 2 scopes)
        for (const tgt of c.targets) {
          if (
            (pt === 'damageAny' || pt === 'dealDamage' || pt === 'siphon' || pt === 'stunUnit' || pt === 'destroyTarget' || pt === 'fireOrb') &&
            tgt.startsWith(`u:${side}:`)
          ) {
            if (st.hp[opp] > 6) continue;
          }
          if (
            (pt === 'damageAny' || pt === 'dealDamage' || pt === 'siphon' || pt === 'blowtorch' || pt === 'fireOrb') &&
            tgt === `b:${side}`
          ) {
            continue;
          }
          if ((pt === 'modStats' || pt === 'grantTrait') && (d.play?.atk ?? 0) >= 0 && (d.play?.hp ?? 0) >= 0 && tgt.startsWith(`u:${opp}:`)) {
            continue;
          }
          out.push({ type: 'play', uid: c.uid, key: c.key, target: tgt });
        }
        // Fallback if heuristic filtered all targets (e.g. only own units exist for damageAny)
        if (!out.some((a) => a.type === 'play' && a.uid === c.uid) && c.targets.length > 0) {
          out.push({ type: 'play', uid: c.uid, key: c.key, target: c.targets[0] });
        }
      } else if (pt === 'damageAny' || ((pt === 'dealDamage' || pt === 'siphon') && (!d.play?.scope || d.play.scope === 'any'))) {
        // Every enemy unit
        for (const { lane } of simUnitsOf(st, opp)) {
          out.push({ type: 'play', uid: c.uid, key: c.key, target: `u:${opp}:${lane}` });
        }
        // Enemy base
        out.push({ type: 'play', uid: c.uid, key: c.key, target: `b:${opp}` });
        // Own Finale-burn units ONLY when enemy HP is low enough that self-popping could be lethal!
        if (st.hp[opp] <= 6) {
          for (const { u, lane } of simUnitsOf(st, side)) {
            if (
              u.key === 'quail_gon_jinn' ||
              u.key === 'jetpack_pig' ||
              u.key === 'bubbles' ||
              u.key === 'pet_blue' ||
              u.key === 'angry_pig'
            ) {
              out.push({ type: 'play', uid: c.uid, key: c.key, target: `u:${side}:${lane}` });
            }
          }
        }
      } else if (pt === 'allakaBam' || pt === 'blowtorch' || pt === 'kingSmackXxl') {
        for (const { lane } of simUnitsOf(st, opp)) {
          out.push({ type: 'play', uid: c.uid, key: c.key, target: `u:${opp}:${lane}` });
        }
        if (pt === 'blowtorch') {
          out.push({ type: 'play', uid: c.uid, key: c.key, target: `b:${opp}` });
        }
      } else if (pt === 'buffPig' || pt === 'didgeridork' || pt === 'flockOfBirds') {
        for (const { lane } of simUnitsOf(st, side)) {
          out.push({ type: 'play', uid: c.uid, key: c.key, target: `u:${side}:${lane}` });
        }
      } else if (c.targets && c.targets.length > 0) {
        for (const tgt of c.targets) {
          if ((pt === 'dealDamage' || pt === 'stunUnit' || pt === 'destroyTarget') && tgt.startsWith(`u:${side}:`)) {
            continue;
          }
          if ((pt === 'modStats' || pt === 'grantTrait') && (d.play?.atk ?? 0) >= 0 && (d.play?.hp ?? 0) >= 0 && tgt.startsWith(`u:${opp}:`)) {
            continue;
          }
          out.push({ type: 'play', uid: c.uid, key: c.key, target: tgt });
        }
      } else {
        out.push({ type: 'play', uid: c.uid, key: c.key });
      }
    }
  }

  return out;
}

interface SearchNode {
  state: SimState;
  actions: SimAction[];
  score: number;
  immediateWin: boolean;
}

function stateSignature(st: SimState): string {
  const encW = (w?: { kind: string; amount?: number; count?: number } | null) =>
    !w ? '' : w.kind === 'resource' ? `wr${w.amount}` : w.kind === 'baseDmg' ? `wb${w.amount}` : w.kind === 'discard' ? `wd${w.count}` : 'wx';
  const b = st.lanes.B.map((u) => (u ? `${u.key}:${u.rawAtk}:${u.rawHp}:${u.tmpAtk}:${u.pierce ? 1 : 0}:${u.bubble ? 1 : 0}:${encW(u.ward)}` : '_')).join(',');
  const p = st.lanes.P.map((u) => (u ? `${u.key}:${u.rawAtk}:${u.rawHp}:${u.tmpAtk}:${u.pierce ? 1 : 0}:${u.bubble ? 1 : 0}:${encW(u.ward)}` : '_')).join(',');
  const sb = st.sigils.B.map((s) => (s ? `${s.key}:${s.cd}:${s.canUseNow ? 1 : 0}` : '_')).join(',');
  const sp = st.sigils.P.map((s) => (s ? `${s.key}:${s.cd}:${s.canUseNow ? 1 : 0}` : '_')).join(',');
  return `${st.hp.B}|${st.hp.P}|${st.eggs[st.me]}|${b}|${p}|${sb}|${sp}|${st.myHand.length}|${st.extraDraws[st.me]}`;
}

function tieBreaker(actions: SimAction[], phase: PlayerView['phase'], oppPassed: boolean, isV4Preview = false): number {
  if (!actions.length) return 0;
  // When opponent hasn't passed in Play phase, slightly prefer sequencing proactive units before independent tricks
  if (phase === 'play' && !oppPassed) {
    const firstDef = activeCards({ isV4Preview })[actions[0].key];
    if (firstDef?.type === 'unit') return 0.04;
  }
  return 0;
}

interface PlanResult {
  actions: SimAction[];
  score: number;
  passScore: number;
  immediateWin: boolean;
}

/**
 * At depth 0, cards with a follow-up sub-choice (`desert_pig`, `boulder_bros`, `energize`, `pig_pen`, `summon`)
 * evaluate all 2-4 sub-choices with combat sim so our beam sees their exact tactical ceiling.
 */
function applyActionSmart(nodeState: SimState, act: SimAction, exactSubChoice: boolean): SimState | null {
  if (act.type === 'useSigil') {
    const nextSt = cloneSim(nodeState);
    return simApplyUseSigil(nextSt, act.slot) ? nextSt : null;
  }
  if (exactSubChoice) {
    const pt = activeCards(nodeState)[act.key]?.play?.t;
    if (pt === 'desert') {
      const oppUnits = simUnitsOf(nodeState, nodeState.opp);
      if (oppUnits.length > 1) {
        let bestSt: SimState | null = null;
        let bestSc = -1e12;
        for (const { lane } of oppUnits) {
          const st = cloneSim(nodeState);
          if (!simApplyPlay(st, act, { desertLane: lane })) continue;
          const sc = st.winner === st.me ? WIN_SCORE + 5000 : evalWithCombat(st);
          if (sc > bestSc) {
            bestSc = sc;
            bestSt = st;
          }
        }
        return bestSt;
      }
    } else if (pt === 'token') {
      // Determine open lanes AFTER placing the unit itself (if it's a unit like Boulder Bros)
      const temp = cloneSim(nodeState);
      if (activeCards(nodeState)[act.key]?.type === 'unit' && act.lane) {
        temp.lanes[temp.me][act.lane - 1] = {
          uid: 0,
          key: act.key,
          atkBase: 0,
          atkMods: [],
          rawAtk: 0,
          rawHp: 1,
          baseAtk: 0,
          baseHp: 1,
          tmpAtk: 0,
          pierce: false,
          stunned: false,
          token: false,
          enteredSeq: 0,
        };
      }
      const open = simLegalLanes(temp, temp.me);
      if (open.length > 1) {
        let bestSt: SimState | null = null;
        let bestSc = -1e12;
        for (const tLane of open) {
          const st = cloneSim(nodeState);
          if (!simApplyPlay(st, act, { tokenLane: tLane })) continue;
          const sc = st.winner === st.me ? WIN_SCORE + 5000 : evalWithCombat(st);
          if (sc > bestSc) {
            bestSc = sc;
            bestSt = st;
          }
        }
        return bestSt;
      }
    }
  }
  const nextSt = cloneSim(nodeState);
  return simApplyPlay(nextSt, act) ? nextSt : null;
}

function searchBestPlan(baseSt: SimState, maxDepth = 4, profile?: BotDeckProfile): PlanResult {
  const passScore = evalWithCombat(baseSt, 1, profile);
  let best: PlanResult = {
    actions: [],
    score: passScore,
    passScore,
    immediateWin: false,
  };

  // Combine universal combo enablers with this deck's specific engines & combo enablers
  const deckEnablers = profile
    ? new Set([...profile.keyEngines, ...profile.comboPairs.map((p) => p.enabler)])
    : null;

  // Beam widths tuned for fast (<5ms) execution with high diversity across opening cards
  const beamWidths = [18, 12, 8, 5];
  let frontier: SearchNode[] = [
    {
      state: baseSt,
      actions: [],
      score: passScore,
      immediateWin: false,
    },
  ];

  const globalSeen = new Map<string, number>();
  globalSeen.set(stateSignature(baseSt), passScore);

  for (let depth = 0; depth < maxDepth; depth++) {
    if (!frontier.length) break;
    const nextLevel: SearchNode[] = [];
    const enablerReserve: SearchNode[] = [];

    for (const node of frontier) {
      if (node.state.winner) continue;
      const candidates = generateCandidateActions(node.state);
      for (const act of candidates) {
        const nextSt = applyActionSmart(node.state, act, depth === 0);
        if (!nextSt) continue;

        const nextActions = [...node.actions, act];
        const immediateWin = nextSt.winner === nextSt.me;
        const score = immediateWin
          ? WIN_SCORE + 5000 + nextSt.baseDmgDealt[nextSt.me] * 3 - nextActions.length * 25 + nextSt.hp[nextSt.me] * 5
          : evalWithCombat(nextSt, 1, profile) + tieBreaker(nextActions, baseSt.phase, baseSt.passed[baseSt.opp], Boolean(baseSt.isV4Preview));

        if (score > best.score + 1e-6) {
          best = {
            actions: nextActions,
            score,
            passScore,
            immediateWin,
          };
        }

        // Immediate non-interactive lethal found — no need to search deeper!
        if (immediateWin) {
          return best;
        }

        // Only expand further if we still have eggs (or 0-cost cards / ready Charge Sigils)
        const hasReadySigil = nextSt.sigils[nextSt.me].some((s) => s?.canUseNow);
        if (depth + 1 < maxDepth && (nextSt.myHand.length > 0 || hasReadySigil) && !nextSt.winner) {
          const hasCheapFollowUp =
            hasReadySigil ||
            nextSt.eggs[nextSt.me] > 0 ||
            nextSt.myHand.some((c) => simCostOf(nextSt, c.key) === 0);
          if (hasCheapFollowUp) {
            const sig = stateSignature(nextSt);
            const prevBest = globalSeen.get(sig);
            if (prevBest === undefined || score > prevBest + 0.01) {
              globalSeen.set(sig, score);
              const child: SearchNode = {
                state: nextSt,
                actions: nextActions,
                score,
                immediateWin: false,
              };
              nextLevel.push(child);
              if (depth === 0 && (COMBO_ENABLERS.has(act.key) || deckEnablers?.has(act.key))) {
                enablerReserve.push(child);
              }
            }
          }
        }
      }
    }

    if (!nextLevel.length) break;
    nextLevel.sort((a, b) => b.score - a.score);
    const width = beamWidths[depth] ?? 5;

    // Diverse beam selection: keep top 4 unconditionally, then cap per first-card key so multi-card combos never get crowded out
    const picked: SearchNode[] = [];
    const pickedSet = new Set<SearchNode>();
    const firstKeyCounts = new Map<string, number>();
    for (const node of nextLevel) {
      if (picked.length >= width) break;
      const fk = node.actions[0]?.key || '';
      const cnt = firstKeyCounts.get(fk) || 0;
      if (picked.length >= 4 && cnt >= 3) continue;
      picked.push(node);
      pickedSet.add(node);
      firstKeyCounts.set(fk, cnt + 1);
    }
    if (picked.length < width) {
      for (const node of nextLevel) {
        if (picked.length >= width) break;
        if (pickedSet.has(node)) continue;
        picked.push(node);
        pickedSet.add(node);
      }
    }

    // Guarantee top combo enablers survive depth-1 pruning so 2-3 card combos (Boulder -> Windblade/Santa, Buff -> Big Boss) are always explored
    if (depth === 0 && enablerReserve.length) {
      enablerReserve.sort((a, b) => b.score - a.score);
      const seenEnablerKeys = new Set<string>();
      let added = 0;
      for (const en of enablerReserve) {
        const k = en.actions[0]?.key || '';
        if (pickedSet.has(en) || seenEnablerKeys.has(k)) continue;
        picked.push(en);
        pickedSet.add(en);
        seenEnablerKeys.add(k);
        if (++added >= 5) break;
      }
    }

    frontier = picked;
  }

  return best;
}

// ---------------------------------------------------------------------------
// Strategic Passing for React Priority
// ---------------------------------------------------------------------------

function shouldPassToHoldReact(v: PlayerView, plan: PlanResult, baseSt: SimState, profile?: BotDeckProfile): boolean {
  if (v.phase !== 'play') return false;
  const opp = other(v.side);
  // Only makes sense when we will become firstPass (opponent hasn't passed yet)
  if (v.passed[opp]) return false;
  // Only useful if opponent can still act with units/cards
  if (v.opp.eggs <= 0 || v.opp.handCount <= 0) return false;
  // Never delay immediate pre-combat lethal or free Charge Sigil Use: activations
  if (plan.immediateWin || !plan.actions.length) return false;
  if (plan.actions[0].type === 'useSigil') return false;

  // If ANY action in our planned sequence is a Unit, we MUST play in Play phase (units can't be played in React)
  if (plan.actions.some((a) => a.type === 'play' && activeCards(v)[a.key]?.type === 'unit')) return false;

  // Exception 1: Draw tricks when we'll have eggs left over to potentially play a drawn unit!
  const firstKey = plan.actions[0].key;
  if (DRAW_TRICKS.has(firstKey)) {
    const cost = simCostOf(baseSt, firstKey);
    if (v.eggs - cost >= 1) return false;
  }

  // Exception 2: Proactive non-combat sigils (Mating Season, Cloud City, Aura of Fortitude, quests, or deck-profile proactive sigils)
  if (PROACTIVE_NON_COMBAT_SIGILS.has(firstKey)) return false;
  if (profile?.proactiveSigilKeys.includes(firstKey) && !profile.holdForReactKeys.includes(firstKey)) return false;

  // Exception 3: Killing an enemy engine that triggers when opponent plays/draws cards or grants cost/passive auras
  for (const act of plan.actions) {
    if (act.type === 'play' && act.target && act.target.startsWith('u:')) {
      const parts = act.target.split(':');
      const targetSide = parts[1] as Side;
      const targetLane = +parts[2];
      const u = baseSt.lanes[targetSide]?.[targetLane - 1];
      if (u && targetSide === opp) {
        const ud = activeCards(v)[u.key];
        if (
          ud?.onPlayCard ||
          ud?.onPlayCardFromHand ||
          ud?.onPlayTrick ||
          ud?.onAllyPlayed ||
          ud?.onEnemyPlayed ||
          ud?.onDrawCard ||
          ud?.costAura ||
          ud?.allowReactUnitPassive ||
          simUnitOngoingThreat(baseSt, targetSide, targetLane, u) >= 3.2
        ) {
          return false;
        }
      }
    }
  }

  // Exception 4: Protecting our ONLY vulnerable <=2 HP pig with an HP buff (Calvin Swine / Vigorous Training)
  // before opponent can remove it with Egg Bomb in Play phase
  const myUnits = simUnitsOf(baseSt, baseSt.me);
  if (
    myUnits.length === 1 &&
    (firstKey === 'calvin_swine' || firstKey === 'vigorous_training' || firstKey === 'cabbage' || firstKey === 'super_seeds')
  ) {
    const onlyU = myUnits[0].u;
    const hp = simEffHp(baseSt, baseSt.me, onlyU);
    if (hp <= 2 && !simIsShielded(baseSt, baseSt.me, onlyU)) {
      return false;
    }
  }

  // All planned actions are reactive Tricks or combat Sigils (Egg bomb, Dynamite, Allaka-BAM, Turbo charge, Energize, Pig pen, Graveyard, Calvin swine on safe board)
  // Passing FIRST gives us React priority AFTER opponent finishes committing their units!
  return true;
}

// ---------------------------------------------------------------------------
// Pending Prompt Decision Maker
// ---------------------------------------------------------------------------

function inferTokenKeyFromContext(v: PlayerView): string {
  const prompt = (v.pending && v.pending.mine ? v.pending.prompt : '').toLowerCase();
  const recentLog = v.log.slice(-5).join(' | ').toLowerCase();

  if (prompt.includes('pig')) {
    if (recentLog.includes('graveyard') || recentLog.includes('zombie') || recentLog.includes('trojan')) {
      return 'pig_2_1';
    }
    return 'pig_2_2';
  }
  if (recentLog.includes('dagobah')) return 'bird_6_5';
  if (recentLog.includes('egg of wonders')) return 'bird_4_5';
  if (recentLog.includes('energize')) return 'bird_2_3';
  if (recentLog.includes('spies')) return 'bird_2_1';
  if (recentLog.includes('boulder bros')) return 'bird_1_1';
  return v.side === 'B' ? 'bird_1_1' : 'pig_2_2';
}

/**
 * When a Finale pending prompt fires MID-COMBAT (e.g., Bubbles or Jetpack Pig dying in Lane 2),
 * lanes 1..2 have ALREADY resolved. Parse the combat log to resume simulation at lane + 1!
 */
function inferCombatStartLane(v: PlayerView): number {
  if (v.phase !== 'combat') return 1;
  let combatIdx = -1;
  for (let i = v.log.length - 1; i >= 0; i--) {
    if (v.log[i].includes('=== Combat ===')) {
      combatIdx = i;
      break;
    }
  }
  if (combatIdx < 0) return 1;
  let maxLane = 0;
  for (let i = combatIdx + 1; i < v.log.length; i++) {
    const m = v.log[i].match(/lane\s+(\d+)\)/i);
    if (m) {
      const l = parseInt(m[1], 10);
      if (l > maxLane && l <= RULES.LANES) maxLane = l;
    }
  }
  return Math.min(RULES.LANES + 1, maxLane + 1);
}

function evalPendingOutcome(st: SimState, v: PlayerView, combatStartLane: number, profile?: BotDeckProfile): number {
  if (st.winner === st.me) return WIN_SCORE + 5000 + st.baseDmgDealt[st.me] * 3 + st.hp[st.me] * 5;
  if (st.winner === st.opp) return LOSS_SCORE - st.hp[st.opp] * 25;
  // During Play/React, if we still have eggs and playable cards in hand, plan 2 steps ahead so
  // token lane choices (Boulder Bros, Energize, Pig Pen) and Desert Pig debuffs don't clash with follow-up cards!
  if ((v.phase === 'play' || v.phase === 'react') && st.myHand.length > 0) {
    const canFollowUp = st.eggs[st.me] > 0 || st.myHand.some((c) => simCostOf(st, c.key) === 0);
    if (canFollowUp) {
      return searchBestPlan(st, 2, profile).score;
    }
  }
  return evalWithCombat(st, combatStartLane, profile);
}

function choosePendingAction(v: PlayerView, profile?: BotDeckProfile): ActionInput | null {
  if (!v.pending || !v.pending.mine) return null;
  const opts = v.pending.options;
  if (!opts.length) return null;
  // Night vision goggles: reorder opponent's top deck (V4 also allows placing dangerous cards on bottom)
  const reorderCards = v.pending.ui?.kind === 'deckReorder' ? v.pending.ui.cards : undefined;
  if (reorderCards && reorderCards.length >= 1) {
    const cards = activeCards(v);
    if (v.pending.ui?.allowBottom) {
      const oppResources = v.opp.eggs + 1;
      const topCards: typeof reorderCards = [];
      const botCards: typeof reorderCards = [];
      for (const c of reorderCards) {
        const def = cards[c.key];
        const cost = def?.cost ?? 0;
        // Put affordable/impactful opponent cards on the bottom, keep awkward/expensive ones on top
        const threatening = cost <= oppResources + 1 && (cost >= 2 || def?.type === 'trick' || (def?.atk ?? 0) >= 2);
        if (threatening) botCards.push(c);
        else topCards.push(c);
      }
      topCards.sort((a, b) => (cards[b.key]?.cost ?? 0) - (cards[a.key]?.cost ?? 0));
      botCards.sort((a, b) => (cards[a.key]?.cost ?? 0) - (cards[b.key]?.cost ?? 0));
      return { type: 'choose', key: `reorderTB:${topCards.map((c) => c.uid).join(',')}|${botCards.map((c) => c.uid).join(',')}` };
    }
    if (reorderCards.length >= 2) {
      const sorted = [...reorderCards].sort((a, b) => (cards[b.key]?.cost ?? 0) - (cards[a.key]?.cost ?? 0));
      return { type: 'choose', key: `reorder:${sorted.map((c) => c.uid).join(',')}` };
    }
  }
  if (opts.length === 1) return { type: 'choose', key: opts[0].key };

  const prompt = v.pending.prompt;
  const promptLower = prompt.toLowerCase();
  const baseSt = simFromView(v);
  const combatStartLane = inferCombatStartLane(v);

  // Ward Discard cost overlay: discard the lowest-value / most off-curve card in hand
  if (v.pending.ui?.kind === 'wardDiscard') {
    const cards = activeCards(v);
    let worst = opts[0];
    let worstVal = Infinity;
    for (const o of opts) {
      const def = o.cardKey ? cards[o.cardKey] : undefined;
      if (!def) continue;
      const offCurve = Math.max(0, def.cost - (v.eggs + 2)) * 1.4;
      const dupBonus = opts.filter((x) => x.cardKey === o.cardKey).length >= 2 ? 0.8 : 0;
      const rarityVal = def.rarity === 'L' ? 2.4 : def.rarity === 'R' ? 0.9 : 0;
      const bodyVal = def.type === 'unit' ? (def.atk ?? 0) * 0.7 + (def.hp ?? 0) * 0.5 : 1.5;
      const cardScore = def.cost * 0.9 + bodyVal + rarityVal - offCurve - dupBonus;
      if (cardScore < worstVal) {
        worstVal = cardScore;
        worst = o;
      }
    }
    return { type: 'choose', key: worst.key };
  }

  // 0. Choice prompts (modal choices, King smack XXL spend X, optional spend, sigil +/-1, Probe Droid, Thunderbird, Recruit)
  const choiceOpts = opts.filter((o) => o.kind === 'choice');
  if (choiceOpts.length > 0) {
    // Optional Boost modal (boost:yes / boost:no)
    const boostYes = choiceOpts.find((o) => o.key === 'boost:yes');
    const boostNo = choiceOpts.find((o) => o.key === 'boost:no');
    if (boostYes && boostNo) {
      const srcCard = v.pending.ui?.sourceCardKey ? activeCards(v)[v.pending.ui.sourceCardKey] : null;
      const boostSpec = srcCard?.boost;
      if (boostSpec) {
        const gainVal = simTaskValue(boostSpec.task, baseSt, baseSt.me);
        const replacedVal = boostSpec.replace ? simTaskValue(srcCard?.play, baseSt, baseSt.me) : 0;
        let costPenalty = 0;
        if (boostSpec.cost.kind === 'resource') {
          costPenalty = boostSpec.cost.amount * (baseSt.eggs[baseSt.me] >= boostSpec.cost.amount + 3 ? 0.9 : 1.15);
        } else if (boostSpec.cost.kind === 'discard') {
          costPenalty = boostSpec.cost.count * (baseSt.myHand.length >= 4 ? 2.1 : 3.2);
        } else if (boostSpec.cost.kind === 'baseDmg') {
          costPenalty = boostSpec.cost.amount * (baseSt.hp[baseSt.me] <= 8 ? 2.4 : 1.0);
        } else if (boostSpec.cost.kind === 'destroyOwn') {
          costPenalty = (boostSpec.cost.count ?? 1) * 4.5;
        }
        const net = gainVal - replacedVal - costPenalty;
        return { type: 'choose', key: net > 0 ? boostYes.key : boostNo.key };
      }
      return { type: 'choose', key: boostYes.key };
    }
    // Thunderbird Yes/No discard prompt
    const tbYes = choiceOpts.find((o) => o.key === 'tb:yes');
    const stopOpt = choiceOpts.find((o) => o.key === 'opt:done' || o.key === 'tb:stop');
    if (tbYes && stopOpt) {
      const oppCount = simUnitsOf(baseSt, baseSt.opp).length;
      const shouldDiscard = baseSt.myHand.length >= 3 || (baseSt.myHand.length >= 1 && (oppCount >= 2 || baseSt.hp[baseSt.opp] <= 3));
      return { type: 'choose', key: shouldDiscard ? tbYes.key : stopOpt.key };
    }
    // Legacy mixed Thunderbird prompt: discard card OR stop
    const cardOpts = opts.filter((o) => o.kind === 'card');
    const boardOpts = opts.filter((o) => o.kind === 'unit' || o.kind === 'base');
    if (stopOpt && cardOpts.length > 0) {
      if (baseSt.hp[baseSt.opp] > 3 && baseSt.myHand.length <= 2) {
        return { type: 'choose', key: stopOpt.key };
      }
      // Fall through to card discard selection if we have spare cards
    } else if (stopOpt && boardOpts.length > 0 && choiceOpts.length === 1) {
      // Optional 2nd board target (e.g. V4 Revitalization): fall through so opt:done competes against board targets
    } else {
      // King smack XXL OR Jumbled Hatchlings: x:N
      if (choiceOpts.every((o) => o.key.startsWith('x:'))) {
        const isBuffX =
          promptLower.includes('jumbled') ||
          choiceOpts.some((o) => (o.label || '').includes('+'));
        if (isBuffX) {
          // Jumbled Hatchlings: spend eggs for +X|+X (and prefer hitting an unchecked Cellar of Dynamite cost!)
          const cellar = v.me.sigils.find((s) => s && s.key === 'the_cellar_of_dynamite');
          const mask = cellar?.progressMask ?? 0;
          let bestOpt = choiceOpts[choiceOpts.length - 1];
          let bestVal = -1e9;
          for (const o of choiceOpts) {
            const x = parseInt(o.key.split(':')[1] || '0', 10);
            let val = x * 2.1 - Math.max(0, x - 4) * 0.5;
            if (cellar && 1 + x <= 9 && (mask & (1 << x)) === 0) val += 8;
            if (val > bestVal) {
              bestVal = val;
              bestOpt = o;
            }
          }
          return { type: 'choose', key: bestOpt.key };
        }
        const oppUnits = simUnitsOf(baseSt, baseSt.opp);
        const hasPorkStar = simHasSigil(baseSt, 'P', 'the_pork_star');
        let bestOpt = choiceOpts[choiceOpts.length - 1];
        let bestVal = -1e9;
        for (const o of choiceOpts) {
          const x = parseInt(o.key.split(':')[1] || '0', 10);
          let val = 0;
          if (x === 0) val = -5;
          else {
            const killsAny = oppUnits.some(({ u }) => simEffHp(baseSt, baseSt.opp, u) <= x);
            const exactKill = oppUnits.some(({ u }) => simEffHp(baseSt, baseSt.opp, u) === x);
            val = (killsAny ? 12 : 3) + (exactKill ? 4 : 0) - x * 0.4;
            if (hasPorkStar && x >= 7) val += 14;
          }
          if (val > bestVal) {
            bestVal = val;
            bestOpt = o;
          }
        }
        return { type: 'choose', key: bestOpt.key };
      }
      // Optional spend / summon (opt:yes / opt:no)
      const yesOpt = choiceOpts.find((o) => o.key === 'opt:yes');
      if (yesOpt) return { type: 'choose', key: yesOpt.key };
      // Sigil adjust +/-1
      const plusOpt = choiceOpts.find((o) => o.key === 'd:+1');
      const minusOpt = choiceOpts.find((o) => o.key === 'd:-1');
      if (plusOpt && minusOpt) {
        const mySigilNames = v.me.sigils.filter(Boolean).map((s) => (activeCards(v)[s!.key]?.name || '').toLowerCase());
        const isMine = mySigilNames.some((n) => n && promptLower.includes(n));
        return { type: 'choose', key: isMine ? plusOpt.key : minusOpt.key };
      }
      // Imperial Probe Droid (opt:discard / opt:keep)
      const probeDiscard = choiceOpts.find((o) => o.key === 'opt:discard');
      const probeKeep = choiceOpts.find((o) => o.key === 'opt:keep');
      if (probeDiscard && probeKeep) {
        return { type: 'choose', key: probeDiscard.key };
      }
      // Recruit (rec:...) or generic modal choices (m:0, m:1, ...)
      let bestOpt = choiceOpts[0];
      let bestScore = -1e9;
      for (const o of choiceOpts) {
        const lbl = (o.label || '').toLowerCase();
        let sc = 0;
        if (o.cardKey && activeCards(v)[o.cardKey]) {
          sc = cardHandKeepValue(o.cardKey, baseSt) + (activeCards(v)[o.cardKey].cost || 0) * 0.6;
        } else {
          if (lbl.includes('damage') || lbl.includes('destroy')) sc += simUnitsOf(baseSt, baseSt.opp).length > 0 ? 6 : 2;
          if (lbl.includes('draw')) sc += baseSt.myHand.length <= 5 ? 5.5 : 1.5;
          if (lbl.includes('+') && (lbl.includes('atk') || lbl.includes('hp') || lbl.includes('|'))) {
            sc += simUnitsOf(baseSt, baseSt.me).length > 0 ? 5.8 : -2;
          }
          if (lbl.includes('heal') || lbl.includes('nest') || lbl.includes('castle')) {
            sc += baseSt.hp[baseSt.me] <= 10 ? 6.5 : 2.5;
          }
          if (lbl.includes('stun')) sc += simUnitsOf(baseSt, baseSt.opp).length > 0 ? 5 : -1;
          if (lbl.includes('token') || lbl.includes('make') || lbl.includes('summon')) {
            sc += simLegalLanes(baseSt, baseSt.me).length > 0 ? 5.5 : -2;
          }
        }
        if (sc > bestScore) {
          bestScore = sc;
          bestOpt = o;
        }
      }
      return { type: 'choose', key: bestOpt.key };
    }
  }

  // 0b. Sigil choice prompt (Gardener Pig step 1)
  if (opts[0].kind === 'sigil') {
    let bestOpt = opts[0];
    let bestScore = -1e9;
    for (const opt of opts) {
      const s = opt.side && opt.slot != null ? baseSt.sigils[opt.side][opt.slot] : null;
      const val = s ? evaluateSigil(baseSt, opt.side!, s) : 1;
      if (val > bestScore) {
        bestScore = val;
        bestOpt = opt;
      }
    }
    return { type: 'choose', key: bestOpt.key };
  }

  // 1. Card choice prompt: distinguish discard-from-hand vs keep/summon/return/take
  if (opts[0].kind === 'card') {
    const handUids = new Set(baseSt.myHand.map((c) => c.uid));
    const isDiscardHand =
      promptLower.includes('discard') &&
      !promptLower.includes('from discard') &&
      !promptLower.includes('from your discard') &&
      !promptLower.includes('keep') &&
      !promptLower.includes('summon') &&
      !promptLower.includes('return') &&
      opts.every((o) => o.uid != null && handUids.has(o.uid));

    if (isDiscardHand) {
      let bestDiscard: PendingOption = opts[0];
      let bestKeepScore = -1e9;

      for (const opt of opts) {
        const remaining = baseSt.myHand.filter((c) => c.uid !== opt.uid);
        let keepScore = 0;
        const keyCounts = new Map<string, number>();
        for (const c of remaining) {
          const prevCount = keyCounts.get(c.key) || 0;
          keyCounts.set(c.key, prevCount + 1);
          keepScore += discardKeepValue(c.key, baseSt, prevCount, profile);
        }
        if (keepScore > bestKeepScore) {
          bestKeepScore = keepScore;
          bestDiscard = opt;
        }
      }
      return { type: 'choose', key: bestDiscard.key };
    }

    // Keep / Summon / Take / Return / Deck-top reorder
    const isOppDeckReorder =
      (promptLower.includes('opponent') || promptLower.includes('enemy')) &&
      (promptLower.includes('top') || promptLower.includes('order') || promptLower.includes('deck'));
    let bestPick: PendingOption = opts[0];
    let bestPickVal = -1e9;
    for (const opt of opts) {
      const k = opt.cardKey || baseSt.myHand.find((c) => c.uid === opt.uid)?.key || '';
      const d = activeCards(v)[k];
      let val = k ? cardHandKeepValue(k, baseSt) : 1;
      if (d) {
        if (promptLower.includes('summon') || promptLower.includes('revive')) {
          val += (d.atk ?? 1) * 1.6 + (d.hp ?? 1) * 1.2 + d.cost * 0.8;
        } else if (d.cost <= baseSt.round + 1) {
          val += 1.5;
        }
      }
      // For opponent's deck top reorder, prefer putting the LEAST useful card on top
      const score = isOppDeckReorder ? -val : val;
      if (score > bestPickVal) {
        bestPickVal = score;
        bestPick = opt;
      }
    }
    return { type: 'choose', key: bestPick.key };
  }

  // 2. Lane choice prompt (token spawn, play-cost unit placement, OR unit move, own side or opponent side!)
  if (opts[0].kind === 'lane') {
    const colonIdx = prompt.indexOf(':');
    const srcPrefix = colonIdx > 0 ? prompt.slice(0, colonIdx).trim().toLowerCase() : '';
    const namedUnitKey =
      srcPrefix && promptLower.includes('choose a lane')
        ? Object.keys(activeCards(v)).find((k) => activeCards(v)[k].type === 'unit' && activeCards(v)[k].name.toLowerCase() === srcPrefix)
        : undefined;
    const tokenKey = namedUnitKey || inferTokenKeyFromContext(v);
    const d = activeCards(v)[tokenKey] || activeCards(v)[TOKEN_SPECS.bird_1_1];
    let bestOpt = opts[0];
    let bestScore = -1e9;

    for (const opt of opts) {
      if (!opt.lane) continue;
      const targetSide: Side = opt.side || baseSt.me;
      const st = cloneSim(baseSt);
      if (promptLower.includes('move')) {
        // Heuristic for move destination: prefer open lane for own unit, blocked lane for enemy unit
        const oppositeSide = other(targetSide);
        const oppU = st.lanes[oppositeSide][opt.lane - 1];
        let moveScore = 0;
        if (targetSide === baseSt.me) {
          moveScore = oppU ? -simEffAtk(st, oppositeSide, oppU) : 4 + (5 - opt.lane) * 0.2;
        } else {
          // Moving an enemy unit: prefer putting it in front of our biggest blocker
          moveScore = oppU ? simEffAtk(st, baseSt.me, oppU) * 1.5 + simEffHp(st, baseSt.me, oppU) : -5;
        }
        if (moveScore > bestScore) {
          bestScore = moveScore;
          bestOpt = opt;
        }
        continue;
      }
      st.lanes[targetSide][opt.lane - 1] = {
        uid: ++st.nextUid,
        key: tokenKey,
        atkBase: d.atk ?? 1,
        atkMods: [],
        rawAtk: d.atk ?? 1,
        rawHp: d.hp ?? 1,
        baseAtk: d.atk ?? 1,
        baseHp: d.hp ?? 1,
        tmpAtk: 0,
        pierce: !!d.piercing,
        stunned: false,
        token: true,
        enteredSeq: st.nextSeq++,
      };
      const score = evalPendingOutcome(st, v, combatStartLane);
      if (score > bestScore) {
        bestScore = score;
        bestOpt = opt;
      }
    }
    return { type: 'choose', key: bestOpt.key };
  }

  // 3. Target choice prompt (damage, siphon, buff, debuff, stun, recall, destroy, heal, swap, trait)
  const siphonMatch = prompt.match(/siphon\s+(\d+)/i);
  const dmgMatch =
    prompt.match(/for\s+-?(\d+)\s+(?:damage|hp)/i) ||
    prompt.match(/deal\s+(\d+)\s+damage/i) ||
    prompt.match(/from\s+-(\d+)\s+hp/i);
  const isEverythingElse = /everything else/i.test(prompt);
  const buffMatch = prompt.match(/\+(\d+)\|\+(\d+)/);
  const atkOnlyBuff = prompt.match(/\+(\d+)\s*Atk/i);
  const hpOnlyBuff = prompt.match(/\+(\d+)\s*Hp/i);
  const atkDebuff = prompt.match(/-(\d+)\s*Atk/i);
  const isAllaka = /allaka-bam/i.test(prompt);
  const isStun = /\bstun\b/i.test(prompt);
  const isRecall = /\brecall\b/i.test(prompt);
  const isDestroy = /\bdestroy\b/i.test(prompt);
  const isHeal = /\bheal\b/i.test(prompt);

  let bestOpt = opts[0];
  let bestScore = -1e9;

  const skipOpt = opts.find((o) => o.key === 'skip:ability' || o.key === 'skip:chain');
  if (skipOpt) {
    const skipScore = evalPendingOutcome(cloneSim(baseSt), v, combatStartLane, profile);
    bestOpt = skipOpt;
    bestScore = skipScore;
  }

  for (const opt of opts) {
    if (opt.key === 'skip:ability' || opt.key === 'skip:chain') continue;
    const st = cloneSim(baseSt);
    const parts = opt.key.split(':');
    let wardPenalty = 0;
    if (opt.wardSpec) {
      if (opt.wardSpec.kind === 'resource') {
        wardPenalty = opt.wardSpec.amount * (baseSt.eggs[baseSt.me] >= opt.wardSpec.amount + 2 ? 1.15 : 1.55);
      } else if (opt.wardSpec.kind === 'discard') {
        wardPenalty = opt.wardSpec.count * (baseSt.myHand.length >= 4 ? 2.4 : 3.6);
      } else if (opt.wardSpec.kind === 'baseDmg') {
        wardPenalty = opt.wardSpec.amount * (baseSt.hp[baseSt.me] <= 8 ? 2.1 : 0.9);
      } else if (opt.wardSpec.kind === 'destroyOwn') {
        wardPenalty = (opt.wardSpec.count ?? 1) * 3.8;
      }
    } else if (opt.wardCostLabel) {
      const mNum = opt.wardCostLabel.match(/Ward\s+(\d+)/i);
      wardPenalty = mNum ? parseInt(mNum[1], 10) * 1.35 : 2.6;
    }
    if (isEverythingElse && dmgMatch) {
      const amt = parseInt(dmgMatch[1], 10);
      for (const s of ['B', 'P'] as Side[]) {
        for (let lane = 1; lane <= RULES.LANES; lane++) {
          if (`u:${s}:${lane}` !== opt.key && st.lanes[s][lane - 1]) {
            simDamageUnit(st, s, lane, amt);
          }
        }
        if (`b:${s}` !== opt.key) {
          simDamageBase(st, s, amt);
        }
      }
      if (st.hp[st.opp] <= 0 && st.hp[st.me] > 0) st.winner = st.me;
      else if (st.hp[st.me] <= 0 && st.hp[st.opp] > 0) st.winner = st.opp;
      else simCheckDeaths(st, combatStartLane > 1 ? combatStartLane - 1 : 0);
    } else if (isAllaka) {
      if (parts[0] === 'u') simDamageUnit(st, parts[1] as Side, +parts[2], 2);
      simDamageBase(st, st.opp, 2);
      if (st.hp[st.opp] <= 0) st.winner = st.me;
      else simCheckDeaths(st, combatStartLane > 1 ? combatStartLane - 1 : 0);
    } else if (siphonMatch) {
      const amt = parseInt(siphonMatch[1], 10);
      const dealt = simApplyTargetDamage(st, opt.key, amt);
      if (dealt > 0) simHealBaseCapped(st, st.me, dealt);
    } else if (dmgMatch) {
      const amt = parseInt(dmgMatch[1], 10);
      simApplyTargetDamage(st, opt.key, amt);
    } else if (isDestroy && parts[0] === 'u') {
      const u = st.lanes[parts[1] as Side][+parts[2] - 1];
      if (u) {
        u.rawHp = -99;
        simCheckDeaths(st, combatStartLane > 1 ? combatStartLane - 1 : 0);
      }
    } else if (isStun && parts[0] === 'u') {
      const u = st.lanes[parts[1] as Side][+parts[2] - 1];
      if (u) u.stunned = true;
    } else if (isRecall && parts[0] === 'u') {
      const ts = parts[1] as Side;
      const tl = +parts[2];
      if (st.lanes[ts][tl - 1]) {
        st.lanes[ts][tl - 1] = null;
        if (st.handCount[ts] < RULES.MAX_HAND) st.handCount[ts]++;
      }
    } else if (buffMatch) {
      const atk = parseInt(buffMatch[1], 10);
      const hp = parseInt(buffMatch[2], 10);
      if (parts[0] === 'u') {
        const ts = parts[1] as Side;
        const u = st.lanes[ts][+parts[2] - 1];
        if (u) {
          if (atk) simApplyAtkMod(st, ts, u, { kind: 'add', amount: atk });
          u.rawHp += hp;
        }
      }
    } else if (atkOnlyBuff || hpOnlyBuff) {
      if (parts[0] === 'u') {
        const ts = parts[1] as Side;
        const u = st.lanes[ts][+parts[2] - 1];
        if (u) {
          if (atkOnlyBuff) simApplyAtkMod(st, ts, u, { kind: 'add', amount: parseInt(atkOnlyBuff[1], 10) });
          if (hpOnlyBuff) u.rawHp += parseInt(hpOnlyBuff[1], 10);
        }
      } else if (parts[0] === 'b' && hpOnlyBuff) {
        st.hp[parts[1] as Side] += parseInt(hpOnlyBuff[1], 10);
      }
    } else if (atkDebuff) {
      const amt = parseInt(atkDebuff[1], 10);
      if (parts[0] === 'u') {
        const ts = parts[1] as Side;
        const u = st.lanes[ts][+parts[2] - 1];
        if (u) simApplyAtkMod(st, ts, u, { kind: 'add', amount: -amt });
      }
    } else if (isHeal) {
      if (parts[0] === 'b') st.hp[parts[1] as Side] += 3;
      else if (parts[0] === 'u') {
        const u = st.lanes[parts[1] as Side][+parts[2] - 1];
        if (u) u.rawHp += 3;
      }
    } else {
      // Unknown target prompt fallback: prefer enemy strongest unit > enemy base > own strongest unit
      let s = 1;
      if (opt.side !== v.side) {
        if (opt.kind === 'unit' && opt.lane) {
          const u = baseSt.lanes[opt.side!][opt.lane - 1];
          s =
            10 +
            (u
              ? simEffAtk(baseSt, opt.side!, u) * 2 +
                simEffHp(baseSt, opt.side!, u) +
                simUnitOngoingThreat(baseSt, opt.side!, opt.lane, u) * 1.4
              : 0);
        } else {
          s = 6;
        }
      } else if (opt.kind === 'unit' && opt.lane) {
        const u = baseSt.lanes[v.side][opt.lane - 1];
        s = 2 + (u ? simEffAtk(baseSt, v.side, u) + simEffHp(baseSt, v.side, u) : 0);
      }
      const lethalPenalty = opt.wardLethal ? 10000 : 0;
      if (s - wardPenalty - lethalPenalty > bestScore) {
        bestScore = s - wardPenalty - lethalPenalty;
        bestOpt = opt;
      }
      continue;
    }

    const winsNow = st.winner === st.me || st.hp[st.opp] <= 0;
    const lethalPenalty = opt.wardLethal && !winsNow ? 10000 : 0;
    const effectivePenalty = winsNow ? 0 : wardPenalty;
    const score = evalPendingOutcome(st, v, combatStartLane, profile) - effectivePenalty - lethalPenalty;
    if (score > bestScore) {
      bestScore = score;
      bestOpt = opt;
    }
  }

  return { type: 'choose', key: bestOpt.key };
}

// ---------------------------------------------------------------------------
// Validation & Main Entry Point
// ---------------------------------------------------------------------------

function toValidatedPlayAction(v: PlayerView, act: SimAction): ActionInput | null {
  if (act.type === 'useSigil') {
    const s = v.me.sigils[act.slot];
    if (!s || !s.canUseNow) return null;
    return { type: 'useSigil', slot: act.slot };
  }
  const h = v.me.hand.find((c) => c.uid === act.uid && c.ok);
  if (!h) return null;
  const d = activeCards(v)[h.key];
  if (!d) return null;

  if (d.type === 'unit') {
    if (h.castAnywhere) return { type: 'play', uid: h.uid };
    if (!h.lanes || !h.lanes.length) return null;
    const lane = act.lane && h.lanes.includes(act.lane) ? act.lane : h.lanes[0];
    return { type: 'play', uid: h.uid, lane };
  }

  if (d.type === 'sigil') {
    if (!h.sigilSlots || !h.sigilSlots.length) return null;
    const slot = act.slot != null && h.sigilSlots.includes(act.slot) ? act.slot : h.sigilSlots[0];
    return { type: 'play', uid: h.uid, slot };
  }

  // Trick
  if (h.targets && h.targets.length) {
    if (act.target && h.targets.includes(act.target)) {
      return { type: 'play', uid: h.uid, target: act.target };
    }
    return { type: 'play', uid: h.uid, target: h.targets[0] };
  }
  return { type: 'play', uid: h.uid };
}

// Bot decides solely from its own PlayerView + optional knowledge of its own deck profile (zero hidden-information peeking).
export function chooseBotAction(v: PlayerView, opts?: BotDecisionOptions): ActionInput | null {
  if (!v || v.winner) return null;

  const profile = opts
    ? resolveBotDeckProfile({
        side: v.side,
        deckId: opts.deckId,
        deckList: opts.deckList,
        deckProfile: opts.deckProfile,
      })
    : undefined;

  // 1. Mulligan
  if (v.phase === 'mulligan') {
    return chooseMulliganAction(v, profile);
  }

  // 2. Pending prompts (target, lane, discard)
  if (v.pending) {
    return choosePendingAction(v, profile);
  }

  // 3. React Entry decision
  if (v.phase === 'reactEntry') {
    if (v.turn !== v.side) return null;
    if (!v.reactOk) return { type: 'react', enter: false };

    const reactSim = simFromView(v);
    reactSim.phase = 'react';
    reactSim.reactStarted = false;
    const plan = searchBestPlan(reactSim, 3, profile);

    // If opponent (Pigs) has Righty on board and cards in hand, triggering React gives them +2 snouts
    const rightyCount = reactSim.lanes.P.filter((u) => u && u.key === 'righty').length;
    const oppRightyTax = v.side === 'B' && rightyCount > 0 && v.opp.handCount > 0 ? rightyCount * 1.4 : 0;
    // Enter React if playing Tricks/Sigils meaningfully improves our outcome (and don't pointlessly enter React if we still lose)
    const threshold = plan.score >= WIN_SCORE * 0.5 || plan.passScore <= LOSS_SCORE * 0.5 ? 0 : 0.35 + oppRightyTax;
    if (plan.actions.length > 0 && plan.score > plan.passScore + threshold && plan.score > LOSS_SCORE * 0.5) {
      return { type: 'react', enter: true };
    }
    return { type: 'react', enter: false };
  }

  // 4. Play / React main turn
  if (v.turn !== v.side || v.passed[v.side]) return null;
  const fallbackPass: ActionInput = v.phase === 'react' && !v.reactStarted ? { type: 'react', enter: false } : { type: 'pass' };

  const playable = v.me.hand.filter((h) => h.ok);
  const hasUsableSigil = v.me.sigils.some((s) => s?.canUseNow);
  if (!playable.length && !hasUsableSigil) return fallbackPass;

  const baseSt = simFromView(v);
  const plan = searchBestPlan(baseSt, v.phase === 'react' ? 3 : 4, profile);

  // Only spend cards if our planned sequence beats passing (or saves us from losing / wins the game)
  const threshold = plan.score >= WIN_SCORE * 0.5 || plan.passScore <= LOSS_SCORE * 0.5 ? 0 : 0.2;
  if (!plan.actions.length || plan.score <= plan.passScore + threshold) {
    return fallbackPass;
  }

  // Strategic pass-first to hold React priority when our entire plan is reactive Tricks / combat Sigils
  if (shouldPassToHoldReact(v, plan, baseSt, profile)) {
    return fallbackPass;
  }

  const validated = toValidatedPlayAction(v, plan.actions[0]);
  return validated ?? fallbackPass;
}
