import {
  CARDS,
  COLLECTIBLE_CARD_KEYS,
  publicCards,
  type CardDef,
  type EngineOverride,
  type PublicCard,
  type Rarity,
  type SigilType,
  type TraitKind,
  type WardSpec,
} from '../game/cards';
import { getExpansionYear } from '../game/expansionYears';

/** Alias for the engine's complete card definition type, used by V4 new expansion cards. */
export type CardDefinition = CardDef;

export type V4ChangeType = 'buff' | 'nerf' | 'rework' | 'text' | 'removed';

export interface V4CardOverride {
  changeType: V4ChangeType;
  name?: string;
  cost?: number;
  atk?: number;
  hp?: number;
  text?: string;
  countdown?: number | '∞' | null;
  charges?: number;
  rarity?: Rarity;
  traits?: TraitKind[];
  ward?: WardSpec | null;
  sigilType?: SigilType;
  abilityOverrides?: EngineOverride;
  removed?: boolean;
  /** Optional Phase 4 changelog summary, e.g. "2|2 → 2|3". */
  diffSummary?: string;
  /** Optional Phase 4 developer note explaining the change. */
  note?: string;
}

/**
 * Declarative V4 Pre-Release balance overrides.
 * Phase 2A: Bird text/keyword retrofits, buffs, nerfs, removals, and rework data/text overrides.
 */
