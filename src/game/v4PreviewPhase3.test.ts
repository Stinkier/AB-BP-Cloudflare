import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, type Side } from './cards';
import { getActiveCard, getActivePublicCards } from '../data/v4PreviewOverrides';
import { DECKS } from './decks';
import { act, newGame, putSigil, takeEvents, view, type GameState, type UnitInstance } from './engine';
import { chooseBotAction } from './bot';
import { tokenizeCardDesc } from '../utils/cardText';
import { getCardGlossaryItems } from '../utils/cardGlossary';

function ok(r: { ok: boolean; error?: string }) {
  assert.equal(r.ok, true, r.error || 'expected ok');
}

function unitAtk(S: GameState, side: Side, lane: number): number {
  return view(S, side).me.lanes[lane - 1]!.atk;
}

function unitHp(S: GameState, side: Side, lane: number): number {
  return view(S, side).me.lanes[lane - 1]!.hp;
}

function mk(isV4Preview: boolean, round = 8, first: Side = 'B'): GameState {
  const S = newGame({
    seed: 42,
    now: 0,
    noTimer: true,
    deckB: DECKS.B.list,
    deckP: DECKS.P.list,
    isV4Preview,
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

function give(S: GameState, side: Side, key: string): number {
  const uid = ++S.uidc;
  S.players[side].hand.push({ uid, key });
  return uid;
}

function putDiscard(S: GameState, side: Side, key: string): number {
  const uid = ++S.uidc;
  S.players[side].discard.push({ uid, key });
  return uid;
}

function put(S: GameState, side: Side, lane: number, key: string): UnitInstance {
  const d = getActiveCard(key, Boolean(S.isV4Preview));
  assert.ok(d, `unknown card key: ${key}`);
  const u: UnitInstance = {
    uid: ++S.uidc,
    key,
    atk: d.atk ?? 0,
    hp: d.hp ?? 1,
    tmpAtk: 0,
    stunRound: 0,
    pierce: !!d.piercing,
    bubble: !!d.bubble,
    lifesteal: !!d.lifesteal,
    ward: d.ward ? { ...d.ward } : null,
    token: !!d.token,
    enteredSeq: (S.seq = (S.seq || 0) + 1),
    effects: [],
  };
  S.players[side].lanes[lane - 1] = u;
  return u;
}

function resolvePending(S: GameState, pick?: (side: Side, keys: string[], prompt: string) => string) {
  let guard = 0;
  while (S.pending && !S.winner && guard++ < 30) {
    const side = S.pending.side;
    const keys = S.pending.options.map((o) => o.key);
    const chosen = pick ? pick(side, keys, S.pending.prompt) : keys[0];
    ok(act(S, side, { type: 'choose', key: chosen }, 500 + guard));
  }
}

function passToNextRound(S: GameState) {
  let guard = 0;
  const startRound = S.round;
  while (S.round === startRound && !S.winner && guard++ < 24) {
    if (S.pending) {
      resolvePending(S);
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

// ============================================================================
// 1. WARD TRAIT (Umbrella pig, Ghost, Sword spirit, Banshee) — V4 vs V3
// ============================================================================
test('V4 Ward: Umbrella pig (1), Ghost (1), Banshee (2), Sword spirit (Castle 1) require extra cost vs V3 trick immunity', () => {
  const S4 = mk(true, 10, 'B');
  put(S4, 'P', 1, 'umbrella_pig');
  put(S4, 'P', 2, 'banshee');
  put(S4, 'P', 3, 'ghost');
  put(S4, 'P', 4, 'sword_spirit');

  // Smash soft (cost 2, deal -2 Hp to any): with 3 eggs can hit Ward 1 targets + Castle (Ward 1), NOT Banshee (Ward 2)
  S4.eggs.B = 3;
  const smashUid = give(S4, 'B', 'smash_soft');
  const vB = view(S4, 'B');
  const smashCard = vB.me.hand.find((h) => h.uid === smashUid)!;
  assert.ok(smashCard.targets?.includes('u:P:1'), 'Umbrella pig targetable with 3 eggs (2 + 1 Ward)');
  assert.ok(smashCard.targets?.includes('u:P:3'), 'Ghost targetable with 3 eggs (2 + 1 Ward)');
  assert.ok(smashCard.targets?.includes('b:P'), 'Castle with Sword spirit targetable with 3 eggs (2 + 1 Ward)');
  assert.ok(!smashCard.targets?.includes('u:P:2'), 'Banshee (Ward 2) NOT targetable with only 3 eggs');

  // Casting Smash soft on Umbrella pig deducts cost 2 + Ward 1 = 3 eggs
  ok(act(S4, 'B', { type: 'play', uid: smashUid, target: 'u:P:1' }, 100));
  assert.equal(S4.eggs.B, 0, 'paid 2 base cost + 1 Ward egg');

  // Casting Smash soft on Banshee with 4 eggs deducts 2 + 2 = 4
  S4.turn = 'B';
  S4.eggs.B = 4;
  const smash2 = give(S4, 'B', 'smash_soft');
  ok(act(S4, 'B', { type: 'play', uid: smash2, target: 'u:P:2' }, 110));
  assert.equal(S4.eggs.B, 0, 'paid 2 base cost + 2 Ward eggs for Banshee');

  // Casting Smash soft on Castle with Sword spirit on board deducts 2 + 1 = 3
  S4.turn = 'B';
  S4.eggs.B = 3;
  const smash3 = give(S4, 'B', 'smash_soft');
  ok(act(S4, 'B', { type: 'play', uid: smash3, target: 'b:P' }, 120));
  assert.equal(S4.eggs.B, 0, 'paid 2 base cost + 1 Castle Ward egg for Sword spirit');

  // Untargeted AoE (Shooting star: -3 Hp to all units) bypasses Ward completely
  S4.turn = 'B';
  const starDef = getActiveCard('shooting_star', true)!;
  S4.eggs.B = starDef.cost;
  const starUid = give(S4, 'B', 'shooting_star');
  const bansheeHpBefore = S4.players.P.lanes[1]!.hp;
  ok(act(S4, 'B', { type: 'play', uid: starUid }, 130));
  assert.equal(S4.eggs.B, 0, 'AoE paid only base cost, no Ward tax');
  const bansheeAfter = S4.players.P.lanes[1];
  assert.ok(!bansheeAfter || bansheeAfter.hp === bansheeHpBefore - 3, 'Shooting star damaged Banshee bypassing Ward 2');

  // V3: Umbrella pig, Ghost, Banshee are trick-immune and Sword spirit makes Castle trick-immune
  const S3 = mk(false, 10, 'B');
  put(S3, 'P', 1, 'umbrella_pig');
  put(S3, 'P', 2, 'banshee');
  put(S3, 'P', 3, 'ghost');
  put(S3, 'P', 4, 'sword_spirit');
  const smash3v = give(S3, 'B', 'smash_soft');
  const v3B = view(S3, 'B');
  const smash3Card = v3B.me.hand.find((h) => h.uid === smash3v)!;
  assert.ok(!smash3Card.targets?.includes('u:P:1'), 'V3 Umbrella pig is trick-immune');
  assert.ok(!smash3Card.targets?.includes('u:P:2'), 'V3 Banshee is trick-immune');
  assert.ok(!smash3Card.targets?.includes('u:P:3'), 'V3 Ghost is trick-immune');
  assert.ok(!smash3Card.targets?.includes('b:P'), 'V3 Castle with Sword spirit is trick-immune');
});

test('V4 Ward: Purple on-play ability pays Ward, disallowed if unaffordable, ownership flips resource', () => {
  const S4 = mk(true, 10, 'B');
  put(S4, 'P', 1, 'umbrella_pig'); // Ward 1
  put(S4, 'P', 2, 'minion_pig');   // No Ward

  // Bard (cost 3, Play: stun target pig) with 4 eggs CAN target Umbrella pig and pays 1 extra egg
  S4.eggs.B = 4;
  const bardUid = give(S4, 'B', 'bard');
  ok(act(S4, 'B', { type: 'play', uid: bardUid, lane: 2 }, 100));
  assert.ok(S4.pending, 'Bard prompts for target');
  assert.ok(S4.pending!.options.some((o) => o.key === 'u:P:1'), 'can pay 1 remaining egg for Ward');
  ok(act(S4, 'B', { type: 'choose', key: 'u:P:1' }, 110));
  assert.equal(S4.eggs.B, 0, 'Purple on-play paid 1 Ward egg');

  // With only 3 eggs (exact cost of Bard), Umbrella pig CANNOT be targeted (auto-targets sole non-Ward pig u:P:2)
  S4.turn = 'B';
  S4.eggs.B = 3;
  const bard2 = give(S4, 'B', 'bard');
  ok(act(S4, 'B', { type: 'play', uid: bard2, lane: 3 }, 120));
  assert.equal(S4.pending, null, 'Umbrella pig excluded when 0 eggs left; auto-stunned sole valid non-Ward pig');
  assert.equal(S4.players.P.lanes[1]!.stunRound, S4.round, 'non-Ward pig was stunned');

  // Side flip: Sword spirit on Bird side protects Nest with Ward 1 snout (Pigs must pay +1 snout)
  const Sflip = mk(true, 10, 'P');
  put(Sflip, 'B', 1, 'sword_spirit');
  const msCost = getActiveCard('missile_strike', true)!.cost; // cost 2
  Sflip.eggs.P = msCost; // only 2 snouts -> cannot pay Ward 1 for Nest
  const ms1 = give(Sflip, 'P', 'missile_strike');
  ok(act(Sflip, 'P', { type: 'play', uid: ms1 }, 200));
  assert.ok(!Sflip.pending!.options.some((o) => o.key === 'b:B'), 'Pigs cannot target Nest without +1 snout');
  resolvePending(Sflip);

  Sflip.turn = 'P';
  Sflip.eggs.P = msCost + 1; // 3 snouts -> CAN pay Ward 1 for Nest
  const ms2 = give(Sflip, 'P', 'missile_strike');
  ok(act(Sflip, 'P', { type: 'play', uid: ms2 }, 210));
  assert.ok(Sflip.pending!.options.some((o) => o.key === 'b:B'), 'Pigs CAN target Nest with +1 snout');
  ok(act(Sflip, 'P', { type: 'choose', key: 'b:B' }, 220));
  assert.equal(Sflip.eggs.P, 0, 'Pigs paid 2 base + 1 Ward snout for Nest');
});

test('V4 Ward: Multi-hit same Ward unit pays once; different Ward units pay each', () => {
  const S4 = mk(true, 10, 'P');
  const b1 = put(S4, 'B', 1, 'red');
  b1.ward = { kind: 'resource', amount: 1 };
  b1.hp = 6;
  const b2 = put(S4, 'B', 2, 'blues');
  b2.ward = { kind: 'resource', amount: 1 };
  b2.hp = 6;
  // 1 pig in Pig discard => Haunting Spirits deals 1 + 1 = 2 hits
  putDiscard(S4, 'P', 'minion_pig');
  const hsCost = getActiveCard('haunting_spirits', true)!.cost;
  S4.eggs.P = hsCost + 1; // Only enough snouts to pay Ward ONCE
  const hsUid = give(S4, 'P', 'haunting_spirits');
  ok(act(S4, 'P', { type: 'play', uid: hsUid }, 100));
  ok(act(S4, 'P', { type: 'choose', key: 'u:B:1' }, 110));
  assert.equal(S4.eggs.P, 0, 'paid Ward once for b1');
  // Hit 2: b1 is ALREADY paid this resolution so it stays legal at 0 snouts, while b2 requires its own Ward 1 and is excluded,
  // so the engine auto-resolves Hit 2 onto b1 (dealing 2 + 2 = 4 total dmg to b1 and 0 to b2)!
  assert.equal(S4.pending, null, 'sole remaining affordable target b1 auto-selected on hit 2');
  assert.equal(S4.players.B.lanes[0]!.hp, 2, 'b1 took both -2 Hp hits (6 -> 2) paying Ward only once');
  assert.equal(S4.players.B.lanes[1]!.hp, 6, 'b2 was excluded on hit 2 because Ward could not be paid');
});

// ============================================================================
// 2. BUBBLE, LIFESTEAL & CHARGE SIGILS
// ============================================================================
test('V4 Bubble (Treasure hunters, Space pig) pops before Shielded; Lifesteal (Priestess, Royal guard Epic) heals capped', () => {
  const S4 = mk(true, 10, 'P');
  const th = put(S4, 'B', 1, 'treasure_hunters');
  assert.equal(th.bubble, true, 'Treasure hunters starts with Bubble in V4');
  const tnt = give(S4, 'P', 'tnt_rocket');
  ok(act(S4, 'P', { type: 'play', uid: tnt, target: 'u:B:1' }, 100));
  assert.equal(th.bubble, false, 'Bubble popped on first damage');
  assert.equal(th.hp, getActiveCard('treasure_hunters', true)!.hp, 'took 0 damage when Bubble popped');

  const sp = put(S4, 'P', 1, 'space_pig');
  assert.equal(sp.bubble, true, 'Space pig starts with Bubble in V4');

  // Lifesteal: Priestess (4|7) & Royal guard (Epic) (3|5) heal base capped at starting Hp (20)
  const SL = mk(true, 10, 'B');
  SL.players.B.hp = 18;
  SL.players.P.hp = 16;
  put(SL, 'B', 1, 'preistess');        // 4|7 Lifesteal
  put(SL, 'P', 2, 'royal_guard_epic'); // 3|5 Lifesteal in V4
  passToNextRound(SL);
  // Lane 1: Priestess hits Castle (16 -> 12) and heals Nest 18 -> 20 (capped at starting 20).
  // Lane 2: Royal guard hits Nest (20 -> 17) and heals Castle 12 -> 15.
  assert.equal(SL.players.B.hp, 17, 'Priestess capped Nest heal at 20 before Royal guard dealt 3');
  assert.equal(SL.players.P.hp, 15, 'Royal guard healed Castle from 12 to 15');
});

test('V4 Charge Sigils: Aura of Fortitude (3 charges) & Cloud city (4 charges) vs V3 countdown/Tough', () => {
  const S4 = mk(true, 10, 'B');
  putSigil(S4, 'B', 0, 'cloud_city');
  assert.equal(S4.players.B.sigils[0]!.sigilType, 'charge');
  assert.equal(S4.players.B.sigils[0]!.cd, 4, 'Cloud city starts with 4 charges in V4');
  for (let i = 1; i <= 4; i++) {
    S4.turn = 'B';
    S4.eggs.B = 10;
    const uUid = give(S4, 'B', 'red');
    ok(act(S4, 'B', { type: 'play', uid: uUid, lane: i }, 100 + i));
    assert.equal(S4.players.B.lanes[i - 1]!.atk, (getActiveCard('red', true)!.atk ?? 0) + 1, 'Cloud city buffed played bird');
  }
  assert.equal(S4.players.B.sigils[0], null, 'Cloud city destroyed after spending all 4 charges');

  const SA = mk(true, 10, 'P');
  putSigil(SA, 'B', 0, 'aura_of_fortitude');
  assert.equal(SA.players.B.sigils[0]!.sigilType, 'charge');
  assert.equal(SA.players.B.sigils[0]!.cd, 3, 'Aura of Fortitude starts with 3 charges in V4');
  // 3 unblocked Pig attacks in combat hit Nest (1 per lane) -> consumes all 3 charges!
  put(SA, 'P', 1, 'handsome_pig');
  put(SA, 'P', 2, 'handsome_pig');
  put(SA, 'P', 3, 'handsome_pig');
  passToNextRound(SA);
  assert.equal(SA.players.B.hp, 20, 'all 3 Nest hits ignored by Aura of Fortitude');
  assert.equal(SA.players.B.sigils[0], null, 'Aura of Fortitude destroyed after 3rd charge');

  // V4 uses Charge Sigils (no countdown) on both Aura of Fortitude & Cloud city
  assert.equal(getActiveCard('cloud_city', true)!.sigilType, 'charge');
  assert.equal(getActiveCard('cloud_city', true)!.countdown, undefined);
  assert.equal(getActiveCard('aura_of_fortitude', true)!.sigilType, 'charge');
  assert.equal(getActiveCard('aura_of_fortitude', true)!.countdown, undefined);
});

// ============================================================================
// 3. TAKE CONTROL RETURN RULE & LANDFILL RALLY TIMING
// ============================================================================
test('V4 Take Control returns stolen bird to original lane -> leftmost open -> discard WITHOUT counting as destroyed', () => {
  // Case A: original lane open -> returns to original lane (lane 3)
  const SA = mk(true, 10, 'P');
  put(SA, 'B', 3, 'red'); // 1|3 (<=2 Atk for Pig plot potion)
  const ppp = give(SA, 'P', 'pig_plot_potion');
  ok(act(SA, 'P', { type: 'play', uid: ppp, target: 'u:B:3' }, 100));
  resolvePending(SA);
  passToNextRound(SA);
  assert.equal(SA.players.B.lanes[2]?.key, 'red', 'returned to original lane 3 when open');

  // Case B: original lane blocked, lane 1 open -> leftmost open lane
  const SB = mk(true, 10, 'P');
  put(SB, 'B', 3, 'red');
  const ppp2 = give(SB, 'P', 'pig_plot_potion');
  ok(act(SB, 'P', { type: 'play', uid: ppp2, target: 'u:B:3' }, 100));
  resolvePending(SB);
  put(SB, 'B', 3, 'blues'); // block original lane 3
  passToNextRound(SB);
  assert.equal(SB.players.B.lanes[0]?.key, 'red', 'fell back to leftmost open lane 1');

  // Case C: all Bird lanes full -> Bird discard pile WITHOUT counting as destroyed / WITHOUT Finale!
  const SC = mk(true, 10, 'P');
  const hz = put(SC, 'B', 1, 'hazel'); // 1|1, Finale: add Egg bomb to hand
  hz.hp = 10; // ensure Hazel survives combat so Round End overflow triggers
  const ppp3 = give(SC, 'P', 'pig_plot_potion');
  ok(act(SC, 'P', { type: 'play', uid: ppp3, target: 'u:B:1' }, 100));
  resolvePending(SC);
  put(SC, 'B', 1, 'blues');
  put(SC, 'B', 2, 'blues');
  put(SC, 'B', 3, 'blues');
  put(SC, 'B', 4, 'blues');
  takeEvents(SC);
  passToNextRound(SC);
  assert.ok(SC.players.B.discard.some((c) => c.key === 'hazel'), 'overflow stolen bird placed in Bird discard');
  assert.ok(!SC.players.B.hand.some((c) => c.key === 'egg_bomb'), 'overflow return does NOT trigger Finale for Birds');
  assert.ok(!SC.players.P.hand.some((c) => c.key === 'egg_bomb'), 'overflow return does NOT trigger Finale for Pigs');
  assert.equal(Boolean(SC.destroyedLastRound?.B), false, 'overflow return does NOT count as destroyed for Birds');
  assert.equal(Boolean(SC.destroyedLastRound?.P), false, 'overflow return does NOT count as destroyed for Pigs');
});

test('Landfill Rally triggers AFTER Start-of-Round card draw and resource reset', () => {
  const S4 = mk(true, 4, 'P');
  putSigil(S4, 'P', 0, 'landfill');
  S4.players.P.hand = [];
  const sorDrawnUid = ++S4.uidc;
  // Top of deck is at end of array: Start-of-Round draws sorDrawnUid first, THEN Landfill discards it and draws 4!
  S4.players.P.deck = [
    { uid: ++S4.uidc, key: 'minion_pig' },
    { uid: ++S4.uidc, key: 'minion_pig' },
    { uid: ++S4.uidc, key: 'minion_pig' },
    { uid: ++S4.uidc, key: 'minion_pig' },
    { uid: sorDrawnUid, key: 'handsome_pig' },
  ];
  passToNextRound(S4);
  assert.equal(S4.round, 5);
  assert.equal(S4.eggs.P, 5, 'snouts reset before Landfill Rally');
  assert.ok(S4.players.P.discard.some((c) => c.uid === sorDrawnUid), 'Start-of-Round drawn card was discarded by Landfill Rally');
  assert.equal(S4.players.P.hand.length, 4, 'Landfill drew 4 fresh cards after discarding post-draw hand');
});

// ============================================================================
// 4. ALL 26 MECHANICAL CARD REWORKS (V4 vs V3)
// ============================================================================
test('Rework #1: Scary Red draws linked card; Finale discards it if still in hand (no-op if already played)', () => {
  // Still in hand -> Finale discards it
  const S4 = mk(true, 8, 'B');
  S4.players.B.deck = [{ uid: ++S4.uidc, key: 'blues' }];
  const srUid = give(S4, 'B', 'scary_red');
  ok(act(S4, 'B', { type: 'play', uid: srUid, lane: 1 }, 100));
  assert.equal(S4.players.B.hand.length, 1);
  const drawnUid = S4.players.B.hand[0].uid;
  assert.equal(S4.players.B.lanes[0]!.linkedHandCardUid, drawnUid);
  S4.turn = 'P';
  const tnt = give(S4, 'P', 'tnt_rocket');
  ok(act(S4, 'P', { type: 'play', uid: tnt, target: 'u:B:1' }, 110));
  assert.equal(S4.players.B.hand.length, 0, 'linked card discarded on Finale');
  assert.ok(S4.players.B.discard.some((c) => c.key === 'blues'));

  // Already played -> Finale does NOT discard another card
  const S4b = mk(true, 8, 'B');
  S4b.players.B.deck = [{ uid: ++S4b.uidc, key: 'red' }];
  const keepUid = give(S4b, 'B', 'blues');
  const srUid2 = give(S4b, 'B', 'scary_red');
  ok(act(S4b, 'B', { type: 'play', uid: srUid2, lane: 1 }, 100));
  const drawn2 = S4b.players.B.hand.find((c) => c.key === 'red')!.uid;
  S4b.turn = 'B';
  ok(act(S4b, 'B', { type: 'play', uid: drawn2, lane: 2 }, 110));
  S4b.turn = 'P';
  const tnt2 = give(S4b, 'P', 'tnt_rocket');
  ok(act(S4b, 'P', { type: 'play', uid: tnt2, target: 'u:B:1' }, 120));
  assert.ok(S4b.players.B.hand.some((c) => c.uid === keepUid), 'unlinked hand card NOT discarded');
});

test('Rework #2: Minion pig locks own chosen hand card while on board and unlocks immediately when destroyed (V4 vs V3)', () => {
  const S4 = mk(true, 8, 'P');
  const pCard1 = give(S4, 'P', 'handsome_pig');
  const pCard2 = give(S4, 'P', 'missile_strike');
  const mpUid = give(S4, 'P', 'minion_pig');
  ok(act(S4, 'P', { type: 'play', uid: mpUid, lane: 1 }, 100));
  assert.ok(S4.pending && S4.pending.side === 'P', 'Pigs choose a card in their hand to lock');
  ok(act(S4, 'P', { type: 'choose', key: `c:${pCard1}` }, 110));
  assert.equal(S4.players.P.hand.length, 2, 'V4 Minion pig keeps locked card in hand');
  S4.turn = 'P';
  const vP = view(S4, 'P');
  assert.equal(vP.me.hand.find((h) => h.uid === pCard1)!.locked, true);
  assert.equal(vP.me.hand.find((h) => h.uid === pCard1)!.ok, false);
  assert.equal(vP.me.hand.find((h) => h.uid === pCard2)!.locked, undefined);

  // Destroy Minion pig with Smash soft -> pCard1 immediately unlocks!
  S4.turn = 'B';
  const sm = give(S4, 'B', 'smash_soft');
  ok(act(S4, 'B', { type: 'play', uid: sm, target: 'u:P:1' }, 120));
  S4.turn = 'P';
  const vPAfter = view(S4, 'P');
  assert.equal(vPAfter.me.hand.find((h) => h.uid === pCard1)!.locked, undefined);
  assert.equal(vPAfter.me.hand.find((h) => h.uid === pCard1)!.ok, true);

  // V3 Minion pig stores face-down (removes from hand) until Finale
  const S3 = mk(false, 8, 'P');
  const p3a = give(S3, 'P', 'handsome_pig');
  give(S3, 'P', 'missile_strike');
  const mp3 = give(S3, 'P', 'minion_pig');
  ok(act(S3, 'P', { type: 'play', uid: mp3, lane: 1 }, 100));
  ok(act(S3, 'P', { type: 'choose', key: `c:${p3a}` }, 110));
  assert.equal(S3.players.P.hand.length, 1, 'V3 Minion pig stores chosen card face-down out of hand');
});

test('Rework #3, #4, #5: Matildas medicine, Mage (2 Atk cap), Dogzilla (2-round stun)', () => {
  // #3 Matilda's medicine (V4: 0 eggs, sets Hp to base Hp without +1 Atk; V4 Chuck is 5|7)
  const SM = mk(true, 8, 'B');
  const u = put(SM, 'B', 1, 'chuck'); // 5|7 in V4
  u.hp = 2;
  const medUid = give(SM, 'B', 'matildas_medicine');
  assert.equal(getActiveCard('matildas_medicine', true)!.cost, 0);
  ok(act(SM, 'B', { type: 'play', uid: medUid, target: 'u:B:1' }, 100));
  assert.equal(u.hp, 7, 'restored Hp to base 7');
  assert.equal(unitAtk(SM, 'B', 1), 5, 'V4 Matildas medicine does NOT grant +1 Atk (Chuck stays at base 5 Atk)');

  // #4 Mage (V4: can gain Atk up to cap of 2; V3: cantGainAtk stays at 1)
  const SMage = mk(true, 8, 'B');
  const mage = put(SMage, 'B', 1, 'mage');
  mage.atkMods = [{ kind: 'add', amount: 5 }];
  assert.equal(unitAtk(SMage, 'B', 1), 2, 'V4 Mage gains Atk up to cap of 2');
  const SMage3 = mk(false, 8, 'B');
  const mage3 = put(SMage3, 'B', 1, 'mage');
  mage3.atkMods = [{ kind: 'add', amount: 5 }];
  assert.equal(unitAtk(SMage3, 'B', 1), 1, 'V3 Mage cantGainAtk stays at 1');

  // #5 Dogzilla (V4: 2|4, stuns last 2 rounds while on board)
  const SD = mk(true, 6, 'B');
  put(SD, 'B', 1, 'dogzilla');
  const pig = put(SD, 'P', 2, 'foreman_pig'); // 6|6
  const bardUid = give(SD, 'B', 'bard'); // Play: stun enemyUnit
  ok(act(SD, 'B', { type: 'play', uid: bardUid, lane: 3 }, 100));
  resolvePending(SD, (_side, keys) => (keys.includes('u:P:2') ? 'u:P:2' : keys[0]));
  assert.equal(pig.stunUntilRound, 7, 'Dogzilla extends stun duration by +1 round (rounds 6 and 7)');
  passToNextRound(SD); // round 7
  assert.equal(SD.round, 7);
  assert.equal(view(SD, 'P').me.lanes[1]!.stunned, true, 'still stunned in round 7');
  passToNextRound(SD); // round 8
  assert.equal(SD.round, 8);
  assert.equal(view(SD, 'P').me.lanes[1]!.stunned, false, 'unstunned in round 8');
});

test('Rework #6, #7, #8, #9: Birdquake, Bowcaster chain, Space Eagle, Revitalization optional 2nd target', () => {
  // #6 Birdquake: destroys <=3 Atk pigs in V4 vs recalls in V3, stuns >=4 Atk
  const SB4 = mk(true, 10, 'B');
  put(SB4, 'P', 1, 'minion_pig');  // 3|1 <=3 Atk
  const big = put(SB4, 'P', 2, 'foreman_pig'); // 6|6 >=4 Atk
  const bq4 = give(SB4, 'B', 'birdquake');
  ok(act(SB4, 'B', { type: 'play', uid: bq4 }, 100));
  assert.equal(SB4.players.P.lanes[0], null);
  assert.ok(SB4.players.P.discard.some((c) => c.key === 'minion_pig'), 'V4 Birdquake destroys <=3 Atk pig');
  assert.equal(big.stunRound, SB4.round, 'V4 Birdquake stuns >=4 Atk pig');

  const SB3 = mk(false, 10, 'B');
  put(SB3, 'P', 1, 'minion_pig');
  const bq3 = give(SB3, 'B', 'birdquake');
  ok(act(SB3, 'B', { type: 'play', uid: bq3 }, 100));
  assert.equal(SB3.players.P.lanes[0], null);
  assert.ok(SB3.players.P.hand.some((c) => c.key === 'minion_pig'), 'V3 Birdquake recalls <=3 Atk pig');

  // #7 Bowcaster: -7 Hp, chains excess right skipping empty lanes
  const SBow = mk(true, 10, 'B');
  const p1 = put(SBow, 'P', 1, 'minion_pig'); p1.hp = 2;
  // lane 2 empty!
  const p3 = put(SBow, 'P', 3, 'minion_pig'); p3.hp = 3;
  const p4 = put(SBow, 'P', 4, 'foreman_pig'); p4.hp = 5;
  const bow = give(SBow, 'B', 'bowcaster');
  ok(act(SBow, 'B', { type: 'play', uid: bow, target: 'u:P:1' }, 100));
  assert.equal(SBow.players.P.lanes[0], null, 'lane 1 took 2 dmg (5 excess)');
  assert.equal(SBow.players.P.lanes[2], null, 'lane 3 took 3 dmg (2 excess, skipped empty lane 2)');
  assert.equal(p4.hp, 3, 'lane 4 took remaining 2 excess dmg (5 -> 3)');

  // #8 Space Eagle: 5|5 Guard, destroys pig in this lane
  const SSE = mk(true, 10, 'B');
  put(SSE, 'P', 2, 'foreman_pig');
  const seUid = give(SSE, 'B', 'space_eagle');
  ok(act(SSE, 'B', { type: 'play', uid: seUid, lane: 2 }, 100));
  assert.equal(SSE.players.P.lanes[1], null, 'Space Eagle destroyed pig in lane 2');
  assert.equal(SSE.players.B.lanes[1]!.atk, 5);
  assert.equal(SSE.players.B.lanes[1]!.hp, 5);

  // #9 Revitalization: +5 Hp to 1 target via opt:done OR 2 targets
  const SR1 = mk(true, 10, 'B');
  const u1 = put(SR1, 'B', 1, 'red');
  const u2 = put(SR1, 'B', 2, 'blues');
  const rev1 = give(SR1, 'B', 'revitalization');
  ok(act(SR1, 'B', { type: 'play', uid: rev1 }, 100));
  ok(act(SR1, 'B', { type: 'choose', key: 'u:B:1' }, 110));
  assert.ok(SR1.pending!.options.some((o) => o.key === 'opt:done'), 'offers Done (1 target) on step 1');
  ok(act(SR1, 'B', { type: 'choose', key: 'opt:done' }, 120));
  assert.equal(u1.hp, (getActiveCard('red', true)!.hp ?? 0) + 5);
  assert.equal(u2.hp, getActiveCard('blues', true)!.hp, 'stopped after 1 target');
});

test('Rework #10, #11, #12, #13: Choose your bird, Off-duty Matilda, Duplication station & Test site, Golden egg', () => {
  // #10 Choose your bird: top 3 (end of deck array) -> 1 to hand (no draw trigger), 2 to bottom (index 0, no discard)
  const SC = mk(true, 8, 'B');
  const bottomUnseenUid = ++SC.uidc;
  const t3Uid = ++SC.uidc;
  const t2Uid = ++SC.uidc;
  const t1Uid = ++SC.uidc;
  SC.players.B.deck = [
    { uid: bottomUnseenUid, key: 'bomb' }, // 4th from top (unseen)
    { uid: t3Uid, key: 'chuck' },          // 3rd from top
    { uid: t2Uid, key: 'blues' },          // 2nd from top
    { uid: t1Uid, key: 'red' },            // top of deck
  ];
  const cyb = give(SC, 'B', 'choose_your_bird');
  ok(act(SC, 'B', { type: 'play', uid: cyb }, 100));
  ok(act(SC, 'B', { type: 'choose', key: `c:${t2Uid}` }, 110));
  assert.ok(SC.players.B.hand.some((c) => c.uid === t2Uid), 'picked card added to hand');
  assert.equal(SC.players.B.discard.filter((c) => c.key !== 'choose_your_bird').length, 0, 'remaining 2 NOT discarded');
  assert.equal(SC.players.B.deck[SC.players.B.deck.length - 1].uid, bottomUnseenUid, 'unseen 4th card is now on top of deck');
  assert.equal(SC.players.B.deck.length, 3, 'other 2 placed on bottom of deck');

  // #11 Off-duty Matilda: Boost discard 1 -> draw 1; skipping Boost does nothing
  const SO = mk(true, 8, 'B');
  SO.players.B.deck = [{ uid: ++SO.uidc, key: 'chuck' }];
  const fodder = give(SO, 'B', 'red');
  give(SO, 'B', 'blues');
  const odm = give(SO, 'B', 'off_duty_matilda');
  ok(act(SO, 'B', { type: 'play', uid: odm, lane: 1 }, 100));
  assert.ok(SO.pending!.options.some((o) => o.key === 'boost:yes'));
  ok(act(SO, 'B', { type: 'choose', key: 'boost:yes' }, 110));
  ok(act(SO, 'B', { type: 'choose', key: `c:${fodder}` }, 120));
  assert.ok(SO.players.B.hand.some((c) => c.key === 'chuck'), 'drew 1 after Boost discard');

  // #12 Duplication station & Test site: resolve effect BEFORE destroying sigil in V4
  const SDup = mk(true, 10, 'P');
  putSigil(SDup, 'P', 0, 'duplication_station');
  const hp1 = give(SDup, 'P', 'handsome_pig');
  ok(act(SDup, 'P', { type: 'play', uid: hp1, lane: 1 }, 100));
  resolvePending(SDup);
  assert.equal(SDup.players.P.sigils[0], null, 'Duplication station destroyed after summoning copy');
  assert.equal(SDup.players.P.lanes.filter(Boolean).length, 2, 'copy summoned');

  const STest = mk(true, 10, 'P');
  putSigil(STest, 'P', 0, 'test_site');
  const hp2 = give(STest, 'P', 'handsome_pig');
  ok(act(STest, 'P', { type: 'play', uid: hp2, lane: 1 }, 100));
  resolvePending(STest);
  assert.equal(STest.players.P.sigils[0], null, 'Test site destroyed after buffing');
  assert.equal(STest.players.P.lanes[0]!.atk, (getActiveCard('handsome_pig', true)!.atk ?? 0) + 1);

  // #13 Golden egg: sets eggs to round peak in V4; 2nd Golden egg does not exceed peak
  const SGE = mk(true, 8, 'B');
  SGE.eggs.B = 5;
  SGE.maxEggs.B = 8;
  SGE.peakEggsThisRound = { B: 8, P: 8 };
  const ge1 = give(SGE, 'B', 'golden_egg');
  ok(act(SGE, 'B', { type: 'play', uid: ge1 }, 100));
  assert.equal(SGE.eggs.B, 8, 'Golden egg restored eggs to round peak (8)');
  SGE.turn = 'B';
  const ge2 = give(SGE, 'B', 'golden_egg');
  ok(act(SGE, 'B', { type: 'play', uid: ge2 }, 110));
  assert.equal(SGE.eggs.B, 8, '2nd Golden egg does NOT stack above round peak');
});

test('Rework #14–#20: Call Undead, Copypig, Controller Space pig, Tusken Raider, Fat pig, Firecrackers, Count Dodo', () => {
  // #14 Call Undead: summons pig from discard + makes base copy
  const SCU = mk(true, 10, 'P');
  putDiscard(SCU, 'P', 'battle_droid');
  const cu = give(SCU, 'P', 'call_undead');
  ok(act(SCU, 'P', { type: 'play', uid: cu }, 100));
  resolvePending(SCU);
  assert.equal(SCU.players.P.lanes.filter((u) => u?.key === 'battle_droid').length, 2, 'Call Undead summoned pig + copy');

  // #15 Copypig: V4 "In order to play this, gain the ability of a different target pig."
  assert.equal(
    getActiveCard('copypig', true)!.text,
    'In order to play this, gain the ability of a different target pig.'
  );
  // Unplayable with no other pig (or only another Copypig)
  const SCPEmpty = mk(true, 10, 'P');
  put(SCPEmpty, 'P', 1, 'copypig');
  const cpBlocked = give(SCPEmpty, 'P', 'copypig');
  const blockedRes = act(SCPEmpty, 'P', { type: 'play', uid: cpBlocked, lane: 2 }, 100);
  assert.equal(blockedRes.ok, false, 'V4 Copypig cannot be played without another non-Copypig pig');

  // With valid pigs: prompts BEFORE entering board, supports cancel/undo, cannot target self/Copypig, triggers copied Play ability
  const SCP = mk(true, 10, 'P');
  put(SCP, 'P', 1, 'copypig');
  put(SCP, 'P', 2, 'handsome_pig'); // Play: +3 Hp to Castle in V4
  put(SCP, 'P', 4, 'foreman_pig');  // Second valid target so prompt appears
  const castleBefore = SCP.players.P.hp;
  const cpUid = give(SCP, 'P', 'copypig');
  ok(act(SCP, 'P', { type: 'play', uid: cpUid, lane: 3 }, 100));
  assert.equal(SCP.players.P.lanes[2], null, 'Copypig has not entered board until target is selected');
  const cpOpts = SCP.pending!.options.map((o) => o.key);
  assert.ok(!cpOpts.includes('u:P:1'), 'cannot target another Copypig');
  assert.ok(!cpOpts.includes('u:P:3'), 'cannot target self');
  assert.ok(cpOpts.includes('u:P:2'), 'can target Handsome pig');
  // Test cancel restores hand and snouts cleanly
  const snoutsDuring = SCP.eggs.P;
  ok(act(SCP, 'P', { type: 'cancelPlay' }, 105));
  assert.ok(SCP.players.P.hand.some((c) => c.uid === cpUid), 'cancel returns Copypig to hand');
  assert.equal(SCP.eggs.P, snoutsDuring + getActiveCard('copypig', true)!.cost, 'cancel refunds snouts');
  // Play again and pick Handsome pig
  ok(act(SCP, 'P', { type: 'play', uid: cpUid, lane: 3 }, 108));
  ok(act(SCP, 'P', { type: 'choose', key: 'u:P:2' }, 110));
  const copiedLane3 = SCP.players.P.lanes.find((u) => u?.uid === cpUid);
  assert.equal(copiedLane3?.key, 'copypig', 'Copypig entered board after choosing target');
  assert.equal(copiedLane3?.copiedKey, 'handsome_pig', 'Copypig copied Handsome pig');
  assert.equal(SCP.players.P.hp, castleBefore + 3, 'triggered copied Handsome pig V4 Play (+3 Hp)');

  // #16 Controller space pig: cannot target self
  const SCSP = mk(true, 10, 'P');
  const cspUid = give(SCSP, 'P', 'controller_space_pig');
  ok(act(SCSP, 'P', { type: 'play', uid: cspUid, lane: 1 }, 100));
  assert.equal(SCSP.pending, null, 'no other pig -> does not prompt to move self');

  // #17 Tusken Raider: 3|3, +2|+1 after attacking Nest from any lane
  const STR = mk(true, 8, 'P');
  const tr = put(STR, 'P', 3, 'tusken_raider');
  assert.equal(tr.atk, 3);
  assert.equal(tr.hp, 3);
  passToNextRound(STR);
  assert.equal(tr.atk, 5, 'Tusken Raider gained +2 Atk after attacking Nest');
  assert.equal(tr.hp, 4, 'Tusken Raider gained +1 Hp after attacking Nest');

  // #18 Fat pig: Shielded + Rally: +1 Atk
  const SFP = mk(true, 8, 'P');
  const fp = put(SFP, 'P', 1, 'fat_pig');
  const fpStartAtk = fp.atk;
  assert.equal(getActiveCard('fat_pig', true)!.shielded, true);
  passToNextRound(SFP);
  assert.equal(fp.atk, fpStartAtk + 1, 'Fat pig Rally gave +1 Atk');

  // #19 Firecrackers (reworked in V4): discards top 4 (from end of deck array), deals -1 Hp per Trick to all enemies (bypasses Ward)
  const SFc = mk(true, 8, 'P');
  put(SFc, 'B', 1, 'chuck'); // 4|7
  SFc.players.B.lanes[0]!.ward = { kind: 'resource', amount: 2 };
  SFc.players.P.deck = [
    { uid: ++SFc.uidc, key: 'handsome_pig' }, // bottom (stays in deck)
    { uid: ++SFc.uidc, key: 'missile_strike' }, // trick
    { uid: ++SFc.uidc, key: 'minion_pig' },     // unit
    { uid: ++SFc.uidc, key: 'taco' },           // trick
    { uid: ++SFc.uidc, key: 'cabbage' },        // trick (top)
  ];
  const nestBefore = SFc.players.B.hp;
  const fc = give(SFc, 'P', 'firecrackers');
  ok(act(SFc, 'P', { type: 'play', uid: fc }, 100));
  assert.equal(SFc.players.P.deck.length, 1, 'discarded top 4');
  assert.equal(SFc.players.B.hp, nestBefore - 3, 'dealt -3 Hp (3 tricks) to Nest');
  assert.equal(SFc.players.B.lanes[0]!.hp, 4, 'dealt -3 Hp to Bird bypassing Ward');
  assert.ok(SFc.events.some((e) => e.k === 'trick' && e.key === 'firecrackers'), 'emits firecrackers trick event');

  // Dynamites stays its live V3 behavior (-2 Hp target, -1 Hp all other enemies) in V4
  const SDyn = mk(true, 8, 'P');
  put(SDyn, 'B', 1, 'chuck'); // 4|7
  put(SDyn, 'B', 2, 'red');   // 1|3
  const dynNestBefore = SDyn.players.B.hp;
  const dyn = give(SDyn, 'P', 'dynamites');
  ok(act(SDyn, 'P', { type: 'play', uid: dyn, target: 'u:B:1' }, 100));
  resolvePending(SDyn);
  assert.equal(SDyn.players.B.lanes[0]!.hp, 5, 'Dynamites deals -2 Hp to target enemy in V4');
  assert.equal(SDyn.players.B.lanes[1]!.hp, 2, 'Dynamites deals -1 Hp splash to other enemy in V4');
  assert.equal(SDyn.players.B.hp, dynNestBefore - 1, 'Dynamites deals -1 Hp splash to Nest in V4');

  // Captain Redbeard is 2|2 in both Live V3 and V4 Preview
  assert.equal(getActiveCard('captain_redbeard', false)!.atk, 2, 'Captain Redbeard Atk 2 in Live V3');
  assert.equal(getActiveCard('captain_redbeard', false)!.hp, 2, 'Captain Redbeard Hp 2 in Live V3');
  assert.equal(getActiveCard('captain_redbeard', true)!.atk, 2, 'Captain Redbeard Atk 2 in V4 Preview');
  assert.equal(getActiveCard('captain_redbeard', true)!.hp, 2, 'Captain Redbeard Hp 2 in V4 Preview');

  // Live V3 Firecrackers remains 5x -1 Hp among 2+ targets
  const SFcV3 = mk(false, 8, 'P');
  assert.equal(getActiveCard('firecrackers', false)!.text, 'Deal -1 Hp to any target 5 times among 2 or more targets.');
  put(SFcV3, 'B', 1, 'chuck');
  const fcV3 = give(SFcV3, 'P', 'firecrackers');
  ok(act(SFcV3, 'P', { type: 'play', uid: fcV3 }, 100));
  assert.ok(SFcV3.pending?.prompt.includes('Firecrackers (1/5)'), 'Live V3 Firecrackers still uses 5-hit prompt');

  // #20 Count Dodo: 3|6, sets played pigs to 3|3
  const SCD = mk(true, 10, 'P');
  const dodo = put(SCD, 'P', 1, 'count_dodo');
  assert.equal(dodo.atk, 3);
  assert.equal(dodo.hp, 6);
  const hpPig = give(SCD, 'P', 'handsome_pig');
  ok(act(SCD, 'P', { type: 'play', uid: hpPig, lane: 2 }, 100));
  resolvePending(SCD);
  assert.equal(unitAtk(SCD, 'P', 2), 3);
  assert.equal(unitHp(SCD, 'P', 2), 3);
});

test('Rework #22–#26: Dark Shaman, Epic Sax pig, Night vision goggles, Agent pig, Big boss', () => {
  // #22 Dark Shaman (3|5): attacking <=3 Hp bird makes pig with its Atk|Hp and destroys bird; >=4 Hp attacks normally
  const SDS = mk(true, 10, 'P');
  put(SDS, 'P', 1, 'dark_shaman'); // 3|5
  const prey = put(SDS, 'B', 1, 'red'); // 1|3 <= 3 Hp
  prey.atk = 3;
  prey.hp = 3;
  put(SDS, 'P', 2, 'dark_shaman'); // 3|5
  const tank = put(SDS, 'B', 2, 'chuck'); // 4|7 >= 4 Hp
  passToNextRound(SDS);
  assert.equal(SDS.players.B.lanes[0], null, '3-Hp bird destroyed by Dark Shaman');
  const stolenPig = SDS.players.P.lanes.find((u, idx) => idx >= 2 && u?.token);
  assert.ok(stolenPig, 'Dark Shaman made a pig token with stolen bird stats');
  assert.equal(stolenPig!.atk, 3);
  assert.equal(stolenPig!.hp, 3);
  assert.equal(tank.hp, 7 - 3, '>=4 Hp bird took normal 3 damage from Dark Shaman');

  // #23 Epic Sax pig: triggers on BOTH Play and Before combat (fills open lanes with 1|1 pigs)
  const SES = mk(true, 10, 'P');
  const esp = give(SES, 'P', 'epic_sax_pig');
  ok(act(SES, 'P', { type: 'play', uid: esp, lane: 2 }, 100));
  assert.equal(SES.players.P.lanes.filter(Boolean).length, 4, 'Epic Sax pig Play filled all 3 open lanes with 1|1 pigs');
  // Clear lane 1 before combat -> Before combat refills lane 1!
  SES.players.P.lanes[0] = null;
  passToNextRound(SES);
  const refilled = SES.players.P.lanes[0] as UnitInstance | null;
  assert.ok(refilled?.token, 'Epic Sax pig Before Combat refilled open lane 1 with 1|1 pig');

  // #24 Night vision goggles: reorderTB places top 3 cards on top (end of deck array) or bottom (index 0)
  const SNV = mk(true, 8, 'P');
  const nUnseen = ++SNV.uidc;
  const n3 = ++SNV.uidc;
  const n2 = ++SNV.uidc;
  const n1 = ++SNV.uidc;
  SNV.players.B.deck = [
    { uid: nUnseen, key: 'bomb' },
    { uid: n3, key: 'blues' }, // 3rd from top
    { uid: n2, key: 'chuck' }, // 2nd from top
    { uid: n1, key: 'red' },   // top
  ];
  const nvg = give(SNV, 'P', 'night_vision_goggles');
  ok(act(SNV, 'P', { type: 'play', uid: nvg }, 100));
  assert.equal(SNV.pending?.ui?.allowBottom, true, 'V4 Night vision goggles enables allowBottom');
  // Put n2, n3 on top and n1 on bottom!
  ok(act(SNV, 'P', { type: 'choose', key: `reorderTB:${n2},${n3}|${n1}` }, 110));
  assert.equal(SNV.players.B.deck[SNV.players.B.deck.length - 1].uid, n2, 'n2 placed on top of deck');
  assert.equal(SNV.players.B.deck[0].uid, n1, 'n1 placed on bottom of deck');

  // 1-card deck still prompts in V4 so Pig can choose top or bottom
  const SNV1 = mk(true, 8, 'P');
  const only1 = ++SNV1.uidc;
  SNV1.players.B.deck = [{ uid: only1, key: 'chuck' }];
  const nvg1 = give(SNV1, 'P', 'night_vision_goggles');
  ok(act(SNV1, 'P', { type: 'play', uid: nvg1 }, 100));
  assert.equal(SNV1.pending?.ui?.allowBottom, true);
  ok(act(SNV1, 'P', { type: 'choose', key: `reorderTB:|${only1}` }, 110));
  assert.equal(SNV1.players.B.deck[0].uid, only1);

  // #25 Agent pig: Play schedules one-round Before Combat 1|1 in front of bird; does NOT repeat next round
  const SAg = mk(true, 8, 'P');
  put(SAg, 'B', 3, 'chuck'); // 4|7
  const ag = give(SAg, 'P', 'agent_pig');
  ok(act(SAg, 'P', { type: 'play', uid: ag, lane: 1 }, 100));
  assert.equal(SAg.players.P.lanes[2], null, 'no pig spawned yet before combat');
  passToNextRound(SAg);
  assert.equal(SAg.players.B.lanes[2]!.hp, 6, 'Before Combat spawned 1|1 in front of Chuck (7 -> 6)');
  passToNextRound(SAg);
  assert.equal(SAg.players.B.lanes[2]!.hp, 6, 'Agent pig Before Combat did NOT repeat on following round');

  // #26 Big boss: Play triggers bonus attack ONLY for self and adjacent pigs in V4 (vs all pigs in V3)
  const SBB4 = mk(true, 10, 'P');
  put(SBB4, 'P', 1, 'handsome_pig'); // lane 1 (adjacent to lane 2)
  put(SBB4, 'P', 4, 'foreman_pig');  // lane 4 (NOT adjacent to lane 2)
  const nestBefore4 = SBB4.players.B.hp;
  const bb4 = give(SBB4, 'P', 'big_boss');
  ok(act(SBB4, 'P', { type: 'play', uid: bb4, lane: 2 }, 100));
  const bb4Atk = getActiveCard('big_boss', true)!.atk ?? 0;
  const hp4Atk = getActiveCard('handsome_pig', true)!.atk ?? 0;
  assert.equal(SBB4.players.B.hp, nestBefore4 - (bb4Atk + hp4Atk), 'V4 Big boss only bonus-attacked self + adjacent');

  const SBB3 = mk(false, 10, 'P');
  put(SBB3, 'P', 1, 'handsome_pig');
  put(SBB3, 'P', 4, 'foreman_pig');
  const nestBefore3 = SBB3.players.B.hp;
  const bb3 = give(SBB3, 'P', 'big_boss');
  ok(act(SBB3, 'P', { type: 'play', uid: bb3, lane: 2 }, 100));
  const total3 = (CARDS.handsome_pig.atk ?? 0) + (CARDS.big_boss.atk ?? 0) + (CARDS.foreman_pig.atk ?? 0);
  assert.equal(SBB3.players.B.hp, nestBefore3 - total3, 'V3 Big boss bonus-attacked ALL pigs');
});

// ============================================================================
// 5. REPRESENTATIVE PHASE 2A/2B NUMERIC & KEYWORD OVERRIDES
// ============================================================================
test('V4 numeric & keyword abilityOverrides: Hatchling, Join the pork side, Jeweler Chain, Illusionist', () => {
  // Hatchling +2 Hp in V4 (auto-targets sole valid ally)
  const SH4 = mk(true, 6, 'B');
  const targetB = put(SH4, 'B', 1, 'red');
  const startHp = targetB.hp;
  const h4 = give(SH4, 'B', 'hatchling');
  ok(act(SH4, 'B', { type: 'play', uid: h4, lane: 2 }, 100));
  resolvePending(SH4);
  assert.equal(targetB.hp, startHp + 2, 'V4 Hatchling gives +2 Hp');

  // Join the pork side discards top 5 of OWN deck in V4 vs 4 in V3
  const SJ4 = mk(true, 8, 'P');
  SJ4.players.P.deck = Array.from({ length: 6 }, () => ({ uid: ++SJ4.uidc, key: 'missile_strike' }));
  const j4 = give(SJ4, 'P', 'join_the_pork_side');
  ok(act(SJ4, 'P', { type: 'play', uid: j4 }, 100));
  assert.equal(SJ4.players.P.deck.length, 1, 'V4 Join the pork side discards 5 from Pig deck');

  const SJ3 = mk(false, 8, 'P');
  SJ3.players.P.deck = Array.from({ length: 6 }, () => ({ uid: ++SJ3.uidc, key: 'missile_strike' }));
  const j3 = give(SJ3, 'P', 'join_the_pork_side');
  ok(act(SJ3, 'P', { type: 'play', uid: j3 }, 100));
  assert.equal(SJ3.players.P.deck.length, 2, 'V3 Join the pork side discards 4 from Pig deck');

  // Illusionist cannot target self in V4
  const SI4 = mk(true, 8, 'B');
  const ill = give(SI4, 'B', 'illusionist');
  ok(act(SI4, 'B', { type: 'play', uid: ill, lane: 1 }, 100));
  assert.equal(SI4.pending, null, 'Illusionist does not target itself when alone');

  // Jeweler pig Chain gives +2 Hp when another card was played first
  const SJP = mk(true, 8, 'P');
  const c1 = give(SJP, 'P', 'handsome_pig');
  ok(act(SJP, 'P', { type: 'play', uid: c1, lane: 1 }, 100));
  SJP.turn = 'P';
  const jp = give(SJP, 'P', 'jeweler_pig');
  ok(act(SJP, 'P', { type: 'play', uid: jp, lane: 2 }, 110));
  assert.equal(SJP.players.P.lanes[1]!.hp, (getActiveCard('jeweler_pig', true)!.hp ?? 0) + 2, 'Jeweler pig Chain triggered +2 Hp');
});

// ============================================================================
// 6. BOT AI V4 SMOKE TEST (Night vision goggles, Revitalization, Ward, etc.)
// ============================================================================
test('Bot AI plays V4 Preview matches cleanly including Night vision goggles, Revitalization, Minion pig, Big boss, and Ward', () => {
  const S = mk(true, 8, 'B');
  give(S, 'B', 'revitalization');
  give(S, 'B', 'choose_your_bird');
  give(S, 'B', 'scary_red');
  give(S, 'B', 'smash_soft');
  give(S, 'P', 'night_vision_goggles');
  give(S, 'P', 'minion_pig');
  give(S, 'P', 'umbrella_pig');
  give(S, 'P', 'big_boss');
  put(S, 'B', 1, 'red');
  put(S, 'P', 1, 'foreman_pig');

  let steps = 0;
  while (!S.winner && S.round <= 11 && steps++ < 160) {
    const actor: Side | null = S.pending ? S.pending.side : S.turn;
    if (!actor) break;
    const v = view(S, actor);
    const action = chooseBotAction(v);
    assert.ok(action, `Bot produced an action at step ${steps} for ${actor}`);
    const res = act(S, actor, action, 1000 + steps);
    assert.equal(res.ok, true, `Bot action failed at step ${steps} (${JSON.stringify(action)}): ${res.ok ? '' : res.error}`);
  }
  assert.ok(steps > 10, 'Bot completed multi-round V4 simulation cleanly');
});

test('V4 Pre-release batch: Chain Lightning, Bomb patch, Professor pig, Chronicler pig', () => {
  // 1. Chain Lightning (V4): targets any (birds, Nest, pigs, Castle), up to 3 separate targets, optional Skip/Done
  const SCL4 = mk(true, 8, 'B');
  const ownBird = put(SCL4, 'B', 1, 'chuck'); // 4|7
  const enemyPig = put(SCL4, 'P', 1, 'foreman_pig');
  const pigStartHp = enemyPig.hp;
  const birdStartHp = ownBird.hp;
  const castleStartHp = SCL4.players.P.hp;
  const cl4Uid = give(SCL4, 'B', 'chain_lightning');
  assert.equal(getActiveCard('chain_lightning', true)!.text, 'Deal -3 Hp, -2 Hp, and -1 Hp on up to 3 separate targets.');
  ok(act(SCL4, 'B', { type: 'play', uid: cl4Uid }, 100));
  assert.ok(SCL4.pending, 'V4 Chain Lightning opens step 1 prompt');
  assert.equal(SCL4.pending!.ui?.stepIndex, 1);
  assert.equal(SCL4.pending!.ui?.stepTotal, 3);
  assert.ok(SCL4.pending!.options.some((o) => o.key === 'u:B:1'), 'can target own bird');
  assert.ok(SCL4.pending!.options.some((o) => o.key === 'b:B'), 'can target own Nest');
  assert.ok(SCL4.pending!.options.some((o) => o.key === 'u:P:1'), 'can target enemy pig');
  assert.ok(SCL4.pending!.options.some((o) => o.key === 'b:P'), 'can target Castle');
  assert.ok(SCL4.pending!.options.some((o) => o.key === 'skip:chain' && o.label === 'Skip'), 'step 1 offers Skip');
  // Hit enemy pig for -3 Hp, then Castle for -2 Hp, then click Done (not forced to hit own bird/Nest)
  ok(act(SCL4, 'B', { type: 'choose', key: 'u:P:1' }, 110));
  assert.equal(SCL4.pending!.ui?.stepIndex, 2);
  assert.ok(!SCL4.pending!.options.some((o) => o.key === 'u:P:1'), 'already struck target excluded');
  assert.ok(SCL4.pending!.options.some((o) => o.key === 'skip:chain' && o.label === 'Done'), 'step 2 offers Done');
  ok(act(SCL4, 'B', { type: 'choose', key: 'b:P' }, 120));
  assert.equal(SCL4.pending!.ui?.stepIndex, 3);
  ok(act(SCL4, 'B', { type: 'choose', key: 'skip:chain' }, 130));
  assert.equal(SCL4.pending, null, 'Done stops Chain Lightning early');
  assert.equal(enemyPig.hp, pigStartHp - 3, 'step 1 dealt -3 Hp');
  assert.equal(SCL4.players.P.hp, castleStartHp - 2, 'step 2 dealt -2 Hp');
  assert.equal(ownBird.hp, birdStartHp, 'own bird was not forced to take damage');

  // V4 Chain Lightning can also Skip on step 0 without dealing any damage
  const SCLSkip = mk(true, 8, 'B');
  put(SCLSkip, 'P', 1, 'foreman_pig');
  const nestBeforeSkip = SCLSkip.players.B.hp;
  const clSkipUid = give(SCLSkip, 'B', 'chain_lightning');
  ok(act(SCLSkip, 'B', { type: 'play', uid: clSkipUid }, 140));
  ok(act(SCLSkip, 'B', { type: 'choose', key: 'skip:chain' }, 150));
  assert.equal(SCLSkip.pending, null);
  assert.equal(SCLSkip.players.B.hp, nestBeforeSkip);

  // V3 Chain Lightning stays enemy-only without skip:chain
  const SCL3 = mk(false, 8, 'B');
  put(SCL3, 'B', 1, 'chuck');
  put(SCL3, 'P', 1, 'foreman_pig');
  const cl3Uid = give(SCL3, 'B', 'chain_lightning');
  ok(act(SCL3, 'B', { type: 'play', uid: cl3Uid }, 160));
  assert.ok(!SCL3.pending!.options.some((o) => o.key === 'u:B:1'), 'V3 cannot target own bird');
  assert.ok(!SCL3.pending!.options.some((o) => o.key === 'b:B'), 'V3 cannot target own Nest');
  assert.ok(!SCL3.pending!.options.some((o) => o.key === 'skip:chain'), 'V3 has no skip:chain');

  // 2. Bomb patch (V4): 4 snouts, choose a target, deal -3 Hp to everything else
  const SBP4 = mk(true, 8, 'P');
  const savedPig = put(SBP4, 'P', 1, 'handsome_pig');
  const otherPig = put(SBP4, 'P', 2, 'foreman_pig');
  const birdTarget = put(SBP4, 'B', 1, 'chuck');
  const savedPigHp = savedPig.hp;
  const otherPigHp = otherPig.hp;
  const birdHpBefore = birdTarget.hp;
  const pBaseBefore = SBP4.players.P.hp;
  const bBaseBefore = SBP4.players.B.hp;
  const bp4Def = getActiveCard('bomb_patch', true)!;
  assert.equal(bp4Def.cost, 4);
  assert.equal(bp4Def.text, 'Choose a target. Deal -3 Hp to everything else.');
  const bp4Uid = give(SBP4, 'P', 'bomb_patch');
  ok(act(SBP4, 'P', { type: 'play', uid: bp4Uid, target: 'u:P:1' }, 200));
  assert.equal(SBP4.eggs.P, 4, 'V4 Bomb patch costs 4 snouts');
  assert.equal(savedPig.hp, savedPigHp, 'chosen target is spared');
  assert.equal(otherPig.hp, otherPigHp - 3, 'other pig takes -3 Hp');
  assert.equal(birdTarget.hp, birdHpBefore - 3, 'enemy bird takes -3 Hp');
  assert.equal(SBP4.players.P.hp, pBaseBefore - 3, 'Castle takes -3 Hp');
  assert.equal(SBP4.players.B.hp, bBaseBefore - 3, 'Nest takes -3 Hp');

  // V4 Bomb patch is playable with NO pigs on board (targets base)
  const SBP4Empty = mk(true, 8, 'P');
  const pBaseEmpty = SBP4Empty.players.P.hp;
  const bBaseEmpty = SBP4Empty.players.B.hp;
  const bp4EmptyUid = give(SBP4Empty, 'P', 'bomb_patch');
  ok(act(SBP4Empty, 'P', { type: 'play', uid: bp4EmptyUid, target: 'b:P' }, 210));
  assert.equal(SBP4Empty.players.P.hp, pBaseEmpty, 'spared Castle takes 0');
  assert.equal(SBP4Empty.players.B.hp, bBaseEmpty - 3, 'Nest takes -3 Hp');

  // V3 Bomb patch stays 3 snouts and requires a pig
  assert.equal(getActiveCard('bomb_patch', false)!.cost, 3);
  assert.equal(getActiveCard('bomb_patch', false)!.text, 'If there is a pig, deal -3 Hp to everything.');

  // 3. Professor pig (V4): 4 snouts 4|4, keeps Castle damage cap 1
  const prof4 = getActiveCard('professor_pig', true)!;
  assert.equal(prof4.cost, 4);
  assert.equal(prof4.atk, 4);
  assert.equal(prof4.hp, 4);
  assert.equal(prof4.baseDmgCap, 1);
  const prof3 = getActiveCard('professor_pig', false)!;
  assert.equal(prof3.cost, 3);
  assert.equal(prof3.atk, 3);
  assert.equal(prof3.hp, 3);

  // 4. Chronicler pig (V4): 4 snouts 2|5, Common, +1 snout when pig played in adjacent lane (no draw)
  const chr4 = getActiveCard('chronicler_pig', true)!;
  assert.equal(chr4.cost, 4);
  assert.equal(chr4.atk, 2);
  assert.equal(chr4.hp, 5);
  assert.equal(chr4.rarity, 'C');
  assert.equal(chr4.text, 'When a pig is played in an adjacent lane, gain +1 snout.');
  const SCH4 = mk(true, 10, 'P');
  SCH4.players.P.deck = [{ uid: ++SCH4.uidc, key: 'foreman_pig' }];
  const chrUid = give(SCH4, 'P', 'chronicler_pig');
  ok(act(SCH4, 'P', { type: 'play', uid: chrUid, lane: 2 }, 300));
  assert.equal(SCH4.players.P.deck.length, 1, 'V4 Chronicler pig does NOT draw on Play');
  const snoutsAfterChr = SCH4.eggs.P;
  // Non-adjacent lane (lane 4): no +1 snout
  const farPig = give(SCH4, 'P', 'handsome_pig');
  const farCost = getActiveCard('handsome_pig', true)!.cost ?? 0;
  SCH4.turn = 'P';
  ok(act(SCH4, 'P', { type: 'play', uid: farPig, lane: 4 }, 310));
  assert.equal(SCH4.eggs.P, snoutsAfterChr - farCost, 'non-adjacent lane does NOT grant +1 snout');
  // Adjacent lane (lane 3): grants +1 snout!
  const adjPig = give(SCH4, 'P', 'handsome_pig');
  const snoutsBeforeAdj = SCH4.eggs.P;
  SCH4.turn = 'P';
  ok(act(SCH4, 'P', { type: 'play', uid: adjPig, lane: 3 }, 320));
  assert.equal(SCH4.eggs.P, snoutsBeforeAdj - farCost + 1, 'adjacent lane grants +1 snout');

  // V3 Chronicler pig stays 2|4 Play: draw a card.
  const chr3 = getActiveCard('chronicler_pig', false)!;
  assert.equal(chr3.hp, 4);
  assert.equal(chr3.text, 'Play: draw a card.');
});

test('V4 Siphon retrofits: Leech and Black storm', () => {
  const leech4 = getActiveCard('leech', true)!;
  assert.equal(leech4.text, 'Siphon 3 Hp from any target.');
  assert.equal(leech4.play?.t, 'siphon');
  assert.deepEqual(tokenizeCardDesc(leech4.text!), [
    { kind: 'action', value: 'Siphon' },
    { kind: 'text', value: ' ' },
    { kind: 'hp', value: '3' },
    { kind: 'text', value: ' from any target.' },
  ]);
  const pub4 = getActivePublicCards(true);
  assert.ok(getCardGlossaryItems(pub4.leech).some((g) => g.id === 'kw:siphon' && g.kind === 'action'));

  const bs4 = getActiveCard('black_storm', true)!;
  assert.equal(bs4.text, 'Siphon 4 Hp from target bird.');
  assert.equal(bs4.play?.t, 'siphon');
  assert.equal(bs4.needs, 'enemyUnit');
  assert.deepEqual(tokenizeCardDesc(bs4.text!), [
    { kind: 'action', value: 'Siphon' },
    { kind: 'text', value: ' ' },
    { kind: 'hp', value: '4' },
    { kind: 'text', value: ' from target bird.' },
  ]);
  assert.ok(getCardGlossaryItems(pub4.black_storm).some((g) => g.id === 'kw:siphon' && g.kind === 'action'));

  // Live V3 cards remain unchanged
  assert.equal(getActiveCard('leech', false)!.text, 'Deal -3 Hp to any target. Give the Castle +3 Hp.');
  assert.equal(getActiveCard('black_storm', false)!.text, 'Deal -4 Hp to target bird. Give the Castle +4 Hp.');

  // Leech V4 respects Bubble (0 dealt -> 0 heal) and caps at starting Hp (20)
  const SL = mk(true, 10, 'P');
  SL.players.P.hp = 15;
  const bubBird = put(SL, 'B', 1, 'chuck');
  bubBird.hp = 5;
  bubBird.bubble = true;
  const leechUid1 = give(SL, 'P', 'leech');
  ok(act(SL, 'P', { type: 'play', uid: leechUid1, target: 'u:B:1' }, 400));
  assert.equal(SL.players.P.hp, 15, 'Siphon into Bubble deals 0 and heals 0');
  assert.equal(bubBird.hp, 5, 'Bubble absorbed Leech damage');

  // Leech V4 hitting Nest directly heals Castle by 3 (capped at 20)
  SL.turn = 'P';
  SL.players.P.hp = 19;
  const nestBefore = SL.players.B.hp;
  const leechUid2 = give(SL, 'P', 'leech');
  ok(act(SL, 'P', { type: 'play', uid: leechUid2, target: 'b:B' }, 410));
  assert.equal(SL.players.B.hp, nestBefore - 3);
  assert.equal(SL.players.P.hp, 20, 'Leech Siphon heals capped at starting Hp (20)');

  // Black storm V4 respects Shielded (4 - 1 = 3 dealt -> +3 heal)
  const SBS = mk(true, 10, 'P');
  SBS.players.P.hp = 10;
  const shBird = put(SBS, 'B', 1, 'red');
  shBird.hp = 6;
  shBird.grantedTraits = ['shielded'];
  const bsUid = give(SBS, 'P', 'black_storm');
  ok(act(SBS, 'P', { type: 'play', uid: bsUid, target: 'u:B:1' }, 420));
  assert.equal(shBird.hp, 3, 'Shielded reduced Black storm damage from 4 to 3');
  assert.equal(SBS.players.P.hp, 13, 'Black storm Siphon heals Castle by actual post-mitigation damage (3)');
});


