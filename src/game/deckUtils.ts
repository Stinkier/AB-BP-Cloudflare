import { COLLECTIBLE_CARD_KEYS, publicCards, type CardType, type PublicCard, type Rarity, type Side } from './cards';
import { DEFAULT_EXPANSION_YEAR, getExpansionYear } from './expansionYears';
import {
  V4_PREVIEW_NEW_CARDS,
  V4_PREVIEW_OVERRIDES,
  getDisplayPublicCards,
  isCardRemovedInPreview,
  isPreviewOnlyCard,
  type CardDefinition,
  type V4CardOverride,
} from '../data/v4PreviewOverrides';
import { DECKS } from './decks';

export type DeckFormat = 'normal' | 'singleton';

export const DECK_MIN_SIZE = 39;
export const DECK_MAX_SIZE = 41;
export const MAX_COPIES_PER_CARD = 3;
export const SINGLETON_MIN_SIZE = 29;
export const SINGLETON_MAX_SIZE = 30;
export const SINGLETON_MAX_COPIES = 1;
export const DECKS_PER_PAGE = 6; // 3 wide x 2 tall grid
export const COST_FILTER_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export interface DeckFormatRules {
  format: DeckFormat;
  minSize: number;
  maxSize: number;
  maxCopies: number;
  label: string;
}

export function getDeckFormat(deck: { format?: DeckFormat } | null | undefined): DeckFormat {
  return deck?.format === 'singleton' ? 'singleton' : 'normal';
}

export function getDeckRules(format: DeckFormat = 'normal'): DeckFormatRules {
  if (format === 'singleton') {
    return {
      format: 'singleton',
      minSize: SINGLETON_MIN_SIZE,
      maxSize: SINGLETON_MAX_SIZE,
      maxCopies: SINGLETON_MAX_COPIES,
      label: 'Singleton',
    };
  }
  return {
    format: 'normal',
    minSize: DECK_MIN_SIZE,
    maxSize: DECK_MAX_SIZE,
    maxCopies: MAX_COPIES_PER_CARD,
    label: 'Standard',
  };
}

export type CostBucketKey = '0-1' | '2' | '3' | '4' | '5' | '6' | '7+';
export const COST_BUCKET_KEYS: readonly CostBucketKey[] = ['0-1', '2', '3', '4', '5', '6', '7+'];

export interface SavedDeck {
  id: string;
  name: string;
  side: Side;
  list: [string, number][];
  format?: DeckFormat;
  builtIn?: boolean;
  updatedAt: number;
}

export interface DeckValidation {
  valid: boolean;
  total: number;
  errors: string[];
  statusLabel: string;
  removedCards?: string[];
  previewOnlyCards?: string[];
}

export interface CostDistribution {
  buckets: { key: CostBucketKey; count: number }[];
  maxCount: number;
  total: number;
  avgCost: number;
}

export interface CardFilterState {
  query: string;
  types: CardType[];
  rarities: Rarity[];
  costs: number[];
  sets?: string[];
}

export type DeckGridSlot =
  | { kind: 'deck'; deck: SavedDeck }
  | { kind: 'new' }
  | { kind: 'empty' };

export interface DeckImportResult {
  ok: boolean;
  deck?: { name: string; side: Side; list: [string, number][]; format?: DeckFormat };
  warnings: string[];
  error?: string;
}

const STORAGE_KEY = 'abbp_custom_decks_v1';
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8ToBytes(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let cp = str.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < str.length) {
      const lo = str.charCodeAt(++i);
      cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00);
    }
    if (cp < 0x80) {
      bytes.push(cp);
    } else if (cp < 0x800) {
      bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }
  return bytes;
}

function bytesToUtf8(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      const b1 = bytes[i++] ?? 0;
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0) {
      const b1 = bytes[i++] ?? 0;
      const b2 = bytes[i++] ?? 0;
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    } else {
      const b1 = bytes[i++] ?? 0;
      const b2 = bytes[i++] ?? 0;
      const b3 = bytes[i++] ?? 0;
      const cp = (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) - 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return out;
}

function bytesToBase64Url(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64_CHARS[a >> 2];
    out += B64_CHARS[((a & 3) << 4) | (b >> 4)];
    if (i + 1 < bytes.length) out += B64_CHARS[((b & 15) << 2) | (c >> 6)];
    if (i + 2 < bytes.length) out += B64_CHARS[c & 63];
  }
  return out;
}