export const V4_PREVIEW_OVERRIDES: Record<string, V4CardOverride> = {
  // ── Bird Text / Keyword Retrofits ──────────────────────────────────────────
  treasure_hunters: {
    changeType: 'text',
    traits: ['bubble'],
    text: '',
    abilityOverrides: { ignoreFirstDmg: undefined },
    diffSummary: 'Damage-ignore text → Bubble',
  },
  cleric: {
    changeType: 'text',
    text: 'Surge 6 eggs: give this +2|+1.',
    abilityOverrides: {
      play: undefined,
      surge: { minResources: 6, task: { t: 'modStats', scope: 'self', atk: 2, hp: 1 } },
    },
    diffSummary: 'Keyword retrofit → Surge 6 eggs',
  },
  eagles_sardine: {
    changeType: 'text',
    text: 'Deal -2 Hp to target pig. Surge 8 eggs: destroy it instead.',
    diffSummary: 'Keyword retrofit → Surge 8 eggs',
  },
  charged_chuck: {
    changeType: 'text',
    traits: ['shielded'],
    text: 'Shielded. Surge 9 eggs: give this Piercing.',
    abilityOverrides: {
      play: undefined,
      surge: { minResources: 9, task: { t: 'modStats', scope: 'self', grantTraits: ['piercing'] } },
    },
    diffSummary: 'Keyword retrofit → Surge 9 eggs',
  },
  skateboard_blues: {
    changeType: 'text',
    text: 'Chain: give this +1 Atk per each other card you played from your hand this round.',
    abilityOverrides: {
      play: undefined,
      chain: { minCards: 1, task: { t: 'modStats', scope: 'self', atkPerOtherPlayedThisRound: 1 } },
    },
    diffSummary: 'Keyword retrofit → Chain',
  },
  r2_egg2: {
    changeType: 'text',
    text: 'Play: gain +2 eggs next round only, but you cannot play more than 2 cards that round.',
    diffSummary: 'Clarified next-round card limit text',
  },
  sleeping_terence: {
    changeType: 'text',
    text: "This can't attack the Castle.",
    diffSummary: "damage → attack",
  },
  illusionist: {
    changeType: 'text',
    text: 'Play: make an exact copy of a different target bird with half of its Atk|Hp, rounded up.',
    diffSummary: 'Clarified copy excludes self',
  },
  dahila: {
    changeType: 'text',
    atk: 4,
    hp: 4,
    diffSummary: 'Display Atk|Hp as 4|4',
  },

  // ── Bird Buffs ─────────────────────────────────────────────────────────────
  hatchling: {
    changeType: 'buff',
    atk: 1,
    hp: 2,
    text: 'Play: give another target bird +2 Hp.',
    abilityOverrides: { play: { t: 'modStats', scope: 'otherOwnUnit', hp: 2 } },
    diffSummary: '2|1 → 1|2, +1 Hp → +2 Hp',
  },
  lily: {
    changeType: 'buff',
    hp: 3,
    diffSummary: '2|2 → 2|3',
  },
  stella: {
    changeType: 'buff',
    hp: 3,
    diffSummary: '2|2 → 2|3',
  },
  prankster_blues: {
    changeType: 'buff',
    hp: 3,
    diffSummary: '2|2 → 2|3',
  },
  luca: {
    changeType: 'buff',
    hp: 2,
    diffSummary: '2|1 → 2|2',
  },
  princess: {
    changeType: 'buff',
    hp: 4,
    diffSummary: '1|3 → 1|4',
  },
  hal_as_grimlock: {
    changeType: 'buff',
    hp: 4,
    diffSummary: '2|3 → 2|4',
  },
  gate_crasher: {
    changeType: 'buff',
    atk: 3,
    hp: 3,
    diffSummary: '2|4 → 3|3',
  },
  bard: {
    changeType: 'buff',
    hp: 3,
    diffSummary: '2|2 → 2|3',
  },
  princess_leia: {
    changeType: 'buff',
    atk: 4,
    diffSummary: '3|2 → 4|2',
  },
  poppy: {
    changeType: 'buff',
    hp: 4,
    diffSummary: '3|3 → 3|4',
  },
  blue_squadron: {
    changeType: 'buff',
    text: 'Play: if you have a Sigil, give this +2|+1.',
    abilityOverrides: { play: { t: 'modStats', scope: 'self', atk: 2, hp: 1, cond: 'hasSigil' } },
    diffSummary: '+1|+1 → +2|+1',
  },
  circus_blues: {
    changeType: 'buff',
    atk: 4,
    diffSummary: '3|3 → 4|3',
  },
  sea_dog: {
    changeType: 'buff',
    hp: 4,
    diffSummary: '3|3 → 3|4',
  },
  charged_red: {
    changeType: 'buff',
    hp: 4,
    diffSummary: '3|3 → 3|4',
  },
  super_bomb: {
    changeType: 'buff',
    hp: 6,
    diffSummary: '3|5 → 3|6',
  },
  waiter_chuck: {
    changeType: 'buff',
    text: 'Play: give this +3 Atk or +3 Hp.',
    abilityOverrides: {
      play: {
        t: 'modalChoice',
        choices: [
          { label: '+3 Atk', text: 'Gain +3 Atk.', task: { t: 'modStats', scope: 'self', atk: 3 } },
          { label: '+3 Hp', text: 'Gain +3 Hp.', task: { t: 'modStats', scope: 'self', hp: 3 } },
        ],
      },
    },
    diffSummary: '+2 → +3',
  },
  hatchling_stella: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '4|4 → 4|5',
  },
  chuck: {
    changeType: 'buff',
    atk: 5,
    diffSummary: '4|7 → 5|7',
  },
  homing_bird: {
    changeType: 'buff',
    hp: 6,
    diffSummary: '5|5 → 5|6',
  },
  peckm_amidala: {
    changeType: 'buff',
    atk: 5,
    diffSummary: '4|4 → 5|4',
  },
  space_terence: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '3|4 → 3|5',
  },
  hatchling_chuck: {
    changeType: 'buff',
    atk: 4,
    diffSummary: '3|6 → 4|6',
  },
  fired_up_chuck: {
    changeType: 'buff',
    text: 'Play: make a 4|3 bird.',
    abilityOverrides: { play: { t: 'makeToken', spec: 'bird_4_3' } },
    diffSummary: '4|2 bird → 4|3 bird',
  },
  telebird: {
    changeType: 'buff',
    atk: 7,
    diffSummary: '6|6 → 7|6',
  },
  super_seeds: {
    changeType: 'buff',
    text: 'Give target bird +2|+3.',
    abilityOverrides: { play: { t: 'buffPig', atk: 2, hp: 3 } },
    diffSummary: '+2|+2 → +2|+3',
  },
  rage_chili: {
    changeType: 'buff',
    text: 'Give target bird +4|+3 and "this can\'t attack multiple targets".',
    abilityOverrides: { play: { t: 'modStats', scope: 'ownUnit', atk: 4, hp: 3, cantMultiTarget: true } },
    diffSummary: '+4|+2 → +4|+3',
  },
  giant_growth: {
    changeType: 'buff',
    text: 'Give target bird +3|+6.',
    abilityOverrides: { play: { t: 'buffPig', atk: 3, hp: 6 } },
    diffSummary: '+3|+5 → +3|+6',
  },
  regrowth: {
    changeType: 'buff',
    cost: 1,
    text: 'Give target bird and the Nest +2 Hp.',
    abilityOverrides: { play: { t: 'modStats', scope: 'ownUnit', hp: 2, then: [{ t: 'healBase', to: 'self', amount: 2 }] } },
    diffSummary: '3 eggs → 1 egg, +3 Hp → +2 Hp',
  },
  revitalization: {
    changeType: 'buff',
    text: 'Give +5 Hp to up to 2 targets.',
    abilityOverrides: { play: { t: 'modStats', scope: 'any', hp: 5, dualDiff: true, upToTwo: true } },
    diffSummary: '+4 Hp → +5 Hp',
  },
  statue_of_mighty_eagle: {
    changeType: 'buff',
    text: 'Give the Nest +8 Hp. Make a 6|6 bird. Draw a card.',
    abilityOverrides: {
      play: { t: 'healBase', to: 'self', amount: 8, then: [{ t: 'makeToken', spec: 'bird_6_6' }, { t: 'draw', n: 1 }] },
    },
    diffSummary: 'Nest +6 Hp → +8 Hp',
  },
  portal_network: {
    changeType: 'buff',
    countdown: 2,
    text: 'Playing a card no longer ends your turn.',
    diffSummary: 'Countdown 3 → 2',
  },
  hot_sauce: {
    changeType: 'buff',
    cost: 0,
    text: "Deal -2 Hp to target pig. It can't drop below 1 Hp from this.",
    abilityOverrides: { play: { t: 'dealDamage', scope: 'enemyUnit', amount: 2, floorHp: 1 } },
    diffSummary: '1 egg → 0 eggs, -3 Hp → -2 Hp',
  },
  druid: {
    changeType: 'buff',
    cost: 1,
    atk: 2,
    hp: 1,
    text: 'Surge 5 eggs: give this +1|+2.',
    abilityOverrides: {
      play: undefined,
      surge: { minResources: 5, task: { t: 'modStats', scope: 'self', atk: 1, hp: 2 } },
    },
    diffSummary: '2 eggs 2|2 → 1 egg 2|1',
  },
  dylan: {
    changeType: 'buff',
    atk: 1,
    hp: 3,
    text: 'When this takes damage, deal -2 Hp to the Castle.',
    abilityOverrides: { onTakeDamage: { t: 'damageBase', to: 'enemy', amount: 2 } },
    diffSummary: '2|3 → 1|3, -1 Hp → -2 Hp',
  },
  scary_chuck: {
    changeType: 'buff',
    cost: 2,
    atk: 1,
    hp: 1,
    text: 'Play: draw a card. If you play it this round, give this +1 Atk.',
    abilityOverrides: { play: { t: 'draw', n: 1, drawWatch: 'buffUnit', atk: 1, hp: 0 } },
    diffSummary: '3 eggs 2|1 → 2 eggs 1|1, +1|+1 → +1 Atk',
  },
  jo: {
    changeType: 'buff',
    atk: 4,
    hp: 5,
    diffSummary: '3|4 → 4|5',
  },
  rainbird: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '4|4 → 4|5',
  },
  samurai: {
    changeType: 'buff',
    cost: 4,
    atk: 4,
    hp: 4,
    diffSummary: '5 eggs 5|5 → 4 eggs 4|4',
  },
  wizard: {
    changeType: 'buff',
    hp: 6,
    diffSummary: '5|5 → 5|6',
  },
  thunderbird: {
    changeType: 'buff',
    cost: 4,
    atk: 4,
    hp: 4,
    diffSummary: '5 eggs 5|5 → 4 eggs 4|4',
  },
  willow: {
    changeType: 'buff',
    cost: 4,
    atk: 3,
    hp: 5,
    text: 'This has +4 Atk while there are no pigs in this lane.',
    abilityOverrides: { condSelfAtk: { cond: 'noEnemyInLane', atk: 4 } },
    diffSummary: '5 eggs 4|6 → 4 eggs 3|5, +3 Atk → +4 Atk',
  },
  off_duty_red: {
    changeType: 'buff',
    hp: 6,
    diffSummary: '3|5 → 3|6',
  },
  shooting_star: {
    changeType: 'buff',
    cost: 4,
    text: 'Deal -3 Hp to all birds and pigs.',
    abilityOverrides: { play: { t: 'dealDamage', scope: 'allUnits', amount: 3 } },
    diffSummary: '6 eggs → 4 eggs, -5 Hp → -3 Hp',
  },
  the_cellar_of_dynamite: {
    changeType: 'buff',
    cost: 4,
    sigilType: 'quest',
    countdown: null,
    diffSummary: '5 eggs → 4 eggs, remove Countdown: ∞',
  },
  preistess: {
    changeType: 'buff',
    hp: 7,
    traits: ['lifesteal'],
    text: '',
    abilityOverrides: { lifestealBaseCap: undefined },
    diffSummary: '4|6 → 4|7, Lifesteal',
  },

  // ── Bird Nerfs & Removal ───────────────────────────────────────────────────
  santa_terence: {
    changeType: 'nerf',
    atk: 2,
    hp: 3,
    diffSummary: '3|2 → 2|3',
  },
  silver_windblade: {
    changeType: 'nerf',
    hp: 2,
    diffSummary: '3|3 → 3|2',
  },
  hockey_matilda: {
    changeType: 'nerf',
    cost: 4,
    atk: 2,
    hp: 3,
    diffSummary: '3 eggs 3|2 → 4 eggs 2|3',
  },
  mighty_falcon: {
    changeType: 'nerf',
    text: 'Recall target bird, then make a 3|2 bird here.',
    abilityOverrides: { play: { t: 'recallTarget', scope: 'ownUnit', spec: 'bird_3_2' } },
    diffSummary: '4|3 bird → 3|2 bird',
  },
  very_angry: {
    changeType: 'removed',
    removed: true,
    diffSummary: 'Removed from V4',
  },
  chuck_bumblebee: {
    changeType: 'nerf',
    cost: 3,
    atk: 2,
    hp: 3,
    diffSummary: '2 eggs 2|2 → 3 eggs 2|3',
  },
  egg: {
    changeType: 'nerf',
    text: 'Finale: make a 3|3 bird here.',
    abilityOverrides: { death: { t: 'makeToken', spec: 'bird_3_3', placement: 'here' } },
    diffSummary: '4|3 bird → 3|3 bird',
  },
  dramatic_return: {
    changeType: 'nerf',
    text: 'Play: destroy target bird. Finale: make an exact copy of it with +3|+2.',
    diffSummary: '+3|+4 → +3|+2',
  },
  gaia: {
    changeType: 'nerf',
    hp: 2,
    diffSummary: '4|3 → 4|2',
  },

  // ── Bird Reworks ───────────────────────────────────────────────────────────
  scary_red: {
    changeType: 'rework',
    text: 'Play: draw a card. Finale: discard it.',
    abilityOverrides: {
      play: { t: 'draw', n: 1, linkDiscardOnUnitDeath: true },
      death: { t: 'discardLinkedHandCard' },
    },
    diffSummary: 'Next-round discard → Finale discard',
  },
  matildas_medicine: {
    changeType: 'rework',
    cost: 0,
    text: "Set target bird's Hp to its base Hp.",
    abilityOverrides: { play: { t: 'modStats', scope: 'ownUnit', setToBaseHp: true } },
    diffSummary: '1 egg → 0 eggs',
  },
  mage: {
    changeType: 'rework',
    text: "This can't have more than 2 Atk. When this attacks, it attacks in all lanes.",
    abilityOverrides: { attackAllLanes: true, cantGainAtk: undefined, maxAtkCap: 2 },
    diffSummary: 'Cap 2 Atk, attack in all lanes',
  },
  dogzilla: {
    changeType: 'rework',
    atk: 2,
    hp: 4,
    text: 'When you stun a pig, stun it for 2 rounds instead. Play: stun target pig.',
    abilityOverrides: {
      play: { t: 'stunUnit', scope: 'enemyUnit' },
      sor: undefined,
      doubleStunDuration: true,
    },
    diffSummary: '2|5 → 2|4, 2-round stuns',
  },
  birdquake: {
    changeType: 'rework',
    text: 'Destroy all pigs with 3 Atk or less and stun all pigs with 4 Atk or more.',
    diffSummary: 'Recall ≤3 Atk → Destroy ≤3 Atk',
  },
  bowcaster: {
    changeType: 'rework',
    text: 'Deal -7 Hp to target pig. Any excess damage continues to the next pig to your right.',
    abilityOverrides: { play: { t: 'dealDamage', scope: 'enemyUnit', amount: 7, excessTo: 'rightEnemyChain' } },
    diffSummary: '-8 Hp → -7 Hp, chains excess right',
  },
  space_eagle: {
    changeType: 'rework',
    atk: 5,
    hp: 5,
    traits: ['guard'],
    text: 'Play: destroy a pig in this lane.',
    abilityOverrides: { play: { t: 'destroyTarget', scope: 'sameLaneEnemy' } },
    diffSummary: '6|9 → 5|5, destroy pig in lane',
  },
  choose_your_bird: {
    changeType: 'rework',
    text: 'Look at the top 3 cards in your deck. Put 1 in your hand.',
    abilityOverrides: { play: { t: 'deckPeekKeep', count: 3, keepCount: 1, restTo: 'bottom' } },
    diffSummary: 'Draw 3/discard 2 → Look top 3, keep 1',
  },
  off_duty_matilda: {
    changeType: 'rework',
    text: 'Boost—discard a card: draw a card.',
    abilityOverrides: {
      play: undefined,
      boost: { cost: { kind: 'discard', count: 1 }, task: { t: 'draw', n: 1 }, boostLabel: 'Draw a card' },
    },
    diffSummary: 'Play draw/discard → Boost discard: draw',
  },
  duplication_station: {
    changeType: 'rework',
    text: 'After you play a bird, make a copy of it and destroy this.',
    diffSummary: 'Trigger only on your birds',
  },
  golden_egg: {
    changeType: 'rework',
    text: 'Set your eggs to the maximum you had this round.',
    diffSummary: 'Restore spent → Set to round max',
  },

  // ── Pig Text / Keyword Retrofits ───────────────────────────────────────────
  summon: {
    changeType: 'text',
    name: 'Reinforcements',
    diffSummary: 'Summon → Reinforcements',
  },
  bubble: {
    changeType: 'text',
    name: 'Space bubble',
    diffSummary: 'Bubble → Space bubble',
  },
  magnet: {
    changeType: 'text',
    text: 'Playing this does not end your turn. Gain +1 snouts.',
    diffSummary: 'Clarified snout gain text',
  },
  pigtrooper: {
    changeType: 'text',
    text: 'Play: if this is in your left-most lane, give this +1|+1.',
    diffSummary: 'the → your left-most lane',
  },
  snowtrooper: {
    changeType: 'text',
    text: 'Play: if this is in your right-most lane, give this +1|+1.',
    diffSummary: 'the → your right-most lane',
  },
  royal_guard: {
    changeType: 'text',
    text: 'Boost 3 snouts: give this +3|+3.',
    abilityOverrides: {
      play: undefined,
      boost: { cost: { kind: 'resource', amount: 3 }, task: { t: 'modStats', scope: 'self', atk: 3, hp: 3 }, boostLabel: '+3|+3' },
    },
    diffSummary: 'Keyword retrofit → Boost 3 snouts',
  },
  jeweler_pig: {
    changeType: 'text',
    text: 'Chain: give this +2 Hp.',
    abilityOverrides: {
      play: undefined,
      chain: { minCards: 1, task: { t: 'modStats', scope: 'self', hp: 2 } },
    },
    diffSummary: 'Keyword retrofit → Chain',
  },
  dj_pig: {
    changeType: 'text',
    text: 'Play: take control of target bird this round and put it in front of another target bird. (Put it on your side as a pig.)',
    diffSummary: 'Steal → Take control reminder text',
  },
  leech: {
    changeType: 'text',
    text: 'Siphon 3 Hp from any target.',
    abilityOverrides: {
      play: { t: 'siphon', scope: 'any', amount: 3 },
    },
    diffSummary: 'Keyword retrofit → Siphon 3 Hp',
  },
  black_storm: {
    changeType: 'text',
    text: 'Siphon 4 Hp from target bird.',
    abilityOverrides: {
      needs: 'enemyUnit',
      play: { t: 'siphon', scope: 'enemyUnit', amount: 4 },
    },
    diffSummary: 'Keyword retrofit → Siphon 4 Hp',
  },

  // ── Pig Buffs ──────────────────────────────────────────────────────────────
  battle_droid: {
    changeType: 'buff',
    hp: 3,
    diffSummary: '2|2 → 2|3',
  },
  servant_pig: {
    changeType: 'buff',
    text: 'Play: give +2 Hp to any target.',
    abilityOverrides: { play: { t: 'modStats', scope: 'any', hp: 2 } },
    diffSummary: '+1 Hp → +2 Hp',
  },
  handsome_pig: {
    changeType: 'buff',
    text: 'Play: give the Castle +3 Hp.',
    abilityOverrides: { play: { t: 'healBase', to: 'self', amount: 3 } },
    diffSummary: '+2 Hp → +3 Hp',
  },
  scarecrow_pig: {
    changeType: 'buff',
    atk: 3,
    diffSummary: '2|2 → 3|2',
  },
  matey: {
    changeType: 'buff',
    atk: 3,
    diffSummary: '2|2 → 3|2',
  },
  ross: {
    changeType: 'buff',
    hp: 2,
    diffSummary: '3|1 → 3|2',
  },
  farting_pig: {
    changeType: 'buff',
    atk: 2,
    diffSummary: '1|3 → 2|3',
  },
  poltergeist: {
    changeType: 'buff',
    hp: 2,
    diffSummary: '2|1 → 2|2',
  },
  at_st: {
    changeType: 'buff',
    atk: 4,
    text: 'Play: look at the top 2 cards of your deck.',
    abilityOverrides: { play: { t: 'lookOwnDeckTop', count: 2 } },
    diffSummary: '3|3 top 3 → 4|3 top 2',
  },
  controller_space_pig: {
    changeType: 'buff',
    hp: 4,
    text: 'Play: move another target pig and give it +1 Atk.',
    abilityOverrides: { play: { t: 'moveUnitTask', scope: 'otherOwnUnit', moveMode: 'anyOpen', atk: 1 } },
    diffSummary: '3|3 → 3|4, target another pig',
  },
  beamer_pig: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '2|4 → 2|5',
  },
  farmer_pig: {
    changeType: 'buff',
    atk: 3,
    hp: 1,
    text: 'Play: give another target pig +2|+2.',
    abilityOverrides: { play: { t: 'modStats', scope: 'otherOwnUnit', atk: 2, hp: 2 } },
    diffSummary: '2|2 +2|+1 → 3|1 +2|+2',
  },
  lightning_pig: {
    changeType: 'buff',
    hp: 6,
    diffSummary: '2|5 → 2|6',
  },
  doctor_pig: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '4|4 → 4|5',
  },
  imperial_guard: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '4|4 → 4|5',
  },
  pyropig: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '3|4 → 3|5',
  },
  foreman_pig: {
    changeType: 'buff',
    atk: 6,
    diffSummary: '5|6 → 6|6',
  },
  brute: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '7|4 → 7|5',
  },
  pumpkin_pig: {
    changeType: 'buff',
    atk: 5,
    diffSummary: '4|5 → 5|5',
  },
  plunger_gun_pig: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '4|4 → 4|5',
  },
  boss_blimp: {
    changeType: 'buff',
    text: 'Move target pig. Give it +2|+2.',
    abilityOverrides: { play: { t: 'moveUnitTask', scope: 'ownUnit', moveMode: 'anyOpen', atk: 2, hp: 2 } },
    diffSummary: '+1|+2 → +2|+2',
  },
  taco: {
    changeType: 'buff',
    text: 'Give target pig +1|+3, then if it has 5 Atk or more, draw a card.',
    abilityOverrides: { play: { t: 'modStats', scope: 'ownUnit', atk: 1, hp: 3, minAtkAfterBuff: 5 } },
    diffSummary: '+1|+2 → +1|+3',
  },
  calvin_swine: {
    changeType: 'buff',
    text: 'Give target pig +3|+2.',
    abilityOverrides: { play: { t: 'buffPig', atk: 3, hp: 2 } },
    diffSummary: '+3|+1 → +3|+2',
  },
  poached_eggs: {
    changeType: 'buff',
    text: 'Give target pig +4 Hp. Next round, give it +2 Hp.',
    abilityOverrides: { play: { t: 'modStats', scope: 'ownUnit', hp: 4, nextRoundHp: 2 } },
    diffSummary: '+3 Hp → +4 Hp',
  },
  cabbage: {
    changeType: 'buff',
    text: 'Give target pig +2|+5.',
    abilityOverrides: { play: { t: 'buffPig', atk: 2, hp: 5 } },
    diffSummary: '+2|+4 → +2|+5',
  },
  royal_aid: {
    changeType: 'buff',
    text: 'Give +5 Hp to any target.',
    abilityOverrides: { play: { t: 'modStats', scope: 'any', hp: 5 } },
    diffSummary: '+4 Hp → +5 Hp',
  },
  lick: {
    changeType: 'buff',
    text: 'Give +7 Hp to any target.',
    abilityOverrides: { play: { t: 'modStats', scope: 'any', hp: 7 } },
    diffSummary: '+6 Hp → +7 Hp',
  },
  giant_muscle_pig: {
    changeType: 'buff',
    atk: 8,
    hp: 8,
    diffSummary: '7 Hp → 8|8',
  },
  sweets_of_doom: {
    changeType: 'buff',
    text: "Set target bird or pig's Atk|Hp to 4|2.",
    abilityOverrides: { play: { t: 'modStats', scope: 'anyUnit', setAtk: 4, setHp: 2 } },
    diffSummary: '3|3 → 4|2',
  },
  landfill: {
    changeType: 'buff',
    cost: 4,
    diffSummary: '5 snouts → 4 snouts',
  },
  royal_guard_epic: {
    changeType: 'buff',
    hp: 5,
    traits: ['shielded', 'lifesteal'],
    text: '',
    abilityOverrides: { lifestealBaseCap: undefined },
    diffSummary: '3|4 → 3|5, Shielded & Lifesteal',
  },
  shark_pigs: {
    changeType: 'buff',
    hp: 2,
    diffSummary: '1|1 → 1|2',
  },
  angry_pig: {
    changeType: 'buff',
    cost: 1,
    atk: 1,
    hp: 1,
    diffSummary: '2 snouts 2|1 → 1 snout 1|1',
  },
  soldier_pig: {
    changeType: 'buff',
    text: 'After a bird gets destroyed, give this +1|+1.',
    abilityOverrides: { onDestroyEnemy: { t: 'modStats', scope: 'self', atk: 1, hp: 1 } },
    diffSummary: '+1 Atk → +1|+1',
  },
  pig_drone: {
    changeType: 'buff',
    sigilType: 'countdown',
    countdown: 4,
    diffSummary: 'Countdown 3 → 4',
  },
  chef_pig: {
    changeType: 'buff',
    atk: 1,
    hp: 3,
    diffSummary: '2|2 → 1|3',
  },
  at_at: {
    changeType: 'buff',
    cost: 3,
    atk: 2,
    hp: 3,
    rarity: 'C',
    diffSummary: '2 snouts 1|3 R → 3 snouts 2|3 C',
  },
  astro_pig: {
    changeType: 'buff',
    atk: 3,
    hp: 2,
    diffSummary: '2|3 → 3|2',
  },
  swimmer_pig: {
    changeType: 'buff',
    cost: 4,
    atk: 3,
    hp: 5,
    diffSummary: '3 snouts 2|4 → 4 snouts 3|5',
  },
  pig_plot_potion: {
    changeType: 'buff',
    cost: 2,
    text: 'Take control of target bird with 2 Atk or less this round. (Put it on your side as a pig.)',
    diffSummary: '3 snouts → 2 snouts, Take control text',
  },
  apple_vendor_pig: {
    changeType: 'buff',
    atk: 2,
    hp: 1,
    text: 'Play: gain +3 snouts.',
    abilityOverrides: { play: { t: 'eggBonus', n: 3 } },
    diffSummary: '3|2 +2 snouts → 2|1 +3 snouts',
  },
  postman_pig: {
    changeType: 'buff',
    cost: 3,
    atk: 2,
    hp: 5,
    diffSummary: '4 snouts 2|7 → 3 snouts 2|5',
  },
  flying_search_pig: {
    changeType: 'buff',
    atk: 4,
    diffSummary: '3|4 → 4|4',
  },
  shaman: {
    changeType: 'buff',
    hp: 5,
    diffSummary: '3|4 → 3|5',
  },
  join_the_pork_side: {
    changeType: 'buff',
    text: 'Discard the top 5 cards of your deck. Summon 1 pig removed.',
    diffSummary: 'Top 4 → Top 5 cards',
  },
  chieftain: {
    changeType: 'buff',
    text: 'After another pig gets destroyed, give this +2|+1.',
    abilityOverrides: { onOtherAllyDestroyed: { t: 'modStats', scope: 'self', atk: 2, hp: 1 } },
    diffSummary: '+1|+1 → +2|+1',
  },

  // ── Pig Nerfs ──────────────────────────────────────────────────────────────
  necromancer: {
    changeType: 'nerf',
    atk: 3,
    diffSummary: '4|3 → 3|3',
  },
  arena_pig: {
    changeType: 'nerf',
    atk: 1,
    hp: 2,
    diffSummary: '2|1 → 1|2',
  },
  test_piggy: {
    changeType: 'nerf',
    text: 'Play: deal -2 Hp to the Nest and the Castle.',
    abilityOverrides: { play: { t: 'damageBase', to: 'both', amount: 2 } },
    diffSummary: '-3 Hp → -2 Hp',
  },
  space_pig: {
    changeType: 'nerf',
    traits: ['bubble'],
    text: '',
    diffSummary: 'Piercing → Bubble',
  },
  trash_collector_pig: {
    changeType: 'nerf',
    hp: 1,
    diffSummary: '1|2 → 1|1',
  },
  helmet_pig_galvatron: {
    changeType: 'nerf',
    cost: 4,
    hp: 2,
    diffSummary: '3 snouts 2|1 → 4 snouts 2|2',
  },

  // ── Pig Reworks ────────────────────────────────────────────────────────────
  minion_pig: {
    changeType: 'rework',
    text: "Play: choose a card in your hand. You can't play it while this is on the board.",
    abilityOverrides: {
      play: { t: 'discardCards', discardMode: 'lockHandCard', count: 1 },
      death: undefined,
    },
    diffSummary: 'Lock hand card while on board',
  },
  test_site: {
    changeType: 'rework',
    text: 'After you play a pig, give it +1|+3 and destroy this.',
    diffSummary: 'Trigger only on your pigs',
  },
  call_undead: {
    changeType: 'rework',
    text: 'Summon a pig from your discard pile. Make a copy of it.',
    diffSummary: 'Summon pig + make copy',
  },
  copypig: {
    changeType: 'rework',
    text: 'In order to play this, gain the ability of a different target pig.',
    abilityOverrides: { playCostCopyOwn: true, play: undefined },
    diffSummary: 'In order to play: copy another pig',
  },
  tusken_raider: {
    changeType: 'rework',
    atk: 3,
    hp: 3,
    text: 'After this attacks the Nest and survives, give this +2|+1.',
    diffSummary: '3|3, Nest attack buff',
  },
  fat_pig: {
    changeType: 'rework',
    traits: ['shielded'],
    text: 'Rally: give this +1 Atk.',
    abilityOverrides: { sor: { t: 'modStats', scope: 'self', atk: 1 } },
    diffSummary: 'Added Rally: +1 Atk',
  },
  firecrackers: {
    changeType: 'rework',
    text: 'Discard the top 4 cards of your deck. Deal -1 Hp to all enemies per each Trick discarded.',
    abilityOverrides: { play: { t: 'firecrackersV4', count: 4 } },
    diffSummary: '5× -1 Hp → Discard top 4, -1 per Trick',
  },
  count_dodo: {
    changeType: 'rework',
    atk: 3,
    hp: 6,
    text: 'After you play a pig, set its Atk|Hp to 3|3.',
    abilityOverrides: { onAllyPlayed: { t: 'modStats', scope: 'playedUnit', setAtk: 3, setHp: 3 } },
    diffSummary: '5|5 → 3|6, set played pigs to 3|3',
  },
  haunting_spirits: {
    changeType: 'rework',
    text: 'Deal -2 Hp to target bird. Repeat per each pig in your discard pile.',
    diffSummary: 'Repeat per pig in discard pile',
  },
  dark_shaman: {
    changeType: 'rework',
    text: "When this attacks a bird with 3 Hp or less, make a pig with that bird's Atk|Hp, then destroy that bird instead.",
    abilityOverrides: { onSelfDestroyEnemy: undefined, darkShamanStealMaxHp: 3 },
    diffSummary: 'Attack ≤3 Hp bird → steal stats + destroy',
  },
  epic_sax_pig: {
    changeType: 'rework',
    text: 'Play and Before combat: fill your board with 1|1 pigs.',
    abilityOverrides: {
      play: { t: 'makeToken', spec: 'pig_1_1', placement: 'eachOpenLane' },
      beforeCombat: { t: 'makeToken', spec: 'pig_1_1', placement: 'eachOpenLane' },
    },
    diffSummary: 'Before combat → Play & Before combat',
  },
  night_vision_goggles: {
    changeType: 'rework',
    text: "Look at the top 3 cards of your opponent's deck. Put them on top or bottom in any order.",
    diffSummary: 'Reorder top or bottom',
  },
  agent_pig: {
    changeType: 'rework',
    text: 'Play: before combat this round, make a 1|1 pig in front of a bird.',
    abilityOverrides: {
      beforeCombat: undefined,
      play: {
        t: 'scheduleBeforeCombatThisRound',
        deferredTask: { t: 'makeToken', spec: 'pig_1_1', placement: 'inFrontOfEnemy' },
      },
    },
    diffSummary: 'Before combat → Play deferred to combat',
  },
  umbrella_pig: {
    changeType: 'rework',
    traits: ['shielded', 'ward'],
    ward: { kind: 'resource', amount: 1 },
    text: 'Ward 1 egg.',
    abilityOverrides: { trickImmune: undefined },
    diffSummary: 'Shielded, Ward 1 egg',
  },
  ghost: {
    changeType: 'rework',
    traits: ['ward'],
    ward: { kind: 'resource', amount: 1 },
    text: 'Ward 1 egg.',
    abilityOverrides: { trickImmune: undefined },
    diffSummary: 'Unaffected by Tricks → Ward 1 egg',
  },
  sword_spirit: {
    changeType: 'rework',
    text: 'The Castle has Ward 1 egg.',
    abilityOverrides: { baseTrickImmune: undefined, baseWard: { kind: 'resource', amount: 1 } },
    diffSummary: 'Castle unaffected → Ward 1 egg',
  },
  banshee: {
    changeType: 'rework',
    hp: 6,
    traits: ['ward'],
    ward: { kind: 'resource', amount: 2 },
    text: 'Ward 2 eggs.',
    abilityOverrides: { trickImmune: undefined },
    diffSummary: '7|7 → 7|6, Ward 2 eggs',
  },
  big_boss: {
    changeType: 'rework',
    text: 'Play: this and adjacent pigs do a bonus attack.',
    abilityOverrides: { play: { t: 'allBonus', adjacentOnly: true } },
    diffSummary: 'All pigs → This and adjacent pigs',
  },
  chain_lightning: {
    changeType: 'rework',
    text: 'Deal -3 Hp, -2 Hp, and -1 Hp on up to 3 separate targets.',
    abilityOverrides: {
      play: {
        t: 'dealDamage',
        scope: 'any',
        chainAmounts: [3, 2, 1],
        chainOptional: true,
      },
    },
    diffSummary: 'Enemies only → Up to 3 separate targets (any)',
    note: 'Can now target your own birds and Nest, and lets you Skip/Done early.',
  },
  bomb_patch: {
    changeType: 'rework',
    cost: 4,
    text: 'Choose a target. Deal -3 Hp to everything else.',
    abilityOverrides: {
      needs: undefined,
      play: {
        t: 'dealDamage',
        scope: 'any',
        amount: 3,
        damageEverythingElse: true,
      },
    },
    diffSummary: '3 snouts, requires pig → 4 snouts, spare 1 target',
  },
  professor_pig: {
    changeType: 'nerf',
    cost: 4,
    atk: 4,
    hp: 4,
    diffSummary: '3 snouts 3|3 → 4 snouts 4|4',
  },
  chronicler_pig: {
    changeType: 'rework',
    hp: 5,
    text: 'When a pig is played in an adjacent lane, gain +1 snout.',
    abilityOverrides: {
      play: undefined,
      onAllyPlayed: {
        t: 'eggBonus',
        n: 1,
        cond: 'adjacentLaneTrigger',
      },
    },
    diffSummary: 'Play: draw → adjacent pig played: +1 snout; 2|4 → 2|5',
  },
};

