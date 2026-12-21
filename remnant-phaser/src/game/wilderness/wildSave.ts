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
  /** Wells whose Psalm was taken or redrawn, rooms whose Strand was found, wells already drawn from. */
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
}
/** A run's rooms: three lands of three fights and a well, then the gate (gen.ts). */
export const RUN_ROOMS = 13;
const GIFTS = ['rock', 'quail', 'serpent', 'rod', 'cloud'];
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
  if (r.owed !== undefined) {
    const o = r.owed as Partial<NonNullable<WildRunSave['owed']>> | null;
    if (!o || typeof o !== 'object') delete r.owed;
    else r.owed = { strand: o.strand === true, pattern: word(o.pattern, PATTERN) ? o.pattern! : null };
  }
}
