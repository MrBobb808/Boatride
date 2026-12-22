// Marks: visible traits on elites, each asking for a different answer.
//
// - Warded: turns aside shots and casts from range. Close in; blows from close by land as usual.
// - Stone-skinned: shrugs off most of a quick blow until a heavy one, or the last of a chain, cracks it a while.
// - Kindled: each of its swings leaves a line of fire along the ground. Jump it, or roll through.
// - Rallying: foes near it fight quicker (the Standard-Bearer's rally). Fell it, and they waver.
//
// A Mark goes only on an elite that is no boss and leaves no Echo (a purifiable elite is a story foe with a name of
// its own). The Mark is a pip over the foe, a shape of its own, and is named once by a short line when first met.
// `rollMark` draws exactly one number from the function it is given, so a seeded run stays the same for everyone.
//
// The base Enemy (game/enemies.ts) carries the state and calls the hooks at the foot of this file. Nothing marks a
// foe by itself: a host or a mode does (`marksHost.extreme` lets Extreme Survival; the Phaser build sets it).

import { Enemy } from './enemies';
import { Entity, type HitInfo } from './entity';
import { TILE, T, type EnemyKind } from './tiles';
import { G } from './ctx';
import { makeCanvas, glow, type Ctx } from '../render/draw';
import { fx, PK } from '../render/fx';
import { lighting } from '../render/lighting';
import { sfx } from '../audio/audio';
import { settings } from '../core/settings';
import { rand, sign, type Rect } from '../core/math';

export type MarkId = 'warded' | 'stone' | 'kindled' | 'rallying';
export interface MarkDef { name: string; line: string; color: string; pip: string[]; broken?: string[] }

/** The pips, one world pixel a character: `#` the body, `o` its light, `x` its shade. Each is a silhouette of its own. */
export const MARKS: Record<MarkId, MarkDef> = {
  warded: {
    name: 'Warded', line: 'Warded: shots and casts from afar are turned aside. Close in and strike.', color: '#a9d8ff',
    // A shield bearing a cross.
    pip: [
      '###########', '#oooo#oooo#', '#oooo#oooo#', '#oooo#oooo#', '###########', '#oooo#oooo#',
      '#oooo#oooo#', '.#ooo#ooo#.', '..#oo#oo#..', '...##.##...', '....###....',
    ],
  },
  stone: {
    name: 'Stone-skinned', line: 'Stone-skinned: quick blows barely bite. A heavy blow, or the last of a chain, cracks it.', color: '#cfc6b2',
    // A hewn block, and the same block split.
    pip: [
      '..#######..', '.#ooooooo#.', '#ooooooo###', '#oooooo####', '#ooooo#####', '###########',
      '#########x#', '########xx#', '#######xxx#', '.#####xxx#.', '..#######..',
    ],
    broken: [
      '..###..##..', '.#oo#..oo#.', '#oo#..#oo##', '#ooo#..####', '#ooo##..###', '####..#####',
      '###..####x#', '####..##xx#', '#####..xxx#', '.###..xxx#.', '..##..###..',
    ],
  },
  kindled: {
    name: 'Kindled', line: 'Kindled: its swings leave a line of fire on the ground. Jump it, or roll through.', color: '#ff9a3c',
    // A tongue of flame.
    pip: [
      '....#......', '....##.....', '....###....', '...####..#.', '.#.#####.#.', '.########..',
      '.####o####.', '.###ooo###.', '.##oooo##..', '..##oo##...', '...####....',
    ],
  },
  rallying: {
    name: 'Rallying', line: 'Rallying: foes near it fight quicker. Fell it first, and they waver.', color: '#ff6a78',
    // A pennon on its staff.
    pip: [
      '##.........', '#####......', '##oo####...', '##ooooo####', '##oooo###..', '##o###.....',
      '###........', '##.........', '##.........', '##.........', '##.........',
    ],
  },
};
export const MARK_IDS = Object.keys(MARKS) as MarkId[];

