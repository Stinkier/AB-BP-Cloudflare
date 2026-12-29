import type { Side } from '../game/cards';

/**
 * Self-contained manifest for all official Angry Birds & Bad Piggies MP3 audio.
 * Every file lives exclusively under /public/official-audio/ so deleting that
 * single folder cleanly removes all official audio with graceful fallbacks.
 */

export const OFFICIAL_AUDIO_BASE = '/official-audio';

export type SfxId =
  | 'coinflip'
  | 'coin_prize'
  | 'stun'
  | 'destroyed_1'
  | 'destroyed_2'
  | 'destroyed_3'
  | 'bird_destroyed'
  | 'pig_destroyed'
  | 'base_hit_1'
  | 'base_hit_2'
  | 'base_hit_3'
  | 'base_defeated'
  | 'bird_cheer_1'
  | 'bird_cheer_2'
  | 'bird_cheer_3'
  | 'pig_cheer_1'
  | 'pig_cheer_2'
  | 'pig_cheer_3'
  | 'thorns_trigger'
  | 'auracurse'
  | 'metal_damage_2'
  | 'metal_damage_3'
  | 'metal_hit_2'
  | 'metal_hit_3'
  | 'bubblebreak'
  | 'ui_dismiss'
  | 'ui_screen_in'
  | 'ui_screen_out'
  | 'ui_popup_enter'
  | 'ui_popup_leave'
  | 'ui_tab_select'
  | 'ui_gen_select'
  | 'ui_error'
  // Win / Draw fanfare sound effects (non-looping)
  | 'abc_birds_win_1'
  | 'abc_birds_win_2'
  | 'abs_birds_win_1'
  | 'abs_birds_win_2'
  | 'abc_pigs_win_1'
  | 'abc_pigs_win_2'
  | 'abs_pigs_win_1'
  | 'abs_pigs_win_2'
  | 'draw';

export type MusicId =
  // Main Menu Themes (14 tracks, looping)
  | 'angry_birds_theme'
  | 'angry_birds_trilogy_theme'
  | 'angry_birds_rio_1_theme'
  | 'angry_birds_rio_2_theme'
  | 'angry_birds_space_theme'
  | 'angry_birds_friends_theme'
  | 'angry_birds_star_wars_theme'
  | 'angry_birds_stella_theme'
  | 'angry_birds_2_theme'
  | 'angry_birds_blast_theme'
  | 'angry_birds_fight_theme'
  | 'angry_birds_transformers_theme'
  | 'angry_birds_epic_theme'
  | 'angry_birds_go_theme'
  // React themes (looping)
  | 'react_1'
  | 'react_2'
  | 'react_3'
  | 'react_4'
  // Deck Editor, Mulligan & Combat (looping)
  | 'the_hatchlings_match'
  | 'cake_race'
  | 'my_fluffy_friends'
  | 'building_contraptions'
  | 'new_pork_city'
  | 'intermission'
  // AB Epic
  | 'onwards_to_adventures'
  | 'camp_ca_caw'
  | 'tinker_titan'
  | 'moar_boars'
  | 'you_call_that_a_stick'
  | 'battle_of_birds_and_pigs'
  | 'polkabilly_porks'
  | 'king_pig_and_his_manic_minions'
  // AB Fight
  | 'bird_vs_pig_normal'
  | 'arena_normal'
  | 'dr_pigs_lab_normal'
  | 'bird_vs_bird_normal'
  | 'arena_battle'
  | 'dr_pigs_lab_battle'
  | 'bird_vs_bird_battle'
  | 'bird_vs_pig_battle'
  // AB Space
  | 'interstellar_interlude'
  | 'orbital_overlord_showdown'
  | 'planet_pursuit'
  // AB Transformers
  | 'the_battle_for_piggy_island'
  | 'unstoppable_robots'
  | 'autobirds_roll_out'
  | 'robots_chill_out'
  | 'eggbot_activity_detected'
  | 'through_the_pig_city'
  | 'the_desert_of_the_deceptihogs'
  // AB Evolution
  | 'the_buttcracker_suite'
  | 'where_egos_dare'
  | 'valley_of_the_wailing_wind'
  | 'grand_bacon_stomp'
  | 'a_dry_hump_in_the_desert'
  | 'pig_skin_mask'
  | 'dangling_the_fruits'
  // AB Pop
  | 'chest_of_treasure'
  | 'flapping_it_out'
  | 'willows_theme'
  | 'chilling_it'
  | 'splash_the_pig'
  | 'funky_porkcini'
  | 'lucas_secret'
  | 'spell_on_the_minions'
  // AB 2
  | 'eggchanted_woods'
  | 'over_the_cobalt'
  | 'piglantis_theme'
  | 'bamboo_dreams'
  | 'chirp_valley_rumble'
  | 'piggie_dilly_circus'
  | 'mount_pork'
  | 'fight_and_flight'
  // AB Go!
  | 'hot_streak'
  | 'lets_breeze_away'
  | 'races_high'
  | 'training'
  | 'rocky_roads'
  | 'boss_battle'
  | 'the_big_stunt'
  | 'cobalt_plateau';

export type SeriesId =
  | 'ab_epic'
  | 'ab_fight'
  | 'ab_space'
  | 'ab_transformers'
  | 'ab_evolution'
  | 'ab_pop'
  | 'ab_2'
  | 'ab_go';

export interface SfxAssetEntry {
  url: string;
  /** Calibrated active-RMS loudness multiplier targeting uniform -23 dBFS active SFX level */
  gain: number;
  /** Leading silence offset in seconds so audible onset aligns with animation frames */
  trimStartSec: number;
  /** Active non-silent duration in milliseconds for accurate SFX chaining */
  activeDurationMs: number;
}

export interface IntroGainProfile {
  /** Initial gain multiplier applied to the track's normalized gain at 0:00 */
  startMultiplier: number;
  /** Seconds to hold near startMultiplier before swelling up */
  holdSec: number;
  /** Seconds at which gain smoothly reaches 1.0x normalized gain */
  rampEndSec: number;
}

export interface MusicAssetEntry {
  url: string;
  /** Pre-measured EBU R128 loudness normalization multiplier targeting uniform -16 LUFS music level */
  gain: number;
  loop: boolean;
  /** Source game displayed in "Now playing: [Game] - [Title]" */
  game: string;
  /** Track title displayed in "Now playing: [Game] - [Title]" */
  title: string;
  /** Optional gentle opening envelope for tracks with very loud fanfare intros */
  introGainProfile?: IntroGainProfile;
}

