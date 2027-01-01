/**
 * Angry Birds & Bad Piggies — Canonical Card Expansion Release Years
 *
 * Covers all 590 collectible V3 cards ('17–'25) plus V4 renames and historical
 * spelling aliases. New V4 expansion cards default to "'27"; "'26" is available
 * in the Card Designer.
 *
 * Breakdown by year (590 total — 295 Birds, 295 Pigs):
 *   '17:  19 (11 Birds,  8 Pigs)
 *   '18:  44 (18 Birds, 26 Pigs)
 *   '19:  71 (33 Birds, 38 Pigs)
 *   '20: 151 (74 Birds, 77 Pigs)
 *   '21:  39 (22 Birds, 17 Pigs)
 *   '22: 155 (83 Birds, 72 Pigs)
 *   '23:  46 (21 Birds, 25 Pigs)
 *   '24:   2 ( 0 Birds,  2 Pigs)
 *   '25:  63 (33 Birds, 30 Pigs)
 */

export type ExpansionYear =
  | "'17"
  | "'18"
  | "'19"
  | "'20"
  | "'21"
  | "'22"
  | "'23"
  | "'24"
  | "'25"
  | "'26"
  | "'27";

export const EXPANSION_YEARS: readonly ExpansionYear[] = [
  "'17", "'18", "'19", "'20", "'21", "'22", "'23", "'24", "'25", "'26", "'27",
] as const;

export const DEFAULT_EXPANSION_YEAR: ExpansionYear = "'27";

/**
 * Normalizes card names so lookup is resilient to capitalization, diacritics
 * (Peckmé Amidala), apostrophes (Capt'n, Ship's Kobold), Transformers "," vs
 * "as" formatting, hyphens, and "&" vs "and".
 */
export function normalizeExpansionKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\bas\b/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Canonical release year map for all 590 V3 collectible cards, grouped
 * chronologically by expansion year and split into Birds / Pigs.
 */
