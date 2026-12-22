/**
 * The Wilderness run (POLISH_PLAN §22 phases 2 and 5): a chain of rooms made at its start, three lands of a fight, a
 * room chosen at two doors (an Elite Den, a Cursed Altar or a Passage), a guardian and a well, then the Morning Gate's
 * boss. Foes drop manna; it buys Strands at the well and is lost if kept past
 * it ("it bred worms, and stank", Exodus 16:20, KJV). A Strand is found in each room cleared; each raises health a
 * little and its colour's power a lot. Each well also offers one Psalm of three, worn for the run only. Death ends
 * the run. Nothing of the run is kept but what the hero earned (silver, experience, gear): the save's room stays where
 * the run began, so a reload mid-run wakes there. The run's own state is kept beside it (`PhaserSave.wild.run`,
 * `stashWild`), so the Wilderness card offers to resume it at the door of the room it was in (`resumeWilds`).
 */
import { num } from '../../../../remnant/src/core/fmt';
import type Phaser from 'phaser';
import type { World } from '../../scenes/World';
import type { Derived } from '../../../../remnant/src/game/state';
import type { Loot } from '../../../../remnant/src/game/tiles';
import { ROOMS } from '../../shared';
import { G } from '../../classic/shim/ctx';
import { pushLayer, popLayer } from '../../../../remnant/src/ui/dom';
import type { Action } from '../../../../remnant/src/core/input';
import { rushBoss } from '../../../../remnant/src/game/gauntlet';
import { rushRoster, rushName } from '../../../../remnant/src/game/rushKeys';
import { bossScale } from '../../../../remnant/src/game/difficulty';
import { trialXpUnit } from '../../../../remnant/src/game/data';
import { PSALMS, runWorn, wears, psalmIdle, type PsalmId } from '../psalms';
import { planRun, takeDoor, doorTo, isTrial, depthOf, foesAt, prizeAt, rng, BASE, FORK, FORK_SLOTS, START_X, FINISH, type Plan, type Stop, type RoadKind, type SecretDef } from './gen';
import { raiseGuardian, isBrood, isGuardian, type Guardian } from './guardian';
import { doorProp, chestProp, altarProp, lineProp, barProp, hoardProp, sideProp, wellProp, Hidden, Vent, Wafer, px, ROAD_NAME } from './props';
import { emblemIcon, iconRow, patternIcon } from './icons';
import { powerFor, powerOffer, powerActs, type RunPower } from './powers';
import { LEGENDS, legendary, codexRank, type Wearer } from '../../../../remnant/src/game/legendary';
import { rankedName, rankHeld } from '../../../../remnant/src/game/legendRanks';
import { rollGear } from '../../../../remnant/src/game/loot';
import { archerDrop } from '../archer';
import { rollPerk } from '../gearPerks';
import { CURSE_IDS, MAX_CURSES } from './wildSave';
import { Enemy } from '../../../../remnant/src/game/enemies';
import { canMark, markElite, markFoe, marksFor, rollMark } from '../../../../remnant/src/game/affixes';
import { fx } from '../../../../remnant/src/render/fx';
import type { GuidePoint } from '../../../../remnant/src/game/guide';
import { GAME_PACE } from '../pace';
import { HEATS, heatMult, fasting, furnace, openHeat, sealHeat, sealedHeat } from './heat';
import { recordRun } from '../../../../remnant/src/game/board';
import { RANKS } from '../style';
import { dayKey, daySeed } from '../../../../remnant/src/game/daily';
import { GIFTS, STEPS, STEP_IDS, LEARN_PRICE, wildSave, giftsKnown, psalmPool, unknownPatterns, stepRank, stepPrice, patternName, patternLine, type GiftId } from './patterns';
import type { WildRunSave } from './wildSave';
import type { PhaserSave } from '../save';

export type StrandKind = 'zeal' | 'wisdom' | 'endurance';
export const STRANDS: Record<StrandKind, { name: string; color: string; line: string }> = {
  zeal: { name: 'Zeal', color: '#ff7a4a', line: 'Blows strike 15% harder.' },
  wisdom: { name: 'Wisdom', color: '#7ab8ff', line: 'Abilities strike 25% harder and Covenant Energy returns faster.' },
  endurance: { name: 'Endurance', color: '#b8e07a', line: '12% more health.' },
};
/** What a Cursed Altar asks for the rest of the run, for more manna from everything in it (`mannaMult`). */
export type CurseId = (typeof CURSE_IDS)[number];
export const CURSES: Record<CurseId, { name: string; line: string; verse: string }> = {
  rod: { name: 'The Rod of Anger', line: 'Foes\' blows land 25% harder.', verse: '"the rod of mine anger" (Isaiah 10:5, KJV)' },
  iron: { name: 'Heaven as Iron', line: 'Foes have 25% more health.', verse: '"I will make your heaven as iron" (Leviticus 26:19, KJV)' },
  cisterns: { name: 'Broken Cisterns', line: 'The wells restore no Balm.', verse: '"broken cisterns, that can hold no water" (Jeremiah 2:13, KJV)' },
};
/** The accursed chest: how many foes lift its curse, and how much of the hero's whole health a foe's blow takes over its
 * own until then (never the last of it from full health). */
export const HOARD = { foes: 8, bite: 0.35 };
/** Every Strand adds this much health, whatever its colour. */
const STRAND_HP = 0.04;

interface Run {
  seed: number; plan: Plan; i: number;
  manna: number; strands: Record<StrandKind, number>; version: number;
  ret: { room: string; spawn: string };
  kills: number; t0: number;
  /** Rooms whose Strand has been found, and wells already drawn from. */
  found: Set<string>; drawn: Set<string>;
  bossKey: string; over: boolean;
  /** Phase 3: the gift the run began with, Patterns carried (lost unless learned), spare Balm vials, whether the
   * Serpent has turned back a fall, and the wells whose Psalm was taken or redrawn. */
  gift: GiftId | null; carried: string[]; vials: number; revived: boolean; took: Set<string>; redrawn: Set<string>;
  /** Phase 4: the Refiner's Fire it runs under, and whether it is Today's Wilderness (ranked: the day's first), begun
   * on `day`. */
  heat: number; daily: boolean; ranked: boolean; day: string;
  /** Style that pays: each fight room's grade (the best style rank reached in it), in the order cleared. */
  grades: number[];
  /** The manna and kills as the room was entered: a run taken up again at an uncleared fight's door, whose foes all
   * stand again, keeps these, not what was won in the room before the app closed. */
  entry: { manna: number; kills: number; hex: number };
  /** The cleared room's reward not yet in hand (its Strand on the floor or on the grade card, the land's Pattern on
   * the floor): a run taken up again in that room is given it. */
  owed: { strand: boolean; pattern: string | null } | null;
  /** Phase 5: the door taken at each land's fork (0 the low, 1 the high), the altars' curses carried, the seconds spent
   * in a Passage not yet crossed (counting from its first line), and the ordinary foes slain in this room (which seeds manna). */
  doors: (number | null)[]; curses: CurseId[]; clock: number; slain: number;
  /** What the run hides and offers once, already had: `niche:`, `side:` or `hoard:` and the room's place, or a Den
   * elite's spoils (`elite:`, the room's place and its own number). */
  got: Set<string>;
  /** Foes still to fall before the accursed chest's curse lifts, and the Legendary Power taken at the second well. */
  hex: number; power: RunPower | null;
}
let run: Run | null = null;

export const isWild = (id: string) => id.startsWith('wild_');
/** For the checks and the HUD: the run under way, if any. */
export function wildState() {
  if (!run) return null;
  return { seed: run.seed, i: run.i, rooms: run.plan.ids.length, stop: run.plan.stops[run.i], ids: run.plan.ids, manna: run.manna, strands: { ...run.strands }, psalms: [...runWorn], kills: run.kills, bossKey: run.bossKey, over: run.over, gift: run.gift, carried: [...run.carried], vials: run.vials, revived: run.revived, heat: run.heat, daily: run.daily, ranked: run.ranked, grades: [...run.grades], offer: strandOffer(run.seed, run.i),
    got: [...run.got], hex: run.hex, power: run.power ? { slot: run.power.slot, by: { ...run.power.by } } : null, secs: runSecs(G.save as PhaserSave), side: run.plan.side, hoard: run.plan.hoard, secret: run.plan.secrets[run.plan.ids[run.i]] ?? null, marks: G.world?.ents ? G.world.ents.filter((e: unknown) => e instanceof Enemy && e.mark).map((e: unknown) => (e as Enemy).mark!.id) : [],
    stops: [...run.plan.stops], doors: [...run.doors], curses: [...run.curses], mannaMult: mannaMult(), clock: run.clock, cleared: run.found.has(run.plan.ids[run.i]), land: run.plan.lands[run.i].id,
    forks: Object.fromEntries(FORK_SLOTS.map((i) => [i, run!.plan.forks[i].map((d) => ({ id: d.id, stop: d.stop, land: d.land.id }))])), curseOffer: curseOffer(), guardian: guardian ? { hp: guardian.e.hp, maxHp: guardian.e.maxHp, kind: guardian.e.kind, title: guardian.title, woken: guardian.woken, raged: guardian.raged, acts: guardian.acts, act: guardian.act, w: guardian.e.body.w, h: guardian.e.body.h } : null };
}

/** The Strands carried, folded into a hero's numbers (World.d). Cached per base so per-frame reads stay cheap. */
const folded = new WeakMap<Derived, { v: number; d: Derived }>();
export function withStrands(d: Derived): Derived {
  if (!run) return d;
  const c = folded.get(d);
  if (c && c.v === run.version) return c.d;
  const s = run.strands, all = s.zeal + s.wisdom + s.endurance;
  const out: Derived = { ...d, atk: d.atk * (1 + 0.15 * s.zeal), abil: d.abil * (1 + 0.25 * s.wisdom), ceRegen: d.ceRegen * (1 + 0.15 * s.wisdom),
    maxHp: Math.round(d.maxHp * (1 + 0.12 * s.endurance + STRAND_HP * all)) };
  folded.set(d, { v: run.version, d: out });
  return out;
}
/** Zeal's share of the hero's blow, taken back out where the run must not grow with it (the boss's size). */
const zealMult = () => (run ? 1 + 0.15 * run.strands.zeal : 1);

