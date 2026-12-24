// The Horde's foes: pooled sprites from the original's sheets, moved by hand (no physics bodies, so hundreds stay
// cheap), kept apart by a spatial hash, and their shots. Weapons find their targets through the same hash.
import Phaser from 'phaser';
import { FOES, type FoeKind } from './defs';
import { FLOOD } from './dangers';
import type { Trait } from './elites';
import type { Horde } from '../../scenes/Horde';

export interface Foe {
  i: number;
  kind: FoeKind;
  id: string;
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  x: number; y: number;
  /** Knockback, decaying. */
  kx: number; ky: number;
  hp: number; maxHp: number;
  dmg: number; speed: number; xp: number;
  r: number; mass: number;
  alive: boolean;
  elite: boolean;
  slowT: number; slowK: number;
  flashT: number;
  /** Attack timer and state: lunges and shots wind up first. */
  atkT: number; state: 0 | 1 | 2; st: number; dx: number; dy: number;
  face: number;
  animT: number;
  /** Per-weapon re-hit timers (orbs, ground, frost), keyed by weapon slot. */
  hitBy: Float32Array;
  /** It goes for the caravan while there is one (events.ts), and a cursed brazier's elite (no chest, double gems). */
  hunts: boolean; cursed: boolean;
  /** Seconds left of climbing out of the ground: until it stands it neither moves, harms nor can be hit. */
  riseT: number;
  /** A formation's march (waves.ts): the way, the seconds left of it, its speed, and a flock's weave and place in it. */
  mdx: number; mdy: number; mt: number; mv: number; ms: number; mp: number;
  /** The band it belongs to (0: none), and the gems it leaves beyond its own. */
  band: number; more: number;
  /** An elite's own nature (elites.ts), its ward (the first quarter of its health, while it lasts) and the clock of what it does. */
  trait: Trait | ''; ward: number; doT: number;
  /** Seconds left of burning to ash, once felled by a monarch's fall. */
  ashT: number;
}

export const MAX_FOES = 260;
const CELL = 32, BUCKETS = 4096;
const SHOTS = 64;
/** How long a foe takes to climb out of the ground, and how much faster it walks while out of sight. */
export const RISE = 0.5;
const UNSEEN = 2;
/** How long a foe burns to ash, and the colour it comes to. */
export const ASH = 0.25;

/** The pale line round every foe, so a dark one stands off dark ground, and the gold one round an elite. */
const RIMS: [string, string][] = [['~r', '#c2cbe4'], ['~g', '#ffd87a']];
/**
 * A foe sheet's twins with a line round each figure: its own shape, tinted, laid a pixel out on four sides, then the
 * figure over it, one cell at a time so none reaches into the next. Painted once.
 */
export function rimSheets(sc: Phaser.Scene, foes: string[]) {
  for (const id of foes) {
    const { sheet, cell = 96 } = FOES[id];
    if (sc.textures.exists(sheet + '~r')) continue;
    const src = sc.textures.get(sheet).getSourceImage() as HTMLImageElement, W = src.width, H = src.height, shape = document.createElement('canvas');
    shape.width = W; shape.height = H;
    const s = shape.getContext('2d')!;
    for (const [mark, colour] of RIMS) {
      s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, W, H); s.drawImage(src, 0, 0);
      s.globalCompositeOperation = 'source-in'; s.fillStyle = colour; s.fillRect(0, 0, W, H);
      const t = sc.textures.createCanvas(sheet + mark, W, H)!, g = t.getContext();
      for (let y = 0, n = 0; y + cell <= H; y += cell) for (let x = 0; x + cell <= W; x += cell, n++) {
        g.save(); g.beginPath(); g.rect(x, y, cell, cell); g.clip();
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(shape, x, y, cell, cell, x + ox, y + oy, cell, cell);
        g.drawImage(src, x, y, cell, cell, x, y, cell, cell);
        g.restore();
        t.add(n, 0, x, y, cell, cell);
      }
      t.refresh();
    }
  }
}

/** Turn a foe the way it faces: its body stands off the middle of its cell, so its foot moves over with it. */
function face(f: Foe) {
  const c = f.kind.cell ?? 96, l = f.face < 0;
  f.img.setFlipX(l).setOrigin((l ? c - f.kind.ox : f.kind.ox) / c, f.kind.oy / c);
}

/** Nearer than this a foe comes straight at him. */
const ABREAST = 44;

