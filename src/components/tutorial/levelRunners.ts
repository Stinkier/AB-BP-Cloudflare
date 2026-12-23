import type { Side } from '../../game/cards';
import { L1_SAY, L2_SAY } from './tutorialCopy';
import { BASE_ANIM, TUT_CARDS, type SpotlightState, type TutorialEngineState, type TutUnit } from './tutorialTypes';

export interface TutorialEngineApi {
  st: TutorialEngineState;
  getToken: () => number;
  say: (text: string, tap?: boolean) => void;
  clearPrompt: () => void;
  flashHint: (text: string) => void;
  syncBoards: () => void;
  clearBoardGuides: () => void;
  setGlowLanes: (lanes: number[]) => void;
  setTargetSlots: (slots: string[]) => void;
  setGlowSigilSlots: (slots: number[]) => void;
  setSpotlight: (s: SpotlightState | null) => void;
  spotlightHandKeys: (keys: string | string[]) => void;
  refreshActionButtons: (mode: 'inactive' | 'active' | 'reactChoice', forceLabel?: 'Pass' | 'Fight!') => void;
  waitMs: (baseMs: number, token?: number) => Promise<boolean>;
  triggerRoundPopup: (roundNum: number) => void;
  triggerReactSplash: () => Promise<boolean>;
  triggerCoinFlip: (first: Side) => void;
  makeUnit: (key: string, overrides?: Partial<Pick<TutUnit, 'atk' | 'hp' | 'baseAtk'>>) => TutUnit;
  setHandKeys: (keys: string[], playDraw?: boolean, sor?: boolean) => void;
  pushHandKey: (key: string, sor?: boolean) => void;
  removeHandKey: (key: string) => void;
  playBotAction: (
    action: 'play' | 'pass',
    lane?: number | null,
    cardKey?: string,
    overrides?: Partial<Pick<TutUnit, 'atk' | 'hp' | 'baseAtk'>>
  ) => Promise<boolean>;
  flashEnterUnit: (slotKey: string) => void;
  flashEnterSigil: (sigKey: string) => void;
  flashStatBoost: (slotKey: string, opts: { atk?: boolean; hp?: boolean }) => void;
  flashHpHit: (slotKeys: string[]) => void;
  spawnFloatDmg: (elId: string, amount: number, isBase?: boolean, isZero?: boolean, silent?: boolean) => void;
  spawnTrickPopup: (cardKey: string, targetElId: string | null) => void;
  spawnRecallAnimation: (entries: { lane: number; key: string }[]) => void;
  damageBase: (owner: 'me' | 'opp', amount: number, silent?: boolean) => number;
  discardUnit: (owner: 'me' | 'opp', lane: number, silent?: boolean) => void;
  destroyBatch: (targets: { owner: 'me' | 'opp'; lane: number }[], token: number) => Promise<boolean>;
  runCombat: (token: number) => Promise<boolean>;
  runBonusAttack: (lane: number, token: number) => Promise<boolean>;
  showEnd: (isWin: boolean) => void;
  setSwapMode: (active: boolean) => void;
  setRoundLabel: (label: string) => void;
  setSwapUi: (hand: string[], swapsLeft: number, introDone: boolean) => void;
  setBotHandCount: (n: number) => void;
  getEmptyBotLane: (excluded?: number[]) => number | null;
  getOpenPlayerLanes: () => number[];
  setAwaitingZoom: (cardKey: string, hint: string, selector: string | string[]) => void;
  setupRoundResources: (round: number) => void;
}

// =========================================================================
// LEVEL 1: GETTING STARTED
// =========================================================================

async function startL1Round2(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  st.round = 2;
  st.botHasPassed = false;
  api.clearBoardGuides();
  api.refreshActionButtons('inactive');
  api.triggerRoundPopup(2);
  api.clearPrompt();
  api.setHandKeys(['terence']);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
  st.botBoard[2] = api.makeUnit('pig');
  api.syncBoards();
  api.flashEnterUnit('opp:3');
  if (!(await api.waitMs(420, token))) return;
  st.processing = false;
  st.step = 'L1_R2_PLAY';
  api.say(L1_SAY.R2_PLAY);
  api.spotlightHandKeys('terence');
}

