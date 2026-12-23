import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newGame,
  act,
  view,
  takeEvents,
  putUnit,
  summonUnit,
  CARDS,
  type GameState,
  type Side,
} from './engine';
import type { CardDef } from './cards';
import { DECKS } from './decks';
import { chooseBotAction } from './bot';
import { tokenizeCardDesc } from '../utils/cardText';
import { getCardGlossaryItems } from '../utils/cardGlossary';
import {
  createBlankCustomCard,
  decodeCustomCardCode,
  encodeCustomCardCode,
} from '../utils/customCardUtils';

type TestCardDef = Omit<CardDef, 'emoji'> & { emoji?: string };

function withCards(defs: Record<string, TestCardDef>, fn: () => void) {
  const keys = Object.keys(defs);
  for (const k of keys) CARDS[k] = { emoji: '🧪', ...defs[k] };
  try {
    fn();
  } finally {
    for (const k of keys) delete CARDS[k];
  }
}

function mk(opts: { round?: number; startHp?: number; t0?: number } = {}): GameState {
  const round = opts.round ?? 5;
  const t0 = opts.t0 ?? 0;
  const S = newGame({
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
    seed: 13,
    now: t0,
    ...(opts.startHp != null ? { startHp: opts.startHp } : {}),
  });
  act(S, 'B', { type: 'mulligan', uids: [] }, t0 + 100);
  act(S, 'P', { type: 'mulligan', uids: [] }, t0 + 100);
  Object.assign(S, {
    round,
    turn: 'B' as Side,
    first: 'B' as Side,
    passed: { B: false, P: false },
    eggs: { B: round, P: round },
    maxEggs: { B: round, P: round },
    peakEggsThisRound: { B: round, P: round },
    playedThisRound: { B: 0, P: 0 },
    playedFromHandThisRound: { B: 0, P: 0 },
  });
  S.players.B.hand = [];
  S.players.P.hand = [];
  takeEvents(S);
  return S;
}

const give = (S: GameState, side: Side, key: string) => {
  const c = { uid: ++S.uidc, key };
  S.players[side].hand.push(c);
  return c.uid;
};

const ok = (r: { ok: boolean; error?: string }) => assert.equal(r.ok, true, r.error);

const passToCombat = (S: GameState, now = 5000) => {
  ok(act(S, S.turn!, { type: 'pass' }, now));
  ok(act(S, S.turn!, { type: 'pass' }, now + 10));
  if (S.phase === 'reactEntry') {
    ok(act(S, S.turn!, { type: 'react', enter: false }, now + 20));
  }
};

// ============================================================================
// 1. Bubble & 4-Stage Damage Pipeline
// ============================================================================

test('Bubble: 0-damage does not pop; >=1 pops to 0 before Shielded and suppresses all damage triggers', () => {
  withCards(
    {
      t_bub_shield: {
        side: 'P',
        type: 'unit',
        name: 'Bubbled Tank',
        cost: 2,
        atk: 1,
        hp: 2,
        bubble: true,
        shielded: true,
        text: 'Bubble. Shielded.',
        onTakeDamage: { t: 'damageBase', to: 'enemy', amount: 3 },
      },
      t_zero_atk: {
        side: 'B',
        type: 'unit',
        name: 'Zero Bird',
        cost: 1,
        atk: 0,
        hp: 3,
        text: '',
      },
      t_excess_ls: {
        side: 'B',
        type: 'unit',
        name: 'Overkill Leech',
        cost: 3,
        atk: 5,
        hp: 3,
        excess: true,
        lifesteal: true,
        text: 'Lifesteal.',
      },
      t_grant_bub: {
        side: 'P',
        type: 'trick',
        name: 'Rebubble',
        cost: 1,
        needs: 'ownUnit',
        text: 'Give a Pig Bubble.',
        play: { t: 'grantTrait', scope: 'ownUnit', grantTraits: ['bubble'] },
      },
      t_siphon_one: {
        side: 'B',
        type: 'trick',
        name: 'Siphon Beam',
        cost: 1,
        text: 'Siphon 3 Hp from any target.',
        play: { t: 'siphon', scope: 'any', amount: 3 },
      },
    },
    () => {
      const S = mk({ round: 6 });
      S.players.B.hp = 14;
      S.players.P.hp = 20;

      // Put Destruct-O-Meter quest for Birds to confirm Bubble suppresses quest damage tracking
      S.players.B.sigils[0] = { uid: ++S.uidc, key: 'destruct_o_meter', sigilType: 'quest', cd: '∞', progress: 0 };

      // Stage 1: 0-Atk attacker does NOT pop Bubble
      putUnit(S, 'B', 1, 't_zero_atk');
      putUnit(S, 'P', 1, 't_bub_shield');
      assert.equal(S.players.P.lanes[0]!.bubble, true);
      passToCombat(S, 1000);
      assert.equal(S.players.P.lanes[0]!.bubble, true, '0-damage combat must not pop Bubble');

      // Stage 2: Siphon 3 vs Bubble pops Bubble -> 0 dealt -> 0 heal, 0 onTakeDamage, 0 quest progress
      S.eggs.B = 6;
      S.turn = 'B';
      const uSiph = give(S, 'B', 't_siphon_one');
      ok(act(S, 'B', { type: 'play', uid: uSiph, target: 'u:P:1' }, 2000));
      assert.equal(S.players.P.lanes[0]!.bubble, false, 'Bubble should be popped');
      assert.equal(S.players.P.lanes[0]!.hp, 2, 'HP must remain untouched');
      assert.equal(S.players.B.hp, 14, '0 damage dealt => 0 Siphon heal and 0 onTakeDamage');
      assert.equal(S.players.B.sigils[0]!.progress, 0, '0 damage dealt => 0 quest progress');

      // Re-grant Bubble after pop (and verify non-stacking by casting twice)
      S.turn = 'P';
      S.eggs.P = 4;
      const g1 = give(S, 'P', 't_grant_bub');
      const g2 = give(S, 'P', 't_grant_bub');
      ok(act(S, 'P', { type: 'play', uid: g1, target: 'u:P:1' }, 2100));
      assert.equal(S.players.P.lanes[0]!.bubble, true);
      S.turn = 'P';
      ok(act(S, 'P', { type: 'play', uid: g2, target: 'u:P:1' }, 2200));
      assert.equal(S.players.P.lanes[0]!.bubble, true);

      // Combat hit from Excess + Lifesteal 5-Atk unit against Bubbled unit: pops Bubble to 0, NO excess, NO lifesteal
      S.players.B.lanes[0] = null;
      putUnit(S, 'B', 1, 't_excess_ls');
      S.turn = 'B';
      passToCombat(S, 3000);
      assert.equal(S.players.P.lanes[0]!.bubble, false, 'Double-granted Bubble still popped in 1 hit (non-stacking)');
      assert.equal(S.players.P.lanes[0]!.hp, 2);
      assert.equal(S.players.P.hp, 20, 'No excess damage when Bubble popped');
      assert.equal(S.players.B.hp, 14, 'No lifesteal heal when Bubble popped');
    }
  );
});

