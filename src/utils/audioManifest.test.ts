import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ALL_SERIES_IDS,
  BASE_HIT_SFX_POOL,
  BIRD_CHEER_SFX_POOL,
  DESTROY_SFX_POOL,
  GAME_OVER_SFX_IDS,
  LOW_HP_THRESHOLD,
  MAIN_MENU_THEME_IDS,
  MUSIC_MANIFEST,
  MUSIC_SERIES,
  OFFICIAL_AUDIO_BASE,
  PIG_CHEER_SFX_POOL,
  SFX_MANIFEST,
  SHIELDED_HIT_SFX_POOL,
  computeFadePlan,
  computeMultiTargetGainMultiplier,
  formatNowPlaying,
  getCombatTrackId,
  getMenuSideTrackId,
  getMulliganTrackId,
  getReactTrackId,
  getRoundTrackId,
  getUniqueSeriesTracks,
  getVictoryTrackIds,
  isLowHpState,
  pickNextMainMenuTheme,
  pickShuffledVariants,
  pickSyncedDraftTrackId,
  pickSyncedMulliganTrackId,
  pickSyncedSeriesId,
  pickSyncedVictoryTrackId,
  resolveMatchMusicRecord,
  saveMatchMusicRecord,
  type StorageLike,
} from './audioManifest';
import { buildCyanNotchPath, computeNotifCutoutMetrics } from './notifGeometry';
import {
  CARDS,
  act,
  newGame,
  takeEvents,
  type GameState,
  type Side,
} from '../game/engine';
import { DECKS } from '../game/decks';
import { isDeckEditorDirty } from '../components/CollectionPage';

function mkMatch(round = 6, t0 = 0): GameState {
  const S = newGame({ deckB: DECKS.B.list, deckP: DECKS.P.list, seed: 11, now: t0 });
  act(S, 'B', { type: 'mulligan', uids: [] }, t0 + 100);
  act(S, 'P', { type: 'mulligan', uids: [] }, t0 + 100);
  Object.assign(S, {
    round,
    turn: 'B' as Side,
    first: 'B' as Side,
    passed: { B: false, P: false },
    eggs: { B: round, P: round },
    maxEggs: { B: round, P: round },
  });
  S.players.B.hand = [];
  S.players.P.hand = [];
  takeEvents(S);
  return S;
}

const putUnitOn = (
  S: GameState,
  side: Side,
  lane: number,
  key: string,
  extra: Record<string, unknown> = {},
) => {
  const u = {
    uid: ++S.uidc,
    key,
    token: false,
    atk: CARDS[key].atk ?? 0,
    hp: CARDS[key].hp ?? 1,
    tmpAtk: 0,
    stunRound: 0,
    pierce: false,
    ...extra,
  };
  S.players[side].lanes[lane - 1] = u;
  return u;
};

const giveCard = (S: GameState, side: Side, key: string) => {
  const c = { uid: ++S.uidc, key };
  S.players[side].hand.push(c);
  return c.uid;
};