export const SFX_MANIFEST: Record<SfxId, SfxAssetEntry> = {
  coinflip: { url: `${OFFICIAL_AUDIO_BASE}/sfx/coinflip.mp3`, gain: 0.62, trimStartSec: 0, activeDurationMs: 1724 },
  coin_prize: { url: '/assets/aistudio/Wheeloffortune_Mainprize_df502b81.mp3', gain: 0.45, trimStartSec: 0.024, activeDurationMs: 1230 },
  stun: { url: `${OFFICIAL_AUDIO_BASE}/sfx/stun.mp3`, gain: 0.54, trimStartSec: 0.036, activeDurationMs: 1410 },
  destroyed_1: { url: `${OFFICIAL_AUDIO_BASE}/sfx/destroyed-1.mp3`, gain: 0.43, trimStartSec: 0, activeDurationMs: 1295 },
  destroyed_2: { url: `${OFFICIAL_AUDIO_BASE}/sfx/destroyed-2.mp3`, gain: 0.47, trimStartSec: 0, activeDurationMs: 1327 },
  destroyed_3: { url: `${OFFICIAL_AUDIO_BASE}/sfx/destroyed-3.mp3`, gain: 0.35, trimStartSec: 0, activeDurationMs: 999 },
  bird_destroyed: { url: `${OFFICIAL_AUDIO_BASE}/sfx/bird-destroyed.mp3`, gain: 0.60, trimStartSec: 0, activeDurationMs: 539 },
  pig_destroyed: { url: `${OFFICIAL_AUDIO_BASE}/sfx/pig-destroyed.mp3`, gain: 0.65, trimStartSec: 0, activeDurationMs: 624 },
  base_hit_1: { url: `${OFFICIAL_AUDIO_BASE}/sfx/base-hit-1.mp3`, gain: 0.52, trimStartSec: 0, activeDurationMs: 686 },
  base_hit_2: { url: `${OFFICIAL_AUDIO_BASE}/sfx/base-hit-2.mp3`, gain: 0.68, trimStartSec: 0, activeDurationMs: 637 },
  base_hit_3: { url: `${OFFICIAL_AUDIO_BASE}/sfx/base-hit-3.mp3`, gain: 0.58, trimStartSec: 0, activeDurationMs: 641 },
  base_defeated: { url: `${OFFICIAL_AUDIO_BASE}/sfx/base-defeated.mp3`, gain: 0.48, trimStartSec: 0, activeDurationMs: 1278 },
  bird_cheer_1: { url: `${OFFICIAL_AUDIO_BASE}/sfx/bird-cheer-1.mp3`, gain: 0.54, trimStartSec: 0, activeDurationMs: 1965 },
  bird_cheer_2: { url: `${OFFICIAL_AUDIO_BASE}/sfx/bird-cheer-2.mp3`, gain: 0.44, trimStartSec: 0, activeDurationMs: 1838 },
  bird_cheer_3: { url: `${OFFICIAL_AUDIO_BASE}/sfx/bird-cheer-3.mp3`, gain: 0.50, trimStartSec: 0, activeDurationMs: 1842 },
  pig_cheer_1: { url: `${OFFICIAL_AUDIO_BASE}/sfx/pig-cheer-1.mp3`, gain: 0.65, trimStartSec: 0.059, activeDurationMs: 877 },
  pig_cheer_2: { url: `${OFFICIAL_AUDIO_BASE}/sfx/pig-cheer-2.mp3`, gain: 0.58, trimStartSec: 0.056, activeDurationMs: 748 },
  pig_cheer_3: { url: `${OFFICIAL_AUDIO_BASE}/sfx/pig-cheer-3.mp3`, gain: 0.52, trimStartSec: 0.030, activeDurationMs: 718 },
  thorns_trigger: { url: `${OFFICIAL_AUDIO_BASE}/sfx/thorns-trigger.mp3`, gain: 0.65, trimStartSec: 0.033, activeDurationMs: 952 },
  auracurse: { url: `${OFFICIAL_AUDIO_BASE}/sfx/auracurse.mp3`, gain: 0.43, trimStartSec: 0.108, activeDurationMs: 1705 },
  metal_damage_2: { url: `${OFFICIAL_AUDIO_BASE}/sfx/metal-damage-2.mp3`, gain: 1.75, trimStartSec: 0, activeDurationMs: 825 },
  metal_damage_3: { url: `${OFFICIAL_AUDIO_BASE}/sfx/metal-damage-3.mp3`, gain: 0.52, trimStartSec: 0, activeDurationMs: 909 },
  metal_hit_2: { url: `${OFFICIAL_AUDIO_BASE}/sfx/metal-hit-2.mp3`, gain: 0.74, trimStartSec: 0, activeDurationMs: 823 },
  metal_hit_3: { url: `${OFFICIAL_AUDIO_BASE}/sfx/metal-hit-3.mp3`, gain: 0.72, trimStartSec: 0, activeDurationMs: 811 },
  bubblebreak: { url: `${OFFICIAL_AUDIO_BASE}/sfx/bubblebreak.mp3`, gain: 0.30, trimStartSec: 0.080, activeDurationMs: 320 },
  ui_dismiss: { url: '/assets/aistudio/Ui_Dismiss_725bd07c.mp3', gain: 0.62, trimStartSec: 0, activeDurationMs: 287 },
  ui_screen_in: { url: '/assets/aistudio/Ui_Energy_Bar_In_cd289f33.mp3', gain: 0.58, trimStartSec: 0, activeDurationMs: 684 },
  ui_screen_out: { url: '/assets/aistudio/Ui_Energy_Bar_Out_fd528b92.mp3', gain: 0.58, trimStartSec: 0, activeDurationMs: 864 },
  ui_popup_enter: { url: '/assets/aistudio/Ui_Gen_Popup_Enter_b82fad74.mp3', gain: 0.60, trimStartSec: 0, activeDurationMs: 549 },
  ui_popup_leave: { url: '/assets/aistudio/Ui_Gen_Popup_Leave_5d373e51.mp3', gain: 0.60, trimStartSec: 0, activeDurationMs: 679 },
  ui_tab_select: { url: '/assets/aistudio/Ui_Tab_Select_3fcc834f.mp3', gain: 0.58, trimStartSec: 0, activeDurationMs: 287 },
  ui_gen_select: { url: '/assets/aistudio/Ui_Gen_Select_e36cdeb0.mp3', gain: 0.60, trimStartSec: 0, activeDurationMs: 653 },
  ui_error: { url: '/assets/aistudio/Error_4b9ffc55.mp3', gain: 0.44, trimStartSec: 0.025, activeDurationMs: 759 },
  // Win / Draw fanfare sound effects (played on SFX bus)
  abc_birds_win_1: { url: `${OFFICIAL_AUDIO_BASE}/music/abc-birds-win-1.mp3`, gain: 1.58, trimStartSec: 0, activeDurationMs: 4441 },
  abc_birds_win_2: { url: `${OFFICIAL_AUDIO_BASE}/music/abc-birds-win-2.mp3`, gain: 1.62, trimStartSec: 0, activeDurationMs: 5407 },
  abs_birds_win_1: { url: `${OFFICIAL_AUDIO_BASE}/music/abs-birds-win-1.mp3`, gain: 0.36, trimStartSec: 0, activeDurationMs: 6408 },
  abs_birds_win_2: { url: `${OFFICIAL_AUDIO_BASE}/music/abs-birds-win-2.mp3`, gain: 0.40, trimStartSec: 0, activeDurationMs: 4500 },
  abc_pigs_win_1: { url: `${OFFICIAL_AUDIO_BASE}/music/abc-pigs-win-1.mp3`, gain: 1.10, trimStartSec: 0, activeDurationMs: 4859 },
  abc_pigs_win_2: { url: `${OFFICIAL_AUDIO_BASE}/music/abc-pigs-win-2.mp3`, gain: 1.47, trimStartSec: 0, activeDurationMs: 7105 },
  abs_pigs_win_1: { url: `${OFFICIAL_AUDIO_BASE}/music/abs-pigs-win-1.mp3`, gain: 1.29, trimStartSec: 0, activeDurationMs: 10404 },
  abs_pigs_win_2: { url: `${OFFICIAL_AUDIO_BASE}/music/abs-pigs-win-2.mp3`, gain: 1.06, trimStartSec: 0, activeDurationMs: 8352 },
  draw: { url: `${OFFICIAL_AUDIO_BASE}/music/draw.mp3`, gain: 0.56, trimStartSec: 0, activeDurationMs: 4598 },
};