export const EXPANSION_YEAR_BY_NAME: Readonly<Record<string, ExpansionYear>> = {
  // ===========================================================================
  // 2017 — Original 20 Basic Cards & Early Concepts (19: 11 Birds, 8 Pigs)
  // ===========================================================================
  // Birds (11)
  "Blues": "'17",
  "Bomb": "'17",
  "Bubbles": "'17",
  "Chuck": "'17",
  "Flock power": "'17",
  "Hal": "'17",
  "Matilda": "'17",
  "Red": "'17",
  "Regrowth": "'17",
  "Silver": "'17",
  "Terence": "'17",
  // Pigs (8)
  "Bird flu": "'17",
  "Flash bomb": "'17",
  "Foreman pig": "'17",
  "Helmet pig": "'17",
  "Pig": "'17",
  "Poached eggs": "'17",
  "Servant pig": "'17",
  "Treasure chest": "'17",

  // ===========================================================================
  // 2018 — Angry Birds Heroes Version 4 (44: 18 Birds, 26 Pigs)
  // ===========================================================================
  // Birds (18)
  "Billy": "'18",
  "C-3PYOLK": "'18",
  "Cordon Bleugh": "'18",
  "Egg bomb": "'18",
  "Hammer": "'18",
  "Hatchery": "'18",
  "Hatchling": "'18",
  "Hot chili": "'18",
  "Ice bird": "'18",
  "Jay, Jake, & Jim": "'18",
  "Luca": "'18",
  "Petunia": "'18",
  "Power potion": "'18",
  "R2-EGG2": "'18",
  "Space Bomb": "'18",
  "Spiky, fiery boulder": "'18",
  "Stella": "'18",
  "Timothy": "'18",
  // Pigs (26)
  "Angry pig": "'18",
  "Astro pig": "'18",
  "Balloon pig": "'18",
  "Beamer pig": "'18",
  "Calvin Swine": "'18",
  "Chef pig": "'18",
  "Chemist pig": "'18",
  "Chronicler pig": "'18",
  "Construction pig": "'18",
  "Cross portal": "'18",
  "Crystal pig": "'18",
  "Dynamite": "'18",
  "Glass, wood, & TNT": "'18",
  "Golden pig": "'18",
  "Large pig": "'18",
  "Magician pig": "'18",
  "Mass explosion": "'18",
  "Porkchop express": "'18",
  "Portal technician": "'18",
  "Ross": "'18",
  "Small pig": "'18",
  "Snowball pig": "'18",
  "Summon": "'18",
  "TNTs": "'18",
  "Trampoline": "'18",
  "Umbrella pig": "'18",

  // ===========================================================================
  // 2019 — Version 5 & Physical Index Cards (71: 33 Birds, 38 Pigs)
  // ===========================================================================
  // Birds (33)
  "Avenger": "'19",
  "Birdquake": "'19",
  "Blizzard": "'19",
  "Carbonite Ham solo": "'19",
  "Choose your bird": "'19",
  "Dahlia": "'19",
  "Didgeridork": "'19",
  "Flock of birds": "'19",
  "Golden Duck": "'19",
  "Ham solo": "'19",
  "King sling": "'19",
  "Leonard": "'19",
  "Off course": "'19",
  "Piggy McCool": "'19",
  "Poppy": "'19",
  "Portal Network": "'19",
  "Royal Aid": "'19",
  "Samantha": "'19",
  "Scary Red": "'19",
  "Shockwave bomb": "'19",
  "Shroud of anger": "'19",
  "Sir Bomb of Hamelot": "'19",
  "Sling scope": "'19",
  "Space Blues": "'19",
  "Space Chuck": "'19",
  "Space Egg": "'19",
  "Space Red": "'19",
  "Space Terence": "'19",
  "Vincent": "'19",
  "Will": "'19",
  "Willow": "'19",
  "Wingman": "'19",
  "Zoe": "'19",
  // Pigs (38)
  "Apple vendor pig": "'19",
  "Arena pig": "'19",
  "Baby pig": "'19",
  "Call aid": "'19",
  "Disguise": "'19",
  "Doctor pig": "'19",
  "Egg thief": "'19",
  "El Porkador": "'19",
  "Fire pig": "'19",
  "Forest pigmies": "'19",
  "Gale": "'19",
  "Giant Muscle pig": "'19",
  "Guard pigs": "'19",
  "Jetpack pig": "'19",
  "Little turret": "'19",
  "Mechanic pig": "'19",
  "Muscle pig": "'19",
  "Necromancer": "'19",
  "Night vision goggles": "'19",
  "Piggy air force": "'19",
  "Pigtrooper": "'19",
  "Plunger gun pig": "'19",
  "Police pigs": "'19",
  "Porko": "'19",
  "Postman pig": "'19",
  "Professor pig": "'19",
  "Retractable Net": "'19",
  "Revitalization": "'19",
  "Royal bomb": "'19",
  "Shaman": "'19",
  "Ship's Kobold": "'19",
  "Space pig": "'19",
  "Stick pig": "'19",
  "TIE Fighter": "'19",
  "UFO": "'19",
  "Umbrella Ziplines": "'19",
  "Zeta": "'19",
  "Zombie pig": "'19",

  // ===========================================================================
  // 2020 — Version 7, Rio, Star Wars & V7.5 (151: 74 Birds, 77 Pigs)
  // ===========================================================================
  // Birds (74)
  "Allaka-BAM": "'20",
  "Arianna": "'20",
  "Bard": "'20",
  "Battle cry": "'20",
  "Berserker": "'20",
  "Blu": "'20",
  "Blu and Jewel": "'20",
  "Bowcaster": "'20",
  "Call in the flock": "'20",
  "Cannoneer": "'20",
  "Captain Namaka": "'20",
  "Chain Lightning": "'20",
  "Chewbirdca": "'20",
  "Coach Chuck": "'20",
  "Criminal Bomb": "'20",
  "Criminal Chuck": "'20",
  "Decoy egg": "'20",
  "Eagle's sardine": "'20",
  "Egg": "'20",
  "Enrage": "'20",
  "Fired up Chuck": "'20",
  "Flood": "'20",
  "Flood of hatchlings": "'20",
  "Gardening Terence": "'20",
  "Gate crasher": "'20",
  "Giant growth": "'20",
  "Gnome": "'20",
  "Golden Chili": "'20",
  "Golden egg": "'20",
  "Heroic strike": "'20",
  "Hockey Matilda": "'20",
  "Illusionist": "'20",
  "Jar Jar Wings": "'20",
  "Kit Fisto": "'20",
  "Knight": "'20",
  "Lake of wisdom": "'20",
  "Lake of wizz": "'20",
  "Lando Birdissan": "'20",
  "Lily": "'20",
  "Luiz": "'20",
  "Magician Blues": "'20",
  "Marksmen": "'20",
  "Master Yoda": "'20",
  "Mating season": "'20",
  "Mighty eagle": "'20",
  "Mighty Falcon": "'20",
  "Moa Windu": "'20",
  "Obi-Wan Kaboomi": "'20",
  "Pet Blue": "'20",
  "Pink potion": "'20",
  "Priestess": "'20",
  "Princess Leia": "'20",
  "Quail-Gon Jinn": "'20",
  "Rage chili": "'20",
  "Redkin Skywalker": "'20",
  "Revive": "'20",
  "Rogues": "'20",
  "Samba bird": "'20",
  "Sea dog": "'20",
  "Sharp beaks": "'20",
  "Skateboard Blues": "'20",
  "Skateboard Red": "'20",
  "Slow-mo Chuck": "'20",
  "Smoke bomb": "'20",
  "Space Bubbles": "'20",
  "Space Eagle": "'20",
  "Space Wingman": "'20",
  "Speed Chuck": "'20",
  "Stone guard": "'20",
  "Super seeds": "'20",
  "Swimming Red": "'20",
  "Tony": "'20",
  "Tricksters": "'20",
  "Very angry": "'20",
  // Pigs (77)
  "Alien pig": "'20",
  "Ambush": "'20",
  "AT-AT": "'20",
  "Balanced pigs": "'20",
  "Banshee": "'20",
  "Big boss": "'20",
  "Biker scout": "'20",
  "Bird catcher": "'20",
  "Black Ninja": "'20",
  "Black storm": "'20",
  "Blue potion": "'20",
  "Boom pig": "'20",
  "Boss blimp": "'20",
  "Brute": "'20",
  "Bubble": "'20",
  "Cabbage": "'20",
  "Call in full": "'20",
  "Controller space pig": "'20",
  "Count Dodo": "'20",
  "Darth Moar": "'20",
  "Demonic Transform": "'20",
  "Demonic Wizpig": "'20",
  "Desert pig": "'20",
  "Dynamites": "'20",
  "Emperor Piglatine": "'20",
  "Farmer pig": "'20",
  "Fat pig": "'20",
  "Ghost": "'20",
  "Grand Moff Tarkin": "'20",
  "Hambo": "'20",
  "Handsome pig": "'20",
  "Helipig": "'20",
  "Imperial guard": "'20",
  "Ironclad": "'20",
  "Jabba the Hog": "'20",
  "Jango Fatt": "'20",
  "King pig": "'20",
  "King smack XXL": "'20",
  "Lick": "'20",
  "Lumber pig": "'20",
  "Marble loot crate": "'20",
  "Matey": "'20",
  "Night of the living pork": "'20",
  "Ninja master": "'20",
  "Overwhelm": "'20",
  "Piggy sub": "'20",
  "Pigiana Jones": "'20",
  "Pigmy shooters": "'20",
  "Pirate": "'20",
  "Plunger bow": "'20",
  "Poison cloud": "'20",
  "Primeval Frost hog": "'20",
  "Prince Porky": "'20",
  "Pumpkin pig": "'20",
  "Pyropig": "'20",
  "Red Ninja": "'20",
  "Rogue": "'20",
  "Rogue leader": "'20",
  "Royal guard (Epic)": "'20",
  "Scrap machine": "'20",
  "Scuba pig": "'20",
  "Snow pig": "'20",
  "Snowtrooper": "'20",
  "Super glue": "'20",
  "Swimmer pig": "'20",
  "Sword spirit": "'20",
  "Test piggy": "'20",
  "The Pork Star": "'20",
  "TIE Fighter pilot": "'20",
  "Tiny snow pig": "'20",
  "TNT": "'20",
  "Turbo charge": "'20",
  "Tusken Raider": "'20",
  "Wealthy rogue": "'20",
  "Wizpig": "'20",
  "Zam Weasel": "'20",
  "Zombie Knight": "'20",

  // ===========================================================================
  // 2021 — Version 8 (39: 22 Birds, 17 Pigs)
  // ===========================================================================
  // Birds (22)
  "Altruistic Matilda": "'21",
  "Arena Terence": "'21",
  "Blues, Bluestreak": "'21",
  "Chuck, Bumblebee": "'21",
  "Eggbot": "'21",
  "Hal as Grimlock": "'21",
  "Hard blow": "'21",
  "Hatchling Bomb": "'21",
  "Hatchling Chuck": "'21",
  "Hatchling Red": "'21",
  "Hatchling Silver": "'21",
  "Hatchling Stella": "'21",
  "Matilda's medicine": "'21",
  "Off duty Red": "'21",
  "Prankster Blues": "'21",
  "Quick Draw": "'21",
  "Red, Optimus Prime": "'21",
  "Santa Terence": "'21",
  "Sleeping Terence": "'21",
  "Terence as Heatwave": "'21",
  "Waiter Chuck": "'21",
  "Whip up": "'21",
  // Pigs (17)
  "Age race": "'21",
  "Announcer pig": "'21",
  "Guard knight": "'21",
  "Happy birthday!": "'21",
  "King Pig as Bludgeon": "'21",
  "Lancer": "'21",
  "Large pig, Skywarp": "'21",
  "Lightning pig": "'21",
  "Ninja bowman": "'21",
  "Pig, Starscream": "'21",
  "Pirate veteran": "'21",
  "Sabotage": "'21",
  "Small pig, Thundercracker": "'21",
  "Ultra fat pig": "'21",
  "Vigorous training": "'21",
  "Witch pig": "'21",
  "Wooden loot crate": "'21",

  // ===========================================================================
  // 2022 — Angry Birds & Bad Piggies V1 (155: 83 Birds, 72 Pigs)
  // ===========================================================================
  // Birds (83)
  "Ambush Matilda": "'22",
  "Aura of Fortitude": "'22",
  "Bad hair Chuck": "'22",
  "Beatrice": "'22",
  "Blowtorch": "'22",
  "Bomb, Drift": "'22",
  "Boulder bros": "'22",
  "Bubbles, Jazz": "'22",
  "Butterfly": "'22",
  "Capt'n": "'22",
  "Charged Bomb": "'22",
  "Charged Chuck": "'22",
  "Charged Matilda": "'22",
  "Charged Red": "'22",
  "Chuck's fans": "'22",
  "Cleric": "'22",
  "Cobalt Plateaus": "'22",
  "Courtney": "'22",
  "Defend": "'22",
  "Destruct-o-meter": "'22",
  "Dogzilla": "'22",
  "Dramatic entrance": "'22",
  "Dramatic return": "'22",
  "Dream cloud": "'22",
  "Druid": "'22",
  "Duel of honor": "'22",
  "Duplication station": "'22",
  "Dylan": "'22",
  "Egg of wonders": "'22",
  "Energize": "'22",
  "Energonicons": "'22",
  "Fake Chuck": "'22",
  "Frost savage": "'22",
  "Gaia": "'22",
  "Gary": "'22",
  "Guardian": "'22",
  "Harvey": "'22",
  "Homing bird": "'22",
  "Jumbled Hatchlings": "'22",
  "Lightning bird": "'22",
  "Mage": "'22",
  "Matilda, Nautica": "'22",
  "Mighty Basketball": "'22",
  "Mighty dragon": "'22",
  "Mighty Eagle's mountain": "'22",
  "Mighty eagle, Alpha trion": "'22",
  "Minimize": "'22",
  "Mirror image": "'22",
  "Mirror reflection": "'22",
  "Monster Chuck": "'22",
  "Monster Red": "'22",
  "Noble sacrifice": "'22",
  "Nursery": "'22",
  "Off duty Matilda": "'22",
  "Old Nesting Burrows": "'22",
  "Orange potion": "'22",
  "Paladin": "'22",
  "Princess": "'22",
  "Rainbird": "'22",
  "Samurai": "'22",
  "Scouting Blues": "'22",
  "Silver, Windblade": "'22",
  "Skulkers": "'22",
  "Smash hard": "'22",
  "Smash soft": "'22",
  "Snapping flower": "'22",
  "Spies": "'22",
  "Statue of Mighty Eagle": "'22",
  "Stella, Arcee": "'22",
  "Sugar-rushed Bubbles": "'22",
  "Summoning stone": "'22",
  "Super bomb": "'22",
  "Swimming Terence": "'22",
  "Teleporting Terence": "'22",
  "The bird that cried pig": "'22",
  "Thunder Chuck": "'22",
  "Thunderbird": "'22",
  "TNT drop": "'22",
  "Treasure hunters": "'22",
  "Truculent Red": "'22",
  "Vengeful crest": "'22",
  "Witch": "'22",
  "Wizard": "'22",
  // Pigs (72)
  "Agent pig": "'22",
  "Air force ramp": "'22",
  "Apprentice": "'22",
  "Assembly line": "'22",
  "Bat pig": "'22",
  "Bomb patch": "'22",
  "Bombina": "'22",
  "Burping pig": "'22",
  "Cabbage pig": "'22",
  "Captain Redbeard": "'22",
  "Chef pig, Soundwave": "'22",
  "Chieftain": "'22",
  "Clam pig": "'22",
  "Crackdown": "'22",
  "Crash Landing": "'22",
  "Crocodile pigs": "'22",
  "Dancing pigs": "'22",
  "Dark knight": "'22",
  "Dark shaman": "'22",
  "DJ pig": "'22",
  "Eagle detector": "'22",
  "El Porkado": "'22",
  "Emblem of the Underdog": "'22",
  "Emergency Provisions": "'22",
  "Energy drain": "'22",
  "Epic Sax pig": "'22",
  "Farting pig": "'22",
  "Feed the King": "'22",
  "Firecrackers": "'22",
  "Firefighter pigs": "'22",
  "Foreman pig, Lockdown": "'22",
  "Front line": "'22",
  "Frozen Primeval": "'22",
  "Gardener pig": "'22",
  "Graveyard": "'22",
  "Helmet pig, Galvatron": "'22",
  "Iceball": "'22",
  "Jester pig": "'22",
  "Knight pig": "'22",
  "Leprechaun pig": "'22",
  "Little ninja": "'22",
  "Magnet": "'22",
  "Marine knight": "'22",
  "Minion leader": "'22",
  "Minion pig": "'22",
  "Missile strike": "'22",
  "Octopus pig": "'22",
  "Painter pig": "'22",
  "Pig city": "'22",
  "Pig drone": "'22",
  "Pig pen": "'22",
  "Pig plot potion": "'22",
  "Pig snot": "'22",
  "Piggy bank": "'22",
  "Pirate captain": "'22",
  "Porcula": "'22",
  "Porkatron": "'22",
  "Protect": "'22",
  "Reckless pig": "'22",
  "Slappy-go-lucky": "'22",
  "Snail pig": "'22",
  "Snowy mountains": "'22",
  "Soldier pig": "'22",
  "Superpork": "'22",
  "Taco": "'22",
  "Tentacle": "'22",
  "The Push-button": "'22",
  "The Toothswinger": "'22",
  "Trash collector pig": "'22",
  "Trojan egg": "'22",
  "Trumpet pigs": "'22",
  "Weaken": "'22",

  // ===========================================================================
  // 2023 — Version 2 Part 1 (46: 21 Birds, 25 Pigs)
  // ===========================================================================
  // Birds (21)
  "Betrayal": "'23",
  "Blue Padawan": "'23",
  "Blue Squadron": "'23",
  "Chain reaction!": "'23",
  "Chill Blues": "'23",
  "Circus Blues": "'23",
  "Dagobah": "'23",
  "Gardening Matilda": "'23",
  "Jewel": "'23",
  "Melody": "'23",
  "Mighty Eagle's dojo": "'23",
  "Ninja Chuck": "'23",
  "Peckmé Amidala": "'23",
  "Rocket bird": "'23",
  "Second life": "'23",
  "Sleepwalking Bomb": "'23",
  "Sweets of doom": "'23",
  "Tatooine": "'23",
  "Telebird": "'23",
  "Toy hogger Terence": "'23",
  "Wicket": "'23",
  // Pigs (25)
  "Alien TNT": "'23",
  "AT-ST": "'23",
  "Battle droid": "'23",
  "Bounty": "'23",
  "Call undead": "'23",
  "Ceremony pig": "'23",
  "Copypig": "'23",
  "Dynamite pig": "'23",
  "Emblem of Resilience": "'23",
  "Flying search pig": "'23",
  "General Grunter": "'23",
  "Greedork": "'23",
  "Host pig": "'23",
  "Imperial Probe Droid": "'23",
  "Join the Pork side": "'23",
  "Lard Vader": "'23",
  "Leech": "'23",
  "Mynhogs": "'23",
  "Pharaoh pig": "'23",
  "Poltergeist": "'23",
  "Righty": "'23",
  "Royal guard": "'23",
  "Test site": "'23",
  "TNT rocket": "'23",
  "Warhog": "'23",

  // ===========================================================================
  // 2024 — Version 2 Part 2 (2: 0 Birds, 2 Pigs)
  // ===========================================================================
  // Pigs (2)
  "Dance party": "'24",
  "The Superweapon": "'24",

  // ===========================================================================
  // 2025 — Version 3 (63: 33 Birds, 30 Pigs)
  // ===========================================================================
  // Birds (33)
  "Anger management": "'25",
  "Avian Academy": "'25",
  "Chemical spill": "'25",
  "Cloud city": "'25",
  "Dragon leaflet": "'25",
  "Egg Blues": "'25",
  "Fire orb": "'25",
  "Flower sprouts": "'25",
  "Gordon": "'25",
  "Hazel": "'25",
  "Hot sauce": "'25",
  "Hoth": "'25",
  "Jo": "'25",
  "Leif": "'25",
  "Medic Red": "'25",
  "Mighty Eagle's sword": "'25",
  "Red, the hero": "'25",
  "Rolling cabbage": "'25",
  "Ruby": "'25",
  "Scary Blues": "'25",
  "Scary Bomb": "'25",
  "Scary Chuck": "'25",
  "Scary Matilda": "'25",
  "Scary Terence": "'25",
  "Secret meeting": "'25",
  "Shooting star": "'25",
  "Soccer boy": "'25",
  "Speed dating": "'25",
  "Striped bird": "'25",
  "The Cellar of Dynamite": "'25",
  "The Eggspark": "'25",
  "The Mighty Eagle song": "'25",
  "Toy Slingshot": "'25",
  // Pigs (30)
  "Band pigs": "'25",
  "Bird trap": "'25",
  "Bunny pig": "'25",
  "Butler pig": "'25",
  "Cascading explosion": "'25",
  "Catapult": "'25",
  "City walls": "'25",
  "Dummy opera bird": "'25",
  "Egg pigs": "'25",
  "Energy surge": "'25",
  "Haunted claw": "'25",
  "Haunting spirits": "'25",
  "Herd mentality": "'25",
  "Hot dog vendor": "'25",
  "Jeweler pig": "'25",
  "Landfill": "'25",
  "Naval mine": "'25",
  "Old helmet pig": "'25",
  "Opera pig": "'25",
  "Piglantis": "'25",
  "Piglet": "'25",
  "Prisoner pig": "'25",
  "Queen pig": "'25",
  "Recruit": "'25",
  "Robo-tilda": "'25",
  "Salvage": "'25",
  "Scarecrow pig": "'25",
  "Shark pigs": "'25",
  "Toucan pig": "'25",
  "Window washer pig": "'25",

};