test('all 122 official MP3 assets exist on disk under public with valid gains and metadata', () => {
  const sfxEntries = Object.entries(SFX_MANIFEST);
  const musicEntries = Object.entries(MUSIC_MANIFEST);
  const gameOverSet = new Set<string>(GAME_OVER_SFX_IDS);

  assert.equal(sfxEntries.length, 42, 'expected 42 SFX entries (18 original + 6 cheers + 8 UI + coin_prize + 9 win/draw)');
  assert.equal(musicEntries.length, 81, 'expected 81 official music entries (59 original looping + 8 AB Go + 14 Main Menu themes)');

  for (const [id, entry] of sfxEntries) {
    const isAiStudioSfx = id.startsWith('ui_') || id === 'coin_prize';
    const isGameOverSfx = gameOverSet.has(id);
    const expectedPrefix = isAiStudioSfx
      ? '/assets/aistudio/'
      : isGameOverSfx
        ? `${OFFICIAL_AUDIO_BASE}/music/`
        : `${OFFICIAL_AUDIO_BASE}/sfx/`;
    assert.ok(
      entry.url.startsWith(expectedPrefix),
      `${id} should live in expected sfx directory (${expectedPrefix})`
    );
    assert.ok(Number.isFinite(entry.gain) && entry.gain > 0, `${id} gain should be positive finite`);
    assert.ok(Number.isFinite(entry.trimStartSec) && entry.trimStartSec >= 0, `${id} trimStartSec should be non-negative`);
    assert.ok(Number.isFinite(entry.activeDurationMs) && entry.activeDurationMs > 0, `${id} activeDurationMs should be positive`);
    const diskPath = path.resolve(process.cwd(), 'public', entry.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `missing SFX file on disk: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 0, `empty SFX file: ${diskPath}`);
  }

  for (const [id, entry] of musicEntries) {
    assert.ok(entry.url.startsWith(`${OFFICIAL_AUDIO_BASE}/music/`), `${id} should live in /official-audio/music/`);
    assert.ok(Number.isFinite(entry.gain) && entry.gain > 0, `${id} gain should be positive finite`);
    assert.equal(entry.loop, true, `${id} should loop as background music`);
    assert.ok(entry.game.trim().length > 0, `${id} must define source game`);
    assert.ok(entry.title.trim().length > 0, `${id} must define track title`);
    const diskPath = path.resolve(process.cwd(), 'public', entry.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `missing music file on disk: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 0, `empty music file: ${diskPath}`);
  }

  assert.ok(
    MUSIC_MANIFEST.angry_birds_star_wars_theme.introGainProfile,
    'Angry Birds Star Wars Theme should define introGainProfile to soften the loud brass intro',
  );
});

test('all 8 music series (including Angry Birds Go!) map rounds 1..9+ and Low HP accurately', () => {
  assert.equal(ALL_SERIES_IDS.length, 8);
  assert.ok(ALL_SERIES_IDS.includes('ab_go'));
  for (const series of ALL_SERIES_IDS) {
    assert.equal(MUSIC_SERIES[series].length, 9);
    const unique = getUniqueSeriesTracks(series);
    assert.ok(unique.length >= 3);
    for (const id of unique) {
      assert.ok(id in MUSIC_MANIFEST, `series ${series} references unknown track ${id}`);
    }
  }

  // Spot-check key cells from the original 7 series
  assert.equal(getRoundTrackId('ab_epic', 1, false), 'onwards_to_adventures');
  assert.equal(getRoundTrackId('ab_epic', 8, false), 'king_pig_and_his_manic_minions');
  assert.equal(getRoundTrackId('ab_epic', 2, true), 'king_pig_and_his_manic_minions');

  assert.equal(getRoundTrackId('ab_space', 1, false), 'interstellar_interlude');
  assert.equal(getRoundTrackId('ab_space', 3, false), 'interstellar_interlude');
  assert.equal(getRoundTrackId('ab_space', 4, false), 'orbital_overlord_showdown');
  assert.equal(getRoundTrackId('ab_space', 6, false), 'orbital_overlord_showdown');
  assert.equal(getRoundTrackId('ab_space', 7, false), 'planet_pursuit');
  assert.equal(getRoundTrackId('ab_space', 12, false), 'planet_pursuit');

  assert.equal(getRoundTrackId('ab_2', 5, false), 'chirp_valley_rumble');
  assert.equal(getRoundTrackId('ab_2', 6, false), 'piggie_dilly_circus');
  assert.equal(getRoundTrackId('ab_2', 7, false), 'mount_pork');
  assert.equal(getRoundTrackId('ab_2', 8, false), 'fight_and_flight');
  assert.equal(getRoundTrackId('ab_2', 1, true), 'fight_and_flight');

  // Verify complete Angry Birds Go! series ordering
  assert.equal(getRoundTrackId('ab_go', 1, false), 'hot_streak');
  assert.equal(getRoundTrackId('ab_go', 2, false), 'lets_breeze_away');
  assert.equal(getRoundTrackId('ab_go', 3, false), 'races_high');
  assert.equal(getRoundTrackId('ab_go', 4, false), 'training');
  assert.equal(getRoundTrackId('ab_go', 5, false), 'rocky_roads');
  assert.equal(getRoundTrackId('ab_go', 6, false), 'boss_battle');
  assert.equal(getRoundTrackId('ab_go', 7, false), 'the_big_stunt');
  assert.equal(getRoundTrackId('ab_go', 8, false), 'cobalt_plateau');
  assert.equal(getRoundTrackId('ab_go', 11, false), 'cobalt_plateau');
  assert.equal(getRoundTrackId('ab_go', 2, true), 'cobalt_plateau');
});

