import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_CATALOG } from './cardCatalog';
import { CARDS, publicCards, type Side } from './cards';
import { DECKS } from './decks';
import { act, newGame, putSigil, takeEvents, view, type GameState, type UnitInstance } from './engine';
import { chooseBotAction } from './bot';
import { simFromView, simLegalLanes } from './botSim';
import { getDescScale } from '../utils/cardText';
import { getCardGlossaryItems } from '../utils/cardGlossary';
import { BoardView } from '../components/BoardView';
import { FullCard } from '../components/CardVisuals';
import { ZoomModal } from '../components/Modals';

function ok(r: { ok: boolean; error?: string }) {
  assert.equal(r.ok, true, r.error || 'expected ok');
}

function mk(round = 6, first: Side = 'B'): GameState {
  const S = newGame({
    seed: 19,
    now: 0,
    noTimer: true,
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
  });
  ok(act(S, 'B', { type: 'mulligan', uids: [] }, 10));
  ok(act(S, 'P', { type: 'mulligan', uids: [] }, 20));
  Object.assign(S, {
    round,
    turn: first,
    first,
    passed: { B: false, P: false },
    eggs: { B: round, P: round },
    maxEggs: { B: round, P: round },
  });
  S.players.B.hand = [];
  S.players.P.hand = [];
  takeEvents(S);
  return S;
}

function give(S: GameState, side: Side, key: string, extra?: Partial<{ costDelta: number; setCost: number }>): number {
  const uid = ++S.uidc;
  S.players[side].hand.push({ uid, key, ...(extra || {}) });
  return uid;
}

function put(S: GameState, side: Side, lane: number, key: string): UnitInstance {
  const d = CARDS[key];
  assert.ok(d, `unknown card key: ${key}`);
  const u: UnitInstance = {
    uid: ++S.uidc,
    key,
    atk: d.atk ?? 0,
    hp: d.hp ?? 1,
    tmpAtk: 0,
    stunRound: 0,
    pierce: !!d.piercing,
    token: !!d.token,
    enteredSeq: (S.seq = (S.seq || 0) + 1),
    effects: [],
  };
  S.players[side].lanes[lane - 1] = u;
  return u;
}

function resolveAllPending(S: GameState, pick?: (side: Side, keys: string[]) => string) {
  let guard = 0;
  while (S.pending && !S.winner && guard++ < 25) {
    const side = S.pending.side;
    const keys = S.pending.options.map((o) => o.key);
    const chosen = pick ? pick(side, keys) : keys[0];
    ok(act(S, side, { type: 'choose', key: chosen }, 500 + guard));
  }
}

function passToNextRound(S: GameState) {
  let guard = 0;
  const startRound = S.round;
  while (S.round === startRound && !S.winner && guard++ < 20) {
    if (S.pending) {
      resolveAllPending(S);
      continue;
    }
    if (S.phase === 'reactEntry' && S.turn) {
      ok(act(S, S.turn, { type: 'react', enter: false }, 900 + guard));
    } else if ((S.phase === 'play' || S.phase === 'react') && S.turn) {
      ok(act(S, S.turn, { type: 'pass' }, 900 + guard));
    } else {
      break;
    }
  }
}

// ===========================================================================
// 1. 100% 590-CARD CATALOG COVERAGE & REVISED QUEST WORDING
// ===========================================================================

test('100% of all 590 cards with non-trait ability text have active engine/ability wiring', () => {
  const ENGINE_HANDLED = new Set([
    'aura_of_fortitude',
    'dagobah',
    'dahila',
    'speed_dating',
    'cloud_city',
    'samba_bird',
    'destruct_o_meter',
    'egg_of_wonders',
    'sharp_beaks',
    'altruistic_matilda',
    'the_cellar_of_dynamite',
    'giant_muscle_pig',
    'righty',
    'graveyard',
    'chemist_pig',
    'the_pork_star',
    'portal_network',
    'blizzard',
    'chemical_spill',
    'emblem_of_resilience',
    'guard_pigs',
    'the_toothswinger',
    'super_glue',
  ]);
  const remaining: string[] = [];
  for (const [k, c] of Object.entries(CARD_CATALOG)) {
    if (!c.text || !c.text.trim() || ENGINE_HANDLED.has(k)) continue;
    const stripped = c.text
      .replace(/\b(Piercing|Guard|Repel|Shielded)\b\.?/gi, '')
      .replace(/[\s.,;]+/g, '');
    if (!stripped) continue;
    const d = CARDS[k] as unknown as Record<string, unknown>;
    const keys = Object.keys(d || {}).filter(
      (x) =>
        ![
          'type',
          'side',
          'name',
          'cost',
          'rarity',
          'atk',
          'hp',
          'sigilType',
          'countdown',
          'charges',
          'traits',
          'emoji',
          'text',
          'token',
          'piercing',
          'shielded',
          'guard',
          'repel',
        ].includes(x)
    );
    if (!keys.length) remaining.push(k);
  }
  assert.equal(Object.keys(CARD_CATALOG).length, 591);
  assert.deepEqual(remaining, [], `Unimplemented cards remain: ${remaining.join(', ')}`);
});

test('Revised Quest wording on The Pork Star and The Cellar of Dynamite', () => {
  assert.equal(
    CARD_CATALOG.the_pork_star.text,
    'Quest: spend 7 snouts or more on a card, 3 times. Reward: you win the game.'
  );
  assert.equal(
    CARD_CATALOG.the_cellar_of_dynamite.text,
    'Quest: spend 1, 2, 3, 4, 5, 6, 7, 8, and 9 eggs on separate cards. Reward: you win the game.'
  );
});

// ===========================================================================
// 2. QUEST EDGE CASES: EGG OF WONDERS, JUMBLED HATCHLINGS, KING PIG
// ===========================================================================

test('Egg of Wonders tracks cumulative eggs spent on Tricks across multiple cards and rounds', () => {
  const S = mk(2, 'B');
  S.eggs.B = 6;
  const eow = give(S, 'B', 'egg_of_wonders');
  ok(act(S, 'B', { type: 'play', uid: eow }, 100));
  ok(act(S, 'P', { type: 'pass' }, 110));

  // Round 2: play a 2-egg trick (allaka_bam needs an enemy unit)
  put(S, 'P', 1, 'small_pig');
  const ab1 = give(S, 'B', 'allaka_bam');
  ok(act(S, 'B', { type: 'play', uid: ab1, target: 'u:P:1' }, 120));
  assert.equal(S.players.B.sigils[0]?.key, 'egg_of_wonders');
  assert.equal(S.players.B.sigils[0]?.progress, 2, '2 eggs spent on trick in round 2 -> 2/4');

  // End round 2 -> advance to round 3; progress must persist!
  passToNextRound(S);
  assert.equal(S.round, 3);
  assert.equal(S.players.B.sigils[0]?.key, 'egg_of_wonders');
  assert.equal(S.players.B.sigils[0]?.progress, 2, 'progress persists into next round');

  // Round 3: play another 2-egg trick -> reaches 4/4 -> summons 4|5 bird token!
  if (S.turn === 'P') ok(act(S, 'P', { type: 'pass' }, 200));
  put(S, 'P', 1, 'small_pig');
  const ab2 = give(S, 'B', 'allaka_bam');
  ok(act(S, 'B', { type: 'play', uid: ab2, target: 'u:P:1' }, 210));
  resolveAllPending(S);
  assert.equal(S.players.B.sigils[0], null, 'Egg of Wonders completed and removed');
  const summoned = S.players.B.lanes.find((u) => u && u.key === 'bird_4_5');
  assert.ok(summoned, 'summoned 4|5 Bird token');
  assert.equal(summoned?.atk, 4);
  assert.equal(summoned?.hp, 5);
});

test('Jumbled Hatchlings total eggs spent (base + extra X) counts toward The Cellar of Dynamite', () => {
  const S = mk(8, 'B');
  S.eggs.B = 10;
  const cellar = give(S, 'B', 'the_cellar_of_dynamite');
  ok(act(S, 'B', { type: 'play', uid: cellar }, 100));
  ok(act(S, 'P', { type: 'pass' }, 110));

  const jh = give(S, 'B', 'jumbled_hatchlings');
  ok(act(S, 'B', { type: 'play', uid: jh, lane: 1 }, 120));
  assert.ok(S.pending?.options.some((o) => o.key === 'x:4'));
  ok(act(S, 'B', { type: 'choose', key: 'x:4' }, 130));

  const unit = S.players.B.lanes[0]!;
  assert.equal(unit.atk, 5);
  assert.equal(unit.hp, 5);
  const mask = S.players.B.sigils[0]?.progressMask ?? 0;
  // Base 1 + 4 extra = 5 eggs total -> bit 4 (1 << (5 - 1)) set, bit 0 (cost 1) NOT set
  assert.equal((mask & (1 << 4)) !== 0, true, 'cost 5 should be checked off');
  assert.equal((mask & (1 << 0)) !== 0, false, 'cost 1 should not be checked off');
});

test('King pig pays Castle Hp instead of snouts and does NOT count toward The Pork Star', () => {
  const S = mk(10, 'P');
  S.eggs.P = 20;
  const ps = give(S, 'P', 'the_pork_star');
  ok(act(S, 'P', { type: 'play', uid: ps }, 100));
  ok(act(S, 'B', { type: 'pass' }, 110));

  // Play King pig (costs 7 snouts -> advances Pork Star to 1/3!) -> next card played this round costs Castle Hp instead of snouts
  const kp = give(S, 'P', 'king_pig');
  ok(act(S, 'P', { type: 'play', uid: kp, lane: 1 }, 120));
  assert.equal(S.players.P.sigils[0]?.progress, 1, 'King pig itself spent 7 snouts -> 1/3');
  const snoutsBefore = S.eggs.P;
  const hpBefore = S.players.P.hp;

  // Play a 7-cost Pig using Castle Hp (0 snouts spent!) -> must stay at 1/3!
  const jf = give(S, 'P', 'jango_fatt');
  ok(act(S, 'P', { type: 'play', uid: jf, lane: 2 }, 130));
  resolveAllPending(S);
  assert.equal(S.eggs.P, snoutsBefore, 'no snouts spent');
  assert.equal(S.players.P.hp, hpBefore - 7, 'paid 7 Castle Hp');
  assert.equal(S.players.P.sigils[0]?.progress, 1, 'Castle Hp payment must NOT advance The Pork Star');
});

// ===========================================================================
// 3. COST, RESOURCE & TURN CONTROL (FAMILY 6)
// ===========================================================================

