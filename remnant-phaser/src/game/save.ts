// The Phaser build's save is the original game's own SaveData (game/state.ts),
// kept under the Phaser build's key so trying it never touches progress in the
// live game. Elior's stats come from it through the original's derive(): his
// level, stat points, skills and equipped gear. A live save can be imported
// (copied, never moved): both builds are served from the same origin, so the
// live game's slots are in this browser's storage.

import { newGame, migrateSave, derive, gainXp as stateGainXp, absorbEcho, type SaveData, type Derived } from '../../../remnant/src/game/state';
import { hasRoom } from './roomFacts';
import { settleArcher } from './archer';
import { settleKits } from './heroKit';
import { guardedRead, guardedWrite } from './saveGuard';
import { migrateDay } from './day';
import { settleHorde } from './horde/board';
import { settleFire } from './fire';
import { settleWild } from './wilderness/wildSave';
import { settleSecrets } from './secrets';
import { settleSupers } from './superChoice';
import { settlePosts } from './posts';

export type ArrowType = 'standard' | 'fire' | 'frost' | 'storm' | 'holy';
/** Phaser-only fields, all optional: the fighter in play, Elior's style, and Tirzah's loadout (her three ability slots,
 * the abilities she has been offered, the arrow types she has unlocked and the one nocked). */
export type PhaserSave = SaveData & {
  playableHero?: import('./style').PlayableHero; combatStyle?: import('./style').CombatStyle; bestStyle?: number;
  archerSkills?: (import('./abilities').ArcherSkillId | null)[]; archerKnown?: import('./abilities').ArcherSkillId[];
  quiver?: ArrowType[]; arrowType?: ArrowType;
  /** The other hero is out as an AI partner (game/partner.ts). */
  partnerOut?: boolean;
  /** A finished chapter being played again (Chapters → Replay): its bosses and commanders stand again there. */
  replay?: number;
  /** The Watch, the idle mode (POLISH_PLAN §18; game/watch/defs.ts). */
  watch?: import('./watch/defs').WatchSave;
  /** Silver left where the hero fell, one shade per death (game/shade.ts). */
  shades?: import('./shade').ShadeSave[];
  /** Where the hero last rested at an altar: a fall in that chapter rises there. */
  restAt?: { room: string; x: number; y: number };
  /** Psalms owned and worn (game/psalms.ts). */
  psalms?: { owned: import('./psalms').PsalmId[]; worn: import('./psalms').PsalmId[] };
  /** The Horde's records: the deepest stage reached, runs, and foes felled (game/horde). */
  horde?: import('./horde/board').HordeSave;
  /** The Refiner's Fire: the conditions chosen for a replay, and each chapter's seal (game/fire.ts). */
  fire?: import('./fire').FireSave;
  /** The Day: today's calls, the week's, the streak and the Chronicle (game/day.ts). */
  day?: import('./day').DaySave;
  /** Uri's level and XP, earned in the Horde (game/horde/uri.ts). */
  uri?: import('./horde/uri').UriSave;
  /** Uri's and Barak's own level, points, tree and gear (game/heroKit.ts). */
  kits?: Partial<Record<import('./heroKit').KitHero, import('./heroKit').KitSave>>;
  /** The super each hero has on the button; his first ultimate when absent (game/superChoice.ts). */
  supers?: Partial<Record<import('./style').PlayableHero, import('./superChoice').SuperChoice>>;
  /** The hidden rooms of Chapters II, X and XIV whose caches have been opened (game/secrets.ts). */
  secretsFound?: string[];
  /** The Wilderness's Patterns learned and the wells' lasting steps (game/wilderness/patterns.ts). */
  wild?: import('./wilderness/wildSave').WildSave;
  /** Which of the Rest's posts are open, asked for and kept: the ways to play beside the journey (game/posts.ts). */
  posts?: import('./posts').PostsSave;
};
/** The levels at which her arrow types join the quiver. */
export const ARROW_LEVELS: Record<ArrowType, number> = { standard: 1, fire: 8, frost: 12, storm: 18, holy: 24 };

