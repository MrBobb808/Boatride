// New Game+ for what this build adds to the save: whose each field and mark is, the player's or the cycle's (the shared
// remnant/src/game/newGamePlus.ts has the rule and the shared ones). A field added to PhaserSave must be put here or the
// build does not compile; one nobody named is kept.
import { newGamePlus, whoseFlag, FIELDS as SHARED_FIELDS, type Rules, type Whose } from '../../../remnant/src/game/newGamePlus';
import type { SaveData } from '../../../remnant/src/game/state';
import type { PhaserSave } from './save';
import { redrawLocked } from './day';
import { carryPosts } from './posts';

const FIELDS: Record<Exclude<keyof Required<PhaserSave>, keyof SaveData>, Whose> = {
  // The heroes and how they are set.
  playableHero: 'player', combatStyle: 'player', bestStyle: 'player', archerSkills: 'player', archerKnown: 'player', quiver: 'player', arrowType: 'player',
  uri: 'player', kits: 'player', psalms: 'player', supers: 'player',
  // The modes between journeys, whole: the Watch, the Horde's embers, board and deeds, the Day with its streak and
  // Chronicle (a call the new cycle has locked is drawn again, below), the Fire's seals, the Wilderness's Patterns, steps and heats (its run under way is dropped below).
  watch: 'player', horde: 'player', day: 'player', fire: 'player', wild: 'player',
  // What the Rest has opened stays open, though the marks that opened it go (carryPosts, below).
  posts: 'player',
  // The cycle's: a chapter being replayed, where he last rested, who stood beside him, the shades (their silver comes
  // home, below), and the hidden rooms: their chests stand full again like every other, so their count begins again.
  replay: 'cycle', restAt: 'cycle', partnerOut: 'cycle', shades: 'cycle', secretsFound: 'cycle',
};

export const RULES: Rules = {
  fields: FIELDS,
  cycle: [
    // A boss standing again leaves its spoils again, as its chapter's rewards are; its falls and its lightened fight go.
    /^defeated_/, /^lg_spoils_/, /^tz_spoils_/, /^falls_/, /^heart_/,
    // Chests and altars of the story-less checks, a sealed door's notice, the crypt's bar, the cracked walls (waymarkData.ts).
    /^chest_/, /^altar_/, /^toast_/, 'crypt_bar', /^wm_/,
    // Uri's shaman steps out when he is called.
    'uri_orc',
  ],
  player: [
    'sundered_chains', 'chains_kindled', 'chains_news', 'unshorn', 'third_tirzah', 'third_uri', 'third_barak', 'shield_given', 'phaser_loadout_v1',
    // Shown once: the first fight, the lessons, a verse, a mode's "new".
    'cold_open', 'lessons_v1', 'wings_seen', 'wild_fork', /^seen_/,
    // Counts and records, which the Day and its boss measure from.
    'boss_falls', 'chain_hooks', 'parries', 'fire_clears', /^day_/, 'wild_runs', 'wild_best', 'wild_wins', 'wild_rooms', /^wild_day_/,
  ],
};
/** Every field's owner, both tables together (for the check). */
export const OWNERS: Record<string, Whose> = { ...SHARED_FIELDS, ...FIELDS };
/** Whose a mark is (scripts/newgame-plus.mjs asks it of every mark in the source). */
export const flagOwner = (name: string) => whoseFlag(name, RULES);

/** The save a new cycle begins with. */
export function nextCycle(old: PhaserSave): PhaserSave {
  const s = newGamePlus(old, RULES) as PhaserSave;
  // A run's rooms belong to the journey it was begun on; what it won for good is in the rest of `wild`.
  if (s.wild) delete s.wild.run;
  // The shades go with the old roads, but the silver they held was his.
  for (const sh of old.shades ?? []) { const n = Math.floor(Number(sh?.silver)); if (n > 0 && Number.isFinite(n)) s.silver += n; }
  carryPosts(old, s);
  redrawLocked(s);
  return s;
}
