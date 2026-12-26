import { formatExtraCost, type BoostSpec, type CardDef, type Side, type TaskSpec } from '../game/cards';

export interface BoostCardVariant {
  text: string;
  cost: number;
  atk?: number;
  hp?: number;
}

export interface BoostCardVariants {
  normal: BoostCardVariant;
  boosted: BoostCardVariant;
}

const BOOST_CLAUSE_RE =
  /(?:^|\s)Boost(?:\s*[—–-]\s*([^:]+)|\s+([^:]+)):\s*([^.!?]*(?:[.!?]|$))/i;

const SENTENCE_STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'with',
  'from',
  'into',
  'and',
  'or',
  'your',
  'their',
  'this',
  'that',
  'it',
  'its',
  'all',
  'other',
  'another',
  'each',
  'any',
  'target',
  'up',
  'by',
  'per',
  'if',
  'then',
  'instead',
]);

function capitalizeFirst(s: string): string {
  const trimmed = s.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function ensurePeriod(s: string): string {
  const trimmed = s.trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function stripBoostWord(s: string): string {
  return s.replace(/\bBoost(?:\s*[—–-]\s*[^:]+|\s+[^:]+)?:\s*/gi, '').trim();
}

function splitSentences(text: string): string[] {
  const matches = text.match(/[^.!?]+[.!?]*/g);
  return (matches || [])
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function extractKeywords(sentence: string): Set<string> {
  const words = sentence
    .toLowerCase()
    .replace(/^play:\s*/i, '')
    .replace(/[^a-z0-9|+-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1 && !SENTENCE_STOP_WORDS.has(w));
  return new Set(words);
}

function isSimpleSelfStatBoost(task: TaskSpec): boolean {
  if (task.t !== 'modStats' || task.scope !== 'self') return false;
  if (task.then?.length || task.elseTask || task.grantTraits?.length || task.grantWard) return false;
  if (task.setAtk != null || task.setHp != null || task.swapStats) return false;
  if (
    task.atkPerDiscardUnit ||
    task.atkPerHandCard ||
    task.hpPerHandCard ||
    task.atkPerOtherPlayedThisRound ||
    task.atkPerOtherAlly ||
    task.atkPerUnspentEggs
  ) {
    return false;
  }
  return task.atk != null || task.hp != null;
}

function cleanInsteadClause(body: string): { text: string; hadInstead: boolean } {
  const hadInstead = /\binstead\b/i.test(body);
  if (!hadInstead) return { text: body.trim(), hadInstead: false };
  const stripped = body
    .replace(/\s*,?\s*\binstead\b\s*(?=[.!?]|$)/gi, '')
    .replace(/\binstead\s+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { text: stripped, hadInstead: true };
}

function findSentenceToReplace(sentences: string[], replacement: string): number {
  if (sentences.length <= 1) return 0;
  const repClean = replacement.toLowerCase().replace(/^play:\s*/i, '').trim();
  const repLeadVerb = repClean.split(/\s+/)[0] || '';
  const repWords = extractKeywords(replacement);

  let bestIdx = sentences.length - 1;
  let bestScore = -1;
  for (let i = 0; i < sentences.length; i++) {
    const sClean = sentences[i].toLowerCase().replace(/^play:\s*/i, '').trim();
    const sLeadVerb = sClean.split(/\s+/)[0] || '';
    const sWords = extractKeywords(sentences[i]);
    let score = 0;
    if (repLeadVerb && sLeadVerb === repLeadVerb) score += 4;
    for (const w of repWords) {
      if (sWords.has(w)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function applyInsteadReplacement(normalText: string, rawReplacement: string): string {
  const cleaned = ensurePeriod(rawReplacement);
  const sentences = splitSentences(normalText);
  if (sentences.length === 0) {
    return capitalizeFirst(cleaned);
  }

  const targetIdx = findSentenceToReplace(sentences, cleaned);
  const target = sentences[targetIdx];
  const playPrefixMatch = /^(Play:\s*)/i.exec(target);
  const targetBody = playPrefixMatch ? target.slice(playPrefixMatch[1].length) : target;

  // Bare stat pair delta replacement (e.g., "Give a bird +1|+1." + "Boost 2 eggs: +4|+4 instead.")
  const bareStatMatch = /^([+-]?\d+\|[+-]?\d+)\.?$/.exec(cleaned);
  if (bareStatMatch && /[+-]?\d+\|[+-]?\d+/.test(targetBody)) {
    const replaced = targetBody.replace(/[+-]?\d+\|[+-]?\d+/, bareStatMatch[1]);
    sentences[targetIdx] = playPrefixMatch ? `${playPrefixMatch[1]}${replaced}` : replaced;
    return sentences.join(' ');
  }

  // Bare numeric replacement (e.g., "Deal -2 Hp to a bird." + "Boost 2 eggs: -5 Hp instead.")
  const bareSingleStat = /^([+-]?\d+\s*(?:Atk|Hp))\.?$/i.exec(cleaned);
  if (bareSingleStat && /[+-]?\d+\s*(?:Atk|Hp)\b/i.test(targetBody)) {
    const replaced = targetBody.replace(/[+-]?\d+\s*(?:Atk|Hp)\b/i, bareSingleStat[1]);
    sentences[targetIdx] = playPrefixMatch ? `${playPrefixMatch[1]}${replaced}` : replaced;
    return sentences.join(' ');
  }

  // Standard full-sentence replacement, preserving "Play: " if the replaced sentence had it
  if (playPrefixMatch && !/^play:/i.test(cleaned)) {
    const lowerBody = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
    sentences[targetIdx] = `${playPrefixMatch[1]}${lowerBody}`;
  } else {
    sentences[targetIdx] = capitalizeFirst(cleaned);
  }
  return sentences.join(' ');
}

function lowerFirst(s: string): string {
  const trimmed = s.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function formatNonResourceBoostClause(
  costText: string,
  effectText: string,
  cardType: CardDef['type']
): string {
  const cleanCost = lowerFirst(costText.replace(/[.!?:\s]+$/g, ''));
  const cleanEffect = lowerFirst(effectText.replace(/^play:\s*/i, '').trim()).replace(/[.!?]+$/g, '');
  if (!cleanCost) {
    return ensurePeriod(cardType === 'unit' ? `Play: ${cleanEffect}` : capitalizeFirst(cleanEffect));
  }
  if (!cleanEffect) {
    return ensurePeriod(cardType === 'unit' ? `Play: ${cleanCost}` : capitalizeFirst(cleanCost));
  }
  if (cardType === 'unit') {
    return ensurePeriod(`Play: ${cleanCost} in order to ${cleanEffect}`);
  }
  return ensurePeriod(`${capitalizeFirst(cleanCost)} in order to ${cleanEffect}`);
}

/**
 * Builds the two clean card variants (Normal vs Boosted) shown when playing a Boost card.
 * - Never includes the word "Boost" in either variant's text.
 * - Bakes simple self stat buffs directly into the Boosted variant's Atk|Hp badges.
 * - Adds resource Boost costs directly into the Boosted variant's Egg/Snout cost badge.
 * - Formats non-resource Boost costs as `Play: [cost] in order to [effect].` on units
 *   and `[Cost] in order to [effect].` on Tricks (no colon between cost and effect).
 * - Intelligently rewrites sentences containing "instead" for current and future cards.
 */
export function buildBoostCardVariants(
  card: Pick<CardDef, 'type' | 'cost' | 'atk' | 'hp' | 'text'>,
  boost: BoostSpec,
  baseCost: number,
  payerSide: Side
): BoostCardVariants {
  const isResourceCost = boost.cost.kind === 'resource';
  const normalCost = baseCost;
  const boostCost = boost.cost.kind === 'resource' ? baseCost + boost.cost.amount : baseCost;

  const baseAtk = card.type === 'unit' ? card.atk : undefined;
  const baseHp = card.type === 'unit' ? card.hp : undefined;

  const rawText = (card.text || '').trim();
  const boostMatch = BOOST_CLAUSE_RE.exec(rawText);

  let normalText = rawText;
  let boostClauseBody = '';
  let capturedCostText = '';
  if (boostMatch) {
    const before = rawText.slice(0, boostMatch.index).trim();
    const after = rawText.slice(boostMatch.index + boostMatch[0].length).trim();
    normalText = [before, after].filter(Boolean).join(' ').trim();
    capturedCostText = (boostMatch[1] || boostMatch[2] || '').trim();
    boostClauseBody = (boostMatch[3] || '').trim();
  } else {
    normalText = stripBoostWord(rawText);
    if (boost.boostLabel) {
      boostClauseBody = stripBoostWord(boost.boostLabel);
    }
  }

  const nonResourceCostStr = !isResourceCost
    ? capturedCostText || formatExtraCost(boost.cost, payerSide)
    : '';

  // Case 1: Pure self stat buff on a unit (e.g., Royal guard: Boost 3 snouts: give this +3|+3.)
  if (card.type === 'unit' && isSimpleSelfStatBoost(boost.task)) {
    const boostedAtk = baseAtk != null ? baseAtk + (boost.task.atk ?? 0) : undefined;
    const boostedHp = baseHp != null ? baseHp + (boost.task.hp ?? 0) : undefined;
    const boostedText = isResourceCost
      ? normalText
      : [normalText, formatNonResourceBoostClause(nonResourceCostStr, '', card.type)].filter(Boolean).join(' ').trim();
    return {
      normal: { text: normalText, cost: normalCost, atk: baseAtk, hp: baseHp },
      boosted: { text: boostedText, cost: boostCost, atk: boostedAtk, hp: boostedHp },
    };
  }

  // Case 2: Replacement ("instead" or boost.replace)
  const { text: cleanedBody, hadInstead } = cleanInsteadClause(boostClauseBody);
  const isReplacement = hadInstead || !!boost.replace;
  let boostedText = '';

  if (isReplacement && cleanedBody) {
    if (!isResourceCost && nonResourceCostStr) {
      const sentences = splitSentences(normalText);
      if (sentences.length <= 1) {
        const rewritten = applyInsteadReplacement(normalText, cleanedBody);
        boostedText = formatNonResourceBoostClause(nonResourceCostStr, rewritten, card.type);
      } else {
        const targetIdx = findSentenceToReplace(sentences, ensurePeriod(cleanedBody));
        const rewrittenOne = applyInsteadReplacement(sentences[targetIdx], cleanedBody);
        sentences[targetIdx] = formatNonResourceBoostClause(nonResourceCostStr, rewrittenOne, card.type);
        boostedText = sentences.join(' ');
      }
    } else {
      boostedText = applyInsteadReplacement(normalText, cleanedBody);
    }
  } else if (cleanedBody) {
    // Case 3: Additive Boost effect (e.g., Off duty Matilda: Boost—discard a card: draw a card.)
    const effectText =
      !isResourceCost && nonResourceCostStr
        ? formatNonResourceBoostClause(nonResourceCostStr, cleanedBody, card.type)
        : ensurePeriod(capitalizeFirst(cleanedBody));
    boostedText = [normalText, effectText].filter(Boolean).join(' ').trim();
  } else {
    boostedText =
      !isResourceCost && nonResourceCostStr
        ? [normalText, formatNonResourceBoostClause(nonResourceCostStr, '', card.type)].filter(Boolean).join(' ').trim()
        : normalText;
  }

  return {
    normal: { text: normalText, cost: normalCost, atk: baseAtk, hp: baseHp },
    boosted: { text: boostedText, cost: boostCost, atk: baseAtk, hp: baseHp },
  };
}