const KEY = 'remnant-phaser.save.v2';
export const activeSlot = () => { const n = Number(read('remnant-phaser.active-slot') ?? 0); return [0, 1, 2].includes(n) ? n : 0; };
export const selectSlot = (slot: number) => { try { localStorage.setItem('remnant-phaser.active-slot', String(slot)); } catch {} };
const activeKey = () => activeSlot() === 0 ? KEY : `remnant-phaser.save.slot${activeSlot()}`;
const EARLY_SKILLS = ['sword_word', 'trumpet', 'shield_faith'] as const;
/** Parts 1–8 always provided these three buttons, without recording a loadout. */
function earlyLoadout(s: SaveData) {
  if (!s.flags.phaser_loadout_v1) {
    // Given, not learned: a reset of the skill tree leaves the Shield alone (respec.ts).
    if (!s.abilities.includes('shield_faith')) s.flags.shield_given = true;
    for (const id of EARLY_SKILLS) if (!s.abilities.includes(id)) s.abilities.push(id);
    if (!s.equippedSkills.some(Boolean)) s.equippedSkills = [...EARLY_SKILLS];
    s.flags.phaser_loadout_v1 = true;
  }
  return s;
}
/** The Phaser build's first save format (parts 1–5), converted on first load. */
const KEY_V1 = 'remnant-phaser.save.v1';
const LIVE_SLOTS = 3;
const liveKey = (slot: number) => `remnant-save-${slot}`;

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };

/** The original's own fill-ins for older saves (game/save.ts `migrate`, then state.ts `migrateSave`), and this build's.
 * Every way a journey comes into play goes through here: the home screen, and a slot or a code from the menu
 * (classic/shim/save.ts). */
export function settle(d: SaveData): SaveData {
  d.keyItems ??= [];
  d.altarsLit ??= ['sanctuary'];
  d.secrets ??= [];
  d.formations ??= [];
  d.echoMode ??= 'follow';
  d.affinity ??= { mara: 0, azriel: 0, tobiah: 0 };
  d.choices ??= {};
  d.equippedSkills ??= [null, null, null];
  migrateSave(d);
  settleArcher(d);
  settleKits(d as PhaserSave);
  migrateDay(d as PhaserSave);
  settleHorde(d as PhaserSave);
  settleFire(d as PhaserSave);
  settleWild(d as PhaserSave);
  settleSecrets(d as PhaserSave);
  settleSupers(d as PhaserSave);
  settleLessons(d as PhaserSave);
  settlePosts(d as PhaserSave);
  // Repair, never refuse (save-systems skill): an amount that is not a finite number, or is negative, becomes 0, and
  // the level at least 1, so one bad value never stops a journey from loading.
  const num = d as unknown as Record<string, unknown>;
  for (const k of ['silver', 'xp', 'ce', 'kills', 'statPoints', 'skillPoints', 'balm'] as const) {
    const v = num[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) num[k] = 0;
  }
  if (!Number.isFinite(d.level) || d.level < 1) d.level = 1;
  if (!Number.isFinite(d.hp)) d.hp = 9999;
  const kit=d as PhaserSave;
  if(kit.playableHero!==undefined&&!['elior','tirzah','uri','barak'].includes(kit.playableHero))delete kit.playableHero;
  if(kit.combatStyle!==undefined&&!['vanguard','wraith','sentinel'].includes(kit.combatStyle))delete kit.combatStyle;
  if(kit.bestStyle!==undefined)kit.bestStyle=Number.isFinite(kit.bestStyle)?Math.max(0,Math.min(6,Math.floor(kit.bestStyle))):0;
  // Tirzah's loadout: drop anything unknown, keep three slots, and nock only an unlocked arrow.
  const archer=['deliverance','jonathan','mark','rain','watchman','quiver'];
  if(kit.archerSkills!==undefined)kit.archerSkills=Array.isArray(kit.archerSkills)?[0,1,2].map(i=>archer.includes(kit.archerSkills![i] as string)?kit.archerSkills![i]:null):undefined;
  if(kit.archerKnown!==undefined)kit.archerKnown=Array.isArray(kit.archerKnown)?kit.archerKnown.filter(id=>archer.includes(id)):undefined;
  if(kit.quiver!==undefined)kit.quiver=Array.isArray(kit.quiver)?kit.quiver.filter(t=>t in ARROW_LEVELS):undefined;
  if(kit.arrowType!==undefined&&!(kit.quiver??['standard']).includes(kit.arrowType))delete kit.arrowType;
  if(kit.partnerOut!==undefined&&typeof kit.partnerOut!=='boolean')delete kit.partnerOut;
  if (!hasRoom(d.room)) { d.room = 'sanctuary'; d.spawn = 'start'; }
  return d;
}

/** The first minute's fight, the lesson for each hero and the first cards of the Horde and the Watch are for those who
 * have not been there: a journey from before they existed counts what it has already played as seen, once. */
