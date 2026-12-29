import type { PublicCard, Side, SigilType, TraitKind } from '../game/cards';
import type { ActiveEffect, PlayerView, UnitView } from '../game/engine';
import { isWardOneValue, tokenizeCardDesc } from './cardText';

export interface GlossaryItem {
  id: string;
  kind: 'trait' | 'play' | 'trigger' | 'action' | 'quest';
  trait?: TraitKind;
  wardBadge?: '1' | 'special';
  label: string;
  description: string;
}

export interface QuestProgressInfo {
  key: string;
  progress: number;
  goal: number;
  label: string;
  progressMask?: number;
}

export interface InspectCardItem {
  id: string;
  key: string;
  cost?: number;
  atk?: number;
  hasAtk?: boolean;
  hp?: number;
  cd?: number | '∞';
  traits?: TraitKind[];
  effects?: ActiveEffect[];
  questProgress?: QuestProgressInfo;
  stunned?: boolean;
  isToken?: boolean;
  madeBy?: string;
  contextLabel?: string;
}

export type BoardInspectTarget =
  | { kind: 'unit'; owner: 'me' | 'opp'; lane: number }
  | { kind: 'sigil'; owner: 'me' | 'opp'; index: number };

const TRAIT_ORDER: TraitKind[] = ['guard', 'shielded', 'piercing', 'repel', 'bubble', 'lifesteal', 'ward'];

function traitLabel(trait: TraitKind): string {
  if (trait === 'guard') return 'Guard';
  if (trait === 'shielded') return 'Shielded';
  if (trait === 'piercing') return 'Piercing';
  if (trait === 'repel') return 'Repel';
  if (trait === 'bubble') return 'Bubble';
  if (trait === 'lifesteal') return 'Lifesteal';
  return 'Ward';
}

function traitDescription(trait: TraitKind, side: Side, isWardOne = false): string {
  const oppUnitLower = side === 'B' ? 'pig' : 'bird';
  const oppPluralCap = side === 'B' ? 'Pigs' : 'Birds';
  const ownBase = side === 'B' ? 'Nest' : 'Castle';
  const oppBase = side === 'B' ? 'Castle' : 'Nest';
  switch (trait) {
    case 'guard':
      return `${oppPluralCap} must be played in this lane, if able.`;
    case 'shielded':
      return 'all damage taken by this is reduced by 1.';
    case 'piercing':
      return `when this attacks a ${oppUnitLower}, it also attacks the ${oppBase}.`;
    case 'repel':
      return `On the round this is played, enemy ${oppPluralCap} cannot enter this lane unless no other lanes are available.`;
    case 'bubble':
      return 'The next time this would take damage, ignore it and remove Bubble.';
    case 'lifesteal':
      return `When this deals damage, give your ${ownBase} that much Hp (up to its starting Hp).`;
    case 'ward':
      return isWardOne
        ? 'Your opponent must pay 1 extra egg/snout to target this with Tricks or Purple on-play abilities.'
        : 'Your opponent must pay the listed cost to target this with Tricks or Purple on-play abilities.';
  }
}

/**
 * Extracts deduplicated explanation items for every trait, trigger, ability prefix,
 * and keyword relevant to a card in Full View.
 */