/** What a host lets the shared modes do (off here, so the original edition plays as it always has). */
export const marksHost = { extreme: false };

/** A warded foe turns a shot or a cast aside when its striker stands further than this from the foe's body. */
export const WARD_GAP = 72;
/** A quick blow against whole stone: the share of its damage and of its stagger that bites, and how long a crack lasts. */
export const STONE = { dmg: 0.25, poise: 0.35, crack: 5 };
/** The line of fire: seconds it smoulders before it burns, seconds it burns, seconds between lines. A hero's plain jump
 * covers 79 px, 70 of them above the flames: its 55 px, burning to within `edge` of each end and `high` up, leave about
 * a fifth of a second to jump in. */
export const LINE = { tell: 0.6, burn: 1.5, rest: 2.6, segs: 5, seg: 11, edge: 5, high: 9, dmg: 0.55 };
const RALLY = 1.25;
/** A Mark's rally never drives a foe past this (Extreme's own tempo stops at 1.75; animations must stay readable). */
const RALLY_MAX = 1.9;

export interface MarkState {
  id: MarkId;
  /** Stone: cracked until this moment (G.time). */
  crackedUntil: number;
  cracked: boolean;
  /** When it last turned a blow aside, and from which side (the glint). */
  glintAt: number;
  glintDir: number;
  wordAt: number;
  /** Kindled: the swing cooldown a moment ago (it leaps up as a swing ends), and when the next line may come. */
  cd: number;
  lineAt: number;
  rally: Rally | null;
  met: boolean;
  metT: number;
}

const FLIERS: readonly EnemyKind[] = ['wisp', 'drone', 'gale', 'vessel'];
/** These wear armour that already asks for heavy blows. */
const ARMOURED: readonly EnemyKind[] = ['brute', 'bulwark', 'golem'];
/** The Marks that suit a kind: a flier leaves no fire on the ground and cannot always be reached by hand, an armoured
 * foe is stone enough, an eel keeps to the water, and a Standard-Bearer rallies already. */
export function marksFor(kind: EnemyKind): MarkId[] {
  if (kind === 'eel') return ['stone'];
  if (FLIERS.includes(kind)) return ['stone', 'rallying'];
  if (ARMOURED.includes(kind)) return ['warded', 'kindled', 'rallying'];
  if (kind === 'standard') return ['warded', 'stone', 'kindled'];
  return MARK_IDS;
}

/** One Mark, by one draw of `random` (0..1); with a kind, among those that suit it. */
export function rollMark(random: () => number, kind?: EnemyKind): MarkId {
  const of = kind ? marksFor(kind) : MARK_IDS;
  return of[Math.min(of.length - 1, Math.floor(random() * of.length))];
}

/** Put a Mark on a foe. Refused (false) for a boss, a foe that leaves an Echo or carries a story name, and the dying.
 * `own`: the elite's name is the mode's, not the story's (the Wilderness's Dens). */
export function markFoe(e: Enemy, id: MarkId, own = false): boolean {
  if (!canMark(e, own) || !MARKS[id]) return false;
  e.mark = { id, crackedUntil: 0, cracked: false, glintAt: -9, glintDir: 1, wordAt: -9, cd: 99, lineAt: 0, rally: id === 'rallying' ? new Rally(e, false) : null, met: false, metT: 0 };
  return true;
}
export const canMark = (e: Enemy, own = false) => e instanceof Enemy && !e.isBoss && !e.purifiable && (own || !e.elite) && !e.dying && !e.remove && !e.mark;

/** An ordinary foe made an elite as the constructor makes one (twice the health, blows 15% harder, a firmer stance)
 * and marked. It leaves no Echo, and pays twice an ordinary foe's experience and silver. For the modes that make
 * elites of their own; Extreme Survival, which has its own numbers, only marks. */