function base64UrlToBytes(b64: string): number[] | null {
  const clean = b64.trim().replace(/=+$/, '');
  if (!clean || /[^A-Za-z0-9\-_]/.test(clean)) return null;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i]);
    const c1 = i + 1 < clean.length ? B64_CHARS.indexOf(clean[i + 1]) : -1;
    const c2 = i + 2 < clean.length ? B64_CHARS.indexOf(clean[i + 2]) : -1;
    const c3 = i + 3 < clean.length ? B64_CHARS.indexOf(clean[i + 3]) : -1;
    if (c0 < 0 || c1 < 0) return null;
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) bytes.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 >= 0) bytes.push(((c2 & 3) << 6) | c3);
  }
  return bytes;
}

function writeVarint(out: number[], value: number): void {
  let v = value >>> 0;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
}

function readVarint(bytes: number[], start: number): { value: number; next: number } | null {
  let value = 0;
  let shift = 0;
  let pos = start;
  while (pos < bytes.length) {
    const b = bytes[pos++];
    value |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) {
      return { value: value >>> 0, next: pos };
    }
    shift += 7;
    if (shift > 28) return null;
  }
  return null;
}

function computeChecksum8(bytes: number[], length = bytes.length): number {
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return ((h ^ (h >>> 8) ^ (h >>> 16) ^ (h >>> 24)) & 0xff) >>> 0;
}

let cachedDefaultCards: Record<string, PublicCard> | null = null;
function defaultCards(): Record<string, PublicCard> {
  if (!cachedDefaultCards) cachedDefaultCards = publicCards();
  return cachedDefaultCards;
}

const APPENDED_CARD_KEYS: readonly string[] = ['survival_of_the_fittest'];

let cachedSideKeys: Record<Side, string[]> | null = null;
function getSideKeyOrder(): Record<Side, string[]> {
  if (!cachedSideKeys) {
    const map = defaultCards();
    const appendedSet = new Set(APPENDED_CARD_KEYS);
    const sortWithAppended = (side: Side) => {
      const base = COLLECTIBLE_CARD_KEYS.filter((k) => map[k]?.side === side && !appendedSet.has(k)).sort();
      const tail = APPENDED_CARD_KEYS.filter((k) => map[k]?.side === side);
      return [...base, ...tail];
    };
    cachedSideKeys = {
      B: sortWithAppended('B'),
      P: sortWithAppended('P'),
    };
  }
  return cachedSideKeys;
}

export function cleanDeckName(name: string, fallback = 'Untitled Deck'): string {
  const cleaned = String(name || '')
    .replace(/[\u0000-\u001f|]/g, '')
    .trim()
    .slice(0, 28);
  return cleaned || fallback;
}

export function deckTotalCards(list: [string, number][]): number {
  let total = 0;
  for (const [, qty] of list) {
    if (Number.isFinite(qty) && qty > 0) total += Math.floor(qty);
  }
  return total;
}

export function normalizeDeckList(
  list: [string, number][],
  side: Side,
  cardMap: Record<string, PublicCard> = defaultCards(),
  format: DeckFormat = 'normal'
): [string, number][] {
  const { maxCopies } = getDeckRules(format);
  const counts = new Map<string, number>();
  for (const [key, rawQty] of list) {
    const card = cardMap[key];
    if (!card || card.side !== side || card.token) continue;
    const qty = Math.min(maxCopies, Math.max(0, Math.floor(rawQty)));
    if (qty <= 0) continue;
    counts.set(key, Math.min(maxCopies, (counts.get(key) || 0) + qty));
  }
  return [...counts.entries()].sort((a, b) => {
    const ca = cardMap[a[0]];
    const cb = cardMap[b[0]];
    return (ca?.cost ?? 0) - (cb?.cost ?? 0) || (ca?.name || a[0]).localeCompare(cb?.name || b[0]);
  });
}

export function convertDeckListFormat(
  list: [string, number][],
  side: Side,
  targetFormat: DeckFormat,
  cardMap: Record<string, PublicCard> = defaultCards()
): { list: [string, number][]; trimmedCopies: number } {
  const beforeTotal = deckTotalCards(list);
  const nextList = normalizeDeckList(list, side, cardMap, targetFormat);
  const afterTotal = deckTotalCards(nextList);
  return {
    list: nextList,
    trimmedCopies: Math.max(0, beforeTotal - afterTotal),
  };
}

function deckListsEqual(a: [string, number][], b: [string, number][]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i][0] !== b[i][0] || a[i][1] !== b[i][1]) return false;
  }
  return true;
}

