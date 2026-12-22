/**
 * The Wilderness run (POLISH_PLAN §22 phase 2): a chain of rooms made at its start, three lands of three fights with a
 * well after each, then the Morning Gate's boss. Foes drop manna; it buys Strands at the well and is lost if kept past
 * it ("it bred worms, and stank", Exodus 16:20, KJV). A Strand is found in each room cleared; each raises health a
 * little and its colour's power a lot. Each well also offers one Psalm of three, worn for the run only. Death ends
 * the run. Nothing of the run is kept but what the hero earned (silver, experience, gear): the save's room stays where
 * the run began, so a reload mid-run wakes there. The run's own state is kept beside it (`PhaserSave.wild.run`,
 * `stashWild`), so the Wilderness card offers to resume it at the door of the room it was in (`resumeWilds`).
 */
import type { World } from '../../scenes/World';
import type { Derived } from '../../../../remnant/src/game/state';
import type { Loot } from '../../../../remnant/src/game/tiles';
import { ROOMS } from '../../shared';
import { G } from '../../classic/shim/ctx';
import { h } from '../../../../remnant/src/ui/dom';
import { sheet, offer, head, resultPage, type Sheet } from '../../../../remnant/src/ui/runPage';
import { ic, button, primary, twice, verse } from '../../../../remnant/src/ui/kit';
import { int, count } from '../../../../remnant/src/ui/fmt';
import { rushBoss } from '../../../../remnant/src/game/gauntlet';
import { rushRoster, rushName } from '../../../../remnant/src/game/rushKeys';
import { bossScale } from '../../../../remnant/src/game/difficulty';
import { trialXpUnit } from '../../../../remnant/src/game/data';
import { PSALMS, runWorn, wears, psalmIdle, type PsalmId } from '../psalms';
import { planRun, type Plan } from './gen';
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
const STRAND_ICON: Record<StrandKind, string> = { zeal: 'pillar', wisdom: 'abilities', endurance: 'heart' };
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
  entry: { manna: number; kills: number };
  /** The cleared room's reward not yet in hand (its Strand on the floor or on the grade card, the land's Pattern on
   * the floor): a run taken up again in that room is given it. */
  owed: { strand: boolean; pattern: string | null } | null;
}
let run: Run | null = null;

export const isWild = (id: string) => id.startsWith('wild_');
/** For the checks and the HUD: the run under way, if any. */
export function wildState() {
  if (!run) return null;
  return { seed: run.seed, i: run.i, rooms: run.plan.ids.length, stop: run.plan.stops[run.i], ids: run.plan.ids, manna: run.manna, strands: { ...run.strands }, psalms: [...runWorn], kills: run.kills, bossKey: run.bossKey, over: run.over, gift: run.gift, carried: [...run.carried], vials: run.vials, revived: run.revived, heat: run.heat, daily: run.daily, ranked: run.ranked, grades: [...run.grades], offer: strandOffer(run.seed, run.i) };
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
  for (const r of plan.rooms) ROOMS[r.id] = r as (typeof ROOMS)[string];
  const beaten = rushRoster(w.save.defeated ?? []);
  run = { seed, plan, i: 0, manna: 0, strands: { zeal: 0, wisdom: 0, endurance: 0 }, version: 1, ret, kills: 0, t0: w.save.playtime ?? 0,
    found: new Set(), drawn: new Set(), bossKey: beaten.length ? beaten[seed % beaten.length] : 'idol', over: false,
    gift: null, carried: [], vials: fasting(heat) ? 0 : stepRank(w.save, 'vial'), revived: false, took: new Set(), redrawn: new Set(), heat, daily, ranked, day: dayKey(), grades: [],
    entry: { manna: 0, kills: 0 }, owed: null };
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
  // In a fight not yet won, what was won in it is not kept: taken up again, every foe of the room stands again.
  const fresh = r.plan.stops[r.i] === 'fight' && !r.found.has(r.plan.ids[r.i]);
  return { seed: r.seed, i: r.i, manna: fresh ? r.entry.manna : r.manna, strands: { ...r.strands }, psalms: [...runWorn], gift: r.gift, carried: [...r.carried], vials: r.vials,
    revived: r.revived, took: at(r.took), redrawn: at(r.redrawn), found: at(r.found), drawn: at(r.drawn), heat: r.heat, daily: r.daily, ranked: r.ranked,
    day: r.day, kills: fresh ? r.entry.kills : r.kills, t0: r.t0, elapsed: Math.max(0, playtime - r.t0), ret: { ...r.ret }, boss: r.bossKey,
    grades: [...r.grades], ...(r.owed && (r.owed.strand || r.owed.pattern) ? { owed: { ...r.owed } } : {}) };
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
  if (run) for (const id of run.plan.ids) delete ROOMS[id];
  run = null;
  runWorn.clear();
}
/** The run's time so far: the playtime it has been under way, not the time spent elsewhere while it waited. */
const elapsedOf = (r: WildRunSave, playtime: number) => (r.elapsed ?? Math.max(0, playtime - r.t0));
const dropSaved = (s: PhaserSave) => { if (s.wild) delete s.wild.run; };
/** The run the app was closed on, if one waits. */
export const suspendedWild = (s: PhaserSave) => (!run || run.over ? s.wild?.run ?? null : null);