/** Today's Wilderness: the same rooms for everyone on the date. */
export const daySeedWild = (key = dayKey()) => (daySeed(key) ^ 0x5eed1e) >>> 0;
export const dayRanked = (w: World) => w.save.flags.wild_day_run !== dayKey();

/** Begin a run from wherever the hero stands: under a heat (up to the one open), or as Today's Wilderness. */
export function startWilds(w: World, seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, o: { heat?: number; daily?: boolean } = {}) {
  if (run && !run.over) return false;
  const daily = !!o.daily, heat = daily ? 0 : Math.max(0, Math.min(openHeat(w.save), Math.floor(o.heat ?? 0)));
  const ranked = daily && dayRanked(w);
  if (daily) {
    seed = daySeedWild();
    w.save.flags.wild_day_run = dayKey();
    w.save.flags.wild_day_runs = Number(w.save.flags.wild_day_runs ?? 0) + 1;
  }
  const ret = run?.ret ?? { room: isWild(w.save.room) ? 'sanctuary' : w.save.room, spawn: w.save.spawn ?? 'start' };
  clear(w);
  const plan = planRun(seed);
  for (const r of plan.all) ROOMS[r.id] = r as (typeof ROOMS)[string];
  const beaten = rushRoster(w.save.defeated ?? []);
  run = { seed, plan, i: 0, manna: 0, strands: { zeal: 0, wisdom: 0, endurance: 0 }, version: 1, ret, kills: 0, t0: w.save.playtime ?? 0,
    found: new Set(), drawn: new Set(), bossKey: beaten.length ? beaten[seed % beaten.length] : 'idol', over: false,
    gift: null, carried: [], vials: fasting(heat) ? 0 : stepRank(w.save, 'vial'), revived: false, took: new Set(), redrawn: new Set(), heat, daily, ranked, day: dayKey(), grades: [],
    entry: { manna: 0, kills: 0, hex: 0 }, owed: null, doors: [null, null, null], curses: [], clock: 0, slain: 0, got: new Set(), hex: 0, power: null };
  // A Cord Begun: the run begins with a Strand for each rank.
  const first: StrandKind[] = ['zeal', 'endurance', 'wisdom'];
  for (let n = 0; n < stepRank(w.save, 'strand'); n++) run.strands[first[n % 3]]++;
  w.save.flags.wild_runs = Number(w.save.flags.wild_runs ?? 0) + 1;
  w.goTo(plan.ids[0], 'left');
  offerGift(w);
  return true;
}
const offerGift = (w: World) => { if (giftsKnown(w.save).length) w.time.delayedCall(900, () => { if (run && run.i === 0 && !run.gift && !run.over) giftCard(w); }); };

/** The run as the save keeps it: its rooms by index, since `planRun(seed)` makes them again. */
function snapshot(r: Run, playtime: number): WildRunSave {
  const at = (ids: Set<string>) => [...ids].map((id) => r.plan.ids.indexOf(id)).filter((i) => i >= 0);
  // In a room not yet won, what was won in it is not kept: taken up again, every foe of the room stands again. (An
  // elite's spoils go to the lasting save, so `got` keeps that they were had: `wildSpoils`.)
  const fresh = isTrial(r.plan.stops[r.i]) && !r.found.has(r.plan.ids[r.i]);
  return { seed: r.seed, i: r.i, manna: fresh ? r.entry.manna : r.manna, strands: { ...r.strands }, psalms: [...runWorn], gift: r.gift, carried: [...r.carried], vials: r.vials,
    revived: r.revived, took: at(r.took), redrawn: at(r.redrawn), found: at(r.found), drawn: at(r.drawn), heat: r.heat, daily: r.daily, ranked: r.ranked,
    day: r.day, kills: fresh ? r.entry.kills : r.kills, t0: r.t0, elapsed: Math.max(0, playtime - r.t0), ret: { ...r.ret }, boss: r.bossKey,
    grades: [...r.grades], doors: [...r.doors], curses: [...r.curses], ...(fresh && r.clock > 0 ? { clock: r.clock } : {}), got: [...r.got], ...(r.hex > 0 || r.entry.hex > 0 ? { hex: fresh ? r.entry.hex : r.hex } : {}), ...(r.power ? { power: { slot: r.power.slot, by: { ...r.power.by } } } : {}), ...(r.owed && (r.owed.strand || r.owed.pattern) ? { owed: { ...r.owed } } : {}) };
}
/** Keep the run under way in the save (World.persist, before each write): a run that has ended is dropped. A suspended
 * run (the app was closed, or the World scene left for the title, the Horde or the Watch: `forgetWild`) is in the save
 * but not in memory, and is left alone until it is resumed or abandoned. */
export function stashWild(s: PhaserSave) {
  if (!run) return;
  if (run.over) { if (s.wild) delete s.wild.run; return; }
  wildSave(s).run = snapshot(run, s.playtime ?? 0);
}
/** The World scene is going (to the title, the Horde, the Watch): the run in memory is let go, its saved copy kept, so
 * the next World meets no stale run and the Wilderness card offers to take it up again. */
export function forgetWild() {
  closeCards();
  if (run) for (const r of run.plan.all) delete ROOMS[r.id];
  run = null;
  guardian = null;
  room = null;
  lentTo = null;
  runWorn.clear();
}
/** The run's time so far: the playtime it has been under way, not the time spent elsewhere while it waited. */
const elapsedOf = (r: WildRunSave, playtime: number) => (r.elapsed ?? Math.max(0, playtime - r.t0));
const dropSaved = (s: PhaserSave) => { if (s.wild) delete s.wild.run; };
/** The run the app was closed on, if one waits. */
export const suspendedWild = (s: PhaserSave) => (!run || run.over ? s.wild?.run ?? null : null);

/** A saved run's rooms, its doors taken, and where it stands. A run kept before there were forks says nothing of doors:
 * a room it had cleared at a fork's place counts as the low door's, and one it had not leaves it at the room before,
 * where the doors stand. */
function planOf(r: WildRunSave): { plan: Plan; i: number; doors: (number | null)[] } {
  const plan = planRun(r.seed), old = !r.doors;
  const doors = FORK_SLOTS.map((slot, k) => r.doors?.[k] ?? (old && (slot < r.i || r.found.includes(slot)) ? 0 : null));
  doors.forEach((d, k) => { if (d !== null) takeDoor(plan, FORK_SLOTS[k], d); });
  const k = FORK_SLOTS.indexOf(r.i);
  return { plan, i: k >= 0 && doors[k] === null ? r.i - 1 : r.i, doors };
}

/** The run's Legendary Power as kept: only what still acts for the hero it was for. */
function keptPower(r: WildRunSave): RunPower | null {
  if (!r.power) return null;
  const by: RunPower['by'] = {};
  for (const [h, id] of Object.entries(r.power.by)) if (powerActs(id, h as Wearer)) by[h as Wearer] = id;
  return Object.keys(by).length ? { slot: r.power.slot, by } : null;
}
/** The lent power in words: it strikes at its rank in the Codex (Legends.refresh), so it is named and told with it. */
const lentName = (id: string) => rankedName(G.save, id);
const lentDesc = (id: string) => { const held = rankHeld(id, codexRank(G.save, id)); return LEGENDS[id].desc + (held ? ` ${held}` : ''); };
/** The run's Legendary Power for the hero in play, over those of the gear worn (`Legends.refresh`); null with none. */
export const wildPower = (hero: Wearer, worn: ReadonlySet<string>) => (run?.power ? powerFor(run.power, run.seed, hero, worn) : null);

/** The run's own clock, in seconds: the playtime it has been under way. It stands still while a card or the pause menu
 * is open, and while the run waits in the save. */
const runSecs = (s: PhaserSave) => (run ? Math.max(0, (s.playtime ?? 0) - run.t0) : 0);
const mmss = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;

/** What a room of the run is called on its cards. */
function stopName(p: Plan, i: number) {
  const stop = p.stops[i];
  return stop === 'rest' ? 'the well' : stop === 'boss' ? 'the Morning Gate' : stop === 'guardian' ? 'the guardian' : stop === 'fight' ? 'the two ways' : `${stop === 'den' ? 'an' : 'a'} ${ROAD_NAME[stop]}`;
}
/** Where a run stands, for the card: the land, the room and its heat. */
function where(r: WildRunSave) {
  const { plan, i } = planOf(r);
  return `${plan.lands[i].name}, ${stopName(plan, i)}${r.heat ? ` · heat ${r.heat}` : ''}${r.daily ? ' · Today\'s Wilderness' : ''}`;
}

/** Take the run up again where the app left it: its rooms made again from the seed, the hero at the door of the room
 * he was in, with the run's manna, Strands, Psalms and gift. A ranked run stays ranked only on the date it began. */
export function resumeWilds(w: World) {
  const r = suspendedWild(w.save);
  if (!r) return false;
  const { plan, i, doors } = planOf(r);
  if (i >= plan.ids.length) { dropSaved(w.save); return false; }
  clear(w, false);
  for (const room of plan.all) ROOMS[room.id] = room as (typeof ROOMS)[string];
  const ids = (xs: number[]) => new Set(xs.map((i) => plan.ids[i]).filter(Boolean));
  const beaten = rushRoster(w.save.defeated ?? []);
  // The way home is where the journey stands now (it may have moved on while the run waited), else where it began.
  const now = w.save.room && ROOMS[w.save.room] && !isWild(w.save.room) ? { room: w.save.room, spawn: w.save.spawn ?? 'start' } : null;
  const playtime = w.save.playtime ?? 0;
  run = { seed: r.seed, plan, i, manna: r.manna, strands: { ...r.strands }, version: 1, ret: now ?? (ROOMS[r.ret.room] ? { ...r.ret } : { room: 'sanctuary', spawn: 'start' }),
    kills: r.kills, t0: playtime - elapsedOf(r, playtime), found: ids(r.found), drawn: ids(r.drawn), bossKey: beaten.includes(r.boss) || !beaten.length ? r.boss : beaten[r.seed % beaten.length], over: false,
    gift: (r.gift as GiftId | null) && r.gift! in GIFTS ? r.gift as GiftId : null, carried: [...r.carried], vials: r.vials, revived: r.revived, took: ids(r.took), redrawn: ids(r.redrawn),
    heat: r.heat, daily: r.daily, ranked: r.ranked && r.day === dayKey(), day: r.day, grades: [...(r.grades ?? [])],
    entry: { manna: r.manna, kills: r.kills, hex: r.hex ?? 0 }, owed: r.owed ? { ...r.owed } : null, doors, curses: (r.curses ?? []).filter((c): c is CurseId => c in CURSES), clock: r.clock ?? 0, slain: 0,
    got: new Set(r.got ?? []), hex: r.hex ?? 0, power: keptPower(r) };
  for (const p of r.psalms) if (PSALMS.some((x) => x.id === p)) runWorn.add(p as PsalmId);
  // A well left mid-choice offers its card again; what was taken there stays taken.
  if (plan.stops[i] === 'rest') run.drawn.delete(plan.ids[i]);
  w.goTo(plan.ids[i], 'left');
  if (i === 0) offerGift(w);
  return true;
}