/**
 * Declarative V4 Pre-Release new expansion cards.
 * Intentionally empty in Phase 1; populated in Phases 2–3.
 */
export const V4_PREVIEW_NEW_CARDS: Record<string, CardDefinition> = {};

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function normalizeDerivedTraits(card: CardDef, explicitTraits?: TraitKind[]): CardDef {
  const traits = explicitTraits ? [...explicitTraits] : [...(card.traits ?? [])];
  if (card.bubble && !traits.includes('bubble')) traits.push('bubble');
  if (card.lifesteal && !traits.includes('lifesteal')) traits.push('lifesteal');
  if (card.ward && !traits.includes('ward')) traits.push('ward');

  // If traits were explicitly replaced, remove boolean flags for omitted traits
  const next: CardDef = {
    ...card,
    traits: traits.length ? traits : undefined,
    piercing: traits.includes('piercing') || undefined,
    guard: traits.includes('guard') || undefined,
    repel: traits.includes('repel') || undefined,
    shielded: traits.includes('shielded') || undefined,
    bubble: traits.includes('bubble') || undefined,
    lifesteal: traits.includes('lifesteal') || undefined,
  };
  if (explicitTraits && !traits.includes('ward') && !card.ward) {
    next.ward = undefined;
  }
  return next;
}