export function markElite(e: Enemy, id: MarkId): boolean {
  if (!markFoe(e, id)) return false;
  e.maxHp = e.hp = Math.round(e.maxHp * 2);
  e.dmg *= 1.15;
  e.maxPoise = e.poise = e.maxPoise * 1.6;
  e.stats = { ...e.stats, xp: e.stats.xp * 2, silver: [e.stats.silver[0] * 2, e.stats.silver[1] * 2] };
  e.name = 'Elite ' + e.name;
  return true;
}

/** Marked elites among a room's own foes: one in four, at least one and at most three. Returns how many. */
export function markRoom(ents: readonly Entity[], random: () => number): number {
  const of = ents.filter((e): e is Enemy => e instanceof Enemy && canMark(e));
  let n = Math.min(3, Math.max(of.length ? 1 : 0, Math.floor(of.length / 4)));
  const marked = n;
  for (; n > 0; n--) {
    const e = of.splice(Math.min(of.length - 1, Math.floor(random() * of.length)), 1)[0];
    markElite(e, rollMark(random, e.kind));
  }
  return marked;
}

// ---------------------------------------------------------------- the rally (the Standard-Bearer's, and the Mark's)

/** While `own` stands, the foes about it fight a quarter faster; when it falls they slow again and waver. */
export class Rally {
  private readonly held = new Map<Enemy, number>();
  private t = 0;
  /** `stack`: rally a foe another already rallies (the Standard-Bearer always has). */
  constructor(private readonly own: Enemy, private readonly stack: boolean) {}

  has(e: Enemy) { return this.held.has(e); }

  step(dt: number) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.4;
    const o = this.own;
    for (const e of G.world.ents) {
      if (!(e instanceof Enemy) || e === o || e.dying || e.remove || e.isBoss) continue;
      const near = Math.abs(e.x - o.x) < 340 && Math.abs(e.y - o.y) < 160, k = this.held.get(e);
      if (near && k === undefined && (this.stack || !e.rallied)) {
        const by = this.stack ? RALLY : Math.max(1, Math.min(RALLY, RALLY_MAX / e.tempo));
        this.held.set(e, by); e.tempo *= by; e.rallied++;
      } else if (!near && k !== undefined) { this.held.delete(e); e.tempo /= k; e.rallied--; }
    }
    for (const e of this.held.keys()) if (e.dying || e.remove) this.held.delete(e);
  }

  /** It falls: returns how many foes it had rallied. */
  fall() {
    let n = 0;
    for (const [e, k] of this.held) {
      n++;
      if (e.dying || e.remove) continue;
      e.tempo /= k; e.rallied--;
      e.poise = Math.max(0, e.poise - 35);
      fx.hitSparks(e.x, e.y - 24, 1, '#ff8a6a', 6, 0.8);
    }
    this.held.clear();
    return n;
  }

  /** The Standard's faint red light over each foe it rallies; the Mark adds a small chevron, so it reads as a shape. */
  draw(ctx: Ctx, chevron: boolean) {
    if (!this.held.size) return;
    ctx.globalCompositeOperation = 'lighter';
    const a = 0.35 + Math.sin(G.time * 6) * 0.1;
    for (const e of this.held.keys()) glow(ctx, e.x, e.y - 52, 9, '#ff3a3a', a);
    ctx.globalCompositeOperation = 'source-over';
    if (!chevron) return;
    for (const e of this.held.keys()) {
      if (e.dying || e.mark) continue;
      const x = Math.round(e.x), y = Math.round(e.y - e.body.h - 17 + Math.sin(G.time * 8) * 1.2);
      ctx.fillStyle = '#0a070c';
      ctx.beginPath(); ctx.moveTo(x - 6, y + 4); ctx.lineTo(x, y - 4); ctx.lineTo(x + 6, y + 4); ctx.lineTo(x, y + 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff6a78';
      ctx.beginPath(); ctx.moveTo(x - 4, y + 2); ctx.lineTo(x, y - 2.4); ctx.lineTo(x + 4, y + 2); ctx.lineTo(x, y - 0.4); ctx.closePath(); ctx.fill();
    }
  }
}

