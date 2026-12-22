/**
 * The guardians of the Wilderness (POLISH_PLAN §22 phase 5): each land ends in one huge foe of its own, the shared
 * foe's body, moves and art (remnant/src/game) made half again to twice its size, slower and heavier, with a boss's
 * bar, no flinching at every blow, and one attack no other of its kind has: a tremor (waves along the ground both
 * ways: jump them), fire (three marked places: leave them), a leap (a ring where it lands), or its brood. At half its
 * health it quickens and the attack comes oftener. Whoever stays up on a ledge, out of its reach, it leaps at there,
 * whatever its own attack. It is never purified, and an execution never ends it at once.
 */
import { Entity, type HitInfo } from '../../../../remnant/src/game/entity';
import { Enemy } from '../../../../remnant/src/game/enemies';
import { FirePillar } from '../../../../remnant/src/game/babylon';
import { Proj } from '../../../../remnant/src/game/projectiles';
import { floorBelow } from '../../../../remnant/src/game/princes';
import { T, type EnemyKind } from '../../../../remnant/src/game/tiles';
import { glow, rgba, type Ctx } from '../../../../remnant/src/render/draw';
import { fx } from '../../../../remnant/src/render/fx';
import { sfx } from '../../classic/shim/audio';
import { G } from '../../classic/shim/ctx';
import type { World } from '../../scenes/World';
import { once, puffArt, shadowArt, stoneDust, PUFF } from './art';

type Extra = 'tremor' | 'fire' | 'leap' | 'brood';
interface Def {
  /** How much larger, and its health in the foe tables' own units (a husk has 46, a brute 420): what the room's
   * whole crowd was worth, less what its armour or its rising again already adds. */
  size: number; hp: number; dmg: number; tempo: number; extra: Extra; brood?: EnemyKind;
}
export const GUARDIANS: Partial<Record<EnemyKind, Def>> = {
  hound: { size: 2.5, hp: 420, dmg: 1.35, tempo: 0.8, extra: 'brood', brood: 'hound' },
  brute: { size: 1.6, hp: 470, dmg: 1, tempo: 0.86, extra: 'tremor' },
  soldier: { size: 1.7, hp: 450, dmg: 1.05, tempo: 0.8, extra: 'leap' },
  lion: { size: 2.6, hp: 1100, dmg: 1.2, tempo: 0.8, extra: 'fire' },
  stalker: { size: 1.8, hp: 1000, dmg: 1.2, tempo: 0.82, extra: 'leap' },
  carrier: { size: 2, hp: 1000, dmg: 1.2, tempo: 0.95, extra: 'brood', brood: 'drone' },
  golem: { size: 1.55, hp: 1450, dmg: 1.2, tempo: 0.9, extra: 'fire' },
  undying: { size: 1.7, hp: 1500, dmg: 1.3, tempo: 0.8, extra: 'tremor' },
  rider: { size: 1.45, hp: 1550, dmg: 1.2, tempo: 0.8, extra: 'tremor' },
};
/** These grow by their own `scale` (their art and their reach both read it); the rest have their blows' boxes grown. */
const OWN_SCALE = new Set<EnemyKind>(['lion', 'stalker', 'carrier', 'golem', 'undying']);
/** Between blows, when its own attack may begin. */
const RESTING = new Set(['idle', 'move', 'chase', 'run', 'walk', 'prowl', 'stalk', 'shuffle']);
const TELL = '#ff4a3a', PALE = '#fff1d0';
/** Seconds each warns before it lands. */
const WARN: Record<Extra, number> = { tremor: 0.95, fire: 0.5, leap: 0.75, brood: 0.9 };
/** A footing this far above or below its own (px) is out of its reach; how long it lets a hero keep one above (s); and
 * how far it leaps (px). */
const PERCH = { rise: 24, wait: 1.1, reach: 330 };
/** Seconds, from its waking and from each time it has knelt, that blows alone cannot break its stance again: shots from
 * a safe place would hold it down from first to last. A parry always does. */
const BRACED = 3.5;
/** The most of its brood it calls in a fight. */
const BROOD_MAX = 6;

/** Foes a guardian called: they leave nothing, count for nothing, and are gone when it falls. */
const brood = new WeakSet<object>();
export const isBrood = (e: object) => brood.has(e);
const guardians = new WeakSet<object>();
export const isGuardian = (e: object) => guardians.has(e);