/** The ranked run's place on the day's board (a fall, the gate, or a run abandoned). */
function rank(w: World, r: { found: number; kills: number; t0: number; ranked: boolean }, won: boolean) {
  if (!r.ranked) return null;
  const secs = Math.max(1, Math.round((w.save.playtime ?? 0) - r.t0));
  const { place } = recordRun({ rounds: r.found, kills: r.kills, time: secs, level: w.save.level, total: 9, done: won }, 'wilds');
  w.save.flags.wild_day_best = Math.max(Number(w.save.flags.wild_day_best ?? 0), r.found + (won ? 1 : 0));
  return place;
}

/** Give up the run the app was closed on: it ends as a fall would (a ranked run of today goes on the board as it
 * stood, Patterns not learned are lost), with nothing more paid. */
export function abandonWilds(w: World) {
  const r = suspendedWild(w.save);
  if (!r) return false;
  dropSaved(w.save);
  const playtime = w.save.playtime ?? 0;
  const place = rank(w, { found: r.found.length, kills: r.kills, t0: playtime - elapsedOf(r, playtime), ranked: r.ranked && r.day === dayKey() }, false);
  w.persist();
  w.toast(`The run is left in the wilderness${place ? ` · place ${place} on today's board` : ''}${r.carried.length ? ` · lost unlearned: ${r.carried.map(patternName).join(', ')}` : ''}`);
  return true;
}

/** A new cycle begins: a run under way, or one that waits, ends as a fall would, with no card. */
export function endWilds(w: World) {
  if (!run || run.over) { abandonWilds(w); return; }
  run.over = true;
  rank(w, { found: run.found.size, kills: run.kills, t0: run.t0, ranked: run.ranked && run.day === dayKey() }, false);
}

/** A spare Balm vial of the run (A Second Jar), drunk once the journey's own are gone (Player.startHeal). */
export const wildVials = () => (run && !run.over ? run.vials : 0);
export function useWildVial() { if (run && run.vials > 0) run.vials--; }

/** The Serpent of Brass turns back the run's first fall (World.partnerRevive). */
export function wildRevive(w: World) {
  if (!run || run.over || run.gift !== 'serpent' || run.revived || !isWild(w.room.id)) return false;
  run.revived = true;
  const p = w.player;
  p.hp = Math.round(p.maxHp * 0.5);
  p.grantInvuln(2);
  w.floatText(p.x, p.feet - 64, 'THE SERPENT OF BRASS', '#f6dea0');
  w.spark(p.x, p.feet - 24, 0xf6dea0, 16);
  w.playEffect('heal', { x: p.x });
  return true;
}

/** Forget the run: its rooms, its Psalms and its Strands, and (unless a suspended run is being taken up) the save's
 * copy of it. */
function clear(w: World, drop = true) {
  forgetWild();
  if (drop) dropSaved(w.save);
}

/** The hero walked out of the run some other way (a chapter's travel, a mode's card): it ends there, quietly. */
export function leftWilds(w: World, id: string) {
  if (!run || isWild(id)) return;
  clear(w);
  w.refreshStats();
}

/** Foes' health and blows, the gate's boss included, from the curses carried. */
const cursed = (c: CurseId) => !!run?.curses.includes(c);
const curseHp = () => (cursed('iron') ? 1.25 : 1), curseDmg = () => (cursed('rod') ? 1.25 : 1);
/** Double the manna for the first curse, threefold for the second. */
const mannaMult = () => 1 + (run?.curses.length ?? 0);
/** Manna from the `n`th foe (or wafer) of a room: one, or two for four in ten, by the run's seed, so everyone on the
 * same road finds the same. */
const mannaRoll = (seed: number, i: number, n: number) => 1 + (rng(seed ^ Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca6b)).next() < 0.4 ? 1 : 0);

/** The room under foot: what stands in it besides foes, and where its way on is (worked out as it loads). */
interface RoomNow {
  labels: Phaser.GameObjects.Text[]; doorX: number;
  /** The Den's chest or the altar: where it is, and whether it is still to be used. */
  prize: { x: number; y: number; waits: boolean } | null;
  /** A Passage's lines (px) and the time of grade A. */
  start: number; finish: number; par: number;
  exit: { x: number; y: number };
  /** The guardian's bar across the way out, until it falls. */
  bar: { lift: () => void } | null;
  /** The cracked wall still standing in the room (px), and the side door's sign and state. */
  crack: { x: number; y: number; w: number; h: number } | null;
  side: { door: ReturnType<typeof sideProp>; at: number; shut: boolean } | null;
  /** The well's keeper, who turns to the hero. */
  keeper: { face: (x: number) => void } | null;
}
let room: RoomNow | null = null;
let guardian: Guardian | null = null;

/** A room's own seeded draws, apart from the ones its ground was made with (`salt` keeps each use apart). */
const roomRng = (seed: number, i: number, salt: number) => rng(seed ^ Math.imul(i + 1, 0xc2b2ae35) ^ Math.imul(salt, 0x27d4eb2f));

/** Marks (the shared game/affixes.ts): every elite of a Den carries one, no two there alike, and from the second land
 * about half the fights hold one elite more, made from the room's own foes. By the run's seed and the room, so everyone
 * on the same road meets the same ones. */
export function rollEliteMarks(seed: number, i: number, stop: Stop, foes: Enemy[]) {
  const r = roomRng(seed, i, 1), elites = foes.filter((e) => e.elite);
  let last = '';
  for (const e of elites) {
    let id = rollMark(r.next, e.kind);
    if (id === last) { const others = marksFor(e.kind).filter((m) => m !== last); id = others[Math.floor(r.next() * others.length)] ?? id; }
    if (markFoe(e, id, true)) last = id;
  }
  if (stop !== 'fight' || i < 4 || r.next() >= 0.5) return;
  const e = r.pick(foes.filter((f) => canMark(f)));
  if (e) markElite(e, rollMark(r.next, e.kind));
}

/** A room of the run has loaded (the end of World.loadRoom). */
export function enteredWild(w: World, id: string) {
  if (!run) return;
  guardian = null; room = null;
  // Through one of a fork's doors: its room is the run's from here on, and the choice is kept.
  const door = doorTo(run.plan, id);
  if (door) { takeDoor(run.plan, door.slot, door.side); run.doors[FORK_SLOTS.indexOf(door.slot)] = door.side; }
  const i = run.plan.ids.indexOf(id);
  if (i < 0) return;
  const from = run.i;
  run.i = i;
  run.slain = 0;
  // A reward left lying in a room walked out of is lost with it, as any pickup is.
  if (from !== i) { run.owed = null; run.clock = 0; }
  best(w, i);
  const stop = run.plan.stops[i], land = run.plan.lands[i], done = run.found.has(id);
  // Manna kept past the well is lost.
  if (from !== i && run.plan.stops[from] === 'rest' && run.manna > 0) {
    w.toast(`The manna kept ${run.manna > 1 ? `(${run.manna})` : ''} "bred worms, and stank" (Exodus 16:20, KJV).`);
    run.manna = 0;
  }
  run.entry = { manna: run.manna, kills: run.kills, hex: run.hex };
  if (i === 0 && runSecs(w.save) < 5) w.toast(`${land.name}${run.heat ? ` · heat ${run.heat}` : ''}${run.daily ? ' · Today\'s Wilderness' : ''} · a side door at the ${run.plan.side.slot === 3 ? 'first' : 'second'} well shuts at ${mmss(run.plan.side.shut)}`);
  else if (i === 0 || run.plan.lands[i - 1] !== land) w.toast(`${land.name}${run.heat ? ` · heat ${run.heat}` : ''}${run.daily ? ' · Today\'s Wilderness' : ''}`);
  w.refreshStats();
  furnish(w, id, stop, done);
  if (isTrial(stop) && done) {
    // A room already cleared (a run taken up again at its door) stands empty: its manna is not paid twice.
    for (const e of w.classic.ents) if ((e as { isFoe?: boolean }).isFoe) e.remove = true;
    // Its reward, if the app closed before it was in hand: the room's own Strand and the land's Pattern.
    const owed = run.owed;
    run.owed = null;
    if (owed?.pattern && !run.carried.includes(owed.pattern)) { run.carried.push(owed.pattern); w.toast(`A Pattern kept: ${patternName(owed.pattern)}`); }
    if (owed?.strand) addStrand(w, strandOffer(run.seed, i)[0]);
    if (owed) w.persist();
  } else if (isTrial(stop)) {
    // The room's grade counts from here: the best rank of a blow landed in it (a streak carried in counts from its
    // first blow here).
    w.player.styleMeter.peak = 0;
    // Each land deeper is harder; the foes are already matched to the hero (might.ts), and pay as the Trial does.
    const { hp, dmg } = foeMult(i), xp = Math.max(1, Math.round(trialXpUnit(w.save.level) * 0.012 * (1 + 0.1 * depthOf(i))));
    const foes: Enemy[] = [];
    for (const e of w.classic.ents) {
      if (!(e instanceof Enemy)) continue;
      e.xpOverride = xp;
      e.purifiable = false;
      if (stop === 'guardian') { guardian = raiseGuardian(w, e, land.guardian.name, { hp, dmg }); e.xpOverride = xp * foesAt(depthOf(i)); break; }
      e.maxHp = e.hp = Math.round(e.maxHp * hp);
      e.dmg *= dmg;
      if (e.elite) e.name = `Elite ${e.stats.name}`;
      foes.push(e);
    }
    if (stop !== 'guardian') { rollEliteMarks(run.seed, i, stop, foes); for (const e of foes) if (e.elite || e.mark) e.xpOverride = xp * 2; }
  } else if (stop === 'rest') {
    // The Furnace heals only half; Fasting and the Broken Cisterns restore no Balm.
    const p = w.player, dry = fasting(run.heat) ? 'under Fasting' : cursed('cisterns') ? 'from Broken Cisterns' : '';
    if (furnace(run.heat)) p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.5)); else p.heal();
    if (!dry) w.save.balm = w.save.balmMax;
    w.toast(`A well in the wilderness · ${furnace(run.heat) ? 'half your health' : 'health'}${dry ? ` restored; no Balm ${dry}` : ' and Balm restored'}`);
    w.time.delayedCall(700, () => { if (run && run.plan.ids[run.i] === id && !run.drawn.has(id)) wellCard(w, id, true); });
  } else if (stop === 'boss') {
    w.time.delayedCall(1100, () => {
      if (!run || run.plan.ids[run.i] !== id || w.player.dead) return;
      w.player.placeAt(14 * 16 + 8, 18 * 16, 1);
      const d = w.d, s = bossScale(), z = zealMult(), fire = heatMult(run.heat), stand = furnace(run.heat) ? 1.25 : 1;
      rushBoss(run.bossKey, Math.max(1800, (d.atk / z) * d.meleeMult * 65) * s.hp * 1.15 * fire.hp * stand * curseHp(), Math.max(10, d.maxHp * 0.1) * s.dmg * fire.dmg * stand * curseDmg());
      w.toast(`The Morning Gate: ${rushName(run.bossKey)}`);
    });
  }
}

