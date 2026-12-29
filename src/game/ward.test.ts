import assert from 'node:assert/strict';
import test from 'node:test';
import { CARDS, type CardDef } from './cards';
import { DECKS } from './decks';
import {
  act,
  newGame,
  putUnit,
  takeEvents,
  view,
  type GameState,
  type Side,
} from './engine';
import { chooseBotAction } from './bot';
import { simApplyPlay, simFromView } from './botSim';

function withCards(defs: Record<string, CardDef>, fn: () => void) {
  const prev: Record<string, CardDef | undefined> = {};
  for (const [k, v] of Object.entries(defs)) {
    prev[k] = CARDS[k];
    CARDS[k] = v;
  }
  try {
    fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete CARDS[k];
      else CARDS[k] = v;
    }
  }
}

function mkGame(opts?: { round?: number; eggsB?: number; eggsP?: number; hpB?: number; hpP?: number }): GameState {
  const S = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 42, now: 0 });
  act(S, 'B', { type: 'mulligan', uids: [] }, 10);
  act(S, 'P', { type: 'mulligan', uids: [] }, 10);
  const round = opts?.round ?? 6;
  S.round = round;
  S.turn = 'B';
  S.first = 'B';
  S.passed = { B: false, P: false };
  S.eggs = { B: opts?.eggsB ?? 10, P: opts?.eggsP ?? 10 };
  S.maxEggs = { B: Math.max(round, opts?.eggsB ?? 10), P: Math.max(round, opts?.eggsP ?? 10) };
  S.players.B.hp = opts?.hpB ?? 25;
  S.players.P.hp = opts?.hpP ?? 25;
  S.players.B.hand = [];
  S.players.P.hand = [];
  takeEvents(S);
  return S;
}

function give(S: GameState, side: Side, key: string): number {
  const uid = ++S.uidc;
  S.players[side].hand.push({ uid, key });
  return uid;
}

function ok(r: { ok: boolean; err?: string }, msg?: string) {
  assert.equal(r.ok, true, msg ?? r.err ?? 'expected action ok');
}

function passToCombat(S: GameState, t = 100) {
  const first = S.turn ?? 'B';
  const second: Side = first === 'B' ? 'P' : 'B';
  ok(act(S, first, { type: 'pass' }, t));
  ok(act(S, second, { type: 'pass' }, t + 10));
  if (S.phase === 'reactEntry' && S.turn) {
    ok(act(S, S.turn, { type: 'react', enter: false }, t + 20));
  }
}

test('Ward: Trick blocked when unaffordable (Ward # and Ward—discard with 0 other cards)', () => {
  withCards(
    {
      w_ward2_pig: {
        side: 'P',
        type: 'unit',
        name: 'Ward2 Pig',
        emoji: '🐷',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'resource', amount: 2 },
        text: 'Ward 2.',
      },
      w_ward_disc_pig: {
        side: 'P',
        type: 'unit',
        name: 'WardDisc Pig',
        emoji: '🐷',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'discard', count: 1 },
        text: 'Ward—discard a card.',
      },
      w_zap: {
        side: 'B',
        type: 'trick',
        name: 'Zap',
        emoji: '⚡',
        cost: 2,
        needs: 'enemyUnit',
        text: 'Deal 3 damage to target Pig.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 3 },
      },
    },
    () => {
      // Resource Ward: cost 2 + Ward 2 = 4 required; 3 eggs must be blocked
      const S1 = mkGame({ eggsB: 3 });
      putUnit(S1, 'P', 1, 'w_ward2_pig');
      const z1 = give(S1, 'B', 'w_zap');
      const v1 = view(S1, 'B');
      assert.equal(v1.me.hand[0].ok, false);
      assert.equal(act(S1, 'B', { type: 'play', uid: z1, target: 'u:P:1' }, 100).ok, false);
      assert.equal(S1.eggs.B, 3);
      assert.equal(S1.players.B.hand.length, 1);

      // Discard Ward: 0 other cards in hand -> Trick cannot discard itself to pay its own Ward
      const S2 = mkGame({ eggsB: 5 });
      putUnit(S2, 'P', 1, 'w_ward_disc_pig');
      const z2 = give(S2, 'B', 'w_zap');
      const v2 = view(S2, 'B');
      assert.equal(v2.me.hand[0].ok, false);
      assert.equal(act(S2, 'B', { type: 'play', uid: z2, target: 'u:P:1' }, 100).ok, false);
      assert.equal(S2.eggs.B, 5);
      assert.equal(S2.players.B.hand.length, 1);
    }
  );
});

