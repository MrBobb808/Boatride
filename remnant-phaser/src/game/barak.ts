import { krank } from './heroKit';
import type { MoveInfo } from './moveInfo';
import { psalmEdge, psalmLanded } from './psalmBlows';
import { fx } from '../../../remnant/src/render/fx';
import { settings } from '../classic/shim/settings';
import type { Player } from './player';
import type { FoeLike, WorldApi } from './types';
import { perkCount } from './gearPerks';
export { barakFrame } from './barakArt';

/**
 * Barak's moveset on the journey: every move is a row of four frames on his C19/C21 sheets (`row`), struck at `impact`
 * seconds and over at `end`. `kind` says how it lands: a `jab` finds the nearest foe ahead and may leap on (`leaps`), a
 * `chain` is Chain Lightning leaping from foe to foe, an `area` strikes every foe within `range` (ahead only when
 * `forward`). The Tempest Beast (his form) strikes a third harder, reaches further and leaps once more.
 */
export type BarakMoveId = 'jab1' | 'jab2' | 'burst' | 'volt' | 'palm' | 'drop' | 'chain' | 'thunderhead' | 'flashjab';
export interface BarakMove extends MoveInfo {
  row: number; impact: number; end: number; lunge: number;
  /** For a chain, how many foes it strikes in all. */
  kind: 'jab' | 'chain' | 'area'; range: number; power: number; leaps: number; poise: number;
  forward?: boolean; launch?: number; style: string;
}
export const BARAK_MOVES: Record<BarakMoveId, BarakMove> = {
  // The Spark String: jab, jab, then the Arc Burst that throws back all in front of him.
  jab1: { row: 0, impact: 0.045, end: 0.2, lunge: 70, kind: 'jab', range: 44, power: 0.85, leaps: 0, poise: 9, style: 'spark-jab',
    name: 'Spark Jab', how: '{attack}', says: 'A quick jab of lightning at the nearest foe ahead.' },
  jab2: { row: 0, impact: 0.05, end: 0.22, lunge: 100, kind: 'jab', range: 48, power: 0.95, leaps: 0, poise: 12, style: 'spark-jab-2',
    name: 'Second Jab', how: '{attack} {attack}', says: 'The Spark String goes on: a longer, harder jab.' },
  burst: { row: 1, impact: 0.1, end: 0.36, lunge: 50, kind: 'area', range: 64, power: 1.35, leaps: 0, poise: 34, forward: true, style: 'arc-burst',
    name: 'Arc Burst', how: '{attack} {attack} {attack}', says: "The Spark String's third blow throws back everything in front of him. Strike again and he runs the lightning through three foes: the Chain Rush." },
  // Up + Strike: the Rising Volt, a crackling uppercut that throws a foe into the air (and Barak a little after it).
  volt: { row: 7, impact: 0.09, end: 0.34, lunge: 30, kind: 'area', range: 50, power: 1.1, leaps: 0, poise: 30, forward: true, launch: 440, style: 'rising-volt',
    name: 'Rising Volt', how: '{up} + {attack}', says: 'A crackling uppercut that throws a foe into the air. Strike again to go up after it: the Sky Pursuit.' },
  // In the air: the Static Palm, which holds him aloft a moment; Down + Strike or Heavy: the Thunder Drop.
  palm: { row: 0, impact: 0.05, end: 0.24, lunge: 40, kind: 'jab', range: 52, power: 0.9, leaps: 0, poise: 10, style: 'static-palm',
    name: 'Static Palm', how: '{attack} in the air', says: 'Holds him aloft a moment. Three to a jump.' },
  drop: { row: 3, impact: 0, end: 0.24, lunge: 0, kind: 'area', range: 74, power: 1.5, leaps: 0, poise: 44, launch: 260, style: 'thunder-drop',
    name: 'Thunder Drop', how: '{down} + {attack} in the air', says: 'Straight down, and the ground rings with thunder where he lands.' },
  // Heavy: Chain Lightning; held, it gathers into the Thunderhead, which leaps twice as far and five times.
  chain: { row: 1, impact: 0.13, end: 0.52, lunge: 0, kind: 'chain', range: 104, power: 1.35, leaps: 3, poise: 17, style: 'chain-lightning',
    name: 'Chain Lightning', how: '{heavy}', says: 'Lightning that leaps from foe to foe, a little weaker each time.' },
  thunderhead: { row: 1, impact: 0.02, end: 0.5, lunge: 0, kind: 'chain', range: 150, power: 1.9, leaps: 5, poise: 30, style: 'thunderhead',
    name: 'Thunderhead', how: 'hold {heavy}, then let go', says: 'Chain Lightning gathered: twice as far, and five foes.' },
  // Strike out of the dash: the Flash Jab, a lightning-hand lunge through the foe ahead.
  flashjab: { row: 4, impact: 0.05, end: 0.26, lunge: 300, kind: 'jab', range: 58, power: 1.15, leaps: 0, poise: 16, style: 'flash-jab',
    name: 'Flash Jab', how: '{dodge}, then {attack}', says: 'A lunge through the foe ahead, out of the dash.' },
};
/** The foes the last strike touched, in order (the Rising Volt's foe for the Sky Pursuit). Reused, never kept. */
export const struck: FoeLike[] = [];
/** Heavy held this long gathers the Thunderhead. */
export const THUNDERHEAD_T = 0.45;