function cardDefToPublicCard(c: CardDef): PublicCard {
  return {
    name: c.name,
    side: c.side,
    type: c.type,
    cost: c.cost,
    rarity: c.rarity || 'C',
    expansionYear: c.token ? undefined : (c.expansionYear ?? getExpansionYear(c)),
    atk: c.atk ?? null,
    hp: c.hp ?? null,
    emoji: c.emoji,
    text: c.text,
    sigilType: c.sigilType ?? (c.type === 'sigil' ? 'countdown' : null),
    countdown: c.countdown ?? null,
    charges: c.charges ?? null,
    traits: c.traits ? [...c.traits] : [],
    ward: c.ward ?? null,
    token: !!c.token,
  };
}

function applyOverride(base: CardDef, ov: V4CardOverride): CardDef {
  const merged: CardDef = { ...base };

  if (ov.name !== undefined) merged.name = ov.name;
  if (ov.cost !== undefined) merged.cost = ov.cost;
  if (ov.atk !== undefined) merged.atk = ov.atk;
  if (ov.hp !== undefined) merged.hp = ov.hp;
  if (ov.text !== undefined) merged.text = ov.text;
  if (ov.countdown === null) merged.countdown = undefined;
  else if (ov.countdown !== undefined) merged.countdown = ov.countdown;
  if (ov.charges !== undefined) merged.charges = ov.charges;
  if (ov.rarity !== undefined) merged.rarity = ov.rarity;
  if (ov.ward === null) merged.ward = undefined;
  else if (ov.ward !== undefined) merged.ward = ov.ward;
  if (ov.sigilType !== undefined) merged.sigilType = ov.sigilType;

  if (ov.abilityOverrides) {
    Object.assign(merged, ov.abilityOverrides);
  }

  // If explicit traits are provided, recompute derived trait booleans cleanly.
  // If abilityOverrides added bubble/lifesteal/ward without explicit traits, sync them into traits.
  if (ov.traits !== undefined) {
    // Allow explicit removal of bubble/lifesteal/ward when absent from ov.traits unless re-added by abilityOverrides
    if (!ov.traits.includes('bubble') && ov.abilityOverrides?.bubble === undefined) merged.bubble = undefined;
    if (!ov.traits.includes('lifesteal') && ov.abilityOverrides?.lifesteal === undefined) merged.lifesteal = undefined;
    if (!ov.traits.includes('ward') && ov.ward === undefined && ov.abilityOverrides?.ward === undefined) {
      merged.ward = undefined;
    }
    return normalizeDerivedTraits(merged, ov.traits);
  }

  if (
    ov.ward !== undefined ||
    (ov.abilityOverrides &&
      (ov.abilityOverrides.bubble !== undefined ||
        ov.abilityOverrides.lifesteal !== undefined ||
        ov.abilityOverrides.ward !== undefined))
  ) {
    return normalizeDerivedTraits(merged);
  }

  if (merged.traits) {
    merged.traits = [...merged.traits];
  }
  return merged;
}

