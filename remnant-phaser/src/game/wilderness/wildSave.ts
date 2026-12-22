/**
 * The Wilderness's lasting record (`PhaserSave.wild`, optional): the Patterns learned and the ranks of the wells'
 * lasting steps (game/wilderness/patterns.ts). Kept apart from the Patterns' tables so the save's loader, which the
 * home screen needs, stays light.
 */
import type { PhaserSave } from '../save';

export interface WildSave {
  learned: string[]; vial: number; strand: number; reroll: number;
  /** The best heat the Morning Gate has fallen under (heat.ts). */
  heat?: number;
  /** A run under way, kept so a phone that closes the app does not lose it (run.ts `stashWild`, `resumeWilds`). */
  run?: WildRunSave;
}
/** A run's state. Its rooms are not kept: `planRun(seed)` makes the same ones again. Rooms are kept by index. */
export interface WildRunSave {
  seed: number; i: number; manna: number; strands: { zeal: number; wisdom: number; endurance: number };
  psalms: string[]; gift: string | null; carried: string[]; vials: number; revived: boolean;
  /** Wells whose Psalm was taken (and Dens whose chest was opened, altars used) or redrawn, rooms whose Strand was found, wells already drawn from. */
  took: number[]; redrawn: number[]; found: number[]; drawn: number[];
  heat: number; daily: boolean; ranked: boolean; day: string; kills: number; t0: number;
  /** Where the run began (the journey's own room never moves), and the Morning Gate's boss. */
  ret: { room: string; spawn: string }; boss: string;
  /** Style that pays: each fight room's grade so far (a style rank, 0–6). Optional: older saved runs have none. */
  grades?: number[];
  /** The playtime the run had been under way when kept (its time on the board leaves out the time it waited).
   * Optional: older saved runs count from `t0`. */
  elapsed?: number;
  /** The room just cleared's reward not yet in hand when kept (run.ts `owed`), given when the run is taken up again. */
  owed?: { strand: boolean; pattern: string | null };
  /** The doors taken, one for each land's fork (0 the low, 1 the high, null not yet). Absent in a run kept before there
   * were forks: `resumeWilds` finds it a sensible room. */
  doors?: (number | null)[];
  /** The Cursed Altars' curses taken, in order (at most two); an altar used is in `took`, as is a Den's opened chest. */
  curses?: string[];
  /** A Passage under way: the seconds already spent in it, so closing the app is no way to cross it quicker. */
  clock?: number;
  /** What the run hides and offers once, already had: a hollow behind a cracked wall (`niche:3`), the side door's chest
   * (`side:7`), the accursed chest (`hoard:8`), each with its room's place. Absent in older runs, as are the next two. */
  got?: string[];
  /** Foes still to fall before the accursed chest's curse lifts. */
  hex?: number;
  /** The Legendary Power lent at the second well: its place among the three offered, and what it is for each hero. */
  power?: { slot: number; by: Record<string, string> };
}
/** A run's rooms: three lands of a fight, a room chosen, a guardian and a well, then the gate (gen.ts). */
export const RUN_ROOMS = 13;
/** The curses an altar can offer (run.ts CURSES), and the most a run carries. */
export const CURSE_IDS = ['rod', 'iron', 'cisterns'] as const;
export const MAX_CURSES = 2;
const GIFTS = ['rock', 'quail', 'serpent', 'rod', 'cloud'];
const HEROES = ['elior', 'tirzah', 'uri', 'barak'];
const PATTERN = /^(psalm|gift):[a-z_]+$/;
/** Each lasting step's ranks (patterns.ts gives one price per rank). */
export const STEP_MAX = { vial: 1, strand: 3, reroll: 1 } as const;

/** Repair, never refuse: anything that is not a Pattern's id is dropped and ranks are kept within their steps. */
export function settleWild(s: PhaserSave) {
  const w = s.wild as Partial<WildSave> | undefined | null;
  if (w === undefined) return;
  if (!w || typeof w !== 'object') { delete s.wild; return; }
  w.learned = Array.isArray(w.learned) ? [...new Set(w.learned.filter((id) => typeof id === 'string' && PATTERN.test(id)))] : [];
  for (const k of Object.keys(STEP_MAX) as (keyof typeof STEP_MAX)[]) {
    const v = Number(w[k]);
    w[k] = Number.isFinite(v) ? Math.max(0, Math.min(STEP_MAX[k], Math.floor(v))) : 0;
  }
  if (w.heat !== undefined) { const h = Math.floor(Number(w.heat)); if (Number.isFinite(h) && h > 0) w.heat = Math.min(5, h); else delete w.heat; }
  settleRun(w as WildSave);
}