test('Bubble: non-damage effects (Destroy, -Atk, Stun, Recall, Set Hp) bypass Bubble without popping it', () => {
  withCards(
    {
      t_bub_unit: {
        side: 'P',
        type: 'unit',
        name: 'Bubble Pig',
        cost: 2,
        atk: 3,
        hp: 4,
        bubble: true,
        text: 'Bubble.',
      },
      t_debuff: {
        side: 'B',
        type: 'trick',
        name: 'Shrink',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Give a Pig -2 Atk.',
        play: { t: 'modStats', scope: 'enemyUnit', atk: -2 },
      },
      t_stun: {
        side: 'B',
        type: 'trick',
        name: 'Freeze',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Stun a Pig.',
        play: { t: 'stunUnit', scope: 'enemyUnit' },
      },
      t_set_hp: {
        side: 'B',
        type: 'trick',
        name: 'Set One',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Set a Pig Hp to 1.',
        play: { t: 'modStats', scope: 'enemyUnit', setHp: 1 },
      },
      t_recall: {
        side: 'B',
        type: 'trick',
        name: 'Bounce',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Recall a Pig.',
        play: { t: 'recallTarget', scope: 'enemyUnit' },
      },
      t_destroy: {
        side: 'B',
        type: 'trick',
        name: 'Vanish',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Destroy a Pig.',
        play: { t: 'destroyTarget', scope: 'enemyUnit' },
      },
    },
    () => {
      const S = mk({ round: 10 });
      putUnit(S, 'P', 1, 't_bub_unit');
      putUnit(S, 'P', 2, 't_bub_unit');

      // -Atk, Stun, Set Hp all leave Bubble intact
      const u1 = give(S, 'B', 't_debuff');
      ok(act(S, 'B', { type: 'play', uid: u1, target: 'u:P:1' }, 100));
      assert.equal(S.players.P.lanes[0]!.bubble, true);
      assert.equal(S.players.P.lanes[0]!.atk, 1);

      S.turn = 'B';
      const u2 = give(S, 'B', 't_stun');
      ok(act(S, 'B', { type: 'play', uid: u2, target: 'u:P:1' }, 200));
      assert.equal(S.players.P.lanes[0]!.bubble, true);
      assert.equal(S.players.P.lanes[0]!.stunRound, S.round);

      S.turn = 'B';
      const u3 = give(S, 'B', 't_set_hp');
      ok(act(S, 'B', { type: 'play', uid: u3, target: 'u:P:1' }, 300));
      assert.equal(S.players.P.lanes[0]!.bubble, true);
      assert.equal(S.players.P.lanes[0]!.hp, 1);

      // Recall bypasses Bubble
      S.turn = 'B';
      const u4 = give(S, 'B', 't_recall');
      ok(act(S, 'B', { type: 'play', uid: u4, target: 'u:P:1' }, 400));
      assert.equal(S.players.P.lanes[0], null);
      assert.equal(S.players.P.hand.length, 1);

      // Destroy bypasses Bubble
      S.turn = 'B';
      const u5 = give(S, 'B', 't_destroy');
      ok(act(S, 'B', { type: 'play', uid: u5, target: 'u:P:2' }, 500));
      assert.equal(S.players.P.lanes[1], null);
    }
  );
});

// ============================================================================
// 2. Lifesteal (Shielded, Overkill, Dynamic startHp Cap, Finale Synergy, Non-Stacking)
// ============================================================================

test('Lifesteal: post-mitigation healing, overkill counts in full, custom startHp cap, Finale synergy, non-stacking', () => {
  withCards(
    {
      t_ls_3: {
        side: 'B',
        type: 'unit',
        name: 'Vampire Bird',
        cost: 2,
        atk: 3,
        hp: 1,
        lifesteal: true,
        text: 'Lifesteal. Finale: Deal 3 damage to Castle.',
        death: { t: 'damageBase', to: 'enemy', amount: 3 },
      },
      t_ls_overkill: {
        side: 'B',
        type: 'unit',
        name: 'Big Leech',
        cost: 3,
        atk: 4,
        hp: 4,
        lifesteal: true,
        text: 'Lifesteal.',
      },
      t_shield_pig: {
        side: 'P',
        type: 'unit',
        name: 'Shield Pig',
        cost: 2,
        atk: 2,
        hp: 5,
        shielded: true,
        text: 'Shielded.',
      },
      t_tiny_pig: {
        side: 'P',
        type: 'unit',
        name: 'Tiny Pig',
        cost: 1,
        atk: 0,
        hp: 1,
        text: '',
      },
      t_grant_ls: {
        side: 'B',
        type: 'trick',
        name: 'Grant LS',
        cost: 1,
        needs: 'ownUnit',
        text: 'Give a Bird Lifesteal.',
        play: { t: 'grantTrait', scope: 'ownUnit', grantTraits: ['lifesteal'] },
      },
    },
    () => {
      // Test with custom startHp = 15: Shielded 3->2 heals 2, then dies & Finale deals 3 -> heals +3 (total +5: 8 -> 13)
      const S1 = mk({ round: 4, startHp: 15 });
      S1.players.B.hp = 8;
      putUnit(S1, 'B', 1, 't_ls_3');
      putUnit(S1, 'P', 1, 't_shield_pig');
      // Grant Lifesteal again to confirm non-stacking
      const g = give(S1, 'B', 't_grant_ls');
      ok(act(S1, 'B', { type: 'play', uid: g, target: 'u:B:1' }, 100));
      passToCombat(S1, 200);
      assert.equal(S1.players.B.hp, 13, '2 (vs Shielded) + 3 (Finale) = +5 Hp without stacking');

      // Test overkill counts in full AND respects custom startHp = 25 cap
      const S2 = mk({ round: 4, startHp: 25 });
      S2.players.B.hp = 23;
      putUnit(S2, 'B', 1, 't_ls_overkill'); // 4 Atk vs 1 Hp pig -> 4 damage dealt -> capped at 25
      putUnit(S2, 'P', 1, 't_tiny_pig');
      passToCombat(S2, 1000);
      assert.equal(S2.players.B.hp, 25, 'Overkill heals up to custom startHp (25)');

      // Test already above startHp: never lowers HP
      const S3 = mk({ round: 4, startHp: 15 });
      S3.players.B.hp = 19; // already > startHp via uncapped heal
      putUnit(S3, 'B', 1, 't_ls_overkill');
      putUnit(S3, 'P', 1, 't_tiny_pig');
      passToCombat(S3, 2000);
      assert.equal(S3.players.B.hp, 19, 'Lifesteal must never reduce HP already >= startHp');
    }
  );
});

// ============================================================================
// 3. Ward (Numeric, Em-Dash, Tricks vs Units, Bypass Rules, Multi-Hit, Take Control)
// ============================================================================