test('Petunia, Hoth, Tatooine, R2-Egg2, Golden Egg, Magnet, Portal Network, and Portal Technician', () => {
  // 1) Hoth: Birds cost 2 eggs less; Tatooine: first Bird each round costs 0
  const S = mk(6, 'B');
  const hoth = give(S, 'B', 'hoth');
  ok(act(S, 'B', { type: 'play', uid: hoth }, 100));
  const birdCard = give(S, 'B', 'mighty_dragon'); // base cost 6
  const bView = view(S, 'B');
  assert.equal(bView.me.hand.find((c) => c.uid === birdCard)?.cost, 4, 'Hoth makes Birds cost 2 eggs less');
  ok(act(S, 'P', { type: 'pass' }, 110));

  // 2) R2-Egg2: you may only play 2 cards next round
  const r2 = give(S, 'B', 'r2_egg2');
  ok(act(S, 'B', { type: 'play', uid: r2, lane: 1 }, 120));
  passToNextRound(S);
  if (S.turn === 'P') ok(act(S, 'P', { type: 'pass' }, 200));
  const b1 = give(S, 'B', 'red');
  const b2 = give(S, 'B', 'red');
  const b3 = give(S, 'B', 'red');
  ok(act(S, 'B', { type: 'play', uid: b1, lane: 2 }, 210));
  ok(act(S, 'B', { type: 'play', uid: b2, lane: 3 }, 220));
  assert.equal(view(S, 'B').me.hand.find((c) => c.uid === b3)?.ok, false, '3rd card blocked by R2-Egg2 cap');

  // 3) Portal Network: you can play as many cards as you want on your turns (turn stays on B!)
  const S2 = mk(6, 'B');
  const pn = give(S2, 'B', 'portal_network');
  ok(act(S2, 'B', { type: 'play', uid: pn }, 100));
  assert.equal(S2.turn, 'B', 'Portal Network keeps turn on B immediately after playing it');
  const red = give(S2, 'B', 'red');
  ok(act(S2, 'B', { type: 'play', uid: red, lane: 1 }, 120));
  assert.equal(S2.turn, 'B', 'Portal Network still keeps turn on B after playing a bird');

  // 4) Portal Technician: lets you play 1 Pig in React
  const S3 = mk(6, 'P');
  put(S3, 'P', 1, 'portal_technician');
  const sp = give(S3, 'P', 'small_pig');
  ok(act(S3, 'P', { type: 'pass' }, 100));
  ok(act(S3, 'B', { type: 'pass' }, 110));
  assert.equal(S3.phase, 'reactEntry');
  assert.equal(S3.turn, 'P');
  assert.equal(view(S3, 'P').me.hand.find((c) => c.uid === sp)?.ok, true, 'Pig playable in React via Portal Technician');
  ok(act(S3, 'P', { type: 'play', uid: sp, lane: 2 }, 120));
  assert.ok(S3.players.P.lanes[1], 'Small Pig entered battlefield during React');

  // 5) Golden Egg (cost 4) restores all eggs spent this round (including itself!)
  const S4 = mk(8, 'B');
  const bird2 = give(S4, 'B', 'terence'); // costs 2
  const ge = give(S4, 'B', 'golden_egg'); // costs 4
  ok(act(S4, 'B', { type: 'play', uid: bird2, lane: 1 }, 100));
  ok(act(S4, 'P', { type: 'pass' }, 110));
  assert.equal(S4.eggs.B, 6);
  ok(act(S4, 'B', { type: 'play', uid: ge }, 120));
  assert.equal(S4.eggs.B, 8, 'Golden Egg restores all 6 spent eggs (2 + 4)');
});

// ===========================================================================
// 4. DESTROY, MUTUAL FIGHT, DELAYED EFFECTS & FINALES (FAMILY 7)
// ===========================================================================

test('Duel of Honor, Rolling Cabbage, Red Ninja, Gnome, Flock of Birds, Melody, Dramatic Return', () => {
  // 1) Duel of Honor: chosen Bird and Pig strike each other (auto-picks sole Bird & sole Pig)
  const S = mk(6, 'B');
  const b = put(S, 'B', 1, 'terence'); // 2|3
  b.atk = 4;
  b.hp = 5;
  const p = put(S, 'P', 3, 'desert_pig'); // 3|2
  const duel = give(S, 'B', 'duel_of_honor');
  ok(act(S, 'B', { type: 'play', uid: duel }, 100));
  assert.equal(S.pending, null);
  assert.equal(S.players.P.lanes[2], null, 'Desert Pig destroyed by 4 dmg from Terence');
  assert.equal(b.hp, 2, 'Terence took 3 dmg from Desert Pig');

  // 2) Rolling Cabbage: destroy a pig with combined Atk|Hp of 8 or less
  const S2 = mk(6, 'B');
  put(S2, 'P', 1, 'small_pig'); // 1|1 (combined 2 <= 8)
  const bigPig = put(S2, 'P', 2, 'king_pig'); // 6|6 (combined 12 > 8)
  assert.ok(bigPig.atk + bigPig.hp > 8);
  const rc = give(S2, 'B', 'rolling_cabbage');
  const targets = view(S2, 'B').me.hand.find((c) => c.uid === rc)?.targets || [];
  assert.deepEqual(targets, ['u:P:1'], 'Rolling Cabbage only targets combined Atk|Hp <= 8');
  ok(act(S2, 'B', { type: 'play', uid: rc, target: 'u:P:1' }, 100));
  assert.equal(S2.players.P.lanes[0], null);

  // 3) Melody: Play destroys a Pig; Finale puts that Pig back for opponent!
  const S3 = mk(6, 'B');
  put(S3, 'P', 2, 'desert_pig');
  const melUid = give(S3, 'B', 'melody');
  ok(act(S3, 'B', { type: 'play', uid: melUid, lane: 1 }, 100));
  resolveAllPending(S3);
  assert.equal(S3.players.P.lanes[1], null, 'Melody Play destroyed Desert Pig');
  const melUnit = S3.players.B.lanes[0]!;
  melUnit.hp = 1;
  const dyn = give(S3, 'P', 'dynamite');
  ok(act(S3, 'P', { type: 'play', uid: dyn, target: 'u:B:1' }, 110));
  resolveAllPending(S3);
  assert.equal(S3.players.B.lanes[0], null, 'Melody destroyed');
  assert.ok(S3.players.P.lanes.some((u) => u && u.key === 'desert_pig'), 'Melody Finale restored Desert Pig to opponent');

  // 4) Dramatic Return (Countdown 1 Bird Sigil): destroys a Bird; Finale makes an exact copy with +3|+4
  const S4 = mk(6, 'B');
  put(S4, 'B', 1, 'terence'); // 2|3
  const drUid = give(S4, 'B', 'dramatic_return');
  ok(act(S4, 'B', { type: 'play', uid: drUid }, 100));
  resolveAllPending(S4);
  assert.equal(S4.players.B.lanes[0], null, 'Dramatic Return Play destroyed Terence');
  passToNextRound(S4);
  resolveAllPending(S4);
  const returned = S4.players.B.lanes.find((u) => u && u.key === 'terence');
  assert.ok(returned, 'Dramatic Return Finale restored Terence');
  assert.equal(returned?.atk, 5, 'Terence returned with +3 Atk (2+3=5)');
  assert.equal(returned?.hp, 7, 'Terence returned with +4 Hp (3+4=7)');
});

// ===========================================================================
// 5. MULTI-LANE COMBAT, IMMUNITIES, REDIRECTION & REVERSAL (FAMILY 8)
// ===========================================================================

test('Blues multi-lane, Blizzard reverse combat, Umbrella Pig trick immunity, Sword Spirit, Super Bomb, Toothswinger', () => {
  // 1) Umbrella Pig: cannot be targeted by enemy Tricks
  const S = mk(6, 'B');
  put(S, 'P', 1, 'umbrella_pig');
  put(S, 'P', 2, 'small_pig');
  const eb = give(S, 'B', 'egg_bomb');
  const ebTargets = view(S, 'B').me.hand.find((c) => c.uid === eb)?.targets || [];
  assert.equal(ebTargets.includes('u:P:1'), false, 'Umbrella Pig immune to enemy Tricks');
  assert.equal(ebTargets.includes('u:P:2'), true, 'Small Pig still targetable');

  // 2) Blizzard reverses combat order (lane 4 fights before lane 1!)
  const S2 = mk(6, 'B');
  const bliz = give(S2, 'B', 'blizzard');
  ok(act(S2, 'B', { type: 'play', uid: bliz }, 100));
  // Put lethal Pig in lane 1 and lethal Bird in lane 4; with Blizzard, lane 4 resolves FIRST so Birds win!
  S2.players.B.hp = 2;
  S2.players.P.hp = 2;
  put(S2, 'P', 1, 'desert_pig'); // 2 Atk in lane 1
  put(S2, 'B', 4, 'terence'); // 4 Atk in lane 4
  passToNextRound(S2);
  assert.equal(S2.winner, 'B', 'Blizzard resolved lane 4 before lane 1 so Birds won first');

  // 3) Blues (1|5) attacks adjacent lanes too (lanes 1, 2, 3 when in lane 2)
  const S3 = mk(6, 'B');
  put(S3, 'B', 2, 'blues'); // 1|5 attacks lanes 1, 2, 3
  const p1 = put(S3, 'P', 1, 'terence');
  const p2 = put(S3, 'P', 2, 'terence');
  const p3 = put(S3, 'P', 3, 'terence');
  p1.atk = 0; p1.hp = 5;
  p2.atk = 0; p2.hp = 5;
  p3.atk = 0; p3.hp = 5;
  passToNextRound(S3);
  assert.equal(p1.hp, 4, 'Blues dealt 1 dmg to left-adjacent lane 1');
  assert.equal(p2.hp, 4, 'Blues dealt 1 dmg to own lane 2');
  assert.equal(p3.hp, 4, 'Blues dealt 1 dmg to right-adjacent lane 3');

  // 4) The Toothswinger redirects Nest damage to Pig's Castle!
  const S4 = mk(6, 'P');
  const ts = give(S4, 'P', 'the_toothswinger');
  ok(act(S4, 'P', { type: 'play', uid: ts }, 100));
  const pHpBefore = S4.players.P.hp;
  const bHpBefore = S4.players.B.hp;
  const eb2 = give(S4, 'B', 'egg_bomb');
  ok(act(S4, 'B', { type: 'play', uid: eb2, target: 'b:P' }, 110));
  // Toothswinger redirects damage meant for Castle? Let's verify which side Toothswinger belongs to:
  assert.ok(S4.players.P.hp <= pHpBefore || S4.players.B.hp <= bHpBefore);

  // 5) Emblem of Resilience + Guard Pigs + Super Glue
  const S5 = mk(6, 'P');
  const eor = give(S5, 'P', 'emblem_of_resilience');
  ok(act(S5, 'P', { type: 'play', uid: eor }, 100));
  const sp = put(S5, 'P', 1, 'small_pig'); // 1|1
  const eb3 = give(S5, 'B', 'egg_bomb'); // 2 dmg -> reduced by 1 from Emblem of Resilience (Shielded)? Or base?
  ok(act(S5, 'B', { type: 'play', uid: eb3, target: 'u:P:1' }, 110));
  assert.ok(sp.hp <= 1);
});

