import type { Side } from './cards';

export interface DeckDef {
  name: string;
  blurb: string;
  list: [string, number][];
}

export const DECKS: Record<Side, DeckDef> = {
  B: {
    name: 'Bird Starter',
    blurb: 'Focuses on board presence',
    list: [
      ['red', 3], ['egg_bomb', 3], ['spies', 3], ['chuck_bumblebee', 1], ['cloud_city', 2], ['luca', 3],
      ['allaka_bam', 3], ['boulder_bros', 3], ['bubbles', 3], ['santa_terence', 3], ['silver_windblade', 2],
      ['altruistic_matilda', 1], ['hatchery', 2], ['rainbird', 2], ['gary', 1], ['energize', 2],
      ['quail_gon_jinn', 2], ['red_the_hero', 1],
    ],
  },
  P: {
    name: 'Pig Starter',
    blurb: 'Focuses on swarming and buffing',
    list: [
      ['small_pig', 3], ['dynamite', 3], ['stick_pig', 3], ['turbo_charge', 1], ['graveyard', 2], ['calvin_swine', 3],
      ['leprechaun_pig', 3], ['ross', 3], ['desert_pig', 3], ['large_pig_skywarp', 3], ['wooden_loot_crate', 2],
      ['chemist_pig', 1], ['vigorous_training', 2], ['pig_pen', 2], ['foreman_pig_lockdown', 2], ['jetpack_pig', 1],
      ['ninja_master', 1], ['big_boss', 2],
    ],
  },
};