test('Ward: numeric & em-dash costs, Tricks reject unaffordable, Units enter & fizzle/pay, Teal/AoE bypass, multi-hit once, Take control flips', () => {
  withCards(
    {
      t_ward2_pig: {
        side: 'P',
        type: 'unit',
        name: 'Warded Pig',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'resource', amount: 2 },
        text: 'Ward 2.',
      },
      t_ward_disc_pig: {
        side: 'P',
        type: 'unit',
        name: 'Discard Ward Pig',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'discard', count: 1 },
        text: 'Ward—discard a card.',
      },
      t_ward_dmg_bird: {
        side: 'B',
        type: 'unit',
        name: 'Blood Ward Bird',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'baseDmg', amount: 2 },
        text: 'Ward—deal -2 Hp to your base.',
      },
      t_zap_trick: {
        side: 'B',
        type: 'trick',
        name: 'Zap',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Deal 2 damage to a Pig.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2 },
      },
      t_aoe_trick: {
        side: 'B',
        type: 'trick',
        name: 'Wave',
        cost: 1,
        text: 'Deal 1 damage to all Pigs.',
        play: { t: 'dealDamage', scope: 'allEnemyUnits', amount: 1 },
      },
      t_play_ping: {
        side: 'B',
        type: 'unit',
        name: 'Sniper Bird',
        cost: 2,
        atk: 2,
        hp: 2,
        text: 'Play: Deal 2 damage to a Pig.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2 },
      },
      t_double_hit: {
        side: 'B',
        type: 'trick',
        name: 'Twin Shot',
        cost: 1,
        text: 'Deal 1 damage to a Pig twice.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 1, repeat: 2 },
      },
      t_steal: {
        side: 'B',
        type: 'trick',
        name: 'Mind Control',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Take control of a Pig.',
        play: { t: 'stealUnit', scope: 'enemyUnit' },
      },
      t_pig_zap: {
        side: 'P',
        type: 'trick',
        name: 'Pig Zap',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Deal 2 damage to a Bird.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2 },
      },
      t_finale_ping: {
        side: 'B',
        type: 'unit',
        name: 'Boom Bird',
        cost: 1,
        atk: 1,
        hp: 1,
        text: 'Finale: Deal 2 damage to a Pig.',
        death: { t: 'dealDamage', scope: 'enemyUnit', amount: 2 },
      },
    },
    () => {
      // (a) Tricks: cannot target Ward 2 if only 2 eggs (1 cost + 2 ward = 3 needed)
      const S = mk({ round: 2 });
      putUnit(S, 'P', 1, 't_ward2_pig');
      const uZap = give(S, 'B', 't_zap_trick');
      let vb = view(S, 'B');
      assert.equal(vb.me.hand[0].ok, false, 'Cannot cast Zap on Ward 2 with only 2 eggs');
      const rej = act(S, 'B', { type: 'play', uid: uZap, target: 'u:P:1' }, 100);
      assert.equal(rej.ok, false);

      // With 3 eggs, Zap succeeds and spends 1 + 2 = 3 eggs
      S.eggs.B = 3;
      vb = view(S, 'B');
      assert.equal(vb.me.hand[0].ok, true);
      assert.equal(vb.me.hand[0].targetWardCosts?.['u:P:1'], 'Ward: 2 eggs');
      ok(act(S, 'B', { type: 'play', uid: uZap, target: 'u:P:1' }, 150));
      assert.equal(S.eggs.B, 0);
      assert.equal(S.players.P.lanes[0]!.hp, 2);

      // (b) Untargeted AoE bypasses Ward completely (only spends 1 egg)
      S.turn = 'B';
      S.eggs.B = 1;
      const uAoe = give(S, 'B', 't_aoe_trick');
      ok(act(S, 'B', { type: 'play', uid: uAoe }, 200));
      assert.equal(S.eggs.B, 0);
      assert.equal(S.players.P.lanes[0]!.hp, 1);

      // (c) Unit enters Battlefield even if Purple Play cannot afford Ward -> Play fizzles cleanly
      S.turn = 'B';
      S.eggs.B = 2; // exact cost of Sniper Bird, 0 left for Ward 2
      const uSniper = give(S, 'B', 't_play_ping');
      ok(act(S, 'B', { type: 'play', uid: uSniper, lane: 1 }, 300));
      assert.equal(S.players.B.lanes[0]?.key, 't_play_ping');
      assert.equal(S.pending, null, 'Unaffordable Ward target causes Purple Play to fizzle cleanly');
      assert.equal(S.players.P.lanes[0]!.hp, 1);

      // (d) Teal trigger (Finale:) bypasses Ward completely even with 0 eggs!
      const S2 = mk({ round: 1 });
      putUnit(S2, 'P', 1, 't_ward2_pig');
      putUnit(S2, 'B', 1, 't_finale_ping');
      S2.eggs.B = 0;
      passToCombat(S2, 500); // Boom Bird dies to 2-Atk Warded Pig; Finale hits Warded Pig for 2 without paying Ward
      assert.equal(S2.players.P.lanes[0]!.hp, 1, '1 from combat + 2 from Finale (bypassing Ward)');

      // (e) Multi-hit on SAME Ward unit pays Ward ONCE; multi-target on DIFFERENT Ward units pays EACH
      const S3 = mk({ round: 10 });
      putUnit(S3, 'P', 1, 't_ward2_pig');
      putUnit(S3, 'P', 2, 't_ward2_pig');
      S3.eggs.B = 10;
      const uTwin1 = give(S3, 'B', 't_double_hit');
      ok(act(S3, 'B', { type: 'play', uid: uTwin1 }, 600));
      // Hit lane 1 twice -> pays Ward 2 ONLY ONCE (cost 1 + ward 2 = 3 total -> 7 left)
      ok(act(S3, 'B', { type: 'choose', key: 'u:P:1' }, 610));
      ok(act(S3, 'B', { type: 'choose', key: 'u:P:1' }, 620));
      assert.equal(S3.eggs.B, 7, 'Targeting same Ward unit twice pays Ward once');

      S3.turn = 'B';
      const uTwin2 = give(S3, 'B', 't_double_hit');
      ok(act(S3, 'B', { type: 'play', uid: uTwin2 }, 700));
      // Hit lane 1 AND lane 2 -> pays Ward 2 EACH (cost 1 + 2 + 2 = 5 -> 2 left)
      ok(act(S3, 'B', { type: 'choose', key: 'u:P:1' }, 710));
      ok(act(S3, 'B', { type: 'choose', key: 'u:P:2' }, 720));
      assert.equal(S3.eggs.B, 2, 'Targeting two different Ward units pays Ward for each');

      // (f) Em-dash Ward—discard & Ward—baseDmg
      const S4 = mk({ round: 5 });
      putUnit(S4, 'P', 1, 't_ward_disc_pig');
      const z4 = give(S4, 'B', 't_zap_trick');
      // 0 other cards in hand => cannot pay Ward—discard
      assert.equal(view(S4, 'B').me.hand[0].ok, false);
      const fodder = give(S4, 'B', 'red');
      assert.equal(view(S4, 'B').me.hand[0].ok, true);
      ok(act(S4, 'B', { type: 'play', uid: z4, target: 'u:P:1' }, 800));
      if (S4.pending) {
        ok(act(S4, 'B', { type: 'choose', key: `c:${fodder}` }, 810));
      }
      assert.equal(S4.players.B.hand.length, 0);
      assert.equal(S4.players.P.lanes[0]!.hp, 2);

      // Ward—baseDmg
      putUnit(S4, 'B', 2, 't_ward_dmg_bird');
      S4.turn = 'P';
      S4.players.P.hp = 20;
      const pz = give(S4, 'P', 't_pig_zap');
      ok(act(S4, 'P', { type: 'play', uid: pz, target: 'u:B:2' }, 850));
      assert.equal(S4.players.P.hp, 18, 'Pig paid 2 Castle Hp for Ward—baseDmg');
      assert.equal(S4.players.B.lanes[1]!.hp, 2);

      // (g) Take control of flips Ward tax to new opponent (now Pigs must pay Ward 2 snouts!)
      const S5 = mk({ round: 5 });
      putUnit(S5, 'P', 1, 't_ward2_pig');
      const uSteal = give(S5, 'B', 't_steal');
      ok(act(S5, 'B', { type: 'play', uid: uSteal, target: 'u:P:1' }, 900));
      if (S5.pending) ok(act(S5, 'B', { type: 'choose', key: S5.pending.options[0].key }, 905));
      assert.equal(S5.eggs.B, 2, 'Paid 1 cost + 2 Ward eggs to steal');
      assert.equal(S5.players.B.lanes[0]?.key, 't_ward2_pig');
      S5.turn = 'P';
      S5.eggs.P = 2; // 1 cost + 2 Ward snouts = 3 needed -> cannot afford!
      const uPigZap = give(S5, 'P', 't_pig_zap');
      assert.equal(view(S5, 'P').me.hand[0].ok, false, 'Stolen Ward unit now taxes Pigs in snouts');
      S5.eggs.P = 3;
      ok(act(S5, 'P', { type: 'play', uid: uPigZap, target: 'u:B:1' }, 950));
      assert.equal(S5.eggs.P, 0);
    }
  );
});