// ---------------------------------------------------------------- the Kindled's line of fire

/** A line of fire along the floor: it smoulders, burns and dies. It strikes only the hero's side, once each, and only
 * at ankle height: a jump passes over it, and a roll's untouchable frames pass through. */
class FireLine extends Entity {
  private t = 0;
  live = false;
  private seen = -9;
  private n = 0;
  private readonly xs = new Float32Array(LINE.segs);
  private readonly ys = new Float32Array(LINE.segs);
  private readonly struck = new Set<number>();
  private readonly box: Rect = { x: 0, y: 0, w: 0, h: LINE.high };
  private readonly hit: HitInfo = { dmg: 0, poise: 8, kx: 0, ky: -90, dir: 0, kind: 'proj', parryable: false, unblockable: true, src: null };

  constructor() { super(0, 0, 8, 8); this.team = 'enemy'; this.layer = 4; this.collide = false; }

  /** Free to use again: burnt out and out of the room's list, or left behind in another room. */
  get free() { return this.live ? Math.abs(G.time - this.seen) > 0.5 : G.time !== this.seen; }

  /** Lay it from the foe's feet along the floor, up and down single steps, until a wall, a gap or its length ends it. */
  lay(e: Enemy, dir: number) {
    const W = G.world;
    let y = e.y;
    this.n = 0;
    for (let i = 0; i < LINE.segs; i++) {
      const x = e.x + dir * (e.body.w / 2 + 6 + i * LINE.seg);
      if (x < 4 || x > W.grid.w * TILE - 4) break;
      if (holds(x, y - 6)) y -= TILE;
      if (holds(x, y - 6)) break;
      if (!floorAt(x, y)) { if (!floorAt(x, y + TILE)) break; y += TILE; }
      this.xs[i] = x; this.ys[i] = y; this.n++;
    }
    if (!this.n) return false;
    this.t = 0; this.live = true; this.remove = false; this.seen = G.time;
    this.struck.clear();
    this.hit.dmg = e.dmg * LINE.dmg; this.hit.dir = dir; this.hit.kx = dir * 60; this.hit.src = e;
    this.x = this.xs[this.n >> 1]; this.y = this.ys[this.n >> 1];
    W.add(this);
    return true;
  }

  update(dt: number) {
    const before = this.t;
    this.t += dt; this.seen = G.time;
    if (this.t >= LINE.tell + LINE.burn) { this.live = false; this.remove = true; return; }
    if (this.t < LINE.tell) return;
    if (before < LINE.tell) {
      sfx('flame', { pan: G.world.pan(this.x), vol: 0.5, pitch: 1.1 });
      for (let i = 0; i < this.n; i += 2) fx.embers(this.xs[i], this.ys[i] - 4, 2, '#ffb35c', 4);
    }
    // The last moments are only smoke.
    if (this.t > LINE.tell + LINE.burn - 0.25) return;
    for (let i = 0; i < this.n;) {
      let j = i;
      while (j + 1 < this.n && this.ys[j + 1] === this.ys[i]) j++;
      const a = this.xs[i], b = this.xs[j], bx = this.box;
      bx.x = Math.min(a, b) - LINE.seg / 2 + LINE.edge; bx.w = Math.abs(b - a) + LINE.seg - LINE.edge * 2; bx.y = this.ys[i] - LINE.high;
      G.world.hitPlayerSide(bx, this.hit, this.struck);
      i = j + 1;
    }
  }

