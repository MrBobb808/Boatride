import { chapterCurve } from './curve';
// The chapters, for chapter select, and the training grounds (the Trial of
// the Remnant entered from the menu). Travelling to a chapter you have
// reached puts you at its hub altar; a chapter you have unlocked but not yet
// begun starts with its opening.

import { G, flag } from './ctx';
import { FALLEN_HEADS, hasAltar } from './roomFacts';
import { bestRounds } from './board';
import { ECHO_SPECIES } from './data';
import { isContract, type ContractId } from './progression';
import { rushRoster } from './rushKeys';

export interface ChapterDef {
  n: number;
  roman: string;
  title: string;
  blurb: string;
  /** The chapter's camp, and the spawn used once the chapter has begun. */
  hub: string;
  /** Recommended level. */
  level: number;
  reached: () => boolean;
  done: () => boolean;
}

export const CHAPTERS: ChapterDef[] = [
  {
    n: 1, roman: 'I', title: 'The Ashen Village', hub: 'sanctuary', level: chapterCurve(1).level,
    blurb: 'Hearthward, the ash road and the Temple of the First Lamp, where the Gilded Idol waits.',
    reached: () => true, done: () => flag('ending_done'),
  },
  {
    n: 2, roman: 'II', title: 'The Tower of Shinar', hub: 'shinar_camp', level: chapterCurve(2).level,
    blurb: 'Down to the plain of Shinar and up the tower, past the Gatekeeper to the Crimson Marshal.',
    reached: () => flag('ch2_intro'), done: () => flag('ch2_done'),
  },
  {
    n: 3, roman: 'III', title: 'The Valley of Bones', hub: 'valley_camp', level: chapterCurve(3).level,
    blurb: 'Ezekiel\'s valley, stripped bare by a swarm. Its king waits to be born in the hive.',
    reached: () => flag('ch3_intro'), done: () => flag('ch3_done'),
  },
  {
    n: 4, roman: 'IV', title: 'The Plain of Dura', hub: 'river_camp', level: chapterCurve(4).level,
    blurb: 'By the rivers of Babylon an image of gold demands every knee, and three captives are bound for the furnace.',
    reached: () => flag('ch4_intro'), done: () => flag('ch4_done'),
  },
  {
    n: 5, roman: 'V', title: 'The Writing on the Wall', hub: 'reed_camp', level: chapterCurve(5).level,
    blurb: 'The river is turned aside and Babylon feasts on holy vessels. A hand writes on the palace wall.',
    reached: () => flag('ch5_intro'), done: () => flag('ch5_done'),
  },
  {
    n: 6, roman: 'VI', title: 'The Prince of Persia', hub: 'hiddekel_camp', level: chapterCurve(6).level,
    blurb: 'By the great river an old man fasts for an answer that is held back. Above Shushan, fallen princes rule the air.',
    reached: () => flag('ch6_intro'), done: () => flag('ch6_done'),
  },
  ...FALLEN_HEADS.map((c): ChapterDef => ({ ...c, level: chapterCurve(c.n).level, reached: () => flag(`ch${c.n}_intro`), done: () => flag(`ch${c.n}_done`) })),
  {
    n: 14, roman: 'XIV', title: 'The Day of Gog', hub: 'gog_hub', level: chapterCurve(14).level,
    blurb: 'The Remnant dwells safely in villages without walls. Out of the north comes Gog with a host like a cloud, and after him, a river.',
    reached: () => flag('ch14_intro'), done: () => flag('ch14_done'),
  },
];

/** A chapter can be played once you have reached it or finished the one before. */
export function chapterOpen(c: ChapterDef) {
  if (c.reached()) return true;
  const prev = CHAPTERS[c.n - 2];
  return !!prev && prev.done();
}

/** Go to a chapter: its hub altar if begun, otherwise its opening. */
export function travelToChapter(c: ChapterDef) {
  if (!chapterOpen(c)) return;
  const s = G.save;
  if (c.reached()) {
    const altar = hasAltar(c.hub) ? 'altar' : 'start';
    s.altar = { room: c.hub, spawn: altar };
    G.world.transition(c.hub, altar);
  } else {
    G.world.transition(c.hub, 'start');
  }
}

/** The next chapter waiting to be begun, if any (for "Journey on" at altars). */
export function nextChapter(): ChapterDef | null {
  for (const c of CHAPTERS) if (!c.reached() && chapterOpen(c)) return c;
  return null;
}

// ---------------------------------------------------------------- training

/** A host build's own rules for its ways to play, by mode id (the Phaser build's posts of the Rest). `open` answers true
 * or false, or null for a mode it has no say in; `hint` says what a shut one waits for. `asks` names whoever wants to be
 * met before a mode is first entered, and `enter` is given its start to hold until they have been. `label` renames the
 * menu's Modes page, which then lists only what is open, with `next` (what the next one waits for) under it; `hidden`
 * keeps the page out of the menu. `ring` moves the proving ground of Chapter III's talk to where the host has it. Unset,
 * the rules below stand. */