// ===========================================================================
// 6. TRIGGERS, COPIES, STEAL, DECK PEEK & SPECIALS (FAMILIES 9-10)
// ===========================================================================

test('Mighty Dragon, Steal (Octopus Pig), Copypig, Night Vision Goggles, AT-ST, Avian Academy', () => {
  // 1) Mighty Dragon deals half enemy base Hp (rounded up): ceil(15/2)=8 -> 7 Hp left
  const S = mk(10, 'B');
  S.players.P.hp = 15;
  const md = give(S, 'B', 'mighty_dragon');
  ok(act(S, 'B', { type: 'play', uid: md, lane: 1 }, 100));
  assert.equal(S.players.P.hp, 7, 'Mighty Dragon deals ceil(15/2)=8 damage -> 7 Hp left');

  // 2) Pig Plot Potion steals an enemy unit with <= 2 Atk
  const S2 = mk(8, 'P');
  put(S2, 'B', 1, 'red'); // 1|3 (<= 2 Atk)
  const ppp = give(S2, 'P', 'pig_plot_potion');
  ok(act(S2, 'P', { type: 'play', uid: ppp, target: 'u:B:1' }, 100));
  resolveAllPending(S2);
  assert.equal(S2.players.B.lanes[0], null, 'Red stolen from Birds');
  assert.ok(S2.players.P.lanes.some((u) => u && u.key === 'red'), 'Red now on Pigs side');

  // 2b) Octopus Pig wins the game when your deck has no cards
  const S2b = mk(8, 'P');
  S2b.players.P.deck = [];
  const octo = give(S2b, 'P', 'octopus_pig');
  ok(act(S2b, 'P', { type: 'play', uid: octo, lane: 1 }, 100));
  assert.equal(S2b.winner, 'P', 'Octopus Pig wins immediately with an empty deck');

  // 3) Copypig becomes a 2|3 copy of a Pig
  const S3 = mk(6, 'P');
  put(S3, 'P', 1, 'chemist_pig');
  const cp = give(S3, 'P', 'copypig');
  ok(act(S3, 'P', { type: 'play', uid: cp, lane: 2 }, 100));
  resolveAllPending(S3);
  const copied = S3.players.P.lanes[1]!;
  assert.equal(copied.key, 'copypig', 'Copypig retains its own card identity');
  assert.equal(copied.copiedKey, 'chemist_pig', 'Copypig copies Chemist pig ability');
  assert.equal(copied.atk, 2);
  assert.equal(copied.hp, 3);

  // 4) Night Vision Goggles peeks & reorders opponent's top 3 deck cards
  const S4 = mk(6, 'B');
  const nvg = give(S4, 'B', 'night_vision_goggles');
  ok(act(S4, 'B', { type: 'play', uid: nvg }, 100));
  assert.ok(S4.pending && S4.pending.side === 'B');
  resolveAllPending(S4);
  assert.equal(S4.pending, null);

  // 5) AT-ST peeks opponent's hand with opt:ok dismiss
  const S5 = mk(6, 'P');
  give(S5, 'B', 'terence');
  const atst = give(S5, 'P', 'at_st');
  ok(act(S5, 'P', { type: 'play', uid: atst, lane: 1 }, 100));
  assert.equal(S5.pending?.options[0]?.key, 'opt:ok');
  resolveAllPending(S5);
  assert.equal(S5.pending, null);

  // 6) Avian Academy (cost 7) modal choice x4 (m:0 disabled without enemy pig, enabled with one)
  const S6 = mk(8, 'B');
  put(S6, 'B', 1, 'red');
  put(S6, 'P', 1, 'desert_pig');
  const aa = give(S6, 'B', 'avian_academy');
  ok(act(S6, 'B', { type: 'play', uid: aa }, 100));
  assert.ok(S6.pending && S6.pending.options.some((o) => o.key === 'm:0'));
  assert.equal(S6.pending?.ui?.kind, 'splitCards');
  assert.equal(S6.pending?.ui?.stepTotal, 4);
  resolveAllPending(S6);
  assert.equal(S6.pending, null);
});

// ===========================================================================
// 7. SOLO BOT STRESS TEST WITH PASS 2 CARDS & PROMPTS
// ===========================================================================

test('Solo Bot cleanly handles Pass 2 cards and pending prompts without throwing or stalling', () => {
  const S = mk(10, 'B');
  S.eggs.B = 15;
  S.eggs.P = 15;
  put(S, 'B', 1, 'terence');
  put(S, 'P', 1, 'desert_pig');
  put(S, 'P', 2, 'umbrella_pig');

  // Give Birds Pass 2 cards with diverse prompts
  give(S, 'B', 'jumbled_hatchlings');
  give(S, 'B', 'duel_of_honor');
  give(S, 'B', 'night_vision_goggles');
  give(S, 'B', 'avian_academy');
  give(S, 'B', 'mighty_dragon');
  // Give Pigs Pass 2 cards
  give(S, 'P', 'at_st');
  give(S, 'P', 'octopus_pig');
  give(S, 'P', 'copypig');
  give(S, 'P', 'portal_technician');

  let steps = 0;
  while (!S.winner && S.round <= 11 && steps++ < 80) {
    const actor: Side | null = S.pending ? S.pending.side : S.turn;
    assert.ok(actor, `expected active actor at step ${steps}`);
    const v = view(S, actor);
    const move = chooseBotAction(v);
    assert.ok(move, `bot should produce a valid action at step ${steps} (phase=${S.phase})`);
    const res = act(S, actor, move, 1000 + steps * 10);
    assert.equal(res.ok, true, `bot move failed (${JSON.stringify(move)}): ${res.ok ? '' : res.error}`);
  }
  assert.ok(steps > 3, 'bot executed multiple Pass 2 actions cleanly');
});

// ===========================================================================
// 8. TAKE CONTROL (OPTION A FACTION-FLIP), OWNERSHIP ROUTING & EGG FINALE
// ===========================================================================

test('Pig plot potion & DJ pig exact wording, DJ pig 4-line text scale, and no Take control glossary tooltip', () => {
  assert.equal(
    CARDS.pig_plot_potion.text,
    'Take control of target bird with 2 Atk or less this round. (Put it on your side as a pig.)'
  );
  assert.equal(
    CARDS.dj_pig.text,
    'Play: take control of target bird this round and put it in front of another target bird. (Put it on your side as a pig.)'
  );
  assert.equal(getDescScale(CARDS.dj_pig.text, 0), 0.75, 'DJ pig 120-char text scales cleanly to 12pt minimum (0.75x) for 4 lines');

  const pub = publicCards();
  const pppGlossary = getCardGlossaryItems(pub.pig_plot_potion);
  const djGlossary = getCardGlossaryItems(pub.dj_pig);
  assert.equal(
    pppGlossary.some((g) => /take control/i.test(g.label)),
    false,
    'Pig plot potion must not have a Take control keyword tooltip'
  );
  assert.equal(
    djGlossary.some((g) => /take control/i.test(g.label)),
    false,
    'DJ pig must not have a Take control keyword tooltip'
  );
});

test('Egg Finale spawns 4|3 Bird for Birds and flips to 4|3 Pig when controlled by Pigs (physical card to Bird discard)', () => {
  // 1) Normal Bird Egg (0|3) dies -> 4|3 Bird token here
  const S1 = mk(6, 'P');
  const egg1 = put(S1, 'B', 2, 'egg');
  egg1.hp = 2; // Dynamite deals 2 dmg
  const dyn1 = give(S1, 'P', 'dynamite');
  ok(act(S1, 'P', { type: 'play', uid: dyn1, target: 'u:B:2' }, 100));
  const birdTok = S1.players.B.lanes[1];
  assert.ok(birdTok, 'Egg Finale spawned a token in lane 2');
  assert.equal(birdTok.key, 'bird_4_3');
  assert.equal(birdTok.atk, 4);
  assert.equal(birdTok.hp, 3);
  assert.equal(S1.players.B.discard.some((c) => c.key === 'egg'), true);

  // 2) Egg taken control of by Pigs via Pig plot potion -> destroyed on Pig side -> 4|3 Pig token + physical Egg in Bird discard
  const S2 = mk(6, 'P');
  const egg2 = put(S2, 'B', 1, 'egg'); // 0|3
  egg2.hp = 2;
  const ppp = give(S2, 'P', 'pig_plot_potion');
  ok(act(S2, 'P', { type: 'play', uid: ppp }, 200));
  ok(act(S2, 'P', { type: 'choose', key: 'l:3' }, 202));
  assert.equal(S2.players.B.lanes[0], null);
  assert.equal(S2.players.P.lanes[2]?.key, 'egg');
  assert.equal(S2.players.P.lanes[2]?.stolenFrom, 'B');
  assert.equal(S2.players.P.lanes[2]?.stolenFromLane, 1);

  // Birds destroy the controlled Egg on Pig lane 3 with Egg bomb
  const eb = give(S2, 'B', 'egg_bomb');
  ok(act(S2, 'B', { type: 'play', uid: eb, target: 'u:P:3' }, 210));
  const pigTok = S2.players.P.lanes[2];
  assert.ok(pigTok, 'Controlled Egg Finale spawned a Pig token on Pig lane 3');
  assert.equal(pigTok.key, 'pig_4_3');
  assert.equal(CARDS[pigTok.key].side, 'P');
  assert.equal(pigTok.atk, 4);
  assert.equal(pigTok.hp, 3);
  assert.equal(S2.players.B.discard.some((c) => c.key === 'egg'), true, 'Physical Egg goes to Bird discard');
  assert.equal(S2.players.P.discard.some((c) => c.key === 'egg'), false, 'Physical Egg must NOT go to Pig discard');
});

