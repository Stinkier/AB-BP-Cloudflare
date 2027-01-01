export type DescTraitKind = 'piercing' | 'guard' | 'repel' | 'shielded' | 'bubble' | 'lifesteal' | 'ward';

export type CardDescToken =
  | { kind: 'text'; value: string }
  | { kind: 'play'; value: string }
  | { kind: 'trigger'; value: string }
  | { kind: 'action'; value: string }
  | { kind: 'quest'; value: string }
  | { kind: 'trait'; trait: DescTraitKind; value: string }
  | { kind: 'atk'; value: string }
  | { kind: 'hp'; value: string }
  | { kind: 'egg'; value: string }
  | { kind: 'snout'; value: string }
  | { kind: 'statPair'; atk: string; hp: string };

export interface CardDescCluster {
  lead: string;
  token: CardDescToken;
  trail: string;
}

const STANDALONE_WARD_ONE_RE = /(?:^|(?<=[.!?]\s))Ward\s+1(?:\s+(?:eggs?|snouts?))?\.?(?=\s|$)/gi;

/**
 * Returns true when a Ward cost label represents the standard `Ward 1` (1 egg/snout) variant
 * that uses the carved `1` badge; all other costs use the carved `✦` badge.
 */
export function isWardOneValue(raw?: string | null): boolean {
  const s = raw?.trim() ?? '';
  if (!s) return true;
  return /^1(?:\s*(?:eggs?|snouts?))?\.?$/i.test(s);
}

/**
 * Removes standalone `Ward 1` / `Ward 1.` / `Ward 1 egg.` / `Ward 1 snout.` clauses from a unit's
 * rendered text box when it already displays the carved `1` Ward badge.
 * Never strips inline `Ward 1` inside sentences (e.g., "The Castle has Ward 1 egg.").
 */
