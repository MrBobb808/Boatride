// What a transformed hero can do and an ordinary one cannot (POLISH_PLAN §26): three abilities that take the place of
// his own while the second or the third form lasts (greater in the third), and the third forms' own touches: Tirzah's
// darts of sunlight, Barak's bolts out of the sky. Drawn from a sheet a hero (art/tools/ultimates/arts.py: three rows
// of six frames, 192 px), in the third form's colours from its twin. Everything flies from fixed pools.
import type Phaser from 'phaser';
import { settings } from '../classic/shim/settings';
import { T, TILE, isSolid } from '../shared';
import { fx } from '../../../remnant/src/render/fx';
import { haptic } from '../../../remnant/src/core/haptics';
import type { FoeLike, WorldApi } from './types';
import type { Player } from './player';
import type { FormSkillId } from './abilities';

interface Play { img: Phaser.GameObjects.Image; t: number; dur: number; row: number; from: number; to: number; loop: number; vx: number; fade: number; follow: boolean }
interface Dart { img: Phaser.GameObjects.Image; row: number; life: number; x: number; y: number; vx: number; vy: number; speed: number; turn: number; dmg: number; pierce: number; r: number; move: string; foe: FoeLike | null; hits: Set<FoeLike>; clock: number; last: number }
interface Hit { kx?: number; ky?: number; poise?: number; light?: boolean; cracks?: boolean }
const FRAMES = 6;

export class FormArts {
  private plays: Play[];
  private darts: Dart[];
  private due: { t: number; fn: () => void }[] = [];
  /** The wings closed round Elior, the furnace open, the storm's cage standing: seconds left of each. */
  private wingsT = 0;
  private furnace = { t: 0, tick: 0, x: 0, y: 0, r: 0, big: false };
  private cage = { t: 0, tick: 0, x: 0, y: 0, posts: [0, 0, 0, 0], big: false };
  private boltCd = 0;
  private dartCd = 0;
  /** Casts by ability, darts and bolts sent by the third forms (for the checks). */
  readonly tally: Record<string, number> = {};

  constructor(private w: WorldApi, private p: Player) {
    const image = () => w.sc.add.image(0, 0, 'glow').setVisible(false);
    this.plays = Array.from({ length: 26 }, () => ({ img: image().setDepth(12), t: -1, dur: 0, row: 0, from: 0, to: 5, loop: 0, vx: 0, fade: 0, follow: false }));
    this.darts = Array.from({ length: 24 }, () => ({ img: image().setDepth(12.5), row: 0, life: 0, x: 0, y: 0, vx: 0, vy: 0, speed: 0, turn: 0, dmg: 0, pierce: 1, r: 8, move: '', foe: null, hits: new Set<FoeLike>(), clock: 0, last: 0 }));
  }

  private get third() { return this.p.formT > 0; }
  private get sheet() { return `arts-${this.p.hero}${this.third ? '-3' : ''}`; }
  /** An ability's base, and a third again harder in the third form. */
  private power(mult: number) { return this.p.skillPower() * mult * (this.third ? 1.3 : 1); }
  private count(id: string) { this.tally[id] = (this.tally[id] ?? 0) + 1; }
  private later(t: number, fn: () => void) { this.due.push({ t, fn }); }

  // ---------------------------------------------------------------- drawing
  private show(row: number, x: number, y: number, size: number, dur: number, o: { flip?: boolean; rot?: number; from?: number; to?: number; loop?: number; vx?: number; ground?: boolean; follow?: boolean; sheet?: string } = {}) {
    const key = o.sheet ?? this.sheet;
    if (!this.w.sc.textures.exists(key)) return;
    let s = this.plays.find((p) => p.t < 0);
    if (!s) { s = this.plays[0]; for (const p of this.plays) if (p.t / p.dur > s.t / s.dur) s = p; }
    s.t = 0; s.dur = dur; s.row = row; s.from = o.from ?? 0; s.to = o.to ?? FRAMES - 1; s.loop = o.loop ?? 0; s.vx = o.vx ?? 0; s.follow = !!o.follow;
    // Things that stand on the ground were drawn with their foot a twentieth above the cell's edge.
    s.img.setTexture(key, row * FRAMES + s.from).setOrigin(0.5, o.ground ? 0.95 : 0.5).setPosition(x, y).setDisplaySize(size, size).setFlipX(!!o.flip).setRotation(o.rot ?? 0).setAlpha(settings.reduceFlashes ? 0.75 : 1).setVisible(true);
  }