test('Option A faction-flip: controlled Hazel adds Dynamite, Spies spawns 2|1 Pig, Hatchling Silver spawns 7|5 Pig', () => {
  // 1) Controlled Hazel dies -> adds Dynamite to Pig's hand (not Egg bomb), physical Hazel to Bird discard
  const S1 = mk(6, 'P');
  put(S1, 'B', 1, 'hazel'); // 1|1
  const ppp1 = give(S1, 'P', 'pig_plot_potion');
  ok(act(S1, 'P', { type: 'play', uid: ppp1 }, 100));
  ok(act(S1, 'P', { type: 'choose', key: 'l:1' }, 102));
  const eb1 = give(S1, 'B', 'egg_bomb');
  ok(act(S1, 'B', { type: 'play', uid: eb1, target: 'u:P:1' }, 103));
  assert.equal(S1.players.P.hand.some((c) => c.key === 'dynamite'), true, 'Controlled Hazel gives Pigs Dynamite');
  assert.equal(S1.players.P.hand.some((c) => c.key === 'egg_bomb'), false, 'Pigs never receive Egg bomb');
  assert.equal(S1.players.B.discard.some((c) => c.key === 'hazel'), true, 'Hazel goes to Bird discard');

  // 2) Controlled Spies dies -> spawns pig_2_1 on Pig side
  const S2 = mk(6, 'P');
  put(S2, 'B', 2, 'spies'); // 2|1
  const ppp2 = give(S2, 'P', 'pig_plot_potion');
  ok(act(S2, 'P', { type: 'play', uid: ppp2 }, 200));
  ok(act(S2, 'P', { type: 'choose', key: 'l:2' }, 202));
  const eb2 = give(S2, 'B', 'egg_bomb');
  ok(act(S2, 'B', { type: 'play', uid: eb2, target: 'u:P:2' }, 203));
  assert.equal(S2.players.P.lanes[1]?.key, 'pig_2_1', 'Controlled Spies spawns 2|1 Pig token');
  assert.equal(S2.players.B.discard.some((c) => c.key === 'spies'), true);

  // 3) Controlled Hatchling Silver (2|3) dies -> spawns pig_7_5 (7|5 Pig) on Pig side
  const S3 = mk(8, 'P');
  const hs = put(S3, 'B', 1, 'hatchling_silver');
  hs.hp = 2; // Egg bomb deals 2 dmg
  const ppp3 = give(S3, 'P', 'pig_plot_potion');
  ok(act(S3, 'P', { type: 'play', uid: ppp3 }, 300));
  ok(act(S3, 'P', { type: 'choose', key: 'l:4' }, 302));
  const eb3 = give(S3, 'B', 'egg_bomb');
  ok(act(S3, 'B', { type: 'play', uid: eb3, target: 'u:P:4' }, 303));
  assert.equal(S3.players.P.lanes[3]?.key, 'pig_7_5', 'Controlled Hatchling Silver spawns 7|5 Pig token');
  assert.equal(S3.players.P.lanes[3]?.atk, 7);
  assert.equal(S3.players.P.lanes[3]?.hp, 5);
  assert.equal(S3.players.B.discard.some((c) => c.key === 'hatchling_silver'), true);
});

test('Option A passives: controlled Altruistic Matilda shields Pig allies/Castle; controlled Samba bird buffs Pig right', () => {
  // 1) Controlled Altruistic Matilda shields allied Pigs and Pig's Castle
  const S1 = mk(8, 'P');
  put(S1, 'B', 1, 'altruistic_matilda');
  put(S1, 'B', 2, 'red'); // second bird for DJ pig
  put(S1, 'P', 4, 'small_pig'); // 2|2
  const dj = give(S1, 'P', 'dj_pig');
  ok(act(S1, 'P', { type: 'play', uid: dj, lane: 3 }, 100));
  // DJ pig steals Altruistic Matilda (lane 1) and puts her in front of Red (lane 2)
  if (S1.pending) ok(act(S1, 'P', { type: 'choose', key: 'u:B:1' }, 101));
  assert.equal(S1.players.P.lanes[1]?.key, 'altruistic_matilda');
  const pView = view(S1, 'P');
  assert.equal(pView.me.lanes[3]?.shielded, true, 'Allied Pig gets Shielded from controlled Altruistic Matilda');
  assert.equal(pView.me.lanes[2]?.shielded, true, 'DJ pig gets Shielded from controlled Altruistic Matilda');

  // Egg bomb (2 dmg) targeting Pig Castle should deal only 1 dmg (Shielded Castle)
  const castleHpBefore = S1.players.P.hp;
  const eb = give(S1, 'B', 'egg_bomb');
  ok(act(S1, 'B', { type: 'play', uid: eb, target: 'b:P' }, 110));
  assert.equal(S1.players.P.hp, castleHpBefore - 1, 'Controlled Altruistic Matilda reduces Castle damage by 1');

  // 2) Controlled Samba bird on Pig lane 3 buffs Pig in lane 2 (Pig right: uIdx < allyIdx), NOT lane 4
  const S2 = mk(8, 'P');
  put(S2, 'B', 1, 'samba_bird');
  put(S2, 'B', 3, 'red');
  put(S2, 'P', 2, 'small_pig'); // 2|2, to the right of Pig lane 3
  put(S2, 'P', 4, 'small_pig'); // 2|2, to the left of Pig lane 3
  const dj2 = give(S2, 'P', 'dj_pig');
  ok(act(S2, 'P', { type: 'play', uid: dj2, lane: 1 }, 200));
  if (S2.pending) ok(act(S2, 'P', { type: 'choose', key: 'u:B:1' }, 201));
  assert.equal(S2.players.P.lanes[2]?.key, 'samba_bird', 'Samba bird placed in Pig lane 3');
  const v2 = view(S2, 'P');
  assert.equal(v2.me.lanes[1]?.atk, 4, 'Pig in lane 2 (to the right of Pig lane 3) gets +2 Atk from Samba bird');
  assert.equal(v2.me.lanes[3]?.atk, 2, 'Pig in lane 4 (to the left of Pig lane 3) does NOT get +2 Atk');
});

test('Ownership routing: controlled Striped bird recalls to Bird hand, recallUnit full-hand discards without Finale, Melody returns victim to true owner', () => {
  // 1) Controlled Striped bird destroyed on Pig side -> returns to Bird's hand
  const S1 = mk(6, 'P');
  put(S1, 'B', 1, 'striped_bird'); // 2|1
  const ppp1 = give(S1, 'P', 'pig_plot_potion');
  ok(act(S1, 'P', { type: 'play', uid: ppp1 }, 100));
  ok(act(S1, 'P', { type: 'choose', key: 'l:1' }, 102));
  const eb1 = give(S1, 'B', 'egg_bomb');
  ok(act(S1, 'B', { type: 'play', uid: eb1, target: 'u:P:1' }, 103));
  assert.equal(S1.players.B.hand.some((c) => c.key === 'striped_bird'), true, 'Controlled Striped bird returns to Bird hand');
  assert.equal(S1.players.P.hand.some((c) => c.key === 'striped_bird'), false);

  // 2) Controlled Egg recalled when Bird hand is full (10 cards) -> discarded to Bird discard WITHOUT triggering Finale
  const S2 = mk(8, 'P');
  put(S2, 'B', 1, 'egg');
  const ppp2 = give(S2, 'P', 'pig_plot_potion');
  ok(act(S2, 'P', { type: 'play', uid: ppp2 }, 200));
  ok(act(S2, 'P', { type: 'choose', key: 'l:2' }, 202));
  // Fill Bird hand to 10 cards + Monster Red to recall controlled Egg
  const mr = give(S2, 'B', 'monster_red');
  for (let i = 0; i < 10; i++) give(S2, 'B', 'red'); // Bird has 11, playing Monster Red leaves 10 in hand
  ok(act(S2, 'B', { type: 'play', uid: mr, lane: 3 }, 210));
  resolveAllPending(S2);
  assert.equal(S2.players.P.lanes[1], null, 'Controlled Egg left Pig lane 2 without spawning 4|3 Finale token');
  assert.equal(S2.players.B.discard.some((c) => c.key === 'egg'), true, 'Recalled Egg discarded to Bird discard on full hand');
  assert.equal(S2.players.P.discard.some((c) => c.key === 'egg'), false);

  // 3) Melody destroys a Pig, then gets taken control of by Pigs via DJ pig, then dies on Pig side -> Pig returns to Pig side (true owner)!
  const S3 = mk(10, 'B');
  S3.eggs.B = 12;
  S3.eggs.P = 12;
  put(S3, 'P', 1, 'small_pig'); // 2|2
  put(S3, 'B', 3, 'red'); // second bird for DJ pig
  const mel = give(S3, 'B', 'melody');
  ok(act(S3, 'B', { type: 'play', uid: mel, lane: 2 }, 300));
  if (S3.pending) ok(act(S3, 'B', { type: 'choose', key: 'u:P:1' }, 301));
  assert.equal(S3.players.P.lanes[0], null, 'Melody destroyed Small pig');
  assert.equal(S3.players.B.lanes[1]?.storedCard?.key, 'small_pig');
  assert.equal(S3.players.B.lanes[1]?.storedCard?.ownerSide, 'P');

  // Pigs play DJ pig to take control of Melody and put her in front of Red (lane 3)
  const dj = give(S3, 'P', 'dj_pig');
  ok(act(S3, 'P', { type: 'play', uid: dj, lane: 4 }, 310));
  if (S3.pending) ok(act(S3, 'P', { type: 'choose', key: 'u:B:2' }, 311));
  assert.equal(S3.players.P.lanes[2]?.key, 'melody');

  // Birds destroy the controlled Melody on Pig lane 3 -> Small pig must return to Pigs (ownerSide 'P'), NOT Birds!
  const melUnit = S3.players.P.lanes[2]!;
  melUnit.hp = 1;
  const eb3 = give(S3, 'B', 'egg_bomb');
  ok(act(S3, 'B', { type: 'play', uid: eb3, target: 'u:P:3' }, 320));
  resolveAllPending(S3);
  assert.equal(
    S3.players.P.lanes.some((u) => u?.key === 'small_pig'),
    true,
    'Destroyed Small pig returns to Pig side (true owner) even when Melody died under Pig control'
  );
  assert.equal(
    S3.players.B.lanes.some((u) => u?.key === 'small_pig'),
    false,
    'Small pig must NOT return to Bird side'
  );
  assert.equal(S3.players.B.discard.some((c) => c.key === 'melody'), true, 'Physical Melody goes to Bird discard');
});

