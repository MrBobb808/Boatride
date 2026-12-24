// The marked dangers a monarch lays on the Horde's ground, pooled and drawn on one layer: a lane it (or its fire) runs
// down, a blast, a sweep of claws, a spore cloud that lingers, and a ring of fire with one gap. Each is marked before it
// harms, and its shape says what it is as well as its colour: a lane carries chevrons, a blast a closing ellipse with
// four ticks, a sweep its sector, a cloud a rim of spores, a ring the posts and dots of its way through.
// AUTO reads the same pool (`steer`): it walks the ways it could go forward in time and takes the one no danger meets.
import Phaser from 'phaser';
import type { Horde } from '../../scenes/Horde';

export type HazardKind = 'lane' | 'blast' | 'sweep' | 'cloud' | 'ring' | 'gap' | 'grave';
export interface Hazard {
  kind: HazardKind;
  alive: boolean;
  /** Seconds since it was marked; it strikes at `tell` and lasts `dur` after. */
  t: number; tell: number; dur: number;
  /** Where it is: a lane's near end, a centre for the rest. */
  x: number; y: number;
  /** A lane's (or a sweep's) direction, and a lane's length. */
  dx: number; dy: number; len: number;
  /** Half a lane's width; the radius of a blast, a sweep or a cloud. */
  r: number;
  /** A ring's gap: its bearing and half its angle. A blast shut in by clouds: the bearing of the way out, and a gap of 1. */
  a: number; gap: number;
  dmg: number;
  /** It has struck the hero (each strikes once; a cloud strikes for as long as they stand in it). */
  hit: boolean;
  /** Fire (Azkar's) or claw. */
  fire: boolean;
  /** AUTO never noticed it. */
  missed: boolean;
  /** A formation's mark (waves.ts): it says where they come and harms no one itself. */
  soft: boolean;
  /** A land's own danger (dangers.ts): it strikes foes too. What it is, where that changes how it is drawn. */
  both: boolean; look: string;
  /** It drifts (px a second), and what it strikes is slowed for so long. */
  vx: number; vy: number; cold: number;
}
/** The slot on Foe.hitBy for a land's danger, and what it takes of a common foe's health (a cloud, each half second). */
const SLOT = 9, SCALD = 0.6, CHOKE = 0.2;

/** Seen from above, the ground's circles are a little flat. */
const FLAT = 0.8;
/** A ring leaves the monarch's feet at this radius, grows this fast (px a second) and dies at the last. */
export const RING0 = 30, RINGV = 108, RINGMAX = 300;
/** A new cloud chokes only after this, so whoever stood under it can leave. */
const CLOUD_GRACE = 0.4;
/** A ring's last seconds, fading, when it no longer burns. */
const RINGOUT = 0.14;
const MAX = 40, CLOUDS = 26;
/** The ways AUTO weighs: sixteen bearings and standing still, looked at every tenth of a second ahead. */
const WAYS = 16, LOOK = 14, STEP = 0.1;

/** A formation's lane: its two edges, and the three rows of strokes down it. */
const EDGES = [-1, 1], ROWS = [-0.6, 0, 0.6];

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A cloud's picture: a murky bank with a dark edge and pale spores round its rim, so it reads on green ground too. */
export function hazardTextures(sc: Phaser.Scene) {
  if (sc.textures.exists('hz-spores')) return;
  const W = 100, H = 80, t = sc.textures.createCanvas('hz-spores', W, H)!, g = t.getContext();
  let s = 77;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const e = Math.hypot((x - 49) / 48, (y - 39) / 38), a = Math.atan2(y - 39, x - 49), edge = 0.94 + 0.05 * Math.sin(a * 7) + 0.03 * Math.sin(a * 13 + 1);
    if (e > edge) continue;
    const rim = e > edge - 0.09, n = r();
    g.fillStyle = rim ? 'rgba(20,34,10,0.85)' : n < 0.16 ? 'rgba(190,236,110,0.5)' : n < 0.5 ? 'rgba(112,160,48,0.5)' : 'rgba(66,96,30,0.55)';
    g.fillRect(x, y, 2, 2);
  }
  // The spores: pale beads round the rim, and a few pods within.
  const bead = (x: number, y: number, k: number) => { g.fillStyle = '#1c2a0e'; g.fillRect(x - k - 1, y - k - 1, k * 2 + 2, k * 2 + 2); g.fillStyle = '#e8ffb0'; g.fillRect(x - k, y - k, k * 2, k * 2); };
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; bead(Math.round(49 + Math.cos(a) * 43), Math.round(39 + Math.sin(a) * 34), i % 3 ? 1 : 2); }
  for (let i = 0; i < 7; i++) bead(Math.round(49 + (r() - 0.5) * 56), Math.round(39 + (r() - 0.5) * 42), 1);
  t.refresh();
}