test('Main Menu 14-track theme pool rotates without repeating the previous theme', () => {
  assert.equal(MAIN_MENU_THEME_IDS.length, 14);
  assert.equal(new Set(MAIN_MENU_THEME_IDS).size, 14);
  for (const id of MAIN_MENU_THEME_IDS) {
    assert.ok(id in MUSIC_MANIFEST, `unknown main menu theme ${id}`);
    assert.equal(MUSIC_MANIFEST[id].loop, true, `main menu theme ${id} must loop`);
    assert.equal(MUSIC_MANIFEST[id].title, 'Main Theme', `main menu theme ${id} title must be "Main Theme"`);
  }

  // Rotation excludes previous track for every rng edge
  for (const prev of MAIN_MENU_THEME_IDS) {
    assert.notEqual(pickNextMainMenuTheme(prev, () => 0), prev);
    assert.notEqual(pickNextMainMenuTheme(prev, () => 0.5), prev);
    assert.notEqual(pickNextMainMenuTheme(prev, () => 0.9999), prev);
  }
});

test('formatNowPlaying formats source game and track title for all track categories', () => {
  assert.equal(formatNowPlaying(null), null);
  assert.equal(formatNowPlaying('react_1'), "Angry Birds Classic - Red's Mighty Feathers BGM");
  assert.equal(formatNowPlaying('react_4'), "Angry Birds Classic - Red's Mighty Feathers BGM");
  assert.equal(formatNowPlaying('hot_streak'), 'Angry Birds Go! - Hot Streak');
  assert.equal(formatNowPlaying('angry_birds_2_theme'), 'Angry Birds 2 - Main Theme');
  assert.equal(formatNowPlaying('angry_birds_go_theme'), 'Angry Birds Go! - Main Theme');
  assert.equal(
    formatNowPlaying('angry_birds_star_wars_theme'),
    'Angry Birds Star Wars - Main Theme',
  );
  // Win/Draw fanfares are SFX, not music tracks
  assert.ok('abc_birds_win_1' in SFX_MANIFEST && !('abc_birds_win_1' in MUSIC_MANIFEST));
  assert.ok('draw' in SFX_MANIFEST && !('draw' in MUSIC_MANIFEST));
  assert.ok('ui_gen_select' in SFX_MANIFEST);
});

test('low HP, Combat, React, Mulligan, MenuSide, Victory, and Cheer selectors follow guide rules', () => {
  assert.equal(LOW_HP_THRESHOLD, 5);
  assert.equal(isLowHpState(20, 6), false);
  assert.equal(isLowHpState(20, 5), true);
  assert.equal(isLowHpState(4, 18), true);

  assert.equal(getCombatTrackId(false), 'new_pork_city');
  assert.equal(getCombatTrackId(true), 'intermission');

  assert.equal(getReactTrackId(1), 'react_1');
  assert.equal(getReactTrackId(2), 'react_2');
  assert.equal(getReactTrackId(3), 'react_3');
  assert.equal(getReactTrackId(4), 'react_4');
  assert.equal(getReactTrackId(9), 'react_4');

  assert.equal(getMulliganTrackId('B'), 'the_hatchlings_match');
  assert.equal(getMulliganTrackId('P'), 'cake_race');
  assert.equal(getMenuSideTrackId('B'), 'my_fluffy_friends');
  assert.equal(getMenuSideTrackId('P'), 'building_contraptions');

  assert.equal(getVictoryTrackIds('B').length, 4);
  assert.equal(getVictoryTrackIds('P').length, 4);
  assert.deepEqual(getVictoryTrackIds('draw'), ['draw']);

  assert.equal(BIRD_CHEER_SFX_POOL.length, 3);
  assert.equal(PIG_CHEER_SFX_POOL.length, 3);
});