function isRemovedEntry(ov?: V4CardOverride): boolean {
  return Boolean(ov && (ov.removed === true || ov.changeType === 'removed'));
}

// Default memoized caches (invalidated never at runtime since default maps are static constants)
let cachedPreviewCatalog: Record<string, CardDef> | null = null;
let cachedLivePublicCards: Record<string, PublicCard> | null = null;
let cachedPreviewPublicCards: Record<string, PublicCard> | null = null;
let cachedPreviewDisplayPublicCards: Record<string, PublicCard> | null = null;
let cachedLiveDisplayPublicCards: Record<string, PublicCard> | null = null;
let cachedPreviewCollectibleKeys: string[] | null = null;

function buildPreviewCatalog(
  overridesMap: Record<string, V4CardOverride>,
  newCardsMap: Record<string, CardDefinition>
): Record<string, CardDef> {
  const out: Record<string, CardDef> = {};
  for (const [key, base] of Object.entries(CARDS)) {
    const ov = hasOwn(overridesMap, key) ? overridesMap[key] : undefined;
    out[key] = ov ? applyOverride(base, ov) : { ...base, traits: base.traits ? [...base.traits] : undefined };
  }
  for (const [key, def] of Object.entries(newCardsMap)) {
    if (hasOwn(CARDS, key)) continue; // new-card map is strictly for new card keys
    const ov = hasOwn(overridesMap, key) ? overridesMap[key] : undefined;
    const normalized = normalizeDerivedTraits({ ...def });
    out[key] = ov ? applyOverride(normalized, ov) : normalized;
  }
  return out;
}