export class Swarm {
  readonly list: Foe[] = [];
  /** The ground outside this ring is under water, and slows whoever wades it (dangers.ts). */
  flood: { x: number; y: number; r: number } | null = null;
  /** Live count (the pool keeps the dead). */
  count = 0;
  /** They stand still, and nearer than `r` to (x, y) they back away first: a monarch comes, or has fallen. */
  hold: { x: number; y: number; r: number } | null = null;
  /** What a third of the horde (and every raider) goes for instead of the hero: the caravan. */
  prey: { x: number; y: number } | null = null;
  /** Empty (-1) from the start: a relic can look for foes before the first step has filled it. */
  private head = new Int32Array(BUCKETS).fill(-1);
  private next = new Int32Array(MAX_FOES);
  /** The cell each foe was filed under: it may have stepped over a border since, and must still be found. */
  private cx = new Int32Array(MAX_FOES);
  private cy = new Int32Array(MAX_FOES);
  private shots: { img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; t: number; dmg: number }[] = [];

  constructor(private h: Horde) {
    for (let i = 0; i < MAX_FOES; i++) {
      const shadow = h.wl(h.add.image(0, 0, 'hz-shadow').setVisible(false).setAlpha(0.8));
      const img = h.wl(h.add.image(0, 0, 'foes-ashen', 0).setVisible(false));
      this.list.push({ i, kind: FOES.husk, id: 'husk', img, shadow, x: 0, y: 0, kx: 0, ky: 0, hp: 0, maxHp: 0, dmg: 0, speed: 0, xp: 0, r: 8, mass: 1, alive: false, elite: false, slowT: 0, slowK: 1, flashT: 0, atkT: 0, state: 0, st: 0, dx: 0, dy: 0, face: 1, animT: 0, hitBy: new Float32Array(12), hunts: false, cursed: false, riseT: 0, mdx: 0, mdy: 0, mt: 0, mv: 0, ms: 0, mp: 0, band: 0, more: 0, trait: '', ward: 0, doT: 0, ashT: 0 });
    }
    for (let i = 0; i < SHOTS; i++) this.shots.push({ img: h.wl(h.add.image(0, 0, 'hz-shot').setVisible(false).setBlendMode(Phaser.BlendModes.ADD)), x: 0, y: 0, vx: 0, vy: 0, t: -1, dmg: 0 });
  }

  /** A foe of `id` at (x, y), with health and damage for the stage; null when the pool is full. */
  spawn(id: string, x: number, y: number, hpMult: number, dmgMult: number, elite = false): Foe | null {
    const f = this.list.find((e) => !e.alive);
    if (!f) return null;
    const k = FOES[id] ?? FOES.husk;
    f.kind = k; f.id = id; f.x = x; f.y = y; f.kx = f.ky = 0;
    f.maxHp = f.hp = k.hp * hpMult * (elite ? 14 : 1);
    f.dmg = k.dmg * dmgMult * (elite ? 1.6 : 1);
    f.speed = k.speed * (0.9 + Math.random() * 0.2) * (elite ? 0.9 : 1);
    f.xp = k.xp * (elite ? 20 : 1);
    f.r = k.r * (elite ? 1.6 : 1); f.mass = k.mass * (elite ? 6 : 1);
    f.alive = true; f.elite = elite; f.slowT = 0; f.slowK = 1; f.flashT = 0;
    f.atkT = 1 + Math.random() * 2; f.state = 0; f.st = 0; f.face = 1; f.animT = Math.random();
    f.hitBy.fill(0);
    f.hunts = !elite && f.i % 3 === 0; f.cursed = false;
    f.riseT = f.mt = f.mv = f.ms = f.mp = f.mdx = f.mdy = 0; f.band = f.more = 0; f.trait = ''; f.ward = f.doT = f.ashT = 0;
    if (f.img.isCropped) f.img.setCrop();
    f.img.setFlipX(false);
    const scale = k.scale * (elite ? 1.6 : 1);
    const sheet = k.sheet + (elite ? '~g' : '~r');
    f.img.setTexture(this.h.textures.exists(sheet) ? sheet : k.sheet, k.row * 4).setOrigin(k.ox / (k.cell ?? 96), k.oy / (k.cell ?? 96)).setScale(scale).setVisible(true).setAlpha(1).clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    if (elite) f.img.setTint(0xffe2a0).setTintMode(Phaser.TintModes.MULTIPLY);
    f.shadow.setVisible(true).setScale(scale * 1.2 * (k.r / 9), scale * 1.1);
    this.count++;
    return f;
  }

  /** The same foe, climbing out of the ground where it is put. */
  raise(f: Foe) { f.riseT = RISE; f.img.setVisible(false); f.shadow.setVisible(false); }

  kill(f: Foe) {
    if (!f.alive) return;
    f.alive = false;
    f.img.setVisible(false); f.shadow.setVisible(false);
    this.count--;
  }