export const modeHost: {
  open: ((id: string) => boolean | null) | null; hint: ((id: string) => string) | null;
  asks: ((id: string) => string | null) | null; enter: ((id: string, start: () => void) => void) | null;
  label: string | null; next: (() => string | null) | null; hidden: (() => boolean) | null;
  ring: { where: string; more: string; hint: string } | null;
} = { open: null, hint: null, asks: null, enter: null, label: null, next: null, hidden: null, ring: null };

/** Practice can be recovered from a journey's trophies or this device's ranked runs. */
export function trainingBest(bossOnly = false) {
  const values = [Number(G.save.flags[bossOnly ? 'boss_trial_best' : 'trial_best'] ?? 0), bestRounds(bossOnly)];
  if (!bossOnly) values.push(...(G.save.trialMilestones ?? []));
  return Math.floor(Math.max(0, ...values.filter((n) => Number.isFinite(n) && n >= 0)));
}
export const trainingOpen = (id = 'trial') => modeHost.open?.(id) ?? (flag('relic_taken') || trainingBest() > 0 || trainingBest(true) > 0);

/** Earlier milestones plus the exact highest available round; all skips are unranked. */
export function trainingStarts(bossOnly = false): number[] {
  const best = trainingBest(bossOnly);
  return [...new Set([1, ...[10, 20, 30, 40, 50, 75, 100].filter((w) => best >= w), ...(best > 1 ? [best] : [])])].sort((a, b) => a - b);
}

/** Enter the Trial from anywhere; leaving it returns you to this spot. */
export function startTraining(fromWave = 1, bossOnly = false, original?: string, contract?: ContractId) {
  const W = G.world;
  const s = G.save;
  s.flags.echo_trial_species = original && ECHO_SPECIES[original] && s.echoes.some((e) => e.species === original) ? original : '';
  s.flags.trial_contract = !bossOnly && isContract(contract) ? contract : '';
  markReturn();
  s.flags.trial_from = fromWave;
  s.flags.trial_mode = bossOnly ? 'boss' : 'survival';
  W.transition('trial_arena', 'start');
}

/** Leave a run in progress, and remember where to come back to from the arena. */
function markReturn() {
  const W = G.world;
  if (W.room.id === 'trial_arena' && W.story.ch3.rounds.active) W.story.ch3.rounds.stop();
  if (W.room.id === 'trial_arena') return;
  // A room the save does not stand in is a run's own (the Phaser build's Wilderness), gone when the run is: the way back
  // is where the journey stands.
  if (G.save.room !== W.room.id) { if (G.save.room !== 'trial_arena') G.save.flags.trial_return = `${G.save.room}|${G.save.spawn}`; return; }
  // Come back through the nearest named spawn of the room you left.
  const p = W.player;
  let best = 'start', bd = Infinity;
  for (const [name, sp] of Object.entries(W.room.spawns)) {
    const d = Math.abs(sp.x * 16 - p.x) + Math.abs(sp.y * 16 - p.y);
    if (d < bd) { bd = d; best = name; }
  }
  G.save.flags.trial_return = `${W.room.id}|${best}`;
}

// ---------------------------------------------------------------- the Boss Rush

/** Bosses needed before the rush opens: one boss is just a rematch. */
export const RUSH_MIN = 2;
export const rushCount = () => rushRoster(G.save.defeated).length;
export const rushOpen = () => modeHost.open?.('rush') ?? rushCount() >= RUSH_MIN;

/** Every beaten boss back to back in the arena; leaving returns you to this spot. */
export function startBossRush() {
  if (!rushOpen() || rushCount() < RUSH_MIN) return;
  markReturn();
  G.save.flags.trial_from = 1;
  G.save.flags.trial_mode = 'rush';
  G.world.transition('trial_arena', 'start');
}

// ---------------------------------------------------------------- Extreme Survival

/** The Trial at its hardest, always from round 1, on its own board. */
export function startExtreme() {
  if (!trainingOpen('extreme')) return;
  G.save.flags.trial_contract = '';
  markReturn();
  G.save.flags.trial_from = 1;
  G.save.flags.trial_mode = 'extreme';
  G.world.transition('trial_arena', 'start');
}

// ---------------------------------------------------------------- the daily challenge

/** Today's seeded ten waves; a ranked run if today's attempt is unspent, else practice. */
export function startDaily(ranked: boolean) {
  if (!trainingOpen('daily')) return;
  markReturn();
  G.save.flags.trial_from = 1;
  G.save.flags.trial_mode = 'daily';
  G.save.flags.trial_daily = ranked ? 'ranked' : 'practice';
  G.world.transition('trial_arena', 'start');
}