// ============================================================================
// 4. Repel Entry-Round Clarification
// ============================================================================

test('Repel: blocks enemy entry on played round unless only lane, expires next round', () => {
  withCards(
    {
      t_repel_bird: {
        side: 'B',
        type: 'unit',
        name: 'Repel Bird',
        cost: 1,
        atk: 1,
        hp: 4,
        repel: true,
        text: 'Repel.',
      },
      t_plain_pig: {
        side: 'P',
        type: 'unit',
        name: 'Plain Pig',
        cost: 1,
        atk: 1,
        hp: 2,
        text: '',
      },
    },
    () => {
      const S = mk({ round: 3 });
      const uB = give(S, 'B', 't_repel_bird');
      const uP = give(S, 'P', 't_plain_pig');
      ok(act(S, 'B', { type: 'play', uid: uB, lane: 1 }, 100));

      // On entry round, lane 1 is blocked for Pigs while lanes 2-4 are open
      const vp1 = view(S, 'P');
      assert.deepEqual(vp1.me.hand[0].lanes, [2, 3, 4]);

      // Advance to next round -> Repel expires and lane 1 becomes legal
      passToCombat(S, 200);
      const vp2 = view(S, 'P');
      const pigCard = vp2.me.hand.find((h) => h.uid === uP);
      assert.ok(pigCard?.lanes?.includes(1), 'Repel must expire on the following round');
    }
  );
});

// ============================================================================
// 5. Purple On-Play Family (Boost, Surge, Scout:, Chain:, Put/Steal non-trigger, Copypig, Quests)
// ============================================================================