export function getCardGlossaryItems(
  card: PublicCard,
  opts: { traits?: TraitKind[]; stunned?: boolean } = {}
): GlossaryItem[] {
  const items: GlossaryItem[] = [];
  const seen = new Set<string>();
  const add = (item: GlossaryItem) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    items.push(item);
  };

  const text = card.text || '';
  const tokens = tokenizeCardDesc(text);

  // 1. Active traits on the card first (in display order), then any traits referenced in text
  const cardTraits = opts.traits ?? card.traits ?? [];
  const hasExplicitWardOne =
    cardTraits.includes('ward') &&
    ((card.ward?.kind === 'resource' && card.ward.amount === 1) ||
      (card.wardText != null && card.wardText.trim() !== '' && isWardOneValue(card.wardText)));
  for (const t of cardTraits) {
    if (TRAIT_ORDER.includes(t)) {
      const isWardOne = t === 'ward' && hasExplicitWardOne;
      add({
        id: `trait:${t}`,
        kind: 'trait',
        trait: t,
        wardBadge: t === 'ward' ? (isWardOne ? '1' : 'special') : undefined,
        label: isWardOne ? 'Ward 1' : traitLabel(t),
        description: traitDescription(t, card.side, isWardOne),
      });
    }
  }
  for (const tok of tokens) {
    if (tok.kind === 'trait') {
      const isWardOne = tok.trait === 'ward' && hasExplicitWardOne;
      add({
        id: `trait:${tok.trait}`,
        kind: 'trait',
        trait: tok.trait,
        wardBadge: tok.trait === 'ward' ? (isWardOne ? '1' : 'special') : undefined,
        label: isWardOne ? 'Ward 1' : traitLabel(tok.trait),
        description: traitDescription(tok.trait, card.side, isWardOne),
      });
    }
  }

  // 2. Ability triggers & prefixes
  const lowerPlays = new Set(
    tokens.filter((tok) => tok.kind === 'play').map((tok) => tok.value.toLowerCase())
  );
  if (lowerPlays.has('play:') || lowerPlays.has('play')) {
    add({
      id: 'kw:play',
      kind: 'play',
      label: 'Play',
      description: 'triggers once when this card is played (including via Summon or when made as a token).',
    });
  }
  if (lowerPlays.has('boost:') || lowerPlays.has('boost') || /\bboost(?:\s+\d|\s*[—:-])/i.test(text)) {
    add({
      id: 'kw:boost',
      kind: 'play',
      label: 'Boost',
      description: 'optional additional cost you may pay as you play this card to gain its bonus or replacement effect.',
    });
  }
  if (lowerPlays.has('surge:') || lowerPlays.has('surge') || /\bsurge(?:\s+\d|:)/i.test(text)) {
    const resourceWord = card.side === 'B' ? 'eggs' : 'snouts';
    add({
      id: 'kw:surge',
      kind: 'play',
      label: 'Surge',
      description: `triggers once on play if your total ${resourceWord} available reached the listed amount at any point this round.`,
    });
  }
  if (lowerPlays.has('scout:') || /\bscout:/i.test(text)) {
    add({
      id: 'kw:scout',
      kind: 'play',
      label: 'Scout',
      description: 'triggers on play only if you have not played any cards from your hand earlier this round.',
    });
  }
  const chainMatch = /\bchain(?:[—–-]\s*(\d+)\s+cards?)?:/i.exec(text);
  const hasChainToken = Array.from(lowerPlays).some((p) => p.startsWith('chain'));
  if (hasChainToken || chainMatch) {
    const reqCount = chainMatch?.[1] ? Math.max(1, parseInt(chainMatch[1], 10)) : 1;
    const isLongChain = Boolean(chainMatch?.[1]);
    add({
      id: 'kw:chain',
      kind: 'play',
      label: isLongChain ? `Chain—${reqCount} ${reqCount === 1 ? 'card' : 'cards'}` : 'Chain',
      description:
        reqCount === 1
          ? 'triggers on play only if you already played at least 1 card from your hand earlier this round.'
          : `triggers on play only if you already played at least ${reqCount} cards from your hand earlier this round.`,
    });
  }

  const lowerTriggers = new Set(
    tokens.filter((tok) => tok.kind === 'trigger').map((tok) => tok.value.toLowerCase())
  );

  if (lowerTriggers.has('rally:') || lowerTriggers.has('rally') || /\brally\b/i.test(text)) {
    add({
      id: 'kw:rally',
      kind: 'trigger',
      label: 'Rally',
      description: 'triggers after a round begins.',
    });
  }

  if (lowerTriggers.has('finale:') || lowerTriggers.has('finale') || /\bfinale\b/i.test(text)) {
    add({
      id: 'kw:finale',
      kind: 'trigger',
      label: 'Finale',
      description: 'triggers when this is destroyed, resolving before it leaves the Battlefield.',
    });
  }

  if (lowerTriggers.has('before combat:') || lowerTriggers.has('before combat') || /\bbefore combat\b/i.test(text)) {
    add({
      id: 'kw:before_combat',
      kind: 'trigger',
      label: 'Before combat',
      description: 'triggers before combat begins, after both players pass.',
    });
  }

  if (lowerTriggers.has('auto-use:') || /\bauto-use:/i.test(text)) {
    add({
      id: 'kw:auto_use',
      kind: 'trigger',
      label: 'Auto-use',
      description: 'triggers automatically when its condition is met, spending 1 charge after resolving.',
    });
  }

  if (lowerTriggers.has('use:') || /(?:^|[^-])\buse:/i.test(text)) {
    add({
      id: 'kw:use',
      kind: 'trigger',
      label: 'Use',
      description: 'activate once per round during your Action or active React turn without ending your turn, then spend 1 charge.',
    });
  }

  if (tokens.some((tok) => tok.kind === 'quest') || card.sigilType === 'quest') {
    add({
      id: 'kw:quest',
      kind: 'quest',
      label: 'Quest & Reward',
      description: 'Complete the Quest to gain the Reward and destroy this sigil.',
    });
  }

  // 3. Action keywords in text (or live stunned state)
  if (opts.stunned || /\bstun(?:ned|s)?\b/i.test(text)) {
    add({
      id: 'kw:stun',
      kind: 'action',
      label: 'Stun',
      description: "can't attack this round.",
    });
  }

  if (/\brecall(?:ed|s)?\b/i.test(text)) {
    add({
      id: 'kw:recall',
      kind: 'action',
      label: 'Recall',
      description:
        "remove all counters, then return it to the owner's hand. It cannot be played again this round. If the owner's hand is full, put it in their discard pile instead.",
    });
  }

  if (/\bsummon(?:s|ed|ing)?\b/i.test(text)) {
    add({
      id: 'kw:summon',
      kind: 'action',
      label: 'Summon',
      description: 'play it for free.',
    });
  }

  if (/\bbonus attacks?\b/i.test(text)) {
    add({
      id: 'kw:bonus_attack',
      kind: 'action',
      label: 'Bonus attack',
      description: 'attack immediately, outside of combat.',
    });
  }

  if (/\bsiphon(?:s|ed|ing)?\b/i.test(text)) {
    const ownBase = card.side === 'B' ? 'Nest' : 'Castle';
    add({
      id: 'kw:siphon',
      kind: 'action',
      label: 'Siphon',
      description: `deal damage to the target(s), then give your ${ownBase} Hp equal to the actual damage dealt, up to your starting Hp.`,
    });
  }

  if (/\bexact cop(?:y|ies)\b/i.test(text)) {
    add({
      id: 'kw:exact_copy',
      kind: 'action',
      label: 'Exact copy',
      description: "creates a token keeping the original's current stats and active effects.",
    });
  }

  const textWithoutExactCopy = text.replace(/\bexact cop(?:y|ies)\b/gi, '');
  if (/\bcop(?:y|ies)\b/i.test(textWithoutExactCopy)) {
    add({
      id: 'kw:copy',
      kind: 'action',
      label: 'Copy',
      description: "creates a token with the original's base stats and abilities.",
    });
  }

  return items;
}