export class Hazards {
  readonly list: Hazard[] = [];
  private g: Phaser.GameObjects.Graphics;
  private clouds: Phaser.GameObjects.Image[] = [];
  private dirty = false;
  private clock = 0;
  /** How long AUTO takes to see a new mark (the checks give it a slower eye). */
  react = 0.3;
  /** How often AUTO fails to notice one at all: it plays like a fair hand, not a perfect one. */
  lapse = 0.4;
  /** How many of each have struck the hero, for the checks. */
  readonly struck: Record<HazardKind, number> = { lane: 0, blast: 0, sweep: 0, cloud: 0, ring: 0, gap: 0, grave: 0 };

  constructor(private h: Horde) {
    hazardTextures(h);
    for (let i = 0; i < MAX; i++) this.list.push({ kind: 'blast', alive: false, t: 0, tell: 0, dur: 0, x: 0, y: 0, dx: 1, dy: 0, len: 0, r: 0, a: 0, gap: 0, dmg: 0, hit: false, fire: false, missed: false, soft: false, both: false, look: '', vx: 0, vy: 0, cold: 0 });
    this.g = h.wl(h.add.graphics().setDepth(-20000));
    for (let i = 0; i < CLOUDS; i++) this.clouds.push(h.wl(h.add.image(0, 0, 'hz-spores').setVisible(false).setDepth(-21000)));
  }

  get live() { let n = 0; for (const z of this.list) if (z.alive) n++; return n; }

  private take(kind: HazardKind, x: number, y: number, tell: number, dur: number, r: number, dmg: number) {
    // Full (it is sized for the most a monarch lays at once): the oldest makes room.
    let z = this.list[0];
    for (const o of this.list) { if (!o.alive) { z = o; break; } if (o.t > z.t) z = o; }
    z.kind = kind; z.alive = true; z.t = 0; z.tell = tell; z.dur = dur; z.x = x; z.y = y; z.r = r; z.dmg = dmg; z.hit = false; z.fire = z.soft = z.both = false; z.look = ''; z.vx = z.vy = z.cold = z.len = 0; z.gap = 0; z.missed = Math.random() < this.lapse;
    return z;
  }
  lane(x: number, y: number, dx: number, dy: number, len: number, half: number, tell: number, dur: number, dmg: number, fire = false) {
    const z = this.take('lane', x, y, tell, dur, half, dmg);
    z.dx = dx; z.dy = dy; z.len = len; z.fire = fire;
    return z;
  }
  blast(x: number, y: number, r: number, tell: number, dmg: number, fire = false) { const z = this.take('blast', x, y, tell, 0.12, r, dmg); z.fire = fire; return z; }
  sweep(x: number, y: number, dx: number, dy: number, r: number, half: number, tell: number, dmg: number) { const z = this.take('sweep', x, y, tell, 0.14, r, dmg); z.dx = dx; z.dy = dy; z.gap = half; return z; }
  cloud(x: number, y: number, r: number, tell: number, life: number, dmg: number) { return this.take('cloud', x, y, tell, life, r, dmg); }
  ring(x: number, y: number, a: number, gap: number, tell: number, dmg: number) { const z = this.take('ring', x, y, tell, (RINGMAX - RING0) / RINGV, 0, dmg); z.a = a; z.gap = gap; z.fire = true; return z; }

  /** Where a ring of foes will rise, and the way through it: a mark only. */
  gap(x: number, y: number, r: number, a: number, half: number, tell: number) { const z = this.take('gap', x, y, tell, 0.5, r, 0); z.a = a; z.gap = half; z.soft = true; return z; }

  /** Where the dead will climb out: a mark only. */
  grave(x: number, y: number, r: number, tell: number) { const z = this.take('grave', x, y, tell, 0.4, r, 0); z.soft = true; return z; }

  /** Take up everything that has not struck yet, and let the clouds thin (a monarch's change of heart). */
  lift() { for (const z of this.list) if (z.alive) { if (z.kind === 'cloud' && z.t >= z.tell) z.dur = Math.min(z.dur, z.t - z.tell + 0.4); else z.alive = false; } }
  clear() { for (const z of this.list) z.alive = false; }