test('Purple On-Play: Boost (resource, discard, replace, cancel, Summon, Quest cost), Surge, Scout, Chain, Put/Steal, Copypig', () => {
  withCards(
    {
      t_boost_unit: {
        side: 'B',
        type: 'unit',
        name: 'Boost Bird',
        cost: 2,
        atk: 2,
        hp: 2,
        text: 'Boost 2 eggs: Deal 3 damage to Castle.',
        boost: {
          cost: { kind: 'resource', amount: 2 },
          task: { t: 'damageBase', to: 'enemy', amount: 3 },
        },
      },
      t_boost_trick_replace: {
        side: 'B',
        type: 'trick',
        name: 'Super Bolt',
        cost: 2,
        text: 'Deal 1 damage to Castle. Boost 2 eggs: Deal 4 damage to Castle instead.',
        play: { t: 'damageBase', to: 'enemy', amount: 1 },
        boost: {
          cost: { kind: 'resource', amount: 2 },
          replace: true,
          task: { t: 'damageBase', to: 'enemy', amount: 4 },
        },
      },
      t_boost_porkstar: {
        side: 'P',
        type: 'unit',
        name: 'Mega Pig',
        cost: 4,
        atk: 3,
        hp: 3,
        text: 'Boost 3 snouts: Deal 2 damage to Nest.',
        boost: {
          cost: { kind: 'resource', amount: 3 },
          task: { t: 'damageBase', to: 'enemy', amount: 2 },
        },
      },
      t_surge_unit: {
        side: 'B',
        type: 'unit',
        name: 'Surge Bird',
        cost: 2,
        atk: 2,
        hp: 2,
        text: 'Surge 6 eggs: Deal 2 damage to Castle.',
        surge: { minResources: 6, task: { t: 'damageBase', to: 'enemy', amount: 2 } },
      },
      t_scout_unit: {
        side: 'B',
        type: 'unit',
        name: 'Scout Bird',
        cost: 1,
        atk: 1,
        hp: 2,
        text: 'Scout: Deal 2 damage to Castle.',
        scout: { t: 'damageBase', to: 'enemy', amount: 2 },
      },
      t_chain_unit: {
        side: 'B',
        type: 'unit',
        name: 'Chain Bird',
        cost: 1,
        atk: 1,
        hp: 2,
        text: 'Chain: Deal 2 damage to Castle.',
        chain: { t: 'damageBase', to: 'enemy', amount: 2 },
      },
      t_combo_pig: {
        side: 'P',
        type: 'unit',
        name: 'All-Purple Pig',
        cost: 2,
        atk: 2,
        hp: 2,
        text: 'Play: Deal 1 damage to Nest. Boost 1 snout: Deal 1 damage to Nest. Surge 5 snouts: Deal 1 damage to Nest. Chain: Deal 1 damage to Nest.',
        play: { t: 'damageBase', to: 'enemy', amount: 1 },
        boost: { cost: { kind: 'resource', amount: 1 }, task: { t: 'damageBase', to: 'enemy', amount: 1 } },
        surge: { minResources: 5, task: { t: 'damageBase', to: 'enemy', amount: 1 } },
        chain: { t: 'damageBase', to: 'enemy', amount: 1 },
      },
    },
    () => {
      // (a) Boost: Cancel restores hand & eggs cleanly; Choosing Boost works; replace: true replaces play; Quest final cost!
      const S = mk({ round: 6 });
      S.players.B.sigils[0] = { uid: ++S.uidc, key: 'egg_of_wonders', sigilType: 'quest', cd: '∞', progress: 0 };
      S.players.B.sigils[1] = { uid: ++S.uidc, key: 'the_cellar_of_dynamite', sigilType: 'quest', cd: '∞', progress: 0, progressMask: 0 };
      const uTrick = give(S, 'B', 't_boost_trick_replace');
      ok(act(S, 'B', { type: 'play', uid: uTrick }, 100));
      assert.equal(S.pending?.ui?.kind, 'splitCards', 'Boost opens splitCards overlay modal');
      assert.equal(S.pending?.ui?.canCancel, true);
      // Cancel restores card to hand & eggs
      ok(act(S, 'B', { type: 'cancelPlay' }, 110));
      assert.equal(S.players.B.hand.length, 1);
      assert.equal(S.eggs.B, 6);

      // Now play and choose Boost -> deals 4 (not 1+4), costs 4 total -> finishes Egg of Wonders (4/4) & marks Cellar cost 4!
      ok(act(S, 'B', { type: 'play', uid: uTrick }, 120));
      ok(act(S, 'B', { type: 'choose', key: 'boost:yes' }, 130));
      assert.equal(S.eggs.B, 2);
      assert.equal(S.players.P.hp, 16, 'replace: true dealt 4 instead of 1');
      assert.equal(S.players.B.sigils[0], null, 'Egg of Wonders completed with boosted 4-egg trick');
      if (S.pending) ok(act(S, 'B', { type: 'choose', key: S.pending.options[0].key }, 140));
      assert.equal(((S.players.B.sigils[1]?.progressMask ?? 0) & (1 << 3)) !== 0, true, 'Cellar marked cost 4 (bit 3)');

      // Boost + The Pork Star (base 4 + Boost 3 = 7 snouts >= 7!)
      S.turn = 'P';
      S.eggs.P = 8;
      S.players.P.sigils[0] = { uid: ++S.uidc, key: 'the_pork_star', sigilType: 'quest', cd: '∞', progress: 0 };
      const uMega = give(S, 'P', 't_boost_porkstar');
      ok(act(S, 'P', { type: 'play', uid: uMega, lane: 1 }, 200));
      ok(act(S, 'P', { type: 'choose', key: 'boost:yes' }, 210));
      assert.equal(S.players.P.sigils[0]!.progress, 1, 'Boosted 4+3=7 card progressed The Pork Star');
      assert.equal(CARDS.t_boost_porkstar.cost, 4, 'Printed base cost unchanged');

      // (b) Summon still offers Boost AND satisfies Chain: (when another card was already played this round)
      const S2 = mk({ round: 6 });
      S2.playedThisRound = { B: 1, P: 0 }; // simulate card initiating Summon
      summonUnit(S2, 'B', 1, 't_boost_unit');
      assert.equal(S2.pending?.ui?.kind, 'splitCards', 'Summoned Boost card still offers Boost');
      ok(act(S2, 'B', { type: 'choose', key: 'boost:yes' }, 300));
      assert.equal(S2.players.P.hp, 17);
      assert.equal(S2.eggs.B, 4, 'Only paid Boost 2 eggs, base cost was free via Summon');

      // (c) Surge checks peak resources (even after spending below threshold!) & never triggers retroactively
      const S3 = mk({ round: 4 });
      S3.eggs.B = 4;
      S3.peakEggsThisRound = { B: 4, P: 4 };
      const uSurge1 = give(S3, 'B', 't_surge_unit');
      ok(act(S3, 'B', { type: 'play', uid: uSurge1, lane: 1 }, 400));
      assert.equal(S3.players.P.hp, 20, 'Surge 6 did not trigger at peak 4');
      // Now simulate peak hitting 6 (e.g., temporary ramp) then spending down to 2 before playing Surge 6
      S3.peakEggsThisRound = { B: 6, P: 4 };
      S3.eggs.B = 2;
      S3.turn = 'B';
      const uSurge2 = give(S3, 'B', 't_surge_unit');
      ok(act(S3, 'B', { type: 'play', uid: uSurge2, lane: 2 }, 410));
      assert.equal(S3.players.P.hp, 18, 'Surge 6 triggered from round peak 6 despite only 2 unspent eggs');

      // (d) Scout vs Chain exact inverse; Put does not disable Scout or enable Chain
      const S4 = mk({ round: 5 });
      putUnit(S4, 'B', 1, 't_scout_unit'); // Put must NOT trigger Scout or increment playedThisRound
      assert.equal(S4.players.P.hp, 20);
      assert.equal(S4.playedThisRound?.B ?? 0, 0);
      const uScout = give(S4, 'B', 't_scout_unit');
      const uChain1 = give(S4, 'B', 't_chain_unit');
      ok(act(S4, 'B', { type: 'play', uid: uScout, lane: 2 }, 500));
      assert.equal(S4.players.P.hp, 18, 'First played card triggered Scout');
      S4.turn = 'B';
      ok(act(S4, 'B', { type: 'play', uid: uChain1, lane: 3 }, 510));
      assert.equal(S4.players.P.hp, 16, 'Second played card triggered Chain');

      // (e) Copypig copies ALL Purple on-play variants (Play + Boost + Surge + Chain)!
      const S5 = mk({ round: 6 });
      S5.turn = 'P';
      S5.eggs.P = 6;
      S5.peakEggsThisRound = { B: 6, P: 6 };
      S5.playedFromHandThisRound = { B: 0, P: 1 }; // so Chain is active!
      putUnit(S5, 'P', 1, 't_combo_pig');
      const uCopy = give(S5, 'P', 'copypig');
      ok(act(S5, 'P', { type: 'play', uid: uCopy, lane: 2 }, 600));
      if (S5.pending?.options.some((o) => o.key === 'u:P:1')) {
        ok(act(S5, 'P', { type: 'choose', key: 'u:P:1' }, 610));
      }
      assert.equal(S5.pending?.ui?.kind, 'splitCards', 'Copypig copied Boost modal');
      ok(act(S5, 'P', { type: 'choose', key: 'boost:yes' }, 620));
      // Play (1) + Boost (1) + Surge (1) + Chain (1) = 4 total damage to Nest!
      assert.equal(S5.players.B.hp, 16, 'Copypig executed copied Play + Boost + Surge + Chain');
    }
  );
});

// ============================================================================
// 6. Siphon Action (Multi-Target Summed Post-Mitigation Healing)
// ============================================================================

test('Siphon: multi-target sums actual post-mitigation damage (respecting Bubble & Shielded) capped at startHp', () => {
  withCards(
    {
      t_siphon_aoe: {
        side: 'B',
        type: 'trick',
        name: 'Drain Wave',
        cost: 2,
        text: 'Siphon 2 Hp from all Pigs.',
        play: { t: 'siphon', scope: 'allEnemyUnits', amount: 2 },
      },
      t_bub: { side: 'P', type: 'unit', name: 'Bub', cost: 1, atk: 1, hp: 3, bubble: true, text: 'Bubble.' },
      t_sh: { side: 'P', type: 'unit', name: 'Sh', cost: 1, atk: 1, hp: 3, shielded: true, text: 'Shielded.' },
      t_norm: { side: 'P', type: 'unit', name: 'Norm', cost: 1, atk: 1, hp: 1, text: '' },
    },
    () => {
      const S = mk({ round: 5, startHp: 20 });
      S.players.B.hp = 12;
      putUnit(S, 'P', 1, 't_bub'); // 0 actual damage (Bubble pops)
      putUnit(S, 'P', 2, 't_sh'); // 1 actual damage (2 - 1 Shielded)
      putUnit(S, 'P', 3, 't_norm'); // 2 actual damage (overkill counts in full)
      const u = give(S, 'B', 't_siphon_aoe');
      ok(act(S, 'B', { type: 'play', uid: u }, 100));
      // Summed actual damage = 0 + 1 + 2 = 3 -> 12 + 3 = 15 Hp
      assert.equal(S.players.B.hp, 15, 'Siphon summed post-mitigation damage (0 + 1 + 2 = 3)');
      assert.equal(S.players.P.lanes[0]!.bubble, false);
      assert.equal(S.players.P.lanes[1]!.hp, 2);
      assert.equal(S.players.P.lanes[2], null);
    }
  );
});

