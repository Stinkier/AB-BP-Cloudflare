import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, type Side } from './cards';
import {
  beginUpgradePhase,
  buildDraftView,
  confirmDraftCuts,
  DRAFT_BANLIST,
  DRAFT_BANLIST_SET,
  DRAFT_PACKAGES,
  DRAFT_TIMERS,
  generatePack,
  getSideDraftPool,
  INITIAL_PICK_SCHEDULE,
  markMatchStarted,
  newDraftRun,
  nextDraftDeadline,
  parseDraftTargetWins,
  pickDraftCard,
  pickDraftPackage,
  recordDraftMatchResult,
  runBotDraftForSide,
  tickDraft,
} from './draft';
import * as E from './engine';

test('all 20 starter packages resolve to valid cards (1L, 1R, 3C) with zero banned cards', () => {
  for (const side of ['B', 'P'] as Side[]) {
    const pkgs = DRAFT_PACKAGES[side];
    assert.equal(pkgs.length, 10);
    for (const pkg of pkgs) {
      assert.equal(pkg.side, side);
      assert.equal(pkg.cards.length, 5);
      assert.equal(new Set(pkg.cards).size, 5, `Duplicate card in ${pkg.id}`);
      const counts = { C: 0, R: 0, L: 0 };
      for (const k of pkg.cards) {
        const c = CARDS[k];
        assert.ok(c, `Unknown card ${k} in package ${pkg.id}`);
        assert.equal(c.side, side, `Wrong side for ${k} in package ${pkg.id}`);
        assert.equal(DRAFT_BANLIST_SET.has(k), false, `Banned card ${k} in package ${pkg.id}`);
        counts[c.rarity!] += 1;
      }
      assert.deepEqual(counts, { C: 3, R: 1, L: 1 }, `Wrong rarity breakdown in ${pkg.id}`);
    }
  }
  assert.equal(DRAFT_BANLIST.B.length, 4);
  assert.equal(DRAFT_BANLIST.P.length, 3);
  for (const k of DRAFT_BANLIST_SET) {
    assert.ok(CARDS[k], `Banned card ${k} missing from CARDS`);
  }
});

test('pack generation enforces >= 1 unit and <= 1 card costing 6+ across 600 packs + safe fallback', () => {
  for (const side of ['B', 'P'] as Side[]) {
    const basePool = getSideDraftPool(side);
    for (const rarity of ['C', 'R', 'L'] as const) {
      for (let i = 0; i < 100; i++) {
        const { offer, nextPool } = generatePack(basePool, rarity);
        assert.equal(offer.length, 3);
        assert.equal(new Set(offer).size, 3);
        assert.equal(nextPool.length, basePool.length - 3);
        let units = 0;
        let high = 0;
        for (const k of offer) {
          assert.equal(CARDS[k].rarity, rarity);
          assert.equal(CARDS[k].side, side);
          assert.equal(DRAFT_BANLIST_SET.has(k), false);
          if (CARDS[k].type === 'unit') units++;
          if (CARDS[k].cost >= 6) high++;
        }
        assert.ok(units >= 1, `Pack had 0 units: ${offer.join(',')}`);
        assert.ok(high <= 1, `Pack had >1 6+ cost cards: ${offer.join(',')}`);
      }
    }
  }

  // Fallback test: pool with ONLY 3 high-cost non-units must still return 3 cards without throwing
  const onlyHighTricks = Object.keys(CARDS)
    .filter((k) => CARDS[k].side === 'B' && CARDS[k].rarity === 'C' && CARDS[k].type !== 'unit' && CARDS[k].cost >= 6)
    .slice(0, 3);
  if (onlyHighTricks.length === 3) {
    const res = generatePack(onlyHighTricks, 'C');
    assert.equal(res.offer.length, 3);
    assert.equal(res.nextPool.length, 0);
  }
});

