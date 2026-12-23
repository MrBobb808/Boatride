// New Game+: Chapter I begins again, and everything the player has won stays his. Both editions begin it here.
//
// Everything in the save belongs either to the player, and goes with him, or to the cycle, and begins again. `FIELDS`
// says which for every field of SaveData and will not compile with one left out; the Phaser build says the same of its
// own (remnant-phaser/src/game/newGamePlus.ts). What neither table knows (a field another edition wrote) is kept: a
// thing added later can never again be lost by being forgotten here. The marks in `flags` have no type to hold them, so
// they are ruled by name below, kept unless named as the cycle's, and remnant-phaser/scripts/newgame-plus.mjs reads both
// source trees and fails on a mark no rule knows.
import { newGame, type SaveData } from './state';
import { FALLEN_CHAPTERS } from './fallenChapters';

export type Whose = 'player' | 'cycle';

export const FIELDS: Record<keyof Required<SaveData>, Whose> = {
  version: 'player', name: 'player', created: 'player', updated: 'player', playtime: 'player', ng: 'player', kills: 'player', deaths: 'player',
  // Elior, and what he learned.
  level: 'player', xp: 'player', statPoints: 'player', skillPoints: 'player', stats: 'player', skills: 'player', honed: 'player',
  abilities: 'player', equippedSkills: 'player', equippedSuper: 'player', weaponMastery: 'player', bestCombo: 'player',
  codex: 'player', codexRank: 'player', lore: 'player', bestiary: 'player', coached: 'player',
  ce: 'player', rally: 'player', mantle: 'player', hearts: 'player', sub: 'player', elixir: 'player', balmMax: 'player',
  // What he carries and owns.
  silver: 'player', inventory: 'player', equipment: 'player', materials: 'player', keyItems: 'player', locked: 'player', pack: 'player', store: 'player',
  // The other heroes and the Echoes.
  archer: 'player', echoes: 'player', active: 'player', storySlots: 'player', formations: 'player', echoMode: 'player', summonPreset: 'player',
  squadPick: 'player', echoImprints: 'player',
  // Records and what was paid once for them. The Rest is built again (`newGamePlus`), its titles and gift stay given.
  contracts: 'player', trialMilestones: 'player', valor: 'player', daily: 'player', settlement: 'player',
  // Ruled mark by mark.
  flags: 'player',
  // The world and its story, as they were on the first morning; he begins it rested.
  room: 'cycle', spawn: 'cycle', altar: 'cycle', altarsLit: 'cycle', visited: 'cycle', opened: 'cycle', defeated: 'cycle', secrets: 'cycle',
  quests: 'cycle', choices: 'cycle', affinity: 'cycle', hp: 'cycle', balm: 'cycle',
};

/** A mark's name, or the shape of a family of them. */
export type MarkRule = string | RegExp;
export interface Rules { fields: Record<string, Whose>; player: MarkRule[]; cycle: MarkRule[] }
const says = (rules: MarkRule[], name: string) => rules.some((r) => (typeof r === 'string' ? r === name : r.test(name)));

/** The story's marks, and those that point into its rooms: a new cycle has none of them. */
export const CYCLE_FLAGS: MarkRule[] = [
  // Any chapter's: ch5_intro, ch9_done, ch12_boundary_open, ch14_rescued_naomi …
  /^ch\d+_/,
  // Chapter I.
  'intro_done', 'hall_arrived', 'guard_cleared', 'expedition', 'shortcut', 'seal_broken', 'vault_open', 'collapsed', 'idol_seen', 'idol_defeated', 'regent_met',
  'crown_taken', 'crown_laid', 'ending_done', 'met_mara', 'met_ilan', 'ledger_given', 'humble', 'pride', /^tobiah_/,
  // II to VI.
  'gate_open', 'gatekeeper_seen', 'marshal_met', 'marshal_raised', 'marshal_rested', 'brood_cleared', 'king_hatched', 'captives_freed', 'furnace_waves',
  'horn_heard', 'horns_heard5', 'vessels_returned',
  // What unseals each later throne (hunt_fang_warden, tyre_fetters_a …).
  ...FALLEN_CHAPTERS.flatMap((c) => c.objectives.map((o) => o.flag)),
  // Walls fallen, and the Rest as it stands.
  /^broken:/, /^rest_t\d$/, /^rest_npc_/,
  // The Echoes stand down at the start, and a run entered from the menu is over.
  'army_out', 'trial_from', 'trial_mode', 'trial_contract', 'trial_daily', 'trial_return', 'echo_trial_species', 'echo_merge_notice',
];
/** The player's: what he was given for good, his records and counts, and what he has been shown once. */
export const PLAYER_FLAGS: MarkRule[] = [
  'relic_taken', 'chamber_done', 'has_echo', 'plume', 'horn', 'phantom', 'mantle_known', 'mantle_used', 'mantle_ready_seen',
  'trial_best', 'boss_trial_best', 'extreme_best', 'trial_rounds', 'first_sub', 'menu_moved', /^hint_/, /^bought_/,
];
const SHARED: Rules = { fields: FIELDS, player: PLAYER_FLAGS, cycle: CYCLE_FLAGS };

/** Whose a mark is, or null when no rule knows it (it is kept; the check fails). */
export function whoseFlag(name: string, host?: Rules): Whose | null {
  for (const r of host ? [SHARED, host] : [SHARED]) { if (says(r.cycle, name)) return 'cycle'; if (says(r.player, name)) return 'player'; }
  return null;
}

/** The save a new cycle begins with. `old` is left as it was; `host` rules on a host build's own fields and marks. */
export function newGamePlus(old: SaveData, host?: Rules): SaveData {
  const fresh = newGame(old.name) as unknown as Record<string, unknown>, s = structuredClone(old), at = s as unknown as Record<string, unknown>;
  for (const [k, whose] of [...Object.entries(FIELDS), ...Object.entries(host?.fields ?? {})]) if (whose === 'cycle') { if (k in fresh) at[k] = fresh[k]; else delete at[k]; }
  for (const f of Object.keys(s.flags)) if (whoseFlag(f, host) === 'cycle') delete s.flags[f];
  s.ng = (old.ng ?? 0) + 1;
  s.balm = s.balmMax;
  // Rested, whoever he is: a new journey's 9,999 is a small part of a late hero's health. Loading brings it down to his own.
  s.hp = 1e9;
  // The covenant, the relics and the army stay awakened. The archive ledger is Mara's to be given again.
  s.keyItems = s.keyItems.filter((k) => k !== 'ledger');
  s.flags.relic_taken = s.flags.chamber_done = true;
  s.flags.has_echo = s.echoes.length > 0;
  if (s.keyItems.includes('eagle_wings')) s.flags.plume = true;
  if (s.keyItems.includes('ram_horn')) s.flags.horn = true;
  // The Rest is built again from its first tents.
  if (s.settlement) { s.settlement.seen = -1; s.settlement.quests = {}; }
  return s;
}