function buildPublicCardsFromCatalog(
  catalog: Record<string, CardDef>,
  opts: {
    excludeRemoved?: boolean;
    overridesMap?: Record<string, V4CardOverride>;
  } = {}
): Record<string, PublicCard> {
  const out: Record<string, PublicCard> = {};
  for (const [key, def] of Object.entries(catalog)) {
    if (opts.excludeRemoved && opts.overridesMap && isRemovedEntry(opts.overridesMap[key])) {
      continue;
    }
    out[key] = cardDefToPublicCard(def);
  }
  return out;
}

/** Returns true if a card is marked removed in V4 Preview and Preview Mode is currently ON. */
export function isCardRemovedInPreview(
  key: string,
  isV4Preview: boolean,
  overridesMap: Record<string, V4CardOverride> = V4_PREVIEW_OVERRIDES
): boolean {
  if (!isV4Preview) return false;
  return hasOwn(overridesMap, key) && isRemovedEntry(overridesMap[key]);
}

/** Returns true if a card key exists only in V4_PREVIEW_NEW_CARDS (not in live V3 CARDS). */
export function isPreviewOnlyCard(
  key: string,
  newCardsMap: Record<string, CardDefinition> = V4_PREVIEW_NEW_CARDS
): boolean {
  return hasOwn(newCardsMap, key) && !hasOwn(CARDS, key);
}