// ============================================================================
// 7. Charge Sigil Use:, Countdown Finale:, and Strict Counter Separation
// ============================================================================

test('Sigils: Charge Use: timing/limit/no-turn-end/Finale, Countdown vs Charge vs Quest separation & Gardener Pig', () => {
  withCards(
    {
      t_charge_sigil: {
        side: 'B',
        type: 'sigil',
        sigilType: 'charge',
        charges: 2,
        name: 'Arcane Turret',
        cost: 2,
        text: 'Use: Deal 1 damage to Castle. Finale: Deal 3 damage to Castle.',
        use: { task: { t: 'damageBase', to: 'enemy', amount: 1 } },
        death: { t: 'damageBase', to: 'enemy', amount: 3 },
      },
      t_cd_sigil: {
        side: 'B',
        type: 'sigil',
        sigilType: 'countdown',
        countdown: 2,
        name: 'Timer Sigil',
        cost: 1,
        text: 'Finale: Deal 2 damage to Castle.',
        death: { t: 'damageBase', to: 'enemy', amount: 2 },
      },
      t_mod_cd_only: {
        side: 'B',
        type: 'trick',
        name: 'Add Countdown',
        cost: 1,
        text: 'Add 1 countdown to a Sigil.',
        play: { t: 'modSigil', counterTarget: 'countdown' },
      },
      t_mod_charge_only: {
        side: 'B',
        type: 'trick',
        name: 'Add Charge',
        cost: 1,
        text: 'Add 1 charge to a Sigil.',
        play: { t: 'modSigil', counterTarget: 'charge' },
      },
    },
    () => {
      const S = mk({ round: 6 });
      const uSig = give(S, 'B', 't_charge_sigil');
      ok(act(S, 'B', { type: 'play', uid: uSig, slot: 0 }, 100));
      S.turn = 'B';
      assert.equal(view(S, 'B').me.sigils[0]?.canUseNow, true);

      // Activate Use: #1 in Action phase -> does NOT end turn, spends 1 Charge AFTER resolving
      ok(act(S, 'B', { type: 'useSigil', slot: 0 }, 110));
      assert.equal(S.turn, 'B', 'Activating Use: must NOT end turn');
      assert.equal(S.players.P.hp, 19);
      assert.equal(S.players.B.sigils[0]?.cd, 1);
      assert.equal(view(S, 'B').me.sigils[0]?.canUseNow, false, 'Once-per-round limit enforced');
      assert.equal(act(S, 'B', { type: 'useSigil', slot: 0 }, 120).ok, false);

      // Next round: check reactEntry & unstarted react block Use:, active react allows Use:, 0 Charges destroys + Finale!
      passToCombat(S, 200);
      S.turn = 'B';
      S.first = 'B';
      give(S, 'B', 'egg_bomb');
      ok(act(S, 'B', { type: 'pass' }, 300));
      ok(act(S, 'P', { type: 'pass' }, 310));
      assert.equal(S.phase, 'reactEntry');
      assert.equal(view(S, 'B').me.sigils[0]?.canUseNow, false, 'Blocked in reactEntry');
      assert.equal(act(S, 'B', { type: 'useSigil', slot: 0 }, 315).ok, false);

      ok(act(S, 'B', { type: 'react', enter: true }, 320));
      assert.equal(S.phase, 'react');
      assert.equal(S.reactStarted, false);
      assert.equal(view(S, 'B').me.sigils[0]?.canUseNow, false, 'Blocked in unstarted React');

      // Play a trick so React officially starts -> now Use: becomes legal!
      const uBomb = S.players.B.hand.find((c) => c.key === 'egg_bomb')!.uid;
      ok(act(S, 'B', { type: 'play', uid: uBomb, target: 'b:P' }, 330));
      S.turn = 'B';
      assert.equal(S.reactStarted, true);
      assert.equal(view(S, 'B').me.sigils[0]?.canUseNow, true, 'Allowed in active React');
      const hpBeforeLastUse = S.players.P.hp;
      ok(act(S, 'B', { type: 'useSigil', slot: 0 }, 340));
      // 1 from Use + 3 from Finale = 4 damage, Sigil destroyed!
      assert.equal(S.players.P.hp, hpBeforeLastUse - 4, 'Final Charge spent -> destroyed + Finale triggered');
      assert.equal(S.players.B.sigils[0], null);

      // Counter separation: Countdown vs Charge vs Quest, and Gardener Pig ('both')
      const S2 = mk({ round: 6 });
      S2.players.B.sigils[0] = { uid: ++S2.uidc, key: 't_cd_sigil', sigilType: 'countdown', cd: 2, progress: 0 };
      S2.players.B.sigils[1] = { uid: ++S2.uidc, key: 't_charge_sigil', sigilType: 'charge', cd: 2, progress: 0 };
      S2.players.B.sigils[2] = { uid: ++S2.uidc, key: 'egg_of_wonders', sigilType: 'quest', cd: '∞', progress: 0 };

      // Countdown-only modifier ONLY matches slot 0 (Countdown), auto-selecting it -> goes straight to d:+1 / d:-1
      const uCdMod = give(S2, 'B', 't_mod_cd_only');
      ok(act(S2, 'B', { type: 'play', uid: uCdMod }, 400));
      assert.deepEqual(S2.pending!.options.map((o) => o.key), ['d:+1', 'd:-1']);
      ok(act(S2, 'B', { type: 'choose', key: 'd:+1' }, 402));
      assert.equal(S2.players.B.sigils[0]!.cd, 3);
      assert.equal(S2.players.B.sigils[1]!.cd, 2);

      // Charge-only modifier ONLY matches slot 1 (Charge), auto-selecting it -> goes straight to d:+1 / d:-1
      S2.turn = 'B';
      const uChMod = give(S2, 'B', 't_mod_charge_only');
      ok(act(S2, 'B', { type: 'play', uid: uChMod }, 410));
      assert.deepEqual(S2.pending!.options.map((o) => o.key), ['d:+1', 'd:-1']);
      ok(act(S2, 'B', { type: 'choose', key: 'd:+1' }, 412));
      assert.equal(S2.players.B.sigils[0]!.cd, 3);
      assert.equal(S2.players.B.sigils[1]!.cd, 3);

      // Gardener Pig ('both') sees BOTH Countdown (slot 0) and Charge (slot 1), but NOT Quest (slot 2)!
      S2.turn = 'P';
      S2.eggs.P = 6;
      const uGardener = give(S2, 'P', 'gardener_pig');
      ok(act(S2, 'P', { type: 'play', uid: uGardener, lane: 1 }, 420));
      assert.ok(S2.pending, 'Gardener Pig prompts across Countdown and Charge sigils');
      const sigOpts = S2.pending!.options.map((o) => o.key);
      assert.deepEqual(sigOpts, ['s:B:0', 's:B:1'], 'Gardener Pig targets Countdown & Charge, never Quest');
    }
  );
});