test('Ward: Trick Cancel rollback leaves zero cost paid, card in hand, and no React entry', () => {
  withCards(
    {
      w_ward_disc_pig: {
        side: 'P',
        type: 'unit',
        name: 'WardDisc Pig',
        emoji: '🐷',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'discard', count: 1 },
        text: 'Ward—discard a card.',
      },
      w_zap: {
        side: 'B',
        type: 'trick',
        name: 'Zap',
        emoji: '⚡',
        cost: 2,
        needs: 'enemyUnit',
        text: 'Deal 3 damage to target Pig.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 3 },
      },
    },
    () => {
      const S = mkGame({ eggsB: 5 });
      putUnit(S, 'P', 1, 'w_ward_disc_pig');
      const zapUid = give(S, 'B', 'w_zap');
      give(S, 'B', 'red');

      // Casting Zap on Ward—discard opens wardDiscard prompt with canCancel: true
      ok(act(S, 'B', { type: 'play', uid: zapUid, target: 'u:P:1' }, 100));
      assert.equal(S.pending?.ui?.kind, 'wardDiscard');
      assert.equal(S.pending?.ui?.canCancel, true);
      assert.equal(S.players.P.lanes[0]?.hp, 4, 'Target must not take damage before Ward discard is confirmed');

      // Cancel rolls back completely via playUndo snapshot (zero cost paid, card back in hand, no React)
      ok(act(S, 'B', { type: 'cancelPlay' }, 110));
      assert.equal(S.pending, null);
      assert.equal(S.eggs.B, 5);
      assert.equal(S.phase, 'play', 'Cancelling Ward payment must stay in play phase and not enter React');
      assert.equal(S.players.B.hand.length, 2);
      assert.equal(S.players.B.hand.some((c) => c.uid === zapUid), true);
      assert.equal(S.players.P.lanes[0]?.hp, 4);
      assert.equal(S.turn, 'B');
    }
  );
});

test('Ward: Unit/Sigil Purple on-play targeting offers Skip Ability and fizzles cleanly', () => {
  withCards(
    {
      w_ward2_pig: {
        side: 'P',
        type: 'unit',
        name: 'Ward2 Pig',
        emoji: '🐷',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'resource', amount: 2 },
        text: 'Ward 2.',
      },
      w_sniper: {
        side: 'B',
        type: 'unit',
        name: 'Sniper Bird',
        emoji: '🐦',
        cost: 2,
        atk: 2,
        hp: 2,
        text: 'Play: Deal 2 damage to target Pig.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2 },
      },
      w_sigil: {
        side: 'B',
        type: 'sigil',
        name: 'Ping Sigil',
        emoji: '✨',
        cost: 1,
        sigilType: 'countdown',
        countdown: 2,
        text: 'Play: Deal 1 damage to target Pig.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 1 },
      },
    },
    () => {
      // Unit with enough eggs to pay Ward still gets Skip Ability
      const S1 = mkGame({ eggsB: 6 });
      putUnit(S1, 'P', 1, 'w_ward2_pig');
      const uSniper = give(S1, 'B', 'w_sniper');
      ok(act(S1, 'B', { type: 'play', uid: uSniper, lane: 1 }, 100));
      assert.ok(S1.pending);
      assert.ok(
        S1.pending.options.some((o) => o.key === 'skip:ability' && o.label === 'Skip Ability'),
        'Expected Skip Ability option on Purple Play targeting with Ward unit'
      );
      ok(act(S1, 'B', { type: 'choose', key: 'skip:ability' }, 110));
      assert.equal(S1.pending, null);
      assert.equal(S1.players.B.lanes[0]?.key, 'w_sniper');
      assert.equal(S1.eggs.B, 4, 'Only base unit cost (2) paid, no Ward tax');
      assert.equal(S1.players.P.lanes[0]?.hp, 4, 'Pig took no damage when ability skipped');

      // Sigil with enough eggs to pay Ward also gets Skip Ability
      const S2 = mkGame({ eggsB: 5 });
      putUnit(S2, 'P', 1, 'w_ward2_pig');
      const uSigil = give(S2, 'B', 'w_sigil');
      ok(act(S2, 'B', { type: 'play', uid: uSigil }, 200));
      assert.ok(S2.pending?.options.some((o) => o.key === 'skip:ability'));
      ok(act(S2, 'B', { type: 'choose', key: 'skip:ability' }, 210));
      assert.equal(S2.pending, null);
      assert.equal(S2.players.B.sigils[0]?.key, 'w_sigil');
      assert.equal(S2.eggs.B, 4, 'Only Sigil cost (1) paid, no Ward tax');
      assert.equal(S2.players.P.lanes[0]?.hp, 4);
    }
  );
});