/**
 * Returns the active CardDef catalog for the given ruleset.
 * - `isV4Preview === false`: returns the untouched live V3 `CARDS` reference (no overrides, no new cards).
 * - `isV4Preview === true`: returns a non-destructively cloned catalog with overrides merged and new cards added.
 */
export function getActiveCatalog(
  isV4Preview: boolean,
  overridesMap: Record<string, V4CardOverride> = V4_PREVIEW_OVERRIDES,
  newCardsMap: Record<string, CardDefinition> = V4_PREVIEW_NEW_CARDS
): Record<string, CardDef> {
  if (!isV4Preview) {
    return CARDS;
  }
  const usingDefaults = overridesMap === V4_PREVIEW_OVERRIDES && newCardsMap === V4_PREVIEW_NEW_CARDS;
  if (usingDefaults) {
    if (!cachedPreviewCatalog) {
      cachedPreviewCatalog = buildPreviewCatalog(overridesMap, newCardsMap);
    }
    return cachedPreviewCatalog;
  }
  return buildPreviewCatalog(overridesMap, newCardsMap);
}

/**
 * Returns a single card definition for the given ruleset without mutating live V3 `CARDS`.
 * In Live V3 (`false`), returns `undefined` for `V4_PREVIEW_NEW_CARDS` keys.
 */