// ============================================================================
// 8. Tokenizer, Glossary & Custom Card Codec
// ============================================================================

test('Tokenizer, Glossary, and Custom Card Codec handle all new Traits & Keywords', () => {
  const desc = 'Bubble. Lifesteal. Ward 2. Ward—discard a card. Boost 3 eggs: Surge 6 eggs: Scout: Chain: Siphon 2 Hp from any target.';
  const tokens = tokenizeCardDesc(desc);
  assert.ok(tokens.some((t) => t.kind === 'trait' && t.trait === 'bubble'));
  assert.ok(tokens.some((t) => t.kind === 'trait' && t.trait === 'lifesteal'));
  assert.ok(tokens.some((t) => t.kind === 'trait' && t.trait === 'ward' && t.value === 'Ward 2'));
  assert.ok(tokens.some((t) => t.kind === 'trait' && t.trait === 'ward' && t.value === 'Ward'));
  assert.ok(tokens.some((t) => t.kind === 'play' && t.value === 'Boost'));
  assert.ok(tokens.some((t) => t.kind === 'play' && t.value === 'Surge'));
  assert.equal(
    tokens.filter((t) => t.kind === 'play' && t.value === ':').length,
    2,
    'Closing colons after Boost 3 eggs: and Surge 6 eggs: are tokenized as purple play tokens'
  );
  const emDashBoostTokens = tokenizeCardDesc('Boost—discard a card: Draw 2 cards.');
  assert.ok(emDashBoostTokens.some((t) => t.kind === 'play' && t.value === 'Boost'));
  assert.ok(emDashBoostTokens.some((t) => t.kind === 'play' && t.value === ':'));
  assert.ok(tokens.some((t) => t.kind === 'play' && t.value === 'Scout:'));
  assert.ok(tokens.some((t) => t.kind === 'play' && t.value === 'Chain:'));
  assert.ok(tokens.some((t) => t.kind === 'action' && t.value === 'Siphon'));

  const glossaryIds = getCardGlossaryItems({
    name: 'Test Card',
    side: 'B',
    type: 'unit',
    cost: 3,
    rarity: 'R',
    atk: 2,
    hp: 3,
    emoji: '🐦',
    text: desc,
    sigilType: null,
    countdown: null,
    charges: null,
    traits: ['bubble', 'lifesteal', 'ward'],
    ward: { kind: 'resource', amount: 2 },
    wardText: '2',
    token: false,
  }).map((g) => g.id);
  for (const expected of ['trait:bubble', 'trait:lifesteal', 'trait:ward', 'kw:boost', 'kw:surge', 'kw:scout', 'kw:chain', 'kw:siphon']) {
    assert.ok(glossaryIds.includes(expected), `Glossary should include ${expected} (got ${glossaryIds.join(', ')})`);
  }

  // Custom card share code round-trip with wardCost & new traits
  const encoded = encodeCustomCardCode({
    ...createBlankCustomCard('B', 'unit'),
    name: 'Ward Leech',
    traits: ['bubble', 'lifesteal', 'ward'],
    wardCost: 'discard a card',
  });
  const decoded = decodeCustomCardCode(encoded.code);
  assert.equal(decoded.ok, true);
  assert.ok(decoded.card);
  assert.deepEqual(decoded.card!.traits, ['bubble', 'lifesteal', 'ward']);
  assert.equal(decoded.card!.wardCost, 'discard a card');
});

// ============================================================================
// 9. Bot AI Integration (Charge Sigil Use: & Boost Choice)
// ============================================================================

test('Bot AI: activates ready Charge Sigil Use: with empty hand and evaluates Boost prompts smartly', () => {
  withCards(
    {
      t_bot_charge: {
        side: 'B',
        type: 'sigil',
        sigilType: 'charge',
        charges: 2,
        name: 'Bot Turret',
        cost: 2,
        text: 'Use: Deal 3 damage to Castle.',
        use: { task: { t: 'damageBase', to: 'enemy', amount: 3 } },
      },
      t_bot_good_boost: {
        side: 'B',
        type: 'unit',
        name: 'Good Boost',
        cost: 1,
        atk: 2,
        hp: 2,
        text: 'Boost 1 egg: Draw 2 cards.',
        boost: { cost: { kind: 'resource', amount: 1 }, task: { t: 'draw', n: 2 } },
      },
      t_bot_bad_boost: {
        side: 'B',
        type: 'unit',
        name: 'Bad Boost',
        cost: 1,
        atk: 2,
        hp: 2,
        text: 'Boost 5 eggs: Deal 1 damage to Castle.',
        boost: { cost: { kind: 'resource', amount: 5 }, task: { t: 'damageBase', to: 'enemy', amount: 1 } },
      },
    },
    () => {
      // Bot activates ready Charge Sigil even with 0 cards in hand!
      const S1 = mk({ round: 4 });
      S1.players.B.sigils[0] = { uid: ++S1.uidc, key: 't_bot_charge', sigilType: 'charge', cd: 2, progress: 0 };
      const botAct1 = chooseBotAction(view(S1, 'B'));
      assert.deepEqual(botAct1, { type: 'useSigil', slot: 0 });

      // Bot chooses Boost when high value (1 egg for draw 2)
      const S2 = mk({ round: 6 });
      const uGood = give(S2, 'B', 't_bot_good_boost');
      ok(act(S2, 'B', { type: 'play', uid: uGood, lane: 1 }, 100));
      assert.deepEqual(chooseBotAction(view(S2, 'B')), { type: 'choose', key: 'boost:yes' });

      // Bot declines overpriced Boost (5 eggs for 1 damage)
      const S3 = mk({ round: 6 });
      const uBad = give(S3, 'B', 't_bot_bad_boost');
      ok(act(S3, 'B', { type: 'play', uid: uBad, lane: 1 }, 200));
      assert.deepEqual(chooseBotAction(view(S3, 'B')), { type: 'choose', key: 'boost:no' });
    }
  );
});

// ============================================================================
// 10. Token Purple Triggers, Hand-Only Scout/Chain, and Chain—# cards:
// ============================================================================

