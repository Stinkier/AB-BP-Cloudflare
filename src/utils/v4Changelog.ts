import type { PublicCard, Side } from '../game/cards';
import {
  V4_PREVIEW_NEW_CARDS,
  V4_PREVIEW_OVERRIDES,
  getActivePublicCards,
  getDisplayPublicCards,
  type CardDefinition,
  type V4CardOverride,
  type V4ChangeType,
} from '../data/v4PreviewOverrides';

export type V4ChangelogCategory = V4ChangeType | 'new';
export type V4ChangelogTab = 'balance' | 'all' | 'buff' | 'nerf' | 'rework' | 'text' | 'new';
export type V4SideFilter = 'all' | Side;

export interface V4ChangelogEntry {
  key: string;
  name: string;
  side: Side;
  category: V4ChangelogCategory;
  removed: boolean;
  diffLabel: string;
  diffSummary: string;
  note?: string;
  v4Card: PublicCard;
  v3Card: PublicCard | null;
}

export interface V4ChangelogFilterState {
  tab: V4ChangelogTab;
  side: V4SideFilter;
  query: string;
}

const CHANGE_TYPE_FALLBACK_LABEL: Record<V4ChangelogCategory, string> = {
  buff: 'BUFF',
  nerf: 'NERF',
  rework: 'REWORK',
  text: 'TEXT',
  removed: 'REMOVED',
  new: 'NEW',
};

const CATEGORY_ORDER: Record<V4ChangelogCategory, number> = {
  new: 0,
  rework: 1,
  buff: 2,
  nerf: 3,
  removed: 4,
  text: 5,
};

const hasOwn = (obj: object, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);

export function buildV4ChangelogEntries(
  overridesMap: Record<string, V4CardOverride> = V4_PREVIEW_OVERRIDES,
  newCardsMap: Record<string, CardDefinition> = V4_PREVIEW_NEW_CARDS
): V4ChangelogEntry[] {
  const v4DisplayMap = getDisplayPublicCards(true, overridesMap, newCardsMap);
  const v3LiveMap = getActivePublicCards(false, overridesMap, newCardsMap);

  const entries: V4ChangelogEntry[] = [];
  const seen = new Set<string>();

  for (const [key, ov] of Object.entries(overridesMap)) {
    const v4Card = hasOwn(v4DisplayMap, key) ? v4DisplayMap[key] : undefined;
    if (!v4Card) continue;
    const isNewCard = hasOwn(newCardsMap, key) && !hasOwn(v3LiveMap, key);
    const v3Card = !isNewCard && hasOwn(v3LiveMap, key) ? v3LiveMap[key] : null;
    const removed = Boolean(ov.removed || ov.changeType === 'removed');
    const category: V4ChangelogCategory = removed
      ? 'removed'
      : isNewCard
        ? 'new'
        : ov.changeType;
    const diffSummary = ov.diffSummary?.trim() ?? '';
    const diffLabel = diffSummary || CHANGE_TYPE_FALLBACK_LABEL[category];

    entries.push({
      key,
      name: v4Card.name,
      side: v4Card.side,
      category,
      removed,
      diffLabel,
      diffSummary,
      note: ov.note?.trim() || undefined,
      v4Card,
      v3Card,
    });
    seen.add(key);
  }

  for (const key of Object.keys(newCardsMap)) {
    if (seen.has(key)) continue;
    const v4Card = hasOwn(v4DisplayMap, key) ? v4DisplayMap[key] : undefined;
    if (!v4Card) continue;
    entries.push({
      key,
      name: v4Card.name,
      side: v4Card.side,
      category: 'new',
      removed: false,
      diffLabel: CHANGE_TYPE_FALLBACK_LABEL.new,
      diffSummary: '',
      v4Card,
      v3Card: null,
    });
  }

  entries.sort((a, b) => {
    const catDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (catDiff !== 0) return catDiff;
    if (a.side !== b.side) return a.side === 'B' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return entries;
}

export function matchesV4ChangelogTab(entry: V4ChangelogEntry, tab: V4ChangelogTab): boolean {
  switch (tab) {
    case 'balance':
      return (
        entry.category === 'buff' ||
        entry.category === 'nerf' ||
        entry.category === 'rework' ||
        entry.category === 'removed'
      );
    case 'all':
      return true;
    case 'buff':
      return entry.category === 'buff';
    case 'nerf':
      return entry.category === 'nerf' || entry.category === 'removed';
    case 'rework':
      return entry.category === 'rework';
    case 'text':
      return entry.category === 'text';
    case 'new':
      return entry.category === 'new';
  }
}

export function filterV4ChangelogEntries(
  entries: V4ChangelogEntry[],
  filter: V4ChangelogFilterState
): V4ChangelogEntry[] {
  const q = filter.query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (!matchesV4ChangelogTab(entry, filter.tab)) return false;
    if (filter.side !== 'all' && entry.side !== filter.side) return false;
    if (q) {
      const nameMatch = entry.name.toLowerCase().includes(q);
      const diffMatch = entry.diffSummary.toLowerCase().includes(q) || entry.diffLabel.toLowerCase().includes(q);
      if (!nameMatch && !diffMatch) return false;
    }
    return true;
  });
}

export function getV4ChangelogTabCounts(entries: V4ChangelogEntry[]): Record<V4ChangelogTab, number> {
  const counts: Record<V4ChangelogTab, number> = {
    balance: 0,
    all: entries.length,
    buff: 0,
    nerf: 0,
    rework: 0,
    text: 0,
    new: 0,
  };
  for (const entry of entries) {
    if (matchesV4ChangelogTab(entry, 'balance')) counts.balance += 1;
    if (matchesV4ChangelogTab(entry, 'buff')) counts.buff += 1;
    if (matchesV4ChangelogTab(entry, 'nerf')) counts.nerf += 1;
    if (matchesV4ChangelogTab(entry, 'rework')) counts.rework += 1;
    if (matchesV4ChangelogTab(entry, 'text')) counts.text += 1;
    if (matchesV4ChangelogTab(entry, 'new')) counts.new += 1;
  }
  return counts;
}

export function hasV4NewCards(entries: V4ChangelogEntry[]): boolean {
  return entries.some((entry) => entry.category === 'new');
}