test('Ward: Sugar-rushed Bubbles Finale bypasses Ward; same-target repeat: 2 pays Ward once', () => {
  withCards(
    {
      w_ward2_pig: {
        side: 'P',
        type: 'unit',
        name: 'Ward2 Pig',
        emoji: '🐷',
        cost: 2,
        atk: 3,
        hp: 6,
        ward: { kind: 'resource', amount: 2 },
        text: 'Ward 2.',
      },
      w_double_hit: {
        side: 'B',
        type: 'trick',
        name: 'Double Bolt',
        emoji: '⚡',
        cost: 1,
        text: 'Deal 1 damage to a Pig twice.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 1, repeat: 2 },
      },
    },
    () => {
      // Sugar-rushed Bubbles (death: Finale trigger) MUST bypass Ward even at 0 eggs
      const S1 = mkGame({ eggsB: 0 });
      putUnit(S1, 'P', 1, 'w_ward2_pig');
      const bubbles = putUnit(S1, 'B', 1, 'sugar_rushed_bubbles');
      assert.ok(bubbles);
      bubbles.hp = 1; // Ensure it dies in combat against 3-atk Ward2 Pig
      passToCombat(S1, 100);
      // After Sugar-rushed Bubbles dies, its Finale asks for 2 targets (any) with 0 eggs
      if (S1.pending) {
        assert.equal(S1.eggs.B, 0, 'Still at 0 eggs when Finale prompts for target');
        assert.ok(
          S1.pending.options.some((o) => o.key === 'u:P:1' && !o.wardSpec),
          'Finale targeting must bypass Ward with no wardSpec'
        );
        ok(act(S1, 'B', { type: 'choose', key: 'u:P:1' }, 130));
        if (S1.pending) {
          assert.equal(S1.eggs.B, 0, 'Still at 0 eggs after first Finale hit');
          ok(act(S1, 'B', { type: 'choose', key: 'u:P:1' }, 140));
        }
      }
      assert.ok((S1.players.P.lanes[0]?.hp ?? 99) < 6, 'Ward2 Pig took Finale damage for free');

      // Same-target repeat: 2 Trick pays Ward 2 ONLY ONCE (2 pigs on board so engine prompts)
      const S2 = mkGame({ eggsB: 5 });
      putUnit(S2, 'P', 1, 'w_ward2_pig');
      putUnit(S2, 'P', 2, 'w_ward2_pig');
      const uDouble = give(S2, 'B', 'w_double_hit');
      ok(act(S2, 'B', { type: 'play', uid: uDouble }, 200));
      ok(act(S2, 'B', { type: 'choose', key: 'u:P:1' }, 210));
      ok(act(S2, 'B', { type: 'choose', key: 'u:P:1' }, 220));
      assert.equal(S2.eggs.B, 2, 'Cost 1 + single Ward 2 = 3 spent (2 left)');
      assert.equal(S2.players.P.lanes[0]?.hp, 4, 'Dealt 1 damage twice');
    }
  );
});

test('Ward: Chain Lightning pays cumulatively on two different Ward targets and marks unaffordable ones disabled', () => {
  withCards(
    {
      w_ward2_pig: {
        side: 'P',
        type: 'unit',
        name: 'Ward2 Pig',
        emoji: '🐷',
        cost: 2,
        atk: 2,
        hp: 6,
        ward: { kind: 'resource', amount: 2 },
        text: 'Ward 2.',
      },
    },
    () => {
      const clCost = CARDS.chain_lightning.cost ?? 0;

      // Exact eggs for base cost + TWO Ward 2 payments (clCost + 4)
      const S1 = mkGame({ eggsB: clCost + 4 });
      putUnit(S1, 'P', 1, 'w_ward2_pig');
      putUnit(S1, 'P', 2, 'w_ward2_pig');
      const cl1 = give(S1, 'B', 'chain_lightning');
      ok(act(S1, 'B', { type: 'play', uid: cl1 }, 100));
      ok(act(S1, 'B', { type: 'choose', key: 'u:P:1' }, 110));
      ok(act(S1, 'B', { type: 'choose', key: 'u:P:2' }, 120));
      assert.equal(S1.eggs.B, 0, 'Paid base cost + 2 + 2 cumulatively');
      assert.equal(S1.players.P.lanes[0]?.hp, 3, 'First target took 3 damage');
      assert.equal(S1.players.P.lanes[1]?.hp, 4, 'Second target took 2 damage');

      // Eggs for base cost + ONE Ward 2 (clCost + 2): step 2 must expose second Ward target in disabledWardTargets
      const S2 = mkGame({ eggsB: clCost + 2 });
      putUnit(S2, 'P', 1, 'w_ward2_pig');
      putUnit(S2, 'P', 2, 'w_ward2_pig');
      const cl2 = give(S2, 'B', 'chain_lightning');
      ok(act(S2, 'B', { type: 'play', uid: cl2 }, 200));
      ok(act(S2, 'B', { type: 'choose', key: 'u:P:1' }, 210));
      if (S2.pending) {
        assert.ok(
          S2.pending.ui?.disabledWardTargets?.some((d) => d.key === 'u:P:2'),
          'Unaffordable second Ward target must be listed in disabledWardTargets'
        );
        assert.equal(
          S2.pending.options.some((o) => o.key === 'u:P:2'),
          false,
          'Unaffordable second Ward target must not be selectable in options'
        );
      }
      assert.equal(S2.eggs.B, 0, 'Only first Ward payment occurred');
    }
  );
});

