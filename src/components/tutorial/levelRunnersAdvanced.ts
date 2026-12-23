import { L3_SAY, L4_SAY } from './tutorialCopy';
import type { TutorialEngineApi } from './levelRunners';
import { BASE_ANIM, TUT_CARDS } from './tutorialTypes';

// =========================================================================
// LEVEL 3: ABILITIES & TRAITS
// =========================================================================

async function startL3Round(api: TutorialEngineApi, round: number) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.setupRoundResources(round);

  if (round === 1) {
    api.pushHandKey('vengeful_crest', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    st.step = 'L3_R1_PLAY_RED';
    api.say(L3_SAY.R1_PLAY_RED);
    api.spotlightHandKeys('red');
  } else if (round === 2) {
    api.pushHandKey('whip_up', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    const pigLane = api.getEmptyBotLane([st.l3R1Lane]) ?? 2;
    st.l3R2PigLane = pigLane;
    st.processing = false;
    if (!(await api.playBotAction('play', pigLane, 'pig'))) return;
    st.step = 'L3_R2_PLAY_LUCA';
    api.say(L3_SAY.R2_PLAY_LUCA);
    api.spotlightHandKeys('luca');
  } else if (round === 3) {
    api.pushHandKey('hatchling_silver', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    st.step = 'L3_R3_PLAY_TERENCE';
    api.say(L3_SAY.R3_PLAY_TERENCE);
    api.spotlightHandKeys('terence');
  } else if (round === 4) {
    api.pushHandKey('santa_terence', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    // Rally triggers: Thundercracker gains +1 Atk -> 2|2
    const tc = st.botBoard[st.l3L2 - 1];
    if (tc) {
      tc.atk += 1;
      api.syncBoards();
      api.flashStatBoost(`opp:${st.l3L2}`, { atk: true });
      if (!(await api.waitMs(550, token))) return;
    }
    const beamerLane = api.getEmptyBotLane([st.l3L1, st.l3L2]) ?? 3;
    st.l3L3 = beamerLane;
    st.processing = false;
    if (!(await api.playBotAction('play', beamerLane, 'beamer_pig'))) return;
    st.step = 'L3_R4_ZOOM_BEAMER';
    api.say(L3_SAY.R4_ZOOM_BEAMER);
    api.setAwaitingZoom('beamer_pig', 'Press and hold Beamer pig first!', `#slot-opp-${beamerLane}`);
  } else if (round === 5) {
    api.pushHandKey('terence', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    // Rally triggers: Thundercracker gains +1 Atk -> 3|2
    const tc = st.botBoard[st.l3L2 - 1];
    if (tc) {
      tc.atk += 1;
      api.syncBoards();
      api.flashStatBoost(`opp:${st.l3L2}`, { atk: true });
      if (!(await api.waitMs(550, token))) return;
    }
    st.processing = false;
    st.step = 'L3_R5_CREST_INFO';
    api.say(L3_SAY.R5_CREST_INFO, true);
  } else if (round === 6) {
    // Normal draw (vincent) + Postman pig Rally draw (luca)
    api.pushHandKey('vincent', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    api.pushHandKey('luca', false);
    if (!(await api.waitMs(BASE_ANIM.DRAW, token))) return;
    st.processing = false;
    if (!(await api.playBotAction('play', st.l3L3, 'large_pig'))) return;
    st.step = 'L3_R6_PLAY_TERENCE';
    api.say(L3_SAY.R6_PLAY_TERENCE);
    api.spotlightHandKeys('terence');
  } else if (round === 7) {
    // Normal draw (allaka_bam) + Postman pig Rally draw (bomb)
    api.pushHandKey('allaka_bam', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    api.pushHandKey('bomb', false);
    if (!(await api.waitMs(BASE_ANIM.DRAW, token))) return;
    st.processing = false;
    st.step = 'L3_R7_PLAY_LUCA';
    api.say(L3_SAY.R7_PLAY_LUCA);
    api.spotlightHandKeys('luca');
  }
}

export async function advanceLevel3(api: TutorialEngineApi) {
  const { st } = api;

  switch (st.step) {
    case 'L3_OH_INTRO':
      st.swapIntroDone = true;
      st.step = 'L3_OH_SWAP_1';
      api.setSwapUi([...st.swapHand], st.swapsLeft, true);
      api.say(L3_SAY.OH_SWAP_1);
      break;
    case 'L3_OH_COIN':
      await startL3Round(api, 1);
      break;
    case 'L3_R1_PLAY_INFO':
      st.step = 'L3_R1_PASS';
      api.say(L3_SAY.R1_PASS);
      api.refreshActionButtons('active', 'Pass');
      break;
    case 'L3_R3_RALLY_INFO':
      st.step = 'L3_R3_PASS';
      api.say(L3_SAY.R3_PASS);
      api.refreshActionButtons('active', 'Pass');
      break;
    case 'L3_R4_GUARD_INFO': {
      st.step = 'L3_R4_ZOOM_HS';
      api.say(L3_SAY.R4_ZOOM_HS);
      const hsCard = st.hand.find((h) => h.key === 'hatchling_silver');
      api.setAwaitingZoom('hatchling_silver', 'Press and hold Hatchling Silver first!', hsCard ? `#tut-hand-${hsCard.uid}` : []);
      break;
    }
    case 'L3_R4_FINALE_INFO':
      st.step = 'L3_R4_PLAY_HS';
      api.say(L3_SAY.R4_PLAY_HS);
      api.spotlightHandKeys('hatchling_silver');
      break;
    case 'L3_R5_CREST_INFO':
      st.step = 'L3_R5_PLAY_CREST';
      api.say(L3_SAY.R5_PLAY_CREST);
      api.spotlightHandKeys('vengeful_crest');
      break;
    case 'L3_R5_PM_INFO':
      st.step = 'L3_R5_PLAY_STELLA';
      api.say(L3_SAY.R5_PLAY_STELLA);
      api.spotlightHandKeys('stella');
      break;
    case 'L3_R5_AFTER':
      await startL3Round(api, 6);
      break;
  }
}

export function handleL3SwapCard(api: TutorialEngineApi, idx: number): boolean {
  const { st } = api;
  if (!st.swapIntroDone) {
    api.flashHint('Tap the box above to continue first!');
    return false;
  }
  const key = st.swapHand[idx];
  const isHighCost = key === 'mighty_eagle' || key === 'flood_of_hatchlings' || key === 'speed_chuck';

  if (st.step === 'L3_OH_SWAP_1') {
    if (key !== 'mighty_eagle' && key !== 'flood_of_hatchlings') {
      api.flashHint('Keep Red and Luca! Swap Mighty Eagle or Flood of Hatchlings.');
      return false;
    }
    st.swapHand[idx] = 'speed_chuck';
    st.swapsLeft = 2;
    st.l3SwapCount = 1;
    st.step = 'L3_OH_SWAP_2';
    api.setSwapUi([...st.swapHand], st.swapsLeft, true);
    api.say(L3_SAY.OH_SWAP_2);
    return true;
  }

  if (st.step === 'L3_OH_SWAP_2') {
    if (!isHighCost) {
      api.flashHint('Swap Speed Chuck and your other 7+ card!');
      return false;
    }
    const replacement = st.l3SwapCount === 1 ? 'terence' : 'stella';
    st.swapHand[idx] = replacement;
    st.l3SwapCount += 1;
    st.swapsLeft = Math.max(0, 3 - st.l3SwapCount);
    api.setSwapUi([...st.swapHand], st.swapsLeft, true);
    if (st.l3SwapCount >= 3) {
      st.step = 'L3_OH_DONE';
      api.say(L3_SAY.OH_DONE);
    }
    return true;
  }

  api.flashHint('Tap Done to keep your opening hand!');
  return false;
}

export function handleL3SwapDone(api: TutorialEngineApi) {
  const { st } = api;
  if (st.step !== 'L3_OH_DONE') {
    api.flashHint('Swap your expensive cards first!');
    return;
  }
  api.setSwapMode(false);
  api.setRoundLabel('Round 1');
  api.setHandKeys([...st.swapHand], false, false);
  api.triggerCoinFlip('B');
  st.step = 'L3_OH_COIN';
  api.say(L3_SAY.OH_COIN, true);
}

export function handleL3ZoomClosed(api: TutorialEngineApi, closedFor: string) {
  const { st } = api;
  if (st.step === 'L3_R1_ZOOM_STICK' && closedFor === 'stick_pig') {
    st.step = 'L3_R1_PLAY_INFO';
    api.say(L3_SAY.R1_PLAY_INFO, true);
  } else if (st.step === 'L3_R3_ZOOM_TC' && closedFor === 'small_pig_thundercracker') {
    st.step = 'L3_R3_RALLY_INFO';
    api.say(L3_SAY.R3_RALLY_INFO, true);
  } else if (st.step === 'L3_R4_ZOOM_BEAMER' && closedFor === 'beamer_pig') {
    st.step = 'L3_R4_GUARD_INFO';
    api.say(L3_SAY.R4_GUARD_INFO, true);
  } else if (st.step === 'L3_R4_ZOOM_HS' && closedFor === 'hatchling_silver') {
    st.step = 'L3_R4_FINALE_INFO';
    api.say(L3_SAY.R4_FINALE_INFO, true);
  } else if (st.step === 'L3_R5_ZOOM_PM' && closedFor === 'postman_pig') {
    st.step = 'L3_R5_PM_INFO';
    api.say(L3_SAY.R5_PM_INFO, true);
  }
}

export function handleL3HandClick(api: TutorialEngineApi, cardKey: string) {
  const { st } = api;
  if (st.step === 'L3_R1_PLAY_RED' && cardKey === 'red') {
    st.selectedCardKey = 'red';
    api.clearBoardGuides();
    api.setGlowLanes(api.getOpenPlayerLanes());
  } else if (st.step === 'L3_R2_PLAY_LUCA' && cardKey === 'luca') {
    st.selectedCardKey = 'luca';
    api.clearBoardGuides();
    api.setGlowLanes([st.l3R2PigLane]);
  } else if (st.step === 'L3_R2_PLAY_WHIP' && cardKey === 'whip_up') {
    st.trickContext = { active: true, type: 'whip_up', step: 1, target1: null };
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setTargetSlots([`bot-${st.l3R1Lane}`]);
  } else if (st.step === 'L3_R3_PLAY_TERENCE' && cardKey === 'terence') {
    st.selectedCardKey = 'terence';
    api.clearBoardGuides();
    api.setGlowLanes(api.getOpenPlayerLanes());
  } else if (st.step === 'L3_R4_PLAY_HS' && cardKey === 'hatchling_silver') {
    st.selectedCardKey = 'hatchling_silver';
    api.clearBoardGuides();
    api.setGlowLanes([st.l3L3]);
  } else if (st.step === 'L3_R5_PLAY_CREST' && cardKey === 'vengeful_crest') {
    st.pendingSigilKey = 'vengeful_crest';
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setGlowSigilSlots([0, 1].filter((i) => !st.playerSigils[i]));
  } else if (st.step === 'L3_R5_PLAY_STELLA' && cardKey === 'stella') {
    st.selectedCardKey = 'stella';
    api.clearBoardGuides();
    api.setGlowLanes([st.l3L1]);
  } else if (st.step === 'L3_R6_PLAY_TERENCE' && cardKey === 'terence') {
    st.selectedCardKey = 'terence';
    api.clearBoardGuides();
    api.setGlowLanes([st.l3L1]);
  } else if (st.step === 'L3_R6_PLAY_VINCENT' && cardKey === 'vincent') {
    st.selectedCardKey = 'vincent';
    api.clearBoardGuides();
    api.setGlowLanes([st.l3L4]);
  } else if (st.step === 'L3_R6_PLAY_SANTA' && cardKey === 'santa_terence') {
    st.selectedCardKey = 'santa_terence';
    api.clearBoardGuides();
    api.setGlowLanes([st.l3L2]);
  } else if (st.step === 'L3_R7_PLAY_LUCA' && cardKey === 'luca') {
    st.selectedCardKey = 'luca';
    api.clearBoardGuides();
    api.setGlowLanes([st.l3L4]);
  } else if (st.step === 'L3_R7_PLAY_AB' && cardKey === 'allaka_bam') {
    st.trickContext = { active: true, type: 'allaka_bam_l3', step: 1, target1: null };
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setTargetSlots([`bot-${st.l3L1}`]);
  } else if (st.step === 'L3_R7_PLAY_BOMB' && cardKey === 'bomb') {
    st.selectedCardKey = 'bomb';
    api.clearBoardGuides();
    api.setGlowLanes([st.l3L1]);
  } else {
    const c = TUT_CARDS[cardKey];
    if (c && c.cost > st.currentEggs) {
      api.flashHint('Not enough Eggs!');
    } else {
      api.flashHint('Follow the current step first!');
    }
  }
}

export async function handleL3SlotClick(api: TutorialEngineApi, owner: 'me' | 'opp', lane: number) {
  const token = api.getToken();
  const { st } = api;

  if (st.trickContext.active) {
    const ctx = st.trickContext;
    if (ctx.type === 'whip_up') {
      if (owner === 'opp' && lane === st.l3R1Lane && st.botBoard[lane - 1]) {
        st.processing = true;
        st.trickContext = { active: false, type: '', step: 0, target1: null };
        api.clearBoardGuides();
        api.spawnTrickPopup('whip_up', `slot-opp-${lane}`);
        api.spawnFloatDmg(`slot-opp-${lane}`, 1, false);
        st.playerDiscard = [...st.playerDiscard, 'whip_up'];
        api.removeHandKey('whip_up');
        api.syncBoards();
        if (!(await api.waitMs(320, token))) return;
        if (!(await api.destroyBatch([{ owner: 'opp', lane }], token))) return;
        st.processing = false;
        st.step = 'L3_R2_FIGHT';
        api.say(L3_SAY.R2_FIGHT);
        api.refreshActionButtons('active', 'Fight!');
      } else {
        api.flashHint('Tap Stick pig to finish it off!');
      }
      return;
    }

    if (ctx.type === 'stella_pull') {
      if (owner === 'opp' && lane === st.l3L2 && st.botBoard[lane - 1]) {
        st.processing = true;
        st.trickContext = { active: false, type: '', step: 0, target1: null };
        api.clearBoardGuides();
        const thunder = st.botBoard[st.l3L2 - 1];
        st.botBoard[st.l3L2 - 1] = null;
        st.botBoard[st.l3L1 - 1] = thunder;
        api.syncBoards();
        api.flashEnterUnit(`opp:${st.l3L1}`);
        if (!(await api.waitMs(400, token))) return;
        st.processing = false;
        if (!(await api.playBotAction('play', st.l3L2, 'baby_pig'))) return;
        if (!(await api.playBotAction('pass'))) return;
        st.step = 'L3_R5_FIGHT';
        api.say(L3_SAY.R5_FIGHT);
        api.refreshActionButtons('active', 'Fight!');
      } else {
        api.flashHint("Tap Thundercracker to move it to Stella's lane!");
      }
      return;
    }

    if (ctx.type === 'allaka_bam_l3') {
      if (owner === 'opp' && lane === st.l3L1 && st.botBoard[lane - 1]) {
        st.processing = true;
        st.trickContext = { active: false, type: '', step: 0, target1: null };
        api.clearBoardGuides();
        api.spawnTrickPopup('allaka_bam', `slot-opp-${lane}`);
        api.spawnFloatDmg(`slot-opp-${lane}`, 2, false);
        api.damageBase('opp', 2);
        st.playerDiscard = [...st.playerDiscard, 'allaka_bam'];
        api.removeHandKey('allaka_bam');
        st.currentEggs -= 2;
        api.syncBoards();
        if (!(await api.waitMs(350, token))) return;
        if (!(await api.destroyBatch([{ owner: 'opp', lane }], token))) return;
        st.processing = false;
        // If Pig side of L2 is open (Baby pig died to Santa Terence 3|2), Pigs play Pig in L2 with their last 2 Snouts
        if (!st.botBoard[st.l3L2 - 1] && st.botSnouts >= 2) {
          if (!(await api.playBotAction('play', st.l3L2, 'pig'))) return;
        }
        st.step = 'L3_R7_PLAY_BOMB';
        api.say(L3_SAY.R7_PLAY_BOMB);
        api.spotlightHandKeys('bomb');
      } else {
        api.flashHint('Tap Large pig in the open lane!');
      }
      return;
    }
    return;
  }

  // Standard unit placement in Level 3
  if (owner !== 'me' || !st.selectedCardKey) {
    if (st.selectedCardKey) api.flashHint('Pick a lane on your side of the board!');
    return;
  }

  if (st.step === 'L3_R1_PLAY_RED') {
    if (st.playerBoard[lane - 1]) return;
    st.l3R1Lane = lane;
    st.currentEggs -= 1;
    st.playerBoard[lane - 1] = api.makeUnit('red');
    api.removeHandKey('red');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('play', lane, 'stick_pig', { atk: 3, hp: 2, baseAtk: 1 }))) return;
    st.step = 'L3_R1_ZOOM_STICK';
    api.say(L3_SAY.R1_ZOOM_STICK);
    api.setAwaitingZoom('stick_pig', 'Press and hold Stick pig first!', `#slot-opp-${lane}`);
  } else if (st.step === 'L3_R2_PLAY_LUCA') {
    if (lane !== st.l3R2PigLane) {
      api.flashHint('Play Luca in front of Pig!');
      return;
    }
    st.currentEggs -= 2;
    st.playerBoard[lane - 1] = api.makeUnit('luca');
    api.removeHandKey('luca');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L3_R2_PLAY_WHIP';
    api.say(L3_SAY.R2_PLAY_WHIP);
    api.spotlightHandKeys('whip_up');
  } else if (st.step === 'L3_R3_PLAY_TERENCE') {
    if (st.playerBoard[lane - 1]) return;
    st.l3L1 = lane;
    st.currentEggs -= 2;
    st.playerBoard[lane - 1] = api.makeUnit('terence');
    api.removeHandKey('terence');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    const tcLane = api.getEmptyBotLane([st.l3L1]) ?? 2;
    st.l3L2 = tcLane;
    if (!(await api.playBotAction('play', tcLane, 'small_pig_thundercracker'))) return;
    st.step = 'L3_R3_ZOOM_TC';
    api.say(L3_SAY.R3_ZOOM_TC);
    api.setAwaitingZoom('small_pig_thundercracker', 'Press and hold Small pig as Thundercracker first!', `#slot-opp-${tcLane}`);
  } else if (st.step === 'L3_R4_PLAY_HS') {
    if (lane !== st.l3L3) {
      api.flashHint('Birds must be played in front of Guard first!');
      return;
    }
    st.currentEggs -= 4;
    st.playerBoard[lane - 1] = api.makeUnit('hatchling_silver');
    api.removeHandKey('hatchling_silver');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L3_R4_FIGHT';
    api.say(L3_SAY.R4_FIGHT);
    api.refreshActionButtons('active', 'Fight!');
  } else if (st.step === 'L3_R5_PLAY_STELLA') {
    if (lane !== st.l3L1) {
      api.flashHint('Tap the open lane for Stella!');
      return;
    }
    st.currentEggs -= 2;
    st.playerBoard[lane - 1] = api.makeUnit('stella');
    api.removeHandKey('stella');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    // Now prompt player to tap Thundercracker as Stella's Play target
    st.trickContext = { active: true, type: 'stella_pull', step: 1, target1: lane };
    api.setTargetSlots([`bot-${st.l3L2}`]);
  } else if (st.step === 'L3_R6_PLAY_TERENCE') {
    if (lane !== st.l3L1) {
      api.flashHint('Tap the open lane for Terence!');
      return;
    }
    st.currentEggs -= 2;
    st.playerBoard[lane - 1] = api.makeUnit('terence');
    api.removeHandKey('terence');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('play', st.l3L1, 'large_pig'))) return;
    st.step = 'L3_R6_PLAY_VINCENT';
    api.say(L3_SAY.R6_PLAY_VINCENT);
    api.spotlightHandKeys('vincent');
  } else if (st.step === 'L3_R6_PLAY_VINCENT') {
    if (lane !== st.l3L4) {
      api.flashHint('Tap the lane in front of Postman pig!');
      return;
    }
    st.currentEggs -= 1;
    st.playerBoard[lane - 1] = api.makeUnit('vincent');
    api.removeHandKey('vincent');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L3_R6_PLAY_SANTA';
    api.say(L3_SAY.R6_PLAY_SANTA);
    api.spotlightHandKeys('santa_terence');
  } else if (st.step === 'L3_R6_PLAY_SANTA') {
    if (lane !== st.l3L2) {
      api.flashHint('Tap the lane in front of Baby pig!');
      return;
    }
    st.processing = true;
    st.currentEggs -= 3;
    st.playerBoard[lane - 1] = api.makeUnit('santa_terence');
    api.removeHandKey('santa_terence');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.waitMs(320, token))) return;
    const birdCount = st.playerBoard.filter(Boolean).length;
    const dur = api.damageBase('opp', birdCount);
    if (!(await api.waitMs(Math.max(420, dur), token))) return;
    st.processing = false;
    st.step = 'L3_R6_FIGHT';
    api.say(L3_SAY.R6_FIGHT);
    api.refreshActionButtons('active', 'Fight!');
  } else if (st.step === 'L3_R7_PLAY_LUCA') {
    if (lane !== st.l3L4) {
      api.flashHint('Tap the lane in front of Postman pig!');
      return;
    }
    st.currentEggs -= 2;
    st.playerBoard[lane - 1] = api.makeUnit('luca');
    api.removeHandKey('luca');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('play', st.l3L3, 'foreman_pig'))) return;
    st.step = 'L3_R7_PLAY_AB';
    api.say(L3_SAY.R7_PLAY_AB);
    api.spotlightHandKeys('allaka_bam');
  } else if (st.step === 'L3_R7_PLAY_BOMB') {
    if (lane !== st.l3L1) {
      api.flashHint('Play Bomb in the wide-open lane!');
      return;
    }
    st.currentEggs -= 3;
    st.playerBoard[lane - 1] = api.makeUnit('bomb');
    api.removeHandKey('bomb');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L3_R7_FIGHT';
    api.say(L3_SAY.R7_FIGHT);
    api.refreshActionButtons('active', 'Fight!');
  }
}