  private stepPlays(dt: number) {
    for (const s of this.plays) {
      if (s.t < 0) continue;
      s.t += dt;
      if (s.t >= s.dur) { s.t = -1; s.img.setVisible(false); continue; }
      const n = s.to - s.from + 1, i = s.loop ? Math.floor(s.t / s.loop) % n : Math.min(n - 1, Math.floor((s.t / s.dur) * n));
      s.img.setFrame(s.row * FRAMES + s.from + i);
      if (s.vx) s.img.x += s.vx * dt;
      if (s.follow) s.img.setPosition(this.p.x, this.p.feet - 26);
    }
  }

  // ---------------------------------------------------------------- striking
  private near(x: number, y: number, r: number, max = 99) {
    const out: { f: FoeLike; d: number }[] = [];
    for (const f of this.w.foes()) {
      const o = f as FoeLike & { fighting?: boolean; ward?: boolean };
      if (!f.alive || f.removed || o.fighting === false || o.ward) continue;
      const d = Math.hypot(f.box.centerX - x, f.box.centerY - y) - f.box.width / 2;
      if (d < r && this.p.lineOfSight(f.box.centerX, f.box.centerY)) out.push({ f, d });
    }
    return out.sort((a, b) => a.d - b.d).slice(0, max).map((o) => o.f);
  }

  private hit(f: FoeLike, mult: number, dir: number, o: Hit = {}) {
    if (!f.alive || f.removed) return false;
    const w = this.w, crit = !o.light && Math.random() < w.d.crit, dmg = Math.max(1, Math.round(this.power(mult) * (crit ? w.d.critDmg : 1))), before = f.hp, cracks = o.cracks ?? !o.light;
    if (!f.hit(dmg, dir, 1, crit, { kind: 'ability', kx: dir * (o.kx ?? 60), ky: o.ky ?? 0, poise: o.poise ?? 30, cracks, guardBreak: !!o.cracks })) return false;
    w.heroHit(f, before !== undefined && f.hp !== undefined ? Math.max(0, before - f.hp) : dmg, !o.light, crit, !o.light, { breaks: cracks });
    return true;
  }

