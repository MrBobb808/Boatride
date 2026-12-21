/**
 * The Wilderness run (POLISH_PLAN §22 phase 2): a chain of rooms made at its start, three lands of three fights with a
 * well after each, then the Morning Gate's boss. Foes drop manna; it buys Strands at the well and is lost if kept past
 * it ("it bred worms, and stank", Exodus 16:20, KJV). A Strand is found in each room cleared; each raises health a
 * little and its colour's power a lot. Each well also offers one Psalm of three, worn for the run only. Death ends
 * the run. Nothing of the run is kept but what the hero earned (silver, experience, gear): the save's room stays where
 * the run began, so a reload mid-run wakes there.
 */
import type { World } from '../../scenes/World';
import type { Derived } from '../../../../remnant/src/game/state';
import type { Loot } from '../../../../remnant/src/game/tiles';
import { ROOMS } from '../../shared';
import { G } from '../../classic/shim/ctx';
import { pushLayer, popLayer } from '../../../../remnant/src/ui/dom';
import { rushBoss } from '../../../../remnant/src/game/gauntlet';
import { rushRoster, rushName } from '../../../../remnant/src/game/rushKeys';
import { bossScale } from '../../../../remnant/src/game/difficulty';
import { trialXpUnit } from '../../../../remnant/src/game/data';
import { PSALMS, runWorn, wears, type PsalmId } from '../psalms';
import { planRun, type Plan } from './gen';

export type StrandKind = 'zeal' | 'wisdom' | 'endurance';
export const STRANDS: Record<StrandKind, { name: string; color: string; line: string }> = {
  zeal: { name: 'Zeal', color: '#ff7a4a', line: 'Blows strike 15% harder.' },
  wisdom: { name: 'Wisdom', color: '#7ab8ff', line: 'Abilities strike 25% harder and Covenant Energy returns faster.' },
  endurance: { name: 'Endurance', color: '#b8e07a', line: '12% more health.' },
};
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
}
let run: Run | null = null;