export async function handleL3SigilClick(api: TutorialEngineApi, owner: 'me' | 'opp', index: number) {
  const { st } = api;
  if (st.step !== 'L3_R5_PLAY_CREST' || !st.pendingSigilKey) return;
  if (owner !== 'me' || st.playerSigils[index]) {
    api.flashHint('Tap a glowing Sigil slot on your side!');
    return;
  }
  st.currentEggs -= 3;
  st.playerSigils[index] = { uid: Date.now(), key: 'vengeful_crest', cd: 2 };
  api.removeHandKey('vengeful_crest');
  st.pendingSigilKey = null;
  api.clearBoardGuides();
  api.syncBoards();
  api.flashEnterSigil(`me:${index}`);

  const pmLane = api.getEmptyBotLane([st.l3L1, st.l3L2, st.l3L3]) ?? 4;
  st.l3L4 = pmLane;
  if (!(await api.playBotAction('play', pmLane, 'postman_pig'))) return;
  st.step = 'L3_R5_ZOOM_PM';
  api.say(L3_SAY.R5_ZOOM_PM);
  api.setAwaitingZoom('postman_pig', 'Press and hold Postman pig first!', `#slot-opp-${pmLane}`);
}

export async function handleL3PassClick(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;

  if (st.step === 'L3_R1_PASS') {
    if (!(await api.playBotAction('pass'))) return;
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL3Round(api, 2);
  } else if (st.step === 'L3_R2_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL3Round(api, 3);
  } else if (st.step === 'L3_R3_PASS') {
    if (!(await api.playBotAction('play', st.l3L1, 'pig'))) return;
    if (!(await api.playBotAction('pass'))) return;
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL3Round(api, 4);
  } else if (st.step === 'L3_R4_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL3Round(api, 5);
  } else if (st.step === 'L3_R5_FIGHT') {
    if (!(await api.runCombat(token))) return;
    st.step = 'L3_R5_AFTER';
    api.say(L3_SAY.R5_AFTER, true);
  } else if (st.step === 'L3_R6_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL3Round(api, 7);
  } else if (st.step === 'L3_R7_FIGHT') {
    await api.runCombat(token);
  }
}