/** A room's foes over the hero's own measure: by depth, heat, curses and the Pillar of a Cloud. */
function foeMult(i: number) {
  const depth = depthOf(i), fire = heatMult(run!.heat);
  return { hp: (1 + 0.12 * depth) * fire.hp * curseHp(), dmg: (1 + 0.06 * depth) * fire.dmg * curseDmg() * (run!.gift === 'cloud' ? 0.9 : 1) };
}

/** What stands in a room besides its foes: the fork's doors, a chest, an altar, a Passage's lines, vents and manna. */
function furnish(w: World, id: string, stop: Stop, done: boolean) {
  const r = run!, def = r.plan.rooms[r.i], ground = (tx: number) => { let y = 2; while (y < def.h && !'#B'.includes(def.rows[y][tx])) y++; return y * 16; };
  room = { labels: [], doorX: 0, prize: null, start: 0, finish: 0, par: 0, exit: { x: (def.w - 0.5) * 16, y: stop === 'rest' ? BASE * 16 : ground(def.w - 1) }, bar: null, crack: null, side: null, keeper: null };
  const hides = r.plan.secrets[id];
  if (hides) {
    if (!r.got.has(`niche:${r.i}`)) room.crack = { x: hides.x * 16, y: hides.y * 16, w: 16, h: hides.h * 16 };
    // Broken and emptied before the app closed: the wall is not made whole again.
    else { openHollow(w, hides); w.classic.cache.invalidate(); }
  }
  if (r.i === r.plan.hoard.slot) hoard(w, id, px(r.plan.hoard.x), ground(r.plan.hoard.x));
  if (stop === 'fight') {
    const x = def.w - FORK.wall - 1, feet = BASE * 16, [low, high] = r.plan.forks[r.i + 1];
    room.doorX = px(x);
    room.labels.push(doorProp(w, px(x) - 6, feet, low.stop), doorProp(w, px(x) - 6, feet - FORK.rise * 32, high.stop));
    room.exit = { x: px(x - 5), y: feet };
  } else if (stop === 'den' || stop === 'altar') {
    const at = prizeAt(def), x = px(at.x), y = at.y * 16, used = r.took.has(id);
    const prize = (room.prize = { x, y, waits: !used });
    if (stop === 'den') {
      const chest = chestProp(w, x, y, used);
      if (!used) w.addInteract({ x, y, label: 'Open', use: () => {
        if (!r.found.has(id)) { w.toast('Its guards still stand: clear the Den first.'); return; }
        if (r.took.has(id)) return;
        r.took.add(id); prize.waits = false;
        chest.open(); w.dropInteract('Open'); w.playEffect('chest', { x });
        w.spark(x, y - 12, 0xffd27a, 14);
        // Its hoard is the seed's: a Strand, manna and silver.
        const manna = (5 + mannaRoll(r.seed, r.i, 91) + mannaRoll(r.seed, r.i, 92)) * mannaMult(), kinds = Object.keys(STRANDS) as StrandKind[];
        w.collect({ silver: 20 + 3 * w.save.level });
        w.collect({ manna });
        addStrand(w, kinds[((r.seed >>> 7) + r.i) % 3], false);
        w.persist();
      } });
    } else {
      const altar = altarProp(w, x, y, used);
      if (!used) w.addInteract({ x, y, label: 'Look on the altar', use: () => {
        if (!r.found.has(id)) { w.toast('Clear the room first.'); return; }
        altarCard(w, id, () => { prize.waits = false; altar.spend(); w.dropInteract('Look on the altar'); }, () => { prize.waits = false; });
      } });
    }
  } else if (stop === 'rest') {
    // The well's card opens by itself once; whoever comes back to the well with more manna may draw again.
    room.keeper = wellProp(w, 20 * 16 + 8, BASE * 16);
    w.addInteract({ x: 20 * 16 + 8, y: BASE * 16, label: 'Draw from the well', use: () => wellCard(w, id) });
    if (r.i === r.plan.side.slot) sideDoor(w, r);
  } else if (stop === 'guardian') {
    // The guardian keeps the way out: nobody runs past it.
    const bar = barProp(w, def.w * 16 - 14, room.exit.y);
    if (done) { bar.lift(); return; }
    def.exits = [];
    room.bar = bar;
  } else if (stop === 'passage') {
    const p = r.plan.passages[id];
    room.start = px(START_X); room.finish = px(def.w - FINISH);
    // A base run's time from line to line; grade A allows three quarters as long again (PASS).
    room.par = (room.finish - room.start) / (142 * GAME_PACE);
    lineProp(w, room.start, ground(START_X), false); lineProp(w, room.finish, ground(def.w - FINISH), true);
    room.exit = { x: room.finish, y: ground(def.w - FINISH) };
    if (done) return;
    const fire = Math.max(6, w.player.maxHp * 0.07) * foeMult(r.i).dmg;
    for (const v of p.vents) w.classic.add(new Vent(px(v.x), v.y * 16, v.phase, fire));
    p.manna.forEach((m, n) => { if (n % 2 === 0 || n < 4) w.classic.add(new Wafer(px(m.x), m.y * 16, (mannaRoll(r.seed, r.i, n) + (r.gift === 'quail' ? 1 : 0)) * mannaMult())); });
    w.toast(`A Passage: cross it within ${Math.ceil(room.par * PASS[3])} seconds for grade A.`);
  }
}

/** The side door of a well: open while the run is young, then shut, unless the hero is inside it. */
function sideDoor(w: World, r: Run) {
  const d = r.plan.side, had = r.got.has(`side:${r.i}`), x = px(d.at), y = d.feet * 16, chest = chestProp(w, x, y, had);
  room!.side = { door: sideProp(w, d.x * 16, y), at: -1, shut: false };
  if (!had && runSecs(w.save) >= d.shut) shutSide(w, false);
  tellSide(w);
  if (had) return;
  w.addInteract({ x, y, label: 'Open', use: () => {
    if (run !== r || r.got.has(`side:${r.i}`)) return;
    r.got.add(`side:${r.i}`);
    chest.open(); w.dropInteract('Open'); w.playEffect('chest', { x }); w.spark(x, y - 12, 0xffd27a, 14);
    // A Strand, manna for the well below, and silver, all the seed's.
    const kinds = Object.keys(STRANDS) as StrandKind[];
    w.collect({ silver: 30 + 4 * w.save.level });
    w.collect({ manna: (8 + mannaRoll(r.seed, r.i, 93) + mannaRoll(r.seed, r.i, 94)) * mannaMult() });
    addStrand(w, kinds[((r.seed >>> 9) + r.i) % 3], false);
    w.persist();
  } });
}
function shutSide(w: World, now: boolean) {
  room!.side!.shut = true;
  w.closeGate(true);
  if (!now) return;
  w.playEffect('door', { x: px(run!.plan.side.x), pitch: 0.7 });
  w.toast('The side door: "and the door was shut" (Matthew 25:10, KJV).');
}
/** The side door's sign, written again each second. */
function tellSide(w: World) {
  const side = room!.side!, d = run!.plan.side, secs = Math.floor(runSecs(w.save));
  if (secs === side.at) return;
  side.at = secs;
  side.door.tell(side.shut ? 0 : Math.max(0.01, 1 - secs / d.shut), d.shut - secs <= 30);
  side.door.text.setText(side.shut ? `Shut at ${mmss(d.shut)}` : run!.got.has(`side:${d.slot}`) ? 'Reached in time' : `Open until ${mmss(d.shut)}\nnow ${mmss(secs)}`);
  side.door.text.setColor(side.shut ? '#c9bfae' : '#f6dea0');
}

/** The accursed chest: a legendary piece, and a curse until eight foes have fallen. */
function hoard(w: World, id: string, x: number, y: number) {
  const r = run!, key = `hoard:${r.i}`, had = r.got.has(key), chest = hoardProp(w, x, y, had);
  if (had) return;
  const LABEL = 'Look on the chest';
  w.addInteract({ x, y, label: LABEL, use: () => {
    if (run !== r || r.got.has(key) || document.querySelector('[data-k=wild_hoard]')) return;
    const o = overlay('wild_hoard'), pct = Math.round(HOARD.bite * 100);
    o.say('An Accursed Chest', 'font-family:Cinzel,Georgia,serif;color:#ffb0a0;font-size:calc(20px*var(--fs-k,1))');
    o.say(`Until ${HOARD.foes} foes have fallen, each foe's blow that lands takes ${pct}% of your whole health more. From full health it never kills.`, 'font-size:calc(15px*var(--fs-k,1));line-height:1.45;color:#ff9a80');
    o.say('In it: a legendary piece of gear, yours to keep.', 'font-size:calc(15px*var(--fs-k,1));line-height:1.45;color:#f4ecc8');
    o.say('"There is an accursed thing in the midst of thee, O Israel" (Joshua 7:13, KJV).');
    o.button('wild_hoard_leave', 'Leave it shut: nothing is lost', o.close);
    o.button('wild_hoard_open', `Open it, and bear the curse for ${HOARD.foes} foes`, () => {
      if (run !== r || r.got.has(key)) return;
      o.close();
      // Kept with the piece in the same write, and the whole count again should the app close before this room is won.
      r.got.add(key);
      r.hex = r.entry.hex = HOARD.foes;
      chest.open(); w.dropInteract(LABEL); w.playEffect('chest', { x, pitch: 0.7 }); w.playEffect('arise', { x, pitch: 0.6 });
      w.spark(x, y - 12, 0xff5a5a, 18);
      const next = roomRng(r.seed, r.i, 7).next, hero = w.player.hero, at = w.gearDepth();
      const piece = rollPerk(legendary(w.save, hero === 'tirzah' ? archerDrop(w.save, at.chapter, 'boss', next) : rollGear(3, at, next), next), hero, next);
      w.collect(piece);
      w.legendDropped(x, y - 20, piece);
      w.persist();
    });
    document.body.appendChild(o.root);
    pushLayer({ el: o.root, onBack: o.close });
    (o.root.querySelector('button') as HTMLElement | null)?.focus();
  } });
}
/** A foe's blow about to land (Player.hurt): the accursed chest's bite over it, never the last of a full health. No
 * armour turns the bite, but the Ward line past a full tree (`Derived.ward`) takes its share off all that is taken. */