test('multi-target variant picking and logarithmic loudness scaling behave safely', () => {
  const picked3 = pickShuffledVariants(DESTROY_SFX_POOL, 3, () => 0.42);
  assert.equal(picked3.length, 3);
  assert.equal(new Set(picked3).size, 3, 'first 3 picks from 3-item pool must all be distinct');

  const picked4Shield = pickShuffledVariants(SHIELDED_HIT_SFX_POOL, 4, () => 0.17);
  assert.equal(picked4Shield.length, 4);
  assert.equal(new Set(picked4Shield).size, 4, 'first 4 picks from 4-item metal pool must all be distinct');

  const pickedBase = pickShuffledVariants(BASE_HIT_SFX_POOL, 2, () => 0.5);
  assert.equal(new Set(pickedBase).size, 2);

  const g1 = computeMultiTargetGainMultiplier(1);
  const g2 = computeMultiTargetGainMultiplier(2);
  const g3 = computeMultiTargetGainMultiplier(3);
  const g4 = computeMultiTargetGainMultiplier(4);
  const g20 = computeMultiTargetGainMultiplier(20);
  assert.equal(g1, 1);
  assert.ok(g2 > g1 && g3 > g2 && g4 > g3);
  assert.ok(g20 <= 1.85);
});

test('computeFadePlan obeys all curved fade & pause/resume timings including React splash delay & Main Menu', () => {
  assert.equal(computeFadePlan('fresh').fadeInMs, 50);

  const pauseForReact = computeFadePlan('pause_for_react');
  assert.equal(pauseForReact.fadeOutMs, 180);
  assert.equal(pauseForReact.pauseOutgoing, true);

  const enterReactDelayed = computeFadePlan('enter_react_after_splash');
  assert.equal(enterReactDelayed.fadeInMs, 220);
  assert.equal(enterReactDelayed.fadeOutMs, 0);

  const resumeMenu = computeFadePlan('resume_main_menu');
  assert.equal(resumeMenu.resumeIncoming, true);
  assert.equal(resumeMenu.fadeOutMs, 280);

  const enterDeckEditor = computeFadePlan('enter_deck_editor');
  assert.equal(enterDeckEditor.pauseOutgoing, true);

  const leaveReactResume = computeFadePlan('leave_react_resume');
  assert.equal(leaveReactResume.fadeOutMs, 300);
  assert.equal(leaveReactResume.startDelayMs, 150);
  assert.equal(leaveReactResume.fadeInMs, 400);
  assert.equal(leaveReactResume.resumeIncoming, true);

  const enterCombatSame = computeFadePlan('enter_combat', { pauseOutgoing: true });
  assert.equal(enterCombatSame.fadeOutMs, 300);
  assert.equal(enterCombatSame.startDelayMs, 100);
  assert.equal(enterCombatSame.fadeInMs, 50);
  assert.equal(enterCombatSame.pauseOutgoing, true);

  const leaveCombatResume = computeFadePlan('leave_combat_resume');
  assert.equal(leaveCombatResume.fadeOutMs, 450);
  assert.equal(leaveCombatResume.startDelayMs, 200);
  assert.equal(leaveCombatResume.fadeInMs, 450);
  assert.equal(leaveCombatResume.resumeIncoming, true);

  const leaveCombatFresh = computeFadePlan('leave_combat_fresh');
  assert.equal(leaveCombatFresh.fadeOutMs, 450);
  assert.equal(leaveCombatFresh.startDelayMs, 300);
  assert.equal(leaveCombatFresh.fadeInMs, 75);
  assert.equal(leaveCombatFresh.resumeIncoming, false);

  const emptyContinue = computeFadePlan('empty_combat_continue');
  assert.equal(emptyContinue.keepCurrentPlaying, true);

  const emptySwitch = computeFadePlan('empty_combat_switch');
  assert.equal(emptySwitch.fadeOutMs, 600);
  assert.equal(emptySwitch.startDelayMs, 400);
  assert.equal(emptySwitch.fadeInMs, 75);

  const gameOver = computeFadePlan('game_over');
  assert.equal(gameOver.fadeOutMs, 200);
  assert.equal(gameOver.fadeInMs, 0);
});

