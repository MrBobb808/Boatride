// The Horde between runs (NEXT_PLAN.md D1). Every run leaves embers; embers buy a permanent board of small upgrades,
// sized so a full board is about 40% stronger than none, never several times. From a best stage of 3 a run can be
// made harder for more embers (mutators), and a run can have an end: the Long Night is held when its fifth monarch
// falls. Pure numbers and the save; the scene applies them and draws the camp (scenes/Horde.ts).
import type { PhaserSave } from '../save';
import type { LandId } from './defs';

export type BoardId = 'might' | 'vigor' | 'haste' | 'reach' | 'redraw' | 'banish' | 'headstart';
export interface BoardDef { id: BoardId; name: string; per: string; max: number; base: number; step: number }
export const BOARD: BoardDef[] = [
  { id: 'might', name: 'Whetted Edge', per: '+4% damage', max: 5, base: 30, step: 30 },
  { id: 'vigor', name: 'Watchman\'s Bread', per: '+6% health', max: 5, base: 30, step: 30 },
  { id: 'haste', name: 'Ready Hands', per: 'weapons 2% quicker', max: 3, base: 40, step: 40 },
  { id: 'reach', name: 'Gleaner\'s Reach', per: '+10% pickup reach', max: 3, base: 30, step: 30 },
  { id: 'redraw', name: 'Second Thought', per: '+1 redraw each run', max: 2, base: 60, step: 60 },
  { id: 'banish', name: 'Set Aside', per: '+1 banish each run', max: 2, base: 60, step: 60 },
  { id: 'headstart', name: 'Early Watch', per: 'begin a level higher', max: 3, base: 50, step: 40 },
];
const DEF = Object.fromEntries(BOARD.map((b) => [b.id, b])) as Record<BoardId, BoardDef>;

export type MutId = 'iron' | 'legion' | 'frail' | 'moonless';
export interface MutDef { id: MutId; name: string; says: string; embers: number }
/** Harder runs, by choice, for more embers. Open from a best stage of 3. */
export const MUTATORS: MutDef[] = [
  { id: 'iron', name: 'Iron Host', says: 'Foes have 35% more health', embers: 0.3 },
  { id: 'legion', name: 'Legion', says: 'They come 40% faster', embers: 0.4 },
  { id: 'frail', name: 'Thin Mail', says: 'You have 30% less health', embers: 0.3 },
  { id: 'moonless', name: 'Moonless', says: 'Your lantern reaches 40% less far', embers: 0.35 },
];
/** Those Today's Horde draws from: the first three, for good, so that a new hardship never changes anyone's day. */
const DAY_MUTS = 3;
export const MUT_OPEN = 3;

/** The nine lands, in the order of defs.ts BIOMES (spelled out here: the save is read on the first screen, which has no
 *  need of the lands themselves). */
export const LAND_IDS: LandId[] = ['ashen', 'shinar', 'valley', 'hunt', 'plague', 'cinders', 'graves', 'mire', 'pit'];
/** A land's three standards, as bits: its monarch felled, felled under a hardship, and he never under half his health. */
export const RAISED = { felled: 1, hard: 2, whole: 4 };
export const STANDARDS = LAND_IDS.length * 3;
export const standardsOf = (h: HordeSave | undefined) => LAND_IDS.reduce((a, id) => { const b = h?.lands?.[id] ?? 0; return a + (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1); }, 0);
/** What they open, by how many are raised in all. */
export type StandardStart = 'lion' | 'chains' | 'frost';
export const OPENS: { at: number; says: string; start?: StandardStart; name?: string }[] = [
  { at: 3, says: 'a run can begin with the Roar of the Lion', start: 'lion', name: 'Roar of the Lion' },
  { at: 6, says: 'a third road out of each land' },
  { at: 9, says: 'a run can begin with the Chains of Judgment', start: 'chains', name: 'Chains of Judgment' },
  { at: 12, says: 'a new hardship, Moonless' },
  { at: 15, says: 'a run can begin with the Crown of Frost', start: 'frost', name: 'Crown of Frost' },
  { at: 18, says: 'a gift at the third level too' },
];
const ROADS_AT = 6, MOONLESS_AT = 12, GIFT_AT = 18;
export const roadsOn = (h: HordeSave | undefined) => (standardsOf(h) >= ROADS_AT ? 3 : 2);
export const earlyGift = (h: HordeSave | undefined) => standardsOf(h) >= GIFT_AT;
/** Raise what a monarch's fall has won there; the bits that are new. */
export function raiseStandards(h: HordeSave, land: LandId, bits: number) {
  const was = h.lands?.[land] ?? 0, fresh = bits & 7 & ~was;
  if (fresh) (h.lands ??= {})[land] = was | fresh;
  return fresh;
}