/**
 * V4 renames and historical V3 spreadsheet spelling variants so lookups match
 * cleanly across both V3 live data and V4 Preview overrides.
 */
export const EXPANSION_YEAR_ALIASES: Readonly<Record<string, ExpansionYear>> = {
  'Reinforcements': "'18", // V4 rename of Summon
  'Space bubble': "'20", // V4 rename of Bubble
  'Old Nesting Barrows': "'22", // V4 / Public spelling of Old Nesting Burrows
  'Swimming pig': "'20", // V4 balance doc spelling of Swimmer pig
  'Dahila': "'19", // Historical V3 sheet typo for Dahlia
  'Lenoard': "'19", // Historical V3 sheet typo for Leonard
  'Noble sacrafice': "'22", // Historical V3 sheet typo for Noble sacrifice
  'Preistess': "'20", // Historical V3 sheet typo for Priestess
  'Spiky, firey boulder': "'18", // Historical V3 sheet typo for Spiky, fiery boulder
  'Eagle dectector': "'22", // Historical V3 sheet typo for Eagle detector
  'Ship\'s Kobald': "'19", // Historical V3 sheet typo for Ship's Kobold
  'King Pig as Bluedegon': "'21", // Historical V3 sheet typo for King Pig as Bludgeon
};

const NORMALIZED_EXPANSION_LOOKUP: ReadonlyMap<string, ExpansionYear> = (() => {
  const map = new Map<string, ExpansionYear>();
  for (const [name, year] of Object.entries(EXPANSION_YEAR_BY_NAME)) {
    map.set(normalizeExpansionKey(name), year);
  }
  for (const [alias, year] of Object.entries(EXPANSION_YEAR_ALIASES)) {
    const key = normalizeExpansionKey(alias);
    if (!map.has(key)) map.set(key, year);
  }
  return map;
})();

