import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, COLLECTIBLE_CARD_KEYS, publicCards } from './cards';
import { getActivePublicCards } from '../data/v4PreviewOverrides';
import { DEFAULT_EXPANSION_YEAR, EXPANSION_YEARS, getExpansionYear } from './expansionYears';

test('every collectible card resolves to a valid expansion year without unexpected fallback', () => {
  const pub = publicCards();
  const v4Pub = getActivePublicCards(true);
  const fellBackTo27: string[] = [];

  for (const key of COLLECTIBLE_CARD_KEYS) {
    const card = CARDS[key];
    const resolved = getExpansionYear({ ...card, expansionYear: undefined }, key);
    assert.ok(resolved, `Expected expansion year for ${key} (${card.name})`);
    assert.ok(EXPANSION_YEARS.includes(resolved), `Invalid expansion year ${resolved} for ${key}`);
    assert.equal(card.expansionYear, resolved, `CARDS[${key}].expansionYear mismatch vs expansionYears.ts`);
    assert.equal(pub[key].expansionYear, resolved, `publicCards mismatch for ${key}`);
    if (resolved === DEFAULT_EXPANSION_YEAR) {
      fellBackTo27.push(`${key} (${card.name})`);
    }
    if (v4Pub[key]) {
      assert.equal(
        v4Pub[key].expansionYear,
        card.expansionYear,
        `V4 preview changed expansion year for ${key} (${v4Pub[key].name})`
      );
    }
  }

  // Only Survival of the fittest (new Draft-era card) is not in the 590 V3 release table
  assert.deepEqual(fellBackTo27, ['survival_of_the_fittest (Survival of the fittest)']);
});

test('explicit release years and duplicate-name disambiguations match canonical table', () => {
  const pub = publicCards();
  assert.equal(getExpansionYear({ ...pub.the_superweapon, expansionYear: undefined }, 'the_superweapon'), "'24");
  assert.equal(pub.the_superweapon.expansionYear, "'24");
  assert.equal(getExpansionYear({ ...pub.dance_party, expansionYear: undefined }, 'dance_party'), "'24");
  assert.equal(pub.dance_party.expansionYear, "'24");

  // Royal guard pair
  assert.equal(getExpansionYear({ ...pub.royal_guard_epic, expansionYear: undefined }, 'royal_guard_epic'), "'20");
  assert.equal(pub.royal_guard_epic.expansionYear, "'20");
  assert.equal(getExpansionYear({ ...pub.royal_guard, expansionYear: undefined }, 'royal_guard'), "'23");
  assert.equal(pub.royal_guard.expansionYear, "'23");

  // Righty / 2-cost Grand Moff Tarkin vs 5-cost Grand Moff Tarkin
  assert.equal(getExpansionYear({ ...pub.righty, expansionYear: undefined }, 'righty'), "'23");
  assert.equal(
    getExpansionYear({ name: 'Grand Moff Tarkin', cost: 2, text: 'When the React phase begins, gain +2 snouts.' }, 'righty'),
    "'23"
  );
  assert.equal(
    getExpansionYear({ ...pub.grand_moff_tarkin_5, expansionYear: undefined }, 'grand_moff_tarkin_5'),
    "'25"
  );
  assert.equal(pub.grand_moff_tarkin_5.expansionYear, "'25");

  // V4 renames preserve canonical years
  const v4Pub = getActivePublicCards(true);
  assert.equal(v4Pub.summon?.expansionYear, "'18");
  assert.equal(v4Pub.bubble?.expansionYear, "'20");
  assert.equal(v4Pub.righty?.expansionYear, "'23");
  assert.equal(getExpansionYear({ name: 'Reinforcements' }), "'18");
  assert.equal(getExpansionYear({ name: 'Space bubble' }), "'20");
});

test('token cards return undefined expansion year', () => {
  const pub = publicCards();
  assert.equal(getExpansionYear(pub.bird_1_1, 'bird_1_1'), undefined);
  assert.equal(pub.bird_1_1.expansionYear, undefined);
  assert.equal(getExpansionYear(pub.pig_1_1, 'pig_1_1'), undefined);
  assert.equal(pub.pig_1_1.expansionYear, undefined);
});