async function startL1Round3(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  st.round = 3;
  st.botHasPassed = false;
  api.clearBoardGuides();
  api.refreshActionButtons('inactive');
  api.triggerRoundPopup(3);
  api.clearPrompt();
  api.setHandKeys(['bomb']);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
  st.botBoard[3] = api.makeUnit('small_pig');
  api.syncBoards();
  api.flashEnterUnit('opp:4');
  if (!(await api.waitMs(420, token))) return;
  st.processing = false;
  st.step = 'L1_R3_PLAY';
  api.say(L1_SAY.R3_PLAY);
  api.spotlightHandKeys('bomb');
}

async function startL1Round4(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  st.round = 4;
  st.botHasPassed = false;
  api.clearBoardGuides();
  api.refreshActionButtons('inactive');
  api.triggerRoundPopup(4);
  api.clearPrompt();
  api.setHandKeys(['skateboard_red']);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
  st.botBoard[st.l1BombLane - 1] = api.makeUnit('rogue');
  api.syncBoards();
  api.flashEnterUnit(`opp:${st.l1BombLane}`);
  if (!(await api.waitMs(420, token))) return;
  st.processing = false;
  st.step = 'L1_R4_PLAY';
  api.say(L1_SAY.R4_PLAY);
  api.spotlightHandKeys('skateboard_red');
}

async function startL1Round5(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  st.round = 5;
  st.botHasPassed = false;
  api.clearBoardGuides();
  api.refreshActionButtons('inactive');
  api.triggerRoundPopup(5);
  api.clearPrompt();
  api.setHandKeys(['terence']);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
  // Place Large pig in the first lane occupied by a bird so an open lane (no bird, no pig) always remains for Terence.
  const largeLane = Math.min(st.l1BombLane, st.l1SkateLane);
  st.botBoard[largeLane - 1] = api.makeUnit('large_pig');
  api.syncBoards();
  api.flashEnterUnit(`opp:${largeLane}`);
  if (!(await api.waitMs(420, token))) return;
  st.processing = false;
  st.step = 'L1_R5_PLAY';
  api.say(L1_SAY.R5_PLAY);
  api.spotlightHandKeys('terence');
}

export async function advanceLevel1(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;

  switch (st.step) {
    case 'L1_START': {
      st.processing = true;
      st.round = 1;
      api.triggerRoundPopup(1);
      api.clearPrompt();
      api.setHandKeys(['red']);
      if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
      st.botBoard[1] = api.makeUnit('small_pig');
      api.syncBoards();
      api.flashEnterUnit('opp:2');
      if (!(await api.waitMs(420, token))) return;
      st.processing = false;
      st.step = 'L1_R1_PLAY';
      api.say(L1_SAY.R1_PLAY);
      api.spotlightHandKeys('red');
      break;
    }
    case 'L1_R1_COMBAT_1':
      st.step = 'L1_R1_COMBAT_2';
      api.setSpotlight({ selectors: ['#slot-opp-2 .badge-atk-house'], interactive: false });
      api.say(L1_SAY.R1_COMBAT_2, true);
      break;
    case 'L1_R1_COMBAT_2':
      st.step = 'L1_R1_COMBAT_3';
      api.setSpotlight({ selectors: ['#slot-me-2 .badge-hp'], interactive: false });
      api.say(L1_SAY.R1_COMBAT_3, true);
      break;
    case 'L1_R1_COMBAT_3':
      st.step = 'L1_R1_COMBAT_4';
      api.setSpotlight(null);
      api.say(L1_SAY.R1_COMBAT_4, true);
      break;
    case 'L1_R1_COMBAT_4':
      st.step = 'L1_R1_COMBAT_5';
      api.setSpotlight({ selectors: ['#slot-me-2 .badge-atk-house', '#slot-opp-2 .badge-hp'], interactive: false });
      api.say(L1_SAY.R1_COMBAT_5, true);
      break;
    case 'L1_R1_COMBAT_5':
      api.setSpotlight(null);
      if (!(await api.runCombat(token))) return;
      if (!(await api.waitMs(380, token))) return;
      await startL1Round2(api);
      break;
    case 'L1_R2_AFTER':
      await startL1Round3(api);
      break;
    case 'L1_R3_AFTER':
      await startL1Round4(api);
      break;
  }
}