export function toggleDeckFormatWithBackup(
  state: {
    side: Side;
    format: DeckFormat;
    list: [string, number][];
    savedStandardList: [string, number][] | null;
  },
  targetFormat: DeckFormat,
  cardMap: Record<string, PublicCard> = defaultCards()
): {
  format: DeckFormat;
  list: [string, number][];
  savedStandardList: [string, number][] | null;
  trimmedCopies: number;
  restoredCopies: number;
  reverted: boolean;
} {
  if (state.format === targetFormat) {
    return {
      format: state.format,
      list: state.list,
      savedStandardList: state.savedStandardList,
      trimmedCopies: 0,
      restoredCopies: 0,
      reverted: false,
    };
  }

  if (targetFormat === 'singleton') {
    const backup: [string, number][] = state.list.map(([k, q]) => [k, q]);
    const { list: convertedList, trimmedCopies } = convertDeckListFormat(
      state.list,
      state.side,
      'singleton',
      cardMap
    );
    return {
      format: 'singleton',
      list: convertedList,
      savedStandardList: backup,
      trimmedCopies,
      restoredCopies: 0,
      reverted: false,
    };
  }

  if (state.savedStandardList !== null) {
    const restoredList = normalizeDeckList(state.savedStandardList, state.side, cardMap, 'normal');
    const currentNormalized = normalizeDeckList(state.list, state.side, cardMap, 'normal');
    const restoredCopies = Math.max(0, deckTotalCards(restoredList) - deckTotalCards(currentNormalized));
    const reverted = !deckListsEqual(currentNormalized, restoredList);
    return {
      format: 'normal',
      list: restoredList,
      savedStandardList: null,
      trimmedCopies: 0,
      restoredCopies,
      reverted,
    };
  }

  const { list: convertedList, trimmedCopies } = convertDeckListFormat(
    state.list,
    state.side,
    'normal',
    cardMap
  );
  return {
    format: 'normal',
    list: convertedList,
    savedStandardList: null,
    trimmedCopies,
    restoredCopies: 0,
    reverted: false,
  };
}

export interface ValidateDeckOptions {
  isV4Preview?: boolean;
  overridesMap?: Record<string, V4CardOverride>;
  newCardsMap?: Record<string, CardDefinition>;
}

export function validateDeckList(
  side: Side,
  list: [string, number][],
  cardMap: Record<string, PublicCard> = defaultCards(),
  format: DeckFormat = 'normal',
  options?: ValidateDeckOptions
): DeckValidation {
  const { minSize, maxSize, maxCopies } = getDeckRules(format);
  const isV4Preview = Boolean(options?.isV4Preview);
  const overridesMap = options?.overridesMap ?? V4_PREVIEW_OVERRIDES;
  const newCardsMap = options?.newCardsMap ?? V4_PREVIEW_NEW_CARDS;
  const displayMap =
    cardMap === defaultCards() || options?.overridesMap || options?.newCardsMap
      ? getDisplayPublicCards(isV4Preview, overridesMap, newCardsMap)
      : getDisplayPublicCards(isV4Preview);

  const errors: string[] = [];
  const removedCards: string[] = [];
  const previewOnlyCards: string[] = [];
  let total = 0;
  let hasCopyOverflow = false;
  const seen = new Map<string, number>();

  for (const [key, qty] of list) {
    const isRemoved = isCardRemovedInPreview(key, isV4Preview, overridesMap);
    const isPreviewOnly = !isV4Preview && isPreviewOnlyCard(key, newCardsMap);
    const card = cardMap[key] ?? displayMap[key];

    if (isRemoved) {
      if (!removedCards.includes(key)) removedCards.push(key);
      const label = card?.name || key;
      errors.push(`${label} was removed in Version 4 Pre-Release. Swap it out to play.`);
      if (Number.isInteger(qty) && qty >= 1) total += qty;
      continue;
    }

    if (isPreviewOnly) {
      if (!previewOnlyCards.includes(key)) previewOnlyCards.push(key);
      const label = card?.name || key;
      errors.push(`${label} is Pre-Release only. Swap it out or turn Version 4 Pre-Release ON.`);
      if (Number.isInteger(qty) && qty >= 1) total += qty;
      continue;
    }

    if (!card || card.token) {
      errors.push(`Unknown or non-collectible card: ${key}`);
      continue;
    }
    if (card.side !== side) {
      errors.push(`Cannot mix ${card.side === 'B' ? 'Bird' : 'Pig'} cards into a ${side === 'B' ? 'Bird' : 'Pig'} deck.`);
      continue;
    }
    if (!Number.isInteger(qty) || qty < 1) {
      errors.push(`Invalid copy count for ${card.name}.`);
      continue;
    }
    const nextQty = (seen.get(key) || 0) + qty;
    seen.set(key, nextQty);
    total += qty;
    if (nextQty > maxCopies) {
      hasCopyOverflow = true;
      errors.push(
        maxCopies === 1
          ? `${card.name} exceeds the Singleton max of 1 copy.`
          : `${card.name} exceeds the max of ${maxCopies} copies.`
      );
    }
  }

  if (total < minSize) {
    errors.push(`Deck needs at least ${minSize} cards (currently ${total}).`);
  } else if (total > maxSize) {
    errors.push(`Deck can have at most ${maxSize} cards (currently ${total}).`);
  }

  const valid = errors.length === 0;
  let statusLabel = 'Ready';
  if (removedCards.length > 0) {
    statusLabel = 'Removed card';
  } else if (previewOnlyCards.length > 0) {
    statusLabel = 'Pre-Release only';
  } else if (hasCopyOverflow) {
    statusLabel = maxCopies === 1 ? 'Max 1 copy each' : `Max ${maxCopies} copies`;
  } else if (total < minSize) {
    statusLabel = `Need ${minSize - total} more`;
  } else if (total > maxSize) {
    statusLabel = `${total - maxSize} over max`;
  } else if (!valid) {
    statusLabel = 'Invalid cards';
  }

  return {
    valid,
    total,
    errors,
    statusLabel,
    ...(removedCards.length ? { removedCards } : {}),
    ...(previewOnlyCards.length ? { previewOnlyCards } : {}),
  };
}