/** Runs beside the guardian: its waking, its bar, its second wind and its own attack with the marks that warn of it. */
export class Guardian extends Entity {
  woken = false;
  raged = false;
  /** Its shadow and the dust of its steps. */
  weight: Weight | null = null;
  /** Its own attack under way (null between), the seconds into it, and how many it has made (for the checks). */
  act: Extra | null = null;
  actT = 0;
  acts = 0;
  private cd = 3.2;
  private flinchCd = 0;
  private markX = 0;
  private markY = 0;
  private leapt = false;
  private called = 0;
  private rest = 'move';
  /** Until when its stance holds (game time). */
  braced = 0;
  /** How long the hero has kept to a ledge over it, and what is under his feet or under where he hangs. */
  private perch = 0;
  private foot = 0;
  constructor(private w: World, readonly e: Enemy, readonly def: Def, readonly title: string) {
    super(e.x, e.y, 1, 1);
    this.grav = 0; this.collide = false; this.layer = 4;
  }

  update(dt: number) {
    const e = this.e;
    this.x = e.x; this.y = e.y;
    this.flinchCd = Math.max(0, this.flinchCd - dt);
    if (e.dying || e.remove) { this.end(); return; }
    if (!this.woken && e.aggro) this.wake();
    if (this.woken && !this.raged && e.hp <= e.maxHp * 0.5 && e.state !== 'down') this.rage();
  }

  /** It has seen the hero: its bar, its name, and the fight is a boss's (no attack tokens, the camera's wider frame). */
  private wake() {
    const W = this.w.classic;
    this.woken = true;
    this.braced = G.time + BRACED;
    W.boss = this.e as unknown as typeof W.boss;
    W.bossActive = true;
    this.w.bossBar(this.title, 'The guardian of this land');
    this.w.banner(this.title.toUpperCase(), 'It bars the way on');
    sfx('roar', { pan: G.world.pan(this.x), pitch: 0.6 });
    fx.ring(this.e.cx, this.e.cy, 12, 110, TELL, 0.6, 4, 0.5);
  }

  private rage() {
    const e = this.e;
    this.raged = true;
    e.tempo = Math.min(1.05, this.def.tempo + 0.2);
    this.cd = Math.min(this.cd, 1.2);
    sfx('roar', { pan: G.world.pan(this.x), pitch: 0.75 });
    fx.ring(e.cx, e.cy, 10, 120, TELL, 0.5, 4, 0.5);
    this.w.floatText(e.x, e.y - e.body.h - 14, 'IT QUICKENS', TELL, true);
  }

  private end() {
    const W = this.w.classic;
    this.remove = true;
    if (W.boss as unknown === this.e) { W.boss = null; W.bossActive = false; }
    this.w.bossBar(null);
  }

  /** In place of the foe's own think: its own moves, and between them this one. */
  think(dt: number, own: (dt: number) => void) {
    const e = this.e;
    if (this.act) { this.step(dt); return; }
    own(dt);
    if (!this.woken || !e.target) return;
    this.cd -= dt;
    this.foot = floorBelow(e.target.x, e.target.y - 4);
    this.perch = e.y - this.foot > PERCH.rise ? this.perch + dt : Math.max(0, this.perch - 2 * dt);
    if (!e.body.onGround || !RESTING.has(e.state)) return;
    // Up on a ledge with the hero below: it comes down through it.
    if (this.foot - e.y > PERCH.rise && e.body.groundTile === T.OneWay) { e.body.dropT = 0.25; return; }
    const up = this.perch > PERCH.wait && Math.abs(e.target.x - e.x) < PERCH.reach;
    if (!up && (this.cd > 0 || (this.def.extra === 'brood' && this.called >= BROOD_MAX))) return;
    this.act = up ? 'leap' : this.def.extra;
    this.actT = 0;
    this.leapt = false;
    this.rest = e.state;
    e.hitSet.clear();
    e.faceTarget();
    this.markX = e.target.x; this.markY = floorBelow(this.markX, e.target.y - 30);
    e.setState('chant', e.anim ? 'idle' : undefined, 0.1);
    sfx('roar', { pan: G.world.pan(this.x), vol: 0.6, pitch: 0.9 });
  }