export function handleL1HandClick(api: TutorialEngineApi, cardKey: string) {
  const { st } = api;
  if (st.step === 'L1_R1_PLAY' && cardKey === 'red') {
    st.selectedCardKey = cardKey;
    api.clearBoardGuides();
    api.setGlowLanes([2]);
  } else if (st.step === 'L1_R2_PLAY' && cardKey === 'terence') {
    st.selectedCardKey = cardKey;
    api.clearBoardGuides();
    api.setGlowLanes([3]);
  } else if (st.step === 'L1_R3_PLAY' && cardKey === 'bomb') {
    st.selectedCardKey = cardKey;
    api.clearBoardGuides();
    api.setGlowLanes([1, 2, 3]);
  } else if (st.step === 'L1_R4_PLAY' && cardKey === 'skateboard_red') {
    st.selectedCardKey = cardKey;
    api.clearBoardGuides();
    api.setGlowLanes([1, 2, 3].filter((l) => l !== st.l1BombLane));
  } else if (st.step === 'L1_R5_PLAY' && cardKey === 'terence') {
    st.selectedCardKey = cardKey;
    api.clearBoardGuides();
    api.setGlowLanes([1, 2, 3].filter((l) => !st.playerBoard[l - 1] && !st.botBoard[l - 1]));
  } else {
    api.flashHint('Follow the current step first!');
  }
}

export async function handleL1SlotClick(api: TutorialEngineApi, owner: 'me' | 'opp', lane: number) {
  const { st } = api;
  if (owner !== 'me') {
    api.flashHint('Play your bird on your side of the board!');
    return;
  }
  if (!st.selectedCardKey) {
    if (st.hand.length > 0) api.flashHint(`Tap ${TUT_CARDS[st.hand[0].key]?.name ?? 'your card'} first!`);
    return;
  }

  if (st.step === 'L1_R1_PLAY') {
    if (lane !== 2) {
      api.flashHint('Tap Lane 2 to block Small pig!');
      return;
    }
  } else if (st.step === 'L1_R2_PLAY') {
    if (lane !== 3) {
      api.flashHint('Tap Lane 3 to block Pig!');
      return;
    }
  } else if (st.step === 'L1_R3_PLAY') {
    if (lane === 4) {
      api.flashHint('That lane has a pig. Pick an open lane!');
      return;
    }
    st.l1BombLane = lane;
  } else if (st.step === 'L1_R4_PLAY') {
    if (lane === 4) {
      api.flashHint('That lane has a pig. Pick an open lane!');
      return;
    }
    if (st.playerBoard[lane - 1]) {
      api.flashHint('That lane is full. Pick an open lane!');
      return;
    }
    st.l1SkateLane = lane;
  } else if (st.step === 'L1_R5_PLAY') {
    if (st.botBoard[lane - 1] && !st.playerBoard[lane - 1]) {
      api.flashHint('That lane has a pig. Pick an open lane!');
      return;
    }
    if (st.playerBoard[lane - 1]) {
      api.flashHint('That lane is full. Pick an open lane!');
      return;
    }
  } else {
    return;
  }

  const cardKey = st.selectedCardKey;
  st.playerBoard[lane - 1] = api.makeUnit(cardKey);
  api.removeHandKey(cardKey);
  st.selectedCardKey = null;
  api.clearBoardGuides();
  api.syncBoards();
  api.flashEnterUnit(`me:${lane}`);

  const prevStep = st.step;
  if (!(await api.playBotAction('pass'))) return;

  if (prevStep === 'L1_R1_PLAY') {
    st.step = 'L1_R1_FIGHT';
    api.say(L1_SAY.R1_FIGHT);
  } else if (prevStep === 'L1_R2_PLAY') {
    st.step = 'L1_R2_FIGHT';
    api.say(L1_SAY.R2_FIGHT);
  } else if (prevStep === 'L1_R3_PLAY') {
    st.step = 'L1_R3_FIGHT';
    api.say(L1_SAY.R3_FIGHT);
  } else if (prevStep === 'L1_R4_PLAY') {
    st.step = 'L1_R4_FIGHT';
    api.say(L1_SAY.R4_FIGHT);
  } else if (prevStep === 'L1_R5_PLAY') {
    st.step = 'L1_R5_FIGHT';
    api.say(L1_SAY.R5_FIGHT);
  }
  api.refreshActionButtons('active', 'Fight!');
}