export function wildBlow(dmg: number, hp: number, maxHp: number, ward = 1) {
  // A Passage holds no foes: its fire strikes as a foe's would, but the curse is not on it.
  if (!run || run.over || run.hex <= 0 || run.plan.stops[run.i] === 'passage') return dmg;
  const bitten = dmg + Math.round(maxHp * HOARD.bite * ward);
  return hp >= maxHp - 0.5 ? Math.min(bitten, Math.ceil(hp) - 1) : bitten;
}

/** A hero's blow or shot swept `box` (World.strikeLamps, `strikeWall`): a cracked wall it meets falls. */
export function wildStrike(w: World, box: { x: number; y: number; w: number; h: number }) {
  const c = room?.crack;
  if (!c || !run || box.x > c.x + c.w || box.x + box.w < c.x || box.y > c.y + c.h || box.y + box.h < c.y) return;
  w.classic.breakWalls(c.x + c.w / 2, c.y + c.h / 2, 10, true);
}
/** The wall gone and the hollow behind it open, its back in the dark. The caller paints the room's art again. */
function openHollow(w: World, d: SecretDef) {
  for (let y = d.y; y < d.y + d.h; y++) for (let x = d.x; x <= d.x + d.w; x++) w.classic.grid.set(x, y, 0);
  w.keep(w.add.rectangle((d.x + 1) * 16, d.y * 16, d.w * 16, d.h * 16, 0x0a070c, 0.72).setOrigin(0).setDepth(1));
}
/** A cracked wall of the run fell, by a blow or by the Trumpet (the classic layer's breakWalls): what it hid is there. */
export function wildWallFell(w: World) {
  const d = run?.plan.secrets[run.plan.ids[run.i]];
  if (!run || !room?.crack || !d) return;
  room.crack = null;
  openHollow(w, d);
  const r = run, i = r.i, kinds = Object.keys(STRANDS) as StrandKind[], strand = kinds[((r.seed >>> 11) + i) % 3];
  // Under Fasting a spare vial would be sealed: manna lies there instead.
  const kind = d.kind === 'vial' && (fasting(r.heat) || r.vials >= 3) ? 'manna' : d.kind;
  w.classic.add(new Hidden(px(d.at), d.feet * 16, kind === 'strand' ? strand : kind, kind === 'strand' ? STRANDS[strand].color : kind === 'vial' ? '#8fd0a8' : '#f4ecc8', () => {
    if (run !== r || r.got.has(`niche:${i}`)) return;
    r.got.add(`niche:${i}`);
    w.playEffect('lootRare', { x: px(d.at) });
    if (kind === 'strand') addStrand(w, strand, false);
    else if (kind === 'vial') { r.vials++; w.toast('A jar of Balm behind the wall: one more vial for this run.'); }
    else {
      const n = (6 + mannaRoll(r.seed, i, 95) + mannaRoll(r.seed, i, 96)) * mannaMult();
      // It is not paid twice, so a run taken up again at this room's door keeps it.
      r.entry.manna += n;
      w.collect({ manna: n });
      w.toast('Behind the wall: "the hidden manna" (Revelation 2:17, KJV).');
    }
    w.persist();
  }));
}

/** A Passage's grades (style ranks D to SSS) by its time over a base run's: SSS first beaten at the last. */
const PASS = [Infinity, 2.9, 2.2, 1.75, 1.5, 1.3, 1.12];
export const passGrade = (secs: number, par: number) => { let g = 0; while (g < 6 && secs <= par * PASS[g + 1]) g++; return g; };
/** Is the HUD's line the accursed chest's count (set lower, clear of the toasts)? */
export const wildHexed = () => !!run && run.hex > 0 && (!room?.finish || run.found.has(run.plan.ids[run.i]));
/** The HUD's line while a Passage is crossed or the accursed chest's curse is borne, or null. */
let clockText = '', clockAt = -1, hexText = '', hexAt = -1;
export function wildClock(): string | null {
  if (!run) return null;
  if (!room?.finish || run.found.has(run.plan.ids[run.i])) {
    if (run.hex <= 0 || run.over) return null;
    if (run.hex !== hexAt) { hexAt = run.hex; hexText = `✕ ACCURSED · ${run.hex} foe${run.hex > 1 ? 's' : ''} to go`; }
    return hexText;
  }
  const s = Math.floor(run.clock);
  if (s !== clockAt) { clockAt = s; const g = passGrade(run.clock, room.par); clockText = `PASSAGE ${s}s · grade ${RANKS[g]}${g ? ` until ${Math.floor(room.par * PASS[g])}s` : ''}`; }
  return clockText;
}

const HERO_NAME: Record<Wearer, string> = { elior: 'Elior', tirzah: 'Tirzah', uri: 'Uri', barak: 'Barak' };
let lentTo: Wearer | null = null;
/** Each frame of a run (World.update): a Passage's clock and its far line, and the doors' labels as the hero nears. */
export function wildTick(w: World, dt: number) {
  if (!run || !room || run.over || !isWild(w.room.id)) return;
  const p = w.player, id = run.plan.ids[run.i];
  if (room.labels.length) { const near = Math.abs(p.x - room.doorX) < 250; for (const t of room.labels) if (t.visible !== near) { t.setVisible(near); if (near) firstFork(w); } }
  room.keeper?.face(p.x);
  if (room.side && !room.side.shut) {
    const d = run.plan.side, gate = px(d.x), inside = p.x > gate - 18 && p.feet <= d.feet * 16 + 4;
    if (!inside && !run.got.has(`side:${run.i}`) && runSecs(w.save) >= d.shut) { shutSide(w, true); room.side.at = -1; }
    tellSide(w);
  }
  room.side?.door.place(w.hudColumn);
  // The hero changed: the run's Legendary Power is the same one, or the one that takes its part for him.
  if (run.power && p.hero !== lentTo) {
    const was = lentTo; lentTo = p.hero;
    const id = run.power.by[p.hero];
    if (was && id && id !== run.power.by[was]) w.toast(`This run lends ${HERO_NAME[p.hero]} ${lentName(id)}: ${lentDesc(id)}`);
  }
  if (room.finish && !run.found.has(id) && !p.dead) {
    if (run.clock > 0 || p.x > room.start) run.clock += dt;
    if (p.x >= room.finish) {
      const secs = run.clock, grade = passGrade(secs, room.par);
      w.floatText(p.x, p.feet - 74, `CROSSED IN ${secs.toFixed(1)}s`, '#8fd0a8');
      cleared(w, id, grade, p.x, p.feet);
    }
  }
}
/** The first fork a player ever stands at says what it is. */
function firstFork(w: World) {
  if (w.save.flags.wild_fork) return;
  w.save.flags.wild_fork = true;
  w.toast('"Stand ye in the ways, and see" (Jeremiah 6:16, KJV). Two doors: choose one; there is no way back.');
}

/** The way on, for the marker, the edge arrow, the trail of light and the objective chip (game/guide.ts setHostGuide). */
const goal: GuidePoint = { target: { room: '', x: 0, y: 0, label: '' }, point: { x: 0, y: 0 }, viaExit: false, dir: { x: 1, y: 0 } };
export function wildGuide(): GuidePoint | null {
  if (!run || !room || run.over || G.world?.room?.id !== run.plan.ids[run.i]) return null;
  const stop = run.plan.stops[run.i], done = run.found.has(run.plan.ids[run.i]);
  if (stop === 'boss') return null;
  const prize = done && room.prize?.waits ? room.prize : null, foe = stop === 'guardian' && !done && guardian ? guardian.e : null;
  const at = prize ?? foe ?? room.exit;
  goal.target.room = run.plan.ids[run.i];
  goal.target.x = goal.point.x = at.x; goal.target.y = goal.point.y = at.y;
  goal.target.label = foe ? 'the guardian' : prize ? (stop === 'den' ? 'the chest' : 'the altar') : stop === 'fight' ? 'two doors' : stop === 'passage' && !done ? 'the far line' : 'the way on';
  goal.viaExit = !prize && !foe;
  return goal;
}

/** The best depth reached, for the home card. */
function best(w: World, i: number) {
  const f = w.save.flags;
  if (i > Number(f.wild_best ?? 0)) f.wild_best = i;
}

/** What a foe about to fall leaves of what outlasts the run (ClassicLayer.onEnemyKilled): a guardian's brood nothing, a
 * Den's elite its silver, fragment and piece once a run (it stands again if the run is taken up before the room is
 * won), anything else its own. */
export function wildSpoils(e: Enemy): 'all' | 'plain' | 'none' {
  if (!run) return 'all';
  if (isBrood(e)) return 'none';
  if (!e.elite) return 'all';
  const key = `elite:${run.i}:${e.elite.slice(-1)}`;
  if (run.got.has(key)) return 'plain';
  run.got.add(key);
  return 'all';
}

