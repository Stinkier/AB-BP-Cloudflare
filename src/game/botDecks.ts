import { CARDS, type CardDef, type Side } from './cards';
import { DECKS } from './decks';

export type BotDeckTier = 'easy' | 'medium' | 'hard';

export type BotDeckArchetype =
  | 'aggro'
  | 'tempo'
  | 'midrange'
  | 'control'
  | 'combo'
  | 'ramp'
  | 'trick_synergy';

export interface BotComboPair {
  enabler: string;
  payoff: string;
  /** Extra evaluation weight when enabler and payoff work together (default 1.2). */
  bonus?: number;
  /** Prefer playing the enabler before spending the payoff. */
  playEnablerFirst?: boolean;
  note?: string;
}

export interface BotDeckProfile {
  deckId?: string;
  name?: string;
  side: Side;
  tier?: BotDeckTier;
  archetype: BotDeckArchetype;
  avgCost: number;
  /** 0.75 (defensive control) -> 1.0 (balanced) -> 1.35 (aggressive burn/swarm). */
  aggression: number;
  /** Scales hand retention & draw valuation (0.85 aggro -> 1.25 control/combo). */
  cardAdvantageWeight: number;
  /** Scales value of preserving board presence for board buffs / swarm payoffs. */
  boardPreservationWeight: number;
  /** Scales preference for passing first to hold React priority with tricks. */
  reactPatienceWeight: number;
  /** Card-specific mulligan keep bonuses (+score keeps, -score swaps). */
  mulliganKeep: Record<string, number>;
  /** Card-specific mulligan toss penalties (positive magnitude subtracted from keep score). */
  mulliganToss: Record<string, number>;
  /** Extra hand retention value so the bot doesn't burn combo pieces or finishers early. */
  keepInHandBonus: Record<string, number>;
  /** High-priority ongoing engines/sigils to prioritize deploying and protecting. */
  keyEngines: string[];
  /** Primary win conditions / finishers. */
  finishers: string[];
  /** Reactive tricks/combat sigils this deck prefers holding for React phase. */
  holdForReactKeys: string[];
  /** Sigils this deck wants to play proactively in Play phase instead of waiting for React. */
  proactiveSigilKeys: string[];
  /** Deck-specific multi-card synergies and sequencing pairs. */
  comboPairs: BotComboPair[];
  /** Optional human-written strategy guide for this deck. */
  guideText?: string;
}

export interface BotDeckEntry {
  id: string;
  name: string;
  side: Side;
  tier: BotDeckTier;
  list: [string, number][];
  guideText?: string;
  profileOverrides?: Partial<BotDeckProfile>;
}

const RAMP_KEYS = new Set([
  'mating_season',
  'nursery',
  'r2_egg2',
  'piggy_bank',
  'egg_factory',
  'golden_egg',
]);

function isBoardWideBuffCard(d: CardDef): boolean {
  const play = d.play;
  if (play) {
    if (play.t === 'buffAllPigs' || play.t === 'energize') return true;
    if (
      (play.t === 'modStats' || play.t === 'modifyUnit') &&
      (play.scope === 'allOwnUnits' || play.scope === 'allOtherOwnUnits' || play.scope === 'allUnits') &&
      ((play.atk ?? 0) > 0 || (play.hp ?? 0) > 0)
    ) {
      return true;
    }
  }
  if (d.passiveAura && ((d.passiveAura.atk ?? 0) > 0 || (d.passiveAura.hp ?? 0) > 0)) {
    return true;
  }
  return false;
}

function isEngineCard(d: CardDef): boolean {
  if (d.type === 'sigil') {
    return d.sigilType === 'quest' || !!d.sor || !!d.passiveAura || !!d.costAura || !!d.onPlayTrick || !!d.onPlayCard;
  }
  return !!(
    d.sor ||
    d.beforeCombat ||
    d.passiveAura ||
    d.enemyPassiveAura ||
    d.costAura ||
    d.onPlayTrick ||
    d.onPlayCard ||
    d.onPlayCardFromHand ||
    d.onAllyPlayed ||
    d.onDrawCard ||
    d.onAllyDestroyed
  );
}