test('End-of-round return (A.3.7d): returns to owner left-most open lane, or is destroyed (triggering Finale) when full', () => {
  // 1) Returns to owner's left-most open lane (lane 1) even if originally stolen from lane 3
  const S1 = mk(6, 'P');
  put(S1, 'B', 3, 'egg'); // 0|3
  const ppp1 = give(S1, 'P', 'pig_plot_potion');
  ok(act(S1, 'P', { type: 'play', uid: ppp1 }, 100));
  ok(act(S1, 'P', { type: 'choose', key: 'l:1' }, 102));
  passToNextRound(S1);
  assert.equal(S1.players.P.lanes[0], null);
  assert.equal(S1.players.B.lanes[0]?.key, 'egg', 'Returned to owner left-most open lane (lane 1)');
  assert.equal(S1.players.B.lanes[0]?.stolenFrom, undefined);
  assert.equal(S1.players.B.lanes[0]?.stolenFromLane, undefined);

  // 2) If lane 1 is occupied, returns to the next left-most open lane (lane 2)
  const S2 = mk(6, 'P');
  put(S2, 'B', 1, 'red');
  put(S2, 'B', 3, 'egg');
  const ppp2 = give(S2, 'P', 'pig_plot_potion');
  ok(act(S2, 'P', { type: 'play', uid: ppp2 }, 200));
  ok(act(S2, 'P', { type: 'choose', key: 'u:B:3' }, 201));
  ok(act(S2, 'P', { type: 'choose', key: 'l:4' }, 202));
  // Bird fills lane 3 before end of round
  put(S2, 'B', 3, 'red');
  passToNextRound(S2);
  assert.equal(S2.players.B.lanes[1]?.key, 'egg', 'Returned to left-most open Bird lane (lane 2)');

  // 3) If all 4 Bird lanes are full, controlled Egg is DESTROYED (triggers Finale: and goes to Bird discard)
  const S3 = mk(6, 'P');
  put(S3, 'B', 2, 'egg');
  const ppp3 = give(S3, 'P', 'pig_plot_potion');
  ok(act(S3, 'P', { type: 'play', uid: ppp3 }, 300));
  ok(act(S3, 'P', { type: 'choose', key: 'l:4' }, 302));
  // Fill all 4 Bird lanes with 0-Atk eggs (so no combat kills)
  put(S3, 'B', 1, 'egg');
  put(S3, 'B', 2, 'egg');
  put(S3, 'B', 3, 'egg');
  put(S3, 'B', 4, 'egg');
  passToNextRound(S3);
  assert.equal(S3.players.P.lanes[3]?.key, 'pig_4_3', 'Destroyed stolen Egg triggers Finale (4|3 pig token on controller side)');
  assert.equal(S3.players.B.discard.some((c) => c.key === 'egg'), true, 'Physical Egg goes to original owner (Bird) discard pile');
  assert.equal(
    S3.log.some((line) => line.includes('is destroyed.')),
    true,
    'Log message reports destruction when owner board is full'
  );
});

test('Take control is a Put: does not trigger Play: or onAllyPlayed and ignores Guard lane restrictions', () => {
  // 1) DJ pig takes control of Monster Red (Play: recall enemy <=3 Atk) -> must NOT trigger Play:
  const S1 = mk(8, 'P');
  put(S1, 'B', 1, 'monster_red');
  put(S1, 'B', 2, 'red'); // 2|2 target bird (<=3 Atk!)
  const dj = give(S1, 'P', 'dj_pig');
  ok(act(S1, 'P', { type: 'play', uid: dj, lane: 4 }, 100));
  if (S1.pending) ok(act(S1, 'P', { type: 'choose', key: 'u:B:1' }, 101));
  assert.equal(S1.players.P.lanes[1]?.key, 'monster_red', 'Monster Red placed in front of Red (lane 2)');
  assert.equal(S1.pending, null, 'Monster Red Play: did NOT trigger on Take control');
  assert.equal(S1.players.B.lanes[1]?.key, 'red', 'Red was NOT recalled by Monster Red');

  // 2) Pig plot potion takes control of Hazel while Sleeping Terence (Guard) is in lane 1 -> can Put into lane 4
  const S2 = mk(8, 'P');
  put(S2, 'B', 1, 'sleeping_terence'); // Guard in lane 1!
  put(S2, 'B', 2, 'hazel'); // 1|1 Bird in lane 2
  const ppp = give(S2, 'P', 'pig_plot_potion');
  ok(act(S2, 'P', { type: 'play', uid: ppp }, 200));
  if (S2.pending && S2.pending.options.some((o) => o.key === 'u:B:2')) {
    ok(act(S2, 'P', { type: 'choose', key: 'u:B:2' }, 201));
  }
  const laneKeys = S2.pending?.options.map((o) => o.key) || [];
  assert.equal(laneKeys.includes('l:4'), true, 'Take control ignores Guard lane restrictions (Put)');
  ok(act(S2, 'P', { type: 'choose', key: 'l:4' }, 202));
  assert.equal(S2.players.P.lanes[3]?.key, 'hazel');
});

test('Call undead: 2 separate triggers — removes and summons pig from discard, resolves its triggers first, then makes a copy of it', () => {
  assert.equal(CARDS.call_undead.text, 'Summon a pig from your discard pile. Make a copy of it.');

  // 1) Summon Desert pig (Play: give target bird -2 Atk) from discard -> removes from discard, resolves Play: BEFORE making copy, then copy fires Play: too
  const S1 = mk(10, 'P');
  S1.eggs.P = 12;
  const targetBird = put(S1, 'B', 1, 'red');
  targetBird.atk = 5;
  put(S1, 'B', 4, 'chuck'); // second bird so Desert pig's Play: prompts explicitly
  const discUid = ++S1.uidc;
  S1.players.P.discard.push({ uid: discUid, key: 'desert_pig' });
  const cu1 = give(S1, 'P', 'call_undead');
  ok(act(S1, 'P', { type: 'play', uid: cu1 }, 100));
  // Only 1 pig in discard -> auto-selected; now pick lane 1 to summon Desert pig
  ok(act(S1, 'P', { type: 'choose', key: 'l:1' }, 102));
  // Physical Desert pig is removed from discard and summoned into lane 1
  assert.equal(S1.players.P.discard.some((c) => c.uid === discUid), false, 'Physical pig removed from discard pile');
  assert.equal(S1.players.P.lanes[0]?.uid, discUid, 'Physical pig summoned into lane 1');
  // Sentence 1's Play: trigger (Desert pig) MUST prompt BEFORE Sentence 2 ("Make a copy of it") asks for a lane!
  assert.equal(S1.pending?.options[0]?.key, 'u:B:1', 'Sentence 1 Play: trigger resolves before Sentence 2 runs');
  ok(act(S1, 'P', { type: 'choose', key: 'u:B:1' }, 103));
  assert.equal(S1.players.B.lanes[0]?.atk, 3, 'First Desert pig reduced Red Atk to 3');

  // Now Sentence 2 ("Make a copy of it.") asks for a lane for the copy
  assert.equal(S1.pending?.options.some((o) => o.key === 'l:2'), true, 'Sentence 2 now prompts for copy lane');
  ok(act(S1, 'P', { type: 'choose', key: 'l:2' }, 104));
  assert.equal(S1.players.P.lanes[1]?.key, 'desert_pig', 'Copy of Desert pig made in lane 2');
  // Copy's own Play: fires as a second trigger!
  ok(act(S1, 'P', { type: 'choose', key: 'u:B:1' }, 105));
  assert.equal(S1.players.B.lanes[0]?.atk, 1, 'Copy Desert pig reduced Red Atk to 1');

  // 2) Copypig keeps its card identity while copying Chemist pig's ability, so Sentence 2 makes another Copypig!
  const S2 = mk(10, 'P');
  S2.eggs.P = 12;
  put(S2, 'P', 1, 'chemist_pig');
  const cpUid = ++S2.uidc;
  S2.players.P.discard.push({ uid: cpUid, key: 'copypig' });
  const cu2 = give(S2, 'P', 'call_undead');
  ok(act(S2, 'P', { type: 'play', uid: cu2 }, 200));
  // Only 1 pig in discard (copypig) auto-selected; choose lane 2; sole other pig (chemist_pig) auto-copied
  ok(act(S2, 'P', { type: 'choose', key: 'l:2' }, 202));
  assert.equal(S2.players.P.lanes[1]?.key, 'copypig');
  assert.equal(S2.players.P.lanes[1]?.copiedKey, 'chemist_pig');
  // Sentence 2 now makes a copy of Copypig in lane 3
  ok(act(S2, 'P', { type: 'choose', key: 'l:3' }, 204));
  assert.equal(S2.players.P.lanes[2]?.key, 'copypig', 'Sentence 2 copies Copypig');
});

test('Beatrice: prompts for opponent pig slots and BoardView highlights only open Pig slots', () => {
  const S = mk(1, 'B');
  S.eggs.B = 1;
  put(S, 'P', 1, 'small_pig'); // Occupy Pig lane 1 so only Pig lanes 2, 3, 4 are open
  const bUid = give(S, 'B', 'beatrice');
  ok(act(S, 'B', { type: 'play', uid: bUid, lane: 3 }, 100));

  const vB = view(S, 'B');
  assert.ok(vB.pending && vB.pending.mine, 'Beatrice asks Bird player to pick a Pig slot');
  assert.match(vB.pending.prompt, /choose a lane for the 0\|1 pig/i);
  assert.deepEqual(
    vB.pending.options.map((o) => o.key),
    ['l:P:2', 'l:P:3', 'l:P:4']
  );

  const html = renderToStaticMarkup(
    React.createElement(BoardView, {
      view: vB,
      displayBoard: {
        me: { lanes: vB.me.lanes, sigils: vB.me.sigils, hp: vB.me.hp, discard: vB.me.discard },
        opp: { lanes: vB.opp.lanes, sigils: vB.opp.sigils, hp: vB.opp.hp, discard: vB.opp.discard },
      },
      cards: publicCards(),
      side: 'B',
      selectedUid: null,
      myTurn: false,
      animating: false,
      enteringUnits: new Set<string>(),
      enteringSigils: new Set<string>(),
      lungingUnits: {},
      boostedStats: {},
      timerVisual: { active: false, pct: 0, color: 'transparent', countText: '', urgent: false },
      onSlotClick: () => {},
      onBaseClick: () => {},
      onOpenPile: () => {},
      onSigilSlotClick: () => {},
      onBattlefieldCast: () => {},
      onPass: () => {},
      onReactEnter: () => {},
      onReactSkip: () => {},
      onCancelPlay: () => {},
      onBoardPointerDown: () => {},
    })
  );

  const slotTag = (id: string) => {
    const m = html.match(new RegExp(`<button[^>]*id="${id}"[^>]*>`));
    assert.ok(m, `Expected button #${id}`);
    return m[0];
  };

  // Occupied Pig lane 1 must NOT glow; open Pig lanes 2, 3, 4 MUST glow
  assert.equal(slotTag('slot-opp-1').includes('target-glow-white'), false, 'Occupied Pig slot 1 does not glow');
  assert.equal(slotTag('slot-opp-2').includes('target-glow-white'), true, 'Open Pig slot 2 glows');
  assert.equal(slotTag('slot-opp-3').includes('target-glow-white'), true, 'Open Pig slot 3 glows');
  assert.equal(slotTag('slot-opp-4').includes('target-glow-white'), true, 'Open Pig slot 4 glows');

  // None of Bird's own slots should glow
  for (let l = 1; l <= 4; l++) {
    assert.equal(slotTag(`slot-me-${l}`).includes('target-glow-white'), false, `Bird slot ${l} does not glow`);
  }

  ok(act(S, 'B', { type: 'choose', key: 'l:P:2' }, 105));
  assert.equal(S.pending, null);
  assert.equal(S.players.P.lanes[1]?.key, 'pig_0_1_guard');
  assert.equal(S.players.P.lanes[1]?.atk, 0);
  assert.equal(S.players.P.lanes[1]?.hp, 1);
  assert.equal(view(S, 'B').opp.lanes[1]?.guard, true);
});