export const isWild = (id: string) => id.startsWith('wild_');
/** For the checks and the HUD: the run under way, if any. */
export function wildState() {
  if (!run) return null;
  return { seed: run.seed, i: run.i, rooms: run.plan.ids.length, stop: run.plan.stops[run.i], ids: run.plan.ids, manna: run.manna, strands: { ...run.strands }, psalms: [...runWorn], kills: run.kills, bossKey: run.bossKey, over: run.over };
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

/** Begin a run from wherever the hero stands. */
export function startWilds(w: World, seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) {
  if (run && !run.over) return false;
  const ret = run?.ret ?? { room: isWild(w.save.room) ? 'sanctuary' : w.save.room, spawn: w.save.spawn ?? 'start' };
  clear();
  const plan = planRun(seed);
  for (const r of plan.rooms) ROOMS[r.id] = r as (typeof ROOMS)[string];
  const beaten = rushRoster(w.save.defeated ?? []);
  run = { seed, plan, i: 0, manna: 0, strands: { zeal: 0, wisdom: 0, endurance: 0 }, version: 1, ret, kills: 0, t0: w.save.playtime ?? 0,
    found: new Set(), drawn: new Set(), bossKey: beaten.length ? beaten[seed % beaten.length] : 'idol', over: false };
  w.save.flags.wild_runs = Number(w.save.flags.wild_runs ?? 0) + 1;
  w.goTo(plan.ids[0], 'left');
  return true;
}

/** Forget the run: its rooms, its Psalms and its Strands. */
function clear() {
  if (run) for (const id of run.plan.ids) delete ROOMS[id];
  run = null;
  runWorn.clear();
}

/** The hero walked out of the run some other way (a chapter's travel, a mode's card): it ends there, quietly. */
export function leftWilds(w: World, id: string) {
  if (!run || isWild(id)) return;
  clear();
  w.refreshStats();
}

/** A room of the run has loaded (the end of World.loadRoom). */
export function enteredWild(w: World, id: string) {
  if (!run) return;
  const i = run.plan.ids.indexOf(id);
  if (i < 0) return;
  const from = run.i;
  run.i = i;
  best(w, i);
  const stop = run.plan.stops[i], land = run.plan.lands[i];
  // Manna kept past the well is lost.
  if (from !== i && run.plan.stops[from] === 'rest' && run.manna > 0) {
    w.toast(`The manna kept ${run.manna > 1 ? `(${run.manna})` : ''} "bred worms, and stank" (Exodus 16:20, KJV).`);
    run.manna = 0;
  }
  if (i === 0 || run.plan.lands[i - 1] !== land) w.toast(land.name);
  w.refreshStats();
  if (stop === 'fight') {
    // Each land deeper is harder; the foes are already matched to the hero (might.ts), and pay as the Trial does.
    const depth = run.plan.stops.slice(0, i).filter((s) => s === 'fight').length;
    const hp = 1 + 0.12 * depth, dmg = 1 + 0.06 * depth, xp = Math.max(1, Math.round(trialXpUnit(w.save.level) * 0.012 * (1 + 0.1 * depth)));
    for (const e of w.classic.ents) {
      const f = e as typeof e & { isFoe?: boolean; hp: number; maxHp: number; dmg?: number; xpOverride?: number | null; purifiable?: boolean };
      if (!f.isFoe) continue;
      f.maxHp = f.hp = Math.round(f.maxHp * hp);
      if (typeof f.dmg === 'number') f.dmg *= dmg;
      f.xpOverride = xp;
      f.purifiable = false;
    }
  } else if (stop === 'rest') {
    w.player.heal();
    w.save.balm = w.save.balmMax;
    w.toast('A well in the wilderness · health and Balm restored');
    w.time.delayedCall(700, () => { if (run && run.plan.ids[run.i] === id && !run.drawn.has(id)) wellCard(w, id); });
  } else if (stop === 'boss') {
    w.time.delayedCall(1100, () => {
      if (!run || run.plan.ids[run.i] !== id || w.player.dead) return;
      w.player.placeAt(14 * 16 + 8, 18 * 16, 1);
      const d = w.d, s = bossScale(), z = zealMult();
      rushBoss(run.bossKey, Math.max(1800, (d.atk / z) * d.meleeMult * 65) * s.hp * 1.15, Math.max(10, d.maxHp * 0.1) * s.dmg);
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
  w.classic.spawnLoot(x, y, [{ manna: elite ? 5 : 1 + (Math.random() < 0.4 ? 1 : 0) }]);
  const id = w.room.id;
  if (run.found.has(id)) return;
  const left = w.classic.ents.some((e) => (e as { isFoe?: boolean }).isFoe && !e.remove && (e as { hp?: number }).hp! > 0);
  if (left) return;
  run.found.add(id);
  const kinds: StrandKind[] = ['zeal', 'wisdom', 'endurance'];
  w.classic.spawnLoot(x, y - 10, [{ strand: kinds[(run.seed + run.i) % 3] }]);
}

/** A pickup of the run reached the hero (World.collect). Returns whether it was one. */
export function collectWild(w: World, l: Loot) {
  if (!run) return !!(l.manna || l.strand);
  if (l.manna) {
    run.manna += l.manna;
    w.floatText(w.player.x + 10, w.player.feet - 40, `+${l.manna} manna`, '#f4ecc8');
    return true;
  }
  if (l.strand) { addStrand(w, l.strand); return true; }
  return false;
}

function addStrand(w: World, k: StrandKind) {
  if (!run) return;
  run.strands[k]++;
  run.version++;
  const before = w.player.maxHp;
  w.refreshStats();
  // The health a Strand adds comes filled.
  w.player.hp = Math.min(w.player.maxHp, w.player.hp + Math.max(0, w.player.maxHp - before));
  w.toast(`A Strand of ${STRANDS[k].name} (${run.strands[k]}) · ${STRANDS[k].line} "A threefold cord is not quickly broken" (Ecclesiastes 4:12, KJV).`);
}

/** The price of the next Strand at a well, in manna. */
export const strandPrice = () => (run ? 6 + 4 * (run.strands.zeal + run.strands.wisdom + run.strands.endurance) : 0);

function overlay(key: string) {
  const root = document.createElement('div');
  root.dataset.k = key;
  // Centred with auto margins, not flex centring, so a card taller than a sideways phone scrolls from its top.
  root.style.cssText = 'position:fixed;inset:0;z-index:40;background:rgba(6,5,10,.88);display:flex;font-family:Georgia,serif;color:#ddd4c6;padding:max(12px,env(safe-area-inset-top)) 16px 12px;overflow:auto';
  const box = document.createElement('div');
  box.style.cssText = 'max-width:560px;width:100%;margin:auto;display:flex;flex-direction:column;gap:7px';
  root.appendChild(box);
  const say = (t: string, css = 'font-size:calc(14px*var(--fs-k,1));line-height:1.45;color:#b9afc4') => { const e = document.createElement('div'); e.textContent = t; e.style.cssText = css; box.appendChild(e); return e; };
  const button = (k: string, label: string, fn: () => void, disabled = false) => {
    const b = document.createElement('button'); b.className = 'btn'; b.dataset.k = k; b.setAttribute('data-nav', ''); b.textContent = label;
    b.style.cssText = 'min-height:44px;padding:6px 12px;text-transform:none;letter-spacing:.02em;font-size:calc(13px*var(--fs-k,1));line-height:1.3'; b.disabled = disabled; b.addEventListener('click', fn); box.appendChild(b); return b;
  };
  const close = () => { popLayer(root); root.remove(); };
  return { root, box, say, button, close };
}

/** The well's card: one Psalm of three for the run, Strands for manna, and the way on. */
function wellCard(w: World, id: string) {
  if (!run || document.querySelector('[data-k=wild_well]')) return;
  run.drawn.add(id);
  const o = overlay('wild_well');
  const title = 'font-family:Cinzel,Georgia,serif;color:#f6dea0;font-size:calc(20px*var(--fs-k,1))';
  o.say('A Well in the Wilderness', title);
  const manna = o.say('');
  const choices = PSALMS.filter((p) => !wears(w.save, p.id) && p.id !== 'watch');
  const picks: PsalmId[] = [];
  for (let n = 0; n < 3 && choices.length; n++) picks.push(choices.splice((run.seed + run.i * 7 + n * 13) % choices.length, 1)[0].id);
  o.say('Take one Psalm for this run:', 'font-size:calc(14px*var(--fs-k,1));color:#f6dea0');
  const psalmBtns = picks.map((pid) => {
    const p = PSALMS.find((x) => x.id === pid)!;
    return o.button(`wild_psalm_${pid}`, `${p.name}: ${p.desc}`, () => {
      runWorn.add(pid);
      w.refreshStats();
      for (const b of psalmBtns) b.disabled = true;
      w.toast(`${p.name}, for this run`);
    });
  });
  o.say('Weave a Strand with manna (manna kept past the well is lost):', 'font-size:calc(14px*var(--fs-k,1));color:#f6dea0');
  const strandBtns = (Object.keys(STRANDS) as StrandKind[]).map((k) => o.button(`wild_strand_${k}`, '', () => {
    if (!run || run.manna < strandPrice()) return;
    run.manna -= strandPrice();
    addStrand(w, k);
    refresh();
  }));
  const refresh = () => {
    if (!run) return;
    manna.textContent = `Manna carried: ${run.manna}. Strands: ${(Object.keys(STRANDS) as StrandKind[]).map((k) => `${STRANDS[k].name} ${run!.strands[k]}`).join(', ')}.`;
    (Object.keys(STRANDS) as StrandKind[]).forEach((k, i) => { strandBtns[i].textContent = `${STRANDS[k].name} · ${strandPrice()} manna · ${STRANDS[k].line}`; strandBtns[i].disabled = run!.manna < strandPrice(); });
  };
  refresh();
  o.button('wild_go_on', 'Go on', o.close);
  document.body.appendChild(o.root);
  pushLayer({ el: o.root, onBack: o.close });
  (psalmBtns[0] ?? o.root.querySelector('[data-k=wild_go_on]') as HTMLElement | null)?.focus();
}

/** The run is over: by a fall, or at the Morning Gate. */
function endCard(w: World, won: boolean, extra: string) {
  if (!run) return;
  run.over = true;
  const o = overlay('wild_end');
  const cleared = run.found.size;
  const minutes = Math.max(1, Math.round(((w.save.playtime ?? 0) - run.t0) / 60));
  o.say(won ? 'The Morning Gate is passed' : 'The run ends', 'font-family:Cinzel,Georgia,serif;color:#f6dea0;font-size:calc(22px*var(--fs-k,1))');
  o.say(`${cleared} of 9 rooms cleared · ${run.kills} foes · about ${minutes} min${extra ? ` · ${extra}` : ''}`);
  o.say(won ? 'What the run earned is yours: the silver, the experience and the gear.' : 'The manna and the Strands are lost; the silver and experience earned stay.');
  o.button('wild_again', 'Again: a new run', () => { o.close(); startWilds(w); });
  o.button('wild_leave', 'Leave the Wilderness', () => { o.close(); leave(w); });
  document.body.appendChild(o.root);
  pushLayer({ el: o.root, onBack: () => { o.close(); leave(w); } });
  (o.root.querySelector('[data-k=wild_again]') as HTMLElement | null)?.focus();
}

/** Back to where the run began, whole. */
function leave(w: World) {
  const ret = run?.ret ?? { room: 'sanctuary', spawn: 'start' };
  clear();
  w.save.hp = -1;
  w.save.balm = w.save.balmMax;
  w.goTo(ROOMS[ret.room] ? ret.room : 'sanctuary', ret.spawn);
}

/** The hero fell in the run (World.update). */
export function wildDeath(w: World) {
  if (!run) return;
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
  const silver = 150 + 15 * w.save.level;
  w.save.silver += silver;
  w.save.flags.wild_wins = Number(w.save.flags.wild_wins ?? 0) + 1;
  w.collect(w.gearDrop(true));
  w.persist();
  w.time.delayedCall(1400, () => endCard(w, true, `${silver} silver`));
}