test('isDeckEditorDirty detects unsaved deck edits accurately', () => {
  const saved = {
    name: 'Red Rush',
    list: [
      ['red', 2],
      ['chuck', 1],
      ['bomb', 1],
    ] as [string, number][],
  };
  assert.equal(
    isDeckEditorDirty(
      {
        name: 'Red Rush',
        list: [
          ['bomb', 1],
          ['red', 2],
          ['chuck', 1],
        ],
      },
      saved,
    ),
    false,
  );
  assert.equal(
    isDeckEditorDirty(
      {
        name: 'Red Rush ',
        list: [
          ['red', 2],
          ['chuck', 1],
          ['bomb', 1],
        ],
      },
      saved,
    ),
    false,
  );
  assert.equal(
    isDeckEditorDirty(
      {
        name: 'Red Blitz',
        list: [
          ['red', 2],
          ['chuck', 1],
          ['bomb', 1],
        ],
      },
      saved,
    ),
    true,
  );
  assert.equal(
    isDeckEditorDirty(
      {
        name: 'Red Rush',
        list: [
          ['red', 1],
          ['chuck', 1],
          ['bomb', 1],
        ],
      },
      saved,
    ),
    true,
  );
  assert.equal(
    isDeckEditorDirty(
      {
        name: 'Red Rush',
        list: [
          ['red', 2],
          ['chuck', 1],
          ['bomb', 1],
          ['blues', 1],
        ],
      },
      saved,
    ),
    true,
  );
});