/** A foe of the run fell: manna, and the room's Strand once it is clear. */
export function wildFoeDied(w: World, x: number, y: number, elite: boolean, foe?: Enemy) {
  if (!run || !isWild(w.room.id) || (foe && isBrood(foe))) return;
  run.kills++;
  if (run.hex > 0) {
    run.hex--;
    w.floatText(w.player.x, w.player.feet - 74, run.hex ? `${run.hex} MORE` : 'THE CURSE IS LIFTED', run.hex ? '#ff9a80' : '#f6dea0', !run.hex);
  }
  const lord = !!foe && isGuardian(foe), i = run.i, quail = run.gift === 'quail' ? 1 : 0;
  // The guardian leaves what the crowd it stands for would have.
  let manna = 0;
  if (lord) for (let n = 0; n <= foesAt(depthOf(i)); n++) manna += mannaRoll(run.seed, i, n) + quail;
  // An elite takes no roll, so the room pays the same in whatever order its foes fall.
  else manna = (elite || foe?.mark ? 5 : mannaRoll(run.seed, i, run.slain++)) + quail;
  w.classic.spawnLoot(x, y, [{ manna: manna * mannaMult() }]);
  const id = w.room.id;
  // Not at the Morning Gate: its boss is no `Enemy`, and the foes it calls clear nothing.
  if (run.found.has(id) || !isTrial(run.plan.stops[i])) return;
  if (lord) for (const e of w.classic.ents) if (isBrood(e) && !e.remove) { e.remove = true; fx.veilBurst(e.cx, e.cy, 8, 0.8); }
  // Foes only: a swarm loosed by a Carrier is struck like one, but the room does not wait for it.
  if (w.classic.ents.some((e) => e instanceof Enemy && !e.remove && e.hp > 0)) return;
  cleared(w, id, Math.max(0, Math.min(6, w.player.styleMeter.peak)), x, y);
}

/** A room won: counted, graded, and its reward given. A fight's grade is the best style rank reached in it; a
 * Passage's is its time. At A or better the hero chooses the Strand (two at SSS); below it, the room's own. */
function cleared(w: World, id: string, grade: number, x: number, y: number) {
  if (!run) return;
  const crossed = run.plan.stops[run.i] === 'passage';
  run.found.add(id);
  w.save.flags.wild_rooms = Number(w.save.flags.wild_rooms ?? 0) + 1;
  run.grades.push(grade);
  w.floatText(w.player.x, w.player.feet - 60, `GRADE ${RANKS[grade]}`, grade >= GRADE_CHOICE ? '#f6dea0' : '#c9bfae', grade >= GRADE_CHOICE);
  const offer = strandOffer(run.seed, run.i);
  run.owed = { strand: true, pattern: null };
  if (grade >= GRADE_CHOICE) w.time.delayedCall(crossed ? 120 : 500, () => gradeCard(w, id, grade, offer));
  // Whoever has just crossed a Passage is running for the way out: its Strand goes with him.
  else if (crossed) addStrand(w, offer[0]);
  else w.classic.spawnLoot(x, y - 10, [{ strand: offer[0] }]);
  if (run.gift === 'rock') { w.player.hp = Math.min(w.player.maxHp, w.player.hp + Math.round(w.player.maxHp * 0.15)); w.floatText(w.player.x, w.player.feet - 52, 'WATER FROM THE ROCK', '#9fd8ff'); }
  // The guardian leaves the way open, and a Pattern, while any is left to find.
  if (run.plan.stops[run.i] === 'guardian') {
    const def = run.plan.rooms[run.i];
    def.exits = [{ x: def.w - 1, y: 0, w: 1, h: def.h, to: run.plan.ids[run.i + 1], spawn: 'left' }];
    room?.bar?.lift();
    const left = unknownPatterns(w.save, run.carried);
    if (left.length) { const pattern = left[(run.seed + run.i * 5) % left.length]; run.owed.pattern = pattern; w.classic.spawnLoot(x + 8, y - 10, [{ pattern }]); }
  }
  // The pickups are kept as they are collected; the room cleared is kept now, with what it owes until they are.
  w.persist();
}

/** The curse an altar here offers: by the seed and the room, passing over any already carried (and the Broken Cisterns
 * under Fasting, which has dried the wells already); null when two are carried. */
function curseOffer(): CurseId | null {
  if (!run || run.plan.stops[run.i] !== 'altar' || run.curses.length >= MAX_CURSES) return null;
  const from = ((run.seed >>> 5) + run.i * 3) % CURSE_IDS.length;
  for (let n = 0; n < CURSE_IDS.length; n++) {
    const c = CURSE_IDS[(from + n) % CURSE_IDS.length];
    if (!run.curses.includes(c) && !(c === 'cisterns' && fasting(run.heat))) return c;
  }
  return null;
}

/** The Cursed Altar: one curse for the rest of the run, for more manna from everything in it. Leaving it costs nothing. */
function altarCard(w: World, id: string, taken: () => void, left: () => void) {
  const c = curseOffer();
  if (!run || !c || document.querySelector('[data-k=wild_altar]')) return;
  const o = overlay('wild_altar'), next = mannaMult() + 1;
  const back = () => { left(); o.close(); };
  o.say('A Cursed Altar', 'font-family:Cinzel,Georgia,serif;color:#d8b8ff;font-size:calc(20px*var(--fs-k,1))');
  o.say(`${CURSES[c].name}. ${CURSES[c].line} For the rest of the run.`, 'font-size:calc(15px*var(--fs-k,1));line-height:1.45;color:#ff9a80');
  o.say(`In return: ${next === 2 ? 'double' : 'three times the'} manna from every foe, chest and Passage, for the rest of the run.`, 'font-size:calc(15px*var(--fs-k,1));line-height:1.45;color:#f4ecc8');
  o.say(`${CURSES[c].verse}. ${run.curses.length ? `You carry ${CURSES[run.curses[0]].name}; two are the most a run can bear.` : ''}`);
  o.button('wild_curse_leave', 'Leave it: nothing is lost', back);
  o.button('wild_curse_take', `Take the curse: ${CURSES[c].line}`, () => {
    if (!run || run.curses.includes(c)) return;
    run.curses.push(c);
    run.took.add(id);
    taken();
    w.playEffect('arise', { x: w.player.x, pitch: 0.7 });
    w.persist();
    o.close();
    w.toast(`${CURSES[c].name}: ${CURSES[c].line} Manna ×${mannaMult()} from here on.`);
  });
  document.body.appendChild(o.root);
  pushLayer({ el: o.root, onBack: back });
  (o.root.querySelector('button') as HTMLElement | null)?.focus();
}

/** The grade (a style rank, style.ts) from which a cleared room lets the hero choose the Strand: A. At SSS, two. */
export const GRADE_CHOICE = 3;
const GRADE_TWO = 6;
/**
 * The three Strands a graded room offers, from the run's seed and the room alone, so Today's Wilderness offers every
 * player the same. The first is the room's own Strand (what a lower grade gives); the other two follow in a seeded order.
 */
export function strandOffer(seed: number, i: number): StrandKind[] {
  const kinds: StrandKind[] = ['zeal', 'wisdom', 'endurance'];
  const k = (seed + i) % 3, flip = ((seed >>> 3) + i * 7) % 2;
  return [kinds[k], kinds[(k + 1 + flip) % 3], kinds[(k + 2 - flip) % 3]];
}

/** A room cleared at grade A or better: the hero chooses one Strand of three (two at SSS). Leaving the card without
 * choosing still gives the room's own, so the grade never costs a Strand. */
function gradeCard(w: World, id: string, grade: number, offer: StrandKind[]) {
  if (!run || run.over || w.room.id !== id || document.querySelector('[data-k=wild_grade]')) {
    // The run moved on before the card could open: the room's own Strand, at once.
    if (run && !run.over) { addStrand(w, offer[0]); w.persist(); }
    return;
  }
  const want = grade >= GRADE_TWO ? 2 : 1, chosen: StrandKind[] = [];
  const o = overlay('wild_grade', true);
  // Each Strand chosen is kept at once, as a pickup is (a closed app takes the run up again with it).
  const done = () => { if (!chosen.length) { addStrand(w, offer[0]); w.persist(); } o.close(); };
  o.say(`Room cleared · grade ${RANKS[grade]}`, 'font-family:Cinzel,Georgia,serif;color:#f6dea0;font-size:calc(20px*var(--fs-k,1))');
  const how = run.plan.stops[run.i] === 'passage' ? ['Crossed as swiftly as can be', 'Crossed swiftly'] : ['Fought with the highest style', 'Fought with style'];
  o.say(want === 2 ? `${how[0]}: keep two Strands of the three.` : `${how[1]}: choose one Strand of the three.`);
  for (const k of offer) {
    const b = o.button(`wild_grade_${k}`, `${STRANDS[k].name} · ${STRANDS[k].line}`, () => {
      if (!run || chosen.includes(k)) return;
      chosen.push(k);
      addStrand(w, k);
      w.persist();
      b.disabled = true;
      if (chosen.length >= want) o.close();
      else (o.root.querySelector('button:not(:disabled)') as HTMLElement | null)?.focus();
    }, false, emblemIcon(k));
  }
  document.body.appendChild(o.root);
  pushLayer({ el: o.root, onBack: done, onAction: o.steady });
  (o.root.querySelector('button') as HTMLElement | null)?.focus();
}

/** A pickup of the run reached the hero (World.collect). Returns whether it was one. */
export function collectWild(w: World, l: Loot) {
  if (!run) return !!(l.manna || l.strand || l.pattern);
  if (l.pattern) {
    if (!run.carried.includes(l.pattern)) run.carried.push(l.pattern);
    if (run.owed?.pattern === l.pattern) run.owed.pattern = null;
    w.persist();
    w.toast(`A Pattern: ${patternName(l.pattern)} · learn it at the next well, or it is lost with the run`);
    return true;
  }
  if (l.manna) {
    run.manna += l.manna;
    w.floatText(w.player.x + 10, w.player.feet - 40, `+${l.manna} manna`, '#f4ecc8');
    return true;
  }
  if (l.strand) { addStrand(w, l.strand); w.persist(); return true; }
  return false;
}

/** `own` false for a Strand that is not the room's reward (a chest's): that one may still lie on the floor. */
function addStrand(w: World, k: StrandKind, own = true) {
  if (!run) return;
  // The room's Strand is in hand (a pickup, the grade card, or given on taking the run up again).
  if (run.owed && own) run.owed.strand = false;
  run.strands[k]++;
  run.version++;
  const before = w.player.maxHp;
  w.refreshStats();
  // The health a Strand adds comes filled.
  w.player.hp = Math.min(w.player.maxHp, w.player.hp + Math.max(0, w.player.maxHp - before));
  w.toast(`A Strand of ${STRANDS[k].name} (${run.strands[k]}) · ${STRANDS[k].line} "A threefold cord is not quickly broken" (Ecclesiastes 4:12, KJV).`);
}