const BEAST = { power: 1.3, range: 1.15 };

/** Strike with one of Barak's moves; returns how many foes it touched. */
export function barakStrike(w: WorldApi, p: Player, id: BarakMoveId, beast: boolean) {
  const m = BARAK_MOVES[id], k = beast ? BEAST : { power: 1, range: 1 }, r = (n: string) => krank(w.save, 'barak', n);
  const wide = (id === 'burst' || id === 'drop') && r('b_burst') ? 1.25 : 1;
  const range = m.range * k.range * wide, power = p.power() * m.power * k.power;
  w.strikeLamps({ x: p.face > 0 ? p.x : p.x - range, y: p.feet - 40, w: range, h: 32 });
  if (m.kind === 'area') return zapArea(w, p, m, range, power);
  // `leaps` is how many foes in all: a jab finds one (two in the Beast, whose claws arc on); the chains one more.
  // A Forked piece (game/gearPerks.ts) adds a leap to Chain Lightning, two at most.
  const forked = m.kind === 'chain' ? Math.min(2, perkCount(w.save, 'barak', 'forked')) : 0;
  const leaps = (m.kind === 'jab' ? 1 : m.leaps + r('b_leap') + forked) + (beast ? 1 : 0);
  w.playEffect(m.kind === 'chain' ? 'thunder' : 'swing', { vol: m.kind === 'chain' ? (id === 'thunderhead' ? 0.6 : 0.45) : 0.65 });
  return discharge(w, p, { range, power, leaps, poise: m.poise, hop: (id === 'thunderhead' ? 120 : 84) * (m.kind === 'chain' && r('b_leap') ? 1.2 : 1), keep: r('b_fork') ? 0.8 : 0.65, chain: m.kind === 'chain' });
}

/** The first foe ahead within `range`, then on to the nearest unstruck within `hop`, each leap `keep` (two thirds) as
 * strong. A `chain` (Chain Lightning, the Thunderhead) that struck two or more may return to its first (legends.ts). */
