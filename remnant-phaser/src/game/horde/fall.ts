// A monarch's fall. What it leaves is settled at once (scenes/Horde.ts); this is what is seen: it stands spent, its crown
// breaks, and from where it fell the field is swept clean, each foe burning to ash as the sweep comes to it. The clock is
// the real one, so the slowed world does not hold it back.
import Phaser from 'phaser';
import { settings } from '../../classic/shim/settings';
import { WRECK, type HordeBoss } from './boss';
import type { Horde } from '../../scenes/Horde';

/** When the sweep sets out, how fast it goes (px a second), the latest it has reached everyone, and when the stage's card opens. */
export const FALL = { from: 0.4, speed: 700, by: 1.2, card: 2.8 };
const SHARDS = 18;
interface Shard { img: Phaser.GameObjects.Image; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; spin: number }

function shardTexture(sc: Phaser.Scene) {
  if (sc.textures.exists('hz-shard')) return;
  const t = sc.textures.createCanvas('hz-shard', 8, 11)!, g = t.getContext();
  const poly = (c: string, p: [number, number][]) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  poly('#3a2408', [[0, 11], [1, 3], [4, 0], [8, 5], [6, 11]]); poly('#d99a2c', [[1, 10], [2, 4], [4, 1], [7, 5], [5, 10]]); poly('#ffe9a0', [[2, 9], [3, 4], [4, 2], [4, 9]]);
  t.refresh();
}

export class Fall {
  private body: HordeBoss | null = null;
  private t = 0;
  private x = 0;
  private y = 0;
  private v: number = FALL.speed;
  private broken = false;
  private done: (() => void) | null = null;
  private shards: Shard[] = [];
  private ring: Phaser.GameObjects.Graphics;
  /** Foes swept in the last fall, and how many of them were seen to burn (for the checks). */
  swept = 0;
  burnt = 0;

  constructor(private h: Horde) {
    shardTexture(h);
    for (let i = 0; i < SHARDS; i++) this.shards.push({ img: h.wl(h.add.image(0, 0, 'hz-shard').setVisible(false)), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: -1, spin: 0 });
    this.ring = h.wl(h.add.graphics().setDepth(-18000));
  }

  /** The field is being swept: nothing on it harms or is harmed. */
  get live() { return !!this.done && this.t < FALL.by + 0.25; }

  begin(b: HordeBoss, done: () => void) {
    this.clear();
    this.body = b; this.x = b.x; this.y = b.y; this.t = 0; this.broken = false; this.done = done; this.swept = this.burnt = 0;
    let far = 0;
    for (const f of this.h.swarm.list) if (f.alive) far = Math.max(far, Math.hypot(f.x - b.x, f.y - b.y));
    this.v = Math.max(FALL.speed, far / (FALL.by - FALL.from));
    this.h.swarm.hold = { x: b.x, y: b.y, r: 0 };
  }

  /** Pieces of a broken crown (an elite leaves a few), thrown out and falling. */
  shatter(x: number, y: number, n: number, up = 46) {
    for (const s of this.shards) {
      if (n <= 0) break;
      if (s.t >= 0) continue;
      const a = n * 2.4, v = 46 + (n % 4) * 26;
      s.t = 0; s.x = x; s.y = y; s.z = up; s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v * 0.6; s.vz = 90 + (n % 3) * 34; s.spin = n % 2 ? 9 : -7; s.img.setVisible(true).setAlpha(1).setScale(up > 40 ? 1.1 : 0.8);
      n--;
    }
  }

  update(raw: number) {
    const h = this.h;
    this.pieces(raw);
    if (!this.done) return;
    this.t += raw;
    const t = this.t;
    if (this.body && !this.body.wreck(t, settings.reduceFlashes)) { this.body.destroy(); this.body = null; }
    if (t >= WRECK.crown && !this.broken) {
      this.broken = true; this.shatter(this.x, this.y + 1, 10, 78);
      h.arsenal.boom('vfx-impacts', 0, 6, this.x, this.y - 62, 0.35, 0.9); h.arsenal.boom('vfx-status', 32, 8, this.x, this.y + 8, 0.8, 1);
      h.light.flash(this.x, this.y - 30, 230, 0xffe0a0, 0.8, 0.9); h.sfx('shatter', 0.9);
    }
    // The sweep, as a ring of light along the ground.
    const g = this.ring.clear(), r = (t - FALL.from) * this.v;
    if (r > 0 && t < FALL.by + 0.3) {
      const k = Math.min(1, (FALL.by + 0.3 - t) * 3), flat = 0.8;
      if (!settings.reduceFlashes) g.lineStyle(26, 0xffb060, 0.16 * k).strokeEllipse(this.x, this.y, r * 2, r * 2 * flat, 64);
      g.lineStyle(7, 0xffc878, 0.4 * k).strokeEllipse(this.x, this.y, r * 2, r * 2 * flat, 64).lineStyle(2.5, 0xfff4d0, 0.9 * k).strokeEllipse(this.x, this.y, r * 2, r * 2 * flat, 64);
      const all = t >= FALL.by;
      for (const f of h.swarm.list) {
        // As the ring is drawn, a little flat: each burns as it is seen to pass.
        if (!f.alive || !(all || (f.x - this.x) ** 2 + ((f.y - this.y) / flat) ** 2 <= r * r)) continue;
        h.sweep(f); this.swept++; if (f.ashT > 0) this.burnt++;
      }
    }
    h.swarm.ashes(raw);
    if (t >= FALL.card) { const go = this.done; this.done = null; h.swarm.hold = null; g.clear(); go(); }
  }

  private pieces(dt: number) {
    for (const s of this.shards) {
      if (s.t < 0) continue;
      s.t += dt; s.vz -= 420 * dt; s.z += s.vz * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.z < 0) { s.z = 0; s.vz = s.vz < -50 ? -s.vz * 0.35 : 0; s.vx *= 0.5; s.vy *= 0.5; s.spin *= 0.4; }
      if (s.t > 1.8) { s.t = -1; s.img.setVisible(false); continue; }
      s.img.setPosition(s.x, s.y - s.z).setRotation(s.img.rotation + s.spin * dt).setAlpha(Math.min(1, (1.8 - s.t) * 2)).setDepth(s.y + 25);
    }
  }

  clear() {
    this.body?.destroy(); this.body = null; this.done = null; this.ring.clear();
    for (const s of this.shards) { s.t = -1; s.img.setVisible(false); }
  }
}