/** The price of the next Strand at a well, in manna. */
export const strandPrice = () => (run ? Math.round((6 + 4 * (run.strands.zeal + run.strands.wisdom + run.strands.endurance)) * (run.gift === 'rod' ? 2 / 3 : 1)) : 0);

/** The run's cards that are open, so the run's end closes them. */
const open = new Set<() => void>();
const closeCards = () => { for (const c of [...open]) c(); };

/** A card that opens by itself meets hands still at play, and jump is confirm, dodge is back: presses are let by until
 * none has come for this long (ms), from its opening and then after each. */
const SETTLE = { open: 600, again: 400 };
/** `sudden`: the card opens by itself, not at a press. Its layer's `onAction` must then be `steady`. */
function overlay(key: string, sudden = false) {
  const root = document.createElement('div');
  root.dataset.k = key;
  // Centred with auto margins, not flex centring, so a card taller than a sideways phone scrolls from its top.
  root.style.cssText = 'position:fixed;inset:0;z-index:40;background:rgba(6,5,10,.88);display:flex;font-family:Georgia,serif;color:#ddd4c6;padding:max(12px,env(safe-area-inset-top)) 16px 12px;overflow:auto';
  const box = document.createElement('div');
  box.style.cssText = 'max-width:560px;width:100%;margin:auto;display:flex;flex-direction:column;gap:7px';
  root.appendChild(box);
  const say = (t: string, css = 'font-size:calc(14px*var(--fs-k,1));line-height:1.45;color:#b9afc4') => { const e = document.createElement('div'); e.textContent = t; e.style.cssText = css; box.appendChild(e); return e; };
  // `icon`: the Strand, gift or Pattern the button names, drawn before its words.
  const button = (k: string, label: string, fn: () => void, disabled = false, icon: HTMLCanvasElement | null = null) => {
    const b = document.createElement('button'); b.className = 'btn'; b.dataset.k = k; b.setAttribute('data-nav', ''); b.textContent = label;
    b.style.cssText = 'min-height:44px;padding:6px 12px;text-transform:none;letter-spacing:.02em;font-size:calc(13px*var(--fs-k,1));line-height:1.3'; b.disabled = disabled; b.addEventListener('click', fn);
    if (icon) { const t = document.createElement('span'); t.textContent = label; t.style.flex = '1'; b.replaceChildren(icon, t); b.style.cssText += ';display:flex;align-items:center;gap:10px;padding:4px 12px;text-align:left'; }
    box.appendChild(b); return b;
  };
  const row = (items: Parameters<typeof iconRow>[0], k: string) => { const e = iconRow(items, k); box.appendChild(e); return e; };
  let calm = sudden ? performance.now() + SETTLE.open : 0;
  const stray = () => { const now = performance.now(); if (now >= calm) return false; calm = now + SETTLE.again; return true; };
  root.addEventListener('click', (e) => { if (e.isTrusted && stray()) { e.stopPropagation(); e.preventDefault(); } }, true);
  const steady = (a: Action) => (a === 'confirm' || a === 'back') && stray();
  const close = () => { open.delete(close); popLayer(root); root.remove(); };
  open.add(close);
  return { root, box, say, button, row, close, steady };
}

const strandItems = (n: Record<StrandKind, number>) => (Object.keys(STRANDS) as StrandKind[]).map((k) => [emblemIcon(k, 26), `${STRANDS[k].name} ${n[k]}`] as const);
const patternItems = (ids: readonly string[]) => ids.map((id) => [patternIcon(id, 34), patternName(id)] as const);

/** The well's card: one Psalm of three for the run, Strands for manna, the Patterns carried to learn, the lasting
 * steps, and the way on. It is drawn again after each choice, so every price and count stays true. */
function wellCard(w: World, id: string, sudden = false) {
  if (!run || document.querySelector('[data-k=wild_well]')) return;
  run.drawn.add(id);
  const o = overlay('wild_well', sudden);
  const head = 'font-size:calc(14px*var(--fs-k,1));color:#f6dea0';
  const draw = (focus?: string) => {
    const r = run;
    if (!r) return;
    o.box.replaceChildren();
    o.say('A Well in the Wilderness', 'font-family:Cinzel,Georgia,serif;color:#f6dea0;font-size:calc(20px*var(--fs-k,1))');
    o.say(`Manna carried: ${r.manna}.${r.curses.length ? ` Curses: ${r.curses.map((c) => CURSES[c].name).join(', ')}.` : ''}`);
    o.row(strandItems(r.strands), 'wild_strands_held');
    // The Psalm: three from the pool the Patterns have opened, none that would do nothing for the hero in play.
    const hero = w.save.playableHero ?? 'elior';
    const choices = psalmPool(w.save).filter((p) => !wears(w.save, p.id) && !psalmIdle(hero, p.id));
    const picks: PsalmId[] = [];
    const off = r.redrawn.has(id) ? 5 : 0;
    for (let n = 0; n < 3 && choices.length; n++) picks.push(choices.splice((r.seed + r.i * 7 + n * 13 + off) % choices.length, 1)[0].id);
    const took = r.took.has(id);
    o.say(took ? 'The Psalm for this run is taken.' : 'Take one Psalm for this run:', head);
    if (!took) {
      for (const pid of picks) {
        const p = PSALMS.find((x) => x.id === pid)!;
        o.button(`wild_psalm_${pid}`, `${p.name}: ${p.desc}`, () => {
          runWorn.add(pid);
          r.took.add(id);
          w.refreshStats();
          w.persist();
          w.toast(`${p.name}, for this run`);
          draw('wild_go_on');
        });
      }
      if (stepRank(w.save, 'reroll') > 0 && !r.redrawn.has(id)) o.button('wild_redraw', 'Another Lot: draw the Psalms again', () => { r.redrawn.add(id); w.persist(); draw(); });
    }
    // The second well lends a Legendary Power for the run: one of three that act for the hero in play.
    if (r.i === 7) {
      const now = w.player.hero, had = r.power?.by[now];
      const offer = r.power ? [] : powerOffer(r.seed, now, w.legends.on);
      o.say(r.power ? `Lent for this run: ${had ? `${lentName(had)}. ${lentDesc(had)}` : 'a Legendary Power'}` : offer.length ? 'Take one Legendary Power, lent until this run ends:' : 'Your gear already carries every Legendary Power that would serve you.', head);
      offer.forEach((pid, slot) => o.button(`wild_power_${pid}`, `${lentName(pid)}: ${lentDesc(pid)}`, () => {
        if (r.power) return;
        r.power = { slot, by: { [now]: pid } };
        lentTo = now;
        w.refreshStats();
        w.persist();
        w.playEffect('lootRare', { x: w.player.x });
        w.toast(`${lentName(pid)}, for this run`);
        draw('wild_go_on');
      }));
    }
    o.say('Weave a Strand with manna (manna kept past the well is lost):', head);
    for (const k of Object.keys(STRANDS) as StrandKind[]) {
      o.button(`wild_strand_${k}`, `${STRANDS[k].name} · ${strandPrice()} manna · ${STRANDS[k].line}`, () => {
        if (r.manna < strandPrice()) return;
        r.manna -= strandPrice();
        addStrand(w, k);
        w.persist();
        draw(`wild_strand_${k}`);
      }, r.manna < strandPrice(), emblemIcon(k));
    }
    if (r.carried.length) {
      o.say(`Learn a Pattern you carry (${LEARN_PRICE} manna): it stays learned for every run after this one.`, head);
      for (const pid of r.carried) {
        o.button(`wild_learn_${pid.replace(':', '_')}`, `${patternName(pid)} · ${LEARN_PRICE} manna · ${patternLine(pid)}`, () => {
          if (r.manna < LEARN_PRICE) return;
          r.manna -= LEARN_PRICE;
          learn(w, pid);
          draw();
        }, r.manna < LEARN_PRICE, patternIcon(pid));
      }
    }
    o.say('Lasting steps, kept for every run:', head);
    for (const k of STEP_IDS) {
      const price = stepPrice(w.save, k), rank = stepRank(w.save, k);
      const label = `${STEPS[k].name}${STEPS[k].prices.length > 1 ? ` ${rank}/${STEPS[k].prices.length}` : ''} · ${price === null ? 'learned' : `${price} manna`} · ${STEPS[k].line}`;
      o.button(`wild_step_${k}`, label, () => {
        if (price === null || r.manna < price) return;
        r.manna -= price;
        wildSave(w.save)[k] = rank + 1;
        // A Second Jar serves the run it is bought in, too.
        if (k === 'vial') r.vials++;
        w.persist();
        w.toast(`${STEPS[k].name}: ${STEPS[k].line}`);
        draw(`wild_step_${k}`);
      }, price === null || r.manna < price);
    }
    o.button('wild_go_on', 'Go on', o.close);
    const f = (focus && o.root.querySelector(`[data-k=${focus}]:not(:disabled)`)) || o.root.querySelector('button:not(:disabled)');
    (f as HTMLElement | null)?.focus();
  };
  document.body.appendChild(o.root);
  pushLayer({ el: o.root, onBack: o.close, onAction: o.steady });
  draw();
}