  /** Casts that have not landed yet: to a boss that reads habits a cast is one blow, its first, however long it goes on;
   * what no button called (the darts of sunlight) is none. */
  private readonly owed = new Set<string>();
  private landed(id: string, n: number) { if (n) { this.p.noteStyle(id, undefined, this.owed.delete(id)); this.p.comboHits += n; } }
  private wall(x: number, y: number) { return isSolid(this.w.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) as T); }

  /** The floor under a place, for what stands on the ground though he is in the air; `y` itself where there is none within `deep` tiles. */
  private floor(x: number, y: number, deep = 12) {
    const tx = Math.floor(x / TILE), ty = Math.floor((y - 4) / TILE);
    for (let i = 0; i <= deep; i++) { const t = this.w.tileAt(tx, ty + i) as T; if (isSolid(t) || t === T.OneWay) return (ty + i) * TILE; }
    return y;
  }

  // ---------------------------------------------------------------- the abilities
  /** Whether it can be cast now: those that go to a foe need one in sight. */
  ready(id: FormSkillId) {
    if (id !== 'form_thorns' && id !== 'form_shades' && id !== 'form_furnace') return true;
    if (this.near(this.p.x, this.p.feet - 24, 280, 1).length) return true;
    this.w.toast('No foe in sight.');
    return false;
  }

  /** The third form breaking open: Tirzah's shaft of morning, Barak's posts of lightning (the others' is fire: fx.column). */
  rise() {
    const p = this.p, sheet = this.sheet;
    if (p.hero === 'tirzah') for (const [d, t, size] of [[0, 0, 260], [-58, 0.14, 170], [58, 0.14, 170]]) this.later(t, () => this.show(1, p.x + d, p.feet + 4, size, 0.7, { ground: true, sheet }));
    else for (const [d, t] of [[-34, 0], [34, 0], [-84, 0.12], [84, 0.12]]) this.later(t, () => this.show(2, p.x + d, p.feet + 4, 190, 0.7, { ground: true, loop: 0.06, flip: d < 0, sheet }));
  }

  cast(id: FormSkillId) {
    const p = this.p, w = this.w, big = this.third, x = p.x, feet = p.feet, dir = p.face, sheet = this.sheet, ground = this.floor(x, feet);
    this.count(id); this.owed.add(id);
    haptic('heavy');
    switch (id) {
      case 'form_thorns': {
        // A thorn of shadow out of the ground under each foe; in the third form a second row, a beat later.
        let n = 0;
        const row = (mult: number) => { for (const f of this.near(p.x, p.feet - 24, 280, 7)) {
          this.show(0, f.x, f.box.bottom + 2, Math.min(150, 76 + f.box.height), 0.5, { ground: true, flip: Math.random() < 0.5, sheet });
          this.later(0.13, () => { if (this.hit(f, mult, Math.sign(f.x - p.x) || dir, { kx: 40, ky: -320, poise: 70, cracks: true })) this.landed(id, ++n === 1 ? 1 : 0); });
        } w.playEffect('bossSlam', { x: p.x, vol: 0.5, pitch: 1.3 }); w.shake(0.006, 160); };
        row(2.6);
        if (big) this.later(0.34, () => row(1.6));
        break;
      }
      case 'form_shades': {
        // Shades of himself go at one foe from every side, one cut after another.
        const f = this.near(x, feet - 24, 280, 1)[0], cuts = big ? 9 : 6;
        if (!f) break;
        for (let i = 0; i < cuts; i++) this.later(i * 0.07, () => {
          // The foe fell: what is left goes on to the next.
          const at = f.alive ? f : this.near(p.x, p.feet - 24, 280, 1)[0];
          if (!at) return;
          const left = i % 2 === 1, rot = (Math.random() - 0.5) * 1.6;
          this.show(1, at.x + (left ? 8 : -8), at.box.centerY, 104, 0.26, { flip: left, rot, sheet });
          if (this.hit(at, i === cuts - 1 ? 1.7 : 0.72, left ? -1 : 1, { kx: i === cuts - 1 ? 200 : 14, ky: i === cuts - 1 ? -180 : -40, poise: 18, cracks: i === cuts - 1 })) this.landed(id, 1);
          w.playEffect('swing', { x: at.x, vol: 0.5, pitch: 0.8 + i * 0.05 });
          if (big) for (const o of this.near(at.x, at.box.centerY, 60, 3)) if (o !== at) this.hit(o, 0.35, left ? -1 : 1, { light: true });
        });
        break;
      }
      case 'form_shelter':
        // The wings close about him: no blow reaches him, shots die on them. Then they are thrown open.
        this.wingsT = 0.75; p.untouchable = Math.max(p.untouchable, 0.95);
        this.show(2, x, feet - 26, 104, 0.76, { to: 1, loop: 0.12, follow: true, sheet });
        w.playEffect('shieldFaith', { x, vol: 0.8 });
        break;
      case 'form_feathers': {
        const n = big ? 12 : 8;
        for (let i = 0; i < n; i++) this.later(i * 0.035, () => {
          const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.4;
          this.dart(0, p.x + Math.cos(a) * 14, p.feet - 34 + Math.sin(a) * 10, Math.cos(a) * 300, Math.sin(a) * 300, { dmg: 0.62, pierce: 2, speed: 520, turn: 9, life: 1.7, size: 50, r: 9, move: id, sheet });
        });
        w.playEffect('bowRelease', { x }); w.playEffect('arrowWhistle', { x });
        break;
      }
      case 'form_daybreak': {
        // The morning walks along the ground ahead of her, a shaft at a time, as far as a wall.
        const n = big ? 8 : 6, struck = new Map<FoeLike, number>();
        for (let i = 0; i < n; i++) this.later(0.02 + i * 0.09, () => {
          const at = x + dir * (44 + i * 40);
          for (let s = x; Math.abs(s - x) < Math.abs(at - x); s += dir * TILE) if (this.wall(s, ground - 24)) return;
          const foot = this.floor(at, ground, 5);
          this.show(1, at, foot + 3, 150, 0.42, { ground: true, sheet });
          w.playEffect('elemHoly', { x: at, vol: 0.4, pitch: 0.9 + i * 0.06 });
          w.flashLight?.(at, foot - 40, 110, '#ffe6a8', 0.3);
          for (const f of this.near(at, foot - 40, 32)) {
            // One foe is lit twice at the most.
            const had = struck.get(f) ?? 0;
            if (had < 2 && this.hit(f, 1.5, dir, { kx: 90, ky: -160, poise: 45, cracks: true })) { struck.set(f, had + 1); this.landed(id, 1); }
          }
        });
        break;
      }
      case 'form_dayspring': {
        this.show(2, x, feet - 28, 280, 0.55, { sheet });
        fx.ring(x, feet - 28, 10, 130, '#fff1c4', 0.5, 4);
        w.playEffect('rally', { x, vol: 0.7 }); w.flashLight?.(x, feet - 30, 220, '#ffe6a8', 0.5); w.shake(0.006, 160);
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (big ? 0.16 : 0.1));
        let n = 0;
        for (const f of this.near(x, feet - 24, 125)) if (this.hit(f, 2.2, Math.sign(f.x - x) || dir, { kx: 380, ky: -170, poise: 80, cracks: true })) n++;
        this.landed(id, n); this.clearShots(x, feet - 24, 135);
        break;
      }
      case 'form_serpent':
        for (let i = 0; i < (big ? 2 : 1); i++) this.dart(0, x + dir * 18, feet - 30 - i * 14, dir * 280, i ? -120 : 0, { dmg: 1.35, pierce: big ? 9 : 7, speed: 330, turn: 7, life: 2.6, size: 92, r: 20, move: id, sheet });
        w.playEffect('pillarFire', { x, vol: 0.7, pitch: 1.2 });
        break;
      case 'form_furnace': {
        const f = this.near(x, feet - 24, 280, 1)[0], u = this.furnace;
        if (!f) break;
        u.t = 1.0; u.tick = 0; u.x = f.x; u.y = f.box.centerY; u.r = big ? 135 : 110; u.big = big;
        this.show(1, u.x, u.y, 60, 0.16, { from: 0, to: 1, sheet });
        w.playEffect('chant', { x: u.x, vol: 0.7, pitch: 0.7 });
        break;
      }
      case 'form_wall': {
        // Two walls of fire leave him on either side, and drive all before them.
        for (const side of [-1, 1]) {
          const seen = new Set<FoeLike>(); let at = x + side * 26, n = 0;
          this.show(2, at, ground + 4, 120, 0.72, { ground: true, flip: side < 0, loop: 0.07, vx: side * 270, sheet });
          for (let i = 0; i < 12; i++) this.later(i * 0.06, () => {
            if (this.wall(at, ground - 24)) return;
            at = x + side * (26 + i * 16.2);
            if (i % 4 === 3) p.flame.lay(at, this.floor(at, ground, 5), big ? 3 : 2);
            for (const f of this.near(at, ground - 28, 26)) if (!seen.has(f)) { seen.add(f); if (this.hit(f, 2.1, side, { kx: 300, ky: -140, poise: 60, cracks: true })) this.landed(id, ++n === 1 ? 1 : 0); }
          });
        }
        w.playEffect('fireBurst', { x, vol: 1 }); w.shake(0.006, 160);
        break;
      }
      case 'form_claws': {
        const n = big ? 5 : 3;
        for (let i = 0; i < n; i++) this.later(i * 0.1, () => {
          const y = p.feet - 28 + (i % 2 ? 8 : -6), seen = new Set<FoeLike>(), from = p.x, d = p.face;
          this.show(0, from + d * 30, y, 112, 0.36, { flip: d < 0, rot: (i % 2 ? 0.28 : -0.22) * d, vx: d * 520, sheet });
          w.playEffect('swingHeavy', { x: from, vol: 0.6, pitch: 1.15 });
          for (let k = 0; k < 6; k++) this.later(k * 0.05, () => {
            const cx = from + d * (34 + k * 27);
            for (const f of this.near(cx, y, 24)) if (!seen.has(f)) { seen.add(f); if (this.hit(f, 0.95, d, { kx: 70, ky: -60, poise: 26 })) { this.landed(id, 1); p.zaps.zap(cx, y, f.box.centerX, f.box.centerY, { width: 1.6 }); if (p.risen) this.skyBolt(f); } }
          });
        });
        break;
      }
      case 'form_voice': {
        this.show(1, x + dir * 96, feet - 30, 210, 0.45, { flip: dir < 0, sheet });
        w.playEffect('bossRoar', { x, vol: 0.8 }); w.playEffect('thunder', { x, vol: 0.7 });
        w.shake(0.01, 300); w.shockwave?.(x + dir * 40, feet - 30, 150, 0.5);
        const reach = big ? 230 : 190; let n = 0;
        for (const f of this.near(x + dir * reach / 2, feet - 28, reach / 2)) if ((f.x - x) * dir > -10 && this.hit(f, 1.9, dir, { kx: 420, ky: -120, poise: 160, cracks: true })) {
          n++;
          // One whose poise it breaks reels longer than from another blow.
          const e = (f as FoeLike & { e?: { isBoss?: boolean; staggered?: number } }).e;
          if (e && !e.isBoss && (e.staggered ?? 0) > 0) e.staggered = Math.max(e.staggered!, big ? 3.2 : 2.5);
        }
        this.landed(id, n); this.clearShots(x + dir * reach / 2, feet - 28, reach / 2 + 10);
        break;
      }
      case 'form_cage': {
        const g = this.cage;
        g.t = big ? 4 : 3; g.tick = 0; g.x = x; g.y = ground; g.big = big;
        g.posts = [-104, -36, 36, 104].map((o) => { let at = x; while (Math.abs(at - x) < Math.abs(o) && !this.wall(at + Math.sign(o) * 6, ground - 24)) at += Math.sign(o) * 4; return at; });
        for (const at of g.posts) this.show(2, at, ground + 3, 96, g.t, { ground: true, loop: 0.06, sheet });
        w.playEffect('thunder', { x, vol: 0.8 }); w.shake(0.006, 180);
        break;
      }
    }
  }

  private clearShots(x: number, y: number, r: number) { for (const s of this.w.enemyShots()) if (Math.hypot(s.x - x, s.y - y) < r) { s.remove = true; this.w.spark(s.x, s.y, 0xfff1c4, 3); } }

  // ---------------------------------------------------------------- the third forms' own
  /** Clear as the Sun: two darts of sunlight leave with each arrow, for the foes near her. */
  sunDarts(x: number, y: number) {
    if (this.dartCd > 0) return;
    this.dartCd = 0.12;
    const p = this.p, to = this.near(p.x, p.feet - 24, 260, 2);
    if (!to.length) return;
    this.count('sun_dart');
    for (let i = 0; i < 2; i++) this.dart(0, x - p.face * 10, y - 10 + i * 4, p.face * 120, i ? 200 : -240, { dmg: 0.3, pierce: 1, speed: 480, turn: 11, life: 1.2, size: 34, r: 8, move: 'sun_dart', foe: to[i] ?? to[0], sheet: this.sheet });
  }
  /** The Risen Storm: a bolt out of the sky on the foe he has just struck. */
  skyBolt(f: FoeLike) {
    if (this.boltCd > 0 || !f.alive) return;
    this.boltCd = 0.32; this.count('sky_bolt');
    const x = f.box.centerX, top = f.box.top;
    this.p.zaps.zap(x + (Math.random() - 0.5) * 40, top - 170, x, f.box.centerY, { width: 3.4, life: 0.26, color: 0xdcecff, forks: 2 });
    this.w.playEffect('thunder', { x, vol: 0.4, pitch: 1.2 }); this.w.flashLight?.(x, top, 110, '#e4f0ff', 0.2);
    this.hit(f, 0.7, 0, { poise: 20 });
  }

  private dart(row: number, x: number, y: number, vx: number, vy: number, o: { dmg: number; pierce: number; speed: number; turn: number; life: number; size: number; r: number; move: string; foe?: FoeLike; sheet: string }) {
    const d = this.darts.find((s) => s.life <= 0);
    if (!d || !this.w.sc.textures.exists(o.sheet)) return;
    Object.assign(d, { row, x, y, vx, vy, life: o.life, speed: o.speed, turn: o.turn, dmg: o.dmg, pierce: o.pierce, r: o.r, move: o.move, foe: o.foe ?? null, clock: 0, last: 0 }); d.hits.clear();
    d.img.setTexture(o.sheet, row * FRAMES).setDisplaySize(o.size, o.size).setPosition(x, y).setAlpha(1).setVisible(true);
  }

  private stepDarts(dt: number) {
    for (const d of this.darts) {
      if (d.life <= 0) continue;
      d.life -= dt; d.clock += dt;
      // It turns toward the nearest foe it has not been through; with none left, one it has, after a while.
      if (!d.foe?.alive || d.hits.has(d.foe)) { d.foe = this.seek(d); if (!d.foe && d.hits.size && d.clock - d.last > 0.28) d.hits.clear(); }
      if (d.foe) {
        const want = Math.atan2(d.foe.box.centerY - d.y, d.foe.box.centerX - d.x), now = Math.atan2(d.vy, d.vx);
        let turn = want - now; while (turn > Math.PI) turn -= Math.PI * 2; while (turn < -Math.PI) turn += Math.PI * 2;
        const a = now + Math.max(-d.turn * dt, Math.min(d.turn * dt, turn)), v = Math.hypot(d.vx, d.vy) + (d.speed - Math.hypot(d.vx, d.vy)) * Math.min(1, dt * 6);
        d.vx = Math.cos(a) * v; d.vy = Math.sin(a) * v;
      }
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (this.wall(d.x, d.y) || d.life <= 0) { this.end(d); continue; }
      for (const f of this.w.foes()) {
        if (!f.alive || d.hits.has(f)) continue;
        const b = f.box;
        if (d.x + d.r < b.left || d.x - d.r > b.right || d.y + d.r < b.top || d.y - d.r > b.bottom) continue;
        d.hits.add(f); d.last = d.clock;
        if (this.hit(f, d.dmg, Math.sign(d.vx) || 1, { kx: 40, poise: 14, light: d.dmg < 0.5 })) this.landed(d.move, 1);
        if (--d.pierce <= 0) { this.end(d); break; }
      }
      if (d.life > 0) d.img.setFrame(d.row * FRAMES + Math.floor(d.clock / 0.06) % FRAMES).setPosition(d.x, d.y).setFlipY(d.vx < 0).setRotation(Math.atan2(d.vy, d.vx));
    }
  }
  private seek(d: Dart) {
    let best: FoeLike | null = null, bd = 300;
    for (const f of this.w.foes()) { if (!f.alive || d.hits.has(f)) continue; const l = Math.hypot(f.box.centerX - d.x, f.box.centerY - d.y); if (l < bd) { bd = l; best = f; } }
    return best;
  }
  private end(d: Dart) { d.life = 0; d.foe = null; d.img.setVisible(false); this.w.spark(d.x, d.y, this.p.hero === 'uri' ? 0xff8a3a : 0xffe6a8, 3); }

  // ---------------------------------------------------------------- the frame
  update(dt: number) {
    this.boltCd = Math.max(0, this.boltCd - dt); this.dartCd = Math.max(0, this.dartCd - dt);
    if (this.due.length) {
      const now: (() => void)[] = [];
      for (const d of this.due) if ((d.t -= dt) <= 0) now.push(d.fn);
      if (now.length) { this.due = this.due.filter((d) => d.t > 0); if (!this.p.dead) for (const fn of now) fn(); }
    }
    if (this.wingsT > 0) this.shelter(dt);
    if (this.furnace.t > 0) this.burnFurnace(dt);
    if (this.cage.t > 0) this.stormCage(dt);
    this.stepPlays(dt); this.stepDarts(dt);
  }

  /** The wings closed, then thrown open on everything near. */
  private shelter(dt: number) {
    const p = this.p, x = p.x, y = p.feet - 26, big = this.third;
    this.clearShots(x, y, 46);
    this.wingsT -= dt;
    if (this.wingsT > 0 || p.dead) return;
    this.wingsT = 0;
    this.show(2, x, y, 230, 0.42, { from: 2 });
    fx.ring(x, y, 10, 130, big ? '#ff8a3a' : '#b45cff', 0.4, 5);
    this.w.playEffect('bossSlam', { x, vol: 0.8 }); this.w.shake(0.01, 240); this.w.shockwave?.(x, y, 140, 0.5);
    if (big) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.1);
    let n = 0;
    for (const f of this.near(x, y, 118)) if (this.hit(f, 3, Math.sign(f.x - x) || p.face, { kx: 360, ky: -240, poise: 110, cracks: true })) n++;
    this.landed('form_shelter', n);
  }

  /** The furnace's mouth: it draws foes in, then closes on them and bursts. */
  private burnFurnace(dt: number) {
    const u = this.furnace, before = u.t;
    u.t -= dt; u.tick -= dt;
    if (before >= 0.9 && u.t < 0.9) this.show(1, u.x, u.y, u.r * 1.45, 0.72, { from: 2, to: 3, loop: 0.08 });
    if (u.t > 0.16) for (const f of this.near(u.x, u.y, u.r)) {
      // Drawn in by the breath of it; bosses and heavy bodies keep their feet.
      const e = (f as FoeLike & { e?: { isBoss?: boolean; heavyBody?: boolean; body?: { vx: number } } }).e;
      if (e?.body && !e.isBoss && !e.heavyBody) e.body.vx += Math.sign(u.x - f.x) * Math.min(900, Math.abs(u.x - f.x) * 26) * dt;
      if (u.tick <= 0) this.hit(f, 0.28, 0, { light: true, poise: 8, kx: 0 });
    }
    if (u.tick <= 0) { u.tick = 0.16; this.w.playEffect('flame', { x: u.x, vol: 0.4 }); }
    if (before >= 0.16 && u.t < 0.16) this.show(1, u.x, u.y, u.r * 1.1, 0.15, { from: 4, to: 4 });
    if (u.t > 0) return;
    u.t = 0;
    this.show(1, u.x, u.y, u.r * 1.85, 0.3, { from: 5, to: 5 });
    this.w.playEffect('fireBurst', { x: u.x, vol: 1 }); this.w.shake(0.012, 260); this.w.shockwave?.(u.x, u.y, u.r + 30, 0.5); this.w.flashLight?.(u.x, u.y, 220, '#ff9a4a', 0.4);
    let n = 0;
    for (const f of this.near(u.x, u.y, u.r)) if (this.hit(f, u.big ? 3.6 : 3, Math.sign(f.x - u.x) || 1, { kx: 260, ky: -300, poise: 100, cracks: true })) n++;
    this.landed('form_furnace', n);
    this.p.flame.lay(u.x, this.floor(u.x, u.y), 3);
  }

  /** Posts of lightning on either hand of where he stood, and arcs between them through whatever is there. */
  private stormCage(dt: number) {
    const g = this.cage;
    g.t -= dt; g.tick -= dt;
    if (g.tick > 0) return;
    g.tick = 0.3;
    const a = Math.min(...g.posts), b = Math.max(...g.posts), zaps = this.p.zaps;
    for (let i = 0; i < 3; i++) zaps.zap(g.posts[i], g.y - 24 - Math.random() * 50, g.posts[i + 1], g.y - 24 - Math.random() * 50, { width: 1.8, life: 0.26, forks: 1 });
    let n = 0;
    for (const f of this.w.foes()) {
      if (!f.alive || f.box.right < a - 14 || f.box.left > b + 14 || Math.abs(f.box.centerY - (g.y - 34)) > 60) continue;
      const post = g.posts.reduce((p, q) => (Math.abs(q - f.x) < Math.abs(p - f.x) ? q : p));
      zaps.zap(post, g.y - 70, f.box.centerX, f.box.centerY, { width: 2.2, life: 0.22 });
      if (this.hit(f, g.big ? 0.5 : 0.42, 0, { kx: 0, poise: 22, light: false, cracks: false })) n++;
    }
    if (n) { this.landed('form_cage', n); this.w.playEffect('elemStorm', { x: g.x, vol: 0.5 }); }
  }

  /** A new room, or another hero: what is in the air is gone. */
  clear() {
    this.due.length = 0; this.owed.clear(); this.wingsT = this.furnace.t = this.cage.t = 0;
    for (const s of this.plays) { s.t = -1; if (s.img.scene) s.img.setVisible(false); }
    for (const d of this.darts) { d.life = 0; d.foe = null; d.hits.clear(); if (d.img.scene) d.img.setVisible(false); }
  }
  destroy() { this.clear(); for (const s of this.plays) s.img.destroy(); for (const d of this.darts) d.img.destroy(); }
}