  /** Its blow turned aside or its poise broken: the attack is lost. */
  drop() { if (this.act) this.done(); }
  private done() {
    // A leap at a ledge does not put off its own attack.
    if (this.act === this.def.extra) this.cd = this.raged ? 4.2 : 7;
    this.act = null; this.perch = 0;
    if (this.e.state === 'chant' || this.e.state === 'leap') this.e.setState(this.rest, this.e.anim ? 'idle' : undefined, 0.15);
    this.e.attackCd = Math.max(this.e.attackCd, 0.7);
  }

  private step(dt: number) {
    const e = this.e, b = e.body, W = G.world, act = this.act!, warn = WARN[act], before = this.actT;
    this.actT += dt;
    const now = (t: number) => before < t && this.actT >= t;
    if (!this.leapt) b.vx = 0;
    if (act === 'leap') {
      // The ring follows the hero for the first half of the warning, then holds.
      if (this.actT < warn * 0.55 && e.target) { this.markX = e.target.x; this.markY = floorBelow(this.markX, e.target.y - 30); e.faceTarget(); }
      if (now(warn)) {
        // Always over the footing it leaps to, and so as high as that is.
        const up = Math.max(74, e.y - this.markY + 30), vy = Math.sqrt(3000 * up), air = (vy + Math.sqrt(3000 * (up - Math.max(0, e.y - this.markY)))) / 1500;
        b.vy = -vy; b.vx = Math.max(-430, Math.min(430, (this.markX - e.x) / air));
        e.airborne = true; this.leapt = true;
        e.state = 'leap'; e.st = 0;
        sfx('pounce', { pan: W.pan(e.x), pitch: 0.7 });
      } else if (this.leapt && b.onGround && this.actT > warn + 0.12) {
        b.vx = 0;
        this.slam();
        this.done();
      }
      if (this.actT > warn + 1.6) this.done();
      return;
    }
    if (!now(warn)) { if (this.actT > warn + 0.45) this.done(); return; }
    this.acts++;
    if (act === 'tremor') this.slam(0.7);
    else if (act === 'fire') {
      const x = e.target?.x ?? this.markX;
      for (let i = 0; i < 3; i++) {
        const px = Math.max(40, Math.min(W.grid.w * 16 - 40, x + (i === 0 ? 0 : i === 1 ? -58 : 58) * (e.face || 1)));
        W.add(new FirePillar(px, floorBelow(px, e.y - 30), e.dmg * 0.8, null, 0.85 + i * 0.28));
      }
    } else {
      for (const side of [-1, 1]) {
        if (this.called >= BROOD_MAX) break;
        const x = Math.max(40, Math.min(W.grid.w * 16 - 40, e.x + side * (b.w * 0.5 + 34)));
        const f = W.spawnEnemy(this.def.brood!, x, e.y - (this.def.brood === 'drone' ? 70 : 0)) as Enemy;
        f.maxHp = f.hp = Math.max(1, Math.round(f.maxHp * 0.7)); f.xpOverride = 1; f.purifiable = false;
        brood.add(f);
        this.called++;
        fx.veilBurst(x, e.y - 12, 8, 0.8);
      }
      sfx('howl', { pan: W.pan(e.x), pitch: 0.8 });
    }
  }

  /** Its weight comes down: a blow about its feet and a wave along the ground each way. */
  private slam(waves = 0.55) {
    const e = this.e, W = G.world, half = e.body.w * 0.5 + 16;
    if (this.act === 'leap') this.acts++;
    W.hitPlayerSide({ x: e.x - half, y: e.y - 26, w: half * 2, h: 30 }, { dmg: e.dmg * 1.1, poise: 60, kx: Math.sign(W.player.x - e.x || 1) * 260, ky: -240, dir: Math.sign(W.player.x - e.x) || 1, kind: 'melee', src: e, parryable: false, unblockable: true }, e.hitSet);
    for (const d of [-1, 1]) W.add(new Proj('wave', e.x + d * half * 0.8, e.y, 'enemy', e.dmg * waves, { vx: d * 215, life: 1.7, w: 14, h: 20, color: '#ff8a4a' }));
    sfx('bossSlam', { pan: W.pan(e.x), vol: 0.8, pitch: 1.1 });
    fx.dust(e.x, e.y, 16, 2);
    fx.ring(e.x, e.y, 8, 80, '#ff8a4a', 0.4, 3, 0.3);
    G.camera.addTrauma(0.4);
  }