export function addCardToDeck(
  list: [string, number][],
  key: string,
  side: Side,
  cardMap: Record<string, PublicCard> = defaultCards(),
  format: DeckFormat = 'normal'
): [string, number][] {
  const { maxCopies } = getDeckRules(format);
  const card = cardMap[key];
  if (!card || card.side !== side || card.token) return list;
  const existing = list.find(([k]) => k === key);
  if (existing) {
    if (existing[1] >= maxCopies) return list;
    return normalizeDeckList(
      list.map(([k, q]) => (k === key ? [k, q + 1] : [k, q])),
      side,
      cardMap,
      format
    );
  }
  return normalizeDeckList([...list, [key, 1]], side, cardMap, format);
}

export function removeCardFromDeck(
  list: [string, number][],
  key: string,
  side: Side,
  cardMap: Record<string, PublicCard> = defaultCards(),
  format: DeckFormat = 'normal'
): [string, number][] {
  const next: [string, number][] = [];
  for (const [k, q] of list) {
    if (k === key) {
      if (q > 1) next.push([k, q - 1]);
    } else {
      next.push([k, q]);
    }
  }
  return normalizeDeckList(next, side, cardMap, format);
}

export function costToBucket(cost: number): CostBucketKey {
  if (cost <= 1) return '0-1';
  if (cost >= 7) return '7+';
  return String(cost) as CostBucketKey;
}

export function computeCostDistribution(
  list: [string, number][],
  cardMap: Record<string, PublicCard> = defaultCards()
): CostDistribution {
  const map: Record<CostBucketKey, number> = {
    '0-1': 0,
    '2': 0,
    '3': 0,
    '4': 0,
    '5': 0,
    '6': 0,
    '7+': 0,
  };
  let total = 0;
  let costSum = 0;
  for (const [key, qty] of list) {
    const card = cardMap[key];
    if (!card || qty <= 0) continue;
    const bucket = costToBucket(card.cost);
    map[bucket] += qty;
    total += qty;
    costSum += card.cost * qty;
  }
  const buckets = COST_BUCKET_KEYS.map((key) => ({ key, count: map[key] }));
  const maxCount = buckets.reduce((m, b) => Math.max(m, b.count), 0);
  const avgCost = total > 0 ? Math.round((costSum / total) * 10) / 10 : 0;
  return { buckets, maxCount, total, avgCost };
}