test('full 25-card singleton draft + burn pool + Evolution First-to-3 upgrades & cuts', () => {
  const run = newDraftRun({ targetWins: 3, now: 1000, noTimer: true });

  // Bot drafts Birds, manual drafts Pigs
  runBotDraftForSide(run, 'B', 1000);
  assert.equal(run.players.B.phase, 'ready');
  assert.equal(run.players.B.deck.length, 25);
  assert.equal(new Set(run.players.B.deck).size, 25);

  const bRarity = { C: 0, R: 0, L: 0 };
  for (const k of run.players.B.deck) {
    assert.equal(DRAFT_BANLIST_SET.has(k), false);
    bRarity[CARDS[k].rarity!] += 1;
  }
  assert.deepEqual(bRarity, { C: 15, R: 7, L: 3 });

  // Track every single card ever offered to Pigs to prove burn pool never repeats
  const seenByPigs = new Set<string>();
  const pPkgId = run.players.P.packageOptions[0];
  assert.ok(pickDraftPackage(run, 'P', pPkgId, 1000).ok);
  for (const k of run.players.P.deck) seenByPigs.add(k);

  for (let i = 0; i < INITIAL_PICK_SCHEDULE.length; i++) {
    const offer = [...run.players.P.currentOffer];
    assert.equal(offer.length, 3);
    for (const k of offer) {
      assert.equal(seenByPigs.has(k), false, `Burned card ${k} reappeared on pick ${i + 1}`);
      seenByPigs.add(k);
    }
    const res = pickDraftCard(run, 'P', offer[0], 1000 + i * 1000);
    assert.ok(res.ok);
    if (i === INITIAL_PICK_SCHEDULE.length - 1) {
      assert.equal(res.bothReady, true);
    }
  }
  assert.equal(run.players.P.deck.length, 25);
  assert.equal(new Set(run.players.P.deck).size, 25);

  // Run 4 games -> 3 upgrade rounds before Birds wins 3-1
  const winners: Side[] = ['B', 'P', 'B', 'B'];
  for (let g = 0; g < winners.length; g++) {
    markMatchStarted(run);
    const { seriesOver } = recordDraftMatchResult(run, winners[g]);
    if (g < winners.length - 1) {
      assert.equal(seriesOver, false);
      assert.equal(run.stage, 'post_game');
      assert.ok(beginUpgradePhase(run, 50_000 + g * 10_000));
      runBotDraftForSide(run, 'B', 50_000 + g * 10_000);
      assert.equal(run.players.B.phase, 'ready');
      // 25 + 3 - 2 = 26, 27, 28
      assert.equal(run.players.B.deck.length, 25 + g + 1);

      // Pigs do 3 upgrade picks (C, R, L) and cut 1 card
      for (const expectedR of ['C', 'R', 'L'] as const) {
        assert.equal(run.players.P.currentRarity, expectedR);
        const offer = [...run.players.P.currentOffer];
        for (const k of offer) {
          assert.equal(seenByPigs.has(k), false, `Burned card ${k} reappeared in upgrade ${g + 1}`);
          seenByPigs.add(k);
        }
        assert.ok(pickDraftCard(run, 'P', offer[0], 51_000 + g * 10_000).ok);
      }
      assert.equal(run.players.P.phase, 'upgrade_cut');
      assert.equal(run.players.P.timerCapMs, 60_000);
      // Fewer than 2 cuts must be rejected
      assert.equal(confirmDraftCuts(run, 'P', []).ok, false);
      assert.equal(confirmDraftCuts(run, 'P', [run.players.P.deck[0]]).ok, false);
      const cutRes = confirmDraftCuts(run, 'P', [run.players.P.deck[0], run.players.P.deck[1]]);
      assert.ok(cutRes.ok);
      assert.equal(cutRes.bothReady, true);
      assert.equal(run.players.P.deck.length, 25 + g + 1);
    } else {
      assert.equal(seriesOver, true);
      assert.equal(run.seriesWinner, 'B');
      assert.deepEqual(run.seriesScore, { B: 3, P: 1 });
    }
  }
});

test('PvP Fischer draft timer: 60s package, 30s start + 12s/pick capped at 30s, 60s mandatory cut auto-cut', () => {
  const t0 = 100_000;
  const run = newDraftRun({ targetWins: 2, now: t0, noTimer: false });
  assert.equal(run.players.B.timerCapMs, DRAFT_TIMERS.PACKAGE_MS);
  assert.equal(run.players.B.deadlineAt, t0 + 60_000);

  // Expire package timer -> auto-picks a package and sets 30s initial pick bank
  const tick1 = tickDraft(run, t0 + 60_500, 300);
  assert.equal(tick1.changed, true);
  assert.equal(run.players.B.phase, 'pick');
  assert.equal(run.players.B.deck.length, 5);
  assert.equal(run.players.B.deadlineAt, t0 + 60_000 + 30_000);

  // Pick manually after 25s spent (5s left) -> 5 + 12 = 17s bank
  const tPick1 = t0 + 60_000 + 25_000;
  assert.ok(pickDraftCard(run, 'B', run.players.B.currentOffer[0], tPick1).ok);
  assert.equal(run.players.B.deadlineAt, tPick1 + 17_000);

  // Pick manually immediately (17s left) -> min(30, 17 + 12) = 29s bank
  assert.ok(pickDraftCard(run, 'B', run.players.B.currentOffer[0], tPick1).ok);
  assert.equal(run.players.B.deadlineAt, tPick1 + 29_000);

  // Pick manually immediately (29s left) -> min(30, 29 + 12) = 30s cap!
  assert.ok(pickDraftCard(run, 'B', run.players.B.currentOffer[0], tPick1).ok);
  assert.equal(run.players.B.deadlineAt, tPick1 + 30_000);

  // Expire pick timer -> auto-picks random card and grants +12s for next pick!
  const expiry = run.players.B.deadlineAt!;
  const beforeDeckLen = run.players.B.deck.length;
  const tick2 = tickDraft(run, expiry + 400, 300);
  assert.equal(tick2.changed, true);
  assert.equal(run.players.B.deck.length, beforeDeckLen + 1);
  assert.equal(run.players.B.deadlineAt, expiry + 12_000);

  // View hides opponent's deck & offer
  const v = buildDraftView(run, 'B');
  assert.equal(v.targetWins, 2);
  assert.ok(v.opponent.statusText.startsWith('Opponent:'));
});