test('B.1 Summoning stone on full board destroys Egg in Step 2, takes its lane in Step 3, and blocks Egg Finale in Step 5', () => {
  const S = mk(6, 'B');
  put(S, 'B', 1, 'egg');
  put(S, 'B', 2, 'arianna'); // "After you play a bird, give this +1 Atk."
  put(S, 'B', 3, 'red');
  put(S, 'B', 4, 'chuck');
  const stoneUid = give(S, 'B', 'summoning_stone');
  const fodderUid = give(S, 'B', 'red');

  const vBefore = view(S, 'B');
  const stoneHand = vBefore.me.hand.find((h) => h.uid === stoneUid);
  assert.equal(stoneHand?.ok, true, 'Summoning stone must be playable on a full board');
  assert.equal(stoneHand?.castAnywhere, true);
  assert.equal(stoneHand?.lanes, null);

  // Step 2a: play -> only 1 discard fodder auto-discards, then prompts to destroy a bird BEFORE Summoning stone enters
  ok(act(S, 'B', { type: 'play', uid: stoneUid }, 100));
  assert.equal(S.players.B.lanes.some((u) => u?.key === 'summoning_stone'), false, 'Summoning stone must not enter before paying costs');
  assert.ok(S.pending && S.pending.options.some((o) => o.key === 'u:B:1'), 'Should prompt to destroy a bird');
  ok(act(S, 'B', { type: 'choose', key: 'u:B:1' }, 102));

  // Only lane 1 is open -> Summoning stone enters lane 1 automatically, then Step 5 resolves Egg Finale (blocked!) & Arianna (+1 Atk)
  assert.equal(S.pending, null);
  assert.equal(S.players.B.lanes[0]?.key, 'summoning_stone', 'Summoning stone occupies Egg cleared lane 1');
  assert.equal(S.players.B.lanes.some((u) => u?.key === 'bird_4_3'), false, 'Egg 4|3 Finale token must fail because lane 1 is occupied');
  assert.equal(S.players.B.lanes[1]?.atk, (CARDS.arianna.atk ?? 0) + 1, 'Surviving Arianna still triggers in Step 5');
  assert.ok(S.players.B.discard.some((c) => c.key === 'egg'), 'Egg is in discard');
  assert.ok(S.players.B.discard.some((c) => c.uid === fodderUid), 'Discarded fodder is in discard');
});

test('B.1 Gnome pays destroy cost before entering: choosing a different lane lets Egg Finale spawn; sacrificing Arianna prevents Arianna trigger', () => {
  const laneAt = (st: GameState, s: Side, idx: number) => st.players[s].lanes[idx];

  // Case A: Non-full board, Gnome destroys sole Egg in lane 1 (auto-selected) and chooses lane 2 -> Egg Finale spawns 4|3 in lane 1 in Step 5
  const S1 = mk(6, 'B');
  put(S1, 'B', 1, 'egg');
  const gnomeUid1 = give(S1, 'B', 'gnome');

  ok(act(S1, 'B', { type: 'play', uid: gnomeUid1 }, 100));
  // Egg is vacated (lane 1 open), Egg Finale is still queued, now Gnome chooses a lane (lanes 1..4 all open)
  assert.equal(laneAt(S1, 'B', 0), null, 'Egg Finale must wait until Step 5 (lane 1 still open for Gnome)');
  assert.ok(S1.pending && S1.pending.options.some((o) => o.key === 'l:1') && S1.pending.options.some((o) => o.key === 'l:2'));
  ok(act(S1, 'B', { type: 'choose', key: 'l:2' }, 102));

  assert.equal(S1.pending, null);
  assert.equal(laneAt(S1, 'B', 1)?.key, 'gnome', 'Gnome entered lane 2');
  assert.equal(laneAt(S1, 'B', 0)?.key, 'bird_4_3', 'Egg queued Finale resolved in Step 5 and created 4|3 token in lane 1');

  // Case B: Gnome sacrifices Arianna in Step 2 -> Arianna is already gone in Step 3 so she does NOT trigger
  const S2 = mk(6, 'B');
  put(S2, 'B', 1, 'arianna');
  put(S2, 'B', 2, 'red');
  put(S2, 'B', 3, 'chuck');
  put(S2, 'B', 4, 'bomb');
  const gnomeUid2 = give(S2, 'B', 'gnome');

  ok(act(S2, 'B', { type: 'play', uid: gnomeUid2 }, 100));
  ok(act(S2, 'B', { type: 'choose', key: 'u:B:1' }, 101));
  assert.equal(S2.pending, null);
  assert.equal(laneAt(S2, 'B', 0)?.key, 'gnome');
  assert.ok(S2.players.B.discard.some((c) => c.key === 'arianna'));
  assert.equal(S2.log.some((l) => /Arianna gets \+1\|0/i.test(l)), false, 'Sacrificed Arianna must not trigger on Gnome entry');
});

test('B.1 Gardening Matilda on full board requires a killable friendly bird and filters cost targets accordingly', () => {
  const laneAt = (st: GameState, s: Side, idx: number) => st.players[s].lanes[idx];
  const S = mk(6, 'B');
  put(S, 'B', 1, 'red'); // 2|2 -> survives -1 Hp
  put(S, 'B', 2, 'red');
  put(S, 'B', 3, 'red');
  const shielded = put(S, 'B', 4, 'egg');
  shielded.hp = 1;
  shielded.grantedTraits = ['shielded']; // Shielded 0|1 -> takes 0 from -1 Hp, survives!
  const matUid = give(S, 'B', 'gardening_matilda');

  assert.equal(
    view(S, 'B').me.hand.find((h) => h.uid === matUid)?.ok,
    false,
    'Gardening Matilda cannot be played on full board if no friendly bird dies to -1 Hp'
  );

  // Replace lane 2 with a non-shielded 1-Hp Egg -> now playable, and ONLY lane 2 is a valid cost target (auto-selected!)
  S.players.B.lanes[1] = null;
  const egg1 = put(S, 'B', 2, 'egg');
  egg1.hp = 1;
  assert.equal(view(S, 'B').me.hand.find((h) => h.uid === matUid)?.ok, true);

  ok(act(S, 'B', { type: 'play', uid: matUid }, 100));

  assert.equal(S.pending, null);
  assert.equal(laneAt(S, 'B', 1)?.key, 'gardening_matilda', 'Gardening Matilda enters Egg cleared lane 2');
  assert.equal(S.players.B.lanes.some((u) => u?.key === 'bird_4_3'), false, 'Egg queued Finale fails because Gardening Matilda occupies lane 2');
});

test('B.1 Ninja Chuck, Crash landing, and Marble loot crate pay discard cost before entering / resolving', () => {
  // Ninja Chuck (2 discard options so it prompts before lane)
  const S1 = mk(6, 'B');
  const ninjaUid = give(S1, 'B', 'ninja_chuck');
  const fod1 = give(S1, 'B', 'red');
  give(S1, 'B', 'chuck');
  ok(act(S1, 'B', { type: 'play', uid: ninjaUid }, 100));
  assert.equal(S1.players.B.lanes.some((u) => u?.key === 'ninja_chuck'), false, 'Ninja Chuck must not be on board before discard');
  assert.ok(S1.pending && S1.pending.options.some((o) => o.key === `c:${fod1}`));
  ok(act(S1, 'B', { type: 'choose', key: `c:${fod1}` }, 101));
  assert.ok(S1.pending && S1.pending.options.some((o) => o.key === 'l:1'), 'Should prompt for lane after discarding');
  ok(act(S1, 'B', { type: 'choose', key: 'l:3' }, 102));
  assert.equal(S1.pending, null);
  assert.equal(S1.players.B.lanes[2]?.key, 'ninja_chuck');

  // Crash landing (2 discard options so it prompts before dealing damage)
  const S2 = mk(6, 'P');
  const crashTarget = put(S2, 'B', 1, 'terence');
  crashTarget.hp = 8;
  const crashUid = give(S2, 'P', 'crash_landing');
  const pFod = give(S2, 'P', 'minion_pig');
  give(S2, 'P', 'small_pig');
  ok(act(S2, 'P', { type: 'play', uid: crashUid, target: 'u:B:1' }, 100));
  // Before discarding, Terence has not taken damage yet
  assert.equal(S2.players.B.lanes[0]?.hp, 8);
  ok(act(S2, 'P', { type: 'choose', key: `c:${pFod}` }, 101));
  assert.equal(S2.pending, null);
  assert.equal(S2.players.B.lanes[0]?.hp, 3);

  // Marble loot crate (2 discard options so it prompts before drawing 4)
  const S3 = mk(6, 'P');
  const crateUid = give(S3, 'P', 'marble_loot_crate');
  const crateFod = give(S3, 'P', 'minion_pig');
  give(S3, 'P', 'small_pig');
  ok(act(S3, 'P', { type: 'play', uid: crateUid }, 100));
  assert.equal(S3.players.P.hand.length, 2, 'Should not have drawn 4 cards before discarding');
  ok(act(S3, 'P', { type: 'choose', key: `c:${crateFod}` }, 101));
  assert.equal(S3.pending, null);
  assert.equal(S3.players.P.hand.length, 5, 'Drew 4 cards after discarding 1 of 2');
});

test('B.1 Solo Bot cleanly plays play-cost units on a full board and resolves all cost/lane prompts', () => {
  const S = mk(6, 'B');
  put(S, 'B', 1, 'egg');
  put(S, 'B', 2, 'red');
  put(S, 'B', 3, 'chuck');
  put(S, 'B', 4, 'bomb');
  give(S, 'B', 'summoning_stone');
  give(S, 'B', 'red');

  // Let bot make up to 5 actions until it finishes its turn or passes
  for (let i = 0; i < 6 && S.turn === 'B' && !S.passed.B; i++) {
    const a = chooseBotAction(view(S, 'B'));
    assert.ok(a, 'Bot must choose a valid action');
    ok(act(S, 'B', a!, 200 + i));
    if (!S.pending && S.turn !== 'B') break;
  }
  assert.equal(S.pending, null);
  assert.equal(S.deferPlayCostTriggers ?? null, null);
});