function unitTraitsFromView(u: UnitView, baseTraits: TraitKind[] = []): TraitKind[] {
  const ordered: TraitKind[] = [];
  const push = (t: TraitKind) => {
    if (!ordered.includes(t)) ordered.push(t);
  };
  for (const t of baseTraits) {
    if (
      (t === 'piercing' && u.pierce) ||
      (t === 'guard' && u.guard) ||
      (t === 'repel' && u.repel) ||
      (t === 'shielded' && u.shielded) ||
      (t === 'bubble' && u.bubble) ||
      (t === 'lifesteal' && u.lifesteal) ||
      (t === 'ward' && !!u.ward)
    ) {
      push(t);
    }
  }
  if (u.pierce) push('piercing');
  if (u.guard) push('guard');
  if (u.repel) push('repel');
  if (u.shielded) push('shielded');
  if (u.bubble) push('bubble');
  if (u.lifesteal) push('lifesteal');
  if (u.ward) push('ward');
  return ordered;
}

interface QuestMeta {
  goal: number;
  format: (progress: number) => string;
}

const QUEST_META: Record<string, QuestMeta> = {
  dagobah: {
    goal: 3,
    format: (n) => `${n}/3 birds destroyed`,
  },
  destruct_o_meter: {
    goal: 8,
    format: (n) => `${n}/8 damage dealt`,
  },
  egg_of_wonders: {
    goal: 4,
    format: (n) => `${n}/4 eggs spent on tricks`,
  },
  speed_dating: {
    goal: 4,
    format: (n) => `${n}/4 cards played this round`,
  },
  the_pork_star: {
    goal: 3,
    format: (n) => `${n}/3 times spent 7+ snouts`,
  },
  the_cellar_of_dynamite: {
    goal: 9,
    format: (n) => `${n}/9 egg costs spent`,
  },
};