test('engine emits stun, recall, shielded (units + base), piercing, byEffect destroy, and sigilDestroy audio events', () => {
  const pigUnitKey = Object.keys(CARDS).find((k) => CARDS[k].side === 'P' && CARDS[k].type === 'unit' && !CARDS[k].shielded)!;
  const shieldedPigKey = Object.keys(CARDS).find((k) => CARDS[k].side === 'P' && CARDS[k].type === 'unit' && !!CARDS[k].shielded)!;
  const birdUnitKey = Object.keys(CARDS).find((k) => CARDS[k].side === 'B' && CARDS[k].type === 'unit' && !CARDS[k].shielded)!;
  assert.ok(pigUnitKey && shieldedPigKey && birdUnitKey);

  // 1. Stun event (Hard blow -> stuns target pig)
  {
    const S = mkMatch(4);
    putUnitOn(S, 'P', 1, pigUnitKey, { atk: 2, hp: 3 });
    const uid = giveCard(S, 'B', 'hard_blow');
    const res = act(S, 'B', { type: 'play', uid, target: 'u:P:1' }, 500);
    assert.equal(res.ok, true, 'error' in res ? res.error : undefined);
    const evs = takeEvents(S);
    assert.ok(evs.some((e) => e.k === 'stun' && e.side === 'P' && e.lane === 1), 'expected stun event');
  }

  // 2. Recall event (Pink potion -> recalls all pigs back to hand)
  {
    const S = mkMatch(7);
    putUnitOn(S, 'P', 2, pigUnitKey, { atk: 2, hp: 3 });
    const uid = giveCard(S, 'B', 'pink_potion');
    const res = act(S, 'B', { type: 'play', uid }, 500);
    assert.equal(res.ok, true, 'error' in res ? res.error : undefined);
    const evs = takeEvents(S);
    assert.ok(
      evs.some((e) => e.k === 'recall' && e.side === 'P' && e.lane === 2 && e.key === pigUnitKey),
      'expected recall event for recalled unit',
    );
  }

  // 3. Shielded hit event + Piercing hit + Lethal basehit
  {
    const S = mkMatch(6);
    S.players.P.hp = 2;
    putUnitOn(S, 'B', 1, birdUnitKey, { atk: 4, hp: 4, pierce: true });
    putUnitOn(S, 'P', 1, shieldedPigKey, { atk: 1, hp: 4 });
    act(S, 'B', { type: 'pass' }, 1000);
    act(S, 'P', { type: 'pass' }, 1100);
    if (S.phase === 'reactEntry') act(S, S.turn!, { type: 'react', enter: false }, 1200);
    const evs = takeEvents(S);
    const hitEv = evs.find((e) => e.k === 'hit' && e.side === 'P' && e.lane === 1);
    assert.ok(hitEv, 'expected hit event on shielded unit');
    assert.equal(hitEv.shielded, true, 'expected shielded flag on hit event');
    assert.equal(hitEv.piercing, true, 'expected piercing flag on hit event');

    const baseHitEv = evs.find((e) => e.k === 'basehit' && e.side === 'P');
    assert.ok(baseHitEv, 'expected piercing basehit event');
    assert.equal(baseHitEv.piercing, true, 'expected piercing flag on basehit');
    assert.equal(baseHitEv.lethal, true, 'expected lethal flag when base HP drops to 0');
  }

  // 3b. Normal HP<=0 combat death must NOT set byEffect
  {
    const S = mkMatch(6);
    putUnitOn(S, 'B', 1, birdUnitKey, { atk: 4, hp: 4 });
    putUnitOn(S, 'P', 1, pigUnitKey, { atk: 1, hp: 2 });
    act(S, 'B', { type: 'pass' }, 1000);
    act(S, 'P', { type: 'pass' }, 1100);
    if (S.phase === 'reactEntry') act(S, S.turn!, { type: 'react', enter: false }, 1200);
    const evs = takeEvents(S);
    const deathEv = evs.find((e) => e.k === 'destroy' && e.side === 'P' && e.lane === 1);
    assert.ok(deathEv, 'expected destroy event for HP<=0 unit death');
    assert.notEqual(deathEv.byEffect, true, 'HP<=0 death must NOT set byEffect');
  }

  // 4. Destroy effect (Hot chili) sets byEffect: true
  {
    const S = mkMatch(6);
    putUnitOn(S, 'P', 2, pigUnitKey, { atk: 2, hp: 5 });
    const uid = giveCard(S, 'B', 'hot_chili');
    const res = act(S, 'B', { type: 'play', uid, target: 'u:P:2' }, 500);
    assert.equal(res.ok, true, 'error' in res ? res.error : undefined);
    const evs = takeEvents(S);
    const destroyEv = evs.find((e) => e.k === 'destroy' && e.side === 'P' && e.lane === 2);
    assert.ok(destroyEv, 'expected destroy event from Hot chili');
    assert.equal(destroyEv.byEffect, true, 'Hot chili destroy effect must set byEffect: true');
  }

  // 5. Firefighter pigs hitting Altruistic Matilda + 2 birds + shielded Nest => 3 shielded unit hits + 1 shielded basehit (4 metal hits total)
  {
    const S = mkMatch(8);
    S.turn = 'P';
    S.first = 'P';
    putUnitOn(S, 'B', 1, 'altruistic_matilda', { atk: 2, hp: 6 });
    putUnitOn(S, 'B', 2, birdUnitKey, { atk: 2, hp: 4 });
    putUnitOn(S, 'B', 3, birdUnitKey, { atk: 2, hp: 4 });
    const uid = giveCard(S, 'P', 'firefighter_pigs');
    const res = act(S, 'P', { type: 'play', uid, lane: 1 }, 500);
    assert.equal(res.ok, true, 'error' in res ? res.error : undefined);
    const evs = takeEvents(S);
    const shieldedUnitHits = evs.filter((e) => e.k === 'hit' && e.side === 'B' && e.shielded === true);
    const shieldedBaseHit = evs.find((e) => e.k === 'basehit' && e.side === 'B' && e.shielded === true);
    assert.equal(shieldedUnitHits.length, 3, 'expected 3 shielded unit hits (Altruistic Matilda + 2 birds)');
    assert.ok(shieldedBaseHit, 'expected shielded basehit event on Nest protected by Altruistic Matilda');
  }

  // 6. Sigil countdown expiration emits sigilDestroy
  {
    const S = mkMatch(4);
    const cdSigilKey = Object.keys(CARDS).find(
      (k) =>
        CARDS[k].side === 'B' &&
        CARDS[k].type === 'sigil' &&
        CARDS[k].sigilType === 'countdown' &&
        typeof CARDS[k].countdown === 'number',
    );
    assert.ok(cdSigilKey, 'expected a countdown sigil card');
    S.players.B.sigils[0] = { uid: ++S.uidc, key: cdSigilKey, cd: 1, sigilType: 'countdown' };
    act(S, 'B', { type: 'pass' }, 1000);
    act(S, 'P', { type: 'pass' }, 1100);
    if (S.phase === 'reactEntry') act(S, S.turn!, { type: 'react', enter: false }, 1200);
    const evs = takeEvents(S);
    assert.ok(
      evs.some((e) => e.k === 'sigilDestroy' && e.side === 'B' && e.key === cdSigilKey),
      'expected sigilDestroy event when countdown sigil finishes counting down',
    );
  }
});