export function discharge(w: WorldApi, p: Player, o: { range: number; power: number; leaps: number; poise: number; hop?: number; keep?: number; chain?: boolean }) {
  struck.length = 0;
  const targets = w.foes().slice();
  const hit = new Set<FoeLike>();
  let x = p.x, y = p.feet - 25, power = o.power;
  // Chain Lightning goes one foe further when it has struck a Wet one (reactions.ts), once a cast.
  let further = 0;
  for (let n = 0; n < o.leaps + further; n++) {
    let next: FoeLike | undefined, distance = n ? o.hop ?? 84 : o.range;
    for (const f of targets) {
      const phase = f as FoeLike & { fighting?: boolean; ward?: boolean };
      if (!f.alive || f.removed || phase.ward || phase.fighting === false || hit.has(f)) continue;
      const box = f.box;
      const bx = Math.max(box.left, Math.min(x, box.right));
      const by = Math.max(box.top, Math.min(y, box.bottom));
      if (!n && (bx - x) * p.face < -6) continue;
      const d = Math.hypot(bx - x, by - y);
      if (d <= distance && p.lineOfSight(bx, by, x, y)) { next = f; distance = d; }
    }
    if (!next) break;
    const bx = next.box.centerX, by = next.box.centerY;
    // The Psalms ride each leap: the Hunt's mark, the Refiner's readied crits, the Broken Idol on the big chains.
    const e = psalmEdge(w.save, p, next, o.leaps > 2, false, w.d.critDmg), crit = e.crit, spent = e.spent;
    const damage = Math.max(1, Math.round(power * e.mult)), dir = Math.sign(bx - x) || p.face;
    if (o.chain && !further && w.reactions?.wetFoe(next)) further = 1;
    const before = next.hp;
    if (!next.hit(damage, dir, 0.35, crit, { poise: o.poise * e.poise, tag: 'bolt', cracks: o.leaps > 2 })) {
      // A warded foe turns it aside: the arc still reaches it, and dies there.
      if (next.mark === 'warded') p.zaps.zap(x, y, bx, by, { width: 1.4, life: 0.2, forks: 0 });
      break;
    }
    // The arc leaps from where the last one struck: from his hand, then foe to foe.
    p.zaps.zap(x, y, bx, by, { width: n ? 1.6 : 2.2, life: 0.24 + n * 0.03, forks: 1 });
    w.spark(bx, by, 0x88dfff, settings.reduceFlashes ? 3 : 8);
    w.flashLight?.(bx, by, 70, '#8fdcff', 0.18);
    hit.add(next); struck.push(next);
    const dealt = before !== undefined && next.hp !== undefined ? Math.max(0, before - next.hp) : damage;
    if (n >= o.leaps) { w.reactions!.tally.leaps++; w.reactions!.tally.dealt += dealt; }
    w.heroHit(next, dealt, o.leaps > 2, crit);
    psalmLanded(w.save, p, next, crit, spent, damage, dir, false);
    w.legends?.onHit(next, { heavy: o.leaps > 2, crit, ender: false });
    x = bx; y = by; power *= o.keep ?? 0.65;
  }
  // The Risen Storm: the sky answers on the foe he struck (formArts.ts).
  if (p.risen && struck.length) p.arts.skyBolt(struck[0]);
  if (o.chain && struck.length > 1) w.legends?.onChain(struck[0], struck[struck.length - 1]);
  return hit.size;
}

/** Every foe within `range` of him (ahead only, for a forward move), struck once; a launch throws them upward. */
function zapArea(w: WorldApi, p: Player, m: BarakMove, range: number, power: number) {
  struck.length = 0;
  const x = p.x, y = p.feet - 25;
  w.playEffect(m.launch && m.forward ? 'swingHeavy' : 'thunder', { vol: 0.5 });
  w.spark(x + (m.forward ? p.face * range * 0.5 : 0), y, 0x81deff, settings.reduceFlashes ? 3 : 10);
  if (!m.forward) fx.ring(x, p.feet - 6, 6, range, '#96ddff', 0.3, settings.reduceFlashes ? 1 : 3);
  let n = 0;
  for (const f of w.foes().slice()) {
    if (!f.alive || f.removed) continue;
    const b = f.box, bx = Math.max(b.left, Math.min(x, b.right)), by = Math.max(b.top, Math.min(y, b.bottom));
    if (Math.hypot(bx - x, by - y) > range || !p.lineOfSight(bx, by, x, y)) continue;
    if (m.forward && ((bx - x) * p.face < -6 || Math.abs(by - y) > 34)) continue;
    // The Psalms ride it: the Thunder Drop and the Arc Burst are heavy blows (the Broken Idol), and the Arc Burst, the
    // Spark String's third blow, strikes twice under the Swarm.
    const e = psalmEdge(w.save, p, f, true, false, w.d.critDmg), crit = e.crit, spent = e.spent;
    const dir = Math.sign(b.centerX - x) || p.face, damage = Math.max(1, Math.round(power * e.mult)), before = f.hp;
    const lift = m.launch ? { ky: -m.launch, launch: true } : {};
    if (!f.hit(damage, dir, 1.2, crit, { poise: m.poise * e.poise, cracks: true, ...lift })) continue;
    n++; struck.push(f);
    p.zaps.zap(x, y, b.centerX, b.centerY, { width: 2, life: 0.2, color: 0xa8e6ff });
    w.heroHit(f, before !== undefined && f.hp !== undefined ? Math.max(0, before - f.hp) : damage, true, crit);
    psalmLanded(w.save, p, f, crit, spent, damage, dir, m.style === 'arc-burst');
    w.legends?.onHit(f, { heavy: true, crit, ender: m.style === 'arc-burst' });
  }
  if (p.risen && n) p.arts.skyBolt(struck[0]);
  return n;
}