  draw(ctx: Ctx) {
    if (!this.act || this.leapt && this.act !== 'leap') return;
    const e = this.e, u = Math.min(1, this.actT / WARN[this.act]), pulse = 0.6 + Math.sin(G.time * 20) * 0.25;
    ctx.save();
    ctx.lineWidth = 1.6;
    if (this.act === 'tremor') {
      if (u >= 1) { ctx.restore(); return; }
      // Chevrons running out along the ground both ways: where the waves will go.
      for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
        const x = e.x + d * (e.body.w * 0.5 + 10 + i * 15 + u * 8), y = e.y - 5;
        ctx.strokeStyle = rgba(TELL, u * 3 > i ? pulse : 0.2);
        ctx.beginPath(); ctx.moveTo(x - d * 5, y - 6); ctx.lineTo(x, y); ctx.lineTo(x - d * 5, y + 5); ctx.stroke();
      }
    } else if (this.act === 'leap') {
      // A ring where it will come down, closing as the leap nears, with a stroke down to it.
      const x = this.markX, y = this.markY, r = e.body.w * 0.5 + 16;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y - 2, r, TELL, 0.35 * pulse);
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = rgba(TELL, 0.95);
      ctx.beginPath(); ctx.ellipse(x, y - 1, r, 4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = rgba(PALE, 0.9);
      ctx.beginPath(); ctx.ellipse(x, y - 1, Math.max(1, r * (1 - u)), Math.max(0.5, 4 * (1 - u)), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - 44 + u * 26); ctx.lineTo(x - 4, y - 50 + u * 26); ctx.moveTo(x, y - 44 + u * 26); ctx.lineTo(x + 4, y - 50 + u * 26); ctx.stroke();
    } else if (this.act === 'brood') {
      if (u >= 1) { ctx.restore(); return; }
      for (const d of [-1, 1]) {
        const x = e.x + d * (e.body.w * 0.5 + 34);
        ctx.strokeStyle = rgba('#b04cff', pulse);
        ctx.beginPath(); ctx.ellipse(x, e.y - 1, 12 * u + 2, 3, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/** What shows its size: a heavy shadow under it, wider and fainter as it leaves the ground, and dust thrown up on both
 * sides by each of its steps and by its landing. The billows are eight, painted once and used again. */
export class Weight extends Entity {
  /** Steps that have raised dust (for the checks). */
  steps = 0;
  private shadow: HTMLCanvasElement;
  private puffs: HTMLCanvasElement[];
  private ages = new Float32Array(8).fill(9);
  private xs = new Float32Array(8);
  private ys = new Float32Array(8);
  private vs = new Float32Array(8);
  private next = 0;
  private gone = 0;
  private lastX: number;
  private floor: number;
  private up = false;
  private dust: string;
  constructor(private e: Enemy, biome: Parameters<typeof stoneDust>[0]) {
    super(e.x, e.y, 1, 1);
    this.grav = 0; this.collide = false; this.layer = 1;
    this.dust = stoneDust(biome);
    const w = Math.max(48, Math.round((e.body.w * 1.35 + 14) / 4) * 4);
    this.shadow = once(`shadow:${w}`, () => shadowArt(w));
    this.puffs = Array.from({ length: PUFF.frames }, (_, i) => once(`puff:${i}:${this.dust}`, () => puffArt(i, this.dust)));
    this.lastX = e.x; this.floor = e.y;
  }
  private puff(x: number, dir: number) {
    const i = this.next; this.next = (i + 1) % 8;
    this.ages[i] = 0; this.xs[i] = x; this.ys[i] = this.floor; this.vs[i] = dir * 26;
  }
  update(dt: number) {
    const e = this.e, b = e.body;
    for (let i = 0; i < 8; i++) if (this.ages[i] < 1) { this.ages[i] += dt * 1.9; this.xs[i] += this.vs[i] * dt; this.vs[i] *= 1 - 2.5 * dt; }
    if (e.dying || e.remove) { this.gone += dt; if (this.gone > 0.8) this.remove = true; return; }
    this.x = e.x; this.y = e.y;
    this.floor = b.onGround ? e.y : floorBelow(e.x, e.y - 4);
    const near = this.floor - e.y < 6;
    this.steps += this.tread(near, Math.abs(e.x - this.lastX), Math.max(26, b.w * 0.6));
    this.up = !near;
    if (Math.abs(e.x - this.lastX) >= Math.max(26, b.w * 0.6) || !near) this.lastX = e.x;
  }
  /** A step this frame: 1 when a stride is done or it has come down, 0 otherwise. */
  private tread(near: boolean, went: number, stride: number) {
    if (!near || (!this.up && went < stride)) return 0;
    const e = this.e, half = e.body.w * 0.4;
    this.puff(e.x - half, -1); this.puff(e.x + half, 1);
    fx.dust(e.x, this.floor, 5, 1.6, this.dust);
    sfx('step', { pan: G.world.pan(e.x), pitch: 0.45, vol: 0.7 });
    return 1;
  }
  draw(ctx: Ctx) {
    const s = this.shadow, high = Math.max(0, this.floor - this.y);
    ctx.globalAlpha = (0.62 * Math.max(0.3, 1 - high / 160)) * Math.max(0, 1 - this.gone / 0.8);
    ctx.drawImage(s, Math.round(this.x - s.width / 2), Math.round(this.floor) - 5);
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 8; i++) if (this.ages[i] < 1) ctx.drawImage(this.puffs[Math.min(PUFF.frames - 1, Math.floor(this.ages[i] * PUFF.frames))], Math.round(this.xs[i] - PUFF.w / 2), Math.round(this.ys[i]) - PUFF.h + 2);
    ctx.globalAlpha = 1;
  }
}

/** Make a foe its land's guardian. `hp` and `dmg` are the run's own multipliers (depth, heat, curses). */
export function raiseGuardian(w: World, e: Enemy, title: string, o: { hp: number; dmg: number }): Guardian {
  const def = GUARDIANS[e.kind] ?? { size: 1.6, hp: e.stats.hp * 4, dmg: 1.1, tempo: 0.85, extra: 'tremor' as const };
  const k = def.size, F = e as Enemy & { pixelBox?: readonly number[]; phaseMarks?: number[] };
  const g = new Guardian(w, e, def, title);
  guardians.add(e);
  e.name = title;
  e.maxHp = e.hp = Math.round(e.maxHp * (def.hp / e.stats.hp) * o.hp);
  e.dmg *= def.dmg * o.dmg;
  e.maxPoise = e.poise = Math.max(110, e.stats.poise * 1.6);
  e.tempo = def.tempo;
  e.purifiable = false;
  e.isBoss = true; e.tank = true; e.heavyBody = true; e.superArmor = true;
  e.body.w *= k; e.body.h *= k;
  F.phaseMarks = [0.5];
  if (OWN_SCALE.has(e.kind)) {
    e.scale *= k;
    if (F.pixelBox) F.pixelBox = F.pixelBox.map((v) => Math.round(v * k));
  } else {
    const strike = e.strike.bind(e);
    e.strike = (bx, by, bw, bh, mul, extra) => strike(bx * k, by * k, bw * k, bh * k, mul, extra);
    // A foe drawn from its sheet is drawn to its body's height; one drawn from shapes is drawn larger about its feet.
    const draw = e.draw.bind(e);
    e.draw = (ctx: Ctx) => { ctx.save(); ctx.translate(e.x, e.y); ctx.scale(k, k); ctx.translate(-e.x, -e.y); draw(ctx); ctx.restore(); };
  }
  // Awake, it follows the hero the length of its ground.
  const pick = e.pickTarget.bind(e), think = e.think.bind(e), flinch = e.flinch.bind(e), stagger = e.stagger.bind(e), recover = e.onRecover.bind(e), parried = e.parried.bind(e);
  e.pickTarget = (r: number) => pick(e.aggro ? 1600 : r);
  e.think = (dt: number) => g.think(dt, think);
  let last = -9;
  // A heavy blow makes it flinch now and then, never blow after blow, and never out of its own attack.
  e.flinch = (h: HitInfo) => { if (g.act || G.time - last < 2.4) return; last = G.time; flinch(h); };
  e.parried = (by) => { g.braced = 0; parried(by); };
  e.stagger = () => {
    if (e.poise <= 0 && G.time < g.braced) { e.poise = e.maxPoise * 0.5; return; }
    g.drop(); stagger();
  };
  e.onRecover = () => { recover(); g.braced = G.time + BRACED; e.execUsed = false; e.superArmor = true; };
  w.classic.add(g);
  w.classic.add((g.weight = new Weight(e, w.room.biome as Parameters<typeof stoneDust>[0])));
  return g;
}