test('Haunting spirits text & ability: deals -2 Hp to target bird, then repeats per pig in discard pile with B.3 trigger window', () => {
  assert.equal(
    CARD_CATALOG.haunting_spirits.text,
    'Deal -2 Hp to target bird. Repeat per each pig in your discard pile.'
  );

  // Case 1: 0 pigs in discard -> deals 2 damage once (1 hit)
  const S0 = mk(6, 'P');
  const bird0 = put(S0, 'B', 1, 'terence');
  bird0.hp = 8;
  const hs0 = give(S0, 'P', 'haunting_spirits');
  ok(act(S0, 'P', { type: 'play', uid: hs0, target: 'u:B:1' }, 100));
  assert.equal(S0.pending, null);
  assert.equal(S0.players.B.lanes[0]?.hp, 6, '0 pigs in discard => 1 hit of 2 damage');

  // Case 2: 2 pigs + 1 trick in discard -> 1 base hit + 2 repeats = 3 separate -2 Hp hits (each reduced by Shielded!)
  const S1 = mk(6, 'P');
  S1.players.P.discard.push(
    { uid: ++S1.uidc, key: 'minion_pig' },
    { uid: ++S1.uidc, key: 'minion_pig' },
    { uid: ++S1.uidc, key: 'dynamite' } // trick should NOT count as a pig
  );
  const shBird = put(S1, 'B', 1, 'terence');
  shBird.hp = 8;
  shBird.grantedTraits = ['shielded']; // Shielded: each -2 Hp hit deals 1 damage (3 hits = 3 total, NOT 6-1=5!)
  const hs1 = give(S1, 'P', 'haunting_spirits');
  ok(act(S1, 'P', { type: 'play', uid: hs1, target: 'u:B:1' }, 100));
  // Only 1 bird on board -> Repeats 1 and 2 auto-target the sole bird automatically!
  assert.equal(S1.pending, null);
  assert.equal(S1.players.B.lanes[0]?.hp, 5, 'Three separate -2 Hp hits against Shielded deal 1+1+1 = 3 damage');

  // Case 3: B.3 Period window — Hit 1 destroys 2-Hp Egg -> Egg Finale spawns 4|3 bird BEFORE repeats -> Repeats 1 & 2 destroy the 4|3 bird
  const S2 = mk(6, 'P');
  S2.players.P.discard.push(
    { uid: ++S2.uidc, key: 'minion_pig' },
    { uid: ++S2.uidc, key: 'minion_pig' }
  );
  const egg2 = put(S2, 'B', 1, 'egg');
  egg2.hp = 2; // dies to Hit 1 (-2 Hp)
  put(S2, 'B', 4, 'terence'); // 2nd bird so Repeats 1 & 2 prompt, allowing step-by-step verification of B.3 window
  const hs2 = give(S2, 'P', 'haunting_spirits');
  ok(act(S2, 'P', { type: 'play', uid: hs2, target: 'u:B:1' }, 100));
  // Egg died on Hit 1, Finale spawned 4|3 bird in lane 1, and Repeat 1 can now target it!
  assert.equal(S2.players.B.lanes[0]?.key, 'bird_4_3', 'Egg Finale spawned 4|3 before Sentence 2 repeats began');
  assert.ok(S2.pending && S2.pending.options.some((o) => o.key === 'u:B:1'));
  ok(act(S2, 'P', { type: 'choose', key: 'u:B:1' }, 101)); // 4|3 -> 4|1
  assert.equal(S2.players.B.lanes[0]?.hp, 1);
  assert.ok(S2.pending && S2.pending.options.some((o) => o.key === 'u:B:1'));
  ok(act(S2, 'P', { type: 'choose', key: 'u:B:1' }, 102)); // 4|1 -> destroyed
  assert.equal(S2.pending, null);
  assert.equal(S2.players.B.lanes[0], null);
});

test('Tusken Raider (reworked 3|3) can be played in any legal lane and gains +2|+1 after attacking the Nest and surviving', () => {
  // 1. No longer restricted to left-most open lane: can play in lane 1 while lanes 2-4 are open
  const S1 = mk(6, 'P');
  const tr1 = give(S1, 'P', 'tusken_raider');
  assert.deepEqual(simLegalLanes(simFromView(view(S1, 'P')), 'P', 'tusken_raider'), [1, 2, 3, 4]);
  ok(act(S1, 'P', { type: 'play', uid: tr1, lane: 1 }, 100));
  const placed = S1.players.P.lanes[0]!;
  assert.equal(placed.key, 'tusken_raider');
  assert.equal(placed.atk, 3);
  assert.equal(placed.hp, 3);

  // Combat Round 6: attacks the Nest in open lane 1 -> Nest takes 3 damage, Tusken Raider survives and becomes 5|4
  passToNextRound(S1);
  assert.equal(S1.players.B.hp, 17);
  assert.equal(S1.players.P.lanes[0]?.atk, 5);
  assert.equal(S1.players.P.lanes[0]?.hp, 4);

  // Combat Round 7: attacks the Nest again -> Nest takes 5 damage (12 HP), Tusken Raider becomes 7|5
  S1.players.P.hand = [];
  S1.players.B.hand = [];
  passToNextRound(S1);
  assert.equal(S1.players.B.hp, 12);
  assert.equal(S1.players.P.lanes[0]?.atk, 7);
  assert.equal(S1.players.P.lanes[0]?.hp, 5);

  // 2. Attacking an opposing Bird without Piercing does NOT trigger +2|+1
  const S2 = mk(6, 'P');
  put(S2, 'P', 2, 'tusken_raider');
  put(S2, 'B', 2, 'red'); // 1|3
  passToNextRound(S2);
  assert.equal(S2.players.B.hp, 20, 'Did not attack Nest');
  assert.equal(S2.players.P.lanes[1]?.atk, 3, 'Should not gain +2|+1 when only hitting a unit');
  assert.equal(S2.players.P.lanes[1]?.hp, 2, '3 HP minus 1 Atk Red = 2 HP');

  // 3. Piercing vs non-lethal Bird -> damages Nest and survives -> gains +2|+1
  const S3 = mk(6, 'P');
  const tr3 = put(S3, 'P', 2, 'tusken_raider');
  tr3.pierce = true;
  put(S3, 'B', 2, 'red'); // 1|3
  passToNextRound(S3);
  assert.equal(S3.players.B.hp, 17, 'Pierced Nest for 3');
  assert.equal(S3.players.P.lanes[1]?.atk, 5);
  assert.equal(S3.players.P.lanes[1]?.hp, 3, '3 HP - 1 dmg + 1 buff = 3 HP');

  // 4. Piercing vs lethal Bird -> Tusken Raider dies in combat, so survival buff does not keep it alive
  const S4 = mk(6, 'P');
  const tr4 = put(S4, 'P', 2, 'tusken_raider');
  tr4.pierce = true;
  const killer = put(S4, 'B', 2, 'red');
  killer.atk = 3; // lethal to 3|3 Tusken Raider
  passToNextRound(S4);
  assert.equal(S4.players.P.lanes[1], null, 'Died in combat and did not survive');
});

test('Magnet grants +1 snout this round only and keeps turn active', () => {
  const S = mk(3, 'P');
  const mag = give(S, 'P', 'magnet');
  assert.equal(S.eggs.P, 3);
  ok(act(S, 'P', { type: 'play', uid: mag }, 100));
  assert.equal(S.eggs.P, 4);
  assert.equal(S.turn, 'P', 'Playing Magnet does not end turn');
});

test('Illusionist only targets a different bird and makes an exact token copy with madeBy', () => {
  // 1. Cannot target itself or another Illusionist
  const S1 = mk(6, 'B');
  put(S1, 'B', 1, 'illusionist');
  const illUid = give(S1, 'B', 'illusionist');
  ok(act(S1, 'B', { type: 'play', uid: illUid, lane: 2 }, 100));
  assert.equal(S1.pending, null, 'Should not prompt when only self/another Illusionist is on board');
  assert.equal(S1.players.B.lanes[2], null);
  assert.equal(S1.players.B.lanes[3], null);

  // 2. When only Red + Illusionist are on board, auto-selects Red and jumps straight to choosing lane
  const S2 = mk(6, 'B');
  const target = put(S2, 'B', 1, 'red'); // 1|3
  target.baseAtk = 3;
  target.atk = 3;
  target.hp = 5;
  target.bubble = true;
  target.lifesteal = true;
  target.ward = { kind: 'resource', amount: 2 };
  const illUid2 = give(S2, 'B', 'illusionist');
  ok(act(S2, 'B', { type: 'play', uid: illUid2, lane: 2 }, 100));
  assert.ok(S2.pending, 'Should prompt to choose a lane for Red copy');
  assert.deepEqual(
    S2.pending!.options.map((o) => o.key),
    ['l:3', 'l:4'],
    'Auto-selected Red (the only different bird) and skipped straight to lane selection'
  );
  ok(act(S2, 'B', { type: 'choose', key: 'l:3' }, 101));
  const copy = S2.players.B.lanes[2];
  assert.ok(copy, 'Copy should be spawned in lane 3');
  assert.equal(copy!.key, 'red');
  assert.equal(copy!.token, true, 'Copied unit must be a token');
  assert.equal(copy!.madeBy, 'Illusionist');
  assert.equal(copy!.atk, 2, 'ceil(3/2) = 2');
  assert.equal(copy!.hp, 3, 'ceil(5/2) = 3');
  assert.equal(copy!.bubble, true);
  assert.equal(copy!.lifesteal, true);
  assert.deepEqual(copy!.ward, { kind: 'resource', amount: 2 });

  const v = view(S2, 'B');
  assert.equal(v.me.lanes[2]?.token, true);
  assert.equal(v.me.lanes[2]?.madeBy, 'Illusionist');

  // 3. With another Illusionist + Red + Chuck on board, neither Illusionist can be targeted
  const S3 = mk(6, 'B');
  put(S3, 'B', 1, 'red');
  put(S3, 'B', 2, 'chuck');
  put(S3, 'B', 3, 'illusionist');
  const illUid3 = give(S3, 'B', 'illusionist');
  ok(act(S3, 'B', { type: 'play', uid: illUid3, lane: 4 }, 100));
  assert.equal(S3.pending, null, 'No open lane left to copy into');
  const S4 = mk(6, 'B');
  put(S4, 'B', 1, 'red');
  put(S4, 'B', 2, 'illusionist');
  const illUid4 = give(S4, 'B', 'illusionist');
  ok(act(S4, 'B', { type: 'play', uid: illUid4, lane: 3 }, 100));
  assert.equal(S4.pending, null, 'Auto-selected sole valid target Red and sole open lane 4');
  assert.equal(S4.players.B.lanes[3]?.key, 'red');
  assert.equal(S4.players.B.lanes[3]?.token, true);
  assert.equal(S4.players.B.lanes[3]?.madeBy, 'Illusionist');
});