/** Where a run stands, for the card: the land, the room and its heat. */
function where(r: WildRunSave) {
  const plan = planRun(r.seed), stop = plan.stops[r.i];
  const n = plan.stops.slice(0, r.i + 1).filter((x, k) => x === 'fight' && plan.lands[k] === plan.lands[r.i]).length;
  const room = stop === 'rest' ? 'the well' : stop === 'boss' ? 'the Morning Gate' : `fight ${n} of 3`;
  return `${plan.lands[r.i].name}, ${room}${r.heat ? ` · heat ${r.heat}` : ''}${r.daily ? ' · Today\'s Wilderness' : ''}`;
}

/** Take the run up again where the app left it: its rooms made again from the seed, the hero at the door of the room
 * he was in, with the run's manna, Strands, Psalms and gift. A ranked run stays ranked only on the date it began. */
export function resumeWilds(w: World) {
  const r = suspendedWild(w.save);
  if (!r) return false;
  const plan = planRun(r.seed);
  if (r.i >= plan.ids.length) { dropSaved(w.save); return false; }
  clear(w, false);
  for (const room of plan.rooms) ROOMS[room.id] = room as (typeof ROOMS)[string];
  const ids = (xs: number[]) => new Set(xs.map((i) => plan.ids[i]).filter(Boolean));
  const beaten = rushRoster(w.save.defeated ?? []);
  // The way home is where the journey stands now (it may have moved on while the run waited), else where it began.
  const now = w.save.room && ROOMS[w.save.room] && !isWild(w.save.room) ? { room: w.save.room, spawn: w.save.spawn ?? 'start' } : null;
  const playtime = w.save.playtime ?? 0;
  run = { seed: r.seed, plan, i: r.i, manna: r.manna, strands: { ...r.strands }, version: 1, ret: now ?? (ROOMS[r.ret.room] ? { ...r.ret } : { room: 'sanctuary', spawn: 'start' }),
    kills: r.kills, t0: playtime - elapsedOf(r, playtime), found: ids(r.found), drawn: ids(r.drawn), bossKey: beaten.includes(r.boss) || !beaten.length ? r.boss : beaten[r.seed % beaten.length], over: false,
    gift: (r.gift as GiftId | null) && r.gift! in GIFTS ? r.gift as GiftId : null, carried: [...r.carried], vials: r.vials, revived: r.revived, took: ids(r.took), redrawn: ids(r.redrawn),
    heat: r.heat, daily: r.daily, ranked: r.ranked && r.day === dayKey(), day: r.day, grades: [...(r.grades ?? [])],
    entry: { manna: r.manna, kills: r.kills }, owed: r.owed ? { ...r.owed } : null };
  for (const p of r.psalms) if (PSALMS.some((x) => x.id === p)) runWorn.add(p as PsalmId);
  // A well left mid-choice offers its card again; what was taken there stays taken.
  if (plan.stops[r.i] === 'rest') run.drawn.delete(plan.ids[r.i]);
  w.goTo(plan.ids[r.i], 'left');
  if (r.i === 0) offerGift(w);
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

/** A room of the run has loaded (the end of World.loadRoom). */
export function enteredWild(w: World, id: string) {
  if (!run) return;
  const i = run.plan.ids.indexOf(id);
  if (i < 0) return;
  const from = run.i;
  run.i = i;
  // A reward left lying in a room walked out of is lost with it, as any pickup is.
  if (from !== i) run.owed = null;
  best(w, i);
  const stop = run.plan.stops[i], land = run.plan.lands[i];
  // Manna kept past the well is lost.
  if (from !== i && run.plan.stops[from] === 'rest' && run.manna > 0) {
    w.toast(`The manna kept ${run.manna > 1 ? `(${run.manna})` : ''} "bred worms, and stank" (Exodus 16:20, KJV).`);
    run.manna = 0;
  }
  run.entry = { manna: run.manna, kills: run.kills };
  if (i === 0 || run.plan.lands[i - 1] !== land) w.toast(`${land.name}${run.heat ? ` · heat ${run.heat}` : ''}${run.daily ? ' · Today\'s Wilderness' : ''}`);
  w.refreshStats();
  if (stop === 'fight' && run.found.has(id)) {
    // A room already cleared (a run taken up again at its door) stands empty: its manna is not paid twice.
    for (const e of w.classic.ents) if ((e as { isFoe?: boolean }).isFoe) e.remove = true;
    // Its reward, if the app closed before it was in hand: the room's own Strand and the land's Pattern.
    const owed = run.owed;
    run.owed = null;
    if (owed?.pattern && !run.carried.includes(owed.pattern)) { run.carried.push(owed.pattern); w.toast(`A Pattern kept: ${patternName(owed.pattern)}`); }
    if (owed?.strand) addStrand(w, strandOffer(run.seed, i)[0]);
    if (owed) w.persist();
  } else if (stop === 'fight') {
    // The room's grade counts from here: the best rank of a blow landed in it (a streak carried in counts from its
    // first blow here).
    w.player.styleMeter.peak = 0;
    // Each land deeper is harder; the foes are already matched to the hero (might.ts), and pay as the Trial does.
    const depth = run.plan.stops.slice(0, i).filter((s) => s === 'fight').length;
    const fire = heatMult(run.heat);
    const hp = (1 + 0.12 * depth) * fire.hp, dmg = (1 + 0.06 * depth) * fire.dmg, xp = Math.max(1, Math.round(trialXpUnit(w.save.level) * 0.012 * (1 + 0.1 * depth)));
    for (const e of w.classic.ents) {
      const f = e as typeof e & { isFoe?: boolean; hp: number; maxHp: number; dmg?: number; xpOverride?: number | null; purifiable?: boolean };
      if (!f.isFoe) continue;
      f.maxHp = f.hp = Math.round(f.maxHp * hp);
      if (typeof f.dmg === 'number') f.dmg *= dmg * (run.gift === 'cloud' ? 0.9 : 1);
      f.xpOverride = xp;
      f.purifiable = false;
    }
  } else if (stop === 'rest') {
    // The Furnace heals only half; Fasting restores no Balm.
    const p = w.player;
    if (furnace(run.heat)) p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.5)); else p.heal();
    if (!fasting(run.heat)) w.save.balm = w.save.balmMax;
    w.toast(`A well in the wilderness · ${furnace(run.heat) ? 'half your health' : 'health'}${fasting(run.heat) ? ' restored; no Balm under Fasting' : ' and Balm restored'}`);
    w.time.delayedCall(700, () => { if (run && run.plan.ids[run.i] === id && !run.drawn.has(id)) wellCard(w, id); });
  } else if (stop === 'boss') {
    w.time.delayedCall(1100, () => {
      if (!run || run.plan.ids[run.i] !== id || w.player.dead) return;
      w.player.placeAt(14 * 16 + 8, 18 * 16, 1);
      const d = w.d, s = bossScale(), z = zealMult(), fire = heatMult(run.heat), stand = furnace(run.heat) ? 1.25 : 1;
      rushBoss(run.bossKey, Math.max(1800, (d.atk / z) * d.meleeMult * 65) * s.hp * 1.15 * fire.hp * stand, Math.max(10, d.maxHp * 0.1) * s.dmg * fire.dmg * stand);
      w.toast(`The Morning Gate: ${rushName(run.bossKey)}`);
    });
  }
}

