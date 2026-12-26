import type { CardType, Rarity, Side, SigilType, TraitKind, WardSpec } from './cards';

export interface CatalogEntry {
  type: CardType;
  side: Side;
  name: string;
  cost: number;
  rarity: Rarity;
  atk?: number;
  hp?: number;
  sigilType?: SigilType;
  countdown?: number | '∞';
  charges?: number;
  traits?: TraitKind[];
  ward?: WardSpec;
  emoji: string;
  text: string;
}

export const CARD_CATALOG: Record<string, CatalogEntry> = {
  "duel_of_honor": {
    "type": "trick",
    "side": "B",
    "name": "Duel of honor",
    "cost": 0,
    "rarity": "C",
    "emoji": "⚔️",
    "text": "Target bird and target pig attack each other."
  },
  "leif": {
    "type": "unit",
    "side": "B",
    "name": "Leif",
    "cost": 0,
    "rarity": "C",
    "emoji": "🍃",
    "text": "",
    "atk": 1,
    "hp": 1
  },
  "portal_network": {
    "type": "sigil",
    "side": "B",
    "name": "Portal Network",
    "cost": 0,
    "rarity": "C",
    "emoji": "🌀",
    "text": "Playing a card no longer ends your turn.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "whip_up": {
    "type": "trick",
    "side": "B",
    "name": "Whip up",
    "cost": 0,
    "rarity": "C",
    "emoji": "🌪️",
    "text": "Deal -1 Hp to any target."
  },
  "bad_hair_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Bad hair Chuck",
    "cost": 1,
    "rarity": "C",
    "emoji": "💇",
    "text": "After the Nest takes damage, give this +2 Atk.",
    "hp": 3
  },
  "beatrice": {
    "type": "unit",
    "side": "B",
    "name": "Beatrice",
    "cost": 1,
    "rarity": "C",
    "emoji": "🐝",
    "text": "Play: make a 0|1 pig with Guard for your opponent.",
    "atk": 2,
    "hp": 3
  },
  "choose_your_bird": {
    "type": "trick",
    "side": "B",
    "name": "Choose your bird",
    "cost": 1,
    "rarity": "C",
    "emoji": "🃏",
    "text": "Draw 3 cards. Keep 1 and discard the others."
  },
  "egg_bomb": {
    "type": "trick",
    "side": "B",
    "name": "Egg bomb",
    "cost": 1,
    "rarity": "C",
    "emoji": "🥚💣",
    "text": "Deal -2 Hp to any target."
  },
  "gardening_terence": {
    "type": "unit",
    "side": "B",
    "name": "Gardening Terence",
    "cost": 1,
    "rarity": "C",
    "emoji": "🪴",
    "text": "Play: destroy another target bird and gain its Atk|Hp.",
    "atk": 2,
    "hp": 1
  },
  "ham_solo": {
    "type": "unit",
    "side": "B",
    "name": "Ham Solo",
    "cost": 1,
    "rarity": "C",
    "emoji": "🤠🚀",
    "text": "Play: stun target pig in this lane.",
    "atk": 1,
    "hp": 2
  },
  "hatchling": {
    "type": "unit",
    "side": "B",
    "name": "Hatchling",
    "cost": 1,
    "rarity": "C",
    "emoji": "🐣",
    "text": "Play: give another target bird +1 Hp.",
    "atk": 2,
    "hp": 1
  },
  "hazel": {
    "type": "unit",
    "side": "B",
    "name": "Hazel",
    "cost": 1,
    "rarity": "C",
    "emoji": "🌰",
    "text": "Finale: add an \"Egg bomb\" to your hand. (1 egg, Trick, deal -2 Hp to any target)",
    "atk": 1,
    "hp": 1
  },
  "hot_sauce": {
    "type": "trick",
    "side": "B",
    "name": "Hot sauce",
    "cost": 1,
    "rarity": "C",
    "emoji": "🌶️",
    "text": "Deal -3 Hp to target pig. It can't drop below 1 Hp from this."
  },
  "jewel": {
    "type": "unit",
    "side": "B",
    "name": "Jewel",
    "cost": 1,
    "rarity": "C",
    "emoji": "💎",
    "text": "When the Castle takes damage, it takes 1 extra damage.",
    "atk": 1,
    "hp": 2
  },
  "matilda": {
    "type": "unit",
    "side": "B",
    "name": "Matilda",
    "cost": 1,
    "rarity": "C",
    "emoji": "🥚",
    "text": "Rally: gain +1 egg this round only.",
    "atk": 1,
    "hp": 1,
    "traits": [
      "repel"
    ]
  },
  "mirror_image": {
    "type": "unit",
    "side": "B",
    "name": "Mirror image",
    "cost": 1,
    "rarity": "C",
    "emoji": "🪞",
    "text": "Rally: destroy this.",
    "atk": 3,
    "hp": 2
  },
  "power_potion": {
    "type": "trick",
    "side": "B",
    "name": "Power potion",
    "cost": 1,
    "rarity": "C",
    "emoji": "🧪",
    "text": "Give target bird +1|+2."
  },
  "red": {
    "type": "unit",
    "side": "B",
    "name": "Red",
    "cost": 1,
    "rarity": "C",
    "emoji": "😡",
    "text": "",
    "atk": 1,
    "hp": 3
  },
  "red_optimus_prime": {
    "type": "unit",
    "side": "B",
    "name": "Red as Optimus Prime",
    "cost": 1,
    "rarity": "C",
    "emoji": "🚛🤖",
    "text": "Rally: give this +1 Hp.",
    "atk": 2,
    "hp": 1
  },
  "redkin_skywalker": {
    "type": "unit",
    "side": "B",
    "name": "Redkin Skywalker",
    "cost": 1,
    "rarity": "C",
    "emoji": "🔴⚔️",
    "text": "Play: give this -1 Atk per each card in your hand.",
    "atk": 4,
    "hp": 3
  },
  "samantha": {
    "type": "unit",
    "side": "B",
    "name": "Samantha",
    "cost": 1,
    "rarity": "C",
    "emoji": "🎀",
    "text": "This has +2 Atk while no pigs are in this lane.",
    "atk": 1,
    "hp": 2
  },
  "scary_blues": {
    "type": "unit",
    "side": "B",
    "name": "Scary Blues",
    "cost": 1,
    "rarity": "C",
    "emoji": "👻🔵",
    "text": "Finale: after you play your next bird, give it +1|+1.",
    "atk": 2,
    "hp": 1
  },
  "skateboard_blues": {
    "type": "unit",
    "side": "B",
    "name": "Skateboard Blues",
    "cost": 1,
    "rarity": "C",
    "emoji": "🛹🔵",
    "text": "Play: give this +1 Atk per each other card you played this round.",
    "atk": 2,
    "hp": 1
  },
  "sling_scope": {
    "type": "trick",
    "side": "B",
    "name": "Sling scope",
    "cost": 1,
    "rarity": "C",
    "emoji": "🔭",
    "text": "Give target bird +2 Atk. Move it in front of target pig."
  },
  "soccer_boy": {
    "type": "unit",
    "side": "B",
    "name": "Soccer boy",
    "cost": 1,
    "rarity": "C",
    "emoji": "⚽",
    "text": "After you play a bird, deal -1 Hp to it.",
    "atk": 2,
    "hp": 3
  },
  "spies": {
    "type": "unit",
    "side": "B",
    "name": "Spies",
    "cost": 1,
    "rarity": "C",
    "emoji": "🕵️",
    "text": "Finale: make a 2|1 bird here.",
    "atk": 1,
    "hp": 1
  },
  "sweets_of_doom": {
    "type": "trick",
    "side": "B",
    "name": "Sweets of doom",
    "cost": 1,
    "rarity": "C",
    "emoji": "🍬💀",
    "text": "Set target bird or pig's Atk|Hp to 3|3."
  },
  "tnt_drop": {
    "type": "trick",
    "side": "B",
    "name": "TNT drop",
    "cost": 1,
    "rarity": "C",
    "emoji": "🧨",
    "text": "Deal -1 Hp to everything."
  },
  "vincent": {
    "type": "unit",
    "side": "B",
    "name": "Vincent",
    "cost": 1,
    "rarity": "C",
    "emoji": "🖌️",
    "text": "",
    "atk": 2,
    "hp": 2
  },
  "allaka_bam": {
    "type": "trick",
    "side": "B",
    "name": "Allaka-BAM",
    "cost": 2,
    "rarity": "C",
    "emoji": "🪄💥",
    "text": "Deal -2 Hp to target pig and the Castle."
  },
  "battle_cry": {
    "type": "sigil",
    "side": "B",
    "name": "Battle cry",
    "cost": 2,
    "rarity": "C",
    "emoji": "📣",
    "text": "Birds have +1 Atk. Play: deal -3 Hp to the Castle.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "blowtorch": {
    "type": "trick",
    "side": "B",
    "name": "Blowtorch",
    "cost": 2,
    "rarity": "C",
    "emoji": "🔥",
    "text": "Flip a coin. If heads, deal -4 Hp to target pig. If tails, deal -4 Hp to the Castle."
  },
  "billy": {
    "type": "sigil",
    "side": "B",
    "name": "Billy",
    "cost": 2,
    "rarity": "C",
    "emoji": "🪧",
    "text": "Play: give target bird +3 Atk. Finale: give target bird +3 Hp.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "boulder_bros": {
    "type": "unit",
    "side": "B",
    "name": "Boulder bros",
    "cost": 2,
    "rarity": "C",
    "emoji": "🪨",
    "text": "Play: make a 1|1 bird.",
    "atk": 1,
    "hp": 2
  },
  "butterfly": {
    "type": "unit",
    "side": "B",
    "name": "Butterfly",
    "cost": 2,
    "rarity": "C",
    "emoji": "🦋",
    "text": "Finale: give birds to the left +2 Atk.",
    "atk": 2,
    "hp": 2
  },
  "charged_matilda": {
    "type": "unit",
    "side": "B",
    "name": "Charged Matilda",
    "cost": 2,
    "rarity": "C",
    "emoji": "⚡🥚",
    "text": "Play: swap places with this and another target bird.",
    "atk": 3,
    "hp": 1
  },
  "chill_blues": {
    "type": "unit",
    "side": "B",
    "name": "Chill Blues",
    "cost": 2,
    "rarity": "C",
    "emoji": "🥶",
    "text": "Rally: deal -2 Hp to this.",
    "atk": 3,
    "hp": 5
  },
  "chucks_fans": {
    "type": "unit",
    "side": "B",
    "name": "Chuck's fans",
    "cost": 2,
    "rarity": "C",
    "emoji": "🤩",
    "text": "Play: stun another target bird and give it +3|+3.",
    "atk": 2,
    "hp": 2
  },
  "cordon_bleugh": {
    "type": "trick",
    "side": "B",
    "name": "Cordon Bleugh",
    "cost": 2,
    "rarity": "C",
    "emoji": "🤢",
    "text": "Give all pigs -1 Atk, then stun any with 1 Atk."
  },
  "didgeridork": {
    "type": "trick",
    "side": "B",
    "name": "Didgeridork",
    "cost": 2,
    "rarity": "C",
    "emoji": "🪈",
    "text": "Give target bird +3 Hp, then +3 Atk this round."
  },
  "dragon_leaflet": {
    "type": "unit",
    "side": "B",
    "name": "Dragon leaflet",
    "cost": 2,
    "rarity": "C",
    "emoji": "🐉🍃",
    "text": "Play: this does a bonus attack, then destroy this.",
    "atk": 3,
    "hp": 3
  },
  "druid": {
    "type": "unit",
    "side": "B",
    "name": "Druid",
    "cost": 2,
    "rarity": "C",
    "emoji": "🧙",
    "text": "Play: if you had 5 eggs or more this round, give this +1|+2.",
    "atk": 2,
    "hp": 2
  },
  "egg": {
    "type": "unit",
    "side": "B",
    "name": "Egg",
    "cost": 2,
    "rarity": "C",
    "emoji": "🥚",
    "text": "Finale: make a 4|3 bird here.",
    "hp": 3
  },
  "eggbot": {
    "type": "unit",
    "side": "B",
    "name": "Eggbot",
    "cost": 2,
    "rarity": "C",
    "emoji": "🥚🤖",
    "text": "Rally: give the Nest +1 Hp and gain +1 egg this round only.",
    "hp": 3,
    "traits": [
      "repel"
    ]
  },
  "egg_blues": {
    "type": "unit",
    "side": "B",
    "name": "Egg Blues",
    "cost": 2,
    "rarity": "C",
    "emoji": "🥚🔵",
    "text": "Rally: give this +3 Atk.",
    "hp": 3,
    "traits": [
      "repel"
    ]
  },
  "fake_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Fake Chuck",
    "cost": 2,
    "rarity": "C",
    "emoji": "🥸",
    "text": "After a bird gets destroyed, destroy this.",
    "atk": 4,
    "hp": 3
  },
  "flower_sprouts": {
    "type": "sigil",
    "side": "B",
    "name": "Flower sprouts",
    "cost": 2,
    "rarity": "C",
    "emoji": "🌸",
    "text": "Before combat: deal -1 Hp to all birds and pigs.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "gardening_matilda": {
    "type": "unit",
    "side": "B",
    "name": "Gardening Matilda",
    "cost": 2,
    "rarity": "C",
    "emoji": "🌷",
    "text": "In order to play this, deal -1 Hp to target bird.",
    "atk": 3,
    "hp": 3
  },
  "hard_blow": {
    "type": "trick",
    "side": "B",
    "name": "Hard blow",
    "cost": 2,
    "rarity": "C",
    "emoji": "🥊",
    "text": "Stun target pig. If it's already stunned, destroy it instead."
  },
  "hoth": {
    "type": "sigil",
    "side": "B",
    "name": "Hoth",
    "cost": 2,
    "rarity": "C",
    "emoji": "❄️🪐",
    "text": "Birds cost 2 eggs less. Finale: destroy all birds.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "ice_bird": {
    "type": "unit",
    "side": "B",
    "name": "Ice bird",
    "cost": 2,
    "rarity": "C",
    "emoji": "🧊",
    "text": "When this damages a pig, stun it next round.",
    "atk": 3,
    "hp": 1
  },
  "jar_jar_wings": {
    "type": "unit",
    "side": "B",
    "name": "Jar Jar Wings",
    "cost": 2,
    "rarity": "C",
    "emoji": "🫙🪽",
    "text": "Play: destroy another target bird in order to draw 2 cards.",
    "atk": 1,
    "hp": 1
  },
  "lake_of_wizz": {
    "type": "trick",
    "side": "B",
    "name": "Lake of wizz",
    "cost": 2,
    "rarity": "C",
    "emoji": "💧🧙",
    "text": "Draw a card. If you play it this round, draw another."
  },
  "lily": {
    "type": "unit",
    "side": "B",
    "name": "Lily",
    "cost": 2,
    "rarity": "C",
    "emoji": "🪷",
    "text": "Play: give adjacent birds +1 Hp.",
    "atk": 2,
    "hp": 2
  },
  "luca": {
    "type": "unit",
    "side": "B",
    "name": "Luca",
    "cost": 2,
    "rarity": "C",
    "emoji": "🩵🐣",
    "text": "",
    "atk": 2,
    "hp": 1,
    "traits": [
      "piercing"
    ]
  },
  "medic_red": {
    "type": "unit",
    "side": "B",
    "name": "Medic Red",
    "cost": 2,
    "rarity": "C",
    "emoji": "🩺",
    "text": "Play: your next Trick this round costs 2 eggs less.",
    "atk": 1,
    "hp": 2
  },
  "mighty_basketball": {
    "type": "trick",
    "side": "B",
    "name": "Mighty Basketball",
    "cost": 2,
    "rarity": "C",
    "emoji": "🏀",
    "text": "Deal -1 Hp to all birds and pigs. Give all birds +1|+1."
  },
  "mighty_eagles_sword": {
    "type": "trick",
    "side": "B",
    "name": "Mighty Eagle's sword",
    "cost": 2,
    "rarity": "C",
    "emoji": "🦅🗡️",
    "text": "Give target bird +3|+3, Guard, and \"this can't attack the Castle\"."
  },
  "mirror_reflection": {
    "type": "unit",
    "side": "B",
    "name": "Mirror reflection",
    "cost": 2,
    "rarity": "C",
    "emoji": "🪞✨",
    "text": "After this gets attacked, destroy this.",
    "atk": 3,
    "hp": 4
  },
  "moa_windu": {
    "type": "unit",
    "side": "B",
    "name": "Moa Windu",
    "cost": 2,
    "rarity": "C",
    "emoji": "🟣⚔️",
    "text": "After you play a bird with 3 Atk or less, give all birds with 3 Atk or less +1 Atk.",
    "atk": 1,
    "hp": 3
  },
  "ninja_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Ninja Chuck",
    "cost": 2,
    "rarity": "C",
    "emoji": "🥷",
    "text": "In order to play this, discard a card.",
    "atk": 4,
    "hp": 4
  },
  "noble_sacrafice": {
    "type": "sigil",
    "side": "B",
    "name": "Noble sacrifice",
    "cost": 2,
    "rarity": "C",
    "emoji": "🕯️",
    "text": "Play: give target bird +4|+4. Finale: destroy it.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "prankster_blues": {
    "type": "unit",
    "side": "B",
    "name": "Prankster Blues",
    "cost": 2,
    "rarity": "C",
    "emoji": "😜",
    "text": "Play: deal -1 Hp to target bird in order to deal -2 Hp to the Castle.",
    "atk": 2,
    "hp": 2
  },
  "princess": {
    "type": "unit",
    "side": "B",
    "name": "Princess",
    "cost": 2,
    "rarity": "C",
    "emoji": "👸",
    "text": "Play: give the Nest and Castle +4 Hp.",
    "atk": 1,
    "hp": 3
  },
  "royal_aid": {
    "type": "trick",
    "side": "B",
    "name": "Royal Aid",
    "cost": 2,
    "rarity": "C",
    "emoji": "👑🩹",
    "text": "Give +4 Hp to any target."
  },
  "terence": {
    "type": "unit",
    "side": "B",
    "name": "Terence",
    "cost": 2,
    "rarity": "C",
    "emoji": "🗿",
    "text": "",
    "atk": 2,
    "hp": 3
  },
  "the_mighty_eagle_song": {
    "type": "trick",
    "side": "B",
    "name": "The Mighty Eagle song",
    "cost": 2,
    "rarity": "C",
    "emoji": "🦅🎵",
    "text": "Draw a card. Repeat per each damaged bird."
  },
  "tricksters": {
    "type": "unit",
    "side": "B",
    "name": "Tricksters",
    "cost": 2,
    "rarity": "C",
    "emoji": "🃏",
    "text": "After you draw a card, give this +2 Atk this round.",
    "atk": 2,
    "hp": 2
  },
  "scary_red": {
    "type": "unit",
    "side": "B",
    "name": "Scary Red",
    "cost": 2,
    "rarity": "C",
    "emoji": "😱",
    "text": "Play: draw a card. If it is still in your hand next round, discard it.",
    "atk": 2,
    "hp": 1
  },
  "skateboard_red": {
    "type": "unit",
    "side": "B",
    "name": "Skateboard Red",
    "cost": 2,
    "rarity": "C",
    "emoji": "🛹🔴",
    "text": "",
    "atk": 3,
    "hp": 2
  },
  "smash_soft": {
    "type": "trick",
    "side": "B",
    "name": "Smash soft",
    "cost": 2,
    "rarity": "C",
    "emoji": "🔨🪶",
    "text": "Deal -2 Hp to any target. If this destroys it, draw a card."
  },
  "stella": {
    "type": "unit",
    "side": "B",
    "name": "Stella",
    "cost": 2,
    "rarity": "C",
    "emoji": "🫧",
    "text": "Play: move target pig to this lane.",
    "atk": 2,
    "hp": 2
  },
  "striped_bird": {
    "type": "unit",
    "side": "B",
    "name": "Striped bird",
    "cost": 2,
    "rarity": "C",
    "emoji": "🦓",
    "text": "Finale: recall this.",
    "atk": 2,
    "hp": 1
  },
  "super_seeds": {
    "type": "trick",
    "side": "B",
    "name": "Super seeds",
    "cost": 2,
    "rarity": "C",
    "emoji": "🌻",
    "text": "Give target bird +2|+2."
  },
  "witch": {
    "type": "unit",
    "side": "B",
    "name": "Witch",
    "cost": 2,
    "rarity": "C",
    "emoji": "🧙‍♀️",
    "text": "If a bird got destroyed last round, this costs 0 eggs.",
    "atk": 2,
    "hp": 2
  },
  "zoe": {
    "type": "unit",
    "side": "B",
    "name": "Zoe",
    "cost": 2,
    "rarity": "C",
    "emoji": "💗🐣",
    "text": "",
    "atk": 1,
    "hp": 4
  },
  "anger_management": {
    "type": "trick",
    "side": "B",
    "name": "Anger management",
    "cost": 3,
    "rarity": "C",
    "emoji": "🧘💢",
    "text": "Make a 4|5 bird and stun it."
  },
  "arena_terence": {
    "type": "unit",
    "side": "B",
    "name": "Arena Terence",
    "cost": 3,
    "rarity": "C",
    "emoji": "🏟️",
    "text": "Play: each player draws 2 cards.",
    "atk": 3,
    "hp": 3
  },
  "aura_of_fortitude": {
    "type": "sigil",
    "side": "B",
    "name": "Aura of Fortitude",
    "cost": 3,
    "rarity": "C",
    "emoji": "🛡️✨",
    "text": "Auto-use: when the Nest takes damage, ignore it.",
    "sigilType": "charge",
    "charges": 3
  },
  "bard": {
    "type": "unit",
    "side": "B",
    "name": "Bard",
    "cost": 3,
    "rarity": "C",
    "emoji": "🪕",
    "text": "Play: stun target pig.",
    "atk": 2,
    "hp": 2
  },
  "blue_squadron": {
    "type": "unit",
    "side": "B",
    "name": "Blue Squadron",
    "cost": 3,
    "rarity": "C",
    "emoji": "✈️🔵",
    "text": "Play: if you have a Sigil, give this +1|+1.",
    "atk": 3,
    "hp": 3
  },
  "bomb": {
    "type": "unit",
    "side": "B",
    "name": "Bomb",
    "cost": 3,
    "rarity": "C",
    "emoji": "💣",
    "text": "",
    "atk": 4,
    "hp": 3
  },
  "bubbles": {
    "type": "unit",
    "side": "B",
    "name": "Bubbles",
    "cost": 3,
    "rarity": "C",
    "emoji": "🟠",
    "text": "Finale: deal -2 Hp to any target.",
    "atk": 3,
    "hp": 1
  },
  "dagobah": {
    "type": "sigil",
    "side": "B",
    "name": "Dagobah",
    "cost": 3,
    "rarity": "C",
    "emoji": "🐸🌿",
    "text": "Quest: have 3 birds get destroyed. Reward: make a 6|5 bird.",
    "sigilType": "quest",
    "countdown": "∞"
  },
  "defend": {
    "type": "trick",
    "side": "B",
    "name": "Defend",
    "cost": 3,
    "rarity": "C",
    "emoji": "🛡️",
    "text": "Make a 3|4 bird in front of target pig."
  },
  "carbonite_ham_solo": {
    "type": "sigil",
    "side": "B",
    "name": "Carbonite Ham Solo",
    "cost": 3,
    "rarity": "C",
    "emoji": "🧊🗿",
    "text": "This can't be played during React. Play and Finale: make a 3|3 bird.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "circus_blues": {
    "type": "unit",
    "side": "B",
    "name": "Circus Blues",
    "cost": 3,
    "rarity": "C",
    "emoji": "🎪",
    "text": "Play: give another target bird +2 Atk this round.",
    "atk": 3,
    "hp": 3
  },
  "cleric": {
    "type": "unit",
    "side": "B",
    "name": "Cleric",
    "cost": 3,
    "rarity": "C",
    "emoji": "⛪",
    "text": "Play: if you had 6 eggs or more this round, give this +2|+1.",
    "atk": 3,
    "hp": 3
  },
  "coach_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Coach Chuck",
    "cost": 3,
    "rarity": "C",
    "emoji": "⏱️",
    "text": "Play: give all other birds +1 Atk.",
    "atk": 3,
    "hp": 2
  },
  "cobalt_plateaus": {
    "type": "sigil",
    "side": "B",
    "name": "Cobalt Plateaus",
    "cost": 3,
    "rarity": "C",
    "emoji": "🏔️",
    "text": "Finale: destroy the highest and lowest Atk pigs.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "dahila": {
    "type": "unit",
    "side": "B",
    "name": "Dahlia",
    "cost": 3,
    "rarity": "C",
    "emoji": "🌺",
    "text": "This bird's Atk is always equal to its Hp.",
    "atk": 4,
    "hp": 4
  },
  "dream_cloud": {
    "type": "trick",
    "side": "B",
    "name": "Dream cloud",
    "cost": 3,
    "rarity": "C",
    "emoji": "☁️💭",
    "text": "Give all birds +1|+2."
  },
  "flock_power": {
    "type": "trick",
    "side": "B",
    "name": "Flock power",
    "cost": 3,
    "rarity": "C",
    "emoji": "🪶⚡",
    "text": "Draw 2 cards."
  },
  "gate_crasher": {
    "type": "unit",
    "side": "B",
    "name": "Gate crasher",
    "cost": 3,
    "rarity": "C",
    "emoji": "🚪💥",
    "text": "Play: give this Piercing this round.",
    "atk": 2,
    "hp": 4
  },
  "hal_as_grimlock": {
    "type": "unit",
    "side": "B",
    "name": "Hal as Grimlock",
    "cost": 3,
    "rarity": "C",
    "emoji": "🦖",
    "text": "",
    "atk": 2,
    "hp": 3,
    "traits": [
      "piercing"
    ]
  },
  "harvey": {
    "type": "unit",
    "side": "B",
    "name": "Harvey",
    "cost": 3,
    "rarity": "C",
    "emoji": "🥚✨",
    "text": "Finale: gain +1 egg next round only.",
    "atk": 3,
    "hp": 3
  },
  "hatchling_red": {
    "type": "unit",
    "side": "B",
    "name": "Hatchling Red",
    "cost": 3,
    "rarity": "C",
    "emoji": "🐣💢",
    "text": "After this takes damage and survives, give this +4 Atk.",
    "atk": 2,
    "hp": 4
  },
  "mighty_eagles_mountain": {
    "type": "sigil",
    "side": "B",
    "name": "Mighty Eagle's mountain",
    "cost": 3,
    "rarity": "C",
    "emoji": "🦅⛰️",
    "text": "After you play a bird, it can't take damage this round.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "minimize": {
    "type": "trick",
    "side": "B",
    "name": "Minimize",
    "cost": 3,
    "rarity": "C",
    "emoji": "🤏",
    "text": "Deal -3 Hp to target pig and give it -3 Atk."
  },
  "poppy": {
    "type": "unit",
    "side": "B",
    "name": "Poppy",
    "cost": 3,
    "rarity": "C",
    "emoji": "🥁",
    "text": "This has +2 Atk while there are no other birds.",
    "atk": 3,
    "hp": 3
  },
  "princess_leia": {
    "type": "unit",
    "side": "B",
    "name": "Princess Leia",
    "cost": 3,
    "rarity": "C",
    "emoji": "👸🚀",
    "text": "Play: move another target bird or pig.",
    "atk": 3,
    "hp": 2
  },
  "quick_draw": {
    "type": "trick",
    "side": "B",
    "name": "Quick Draw",
    "cost": 3,
    "rarity": "C",
    "emoji": "🤠🃏",
    "text": "Draw cards until you have 4 cards."
  },
  "rage_chili": {
    "type": "trick",
    "side": "B",
    "name": "Rage chili",
    "cost": 3,
    "rarity": "C",
    "emoji": "🌶️💢",
    "text": "Give target bird +4|+2 and \"this can't attack multiple targets\"."
  },
  "regrowth": {
    "type": "trick",
    "side": "B",
    "name": "Regrowth",
    "cost": 3,
    "rarity": "C",
    "emoji": "🌱💚",
    "text": "Give target bird and the Nest +3 Hp."
  },
  "rocket_bird": {
    "type": "unit",
    "side": "B",
    "name": "Rocket bird",
    "cost": 3,
    "rarity": "C",
    "emoji": "🚀",
    "text": "Play and Finale: draw a card.",
    "atk": 1,
    "hp": 2
  },
  "r2_egg2": {
    "type": "unit",
    "side": "B",
    "name": "R2-EGG2",
    "cost": 3,
    "rarity": "C",
    "emoji": "🤖🥚",
    "text": "Play: gain +2 eggs next round only, but you cannot play more than 2 cards.",
    "atk": 2,
    "hp": 2
  },
  "santa_terence": {
    "type": "unit",
    "side": "B",
    "name": "Santa Terence",
    "cost": 3,
    "rarity": "C",
    "emoji": "🎅",
    "text": "Play: deal -1 Hp to the Castle per each bird.",
    "atk": 3,
    "hp": 2
  },
  "scary_bomb": {
    "type": "unit",
    "side": "B",
    "name": "Scary Bomb",
    "cost": 3,
    "rarity": "C",
    "emoji": "🎃💣",
    "text": "Finale: give the Castle +4 Hp.",
    "atk": 4,
    "hp": 5
  },
  "scary_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Scary Chuck",
    "cost": 3,
    "rarity": "C",
    "emoji": "👻⚡",
    "text": "Play: draw a card. If you play it this round, give this +1|+1.",
    "atk": 2,
    "hp": 1
  },
  "scary_matilda": {
    "type": "unit",
    "side": "B",
    "name": "Scary Matilda",
    "cost": 3,
    "rarity": "C",
    "emoji": "👻🥚",
    "text": "Play: if this was played from your hand, deal -3 Hp to this.",
    "atk": 4,
    "hp": 5
  },
  "sea_dog": {
    "type": "unit",
    "side": "B",
    "name": "Sea dog",
    "cost": 3,
    "rarity": "C",
    "emoji": "⚓🐶",
    "text": "Play: deal -1 Hp to target bird and give it +2 Atk.",
    "atk": 3,
    "hp": 3
  },
  "secret_meeting": {
    "type": "trick",
    "side": "B",
    "name": "Secret meeting",
    "cost": 3,
    "rarity": "C",
    "emoji": "🤫🤝",
    "text": "Summon a bird that costs 1 egg and one that costs 2 eggs from your discard pile."
  },
  "sleepwalking_bomb": {
    "type": "unit",
    "side": "B",
    "name": "Sleepwalking Bomb",
    "cost": 3,
    "rarity": "C",
    "emoji": "😴💣",
    "text": "Play: make a 2|2 pig for your opponent.",
    "atk": 3,
    "hp": 5,
    "traits": [
      "piercing"
    ]
  },
  "timothy": {
    "type": "unit",
    "side": "B",
    "name": "Timothy",
    "cost": 3,
    "rarity": "C",
    "emoji": "👓",
    "text": "",
    "atk": 2,
    "hp": 5
  },
  "tony": {
    "type": "unit",
    "side": "B",
    "name": "Tony",
    "cost": 3,
    "rarity": "C",
    "emoji": "❄️🔵",
    "text": "",
    "atk": 5,
    "hp": 2
  },
  "treasure_hunters": {
    "type": "unit",
    "side": "B",
    "name": "Treasure hunters",
    "cost": 3,
    "rarity": "C",
    "emoji": "🗺️💎",
    "text": "The first time this takes damage, ignore it.",
    "atk": 2,
    "hp": 3
  },
  "berserker": {
    "type": "unit",
    "side": "B",
    "name": "Berserker",
    "cost": 4,
    "rarity": "C",
    "emoji": "🪓💢",
    "text": "After a bird takes damage, give this +1 Atk.",
    "atk": 3,
    "hp": 4
  },
  "blizzard": {
    "type": "sigil",
    "side": "B",
    "name": "Blizzard",
    "cost": 4,
    "rarity": "C",
    "emoji": "🌨️",
    "text": "Pigs can't attack.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "blues": {
    "type": "unit",
    "side": "B",
    "name": "Blues",
    "cost": 4,
    "rarity": "C",
    "emoji": "🔵🔵",
    "text": "When this attacks, also attack in both adjacent lanes.",
    "atk": 1,
    "hp": 5
  },
  "cannoneer": {
    "type": "unit",
    "side": "B",
    "name": "Cannoneer",
    "cost": 4,
    "rarity": "C",
    "emoji": "💥⚓",
    "text": "",
    "atk": 3,
    "hp": 6
  },
  "call_in_the_flock": {
    "type": "trick",
    "side": "B",
    "name": "Call in the flock",
    "cost": 4,
    "rarity": "C",
    "emoji": "📣🐦",
    "text": "Make 2 2|2 birds."
  },
  "chain_lightning": {
    "type": "trick",
    "side": "B",
    "name": "Chain Lightning",
    "cost": 4,
    "rarity": "C",
    "emoji": "⛓️⚡",
    "text": "Deal -3 Hp, -2 Hp, and -1 Hp to up to 3 different target enemies."
  },
  "charged_red": {
    "type": "unit",
    "side": "B",
    "name": "Charged Red",
    "cost": 4,
    "rarity": "C",
    "emoji": "⚡🔴",
    "text": "Before combat: this does a bonus attack, then stun it.",
    "atk": 3,
    "hp": 3
  },
  "giant_growth": {
    "type": "trick",
    "side": "B",
    "name": "Giant growth",
    "cost": 4,
    "rarity": "C",
    "emoji": "🍄",
    "text": "Give target bird +3|+5."
  },
  "hal": {
    "type": "unit",
    "side": "B",
    "name": "Hal",
    "cost": 4,
    "rarity": "C",
    "emoji": "🪃",
    "text": "",
    "atk": 3,
    "hp": 4,
    "traits": [
      "piercing"
    ]
  },
  "hatchery": {
    "type": "trick",
    "side": "B",
    "name": "Hatchery",
    "cost": 4,
    "rarity": "C",
    "emoji": "🪺",
    "text": "Draw 3 cards."
  },
  "hatchling_stella": {
    "type": "unit",
    "side": "B",
    "name": "Hatchling Stella",
    "cost": 4,
    "rarity": "C",
    "emoji": "🐣🫧",
    "text": "Play: move another target bird.",
    "atk": 4,
    "hp": 4
  },
  "hot_chili": {
    "type": "trick",
    "side": "B",
    "name": "Hot chili",
    "cost": 4,
    "rarity": "C",
    "emoji": "🌶️🔥",
    "text": "Destroy target pig."
  },
  "lando_birdissan": {
    "type": "unit",
    "side": "B",
    "name": "Lando Birdissan",
    "cost": 4,
    "rarity": "C",
    "emoji": "🃏🚀",
    "text": "Play: if you have no cards in your hand, draw 2 cards.",
    "atk": 4,
    "hp": 4
  },
  "lightning_bird": {
    "type": "unit",
    "side": "B",
    "name": "Lightning bird",
    "cost": 4,
    "rarity": "C",
    "emoji": "⚡",
    "text": "Finale: make a 3|3 bird here. It does a bonus attack.",
    "atk": 2,
    "hp": 4
  },
  "monster_red": {
    "type": "unit",
    "side": "B",
    "name": "Monster Red",
    "cost": 4,
    "rarity": "C",
    "emoji": "👹",
    "text": "Play: recall target pig with 3 Atk or less.",
    "atk": 3,
    "hp": 3
  },
  "nursery": {
    "type": "sigil",
    "side": "B",
    "name": "Nursery",
    "cost": 4,
    "rarity": "C",
    "emoji": "🍼",
    "text": "Rally: gain +2 eggs this round only.",
    "sigilType": "countdown",
    "countdown": 5
  },
  "old_nesting_burrows": {
    "type": "sigil",
    "side": "B",
    "name": "Old Nesting Barrows",
    "cost": 3,
    "rarity": "C",
    "emoji": "🪹",
    "text": "Your left-most bird has +3 Atk.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "petunia": {
    "type": "unit",
    "side": "B",
    "name": "Petunia",
    "cost": 4,
    "rarity": "C",
    "emoji": "🌸",
    "text": "Birds cost 1 egg less.",
    "atk": 2,
    "hp": 5
  },
  "sleeping_terence": {
    "type": "unit",
    "side": "B",
    "name": "Sleeping Terence",
    "cost": 4,
    "rarity": "C",
    "emoji": "💤",
    "text": "This can't damage the Castle.",
    "atk": 5,
    "hp": 5,
    "traits": [
      "guard"
    ]
  },
  "super_bomb": {
    "type": "unit",
    "side": "B",
    "name": "Super bomb",
    "cost": 4,
    "rarity": "C",
    "emoji": "🦸💣",
    "text": "When a different bird takes lethal damage, this takes that damage instead.",
    "atk": 3,
    "hp": 5
  },
  "swimming_red": {
    "type": "unit",
    "side": "B",
    "name": "Swimming Red",
    "cost": 4,
    "rarity": "C",
    "emoji": "🏊",
    "text": "This can't attack while this has 8 Hp or more.",
    "atk": 5,
    "hp": 8
  },
  "toy_slingshot": {
    "type": "trick",
    "side": "B",
    "name": "Toy Slingshot",
    "cost": 4,
    "rarity": "C",
    "emoji": "🧸🏹",
    "text": "Draw 2 cards. If you have no eggs left, draw 2 more."
  },
  "waiter_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Waiter Chuck",
    "cost": 4,
    "rarity": "C",
    "emoji": "🍽️",
    "text": "Play: give this +2 Atk or +2 Hp.",
    "atk": 3,
    "hp": 3
  },
  "wicket": {
    "type": "unit",
    "side": "B",
    "name": "Wicket",
    "cost": 4,
    "rarity": "C",
    "emoji": "🐻",
    "text": "Finale: make a 1|1 bird in each other lane.",
    "atk": 3,
    "hp": 3
  },
  "wingman": {
    "type": "unit",
    "side": "B",
    "name": "Wingman",
    "cost": 4,
    "rarity": "C",
    "emoji": "🪽",
    "text": "",
    "atk": 5,
    "hp": 4
  },
  "birdquake": {
    "type": "trick",
    "side": "B",
    "name": "Birdquake",
    "cost": 5,
    "rarity": "C",
    "emoji": "🌋",
    "text": "Recall all pigs with 3 Atk or less and stun all pigs with 4 Atk or more."
  },
  "bowcaster": {
    "type": "trick",
    "side": "B",
    "name": "Bowcaster",
    "cost": 5,
    "rarity": "C",
    "emoji": "🏹⚡",
    "text": "Deal -8 Hp to target pig. Any excess damage goes to its right pig."
  },
  "chuck": {
    "type": "unit",
    "side": "B",
    "name": "Chuck",
    "cost": 5,
    "rarity": "C",
    "emoji": "⚡",
    "text": "",
    "atk": 4,
    "hp": 7
  },
  "energize": {
    "type": "sigil",
    "side": "B",
    "name": "Energize",
    "cost": 5,
    "rarity": "C",
    "emoji": "🔋⚡",
    "text": "Birds have +3 Atk. Play: make a 2|3 bird.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "flood": {
    "type": "trick",
    "side": "B",
    "name": "Flood",
    "cost": 5,
    "rarity": "C",
    "emoji": "🌊",
    "text": "Deal -2 Hp to all birds and pigs. Make a 3|2 bird per each destroyed."
  },
  "homing_bird": {
    "type": "unit",
    "side": "B",
    "name": "Homing bird",
    "cost": 5,
    "rarity": "C",
    "emoji": "🎯🐦",
    "text": "",
    "atk": 5,
    "hp": 5,
    "traits": [
      "guard"
    ]
  },
  "marksmen": {
    "type": "unit",
    "side": "B",
    "name": "Marksmen",
    "cost": 5,
    "rarity": "C",
    "emoji": "🎯🏹",
    "text": "Play: make a 1|1 bird. This can't take damage while that bird is alive.",
    "atk": 3,
    "hp": 4
  },
  "peckm_amidala": {
    "type": "unit",
    "side": "B",
    "name": "Peckmé Amidala",
    "cost": 5,
    "rarity": "C",
    "emoji": "👸✨",
    "text": "Play: give adjacent birds +2|+1.",
    "atk": 4,
    "hp": 4
  },
  "samurai": {
    "type": "unit",
    "side": "B",
    "name": "Samurai",
    "cost": 5,
    "rarity": "C",
    "emoji": "⚔️",
    "text": "Play: target pig and this attack each other.",
    "atk": 5,
    "hp": 5
  },
  "smoke_bomb": {
    "type": "trick",
    "side": "B",
    "name": "Smoke bomb",
    "cost": 5,
    "rarity": "C",
    "emoji": "💨💣",
    "text": "Deal -4 Hp to target enemy and -2 Hp to all other enemies."
  },
  "sir_bomb_of_hamelot": {
    "type": "unit",
    "side": "B",
    "name": "Sir Bomb of Hamelot",
    "cost": 5,
    "rarity": "C",
    "emoji": "🛡️💣",
    "text": "",
    "atk": 6,
    "hp": 4,
    "traits": [
      "shielded"
    ]
  },
  "space_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Space Chuck",
    "cost": 5,
    "rarity": "C",
    "emoji": "🚀⚡",
    "text": "After this attacks and survives, deal -3 Hp to the lowest Hp enemy.",
    "atk": 3,
    "hp": 5
  },
  "space_terence": {
    "type": "unit",
    "side": "B",
    "name": "Space Terence",
    "cost": 5,
    "rarity": "C",
    "emoji": "🪐",
    "text": "Play: deal -3 Hp to any target.",
    "atk": 3,
    "hp": 4
  },
  "thunderbird": {
    "type": "unit",
    "side": "B",
    "name": "Thunderbird",
    "cost": 5,
    "rarity": "C",
    "emoji": "🦅⚡",
    "text": "Play: discard up to 3 cards. Deal -1 Hp to all enemies per each.",
    "atk": 5,
    "hp": 5
  },
  "willow": {
    "type": "unit",
    "side": "B",
    "name": "Willow",
    "cost": 5,
    "rarity": "C",
    "emoji": "🌿🎨",
    "text": "This has +3 Atk while no pigs are in this lane.",
    "atk": 4,
    "hp": 6
  },
  "wizard": {
    "type": "unit",
    "side": "B",
    "name": "Wizard",
    "cost": 5,
    "rarity": "C",
    "emoji": "🧙‍♂️✨",
    "text": "Once you have 8 eggs, give this +2|+2.",
    "atk": 5,
    "hp": 5
  },
  "captain_namaka": {
    "type": "unit",
    "side": "B",
    "name": "Captain Namaka",
    "cost": 6,
    "rarity": "C",
    "emoji": "🌊⚓",
    "text": "",
    "atk": 4,
    "hp": 4,
    "traits": [
      "guard",
      "piercing",
      "shielded"
    ]
  },
  "fired_up_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Fired up Chuck",
    "cost": 6,
    "rarity": "C",
    "emoji": "🔥⚡",
    "text": "Play: make a 4|2 bird.",
    "atk": 3,
    "hp": 4
  },
  "hatchling_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Hatchling Chuck",
    "cost": 6,
    "rarity": "C",
    "emoji": "🐣⚡",
    "text": "This attacks in both adjacent lanes instead of this one.",
    "atk": 3,
    "hp": 6
  },
  "scary_terence": {
    "type": "unit",
    "side": "B",
    "name": "Scary Terence",
    "cost": 6,
    "rarity": "C",
    "emoji": "🎃🗿",
    "text": "Pigs with 3 Atk or less can't be played in this lane.",
    "atk": 6,
    "hp": 7
  },
  "shooting_star": {
    "type": "trick",
    "side": "B",
    "name": "Shooting star",
    "cost": 6,
    "rarity": "C",
    "emoji": "🌠",
    "text": "Deal -5 Hp to all birds and pigs."
  },
  "telebird": {
    "type": "unit",
    "side": "B",
    "name": "Telebird",
    "cost": 6,
    "rarity": "C",
    "emoji": "📡🐦",
    "text": "Play: deal -4 Hp to the Castle, but give it +4 Hp next round.",
    "atk": 6,
    "hp": 6
  },
  "flood_of_hatchlings": {
    "type": "trick",
    "side": "B",
    "name": "Flood of hatchlings",
    "cost": 7,
    "rarity": "C",
    "emoji": "🌊🐣",
    "text": "Make 3 2|1 birds, then they do a bonus attack."
  },
  "guardian": {
    "type": "unit",
    "side": "B",
    "name": "Guardian",
    "cost": 7,
    "rarity": "C",
    "emoji": "🛡️🧱",
    "text": "Before a pig attacks, move this in front of it.",
    "atk": 6,
    "hp": 6,
    "traits": [
      "shielded"
    ]
  },
  "pink_potion": {
    "type": "trick",
    "side": "B",
    "name": "Pink potion",
    "cost": 7,
    "rarity": "C",
    "emoji": "🩷🧪",
    "text": "Recall all pigs."
  },
  "slow_mo_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Slow-mo Chuck",
    "cost": 7,
    "rarity": "C",
    "emoji": "🐢⚡",
    "text": "Before combat: this does a bonus attack.",
    "atk": 3,
    "hp": 7
  },
  "space_eagle": {
    "type": "unit",
    "side": "B",
    "name": "Space Eagle",
    "cost": 7,
    "rarity": "C",
    "emoji": "🦅🌌",
    "text": "Play: give this +2 Atk this round.",
    "atk": 6,
    "hp": 9,
    "traits": [
      "guard"
    ]
  },
  "truculent_red": {
    "type": "unit",
    "side": "B",
    "name": "Truculent Red",
    "cost": 8,
    "rarity": "C",
    "emoji": "🤬",
    "text": "This costs 1 egg less per each bird in your discard pile.",
    "atk": 4,
    "hp": 4
  },
  "arianna": {
    "type": "unit",
    "side": "B",
    "name": "Arianna",
    "cost": 1,
    "rarity": "R",
    "emoji": "🎤",
    "text": "After you play a bird, give this +1 Atk.",
    "atk": 1,
    "hp": 2
  },
  "blue_padawan": {
    "type": "unit",
    "side": "B",
    "name": "Blue Padawan",
    "cost": 1,
    "rarity": "R",
    "emoji": "🔵⚔️",
    "text": "Play: if you had unspent eggs last round, give this +1|+1.",
    "atk": 2,
    "hp": 1
  },
  "criminal_bomb": {
    "type": "unit",
    "side": "B",
    "name": "Criminal Bomb",
    "cost": 1,
    "rarity": "R",
    "emoji": "⛓️💣",
    "text": "Play: deal -3 Hp to the Nest.",
    "atk": 3,
    "hp": 3
  },
  "dramatic_return": {
    "type": "sigil",
    "side": "B",
    "name": "Dramatic return",
    "cost": 1,
    "rarity": "R",
    "emoji": "🎭",
    "text": "Play: destroy target bird. Finale: make an exact copy of it with +3|+4.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "jumbled_hatchlings": {
    "type": "unit",
    "side": "B",
    "name": "Jumbled Hatchlings",
    "cost": 1,
    "rarity": "R",
    "emoji": "🐣🐣",
    "text": "Play: spend any number of eggs. Give this +1|+1 per each egg spent.",
    "atk": 1,
    "hp": 1
  },
  "matildas_medicine": {
    "type": "trick",
    "side": "B",
    "name": "Matilda's medicine",
    "cost": 1,
    "rarity": "R",
    "emoji": "💊",
    "text": "Remove all Hp counters on target bird and give it +1 Atk."
  },
  "off_course": {
    "type": "trick",
    "side": "B",
    "name": "Off course",
    "cost": 1,
    "rarity": "R",
    "emoji": "🧭❌",
    "text": "Destroy target bird in order to deal -4 Hp to any target."
  },
  "rogues": {
    "type": "unit",
    "side": "B",
    "name": "Rogues",
    "cost": 1,
    "rarity": "R",
    "emoji": "🗡️🔵",
    "text": "Play: deal -1 Hp to any target.",
    "atk": 1,
    "hp": 2
  },
  "shockwave_bomb": {
    "type": "unit",
    "side": "B",
    "name": "Shockwave bomb",
    "cost": 1,
    "rarity": "R",
    "emoji": "💥〰️",
    "text": "After this deals damage and survives, give this +1 Atk (per target). Play: deal -1 Hp to all other birds.",
    "atk": 1,
    "hp": 2
  },
  "skulkers": {
    "type": "unit",
    "side": "B",
    "name": "Skulkers",
    "cost": 1,
    "rarity": "R",
    "emoji": "🕶️🔵",
    "text": "After this takes damage and survives, recall it.",
    "atk": 1,
    "hp": 4
  },
  "snapping_flower": {
    "type": "unit",
    "side": "B",
    "name": "Snapping flower",
    "cost": 1,
    "rarity": "R",
    "emoji": "🌺🦷",
    "text": "ALL Tricks cost 1 egg/1 snout more.",
    "atk": 1,
    "hp": 2
  },
  "speed_dating": {
    "type": "sigil",
    "side": "B",
    "name": "Speed dating",
    "cost": 1,
    "rarity": "R",
    "emoji": "💘⏱️",
    "text": "Quest: play 4 cards in 1 round. Reward: give all birds +2|+1.",
    "sigilType": "quest",
    "countdown": "∞"
  },
  "very_angry": {
    "type": "trick",
    "side": "B",
    "name": "Very angry",
    "cost": 1,
    "rarity": "R",
    "emoji": "😡💢",
    "text": "Give target bird +3 Atk. If it attacks multiple targets, give it +2 Atk instead."
  },
  "ambush_matilda": {
    "type": "unit",
    "side": "B",
    "name": "Ambush Matilda",
    "cost": 2,
    "rarity": "R",
    "emoji": "🌿🥚",
    "text": "Play: if a bird got destroyed this or last round, deal -2 Hp to any target.",
    "atk": 2,
    "hp": 2
  },
  "avenger": {
    "type": "unit",
    "side": "B",
    "name": "Avenger",
    "cost": 2,
    "rarity": "R",
    "emoji": "⚔️💢",
    "text": "After this takes damage and survives, give this +3 Atk.",
    "atk": 2,
    "hp": 3
  },
  "bomb_drift": {
    "type": "unit",
    "side": "B",
    "name": "Bomb as Drift",
    "cost": 2,
    "rarity": "R",
    "emoji": "🏎️🤖",
    "text": "Play: stun this.",
    "atk": 3,
    "hp": 5
  },
  "c_3pyolk": {
    "type": "unit",
    "side": "B",
    "name": "C-3PYOLK",
    "cost": 2,
    "rarity": "R",
    "emoji": "🤖🍳",
    "text": "Rally: give another target bird +2|+2.",
    "hp": 4
  },
  "chemical_spill": {
    "type": "sigil",
    "side": "B",
    "name": "Chemical spill",
    "cost": 2,
    "rarity": "R",
    "emoji": "☣️🧪",
    "text": "Birds and pigs have \"Finale: deal -1 Hp to all birds and pigs\".",
    "sigilType": "countdown",
    "countdown": 1
  },
  "cloud_city": {
    "type": "sigil",
    "side": "B",
    "name": "Cloud city",
    "cost": 2,
    "rarity": "R",
    "emoji": "☁️🏙️",
    "text": "Auto-use: after you play a bird, give it +1|+1.",
    "sigilType": "charge",
    "charges": 4
  },
  "decoy_egg": {
    "type": "sigil",
    "side": "B",
    "name": "Decoy egg",
    "cost": 2,
    "rarity": "R",
    "emoji": "🪤🥚",
    "text": "Play: choose target pig. Finale: destroy that chosen pig.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "dylan": {
    "type": "unit",
    "side": "B",
    "name": "Dylan",
    "cost": 2,
    "rarity": "R",
    "emoji": "🎸",
    "text": "When this takes damage, deal -1 Hp to the Castle.",
    "atk": 2,
    "hp": 3
  },
  "eagles_sardine": {
    "type": "trick",
    "side": "B",
    "name": "Eagle's sardine",
    "cost": 2,
    "rarity": "R",
    "emoji": "🥫🐟",
    "text": "Deal -2 Hp to target pig. If you had 8 eggs or more this round, destroy it instead."
  },
  "gnome": {
    "type": "unit",
    "side": "B",
    "name": "Gnome",
    "cost": 2,
    "rarity": "R",
    "emoji": "🍄🧙",
    "text": "In order to play this, destroy target bird.",
    "atk": 5,
    "hp": 4
  },
  "leonard": {
    "type": "unit",
    "side": "B",
    "name": "Leonard",
    "cost": 2,
    "rarity": "R",
    "emoji": "👑🧔",
    "text": "Rally: deal -2 Hp to any target.",
    "atk": 1,
    "hp": 2,
    "traits": [
      "repel"
    ]
  },
  "mating_season": {
    "type": "sigil",
    "side": "B",
    "name": "Mating season",
    "cost": 2,
    "rarity": "R",
    "emoji": "💕🥚",
    "text": "Rally: gain +1 egg this round only.",
    "sigilType": "countdown",
    "countdown": 5
  },
  "monster_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Monster Chuck",
    "cost": 2,
    "rarity": "R",
    "emoji": "👹⚡",
    "text": "Play: stun the lowest Atk pig.",
    "atk": 1,
    "hp": 3
  },
  "obi_wan_kaboomi": {
    "type": "unit",
    "side": "B",
    "name": "Obi-Wan Kaboomi",
    "cost": 2,
    "rarity": "R",
    "emoji": "🧙‍♂️💥",
    "text": "After this damages a pig, move the pig 1 lane to your left.",
    "atk": 2,
    "hp": 3
  },
  "pet_blue": {
    "type": "unit",
    "side": "B",
    "name": "Pet Blue",
    "cost": 2,
    "rarity": "R",
    "emoji": "🐾🔵",
    "text": "Finale: deal -3 Hp to the Castle.",
    "atk": 1,
    "hp": 3
  },
  "scouting_blues": {
    "type": "unit",
    "side": "B",
    "name": "Scouting Blues",
    "cost": 2,
    "rarity": "R",
    "emoji": "🔭🔵",
    "text": "Play: your next card costs 1 egg less.",
    "atk": 2,
    "hp": 1
  },
  "second_life": {
    "type": "trick",
    "side": "B",
    "name": "Second life",
    "cost": 2,
    "rarity": "R",
    "emoji": "🔄❤️",
    "text": "Give target bird \"Finale: summon this back on the board without this ability\"."
  },
  "shroud_of_anger": {
    "type": "trick",
    "side": "B",
    "name": "Shroud of anger",
    "cost": 2,
    "rarity": "R",
    "emoji": "🌫️💢",
    "text": "Give all birds +2 Atk."
  },
  "silver": {
    "type": "unit",
    "side": "B",
    "name": "Silver",
    "cost": 2,
    "rarity": "R",
    "emoji": "🥈",
    "text": "When this attacks, deal -1 Hp to any adjacent pigs.",
    "atk": 2,
    "hp": 3
  },
  "spiky_firey_boulder": {
    "type": "trick",
    "side": "B",
    "name": "Spiky, fiery boulder",
    "cost": 2,
    "rarity": "R",
    "emoji": "🔥🪨",
    "text": "Destroy target bird in order to destroy target pig."
  },
  "stone_guard": {
    "type": "unit",
    "side": "B",
    "name": "Stone guard",
    "cost": 2,
    "rarity": "R",
    "emoji": "🪨🛡️",
    "text": "After you play a Trick, give this +2 Atk.",
    "atk": 1,
    "hp": 3
  },
  "swimming_terence": {
    "type": "unit",
    "side": "B",
    "name": "Swimming Terence",
    "cost": 2,
    "rarity": "R",
    "emoji": "🏊🗿",
    "text": "Play and Rally: give this +1 Atk or Shielded this round.",
    "atk": 2,
    "hp": 2
  },
  "will": {
    "type": "unit",
    "side": "B",
    "name": "Will",
    "cost": 2,
    "rarity": "R",
    "emoji": "📜",
    "text": "Cards that cost 1 egg/1 snout or less cost 2 eggs/2 snouts instead.",
    "atk": 2,
    "hp": 3
  },
  "courtney": {
    "type": "unit",
    "side": "B",
    "name": "Courtney",
    "cost": 3,
    "rarity": "R",
    "emoji": "📱🎧",
    "text": "Rally: gain +2 eggs this round only.",
    "atk": 1,
    "hp": 3,
    "traits": [
      "repel"
    ]
  },
  "criminal_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Criminal Chuck",
    "cost": 3,
    "rarity": "R",
    "emoji": "⛓️⚡",
    "text": "Finale: make a 2|2 bird 1 lane to your right.",
    "atk": 2,
    "hp": 4
  },
  "flock_of_birds": {
    "type": "trick",
    "side": "B",
    "name": "Flock of birds",
    "cost": 3,
    "rarity": "R",
    "emoji": "🕊️🕊️",
    "text": "Destroy target bird and deal damage equal to its Atk to all enemies."
  },
  "frost_savage": {
    "type": "unit",
    "side": "B",
    "name": "Frost savage",
    "cost": 3,
    "rarity": "R",
    "emoji": "❄️🪓",
    "text": "After you stun a pig, deal -3 Hp to it.",
    "atk": 3,
    "hp": 4
  },
  "golden_duck": {
    "type": "trick",
    "side": "B",
    "name": "Golden Duck",
    "cost": 3,
    "rarity": "R",
    "emoji": "🦆✨",
    "text": "Deal -2 Hp to all pigs."
  },
  "hammer": {
    "type": "trick",
    "side": "B",
    "name": "Hammer",
    "cost": 3,
    "rarity": "R",
    "emoji": "🔨",
    "text": "Deal -3 Hp to any target. Your next bird this round costs 2 eggs less."
  },
  "hatchling_bomb": {
    "type": "unit",
    "side": "B",
    "name": "Hatchling Bomb",
    "cost": 3,
    "rarity": "R",
    "emoji": "🐣💣",
    "text": "Your other cards deal 1 more damage (per target).",
    "atk": 2,
    "hp": 3
  },
  "heroic_strike": {
    "type": "trick",
    "side": "B",
    "name": "Heroic strike",
    "cost": 3,
    "rarity": "R",
    "emoji": "🦸💥",
    "text": "Deal -4 Hp to target pig. Any excess damage goes to the Castle."
  },
  "illusionist": {
    "type": "unit",
    "side": "B",
    "name": "Illusionist",
    "cost": 3,
    "rarity": "R",
    "emoji": "🎩✨",
    "text": "Play: make an exact copy of a different target bird with half of its Atk|Hp, rounded up.",
    "atk": 2,
    "hp": 1
  },
  "luiz": {
    "type": "unit",
    "side": "B",
    "name": "Luiz",
    "cost": 3,
    "rarity": "R",
    "emoji": "🐶",
    "text": "After a bird takes damage and survives, give it +1|+1.",
    "atk": 3,
    "hp": 3
  },
  "mage": {
    "type": "unit",
    "side": "B",
    "name": "Mage",
    "cost": 3,
    "rarity": "R",
    "emoji": "🔮🪄",
    "text": "This attacks in all lanes, but can't gain Atk.",
    "atk": 1,
    "hp": 4
  },
  "off_duty_matilda": {
    "type": "unit",
    "side": "B",
    "name": "Off duty Matilda",
    "cost": 3,
    "rarity": "R",
    "emoji": "☕🥚",
    "text": "Play: draw a card, then discard a card.",
    "atk": 4,
    "hp": 3
  },
  "orange_potion": {
    "type": "sigil",
    "side": "B",
    "name": "Orange potion",
    "cost": 3,
    "rarity": "R",
    "emoji": "🟠🧪",
    "text": "Play and Finale: deal -3 Hp to target pig.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "rolling_cabbage": {
    "type": "trick",
    "side": "B",
    "name": "Rolling cabbage",
    "cost": 3,
    "rarity": "R",
    "emoji": "🛞🥬",
    "text": "Destroy target pig with a combined Atk|Hp of 8 or less."
  },
  "samba_bird": {
    "type": "unit",
    "side": "B",
    "name": "Samba bird",
    "cost": 3,
    "rarity": "R",
    "emoji": "🪇🐦",
    "text": "Birds to the right have +2 Atk.",
    "atk": 2,
    "hp": 4
  },
  "silver_windblade": {
    "type": "unit",
    "side": "B",
    "name": "Silver as Windblade",
    "cost": 3,
    "rarity": "R",
    "emoji": "🌪️🗡️",
    "text": "Play: give this +1|+1 per each other bird.",
    "atk": 3,
    "hp": 3
  },
  "summoning_stone": {
    "type": "unit",
    "side": "B",
    "name": "Summoning stone",
    "cost": 3,
    "rarity": "R",
    "emoji": "🪨🔮",
    "text": "In order to play this, discard a card and destroy target bird.",
    "atk": 6,
    "hp": 6,
    "traits": [
      "shielded"
    ]
  },
  "the_bird_that_cried_pig": {
    "type": "unit",
    "side": "B",
    "name": "The bird that cried pig",
    "cost": 3,
    "rarity": "R",
    "emoji": "😭🐷",
    "text": "After your opponent passes, deal -1 Hp to the Castle.",
    "atk": 3,
    "hp": 3
  },
  "vengeful_crest": {
    "type": "sigil",
    "side": "B",
    "name": "Vengeful crest",
    "cost": 3,
    "rarity": "R",
    "emoji": "⚜️💢",
    "text": "After a bird gets destroyed, deal -2 Hp to the Castle.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "blu_and_jewel": {
    "type": "unit",
    "side": "B",
    "name": "Blu and Jewel",
    "cost": 4,
    "rarity": "R",
    "emoji": "🦜💎",
    "text": "When this attacks, this attacks twice.",
    "atk": 2,
    "hp": 5
  },
  "blues_bluestreak": {
    "type": "unit",
    "side": "B",
    "name": "Blues as Bluestreak",
    "cost": 4,
    "rarity": "R",
    "emoji": "💙🏎️",
    "text": "Play: deal -4 Hp to your left-most pig.",
    "atk": 2,
    "hp": 4
  },
  "duplication_station": {
    "type": "sigil",
    "side": "B",
    "name": "Duplication station",
    "cost": 4,
    "rarity": "R",
    "emoji": "🖨️✨",
    "text": "After a bird is played, destroy this and make a copy of it.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "enrage": {
    "type": "trick",
    "side": "B",
    "name": "Enrage",
    "cost": 4,
    "rarity": "R",
    "emoji": "💢🔥",
    "text": "Give target bird +1|+4 and Piercing."
  },
  "golden_chili": {
    "type": "trick",
    "side": "B",
    "name": "Golden Chili",
    "cost": 4,
    "rarity": "R",
    "emoji": "🌶️✨",
    "text": "Give target bird +1|+2, then it does a bonus attack."
  },
  "hatchling_silver": {
    "type": "unit",
    "side": "B",
    "name": "Hatchling Silver",
    "cost": 4,
    "rarity": "R",
    "emoji": "🐣🥈",
    "text": "Finale: make a 7|5 bird here.",
    "atk": 2,
    "hp": 3
  },
  "jo": {
    "type": "unit",
    "side": "B",
    "name": "Jo",
    "cost": 4,
    "rarity": "R",
    "emoji": "🪩",
    "text": "Play: discard a card. Give the Nest Hp equal to its cost.",
    "atk": 3,
    "hp": 4
  },
  "kit_fisto": {
    "type": "unit",
    "side": "B",
    "name": "Kit Fisto",
    "cost": 4,
    "rarity": "R",
    "emoji": "👊⚔️",
    "text": "This costs 1 egg less per each card you played this round.",
    "atk": 3,
    "hp": 3
  },
  "knight": {
    "type": "unit",
    "side": "B",
    "name": "Knight",
    "cost": 4,
    "rarity": "R",
    "emoji": "⚔️🛡️",
    "text": "When the Nest takes damage, this takes that damage instead.",
    "atk": 3,
    "hp": 4,
    "traits": [
      "guard",
      "shielded"
    ]
  },
  "mighty_eagles_dojo": {
    "type": "sigil",
    "side": "B",
    "name": "Mighty Eagle's dojo",
    "cost": 4,
    "rarity": "R",
    "emoji": "🥋🦅",
    "text": "After you play a bird, give it +2|+2.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "rainbird": {
    "type": "unit",
    "side": "B",
    "name": "Rainbird",
    "cost": 4,
    "rarity": "R",
    "emoji": "🌧️🐦",
    "text": "Rally: set the Hp of this to 4 Hp.",
    "atk": 4,
    "hp": 4
  },
  "space_bubbles": {
    "type": "unit",
    "side": "B",
    "name": "Space Bubbles",
    "cost": 4,
    "rarity": "R",
    "emoji": "🚀🟠",
    "text": "When this attacks, also attack the pig 1 lane to your right.",
    "atk": 3,
    "hp": 3
  },
  "toy_hogger_terence": {
    "type": "unit",
    "side": "B",
    "name": "Toy hogger Terence",
    "cost": 4,
    "rarity": "R",
    "emoji": "🧸🗿",
    "text": "Play: your opponent loses 1 snout this round only.",
    "atk": 3,
    "hp": 3
  },
  "charged_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Charged Chuck",
    "cost": 5,
    "rarity": "R",
    "emoji": "⚡⚡",
    "text": "Play: if you had 9 eggs or more this round, give this Piercing.",
    "atk": 5,
    "hp": 4,
    "traits": [
      "shielded"
    ]
  },
  "gary": {
    "type": "unit",
    "side": "B",
    "name": "Gary",
    "cost": 5,
    "rarity": "R",
    "emoji": "🥽🧪",
    "text": "Play: make 2 1|1 birds.",
    "atk": 4,
    "hp": 4
  },
  "mighty_eagle_alpha_trion": {
    "type": "unit",
    "side": "B",
    "name": "Mighty eagle as Alpha Trion",
    "cost": 5,
    "rarity": "R",
    "emoji": "🦅🤖",
    "text": "Play: give all pigs -2 Atk.",
    "atk": 4,
    "hp": 4
  },
  "piggy_mccool": {
    "type": "unit",
    "side": "B",
    "name": "Piggy McCool",
    "cost": 5,
    "rarity": "R",
    "emoji": "😎🐷",
    "text": "When this deals damage, draw a card.",
    "atk": 5,
    "hp": 5
  },
  "revive": {
    "type": "trick",
    "side": "B",
    "name": "Revive",
    "cost": 5,
    "rarity": "R",
    "emoji": "❤️‍🩹✨",
    "text": "Summon any bird from your discard pile. Draw a card."
  },
  "smash_hard": {
    "type": "trick",
    "side": "B",
    "name": "Smash hard",
    "cost": 5,
    "rarity": "R",
    "emoji": "🔨💥",
    "text": "Destroy target pig and stun its adjacent pigs."
  },
  "space_bomb": {
    "type": "unit",
    "side": "B",
    "name": "Space Bomb",
    "cost": 5,
    "rarity": "R",
    "emoji": "🚀💣",
    "text": "When this attacks, also attack the pig 1 lane to your left.",
    "atk": 3,
    "hp": 7
  },
  "lake_of_wisdom": {
    "type": "trick",
    "side": "B",
    "name": "Lake of wisdom",
    "cost": 6,
    "rarity": "R",
    "emoji": "💧🦉",
    "text": "This costs 1 egg less per each other card in your hand. Draw cards until you have 5 cards."
  },
  "preistess": {
    "type": "unit",
    "side": "B",
    "name": "Priestess",
    "cost": 6,
    "rarity": "R",
    "emoji": "🙏✨",
    "text": "When this deals damage, give the Nest that much Hp (Max 20 Hp).",
    "atk": 4,
    "hp": 6
  },
  "quail_gon_jinn": {
    "type": "unit",
    "side": "B",
    "name": "Quail-Gon Jinn",
    "cost": 6,
    "rarity": "R",
    "emoji": "🧔⚔️",
    "text": "Finale: deal -4 Hp to the Castle.",
    "atk": 6,
    "hp": 5
  },
  "space_blues": {
    "type": "unit",
    "side": "B",
    "name": "Space Blues",
    "cost": 6,
    "rarity": "R",
    "emoji": "🚀🔵",
    "text": "When this attacks, deal -3 Hp to any adjacent pigs.",
    "atk": 3,
    "hp": 5,
    "traits": [
      "piercing"
    ]
  },
  "space_egg": {
    "type": "trick",
    "side": "B",
    "name": "Space Egg",
    "cost": 6,
    "rarity": "R",
    "emoji": "🪐🥚",
    "text": "Stun target pig and deal -4 Hp to all pigs."
  },
  "avian_academy": {
    "type": "trick",
    "side": "B",
    "name": "Avian Academy",
    "cost": 7,
    "rarity": "R",
    "emoji": "🏫🐦",
    "text": "Choose 4 times— deal -3 Hp to target pig, give target bird +1|+2, give the Nest +4 Hp, or draw a card."
  },
  "speed_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Speed Chuck",
    "cost": 7,
    "rarity": "R",
    "emoji": "💨⚡",
    "text": "",
    "atk": 6,
    "hp": 6,
    "traits": [
      "piercing"
    ]
  },
  "chewbirdca": {
    "type": "unit",
    "side": "B",
    "name": "Chewbirdca",
    "cost": 8,
    "rarity": "R",
    "emoji": "🐻🏹",
    "text": "Play: gain +8 eggs this round only.",
    "atk": 4,
    "hp": 4
  },
  "energonicons": {
    "type": "trick",
    "side": "B",
    "name": "Energonicons",
    "cost": 1,
    "rarity": "L",
    "emoji": "⚡🤖",
    "text": "Deal -2 Hp to target pig, give target bird +1|+1, or give the Nest +3 Hp."
  },
  "destruct_o_meter": {
    "type": "sigil",
    "side": "B",
    "name": "Destruct-o-meter",
    "cost": 1,
    "rarity": "L",
    "emoji": "⏲️",
    "text": "Quest: deal a total of 8 damage. Reward: draw 2 cards.",
    "sigilType": "quest",
    "countdown": "∞"
  },
  "mighty_falcon": {
    "type": "trick",
    "side": "B",
    "name": "Mighty Falcon",
    "cost": 1,
    "rarity": "L",
    "emoji": "🦅💨",
    "text": "Recall target bird, then make a 4|3 bird here."
  },
  "blu": {
    "type": "unit",
    "side": "B",
    "name": "Blu",
    "cost": 2,
    "rarity": "L",
    "emoji": "🦜",
    "text": "After you play a bird, deal -1 Hp to the Castle.",
    "atk": 2,
    "hp": 3
  },
  "chuck_bumblebee": {
    "type": "unit",
    "side": "B",
    "name": "Chuck as Bumblebee",
    "cost": 2,
    "rarity": "L",
    "emoji": "🐝🤖",
    "text": "Play: this does a bonus attack.",
    "atk": 2,
    "hp": 2
  },
  "dramatic_entrance": {
    "type": "trick",
    "side": "B",
    "name": "Dramatic entrance",
    "cost": 2,
    "rarity": "L",
    "emoji": "🎬💥",
    "text": "Choose target lane. Make a 1|1 bird and deal -2 Hp to any pigs there."
  },
  "egg_of_wonders": {
    "type": "sigil",
    "side": "B",
    "name": "Egg of wonders",
    "cost": 2,
    "rarity": "L",
    "emoji": "🥚🌟",
    "text": "Quest: spend 4 or more eggs on Tricks. Reward: make a 4|5 bird.",
    "sigilType": "quest",
    "countdown": "∞"
  },
  "king_sling": {
    "type": "trick",
    "side": "B",
    "name": "King sling",
    "cost": 2,
    "rarity": "L",
    "emoji": "👑🏹",
    "text": "Set target bird's Atk to 4 Atk. It can't take damage this round."
  },
  "matilda_nautica": {
    "type": "unit",
    "side": "B",
    "name": "Matilda as Nautica",
    "cost": 2,
    "rarity": "L",
    "emoji": "🤿🤖",
    "text": "Play: give this +1 Atk this round.",
    "atk": 1,
    "hp": 2,
    "traits": [
      "piercing",
      "shielded"
    ]
  },
  "space_red": {
    "type": "unit",
    "side": "B",
    "name": "Space Red",
    "cost": 2,
    "rarity": "L",
    "emoji": "🚀🔴",
    "text": "Rally: give this +1|+1.",
    "atk": 3,
    "hp": 2
  },
  "terence_as_heatwave": {
    "type": "unit",
    "side": "B",
    "name": "Terence as Heatwave",
    "cost": 2,
    "rarity": "L",
    "emoji": "🚒🤖",
    "text": "After this destroys a pig and survives, this does a bonus attack.",
    "atk": 2,
    "hp": 3
  },
  "betrayal": {
    "type": "trick",
    "side": "B",
    "name": "Betrayal",
    "cost": 3,
    "rarity": "L",
    "emoji": "🗡️💔",
    "text": "Give target bird +5|+5 and \"this can't attack multiple targets\". Deal -3 Hp to the Nest."
  },
  "chain_reaction": {
    "type": "trick",
    "side": "B",
    "name": "Chain reaction!",
    "cost": 3,
    "rarity": "L",
    "emoji": "⛓️💥",
    "text": "This costs 1 egg less per each card you played this round. Deal -3 Hp to any target."
  },
  "fire_orb": {
    "type": "trick",
    "side": "B",
    "name": "Fire orb",
    "cost": 3,
    "rarity": "L",
    "emoji": "🔥🔮",
    "text": "Deal -3 Hp to any target, plus 1 per each \"Fire orb\" played this game. Shuffle this into your deck."
  },
  "hockey_matilda": {
    "type": "unit",
    "side": "B",
    "name": "Hockey Matilda",
    "cost": 3,
    "rarity": "L",
    "emoji": "🏒",
    "text": "After you play a card from your hand, draw a card.",
    "atk": 3,
    "hp": 2
  },
  "jay_jake_and_jim": {
    "type": "unit",
    "side": "B",
    "name": "Jay, Jake, & Jim",
    "cost": 3,
    "rarity": "L",
    "emoji": "🔵🔵🔵",
    "text": "When this attacks, also attack any adjacent pigs.",
    "atk": 2,
    "hp": 4
  },
  "paladin": {
    "type": "unit",
    "side": "B",
    "name": "Paladin",
    "cost": 3,
    "rarity": "L",
    "emoji": "⚜️🛡️",
    "text": "Play: after you play your next card from your hand, give the Nest Hp equal to its cost.",
    "atk": 3,
    "hp": 4
  },
  "ruby": {
    "type": "unit",
    "side": "B",
    "name": "Ruby",
    "cost": 3,
    "rarity": "L",
    "emoji": "♦️",
    "text": "Bird cards that cost 1 egg cost 0 eggs instead.",
    "atk": 3,
    "hp": 3
  },
  "sharp_beaks": {
    "type": "sigil",
    "side": "B",
    "name": "Sharp beaks",
    "cost": 3,
    "rarity": "L",
    "emoji": "🗡️🪶",
    "text": "Birds have Piercing.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "sugar_rushed_bubbles": {
    "type": "unit",
    "side": "B",
    "name": "Sugar-rushed Bubbles",
    "cost": 3,
    "rarity": "L",
    "emoji": "🍭🟠",
    "text": "Finale: deal -2 Hp to any target, twice.",
    "atk": 1,
    "hp": 3
  },
  "the_eggspark": {
    "type": "trick",
    "side": "B",
    "name": "The Eggspark",
    "cost": 3,
    "rarity": "L",
    "emoji": "🥚⚡",
    "text": "Gain +5 eggs this round only. Lose 2 eggs next round only."
  },
  "altruistic_matilda": {
    "type": "unit",
    "side": "B",
    "name": "Altruistic Matilda",
    "cost": 4,
    "rarity": "L",
    "emoji": "😇🛡️",
    "text": "All other birds and the Nest have Shielded.",
    "atk": 3,
    "hp": 4,
    "traits": [
      "shielded"
    ]
  },
  "bubbles_jazz": {
    "type": "unit",
    "side": "B",
    "name": "Bubbles as Jazz",
    "cost": 4,
    "rarity": "L",
    "emoji": "🎷🤖",
    "text": "All damage taken by this is reduced by 2.",
    "atk": 4,
    "hp": 3
  },
  "charged_bomb": {
    "type": "unit",
    "side": "B",
    "name": "Charged Bomb",
    "cost": 4,
    "rarity": "L",
    "emoji": "⚡💣",
    "text": "After this takes damage and survives, give this +2|+2.",
    "atk": 4,
    "hp": 4
  },
  "dogzilla": {
    "type": "unit",
    "side": "B",
    "name": "Dogzilla",
    "cost": 4,
    "rarity": "L",
    "emoji": "🐶🦖",
    "text": "Play: stun target pig. Rally: stun it again.",
    "atk": 2,
    "hp": 5
  },
  "gaia": {
    "type": "unit",
    "side": "B",
    "name": "Gaia",
    "cost": 4,
    "rarity": "L",
    "emoji": "🌍",
    "text": "Play: look at the top 4 cards of your deck, put 1 in your hand, then shuffle your deck.",
    "atk": 4,
    "hp": 3
  },
  "golden_egg": {
    "type": "trick",
    "side": "B",
    "name": "Golden egg",
    "cost": 4,
    "rarity": "L",
    "emoji": "🥇🥚",
    "text": "Restore all eggs spent this round (including this card)."
  },
  "magician_blues": {
    "type": "unit",
    "side": "B",
    "name": "Magician Blues",
    "cost": 4,
    "rarity": "L",
    "emoji": "🎩🔵",
    "text": "You always go second each round.",
    "atk": 4,
    "hp": 5
  },
  "melody": {
    "type": "unit",
    "side": "B",
    "name": "Melody",
    "cost": 4,
    "rarity": "L",
    "emoji": "🎵",
    "text": "Play: destroy target pig. Finale: put it back for your opponent.",
    "atk": 3,
    "hp": 4
  },
  "stella_arcee": {
    "type": "unit",
    "side": "B",
    "name": "Stella as Arcee",
    "cost": 4,
    "rarity": "L",
    "emoji": "🏍️🤖",
    "text": "Play: raise the Atk|Hp of all other birds to 3|3.",
    "atk": 4,
    "hp": 4
  },
  "master_yoda": {
    "type": "unit",
    "side": "B",
    "name": "Master Yoda",
    "cost": 5,
    "rarity": "L",
    "emoji": "🟢⚔️",
    "text": "When this takes damage, it does a bonus attack.",
    "atk": 3,
    "hp": 5
  },
  "off_duty_red": {
    "type": "unit",
    "side": "B",
    "name": "Off duty Red",
    "cost": 5,
    "rarity": "L",
    "emoji": "🛋️🔴",
    "text": "Play: give this +1 Atk per each bird in your discard pile.",
    "atk": 3,
    "hp": 5
  },
  "teleporting_terence": {
    "type": "unit",
    "side": "B",
    "name": "Teleporting Terence",
    "cost": 5,
    "rarity": "L",
    "emoji": "🌀🗿",
    "text": "After this attacks, move it.",
    "atk": 2,
    "hp": 6
  },
  "the_cellar_of_dynamite": {
    "type": "sigil",
    "side": "B",
    "name": "The Cellar of Dynamite",
    "cost": 5,
    "rarity": "L",
    "emoji": "🏚️🧨",
    "text": "Quest: spend 1, 2, 3, 4, 5, 6, 7, 8, and 9 eggs on separate cards. Reward: you win the game.",
    "sigilType": "quest",
    "countdown": "∞"
  },
  "thunder_chuck": {
    "type": "unit",
    "side": "B",
    "name": "Thunder Chuck",
    "cost": 5,
    "rarity": "L",
    "emoji": "⛈️⚡",
    "text": "After a pig gets destroyed, give this +2 Atk.",
    "atk": 5,
    "hp": 6
  },
  "captn": {
    "type": "unit",
    "side": "B",
    "name": "Capt'n",
    "cost": 6,
    "rarity": "L",
    "emoji": "🏴‍☠️💣",
    "text": "After another non-token bird gets destroyed, make a 1|1 copy of it there.",
    "atk": 4,
    "hp": 6
  },
  "mighty_dragon": {
    "type": "unit",
    "side": "B",
    "name": "Mighty dragon",
    "cost": 6,
    "rarity": "L",
    "emoji": "🐉",
    "text": "Play: deal damage to the Castle equal to half its Hp, rounded up.",
    "atk": 4,
    "hp": 5
  },
  "space_wingman": {
    "type": "unit",
    "side": "B",
    "name": "Space Wingman",
    "cost": 6,
    "rarity": "L",
    "emoji": "🚀🪽",
    "text": "Rally: destroy any adjacent pigs.",
    "atk": 5,
    "hp": 6
  },
  "gordon": {
    "type": "unit",
    "side": "B",
    "name": "Gordon",
    "cost": 7,
    "rarity": "L",
    "emoji": "🍽️💪",
    "text": "Play: destroy target pig and gain its Atk|Hp.",
    "atk": 2,
    "hp": 2
  },
  "red_the_hero": {
    "type": "unit",
    "side": "B",
    "name": "Red, the hero",
    "cost": 7,
    "rarity": "L",
    "emoji": "🦸🔴",
    "text": "This costs 1 egg less per each bird and pig on the board.",
    "atk": 5,
    "hp": 5
  },
  "tatooine": {
    "type": "sigil",
    "side": "B",
    "name": "Tatooine",
    "cost": 7,
    "rarity": "L",
    "emoji": "🏜️☀️",
    "text": "Your first bird each round costs 0 eggs.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "statue_of_mighty_eagle": {
    "type": "trick",
    "side": "B",
    "name": "Statue of Mighty Eagle",
    "cost": 8,
    "rarity": "L",
    "emoji": "🗽🦅",
    "text": "Give the Nest +6 Hp. Make a 6|6 bird. Draw a card."
  },
  "mighty_eagle": {
    "type": "trick",
    "side": "B",
    "name": "Mighty eagle",
    "cost": 9,
    "rarity": "L",
    "emoji": "🦅",
    "text": "Deal -9 Hp to any target."
  },
  "bubble": {
    "type": "trick",
    "side": "P",
    "name": "Bubble",
    "cost": 0,
    "rarity": "C",
    "emoji": "🫧",
    "text": "Move target pig."
  },
  "magnet": {
    "type": "trick",
    "side": "P",
    "name": "Magnet",
    "cost": 0,
    "rarity": "C",
    "emoji": "🧲",
    "text": "Playing this does not end your turn. Gain +1 snouts this round only."
  },
  "piglet": {
    "type": "unit",
    "side": "P",
    "name": "Piglet",
    "cost": 0,
    "rarity": "C",
    "emoji": "🐽",
    "text": "",
    "atk": 1,
    "hp": 1
  },
  "alien_pig": {
    "type": "unit",
    "side": "P",
    "name": "Alien pig",
    "cost": 1,
    "rarity": "C",
    "emoji": "👽",
    "text": "Play: discard the top 3 cards of each player's deck.",
    "atk": 2,
    "hp": 1
  },
  "apprentice": {
    "type": "unit",
    "side": "P",
    "name": "Apprentice",
    "cost": 1,
    "rarity": "C",
    "emoji": "🎓",
    "text": "Play: give the Castle Shielded this round.",
    "atk": 2,
    "hp": 1
  },
  "baby_pig": {
    "type": "unit",
    "side": "P",
    "name": "Baby pig",
    "cost": 1,
    "rarity": "C",
    "emoji": "🍼",
    "text": "",
    "atk": 1,
    "hp": 3
  },
  "balanced_pigs": {
    "type": "trick",
    "side": "P",
    "name": "Balanced pigs",
    "cost": 1,
    "rarity": "C",
    "emoji": "⚖️",
    "text": "Give all pigs +1 Atk or +1 Hp."
  },
  "bird_catcher": {
    "type": "unit",
    "side": "P",
    "name": "Bird catcher",
    "cost": 1,
    "rarity": "C",
    "emoji": "🥅",
    "text": "After a bird is played in this lane, give this +1|+1.",
    "atk": 2,
    "hp": 1
  },
  "bird_trap": {
    "type": "trick",
    "side": "P",
    "name": "Bird trap",
    "cost": 1,
    "rarity": "C",
    "emoji": "🪤",
    "text": "Stun target bird with 4 Atk or less."
  },
  "disguise": {
    "type": "trick",
    "side": "P",
    "name": "Disguise",
    "cost": 1,
    "rarity": "C",
    "emoji": "🥸",
    "text": "Move target bird. Give it -2 Atk this round."
  },
  "dynamite": {
    "type": "trick",
    "side": "P",
    "name": "Dynamite",
    "cost": 1,
    "rarity": "C",
    "emoji": "🧨",
    "text": "Deal -2 Hp to any target."
  },
  "eagle_dectector": {
    "type": "sigil",
    "side": "P",
    "name": "Eagle detector",
    "cost": 1,
    "rarity": "C",
    "emoji": "🦅📡",
    "text": "After a bird is played, deal -1 Hp to it.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "egg_pigs": {
    "type": "unit",
    "side": "P",
    "name": "Egg pigs",
    "cost": 1,
    "rarity": "C",
    "emoji": "🥚🐷",
    "text": "If there are no pigs, this costs 0 snouts.",
    "atk": 2,
    "hp": 1
  },
  "lumber_pig": {
    "type": "unit",
    "side": "P",
    "name": "Lumber pig",
    "cost": 1,
    "rarity": "C",
    "emoji": "🪓",
    "text": "",
    "atk": 1,
    "hp": 2,
    "traits": [
      "shielded"
    ]
  },
  "minion_pig": {
    "type": "unit",
    "side": "P",
    "name": "Minion pig",
    "cost": 1,
    "rarity": "C",
    "emoji": "🟢🐷",
    "text": "Play: put a card face-down under this. Finale: put it back into your hand.",
    "atk": 3,
    "hp": 1
  },
  "muscle_pig": {
    "type": "unit",
    "side": "P",
    "name": "Muscle pig",
    "cost": 1,
    "rarity": "C",
    "emoji": "💪",
    "text": "This has +2 Atk while no birds are in this lane.",
    "atk": 1,
    "hp": 2
  },
  "ironclad": {
    "type": "trick",
    "side": "P",
    "name": "Ironclad",
    "cost": 1,
    "rarity": "C",
    "emoji": "⚙️🛡️",
    "text": "Give target pig +1 Hp, Guard, and Shielded."
  },
  "pigtrooper": {
    "type": "unit",
    "side": "P",
    "name": "Pigtrooper",
    "cost": 1,
    "rarity": "C",
    "emoji": "🪖",
    "text": "Play: if this is in your left-most lane, give this +1|+1.",
    "atk": 2,
    "hp": 1
  },
  "porko": {
    "type": "unit",
    "side": "P",
    "name": "Porko",
    "cost": 1,
    "rarity": "C",
    "emoji": "➡️⚔️",
    "text": "Play: combat this round goes from your left to right.",
    "atk": 2,
    "hp": 1
  },
  "retractable_net": {
    "type": "trick",
    "side": "P",
    "name": "Retractable Net",
    "cost": 1,
    "rarity": "C",
    "emoji": "🥅🪝",
    "text": "Your opponent loses 2 eggs next round only."
  },
  "shark_pigs": {
    "type": "unit",
    "side": "P",
    "name": "Shark pigs",
    "cost": 1,
    "rarity": "C",
    "emoji": "🦈",
    "text": "When this attacks the Nest, make a 1|1 pig.",
    "atk": 1,
    "hp": 1
  },
  "small_pig": {
    "type": "unit",
    "side": "P",
    "name": "Small pig",
    "cost": 1,
    "rarity": "C",
    "emoji": "🤏🐷",
    "text": "",
    "atk": 2,
    "hp": 2
  },
  "small_pig_thundercracker": {
    "type": "unit",
    "side": "P",
    "name": "Small pig as Thundercracker",
    "cost": 1,
    "rarity": "C",
    "emoji": "⛈️✈️",
    "text": "Rally: give this +1 Atk.",
    "atk": 1,
    "hp": 2
  },
  "snowtrooper": {
    "type": "unit",
    "side": "P",
    "name": "Snowtrooper",
    "cost": 1,
    "rarity": "C",
    "emoji": "❄️🪖",
    "text": "Play: if this is in your right-most lane, give this +1|+1.",
    "atk": 2,
    "hp": 1
  },
  "space_pig": {
    "type": "unit",
    "side": "P",
    "name": "Space pig",
    "cost": 1,
    "rarity": "C",
    "emoji": "🪐",
    "text": "",
    "atk": 1,
    "hp": 2,
    "traits": [
      "piercing"
    ]
  },
  "stick_pig": {
    "type": "unit",
    "side": "P",
    "name": "Stick pig",
    "cost": 1,
    "rarity": "C",
    "emoji": "🪵",
    "text": "Play: give this +2 Atk this round.",
    "atk": 1,
    "hp": 2
  },
  "tentacle": {
    "type": "unit",
    "side": "P",
    "name": "Tentacle",
    "cost": 1,
    "rarity": "C",
    "emoji": "🐙",
    "text": "When this takes damage, deal -2 Hp to the Castle.",
    "atk": 3,
    "hp": 2
  },
  "tnt_rocket": {
    "type": "trick",
    "side": "P",
    "name": "TNT rocket",
    "cost": 1,
    "rarity": "C",
    "emoji": "🧨🚀",
    "text": "Deal -3 Hp to target bird and the Castle."
  },
  "trash_collector_pig": {
    "type": "unit",
    "side": "P",
    "name": "Trash collector pig",
    "cost": 1,
    "rarity": "C",
    "emoji": "🗑️",
    "text": "Play: draw a card and reveal it to your opponent.",
    "atk": 1,
    "hp": 2
  },
  "angry_pig": {
    "type": "unit",
    "side": "P",
    "name": "Angry pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "😠",
    "text": "Finale: deal -2 Hp to the Nest.",
    "atk": 2,
    "hp": 1
  },
  "band_pigs": {
    "type": "unit",
    "side": "P",
    "name": "Band pigs",
    "cost": 2,
    "rarity": "C",
    "emoji": "🎺🥁",
    "text": "Play: your next Trick this round deals 2 more damage (per target).",
    "atk": 1,
    "hp": 2
  },
  "battle_droid": {
    "type": "unit",
    "side": "P",
    "name": "Battle droid",
    "cost": 2,
    "rarity": "C",
    "emoji": "🤖",
    "text": "Play: if you play another pig this round, give it +2 Atk.",
    "atk": 2,
    "hp": 2
  },
  "boss_blimp": {
    "type": "trick",
    "side": "P",
    "name": "Boss blimp",
    "cost": 2,
    "rarity": "C",
    "emoji": "🎈",
    "text": "Move target pig. Give it +1|+2."
  },
  "bunny_pig": {
    "type": "unit",
    "side": "P",
    "name": "Bunny pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "🐰",
    "text": "Finale: put this at the bottom of your deck.",
    "atk": 3,
    "hp": 1
  },
  "burping_pig": {
    "type": "unit",
    "side": "P",
    "name": "Burping pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "💨😮",
    "text": "Play: the next bird Trick played costs 1 egg more this round.",
    "atk": 2,
    "hp": 2
  },
  "butler_pig": {
    "type": "unit",
    "side": "P",
    "name": "Butler pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "🛎️",
    "text": "Play: if there is a pig with 5 Atk or more, give this +2|+2.",
    "atk": 2,
    "hp": 2
  },
  "calvin_swine": {
    "type": "trick",
    "side": "P",
    "name": "Calvin Swine",
    "cost": 2,
    "rarity": "C",
    "emoji": "👔🕶️",
    "text": "Give target pig +3|+1."
  },
  "chef_pig": {
    "type": "unit",
    "side": "P",
    "name": "Chef pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "👨‍🍳",
    "text": "Pig Tricks cost 1 snout less, but not less than 1 snout.",
    "atk": 2,
    "hp": 2
  },
  "city_walls": {
    "type": "unit",
    "side": "P",
    "name": "City walls",
    "cost": 2,
    "rarity": "C",
    "emoji": "🧱",
    "text": "",
    "hp": 5,
    "traits": [
      "guard"
    ]
  },
  "crash_landing": {
    "type": "trick",
    "side": "P",
    "name": "Crash Landing",
    "cost": 2,
    "rarity": "C",
    "emoji": "🛬💥",
    "text": "In order to play this, discard a card. Deal -5 Hp to target bird."
  },
  "energy_drain": {
    "type": "trick",
    "side": "P",
    "name": "Energy drain",
    "cost": 2,
    "rarity": "C",
    "emoji": "🪫",
    "text": "Discard your hand, then draw that many cards plus 1."
  },
  "energy_surge": {
    "type": "sigil",
    "side": "P",
    "name": "Energy surge",
    "cost": 2,
    "rarity": "C",
    "emoji": "🔋⚡",
    "text": "Play: draw 3 cards. Finale: discard your hand.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "farting_pig": {
    "type": "unit",
    "side": "P",
    "name": "Farting pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "💨",
    "text": "Play and Rally: give another target pig +1 Hp.",
    "atk": 1,
    "hp": 3
  },
  "flash_bomb": {
    "type": "trick",
    "side": "P",
    "name": "Flash bomb",
    "cost": 2,
    "rarity": "C",
    "emoji": "📸💣",
    "text": "Give target pig +2 Hp. It can't take damage this round."
  },
  "gale": {
    "type": "unit",
    "side": "P",
    "name": "Gale",
    "cost": 2,
    "rarity": "C",
    "emoji": "🌪️",
    "text": "Play: give this +2 Atk per each other pig.",
    "atk": 1,
    "hp": 2
  },
  "handsome_pig": {
    "type": "unit",
    "side": "P",
    "name": "Handsome pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "😎",
    "text": "Play: give the Castle +2 Hp.",
    "atk": 2,
    "hp": 2
  },
  "herd_mentality": {
    "type": "sigil",
    "side": "P",
    "name": "Herd mentality",
    "cost": 2,
    "rarity": "C",
    "emoji": "🐑🐑",
    "text": "Pigs have +1 Atk.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "imperial_probe_droid": {
    "type": "unit",
    "side": "P",
    "name": "Imperial Probe Droid",
    "cost": 2,
    "rarity": "C",
    "emoji": "🛰️",
    "text": "Play: look at the top card of your opponent's deck. You may discard it.",
    "atk": 2,
    "hp": 2
  },
  "jeweler_pig": {
    "type": "unit",
    "side": "P",
    "name": "Jeweler pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "💎",
    "text": "Play: if this is not the first card you played this round, give this +2 Hp.",
    "atk": 3,
    "hp": 1
  },
  "knight_pig": {
    "type": "unit",
    "side": "P",
    "name": "Knight pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "🛡️🗡️",
    "text": "Play: give this +1 Atk and Shielded this round.",
    "atk": 2,
    "hp": 2
  },
  "leprechaun_pig": {
    "type": "unit",
    "side": "P",
    "name": "Leprechaun pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "🍀",
    "text": "Finale: draw a card.",
    "atk": 2,
    "hp": 1
  },
  "matey": {
    "type": "unit",
    "side": "P",
    "name": "Matey",
    "cost": 2,
    "rarity": "C",
    "emoji": "🏴‍☠️",
    "text": "Play: give target bird \"Rally: deal -1 Hp to this\".",
    "atk": 2,
    "hp": 2
  },
  "minion_leader": {
    "type": "unit",
    "side": "P",
    "name": "Minion leader",
    "cost": 2,
    "rarity": "C",
    "emoji": "📣",
    "text": "Play: discard a card. Finale: draw 2 cards.",
    "atk": 2,
    "hp": 2
  },
  "missile_strike": {
    "type": "trick",
    "side": "P",
    "name": "Missile strike",
    "cost": 2,
    "rarity": "C",
    "emoji": "🚀💥",
    "text": "Deal -1 Hp to any target. Repeat per each other card you played this round."
  },
  "naval_mine": {
    "type": "sigil",
    "side": "P",
    "name": "Naval mine",
    "cost": 2,
    "rarity": "C",
    "emoji": "⚓💣",
    "text": "After a bird is played, deal -4 Hp to it and destroy this.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "old_helmet_pig": {
    "type": "unit",
    "side": "P",
    "name": "Old helmet pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "🪖",
    "text": "If there are 2 or more pigs, this costs 0 snouts.",
    "atk": 2,
    "hp": 2
  },
  "pig": {
    "type": "unit",
    "side": "P",
    "name": "Pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "🐷",
    "text": "",
    "atk": 3,
    "hp": 2
  },
  "piggy_bank": {
    "type": "sigil",
    "side": "P",
    "name": "Piggy bank",
    "cost": 2,
    "rarity": "C",
    "emoji": "🏦",
    "text": "Finale: gain +2 snouts next round only.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "pig_starscream": {
    "type": "unit",
    "side": "P",
    "name": "Pig as Starscream",
    "cost": 2,
    "rarity": "C",
    "emoji": "⭐✈️",
    "text": "Play: the next bird played costs 1 egg more this round.",
    "atk": 2,
    "hp": 1
  },
  "plunger_bow": {
    "type": "trick",
    "side": "P",
    "name": "Plunger bow",
    "cost": 2,
    "rarity": "C",
    "emoji": "🪠🏹",
    "text": "Give target pig Piercing and Shielded this round."
  },
  "poached_eggs": {
    "type": "trick",
    "side": "P",
    "name": "Poached eggs",
    "cost": 2,
    "rarity": "C",
    "emoji": "🍳",
    "text": "Give target pig +3 Hp. Next round, give it +2 Hp."
  },
  "poltergeist": {
    "type": "unit",
    "side": "P",
    "name": "Poltergeist",
    "cost": 2,
    "rarity": "C",
    "emoji": "👻",
    "text": "Play: deal -1 Hp to target bird and give it -1 Atk.",
    "atk": 2,
    "hp": 1
  },
  "prisoner_pig": {
    "type": "unit",
    "side": "P",
    "name": "Prisoner pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "⛓️",
    "text": "This is stunned until you draw 3 cards.",
    "atk": 4,
    "hp": 5
  },
  "reckless_pig": {
    "type": "unit",
    "side": "P",
    "name": "Reckless pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "⚠️",
    "text": "Play: deal -3 Hp to the Castle.",
    "atk": 5,
    "hp": 3
  },
  "rogue": {
    "type": "unit",
    "side": "P",
    "name": "Rogue",
    "cost": 2,
    "rarity": "C",
    "emoji": "🗡️",
    "text": "",
    "atk": 2,
    "hp": 3
  },
  "ross": {
    "type": "unit",
    "side": "P",
    "name": "Ross",
    "cost": 2,
    "rarity": "C",
    "emoji": "🛞🐷",
    "text": "",
    "atk": 3,
    "hp": 1,
    "traits": [
      "guard"
    ]
  },
  "royal_bomb": {
    "type": "sigil",
    "side": "P",
    "name": "Royal bomb",
    "cost": 2,
    "rarity": "C",
    "emoji": "👑💣",
    "text": "Finale: deal -2 Hp to all enemies.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "sabotage": {
    "type": "trick",
    "side": "P",
    "name": "Sabotage",
    "cost": 2,
    "rarity": "C",
    "emoji": "🔧💥",
    "text": "Draw a card. Force your opponent to discard a card."
  },
  "scarecrow_pig": {
    "type": "unit",
    "side": "P",
    "name": "Scarecrow pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "🌾",
    "text": "Play: swap the Atk and Hp of another target bird or pig.",
    "atk": 2,
    "hp": 2
  },
  "servant_pig": {
    "type": "unit",
    "side": "P",
    "name": "Servant pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "🧹",
    "text": "Play: give +1 Hp to any target.",
    "atk": 2,
    "hp": 2
  },
  "summon": {
    "type": "trick",
    "side": "P",
    "name": "Reinforcements",
    "cost": 2,
    "rarity": "C",
    "emoji": "🔮",
    "text": "Make a 2|2 pig."
  },
  "taco": {
    "type": "trick",
    "side": "P",
    "name": "Taco",
    "cost": 2,
    "rarity": "C",
    "emoji": "🌮",
    "text": "Give target pig +1|+2, then if it has 5 Atk or more, draw a card."
  },
  "tie_fighter_pilot": {
    "type": "unit",
    "side": "P",
    "name": "TIE Fighter pilot",
    "cost": 2,
    "rarity": "C",
    "emoji": "👨‍✈️",
    "text": "When this attacks the Nest, draw a card.",
    "atk": 1,
    "hp": 2,
    "traits": [
      "repel"
    ]
  },
  "toucan_pig": {
    "type": "unit",
    "side": "P",
    "name": "Toucan pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "🦜🐷",
    "text": "Rally: give this Piercing.",
    "atk": 2,
    "hp": 1,
    "traits": [
      "shielded"
    ]
  },
  "tiny_snow_pig": {
    "type": "unit",
    "side": "P",
    "name": "Tiny snow pig",
    "cost": 2,
    "rarity": "C",
    "emoji": "⛄",
    "text": "",
    "atk": 4,
    "hp": 1
  },
  "test_site": {
    "type": "sigil",
    "side": "P",
    "name": "Test site",
    "cost": 2,
    "rarity": "C",
    "emoji": "🚧",
    "text": "After a pig is played, destroy this and give it +1|+3.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "umbrella_ziplines": {
    "type": "trick",
    "side": "P",
    "name": "Umbrella Ziplines",
    "cost": 2,
    "rarity": "C",
    "emoji": "☂️💨",
    "text": "Swap 2 target pigs' places and give them +1|+1."
  },
  "astro_pig": {
    "type": "unit",
    "side": "P",
    "name": "Astro pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "👨‍🚀",
    "text": "Finale: destroy target bird with 2 Atk or less.",
    "atk": 2,
    "hp": 3
  },
  "at_st": {
    "type": "unit",
    "side": "P",
    "name": "AT-ST",
    "cost": 3,
    "rarity": "C",
    "emoji": "🦿🤖",
    "text": "Play: look at the top 3 cards of your deck.",
    "atk": 3,
    "hp": 3
  },
  "balloon_pig": {
    "type": "unit",
    "side": "P",
    "name": "Balloon pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🎈",
    "text": "Rally: move this.",
    "atk": 3,
    "hp": 4
  },
  "beamer_pig": {
    "type": "unit",
    "side": "P",
    "name": "Beamer pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🔦",
    "text": "",
    "atk": 2,
    "hp": 4,
    "traits": [
      "guard"
    ]
  },
  "cabbage": {
    "type": "trick",
    "side": "P",
    "name": "Cabbage",
    "cost": 3,
    "rarity": "C",
    "emoji": "🥬",
    "text": "Give target pig +2|+4."
  },
  "cabbage_pig": {
    "type": "unit",
    "side": "P",
    "name": "Cabbage pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🥬🐷",
    "text": "Finale: give another target pig +1|+3.",
    "atk": 3,
    "hp": 1
  },
  "controller_space_pig": {
    "type": "unit",
    "side": "P",
    "name": "Controller space pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🎮🚀",
    "text": "Play: move target pig and give it +1 Atk.",
    "atk": 3,
    "hp": 3
  },
  "crystal_pig": {
    "type": "unit",
    "side": "P",
    "name": "Crystal pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "💠",
    "text": "Play: set the Atk of target bird in this lane to 1 Atk.",
    "atk": 3,
    "hp": 2
  },
  "dancing_pigs": {
    "type": "unit",
    "side": "P",
    "name": "Dancing pigs",
    "cost": 3,
    "rarity": "C",
    "emoji": "💃🕺",
    "text": "Play: set the Atk|Hp of this equal to another target pig.",
    "atk": 3,
    "hp": 3
  },
  "desert_pig": {
    "type": "unit",
    "side": "P",
    "name": "Desert pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🌵",
    "text": "Play: give target bird -2 Atk.",
    "atk": 3,
    "hp": 2
  },
  "farmer_pig": {
    "type": "unit",
    "side": "P",
    "name": "Farmer pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "👨‍🌾",
    "text": "Play: give another target pig +2|+1.",
    "atk": 2,
    "hp": 2
  },
  "feed_the_king": {
    "type": "trick",
    "side": "P",
    "name": "Feed the king",
    "cost": 3,
    "rarity": "C",
    "emoji": "👑🍖",
    "text": "Give the Castle +1 Hp per each other Trick in your discard pile. Draw a card."
  },
  "forest_pigmies": {
    "type": "unit",
    "side": "P",
    "name": "Forest Pigmies",
    "cost": 3,
    "rarity": "C",
    "emoji": "🌲🏹",
    "text": "This can't damage the Nest. When this attacks, also attack any adjacent birds.",
    "atk": 3,
    "hp": 3
  },
  "glass_wood_and_tnt": {
    "type": "trick",
    "side": "P",
    "name": "Glass, Wood, & TNT",
    "cost": 3,
    "rarity": "C",
    "emoji": "🪟🪵🧨",
    "text": "Deal -4 Hp to any target."
  },
  "haunted_claw": {
    "type": "trick",
    "side": "P",
    "name": "Haunted claw",
    "cost": 3,
    "rarity": "C",
    "emoji": "👻🪝",
    "text": "Deal -6 Hp to target bird. Any excess damage goes to the Castle."
  },
  "host_pig": {
    "type": "unit",
    "side": "P",
    "name": "Host pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🎪🤵",
    "text": "Play: make a 1|1 bird and 1|1 pig.",
    "atk": 3,
    "hp": 2,
    "traits": [
      "shielded"
    ]
  },
  "jabba_the_hog": {
    "type": "unit",
    "side": "P",
    "name": "Jabba the Hog",
    "cost": 3,
    "rarity": "C",
    "emoji": "🐌👑",
    "text": "After you damage a bird, reduce its Atk by that much.",
    "atk": 3,
    "hp": 3
  },
  "jester_pig": {
    "type": "unit",
    "side": "P",
    "name": "Jester pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🤡",
    "text": "After you play a Trick, give the Castle +2 Hp.",
    "atk": 3,
    "hp": 3
  },
  "large_pig": {
    "type": "unit",
    "side": "P",
    "name": "Large pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "⬆️🐷",
    "text": "",
    "atk": 3,
    "hp": 4
  },
  "large_pig_skywarp": {
    "type": "unit",
    "side": "P",
    "name": "Large pig as Skywarp",
    "cost": 3,
    "rarity": "C",
    "emoji": "🌀✈️",
    "text": "",
    "atk": 4,
    "hp": 2,
    "traits": [
      "shielded"
    ]
  },
  "lick": {
    "type": "trick",
    "side": "P",
    "name": "Lick",
    "cost": 3,
    "rarity": "C",
    "emoji": "👅",
    "text": "Give +6 Hp to any target."
  },
  "mynhogs": {
    "type": "unit",
    "side": "P",
    "name": "Mynhogs",
    "cost": 3,
    "rarity": "C",
    "emoji": "🦇🚀",
    "text": "Finale: deal -3 Hp to any birds in this lane.",
    "atk": 3,
    "hp": 3
  },
  "porkchop_express": {
    "type": "sigil",
    "side": "P",
    "name": "Porkchop express",
    "cost": 3,
    "rarity": "C",
    "emoji": "🚂🍖",
    "text": "Play and Rally: draw a card.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "robo_tilda": {
    "type": "unit",
    "side": "P",
    "name": "Robo-tilda",
    "cost": 3,
    "rarity": "C",
    "emoji": "🦾🥚",
    "text": "This has +1 Atk per each card you've drawn this round.",
    "atk": 1,
    "hp": 5
  },
  "salvage": {
    "type": "trick",
    "side": "P",
    "name": "Salvage",
    "cost": 3,
    "rarity": "C",
    "emoji": "♻️🔧",
    "text": "Put the bottom 2 cards from your discard pile into your hand."
  },
  "scrap_machine": {
    "type": "sigil",
    "side": "P",
    "name": "Scrap machine",
    "cost": 3,
    "rarity": "C",
    "emoji": "⚙️🗑️",
    "text": "After a pig gets destroyed, draw a card.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "ships_kobald": {
    "type": "unit",
    "side": "P",
    "name": "Ship's Kobold",
    "cost": 3,
    "rarity": "C",
    "emoji": "⛵👺",
    "text": "Rally: if there are no other pigs, destroy this.",
    "atk": 5,
    "hp": 4
  },
  "slappy_go_lucky": {
    "type": "unit",
    "side": "P",
    "name": "Slappy-go-lucky",
    "cost": 3,
    "rarity": "C",
    "emoji": "👋🍀",
    "text": "Rally: deal -2 Hp to another target pig.",
    "atk": 4,
    "hp": 5
  },
  "snowball_pig": {
    "type": "unit",
    "side": "P",
    "name": "Snowball pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "☃️",
    "text": "",
    "atk": 3,
    "hp": 2,
    "traits": [
      "piercing"
    ]
  },
  "snowy_mountains": {
    "type": "sigil",
    "side": "P",
    "name": "Snowy mountains",
    "cost": 3,
    "rarity": "C",
    "emoji": "🏔️❄️",
    "text": "Rally: give +3 Hp to any target.",
    "sigilType": "countdown",
    "countdown": 4
  },
  "super_glue": {
    "type": "sigil",
    "side": "P",
    "name": "Super glue",
    "cost": 3,
    "rarity": "C",
    "emoji": "🧴🔒",
    "text": "Pigs can't take damage.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "swimmer_pig": {
    "type": "unit",
    "side": "P",
    "name": "Swimmer pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🏊🐷",
    "text": "After this takes damage and survives, move it.",
    "atk": 2,
    "hp": 4
  },
  "the_push_button": {
    "type": "trick",
    "side": "P",
    "name": "The Push-button",
    "cost": 3,
    "rarity": "C",
    "emoji": "🖲️",
    "text": "Draw a card. It costs 4 snouts less this round."
  },
  "treasure_chest": {
    "type": "trick",
    "side": "P",
    "name": "Treasure chest",
    "cost": 3,
    "rarity": "C",
    "emoji": "💰📦",
    "text": "Draw 2 cards."
  },
  "tusken_raider": {
    "type": "unit",
    "side": "P",
    "name": "Tusken Raider",
    "cost": 3,
    "rarity": "C",
    "emoji": "🏜️🦯",
    "text": "After this attacks the Nest and survives, give this +2|+1.",
    "atk": 3,
    "hp": 3
  },
  "witch_pig": {
    "type": "unit",
    "side": "P",
    "name": "Witch pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🧙‍♀️🐷",
    "text": "Play: recall a different target pig. It costs 1 snout and you can play it this round.",
    "atk": 3,
    "hp": 3
  },
  "zombie_pig": {
    "type": "unit",
    "side": "P",
    "name": "Zombie pig",
    "cost": 3,
    "rarity": "C",
    "emoji": "🧟",
    "text": "Finale: make a 2|1 pig here.",
    "atk": 3,
    "hp": 2
  },
  "alien_tnt": {
    "type": "trick",
    "side": "P",
    "name": "Alien TNT",
    "cost": 3,
    "rarity": "C",
    "emoji": "👽🧨",
    "text": "Deal -1 Hp to target bird per each card in your hand."
  },
  "air_force_ramp": {
    "type": "sigil",
    "side": "P",
    "name": "Air force ramp",
    "cost": 4,
    "rarity": "C",
    "emoji": "🛫✈️",
    "text": "Pig cards cost 1 snout less.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "assembly_line": {
    "type": "trick",
    "side": "P",
    "name": "Assembly line",
    "cost": 4,
    "rarity": "C",
    "emoji": "🏭⚙️",
    "text": "Choose twice— Make a 2|1 pig, or give all pigs +1|+1."
  },
  "bird_flu": {
    "type": "trick",
    "side": "P",
    "name": "Bird flu",
    "cost": 4,
    "rarity": "C",
    "emoji": "🤒🐦",
    "text": "Destroy target bird."
  },
  "black_storm": {
    "type": "trick",
    "side": "P",
    "name": "Black storm",
    "cost": 4,
    "rarity": "C",
    "emoji": "⛈️🖤",
    "text": "Deal -4 Hp to target bird. Give the Castle +4 Hp."
  },
  "blue_potion": {
    "type": "trick",
    "side": "P",
    "name": "Blue potion",
    "cost": 4,
    "rarity": "C",
    "emoji": "🔵🧪",
    "text": "Make 2 1|1 copies of target pig."
  },
  "chronicler_pig": {
    "type": "unit",
    "side": "P",
    "name": "Chronicler pig",
    "cost": 4,
    "rarity": "C",
    "emoji": "📜✍️",
    "text": "Play: draw a card.",
    "atk": 2,
    "hp": 4
  },
  "doctor_pig": {
    "type": "unit",
    "side": "P",
    "name": "Doctor pig",
    "cost": 4,
    "rarity": "C",
    "emoji": "👨‍⚕️",
    "text": "Play: remove all Hp counters on target pig.",
    "atk": 4,
    "hp": 4
  },
  "dummy_opera_bird": {
    "type": "unit",
    "side": "P",
    "name": "Dummy opera bird",
    "cost": 4,
    "rarity": "C",
    "emoji": "🎭🪆",
    "text": "If you have 8 or more cards in your hand, this costs 1 snout.",
    "atk": 4,
    "hp": 4
  },
  "flying_search_pig": {
    "type": "unit",
    "side": "P",
    "name": "Flying search pig",
    "cost": 4,
    "rarity": "C",
    "emoji": "✈️🔍",
    "text": "Play: draw 2 cards, then discard 2 cards.",
    "atk": 3,
    "hp": 4
  },
  "guard_knight": {
    "type": "unit",
    "side": "P",
    "name": "Guard knight",
    "cost": 4,
    "rarity": "C",
    "emoji": "🐴🛡️",
    "text": "All other pigs have Guard.",
    "atk": 4,
    "hp": 3
  },
  "helmet_pig": {
    "type": "unit",
    "side": "P",
    "name": "Helmet pig",
    "cost": 4,
    "rarity": "C",
    "emoji": "🪖🛡️",
    "text": "",
    "atk": 5,
    "hp": 3,
    "traits": [
      "shielded"
    ]
  },
  "imperial_guard": {
    "type": "unit",
    "side": "P",
    "name": "Imperial guard",
    "cost": 4,
    "rarity": "C",
    "emoji": "🟥🛡️",
    "text": "Play: if this is your only pig, give this Guard and Shielded.",
    "atk": 4,
    "hp": 4
  },
  "lancer": {
    "type": "unit",
    "side": "P",
    "name": "Lancer",
    "cost": 4,
    "rarity": "C",
    "emoji": "🏇🗡️",
    "text": "",
    "atk": 4,
    "hp": 5
  },
  "lightning_pig": {
    "type": "unit",
    "side": "P",
    "name": "Lightning pig",
    "cost": 4,
    "rarity": "C",
    "emoji": "⚡🐷",
    "text": "",
    "atk": 2,
    "hp": 5,
    "traits": [
      "piercing"
    ]
  },
  "pig_pen": {
    "type": "sigil",
    "side": "P",
    "name": "Pig pen",
    "cost": 4,
    "rarity": "C",
    "emoji": "🛖🐷",
    "text": "Play and Rally: make a 2|2 pig.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "pirate": {
    "type": "unit",
    "side": "P",
    "name": "Pirate",
    "cost": 4,
    "rarity": "C",
    "emoji": "🏴‍☠️🗡️",
    "text": "Play: if your deck has 25 cards or less, deal -2 Hp to all enemies.",
    "atk": 4,
    "hp": 4
  },
  "pirate_veteran": {
    "type": "unit",
    "side": "P",
    "name": "Pirate veteran",
    "cost": 4,
    "rarity": "C",
    "emoji": "🏴‍☠️🪝",
    "text": "After a pig moves, give it +2|+1.",
    "atk": 4,
    "hp": 4
  },
  "porcula": {
    "type": "unit",
    "side": "P",
    "name": "Porcula",
    "cost": 4,
    "rarity": "C",
    "emoji": "🧛",
    "text": "When this destroys a bird, draw a card.",
    "atk": 3,
    "hp": 4,
    "traits": [
      "guard"
    ]
  },
  "postman_pig": {
    "type": "unit",
    "side": "P",
    "name": "Postman pig",
    "cost": 4,
    "rarity": "C",
    "emoji": "📮",
    "text": "Rally: each player draws a card.",
    "atk": 2,
    "hp": 7
  },
  "pyropig": {
    "type": "unit",
    "side": "P",
    "name": "Pyropig",
    "cost": 4,
    "rarity": "C",
    "emoji": "🔥🐷",
    "text": "Play: deal -3 Hp to the Nest.",
    "atk": 3,
    "hp": 4
  },
  "red_ninja": {
    "type": "unit",
    "side": "P",
    "name": "Red Ninja",
    "cost": 4,
    "rarity": "C",
    "emoji": "🥷🔴",
    "text": "Play: destroy target bird that wasn't played this round.",
    "atk": 2,
    "hp": 2
  },
  "revitalization": {
    "type": "trick",
    "side": "P",
    "name": "Revitalization",
    "cost": 4,
    "rarity": "C",
    "emoji": "💚✨",
    "text": "Give +4 Hp to up to 2 targets."
  },
  "shaman": {
    "type": "unit",
    "side": "P",
    "name": "Shaman",
    "cost": 4,
    "rarity": "C",
    "emoji": "🪶🔮",
    "text": "When this attacks, it attacks the lowest Hp enemy instead.",
    "atk": 3,
    "hp": 4
  },
  "snow_pig": {
    "type": "unit",
    "side": "P",
    "name": "Snow pig",
    "cost": 4,
    "rarity": "C",
    "emoji": "❄️🐷",
    "text": "",
    "atk": 6,
    "hp": 3
  },
  "trumpet_pigs": {
    "type": "unit",
    "side": "P",
    "name": "Trumpet pigs",
    "cost": 4,
    "rarity": "C",
    "emoji": "🎺",
    "text": "Play: give this +3 Atk and Shielded this round.",
    "atk": 3,
    "hp": 4
  },
  "weaken": {
    "type": "sigil",
    "side": "P",
    "name": "Weaken",
    "cost": 4,
    "rarity": "C",
    "emoji": "📉",
    "text": "Birds have -2 Atk.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "ambush": {
    "type": "trick",
    "side": "P",
    "name": "Ambush",
    "cost": 5,
    "rarity": "C",
    "emoji": "🌿🗡️",
    "text": "This costs 2 snouts less if the Nest took damage last round. Make a 3|4 pig."
  },
  "black_ninja": {
    "type": "unit",
    "side": "P",
    "name": "Black Ninja",
    "cost": 5,
    "rarity": "C",
    "emoji": "🥷🖤",
    "text": "After this takes damage 3 times, destroy it.",
    "atk": 4,
    "hp": 10
  },
  "brute": {
    "type": "unit",
    "side": "P",
    "name": "Brute",
    "cost": 5,
    "rarity": "C",
    "emoji": "🦍",
    "text": "",
    "atk": 7,
    "hp": 4
  },
  "call_aid": {
    "type": "trick",
    "side": "P",
    "name": "Call aid",
    "cost": 5,
    "rarity": "C",
    "emoji": "📞🆘",
    "text": "Draw 4 cards."
  },
  "cascading_explosion": {
    "type": "trick",
    "side": "P",
    "name": "Cascading explosion",
    "cost": 5,
    "rarity": "C",
    "emoji": "💥💥",
    "text": "Deal -2 Hp to all birds and pigs. If this destroys any, repeat."
  },
  "count_dodo": {
    "type": "unit",
    "side": "P",
    "name": "Count Dodo",
    "cost": 5,
    "rarity": "C",
    "emoji": "🦤⚔️",
    "text": "After you play a pig, give it +1|+1.",
    "atk": 5,
    "hp": 5
  },
  "crackdown": {
    "type": "trick",
    "side": "P",
    "name": "Crackdown",
    "cost": 5,
    "rarity": "C",
    "emoji": "🚨🔨",
    "text": "This costs 3 snouts less while the Castle has 10 Hp or less. Destroy target bird."
  },
  "darth_moar": {
    "type": "unit",
    "side": "P",
    "name": "Darth Moar",
    "cost": 5,
    "rarity": "C",
    "emoji": "😈⚔️",
    "text": "After a pig attacks a bird, destroy that bird.",
    "atk": 4,
    "hp": 5
  },
  "foreman_pig": {
    "type": "unit",
    "side": "P",
    "name": "Foreman pig",
    "cost": 5,
    "rarity": "C",
    "emoji": "👷",
    "text": "",
    "atk": 5,
    "hp": 6
  },
  "foreman_pig_lockdown": {
    "type": "unit",
    "side": "P",
    "name": "Foreman pig as Lockdown",
    "cost": 5,
    "rarity": "C",
    "emoji": "🔒🤖",
    "text": "Rally: this does a bonus attack.",
    "atk": 3,
    "hp": 7
  },
  "greedork": {
    "type": "unit",
    "side": "P",
    "name": "Greedork",
    "cost": 5,
    "rarity": "C",
    "emoji": "🤑",
    "text": "Rally: deal -2 Hp to this.",
    "atk": 6,
    "hp": 8
  },
  "join_the_pork_side": {
    "type": "trick",
    "side": "P",
    "name": "Join the Pork side",
    "cost": 5,
    "rarity": "C",
    "emoji": "🌑🐷",
    "text": "Discard the top 4 cards of your deck. Summon 1 pig removed."
  },
  "dance_party": {
    "type": "sigil",
    "side": "P",
    "name": "Dance party",
    "cost": 5,
    "rarity": "C",
    "emoji": "🪩🕺",
    "text": "Play: stun all birds. Rally: stun target bird.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "opera_pig": {
    "type": "unit",
    "side": "P",
    "name": "Opera pig",
    "cost": 5,
    "rarity": "C",
    "emoji": "🎭🎶",
    "text": "Play: give this +1|+1 per each card in your hand.",
    "atk": 3,
    "hp": 3
  },
  "pigmy_shooters": {
    "type": "unit",
    "side": "P",
    "name": "Pigmy shooters",
    "cost": 5,
    "rarity": "C",
    "emoji": "🏹🏹",
    "text": "When this attacks, also attack in both adjacent lanes.",
    "atk": 2,
    "hp": 5
  },
  "plunger_gun_pig": {
    "type": "unit",
    "side": "P",
    "name": "Plunger gun pig",
    "cost": 5,
    "rarity": "C",
    "emoji": "🪠🔫",
    "text": "",
    "atk": 4,
    "hp": 4,
    "traits": [
      "piercing"
    ]
  },
  "pumpkin_pig": {
    "type": "unit",
    "side": "P",
    "name": "Pumpkin pig",
    "cost": 5,
    "rarity": "C",
    "emoji": "🎃",
    "text": "",
    "atk": 4,
    "hp": 5,
    "traits": [
      "shielded"
    ]
  },
  "tnt": {
    "type": "trick",
    "side": "P",
    "name": "TNT",
    "cost": 5,
    "rarity": "C",
    "emoji": "🧨💥",
    "text": "Deal -5 Hp to target bird and -3 Hp to the Nest."
  },
  "chieftain": {
    "type": "unit",
    "side": "P",
    "name": "Chieftain",
    "cost": 6,
    "rarity": "C",
    "emoji": "🪶👑",
    "text": "After another pig gets destroyed, give this +1|+1.",
    "atk": 6,
    "hp": 6
  },
  "emergency_provisions": {
    "type": "trick",
    "side": "P",
    "name": "Emergency Provisions",
    "cost": 6,
    "rarity": "C",
    "emoji": "🆘🥫",
    "text": "This costs 1 snout less per each Trick in your discard pile. Set the Castle's Hp to 10 Hp."
  },
  "giant_muscle_pig": {
    "type": "unit",
    "side": "P",
    "name": "Giant Muscle pig",
    "cost": 6,
    "rarity": "C",
    "emoji": "💪💪",
    "text": "This pig's Atk is always equal to its Hp.",
    "atk": 7,
    "hp": 7,
    "traits": [
      "shielded"
    ]
  },
  "haunting_spirits": {
    "type": "trick",
    "side": "P",
    "name": "Haunting spirits",
    "cost": 6,
    "rarity": "C",
    "emoji": "👻👻",
    "text": "Deal -2 Hp to target bird. Repeat per each pig in your discard pile."
  },
  "pharaoh_pig": {
    "type": "unit",
    "side": "P",
    "name": "Pharaoh pig",
    "cost": 6,
    "rarity": "C",
    "emoji": "🔺👑",
    "text": "Finale: make a 3|3 pig here with \"Finale: make a 2|1 pig here\".",
    "atk": 5,
    "hp": 4
  },
  "jango_fatt": {
    "type": "unit",
    "side": "P",
    "name": "Jango Fatt",
    "cost": 7,
    "rarity": "C",
    "emoji": "🔫🚀",
    "text": "Play: deal -2 Hp to any target, twice.",
    "atk": 5,
    "hp": 5,
    "traits": [
      "guard"
    ]
  },
  "piggy_air_force": {
    "type": "trick",
    "side": "P",
    "name": "Piggy air force",
    "cost": 7,
    "rarity": "C",
    "emoji": "✈️✈️",
    "text": "Destroy, recall, and stun up to 3 target birds (one effect each)."
  },
  "pirate_captain": {
    "type": "unit",
    "side": "P",
    "name": "Pirate captain",
    "cost": 7,
    "rarity": "C",
    "emoji": "🏴‍☠️👑",
    "text": "Play: shuffle your discard pile, then swap it with your deck.",
    "atk": 7,
    "hp": 7
  },
  "recruit": {
    "type": "trick",
    "side": "P",
    "name": "Recruit",
    "cost": 7,
    "rarity": "C",
    "emoji": "📋🫡",
    "text": "Draw 3 cards. You may summon any pigs drawn stunned."
  },
  "wizpig": {
    "type": "unit",
    "side": "P",
    "name": "Wizpig",
    "cost": 7,
    "rarity": "C",
    "emoji": "🧙‍♂️💜",
    "text": "",
    "atk": 5,
    "hp": 7,
    "traits": [
      "piercing"
    ]
  },
  "king_smack_xxl": {
    "type": "trick",
    "side": "P",
    "name": "King smack XXL",
    "cost": 0,
    "rarity": "R",
    "emoji": "👑💥",
    "text": "Spend any number of snouts to deal that much damage to target bird."
  },
  "arena_pig": {
    "type": "unit",
    "side": "P",
    "name": "Arena pig",
    "cost": 1,
    "rarity": "R",
    "emoji": "🏟️",
    "text": "Play: each player draws a card.",
    "atk": 2,
    "hp": 1
  },
  "bounty": {
    "type": "trick",
    "side": "P",
    "name": "Bounty",
    "cost": 1,
    "rarity": "R",
    "emoji": "🎯💰",
    "text": "Deal -1 Hp to target bird. If it survives, draw a card."
  },
  "cross_portal": {
    "type": "trick",
    "side": "P",
    "name": "Cross portal",
    "cost": 1,
    "rarity": "R",
    "emoji": "🌀",
    "text": "You can play 1 pig to enter or during React this round. Draw a card."
  },
  "emblem_of_resilience": {
    "type": "sigil",
    "side": "P",
    "name": "Emblem of Resilience",
    "cost": 1,
    "rarity": "R",
    "emoji": "🏅",
    "text": "The Castle takes 1 less damage per each pig on the board.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "golden_pig": {
    "type": "unit",
    "side": "P",
    "name": "Golden pig",
    "cost": 1,
    "rarity": "R",
    "emoji": "🪙🐷",
    "text": "Finale: your opponent draws a card.",
    "atk": 3,
    "hp": 3
  },
  "little_turret": {
    "type": "unit",
    "side": "P",
    "name": "Little turret",
    "cost": 1,
    "rarity": "R",
    "emoji": "🗼",
    "text": "Rally: deal -1 Hp to the Nest.",
    "hp": 3,
    "traits": [
      "repel"
    ]
  },
  "pig_drone": {
    "type": "sigil",
    "side": "P",
    "name": "Pig drone",
    "cost": 1,
    "rarity": "R",
    "emoji": "🛸",
    "text": "Before combat: look at the top card of your deck. You may discard it.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "soldier_pig": {
    "type": "unit",
    "side": "P",
    "name": "Soldier pig",
    "cost": 1,
    "rarity": "R",
    "emoji": "🎖️🪖",
    "text": "After a bird gets destroyed, give this +1 Atk.",
    "atk": 1,
    "hp": 2
  },
  "test_piggy": {
    "type": "unit",
    "side": "P",
    "name": "Test piggy",
    "cost": 1,
    "rarity": "R",
    "emoji": "🧪",
    "text": "Play: deal -3 Hp to the Nest and the Castle.",
    "atk": 2,
    "hp": 1
  },
  "trojan_egg": {
    "type": "unit",
    "side": "P",
    "name": "Trojan egg",
    "cost": 1,
    "rarity": "R",
    "emoji": "🐴🥚",
    "text": "Finale: make a 2|1 pig here.",
    "hp": 2,
    "traits": [
      "guard"
    ]
  },
  "window_washer_pig": {
    "type": "unit",
    "side": "P",
    "name": "Window washer pig",
    "cost": 1,
    "rarity": "R",
    "emoji": "🪟🧼",
    "text": "On even numbered rounds, this has +2 Atk.",
    "atk": 1,
    "hp": 2
  },
  "zam_weasel": {
    "type": "unit",
    "side": "P",
    "name": "Zam Weasel",
    "cost": 1,
    "rarity": "R",
    "emoji": "🎯🕶️",
    "text": "After this attacks the Nest and survives, give this +1|+1.",
    "atk": 1,
    "hp": 1,
    "traits": [
      "repel"
    ]
  },
  "age_race": {
    "type": "trick",
    "side": "P",
    "name": "Age race",
    "cost": 2,
    "rarity": "R",
    "emoji": "⏳🏁",
    "text": "Set target bird's Atk|Hp to 1|1."
  },
  "agent_pig": {
    "type": "unit",
    "side": "P",
    "name": "Agent pig",
    "cost": 2,
    "rarity": "R",
    "emoji": "🕵️",
    "text": "Before combat: make a 1|1 pig in front of target bird.",
    "atk": 1,
    "hp": 3
  },
  "at_at": {
    "type": "unit",
    "side": "P",
    "name": "AT-AT",
    "cost": 2,
    "rarity": "R",
    "emoji": "🦿",
    "text": "Play: give this Piercing or Shielded.",
    "atk": 1,
    "hp": 3
  },
  "biker_scout": {
    "type": "unit",
    "side": "P",
    "name": "Biker scout",
    "cost": 2,
    "rarity": "R",
    "emoji": "🏍️",
    "text": "Finale: deal damage equal to this pig's Atk to target bird.",
    "atk": 2,
    "hp": 2
  },
  "bombina": {
    "type": "unit",
    "side": "P",
    "name": "Bombina",
    "cost": 2,
    "rarity": "R",
    "emoji": "💣🎀",
    "text": "Play: move target bird to this lane. Finale: deal -3 Hp to any birds in this lane.",
    "hp": 2,
    "traits": [
      "guard"
    ]
  },
  "boom_pig": {
    "type": "unit",
    "side": "P",
    "name": "Boom pig",
    "cost": 2,
    "rarity": "R",
    "emoji": "💥🐷",
    "text": "Finale: deal -1 Hp to everything.",
    "atk": 3,
    "hp": 2
  },
  "ceremony_pig": {
    "type": "unit",
    "side": "P",
    "name": "Ceremony pig",
    "cost": 2,
    "rarity": "R",
    "emoji": "🕯️",
    "text": "Rally: draw a card.",
    "hp": 3,
    "traits": [
      "repel"
    ]
  },
  "crocodile_pigs": {
    "type": "unit",
    "side": "P",
    "name": "Crocodile pigs",
    "cost": 2,
    "rarity": "R",
    "emoji": "🐊",
    "text": "This has +2 Atk while a bird is in this lane.",
    "atk": 1,
    "hp": 3,
    "traits": [
      "guard"
    ]
  },
  "dynamites": {
    "type": "trick",
    "side": "P",
    "name": "Dynamites",
    "cost": 2,
    "rarity": "R",
    "emoji": "🧨🧨",
    "text": "Deal -2 Hp to target enemy and -1 Hp to all other enemies."
  },
  "righty": {
    "type": "unit",
    "side": "P",
    "name": "Righty",
    "cost": 2,
    "rarity": "R",
    "emoji": "👉",
    "text": "When the React phase begins, gain +2 snouts this round only.",
    "atk": 1,
    "hp": 1
  },
  "graveyard": {
    "type": "sigil",
    "side": "P",
    "name": "Graveyard",
    "cost": 2,
    "rarity": "R",
    "emoji": "🪦",
    "text": "After a non-token pig gets destroyed, make a 2|1 pig here.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "guard_pigs": {
    "type": "sigil",
    "side": "P",
    "name": "Guard pigs",
    "cost": 2,
    "rarity": "R",
    "emoji": "🛡️🐷",
    "text": "The Castle can't take damage.",
    "sigilType": "countdown",
    "countdown": 1
  },
  "helipig": {
    "type": "unit",
    "side": "P",
    "name": "Helipig",
    "cost": 2,
    "rarity": "R",
    "emoji": "🚁",
    "text": "Birds with 2 Atk or less can't be played in this lane.",
    "atk": 3,
    "hp": 2
  },
  "iceball": {
    "type": "trick",
    "side": "P",
    "name": "Iceball",
    "cost": 2,
    "rarity": "R",
    "emoji": "🧊",
    "text": "Deal -2 Hp to target bird and stun it."
  },
  "little_ninja": {
    "type": "unit",
    "side": "P",
    "name": "Little ninja",
    "cost": 2,
    "rarity": "R",
    "emoji": "🥷💨",
    "text": "After this attacks the Nest and survives, give this +1 Atk.",
    "atk": 1,
    "hp": 3,
    "traits": [
      "piercing"
    ]
  },
  "painter_pig": {
    "type": "unit",
    "side": "P",
    "name": "Painter pig",
    "cost": 2,
    "rarity": "R",
    "emoji": "🎨",
    "text": "Play: recall a different target pig. Make a pig with its Atk|Hp here.",
    "atk": 1,
    "hp": 1
  },
  "rogue_leader": {
    "type": "unit",
    "side": "P",
    "name": "Rogue leader",
    "cost": 2,
    "rarity": "R",
    "emoji": "🗡️👑",
    "text": "After you draw a card, deal -1 Hp to the Nest.",
    "atk": 1,
    "hp": 4
  },
  "royal_guard": {
    "type": "unit",
    "side": "P",
    "name": "Royal guard",
    "cost": 2,
    "rarity": "R",
    "emoji": "💂",
    "text": "Play: you may spend 3 snouts in order to give this +3|+3.",
    "atk": 2,
    "hp": 3
  },
  "sword_spirit": {
    "type": "unit",
    "side": "P",
    "name": "Sword spirit",
    "cost": 2,
    "rarity": "R",
    "emoji": "⚔️👻",
    "text": "The Castle is unaffected by bird Tricks.",
    "atk": 2,
    "hp": 3
  },
  "snail_pig": {
    "type": "unit",
    "side": "P",
    "name": "Snail pig",
    "cost": 2,
    "rarity": "R",
    "emoji": "🐌",
    "text": "Rally: destroy this, then make a 4|3 pig here.",
    "atk": 3,
    "hp": 2
  },
  "the_toothswinger": {
    "type": "sigil",
    "side": "P",
    "name": "The Toothswinger",
    "cost": 2,
    "rarity": "R",
    "emoji": "🦷",
    "text": "When you deal excess damage, it goes to the Nest.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "umbrella_pig": {
    "type": "unit",
    "side": "P",
    "name": "Umbrella pig",
    "cost": 2,
    "rarity": "R",
    "emoji": "☂️",
    "text": "This is unaffected by bird Tricks.",
    "atk": 2,
    "hp": 2,
    "traits": [
      "shielded"
    ]
  },
  "announcer_pig": {
    "type": "unit",
    "side": "P",
    "name": "Announcer pig",
    "cost": 3,
    "rarity": "R",
    "emoji": "🎙️",
    "text": "Play: if there is a pig with 5 Atk or more, destroy target bird with 3 Atk or less.",
    "atk": 3,
    "hp": 2
  },
  "captain_redbeard": {
    "type": "unit",
    "side": "P",
    "name": "Captain Redbeard",
    "cost": 3,
    "rarity": "R",
    "emoji": "🏴‍☠️🧔",
    "text": "Play: draw the bottom card of your deck.",
    "atk": 2,
    "hp": 2
  },
  "catapult": {
    "type": "sigil",
    "side": "P",
    "name": "Catapult",
    "cost": 3,
    "rarity": "R",
    "emoji": "🪵🪨",
    "text": "Rally: deal -1 Hp to the Nest.",
    "sigilType": "countdown",
    "countdown": 7
  },
  "clam_pig": {
    "type": "unit",
    "side": "P",
    "name": "Clam pig",
    "cost": 3,
    "rarity": "R",
    "emoji": "🦪",
    "text": "Play: discard the top 4 cards of your deck, then draw a card.",
    "atk": 2,
    "hp": 3
  },
  "egg_thief": {
    "type": "unit",
    "side": "P",
    "name": "Egg thief",
    "cost": 3,
    "rarity": "R",
    "emoji": "🦝🥚",
    "text": "Rally: your opponent loses 1 egg this round only.",
    "atk": 1,
    "hp": 4,
    "traits": [
      "repel"
    ]
  },
  "firefighter_pigs": {
    "type": "unit",
    "side": "P",
    "name": "Firefighter pigs",
    "cost": 3,
    "rarity": "R",
    "emoji": "👨‍🚒",
    "text": "Play: deal -1 Hp to all enemies.",
    "atk": 3,
    "hp": 3
  },
  "general_grunter": {
    "type": "unit",
    "side": "P",
    "name": "General Grunter",
    "cost": 3,
    "rarity": "R",
    "emoji": "⭐🎖️",
    "text": "After you play a card from your hand, give this +2 Atk this round.",
    "atk": 3,
    "hp": 3
  },
  "hambo": {
    "type": "unit",
    "side": "P",
    "name": "Hambo",
    "cost": 3,
    "rarity": "R",
    "emoji": "🪖🏹",
    "text": "When a bird attacks a pig, deal -1 Hp to the Nest.",
    "atk": 2,
    "hp": 4
  },
  "leech": {
    "type": "trick",
    "side": "P",
    "name": "Leech",
    "cost": 3,
    "rarity": "R",
    "emoji": "🪱🩸",
    "text": "Deal -3 Hp to any target. Give the Castle +3 Hp."
  },
  "marine_knight": {
    "type": "unit",
    "side": "P",
    "name": "Marine knight",
    "cost": 3,
    "rarity": "R",
    "emoji": "🌊🛡️",
    "text": "Play: if the Castle has 10 Hp or less, give this +2|+2.",
    "atk": 4,
    "hp": 3
  },
  "mechanic_pig": {
    "type": "unit",
    "side": "P",
    "name": "Mechanic pig",
    "cost": 3,
    "rarity": "R",
    "emoji": "👨‍🔧",
    "text": "Pigs cost 1 snout less.",
    "atk": 3,
    "hp": 3
  },
  "overwhelm": {
    "type": "trick",
    "side": "P",
    "name": "Overwhelm",
    "cost": 3,
    "rarity": "R",
    "emoji": "🌊💥",
    "text": "Give all birds -2 Atk, then destroy any with 0 Atk."
  },
  "piggy_sub": {
    "type": "unit",
    "side": "P",
    "name": "Piggy sub",
    "cost": 3,
    "rarity": "R",
    "emoji": "🤿⚓",
    "text": "This can't take damage on odd-numbered rounds.",
    "atk": 2,
    "hp": 4
  },
  "pigiana_jones": {
    "type": "unit",
    "side": "P",
    "name": "Pigiana Jones",
    "cost": 3,
    "rarity": "R",
    "emoji": "🤠🗺️",
    "text": "Play: you lose 1 snout next round only.",
    "atk": 4,
    "hp": 5
  },
  "pig_city": {
    "type": "sigil",
    "side": "P",
    "name": "Pig city",
    "cost": 3,
    "rarity": "R",
    "emoji": "🏙️🐷",
    "text": "Before combat: give all pigs +1|+1.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "police_pigs": {
    "type": "unit",
    "side": "P",
    "name": "Police pigs",
    "cost": 3,
    "rarity": "R",
    "emoji": "👮",
    "text": "Play: recall target bird.",
    "atk": 1,
    "hp": 2
  },
  "protect": {
    "type": "trick",
    "side": "P",
    "name": "Protect",
    "cost": 3,
    "rarity": "R",
    "emoji": "🛡️🏰",
    "text": "Make a 2|3 pig. Give the Castle +3 Hp."
  },
  "trampoline": {
    "type": "trick",
    "side": "P",
    "name": "Trampoline",
    "cost": 3,
    "rarity": "R",
    "emoji": "🤸⬆️",
    "text": "Recall target bird. It costs 1 egg more."
  },
  "wooden_loot_crate": {
    "type": "trick",
    "side": "P",
    "name": "Wooden loot crate",
    "cost": 3,
    "rarity": "R",
    "emoji": "🪵📦",
    "text": "Draw 3 cards, then discard 1 of them."
  },
  "wealthy_rogue": {
    "type": "unit",
    "side": "P",
    "name": "Wealthy rogue",
    "cost": 3,
    "rarity": "R",
    "emoji": "💰🗡️",
    "text": "When this takes damage, draw a card.",
    "atk": 1,
    "hp": 3,
    "traits": [
      "guard"
    ]
  },
  "construction_pig": {
    "type": "unit",
    "side": "P",
    "name": "Construction pig",
    "cost": 4,
    "rarity": "R",
    "emoji": "🚧👷",
    "text": "Play: stun target bird.",
    "atk": 4,
    "hp": 3
  },
  "el_porkador": {
    "type": "unit",
    "side": "P",
    "name": "El Porkador",
    "cost": 4,
    "rarity": "R",
    "emoji": "🤼",
    "text": "This can't attack if there are no other pigs.",
    "atk": 5,
    "hp": 5,
    "traits": [
      "shielded"
    ]
  },
  "emblem_of_the_underdog": {
    "type": "sigil",
    "side": "P",
    "name": "Emblem of the Underdog",
    "cost": 3,
    "rarity": "R",
    "emoji": "🥉🐶",
    "text": "While there are 2 or less pigs, those pigs have +2 Atk.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "fat_pig": {
    "type": "unit",
    "side": "P",
    "name": "Fat pig",
    "cost": 4,
    "rarity": "R",
    "emoji": "🍔🐷",
    "text": "",
    "atk": 2,
    "hp": 6,
    "traits": [
      "shielded"
    ]
  },
  "firecrackers": {
    "type": "trick",
    "side": "P",
    "name": "Firecrackers",
    "cost": 4,
    "rarity": "R",
    "emoji": "🎇",
    "text": "Deal -1 Hp to any target 5 times among 2 or more targets."
  },
  "fire_pig": {
    "type": "unit",
    "side": "P",
    "name": "Fire pig",
    "cost": 4,
    "rarity": "R",
    "emoji": "🔥😈",
    "text": "Play: destroy target bird in this lane with 4 Atk or more.",
    "atk": 2,
    "hp": 1
  },
  "ghost": {
    "type": "unit",
    "side": "P",
    "name": "Ghost",
    "cost": 4,
    "rarity": "R",
    "emoji": "👻🌫️",
    "text": "This is unaffected by bird Tricks.",
    "atk": 5,
    "hp": 4
  },
  "marble_loot_crate": {
    "type": "trick",
    "side": "P",
    "name": "Marble loot crate",
    "cost": 4,
    "rarity": "R",
    "emoji": "🏛️📦",
    "text": "In order to play this, discard a card. Draw 4 cards."
  },
  "ninja_bowman": {
    "type": "unit",
    "side": "P",
    "name": "Ninja bowman",
    "cost": 4,
    "rarity": "R",
    "emoji": "🥷🏹",
    "text": "When this attacks, deal -2 Hp to the Nest.",
    "atk": 4,
    "hp": 4
  },
  "piglantis": {
    "type": "sigil",
    "side": "P",
    "name": "Piglantis",
    "cost": 4,
    "rarity": "R",
    "emoji": "🔱🌊",
    "text": "Pigs cost 1 snout. After you play a pig, set its Atk|Hp to 1|1.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "prince_porky": {
    "type": "unit",
    "side": "P",
    "name": "Prince Porky",
    "cost": 4,
    "rarity": "R",
    "emoji": "🤴🐷",
    "text": "This can't take more than 3 damage at a time.",
    "atk": 4,
    "hp": 5
  },
  "superpork": {
    "type": "unit",
    "side": "P",
    "name": "Superpork",
    "cost": 4,
    "rarity": "R",
    "emoji": "🦸🐷",
    "text": "Play: make a 3|3 pig.",
    "atk": 2,
    "hp": 2
  },
  "vigorous_training": {
    "type": "trick",
    "side": "P",
    "name": "Vigorous training",
    "cost": 4,
    "rarity": "R",
    "emoji": "🏋️",
    "text": "Give all pigs +3|+2."
  },
  "dark_shaman": {
    "type": "unit",
    "side": "P",
    "name": "Dark shaman",
    "cost": 5,
    "rarity": "R",
    "emoji": "🌑🔮",
    "text": "When this destroys a bird, make a 1|2 pig.",
    "atk": 3,
    "hp": 5,
    "traits": [
      "guard"
    ]
  },
  "grand_moff_tarkin_5": {
    "type": "unit",
    "side": "P",
    "name": "Grand Moff Tarkin",
    "cost": 5,
    "rarity": "R",
    "emoji": "🎖️🪐",
    "text": "After a bird is played, it and this attack each other.",
    "atk": 4,
    "hp": 7
  },
  "night_of_the_living_pork": {
    "type": "trick",
    "side": "P",
    "name": "Night of the living pork",
    "cost": 5,
    "rarity": "R",
    "emoji": "🌙🧟",
    "text": "Make 3 2|2 pigs."
  },
  "ninja_master": {
    "type": "unit",
    "side": "P",
    "name": "Ninja master",
    "cost": 5,
    "rarity": "R",
    "emoji": "🥷⚔️",
    "text": "When this deals excess damage, it goes to the Nest.",
    "atk": 6,
    "hp": 5
  },
  "royal_guard_epic": {
    "type": "unit",
    "side": "P",
    "name": "Royal guard (Epic)",
    "cost": 5,
    "rarity": "R",
    "emoji": "💂✨",
    "text": "When this deals damage, give the Castle that much Hp (Max 20 Hp).",
    "atk": 3,
    "hp": 4,
    "traits": [
      "shielded"
    ]
  },
  "tnts": {
    "type": "trick",
    "side": "P",
    "name": "TNTs",
    "cost": 5,
    "rarity": "R",
    "emoji": "💣💥",
    "text": "Deal -3 Hp to all enemies."
  },
  "zombie_knight": {
    "type": "unit",
    "side": "P",
    "name": "Zombie Knight",
    "cost": 5,
    "rarity": "R",
    "emoji": "🧟🛡️",
    "text": "Finale: make a 3|2 pig here.",
    "atk": 5,
    "hp": 4
  },
  "banshee": {
    "type": "unit",
    "side": "P",
    "name": "Banshee",
    "cost": 6,
    "rarity": "R",
    "emoji": "😱👻",
    "text": "This is unaffected by bird Tricks.",
    "atk": 7,
    "hp": 7
  },
  "big_boss": {
    "type": "unit",
    "side": "P",
    "name": "Big boss",
    "cost": 6,
    "rarity": "R",
    "emoji": "👔👑",
    "text": "Play: all pigs do a bonus attack.",
    "atk": 2,
    "hp": 2
  },
  "emperor_piglatine": {
    "type": "unit",
    "side": "P",
    "name": "Emperor Piglatine",
    "cost": 6,
    "rarity": "R",
    "emoji": "👑⚡",
    "text": "Play: this does a bonus attack.",
    "atk": 3,
    "hp": 3,
    "traits": [
      "piercing"
    ]
  },
  "dj_pig": {
    "type": "unit",
    "side": "P",
    "name": "DJ pig",
    "cost": 6,
    "rarity": "R",
    "emoji": "🎧",
    "text": "Play: take control of target bird this round and put it in front of another target bird. (Put it on your side as a pig.)",
    "atk": 3,
    "hp": 3
  },
  "happy_birthday": {
    "type": "trick",
    "side": "P",
    "name": "Happy birthday!",
    "cost": 6,
    "rarity": "R",
    "emoji": "🎂",
    "text": "Summon 2 pigs that cost 4 snouts or less from your discard pile."
  },
  "scuba_pig": {
    "type": "unit",
    "side": "P",
    "name": "Scuba pig",
    "cost": 6,
    "rarity": "R",
    "emoji": "🤿",
    "text": "This can only take damage during combat.",
    "atk": 4,
    "hp": 5,
    "traits": [
      "piercing"
    ]
  },
  "epic_sax_pig": {
    "type": "unit",
    "side": "P",
    "name": "Epic Sax pig",
    "cost": 7,
    "rarity": "R",
    "emoji": "🎷",
    "text": "Before combat: fill your board with 1|1 pigs.",
    "atk": 5,
    "hp": 6
  },
  "mass_explosion": {
    "type": "trick",
    "side": "P",
    "name": "Mass explosion",
    "cost": 7,
    "rarity": "R",
    "emoji": "☢️💥",
    "text": "Destroy all birds, pigs, and Sigils without triggering any Finale effects."
  },
  "hot_dog_vendor": {
    "type": "unit",
    "side": "P",
    "name": "Hot dog vendor",
    "cost": 8,
    "rarity": "R",
    "emoji": "🌭",
    "text": "Finale: summon this back with half its base Atk|Hp, rounded down.",
    "atk": 8,
    "hp": 8,
    "traits": [
      "guard"
    ]
  },
  "el_porkado": {
    "type": "sigil",
    "side": "P",
    "name": "El Porkado",
    "cost": 1,
    "rarity": "L",
    "emoji": "🏛️✨",
    "text": "Play: give the Castle +8 Hp. Finale: destroy it.",
    "sigilType": "countdown",
    "countdown": 3
  },
  "pig_snot": {
    "type": "trick",
    "side": "P",
    "name": "Pig snot",
    "cost": 1,
    "rarity": "L",
    "emoji": "🤧",
    "text": "Give up to 2 target pigs +2 Atk and Shielded this round."
  },
  "poison_cloud": {
    "type": "trick",
    "side": "P",
    "name": "Poison cloud",
    "cost": 1,
    "rarity": "L",
    "emoji": "☠️☁️",
    "text": "Deal -2 Hp to target bird and give it \"Rally: deal -1 Hp to this.\""
  },
  "bat_pig": {
    "type": "unit",
    "side": "P",
    "name": "Bat pig",
    "cost": 2,
    "rarity": "L",
    "emoji": "🦇",
    "text": "Birds in this lane have -1 Atk.",
    "atk": 3,
    "hp": 2
  },
  "demonic_transform": {
    "type": "trick",
    "side": "P",
    "name": "Demonic Transform",
    "cost": 2,
    "rarity": "L",
    "emoji": "😈",
    "text": "Set target pig's Atk|Hp to 5|5."
  },
  "frozen_primeval": {
    "type": "sigil",
    "side": "P",
    "name": "Frozen Primeval",
    "cost": 2,
    "rarity": "L",
    "emoji": "🧊🦴",
    "text": "Finale: make a 5|5 pig.",
    "sigilType": "countdown",
    "countdown": 2
  },
  "magician_pig": {
    "type": "unit",
    "side": "P",
    "name": "Magician pig",
    "cost": 2,
    "rarity": "L",
    "emoji": "🎩",
    "text": "After a bird is played, move this to an adjacent lane.",
    "atk": 3,
    "hp": 2
  },
  "night_vision_goggles": {
    "type": "trick",
    "side": "P",
    "name": "Night vision goggles",
    "cost": 2,
    "rarity": "L",
    "emoji": "🥽🌙",
    "text": "Look at the top 3 cards of your opponent's deck. Put them back in any order."
  },
  "porkatron": {
    "type": "unit",
    "side": "P",
    "name": "Porkatron",
    "cost": 2,
    "rarity": "L",
    "emoji": "🤖⚡",
    "text": "Before combat: give this +1 Atk per each unspent snout this round.",
    "atk": 2,
    "hp": 3
  },
  "portal_technician": {
    "type": "unit",
    "side": "P",
    "name": "Portal technician",
    "cost": 2,
    "rarity": "L",
    "emoji": "🌀🔧",
    "text": "You can play 1 pig to enter or during React each round. Play: this can't take damage this round.",
    "atk": 1,
    "hp": 3
  },
  "turbo_charge": {
    "type": "trick",
    "side": "P",
    "name": "Turbo charge",
    "cost": 2,
    "rarity": "L",
    "emoji": "🏎️⚡",
    "text": "Double the Atk of all pigs this round."
  },
  "warhog": {
    "type": "unit",
    "side": "P",
    "name": "Warhog",
    "cost": 2,
    "rarity": "L",
    "emoji": "🐗",
    "text": "After another pig attacks, deal -1 Hp to any birds in this lane.",
    "atk": 2,
    "hp": 3
  },
  "apple_vendor_pig": {
    "type": "unit",
    "side": "P",
    "name": "Apple vendor pig",
    "cost": 3,
    "rarity": "L",
    "emoji": "🍎",
    "text": "Play: gain +2 snouts this round only.",
    "atk": 3,
    "hp": 2
  },
  "bomb_patch": {
    "type": "trick",
    "side": "P",
    "name": "Bomb patch",
    "cost": 3,
    "rarity": "L",
    "emoji": "💣🩹",
    "text": "If there is a pig, deal -3 Hp to everything."
  },
  "the_superweapon": {
    "type": "sigil",
    "side": "P",
    "name": "The Superweapon",
    "cost": 3,
    "rarity": "L",
    "emoji": "⚡🛰️",
    "text": "Rally: deal -2 Hp to target bird, then increase the damage this deals by 1.",
    "sigilType": "countdown",
    "countdown": 4
  },
  "copypig": {
    "type": "unit",
    "side": "P",
    "name": "Copypig",
    "cost": 3,
    "rarity": "L",
    "emoji": "📋",
    "text": "Play: gain the traits and abilities of a different target pig and trigger its Play: ability.",
    "atk": 2,
    "hp": 3
  },
  "dark_knight": {
    "type": "unit",
    "side": "P",
    "name": "Dark knight",
    "cost": 3,
    "rarity": "L",
    "emoji": "🌑🛡️",
    "text": "When this attacks the Nest, deal -3 Hp to the Nest.",
    "atk": 2,
    "hp": 4
  },
  "front_line": {
    "type": "trick",
    "side": "P",
    "name": "Front line",
    "cost": 3,
    "rarity": "L",
    "emoji": "🪖🪖",
    "text": "Make a 2|2 pig in front of each bird."
  },
  "helmet_pig_galvatron": {
    "type": "unit",
    "side": "P",
    "name": "Helmet pig as Galvatron",
    "cost": 3,
    "rarity": "L",
    "emoji": "🟣🤖",
    "text": "Play: move target pig, then it does a bonus attack.",
    "atk": 2,
    "hp": 1
  },
  "pig_plot_potion": {
    "type": "trick",
    "side": "P",
    "name": "Pig plot potion",
    "cost": 3,
    "rarity": "L",
    "emoji": "🧪🧠",
    "text": "Take control of target bird with 2 Atk or less this round. (Put it on your side as a pig.)"
  },
  "professor_pig": {
    "type": "unit",
    "side": "P",
    "name": "Professor pig",
    "cost": 3,
    "rarity": "L",
    "emoji": "👨‍🏫",
    "text": "The Castle can't take more than 1 damage at a time.",
    "atk": 3,
    "hp": 3
  },
  "chemist_pig": {
    "type": "unit",
    "side": "P",
    "name": "Chemist pig",
    "cost": 4,
    "rarity": "L",
    "emoji": "⚗️",
    "text": "Adjacent pigs have Piercing.",
    "atk": 2,
    "hp": 4
  },
  "dynamite_pig": {
    "type": "unit",
    "side": "P",
    "name": "Dynamite pig",
    "cost": 4,
    "rarity": "L",
    "emoji": "🧨🐷",
    "text": "When you play a Trick, deal -2 Hp to the lowest Hp enemy.",
    "atk": 2,
    "hp": 4
  },
  "gardener_pig": {
    "type": "unit",
    "side": "P",
    "name": "Gardener pig",
    "cost": 4,
    "rarity": "L",
    "emoji": "🪴🐷",
    "text": "Play: give target Sigil +1 countdown, -1 countdown, +1 charge, or -1 charge.",
    "atk": 4,
    "hp": 3
  },
  "king_pig_as_bluedegon": {
    "type": "unit",
    "side": "P",
    "name": "King Pig as Bludgeon",
    "cost": 4,
    "rarity": "L",
    "emoji": "💀🤖",
    "text": "Play: pigs cost 3 snouts less this round, but not less than 1 snout.",
    "atk": 2,
    "hp": 2
  },
  "necromancer": {
    "type": "unit",
    "side": "P",
    "name": "Necromancer",
    "cost": 4,
    "rarity": "L",
    "emoji": "💀🔮",
    "text": "Play: put a pig from your discard pile into your hand.",
    "atk": 4,
    "hp": 3
  },
  "queen_pig": {
    "type": "unit",
    "side": "P",
    "name": "Queen pig",
    "cost": 4,
    "rarity": "L",
    "emoji": "👸🐷",
    "text": "Up to 3 unspent snouts carry over to the next round.",
    "atk": 4,
    "hp": 4
  },
  "tie_fighter": {
    "type": "unit",
    "side": "P",
    "name": "TIE Fighter",
    "cost": 4,
    "rarity": "L",
    "emoji": "⬛✈️",
    "text": "The first time this attacks the Nest each round, move this.",
    "atk": 3,
    "hp": 6
  },
  "ultra_fat_pig": {
    "type": "unit",
    "side": "P",
    "name": "Ultra fat pig",
    "cost": 4,
    "rarity": "L",
    "emoji": "🐳🐷",
    "text": "When adjacent birds attack, they attack this instead.",
    "atk": 4,
    "hp": 5,
    "traits": [
      "shielded"
    ]
  },
  "landfill": {
    "type": "sigil",
    "side": "P",
    "name": "Landfill",
    "cost": 5,
    "rarity": "L",
    "emoji": "🗑️⛰️",
    "text": "Rally: discard your hand, then draw 4 cards.",
    "sigilType": "countdown",
    "countdown": 4
  },
  "jetpack_pig": {
    "type": "unit",
    "side": "P",
    "name": "Jetpack pig",
    "cost": 5,
    "rarity": "L",
    "emoji": "🚀🎒",
    "text": "Finale: deal -4 Hp to any target.",
    "atk": 4,
    "hp": 4
  },
  "octopus_pig": {
    "type": "unit",
    "side": "P",
    "name": "Octopus pig",
    "cost": 5,
    "rarity": "L",
    "emoji": "🐙🐷",
    "text": "Play: if your deck has no cards, you win the game.",
    "atk": 5,
    "hp": 5
  },
  "primeval_frost_hog": {
    "type": "unit",
    "side": "P",
    "name": "Primeval Frost hog",
    "cost": 5,
    "rarity": "L",
    "emoji": "🦣❄️",
    "text": "After this attacks, stun it next round.",
    "atk": 8,
    "hp": 8
  },
  "ufo": {
    "type": "unit",
    "side": "P",
    "name": "UFO",
    "cost": 5,
    "rarity": "L",
    "emoji": "🛸👽",
    "text": "Play and Finale: make a 3|2 pig.",
    "atk": 3,
    "hp": 2
  },
  "chef_pig_soundwave": {
    "type": "unit",
    "side": "P",
    "name": "Chef pig as Soundwave",
    "cost": 6,
    "rarity": "L",
    "emoji": "📻🤖",
    "text": "Pig Tricks cost 3 snouts less, but not less than 1 snout.",
    "atk": 5,
    "hp": 6
  },
  "demonic_wizpig": {
    "type": "unit",
    "side": "P",
    "name": "Demonic Wizpig",
    "cost": 6,
    "rarity": "L",
    "emoji": "😈🧙‍♂️",
    "text": "This can't drop below 1 Hp while there is a different pig.",
    "atk": 6,
    "hp": 6
  },
  "zeta": {
    "type": "unit",
    "side": "P",
    "name": "Zeta",
    "cost": 6,
    "rarity": "L",
    "emoji": "❄️🦅",
    "text": "Rally: deal -5 Hp to any target.",
    "atk": 4,
    "hp": 6
  },
  "king_pig": {
    "type": "unit",
    "side": "P",
    "name": "King pig",
    "cost": 7,
    "rarity": "L",
    "emoji": "👑🐷",
    "text": "Play: your next card costs the Castle's Hp instead of snouts.",
    "atk": 6,
    "hp": 6
  },
  "the_pork_star": {
    "type": "sigil",
    "side": "P",
    "name": "The Pork Star",
    "cost": 7,
    "rarity": "L",
    "emoji": "🌑⭐",
    "text": "Quest: spend 7 snouts or more on a card, 3 times. Reward: you win the game.",
    "sigilType": "quest",
    "countdown": "∞"
  },
  "call_undead": {
    "type": "trick",
    "side": "P",
    "name": "Call undead",
    "cost": 8,
    "rarity": "L",
    "emoji": "🪦📣",
    "text": "Summon a pig from your discard pile. Make a copy of it."
  },
  "call_in_full": {
    "type": "trick",
    "side": "P",
    "name": "Call in full",
    "cost": 9,
    "rarity": "L",
    "emoji": "📯🪖",
    "text": "Make 4 4|3 pigs."
  },
  "lard_vader": {
    "type": "unit",
    "side": "P",
    "name": "Lard Vader",
    "cost": 14,
    "rarity": "L",
    "emoji": "🖤⚔️",
    "text": "This costs 1 snout less per each Hp the Castle has lost.",
    "atk": 6,
    "hp": 6
  },
  "survival_of_the_fittest": {
    "type": "trick",
    "side": "P",
    "name": "Survival of the fittest",
    "cost": 4,
    "rarity": "L",
    "emoji": "🦴⚔️",
    "text": "Destroy all birds and pigs with less Atk than target pig."
  }
};