export function stripStandaloneWardOne(text: string, hasWardTrait = false): string {
  if (!hasWardTrait || !text) return text;
  const cleaned = text
    .replace(STANDALONE_WARD_ONE_RE, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  return cleaned;
}

const DESC_TOKEN_RE =
  /("Egg bomb"|\b(?:Decoy Egg|Space Egg|Golden Egg|Royal Guard(?:\s*\(Epic\))?|Egg pigs|Egg thief|Egg of wonders|Trojan egg|Poached eggs|Stone guard|Guard knight|Imperial guard|Guard pigs)\b)|(Atk\|Hp)\b|([+-]?\d+)\|([+-]?\d+)|([+-]?\d+)\s*(Atk|hp)\b|([+-]?\d+)\s*(eggs?|snouts?)\b|\b(Atk|hp)\b|\b(eggs?|snouts?)\b|\b(Piercing|Guard|Repel|Shielded|Bubble|Lifesteal|Ward(?:\s+\d+(?!\s*(?:eggs?|snouts?)\b))?)\b|(Play:|Play(?=\s+and\s+(?:rally|finale|start of round|when destroyed|before combat)\b)|Scout:|Chain(?:[—–-]\s*\d+\s+cards?)?:|Chain(?=\s*[—–-]\s*\d+\s+cards?\b)|Boost:|Boost(?=\s+\d|\s*[—-])|Surge:|Surge(?=\s+\d))|(Quest:|Reward:)|(Auto-use:|Use:|Rally:?|Finale:?|Start of round:?|When destroyed:?|Before combat:)|(\bsummon(?:s|ed|ing)?\b|\bbonus attacks?\b|\bstun(?:ned|s)?\b|\brecall(?:ed|s)?\b|\bsiphon(?:s|ed|ing)?\b)/gi;

/**
 * Splits card description text into structured tokens for rich rendering:
 * - Stat pairs like `2|3`, `+1|+1`, `-1|-1`, and standalone `Atk|Hp` -> green Atk house + `|` + red Heart
 * - Single stat values (`+3 Atk`, `-2 hp`, `4 hp`) and standalone `Atk`/`Hp` -> inline Atk/HP symbol
 * - Resource counts (`+1 egg`, `9 eggs`, `1 snout`) and standalone `egg(s)`/`snout(s)` -> inline Egg/Snout symbol
 * - Trait mentions (`Piercing`, `Guard`, `Repel`, `Shielded`, `Bubble`, `Lifesteal`, `Ward`) -> inline borderless trait icon + color-matched name
 * - Purple on-play family (`Play:`, `Boost`, `Surge`, `Scout:`, `Chain:`, `Chain—# cards:`) -> purple
 * - `Quest:`, `Reward:` -> green
 * - Teal lifecycle triggers (`Auto-use:`, `Use:`, `Rally:`, `Finale:`, `Start of round:`, `When destroyed:`, `Before combat:`) -> teal (#00a0b0)
 * - Actions (`Summon`, `Bonus attack`, `Stun`, `Recall`, `Siphon`) -> burnt orange (#ee6300)
 */
export function tokenizeCardDesc(text: string): CardDescToken[] {
  if (!text) return [];
  const tokens: CardDescToken[] = [];
  let lastIndex = 0;
  DESC_TOKEN_RE.lastIndex = 0;

  let m: RegExpExecArray | null;
  while ((m = DESC_TOKEN_RE.exec(text)) !== null) {
    if (m.index > lastIndex) {
      tokens.push({ kind: 'text', value: text.slice(lastIndex, m.index) });
    }
    if (m[1] !== undefined) {
      // Quoted card title like "Egg bomb" stays plain text
      tokens.push({ kind: 'text', value: m[1] });
    } else if (m[2] !== undefined) {
      // Standalone Atk|Hp
      tokens.push({ kind: 'statPair', atk: '', hp: '' });
    } else if (m[3] !== undefined && m[4] !== undefined) {
      tokens.push({ kind: 'statPair', atk: m[3], hp: m[4] });
    } else if (m[5] !== undefined && m[6] !== undefined) {
      const statKind = m[6].toLowerCase() === 'atk' ? 'atk' : 'hp';
      tokens.push({ kind: statKind, value: m[5] });
    } else if (m[7] !== undefined && m[8] !== undefined) {
      const resKind = m[8].toLowerCase().startsWith('egg') ? 'egg' : 'snout';
      tokens.push({ kind: resKind, value: m[7] });
    } else if (m[9] !== undefined) {
      const statKind = m[9].toLowerCase() === 'atk' ? 'atk' : 'hp';
      tokens.push({ kind: statKind, value: '' });
    } else if (m[10] !== undefined) {
      const resKind = m[10].toLowerCase().startsWith('egg') ? 'egg' : 'snout';
      tokens.push({ kind: resKind, value: '' });
    } else if (m[11] !== undefined) {
      const rawTrait = m[11].toLowerCase();
      const trait = (rawTrait.startsWith('ward') ? 'ward' : rawTrait) as DescTraitKind;
      tokens.push({ kind: 'trait', trait, value: m[11] });
    } else if (m[12] !== undefined) {
      tokens.push({ kind: 'play', value: m[12] });
    } else if (m[13] !== undefined) {
      tokens.push({ kind: 'quest', value: m[13] });
    } else if (m[14] !== undefined) {
      tokens.push({ kind: 'trigger', value: m[14] });
    } else if (m[15] !== undefined) {
      tokens.push({ kind: 'action', value: m[15] });
    }
    lastIndex = DESC_TOKEN_RE.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ kind: 'text', value: text.slice(lastIndex) });
  }

  // Merge adjacent plain text tokens (e.g., around "Egg bomb")
  const merged: CardDescToken[] = [];
  for (const tok of tokens) {
    const prev = merged[merged.length - 1];
    if (tok.kind === 'text' && prev && prev.kind === 'text') {
      prev.value += tok.value;
    } else {
      merged.push(tok);
    }
  }

  // Make the closing colon after `Boost <cost>:` / `Boost—<cost>:` and `Surge <X> <res>:` purple too
  const finalized: CardDescToken[] = [];
  let awaitingPlayColon = false;
  for (const tok of merged) {
    if (tok.kind === 'play') {
      const lower = tok.value.toLowerCase();
      awaitingPlayColon = lower === 'boost' || lower === 'surge';
      finalized.push(tok);
      continue;
    }
    if (awaitingPlayColon) {
      if (tok.kind === 'trigger' || tok.kind === 'quest') {
        awaitingPlayColon = false;
        finalized.push(tok);
        continue;
      }
      if (tok.kind === 'text') {
        const colonIdx = tok.value.indexOf(':');
        const stopIdx = tok.value.search(/[.!?]/);
        if (colonIdx !== -1 && (stopIdx === -1 || colonIdx < stopIdx)) {
          const before = tok.value.slice(0, colonIdx);
          const after = tok.value.slice(colonIdx + 1);
          if (before) finalized.push({ kind: 'text', value: before });
          finalized.push({ kind: 'play', value: ':' });
          if (after) finalized.push({ kind: 'text', value: after });
          awaitingPlayColon = false;
          continue;
        }
        if (stopIdx !== -1) {
          awaitingPlayColon = false;
        }
      }
    }
    finalized.push(tok);
  }
  return finalized;
}