test('Survival of the fittest destroys all birds and pigs with strictly less Atk than target pig', () => {
  const S = E.newGame({
    deckB: [['red', 40]],
    deckP: [['minion_pig', 40]],
    now: 1000,
    noTimer: true,
  });
  S.phase = 'play';
  S.round = 6;
  S.eggs = { B: 6, P: 6 };
  S.maxEggs = { B: 6, P: 6 };
  S.turn = 'P';

  // Put units on board:
  // Pigs: lane 1 = 4|4 (target), lane 2 = 2|3 (should die), lane 3 = 4|2 (equal Atk -> survives)
  // Birds: lane 1 = 3|5 (should die), lane 2 = 5|2 (higher Atk -> survives), lane 3 = 1|4 (should die)
  S.players.P.lanes[0] = { uid: 101, key: 'knight_pig', token: false, atk: 4, hp: 4, tmpAtk: 0, stunRound: 0, pierce: false };
  S.players.P.lanes[1] = { uid: 102, key: 'minion_pig', token: false, atk: 2, hp: 3, tmpAtk: 0, stunRound: 0, pierce: false };
  S.players.P.lanes[2] = { uid: 103, key: 'pigtrooper', token: false, atk: 4, hp: 2, tmpAtk: 0, stunRound: 0, pierce: false };
  S.players.B.lanes[0] = { uid: 201, key: 'bomb', token: false, atk: 3, hp: 5, tmpAtk: 0, stunRound: 0, pierce: false };
  S.players.B.lanes[1] = { uid: 202, key: 'tony', token: false, atk: 5, hp: 2, tmpAtk: 0, stunRound: 0, pierce: false };
  S.players.B.lanes[2] = { uid: 203, key: 'red', token: false, atk: 1, hp: 4, tmpAtk: 0, stunRound: 0, pierce: false };

  const uid = ++S.uidc;
  S.players.P.hand = [{ uid, key: 'survival_of_the_fittest' }];

  const res = E.act(S, 'P', { type: 'play', uid, target: 'u:P:1' }, 1100);
  assert.equal(res.ok, true, res.ok ? undefined : res.error);

  // Target pig (4 Atk) and equal-Atk pig (4 Atk) survive; 2-Atk pig dies
  assert.ok(S.players.P.lanes[0], 'Target 4-Atk pig should survive');
  assert.equal(S.players.P.lanes[1], null, '2-Atk pig should be destroyed');
  assert.ok(S.players.P.lanes[2], '4-Atk pig (equal Atk) should survive');

  // 3-Atk and 1-Atk birds die; 5-Atk bird survives
  assert.equal(S.players.B.lanes[0], null, '3-Atk bird should be destroyed');
  assert.ok(S.players.B.lanes[1], '5-Atk bird should survive');
  assert.equal(S.players.B.lanes[2], null, '1-Atk bird should be destroyed');
});