export type StormMove = import('./abilities').StormSkill | 'skybreaker';
type Impact = StormMove | 'dash' | 'guard';
const STORM = {
  piercing_current: { range: 42, power: 2.8, forward: true },
  forked_spear: { range: 230, power: 2.1, forward: true },
  thunderclap: { range: 92, power: 1.9, forward: false },
  skybreaker: { range: 240, power: 2.5, forward: false },
  dash: { range: 29, power: 0.55, forward: false },
  guard: { range: 65, power: 1.4, forward: false },
} as const;

/** Each storm move is its own to the style meter (the guard's counter already counts as the parry). */
const STORM_STYLE: Record<Impact, string | null> = { piercing_current: 'piercing-current', forked_spear: 'forked-spear', thunderclap: 'thunderclap', skybreaker: 'skybreaker', dash: 'flash-step', guard: null };

/** A rush may overlap a foe for several frames. Each pulse owns its hit set. */
export function stormHit(w: WorldApi, p: Player, move: Impact, hit: Set<FoeLike>) {
  const spec = STORM[move], x = p.x, y = p.y;
  const sustained = move === 'dash' || move === 'piercing_current';
  if (!sustained) {
    w.playEffect('thunder', { vol: move === 'skybreaker' ? 0.7 : 0.45 });
    w.spark(x, y, 0x81deff, settings.reduceFlashes ? 3 : 10);
    if (move === 'thunderclap' || move === 'guard') fx.ring(x, y, 6, spec.range, '#96ddff', 0.25, settings.reduceFlashes ? 1 : 3);
    if (move === 'forked_spear' && !settings.reduceFlashes) {
      let reach = 0;
      while (reach + 6 <= spec.range && p.lineOfSight(x + p.face * (reach + 6), y)) reach += 6;
      p.zaps.zap(x, y, x + p.face * reach, y, { width: 3, life: 0.3, color: 0x99dcff, forks: 3 });
    }
  }
  let landed = 0;
  for (const f of w.foes().slice()) {
    if (!f.alive || f.removed || hit.has(f)) continue;
    const b = f.box, bx = Math.max(b.left, Math.min(x, b.right)), by = Math.max(b.top, Math.min(y, b.bottom));
    if (Math.hypot(bx-x, by-y) > spec.range || !p.lineOfSight(bx, by)) continue;
    if (spec.forward && ((bx-x)*p.face < -3 || Math.abs(by-y) > 25)) continue;
    const dir = Math.sign(b.centerX-x) || p.face, damage = Math.max(1, Math.round(p.power()*spec.power));
    const before = f.hp;
    if (!f.hit(damage, dir, move === 'thunderclap' ? 2 : 0.6, false, { guardBreak: move === 'thunderclap', poise: sustained ? 14 : 38, cracks: !sustained, tag: move === 'forked_spear' || move === 'skybreaker' ? 'bolt' : undefined })) continue;
    hit.add(f);
    p.zaps.zap(move === 'skybreaker' ? b.centerX : x, move === 'skybreaker' ? by - 110 : y, b.centerX, b.centerY, { width: move === 'skybreaker' ? 4 : 2, life: 0.26, forks: move === 'skybreaker' ? 2 : 1 });
    w.heroHit(f, before !== undefined && f.hp !== undefined ? Math.max(0, before-f.hp) : damage, !sustained);
    landed++;
  }
  const style = STORM_STYLE[move];
  if (landed && style) p.noteStyle(style);
}