export interface ExpansionLookupCard {
  name: string;
  cost?: number;
  token?: boolean;
  text?: string;
  traits?: readonly string[];
  lifesteal?: boolean;
  expansionYear?: ExpansionYear | string;
}

/**
 * Returns the expansion year badge (e.g. "'17"–"'25", "'27") for a card,
 * or `undefined` for token cards.
 *
 * Automatically disambiguates the two historical duplicate-name pairs:
 *   - Royal guard (Epic, 5-cost Shielded/Lifesteal) -> "'20" vs Royal guard (2-cost Boost) -> "'23"
 *   - Righty / 2-cost Grand Moff Tarkin -> "'23" vs 5-cost Grand Moff Tarkin -> "'20"
 */
export function getExpansionYear(
  card: ExpansionLookupCard | null | undefined,
  cardKey?: string,
): ExpansionYear | undefined {
  if (!card || card.token) return undefined;
  if (card.expansionYear && EXPANSION_YEARS.includes(card.expansionYear as ExpansionYear)) {
    return card.expansionYear as ExpansionYear;
  }

  const normName = normalizeExpansionKey(card.name);
  const normKey = cardKey ? normalizeExpansionKey(cardKey) : '';

  // Disambiguate Royal guard (2-cost '23) vs Royal guard (Epic) (5-cost '20)
  if (normName === 'royal guard' || normName === 'royal guard epic') {
    const isEpic =
      normName === 'royal guard epic' ||
      normKey.includes('epic') ||
      (typeof card.cost === 'number' && card.cost >= 5) ||
      card.lifesteal === true ||
      Boolean(card.traits?.some((t) => t.toLowerCase() === 'lifesteal')) ||
      Boolean(card.text && /lifesteal|give the castle that much/i.test(card.text));
    return isEpic ? "'20" : "'23";
  }

  // Disambiguate 2-cost Grand Moff Tarkin / Righty ('23) vs 5-cost Grand Moff Tarkin ('20)
  if (normName === 'grand moff tarkin') {
    const isTwoCost =
      normKey.includes('righty') ||
      normKey.includes('2') ||
      (typeof card.cost === 'number' && card.cost <= 3) ||
      Boolean(card.text && /react|2 cards per turn/i.test(card.text));
    return isTwoCost ? "'23" : "'20";
  }

  return (
    NORMALIZED_EXPANSION_LOOKUP.get(normName) ??
    (normKey ? NORMALIZED_EXPANSION_LOOKUP.get(normKey) : undefined) ??
    DEFAULT_EXPANSION_YEAR
  );
}