export async function handleL1PassClick(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;

  if (st.step === 'L1_R1_FIGHT') {
    api.refreshActionButtons('inactive');
    st.step = 'L1_R1_COMBAT_1';
    api.say(L1_SAY.R1_COMBAT_1, true);
  } else if (st.step === 'L1_R2_FIGHT') {
    if (!(await api.runCombat(token))) return;
    st.step = 'L1_R2_AFTER';
    api.say(L1_SAY.R2_AFTER, true);
  } else if (st.step === 'L1_R3_FIGHT') {
    if (!(await api.runCombat(token))) return;
    st.step = 'L1_R3_AFTER';
    api.say(L1_SAY.R3_AFTER, true);
  } else if (st.step === 'L1_R4_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL1Round5(api);
  } else if (st.step === 'L1_R5_FIGHT') {
    await api.runCombat(token);
  }
}

// =========================================================================
// LEVEL 2: RESOURCES & TOOLS
// =========================================================================

async function startL2Round2(api: TutorialEngineApi) {
  const { st } = api;
  api.setupRoundResources(2);
  st.step = 'L2_R2_FIRST';
  api.say(L2_SAY.R2_FIRST, true);
}

async function startL2Round3(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.setupRoundResources(3);
  api.pushHandKey('wingman', true);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
  st.processing = false;
  st.step = 'L2_R3_PASS';
  api.say(L2_SAY.R3_PASS);
  api.refreshActionButtons('active', 'Pass');
}

async function startL2Round4(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.setupRoundResources(4);
  api.pushHandKey('chuck', true);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
  st.processing = false;
  if (!(await api.playBotAction('play', 2, 'baby_pig'))) return;
  st.step = 'L2_R4_PLAY_W';
  api.say(L2_SAY.R4_PLAY_W);
  api.spotlightHandKeys('wingman');
}

async function startL2Round5(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.setupRoundResources(5);
  api.pushHandKey('duel_of_honor', true);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
  st.processing = false;
  st.step = 'L2_R5_PLAY_C';
  api.say(L2_SAY.R5_PLAY_C);
  api.spotlightHandKeys('chuck');
}

async function startL2Round6(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.setupRoundResources(6);
  api.pushHandKey('energize', true);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
  st.processing = false;
  if (!(await api.playBotAction('play', st.l2C, 'helmet_pig'))) return;
  st.step = 'L2_R6_ZOOM_HP';
  api.say(L2_SAY.R6_ZOOM_HP);
  api.setAwaitingZoom('helmet_pig', 'Press and hold Helmet pig first!', `#slot-opp-${st.l2C}`);
}

async function startL2Round7(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.setupRoundResources(7);
  api.pushHandKey('speed_chuck', true);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
  st.processing = false;
  st.step = 'L2_R7_ZOOM_SC';
  api.say(L2_SAY.R7_ZOOM_SC);
  const scCard = st.hand.find((h) => h.key === 'speed_chuck');
  api.setAwaitingZoom('speed_chuck', 'Press and hold Speed Chuck first!', scCard ? `#tut-hand-${scCard.uid}` : []);
}

async function startL2Round8(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.setupRoundResources(8);
  api.pushHandKey('allaka_bam', true);
  if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;

  // Pigs play Happy birthday! (6 Snouts) summoning 2 pigs <= 4 Snouts from discard
  st.botSnouts = Math.max(0, st.botSnouts - 6);
  api.spawnTrickPopup('happy_birthday', null);
  st.botDiscard = [...st.botDiscard, 'happy_birthday'];
  api.syncBoards();
  if (!(await api.waitMs(BASE_ANIM.TRICK, token))) return;

  // Pull 2 pigs costing <= 4 Snouts from botDiscard (prefer pig & small_pig or helmet_pig)
  const takeFromDiscard = (fallback: string) => {
    const idx = st.botDiscard.findIndex((k) => {
      const c = TUT_CARDS[k];
      return c && c.type === 'unit' && c.cost <= 4;
    });
    if (idx >= 0) {
      const [key] = st.botDiscard.splice(idx, 1);
      return key;
    }
    return fallback;
  };
  const pig1 = takeFromDiscard('pig');
  const pig2 = takeFromDiscard('small_pig');
  const openLane = [3, 4].find((l) => !st.botBoard[l - 1]) ?? 3;

  st.botBoard[st.l2T - 1] = api.makeUnit(pig1);
  api.syncBoards();
  api.flashEnterUnit(`opp:${st.l2T}`);
  if (!(await api.waitMs(420, token))) return;

  st.botBoard[openLane - 1] = api.makeUnit(pig2);
  api.syncBoards();
  api.flashEnterUnit(`opp:${openLane}`);
  if (!(await api.waitMs(420, token))) return;

  st.processing = false;
  st.step = 'L2_R8_HB';
  api.say(L2_SAY.R8_HB, true);
}