/** The Long Night: a run with an end. Held when this stage's monarch falls. */
export const NIGHT_STAGES = 5, NIGHT_BONUS = 1.5;
/** The Sally: three lands, three monarchs, then dawn. Shorter stages than the rest, and a bonus when it is held. */
export const SALLY_TIMES = [60, 70, 80], SALLY_STAGES = SALLY_TIMES.length, SALLY_BONUS = 1.2;
export type HordeMode = 'sally' | 'night' | 'day' | 'endless';
const MODES: HordeMode[] = ['sally', 'night', 'day', 'endless'];
/** The people brought in at the gate: a caravan brought through, a monarch's fall that frees the road. */
export const FOLK = { caravan: 6, monarch: 3 };

/** A stage's events (events.ts): an altar held, a caravan brought through, a cursed brazier lit and outlived. */
export type EventId = 'shrine' | 'caravan' | 'brazier';
/** Deeds: enough of one event, over any runs, opens a relic a run may begin with. One at a time, worth one level-up card. */
export interface DeedDef { id: EventId; goal: number; says: string; relic: 'hallowed' | 'seraphs' | 'pillar'; name: string }
export const DEEDS: DeedDef[] = [
  { id: 'shrine', goal: 3, says: 'Hold the old altar', relic: 'hallowed', name: 'Hallowed Ground' },
  { id: 'caravan', goal: 3, says: 'Bring a caravan through', relic: 'seraphs', name: 'Ring of Light' },
  { id: 'brazier', goal: 3, says: 'Light and outlive a cursed brazier', relic: 'pillar', name: 'Pillar of Fire' },
];

export interface HordeSave { best: number; runs: number; kills: number; bestKills: number; embers?: number; board?: Partial<Record<BoardId, number>>; muts?: MutId[]; mode?: HordeMode; nights?: number;
  /** Sallies held, and the people brought in at the gate over every run. */
  sallies?: number; folk?: number;
  /** Today's Horde: the day its one ranked run was spent, and the best of each day's (key, stage, foes). */
  dayRun?: string; dayBest?: { key: string; stage: number; kills: number };
  /** Events won over every run, and the relic a run begins with (one a deed has opened). */
  events?: Partial<Record<EventId, number>>; start?: DeedDef['relic'] | StandardStart;
  /** The longest streak, and each land's standards (RAISED). */
  bestStreak?: number; lands?: Partial<Record<LandId, number>> }
export const hordeOf = (s: PhaserSave): HordeSave => (s.horde ??= { best: 0, runs: 0, kills: 0, bestKills: 0 });

export const rank = (h: HordeSave | undefined, id: BoardId) => Math.max(0, Math.min(DEF[id].max, Math.floor(h?.board?.[id] ?? 0)));
export const costOf = (id: BoardId, r: number) => DEF[id].base + DEF[id].step * r;
export function buy(h: HordeSave, id: BoardId) {
  const r = rank(h, id), c = costOf(id, r);
  if (r >= DEF[id].max || (h.embers ?? 0) < c) return false;
  h.embers = (h.embers ?? 0) - c;
  (h.board ??= {})[id] = r + 1;
  return true;
}
/** What the board gives a run. */
export function boardBonus(h: HordeSave | undefined) {
  return {
    dmg: 1 + 0.04 * rank(h, 'might'), hp: 1 + 0.06 * rank(h, 'vigor'), cd: 1 - 0.02 * rank(h, 'haste'), reach: 1 + 0.1 * rank(h, 'reach'),
    redraws: rank(h, 'redraw'), banishes: rank(h, 'banish'), levels: rank(h, 'headstart'),
  };
}
export const mutsOpen = (h: HordeSave | undefined) => (h?.best ?? 0) >= MUT_OPEN || (h?.sallies ?? 0) > 0;
/** The hardships this player can choose. */
export const mutsHad = (h: HordeSave | undefined) => (mutsOpen(h) ? MUTATORS.filter((m) => m.id !== 'moonless' || standardsOf(h) >= MOONLESS_AT) : []);
export const activeMuts = (h: HordeSave | undefined): MutId[] => mutsHad(h).filter((d) => (h?.muts ?? []).includes(d.id)).map((d) => d.id);
export function toggleMut(h: HordeSave, id: MutId) {
  if (!mutsHad(h).some((m) => m.id === id)) return;
  const on = new Set(h.muts ?? []);
  if (on.has(id)) on.delete(id); else on.add(id);
  h.muts = MUTATORS.map((m) => m.id).filter((m) => on.has(m));
}
export const mutBonus = (muts: MutId[]) => 1 + muts.reduce((a, m) => a + (MUTATORS.find((d) => d.id === m)?.embers ?? 0), 0);