  draw(ctx: Ctx) {
    const u = this.t / LINE.tell, still = settings.reduceFlashes;
    if (u < 1) {
      // Smouldering: small teeth rise out of the floor along its whole length.
      ctx.fillStyle = '#5a1408';
      for (let i = 0; i < this.n; i++) ctx.fillRect(Math.round(this.xs[i]) - 6, this.ys[i] - 1, 12, 2);
      ctx.fillStyle = '#ff7a2a';
      const h = 1 + u * 4;
      for (let i = 0; i < this.n; i++) {
        const x = Math.round(this.xs[i]), y = this.ys[i];
        ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x, y - h); ctx.lineTo(x + 3, y); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.n; i += 2) glow(ctx, this.xs[i] + LINE.seg / 2, this.ys[i] - 3, 16, '#ff5a1a', 0.35 * u);
      ctx.globalCompositeOperation = 'source-over';
      return;
    }
    const k = Math.min(1, (this.t - LINE.tell) * 8, (LINE.tell + LINE.burn - this.t) * 4), rate = still ? 5 : 15;
    for (let pass = 0; pass < 3; pass++) {
      ctx.fillStyle = pass === 0 ? '#c8380e' : pass === 1 ? '#ff8a2a' : '#ffe08a';
      const top = pass === 0 ? 15 : pass === 1 ? 10 : 5, w = pass === 0 ? 4 : pass === 1 ? 3 : 1.6;
      ctx.beginPath();
      for (let i = 0; i < this.n; i++) {
        const x = Math.round(this.xs[i]), y = this.ys[i];
        for (let f = -1; f <= 1; f++) {
          // Tongues that lean and lick, each on its own beat.
          const a = G.time * rate + i * 1.9 + f * 2.3, h = (top - Math.abs(f) * 2 + Math.sin(a) * 3) * k, at = x + f * 4;
          if (h < 1) continue;
          ctx.moveTo(at - w, y); ctx.quadraticCurveTo(at - w, y - h * 0.5, at + Math.sin(a * 0.7) * 2.2, y - h); ctx.quadraticCurveTo(at + w, y - h * 0.5, at + w, y);
        }
      }
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.n; i += 2) glow(ctx, this.xs[i] + LINE.seg / 2, this.ys[i] - 5, 20, '#ff7a2a', 0.3 * k);
    ctx.globalCompositeOperation = 'source-over';
  }

  lights() { if (this.t > LINE.tell) lighting.add(this.x, this.y - 8, 90, '#ff8a3a', 0.7, 0.2); }
}
const holds = (x: number, y: number) => G.world.solidAt(x, y);
const floorAt = (x: number, y: number) => {
  const t = G.world.grid.get(Math.floor(x / TILE), Math.floor((y + 4) / TILE));
  return G.world.solid(t) || t === T.OneWay;
};
/** Every line there is: a foe that finds none free leaves none. */
export const fireLines: FireLine[] = [];
const POOL = 5;

// ---------------------------------------------------------------- the hooks the base Enemy calls

/** The mark's own clock, once a step while the foe lives. */
export function tickMark(e: Enemy, dt: number) {
  const m = e.mark!;
  if (!m.met && (m.metT -= dt) <= 0) { m.metT = 0.25; meet(e, m); }
  switch (m.id) {
    case 'stone':
      // Staggered, it is open whatever staggered it (a parry too).
      if (e.staggered > 0) { m.cracked = true; m.crackedUntil = Math.max(m.crackedUntil, G.time + 1); }
      else if (m.cracked && G.time >= m.crackedUntil) {
        m.cracked = false;
        sfx('stoneCrack', { pan: G.world.pan(e.x), vol: 0.35, pitch: 0.7 });
        fx.dust(e.x, e.y - e.body.h * 0.5, 6, 0.6, '#cfc6b2');
      }
      break;
    case 'kindled': {
      if (Math.random() < dt * 7) fx.spawn(PK.Ember, e.x + rand(-9, 9), e.y - rand(2, e.body.h), 0, -40, 0.6, 1.4, 0.2, '#ff9a3c', -20, 1);
      // Its cooldown leaps up as a swing ends (waiting for a token lifts it only a little): so the lines keep to the
      // attack tokens, one swing, one line at most.
      const swung = e.attackCd > m.cd + 0.45;
      m.cd = e.attackCd;
      if (!swung || !e.aggro || !e.body.onGround || G.time < m.lineAt) break;
      let l = fireLines.find((o) => o.free);
      if (!l && fireLines.length < POOL) fireLines.push((l = new FireLine()));
      const dir = (e.target ? sign(e.target.x - e.x) : 0) || e.face;
      if (l?.lay(e, dir)) { m.lineAt = G.time + LINE.rest; sfx('acid', { pan: G.world.pan(e.x), vol: 0.3, pitch: 1.4 }); }
      break;
    }
    case 'rallying': m.rally!.step(dt); break;
  }
}