function countMaskBits(mask: number): number {
  let c = 0;
  for (let i = 0; i < 9; i++) {
    if (mask & (1 << i)) c++;
  }
  return c;
}

export function getQuestProgressInfo(sigil: {
  key: string;
  sigilType: SigilType;
  progress?: number;
  progressMask?: number;
}): QuestProgressInfo | undefined {
  if (sigil.sigilType !== 'quest') return undefined;
  const meta = QUEST_META[sigil.key];
  if (!meta) return undefined;
  if (sigil.key === 'the_cellar_of_dynamite') {
    const mask = sigil.progressMask ?? 0;
    const done = countMaskBits(mask);
    return {
      key: sigil.key,
      progress: done,
      goal: meta.goal,
      label: meta.format(done),
      progressMask: mask,
    };
  }
  const done = Math.min(meta.goal, Math.max(0, sigil.progress ?? 0));
  return {
    key: sigil.key,
    progress: done,
    goal: meta.goal,
    label: meta.format(done),
  };
}

function buildSigilItem(
  owner: 'me' | 'opp',
  index: number,
  sigil: { key: string; cd: number | '∞'; sigilType: SigilType; progress?: number; progressMask?: number },
  hasTwo: boolean
): InspectCardItem {
  // Visual layout in CSS:
  // - me-zone: slot 0 = row 1 (closer to battlefield), slot 1 = row 2 (outer)
  // - opp-zone: slot 1 = row 2 (closer to battlefield), slot 0 = row 1 (outer)
  const isInner = owner === 'me' ? index === 0 : index === 1;
  const posTag = hasTwo ? (isInner ? ' · Inner' : ' · Outer') : '';
  const effects: ActiveEffect[] = [];
  const questProgress = getQuestProgressInfo(sigil);
  if (questProgress) {
    effects.push({ source: 'Quest progress', text: questProgress.label });
  }
  return {
    id: `sigil:${owner}:${index}`,
    key: sigil.key,
    cd: sigil.cd,
    effects: effects.length ? effects : undefined,
    questProgress,
    contextLabel: `${owner === 'me' ? 'Your' : 'Enemy'} Sigil${posTag}`,
  };
}

/**
 * Builds the ordered list of inspectable board cards (units + sigils) for Left/Right scrolling:
 * - Far left end: Your sigils — ordered [outer (slot 1), inner (slot 0)] so scrolling LEFT from
 *   the battlefield shows the sigil closer to the battlefield first, then the outer one.
 * - Middle: Visual left-to-right lanes (`[1,2,3,4]` for Birds, `[4,3,2,1]` for Pigs).
 *   - Default within each lane: opponent first, then yours (so moving right to the next lane gives
 *     the opponent's unit priority).
 *   - For the initially tapped lane ONLY, if you tapped your own unit and an opponent unit is in
 *     that same lane, order `[me, opp]` so pressing Right immediately moves to the enemy unit in
 *     your lane, and pressing Right again moves to the next lane (opponent priority).
 * - Far right end: Opponent's sigils — ordered [inner (slot 1), outer (slot 0)] so scrolling RIGHT
 *   from the battlefield shows the sigil closer to the battlefield first, then the outer one.
 */