  /** The same, but it burns to ash where it stands. */
  burn(f: Foe) {
    if (!f.alive) return;
    const seen = f.img.visible && f.riseT <= 0;
    this.kill(f);
    if (seen) { f.ashT = ASH; f.st = f.img.scaleY; f.img.setVisible(true).setTint(0xffa860).setTintMode(Phaser.TintModes.FILL); }
  }
  /** Those burning: struck bright, then black, down to a third of their height, and gone (with reduced motion they only fade). */
  ashes(dt: number) {
    let n = 0;
    for (const f of this.list) {
      if (f.alive || f.ashT <= 0) continue;
      f.ashT -= dt;
      if (f.ashT <= 0) { f.img.setVisible(false); continue; }
      const u = 1 - f.ashT / ASH; n++;
      if (u > 0.2) f.img.setTint(0x2a2228).setTintMode(Phaser.TintModes.FILL);
      f.img.setAlpha(Math.min(1, (1 - u) * 2.2));
      if (!this.calm.matches) f.img.setScale(f.img.scaleX, f.st * (1 - 0.7 * u));
    }
    return n;
  }

  clear() {
    this.hold = null;
    for (const f of this.list) { if (f.alive) this.kill(f); if (f.ashT > 0) { f.ashT = 0; f.img.setVisible(false); } }
    for (const s of this.shots) { s.t = -1; s.img.setVisible(false); }
  }

  // ---------------------------------------------------------------- the spatial hash

  private bucket(x: number, y: number) { return (((Math.floor(x / CELL) * 73856093) ^ (Math.floor(y / CELL) * 19349663)) >>> 0) % BUCKETS; }

  private rebuild() {
    this.head.fill(-1);
    for (const f of this.list) {
      if (!f.alive) continue;
      const b = this.bucket(f.x, f.y);
      this.cx[f.i] = Math.floor(f.x / CELL); this.cy[f.i] = Math.floor(f.y / CELL); this.next[f.i] = this.head[b]; this.head[b] = f.i;
    }
  }

  /** Every live foe within `r` of (x, y), handed to `fn` (no allocation); `fn` returning true stops the search. */
  near(x: number, y: number, r: number, fn: (f: Foe, d2: number) => boolean | void) {
    const c0x = Math.floor((x - r) / CELL), c1x = Math.floor((x + r) / CELL), c0y = Math.floor((y - r) / CELL), c1y = Math.floor((y + r) / CELL), r2 = r * r;
    for (let cx = c0x; cx <= c1x; cx++) for (let cy = c0y; cy <= c1y; cy++) {
      let i = this.head[(((cx * 73856093) ^ (cy * 19349663)) >>> 0) % BUCKETS];
      while (i >= 0) {
        const f = this.list[i];
        // Buckets are shared by distant cells; the distance check settles it.
        if (f.alive && f.riseT <= 0 && this.cx[i] === cx && this.cy[i] === cy) {
          const d2 = (f.x - x) ** 2 + (f.y - y) ** 2;
          if (d2 <= r2 + f.r * f.r && fn(f, d2)) return;
        }
        i = this.next[i];
      }
    }
  }

  /** The live foe nearest (x, y) within `r`, or null. */
  nearest(x: number, y: number, r: number, skip?: (f: Foe) => boolean): Foe | null {
    let best: Foe | null = null, bd = Infinity;
    this.near(x, y, r, (f, d2) => { if (d2 < bd && !(skip && skip(f))) { bd = d2; best = f; } });
    return best;
  }

  // ---------------------------------------------------------------- the step