export type CardDescRenderNode =
  | { type: 'text'; value: string }
  | { type: 'cluster'; lead: string; token: CardDescToken; trail: string };

const LEADING_PUNCT_RE = /^([.,!?;:")\]]+)/;
const TRAILING_OPEN_RE = /(["(\[]+)$/;

/**
 * Groups adjacent leading opening quotes/parens and trailing punctuation (such as `.` or `".`)
 * directly onto non-text inline tokens so a period or closing punctuation mark can NEVER wrap
 * onto a line by itself.
 */
export function groupCardDescNodes(tokens: CardDescToken[]): CardDescRenderNode[] {
  const nodes: CardDescRenderNode[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.kind === 'text') {
      let val = tok.value;
      const prev = nodes[nodes.length - 1];
      if (prev && prev.type === 'cluster') {
        const mLead = LEADING_PUNCT_RE.exec(val);
        if (mLead) {
          prev.trail += mLead[1];
          val = val.slice(mLead[1].length);
        }
      }
      if (val.length > 0) {
        nodes.push({ type: 'text', value: val });
      }
    } else {
      let lead = '';
      const prev = nodes[nodes.length - 1];
      if (prev && prev.type === 'text') {
        const mOpen = TRAILING_OPEN_RE.exec(prev.value);
        if (mOpen) {
          lead = mOpen[1];
          prev.value = prev.value.slice(0, prev.value.length - lead.length);
          if (prev.value.length === 0) nodes.pop();
        }
      }
      nodes.push({ type: 'cluster', lead, token: tok, trail: '' });
    }
  }
  return nodes;
}

const DESC_NODES_CACHE = new Map<string, CardDescRenderNode[]>();
const DESC_SCALE_CACHE = new Map<string, number>();

export function getCardDescNodes(text: string): CardDescRenderNode[] {
  if (!text) return [];
  const cached = DESC_NODES_CACHE.get(text);
  if (cached) return cached;
  const nodes = groupCardDescNodes(tokenizeCardDesc(text));
  if (DESC_NODES_CACHE.size < 2000) {
    DESC_NODES_CACHE.set(text, nodes);
  }
  return nodes;
}

/**
 * Computes a proportional vertical-title font scale (0.5..1.0) from a 21pt
 * poker-card baseline so short titles (Pig snot, Energize, DJ pig) stay full 21pt
 * while longer names shrink cleanly between the rarity symbol and the bottom edge.
 */
export function getTitleScale(name: string): number {
  const len = name.trim().length;
  if (len <= 14) return 1;
  if (len <= 17) return 0.9;
  if (len <= 20) return 0.8;
  if (len <= 23) return 0.72;
  if (len <= 27) return 0.64;
  if (len <= 32) return 0.56;
  return 0.5;
}

/**
 * Computes a proportional description font scale from a 16pt poker-card baseline
 * down to a 12pt minimum (0.75) for 4-line cards up to the 120-character limit
 * (such as DJ pig).
 */
export function getDescScale(text: string, _traitCount = 0): number {
  if (!text) return 1;
  const cached = DESC_SCALE_CACHE.get(text);
  if (cached !== undefined) return cached;
  const tokens = tokenizeCardDesc(text);
  let visualLen = 0;
  for (const tok of tokens) {
    if (tok.kind === 'statPair') {
      visualLen += tok.atk.length + tok.hp.length + 3.2;
    } else if (tok.kind === 'atk' || tok.kind === 'hp' || tok.kind === 'egg' || tok.kind === 'snout') {
      visualLen += tok.value.length + 1.6;
    } else if (tok.kind === 'trait') {
      visualLen += tok.value.length + 1.6;
    } else {
      visualLen += tok.value.length;
    }
  }
  let scale = 0.75;
  if (visualLen <= 56) scale = 1;       // 16pt (1-3 lines, e.g. Sleeping Terence & Energize)
  else if (visualLen <= 72) scale = 0.92;   // ~14.7pt
  else if (visualLen <= 88) scale = 0.85;   // ~13.6pt
  else if (visualLen <= 104) scale = 0.8;   // ~12.8pt
  if (DESC_SCALE_CACHE.size < 2000) {
    DESC_SCALE_CACHE.set(text, scale);
  }
  return scale;
}