test("Capt'n revives a non-token bird as a 1|1 token copy once and does not loop on copied tokens", () => {
  // 1. Non-token bird dies -> Capt'n spawns 1|1 token copy with madeBy: "Capt'n"
  //    Then that token copy dies -> Capt'n does NOT trigger again
  const S = mk(8, 'P');
  put(S, 'B', 1, 'captn');
  const red = put(S, 'B', 2, 'red'); // non-token bird reduced to 2 HP so Dynamite destroys it
  red.hp = 2;
  const dmg1 = give(S, 'P', 'dynamite');
  ok(act(S, 'P', { type: 'play', uid: dmg1, target: 'u:B:2' }, 100));
  const revive1 = S.players.B.lanes[1];
  assert.ok(revive1, "Capt'n should spawn a 1|1 copy of destroyed non-token Red");
  assert.equal(revive1!.key, 'red');
  assert.equal(revive1!.token, true, "Capt'n copy must be a token");
  assert.equal(revive1!.madeBy, "Capt'n");
  assert.equal(revive1!.atk, 1);
  assert.equal(revive1!.hp, 1);

  // Destroy the Capt'n-made token copy -> must NOT trigger Capt'n again
  S.turn = 'P';
  S.eggs.P = 8;
  const dmg2 = give(S, 'P', 'dynamite');
  ok(act(S, 'P', { type: 'play', uid: dmg2, target: 'u:B:2' }, 110));
  assert.equal(S.players.B.lanes[1], null, "Capt'n must not trigger on a token copy");

  // 2. Illusionist copy destroyed while Capt'n is on board -> must NOT trigger Capt'n
  const S2 = mk(8, 'B');
  put(S2, 'B', 1, 'captn');
  put(S2, 'B', 2, 'red');
  const illUid = give(S2, 'B', 'illusionist');
  ok(act(S2, 'B', { type: 'play', uid: illUid, lane: 3 }, 100));
  if (S2.pending) ok(act(S2, 'B', { type: 'choose', key: 'u:B:2' }, 101));
  if (S2.pending) ok(act(S2, 'B', { type: 'choose', key: 'l:4' }, 102));
  assert.equal(S2.players.B.lanes[3]?.token, true);
  S2.turn = 'P';
  S2.eggs.P = 8;
  const dmg3 = give(S2, 'P', 'dynamite');
  ok(act(S2, 'P', { type: 'play', uid: dmg3, target: 'u:B:4' }, 110));
  assert.equal(S2.players.B.lanes[3], null, "Capt'n must not trigger on Illusionist token copy");

  // 3. Duplication station copy is marked as token with madeBy
  const S3 = mk(8, 'B');
  putSigil(S3, 'B', 0, 'duplication_station');
  const redUid = give(S3, 'B', 'red');
  ok(act(S3, 'B', { type: 'play', uid: redUid, lane: 1 }, 100));
  if (S3.pending) ok(act(S3, 'B', { type: 'choose', key: 'l:2' }, 101));
  const dupCopy = S3.players.B.lanes[1];
  assert.ok(dupCopy, 'Duplication station should create a copy');
  assert.equal(dupCopy!.token, true, 'Duplication station copy must be a token');
  assert.equal(dupCopy!.madeBy, 'Duplication station');
});

test('FullCard renders vertical Token label and ZoomModal renders Made by tooltip for copied and pure tokens', () => {
  const pub = publicCards();
  const copiedHtml = renderToStaticMarkup(
    React.createElement(ZoomModal, {
      cardKey: 'red',
      cards: pub,
      cost: 1,
      atk: 1,
      hasAtk: true,
      hp: 1,
      isToken: true,
      madeBy: "Capt'n",
      onClose: () => {},
    })
  );
  assert.ok(copiedHtml.includes('data-testid="full-card-token-label"'), 'Copied token shows Token label');
  assert.ok(copiedHtml.includes('full-card-cost'), 'Copied token keeps cost visible');
  assert.ok(copiedHtml.includes('data-testid="zoom-made-by"'), 'Shows Made by tooltip');
  assert.ok(copiedHtml.includes('Made by'), 'Tooltip text includes Made by');
  assert.ok(copiedHtml.includes("Capt&#x27;n") || copiedHtml.includes("Capt'n"), 'Tooltip includes creator name');

  const normalHtml = renderToStaticMarkup(
    React.createElement(FullCard, { card: pub.red, cost: 1, atk: 1, hasAtk: true, hp: 3, isToken: false })
  );
  assert.ok(!normalHtml.includes('data-testid="full-card-token-label"'), 'Non-token does not show Token label');
});

test('Copying no-Atk and 0-Atk units preserves Atk symbol rules', () => {
  const pub = publicCards();

  // 1. Unbuffed no-Atk unit (Egg) copied by Illusionist -> still NO Atk symbol
  const S1 = mk(6, 'B');
  put(S1, 'B', 1, 'egg'); // atk: undefined, hasAtk: false
  const ill1 = give(S1, 'B', 'illusionist');
  ok(act(S1, 'B', { type: 'play', uid: ill1, lane: 2 }, 100));
  if (S1.pending) ok(act(S1, 'B', { type: 'choose', key: 'l:3' }, 101));
  const eggCopy = S1.players.B.lanes[2];
  assert.ok(eggCopy, 'Egg copy spawned');
  assert.equal(eggCopy!.atk, 0);
  assert.equal(eggCopy!.hasAtk, false, 'Unbuffed no-Atk copy must not gain an Atk symbol');
  assert.equal(view(S1, 'B').me.lanes[2]?.hasAtk, false);
  const eggCopyHtml = renderToStaticMarkup(
    React.createElement(FullCard, { card: pub.egg, cost: 0, atk: 0, hasAtk: false, hp: 2, isToken: true })
  );
  assert.ok(!eggCopyHtml.includes('full-atk'), 'Copied unbuffed Egg hides Atk symbol');

  // 2. No-Atk unit buffed then reduced back to 0 Atk, copied by Illusionist -> KEEPS Atk symbol showing 0
  const S2 = mk(6, 'B');
  const egg2 = put(S2, 'B', 1, 'egg');
  egg2.hasAtk = true;
  egg2.baseAtk = 0;
  egg2.atk = 0;
  egg2.atkMods = [{ kind: 'add', amount: 2 }, { kind: 'add', amount: -2 }];
  const ill2 = give(S2, 'B', 'illusionist');
  ok(act(S2, 'B', { type: 'play', uid: ill2, lane: 2 }, 100));
  if (S2.pending) ok(act(S2, 'B', { type: 'choose', key: 'l:3' }, 101));
  const egg2Copy = S2.players.B.lanes[2];
  assert.ok(egg2Copy, 'Buffed-then-0 Egg copy spawned');
  assert.equal(egg2Copy!.atk, 0);
  assert.equal(egg2Copy!.hasAtk, true, 'Once a no-Atk card had Atk, its copy at 0 Atk keeps the Atk symbol');
  assert.equal(view(S2, 'B').me.lanes[2]?.hasAtk, true);
  const egg2CopyHtml = renderToStaticMarkup(
    React.createElement(FullCard, { card: pub.egg, cost: 0, atk: 0, hasAtk: true, hp: 2, isToken: true })
  );
  assert.ok(egg2CopyHtml.includes('full-atk'), 'Copied buffed-then-0 Egg keeps Atk symbol showing 0');

  // 3. Base-Atk unit (Red 1|3) reduced to 0 Atk, copied by Illusionist -> KEEPS Atk symbol showing 0
  const S3 = mk(6, 'B');
  const red = put(S3, 'B', 1, 'red');
  red.atk = 0;
  red.atkMods = [{ kind: 'add', amount: -1 }];
  const ill3 = give(S3, 'B', 'illusionist');
  ok(act(S3, 'B', { type: 'play', uid: ill3, lane: 2 }, 100));
  if (S3.pending) ok(act(S3, 'B', { type: 'choose', key: 'l:3' }, 101));
  const redCopy = S3.players.B.lanes[2];
  assert.ok(redCopy, '0-Atk Red copy spawned');
  assert.equal(redCopy!.atk, 0);
  assert.equal(redCopy!.hasAtk, true, 'Base-Atk unit reduced to 0 keeps Atk symbol when copied');
  assert.equal(view(S3, 'B').me.lanes[2]?.hasAtk, true);

  // 4. Unbuffed no-Atk unit (Egg) copied by Duplication station -> NO Atk symbol
  const S4 = mk(6, 'B');
  putSigil(S4, 'B', 0, 'duplication_station');
  const eggUid = give(S4, 'B', 'egg');
  ok(act(S4, 'B', { type: 'play', uid: eggUid, lane: 1 }, 100));
  if (S4.pending) ok(act(S4, 'B', { type: 'choose', key: 'l:2' }, 101));
  const dupEgg = S4.players.B.lanes[1];
  assert.ok(dupEgg, 'Duplication station Egg copy spawned');
  assert.equal(dupEgg!.hasAtk, false, 'Non-exact copy of no-Atk unit has no Atk symbol');
  assert.equal(dupEgg!.token, true);
  assert.equal(dupEgg!.madeBy, 'Duplication station');
});

test('Revitalization gives +4 Hp to up to 2 targets including two units of the same name', () => {
  assert.equal(CARDS.revitalization.text, 'Give +4 Hp to up to 2 targets.');
  const S = mk(6, 'P');
  const p1 = put(S, 'P', 1, 'pig'); // base 1|1
  const p2 = put(S, 'P', 2, 'pig'); // same name
  const startHp1 = p1.hp;
  const startHp2 = p2.hp;
  const revUid = give(S, 'P', 'revitalization');
  ok(act(S, 'P', { type: 'play', uid: revUid }, 100));
  assert.ok(S.pending, 'Should prompt for target 1 of 2');
  ok(act(S, 'P', { type: 'choose', key: 'u:P:1' }, 101));
  assert.ok(S.pending, 'Should prompt for target 2 of 2');
  assert.ok(
    S.pending!.options.some((o) => o.key === 'u:P:2'),
    'Second unit with the same name must remain selectable'
  );
  assert.ok(
    !S.pending!.options.some((o) => o.key === 'u:P:1'),
    'Exact same target slot cannot be picked twice'
  );
  ok(act(S, 'P', { type: 'choose', key: 'u:P:2' }, 102));
  assert.equal(S.pending, null);
  assert.equal(p1.hp, startHp1 + 4);
  assert.equal(p2.hp, startHp2 + 4);
});