export function getActiveCard(
  key: string,
  isV4Preview: boolean,
  overridesMap: Record<string, V4CardOverride> = V4_PREVIEW_OVERRIDES,
  newCardsMap: Record<string, CardDefinition> = V4_PREVIEW_NEW_CARDS
): CardDef | undefined {
  if (!isV4Preview) {
    return hasOwn(CARDS, key) ? CARDS[key] : undefined;
  }
  const usingDefaults = overridesMap === V4_PREVIEW_OVERRIDES && newCardsMap === V4_PREVIEW_NEW_CARDS;
  if (usingDefaults) {
    return getActiveCatalog(true)[key];
  }
  if (hasOwn(CARDS, key)) {
    const ov = hasOwn(overridesMap, key) ? overridesMap[key] : undefined;
    return ov ? applyOverride(CARDS[key], ov) : CARDS[key];
  }
  if (hasOwn(newCardsMap, key)) {
    const ov = hasOwn(overridesMap, key) ? overridesMap[key] : undefined;
    const normalized = normalizeDerivedTraits({ ...newCardsMap[key] });
    return ov ? applyOverride(normalized, ov) : normalized;
  }
  return undefined;
}

/**
 * Returns the UI-facing PublicCard map for Collection, Deck Picker, Draft, Pack Sim, and Matches.
 * - Live V3 (`false`): untouched `publicCards()` (excludes `V4_PREVIEW_NEW_CARDS`).
 * - V4 Preview (`true`): merged overrides + `V4_PREVIEW_NEW_CARDS`, excluding `removed: true` cards.
 */
export function getActivePublicCards(
  isV4Preview: boolean,
  overridesMap: Record<string, V4CardOverride> = V4_PREVIEW_OVERRIDES,
  newCardsMap: Record<string, CardDefinition> = V4_PREVIEW_NEW_CARDS
): Record<string, PublicCard> {
  const usingDefaults = overridesMap === V4_PREVIEW_OVERRIDES && newCardsMap === V4_PREVIEW_NEW_CARDS;
  if (!isV4Preview) {
    if (usingDefaults) {
      if (!cachedLivePublicCards) cachedLivePublicCards = publicCards();
      return cachedLivePublicCards;
    }
    return publicCards();
  }
  if (usingDefaults) {
    if (!cachedPreviewPublicCards) {
      cachedPreviewPublicCards = buildPublicCardsFromCatalog(getActiveCatalog(true), {
        excludeRemoved: true,
        overridesMap,
      });
    }
    return cachedPreviewPublicCards;
  }
  return buildPublicCardsFromCatalog(buildPreviewCatalog(overridesMap, newCardsMap), {
    excludeRemoved: true,
    overridesMap,
  });
}

/**
 * Returns a PublicCard map suitable for rendering saved-deck validation warnings
 * (includes removed card names when Preview is ON, and Preview-only card names when Preview is OFF)
 * without making those cards selectable in pickers/pools.
 */
export function getDisplayPublicCards(
  isV4Preview: boolean,
  overridesMap: Record<string, V4CardOverride> = V4_PREVIEW_OVERRIDES,
  newCardsMap: Record<string, CardDefinition> = V4_PREVIEW_NEW_CARDS
): Record<string, PublicCard> {
  const usingDefaults = overridesMap === V4_PREVIEW_OVERRIDES && newCardsMap === V4_PREVIEW_NEW_CARDS;
  if (isV4Preview) {
    if (usingDefaults) {
      if (!cachedPreviewDisplayPublicCards) {
        cachedPreviewDisplayPublicCards = buildPublicCardsFromCatalog(getActiveCatalog(true));
      }
      return cachedPreviewDisplayPublicCards;
    }
    return buildPublicCardsFromCatalog(buildPreviewCatalog(overridesMap, newCardsMap));
  }
  if (usingDefaults) {
    if (!cachedLiveDisplayPublicCards) {
      const live = { ...getActivePublicCards(false) };
      for (const [key, def] of Object.entries(newCardsMap)) {
        if (!hasOwn(live, key)) live[key] = cardDefToPublicCard(normalizeDerivedTraits({ ...def }));
      }
      cachedLiveDisplayPublicCards = live;
    }
    return cachedLiveDisplayPublicCards;
  }
  const live = { ...publicCards() };
  for (const [key, def] of Object.entries(newCardsMap)) {
    if (!hasOwn(live, key)) live[key] = cardDefToPublicCard(normalizeDerivedTraits({ ...def }));
  }
  return live;
}

/**
 * Returns collectible card keys for the active ruleset.
 * - Live V3 (`false`): untouched `COLLECTIBLE_CARD_KEYS`.
 * - V4 Preview (`true`): excludes `removed: true` keys and appends non-token `V4_PREVIEW_NEW_CARDS` keys.
 */
export function getActiveCollectibleCardKeys(
  isV4Preview: boolean,
  overridesMap: Record<string, V4CardOverride> = V4_PREVIEW_OVERRIDES,
  newCardsMap: Record<string, CardDefinition> = V4_PREVIEW_NEW_CARDS
): string[] {
  if (!isV4Preview) {
    return COLLECTIBLE_CARD_KEYS;
  }
  const usingDefaults = overridesMap === V4_PREVIEW_OVERRIDES && newCardsMap === V4_PREVIEW_NEW_CARDS;
  if (usingDefaults && cachedPreviewCollectibleKeys) {
    return cachedPreviewCollectibleKeys;
  }
  const keys = COLLECTIBLE_CARD_KEYS.filter((k) => !isCardRemovedInPreview(k, true, overridesMap));
  const seen = new Set(keys);
  for (const [key, def] of Object.entries(newCardsMap)) {
    if (seen.has(key) || def.token) continue;
    if (isCardRemovedInPreview(key, true, overridesMap)) continue;
    keys.push(key);
    seen.add(key);
  }
  if (usingDefaults) {
    cachedPreviewCollectibleKeys = keys;
  }
  return keys;
}