test('saved single-player match music preserves seriesId and reactCount across rejoin and reload', () => {
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
  };

  // First start for game A picks a series from rng
  const first = resolveMatchMusicRecord('g_101_1000', mockStorage, () => 0.65, 1000);
  assert.ok(ALL_SERIES_IDS.includes(first.seriesId));
  assert.equal(first.reactCount, 0);
  assert.equal(first.lastReactRound, null);

  // React 1 triggers on round 3
  saveMatchMusicRecord(
    'g_101_1000',
    { seriesId: first.seriesId, reactCount: 1, lastReactRound: 3 },
    mockStorage,
    2000,
  );

  // Rejoin / reload same gameId with a completely different rng must still restore exact same series & react state
  const rejoined = resolveMatchMusicRecord('g_101_1000', mockStorage, () => 0.01, 3000);
  assert.equal(rejoined.seriesId, first.seriesId);
  assert.equal(rejoined.reactCount, 1);
  assert.equal(rejoined.lastReactRound, 3);

  // A different gameId gets its own independent series selection
  const secondGame = resolveMatchMusicRecord('g_202_4000', mockStorage, () => 0.01, 4000);
  assert.notEqual(secondGame.seriesId, first.seriesId);
  assert.equal(secondGame.reactCount, 0);
});

test('computeNotifCutoutMetrics and buildCyanNotchPath produce valid non-overlapping folder notch geometry', () => {
  for (const w of [310, 420, 520]) {
    const m = computeNotifCutoutMetrics(w);
    assert.ok(m.tabW >= 102 && m.tabW <= 120);
    assert.equal(m.cutW, m.tabW + 6);
    assert.equal(m.cutH, 20);
    const d = buildCyanNotchPath(w, 102, m.cutW, m.cutH);
    assert.ok(d.startsWith('M 0 ') && d.endsWith(' Z'));
  }
});

test('synced PvP music selectors return identical tracks for both players sharing a musicSeed', () => {
  for (const seed of [1, 42, 987654, 123456789]) {
    const seriesA = pickSyncedSeriesId(seed);
    const seriesB = pickSyncedSeriesId(seed);
    assert.equal(seriesA, seriesB);
    assert.ok(ALL_SERIES_IDS.includes(seriesA));

    assert.equal(pickSyncedMulliganTrackId(seed), pickSyncedMulliganTrackId(seed));
    assert.ok(['the_hatchlings_match', 'cake_race'].includes(pickSyncedMulliganTrackId(seed)));

    assert.equal(pickSyncedDraftTrackId(seed), pickSyncedDraftTrackId(seed));
    assert.ok(['my_fluffy_friends', 'building_contraptions'].includes(pickSyncedDraftTrackId(seed)));

    assert.equal(pickSyncedVictoryTrackId('B', seed), pickSyncedVictoryTrackId('B', seed));
    assert.equal(pickSyncedVictoryTrackId('P', seed), pickSyncedVictoryTrackId('P', seed));
    assert.equal(pickSyncedVictoryTrackId('draw', seed), 'draw');
  }

  // resolveMatchMusicRecord honors forcedSeriesId even when storage/rng differ
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => { mem.set(k, v); },
  };
  const forced = resolveMatchMusicRecord('pvp_game_1', mockStorage, () => 0.1, 1000, 'ab_go');
  assert.equal(forced.seriesId, 'ab_go');
});