export const tally = (h: HordeSave | undefined, id: EventId) => Math.max(0, Math.floor(h?.events?.[id] ?? 0));
export const deedDone = (h: HordeSave | undefined, d: DeedDef) => tally(h, d.id) >= d.goal;
/** Can a run begin with this relic: its deed is done, or the standards are raised? */
export const startOpen = (h: HordeSave | undefined, relic: HordeSave['start']) => DEEDS.some((d) => d.relic === relic && deedDone(h, d)) || OPENS.some((o) => !!o.start && o.start === relic && standardsOf(h) >= o.at);
/** The relic the next run begins with, if it is open. */
export const startRelic = (h: HordeSave | undefined) => (h?.start && startOpen(h, h.start) ? h.start : null);
export function chooseStart(h: HordeSave, relic: NonNullable<HordeSave['start']>) {
  if (h.start === relic) delete h.start;
  else if (startOpen(h, relic)) h.start = relic;
}
/** A run's events into the record; the deeds they finished. */
export function bankEvents(h: HordeSave, won: Record<EventId, number>) {
  const done: DeedDef[] = [];
  for (const d of DEEDS) {
    if (!won[d.id]) continue;
    const was = deedDone(h, d);
    (h.events ??= {})[d.id] = tally(h, d.id) + won[d.id];
    if (!was && deedDone(h, d)) done.push(d);
  }
  return done;
}
/** What a caravan's chest adds to the run's embers. */
export const caravanEmbers = (stage: number) => 6 + 2 * stage;

/** The embers a run leaves: for the foes felled and the stages reached, more under mutators and for a Night held. */
export function embersFor(kills: number, stage: number, muts: MutId[], held: boolean) {
  return Math.round((kills / 20 + (stage - 1) * 12 + stage * 4) * mutBonus(muts) * (held ? NIGHT_BONUS : 1));
}
/** The whole board's price (for pacing checks). */
export const boardTotal = () => BOARD.reduce((a, b) => { for (let r = 0; r < b.max; r++) a += costOf(b.id, r); return a; }, 0);

/** Repair, never refuse: odd amounts become sane. */
export function settleHorde(s: PhaserSave) {
  const h = s.horde as HordeSave | undefined;
  if (!h) return;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  h.embers = n(h.embers); h.nights = n(h.nights); h.sallies = n(h.sallies); h.folk = Math.min(1e7, n(h.folk));
  const b: Partial<Record<BoardId, number>> = {};
  for (const d of BOARD) { const r = Math.min(d.max, n(h.board?.[d.id])); if (r) b[d.id] = r; }
  h.board = b;
  // The standards: what an older record shows was felled is raised once, before there were any.
  const lands: Partial<Record<LandId, number>> = {}, held = h.lands as unknown;
  if (held && typeof held === 'object' && !Array.isArray(held)) for (const id of LAND_IDS) { const v = n((held as Record<string, unknown>)[id]) & 7; if (v) lands[id] = v; }
  if (held === undefined) for (let i = 1; i < Math.min(n(h.best), LAND_IDS.length + 1); i++) lands[LAND_IDS[i - 1]] = RAISED.felled;
  h.lands = lands;
  h.bestStreak = Math.min(1e6, n(h.bestStreak));
  h.muts = Array.isArray(h.muts) ? MUTATORS.map((m) => m.id).filter((m) => h.muts!.includes(m) && (m !== 'moonless' || standardsOf(h) >= MOONLESS_AT)) : [];
  h.mode = MODES.includes(h.mode!) ? h.mode : 'endless';
  const ev: Partial<Record<EventId, number>> = {}, had = h.events as Partial<Record<EventId, unknown>> | undefined;
  for (const d of DEEDS) { const v = Math.min(1e6, n(had?.[d.id])); if (v) ev[d.id] = v; }
  if (Object.keys(ev).length) h.events = ev; else delete h.events;
  if (!startRelic(h)) delete h.start;
  if (typeof h.dayRun !== 'string') delete h.dayRun;
  if (h.dayBest && (typeof h.dayBest.key !== 'string' || !(n(h.dayBest.stage) > 0))) delete h.dayBest;
}

// ---------------------------------------------------------------- today's Horde

/** The local day, YYYY-MM-DD. */
const dayKeyOf = (t: number) => { const d = new Date(t), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
/** Today's Horde: one hardship chosen by the date for everyone, and one ranked run a day. Embers ×1.25. */
export const DAY_EMBERS = 1.25;
export function dayHorde(now = Date.now()) {
  const key = dayKeyOf(now);
  let h = 2166136261;
  for (const c of 'horde:' + key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return { key, mut: MUTATORS[(h >>> 0) % DAY_MUTS] };
}
export const dayRunUsed = (h: HordeSave | undefined, now = Date.now()) => h?.dayRun === dayHorde(now).key;
/** A day's ranked run has ended: spend today's try and keep its result. Returns whether it was today's first. */
export function recordDayRun(h: HordeSave, stage: number, kills: number, now = Date.now()) {
  const d = dayHorde(now);
  if (h.dayRun === d.key) return false;
  h.dayRun = d.key;
  h.dayBest = { key: d.key, stage, kills };
  return true;
}