/** The best depth reached, for the home card. */
function best(w: World, i: number) {
  const f = w.save.flags;
  if (i > Number(f.wild_best ?? 0)) f.wild_best = i;
}

/** A foe of the run fell: manna, and the room's Strand once it is clear. */
export function wildFoeDied(w: World, x: number, y: number, elite: boolean) {
  if (!run || !isWild(w.room.id)) return;
  run.kills++;
  w.classic.spawnLoot(x, y, [{ manna: (elite ? 5 : 1 + (Math.random() < 0.4 ? 1 : 0)) + (run.gift === 'quail' ? 1 : 0) }]);
  const id = w.room.id;
  if (run.found.has(id)) return;
  const left = w.classic.ents.some((e) => (e as { isFoe?: boolean }).isFoe && !e.remove && (e as { hp?: number }).hp! > 0);
  if (left) return;
  run.found.add(id);
  w.save.flags.wild_rooms = Number(w.save.flags.wild_rooms ?? 0) + 1;
  // The room's grade: at A or better the hero chooses the Strand (two at SSS); below it, the room's own.
  const grade = Math.max(0, Math.min(6, w.player.styleMeter.peak));
  run.grades.push(grade);
  w.floatText(w.player.x, w.player.feet - 60, `GRADE ${RANKS[grade]}`, grade >= GRADE_CHOICE ? '#f6dea0' : '#c9bfae', grade >= GRADE_CHOICE);
  const offer = strandOffer(run.seed, run.i);
  run.owed = { strand: true, pattern: null };
  if (grade >= GRADE_CHOICE) w.time.delayedCall(500, () => gradeCard(w, id, grade, offer));
  else w.classic.spawnLoot(x, y - 10, [{ strand: offer[0] }]);
  if (run.gift === 'rock') { w.player.hp = Math.min(w.player.maxHp, w.player.hp + Math.round(w.player.maxHp * 0.15)); w.floatText(w.player.x, w.player.feet - 52, 'WATER FROM THE ROCK', '#9fd8ff'); }
  // The last fight of a land leaves a Pattern, while any is left to find.
  if (run.plan.stops[run.i + 1] !== 'fight') {
    const left = unknownPatterns(w.save, run.carried);
    if (left.length) { const pattern = left[(run.seed + run.i * 5) % left.length]; run.owed.pattern = pattern; w.classic.spawnLoot(x + 8, y - 10, [{ pattern }]); }
  }
  // The pickups are kept as they are collected; the room cleared is kept now, with what it owes until they are.
  w.persist();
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
function gradeCard(w: World, id: string, grade: number, offered: StrandKind[]) {
  if (!run || run.over || w.room.id !== id || document.querySelector('[data-k=wild_grade]')) {
    // The run moved on before the card could open: the room's own Strand, at once.
    if (run && !run.over) { addStrand(w, offered[0]); w.persist(); }
    return;
  }
  const want = grade >= GRADE_TWO ? 2 : 1, chosen: StrandKind[] = [];
  // Each Strand chosen is kept at once, as a pickup is (a closed app takes the run up again with it).
  const done = () => { if (!chosen.length) { addStrand(w, offered[0]); w.persist(); } shut(card); };
  const parts = () => ({ k: 'wild_grade', title: 'Room cleared', sub: `Grade ${RANKS[grade]}`, purse: h('b', null, RANKS[grade]),
    body: [h('p', null, want === 2 ? 'Fought with the highest style: keep two Strands of the three.' : 'Fought with style: choose one Strand of the three.'), h('div', { style: 'margin-top:8px' }, offered.map((k, i) => offer({ k: `wild_grade_${k}`, name: STRANDS[k].name, says: STRANDS[k].line, icon: STRAND_ICON[k], shut: chosen.includes(k), auto: i === 0, go: () => {
      if (!run || chosen.includes(k)) return;
      chosen.push(k);
      addStrand(w, k);
      w.persist();
      if (chosen.length >= want) shut(card); else card.draw(parts());
    } })))], foot: [] });
  const card = show(parts(), done, false, 'small');
}

/** A pickup of the run reached the hero (World.collect). Returns whether it was one. */
export function collectWild(w: World, l: Loot) {
  if (!run) return !!(l.manna || l.strand || l.pattern);
  if (l.pattern) {
    if (!run.carried.includes(l.pattern)) run.carried.push(l.pattern);
    if (run.owed?.pattern === l.pattern) run.owed.pattern = null;
    w.persist();
    w.toast(`${patternName(l.pattern)} · a Pattern: learn it at the next well, or it is lost with the run`);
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

function addStrand(w: World, k: StrandKind) {
  if (!run) return;
  // The room's Strand is in hand (a pickup, the grade card, or given on taking the run up again).
  if (run.owed) run.owed.strand = false;
  run.strands[k]++;
  run.version++;
  const before = w.player.maxHp;
  w.refreshStats();
  // The health a Strand adds comes filled.
  w.player.hp = Math.min(w.player.maxHp, w.player.hp + Math.max(0, w.player.maxHp - before));
  w.toast(`A Strand of ${STRANDS[k].name}, ${count(run.strands[k], 'in hand', 'in hand')} · ${STRANDS[k].line}`);
}

/** The price of the next Strand at a well, in manna. */
export const strandPrice = () => (run ? Math.round((6 + 4 * (run.strands.zeal + run.strands.wisdom + run.strands.endurance)) * (run.gift === 'rod' ? 2 / 3 : 1)) : 0);

/** The run's cards that are open, so the run's end closes them. */
const open = new Set<() => void>();
const closeCards = () => { for (const c of [...open]) c(); };

type Parts = Parameters<typeof sheet>[1];
/** A page or card of the run, closed with it. */
function show(parts: Parts, back: () => void, full = false, cls = '') { const s = sheet(full, parts, back, cls); open.add(s.close); return s; }
function shut(s: Sheet) { open.delete(s.close); s.close(); }
const mannaPrice = (n: number) => h('span', { class: 'price' }, ic('manna'), int(n));
/** "needs 3", or nothing when there is enough. */
const short = (have: number, price: number) => (have < price ? `needs ${int(price - have)}` : null);
const strandsLine = (st: Record<StrandKind, number>) => (Object.keys(STRANDS) as StrandKind[]).map((k) => `${STRANDS[k].name} ${st[k]}`).join(', ');

/** The well: one Psalm of three for the run, Strands for manna, the lasting steps and the Patterns carried to learn, and
 * the way on. It is drawn again after each choice, so every price and count stays true. */
function wellCard(w: World, id: string) {
  if (!run || document.querySelector('[data-k=wild_well]')) return;
  run.drawn.add(id);
  const parts = (): Parts => {
    const r = run!, hero = w.save.playableHero ?? 'elior', took = r.took.has(id), price = strandPrice();
    // The Psalm: three from the pool the Patterns have opened, none that would do nothing for the hero in play.
    const choices = psalmPool(w.save).filter((p) => !wears(w.save, p.id) && !psalmIdle(hero, p.id)), picks: PsalmId[] = [], off = r.redrawn.has(id) ? 5 : 0;
    if (!took) for (let n = 0; n < 3 && choices.length; n++) picks.push(choices.splice((r.seed + r.i * 7 + n * 13 + off) % choices.length, 1)[0].id);
    const worn = took ? PSALMS.filter((p) => runWorn.has(p.id)) : [];
    const psalms = [head('Take one Psalm', took ? 'taken' : 'this run, free'),
      ...(took ? worn.map((p) => h('div', { class: 'kr offer on' }, h('span', { class: 'pick' }, ic('check')), h('span', { class: 'tx' }, h('span', { class: 'nm' }, p.name), h('span', { class: 'sub' }, p.desc))))
        : picks.map((pid, i) => { const p = PSALMS.find((x) => x.id === pid)!; return offer({ k: `wild_psalm_${pid}`, name: p.name, says: p.desc, auto: i === 0, go: () => { runWorn.add(pid); r.took.add(id); w.refreshStats(); w.persist(); w.toast(`${p.name} · for this run`); draw('wild_go_on'); } }); }))];
    const strands = [head('Weave a Strand', 'this run'), ...(Object.keys(STRANDS) as StrandKind[]).map((k) => offer({ k: `wild_strand_${k}`, name: STRANDS[k].name, says: STRANDS[k].line, icon: STRAND_ICON[k], price: mannaPrice(price), off: short(r.manna, price), go: () => {
      if (r.manna < strandPrice()) return;
      r.manna -= strandPrice();
      addStrand(w, k);
      w.persist();
      draw(`wild_strand_${k}`);
    } }))];
    const steps = [head('Lasting steps', 'every run'), ...r.carried.map((pid) => offer({ k: `wild_learn_${pid.replace(':', '_')}`, name: patternName(pid), says: `A Pattern you carry. ${patternLine(pid)}`, icon: 'scroll', price: mannaPrice(LEARN_PRICE), off: short(r.manna, LEARN_PRICE), go: () => {
      if (r.manna < LEARN_PRICE) return;
      r.manna -= LEARN_PRICE;
      learn(w, pid);
      draw();
    } })), ...STEP_IDS.map((k) => {
      const cost = stepPrice(w.save, k), rank = stepRank(w.save, k), of = STEPS[k].prices.length;
      return offer({ k: `wild_step_${k}`, name: STEPS[k].name, says: `${STEPS[k].line}${of > 1 ? ` ${rank} of ${of}.` : ''}`, icon: ({ vial: 'jar', strand: 'cord', reroll: 'lot' } as Record<string, string>)[k] ?? 'jar', price: cost === null ? 'learned' : mannaPrice(cost), shut: cost === null, off: cost === null ? null : short(r.manna, cost), go: () => {
        if (cost === null || r.manna < cost) return;
        r.manna -= cost;
        wildSave(w.save)[k] = rank + 1;
        // A Second Jar serves the run it is bought in, too.
        if (k === 'vial') r.vials++;
        w.persist();
        w.toast(`${STEPS[k].name}: ${STEPS[k].line}`);
        draw(`wild_step_${k}`);
      } });
    })];
    const redraw = !took && stepRank(w.save, 'reroll') > 0 && !r.redrawn.has(id);
    return { k: 'wild_well', title: 'A Well in the Wilderness', sub: `Health restored. Strands: ${strandsLine(r.strands)}`, purse: [ic('manna'), h('b', { 'data-k': 'wild_manna' }, int(r.manna)), 'manna'],
      body: [h('div', { class: 'cols3' }, h('section', null, psalms), h('section', null, strands), h('section', null, steps))], note: r.manna ? 'Manna kept past the well is lost.' : '',
      foot: [redraw ? button('Draw again', () => { r.redrawn.add(id); w.persist(); draw(); }, { k: 'wild_redraw' }) : null, primary('Go on', () => shut(page), { k: 'wild_go_on' })] };
  };
  const draw = (focus?: string) => { if (run) page.draw(parts(), focus); };
  const page = show(parts(), () => shut(page), true, 'well');
}

/** Which run the start's card stands on, kept while the app is open: a heat, or today's. */
let picked: number | 'daily' = 0;
/** The way in: a run under any heat open, or Today's Wilderness. */
export function wildsCard(w: World) {
  if (run && !run.over) return;
  if (document.querySelector('[data-k=wild_start]')) return;
  // A run the app was closed on comes first: take it up, or leave it as a fall would.
  const kept = suspendedWild(w.save);
  if (kept) {
    const ranked = kept.ranked && kept.day === dayKey();
    const page: Sheet = show({ k: 'wild_start', title: 'A run waits', sub: where(kept), body: [h('p', null, `Manna ${kept.manna}. Strands: ${strandsLine(kept.strands)}.${kept.gift && kept.gift in GIFTS ? ` ${GIFTS[kept.gift as GiftId].name}.` : ''}`), kept.daily ? h('p', { class: 'dim' }, ranked ? 'Still ranked today.' : 'Begun on another day: it goes on unranked.') : null, h('p', { class: 'dim' }, 'Abandoned, it ends as a fall would.')],
      foot: [button('Not now', () => shut(page), { k: 'wild_not_now' }), twice('Abandon', 'end it', () => { shut(page); abandonWilds(w); wildsCard(w); }, { k: 'wild_abandon' }), primary('Resume run', () => { shut(page); resumeWilds(w); }, { k: 'wild_resume', auto: true })] }, () => shut(page), false, 'small');
    return;
  }
  const top = openHeat(w.save), best = sealedHeat(w.save), ranked = dayRanked(w);
  if (picked !== 'daily') picked = Math.min(picked, top);
  const parts = (): Parts => ({ k: 'wild_start', title: 'The Wilderness', sub: 'Rooms made new each run: manna, Strands, wells, a boss at the Morning Gate',
    body: [h('div', { class: 'cols2 even' }, h('section', null, head('This run'),
      offer({ k: 'wild_run_0', name: 'An open run', says: 'No heat. A run as it is.', on: picked === 0, go: () => { picked = 0; page.draw(parts()); } }),
      offer({ k: 'wild_daily', name: 'Today\'s Wilderness', says: ranked ? 'The same rooms for everyone. Your first run today is ranked.' : 'The same rooms for everyone. Already run today: not ranked.', on: picked === 'daily', go: () => { picked = 'daily'; page.draw(parts()); } })),
    h('section', null, head('The Refiner\'s Fire', best ? `heat ${best} passed` : 'each on top of those above it'), HEATS.slice(0, top).map((x, i) => offer({ k: `wild_run_${i + 1}`, name: `Heat ${i + 1}, ${x.name}`, says: x.line, on: picked !== 'daily' && picked > i, price: i < best ? 'passed' : undefined, go: () => { picked = i + 1; page.draw(parts()); } })),
      top < HEATS.length ? h('p', { class: 'dim' }, `Pass the Morning Gate at heat ${top} to open heat ${top + 1}.`) : null))],
    note: picked === 'daily' ? `Today's Wilderness${ranked ? ', ranked' : ''}` : picked ? `Heat ${picked}` : 'An open run',
    foot: [button('Not now', () => shut(page), { k: 'wild_not_now' }), primary('Begin', () => { shut(page); if (picked === 'daily') startWilds(w, undefined, { daily: true }); else if (picked) startWilds(w, undefined, { heat: picked }); else startWilds(w); }, { k: 'wild_begin', auto: true })] });
  const page: Sheet = show(parts(), () => shut(page), true, 'wstart');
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
  const picks = known.length <= 3 ? known : [0, 1, 2].map((n) => known[(run!.seed + n * 2) % known.length]).filter((g, i, a) => a.indexOf(g) === i);
  const page: Sheet = show({ k: 'wild_gift', title: 'A gift for the way', sub: 'Choose one to carry through this run', body: [h('div', { class: 'three' }, picks.map((g, i) => h('button', { type: 'button', class: 'way', 'data-nav': '', 'data-k': `wild_gift_${g}`, 'data-autofocus': i === 0 ? '' : undefined, onclick: () => {
    if (run) run.gift = g;
    w.persist();
    shut(page);
    w.toast(`${GIFTS[g].name} · for this run`);
  } }, h('span', { class: 'hd' }, h('b', null, GIFTS[g].name)), h('span', { class: 'does' }, GIFTS[g].line), h('span', { class: 'last' }, verse(GIFTS[g].verse)))))],
    foot: [button('Go without a gift', () => shut(page), { k: 'wild_gift_none' })] }, () => shut(page));
}

/** The run is over: by a fall, or at the Morning Gate. */
function endCard(w: World, won: boolean, extra: [string, string][]) {
  if (!run) return;
  run.over = true;
  dropSaved(w.save);
  closeCards();
  const r = run, cleared = r.found.size, heat = r.heat;
  const minutes = Math.max(1, Math.round(((w.save.playtime ?? 0) - r.t0) / 60)), place = r.ranked ? rank(w, { found: cleared, kills: r.kills, t0: r.t0, ranked: true }, won) : 0;
  const hero = w.save.playableHero ?? 'elior';
  const page: Sheet = resultPage({ k: 'wild_end', over: `The Wilderness${r.daily ? ' of today' : heat ? `, heat ${heat}` : ''}, as ${hero[0].toUpperCase() + hero.slice(1)}`, title: won ? 'The Morning Gate is passed' : 'The run ends',
    figure: int(cleared), unit: 'of 9 rooms cleared', best: r.ranked ? h('span', { class: place ? 'new-best' : '' }, place ? `Ranked: place ${place} on this device's board` : 'Ranked: not on the board this time') : r.daily ? 'Only the day\'s first run is ranked.' : null,
    takings: [['Foes felled', int(r.kills)], ['Time', `about ${minutes} min`], r.grades.length ? ['Grades', r.grades.map((g) => RANKS[g]).join(' ')] : null, ...extra],
    more: [h('p', { class: 'dim' }, won ? 'What the run earned is yours: the silver, the experience and the gear.' : 'The manna and the Strands are lost; the silver and experience earned stay.'), r.carried.length ? h('p', { class: 'dim' }, `Lost unlearned: ${r.carried.map(patternName).join(', ')}. A Pattern is kept only once it is learned at a well.`) : null],
    main: { text: heat ? `Again at heat ${heat}` : 'Again', k: 'wild_again', go: () => { shut(page); startWilds(w, undefined, { heat }); } }, others: [button('Leave', () => { shut(page); leave(w); }, { k: 'wild_leave' })], back: () => { shut(page); leave(w); } });
  open.add(page.close);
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
  w.time.delayedCall(1600, () => endCard(w, false, []));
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
  w.time.delayedCall(1400, () => endCard(w, true, [['Silver', int(silver)], ...(gate ? [['Learned', patternName(gate)] as [string, string]] : []), ...(sealed.length ? [[`Heat ${run!.heat}, first pass`, sealed.join(', ')] as [string, string]] : [])]));
}
