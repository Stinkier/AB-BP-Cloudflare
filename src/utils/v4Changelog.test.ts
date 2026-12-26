import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../game/cards';
import { V4_PREVIEW_OVERRIDES, type CardDefinition, type V4CardOverride } from '../data/v4PreviewOverrides';
import {
  buildV4ChangelogEntries,
  filterV4ChangelogEntries,
  getV4ChangelogTabCounts,
  hasV4NewCards,
} from './v4Changelog';

const ALREADY_LIVE_SIGILS = [
  'dagobah',
  'speed_dating',
  'destruct_o_meter',
  'egg_of_wonders',
  'aura_of_fortitude',
  'cloud_city',
  'the_pork_star',
];

function makeMockNewCard(): CardDefinition {
  return {
    name: 'Mock Sky Striker',
    side: 'B',
    type: 'unit',
    cost: 2,
    rarity: 'R',
    atk: 3,
    hp: 2,
    emoji: '🦅',
    text: 'Piercing.',
    traits: ['piercing'],
    piercing: true,
  };
}

test('already-live Quest and Charge Sigils are removed while the_cellar_of_dynamite stays', () => {
  for (const key of ALREADY_LIVE_SIGILS) {
    assert.equal(key in V4_PREVIEW_OVERRIDES, false, `${key} should be removed from V4_PREVIEW_OVERRIDES`);
  }
  assert.equal('the_cellar_of_dynamite' in V4_PREVIEW_OVERRIDES, true);
  assert.equal(V4_PREVIEW_OVERRIDES.the_cellar_of_dynamite.cost, 4);
  assert.equal(CARDS.the_cellar_of_dynamite.cost, 5);
});

test('buildV4ChangelogEntries includes removed cards, V3 comparisons, and tab counts', () => {
  const entries = buildV4ChangelogEntries();
  const counts = getV4ChangelogTabCounts(entries);

  assert.equal(hasV4NewCards(entries), false);
  assert.equal(counts.all, Object.keys(V4_PREVIEW_OVERRIDES).length);
  assert.equal(counts.balance, counts.buff + counts.nerf + counts.rework);
  assert.equal(counts.new, 0);

  const veryAngry = entries.find((e) => e.key === 'very_angry');
  assert.ok(veryAngry, 'very_angry should appear in V4 changelog');
  assert.equal(veryAngry.removed, true);
  assert.equal(veryAngry.category, 'removed');
  assert.ok(veryAngry.v3Card, 'removed card should still have live V3 card for comparison');

  const hatchling = entries.find((e) => e.key === 'hatchling');
  assert.ok(hatchling);
  assert.equal(hatchling.v4Card.atk, 1);
  assert.equal(hatchling.v4Card.hp, 2);
  assert.equal(hatchling.v3Card?.atk, 2);
  assert.equal(hatchling.v3Card?.hp, 1);
});

test('Balance default tab excludes text, Nerfs includes removed, and side/search filters work', () => {
  const entries = buildV4ChangelogEntries();

  const balanceEntries = filterV4ChangelogEntries(entries, {
    tab: 'balance',
    side: 'all',
    query: '',
  });
  assert.ok(balanceEntries.length > 0);
  assert.equal(balanceEntries.some((e) => e.category === 'text'), false);
  assert.equal(balanceEntries.some((e) => e.removed), true);

  const nerfEntries = filterV4ChangelogEntries(entries, {
    tab: 'nerf',
    side: 'all',
    query: '',
  });
  assert.equal(nerfEntries.some((e) => e.key === 'very_angry'), true);
  assert.equal(nerfEntries.every((e) => e.category === 'nerf' || e.category === 'removed'), true);

  const pigBuffs = filterV4ChangelogEntries(entries, {
    tab: 'buff',
    side: 'P',
    query: '',
  });
  assert.ok(pigBuffs.length > 0);
  assert.equal(pigBuffs.every((e) => e.side === 'P' && e.category === 'buff'), true);

  const byName = filterV4ChangelogEntries(entries, {
    tab: 'all',
    side: 'all',
    query: 'hatchling',
  });
  assert.ok(byName.some((e) => e.key === 'hatchling'));
  assert.equal(
    byName.every((e) => e.name.toLowerCase().includes('hatchling') || e.diffLabel.toLowerCase().includes('hatchling')),
    true
  );

  const byDiff = filterV4ChangelogEntries(entries, {
    tab: 'all',
    side: 'all',
    query: '5 eggs → 4 eggs',
  });
  assert.equal(byDiff.some((e) => e.key === 'the_cellar_of_dynamite'), true);
});

test('hasV4NewCards, New tab filtering, and fallback diff labels work with new cards', () => {
  const mockOverrides: Record<string, V4CardOverride> = {
    hatchling: { changeType: 'buff', hp: 2 },
    cleric: { changeType: 'text' },
    mage: { changeType: 'rework' },
    very_angry: { changeType: 'removed', removed: true },
  };
  const mockNewCards: Record<string, CardDefinition> = {
    v4_mock_sky_striker: makeMockNewCard(),
  };

  const entries = buildV4ChangelogEntries(mockOverrides, mockNewCards);
  assert.equal(hasV4NewCards(entries), true);

  const newEntries = filterV4ChangelogEntries(entries, { tab: 'new', side: 'all', query: '' });
  assert.equal(newEntries.length, 1);
  assert.equal(newEntries[0].key, 'v4_mock_sky_striker');
  assert.equal(newEntries[0].v3Card, null);
  assert.equal(newEntries[0].diffLabel, 'NEW');

  assert.equal(entries.find((e) => e.key === 'cleric')?.diffLabel, 'TEXT');
  assert.equal(entries.find((e) => e.key === 'mage')?.diffLabel, 'REWORK');
  assert.equal(entries.find((e) => e.key === 'very_angry')?.diffLabel, 'REMOVED');
  assert.equal(entries.find((e) => e.key === 'hatchling')?.diffLabel, 'BUFF');
});

test('hide V4 changelog auto preference persists in localStorage', async () => {
  const store = new Map<string, string>();
  const origLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };

  try {
    const mod = await import('./preRelease');
    assert.equal(mod.getHideV4ChangelogAuto(), false);
    assert.equal(mod.setHideV4ChangelogAuto(true), true);
    assert.equal(mod.getHideV4ChangelogAuto(), true);
    assert.equal(store.get('abbp_v4_hide_changelog_auto'), '1');
    assert.equal(mod.setHideV4ChangelogAuto(false), false);
    assert.equal(mod.getHideV4ChangelogAuto(), false);
    assert.equal(store.get('abbp_v4_hide_changelog_auto'), '0');
  } finally {
    if (origLocalStorage === undefined) {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = origLocalStorage;
    }
  }
});