export const UI_SFX_IDS: readonly SfxId[] = [
  'ui_dismiss',
  'ui_screen_in',
  'ui_screen_out',
  'ui_popup_enter',
  'ui_popup_leave',
  'ui_tab_select',
  'ui_gen_select',
  'ui_error',
];

export const GAME_OVER_SFX_IDS: readonly SfxId[] = [
  'abc_birds_win_1',
  'abc_birds_win_2',
  'abs_birds_win_1',
  'abs_birds_win_2',
  'abc_pigs_win_1',
  'abc_pigs_win_2',
  'abs_pigs_win_1',
  'abs_pigs_win_2',
  'draw',
];

export const MUSIC_MANIFEST: Record<MusicId, MusicAssetEntry> = {
  // Main Menu Themes (14 tracks)
  angry_birds_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-theme.mp3`,
    gain: 0.74,
    loop: true,
    game: 'Angry Birds Classic',
    title: 'Main Theme',
  },
  angry_birds_trilogy_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-trilogy-theme.mp3`,
    gain: 0.50,
    loop: true,
    game: 'Angry Birds Trilogy',
    title: 'Main Theme',
  },
  angry_birds_rio_1_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-rio-1-theme.mp3`,
    gain: 0.51,
    loop: true,
    game: 'Angry Birds Rio',
    title: 'Main Theme',
  },
  angry_birds_rio_2_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-rio-2-theme.mp3`,
    gain: 0.61,
    loop: true,
    game: 'Angry Birds Rio 2',
    title: 'Main Theme',
  },
  angry_birds_space_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-space-theme.mp3`,
    gain: 0.56,
    loop: true,
    game: 'Angry Birds Space',
    title: 'Main Theme',
  },
  angry_birds_friends_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-friends-theme.mp3`,
    gain: 1.11,
    loop: true,
    game: 'Angry Birds Friends',
    title: 'Main Theme',
  },
  angry_birds_star_wars_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-star-wars-theme.mp3`,
    gain: 0.40,
    loop: true,
    game: 'Angry Birds Star Wars',
    title: 'Main Theme',
    introGainProfile: { startMultiplier: 0.56, holdSec: 1.8, rampEndSec: 8.5 },
  },
  angry_birds_stella_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-stella-theme.mp3`,
    gain: 0.38,
    loop: true,
    game: 'Angry Birds Stella',
    title: 'Main Theme',
  },
  angry_birds_2_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-2-theme.mp3`,
    gain: 0.46,
    loop: true,
    game: 'Angry Birds 2',
    title: 'Main Theme',
  },
  angry_birds_blast_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-blast-theme.mp3`,
    gain: 0.99,
    loop: true,
    game: 'Angry Birds Blast!',
    title: 'Main Theme',
  },
  angry_birds_fight_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-fight-theme.mp3`,
    gain: 0.88,
    loop: true,
    game: 'Angry Birds Fight!',
    title: 'Main Theme',
  },
  angry_birds_transformers_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-transformers-theme.mp3`,
    gain: 0.45,
    loop: true,
    game: 'Angry Birds Transformers',
    title: 'Main Theme',
  },
  angry_birds_epic_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-epic-theme.mp3`,
    gain: 0.53,
    loop: true,
    game: 'Angry Birds Epic',
    title: 'Main Theme',
  },
  angry_birds_go_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/angry-birds-go-theme.mp3`,
    gain: 0.40,
    loop: true,
    game: 'Angry Birds Go!',
    title: 'Main Theme',
  },

  // React tracks
  react_1: {
    url: `${OFFICIAL_AUDIO_BASE}/music/react-1.mp3`,
    gain: 1.119,
    loop: true,
    game: 'Angry Birds Classic',
    title: "Red's Mighty Feathers BGM",
  },
  react_2: {
    url: `${OFFICIAL_AUDIO_BASE}/music/react-2.mp3`,
    gain: 3.162,
    loop: true,
    game: 'Angry Birds Classic',
    title: "Red's Mighty Feathers BGM",
  },
  react_3: {
    url: `${OFFICIAL_AUDIO_BASE}/music/react-3.mp3`,
    gain: 3.162,
    loop: true,
    game: 'Angry Birds Classic',
    title: "Red's Mighty Feathers BGM",
  },
  react_4: {
    url: `${OFFICIAL_AUDIO_BASE}/music/react-4.mp3`,
    gain: 2.799,
    loop: true,
    game: 'Angry Birds Classic',
    title: "Red's Mighty Feathers BGM",
  },

  // Deck Editor, Mulligan & Combat
  the_hatchlings_match: {
    url: `${OFFICIAL_AUDIO_BASE}/music/the-hatchlings-match.mp3`,
    gain: 0.701,
    loop: true,
    game: 'Angry Birds Match',
    title: 'The Hatchlings Match',
  },
  cake_race: {
    url: `${OFFICIAL_AUDIO_BASE}/music/cake-race.mp3`,
    gain: 0.801,
    loop: true,
    game: 'Bad Piggies',
    title: 'Cake Race',
  },
  my_fluffy_friends: {
    url: `${OFFICIAL_AUDIO_BASE}/music/my-fluffy-friends.mp3`,
    gain: 0.929,
    loop: true,
    game: 'Angry Birds Match',
    title: 'My Fluffy Friends',
  },
  building_contraptions: {
    url: `${OFFICIAL_AUDIO_BASE}/music/building-contraptions.mp3`,
    gain: 0.947,
    loop: true,
    game: 'Bad Piggies',
    title: 'Building Contraptions',
  },
  new_pork_city: {
    url: `${OFFICIAL_AUDIO_BASE}/music/new-pork-city.mp3`,
    gain: 0.689,
    loop: true,
    game: 'Angry Birds 2',
    title: 'New Pork City',
  },
  intermission: {
    url: `${OFFICIAL_AUDIO_BASE}/music/intermission.mp3`,
    gain: 1.122,
    loop: true,
    game: 'Angry Birds Evolution',
    title: 'Intermission',
  },

  // AB Epic
  onwards_to_adventures: {
    url: `${OFFICIAL_AUDIO_BASE}/music/onwards-to-adventures.mp3`,
    gain: 1.841,
    loop: true,
    game: 'Angry Birds Epic',
    title: 'Onwards to Adventures',
  },
  camp_ca_caw: {
    url: `${OFFICIAL_AUDIO_BASE}/music/camp-ca-caw.mp3`,
    gain: 1.035,
    loop: true,
    game: 'Angry Birds Epic',
    title: 'Camp Ca-caw',
  },
  tinker_titan: {
    url: `${OFFICIAL_AUDIO_BASE}/music/tinker-titan.mp3`,
    gain: 1.036,
    loop: true,
    game: 'Angry Birds Epic',
    title: 'Tinker Titan',
  },
  moar_boars: {
    url: `${OFFICIAL_AUDIO_BASE}/music/moar-boars.mp3`,
    gain: 0.748,
    loop: true,
    game: 'Angry Birds Epic',
    title: 'Moar Boars!',
  },
  you_call_that_a_stick: {
    url: `${OFFICIAL_AUDIO_BASE}/music/you-call-that-a-stick.mp3`,
    gain: 0.791,
    loop: true,
    game: 'Angry Birds Epic',
    title: 'You Call That a Stick',
  },
  battle_of_birds_and_pigs: {
    url: `${OFFICIAL_AUDIO_BASE}/music/battle-of-birds-and-pigs.mp3`,
    gain: 0.74,
    loop: true,
    game: 'Angry Birds Epic',
    title: 'Battle of Birds and Pigs',
  },
  polkabilly_porks: {
    url: `${OFFICIAL_AUDIO_BASE}/music/polkabilly-porks.mp3`,
    gain: 0.831,
    loop: true,
    game: 'Angry Birds Epic',
    title: 'Polkabilly Porks',
  },
  king_pig_and_his_manic_minions: {
    url: `${OFFICIAL_AUDIO_BASE}/music/king-pig-and-his-manic-minions.mp3`,
    gain: 0.704,
    loop: true,
    game: 'Angry Birds Epic',
    title: 'King Pig and his Manic Minions',
  },

  // AB Fight
  bird_vs_pig_normal: {
    url: `${OFFICIAL_AUDIO_BASE}/music/bird-vs-pig-normal.mp3`,
    gain: 0.781,
    loop: true,
    game: 'Angry Birds Fight!',
    title: 'Bird vs Pig Normal',
  },
  arena_normal: {
    url: `${OFFICIAL_AUDIO_BASE}/music/arena-normal.mp3`,
    gain: 0.796,
    loop: true,
    game: 'Angry Birds Fight!',
    title: 'Arena Normal',
  },
  dr_pigs_lab_normal: {
    url: `${OFFICIAL_AUDIO_BASE}/music/dr-pigs-lab-normal.mp3`,
    gain: 0.64,
    loop: true,
    game: 'Angry Birds Fight!',
    title: "Dr. Pig's Lab Normal",
  },
  bird_vs_bird_normal: {
    url: `${OFFICIAL_AUDIO_BASE}/music/bird-vs-bird-normal.mp3`,
    gain: 0.665,
    loop: true,
    game: 'Angry Birds Fight!',
    title: 'Bird vs Bird Normal',
  },
  arena_battle: {
    url: `${OFFICIAL_AUDIO_BASE}/music/arena-battle.mp3`,
    gain: 0.571,
    loop: true,
    game: 'Angry Birds Fight!',
    title: 'Arena Battle',
  },
  dr_pigs_lab_battle: {
    url: `${OFFICIAL_AUDIO_BASE}/music/dr-pigs-lab-battle.mp3`,
    gain: 0.628,
    loop: true,
    game: 'Angry Birds Fight!',
    title: "Dr. Pig's Lab Battle",
  },
  bird_vs_bird_battle: {
    url: `${OFFICIAL_AUDIO_BASE}/music/bird-vs-bird-battle.mp3`,
    gain: 0.625,
    loop: true,
    game: 'Angry Birds Fight!',
    title: 'Bird vs Bird Battle',
  },
  bird_vs_pig_battle: {
    url: `${OFFICIAL_AUDIO_BASE}/music/bird-vs-pig-battle.mp3`,
    gain: 0.541,
    loop: true,
    game: 'Angry Birds Fight!',
    title: 'Bird vs Pig Battle',
  },

  // AB Space
  interstellar_interlude: {
    url: `${OFFICIAL_AUDIO_BASE}/music/interstellar-interlude.mp3`,
    gain: 1.216,
    loop: true,
    game: 'Angry Birds Space',
    title: 'Interstellar Interlude',
  },
  orbital_overlord_showdown: {
    url: `${OFFICIAL_AUDIO_BASE}/music/orbital-overlord-showdown.mp3`,
    gain: 0.578,
    loop: true,
    game: 'Angry Birds Space',
    title: 'Orbital Overlord Showdown',
  },
  planet_pursuit: {
    url: `${OFFICIAL_AUDIO_BASE}/music/planet-pursuit.mp3`,
    gain: 0.663,
    loop: true,
    game: 'Angry Birds Space',
    title: 'Planet Pursuit',
  },

  // AB Transformers
  the_battle_for_piggy_island: {
    url: `${OFFICIAL_AUDIO_BASE}/music/the-battle-for-piggy-island.mp3`,
    gain: 0.781,
    loop: true,
    game: 'Angry Birds Transformers',
    title: 'The Battle for Piggy Island',
  },
  unstoppable_robots: {
    url: `${OFFICIAL_AUDIO_BASE}/music/unstoppable-robots.mp3`,
    gain: 0.629,
    loop: true,
    game: 'Angry Birds Transformers',
    title: 'Unstoppable Robots',
  },
  autobirds_roll_out: {
    url: `${OFFICIAL_AUDIO_BASE}/music/autobirds-roll-out.mp3`,
    gain: 0.543,
    loop: true,
    game: 'Angry Birds Transformers',
    title: 'Autobirds, Roll Out!',
  },
  robots_chill_out: {
    url: `${OFFICIAL_AUDIO_BASE}/music/robots-chill-out.mp3`,
    gain: 0.581,
    loop: true,
    game: 'Angry Birds Transformers',
    title: 'Robots Chill Out',
  },
  eggbot_activity_detected: {
    url: `${OFFICIAL_AUDIO_BASE}/music/eggbot-activity-detected.mp3`,
    gain: 0.489,
    loop: true,
    game: 'Angry Birds Transformers',
    title: 'Eggbot Activity Detected',
  },
  through_the_pig_city: {
    url: `${OFFICIAL_AUDIO_BASE}/music/through-the-pig-city.mp3`,
    gain: 0.513,
    loop: true,
    game: 'Angry Birds Transformers',
    title: 'Through the Pig City',
  },
  the_desert_of_the_deceptihogs: {
    url: `${OFFICIAL_AUDIO_BASE}/music/the-desert-of-the-deceptihogs.mp3`,
    gain: 0.552,
    loop: true,
    game: 'Angry Birds Transformers',
    title: 'The Desert of the Deceptihogs',
  },

  // AB Evolution
  the_buttcracker_suite: {
    url: `${OFFICIAL_AUDIO_BASE}/music/the-buttcracker-suite.mp3`,
    gain: 0.643,
    loop: true,
    game: 'Angry Birds Evolution',
    title: 'The Buttcracker Suite',
  },
  where_egos_dare: {
    url: `${OFFICIAL_AUDIO_BASE}/music/where-egos-dare.mp3`,
    gain: 0.779,
    loop: true,
    game: 'Angry Birds Evolution',
    title: 'Where Egos Dare',
  },
  valley_of_the_wailing_wind: {
    url: `${OFFICIAL_AUDIO_BASE}/music/valley-of-the-wailing-wind.mp3`,
    gain: 0.594,
    loop: true,
    game: 'Angry Birds Evolution',
    title: 'Valley of the Wailing Wind',
  },
  grand_bacon_stomp: {
    url: `${OFFICIAL_AUDIO_BASE}/music/grand-bacon-stomp.mp3`,
    gain: 0.612,
    loop: true,
    game: 'Angry Birds Evolution',
    title: 'Grand Bacon Stomp',
  },
  a_dry_hump_in_the_desert: {
    url: `${OFFICIAL_AUDIO_BASE}/music/a-dry-hump-in-the-desert.mp3`,
    gain: 0.728,
    loop: true,
    game: 'Angry Birds Evolution',
    title: 'A Dry Hump in the Desert',
  },
  pig_skin_mask: {
    url: `${OFFICIAL_AUDIO_BASE}/music/pig-skin-mask.mp3`,
    gain: 0.631,
    loop: true,
    game: 'Angry Birds Evolution',
    title: 'Pig Skin Mask',
  },
  dangling_the_fruits: {
    url: `${OFFICIAL_AUDIO_BASE}/music/dangling-the-fruits.mp3`,
    gain: 0.564,
    loop: true,
    game: 'Angry Birds Evolution',
    title: 'Dangling the Fruits',
  },

  // AB Pop
  chest_of_treasure: {
    url: `${OFFICIAL_AUDIO_BASE}/music/chest-of-treasure.mp3`,
    gain: 0.813,
    loop: true,
    game: 'Angry Birds POP!',
    title: 'Chest of Treasure',
  },
  flapping_it_out: {
    url: `${OFFICIAL_AUDIO_BASE}/music/flapping-it-out.mp3`,
    gain: 1.118,
    loop: true,
    game: 'Angry Birds POP!',
    title: 'Flapping It Out',
  },
  willows_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/willows-theme.mp3`,
    gain: 0.92,
    loop: true,
    game: 'Angry Birds POP!',
    title: "Willow's Theme",
  },
  chilling_it: {
    url: `${OFFICIAL_AUDIO_BASE}/music/chilling-it.mp3`,
    gain: 1.245,
    loop: true,
    game: 'Angry Birds POP!',
    title: 'Chilling It',
  },
  splash_the_pig: {
    url: `${OFFICIAL_AUDIO_BASE}/music/splash-the-pig.mp3`,
    gain: 0.801,
    loop: true,
    game: 'Angry Birds POP!',
    title: 'Splash the Pig',
  },
  funky_porkcini: {
    url: `${OFFICIAL_AUDIO_BASE}/music/funky-porkcini.mp3`,
    gain: 0.45,
    loop: true,
    game: 'Angry Birds POP!',
    title: 'Funky Porkcini',
  },
  lucas_secret: {
    url: `${OFFICIAL_AUDIO_BASE}/music/lucas-secret.mp3`,
    gain: 1.148,
    loop: true,
    game: 'Angry Birds POP!',
    title: "Luca's Secret",
  },
  spell_on_the_minions: {
    url: `${OFFICIAL_AUDIO_BASE}/music/spell-on-the-minions.mp3`,
    gain: 0.878,
    loop: true,
    game: 'Angry Birds POP!',
    title: 'Spell on the Minions',
  },

  // AB 2
  eggchanted_woods: {
    url: `${OFFICIAL_AUDIO_BASE}/music/eggchanted-woods.mp3`,
    gain: 0.902,
    loop: true,
    game: 'Angry Birds 2',
    title: 'Eggchanted Woods',
  },
  over_the_cobalt: {
    url: `${OFFICIAL_AUDIO_BASE}/music/over-the-cobalt.mp3`,
    gain: 0.713,
    loop: true,
    game: 'Angry Birds 2',
    title: 'Over the Cobalt',
  },
  piglantis_theme: {
    url: `${OFFICIAL_AUDIO_BASE}/music/piglantis-theme.mp3`,
    gain: 1.058,
    loop: true,
    game: 'Angry Birds Seasons',
    title: 'Piglantis Theme',
  },
  bamboo_dreams: {
    url: `${OFFICIAL_AUDIO_BASE}/music/bamboo-dreams.mp3`,
    gain: 1.086,
    loop: true,
    game: 'Angry Birds 2',
    title: 'Bamboo Dreams',
  },
  chirp_valley_rumble: {
    url: `${OFFICIAL_AUDIO_BASE}/music/chirp-valley-rumble.mp3`,
    gain: 0.714,
    loop: true,
    game: 'Angry Birds 2',
    title: 'Chirp Valley Rumble',
  },
  piggie_dilly_circus: {
    url: `${OFFICIAL_AUDIO_BASE}/music/piggie-dilly-circus.mp3`,
    gain: 0.588,
    loop: true,
    game: 'Angry Birds 2',
    title: 'Piggie-Dilly-Circus',
  },
  mount_pork: {
    url: `${OFFICIAL_AUDIO_BASE}/music/mount-pork.mp3`,
    gain: 0.809,
    loop: true,
    game: 'Angry Birds 2',
    title: 'Mount Pork',
  },
  fight_and_flight: {
    url: `${OFFICIAL_AUDIO_BASE}/music/fight-and-flight.mp3`,
    gain: 0.517,
    loop: true,
    game: 'Angry Birds 2',
    title: 'Fight and Flight!',
  },

  // AB Go!
  hot_streak: {
    url: `${OFFICIAL_AUDIO_BASE}/music/hot-streak.mp3`,
    gain: 0.39,
    loop: true,
    game: 'Angry Birds Go!',
    title: 'Hot Streak',
  },
  lets_breeze_away: {
    url: `${OFFICIAL_AUDIO_BASE}/music/lets-breeze-away.mp3`,
    gain: 0.51,
    loop: true,
    game: 'Angry Birds Go!',
    title: "Let's Breeze Away",
  },
  races_high: {
    url: `${OFFICIAL_AUDIO_BASE}/music/races-high.mp3`,
    gain: 0.39,
    loop: true,
    game: 'Angry Birds Go!',
    title: 'Races High',
  },
  training: {
    url: `${OFFICIAL_AUDIO_BASE}/music/training.mp3`,
    gain: 0.54,
    loop: true,
    game: 'Angry Birds Go!',
    title: 'Training',
  },
  rocky_roads: {
    url: `${OFFICIAL_AUDIO_BASE}/music/rocky-roads.mp3`,
    gain: 0.43,
    loop: true,
    game: 'Angry Birds Go!',
    title: 'Rocky Roads',
  },
  boss_battle: {
    url: `${OFFICIAL_AUDIO_BASE}/music/boss-battle.mp3`,
    gain: 0.47,
    loop: true,
    game: 'Angry Birds Go!',
    title: 'Boss Battle',
  },
  the_big_stunt: {
    url: `${OFFICIAL_AUDIO_BASE}/music/the-big-stunt.mp3`,
    gain: 0.40,
    loop: true,
    game: 'Angry Birds Go!',
    title: 'The Big Stunt',
  },
  cobalt_plateau: {
    url: `${OFFICIAL_AUDIO_BASE}/music/cobalt-plateau.mp3`,
    gain: 0.47,
    loop: true,
    game: 'Angry Birds Go!',
    title: 'Cobalt Plateau',
  },
};

export const MAIN_MENU_THEME_IDS: readonly MusicId[] = [
  'angry_birds_theme',
  'angry_birds_trilogy_theme',
  'angry_birds_rio_1_theme',
  'angry_birds_rio_2_theme',
  'angry_birds_space_theme',
  'angry_birds_friends_theme',
  'angry_birds_star_wars_theme',
  'angry_birds_stella_theme',
  'angry_birds_2_theme',
  'angry_birds_blast_theme',
  'angry_birds_fight_theme',
  'angry_birds_transformers_theme',
  'angry_birds_epic_theme',
  'angry_birds_go_theme',
];

/**
 * 9-slot round progression per series:
 * index 0 -> Round 1 ... index 7 -> Round 8, index 8 -> Round 9+ / Low HP (<= 5).
 */
export const MUSIC_SERIES: Record<SeriesId, readonly [MusicId, MusicId, MusicId, MusicId, MusicId, MusicId, MusicId, MusicId, MusicId]> = {
  ab_epic: [
    'onwards_to_adventures',
    'camp_ca_caw',
    'tinker_titan',
    'moar_boars',
    'you_call_that_a_stick',
    'polkabilly_porks',
    'battle_of_birds_and_pigs',
    'king_pig_and_his_manic_minions',
    'king_pig_and_his_manic_minions',
  ],
  ab_fight: [
    'bird_vs_pig_normal',
    'arena_normal',
    'dr_pigs_lab_normal',
    'bird_vs_bird_normal',
    'arena_battle',
    'dr_pigs_lab_battle',
    'bird_vs_bird_battle',
    'bird_vs_pig_battle',
    'bird_vs_pig_battle',
  ],
  ab_space: [
    'interstellar_interlude',
    'interstellar_interlude',
    'interstellar_interlude',
    'orbital_overlord_showdown',
    'orbital_overlord_showdown',
    'orbital_overlord_showdown',
    'planet_pursuit',
    'planet_pursuit',
    'planet_pursuit',
  ],
  ab_transformers: [
    'the_battle_for_piggy_island',
    'the_battle_for_piggy_island',
    'unstoppable_robots',
    'autobirds_roll_out',
    'robots_chill_out',
    'eggbot_activity_detected',
    'through_the_pig_city',
    'the_desert_of_the_deceptihogs',
    'the_desert_of_the_deceptihogs',
  ],
  ab_evolution: [
    'the_buttcracker_suite',
    'where_egos_dare',
    'valley_of_the_wailing_wind',
    'grand_bacon_stomp',
    'a_dry_hump_in_the_desert',
    'pig_skin_mask',
    'dangling_the_fruits',
    'dangling_the_fruits',
    'dangling_the_fruits',
  ],
  ab_pop: [
    'chest_of_treasure',
    'flapping_it_out',
    'willows_theme',
    'chilling_it',
    'splash_the_pig',
    'funky_porkcini',
    'lucas_secret',
    'spell_on_the_minions',
    'spell_on_the_minions',
  ],
  ab_2: [
    'eggchanted_woods',
    'over_the_cobalt',
    'piglantis_theme',
    'bamboo_dreams',
    'chirp_valley_rumble',
    'piggie_dilly_circus',
    'mount_pork',
    'fight_and_flight',
    'fight_and_flight',
  ],
  ab_go: [
    'hot_streak',
    'lets_breeze_away',
    'races_high',
    'training',
    'rocky_roads',
    'boss_battle',
    'the_big_stunt',
    'cobalt_plateau',
    'cobalt_plateau',
  ],
};

export const ALL_SERIES_IDS: readonly SeriesId[] = Object.keys(MUSIC_SERIES) as SeriesId[];

export const SERIES_DISPLAY_NAMES: Record<SeriesId, string> = {
  ab_epic: 'Angry Birds Epic',
  ab_fight: 'Angry Birds Fight!',
  ab_space: 'Angry Birds Space',
  ab_transformers: 'Angry Birds Transformers',
  ab_evolution: 'Angry Birds Evolution',
  ab_pop: 'Angry Birds POP!',
  ab_2: 'Angry Birds 2',
  ab_go: 'Angry Birds Go!',
};

export const DESTROY_SFX_POOL: readonly SfxId[] = ['destroyed_1', 'destroyed_2', 'destroyed_3'];
export const BASE_HIT_SFX_POOL: readonly SfxId[] = ['base_hit_1', 'base_hit_2', 'base_hit_3'];
export const BIRD_CHEER_SFX_POOL: readonly SfxId[] = ['bird_cheer_1', 'bird_cheer_2', 'bird_cheer_3'];
export const PIG_CHEER_SFX_POOL: readonly SfxId[] = ['pig_cheer_1', 'pig_cheer_2', 'pig_cheer_3'];
export const SHIELDED_HIT_SFX_POOL: readonly SfxId[] = [
  'metal_damage_2',
  'metal_damage_3',
  'metal_hit_2',
  'metal_hit_3',
];

export const BIRDS_WIN_TRACKS: readonly SfxId[] = [
  'abc_birds_win_1',
  'abc_birds_win_2',
  'abs_birds_win_1',
  'abs_birds_win_2',
];

export const PIGS_WIN_TRACKS: readonly SfxId[] = [
  'abc_pigs_win_1',
  'abc_pigs_win_2',
  'abs_pigs_win_1',
  'abs_pigs_win_2',
];

export const LOW_HP_THRESHOLD = 5;

export function isLowHpState(hpA: number, hpB: number): boolean {
  return hpA <= LOW_HP_THRESHOLD || hpB <= LOW_HP_THRESHOLD;
}

export function getRoundTrackId(series: SeriesId, round: number, lowHp: boolean): MusicId {
  const table = MUSIC_SERIES[series];
  if (lowHp) return table[8];
  const idx = Math.max(0, Math.min(8, Math.floor(round) - 1));
  return table[idx];
}

export function getCombatTrackId(lowHp: boolean): MusicId {
  return lowHp ? 'intermission' : 'new_pork_city';
}

export function getReactTrackId(reactEntryCount: number): MusicId {
  const n = Math.max(1, Math.min(4, Math.floor(reactEntryCount)));
  if (n === 1) return 'react_1';
  if (n === 2) return 'react_2';
  if (n === 3) return 'react_3';
  return 'react_4';
}

export function getMulliganTrackId(side: Side): MusicId {
  return side === 'B' ? 'the_hatchlings_match' : 'cake_race';
}

export function getMenuSideTrackId(side: Side): MusicId {
  return side === 'B' ? 'my_fluffy_friends' : 'building_contraptions';
}

export function getVictoryTrackIds(winner: Side | 'draw'): readonly SfxId[] {
  if (winner === 'B') return BIRDS_WIN_TRACKS;
  if (winner === 'P') return PIGS_WIN_TRACKS;
  return ['draw'];
}

export function getUniqueSeriesTracks(series: SeriesId): MusicId[] {
  return Array.from(new Set(MUSIC_SERIES[series]));
}

export function formatNowPlaying(trackId: MusicId | null): string | null {
  if (!trackId) return null;
  const entry = MUSIC_MANIFEST[trackId];
  if (!entry) return null;
  return `${entry.game} - ${entry.title}`;
}

/**
 * Picks a random Main Menu theme from the 14-track pool, guaranteeing a
 * different track than `previous` while returning `previous` to the pool for
 * subsequent rotations.
 */
export function pickNextMainMenuTheme(
  previous: MusicId | null,
  rng: () => number = Math.random,
): MusicId {
  const candidates =
    previous && MAIN_MENU_THEME_IDS.length > 1
      ? MAIN_MENU_THEME_IDS.filter((id) => id !== previous)
      : MAIN_MENU_THEME_IDS;
  const idx = Math.min(candidates.length - 1, Math.floor(rng() * candidates.length));
  return candidates[idx];
}

/**
 * Picks `count` variants from `pool` such that for multi-target hits,
 * the first min(count, pool.length) targets are guaranteed distinct variants.
 */
export function pickShuffledVariants<T>(
  pool: readonly T[],
  count: number,
  rng: () => number = Math.random,
): T[] {
  if (pool.length === 0 || count <= 0) return [];
  const result: T[] = [];
  while (result.length < count) {
    const bag = [...pool];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    for (const item of bag) {
      if (result.length >= count) break;
      result.push(item);
    }
  }
  return result;
}

/**
 * Controlled logarithmic multi-target loudness boost:
 * 1 target -> 1.00x, 2 targets -> ~1.28x, 3 targets -> ~1.44x, 4 targets -> ~1.56x, capped at 1.85x.
 */
export function computeMultiTargetGainMultiplier(targetCount: number): number {
  const n = Math.max(1, Math.floor(targetCount));
  if (n === 1) return 1;
  return Math.min(1.85, 1 + 0.28 * Math.log2(n));
}

export type TransitionReason =
  | 'fresh'
  | 'resume_main_menu'
  | 'enter_deck_editor'
  | 'enter_react'
  | 'enter_react_after_splash'
  | 'pause_for_react'
  | 'leave_react_resume'
  | 'leave_react_fresh'
  | 'enter_combat'
  | 'leave_combat_resume'
  | 'leave_combat_fresh'
  | 'empty_combat_switch'
  | 'empty_combat_continue'
  | 'low_hp_mid_round'
  | 'game_over'
  | 'silence';

export interface FadePlan {
  fadeOutMs: number;
  startDelayMs: number;
  fadeInMs: number;
  pauseOutgoing: boolean;
  resumeIncoming: boolean;
  keepCurrentPlaying?: boolean;
}

/**
 * Pure transition timing table matching the Fade & Transition specification.
 */
export function computeFadePlan(
  reason: TransitionReason,
  opts?: { pauseOutgoing?: boolean },
): FadePlan {
  switch (reason) {
    case 'fresh':
      return {
        fadeOutMs: 250,
        startDelayMs: 60,
        fadeInMs: 50,
        pauseOutgoing: !!opts?.pauseOutgoing,
        resumeIncoming: false,
      };
    case 'resume_main_menu':
      return {
        fadeOutMs: 280,
        startDelayMs: 60,
        fadeInMs: 320,
        pauseOutgoing: false,
        resumeIncoming: true,
      };
    case 'enter_deck_editor':
      return {
        fadeOutMs: 260,
        startDelayMs: 60,
        fadeInMs: 80,
        pauseOutgoing: true,
        resumeIncoming: false,
      };
    case 'enter_react':
      return { fadeOutMs: 200, startDelayMs: 0, fadeInMs: 25, pauseOutgoing: true, resumeIncoming: false };
    case 'pause_for_react':
      return { fadeOutMs: 180, startDelayMs: 0, fadeInMs: 0, pauseOutgoing: true, resumeIncoming: false };
    case 'enter_react_after_splash':
      return { fadeOutMs: 0, startDelayMs: 0, fadeInMs: 220, pauseOutgoing: false, resumeIncoming: false };
    case 'leave_react_resume':
      return { fadeOutMs: 300, startDelayMs: 150, fadeInMs: 400, pauseOutgoing: false, resumeIncoming: true };
    case 'leave_react_fresh':
      return { fadeOutMs: 300, startDelayMs: 150, fadeInMs: 75, pauseOutgoing: false, resumeIncoming: false };
    case 'enter_combat':
      return {
        fadeOutMs: 300,
        startDelayMs: 100,
        fadeInMs: 50,
        pauseOutgoing: !!opts?.pauseOutgoing,
        resumeIncoming: false,
      };
    case 'leave_combat_resume':
      return { fadeOutMs: 450, startDelayMs: 200, fadeInMs: 450, pauseOutgoing: false, resumeIncoming: true };
    case 'leave_combat_fresh':
      return { fadeOutMs: 450, startDelayMs: 300, fadeInMs: 75, pauseOutgoing: false, resumeIncoming: false };
    case 'empty_combat_continue':
      return { fadeOutMs: 0, startDelayMs: 0, fadeInMs: 0, pauseOutgoing: false, resumeIncoming: false, keepCurrentPlaying: true };
    case 'empty_combat_switch':
      return { fadeOutMs: 600, startDelayMs: 400, fadeInMs: 75, pauseOutgoing: false, resumeIncoming: false };
    case 'low_hp_mid_round':
      return { fadeOutMs: 500, startDelayMs: 300, fadeInMs: 75, pauseOutgoing: false, resumeIncoming: false };
    case 'game_over':
      return { fadeOutMs: 200, startDelayMs: 0, fadeInMs: 0, pauseOutgoing: false, resumeIncoming: false };
    case 'silence':
      return { fadeOutMs: 320, startDelayMs: 0, fadeInMs: 0, pauseOutgoing: false, resumeIncoming: false };
  }
}

export interface MatchMusicRecord {
  seriesId: SeriesId;
  reactCount: number;
  lastReactRound: number | null;
  updatedAt: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const MATCH_MUSIC_STORAGE_KEY = 'abbp_match_music_v1';
const MAX_SAVED_MATCH_MUSIC = 20;

function readMatchMusicMap(storage: StorageLike | null | undefined): Record<string, MatchMusicRecord> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(MATCH_MUSIC_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<MatchMusicRecord>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, MatchMusicRecord> = {};
    for (const [gid, rec] of Object.entries(parsed)) {
      if (!rec || typeof rec !== 'object') continue;
      if (typeof rec.seriesId !== 'string' || !ALL_SERIES_IDS.includes(rec.seriesId as SeriesId)) continue;
      out[gid] = {
        seriesId: rec.seriesId as SeriesId,
        reactCount: typeof rec.reactCount === 'number' && Number.isFinite(rec.reactCount) ? Math.max(0, Math.floor(rec.reactCount)) : 0,
        lastReactRound: typeof rec.lastReactRound === 'number' && Number.isFinite(rec.lastReactRound) ? Math.floor(rec.lastReactRound) : null,
        updatedAt: typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) ? rec.updatedAt : 0,
      };
    }
    return out;
  } catch {
    return {};
  }
}

function writeMatchMusicMap(storage: StorageLike | null | undefined, map: Record<string, MatchMusicRecord>): void {
  if (!storage) return;
  try {
    const entries = Object.entries(map)
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .slice(0, MAX_SAVED_MATCH_MUSIC);
    storage.setItem(MATCH_MUSIC_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* ignore quota/storage errors */
  }
}

function hashSeed(seed: number, salt: number): number {
  let h = (Math.floor(seed) ^ salt) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function pickSyncedSeriesId(seed: number): SeriesId {
  const idx = hashSeed(seed, 0x51a7c3) % ALL_SERIES_IDS.length;
  return ALL_SERIES_IDS[idx];
}

export function pickSyncedMulliganTrackId(seed: number): MusicId {
  return hashSeed(seed, 0x29f4d1) % 2 === 0 ? 'the_hatchlings_match' : 'cake_race';
}

export function pickSyncedDraftTrackId(seed: number): MusicId {
  return hashSeed(seed, 0x64b91e) % 2 === 0 ? 'my_fluffy_friends' : 'building_contraptions';
}

export function pickSyncedVictoryTrackId(winner: Side | 'draw', seed: number): SfxId {
  const pool = getVictoryTrackIds(winner);
  const idx = hashSeed(seed, 0x9e3779b9) % pool.length;
  return pool[idx];
}

export function resolveMatchMusicRecord(
  gameId: string,
  storage: StorageLike | null | undefined,
  rng: () => number = Math.random,
  now: number = Date.now(),
  forcedSeriesId?: SeriesId,
): MatchMusicRecord {
  const map = readMatchMusicMap(storage);
  const existing = map[gameId];
  if (existing) {
    const resolved: MatchMusicRecord = forcedSeriesId
      ? { ...existing, seriesId: forcedSeriesId, updatedAt: now }
      : { ...existing, updatedAt: now };
    map[gameId] = resolved;
    writeMatchMusicMap(storage, map);
    return resolved;
  }
  const idx = Math.min(ALL_SERIES_IDS.length - 1, Math.floor(rng() * ALL_SERIES_IDS.length));
  const created: MatchMusicRecord = {
    seriesId: forcedSeriesId ?? ALL_SERIES_IDS[idx],
    reactCount: 0,
    lastReactRound: null,
    updatedAt: now,
  };
  map[gameId] = created;
  writeMatchMusicMap(storage, map);
  return created;
}

export function saveMatchMusicRecord(
  gameId: string,
  record: Omit<MatchMusicRecord, 'updatedAt'>,
  storage: StorageLike | null | undefined,
  now: number = Date.now(),
): void {
  if (!gameId) return;
  const map = readMatchMusicMap(storage);
  map[gameId] = { ...record, updatedAt: now };
  writeMatchMusicMap(storage, map);
}