/** Is this blow a shot or a cast from range? A blade in the hand never is, however long (Elior's hook reaches out,
 * but it brings them together), and nor is fire that comes up out of the ground under the foe (Uri's Geyser and
 * Pillar: `under`). Everything else counts by where its striker stands: the hero, or the Echo who struck; further
 * than WARD_GAP from the foe's body is from range. So an arrow at arm's length, a fireball in its face, Barak's jabs
 * and the first leap of his chain all land; the same arrow, or the chain's later leaps, from across the room do not.
 * Barak's lightning is thrown, though it is struck as a blow: its hits say `bolt`. An Echo's own shot is from range. */
export function fromRange(e: Enemy, h: HitInfo): boolean {
  if (h.tag === 'under' || (h.kind === 'melee' && h.tag !== 'bolt')) return false;
  const W = G.world;
  let by: Entity = W.player;
  if (h.kind === 'echo') {
    const src = h.src as Entity | null | undefined;
    if (!src || !(W.echoes as Entity[]).includes(src)) return true;
    by = src;
  }
  const b = e.body, dx = Math.max(0, Math.abs(by.x - b.x) - b.w / 2), y = by.y - 24;
  return Math.hypot(dx, Math.max(0, y - b.y, b.y - b.h - y)) > WARD_GAP;
}

/** Stone skin still whole: a quick blow is shrugged off, and nothing that rides on one takes hold (the Phaser build's
 * reactions ask after the blow has landed: a heavy one has cracked it by then). */
export const stoneWhole = (e: Enemy) => e.mark?.id === 'stone' && e.staggered <= 0 && G.time >= e.mark.crackedUntil;

/** What a marked foe takes of a blow: the blow itself, a lesser one, or nothing (null: turned aside). */
export function markHit(e: Enemy, h: HitInfo): HitInfo | null {
  const m = e.mark!;
  if (h.kind === 'hazard') return h;
  if (m.id === 'warded' && fromRange(e, h)) {
    e.aggro = true;
    h.turned = true;
    // Burning ground ticks away unmarked.
    if (h.tag !== 'ember' && G.time - m.glintAt > 0.1) {
      const dir = sign(h.dir) || 1;
      m.glintAt = G.time; m.glintDir = -dir;
      fx.hitSparks(e.x - dir * (e.body.w / 2 + 5), h.py ?? e.cy, -dir, '#d8efff', 7, 0.9);
      if (G.time - m.wordAt > 0.6) { m.wordAt = G.time; fx.number(e.x, e.y - e.body.h - 30, 'TURNED', false, '#cfe8ff'); }
      sfx('block', { pan: G.world.pan(e.x), vol: 0.5, pitch: 1.5 });
    }
    return null;
  }
  if (stoneWhole(e)) {
    // A heavy blow, one that breaks a guard, or whatever its hero counts as heavy or a chain's last (`cracks`).
    if (h.heavy || h.guardBreak || h.cracks) {
      m.cracked = true; m.crackedUntil = G.time + STONE.crack;
      fx.shards(e.x, e.cy, 12, '#a89f8c', 1.1);
      fx.dust(e.x, e.cy, 6, 1, '#cfc6b2');
      fx.number(e.x, e.y - e.body.h - 30, 'CRACKED', false, '#f0e6cc');
      sfx('stoneCrack', { pan: G.world.pan(e.x), vol: 0.8 });
      return h;
    }
    sfx('block', { pan: G.world.pan(e.x), vol: 0.35, pitch: 0.7 });
    return { ...h, dmg: h.dmg * STONE.dmg, poise: h.poise * STONE.poise, noKnock: true, shrug: true };
  }
  return h;
}