  update(dt: number) {
    const hx = this.h.hero.x, hy = this.h.hero.y;
    this.clock += dt;
    let any = false;
    for (const z of this.list) {
      if (!z.alive) continue;
      const before = z.t < z.tell;
      z.t += dt;
      if (z.t >= z.tell + z.dur) { z.alive = false; continue; }
      any = true;
      if (z.vx || z.vy) { z.x += z.vx * dt; z.y += z.vy * dt; }
      if (before && z.t >= z.tell && z.kind === 'blast') this.h.arsenal.boom('vfx-impacts', 12, 6, z.x, z.y, 0.4, z.r / 62, z.look === 'ice' ? 0x9fe0ff : undefined);
      if (before && z.t >= z.tell && z.both) { this.h.light.flash(z.x, z.y, z.r * 2.4 + 30, z.look === 'ice' ? 0x9fdcff : this.h.biome.light, 0.4); if (z.kind === 'blast') { this.h.sfx(z.look === 'ice' ? 'stoneCrack' : 'fireBurst', 0.35); this.h.shake(0.0025, 140); } }
      if (z.both && z.t >= z.tell) this.scald(z);
      if (z.t >= z.tell && !z.soft && (!z.hit || z.kind === 'cloud') && this.touches(z, hx, hy, 0, 0) && this.h.hurtHero(z.dmg)) { z.hit = true; this.struck[z.kind]++; if (z.cold) this.h.chill(z.cold); }
    }
    if (any || this.dirty) this.draw();
    this.dirty = any;
  }

  /** A land's danger strikes what stands in it, whoever that is: each foe once, or every half second in a cloud. */
  private scald(z: Hazard) {
    const h = this.h, now = h.clock, cloud = z.kind === 'cloud';
    for (const f of h.swarm.list) {
      if (!f.alive || f.riseT > 0 || f.hitBy[SLOT] > now || !this.touches(z, f.x, f.y, 0, f.r * 0.5)) continue;
      f.hitBy[SLOT] = now + (cloud ? 0.5 : 1.2);
      if (z.cold) { f.slowT = z.cold; f.slowK = 0.45; }
      h.scald(f, cloud ? CHOKE : SCALD);
    }
  }

  /** Would `z` harm someone at (x, y), `ahead` seconds from now? `m` is a margin in px. */
  private touches(z: Hazard, x: number, y: number, ahead: number, m: number) {
    if (z.kind === 'gap' || z.kind === 'grave') return false;
    const t = z.t + ahead - z.tell;
    if (z.kind === 'lane') {
      const u = t / z.dur, soft = m * 0.012;
      if (u < -soft / z.dur || u > 1 + soft / z.dur) return false;
      const rx = x - z.x, ry = y - z.y, along = rx * z.dx + ry * z.dy, off = Math.abs(ry * z.dx - rx * z.dy);
      // What runs down the lane harms where it is, not where it has been, and never past the ends that are drawn.
      return off < z.r + m && along > -m && along < z.len + m && (z.soft ? along - u * z.len < 34 && u * z.len - along < 76 : Math.abs(along - u * z.len) < 30 + m * 2);
    }
    if (z.kind === 'ring') {
      // Its last breath, as it fades, harms no one.
      if (t < 0 || t > z.dur - RINGOUT) return false;
      const rx = x - z.x, ry = y - z.y, d = Math.hypot(rx, ry);
      // The gap is a few px kinder than it looks.
      return Math.abs(d - (RING0 + t * RINGV)) < 8 + m && Math.abs(wrap(Math.atan2(ry, rx) - z.a)) > z.gap + (4 - m * 1.6) / Math.max(20, d);
    }
    const ex = (x - z.x - z.vx * ahead) / (z.r + m), ey = (y - z.y - z.vy * ahead) / ((z.r + m) * FLAT);
    if (z.kind === 'cloud') return t > CLOUD_GRACE - m * 0.01 && t < z.dur && ex * ex + ey * ey < 1;
    if (t < -m * 0.012 || t > z.dur + m * 0.005) return false;
    if (z.kind === 'blast') return ex * ex + ey * ey < 1;
    const rx = x - z.x, ry = y - z.y, d = Math.hypot(rx, ry);
    return d < z.r + m && (d < 16 || Math.abs(wrap(Math.atan2(ry, rx) - Math.atan2(z.dy, z.dx))) < z.gap + m / d);
  }

  /** When what runs down lane `z` comes level with (x, y), in the lane's own seconds. */
  private passes(z: Hazard, x: number, y: number) { return z.tell + z.dur * Math.max(0, Math.min(1, ((x - z.x) * z.dx + (y - z.y) * z.dy) / z.len)); }