export function buildBoardInspectSequence(
  board: {
    me: {
      lanes: (UnitView | null)[];
      sigils: ({ key: string; cd: number | '∞'; sigilType: SigilType; progress?: number; progressMask?: number } | null)[];
    };
    opp: {
      lanes: (UnitView | null)[];
      sigils: ({ key: string; cd: number | '∞'; sigilType: SigilType; progress?: number; progressMask?: number } | null)[];
    };
  },
  side: Side,
  cards: Record<string, PublicCard>,
  startTarget: BoardInspectTarget
): { items: InspectCardItem[]; startIndex: number } {
  const items: InspectCardItem[] = [];

  // 1. Left end: Your sigils -> outer (1) then inner (0), so scrolling LEFT visits inner first!
  const meHasTwo = !!(board.me.sigils[0] && board.me.sigils[1]);
  for (const idx of [1, 0]) {
    const s = board.me.sigils[idx];
    if (s && cards[s.key]) {
      items.push(buildSigilItem('me', idx, s, meHasTwo));
    }
  }

  // 2. Battlefield lanes in visual left-to-right order
  const laneOrder = side === 'P' ? [4, 3, 2, 1] : [1, 2, 3, 4];
  for (const lane of laneOrder) {
    const swapStartLane =
      startTarget.kind === 'unit' && startTarget.owner === 'me' && startTarget.lane === lane;
    const owners: ('me' | 'opp')[] = swapStartLane ? ['me', 'opp'] : ['opp', 'me'];
    for (const owner of owners) {
      const u = (owner === 'me' ? board.me : board.opp).lanes[lane - 1];
      if (!u || !cards[u.key]) continue;
      const def = cards[u.key];
      const copiedDef = u.copiedKey ? cards[u.copiedKey] : undefined;
      const unitWord = def.side === 'B' ? 'Bird' : 'Pig';
      items.push({
        id: `unit:${owner}:${lane}`,
        key: u.key,
        atk: u.atk,
        hasAtk: u.hasAtk,
        hp: u.hp,
        traits: unitTraitsFromView(u, copiedDef?.traits ?? def.traits),
        effects: u.effects && u.effects.length > 0 ? u.effects : undefined,
        stunned: u.stunned,
        isToken: u.token,
        madeBy: u.madeBy,
        contextLabel: `${owner === 'me' ? 'Your' : 'Enemy'} ${unitWord} · Lane ${lane}`,
      });
    }
  }

  // 3. Right end: Opponent's sigils -> inner (1) then outer (0), so scrolling RIGHT visits inner first!
  const oppHasTwo = !!(board.opp.sigils[0] && board.opp.sigils[1]);
  for (const idx of [1, 0]) {
    const s = board.opp.sigils[idx];
    if (s && cards[s.key]) {
      items.push(buildSigilItem('opp', idx, s, oppHasTwo));
    }
  }

  const targetId =
    startTarget.kind === 'unit'
      ? `unit:${startTarget.owner}:${startTarget.lane}`
      : `sigil:${startTarget.owner}:${startTarget.index}`;
  const startIndex = Math.max(
    0,
    items.findIndex((it) => it.id === targetId)
  );
  return { items, startIndex };
}