export async function advanceLevel2(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;

  switch (st.step) {
    case 'L2_START': {
      api.setupRoundResources(1);
      api.triggerCoinFlip('B');
      st.step = 'L2_R1_COIN';
      api.say(L2_SAY.R1_COIN, true);
      break;
    }
    case 'L2_R1_COIN': {
      st.processing = true;
      api.clearPrompt();
      api.pushHandKey('red', true);
      if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
      st.processing = false;
      st.step = 'L2_R1_ZOOM_RED';
      api.say(L2_SAY.R1_ZOOM_RED);
      const redCard = st.hand.find((h) => h.key === 'red');
      api.setAwaitingZoom('red', 'Press and hold Red first!', redCard ? `#tut-hand-${redCard.uid}` : []);
      break;
    }
    case 'L2_R2_FIRST': {
      st.processing = true;
      api.clearPrompt();
      api.pushHandKey('allaka_bam', true);
      if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
      st.processing = false;
      if (!(await api.playBotAction('play', 1, 'pig'))) return;
      st.step = 'L2_R2_ZOOM_AB';
      api.say(L2_SAY.R2_ZOOM_AB);
      const abCard = st.hand.find((h) => h.key === 'allaka_bam');
      api.setAwaitingZoom('allaka_bam', 'Press and hold Allaka-BAM first!', abCard ? `#tut-hand-${abCard.uid}` : []);
      break;
    }
    case 'L2_R2_TRICK_1':
      st.step = 'L2_R2_TRICK_2';
      api.say(L2_SAY.R2_TRICK_2, true);
      break;
    case 'L2_R2_TRICK_2':
      st.step = 'L2_R2_PLAY_AB';
      api.say(L2_SAY.R2_PLAY_AB);
      api.spotlightHandKeys('allaka_bam');
      break;
    case 'L2_R2_AFTER_AB': {
      if (!(await api.playBotAction('pass'))) return;
      st.step = 'L2_R2_FIGHT';
      api.say(L2_SAY.R2_FIGHT);
      api.refreshActionButtons('active', 'Fight!');
      break;
    }
    case 'L2_R3_AFTER_PASS': {
      if (!(await api.playBotAction('play', 1, 'baby_pig'))) return;
      if (!(await api.playBotAction('pass'))) return;
      if (!(await api.runCombat(token))) return;
      if (!(await api.waitMs(380, token))) return;
      await startL2Round4(api);
      break;
    }
    case 'L2_R5_DUEL_INFO':
      st.step = 'L2_R5_PLAY_DUEL';
      api.say(L2_SAY.R5_PLAY_DUEL);
      api.spotlightHandKeys('duel_of_honor');
      break;
    case 'L2_R6_SHIELDED': {
      st.step = 'L2_R6_ZOOM_EN';
      api.say(L2_SAY.R6_ZOOM_EN);
      const enCard = st.hand.find((h) => h.key === 'energize');
      api.setAwaitingZoom('energize', 'Press and hold Energize first!', enCard ? `#tut-hand-${enCard.uid}` : []);
      break;
    }
    case 'L2_R6_SIGIL_1':
      st.step = 'L2_R6_SIGIL_2';
      api.say(L2_SAY.R6_SIGIL_2, true);
      break;
    case 'L2_R6_SIGIL_2':
      st.step = 'L2_R6_PLAY_EN';
      api.say(L2_SAY.R6_PLAY_EN);
      api.spotlightHandKeys('energize');
      break;
    case 'L2_R7_PIERCING':
      st.step = 'L2_R7_PLAY_SC';
      api.say(L2_SAY.R7_PLAY_SC);
      api.spotlightHandKeys('speed_chuck');
      break;
    case 'L2_R8_HB':
      st.step = 'L2_R8_AB_INFO';
      api.say(L2_SAY.R8_AB_INFO, true);
      break;
    case 'L2_R8_AB_INFO':
      st.step = 'L2_R8_PLAY_AB';
      api.say(L2_SAY.R8_PLAY_AB);
      api.spotlightHandKeys('allaka_bam');
      break;
  }
}