  /** The danger of being at (x, y) `ahead` seconds from now, from every mark AUTO has had time to see. */
  private risk(x: number, y: number, ahead: number) {
    let n = 0;
    for (const z of this.list) {
      if (!z.alive || z.missed || z.t < this.react || (z.hit && z.kind !== 'cloud')) continue;
      if (this.touches(z, x, y, ahead, 8)) n += z.kind === 'cloud' ? 0.5 : 1;
      // Better out of a marked place well before it strikes than just before.
      else if (z.kind !== 'ring' && z.t + ahead < z.tell && this.touches(z, x, y, z.kind === 'lane' ? this.passes(z, x, y) - z.t : z.tell - z.t + 0.05, 8)) n += 0.08;
    }
    return n;
  }

  /**
   * AUTO's walk among the marks: from (x, y), wishing to go (wx, wy), at `speed`. Each bearing is walked a second and a
   * half ahead; the way that meets the least danger wins, and among equals the one nearest the wish. The way through
   * the next ring pulls while it is still on its way. Writes the chosen way into `out` and returns the danger met in
   * the next quarter second even so (then it is worth a dash).
   */
  steer(x: number, y: number, wx: number, wy: number, speed: number, out: { x: number; y: number }) {
    const h = this.h, b = h.boss, n = Math.hypot(wx, wy);
    if (n > 0) { wx /= n; wy /= n; }
    let soon: Hazard | null = null, eta = 9;
    for (const z of this.list) {
      if (!z.alive || z.kind !== 'ring' || z.hit || z.missed || z.t < this.react) continue;
      const d = Math.hypot(x - z.x, y - z.y), left = z.tell - z.t + (d - RING0) / RINGV;
      if (d < RINGMAX - 5 && left > -0.1 && left < eta) { eta = left; soon = z; }
    }
    if (soon) {
      const at = Math.atan2(y - soon.y, x - soon.x), off = wrap(soon.a - at);
      if (Math.abs(off) > soon.gap * 0.5) { const s = Math.sign(off) * 2.5; wx += -Math.sin(at) * s; wy += Math.cos(at) * s; }
      else { wx += Math.cos(at) * 0.3; wy += Math.sin(at) * 0.3; }
    }
    // Shut in with a blast to come: out by the break, which no straight look ahead would find in time.
    for (const z of this.list) if (z.alive && z.kind === 'blast' && z.gap > 0 && z.t >= this.react && (x - z.x) ** 2 + ((y - z.y) / FLAT) ** 2 < 150 * 150) {
      const ox = z.x + Math.cos(z.a) * 185 - x, oy = z.y + Math.sin(z.a) * 185 * FLAT - y, d = Math.hypot(ox, oy) || 1;
      wx = (ox / d) * 4; wy = (oy / d) * 4;
    }
    let best = Infinity, bi = WAYS, near = 0;
    for (let i = 0; i <= WAYS; i++) {
      const a = (i / WAYS) * Math.PI * 2, vx = i < WAYS ? Math.cos(a) : 0, vy = i < WAYS ? Math.sin(a) : 0;
      // The wish, and a little for keeping on as it was going, so it does not dither between two ways.
      let cost = -(vx * wx + vy * wy) * 0.12 - (vx * out.x + vy * out.y) * 0.05, first = 0;
      for (let k = 1; k <= LOOK; k++) {
        const s = k * STEP, px = x + vx * speed * s, py = y + vy * speed * s;
        let q = this.risk(px, py, s);
        // The monarch's own body, and shots in the air.
        if (b?.alive && b.harms && (px - b.x) ** 2 + (py - b.y) ** 2 < 46 * 46) q += 0.8;
        if (k <= 8) q += h.swarm.shotRisk(px, py, s) * 0.7;
        if (!q) continue;
        if (k <= 2) first += q;
        // A danger met sooner weighs more: later there will be time to turn again.
        cost += q * (1.4 - k * 0.06);
      }
      if (cost < best) { best = cost; bi = i; near = first; }
    }
    // Clear all round: the wish itself, unrounded.
    const a = (bi / WAYS) * Math.PI * 2;
    if (bi === WAYS) { out.x = 0; out.y = 0; }
    else if (best <= 0 && n > 0 && !soon && Math.abs(wrap(a - Math.atan2(wy, wx))) < Math.PI / WAYS + 0.01) { out.x = wx; out.y = wy; }
    else { out.x = Math.cos(a); out.y = Math.sin(a); }
    return near;
  }

  // ---------------------------------------------------------------- drawing