export function filterCollectionCards(
  cardMap: Record<string, PublicCard>,
  side: Side,
  filters: CardFilterState
): { key: string; card: PublicCard }[] {
  const q = filters.query.trim().toLowerCase();
  const typeSet = filters.types.length > 0 ? new Set(filters.types) : null;
  const raritySet = filters.rarities.length > 0 ? new Set(filters.rarities) : null;
  const costSet = filters.costs.length > 0 ? new Set(filters.costs) : null;
  const yearSet = filters.sets && filters.sets.length > 0 ? new Set(filters.sets) : null;

  return Object.entries(cardMap)
    .map(([key, card]) => ({ key, card }))
    .filter(({ key, card }) => {
      if (!card || card.token || card.side !== side) return false;
      if (typeSet && !typeSet.has(card.type)) return false;
      if (raritySet && !raritySet.has(card.rarity)) return false;
      if (yearSet && !yearSet.has(card.expansionYear || getExpansionYear(card, key) || DEFAULT_EXPANSION_YEAR)) return false;
      if (costSet) {
        const effectiveCost = Math.max(0, Math.min(9, card.cost));
        if (!costSet.has(effectiveCost)) return false;
      }
      if (q) {
        const hay = `${card.name} ${card.text} ${card.traits.join(' ')} ${card.sigilType || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => a.card.cost - b.card.cost || a.card.name.localeCompare(b.card.name));
}

export function paginateDecks(
  decks: SavedDeck[],
  requestedPage: number
): { page: number; totalPages: number; slots: DeckGridSlot[] } {
  const totalItems = decks.length + 1; // decks + "New deck" slot
  const totalPages = Math.max(1, Math.ceil(totalItems / DECKS_PER_PAGE));
  const page = Math.max(0, Math.min(totalPages - 1, requestedPage));
  const start = page * DECKS_PER_PAGE;
  const slots: DeckGridSlot[] = [];

  for (let i = 0; i < DECKS_PER_PAGE; i++) {
    const idx = start + i;
    if (idx < decks.length) {
      slots.push({ kind: 'deck', deck: decks[idx] });
    } else if (idx === decks.length) {
      slots.push({ kind: 'new' });
    } else {
      slots.push({ kind: 'empty' });
    }
  }
  return { page, totalPages, slots };
}

export const DECK_CODE_PREFIX = 'ABBP2-';
const DECK_CODE_VERSION = 2;
const DECK_CODE_REGEX = /ABBP2-([A-Za-z0-9\-_]+)/;

export interface EncodeDeckCodeOptions {
  /** Omit deck name for compact machine-only transport (e.g. WebSocket query params). Default true. */
  includeName?: boolean;
}

/**
 * Packed binary deck code (`ABBP2-<base64url>`):
 * - Header byte: `[version:3 (010)] [side:1] [format:1] [hasName:1] [reserved:2]`
 * - Optional name: `len:u8` + UTF-8 bytes
 * - Sorted card entries as LEB128 varint index deltas:
 *   - Singleton: `delta` (qty is always 1)
 *   - Standard: `(delta << 2) | (qty - 1)`
 * - Trailing FNV-1a 8-bit checksum byte to catch truncated/corrupted pastes.
 */
export function encodeDeckCode(
  deck: { name: string; side: Side; list: [string, number][]; format?: DeckFormat },
  cardMap: Record<string, PublicCard> = defaultCards(),
  options?: EncodeDeckCodeOptions
): string {
  const format = getDeckFormat(deck);
  const includeName = options?.includeName !== false;
  const sideKeys = getSideKeyOrder()[deck.side];
  const indexOf = new Map<string, number>();
  sideKeys.forEach((k, i) => indexOf.set(k, i));

  const normalized = normalizeDeckList(deck.list, deck.side, cardMap, format);
  const entries: { idx: number; qty: number }[] = [];
  for (const [k, qty] of normalized) {
    const idx = indexOf.get(k);
    if (idx != null) {
      entries.push({ idx, qty });
    }
  }
  entries.sort((a, b) => a.idx - b.idx);

  const bytes: number[] = [];
  const header =
    (DECK_CODE_VERSION & 0x07) |
    (deck.side === 'P' ? 0x08 : 0) |
    (format === 'singleton' ? 0x10 : 0) |
    (includeName ? 0x20 : 0);
  bytes.push(header);

  if (includeName) {
    const safeName = cleanDeckName(deck.name, deck.side === 'B' ? 'Bird Deck' : 'Pig Deck');
    const nameBytes = utf8ToBytes(safeName).slice(0, 255);
    bytes.push(nameBytes.length);
    for (let i = 0; i < nameBytes.length; i++) bytes.push(nameBytes[i]);
  }

  let prevIdx = -1;
  for (const { idx, qty } of entries) {
    const delta = idx - prevIdx - 1;
    if (format === 'singleton') {
      writeVarint(bytes, delta);
    } else {
      const clampedQty = Math.max(1, Math.min(3, qty));
      writeVarint(bytes, (delta << 2) | (clampedQty - 1));
    }
    prevIdx = idx;
  }

  bytes.push(computeChecksum8(bytes));
  return `${DECK_CODE_PREFIX}${bytesToBase64Url(bytes)}`;
}

export function decodeDeckCode(
  rawCode: string,
  cardMap: Record<string, PublicCard> = defaultCards()
): DeckImportResult {
  const match = rawCode.trim().match(DECK_CODE_REGEX);
  if (!match) {
    return { ok: false, warnings: [], error: 'Not a valid AB&BP deck code.' };
  }
  const bytes = base64UrlToBytes(match[1]);
  if (!bytes || bytes.length < 2) {
    return { ok: false, warnings: [], error: 'Deck code could not be decoded.' };
  }

  const payloadLen = bytes.length - 1;
  const expectedChecksum = bytes[payloadLen];
  if (computeChecksum8(bytes, payloadLen) !== expectedChecksum) {
    return { ok: false, warnings: [], error: 'Deck code appears incomplete or corrupted.' };
  }

  const header = bytes[0];
  const version = header & 0x07;
  if (version !== DECK_CODE_VERSION) {
    return { ok: false, warnings: [], error: 'Unsupported deck code version.' };
  }

  const side: Side = (header & 0x08) !== 0 ? 'P' : 'B';
  const format: DeckFormat = (header & 0x10) !== 0 ? 'singleton' : 'normal';
  const hasName = (header & 0x20) !== 0;
  const { maxCopies } = getDeckRules(format);

  let pos = 1;
  let name = side === 'B' ? 'Imported Bird Deck' : 'Imported Pig Deck';
  if (hasName) {
    if (pos >= payloadLen) {
      return { ok: false, warnings: [], error: 'Malformed deck code header.' };
    }
    const nameLen = bytes[pos++];
    if (pos + nameLen > payloadLen) {
      return { ok: false, warnings: [], error: 'Malformed deck code name.' };
    }
    const nameBytes = bytes.slice(pos, pos + nameLen);
    pos += nameLen;
    name = cleanDeckName(bytesToUtf8(nameBytes), name);
  }

  const sideKeys = getSideKeyOrder()[side];
  const list: [string, number][] = [];
  const warnings: string[] = [];
  let prevIdx = -1;

  while (pos < payloadLen) {
    const varint = readVarint(bytes, pos);
    if (!varint || varint.next > payloadLen) {
      return { ok: false, warnings: [], error: 'Malformed deck code entries.' };
    }
    pos = varint.next;

    let delta: number;
    let qty: number;
    if (format === 'singleton') {
      delta = varint.value;
      qty = 1;
    } else {
      delta = varint.value >>> 2;
      qty = (varint.value & 0x03) + 1;
    }

    const idx = prevIdx + 1 + delta;
    prevIdx = idx;
    const key = sideKeys[idx];
    if (!key || !cardMap[key]) {
      warnings.push(`Skipped unknown card slot #${idx}.`);
      continue;
    }
    if (qty > maxCopies) {
      warnings.push(`Clamped ${cardMap[key].name} to ${maxCopies} ${maxCopies === 1 ? 'copy' : 'copies'}.`);
    }
    list.push([key, Math.min(maxCopies, qty)]);
  }

  return {
    ok: true,
    deck: { name, side, list: normalizeDeckList(list, side, cardMap, format), format },
    warnings,
  };
}

export function formatDeckText(
  deck: { name: string; side: Side; list: [string, number][]; format?: DeckFormat },
  cardMap: Record<string, PublicCard> = defaultCards()
): string {
  const format = getDeckFormat(deck);
  const sideLabel = deck.side === 'B' ? 'Bird Cards' : 'Pig Cards';
  const normalized = normalizeDeckList(deck.list, deck.side, cardMap, format);
  const total = deckTotalCards(normalized);
  const code = encodeDeckCode({ ...deck, list: normalized, format }, cardMap);
  const formatPart = format === 'singleton' ? ' · Singleton' : '';
  const lines: string[] = [
    `# ${cleanDeckName(deck.name)} (${sideLabel}${formatPart} · ${total} cards)`,
    ...normalized.map(([k, q]) => {
      const c = cardMap[k];
      return `${q}x [${c?.cost ?? 0}] ${c?.name ?? k}`;
    }),
    `# Code: ${code}`,
  ];
  return lines.join('\n');
}

export function formatDeckJson(
  deck: { name: string; side: Side; list: [string, number][]; format?: DeckFormat },
  cardMap: Record<string, PublicCard> = defaultCards()
): string {
  const format = getDeckFormat(deck);
  const normalized = normalizeDeckList(deck.list, deck.side, cardMap, format);
  return JSON.stringify(
    {
      version: 1,
      name: cleanDeckName(deck.name),
      side: deck.side,
      format,
      cards: normalized,
    },
    null,
    2
  );
}

export function parseDeckImport(
  rawInput: string,
  cardMap: Record<string, PublicCard> = defaultCards()
): DeckImportResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, warnings: [], error: 'Paste a deck code, text decklist, or JSON first.' };
  }

  // 1. JSON format
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const side: Side | null = parsed.side === 'B' || parsed.side === 'P' ? parsed.side : null;
      const format: DeckFormat = parsed.format === 'singleton' ? 'singleton' : 'normal';
      const { maxCopies } = getDeckRules(format);
      const rawCards = Array.isArray(parsed.cards)
        ? parsed.cards
        : Array.isArray(parsed.list)
          ? parsed.list
          : null;
      if (!side || !rawCards) {
        return { ok: false, warnings: [], error: 'JSON must include "side" ("B" or "P") and "cards".' };
      }
      const warnings: string[] = [];
      const list: [string, number][] = [];
      for (const entry of rawCards) {
        let key = '';
        let qty = 0;
        if (Array.isArray(entry) && entry.length >= 2) {
          key = String(entry[0]);
          qty = Number(entry[1]);
        } else if (entry && typeof entry === 'object') {
          const obj = entry as Record<string, unknown>;
          key = String(obj.key || obj.id || '');
          qty = Number(obj.qty ?? obj.count ?? 1);
        }
        const card = cardMap[key];
        if (!card || card.token) {
          warnings.push(`Skipped unknown card "${key}".`);
          continue;
        }
        if (card.side !== side) {
          return { ok: false, warnings, error: `Cannot mix ${card.side === 'B' ? 'Bird' : 'Pig'} cards into a ${side === 'B' ? 'Bird' : 'Pig'} deck.` };
        }
        if (qty > maxCopies) {
          warnings.push(`Clamped ${card.name} to ${maxCopies} ${maxCopies === 1 ? 'copy' : 'copies'}.`);
        }
        if (qty >= 1) list.push([key, Math.min(maxCopies, Math.floor(qty))]);
      }
      const name = cleanDeckName(String(parsed.name || ''), side === 'B' ? 'Imported Bird Deck' : 'Imported Pig Deck');
      return {
        ok: true,
        deck: { name, side, list: normalizeDeckList(list, side, cardMap, format), format },
        warnings,
      };
    } catch {
      return { ok: false, warnings: [], error: 'Invalid JSON syntax.' };
    }
  }

  // 2. Direct share URL (?d=ABBP2-...) or single-line deck code
  const urlCodeMatch = trimmed.match(/[?&]d=([^&\s#]+)/i);
  if (urlCodeMatch) {
    try {
      const decodedParam = decodeURIComponent(urlCodeMatch[1]);
      return decodeDeckCode(decodedParam, cardMap);
    } catch {
      return decodeDeckCode(urlCodeMatch[1], cardMap);
    }
  }
  if (/^ABBP2-[A-Za-z0-9\-_]+$/.test(trimmed)) {
    return decodeDeckCode(trimmed, cardMap);
  }

  // 3. Plain text decklist (or mixed text with code fallback)
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let headerName = '';
  let explicitSide: Side | null = null;
  let explicitFormat: DeckFormat = 'normal';
  let embeddedCode: string | null = null;

  const byName = new Map<string, string[]>();
  for (const key of COLLECTIBLE_CARD_KEYS) {
    const c = cardMap[key];
    if (!c) continue;
    const norm = c.name.toLowerCase().trim();
    const arr = byName.get(norm) || [];
    arr.push(key);
    byName.set(norm, arr);
  }

  const rawEntries: { key: string; qty: number }[] = [];
  const warnings: string[] = [];

  for (const line of lines) {
    const codeMatch = line.match(DECK_CODE_REGEX);
    if (codeMatch) {
      embeddedCode = codeMatch[0];
      const peek = decodeDeckCode(codeMatch[0], cardMap);
      if (peek.ok && peek.deck?.format === 'singleton') explicitFormat = 'singleton';
      continue;
    }
    if (line.startsWith('#') || line.startsWith('//')) {
      const text = line.replace(/^[#/]+\s*/, '').trim();
      if (!headerName && text) {
        if (/\bBird Cards\b/i.test(text)) explicitSide = 'B';
        else if (/\bPig Cards\b/i.test(text)) explicitSide = 'P';
        if (/\bSingleton\b/i.test(text)) explicitFormat = 'singleton';
        headerName = text.replace(/\s*\([^)]*\)\s*$/, '').trim();
      }
      continue;
    }

    // Match "3x [1] Red", "3x Red", "3 Red", or "Red x3"
    let qty = 1;
    let cardName = line;
    const prefixMatch = line.match(/^(\d+)\s*[x×]?\s+(?:\[\d+\]\s*)?(.+)$/i);
    const suffixMatch = !prefixMatch ? line.match(/^(.+?)\s+[x×](\d+)$/i) : null;
    if (prefixMatch) {
      qty = parseInt(prefixMatch[1], 10);
      cardName = prefixMatch[2].trim();
    } else if (suffixMatch) {
      cardName = suffixMatch[1].trim();
      qty = parseInt(suffixMatch[2], 10);
    }

    const normName = cardName.toLowerCase().trim();
    let matchedKey: string | null = null;
    if (cardMap[normName] && !cardMap[normName].token) {
      matchedKey = normName;
    } else {
      const candidates = byName.get(normName);
      if (candidates && candidates.length > 0) {
        matchedKey =
          (explicitSide && candidates.find((k) => cardMap[k]?.side === explicitSide)) || candidates[0];
      }
    }

    if (!matchedKey) {
      warnings.push(`Could not find card "${cardName}".`);
      continue;
    }
    rawEntries.push({ key: matchedKey, qty: Math.max(1, qty) });
  }

  if (rawEntries.length === 0) {
    if (embeddedCode) return decodeDeckCode(embeddedCode, cardMap);
    return { ok: false, warnings, error: 'No recognizable cards found in input.' };
  }

  const { maxCopies } = getDeckRules(explicitFormat);
  const inferredSide: Side = explicitSide || cardMap[rawEntries[0].key].side;
  const clampedEntries: [string, number][] = [];
  for (const e of rawEntries) {
    if (cardMap[e.key].side !== inferredSide) {
      return {
        ok: false,
        warnings,
        error: 'Decklist mixes Bird cards and Pig cards, which is not allowed.',
      };
    }
    if (e.qty > maxCopies) {
      warnings.push(`Clamped ${cardMap[e.key].name} to ${maxCopies} ${maxCopies === 1 ? 'copy' : 'copies'}.`);
    }
    clampedEntries.push([e.key, Math.min(maxCopies, e.qty)]);
  }

  const list = normalizeDeckList(clampedEntries, inferredSide, cardMap, explicitFormat);
  return {
    ok: true,
    deck: {
      name: cleanDeckName(headerName, inferredSide === 'B' ? 'Imported Bird Deck' : 'Imported Pig Deck'),
      side: inferredSide,
      list,
      format: explicitFormat,
    },
    warnings,
  };
}

export function getStarterSavedDecks(): SavedDeck[] {
  return [
    {
      id: 'starter_B',
      name: DECKS.B.name,
      side: 'B',
      list: DECKS.B.list.map(([k, q]) => [k, q]),
      format: 'normal',
      builtIn: true,
      updatedAt: 0,
    },
    {
      id: 'starter_P',
      name: DECKS.P.name,
      side: 'P',
      list: DECKS.P.list.map(([k, q]) => [k, q]),
      format: 'normal',
      builtIn: true,
      updatedAt: 0,
    },
  ];
}

export function loadUserDecks(cardMap: Record<string, PublicCard> = defaultCards()): SavedDeck[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: SavedDeck[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const side: Side | null = item.side === 'B' || item.side === 'P' ? item.side : null;
      if (!side || typeof item.id !== 'string' || !Array.isArray(item.list)) continue;
      const format: DeckFormat = item.format === 'singleton' ? 'singleton' : 'normal';
      out.push({
        id: item.id,
        name: cleanDeckName(item.name, side === 'B' ? 'Bird Deck' : 'Pig Deck'),
        side,
        list: normalizeDeckList(item.list as [string, number][], side, cardMap, format),
        format,
        builtIn: false,
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function saveUserDecks(decks: SavedDeck[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const clean = decks.filter((d) => !d.builtIn);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    /* ignore quota errors */
  }
}

export function createDeckId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `deck_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `deck_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