test('Ward: Aura of Fortitude blocks Ward—deal -# Hp; Bad hair Chuck trigger defers until after resolution', () => {
  withCards(
    {
      w_ward_dmg_pig: {
        side: 'P',
        type: 'unit',
        name: 'Spiky Pig',
        emoji: '🐷',
        cost: 2,
        atk: 2,
        hp: 5,
        ward: { kind: 'baseDmg', amount: 2 },
        text: 'Ward—deal -2 Hp to your base.',
      },
      w_zap: {
        side: 'B',
        type: 'trick',
        name: 'Zap',
        emoji: '⚡',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Deal 2 damage to target Pig.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2 },
      },
    },
    () => {
      // (a) Aura of Fortitude intercepts Ward—deal -2 Hp (0 Nest damage, 1 charge spent)
      const S1 = mkGame({ eggsB: 5, hpB: 20 });
      putUnit(S1, 'P', 1, 'w_ward_dmg_pig');
      S1.players.B.sigils[0] = { uid: ++S1.uidc, key: 'aura_of_fortitude', cd: 2, sigilType: 'charge' };
      const z1 = give(S1, 'B', 'w_zap');
      ok(act(S1, 'B', { type: 'play', uid: z1, target: 'u:P:1' }, 100));
      assert.equal(S1.players.B.hp, 20, 'Aura of Fortitude blocked Ward self-damage');
      assert.equal(S1.players.B.sigils[0]?.cd, 1, 'Aura of Fortitude spent 1 charge');
      assert.equal(S1.players.P.lanes[0]?.hp, 3, 'Zap still hit Spiky Pig for 2');

      // (b) Without Aura of Fortitude: Nest takes 2, Bad hair Chuck gains +2 Atk after resolution
      const S2 = mkGame({ eggsB: 5, hpB: 20 });
      putUnit(S2, 'P', 1, 'w_ward_dmg_pig');
      const chuck = putUnit(S2, 'B', 1, 'bad_hair_chuck');
      assert.ok(chuck);
      const startAtk = chuck.atk;
      const z2 = give(S2, 'B', 'w_zap');
      takeEvents(S2);
      ok(act(S2, 'B', { type: 'play', uid: z2, target: 'u:P:1' }, 200));
      assert.equal(S2.players.B.hp, 18, 'Nest took 2 damage from Ward cost');
      assert.equal(S2.players.B.lanes[0]?.atk, startAtk + 2, 'Bad hair Chuck triggered from Ward self-damage');
      const evs = takeEvents(S2);
      const wardEvIdx = evs.findIndex((e) => e.k === 'wardPaid');
      const hitEvIdx = evs.findIndex((e) => e.k === 'hit' && e.side === 'P' && e.lane === 1);
      assert.ok(wardEvIdx >= 0, 'Expected wardPaid event');
      assert.ok(hitEvIdx >= 0 && wardEvIdx < hitEvIdx, 'wardPaid must emit before Trick hit resolves');
      assert.equal(S2.deferPlayCostTriggers, null, 'deferPlayCostTriggers must flush and clear after action');
    }
  );
});