  private draw() {
    const g = this.g.clear();
    let c = 0;
    for (const z of this.list) {
      if (!z.alive) continue;
      const u = Math.min(1, z.t / Math.max(0.01, z.tell)), after = z.t - z.tell;
      if (z.kind === 'lane') { if (z.soft) this.drawWay(g, z, u, after); else this.drawLane(g, z, u); }
      else if (z.kind === 'gap') this.drawGap(g, z, u, after);
      else if (z.kind === 'grave') this.drawGrave(g, z, u, after);
      else if (z.kind === 'ring') this.drawRing(g, z, u, after);
      else if (z.kind === 'sweep') {
        const a = Math.atan2(z.dy, z.dx);
        g.fillStyle(0xff3030, after >= 0 ? 0.5 : 0.1 + u * 0.12).slice(z.x, z.y, z.r, a - z.gap, a + z.gap).fillPath();
        g.fillStyle(0xff3030, 0.2).slice(z.x, z.y, z.r * u, a - z.gap, a + z.gap).fillPath();
        g.lineStyle(2, 0xffb0a0, 0.9).slice(z.x, z.y, z.r, a - z.gap, a + z.gap).strokePath();
        // Three claw strokes across it.
        g.lineStyle(3, 0xffe0d0, 0.35 + 0.5 * u);
        for (let i = -1; i <= 1; i++) { const q = z.r * (0.62 + i * 0.17); g.beginPath().arc(z.x, z.y, q, a - z.gap * 0.8, a - z.gap * 0.8 + z.gap * 1.6 * u).strokePath(); }
      } else {
        const devil = z.look === 'devil', embers = z.look === 'embers', spore = z.kind === 'cloud' && !devil && !embers, w = z.r * 2, hgt = w * FLAT;
        if (devil) {
          // Its foot on the ground, and the way it goes.
          g.fillStyle(0xf3e6c8, after < 0 ? 0.08 + 0.14 * u : 0.2).fillEllipse(z.x, z.y, w, hgt).lineStyle(2, 0xff8a60, after < 0 ? 0.9 : 0.6).strokeEllipse(z.x, z.y, w, hgt);
          const n = Math.hypot(z.vx, z.vy) || 1, dx = z.vx / n, dy = z.vy / n;
          g.lineStyle(3, 0xffe0d0, 0.7);
          for (let q = 0; q < 3; q++) { const e = z.r + 14 + q * 15 + ((this.clock * 30) % 15), cx = z.x + dx * e, cy = z.y + dy * e * FLAT; g.beginPath(); g.moveTo(cx - dx * 7 - dy * 8, cy - dy * 7 + dx * 8); g.lineTo(cx, cy); g.lineTo(cx - dx * 7 + dy * 8, cy - dy * 7 - dx * 8); g.strokePath(); }
        } else if (embers && after >= 0) {
          // Ground left burning: a bed of coals, and tongues of flame that lean and fall.
          const k = Math.min(1, (z.dur - after) * 2);
          g.fillStyle(0x5a1408, 0.55 * k).fillEllipse(z.x, z.y, w, hgt).fillStyle(0xff6a20, 0.3 * k).fillEllipse(z.x, z.y, w * 0.72, hgt * 0.72).lineStyle(1.5, 0xffa050, 0.8 * k).strokeEllipse(z.x, z.y, w, hgt);
          for (let i = 0; i < 6; i++) { const a = i * 1.047 + z.x, x = z.x + Math.cos(a) * z.r * 0.62, y = z.y + Math.sin(a) * z.r * 0.5, t = 9 + 5 * Math.sin(this.clock * 11 + i * 2); g.fillStyle(i % 2 ? 0xffa030 : 0xff6a20, 0.9 * k).fillTriangle(x - 4, y + 3, x + 4, y + 3, x + Math.sin(this.clock * 8 + i) * 2, y - t).fillStyle(0xfff0b0, 0.9 * k).fillTriangle(x - 2, y + 2, x + 2, y + 2, x, y - t * 0.45); }
        } else if (after < 0) {
          g.fillStyle(spore ? 0x9ed15a : 0xff3030, 0.1 + u * 0.22).fillEllipse(z.x, z.y, w * u, hgt * u);
          g.lineStyle(2, spore ? 0xe8ffb0 : 0xff8a60, 0.9).strokeEllipse(z.x, z.y, w, hgt);
          for (let i = 0; i < 4; i++) { const cx = i < 2 ? (i ? 1 : -1) : 0, cy = i < 2 ? 0 : i === 2 ? 1 : -1, k = z.r; g.lineBetween(z.x + cx * k, z.y + cy * k * FLAT, z.x + cx * k * 0.72, z.y + cy * k * 0.72 * FLAT); }
          if (z.look === 'fall') { const up = (1 - u) * 190, sx = z.x + (1 - u) * 46, sy = z.y - up; g.fillStyle(0xff6a20, 0.35).fillTriangle(sx - 5, sy, sx + 5, sy, sx + 16, sy - 40).fillStyle(0x2a1a14, 1).fillCircle(sx, sy, 7).fillStyle(0xffa040, 1).fillCircle(sx - 1, sy + 1, 5).fillStyle(0xfff0b0, 1).fillCircle(sx - 2, sy + 2, 2.4); }
          else if (z.look === 'ice') { g.lineStyle(2, 0xe8f8ff, 0.3 + 0.7 * u); for (let i = 0; i < 7; i++) { const a = i * 0.9 + z.x, q = z.r * u, mx = Math.cos(a + 0.25) * q * 0.55, my = Math.sin(a + 0.25) * q * 0.55 * FLAT; g.lineBetween(z.x, z.y, z.x + mx, z.y + my).lineBetween(z.x + mx, z.y + my, z.x + Math.cos(a) * q, z.y + Math.sin(a) * q * FLAT); } }
          // The pod on its way down.
          if (spore) { const up = (1 - u) * (1 - u) * 150; g.fillStyle(0x1c2a0e, 1).fillCircle(z.x, z.y - up - 4, 6).fillStyle(0xcdf078, 1).fillCircle(z.x, z.y - up - 4, 4); }
        } else if (spore && c < CLOUDS) {
          const left = z.dur - after, img = this.clouds[c++], grow = Math.min(1, 0.55 + after * 1.5), sway = 1 + Math.sin(this.clock * 2.4 + z.x) * 0.025;
          img.setVisible(true).setPosition(z.x, z.y).setScale((z.r / 48) * grow * sway, (z.r / 48) * grow * (2 - sway)).setAlpha(Math.min(0.92, left * 1.2));
        }
      }
    }
    for (; c < CLOUDS; c++) if (this.clouds[c].visible) this.clouds[c].setVisible(false);
  }