export function handleL2ZoomClosed(api: TutorialEngineApi, closedFor: string) {
  const { st } = api;
  if (st.step === 'L2_R1_ZOOM_RED' && closedFor === 'red') {
    st.step = 'L2_R1_PLAY_RED';
    api.say(L2_SAY.R1_PLAY_RED);
    api.spotlightHandKeys('red');
  } else if (st.step === 'L2_R2_ZOOM_AB' && closedFor === 'allaka_bam') {
    st.step = 'L2_R2_TRICK_1';
    api.say(L2_SAY.R2_TRICK_1, true);
  } else if (st.step === 'L2_R6_ZOOM_HP' && closedFor === 'helmet_pig') {
    st.step = 'L2_R6_SHIELDED';
    api.say(L2_SAY.R6_SHIELDED, true);
  } else if (st.step === 'L2_R6_ZOOM_EN' && closedFor === 'energize') {
    st.step = 'L2_R6_SIGIL_1';
    api.say(L2_SAY.R6_SIGIL_1, true);
  } else if (st.step === 'L2_R7_ZOOM_SC' && closedFor === 'speed_chuck') {
    st.step = 'L2_R7_PIERCING';
    api.say(L2_SAY.R7_PIERCING, true);
  }
}

export function handleL2HandClick(api: TutorialEngineApi, cardKey: string) {
  const { st } = api;
  if (st.step === 'L2_R1_PLAY_RED' && cardKey === 'red') {
    st.selectedCardKey = 'red';
    api.clearBoardGuides();
    api.setGlowLanes([2]);
  } else if (st.step === 'L2_R2_PLAY_AB' && cardKey === 'allaka_bam') {
    st.trickContext = { active: true, type: 'allaka_bam_l2_r2', step: 1, target1: null };
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setTargetSlots(['bot-1']);
  } else if (st.step === 'L2_R3_PASS') {
    api.flashHint('Not enough Eggs!');
  } else if (st.step === 'L2_R4_PLAY_W') {
    if (cardKey === 'chuck') {
      api.flashHint('Chuck costs 5 Eggs!');
      return;
    }
    if (cardKey === 'wingman') {
      st.selectedCardKey = 'wingman';
      api.clearBoardGuides();
      api.setGlowLanes([3, 4]);
    }
  } else if (st.step === 'L2_R5_PLAY_C') {
    if (cardKey === 'chuck') {
      st.selectedCardKey = 'chuck';
      api.clearBoardGuides();
      api.setGlowLanes([st.l2C]);
    } else {
      api.flashHint('Tap Chuck first!');
    }
  } else if (st.step === 'L2_R5_PLAY_DUEL' && cardKey === 'duel_of_honor') {
    st.trickContext = { active: true, type: 'duel_of_honor', step: 1, target1: null };
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setTargetSlots([`player-${st.l2C}`]);
  } else if (st.step === 'L2_R6_PLAY_EN' && cardKey === 'energize') {
    st.trickContext = { active: true, type: 'energize', step: 1, target1: null };
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setGlowLanes([1, 2]);
  } else if (st.step === 'L2_R7_PLAY_SC' && cardKey === 'speed_chuck') {
    st.selectedCardKey = 'speed_chuck';
    api.clearBoardGuides();
    api.setGlowLanes([3, 4]);
  } else if (st.step === 'L2_R8_PLAY_AB' && cardKey === 'allaka_bam') {
    st.trickContext = { active: true, type: 'allaka_bam_l2_r8', step: 1, target1: null };
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setTargetSlots([1, 2, 3, 4].filter((l) => !!st.botBoard[l - 1]).map((l) => `bot-${l}`));
  } else {
    api.flashHint('Follow the current step first!');
  }
}