function isRemovalOrBurnTrick(d: CardDef): boolean {
  if (d.type !== 'trick' || !d.play) return false;
  const t = d.play.t;
  return (
    t === 'damageAny' ||
    t === 'allakaBam' ||
    t === 'dealDamage' ||
    t === 'destroyTarget' ||
    t === 'fireOrb' ||
    t === 'kingSmackXxl' ||
    t === 'desert' ||
    t === 'stunTarget'
  );
}

function isTokenOrSwarmCard(d: CardDef): boolean {
  const t = d.play?.t || d.sor?.t || d.death?.t;
  return t === 'token' || t === 'spawnTokens' || t === 'pigPen';
}

function isHealOrDefenseCard(key: string, d: CardDef): boolean {
  const t = d.play?.t || d.sor?.t;
  return (
    t === 'healBase' ||
    t === 'shieldBase' ||
    t === 'auraOfFortitude' ||
    key === 'aura_of_fortitude' ||
    !!d.lifestealBaseCap
  );
}

function isRampCard(key: string, d: CardDef): boolean {
  if (RAMP_KEYS.has(key)) return true;
  const t = d.play?.t || d.sor?.t;
  return t === 'gainResource' || t === 'matingSeason';
}

function isTrickPayoffCard(d: CardDef): boolean {
  return !!(d.onPlayTrick || (d.costAura && (d.costAura.scope === 'ownTrick' || d.costAura.scope === 'allTrick')));
}

function normalizeDeckEntries(deck: [string, number][] | string[]): [string, number][] {
  if (!deck.length) return [];
  if (typeof deck[0] === 'string') {
    const counts = new Map<string, number>();
    for (const k of deck as string[]) {
      if (CARDS[k]) counts.set(k, (counts.get(k) || 0) + 1);
    }
    return [...counts.entries()];
  }
  return (deck as [string, number][]).filter(([k, n]) => !!CARDS[k] && n > 0);
}

/**
 * Extracts lightweight strategy hints from an optional plain-text deck guide
 * (e.g., archetype keywords and card names mentioned near "mulligan", "keep",
 * "finisher", or "react"). Explicit `profileOverrides` always take precedence.
 */