  /** The outline of the first `k` of a lane, as a path. */
  private lanePath(g: Phaser.GameObjects.Graphics, z: Hazard, k: number) {
    const px = -z.dy * z.r, py = z.dx * z.r, ex = z.dx * z.len * k, ey = z.dy * z.len * k;
    g.beginPath(); g.moveTo(z.x + px, z.y + py); g.lineTo(z.x + px + ex, z.y + py + ey); g.lineTo(z.x - px + ex, z.y - py + ey); g.lineTo(z.x - px, z.y - py); g.closePath();
  }
  private drawLane(g: Phaser.GameObjects.Graphics, z: Hazard, u: number) {
    const px = -z.dy * z.r, py = z.dx * z.r, live = z.t >= z.tell;
    g.fillStyle(0xff3030, live ? 0.3 : 0.12); this.lanePath(g, z, 1); g.fillPath();
    if (!live) { g.fillStyle(z.fire ? 0xff7a20 : 0xff3030, 0.2); this.lanePath(g, z, u); g.fillPath(); }
    g.lineStyle(2, z.fire ? 0xffb060 : 0xffa090, 0.9); this.lanePath(g, z, 1); g.strokePath();
    // Chevrons point the way it will come.
    g.lineStyle(3, 0xffe0d0, 0.35 + 0.45 * u);
    for (let s = 24 + ((this.clock * 60) % 38); s < z.len - 6; s += 38) {
      const cx = z.x + z.dx * s, cy = z.y + z.dy * s, k = 0.55;
      g.beginPath(); g.moveTo(cx + px * k - z.dx * 9, cy + py * k - z.dy * 9); g.lineTo(cx, cy); g.lineTo(cx - px * k - z.dx * 9, cy - py * k - z.dy * 9); g.strokePath();
    }
    if (z.look === 'bricks') this.drawBricks(g, z, u, live);
    if (live && z.fire) {
      // The fire itself, running down it.
      const f = Math.min(1, (z.t - z.tell) / z.dur) * z.len;
      for (let i = 0; i < 9; i++) {
        const s = f - i * 9; if (s < 0) break;
        const w = Math.sin(this.clock * 30 + i * 2.1) * z.r * 0.5, cx = z.x + z.dx * s - z.dy * w, cy = z.y + z.dy * s + z.dx * w, k = (1 - i / 10) * 17;
        g.fillStyle(i < 3 ? 0xfff0b0 : i < 6 ? 0xffa030 : 0xe04a18, 0.9 - i * 0.07).fillTriangle(cx - k * 0.5, cy + 4, cx + k * 0.5, cy + 4, cx, cy - k * 1.5);
      }
    }
  }