  update(dt: number, hx: number, hy: number, view: Phaser.Geom.Rectangle) {
    const h = this.h, far = Math.max(view.width, view.height) * 0.95, l = view.x - 10, r = view.right + 10, t = view.y - 10, b = view.bottom + 10;
    for (const f of this.list) {
      if (!f.alive) continue;
      if (f.riseT > 0) { f.riseT -= dt; f.animT += dt; if (f.riseT <= 0 && f.img.isCropped) f.img.setCrop(); continue; }
      const k = f.kind;
      const prey = this.prey && f.hunts && k.mode !== 'ranged' ? this.prey : null;
      let dx = (prey ? prey.x : hx) - f.x, dy = (prey ? prey.y : hy) - f.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      // A foe left far behind comes back on the far side, ahead of the hero: the field never empties.
      if (d > far && !f.elite && !prey && f.mt <= 0) {
        const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.2, rr = Math.max(view.width, view.height) * 0.62;
        f.x = hx + Math.cos(a) * rr; f.y = hy + Math.sin(a) * rr;
        continue;
      }
      f.slowT = Math.max(0, f.slowT - dt);
      if (this.hold) {
        const ox = f.x - this.hold.x, oy = f.y - this.hold.y, od = Math.hypot(ox, oy) || 1;
        f.state = 0;
        // Neither does one stay close enough to the hero to strike him the moment it ends.
        const near = this.hold.r > 0 && d < 70;
        if (od < this.hold.r || near) {
          let ax = near ? -dx : ox / od, ay = near ? -dy : oy / od;
          // Caught between the two, it goes out by the side.
          if (near && od < this.hold.r) { const wx = hx - this.hold.x, wy = hy - this.hold.y, side = (wx * oy - wy * ox < 0 ? -1.2 : 1.2) / (Math.hypot(wx, wy) || 1); ax -= wy * side; ay += wx * side; }
          const v = Math.max(46, f.speed) * 1.5 * dt; f.x += ax * v; f.y += ay * v; f.animT += dt;
        }
        f.face = dx > 0 ? 1 : -1; f.flashT = Math.max(0, f.flashT - dt); f.kx = f.ky = 0;
        continue;
      }
      // Out of sight it hurries: what the hero cannot see should not be a wait.
      const held = (f.slowT > 0 ? f.slowK : 1) * h.foeSpeed * (this.flood && k.mode !== 'drift' && h.dangers.wet(f.x, f.y) ? FLOOD.slow : 1), spd = f.speed * held * (f.x < l || f.x > r || f.y < t || f.y > b ? UNSEEN : 1);
      let mx = dx * spd, my = dy * spd;
      // Each comes in a little to its own side until it is near, so a chase is a wide front and not one heap.
      if (!prey && d > ABREAST) { const w = (((f.i * 0.618) % 1) - 0.5) * 1.5 * Math.min(1, (d - ABREAST) / 110); mx -= dy * spd * w; my += dx * spd * w; }
      f.atkT -= dt;
      if (f.mt > 0) {
        // In formation: straight on, whoever is in the way; a flock weaves as one body.
        f.mt -= dt;
        const v = f.mv * held, w = f.ms ? Math.cos(f.mt * 2.6 + f.mp) * f.ms * held : 0;
        mx = f.mdx * v - f.mdy * w; my = f.mdy * v + f.mdx * w;
      } else if (k.mode === 'ranged') {
        // Keep a bow-shot away, circling, and loose a shot now and then.
        const want = 120;
        if (d < want) { mx = -dx * spd * 0.7; my = -dy * spd * 0.7; }
        else if (d < want + 40) { mx = -dy * spd * 0.5; my = dx * spd * 0.5; }
        if (f.state === 0 && f.atkT <= 0 && d < 260) { f.state = 1; f.st = 0; }
        if (f.state === 1) {
          mx = my = 0; f.st += dt;
          if (f.st > 0.45) { this.shoot(f.x, f.y - 14 * k.scale, dx, dy, f.dmg); f.state = 0; f.atkT = 2.2 + Math.random() * 1.5; }
        }
      } else if (k.mode === 'lunge') {
        // Close in, crouch, then spring along a fixed line.
        if (f.state === 0 && f.atkT <= 0 && d < 110) { f.state = 1; f.st = 0; f.dx = dx; f.dy = dy; }
        if (f.state === 1) { mx = my = 0; f.st += dt; if (f.st > 0.4) { f.state = 2; f.st = 0; } }
        else if (f.state === 2) { f.st += dt; mx = f.dx * spd * 4.2; my = f.dy * spd * 4.2; if (f.st > 0.32) { f.state = 0; f.atkT = 1.8 + Math.random(); } }
      } else if (k.mode === 'drift') {
        // Fliers weave as they come.
        const w = Math.sin(h.time.now * 0.004 + f.i) * 0.8;
        mx += -dy * spd * w; my += dx * spd * w;
      }
      if (prey && d < 14) mx = my = 0;
      f.x += (mx + f.kx) * dt; f.y += (my + f.ky) * dt;
      const decay = Math.exp(-dt * 7);
      f.kx *= decay; f.ky *= decay;
      if (Math.abs(mx) > 2) f.face = mx > 0 ? 1 : -1;
      f.animT += dt;
      f.flashT = Math.max(0, f.flashT - dt);
    }
    this.rebuild();
    this.separate();
    const calm = this.calm.matches;
    for (const f of this.list) {
      if (!f.alive) continue;
      const k = f.kind;
      if (f.riseT > 0) { this.drawRise(f, calm); continue; }
      const frame = f.state === 1 ? 2 : f.state === 2 ? 3 : Math.floor(f.animT * (k.mode === 'drift' ? 6 : 8)) % 2;
      f.img.setFrame(k.row * 4 + frame).setPosition(Math.round(f.x), Math.round(f.y)).setDepth(f.y);
      if (f.img.flipX !== f.face < 0) face(f);
      if (f.flashT > 0) f.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else if (f.slowT > 0) f.img.setTint(0x9fd8ff).setTintMode(Phaser.TintModes.MULTIPLY);
      else if (f.cursed) f.img.setTint(0xff8ab0).setTintMode(Phaser.TintModes.MULTIPLY);
      else if (f.elite) f.img.setTint(0xffe2a0).setTintMode(Phaser.TintModes.MULTIPLY);
      else f.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      f.shadow.setPosition(Math.round(f.x), Math.round(f.y) + 1).setDepth(-40000 + f.y * 0.001);
    }
    this.updateShots(dt, hx, hy, view);
  }

  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** Head first out of the ground, cut off at the line of the earth; with reduced motion it only comes into view. */
  private drawRise(f: Foe, calm: boolean) {
    const k = f.kind, u = 1 - Math.max(0, f.riseT) / RISE, e = 1 - (1 - u) * (1 - u), cell = k.cell ?? 96, s = f.img.scaleY;
    face(f); f.img.setVisible(true).setDepth(f.y);
    f.shadow.setVisible(true).setPosition(Math.round(f.x), Math.round(f.y) + 1).setDepth(-40000 + f.y * 0.001);
    if (calm) { f.img.setAlpha(u).setPosition(Math.round(f.x), Math.round(f.y)); if (f.riseT - 1 / 60 <= 0) f.img.setAlpha(1); return; }
    const down = (1 - e) * Math.min(k.oy, 64);
    f.img.setCrop(0, 0, cell, k.oy - down).setPosition(Math.round(f.x) + (u < 0.8 ? Math.round(Math.sin(f.animT * 60)) : 0), Math.round(f.y + down * s));
  }