// =========================================================================
// LEVEL 4: REACT!
// =========================================================================

async function startL4Round(api: TutorialEngineApi, round: number) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.setupRoundResources(round);

  if (round === 1) {
    api.pushHandKey('allaka_bam', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    if (!(await api.playBotAction('play', 2, 'small_pig'))) return;
    st.step = 'L4_R1_PLAY_VINCENT';
    api.say(L4_SAY.R1_PLAY_VINCENT);
    api.spotlightHandKeys('vincent');
  } else if (round === 2) {
    api.pushHandKey('chain_lightning', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    st.step = 'L4_R2_PLAY_SR';
    api.say(L4_SAY.R2_PLAY_SR);
    api.spotlightHandKeys('skateboard_red');
  } else if (round === 3) {
    api.pushHandKey('terence', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L4_R3_PLAY_BOMB';
    api.say(L4_SAY.R3_PLAY_BOMB);
    api.spotlightHandKeys('bomb');
  } else if (round === 4) {
    api.pushHandKey('skateboard_red', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    st.step = 'L4_R4_ZOOM_CL';
    api.say(L4_SAY.R4_ZOOM_CL);
    const clCard = st.hand.find((h) => h.key === 'chain_lightning');
    api.setAwaitingZoom('chain_lightning', 'Press and hold Chain Lightning first!', clCard ? `#tut-hand-${clCard.uid}` : []);
  } else if (round === 5) {
    api.pushHandKey('flood_of_hatchlings', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    if (!(await api.playBotAction('play', 2, 'snowball_pig'))) return;
    st.step = 'L4_R5_PLAY_TERENCE';
    api.say(L4_SAY.R5_PLAY_TERENCE);
    api.spotlightHandKeys('terence');
  } else if (round === 6) {
    api.pushHandKey('vincent', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    st.step = 'L4_R6_PLAY_SR';
    api.say(L4_SAY.R6_PLAY_SR);
    api.spotlightHandKeys('skateboard_red');
  } else if (round === 7) {
    api.pushHandKey('pink_potion', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    if (!(await api.playBotAction('play', 3, 'foreman_pig'))) return;
    st.step = 'L4_R7_PASS';
    api.say(L4_SAY.R7_PASS);
    api.refreshActionButtons('active', 'Pass');
  } else if (round === 8) {
    api.pushHandKey('terence', true);
    if (!(await api.waitMs(BASE_ANIM.DRAW_SOR, token))) return;
    st.processing = false;
    st.step = 'L4_R8_PLAY_VINCENT';
    api.say(L4_SAY.R8_PLAY_VINCENT);
    api.spotlightHandKeys('vincent');
  }
}

export async function advanceLevel4(api: TutorialEngineApi) {
  const { st } = api;

  switch (st.step) {
    case 'L4_R2_BOOM_INFO':
      st.step = 'L4_R2_PASS';
      api.say(L4_SAY.R2_PASS);
      api.refreshActionButtons('active', 'Pass');
      break;
    case 'L4_R3_REACT_1':
      st.step = 'L4_R3_REACT_2';
      api.say(L4_SAY.R3_REACT_2, true);
      break;
    case 'L4_R3_REACT_2':
      st.step = 'L4_R3_PASS';
      api.say(L4_SAY.R3_PASS);
      api.refreshActionButtons('active', 'Pass');
      break;
    case 'L4_R4_CL_INFO':
      st.step = 'L4_R4_PASS';
      api.say(L4_SAY.R4_PASS);
      api.refreshActionButtons('active', 'Pass');
      break;
    case 'L4_R6_REACT_INFO':
      st.step = 'L4_R6_PLAY_CREST';
      api.say(L4_SAY.R6_PLAY_CREST);
      api.spotlightHandKeys('vengeful_crest');
      break;
    case 'L4_R7_BONUS_INFO': {
      if (!(await api.playBotAction('pass'))) return;
      st.step = 'L4_R7_FIGHT';
      api.say(L4_SAY.R7_FIGHT);
      api.refreshActionButtons('active', 'Fight!');
      break;
    }
    case 'L4_R8_RECALL_INFO':
      st.step = 'L4_R8_PLAY_PP';
      api.say(L4_SAY.R8_PLAY_PP);
      api.spotlightHandKeys('pink_potion');
      break;
  }
}

export function handleL4SwapCard(api: TutorialEngineApi, idx: number): boolean {
  const { st } = api;
  const key = st.swapHand[idx];
  if (st.step !== 'L4_OH_SWAP') {
    api.flashHint('Tap Done to start!');
    return false;
  }
  if (key !== 'mighty_eagle' && key !== 'space_eagle') {
    api.flashHint('Keep that card! Swap Mighty Eagle and Space Eagle.');
    return false;
  }
  const replacement = key === 'mighty_eagle' ? 'bomb' : 'vengeful_crest';
  st.l4SwappedKeys.add(key);
  st.swapHand[idx] = replacement;
  st.swapsLeft = Math.max(0, 3 - st.l4SwappedKeys.size);
  api.setSwapUi([...st.swapHand], st.swapsLeft, true);
  if (st.l4SwappedKeys.size >= 2) {
    st.step = 'L4_OH_DONE';
    api.say(L4_SAY.OH_DONE);
  }
  return true;
}

export async function handleL4SwapDone(api: TutorialEngineApi) {
  const { st } = api;
  if (st.step !== 'L4_OH_DONE') {
    api.flashHint('Swap Mighty Eagle and Space Eagle first!');
    return;
  }
  api.setSwapMode(false);
  api.setRoundLabel('Round 1');
  api.setHandKeys([...st.swapHand], false, false);
  await startL4Round(api, 1);
}

export function handleL4ZoomClosed(api: TutorialEngineApi, closedFor: string) {
  const { st } = api;
  if (st.step === 'L4_R2_ZOOM_BOOM' && closedFor === 'boom_pig') {
    st.step = 'L4_R2_BOOM_INFO';
    api.say(L4_SAY.R2_BOOM_INFO, true);
  } else if (st.step === 'L4_R4_ZOOM_CL' && closedFor === 'chain_lightning') {
    st.step = 'L4_R4_CL_INFO';
    api.say(L4_SAY.R4_CL_INFO, true);
  } else if (st.step === 'L4_R8_ZOOM_PP' && closedFor === 'pink_potion') {
    st.step = 'L4_R8_RECALL_INFO';
    api.say(L4_SAY.R8_RECALL_INFO, true);
  }
}

async function castL4FloodOfHatchlings(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.clearBoardGuides();
  st.currentEggs -= 7;
  api.spawnTrickPopup('flood_of_hatchlings', null);
  st.playerDiscard = [...st.playerDiscard, 'flood_of_hatchlings'];
  api.removeHandKey('flood_of_hatchlings');
  api.syncBoards();
  if (!(await api.waitMs(320, token))) return;

  const spawnedLanes: number[] = [];
  for (let lane = 1; lane <= 4; lane++) {
    if (!st.playerBoard[lane - 1] && spawnedLanes.length < 3) {
      st.playerBoard[lane - 1] = api.makeUnit('bird_2_1');
      spawnedLanes.push(lane);
      api.flashEnterUnit(`me:${lane}`);
    }
  }
  api.syncBoards();
  if (!(await api.waitMs(450, token))) return;

  for (const lane of spawnedLanes) {
    if (!(await api.runBonusAttack(lane, token))) return;
  }

  st.processing = false;
  st.step = 'L4_R7_BONUS_INFO';
  api.say(L4_SAY.R7_BONUS_INFO, true);
}

async function castL4PinkPotion(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;
  st.processing = true;
  api.clearBoardGuides();
  st.currentEggs -= 7;
  api.spawnTrickPopup('pink_potion', null);
  st.playerDiscard = [...st.playerDiscard, 'pink_potion'];
  api.removeHandKey('pink_potion');
  api.syncBoards();
  if (!(await api.waitMs(340, token))) return;

  // Recall all 4 pigs back to Pigs' hand (resetting counters; not discarded)
  const recalled: { lane: number; key: string }[] = [];
  for (let lane = 1; lane <= 4; lane++) {
    const u = st.botBoard[lane - 1];
    if (u) {
      recalled.push({ lane, key: u.key });
      st.botBoard[lane - 1] = null;
    }
  }
  if (recalled.length > 0) {
    api.spawnRecallAnimation(recalled);
    st.botHandCount += recalled.length;
    api.setBotHandCount(st.botHandCount);
  }
  api.syncBoards();
  if (!(await api.waitMs(BASE_ANIM.RECALL + 140, token))) return;

  st.processing = false;
  if (!(await api.playBotAction('pass'))) return;
  st.step = 'L4_R8_FIGHT';
  api.say(L4_SAY.R8_FIGHT);
  api.refreshActionButtons('active', 'Fight!');
}

export async function handleL4HandClick(api: TutorialEngineApi, cardKey: string) {
  const { st } = api;
  if (st.step === 'L4_R1_PLAY_VINCENT' && cardKey === 'vincent') {
    st.selectedCardKey = 'vincent';
    api.clearBoardGuides();
    api.setGlowLanes([2]);
  } else if (st.step === 'L4_R2_PLAY_SR' && cardKey === 'skateboard_red') {
    st.selectedCardKey = 'skateboard_red';
    api.clearBoardGuides();
    api.setGlowLanes(api.getOpenPlayerLanes());
  } else if (st.step === 'L4_R3_PLAY_BOMB' && cardKey === 'bomb') {
    st.selectedCardKey = 'bomb';
    api.clearBoardGuides();
    api.setGlowLanes(api.getOpenPlayerLanes());
  } else if (st.step === 'L4_R4_PASS') {
    api.flashHint('Tap Pass now to save your 4 Eggs for React!');
  } else if (st.step === 'L4_R4_PLAY_CL' && cardKey === 'chain_lightning') {
    st.trickContext = { active: true, type: 'chain_lightning', step: 1, target1: null };
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setTargetSlots(['bot-1']);
    api.say(L4_SAY.R4_CL_1);
  } else if (st.step === 'L4_R5_PLAY_TERENCE' && cardKey === 'terence') {
    st.selectedCardKey = 'terence';
    api.clearBoardGuides();
    api.setGlowLanes([2]);
  } else if (st.step === 'L4_R5_PASS') {
    api.flashHint('Tap Pass to save your last 3 Eggs for React!');
  } else if (st.step === 'L4_R5_PLAY_AB' && cardKey === 'allaka_bam') {
    st.trickContext = { active: true, type: 'allaka_bam_l4', step: 1, target1: null };
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setTargetSlots(['bot-2']);
  } else if (st.step === 'L4_R6_PLAY_SR' && cardKey === 'skateboard_red') {
    st.selectedCardKey = 'skateboard_red';
    api.clearBoardGuides();
    api.setGlowLanes([3]);
  } else if (st.step === 'L4_R6_PLAY_CREST' && cardKey === 'vengeful_crest') {
    st.pendingSigilKey = 'vengeful_crest';
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.setGlowSigilSlots([0, 1].filter((i) => !st.playerSigils[i]));
  } else if (st.step === 'L4_R7_PASS') {
    api.flashHint('Tap Pass to save all 7 Eggs for Flood of Hatchlings!');
  } else if (st.step === 'L4_R7_PLAY_FLOOD' && cardKey === 'flood_of_hatchlings') {
    await castL4FloodOfHatchlings(api);
  } else if (st.step === 'L4_R8_PLAY_VINCENT' && cardKey === 'vincent') {
    st.selectedCardKey = 'vincent';
    api.clearBoardGuides();
    api.setGlowLanes([2]);
  } else if (st.step === 'L4_R8_PASS') {
    api.flashHint('Tap Pass now to save 7 Eggs for Pink potion!');
  } else if (st.step === 'L4_R8_PLAY_PP' && cardKey === 'pink_potion') {
    await castL4PinkPotion(api);
  } else {
    api.flashHint('Follow the current step first!');
  }
}

export async function handleL4SlotClick(api: TutorialEngineApi, owner: 'me' | 'opp', lane: number) {
  const token = api.getToken();
  const { st } = api;

  if (st.trickContext.active) {
    const ctx = st.trickContext;
    if (ctx.type === 'chain_lightning') {
      if (ctx.step === 1) {
        if (owner === 'opp' && lane === 1 && st.botBoard[0]) {
          st.processing = true;
          api.clearBoardGuides();
          api.spawnTrickPopup('chain_lightning', 'slot-opp-1');
          api.spawnFloatDmg('slot-opp-1', 3, false);
          if (!(await api.waitMs(300, token))) return;
          if (!(await api.destroyBatch([{ owner: 'opp', lane: 1 }], token))) return;
          ctx.step = 2;
          api.setTargetSlots(['bot-3']);
          api.say(L4_SAY.R4_CL_2);
          st.processing = false;
        } else {
          api.flashHint('Tap Baby pig in Lane 1 for -3 Hp!');
        }
      } else if (ctx.step === 2) {
        if (owner === 'opp' && lane === 3 && st.botBoard[2]) {
          st.processing = true;
          api.clearBoardGuides();
          api.spawnTrickPopup('chain_lightning', 'slot-opp-3');
          api.spawnFloatDmg('slot-opp-3', 2, false);
          if (!(await api.waitMs(300, token))) return;
          if (!(await api.destroyBatch([{ owner: 'opp', lane: 3 }], token))) return;
          ctx.step = 3;
          api.setTargetSlots(['bot-2']);
          api.say(L4_SAY.R4_CL_3);
          st.processing = false;
        } else {
          api.flashHint('Tap Small pig in Lane 3 for -2 Hp!');
        }
      } else if (ctx.step === 3) {
        if (owner === 'opp' && lane === 2 && st.botBoard[1]) {
          st.processing = true;
          st.trickContext = { active: false, type: '', step: 0, target1: null };
          api.clearBoardGuides();
          api.spawnTrickPopup('chain_lightning', 'slot-opp-2');
          api.spawnFloatDmg('slot-opp-2', 1, false);
          st.playerDiscard = [...st.playerDiscard, 'chain_lightning'];
          api.removeHandKey('chain_lightning');
          st.currentEggs -= 4;
          api.syncBoards();
          if (!(await api.waitMs(300, token))) return;
          if (!(await api.destroyBatch([{ owner: 'opp', lane: 2 }], token))) return;
          st.processing = false;
          if (!(await api.playBotAction('pass'))) return;
          st.step = 'L4_R4_FIGHT';
          api.say(L4_SAY.R4_FIGHT);
          api.refreshActionButtons('active', 'Fight!');
        } else {
          api.flashHint('Tap Tiny snow pig in Lane 2 for -1 Hp!');
        }
      }
      return;
    }

    if (ctx.type === 'allaka_bam_l4') {
      if (owner === 'opp' && lane === 2 && st.botBoard[1]) {
        st.processing = true;
        st.trickContext = { active: false, type: '', step: 0, target1: null };
        api.clearBoardGuides();
        api.spawnTrickPopup('allaka_bam', 'slot-opp-2');
        api.spawnFloatDmg('slot-opp-2', 2, false);
        api.damageBase('opp', 2);
        st.playerDiscard = [...st.playerDiscard, 'allaka_bam'];
        api.removeHandKey('allaka_bam');
        st.currentEggs -= 2;
        api.syncBoards();
        if (!(await api.waitMs(350, token))) return;
        if (!(await api.destroyBatch([{ owner: 'opp', lane: 2 }], token))) return;
        st.processing = false;
        if (!(await api.playBotAction('pass'))) return;
        st.step = 'L4_R5_FIGHT';
        api.say(L4_SAY.R5_FIGHT);
        api.refreshActionButtons('active', 'Fight!');
      } else {
        api.flashHint('Tap Snowball pig in Lane 2!');
      }
      return;
    }
    return;
  }

  // Standard unit placement in Level 4
  if (owner !== 'me' || !st.selectedCardKey) {
    if (st.selectedCardKey) api.flashHint('Pick a lane on your side of the board!');
    return;
  }

  if (st.step === 'L4_R1_PLAY_VINCENT') {
    if (lane !== 2) {
      api.flashHint('Tap Lane 2 to block Small pig!');
      return;
    }
    st.currentEggs -= 1;
    st.playerBoard[1] = api.makeUnit('vincent');
    api.removeHandKey('vincent');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit('me:2');
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L4_R1_FIGHT';
    api.say(L4_SAY.R1_FIGHT);
    api.refreshActionButtons('active', 'Fight!');
  } else if (st.step === 'L4_R2_PLAY_SR') {
    if (st.playerBoard[lane - 1]) return;
    st.l4R2Lane = lane;
    st.currentEggs -= 2;
    st.playerBoard[lane - 1] = api.makeUnit('skateboard_red');
    api.removeHandKey('skateboard_red');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    if (!(await api.playBotAction('play', lane, 'boom_pig'))) return;
    st.step = 'L4_R2_ZOOM_BOOM';
    api.say(L4_SAY.R2_ZOOM_BOOM);
    api.setAwaitingZoom('boom_pig', 'Press and hold Boom pig first!', `#slot-opp-${lane}`);
  } else if (st.step === 'L4_R3_PLAY_BOMB') {
    if (st.playerBoard[lane - 1]) return;
    st.l4R3Lane = lane;
    st.currentEggs -= 3;
    st.playerBoard[lane - 1] = api.makeUnit('bomb');
    api.removeHandKey('bomb');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit(`me:${lane}`);
    st.step = 'L4_R3_FIGHT';
    api.say(L4_SAY.R3_FIGHT);
    api.refreshActionButtons('active', 'Fight!');
  } else if (st.step === 'L4_R5_PLAY_TERENCE') {
    if (lane !== 2) {
      api.flashHint('Tap Lane 2 to block Snowball pig!');
      return;
    }
    st.currentEggs -= 2;
    st.playerBoard[1] = api.makeUnit('terence');
    api.removeHandKey('terence');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit('me:2');
    if (!(await api.playBotAction('play', 3, 'pig'))) return;
    st.step = 'L4_R5_PASS';
    api.say(L4_SAY.R5_PASS);
    api.refreshActionButtons('active', 'Pass');
  } else if (st.step === 'L4_R6_PLAY_SR') {
    if (lane !== 3) {
      api.flashHint('Tap Lane 3 to block Pig!');
      return;
    }
    st.currentEggs -= 2;
    st.playerBoard[2] = api.makeUnit('skateboard_red');
    api.removeHandKey('skateboard_red');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit('me:3');
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L4_R6_FIGHT';
    api.say(L4_SAY.R6_FIGHT);
    api.refreshActionButtons('active', 'Fight!');
  } else if (st.step === 'L4_R8_PLAY_VINCENT') {
    if (lane !== 2) {
      api.flashHint('Tap Lane 2 for Vincent!');
      return;
    }
    st.currentEggs -= 1;
    st.playerBoard[1] = api.makeUnit('vincent');
    api.removeHandKey('vincent');
    st.selectedCardKey = null;
    api.clearBoardGuides();
    api.syncBoards();
    api.flashEnterUnit('me:2');
    if (!(await api.playBotAction('play', 1, 'large_pig'))) return;
    st.step = 'L4_R8_PASS';
    api.say(L4_SAY.R8_PASS);
    api.refreshActionButtons('active', 'Pass');
  }
}

export async function handleL4SigilClick(api: TutorialEngineApi, owner: 'me' | 'opp', index: number) {
  const { st } = api;
  if (st.step !== 'L4_R6_PLAY_CREST' || !st.pendingSigilKey) return;
  if (owner !== 'me' || st.playerSigils[index]) {
    api.flashHint('Tap a glowing Sigil slot on your side!');
    return;
  }
  st.currentEggs -= 3;
  st.playerSigils[index] = { uid: Date.now(), key: 'vengeful_crest', cd: 2 };
  api.removeHandKey('vengeful_crest');
  st.pendingSigilKey = null;
  api.clearBoardGuides();
  api.syncBoards();
  api.flashEnterSigil(`me:${index}`);

  if (!(await api.playBotAction('pass'))) return;
  st.step = 'L4_R6_FIGHT_2';
  api.say(L4_SAY.R6_FIGHT_2);
  api.refreshActionButtons('active', 'Fight!');
}

export async function handleL4PassClick(api: TutorialEngineApi) {
  const token = api.getToken();
  const { st } = api;

  // If currently waiting for player to press purple React, tapping Fight! gives a hint instead of skipping!
  if (
    st.step === 'L4_R4_REACT' ||
    st.step === 'L4_R5_REACT' ||
    st.step === 'L4_R7_REACT' ||
    st.step === 'L4_R8_REACT'
  ) {
    api.flashHint('Tap the purple React button!');
    return;
  }

  if (st.step === 'L4_R1_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL4Round(api, 2);
  } else if (st.step === 'L4_R2_PASS') {
    if (!(await api.playBotAction('pass'))) return;
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL4Round(api, 3);
  } else if (st.step === 'L4_R3_FIGHT') {
    st.processing = true;
    api.refreshActionButtons('inactive');
    st.botHasPassed = false;
    api.syncBoards();
    if (!(await api.triggerReactSplash())) return;
    api.clearPrompt();
    const lane = st.l4R3Lane;
    api.spawnTrickPopup('glass_wood_and_tnt', `slot-me-${lane}`);
    if (!(await api.waitMs(420, token))) return;
    st.botSnouts = Math.max(0, st.botSnouts - 3);
    api.spawnFloatDmg(`slot-me-${lane}`, 4, false);
    if (!(await api.waitMs(300, token))) return;
    st.botDiscard = [...st.botDiscard, 'glass_wood_and_tnt'];
    if (!(await api.destroyBatch([{ owner: 'me', lane }], token))) return;
    st.processing = false;
    st.step = 'L4_R3_REACT_1';
    api.say(L4_SAY.R3_REACT_1, true);
  } else if (st.step === 'L4_R3_PASS') {
    if (!(await api.playBotAction('pass'))) return;
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL4Round(api, 4);
  } else if (st.step === 'L4_R4_PASS') {
    if (!(await api.playBotAction('play', 1, 'baby_pig'))) return;
    if (!(await api.playBotAction('play', 2, 'tiny_snow_pig'))) return;
    if (!(await api.playBotAction('play', 3, 'small_pig'))) return;
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L4_R4_REACT';
    api.say(L4_SAY.R4_REACT);
    api.refreshActionButtons('reactChoice');
  } else if (st.step === 'L4_R4_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL4Round(api, 5);
  } else if (st.step === 'L4_R5_PASS') {
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L4_R5_REACT';
    api.say(L4_SAY.R5_REACT);
    api.refreshActionButtons('reactChoice');
  } else if (st.step === 'L4_R5_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL4Round(api, 6);
  } else if (st.step === 'L4_R6_FIGHT') {
    st.processing = true;
    api.refreshActionButtons('inactive');
    st.botHasPassed = false;
    api.syncBoards();
    if (!(await api.triggerReactSplash())) return;
    api.clearPrompt();
    api.spawnTrickPopup('night_of_the_living_pork', null);
    if (!(await api.waitMs(420, token))) return;
    st.botSnouts = Math.max(0, st.botSnouts - 5);
    for (let lane = 1; lane <= 4; lane++) {
      if (!st.botBoard[lane - 1]) {
        st.botBoard[lane - 1] = api.makeUnit('pig_2_2');
        api.flashEnterUnit(`opp:${lane}`);
      }
    }
    st.botDiscard = [...st.botDiscard, 'night_of_the_living_pork'];
    api.syncBoards();
    if (!(await api.waitMs(450, token))) return;
    st.processing = false;
    st.step = 'L4_R6_REACT_INFO';
    api.say(L4_SAY.R6_REACT_INFO, true);
  } else if (st.step === 'L4_R6_FIGHT_2') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL4Round(api, 7);
  } else if (st.step === 'L4_R7_PASS') {
    if (!(await api.playBotAction('play', 2, 'pig'))) return;
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L4_R7_REACT';
    api.say(L4_SAY.R7_REACT);
    api.refreshActionButtons('reactChoice');
  } else if (st.step === 'L4_R7_FIGHT') {
    if (!(await api.runCombat(token))) return;
    if (!(await api.waitMs(380, token))) return;
    await startL4Round(api, 8);
  } else if (st.step === 'L4_R8_PASS') {
    if (!(await api.playBotAction('play', 4, 'large_pig'))) return;
    if (!(await api.playBotAction('play', 2, 'pig'))) return;
    if (!(await api.playBotAction('pass'))) return;
    st.step = 'L4_R8_REACT';
    api.say(L4_SAY.R8_REACT);
    api.refreshActionButtons('reactChoice');
  } else if (st.step === 'L4_R8_FIGHT') {
    await api.runCombat(token);
  }
}

export async function handleL4ReactClick(api: TutorialEngineApi) {
  const { st } = api;
  api.refreshActionButtons('inactive');
  st.botHasPassed = false;
  api.syncBoards();

  if (st.step === 'L4_R4_REACT') {
    st.processing = true;
    if (!(await api.triggerReactSplash())) return;
    st.processing = false;
    st.step = 'L4_R4_PLAY_CL';
    api.say(L4_SAY.R4_PLAY_CL);
    api.spotlightHandKeys('chain_lightning');
  } else if (st.step === 'L4_R5_REACT') {
    st.processing = true;
    if (!(await api.triggerReactSplash())) return;
    st.processing = false;
    st.step = 'L4_R5_PLAY_AB';
    api.say(L4_SAY.R5_PLAY_AB);
    api.spotlightHandKeys('allaka_bam');
  } else if (st.step === 'L4_R7_REACT') {
    st.processing = true;
    if (!(await api.triggerReactSplash())) return;
    st.processing = false;
    st.step = 'L4_R7_PLAY_FLOOD';
    api.say(L4_SAY.R7_PLAY_FLOOD);
    api.spotlightHandKeys('flood_of_hatchlings');
  } else if (st.step === 'L4_R8_REACT') {
    st.processing = true;
    if (!(await api.triggerReactSplash())) return;
    st.processing = false;
    st.step = 'L4_R8_ZOOM_PP';
    api.say(L4_SAY.R8_ZOOM_PP);
    const ppCard = st.hand.find((h) => h.key === 'pink_potion');
    api.setAwaitingZoom('pink_potion', 'Press and hold Pink potion first!', ppCard ? `#tut-hand-${ppCard.uid}` : []);
  }
}