function settleLessons(s: PhaserSave) {
  if (s.flags.lessons_v1) return;
  s.flags.lessons_v1 = true;
  const seen = (s.coached ??= {}), begun = s.visited?.length > 0 || s.playtime > 0;
  if (begun) s.flags.cold_open = true;
  if (s.playableHero && s.playableHero !== 'elior') seen[s.playableHero] ??= 1;
  if ((s.archer?.xp ?? 0) > 0) seen.tirzah ??= 1;
  if (s.kits?.uri || (s.uri?.xp ?? 0) > 0) seen.uri ??= 1;
  if (s.kits?.barak) seen.barak ??= 1;
  if ((s.horde?.runs ?? 0) > 0) seen.horde ??= 1;
  if (s.watch) seen.watch ??= 1;
}

function parse(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as SaveData;
    return d && d.version === 1 && typeof d.level === 'number' ? settle(d) : null;
  } catch {
    return null;
  }
}

export function newSave(story = false): SaveData {
  const s = settle(newGame());
  if (story) { s.flags.phaser_loadout_v1 = true; return s; }
  // Without the story nobody is there to ask: the old rules.
  (s as PhaserSave).posts = { had: true, open: {}, seen: {} };
  return earlyLoadout(s);
}

/** A save from parts 1–5 of the port: its journey carried into the original's format. */
function fromV1(raw: string): SaveData | null {
  try {
    const o = JSON.parse(raw) as { room?: string; spawn?: string; level?: number; xp?: number; hp?: number; silver?: number; flags?: Record<string, boolean | number | string>; kills?: number; ce?: number; balm?: number; balmMax?: number; defeated?: string[]; purified?: string[] };
    if (!o || typeof o.room !== 'string') return null;
    const s = newSave();
    // The original's level-ups give stat and skill points; a carried level brings its points.
    stateGainXp(s, 0);
    for (let lv = 1; lv < (o.level ?? 1); lv++) { s.level++; s.statPoints += 3; s.skillPoints += 1; }
    Object.assign(s, {
      room: o.room, spawn: o.spawn ?? 'start', xp: o.xp ?? 0, silver: o.silver ?? s.silver, kills: o.kills ?? 0,
      ce: o.ce ?? 0, balm: o.balm ?? s.balm, balmMax: o.balmMax ?? s.balmMax, hp: o.hp && o.hp > 0 ? o.hp : 9999,
      flags: { ...o.flags }, defeated: [...(o.defeated ?? [])],
    });
    const d = derive(s);
    for (const sp of o.purified ?? []) absorbEcho(s, sp, d);
    return settle(s);
  } catch {
    return null;
  }
}

export function loadSave(): SaveData | null {
  const v2 = parse(guardedRead(activeKey()));
  if (v2) return earlyLoadout(v2);
  const v1 = read(KEY_V1);
  return v1 ? fromV1(v1) : null;
}

/** After a backup is restored nothing in this session may save again: the page reloads onto the restored journeys
 * (game/backupUi.ts), and a save on the way out would put the old journey back over them. */
let frozen = false;
export const freezeSaves = () => { frozen = true; };

export function writeSave(s: SaveData) {
  if (frozen) return;
  s.updated = Date.now();
  // The save it replaces becomes the backup (game/saveGuard.ts); private mode keeps this session only.
  guardedWrite(activeKey(), JSON.stringify(s));
}

/** The live game's slots, for the title's import (read-only). */
export function liveSlots(): { slot: number; save: SaveData }[] {
  const out: { slot: number; save: SaveData }[] = [];
  for (let i = 0; i < LIVE_SLOTS; i++) {
    const s = parse(read(liveKey(i)));
    if (s) out.push({ slot: i, save: s });
  }
  return out;
}

/** Copy a live slot into the Phaser build's save. The live slot is left as it was. */
export function importLive(slot: number): SaveData | null {
  const s = parse(read(liveKey(slot)));
  // A live journey keeps its earned abilities and intentional empty slots.
  if (s) { s.flags.phaser_loadout_v1 = true; writeSave(s); }
  return s;
}

/** Elior's stats from the save: the original's derive() (stats, skills, gear). */
export const stats = (s: SaveData): Derived => derive(s);

/** Add experience the original's way (stat and skill points each level); returns the levels gained. */
export const gainXp = (s: SaveData, xp: number) => stateGainXp(s, xp);