/** The home card's way in: a run under any heat open, or Today's Wilderness. */
export function wildsCard(w: World) {
  if (run && !run.over) return;
  if (document.querySelector('[data-k=wild_start]')) return;
  const o = overlay('wild_start');
  o.say('The Wilderness', 'font-family:Cinzel,Georgia,serif;color:#f6dea0;font-size:calc(20px*var(--fs-k,1))');
  // A run the app was closed on comes first: take it up, or leave it as a fall would.
  const kept = suspendedWild(w.save);
  if (kept) {
    const ranked = kept.ranked && kept.day === dayKey();
    o.say(`A run waits: ${where(kept)}. Manna ${kept.manna}${kept.curses?.length ? `. Curses: ${kept.curses.map((c) => CURSES[c as CurseId].name).join(', ')}` : ''}.${kept.daily ? (ranked ? ' Still ranked today.' : ' Begun on another day: it goes on unranked.') : ''}`);
    o.row([...strandItems(kept.strands), ...(kept.gift && kept.gift in GIFTS ? [[emblemIcon(kept.gift as GiftId, 26), GIFTS[kept.gift as GiftId].name] as const] : [])], 'wild_kept');
    if (kept.carried.length) o.row(patternItems(kept.carried), 'wild_kept_patterns');
    o.button('wild_resume', `Resume run: ${where(kept)}`, () => { o.close(); resumeWilds(w); });
    o.button('wild_abandon', 'Abandon it: the run ends as a fall would', () => { o.close(); abandonWilds(w); wildsCard(w); });
    o.button('wild_not_now', 'Not now', o.close);
    document.body.appendChild(o.root);
    pushLayer({ el: o.root, onBack: o.close });
    (o.root.querySelector('button') as HTMLElement | null)?.focus();
    return;
  }
  o.say('Rooms made new each run: manna, Strands, two doors to choose between in each land, its guardian, wells, and a boss at the Morning Gate.');
  const top = openHeat(w.save), best = sealedHeat(w.save);
  o.button('wild_run_0', 'A run', () => { o.close(); startWilds(w); });
  for (let h = 1; h <= top; h++) {
    o.button(`wild_run_${h}`, `Heat ${h}: ${HEATS[h - 1].name} · ${HEATS[h - 1].line}${h > 1 ? ' With every heat below it.' : ''}${h <= best ? ' (passed)' : ''}`, () => { o.close(); startWilds(w, undefined, { heat: h }); });
  }
  if (top < HEATS.length) o.say(`Pass the Morning Gate at heat ${top} to open heat ${top + 1}.`);
  const ranked = dayRanked(w);
  o.button('wild_daily', `Today's Wilderness: the same rooms for everyone today${ranked ? ' · your first run today is ranked' : ' · already run today (not ranked)'}`, () => { o.close(); startWilds(w, undefined, { daily: true }); });
  o.button('wild_not_now', 'Not now', o.close);
  document.body.appendChild(o.root);
  pushLayer({ el: o.root, onBack: o.close });
  (o.root.querySelector('button') as HTMLElement | null)?.focus();
}

/** A Pattern is learned: kept in the save, out of the run's hands. */
function learn(w: World, pid: string) {
  const s = wildSave(w.save);
  if (!s.learned.includes(pid)) s.learned.push(pid);
  if (run) run.carried = run.carried.filter((x) => x !== pid);
  w.persist();
  w.toast(`Learned: ${patternName(pid)}`);
}

/** The run's first room: one gift of those learned, for this run. */
function giftCard(w: World) {
  if (!run || document.querySelector('[data-k=wild_gift]')) return;
  const known = giftsKnown(w.save);
  const o = overlay('wild_gift', true);
  o.say('A gift for the way', 'font-family:Cinzel,Georgia,serif;color:#f6dea0;font-size:calc(20px*var(--fs-k,1))');
  o.say('Choose one to carry through this run.');
  const picks = known.length <= 3 ? known : [0, 1, 2].map((n) => known[(run!.seed + n * 2) % known.length]).filter((g, i, a) => a.indexOf(g) === i);
  for (const g of picks) {
    o.button(`wild_gift_${g}`, `${GIFTS[g].name}: ${GIFTS[g].line} ${GIFTS[g].verse}`, () => {
      if (run) run.gift = g;
      w.persist();
      o.close();
      w.toast(`${GIFTS[g].name}, for this run`);
    }, false, emblemIcon(g));
  }
  o.button('wild_gift_none', 'Go without a gift', o.close);
  document.body.appendChild(o.root);
  pushLayer({ el: o.root, onBack: o.close, onAction: o.steady });
  (o.root.querySelector('button') as HTMLElement | null)?.focus();
}

/** The run is over: by a fall, or at the Morning Gate. */
function endCard(w: World, won: boolean, extra: string) {
  if (!run) return;
  run.over = true;
  dropSaved(w.save);
  closeCards();
  const o = overlay('wild_end', true);
  const cleared = run.found.size;
  const minutes = Math.max(1, Math.round(((w.save.playtime ?? 0) - run.t0) / 60));
  o.say(won ? 'The Morning Gate is passed' : 'The run ends', 'font-family:Cinzel,Georgia,serif;color:#f6dea0;font-size:calc(22px*var(--fs-k,1))');
  o.say(`${cleared} of 9 rooms cleared · ${run.kills} foes · about ${minutes} min${run.heat ? ` · heat ${run.heat}` : ''}${extra ? ` · ${extra}` : ''}`);
  if (run.grades.length) o.say(`Grades: ${run.grades.map((g) => RANKS[g]).join(' ')}`, 'font-size:calc(14px*var(--fs-k,1));color:#f6dea0;letter-spacing:.08em');
  if (run.curses.length) o.say(`Borne to the end: ${run.curses.map((c) => CURSES[c].name).join(' and ')}.`);
  if (run.ranked) {
    const place = rank(w, { found: cleared, kills: run.kills, t0: run.t0, ranked: true }, won);
    o.say(place ? `Today's Wilderness, ranked: place ${place} on this device's board.` : 'Today\'s Wilderness, ranked: not on the board this time.', 'font-size:calc(14px*var(--fs-k,1));color:#f6dea0');
  } else if (run.daily) o.say('Today\'s Wilderness again: only the day\'s first run is ranked.');
  o.say(won ? 'What the run earned is yours: the silver, the experience and the gear.' : 'The manna and the Strands are lost; the silver and experience earned stay.');
  if (run.carried.length) { o.say('Lost unlearned (a Pattern is kept only once it is learned at a well):'); o.row(patternItems(run.carried), 'wild_lost'); }
  const heat = run.heat;
  o.button('wild_again', heat ? `Again: a new run at heat ${heat}` : 'Again: a new run', () => { o.close(); startWilds(w, undefined, { heat }); });
  o.button('wild_leave', 'Leave the Wilderness', () => { o.close(); leave(w); });
  document.body.appendChild(o.root);
  pushLayer({ el: o.root, onBack: () => { o.close(); leave(w); }, onAction: o.steady });
  (o.root.querySelector('[data-k=wild_again]') as HTMLElement | null)?.focus();
}

/** Back to where the run began, whole. */
function leave(w: World) {
  const ret = run?.ret ?? { room: 'sanctuary', spawn: 'start' };
  clear(w);
  w.save.hp = -1;
  w.save.balm = w.save.balmMax;
  w.goTo(ROOMS[ret.room] ? ret.room : 'sanctuary', ret.spawn);
}

/** The hero fell in the run (World.update). */
export function wildDeath(w: World) {
  if (!run) return;
  // Over at once: an app closed before the end card cannot take the run up again.
  run.over = true;
  dropSaved(w.save);
  w.persist();
  w.time.delayedCall(1600, () => endCard(w, false, ''));
}

/** The Morning Gate's boss fell (ClassicLayer.onBossDefeated): free the room and pay. */
export function wildBossDown(w: World) {
  if (!run) return;
  const W = G.world;
  if (W.boss) W.boss.remove = true;
  W.boss = null; W.bossActive = false;
  G.inCutscene = false; G.camera.focus = null;
  G.ui.cinematicBars(false); G.ui.bossBar(null);
  for (const e of W.ents) if ((e as { isFoe?: boolean }).isFoe || (e as { team?: string }).team === 'enemy') e.remove = true;
  // Over at once, so the gate cannot be passed (and paid) twice by closing the app before the end card.
  run.over = true;
  const silver = Math.round((150 + 15 * w.save.level) * (1 + 0.2 * run.heat));
  w.save.silver += silver;
  // The Refiner's Fire: the heat passed is kept, and a first pass pays.
  const sealed = run.heat ? sealHeat(w.save, run.heat) : [];
  w.save.flags.wild_wins = Number(w.save.flags.wild_wins ?? 0) + 1;
  w.collect(w.gearDrop(true));
  // The Gate's own Pattern is learned at once: no well lies past it.
  const left = unknownPatterns(w.save);
  const gate = left.length ? left[run.seed % left.length] : null;
  if (gate) learn(w, gate);
  w.persist();
  w.time.delayedCall(1400, () => endCard(w, true, `${num(silver)} silver${gate ? ` · learned ${patternName(gate)}` : ''}${sealed.length ? ` · heat ${run!.heat} passed for the first time: ${sealed.join(', ')}` : ''}`));
}

/** What the run card shows (card.ts): plain facts of the run under way, or null. */
export function runView() {
  if (!run || run.over || !isWild(G.world?.room?.id ?? '')) return null;
  const r = run, lent = r.power?.by[(G.world.player.hero ?? 'elior') as Wearer], seen = (i: number) => !FORK_SLOTS.includes(i) || r.doors[FORK_SLOTS.indexOf(i)] !== null;
  let g = 0;
  return {
    i: r.i, land: r.plan.lands[r.i].name, now: stopName(r.plan, r.i), heat: r.heat, daily: r.daily, manna: r.manna, mult: mannaMult(),
    /** Each room in order: its kind (null at a fork not yet chosen), and its grade once won. */
    road: r.plan.stops.map((stop, i) => ({ stop: seen(i) ? stop : null, land: r.plan.lands[i].name, grade: r.found.has(r.plan.ids[i]) ? RANKS[r.grades[g++] ?? 0] : '', here: i === r.i, past: i < r.i })),
    strands: (Object.keys(STRANDS) as StrandKind[]).map((k) => ({ id: k, ...STRANDS[k], n: r.strands[k] })),
    curses: r.curses.map((c) => CURSES[c]), gift: r.gift ? { id: r.gift, ...GIFTS[r.gift] } : null, psalms: [...runWorn].map((p) => PSALMS.find((x) => x.id === p)?.name ?? p), carried: r.carried.map((id) => ({ id, name: patternName(id) })),
    hex: r.hex, power: lent ? { name: lentName(lent), desc: lentDesc(lent) } : null,
    /** The side door: at which well, until when, and the run's clock; null once passed or had. */
    side: r.i <= r.plan.side.slot && !r.got.has(`side:${r.plan.side.slot}`) ? { well: r.plan.side.slot === 3 ? 'first' : 'second', shut: mmss(r.plan.side.shut), now: mmss(runSecs(G.save as PhaserSave)), late: runSecs(G.save as PhaserSave) >= r.plan.side.shut } : null,
    fork: r.plan.stops[r.i] === 'fight' ? r.plan.forks[r.i + 1].map((d) => ROAD_NAME[d.stop as RoadKind]) : null,
  };
}
export type RunView = NonNullable<ReturnType<typeof runView>>;