  /** Neighbours push apart a little each frame, heavier ones less. */
  private separate() {
    for (const f of this.list) {
      if (!f.alive) continue;
      this.near(f.x, f.y, f.r * 2, (o) => {
        if (o === f || o.i < f.i) return;
        let dx = o.x - f.x, dy = o.y - f.y;
        const d2 = dx * dx + dy * dy, min = f.r + o.r;
        if (d2 >= min * min) return;
        const d = Math.sqrt(d2) || 0.01;
        if (d2 === 0) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; }
        const push = (min - d) * 0.5, w = f.mass / (f.mass + o.mass);
        f.x -= (dx / d) * push * (1 - w); f.y -= (dy / d) * push * (1 - w);
        o.x += (dx / d) * push * w; o.y += (dy / d) * push * w;
      });
    }
  }

  // ---------------------------------------------------------------- shots

  shoot(x: number, y: number, dx: number, dy: number, dmg: number, speed = 115) {
    const s = this.shots.find((o) => o.t < 0);
    if (!s) return;
    s.x = x; s.y = y; s.vx = dx * speed; s.vy = dy * speed; s.t = 0; s.dmg = dmg;
    s.img.setVisible(true).setPosition(x, y).setScale(1.2);
  }

  /** Shots in flight: they hurt the hero on touch and fade after a few seconds. */
  private updateShots(dt: number, hx: number, hy: number, view: Phaser.Geom.Rectangle) {
    for (const s of this.shots) {
      if (s.t < 0) continue;
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      s.img.setPosition(s.x, s.y).setDepth(s.y + 20).setRotation(s.t * 8);
      if ((s.x - hx) ** 2 + (s.y - (hy - 12)) ** 2 < 100) { this.h.hurtHero(s.dmg); s.t = -1; }
      else if (s.t > 4 || !Phaser.Geom.Rectangle.Contains(view, s.x, s.y) && s.t > 1) s.t = -1;
      if (s.t < 0) s.img.setVisible(false);
    }
  }

  /** AUTO's look at the shots: how many would be on someone at (x, y) `ahead` seconds from now. */
  shotRisk(x: number, y: number, ahead: number) {
    let n = 0;
    for (const s of this.shots) if (s.t >= 0 && (s.x + s.vx * ahead - x) ** 2 + (s.y + s.vy * ahead - (y - 12)) ** 2 < 225) n++;
    return n;
  }

  /** Shots the hero's dash or a burst wipes away. */
  clearShots(x: number, y: number, r: number) {
    for (const s of this.shots) if (s.t >= 0 && (s.x - x) ** 2 + (s.y - y) ** 2 < r * r) { s.t = -1; s.img.setVisible(false); }
  }
}