test('Ward: Take control flips faction tax from eggs to snouts', () => {
  withCards(
    {
      w_ward2_pig: {
        side: 'P',
        type: 'unit',
        name: 'Ward2 Pig',
        emoji: '🐷',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'resource', amount: 2 },
        text: 'Ward 2.',
      },
      w_steal: {
        side: 'B',
        type: 'trick',
        name: 'Steal',
        emoji: '🌀',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Take control of target Pig.',
        play: { t: 'stealUnit', scope: 'enemyUnit' },
      },
      w_pig_zap: {
        side: 'P',
        type: 'trick',
        name: 'Pig Zap',
        emoji: '⚡',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Deal 2 damage to target Bird.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2 },
      },
    },
    () => {
      const S = mkGame({ eggsB: 5, eggsP: 2 });
      putUnit(S, 'P', 1, 'w_ward2_pig');
      const uSteal = give(S, 'B', 'w_steal');
      ok(act(S, 'B', { type: 'play', uid: uSteal, target: 'u:P:1' }, 100));
      if (S.pending) ok(act(S, 'B', { type: 'choose', key: S.pending.options[0].key }, 110));
      assert.equal(S.eggs.B, 2, 'Birds paid 1 cost + 2 eggs Ward');
      assert.equal(S.players.B.lanes[0]?.key, 'w_ward2_pig');

      // Now Pigs must pay Ward 2 snouts to target it
      S.turn = 'P';
      const uPigZap = give(S, 'P', 'w_pig_zap');
      assert.equal(view(S, 'P').me.hand[0].ok, false, 'Pigs cannot cast with only 2 snouts (1 + 2 = 3)');
      S.eggs.P = 3;
      const vp = view(S, 'P');
      assert.equal(vp.me.hand[0].ok, true);
      assert.equal(vp.me.hand[0].targetWardCosts?.['u:B:1'], 'Ward: 2 snouts');
      ok(act(S, 'P', { type: 'play', uid: uPigZap, target: 'u:B:1' }, 150));
      assert.equal(S.eggs.P, 0);
    }
  );
});

test('Ward: botSim rejects unaffordable Ward plays and Bot AI handles wardDiscard smartly', () => {
  withCards(
    {
      w_ward2_pig: {
        side: 'P',
        type: 'unit',
        name: 'Ward2 Pig',
        emoji: '🐷',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'resource', amount: 2 },
        text: 'Ward 2.',
      },
      w_ward_disc_pig: {
        side: 'P',
        type: 'unit',
        name: 'WardDisc Pig',
        emoji: '🐷',
        cost: 2,
        atk: 2,
        hp: 4,
        ward: { kind: 'discard', count: 1 },
        text: 'Ward—discard a card.',
      },
      w_zap: {
        side: 'B',
        type: 'trick',
        name: 'Zap',
        emoji: '⚡',
        cost: 1,
        needs: 'enemyUnit',
        text: 'Deal 3 damage to target Pig.',
        play: { t: 'dealDamage', scope: 'enemyUnit', amount: 3 },
      },
    },
    () => {
      // botSim strict rejection for resource Ward (depth > 0 so it checks eggs directly)
      const S1 = mkGame({ eggsB: 2 });
      putUnit(S1, 'P', 1, 'w_ward2_pig');
      const z1 = give(S1, 'B', 'w_zap');
      const sim1 = simFromView(view(S1, 'B'));
      sim1.cardsPlayedFromHand = 1;
      const res1 = simApplyPlay(sim1, { type: 'play', uid: z1, key: 'w_zap', target: 'u:P:1' });
      assert.equal(res1, false, 'botSim must reject Ward resource play when eggs < cost + ward');

      // botSim strict rejection for discard Ward with 0 other cards
      const S2 = mkGame({ eggsB: 5 });
      putUnit(S2, 'P', 1, 'w_ward_disc_pig');
      const z2 = give(S2, 'B', 'w_zap');
      const sim2 = simFromView(view(S2, 'B'));
      sim2.cardsPlayedFromHand = 1;
      const res2 = simApplyPlay(sim2, { type: 'play', uid: z2, key: 'w_zap', target: 'u:P:1' });
      assert.equal(res2, false, 'botSim must reject Ward discard play when no other card is in hand');

      // Bot AI wardDiscard chooses the lowest-value card cleanly
      const S3 = mkGame({ eggsB: 5 });
      putUnit(S3, 'P', 1, 'w_ward_disc_pig');
      const z3 = give(S3, 'B', 'w_zap');
      const cheapUid = give(S3, 'B', 'red');
      give(S3, 'B', 'terence');
      ok(act(S3, 'B', { type: 'play', uid: z3, target: 'u:P:1' }, 100));
      assert.equal(S3.pending?.ui?.kind, 'wardDiscard');
      const choice = chooseBotAction(view(S3, 'B'));
      assert.ok(choice);
      assert.equal(choice.type, 'choose');
      if (choice.type === 'choose') {
        assert.equal(choice.key, `c:${cheapUid}`, 'Bot should discard the lower-value card for Ward');
      }
    }
  );
});
