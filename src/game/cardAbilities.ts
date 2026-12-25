import type { EngineOverride } from './cards';

/**
 * Declarative ability registry built on top of the 10 shared engine primitives.
 *
 * Pass 1 covers Ability Families 1–5 (~220+ cards):
 *   - Family 1: Direct Damage, AoE, Excess & Floor Damage
 *   - Family 2: Stat Buffs, Debuffs, Temp Modifiers & Stat-Setting
 *   - Family 3: Token Generation & Summon
 *   - Family 4: Draw, Discard, Hand-Add & Deck Manipulation
 *   - Family 5: Stun, Recall, Lane Movement & Swapping
 *
 * Plus King smack XXL (variable-cost damage Trick tied directly to The Pork Star's actual-cost Quest rule).
 */
export const ABILITY_OVERRIDES: Record<string, EngineOverride> = {
  // =========================================================================
  // FAMILY 1: DIRECT DAMAGE, AoE, EXCESS & FLOOR DAMAGE
  // =========================================================================
  hot_sauce: {
    needs: 'enemyUnit',
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 3, floorHp: 1 },
  },
  tnt_drop: {
    play: { t: 'dealDamage', scope: 'everything', amount: 1 },
  },
  blowtorch: {
    play: { t: 'blowtorch' },
  },
  chill_blues: {
    sor: { t: 'dealDamage', scope: 'self', amount: 2 },
  },
  gardening_matilda: {
    playCostOwnDmg: 1,
  },
  mighty_basketball: {
    play: {
      t: 'dealDamage',
      scope: 'allUnits',
      amount: 1,
      then: [{ t: 'modStats', scope: 'allOwnUnits', atk: 1, hp: 1 }],
    },
  },
  prankster_blues: {
    play: {
      t: 'dealDamage',
      scope: 'ownUnit',
      amount: 1,
      then: [{ t: 'damageBase', to: 'enemy', amount: 2 }],
    },
  },
  minimize: {
    needs: 'enemyUnit',
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 3, atk: -3 },
  },
  scary_matilda: {
    play: { t: 'dealDamage', scope: 'self', amount: 3, cond: 'fromHand' },
  },
  sea_dog: {
    play: { t: 'dealDamage', scope: 'ownUnit', amount: 1, atk: 2 },
  },
  chain_lightning: {
    play: { t: 'dealDamage', scope: 'enemy', chainAmounts: [3, 2, 1] },
  },
  sleeping_terence: {
    cantDamageBase: true,
  },
  bowcaster: {
    needs: 'enemyUnit',
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 8, excessTo: 'rightEnemy' },
  },
  smoke_bomb: {
    play: { t: 'dealDamage', scope: 'enemy', amount: 4, splashOtherAmount: 2 },
  },
  shooting_star: {
    play: { t: 'dealDamage', scope: 'allUnits', amount: 5 },
  },
  criminal_bomb: {
    play: { t: 'damageBase', to: 'self', amount: 3 },
  },
  ambush_matilda: {
    play: { t: 'dealDamage', scope: 'any', amount: 2, cond: 'allyDestroyedRecent' },
  },
  golden_duck: {
    play: { t: 'dealDamage', scope: 'allEnemyUnits', amount: 2 },
  },
  hatchling_bomb: {
    otherCardsDmgBonus: 1,
  },
  heroic_strike: {
    needs: 'enemyUnit',
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 4, excessTo: 'enemyBase' },
  },
  blues_bluestreak: {
    play: { t: 'dealDamage', scope: 'leftmostEnemy', amount: 4 },
  },
  energonicons: {
    play: {
      t: 'modalChoice',
      choices: [
        { label: 'Deal -2 Hp to a pig', text: 'Deal -2 Hp to target pig.', task: { t: 'dealDamage', scope: 'enemyUnit', amount: 2 } },
        { label: 'Give a bird +1|+1', text: 'Give target bird +1|+1.', task: { t: 'modStats', scope: 'ownUnit', atk: 1, hp: 1 } },
        { label: 'Give the Nest +3 Hp', text: 'Give the Nest +3 Hp.', task: { t: 'healBase', to: 'self', amount: 3 } },
      ],
    },
  },
  betrayal: {
    needs: 'ownUnit',
    play: {
      t: 'modStats',
      scope: 'ownUnit',
      atk: 5,
      hp: 5,
      cantMultiTarget: true,
      then: [{ t: 'damageBase', to: 'self', amount: 3 }],
    },
  },
  sugar_rushed_bubbles: {
    death: { t: 'dealDamage', scope: 'any', amount: 2, repeat: 2 },
  },
  tnt_rocket: {
    needs: 'enemyUnit',
    play: {
      t: 'dealDamage',
      scope: 'enemyUnit',
      amount: 3,
      then: [{ t: 'damageBase', to: 'self', amount: 3 }],
    },
  },
  band_pigs: {
    play: { t: 'setNextTrickDmgBonus', amount: 2 },
  },
  matey: {
    play: { t: 'modStats', scope: 'enemyUnit', rallySelfDmg: 1 },
  },
  poltergeist: {
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 1, atk: -1 },
  },
  reckless_pig: {
    play: { t: 'damageBase', to: 'self', amount: 3 },
  },
  forest_pigmies: {
    cantDamageBase: true,
    cleaveAdjacent: true,
  },
  haunted_claw: {
    needs: 'enemyUnit',
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 6, excessTo: 'ownBase' },
  },
  mynhogs: {
    death: { t: 'dealDamage', scope: 'sameLaneEnemy', amount: 3 },
  },
  slappy_go_lucky: {
    sor: { t: 'dealDamage', scope: 'otherOwnUnit', amount: 2 },
  },
  black_storm: {
    needs: 'enemyUnit',
    play: {
      t: 'dealDamage',
      scope: 'enemyUnit',
      amount: 4,
      then: [{ t: 'healBase', to: 'self', amount: 4 }],
    },
  },
  cascading_explosion: {
    play: { t: 'dealDamage', scope: 'allUnits', amount: 2, repeatIfDestroyed: true },
  },
  greedork: {
    sor: { t: 'dealDamage', scope: 'self', amount: 2 },
  },
  tnt: {
    needs: 'enemyUnit',
    play: {
      t: 'dealDamage',
      scope: 'enemyUnit',
      amount: 5,
      then: [{ t: 'damageBase', to: 'enemy', amount: 3 }],
    },
  },
  jango_fatt: {
    play: { t: 'dealDamage', scope: 'any', amount: 2, repeat: 2 },
  },
  test_piggy: {
    play: { t: 'damageBase', to: 'both', amount: 3 },
  },
  boom_pig: {
    death: { t: 'dealDamage', scope: 'everything', amount: 1 },
  },
  dynamites: {
    play: { t: 'dealDamage', scope: 'enemy', amount: 2, splashOtherAmount: 1 },
  },
  firefighter_pigs: {
    play: { t: 'dealDamage', scope: 'allEnemies', amount: 1 },
  },
  leech: {
    play: {
      t: 'dealDamage',
      scope: 'any',
      amount: 3,
      then: [{ t: 'healBase', to: 'self', amount: 3 }],
    },
  },
  firecrackers: {
    play: { t: 'firecrackers' },
  },
  prince_porky: {
    dmgCap: 3,
  },
  tnts: {
    play: { t: 'dealDamage', scope: 'allEnemies', amount: 3 },
  },
  scuba_pig: {
    combatOnlyDmg: true,
  },
  poison_cloud: {
    needs: 'enemyUnit',
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2, rallySelfDmg: 1 },
  },
  professor_pig: {
    baseDmgCap: 1,
  },
  king_smack_xxl: {
    needs: 'enemyUnit',
    play: { t: 'kingSmackXxl' },
  },

  // =========================================================================
  // FAMILY 2: STAT BUFFS, DEBUFFS, TEMP MODIFIERS & STAT-SETTING
  // =========================================================================
  hatchling: {
    play: { t: 'modStats', scope: 'otherOwnUnit', hp: 1 },
  },
  red_optimus_prime: {
    sor: { t: 'modStats', scope: 'self', hp: 1 },
  },
  samantha: {
    condSelfAtk: { cond: 'noEnemyInLane', atk: 2 },
  },
  scary_blues: {
    death: { t: 'queueNextUnitBuff', nextUnitBuff: { atk: 1, hp: 1 } },
  },
  sweets_of_doom: {
    needs: 'anyUnit',
    play: { t: 'modStats', scope: 'anyUnit', setAtk: 3, setHp: 3 },
  },
  butterfly: {
    death: { t: 'modStats', scope: 'leftOwn', atk: 2 },
  },
  didgeridork: {
    needs: 'ownUnit',
    play: { t: 'didgeridork' },
  },
  druid: {
    play: { t: 'modStats', scope: 'self', atk: 1, hp: 2, cond: 'minEggs', condVal: 5 },
  },
  egg_blues: {
    sor: { t: 'modStats', scope: 'self', atk: 3 },
  },
  lily: {
    play: { t: 'modStats', scope: 'adjacentOwn', hp: 1 },
  },
  princess: {
    play: { t: 'healBase', to: 'both', amount: 4 },
  },
  royal_aid: {
    play: { t: 'modStats', scope: 'any', hp: 4 },
  },
  blue_squadron: {
    play: { t: 'modStats', scope: 'self', atk: 1, hp: 1, cond: 'hasSigil' },
  },
  circus_blues: {
    play: { t: 'modStats', scope: 'otherOwnUnit', atk: 2, temporary: true },
  },
  cleric: {
    play: { t: 'modStats', scope: 'self', atk: 2, hp: 1, cond: 'minEggs', condVal: 6 },
  },
  coach_chuck: {
    play: { t: 'modStats', scope: 'allOtherOwnUnits', atk: 1 },
  },
  poppy: {
    condSelfAtk: { cond: 'noOtherAllies', atk: 2 },
  },
  rage_chili: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', atk: 4, hp: 2, cantMultiTarget: true },
  },
  regrowth: {
    needs: 'ownUnit',
    play: {
      t: 'modStats',
      scope: 'ownUnit',
      hp: 3,
      then: [{ t: 'healBase', to: 'self', amount: 3 }],
    },
  },
  scary_bomb: {
    death: { t: 'healBase', to: 'enemy', amount: 4 },
  },
  waiter_chuck: {
    play: {
      t: 'modalChoice',
      choices: [
        { label: '+2 Atk', text: 'Gain +2 Atk.', task: { t: 'modStats', scope: 'self', atk: 2 } },
        { label: '+2 Hp', text: 'Gain +2 Hp.', task: { t: 'modStats', scope: 'self', hp: 2 } },
      ],
    },
  },
  peckm_amidala: {
    play: { t: 'modStats', scope: 'adjacentOwn', atk: 2, hp: 1 },
  },
  willow: {
    condSelfAtk: { cond: 'noEnemyInLane', atk: 3 },
  },
  wizard: {
    play: { t: 'modStats', scope: 'self', atk: 2, hp: 2, cond: 'minEggs', condVal: 8 },
    sor: { t: 'modStats', scope: 'self', atk: 2, hp: 2, cond: 'minEggs', condVal: 8 },
  },
  blue_padawan: {
    play: { t: 'modStats', scope: 'self', atk: 1, hp: 1, cond: 'unspentLastRound' },
  },
  very_angry: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', atk: 3, multiTargetPenaltyAtk: 2 },
  },
  c_3pyolk: {
    sor: { t: 'modStats', scope: 'otherOwnUnit', atk: 2, hp: 2 },
  },
  mighty_eagle_alpha_trion: {
    play: { t: 'modStats', scope: 'allEnemyUnits', atk: -2 },
  },
  space_red: {
    sor: { t: 'modStats', scope: 'self', atk: 1, hp: 1 },
  },
  stella_arcee: {
    play: { t: 'modStats', scope: 'allOtherOwnUnits', minAtk: 3, minHp: 3 },
  },
  balanced_pigs: {
    play: {
      t: 'modalChoice',
      choices: [
        { label: 'All pigs +1 Atk', text: 'Give all pigs +1 Atk.', task: { t: 'modStats', scope: 'allOwnUnits', atk: 1 } },
        { label: 'All pigs +1 Hp', text: 'Give all pigs +1 Hp.', task: { t: 'modStats', scope: 'allOwnUnits', hp: 1 } },
      ],
    },
  },
  muscle_pig: {
    condSelfAtk: { cond: 'noEnemyInLane', atk: 2 },
  },
  pigtrooper: {
    play: { t: 'modStats', scope: 'self', atk: 1, hp: 1, cond: 'leftmostLane' },
  },
  small_pig_thundercracker: {
    sor: { t: 'modStats', scope: 'self', atk: 1 },
  },
  snowtrooper: {
    play: { t: 'modStats', scope: 'self', atk: 1, hp: 1, cond: 'rightmostLane' },
  },
  battle_droid: {
    play: { t: 'queueNextUnitBuff', nextUnitBuff: { atk: 2, hp: 0, roundOnly: true } },
  },
  butler_pig: {
    play: { t: 'modStats', scope: 'self', atk: 2, hp: 2, cond: 'allyMinAtk', condVal: 5 },
  },
  farting_pig: {
    play: { t: 'modStats', scope: 'otherOwnUnit', hp: 1 },
    sor: { t: 'modStats', scope: 'otherOwnUnit', hp: 1 },
  },
  handsome_pig: {
    play: { t: 'healBase', to: 'self', amount: 2 },
  },
  jeweler_pig: {
    play: { t: 'modStats', scope: 'self', hp: 2, cond: 'notFirstCard' },
  },
  scarecrow_pig: {
    play: { t: 'modStats', scope: 'otherUnit', swapStats: true },
  },
  servant_pig: {
    play: { t: 'modStats', scope: 'any', hp: 1 },
  },
  umbrella_ziplines: {
    needs: 'twoOwnUnits',
    play: { t: 'swapUnits', atk: 1, hp: 1 },
  },
  cabbage_pig: {
    death: { t: 'modStats', scope: 'otherOwnUnit', atk: 1, hp: 3 },
  },
  crystal_pig: {
    play: { t: 'modStats', scope: 'sameLaneEnemy', setAtk: 1 },
  },
  farmer_pig: {
    play: { t: 'modStats', scope: 'otherOwnUnit', atk: 2, hp: 1 },
  },
  lick: {
    play: { t: 'modStats', scope: 'any', hp: 6 },
  },
  revitalization: {
    play: { t: 'modStats', scope: 'any', hp: 4, dualDiff: true },
  },
  window_washer_pig: {
    condSelfAtk: { cond: 'evenRound', atk: 2 },
  },
  age_race: {
    needs: 'enemyUnit',
    play: { t: 'modStats', scope: 'enemyUnit', setAtk: 1, setHp: 1 },
  },
  crocodile_pigs: {
    condSelfAtk: { cond: 'enemyInLane', atk: 2 },
  },
  royal_guard: {
    play: { t: 'spendOptional', spendCost: 3, atk: 3, hp: 3 },
  },
  bat_pig: {
    laneEnemyAtkAura: -1,
  },
  demonic_transform: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', setAtk: 5, setHp: 5 },
  },
  gardener_pig: {
    play: { t: 'modSigil', counterTarget: 'both' },
  },
  bubbles_jazz: {
    flatDmgReduce: 2,
  },

  // =========================================================================
  // FAMILY 3: TOKEN GENERATION & SUMMON
  // =========================================================================
  beatrice: {
    play: { t: 'makeToken', spec: 'pig_0_1_guard', owner: 'opp', placement: 'choose' },
  },
  defend: {
    needs: 'enemyLaneWithOpenOwn',
    play: { t: 'makeToken', spec: 'bird_3_4', placement: 'inFrontOfEnemy' },
  },
  sleepwalking_bomb: {
    play: { t: 'makeToken', spec: 'pig_2_2', owner: 'opp', placement: 'choose' },
  },
  call_in_the_flock: {
    play: { t: 'makeToken', spec: 'bird_2_2', count: 2 },
  },
  wicket: {
    death: { t: 'makeToken', spec: 'bird_1_1', placement: 'eachOtherLane' },
  },
  flood: {
    play: { t: 'dealDamage', scope: 'allUnits', amount: 2, tokenPerKill: 'bird_3_2' },
  },
  marksmen: {
    play: { t: 'makeToken', spec: 'bird_1_1', linkProtectOwner: true },
  },
  fired_up_chuck: {
    play: { t: 'makeToken', spec: 'bird_4_2' },
  },
  second_life: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', reviveOnce: true },
  },
  criminal_chuck: {
    death: { t: 'makeToken', spec: 'bird_2_2', placement: 'rightLane' },
  },
  hatchling_silver: {
    death: { t: 'makeToken', spec: 'bird_7_5', placement: 'here' },
  },
  revive: {
    play: {
      t: 'summonDiscard',
      count: 1,
      then: [{ t: 'draw', n: 1 }],
    },
  },
  dramatic_entrance: {
    needs: 'openLane',
    play: { t: 'dramaticEntrance' },
  },
  statue_of_mighty_eagle: {
    play: {
      t: 'healBase',
      to: 'self',
      amount: 6,
      then: [
        { t: 'makeToken', spec: 'bird_6_6' },
        { t: 'draw', n: 1 },
      ],
    },
  },
  shark_pigs: {
    onAttackBase: { t: 'makeToken', spec: 'pig_1_1' },
  },
  host_pig: {
    play: {
      t: 'makeToken',
      spec: 'bird_1_1',
      owner: 'opp',
      then: [{ t: 'makeToken', spec: 'pig_1_1', owner: 'self' }],
    },
  },
  assembly_line: {
    play: {
      t: 'modalChoice',
      chooseCount: 2,
      choices: [
        { label: 'Make a 2|1 pig', text: 'Make a 2|1 pig.', task: { t: 'makeToken', spec: 'pig_2_1' } },
        { label: 'Give all pigs +1|+1', text: 'Give all pigs +1|+1.', task: { t: 'modStats', scope: 'allOwnUnits', atk: 1, hp: 1 } },
      ],
    },
  },
  blue_potion: {
    needs: 'ownUnit',
    play: { t: 'makeCopies', copyCount: 2, copyStats: { atk: 1, hp: 1 } },
  },
  pharaoh_pig: {
    death: { t: 'makeToken', spec: 'pig_3_3_pharaoh', placement: 'here' },
  },
  agent_pig: {
    beforeCombat: { t: 'makeToken', spec: 'pig_1_1', placement: 'inFrontOfEnemy' },
  },
  protect: {
    play: {
      t: 'makeToken',
      spec: 'pig_2_3',
      then: [{ t: 'healBase', to: 'self', amount: 3 }],
    },
  },
  superpork: {
    play: { t: 'makeToken', spec: 'pig_3_3' },
  },
  dark_shaman: {
    onSelfDestroyEnemy: { t: 'makeToken', spec: 'pig_1_2' },
  },
  night_of_the_living_pork: {
    play: { t: 'makeToken', spec: 'pig_2_2', count: 3 },
  },
  zombie_knight: {
    death: { t: 'makeToken', spec: 'pig_3_2', placement: 'here' },
  },
  front_line: {
    play: { t: 'makeToken', spec: 'pig_2_2', placement: 'eachEnemy' },
  },
  ufo: {
    play: { t: 'makeToken', spec: 'pig_3_2' },
    death: { t: 'makeToken', spec: 'pig_3_2' },
  },
  call_undead: {
    play: { t: 'summonDiscard', then: [{ t: 'copySummonedUnit' }] },
  },
  call_in_full: {
    play: { t: 'makeToken', spec: 'pig_4_3', count: 4 },
  },

  // =========================================================================
  // FAMILY 4: DRAW, DISCARD, HAND-ADD & DECK MANIPULATION
  // =========================================================================
  choose_your_bird: {
    play: { t: 'drawKeepDiscard', n: 3, keepCount: 1 },
  },
  hazel: {
    death: { t: 'addCardToHand', cardKey: 'egg_bomb' },
  },
  lake_of_wizz: {
    play: { t: 'draw', n: 1, drawWatch: 'drawAnother' },
  },
  ninja_chuck: {
    playCostDiscard: 1,
  },
  the_mighty_eagle_song: {
    play: { t: 'draw', n: 1, perDamagedAlly: true },
  },
  tricksters: {
    onDrawCard: { t: 'modStats', scope: 'self', atk: 2, temporary: true },
  },
  smash_soft: {
    play: {
      t: 'dealDamage',
      scope: 'any',
      amount: 2,
      ifDestroyed: { t: 'draw', n: 1 },
    },
  },
  quick_draw: {
    play: { t: 'draw', untilHand: 4 },
  },
  scary_chuck: {
    play: { t: 'draw', n: 1, drawWatch: 'buffUnit', atk: 1, hp: 1 },
  },
  lando_birdissan: {
    play: { t: 'draw', n: 2, cond: 'emptyHand' },
  },
  toy_slingshot: {
    play: {
      t: 'draw',
      n: 2,
      then: [{ t: 'draw', n: 2, cond: 'noEggsLeft' }],
    },
  },
  thunderbird: {
    play: { t: 'thunderbird' },
  },
  off_duty_matilda: {
    play: {
      t: 'draw',
      n: 1,
      then: [{ t: 'discardCards', discardMode: 'hand', count: 1 }],
    },
  },
  piggy_mccool: {
    onDealDamage: { t: 'draw', n: 1 },
  },
  fire_orb: {
    play: { t: 'fireOrb' },
  },
  gaia: {
    play: { t: 'gaiaLook' },
  },
  off_duty_red: {
    play: { t: 'modStats', scope: 'self', atkPerDiscardUnit: 1 },
  },
  alien_pig: {
    play: { t: 'discardCards', discardMode: 'bothDeckTop', count: 3 },
  },
  minion_pig: {
    play: { t: 'discardCards', discardMode: 'storeFaceDown', count: 1 },
    death: { t: 'returnStoredCard' },
  },
  trash_collector_pig: {
    play: { t: 'draw', n: 1, reveal: true },
  },
  crash_landing: {
    needs: 'enemyUnit',
    playCostDiscard: 1,
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 5 },
  },
  energy_drain: {
    play: { t: 'energyDrain' },
  },
  imperial_probe_droid: {
    play: { t: 'discardCards', discardMode: 'oppDeckTopOpt', count: 1 },
  },
  minion_leader: {
    play: { t: 'discardCards', discardMode: 'hand', count: 1 },
    death: { t: 'draw', n: 2 },
  },
  sabotage: {
    play: {
      t: 'draw',
      n: 1,
      then: [{ t: 'discardCards', discardMode: 'oppHand', count: 1 }],
    },
  },
  taco: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', atk: 1, hp: 2, minAtkAfterBuff: 5 },
  },
  tie_fighter_pilot: {
    onAttackBase: { t: 'draw', n: 1 },
  },
  feed_the_king: {
    play: {
      t: 'healBase',
      to: 'self',
      healPerDiscardTrick: 1,
      then: [{ t: 'draw', n: 1 }],
    },
  },
  salvage: {
    play: { t: 'salvageBottom', count: 2 },
  },
  flying_search_pig: {
    play: {
      t: 'draw',
      n: 2,
      then: [{ t: 'discardCards', discardMode: 'hand', count: 2 }],
    },
  },
  porcula: {
    onSelfDestroyEnemy: { t: 'draw', n: 1 },
  },
  join_the_pork_side: {
    play: { t: 'joinThePorkSide' },
  },
  haunting_spirits: {
    needs: 'enemyUnit',
    play: {
      t: 'dealDamage',
      scope: 'enemyUnit',
      amount: 2,
      then: [{ t: 'dealDamage', scope: 'enemyUnit', amount: 2, repeatOnlyPerDiscardUnit: true }],
    },
  },
  pirate_captain: {
    play: { t: 'pirateSwapDiscardDeck' },
  },
  bounty: {
    needs: 'enemyUnit',
    play: {
      t: 'dealDamage',
      scope: 'enemyUnit',
      amount: 1,
      ifSurvived: { t: 'draw', n: 1 },
    },
  },
  cross_portal: {
    play: {
      t: 'allowReactUnit',
      then: [{ t: 'draw', n: 1 }],
    },
  },
  rogue_leader: {
    onDrawCard: { t: 'damageBase', to: 'enemy', amount: 1 },
  },
  captain_redbeard: {
    play: { t: 'draw', n: 1, fromBottom: true },
  },
  clam_pig: {
    play: {
      t: 'discardCards',
      discardMode: 'deckTop',
      count: 4,
      then: [{ t: 'draw', n: 1 }],
    },
  },
  wealthy_rogue: {
    onTakeDamage: { t: 'draw', n: 1 },
  },
  marble_loot_crate: {
    playCostDiscard: 1,
    play: { t: 'draw', n: 4 },
  },
  necromancer: {
    play: { t: 'salvageChooseUnit' },
  },

  // =========================================================================
  // FAMILY 5: STUN, RECALL, LANE MOVEMENT & SWAPPING
  // =========================================================================
  ham_solo: {
    play: { t: 'stunUnit', scope: 'sameLaneEnemy' },
  },
  sling_scope: {
    needs: 'ownUnit',
    play: { t: 'moveUnitTask', scope: 'ownUnit', moveMode: 'inFrontOfEnemy', atk: 2 },
  },
  charged_matilda: {
    play: { t: 'swapUnits', scope: 'otherOwnUnit' },
  },
  chucks_fans: {
    play: { t: 'modStats', scope: 'otherOwnUnit', atk: 3, hp: 3, stun: true },
  },
  cordon_bleugh: {
    play: {
      t: 'modStats',
      scope: 'allEnemyUnits',
      atk: -1,
      then: [{ t: 'stunUnit', scope: 'allEnemyUnits', exactAtk: 1 }],
    },
  },
  hard_blow: {
    needs: 'enemyUnit',
    play: { t: 'stunUnit', scope: 'enemyUnit', destroyIfStunned: true },
  },
  ice_bird: {
    onDamageEnemyUnit: { t: 'stunUnit', scope: 'sameLaneEnemy', stunNextRound: true },
  },
  stella: {
    play: { t: 'moveUnitTask', scope: 'enemyUnit', moveMode: 'toThisLane' },
  },
  striped_bird: {
    death: { t: 'recallSelfInstead' },
  },
  anger_management: {
    play: { t: 'makeToken', spec: 'bird_4_5', stun: true },
  },
  bard: {
    play: { t: 'stunUnit', scope: 'enemyUnit' },
  },
  princess_leia: {
    play: { t: 'moveUnitTask', scope: 'otherUnit', moveMode: 'anyOpen' },
  },
  charged_red: {
    beforeCombat: {
      t: 'bonusAttack',
      then: [{ t: 'stunUnit', scope: 'self' }],
    },
  },
  hatchling_stella: {
    play: { t: 'moveUnitTask', scope: 'otherOwnUnit', moveMode: 'anyOpen' },
  },
  monster_red: {
    play: { t: 'recallTarget', scope: 'enemyUnit', maxAtk: 3 },
  },
  birdquake: {
    play: { t: 'birdquake' },
  },
  guardian: {
    onEnemyBeforeAttack: { t: 'guardianIntercept' },
  },
  pink_potion: {
    play: { t: 'recallTarget', scope: 'allEnemyUnits' },
  },
  matildas_medicine: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', clearHpCounters: true, atk: 1 },
  },
  skulkers: {
    onTakeDamageSurvive: { t: 'recallTarget', scope: 'self' },
  },
  bomb_drift: {
    play: { t: 'stunUnit', scope: 'self' },
  },
  monster_chuck: {
    play: { t: 'stunUnit', scope: 'lowestAtkEnemy' },
  },
  obi_wan_kaboomi: {
    onDamageEnemyUnit: { t: 'moveUnitTask', scope: 'sameLaneEnemy', moveMode: 'left1' },
  },
  frost_savage: {
    onStunEnemy: { t: 'dealDamage', scope: 'sameLaneEnemy', amount: 3 },
  },
  smash_hard: {
    needs: 'enemyUnit',
    play: { t: 'destroyTarget', scope: 'enemyUnit', adjStun: true },
  },
  space_egg: {
    needs: 'enemyUnit',
    play: {
      t: 'stunUnit',
      scope: 'enemyUnit',
      then: [{ t: 'dealDamage', scope: 'allEnemyUnits', amount: 4 }],
    },
  },
  mighty_falcon: {
    needs: 'ownUnit',
    play: { t: 'recallTarget', scope: 'ownUnit', spec: 'bird_4_3' },
  },
  dogzilla: {
    play: { t: 'stunUnit', scope: 'enemyUnit', rememberStunTarget: true },
    sor: { t: 'dogzillaRestun' },
  },
  teleporting_terence: {
    onAfterAttack: { t: 'moveUnitTask', scope: 'self', moveMode: 'anyOpen' },
  },
  bubble: {
    needs: 'ownUnit',
    play: { t: 'moveUnitTask', scope: 'ownUnit', moveMode: 'anyOpen' },
  },
  bird_trap: {
    needs: 'enemyUnit',
    play: { t: 'stunUnit', scope: 'enemyUnit', maxAtk: 4 },
  },
  disguise: {
    needs: 'enemyUnit',
    play: { t: 'moveUnitTask', scope: 'enemyUnit', moveMode: 'anyOpen', atk: -2, temporary: true },
  },
  boss_blimp: {
    needs: 'ownUnit',
    play: { t: 'moveUnitTask', scope: 'ownUnit', moveMode: 'anyOpen', atk: 1, hp: 2 },
  },
  prisoner_pig: {
    entersStunnedUntilDraws: 3,
  },
  balloon_pig: {
    sor: { t: 'moveUnitTask', scope: 'self', moveMode: 'anyOpen' },
  },
  controller_space_pig: {
    play: { t: 'moveUnitTask', scope: 'ownUnit', moveMode: 'anyOpen', atk: 1 },
  },
  swimmer_pig: {
    onTakeDamageSurvive: { t: 'moveUnitTask', scope: 'self', moveMode: 'anyOpen' },
  },
  witch_pig: {
    play: {
      t: 'recallTarget',
      scope: 'otherOwnUnit',
      recallSetCost: 1,
      recallPlayableThisRound: true,
    },
  },
  doctor_pig: {
    play: { t: 'modStats', scope: 'ownUnit', clearHpCounters: true },
  },
  piggy_air_force: {
    needs: 'enemyUnit',
    play: {
      t: 'destroyTarget',
      scope: 'enemyUnit',
      then: [
        { t: 'recallTarget', scope: 'enemyUnit' },
        { t: 'stunUnit', scope: 'enemyUnit' },
      ],
    },
  },
  recruit: {
    play: { t: 'recruit' },
  },
  bombina: {
    play: { t: 'moveUnitTask', scope: 'enemyUnit', moveMode: 'toThisLane' },
    death: { t: 'dealDamage', scope: 'sameLaneEnemy', amount: 3 },
  },
  iceball: {
    needs: 'enemyUnit',
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2, stun: true },
  },
  painter_pig: {
    play: { t: 'recallTarget', scope: 'otherOwnUnit', spawnSameStats: true },
  },
  police_pigs: {
    play: { t: 'recallTarget', scope: 'enemyUnit' },
  },
  trampoline: {
    needs: 'enemyUnit',
    play: { t: 'recallTarget', scope: 'enemyUnit', recallCostDelta: 1 },
  },
  construction_pig: {
    play: { t: 'stunUnit', scope: 'enemyUnit' },
  },
  magician_pig: {
    onEnemyPlayed: { t: 'moveUnitTask', scope: 'self', moveMode: 'adjacent' },
  },
  helmet_pig_galvatron: {
    play: { t: 'moveUnitTask', scope: 'ownUnit', moveMode: 'anyOpen', bonusAttackAfter: true },
  },
  tie_fighter: {
    onAttackBase: { t: 'tieFighterMove' },
  },
  primeval_frost_hog: {
    onAfterAttack: { t: 'stunUnit', scope: 'self', stunNextRound: true },
  },

  // =========================================================================
  // FAMILY 6: COST MODIFIERS, RESOURCE MANIPULATION & TURN CONTROL
  // =========================================================================
  petunia: {
    costAura: { scope: 'ownUnit', delta: -1 },
  },
  hoth: {
    costAura: { scope: 'ownUnit', delta: -2 },
    death: { t: 'destroyTarget', scope: 'allOwnUnits' },
  },
  tatooine: {
    costAura: { scope: 'firstOwnUnit0' },
  },
  ruby: {
    costAura: { scope: 'ownCost1To0' },
  },
  will: {
    costAura: { scope: 'allCostLe1To2' },
  },
  snapping_flower: {
    costAura: { scope: 'allTrick', delta: 1 },
  },
  witch: {
    selfCostMod: { kind: 'allyDestroyedLastRound0' },
  },
  truculent_red: {
    selfCostMod: { kind: 'perDiscardUnit' },
  },
  kit_fisto: {
    selfCostMod: { kind: 'perPlayedThisRound' },
  },
  chain_reaction: {
    selfCostMod: { kind: 'perPlayedThisRound' },
    play: { t: 'dealDamage', scope: 'any', amount: 3 },
  },
  lake_of_wisdom: {
    selfCostMod: { kind: 'perOtherHand' },
    play: { t: 'draw', untilHand: 5 },
  },
  medic_red: {
    play: { t: 'setNextCostMod', nextCostMod: { target: 'trick', delta: -2, roundOnly: true } },
  },
  scouting_blues: {
    play: { t: 'setNextCostMod', nextCostMod: { target: 'any', delta: -1 } },
  },
  hammer: {
    play: {
      t: 'dealDamage',
      scope: 'any',
      amount: 3,
      then: [{ t: 'setNextCostMod', nextCostMod: { target: 'unit', delta: -2, roundOnly: true } }],
    },
  },
  chewbirdca: {
    play: { t: 'eggBonus', n: 8 },
  },
  harvey: {
    death: { t: 'nextRoundEggBonus', n: 1, to: 'self' },
  },
  eggbot: {
    sor: {
      t: 'healBase',
      to: 'self',
      amount: 1,
      then: [{ t: 'eggBonus', n: 1 }],
    },
  },
  the_eggspark: {
    play: {
      t: 'eggBonus',
      n: 5,
      then: [{ t: 'nextRoundEggBonus', n: -2, to: 'self' }],
    },
  },
  r2_egg2: {
    play: {
      t: 'nextRoundEggBonus',
      n: 2,
      to: 'self',
      then: [{ t: 'setNextRoundCardCap', nextRoundCardCap: 2, to: 'self' }],
    },
  },
  golden_egg: {
    play: { t: 'restoreSpentEggs' },
  },
  toy_hogger_terence: {
    play: { t: 'loseOppEggs', n: 1 },
  },
  jumbled_hatchlings: {
    play: { t: 'jumbledHatchlings' },
  },
  magician_blues: {
    alwaysGoSecond: true,
  },
  // Pigs — Family 6
  magnet: {
    play: {
      t: 'eggBonus',
      n: 1,
      then: [{ t: 'grantExtraTurn' }],
    },
  },
  retractable_net: {
    play: { t: 'nextRoundEggBonus', n: -2, to: 'enemy' },
  },
  egg_pigs: {
    selfCostMod: { kind: 'noAllies0' },
  },
  old_helmet_pig: {
    selfCostMod: { kind: 'min2Allies0' },
  },
  dummy_opera_bird: {
    selfCostMod: { kind: 'min8Hand1' },
  },
  ambush: {
    selfCostMod: { kind: 'oppBaseDmgLastRound', amount: 2 },
    play: { t: 'makeToken', spec: 'pig_3_4' },
  },
  crackdown: {
    selfCostMod: { kind: 'ownBaseHpLe10', amount: 3 },
    needs: 'enemyUnit',
    play: { t: 'destroyTarget', scope: 'enemyUnit' },
  },
  emergency_provisions: {
    selfCostMod: { kind: 'perDiscardTrick' },
    play: { t: 'healBase', to: 'self', setBaseHp: 10 },
  },
  lard_vader: {
    selfCostMod: { kind: 'perLostBaseHp' },
  },
  burping_pig: {
    play: { t: 'setNextCostMod', nextCostMod: { target: 'trick', delta: 1, roundOnly: true, opp: true } },
  },
  pig_starscream: {
    play: { t: 'setNextCostMod', nextCostMod: { target: 'unit', delta: 1, roundOnly: true, opp: true } },
  },
  chef_pig: {
    costAura: { scope: 'ownTrick', delta: -1, minCost: 1 },
  },
  chef_pig_soundwave: {
    costAura: { scope: 'ownTrick', delta: -3, minCost: 1 },
  },
  air_force_ramp: {
    costAura: { scope: 'ownCard', delta: -1 },
  },
  mechanic_pig: {
    costAura: { scope: 'ownUnit', delta: -1 },
  },
  piglantis: {
    costAura: { scope: 'ownUnitSet1' },
    onAllyPlayed: { t: 'modStats', scope: 'playedUnit', setAtk: 1, setHp: 1 },
  },
  king_pig_as_bluedegon: {
    play: { t: 'setRoundCostAura', roundCostAura: { target: 'unit', delta: -3, minCost: 1 } },
  },
  the_push_button: {
    play: { t: 'draw', n: 1, drawCostDeltaThisRound: -4 },
  },
  egg_thief: {
    sor: { t: 'loseOppEggs', n: 1 },
  },
  pigiana_jones: {
    play: { t: 'nextRoundEggBonus', n: -1, to: 'self' },
  },
  queen_pig: {
    carryOverEggs: 3,
  },
  king_pig: {
    play: { t: 'setCostBaseHpNext' },
  },
  porko: {
    play: { t: 'setReverseCombat' },
  },
  portal_technician: {
    allowReactUnitPassive: true,
    play: { t: 'setDmgImmune', scope: 'self' },
  },

  // =========================================================================
  // FAMILY 7: DESTROY, SACRIFICE, MUTUAL FIGHT & DELAYED FINALE
  // =========================================================================
  duel_of_honor: {
    needs: 'ownAndEnemyUnit',
    play: { t: 'mutualFight' },
  },
  samurai: {
    play: { t: 'mutualFight', scope: 'self' },
  },
  grand_moff_tarkin_5: {
    onEnemyPlayed: { t: 'mutualFight', scope: 'self', useTriggerTarget: true },
  },
  hot_chili: {
    needs: 'enemyUnit',
    play: { t: 'destroyTarget', scope: 'enemyUnit' },
  },
  bird_flu: {
    needs: 'enemyUnit',
    play: { t: 'destroyTarget', scope: 'enemyUnit' },
  },
  rolling_cabbage: {
    needs: 'enemyUnit',
    play: { t: 'destroyTarget', scope: 'enemyUnit', maxCombinedStats: 8 },
  },
  red_ninja: {
    play: { t: 'destroyTarget', scope: 'enemyUnit', notPlayedThisRound: true },
  },
  astro_pig: {
    death: { t: 'destroyTarget', scope: 'enemyUnit', maxAtk: 2 },
  },
  announcer_pig: {
    play: { t: 'destroyTarget', scope: 'enemyUnit', maxAtk: 3, cond: 'allyMinAtk', condVal: 5 },
  },
  fire_pig: {
    play: { t: 'destroyTarget', scope: 'sameLaneEnemy', minAtk: 4 },
  },
  overwhelm: {
    play: {
      t: 'modStats',
      scope: 'allEnemyUnits',
      atk: -2,
      then: [{ t: 'destroyTarget', scope: 'allEnemyUnits', exactAtk: 0 }],
    },
  },
  cobalt_plateaus: {
    death: { t: 'destroyTarget', scope: 'greatestAndLowestAtkEnemy' },
  },
  space_wingman: {
    sor: { t: 'destroyTarget', scope: 'adjacentEnemy' },
  },
  mass_explosion: {
    play: { t: 'destroyTarget', scope: 'allUnits', noFinale: true, destroySigils: true },
  },
  survival_of_the_fittest: {
    needs: 'ownUnit',
    play: { t: 'destroyTarget', scope: 'ownUnit', destroyBelowTargetAtk: true },
  },
  eagles_sardine: {
    needs: 'enemyUnit',
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2, destroyIfCond: 'minEggs', destroyIfCondVal: 8 },
  },
  gnome: {
    playCostDestroyOwn: 1,
  },
  summoning_stone: {
    playCostDiscard: 1,
    playCostDestroyOwn: 1,
  },
  gardening_terence: {
    play: { t: 'destroyTarget', scope: 'otherOwnUnit', destroyAndGainStats: true },
  },
  gordon: {
    play: { t: 'destroyTarget', scope: 'enemyUnit', destroyAndGainStats: true },
  },
  jar_jar_wings: {
    play: { t: 'destroyTarget', scope: 'otherOwnUnit', destroyInOrderTo: { t: 'draw', n: 2 } },
  },
  off_course: {
    needs: 'ownUnit',
    play: { t: 'destroyTarget', scope: 'ownUnit', destroyInOrderTo: { t: 'dealDamage', scope: 'any', amount: 4 } },
  },
  spiky_firey_boulder: {
    needs: 'ownAndEnemyUnit',
    play: { t: 'destroyTarget', scope: 'ownUnit', destroyInOrderTo: { t: 'destroyTarget', scope: 'enemyUnit' } },
  },
  flock_of_birds: {
    needs: 'ownUnit',
    play: { t: 'flockOfBirds' },
  },
  mirror_image: {
    sor: { t: 'destroyTarget', scope: 'self' },
  },
  ships_kobald: {
    sor: { t: 'destroyTarget', scope: 'self', cond: 'noOtherAllies' },
  },
  snail_pig: {
    sor: {
      t: 'destroyTarget',
      scope: 'self',
      then: [{ t: 'makeToken', spec: 'pig_4_3', placement: 'here' }],
    },
  },
  dragon_leaflet: {
    play: {
      t: 'bonusAttack',
      then: [{ t: 'destroyTarget', scope: 'self' }],
    },
  },
  mirror_reflection: {
    onAfterAttacked: { t: 'destroyTarget', scope: 'self' },
  },
  fake_chuck: {
    onAllyDestroyed: { t: 'destroyTarget', scope: 'self' },
  },
  decoy_egg: {
    play: { t: 'markTargetOnSigil', scope: 'enemyUnit' },
    death: { t: 'destroyMarkedUnit' },
  },
  noble_sacrafice: {
    play: { t: 'modStats', scope: 'ownUnit', atk: 4, hp: 4, markOnSigil: true },
    death: { t: 'destroyMarkedUnit' },
  },
  dramatic_return: {
    play: { t: 'destroyTarget', scope: 'ownUnit', storeDestroyedOnSigil: true },
    death: { t: 'dramaticReturnFinale' },
  },
  melody: {
    play: { t: 'destroyTarget', scope: 'enemyUnit', storeDestroyedOnUnit: true },
    death: { t: 'melodyFinale' },
  },
  el_porkado: {
    play: { t: 'healBase', to: 'self', amount: 8 },
    death: { t: 'destroyOwnBase' },
  },
  darth_moar: {
    onAllyAttackUnit: { t: 'destroyTarget', scope: 'playedUnit' },
  },
  black_ninja: {
    destroyAfterHits: 3,
  },

  // =========================================================================
  // FAMILY 8: MULTI-LANE COMBAT, IMMUNITIES, PROTECTION & REDIRECTION
  // =========================================================================
  blues: {
    attackAdjacentLanes: true,
  },
  pigmy_shooters: {
    attackAdjacentLanes: true,
  },
  hatchling_chuck: {
    attackOnlyAdjacentLanes: true,
  },
  mage: {
    attackAllLanes: true,
    cantGainAtk: true,
  },
  blu_and_jewel: {
    doubleAttack: true,
  },
  space_bubbles: {
    cleaveRightUnit: true,
  },
  space_bomb: {
    cleaveLeftUnit: true,
  },
  jay_jake_and_jim: {
    cleaveAdjacent: true,
  },
  shaman: {
    attackLowestHpEnemy: true,
  },
  swimming_red: {
    cantAttackMinHp: 8,
  },
  el_porkador: {
    cantAttackAlone: true,
  },
  scary_terence: {
    blockEnemyPlayMaxAtk: 3,
  },
  helipig: {
    blockEnemyPlayMaxAtk: 2,
  },
  carbonite_ham_solo: {
    noReact: true,
    play: { t: 'makeToken', spec: 'bird_3_3' },
    death: { t: 'makeToken', spec: 'bird_3_3' },
  },
  umbrella_pig: {
    trickImmune: true,
  },
  ghost: {
    trickImmune: true,
  },
  banshee: {
    trickImmune: true,
  },
  sword_spirit: {
    baseTrickImmune: true,
  },
  piggy_sub: {
    dmgImmuneOddRound: true,
  },
  demonic_wizpig: {
    floorHpWhileOtherAlly: 1,
  },
  treasure_hunters: {
    ignoreFirstDmg: true,
  },
  knight: {
    redirectOwnBaseDmg: true,
  },
  super_bomb: {
    redirectAllyLethal: true,
  },
  ultra_fat_pig: {
    redirectAdjEnemyAttacks: true,
  },
  jewel: {
    baseDmgExtra: 1,
  },
  apprentice: {
    play: { t: 'setBaseShield' },
  },
  guard_knight: {
    grantOtherAlliesGuard: true,
  },
  weaken: {
    enemyPassiveAura: { atk: -2 },
  },
  old_nesting_burrows: {
    condAura: { kind: 'leftmostOwn', atk: 3 },
  },
  emblem_of_the_underdog: {
    condAura: { kind: 'max2OwnUnits', atk: 2 },
  },
  robo_tilda: {
    condAura: { kind: 'perDrawnThisRound', atk: 1 },
  },

  // =========================================================================
  // FAMILY 9: REACTIVE TRIGGERS, LIFESTEAL, BOARD BUFFS & DAMAGE TRIGGERS
  // =========================================================================
  bad_hair_chuck: {
    onOwnBaseDamage: { t: 'modStats', scope: 'self', atk: 2 },
  },
  berserker: {
    onAnyAllyDamage: { t: 'modStats', scope: 'self', atk: 1 },
  },
  luiz: {
    onAnyAllyDamageSurvive: { t: 'modStats', scope: 'playedUnit', atk: 1, hp: 1 },
  },
  hatchling_red: {
    onTakeDamageSurvive: { t: 'modStats', scope: 'self', atk: 4 },
  },
  avenger: {
    onTakeDamageSurvive: { t: 'modStats', scope: 'self', atk: 3 },
  },
  dylan: {
    onTakeDamage: { t: 'damageBase', to: 'enemy', amount: 1 },
  },
  tentacle: {
    onTakeDamage: { t: 'damageBase', to: 'self', amount: 2 },
  },
  charged_bomb: {
    onTakeDamageSurvive: { t: 'modStats', scope: 'self', atk: 2, hp: 2 },
  },
  master_yoda: {
    onTakeDamage: { t: 'bonusAttack' },
  },
  shockwave_bomb: {
    onDealDamage: { t: 'modStats', scope: 'self', atk: 1 },
    play: { t: 'dealDamage', scope: 'allOtherOwnUnits', amount: 1 },
  },
  preistess: {
    lifestealBaseCap: 20,
  },
  royal_guard_epic: {
    lifestealBaseCap: 20,
  },
  jabba_the_hog: {
    onAnyEnemyUnitDamaged: { t: 'jabbaReduceAtk' },
  },
  terence_as_heatwave: {
    onSelfDestroyEnemySurvive: { t: 'bonusAttack' },
  },
  silver: {
    onAttack: { t: 'dealDamage', scope: 'adjacentEnemy', amount: 1 },
  },
  space_blues: {
    onAttack: { t: 'dealDamage', scope: 'adjacentEnemy', amount: 3 },
  },
  space_chuck: {
    onAttackSurvive: { t: 'dealDamage', scope: 'lowestHpEnemyOrBase', amount: 3 },
  },
  ninja_bowman: {
    onAttack: { t: 'damageBase', to: 'enemy', amount: 2 },
  },
  little_ninja: {
    onAttackBase: { t: 'modStats', scope: 'self', atk: 1 },
  },
  zam_weasel: {
    onAttackBase: { t: 'modStats', scope: 'self', atk: 1, hp: 1 },
  },
  tusken_raider: {
    onAttackBase: { t: 'modStats', scope: 'self', atk: 2, hp: 1 },
  },
  dark_knight: {
    onAttackBase: { t: 'damageBase', to: 'enemy', amount: 3 },
  },
  warhog: {
    onAllyAttack: { t: 'dealDamage', scope: 'sameLaneEnemy', amount: 1 },
  },
  hambo: {
    onEnemyAttackUnit: { t: 'damageBase', to: 'enemy', amount: 1 },
  },
  the_bird_that_cried_pig: {
    onEnemyPass: { t: 'damageBase', to: 'enemy', amount: 1 },
  },
  vengeful_crest: {
    onAllyDestroyed: { t: 'damageBase', to: 'enemy', amount: 2 },
  },
  scrap_machine: {
    onAllyDestroyed: { t: 'draw', n: 1 },
  },
  thunder_chuck: {
    onDestroyEnemy: { t: 'modStats', scope: 'self', atk: 2 },
  },
  soldier_pig: {
    onDestroyEnemy: { t: 'modStats', scope: 'self', atk: 1 },
  },
  chieftain: {
    onOtherAllyDestroyed: { t: 'modStats', scope: 'self', atk: 1, hp: 1 },
  },
  captn: {
    onOtherAllyDestroyed: { t: 'captnRevive' },
  },
  stone_guard: {
    onPlayTrick: { t: 'modStats', scope: 'self', atk: 2 },
  },
  jester_pig: {
    onPlayTrick: { t: 'healBase', to: 'self', amount: 2 },
  },
  dynamite_pig: {
    onPlayTrick: { t: 'dealDamage', scope: 'lowestHpEnemyOrBase', amount: 2 },
  },
  arianna: {
    onAllyPlayed: { t: 'modStats', scope: 'self', atk: 1 },
  },
  blu: {
    onAllyPlayed: { t: 'damageBase', to: 'enemy', amount: 1 },
  },
  soccer_boy: {
    onAllyPlayed: { t: 'dealDamage', scope: 'playedUnit', amount: 1 },
  },
  moa_windu: {
    onAllyPlayed: { t: 'modStats', scope: 'allOwnUnits', atk: 1, cond: 'playedUnitMaxAtk', condVal: 3, filterMaxAtk: 3 },
  },
  mighty_eagles_dojo: {
    onAllyPlayed: { t: 'modStats', scope: 'playedUnit', atk: 2, hp: 2 },
  },
  count_dodo: {
    onAllyPlayed: { t: 'modStats', scope: 'playedUnit', atk: 1, hp: 1 },
  },
  mighty_eagles_mountain: {
    onAllyPlayed: { t: 'setDmgImmune', scope: 'playedUnit' },
  },
  test_site: {
    onAllyPlayed: { t: 'modStats', scope: 'playedUnit', atk: 1, hp: 3, destroySelfSigil: true },
  },
  duplication_station: {
    onAllyPlayed: { t: 'dupStationTrigger' },
  },
  bird_catcher: {
    onEnemyPlayed: { t: 'modStats', scope: 'self', atk: 1, hp: 1, cond: 'sameLaneTrigger' },
  },
  eagle_dectector: {
    onEnemyPlayed: { t: 'dealDamage', scope: 'playedUnit', amount: 1 },
  },
  naval_mine: {
    onEnemyPlayed: { t: 'dealDamage', scope: 'playedUnit', amount: 4, destroySelfSigil: true },
  },
  pirate_veteran: {
    onAllyMove: { t: 'modStats', scope: 'playedUnit', atk: 2, hp: 1 },
  },

  // =========================================================================
  // FAMILY 10: UNIQUE MECHANICS, COPIES, STEAL, DECK PEEK & MISC ABILITIES
  // =========================================================================
  redkin_skywalker: {
    play: { t: 'modStats', scope: 'self', atkPerHandCard: -1 },
  },
  opera_pig: {
    play: { t: 'modStats', scope: 'self', atkPerHandCard: 1, hpPerHandCard: 1 },
  },
  skateboard_blues: {
    play: { t: 'modStats', scope: 'self', atkPerOtherPlayedThisRound: 1 },
  },
  gale: {
    play: { t: 'modStats', scope: 'self', atkPerOtherAlly: 2 },
  },
  porkatron: {
    beforeCombat: { t: 'modStats', scope: 'self', atkPerUnspentEggs: 1 },
  },
  billy: {
    play: { t: 'modStats', scope: 'ownUnit', atk: 3 },
    death: { t: 'modStats', scope: 'ownUnit', hp: 3 },
  },
  orange_potion: {
    play: { t: 'dealDamage', scope: 'enemyUnit', amount: 3 },
    death: { t: 'dealDamage', scope: 'enemyUnit', amount: 3 },
  },
  flower_sprouts: {
    beforeCombat: { t: 'dealDamage', scope: 'allUnits', amount: 1 },
  },
  royal_bomb: {
    death: { t: 'dealDamage', scope: 'allEnemies', amount: 2 },
  },
  pig_city: {
    beforeCombat: { t: 'modStats', scope: 'allOwnUnits', atk: 1, hp: 1 },
  },
  dance_party: {
    play: { t: 'stunUnit', scope: 'allEnemyUnits' },
    sor: { t: 'stunUnit', scope: 'enemyUnit' },
  },
  snowy_mountains: {
    sor: { t: 'modStats', scope: 'any', hp: 3 },
  },
  the_superweapon: {
    sor: { t: 'dealDamage', scope: 'enemyUnit', amount: 2, scalingDmgInc: 1 },
  },
  mighty_eagles_sword: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', atk: 3, hp: 3, grantTraits: ['guard'], cantDamageBase: true },
  },
  enrage: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', atk: 1, hp: 4, grantTraits: ['piercing'] },
  },
  golden_chili: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', atk: 1, hp: 2, bonusAttackAfter: true },
  },
  king_sling: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', setAtk: 4, dmgImmuneThisRound: true },
  },
  ironclad: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', hp: 1, grantTraits: ['guard', 'shielded'] },
  },
  flash_bomb: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', hp: 2, dmgImmuneThisRound: true },
  },
  plunger_bow: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', grantTraits: ['piercing', 'shielded'], temporary: true },
  },
  poached_eggs: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', hp: 3, nextRoundHp: 2 },
  },
  pig_snot: {
    needs: 'ownUnit',
    play: { t: 'modStats', scope: 'ownUnit', atk: 2, grantTraits: ['shielded'], temporary: true, dualDiff: true },
  },
  gate_crasher: {
    play: { t: 'grantTrait', scope: 'self', grantTraits: ['piercing'], temporary: true },
  },
  toucan_pig: {
    sor: { t: 'grantTrait', scope: 'self', grantTraits: ['piercing'] },
  },
  knight_pig: {
    play: { t: 'modStats', scope: 'self', atk: 1, grantTraits: ['shielded'], temporary: true },
  },
  trumpet_pigs: {
    play: { t: 'modStats', scope: 'self', atk: 3, grantTraits: ['shielded'], temporary: true },
  },
  imperial_guard: {
    play: { t: 'modStats', scope: 'self', grantTraits: ['guard', 'shielded'], cond: 'noOtherAllies' },
  },
  marine_knight: {
    play: { t: 'modStats', scope: 'self', atk: 2, hp: 2, cond: 'baseHpMax', condVal: 10 },
  },
  pirate: {
    play: { t: 'dealDamage', scope: 'allEnemies', amount: 2, cond: 'deckMax', condVal: 25 },
  },
  swimming_terence: {
    play: {
      t: 'modalChoice',
      choices: [
        { label: '+1 Atk this round', task: { t: 'modStats', scope: 'self', atk: 1, temporary: true } },
        { label: 'Shielded this round', task: { t: 'grantTrait', scope: 'self', grantTraits: ['shielded'], temporary: true } },
      ],
    },
    sor: {
      t: 'modalChoice',
      choices: [
        { label: '+1 Atk this round', task: { t: 'modStats', scope: 'self', atk: 1, temporary: true } },
        { label: 'Shielded this round', task: { t: 'grantTrait', scope: 'self', grantTraits: ['shielded'], temporary: true } },
      ],
    },
  },
  at_at: {
    play: {
      t: 'modalChoice',
      choices: [
        { label: 'Piercing', text: 'Gain Piercing.', task: { t: 'grantTrait', scope: 'self', grantTraits: ['piercing'] } },
        { label: 'Shielded', text: 'Gain Shielded.', task: { t: 'grantTrait', scope: 'self', grantTraits: ['shielded'] } },
      ],
    },
  },
  avian_academy: {
    play: {
      t: 'modalChoice',
      chooseCount: 4,
      choices: [
        { label: 'Deal -3 Hp to a pig', text: 'Deal -3 Hp to target pig.', task: { t: 'dealDamage', scope: 'enemyUnit', amount: 3 } },
        { label: 'Give a bird +1|+2', text: 'Give target bird +1|+2.', task: { t: 'modStats', scope: 'ownUnit', atk: 1, hp: 2 } },
        { label: 'Give Nest +4 Hp', text: 'Give the Nest +4 Hp.', task: { t: 'healBase', to: 'self', amount: 4 } },
        { label: 'Draw a card', text: 'Draw a card.', task: { t: 'draw', n: 1 } },
      ],
    },
  },
  lightning_bird: {
    death: { t: 'makeToken', spec: 'bird_3_3', placement: 'here', bonusAttackAfter: true },
  },
  flood_of_hatchlings: {
    play: { t: 'makeToken', spec: 'bird_2_1', count: 3, bonusAttackAfter: true },
  },
  epic_sax_pig: {
    beforeCombat: { t: 'makeToken', spec: 'pig_1_1', placement: 'eachOpenLane' },
  },
  frozen_primeval: {
    death: { t: 'makeToken', spec: 'pig_5_5' },
  },
  secret_meeting: {
    play: { t: 'summonDiscard', summonDiscardCosts: [1, 2] },
  },
  happy_birthday: {
    play: { t: 'summonDiscard', maxCost: 4, count: 2 },
  },
  illusionist: {
    play: { t: 'makeCopies', scope: 'otherOwnUnit', exactCopy: true, halfRoundUp: true },
  },
  dancing_pigs: {
    play: { t: 'modStats', scope: 'otherOwnUnit', copyTargetStats: true },
  },
  copypig: {
    play: { t: 'modStats', scope: 'otherOwnUnit', gainTraitsAndAbilities: true },
  },
  hot_dog_vendor: {
    death: { t: 'hotDogVendorRevive' },
  },
  bunny_pig: {
    death: { t: 'bottomDeckInstead' },
  },
  dj_pig: {
    play: { t: 'stealUnit', stealInFrontOfEnemy: true },
  },
  pig_plot_potion: {
    needs: 'enemyUnitMax2AtkOpenLane',
    play: { t: 'stealUnit', maxAtk: 2 },
  },
  telebird: {
    play: {
      t: 'damageBase',
      to: 'enemy',
      amount: 4,
      then: [{ t: 'setNextRoundBaseHeal', nextRoundBaseHeal: 4, to: 'enemy' }],
    },
  },
  mighty_dragon: {
    play: { t: 'dealDamage', dmgHalfEnemyBase: true },
  },
  biker_scout: {
    death: { t: 'dealDamage', scope: 'enemyUnit', dmgEqualSelfAtk: true },
  },
  alien_tnt: {
    needs: 'enemyUnit',
    play: { t: 'dealDamage', scope: 'enemyUnit', dmgPerHandCard: 1 },
  },
  missile_strike: {
    play: { t: 'dealDamage', scope: 'any', amount: 1, repeatPerPlayedThisRound: true },
  },
  bomb_patch: {
    play: { t: 'dealDamage', scope: 'everything', amount: 3, cond: 'hasOwnUnit' },
  },
  jo: {
    play: { t: 'discardCards', discardMode: 'hand', count: 1, healEqualDiscardCost: true },
  },
  paladin: {
    play: { t: 'setNextCardHealBase' },
  },
  scary_red: {
    play: { t: 'draw', n: 1, discardOnNextRound: true },
  },
  arena_pig: {
    play: { t: 'draw', n: 1, to: 'both' },
  },
  postman_pig: {
    sor: { t: 'draw', n: 1, to: 'both' },
  },
  golden_pig: {
    death: { t: 'draw', n: 1, to: 'enemy' },
  },
  energy_surge: {
    play: { t: 'draw', n: 3 },
    death: { t: 'discardCards', discardMode: 'allHand' },
  },
  landfill: {
    sor: { t: 'discardCards', discardMode: 'allHand', then: [{ t: 'draw', n: 4 }] },
  },
  pig_drone: {
    beforeCombat: { t: 'discardCards', discardMode: 'ownDeckTopOpt' },
  },
  at_st: {
    play: { t: 'lookOwnDeckTop', count: 3 },
  },
  night_vision_goggles: {
    play: { t: 'reorderOppDeckTop' },
  },
  octopus_pig: {
    play: { t: 'winIfEmptyDeck' },
  },
  egg: {
    death: { t: 'makeToken', spec: 'bird_4_3', placement: 'here' },
  },
};