function buildHandEffects(
  def: PublicCard,
  liveCost: number,
  recalledThisRound?: boolean
): ActiveEffect[] | undefined {
  const effects: ActiveEffect[] = [];
  if (liveCost !== def.cost) {
    const diff = liveCost - def.cost;
    const singular = def.side === 'B' ? 'egg' : 'snout';
    const plural = def.side === 'B' ? 'eggs' : 'snouts';
    const diffRes = Math.abs(diff) === 1 ? singular : plural;
    const baseRes = def.cost === 1 ? singular : plural;
    effects.push({
      source: 'Cost modifier',
      text: `${diff > 0 ? `+${diff}` : `${diff}`} ${diffRes} (base cost: ${def.cost} ${baseRes})`,
    });
  }
  if (recalledThisRound) {
    effects.push({
      source: 'Recalled',
      text: 'Cannot be played again this round',
      temporary: true,
    });
  }
  return effects.length ? effects : undefined;
}

export function buildHandInspectSequence(
  view: PlayerView,
  cards: Record<string, PublicCard>,
  startUid: number,
  handCostOverrides?: Record<number, number> | null
): { items: InspectCardItem[]; startIndex: number } {
  const items: InspectCardItem[] = [];
  for (const h of view.me.hand) {
    const def = cards[h.key];
    if (!def) continue;
    const liveCost = handCostOverrides?.[h.uid] ?? h.cost;
    items.push({
      id: `hand:${h.uid}`,
      key: h.key,
      cost: liveCost,
      effects: buildHandEffects(def, liveCost, h.recalledThisRound),
      contextLabel: 'In Hand',
    });
  }
  const startIndex = Math.max(
    0,
    items.findIndex((it) => it.id === `hand:${startUid}`)
  );
  return { items, startIndex };
}

export function resolveLiveInspectItem(
  item: InspectCardItem,
  view: PlayerView | null,
  displayBoard: {
    me: {
      lanes: (UnitView | null)[];
      sigils: ({ key: string; cd: number | '∞'; sigilType: SigilType; progress?: number; progressMask?: number } | null)[];
    };
    opp: {
      lanes: (UnitView | null)[];
      sigils: ({ key: string; cd: number | '∞'; sigilType: SigilType; progress?: number; progressMask?: number } | null)[];
    };
  } | null,
  cards: Record<string, PublicCard>,
  handCostOverrides?: Record<number, number> | null
): InspectCardItem {
  if (item.id.startsWith('hand:') && view) {
    const uid = Number(item.id.slice(5));
    const h = view.me.hand.find((c) => c.uid === uid);
    if (!h) return item;
    const def = cards[h.key];
    if (!def) return item;
    const liveCost = handCostOverrides?.[h.uid] ?? h.cost;
    return {
      ...item,
      key: h.key,
      cost: liveCost,
      effects: buildHandEffects(def, liveCost, h.recalledThisRound),
    };
  }
  if (item.id.startsWith('unit:') && displayBoard) {
    const parts = item.id.split(':');
    const owner = parts[1] as 'me' | 'opp';
    const lane = Number(parts[2]);
    if ((owner === 'me' || owner === 'opp') && lane >= 1) {
      const u = displayBoard[owner].lanes[lane - 1];
      if (!u || !cards[u.key] || u.key !== item.key) return item;
      const def = cards[u.key];
      const copiedDef = u.copiedKey ? cards[u.copiedKey] : undefined;
      return {
        ...item,
        atk: u.atk,
        hasAtk: u.hasAtk,
        hp: u.hp,
        traits: unitTraitsFromView(u, copiedDef?.traits ?? def.traits),
        effects: u.effects && u.effects.length > 0 ? u.effects : undefined,
        stunned: u.stunned,
        isToken: u.token,
        madeBy: u.madeBy,
      };
    }
  }
  if (item.id.startsWith('sigil:') && displayBoard) {
    const parts = item.id.split(':');
    const owner = parts[1] as 'me' | 'opp';
    const idx = Number(parts[2]);
    if ((owner === 'me' || owner === 'opp') && idx >= 0) {
      const s = displayBoard[owner].sigils[idx];
      if (!s || s.key !== item.key) return item;
      const hasTwo = !!(displayBoard[owner].sigils[0] && displayBoard[owner].sigils[1]);
      return {
        ...buildSigilItem(owner, idx, s, hasTwo),
        contextLabel: item.contextLabel,
      };
    }
  }
  return item;
}