export function parseGuideHints(
  guideText: string | undefined,
  deckKeys: string[],
  side: Side
): Partial<BotDeckProfile> {
  if (!guideText || !guideText.trim()) return {};
  const text = guideText.toLowerCase();
  const hints: Partial<BotDeckProfile> = { guideText };

  // Archetype cues
  if (/\b(hyper[- ]?aggro|aggro|rush|burn|face)\b/.test(text)) {
    hints.archetype = 'aggro';
    hints.aggression = 1.28;
  } else if (/\b(control|stall|late[- ]?game|grinder|attrition)\b/.test(text)) {
    hints.archetype = 'control';
    hints.aggression = 0.84;
    hints.cardAdvantageWeight = 1.18;
  } else if (/\b(ramp|big\s+(birds|pigs)|mana\s+ramp|egg\s+ramp)\b/.test(text)) {
    hints.archetype = 'ramp';
    hints.aggression = 0.94;
  } else if (/\b(combo|otk|synergy\s+combo)\b/.test(text)) {
    hints.archetype = 'combo';
    hints.cardAdvantageWeight = 1.16;
  } else if (/\b(trick[ -]?heavy|trick[ -]?synergy|spell[ -]?slinger)\b/.test(text)) {
    hints.archetype = 'trick_synergy';
    hints.reactPatienceWeight = 1.18;
  } else if (/\b(tempo)\b/.test(text)) {
    hints.archetype = 'tempo';
    hints.aggression = 1.12;
  }

  // Sentence-level card name extraction for mulligan / finisher / react cues
  const uniqueKeys = [...new Set(deckKeys)].filter((k) => CARDS[k]?.side === side);
  const sentences = text.split(/[.!?\n;]+/).map((s) => s.trim()).filter(Boolean);
  const mullKeep: Record<string, number> = {};
  const finishers: string[] = [];
  const holdReact: string[] = [];

  for (const sentence of sentences) {
    const isMull = /\b(mulligan|opening\s+hand|keep|look\s+for|dig\s+for)\b/.test(sentence);
    const isToss = /\b(toss|throw\s+back|ship|don't\s+keep|never\s+keep)\b/.test(sentence);
    const isFinish = /\b(finisher|win\s+con|win\s+condition|close\s+out|lethal|payoff)\b/.test(sentence);
    const isReact = /\b(react|save\s+for\s+react|hold\s+for\s+react|reactive)\b/.test(sentence);

    if (!isMull && !isToss && !isFinish && !isReact) continue;

    for (const k of uniqueKeys) {
      const name = CARDS[k].name.toLowerCase();
      if (!name || name.length < 3 || !sentence.includes(name)) continue;
      if (isMull && !isToss) mullKeep[k] = Math.max(mullKeep[k] ?? 0, 2.5);
      if (isFinish && !finishers.includes(k)) finishers.push(k);
      if (isReact && CARDS[k].type !== 'unit' && !holdReact.includes(k)) holdReact.push(k);
    }
  }

  if (Object.keys(mullKeep).length) hints.mulliganKeep = mullKeep;
  if (finishers.length) hints.finishers = finishers;
  if (holdReact.length) hints.holdForReactKeys = holdReact;
  return hints;
}

/**
 * Automatically analyzes ANY decklist to build a complete strategic profile
 * for the bot, then merges optional guide hints and explicit overrides on top.
 */
export function analyzeDeckProfile(
  deckInput: [string, number][] | string[],
  side: Side,
  overrides?: Partial<BotDeckProfile>,
  guideText?: string
): BotDeckProfile {
  const entries = normalizeDeckEntries(deckInput);
  const allKeys: string[] = [];
  let totalCards = 0;
  let totalCost = 0;
  let unitCards = 0;
  let trickCards = 0;
  let sigilCards = 0;
  let questCards = 0;
  let rampCards = 0;
  let lowCostUnits = 0;
  let highCostCards = 0;
  let boardBuffCards = 0;
  let removalBurnCards = 0;
  let swarmCards = 0;
  let healDefCards = 0;
  let trickPayoffCards = 0;

  const keyEngines = new Set<string>();
  const finishers = new Set<string>();
  const holdForReactKeys = new Set<string>();
  const proactiveSigilKeys = new Set<string>();
  const mulliganKeep: Record<string, number> = {};
  const mulliganToss: Record<string, number> = {};
  const keepInHandBonus: Record<string, number> = {};
  const comboPairs: BotComboPair[] = [];

  for (const [key, count] of entries) {
    const d = CARDS[key];
    if (!d) continue;
    allKeys.push(key);
    totalCards += count;
    const cost = d.cost ?? 0;
    totalCost += cost * count;

    if (d.type === 'unit') {
      unitCards += count;
      if (cost <= 2) lowCostUnits += count;
    } else if (d.type === 'trick') {
      trickCards += count;
    } else if (d.type === 'sigil') {
      sigilCards += count;
      if (d.sigilType === 'quest') questCards += count;
    }

    if (cost >= 5) highCostCards += count;
    if (isRampCard(key, d)) rampCards += count;
    if (isBoardWideBuffCard(d)) boardBuffCards += count;
    if (isRemovalOrBurnTrick(d)) removalBurnCards += count;
    if (isTokenOrSwarmCard(d)) swarmCards += count;
    if (isHealOrDefenseCard(key, d)) healDefCards += count;
    if (isTrickPayoffCard(d)) trickPayoffCards += count;

    // Classify individual card roles
    if (d.type === 'sigil' && d.sigilType === 'quest') {
      keyEngines.add(key);
      proactiveSigilKeys.add(key);
      mulliganKeep[key] = Math.max(mulliganKeep[key] ?? 0, 4.0);
    } else if (isRampCard(key, d) && cost <= 3) {
      keyEngines.add(key);
      if (d.type === 'sigil') proactiveSigilKeys.add(key);
      mulliganKeep[key] = Math.max(mulliganKeep[key] ?? 0, 3.2);
    } else if (isEngineCard(d)) {
      keyEngines.add(key);
      if (d.type === 'sigil' && !isBoardWideBuffCard(d)) {
        proactiveSigilKeys.add(key);
      }
      if (cost <= 3) {
        mulliganKeep[key] = Math.max(mulliganKeep[key] ?? 0, 1.5);
      }
    }

    if (cost >= 5 && (d.type === 'unit' || isBoardWideBuffCard(d) || isRemovalOrBurnTrick(d))) {
      finishers.add(key);
      mulliganToss[key] = Math.max(mulliganToss[key] ?? 0, 2.5);
      keepInHandBonus[key] = Math.max(keepInHandBonus[key] ?? 0, isBoardWideBuffCard(d) ? 1.8 : 0.7);
    } else if (isBoardWideBuffCard(d)) {
      finishers.add(key);
      keepInHandBonus[key] = Math.max(keepInHandBonus[key] ?? 0, 1.2);
      if (d.type !== 'unit' && !d.noReact) {
        holdForReactKeys.add(key);
      }
    }

    if (d.type === 'trick' && !d.noReact) {
      if (isRemovalOrBurnTrick(d) || d.play?.t === 'buffPig' || d.play?.t === 'modifyUnit' || d.play?.t === 'modStats') {
        holdForReactKeys.add(key);
      }
    }
  }

  const avgCost = totalCards > 0 ? totalCost / totalCards : 2.6;

  // Infer archetype from deck composition
  let archetype: BotDeckArchetype = 'midrange';
  if (rampCards >= 4 && highCostCards >= 5) {
    archetype = 'ramp';
  } else if (trickCards >= 14 || (trickPayoffCards >= 3 && trickCards >= 10)) {
    archetype = 'trick_synergy';
  } else if (questCards >= 2) {
    archetype = 'combo';
  } else if (avgCost <= 2.35 && lowCostUnits >= 13) {
    archetype = 'aggro';
  } else if (avgCost >= 3.15 || (removalBurnCards + healDefCards >= 11 && highCostCards >= 6)) {
    archetype = 'control';
  } else if (avgCost <= 2.65 && removalBurnCards >= 6) {
    archetype = 'tempo';
  }

  // Automatic combo pair discovery
  const swarmKeys = allKeys.filter((k) => isTokenOrSwarmCard(CARDS[k]));
  const buffKeys = allKeys.filter((k) => isBoardWideBuffCard(CARDS[k]));
  for (const enabler of swarmKeys.slice(0, 4)) {
    for (const payoff of buffKeys.slice(0, 3)) {
      if (enabler !== payoff) {
        comboPairs.push({ enabler, payoff, bonus: 1.15, playEnablerFirst: true });
      }
    }
  }
  const trickEnablers = allKeys.filter((k) => isTrickPayoffCard(CARDS[k]));
  const cheapTricks = allKeys.filter((k) => CARDS[k].type === 'trick' && (CARDS[k].cost ?? 0) <= 2);
  for (const enabler of trickEnablers.slice(0, 3)) {
    for (const payoff of cheapTricks.slice(0, 4)) {
      comboPairs.push({ enabler, payoff, bonus: 1.0, playEnablerFirst: true });
    }
  }

  // Posture weights by archetype
  let aggression = 1.0;
  let cardAdvantageWeight = 1.0;
  let boardPreservationWeight = 1.0 + Math.min(0.3, boardBuffCards * 0.045);
  let reactPatienceWeight = 1.0;

  switch (archetype) {
    case 'aggro':
      aggression = 1.24;
      cardAdvantageWeight = 0.88;
      boardPreservationWeight = Math.max(boardPreservationWeight, 1.05);
      reactPatienceWeight = 0.88;
      break;
    case 'tempo':
      aggression = 1.12;
      cardAdvantageWeight = 0.96;
      reactPatienceWeight = 1.08;
      break;
    case 'control':
      aggression = 0.84;
      cardAdvantageWeight = 1.18;
      boardPreservationWeight = 0.95;
      reactPatienceWeight = 1.18;
      break;
    case 'ramp':
      aggression = 0.94;
      cardAdvantageWeight = 1.1;
      reactPatienceWeight = 1.0;
      break;
    case 'combo':
      aggression = 0.92;
      cardAdvantageWeight = 1.16;
      boardPreservationWeight = 1.08;
      reactPatienceWeight = 1.1;
      break;
    case 'trick_synergy':
      aggression = 1.02;
      cardAdvantageWeight = 1.12;
      reactPatienceWeight = 1.18;
      break;
    default:
      break;
  }

  // Slight swarm boost if deck runs many token makers + buffs
  if (swarmCards >= 4 && boardBuffCards >= 3) {
    boardPreservationWeight = Math.min(1.38, boardPreservationWeight + 0.14);
  }
  // If deck is very unit-light, preserve cards & react patiently
  if (totalCards > 0 && unitCards / totalCards < 0.48) {
    reactPatienceWeight = Math.min(1.25, reactPatienceWeight + 0.08);
  }

  const baseProfile: BotDeckProfile = {
    side,
    archetype,
    avgCost: Math.round(avgCost * 100) / 100,
    aggression,
    cardAdvantageWeight,
    boardPreservationWeight,
    reactPatienceWeight,
    mulliganKeep,
    mulliganToss,
    keepInHandBonus,
    keyEngines: [...keyEngines],
    finishers: [...finishers],
    holdForReactKeys: [...holdForReactKeys],
    proactiveSigilKeys: [...proactiveSigilKeys],
    comboPairs,
    guideText,
  };

  const guideHints = parseGuideHints(guideText ?? overrides?.guideText, allKeys, side);
  return mergeBotDeckProfiles(baseProfile, guideHints, overrides);
}

export function mergeBotDeckProfiles(
  base: BotDeckProfile,
  ...patches: (Partial<BotDeckProfile> | undefined)[]
): BotDeckProfile {
  let out: BotDeckProfile = {
    ...base,
    mulliganKeep: { ...base.mulliganKeep },
    mulliganToss: { ...base.mulliganToss },
    keepInHandBonus: { ...base.keepInHandBonus },
    keyEngines: [...base.keyEngines],
    finishers: [...base.finishers],
    holdForReactKeys: [...base.holdForReactKeys],
    proactiveSigilKeys: [...base.proactiveSigilKeys],
    comboPairs: [...base.comboPairs],
  };

  for (const p of patches) {
    if (!p) continue;
    out = {
      ...out,
      ...p,
      mulliganKeep: { ...out.mulliganKeep, ...(p.mulliganKeep || {}) },
      mulliganToss: { ...out.mulliganToss, ...(p.mulliganToss || {}) },
      keepInHandBonus: { ...out.keepInHandBonus, ...(p.keepInHandBonus || {}) },
      keyEngines: p.keyEngines ? [...new Set([...out.keyEngines, ...p.keyEngines])] : out.keyEngines,
      finishers: p.finishers ? [...new Set([...out.finishers, ...p.finishers])] : out.finishers,
      holdForReactKeys: p.holdForReactKeys
        ? [...new Set([...out.holdForReactKeys, ...p.holdForReactKeys])]
        : out.holdForReactKeys,
      proactiveSigilKeys: p.proactiveSigilKeys
        ? [...new Set([...out.proactiveSigilKeys, ...p.proactiveSigilKeys])]
        : out.proactiveSigilKeys,
      comboPairs: p.comboPairs ? [...out.comboPairs, ...p.comboPairs] : out.comboPairs,
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tiered Bot Deck Registry (Ready for Easy / Medium / Hard Premium Decks)
// ---------------------------------------------------------------------------

export const BOT_DECK_REGISTRY: BotDeckEntry[] = [
  {
    id: 'starter_birds',
    name: DECKS.B.name,
    side: 'B',
    tier: 'easy',
    list: DECKS.B.list,
    guideText:
      'Tempo midrange Birds starter. Mulligan for Mating Season, 1-drops (Red, Spies), and Boulder Bros. Save Energize and Turbo Charge for boards with multiple Birds, and hold Egg Bomb or Allaka-BAM for React priority when possible.',
    profileOverrides: {
      archetype: 'tempo',
      aggression: 1.05,
      mulliganKeep: {
        mating_season: 3.5,
        boulder_bros: 1.5,
        red: 1.5,
        spies: 1.5,
      },
      proactiveSigilKeys: ['mating_season'],
      holdForReactKeys: ['egg_bomb', 'allaka_bam', 'turbo_charge', 'energize'],
      comboPairs: [
        { enabler: 'mating_season', payoff: 'charged_chuck', bonus: 1.4, playEnablerFirst: true },
        { enabler: 'boulder_bros', payoff: 'energize', bonus: 1.5, playEnablerFirst: true },
        { enabler: 'boulder_bros', payoff: 'turbo_charge', bonus: 1.3, playEnablerFirst: true },
      ],
    },
  },
  {
    id: 'starter_pigs',
    name: DECKS.P.name,
    side: 'P',
    tier: 'easy',
    list: DECKS.P.list,
    guideText:
      'Swarm midrange Pigs starter. Mulligan for Small Pig, Stick Pig, Leprechaun Pig, and Graveyard. Build wide boards with Pig Pen and Graveyard before slamming Big Boss or Vigorous Training.',
    profileOverrides: {
      archetype: 'midrange',
      aggression: 1.02,
      boardPreservationWeight: 1.18,
      mulliganKeep: {
        small_pig: 1.5,
        stick_pig: 1.5,
        graveyard: 2.0,
        leprechaun_pig: 1.4,
      },
      holdForReactKeys: ['dynamite', 'vigorous_training', 'calvin_swine'],
      comboPairs: [
        { enabler: 'pig_pen', payoff: 'big_boss', bonus: 1.7, playEnablerFirst: true },
        { enabler: 'graveyard', payoff: 'big_boss', bonus: 1.5, playEnablerFirst: true },
        { enabler: 'pig_pen', payoff: 'vigorous_training', bonus: 1.4, playEnablerFirst: true },
        { enabler: 'chemist_pig', payoff: 'foreman_pig_lockdown', bonus: 1.35, playEnablerFirst: true },
      ],
    },
  },
];

const profileCache = new Map<string, BotDeckProfile>();

function deckSignature(side: Side, list: [string, number][]): string {
  const sorted = [...list].sort((a, b) => a[0].localeCompare(b[0]));
  return `${side}:${sorted.map(([k, n]) => `${k}=${n}`).join(',')}`;
}

export function getBotDecks(side?: Side, tier?: BotDeckTier): BotDeckEntry[] {
  return BOT_DECK_REGISTRY.filter((e) => (!side || e.side === side) && (!tier || e.tier === tier));
}

export function getBotDeckById(id: string): BotDeckEntry | undefined {
  return BOT_DECK_REGISTRY.find((e) => e.id === id);
}

/**
 * Picks a registered bot deck for the given side and difficulty tier.
 * Falls back gracefully to lower tiers or the default starter deck if a tier has no decks registered yet.
 */
export function pickBotDeck(side: Side, tier: BotDeckTier, rng = Math.random): BotDeckEntry {
  const exact = getBotDecks(side, tier);
  if (exact.length > 0) {
    return exact[Math.floor(rng() * exact.length) % exact.length];
  }
  const fallbackOrder: BotDeckTier[] = tier === 'hard' ? ['medium', 'easy'] : tier === 'medium' ? ['easy'] : ['medium', 'hard'];
  for (const fb of fallbackOrder) {
    const list = getBotDecks(side, fb);
    if (list.length > 0) return list[Math.floor(rng() * list.length) % list.length];
  }
  return BOT_DECK_REGISTRY.find((e) => e.side === side) ?? BOT_DECK_REGISTRY[0];
}

/**
 * Resolves a cached BotDeckProfile from a registered deck ID, an explicit decklist,
 * or falls back to analyzing the matching registered entry if the decklist matches one.
 */
export function resolveBotDeckProfile(opts: {
  side: Side;
  deckId?: string;
  deckList?: [string, number][];
  deckProfile?: BotDeckProfile;
}): BotDeckProfile | undefined {
  if (opts.deckProfile) return opts.deckProfile;

  if (opts.deckId) {
    const entry = getBotDeckById(opts.deckId);
    if (entry) {
      const cacheKey = `id:${entry.id}`;
      let prof = profileCache.get(cacheKey);
      if (!prof) {
        prof = analyzeDeckProfile(
          entry.list,
          entry.side,
          { ...entry.profileOverrides, deckId: entry.id, name: entry.name, tier: entry.tier },
          entry.guideText
        );
        profileCache.set(cacheKey, prof);
      }
      return prof;
    }
  }

  if (opts.deckList && opts.deckList.length > 0) {
    const sig = deckSignature(opts.side, opts.deckList);
    let prof = profileCache.get(sig);
    if (!prof) {
      // Check if this exact decklist matches a registered BotDeckEntry with a custom guide/profile
      const matched = BOT_DECK_REGISTRY.find(
        (e) => e.side === opts.side && deckSignature(e.side, e.list) === sig
      );
      if (matched) {
        prof = analyzeDeckProfile(
          matched.list,
          matched.side,
          { ...matched.profileOverrides, deckId: matched.id, name: matched.name, tier: matched.tier },
          matched.guideText
        );
      } else {
        prof = analyzeDeckProfile(opts.deckList, opts.side);
      }
      if (profileCache.size > 128) profileCache.clear();
      profileCache.set(sig, prof);
    }
    return prof;
  }

  return undefined;
}