test('Tokens trigger Purple keywords; Scout/Chain count only cards played from hand; Chain—# cards: works end-to-end', () => {
  withCards(
    {
      t_purple_token: {
        side: 'B',
        type: 'unit',
        token: true,
        name: 'Spark Token',
        cost: 0,
        atk: 1,
        hp: 1,
        text: 'Play: Deal 1 damage to Castle. Scout: Deal 2 damage to Castle. Chain: Deal 3 damage to Castle.',
        play: { t: 'damageBase', to: 'enemy', amount: 1 },
        scout: { t: 'damageBase', to: 'enemy', amount: 2 },
        chain: { t: 'damageBase', to: 'enemy', amount: 3 },
      },
      t_make_token_trick: {
        side: 'B',
        type: 'trick',
        name: 'Spawn Spark',
        cost: 1,
        text: 'Make a Spark Token.',
        play: { t: 'makeToken', cardKey: 't_purple_token', placement: 'choose' },
      },
      t_sigil_maker: {
        side: 'B',
        type: 'sigil',
        sigilType: 'charge',
        charges: 2,
        name: 'Spark Factory',
        cost: 1,
        text: 'Use: Make a Spark Token.',
        use: { task: { t: 'makeToken', cardKey: 't_purple_token', placement: 'choose' } },
      },
      t_chain_bird: {
        side: 'B',
        type: 'unit',
        name: 'Chain Bird',
        cost: 1,
        atk: 1,
        hp: 1,
        text: 'Scout: Deal 1 damage to Castle. Chain: Deal 3 damage to Castle.',
        scout: { t: 'damageBase', to: 'enemy', amount: 1 },
        chain: { t: 'damageBase', to: 'enemy', amount: 3 },
      },
      t_summoner_bird: {
        side: 'B',
        type: 'unit',
        name: 'Caller Bird',
        cost: 1,
        atk: 1,
        hp: 1,
        text: 'Play: Summon a bird from your discard pile.',
        play: { t: 'summonDiscard' },
      },
      t_long_chain: {
        side: 'B',
        type: 'unit',
        name: 'Combo Finisher',
        cost: 1,
        atk: 1,
        hp: 1,
        text: 'Chain—2 cards: Deal 5 damage to Castle.',
        chain: { minCards: 2, task: { t: 'damageBase', to: 'enemy', amount: 5 } },
      },
      t_cheap_ping: {
        side: 'B',
        type: 'unit',
        name: 'Cheap Bird',
        cost: 1,
        atk: 1,
        hp: 1,
        text: '',
      },
    },
    () => {
      // (a) Token made via Charge Sigil (0 cards played from hand) triggers Play (1) + Scout (2) = 3, NOT Chain,
      // and does NOT increment playedFromHandThisRound!
      const S1 = mk({ round: 5 });
      S1.players.B.sigils[0] = { uid: ++S1.uidc, key: 't_sigil_maker', sigilType: 'charge', cd: 2, progress: 0 };
      ok(act(S1, 'B', { type: 'useSigil', slot: 0 }, 100));
      ok(act(S1, 'B', { type: 'choose', key: 'l:1' }, 110));
      assert.equal(S1.players.P.hp, 17, 'Token triggered Play (1) + Scout (2) = 3 damage');
      assert.equal(S1.playedFromHandThisRound?.B ?? 0, 0, 'Making a token did not count as playing from hand');

      // Direct Summon with 0 hand plays also triggers Scout (1), NOT Chain, and leaves playedFromHandThisRound === 0
      summonUnit(S1, 'B', 2, 't_chain_bird');
      assert.equal(S1.players.P.hp, 16, 'Summoned unit with 0 hand plays triggered Scout (1), not Chain');
      assert.equal(S1.playedFromHandThisRound?.B ?? 0, 0, 'Summon alone did not enable Chain');

      // Now play first card from hand (t_chain_bird): still sees 0 prior hand plays -> Scout (1), NOT Chain!
      const uFirstHand = give(S1, 'B', 't_chain_bird');
      ok(act(S1, 'B', { type: 'play', uid: uFirstHand, lane: 3 }, 120));
      assert.equal(S1.players.P.hp, 15, 'First card from hand still triggered Scout despite earlier token & Summon');
      assert.equal(S1.playedFromHandThisRound?.B, 1);

      // (b) Playing a card from hand that makes a token DOES enable Chain on that token!
      const S2 = mk({ round: 5 });
      const uSpawnTrick = give(S2, 'B', 't_make_token_trick');
      ok(act(S2, 'B', { type: 'play', uid: uSpawnTrick }, 200));
      ok(act(S2, 'B', { type: 'choose', key: 'l:1' }, 210));
      assert.equal(S2.players.P.hp, 16, 'Token made by a card played from hand triggered Play (1) + Chain (3) = 4');
      assert.equal(S2.playedFromHandThisRound?.B, 1, 'Only the Trick from hand counted toward hand plays');

      // (c) Playing a card from hand that Summons a Chain unit DOES enable Chain on the summoned unit,
      // yet does NOT count the summoned unit toward Chain—2 cards:!
      const S3 = mk({ round: 6 });
      const discUid = ++S3.uidc;
      S3.players.B.discard.push({ uid: discUid, key: 't_chain_bird' });
      const uCaller = give(S3, 'B', 't_summoner_bird');
      ok(act(S3, 'B', { type: 'play', uid: uCaller, lane: 1 }, 300));
      if (S3.pending?.options.some((o) => o.kind === 'card')) {
        ok(act(S3, 'B', { type: 'choose', key: S3.pending.options[0].key }, 305));
      }
      if (S3.pending) ok(act(S3, 'B', { type: 'choose', key: 'l:2' }, 310));
      assert.equal(S3.players.P.hp, 17, 'Summoned unit triggered Chain (3) because Caller Bird was played from hand');
      assert.equal(S3.playedFromHandThisRound?.B, 1, 'Summoned unit did NOT increment playedFromHandThisRound');

      // Playing Chain—2 cards: as the 2nd hand play (priorPlayedFromHand === 1) must NOT trigger!
      S3.turn = 'B';
      const uLongEarly = give(S3, 'B', 't_long_chain');
      ok(act(S3, 'B', { type: 'play', uid: uLongEarly, lane: 3 }, 320));
      assert.equal(S3.players.P.hp, 17, 'Chain—2 cards: did not trigger with only 1 prior hand play');
      assert.equal(S3.playedFromHandThisRound?.B, 2);

      // Playing Chain—2 cards: as the 3rd hand play (priorPlayedFromHand === 2) MUST trigger!
      S3.turn = 'B';
      const uLongReady = give(S3, 'B', 't_long_chain');
      ok(act(S3, 'B', { type: 'play', uid: uLongReady, lane: 4 }, 330));
      assert.equal(S3.players.P.hp, 12, 'Chain—2 cards: triggered for 5 damage with 2 prior hand plays');

      // (d) Tokenizer & Glossary support Chain—# cards:
      const desc = 'Chain—3 cards: Deal 5 damage to Castle.';
      const toks = tokenizeCardDesc(desc);
      assert.ok(toks.some((t) => t.kind === 'play' && t.value === 'Chain—3 cards:'));
      const gItems = getCardGlossaryItems({
        name: 'Long Chain Test',
        side: 'B',
        type: 'unit',
        cost: 1,
        rarity: 'R',
        atk: 1,
        hp: 1,
        emoji: '⛓️',
        text: desc,
        sigilType: null,
        countdown: null,
        charges: null,
        traits: [],
        token: false,
      });
      const chainGlossary = gItems.find((g) => g.id === 'kw:chain');
      assert.equal(chainGlossary?.label, 'Chain—3 cards');
      assert.ok(chainGlossary?.description.includes('at least 3 cards from your hand'));

      // (e) Bot understands Chain—2 cards: lethal when 2 prior cards were played from hand
      const S4 = mk({ round: 4 });
      S4.players.P.hp = 5;
      S4.playedFromHandThisRound = { B: 2, P: 0 };
      const uFinisher = give(S4, 'B', 't_long_chain');
      give(S4, 'B', 't_cheap_ping');
      const botPick = chooseBotAction(view(S4, 'B'));
      assert.ok(botPick);
      assert.equal(botPick.type, 'play');
      if (botPick.type === 'play') {
        assert.equal(botPick.uid, uFinisher, 'Bot picks Chain—2 cards: finisher for immediate lethal');
      }
    }
  );
});

