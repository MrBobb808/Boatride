// The gate of the Rest, seen from the field. A run begins with it at the hero's back, the last of the people going in
// under its lamps, and a cloud of dust at the far edge; and a run that is held ends at it, the dark lifting and those
// he brought through going in. Painted once; every figure is from a fixed pool.
import Phaser from 'phaser';
import { sfx } from '../../../../remnant/src/audio/audio';
import { PROPS } from '../ccProps';
import { settings } from '../../classic/shim/settings';
import { GLOW_DEPTH } from './light';
import type { Horde } from '../../scenes/Horde';

/** Reduce motion. */
const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How long he stands before it as a run begins, and how long the dawn is; both short with Reduce motion. */
export const OPENING_T = 2.2, DAWN_T = 2.5, CALM_T = 0.6;
/** How far behind him it stands. */
const BACK = 90, NEAR = 76;
const FOLK = 8, DUST = 7;
const W = 268, H = 96;

function gateTexture(sc: Phaser.Scene) {
  if (sc.textures.exists('hz-gate')) return;
  // Two frames: open with the light of the houses in it, and shut.
  const t = sc.textures.createCanvas('hz-gate', W * 2, H)!, g = t.getContext();
  const P = (c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  let q = 90210; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  for (let f = 0; f < 2; f++) {
    g.save(); g.translate(f * W, 0);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(W / 2, H - 5, W / 2 - 4, 5, 0, 0, Math.PI * 2); g.fill();
    // Sharpened logs, shorter toward the ends.
    for (let x = 4; x < W - 10; x += 9) {
      const off = Math.abs(x + 4 - W / 2); if (off < 30) continue;
      const top = 26 + off * 0.1 + r() * 6, body = ['#6b4a30', '#5c3f29', '#765338'][Math.floor(r() * 3)];
      P('#17100b', x - 1, top + 3, 11, H - 9 - top); P(body, x, top + 5, 9, H - 13 - top); P('#a27a50', x, top + 5, 2, H - 14 - top); P('#3c2818', x + 7, top + 5, 2, H - 13 - top);
      for (let i = 0; i < 5; i++) { P('#17100b', x - 1 + i, top + 3 - i * 1.6, 11 - i * 2, 2); P(i > 2 ? '#e2c08a' : '#b98d5c', x + i, top + 4 - i * 1.6, 9 - i * 2, 2); }
      for (let i = 0; i < 4; i++) P('#3c2818', x + 2 + r() * 5, top + 10 + r() * 40, 1, 3);
    }
    for (const y of [48, 74]) { P('#17100b', 4, y - 1, W - 8, 6); P('#8a6038', 5, y, W - 10, 4); P('#b98d5c', 5, y, W - 10, 1); P('#17100b', W / 2 - 30, y - 1, 60, 6); }
    // The way in.
    const cx = W / 2;
    if (!f) {
      const s = g.createLinearGradient(0, 30, 0, H - 6); s.addColorStop(0, '#3a2016'); s.addColorStop(0.55, '#b8662c'); s.addColorStop(1, '#ffd691'); g.fillStyle = s; g.fillRect(cx - 24, 28, 48, H - 34);
      // Roofs within, and a lit window.
      P('#2a1710', cx - 22, 42, 20, 14); for (let i = 0; i < 8; i++) P('#2a1710', cx - 22 + i, 42 - i * 1.2, 20 - i * 2, 2); P('#ffe6a8', cx - 15, 47, 4, 5); P('#2a1710', cx + 5, 46, 16, 11); for (let i = 0; i < 6; i++) P('#2a1710', cx + 5 + i, 46 - i * 1.2, 16 - i * 2, 2); P('#ffe6a8', cx + 11, 50, 3, 4);
      // Its two leaves, swung back.
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { const x = side < 0 ? cx - 24 + i * 2 : cx + 22 - i * 2; P(i === 3 ? '#17100b' : i % 2 ? '#6b4a30' : '#8a6038', x, 30 + i * 2, 2, H - 36 - i * 2); }
    } else {
      for (let i = 0; i < 6; i++) { const x = cx - 24 + i * 8; P('#17100b', x, 28, 8, H - 34); P(i % 2 ? '#6b4a30' : '#7a5538', x + 1, 29, 6, H - 36); P('#a27a50', x + 1, 29, 1, H - 36); }
      for (const y of [38, 62]) { P('#17100b', cx - 24, y, 48, 6); P('#8d8d99', cx - 23, y + 1, 46, 3); for (let x = cx - 20; x < cx + 22; x += 8) P('#d6d6e2', x, y + 2, 1, 1); }
      P('#17100b', cx - 26, 50, 52, 8); P('#8a6038', cx - 25, 51, 50, 5); P('#b98d5c', cx - 25, 51, 50, 1);
    }
    // Posts, a lintel, and the cloth over it.
    for (const x of [cx - 34, cx + 24]) { P('#17100b', x - 1, 10, 12, H - 16); P('#5c3f29', x, 11, 10, H - 18); P('#a27a50', x, 11, 3, H - 18); P('#33210f', x + 8, 11, 2, H - 18); P('#17100b', x - 3, 7, 16, 5); P('#b98d5c', x - 2, 8, 14, 3); }
    P('#17100b', cx - 40, 17, 80, 11); P('#7a5538', cx - 39, 18, 78, 9); P('#b98d5c', cx - 39, 18, 78, 2); P('#3c2818', cx - 39, 25, 78, 2);
    P('#17100b', cx - 11, 20, 22, 21); P('#2f5c7a', cx - 10, 21, 20, 17); P('#4a86a8', cx - 10, 21, 20, 3); for (let i = 0; i < 5; i++) P('#2f5c7a', cx - 10 + i * 4, 38, 2, 3);
    P('#f6dea0', cx - 1, 25, 2, 11); P('#f6dea0', cx - 5, 29, 10, 2);
    g.restore();
    t.add(f, 0, f * W, 0, W, H);
  }
  t.refresh();
}

interface Walker { img: Phaser.GameObjects.Image; shade: Phaser.GameObjects.Image; x: number; y: number; wait: number; v: number; look: number }

export class RestGate {
  private wall: Phaser.GameObjects.Image;
  private lamps: Phaser.GameObjects.Image[] = [];
  private glows: Phaser.GameObjects.Image[] = [];
  private folk: Walker[] = [];
  private dust: Phaser.GameObjects.Image[] = [];
  private warm: Phaser.GameObjects.Rectangle;
  private mode: 'none' | 'field' | 'dawn' = 'none';
  private t = 0;
  private x = 0; private y = 0;
  private a = 0;
  private blown = false;
  private calm = false;

  constructor(private h: Horde) {
    gateTexture(h);
    this.wall = h.wl(h.add.image(0, 0, 'hz-gate', 0).setOrigin(0.5, 1).setVisible(false));
    for (let i = 0; i < 2; i++) {
      this.lamps.push(h.wl(h.add.image(0, 0, PROPS, 'town-5').setOrigin(0.5, 1).setVisible(false).setScale(0.85)));
      this.glows.push(h.wl(h.add.image(0, 0, 'hz-light').setBlendMode(Phaser.BlendModes.ADD).setDepth(GLOW_DEPTH).setTint(0xffb060).setVisible(false)));
    }
    for (let i = 0; i < FOLK; i++) this.folk.push({ img: h.wl(h.add.image(0, 0, 'hz-folk', 0).setOrigin(0.5, 1).setVisible(false)), shade: h.wl(h.add.image(0, 0, 'glow').setTint(0).setAlpha(0.5).setScale(0.3, 0.1).setDepth(-39999).setVisible(false)), x: 0, y: 0, wait: 0, v: 0, look: i % 3 });
    for (let i = 0; i < DUST; i++) this.dust.push(h.wl(h.add.image(0, 0, 'hz-light').setVisible(false)));
    this.warm = h.ul(h.add.rectangle(0, 0, 8, 8, 0xffd9a0).setOrigin(0).setAlpha(0).setDepth(-10).setVisible(false));
  }

  /** Sideways it stands a little nearer, clear of the clock. */
  private get back() { return this.h.span.w > this.h.span.h ? NEAR : BACK; }

  /** The gate is on the field, or the dawn is under way. */
  get up() { return this.mode !== 'none'; }

  private readonly spot = { x: 0, y: 0 };
  private stand(x: number, y: number, mode: 'field' | 'dawn') {
    this.spot.x = x; this.spot.y = y; this.h.terrain.clearing = this.spot;
    this.calm = calmMotion(); this.mode = mode; this.t = 0; this.x = x; this.y = y; this.blown = false; this.a = mode === 'field' ? 1 : 0;
    // Under every figure: a foe on it stands before it.
    this.wall.setVisible(true).setFrame(0).setPosition(x, y).setDepth(y - 70);
    this.lamps.forEach((o, i) => { const lx = x + (i ? 56 : -56); o.setVisible(true).setPosition(lx, y + 9).setDepth(y + 9); this.glows[i].setVisible(settings.quality !== 'low').setPosition(lx, y + 4).setScale(1.9, 1.5); });
    for (const f of this.folk) { f.img.setVisible(false); f.shade.setVisible(false); f.v = 0; }
    for (const d of this.dust) d.setVisible(false);
  }

  /** The run begins: the gate at his back. */
  open(x: number, y: number) {
    this.stand(x, y - this.back, 'field');
    const from = [[-74, 34], [52, 40], [-34, 26]];
    for (let i = 0; i < 3; i++) this.walk(this.folk[i], from[i][0], from[i][1], i * 0.1, 1.7);
    if (this.calm) return;
    const s = this.h.span;
    this.dust.forEach((d, i) => d.setVisible(true).setPosition(x + ((i / (DUST - 1)) - 0.5) * s.w * 1.15, y + s.h / 2 + 6 + (i % 2) * 12).setTint(i % 2 ? 0xa8947c : 0x7a6856).setAlpha(0).setDepth(80000 + i));
  }

  /** The run is held: the dark lifts, and they go in. */
  dawn(x: number, y: number) {
    this.stand(x, y - this.back, 'dawn');
    for (let i = 0; i < FOLK; i++) { const side = i % 2 ? 1 : -1, row = Math.floor(i / 2); this.walk(this.folk[i], side * (64 + row * 30), 30 + (row % 2) * 20 + i * 2, 0.1 + row * 0.1, DAWN_T - 0.5); }
    this.warm.setVisible(true).setAlpha(0).setPosition(0, 0).setSize(this.h.scale.width, this.h.scale.height);
  }

  private walk(f: Walker, dx: number, dy: number, wait: number, time: number) {
    f.x = this.x + dx; f.y = this.y + dy; f.wait = wait; f.v = Math.hypot(dx, dy) / Math.max(0.3, time - wait);
    f.img.setVisible(true).setPosition(f.x, f.y).setAlpha(1).setFrame(f.look * 4).setFlipX(dx > 0).setDepth(f.y); f.shade.setVisible(true).setPosition(f.x, f.y - 1);
  }

  hide() {
    this.mode = 'none'; this.h.terrain.clearing = null;
    for (const o of [this.wall, this.warm, ...this.lamps, ...this.glows, ...this.dust]) o.setVisible(false);
    for (const f of this.folk) { f.img.setVisible(false); f.shade.setVisible(false); }
  }

  update(dt: number) {
    if (this.mode === 'none') return;
    const h = this.h, calm = this.calm, was = this.t; this.t += dt;
    if (this.mode === 'dawn') {
      const u = Math.min(1, this.t / (calm ? CALM_T : DAWN_T)), k = u * u * (3 - 2 * u);
      this.a = Math.min(1, this.t / (calm ? CALM_T : 0.5)); h.light.depth = 1 - 0.92 * k; h.light.reach = 1 + k;
      const { width, height } = this.h.scale;
      // The phone may be turned while the sky lightens.
      if (this.warm.width !== width || this.warm.height !== height) this.warm.setSize(width, height);
      this.warm.setAlpha(0.18 * k);
    } else {
      // The horn, then the dust at the far edge rolls in; the leaves shut behind the last of them.
      if (was < 1 && this.t >= 1) sfx('horn', { vol: 0.6 });
      if (!this.blown && this.t >= OPENING_T - 0.1) { this.blown = true; this.wall.setFrame(1); sfx('door', { vol: 0.5 }); }
      this.dust.forEach((d, i) => { const u = Math.min(1, this.t / 3.4), a = u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65; d.setAlpha(Math.max(0, a) * 0.5).setScale(1.1 + u * 1.5 + (i % 3) * 0.3, 0.7 + u * 0.8); d.y -= dt * (16 + (i % 3) * 9); if (u >= 1) d.setVisible(false); });
      // He has left it behind, or the fight has come to it: it fades into the dark.
      const far = Math.hypot(h.hero.x - this.x, h.hero.y - this.y) > 190;
      if (this.t > 7 || far) this.a = Math.max(0, this.a - dt / 1.2);
      if (this.a <= 0) { this.hide(); return; }
    }
    // Whoever stands behind it is seen through it.
    const a = this.a, hid = h.hero.y < this.y && h.hero.y > this.y - 90 && Math.abs(h.hero.x - this.x) < W / 2;
    this.wall.setAlpha(a * (hid ? 0.4 : 1)); for (const o of this.lamps) o.setAlpha(a);
    for (const o of this.glows) o.setAlpha(a * 0.55 * (settings.reduceFlashes || calm ? 1 : 0.94 + 0.06 * Math.sin(this.t * 6)));
    for (const f of this.folk) {
      if (!f.img.visible) continue;
      if (calm) { f.img.setAlpha(a); f.shade.setAlpha(a * 0.5); if (this.mode === 'field' && this.t > OPENING_T) { f.img.setVisible(false); f.shade.setVisible(false); } continue; }
      if ((f.wait -= dt) > 0) { f.img.setAlpha(a); continue; }
      const dx = this.x - f.x, dy = this.y + 1 - f.y, d = Math.hypot(dx, dy), s = Math.min(d, f.v * dt);
      if (d > 0.5) { f.x += (dx / d) * s; f.y += (dy / d) * s; }
      f.img.setPosition(Math.round(f.x), Math.round(f.y)).setDepth(f.y).setFlipX(dx < 0).setFrame(f.look * 4 + (Math.floor(this.t * 8) % 4)).setAlpha(a * Math.min(1, d / 12)); f.shade.setPosition(f.x, f.y - 1).setAlpha(0.5 * a * Math.min(1, d / 12));
      if (d <= 0.5) { f.img.setVisible(false); f.shade.setVisible(false); }
    }
  }
  /** The dawn is whole. */
  get risen() { return this.mode === 'dawn' && this.t >= (this.calm ? CALM_T : DAWN_T); }
}