test('PvP draft auto-continues from post_game to upgrade after 15 seconds while bot draft waits indefinitely', () => {
  const t0 = 50_000;
  // PvP run: autoContinuePostGame = true
  const pvpRun = newDraftRun({ targetWins: 2, now: t0, noTimer: false, autoContinuePostGame: true });
  assert.equal(typeof pvpRun.musicSeed, 'number');
  runBotDraftForSide(pvpRun, 'B', t0);
  runBotDraftForSide(pvpRun, 'P', t0);
  markMatchStarted(pvpRun);
  const res = recordDraftMatchResult(pvpRun, 'B', t0 + 10_000);
  assert.equal(res.seriesOver, false);
  assert.equal(pvpRun.stage, 'post_game');
  assert.equal(pvpRun.postGameDeadlineAt, t0 + 10_000 + DRAFT_TIMERS.POST_GAME_MS);
  assert.equal(nextDraftDeadline(pvpRun), t0 + 10_000 + 15_000);
  assert.equal(buildDraftView(pvpRun, 'B').postGameDeadlineAt, t0 + 25_000);

  // Before 15s: stays in post_game
  const earlyTick = tickDraft(pvpRun, t0 + 24_000, 0);
  assert.equal(earlyTick.enteredUpgrade, false);
  assert.equal(pvpRun.stage, 'post_game');

  // After 15s: automatically enters upgrade phase!
  const autoTick = tickDraft(pvpRun, t0 + 25_001, 0);
  assert.equal(autoTick.enteredUpgrade, true);
  assert.equal(pvpRun.stage, 'upgrade');
  assert.equal(pvpRun.postGameDeadlineAt, null);

  // Bot run: autoContinuePostGame = false -> no deadline, does not auto-continue
  const botRun = newDraftRun({ targetWins: 2, now: t0, noTimer: true, autoContinuePostGame: false });
  runBotDraftForSide(botRun, 'B', t0);
  runBotDraftForSide(botRun, 'P', t0);
  markMatchStarted(botRun);
  recordDraftMatchResult(botRun, 'B', t0 + 10_000);
  assert.equal(botRun.stage, 'post_game');
  assert.equal(botRun.postGameDeadlineAt, null);
  assert.equal(nextDraftDeadline(botRun), null);
  assert.equal(tickDraft(botRun, t0 + 100_000, 0).enteredUpgrade, false);
  assert.equal(botRun.stage, 'post_game');

  // Private PvP run with Disable turn timers (noTimer = true) must suppress ALL draft timers including post_game
  const noTimerPvp = newDraftRun({ targetWins: 2, now: t0, noTimer: true, autoContinuePostGame: true });
  assert.equal(noTimerPvp.players.B.deadlineAt, null);
  assert.equal(nextDraftDeadline(noTimerPvp), null);
  runBotDraftForSide(noTimerPvp, 'B', t0);
  runBotDraftForSide(noTimerPvp, 'P', t0);
  markMatchStarted(noTimerPvp);
  recordDraftMatchResult(noTimerPvp, 'B', t0 + 10_000);
  assert.equal(noTimerPvp.stage, 'post_game');
  assert.equal(noTimerPvp.postGameDeadlineAt, null);
  assert.equal(buildDraftView(noTimerPvp, 'B').postGameDeadlineAt, null);
  assert.equal(nextDraftDeadline(noTimerPvp), null);
  assert.equal(tickDraft(noTimerPvp, t0 + 100_000, 0).enteredUpgrade, false);
});

test('parseDraftTargetWins accepts 2, 3, 4, 5 and First-to-5 9-game Evolution Draft completes cleanly', () => {
  assert.equal(parseDraftTargetWins(2), 2);
  assert.equal(parseDraftTargetWins('3'), 3);
  assert.equal(parseDraftTargetWins('4'), 4);
  assert.equal(parseDraftTargetWins(5), 5);
  assert.equal(parseDraftTargetWins(1), 3);
  assert.equal(parseDraftTargetWins(6), 3);
  assert.equal(parseDraftTargetWins(undefined), 3);

  const run = newDraftRun({ targetWins: 5, now: 1000, noTimer: true });
  runBotDraftForSide(run, 'B', 1000);
  runBotDraftForSide(run, 'P', 1000);
  assert.equal(run.players.B.deck.length, 25);
  assert.equal(run.players.P.deck.length, 25);

  const winners: Side[] = ['B', 'P', 'B', 'P', 'B', 'P', 'B', 'P', 'B'];
  for (let g = 0; g < winners.length; g++) {
    markMatchStarted(run);
    const { seriesOver } = recordDraftMatchResult(run, winners[g]);
    if (g < winners.length - 1) {
      assert.equal(seriesOver, false);
      assert.ok(beginUpgradePhase(run, 10_000 + g * 5000));
      runBotDraftForSide(run, 'B', 10_000 + g * 5000);
      runBotDraftForSide(run, 'P', 10_000 + g * 5000);
      assert.equal(run.players.B.deck.length, 25 + g + 1);
      assert.equal(run.players.P.deck.length, 25 + g + 1);
      assert.equal(new Set(run.players.B.deck).size, run.players.B.deck.length);
      assert.equal(new Set(run.players.P.deck).size, run.players.P.deck.length);
    } else {
      assert.equal(seriesOver, true);
      assert.equal(run.seriesWinner, 'B');
      assert.deepEqual(run.seriesScore, { B: 5, P: 4 });
    }
  }
});