  /** A tower of brick coming down its lane: it leans at the near end, then its courses roll out along the ground. */
  private drawBricks(g: Phaser.GameObjects.Graphics, z: Hazard, u: number, live: boolean) {
    const front = live ? Math.min(1, (z.t - z.tell) / z.dur) * z.len : 0, n = live ? 34 : 14;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 5), side = ((i % 5) - 2) * z.r * 0.36 + Math.sin(i * 5.1) * 5, back = live ? row * 20 + (i % 3) * 6 : 0;
      if (live && front - back < 0) continue;
      const s = live ? front - back : 6 + Math.sin(this.clock * 40 + i) * u * 1.5, hop = live ? Math.abs(Math.sin(this.clock * 13 + i * 1.7)) * Math.max(0, 12 - row * 2) : row * 9, cx = z.x + z.dx * s - z.dy * side, cy = z.y + z.dy * s + z.dx * side - hop, k = row > 3 ? 0.55 : 1;
      if (live && row < 5) g.fillStyle(0xe0c89a, 0.22 * k).fillCircle(cx - z.dx * 12, cy + hop - z.dy * 12, 11);
      g.fillStyle(0x1d140c, k).fillRect(cx - 8, cy - 6, 16, 11).fillStyle(i % 3 ? 0xb07c46 : 0x946a3c, k).fillRect(cx - 7, cy - 5, 14, 9).fillStyle(0xe6bc84, k).fillRect(cx - 7, cy - 5, 14, 2);
    }
  }

  /** Earth cracking over a grave, with the light of it coming through. */
  private drawGrave(g: Phaser.GameObjects.Graphics, z: Hazard, u: number, after: number) {
    const k = after < 0 ? 1 : Math.max(0, 1 - after / z.dur), w = z.r * 2.2, q = z.r * 1.25;
    g.fillStyle(0x0c0912, (0.4 + 0.4 * u) * k).fillEllipse(z.x, z.y, w, q);
    g.lineStyle(2.5, 0xd8c4ff, (0.6 + 0.3 * Math.sin(this.clock * 14)) * k).strokeEllipse(z.x, z.y, w * (1 + 0.1 * (1 - u)), q * (1 + 0.1 * (1 - u)));
    g.lineStyle(2, 0xb48cff, (0.3 + 0.7 * u) * k);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + z.x, r = z.r * u; g.lineBetween(z.x + Math.cos(a) * r * 0.2, z.y + Math.sin(a) * r * 0.12, z.x + Math.cos(a + 0.2) * r, z.y + Math.sin(a + 0.2) * r * 0.58); }
    // How long until it opens.
    g.lineStyle(3, 0xffffff, 0.85 * k).beginPath().arc(z.x, z.y - 2, z.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - u)).strokePath();
  }

  /** A formation's lane: dust and pale strokes, never the red of what harms by itself. */
  private drawWay(g: Phaser.GameObjects.Graphics, z: Hazard, u: number, after: number) {
    const k = after < 0 ? 0.35 + 0.65 * u : Math.max(0, 1 - after / z.dur), px = -z.dy * z.r, py = z.dx * z.r;
    g.fillStyle(0xf3e6c8, 0.1 * k); this.lanePath(g, z, 1); g.fillPath();
    // Its two edges in long dashes, and rows of strokes running the way they will come.
    g.lineStyle(2, 0xf3e6c8, 0.75 * k);
    for (let s = 0; s < z.len; s += 22) { const e = Math.min(z.len, s + 13); for (const q of EDGES) g.lineBetween(z.x + px * q + z.dx * s, z.y + py * q + z.dy * s, z.x + px * q + z.dx * e, z.y + py * q + z.dy * e); }
    g.lineStyle(3, 0xfff6dc, 0.8 * k);
    for (let s = 14 + ((this.clock * 150) % 56); s < z.len; s += 56) for (const q of ROWS) {
      const cx = z.x + z.dx * s + px * q, cy = z.y + z.dy * s + py * q, w = 9;
      g.beginPath(); g.moveTo(cx - z.dx * w - z.dy * w * 0.8, cy - z.dy * w + z.dx * w * 0.8); g.lineTo(cx, cy); g.lineTo(cx - z.dx * w + z.dy * w * 0.8, cy - z.dy * w - z.dx * w * 0.8); g.strokePath();
    }
  }

  /** The ring about to rise, and its way out in pale light. */
  private drawGap(g: Phaser.GameObjects.Graphics, z: Hazard, u: number, after: number) {
    const k = after < 0 ? 0.3 + 0.7 * u : Math.max(0, 1 - after / z.dur), lo = z.a - z.gap, hi = z.a + z.gap, cm = Math.cos(z.a), sm = Math.sin(z.a);
    g.fillStyle(0xe8f6ff, 0.16 * k).slice(z.x, z.y, z.r + 34, lo, hi).fillPath();
    g.lineStyle(2.5, 0xe8f6ff, 0.8 * k).lineBetween(z.x + Math.cos(lo) * 60, z.y + Math.sin(lo) * 60, z.x + Math.cos(lo) * (z.r + 34), z.y + Math.sin(lo) * (z.r + 34)).lineBetween(z.x + Math.cos(hi) * 60, z.y + Math.sin(hi) * 60, z.x + Math.cos(hi) * (z.r + 34), z.y + Math.sin(hi) * (z.r + 34));
    for (let q = 74 + ((this.clock * 60) % 34); q < z.r + 26; q += 34) { const x = z.x + cm * q, y = z.y + sm * q; g.beginPath(); g.moveTo(x - cm * 8 - sm * 9, y - sm * 8 + cm * 9); g.lineTo(x, y); g.lineTo(x - cm * 8 + sm * 9, y - sm * 8 - cm * 9); g.strokePath(); }
    // Broken earth where each will stand.
    const span = Math.PI * 2 - z.gap * 2, n = 18;
    for (let i = 0; i < n; i++) { const a = hi + ((i + 0.5) / n) * span, x = z.x + Math.cos(a) * z.r, y = z.y + Math.sin(a) * z.r, w = 5 + 9 * u; g.fillStyle(0x07060a, 0.55 * k).fillEllipse(x, y, w * 2, w).fillStyle(0xffa070, 0.7 * k * (0.6 + 0.4 * Math.sin(this.clock * 20 + i))).fillEllipse(x, y, w, w * 0.4); }
  }

  private drawRing(g: Phaser.GameObjects.Graphics, z: Hazard, u: number, after: number) {
    const lo = z.a - z.gap, hi = z.a + z.gap, c0 = Math.cos(lo), s0 = Math.sin(lo), c1 = Math.cos(hi), s1 = Math.sin(hi), far = RINGMAX;
    // The way through, in pale dots out from the monarch on either side, with arrows down the middle.
    g.fillStyle(0xe8f6ff, after < 0 ? 0.45 + 0.4 * u : 0.55);
    const from = after < 0 ? RING0 : RING0 + after * RINGV;
    for (let q = from; q < far; q += 18) { g.fillCircle(z.x + c0 * q, z.y + s0 * q, 2.2); g.fillCircle(z.x + c1 * q, z.y + s1 * q, 2.2); }
    if (after < 0) {
      const cm = Math.cos(z.a), sm = Math.sin(z.a);
      g.lineStyle(3, 0xe8f6ff, 0.35 + 0.5 * u);
      for (let q = 62 + ((this.clock * 40) % 44); q < far - 40; q += 44) { const x = z.x + cm * q, y = z.y + sm * q; g.beginPath(); g.moveTo(x - cm * 8 - sm * 9, y - sm * 8 + cm * 9); g.lineTo(x, y); g.lineTo(x - cm * 8 + sm * 9, y - sm * 8 - cm * 9); g.strokePath(); }
      g.lineStyle(4, 0xff5a20, 0.3 + 0.6 * u).beginPath().arc(z.x, z.y, RING0 + 6 * Math.sin(this.clock * 18), hi, lo + Math.PI * 2).strokePath();
      return;
    }
    const R = RING0 + after * RINGV, fade = Math.min(1, (z.dur - after) * 3);
    for (let i = 0; i < 3; i++) g.lineStyle(i === 0 ? 14 : i === 1 ? 6 : 2.5, i === 0 ? 0xd83a10 : i === 1 ? 0xff9030 : 0xfff0b0, (i === 0 ? 0.4 : 0.9) * fade).beginPath().arc(z.x, z.y, R, hi, lo + Math.PI * 2).strokePath();
    // Tongues of flame along it, tallest at the gap's two posts.
    const span = Math.PI * 2 - z.gap * 2, n = Math.min(44, Math.floor((span * R) / 20));
    for (let i = 0; i <= n; i++) {
      const a = hi + (i / n) * span, x = z.x + Math.cos(a) * R, y = z.y + Math.sin(a) * R, post = i === 0 || i === n, k = post ? 24 : 10 + 6 * Math.sin(this.clock * 16 + i * 2.3);
      g.fillStyle(post ? 0xfff0b0 : i % 2 ? 0xffa030 : 0xff6a20, fade).fillTriangle(x - (post ? 6 : 5), y + 4, x + (post ? 6 : 5), y + 4, x, y - k);
    }
  }

  destroy() { this.g.destroy(); for (const c of this.clouds) c.destroy(); }
}