/** It falls. */
export function markFalls(e: Enemy) {
  const n = e.mark?.rally?.fall();
  if (!n) return;
  fx.number(e.x, e.y - e.body.h - 30, 'THEY WAVER', false, '#ffd0c8');
  sfx('shieldBreak', { pan: G.world.pan(e.x), vol: 0.5 });
}

/** The first time a Mark is met, one line names it and its answer (kept with the coaching cards in SaveData.coached,
 * so Settings → Replay tutorials arms it again, and Coaching tips off keeps it quiet). */
function meet(e: Enemy, m: MarkState) {
  const W = G.world, p = W.player, s = G.save, key = 'mark_' + m.id;
  if (!s || s.coached?.[key]) { m.met = true; return; }
  if (settings.coach === false || G.inCutscene || !e.aggro || Math.abs(e.x - p.x) > 230 || Math.abs(e.y - p.y) > 110) return;
  m.met = true;
  (s.coached ??= {})[key] = 1;
  G.ui.toast(MARKS[m.id].line, 'info', MARKS[m.id].color);
}

const pips = new Map<string[], HTMLCanvasElement>();
/** A pip painted once: its shape in the Mark's colour, inside a dark edge. */
export function pipArt(def: MarkDef, broken = false): HTMLCanvasElement {
  const rows = (broken && def.broken) || def.pip;
  let c = pips.get(rows);
  if (c) return c;
  const m = makeCanvas(13, 13), at = (x: number, y: number) => (rows[y]?.[x] ?? '.') !== '.';
  for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
    const ch = rows[y - 1]?.[x - 1] ?? '.';
    if (ch === '.') {
      let edge = false;
      for (let j = -1; j <= 1 && !edge; j++) for (let i = -1; i <= 1; i++) if (at(x - 1 + i, y - 1 + j)) { edge = true; break; }
      if (!edge) continue;
      m.ctx.fillStyle = '#0a070c';
    } else m.ctx.fillStyle = ch === 'o' ? '#fffaf0' : def.color;
    m.ctx.fillRect(x, y, 1, 1);
    if (ch === 'x') { m.ctx.fillStyle = 'rgba(10,7,12,0.45)'; m.ctx.fillRect(x, y, 1, 1); }
  }
  c = m.c;
  pips.set(rows, c);
  return c;
}

/** The pip over the foe, the ward's glint, and the rally's light on the others. */
export function drawMark(ctx: Ctx, e: Enemy) {
  const m = e.mark!;
  m.rally?.draw(ctx, true);
  // Over the health bar, and over the finishing sigil while it kneels.
  const y = Math.round(e.y - e.body.h - (e.staggered > 0 ? 37 : 25));
  ctx.drawImage(pipArt(MARKS[m.id], m.cracked), Math.round(e.x) - 6, y);
  const g = G.time - m.glintAt;
  if (g < 0.24) {
    const a = 1 - g / 0.24, r = Math.max(16, e.body.h * 0.62), to = m.glintDir > 0 ? 0 : Math.PI;
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#eaf7ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(e.x, e.cy, r, to - 0.95, to + 0.95); ctx.stroke();
    ctx.strokeStyle = '#7fc4ff';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(e.x, e.cy, r + 3, to - 0.7, to + 0.7); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