const int = (v: unknown, lo: number, hi: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
const rooms = (v: unknown) => Array.isArray(v) ? [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < RUN_ROOMS))] : [];
const word = (v: unknown, re: RegExp) => typeof v === 'string' && re.test(v);

/** The run kept: amounts clamped and lists cleaned; a run whose seed, room or way home will not read is dropped. */
export function settleRun(w: WildSave) {
  const r = w.run as Partial<WildRunSave> | undefined | null;
  if (r === undefined) return;
  const seed = Number(r?.seed), i = Number(r?.i), ret = r?.ret as Partial<WildRunSave['ret']> | undefined;
  if (!r || typeof r !== 'object' || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !Number.isInteger(i) || i < 0 || i >= RUN_ROOMS
    || !ret || typeof ret !== 'object' || !word(ret.room, /^[a-z0-9_]+$/)) { delete w.run; return; }
  r.seed = seed; r.i = i;
  r.ret = { room: ret.room!, spawn: word(ret.spawn, /^[a-zA-Z0-9_]+$/) ? ret.spawn! : 'start' };
  r.manna = int(r.manna, 0, 1e6);
  const st = (r.strands && typeof r.strands === 'object' ? r.strands : {}) as Partial<WildRunSave['strands']>;
  r.strands = { zeal: int(st.zeal, 0, 99), wisdom: int(st.wisdom, 0, 99), endurance: int(st.endurance, 0, 99) };
  r.psalms = Array.isArray(r.psalms) ? [...new Set(r.psalms.filter((p) => word(p, /^[a-z_]+$/)))].slice(0, 3) : [];
  r.gift = GIFTS.includes(r.gift as string) ? r.gift! : null;
  r.carried = Array.isArray(r.carried) ? [...new Set(r.carried.filter((p) => word(p, PATTERN)))] : [];
  r.vials = int(r.vials, 0, 3);
  r.revived = r.revived === true;
  r.took = rooms(r.took); r.redrawn = rooms(r.redrawn); r.found = rooms(r.found); r.drawn = rooms(r.drawn);
  r.heat = int(r.heat, 0, 5);
  r.daily = r.daily === true;
  r.ranked = r.daily && r.ranked === true;
  r.day = typeof r.day === 'string' ? r.day.slice(0, 16) : '';
  r.kills = int(r.kills, 0, 1e7);
  r.t0 = Number.isFinite(Number(r.t0)) && Number(r.t0) >= 0 ? Number(r.t0) : 0;
  r.boss = word(r.boss, /^[a-z0-9_]+$/) ? r.boss! : 'idol';
  r.grades = Array.isArray(r.grades) ? r.grades.slice(0, RUN_ROOMS).map((g) => int(g, 0, 6)) : [];
  if (r.elapsed !== undefined) { const e = Number(r.elapsed); if (Number.isFinite(e) && e >= 0) r.elapsed = Math.min(e, 1e8); else delete r.elapsed; }
  if (r.doors !== undefined) { const d = r.doors as unknown; if (Array.isArray(d)) r.doors = [0, 1, 2].map((k) => (d[k] === 0 || d[k] === 1 ? d[k] : null)); else delete r.doors; }
  if (r.curses !== undefined) r.curses = Array.isArray(r.curses) ? [...new Set(r.curses.filter((c) => (CURSE_IDS as readonly string[]).includes(c)))].slice(0, MAX_CURSES) : [];
  if (r.clock !== undefined) { const c = Number(r.clock); if (Number.isFinite(c) && c > 0) r.clock = Math.min(c, 1e5); else delete r.clock; }
  if (r.got !== undefined) r.got = Array.isArray(r.got) ? [...new Set(r.got.filter((g) => word(g, /^((niche|side|hoard):\d{1,2}|elite:\d{1,2}:\d)$/)))].slice(0, 24) : [];
  if (r.hex !== undefined) { r.hex = int(r.hex, 0, 99); if (!r.hex) delete r.hex; }
  if (r.power !== undefined) {
    const p = r.power as Partial<NonNullable<WildRunSave['power']>> | null, by: Record<string, string> = {};
    if (p && typeof p === 'object' && p.by && typeof p.by === 'object') for (const h of HEROES) if (word(p.by[h], /^[a-z_]+$/)) by[h] = p.by[h];
    if (Object.keys(by).length) r.power = { slot: int(p!.slot, 0, 2), by }; else delete r.power;
  }
  if (r.owed !== undefined) {
    const o = r.owed as Partial<NonNullable<WildRunSave['owed']>> | null;
    if (!o || typeof o !== 'object') delete r.owed;
    else r.owed = { strand: o.strand === true, pattern: word(o.pattern, PATTERN) ? o.pattern! : null };
  }
}