export async function handleL2SlotClick(api: TutorialEngineApi, owner: 'me' | 'opp', lane: number) {
  const token = api.getToken();
  const { st } = api;

  if (st.trickContext.active) {
    const ctx = st.trickContext;
    if (ctx.type === 'allaka_bam_l2_r2') {
      if (owner === 'opp' && lane === 1 && st.botBoard[0]) {
        st.processing = true;
        st.trickContext = { active: false, type: '', step: 0, target1: null };
        api.clearBoardGuides();
        api.spawnTrickPopup('allaka_bam', 'slot-opp-1');
        api.spawnFloatDmg('slot-opp-1', 2, false);
        api.damageBase('opp', 2);
        st.botBoard[0].hp = Math.max(0, st.botBoard[0].hp - 2);
        st.playerDiscard = [...st.playerDiscard, 'allaka_bam'];
        api.removeHandKey('allaka_bam');
        st.currentEggs -= 2;
        api.syncBoards();
        if (!(await api.waitMs(350, token))) return;
        if (!(await api.destroyBatch([{ owner: 'opp', lane: 1 }], token))) return;
        st.processing = false;
        st.step = 'L2_R2_AFTER_AB';
        api.say(L2_SAY.R2_AFTER_AB, true);
      } else {
        api.flashHint('Choose the new Pig in Lane 1!');
      }
      return;
    }

    if (ctx.type === 'duel_of_honor') {
      if (ctx.step === 1) {
        if (owner === 'me' && lane === st.l2C) {
          ctx.step = 2;
          ctx.target1 = lane;
          api.setTargetSlots([`bot-${st.l2C}`]);
        } else {
          api.flashHint('Pick Chuck for this duel!');
        }
      } else if (ctx.step === 2) {
        if (owner === 'opp' && lane === st.l2C && st.botBoard[lane - 1] && st.playerBoard[lane - 1]) {
          st.processing = true;
          st.trickContext = { active: false, type: '', step: 0, target1: null };
          api.clearBoardGuides();
          const pU = st.playerBoard[lane - 1]!;
          const bU = st.botBoard[lane - 1]!;
          api.spawnTrickPopup('duel_of_honor', `slot-opp-${lane}`);
          api.spawnFloatDmg(`slot-me-${lane}`, bU.atk, false);
          api.spawnFloatDmg(`slot-opp-${lane}`, pU.atk, false);
          pU.hp = Math.max(0, pU.hp - bU.atk);
          bU.hp = Math.max(0, bU.hp - pU.atk);
          api.flashHpHit([`me:${lane}`]);
          st.playerDiscard = [...st.playerDiscard, 'duel_of_honor'];
          api.removeHandKey('duel_of_honor');
          api.syncBoards();
          if (!(await api.waitMs(360, token))) return;
          if (!(await api.destroyBatch([{ owner: 'opp', lane }], token))) return;
          st.processing = false;
          if (!(await api.playBotAction('play', st.l2W, 'baby_pig'))) return;
          st.step = 'L2_R5_PASS';
          api.say(L2_SAY.R5_PASS);
          api.refreshActionButtons('active', 'Pass');
        } else {
          api.flashHint('Pick the Pig in front of Chuck!');
        }
      }
      return;
    }

    if (ctx.type === 'energize') {
      if (owner === 'me' && (lane === 1 || lane === 2) && !st.playerBoard[lane - 1]) {
        st.l2T = lane;
        st.l2B = lane === 1 ? 2 : 1;
        st.playerBoard[lane - 1] = api.makeUnit('bird_2_3');
        st.playerSigils[0] = { uid: Date.now(), key: 'energize', cd: 1 };
        api.removeHandKey('energize');
        st.currentEggs -= 5;
        st.trickContext = { active: false, type: '', step: 0, target1: null };
        api.clearBoardGuides();
        api.syncBoards();
        api.flashEnterUnit(`me:${lane}`);
        api.flashEnterSigil('me:0');
        if (!(await api.playBotAction('play', st.l2W, 'pig'))) return;
        st.step = 'L2_R6_PASS';
        api.say(L2_SAY.R6_PASS);
        api.refreshActionButtons('active', 'Pass');
      } else {
        api.flashHint('Tap Lane 1 or 2 to place the 2|3 bird!');
      }
      return;
    }

    if (ctx.type === 'allaka_bam_l2_r8') {
      if (owner === 'opp' && st.botBoard[lane - 1]) {
        st.processing = true;
        st.trickContext = { active: false, type: '', step: 0, target1: null };
        api.clearBoardGuides();
        const bU = st.botBoard[lane - 1]!;
        const isShielded = TUT_CARDS[bU.key]?.traits.includes('shielded');
        const unitDmg = Math.max(0, 2 - (isShielded ? 1 : 0));
        api.spawnTrickPopup('allaka_bam', `slot-opp-${lane}`);
        api.spawnFloatDmg(`slot-opp-${lane}`, unitDmg, false);
        const dur = api.damageBase('opp', 2);
        bU.hp = Math.max(0, bU.hp - unitDmg);
        st.playerDiscard = [...st.playerDiscard, 'allaka_bam'];
        api.removeHandKey('allaka_bam');
        st.currentEggs -= 2;
        api.syncBoards();
        if (!(await api.waitMs(Math.max(450, dur), token))) return;
        if (bU.hp <= 0) {
          if (!(await api.destroyBatch([{ owner: 'opp', lane }], token))) return;
        }
        st.processing = false;
        api.showEnd(true);
      } else {
        api.flashHint('Tap any Pig to cast Allaka-BAM!');
      }
      return;
    }
    return;
  }

  // Standard unit placement in Level 2
  if (owner !== 'me' || !st.selectedCardKey) {
    if (st.selectedCardKey) api.flashHint('Pick a lane on your side of the board!');
    return;
  }

  if (st.step === 'L2_R1_PLAY_RED') {
    if (lane !== 2) {
      api.flashHint('Tap Lane 2 to play Red!');
      return;
    }
    st.currentEggs -= 1;
    st.playerBoard[1] = api.makeUnit('red');
    api.removeHandKey('red');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit('me:2');
    if (!(await api.playBotAction('play', 2, 'small_pig'))) return;
    st.step = 'L2_R1_PASS';
    api.say(L2_SAY.R1_PASS);
    api.refreshActionButtons('active', 'Pass');
  } else if (st.step === 'L2_R4_PLAY_W') {
    if (lane === 1 || lane === 2) {
      api.flashHint('Wingman is too strong to waste blocking Baby pig! Pick an open lane.');
      return;
    }
    st.l2W = lane;
    st.l2C = lane === 3 ? 4 : 3;
    st.currentEggs -= 4;
    st.playerBoard[lane - 1] = api.makeUnit('wingman');
    api.removeHandKey('wingman');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L2_R4_FIGHT';
    api.say(L2_SAY.R4_FIGHT);
    api.refreshActionButtons('active', 'Fight!');
  } else if (st.step === 'L2_R5_PLAY_C') {
    if (lane !== st.l2C) {
      api.flashHint('Tap the other open lane for Chuck!');
      return;
    }
    st.currentEggs -= 5;
    st.playerBoard[lane - 1] = api.makeUnit('chuck');
    api.removeHandKey('chuck');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('play', st.l2C, 'pig'))) return;
    st.step = 'L2_R5_DUEL_INFO';
    api.say(L2_SAY.R5_DUEL_INFO, true);
  } else if (st.step === 'L2_R7_PLAY_SC') {
    if (lane === st.l2B) {
      api.flashHint('That lane has a pig. Pick an open lane!');
      return;
    }
    if (lane === st.l2T) {
      api.flashHint('That lane already has a bird. Pick an open lane!');
      return;
    }
    st.l2SpeedChuckLane = lane;
    st.currentEggs -= 7;
    st.playerBoard[lane - 1] = api.makeUnit('speed_chuck');
    api.removeHandKey('speed_chuck');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('play', lane, 'brute'))) return;
    st.step = 'L2_R7_PASS';
    api.say(L2_SAY.R7_PASS);
    api.refreshActionButtons('active', 'Pass');
  }
}

export async function handleL2PassClick(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;

  if (st.step === 'L2_R1_PASS') {
    if (!(await api.playBotAction('pass'))) return;
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL2Round2(api);
  } else if (st.step === 'L2_R2_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL2Round3(api);
  } else if (st.step === 'L2_R3_PASS') {
    api.refreshActionButtons('inactive');
    st.step = 'L2_R3_AFTER_PASS';
    api.say(L2_SAY.R3_AFTER_PASS, true);
  } else if (st.step === 'L2_R4_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL2Round5(api);
  } else if (st.step === 'L2_R5_PASS') {
    if (!(await api.playBotAction('pass'))) return;
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL2Round6(api);
  } else if (st.step === 'L2_R6_PASS') {
    if (!(await api.playBotAction('pass'))) return;
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL2Round7(api);
  } else if (st.step === 'L2_R7_PASS') {
    if (!(await api.playBotAction('pass'))) return;
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL2Round8(api);
  }
}
