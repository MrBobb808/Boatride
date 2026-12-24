// The Horde's light. The land lies dark at the rim of the view and lit where the hero stands; its lamps and fires throw
// their colour on the ground, and blows light it for a moment. One dark picture with a clear middle, and a fixed pool of
// soft glows added over the ground: no filter, no render texture, no per-pixel light, and nothing drawn over a figure (but on a
// moonless field), so the foes stay bright on it. At Low quality only the dark and the hero's lantern are left.
import Phaser from 'phaser';
import { settings } from '../../classic/shim/settings';
import { FrameBudget } from '../../../../remnant/src/core/frameBudget';
import type { Biome } from './defs';
import type { Terrain } from './ground';
import type { Horde } from '../../scenes/Horde';

/** All the glows there are: the hero's lantern, the nearest lamps, and the flashes. */
export const GLOWS = 16;
const LAMPS = 7, FLASH = 1 + LAMPS;
/** Over the ground and what lies flat on it; under the shadows, the gems, the marks and every figure. */
export const DARK_DEPTH = -49000, GLOW_DEPTH = -45000;
/** Over every figure in the world and under the numbers on it. */
const NIGHT_DEPTH = 79000, NIGHT = 0.68;
/** How far the hero's lantern reaches, in px. */
const LANTERN = 150;
/** The glow picture's radius. */
const R = 64;

function lightTextures(sc: Phaser.Scene) {
  if (sc.textures.exists('hz-dark')) return;
  const make = (key: string, size: number, stops: [number, number][]) => {
    const t = sc.textures.createCanvas(key, size, size)!, g = t.getContext(), f = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, a] of stops) f.addColorStop(at, `rgba(255,255,255,${a})`);
    g.fillStyle = f; g.fillRect(0, 0, size, size); t.refresh();
    // Stretched far past its size: smooth, not in steps.
    t.setFilter(Phaser.Textures.FilterMode.LINEAR);
  };
  make('hz-light', R * 2, [[0, 1], [0.2, 0.72], [0.45, 0.32], [0.72, 0.09], [1, 0]]);
  // White, tinted to the land's dark. Clear to a tenth of its half width, whole by a little over half, and whole to its corners.
  make('hz-dark', 256, [[0, 0], [0.1, 0], [0.27, 0.5], [0.41, 0.86], [0.56, 1], [1, 1]]);
}

interface Flash { t: number; dur: number; a: number; r: number }

export class FieldLight {
  readonly dark: Phaser.GameObjects.Image;
  /** The night over the figures too, on a moonless field alone. */
  readonly night: Phaser.GameObjects.Image;
  private nightA = 0;
  readonly glows: Phaser.GameObjects.Image[] = [];
  private flashes: Flash[] = [];
  private at = 0;
  private clock = 0;
  private budget = new FrameBudget();
  private land!: Biome;
  /** How dark the land lies, of its own depth: a dawn or an entrance moves it. */
  depth = 1;
  /** How far the lantern reaches, of its usual. */
  reach = 1;
  /** A moonless field: the hardship's share of the lantern's reach. The dark closes in with it, over the figures too. */
  veil = 1;

  constructor(private h: Horde) {
    lightTextures(h);
    this.dark = h.wl(h.add.image(0, 0, 'hz-dark').setDepth(DARK_DEPTH));
    this.night = h.wl(h.add.image(0, 0, 'hz-dark').setDepth(NIGHT_DEPTH).setTint(0x04050a).setVisible(false));
    for (let i = 0; i < GLOWS; i++) this.glows.push(h.wl(h.add.image(0, 0, 'hz-light').setBlendMode(Phaser.BlendModes.ADD).setDepth(GLOW_DEPTH).setVisible(false)));
    for (let i = FLASH; i < GLOWS; i++) this.flashes.push({ t: 1, dur: 0, a: 0, r: 0 });
  }

  /** The dark and the lantern only. */
  get low() { return settings.quality === 'low' || (settings.quality === 'auto' && this.budget.level >= 2); }

  set(b: Biome) { this.land = b; this.depth = 1; this.dark.setTint(b.dark); for (const f of this.flashes) f.t = f.dur = 0; }

  /** Light on the ground at (x, y) for a moment. */
  flash(x: number, y: number, r: number, colour: number, sec = 0.25, a = 0.8) {
    if (this.low) return;
    const i = this.at; this.at = (i + 1) % this.flashes.length;
    const f = this.flashes[i]; f.t = 0; f.dur = sec; f.r = r; f.a = a * (settings.reduceFlashes ? 0.4 : 1);
    this.glows[FLASH + i].setPosition(x, y).setTint(colour).setScale(r / R, (r / R) * 0.85);
  }

  update(dt: number, raw: number, terrain: Terrain, view: Phaser.Geom.Rectangle) {
    if (settings.quality === 'auto') this.budget.sample(raw, 0, settings.fps === '60');
    this.clock += dt;
    const { x, y } = this.h.hero, b = this.land, still = settings.reduceFlashes, low = this.low, T = this.clock;
    // Round, whatever the screen's shape: the picture is a square far wider than the view.
    const side = Math.max(view.width, view.height, 700) * 1.8 * (this.veil < 1 ? 0.72 : 1);
    this.dark.setPosition(x, y).setDisplaySize(side, side).setAlpha(Math.min(1, b.deep * this.depth));
    // It lifts a little while a monarch comes, so its arrival is seen; the marks on the ground can be read through it.
    const want = this.veil < 1 ? (this.h.hush ? 0.3 : NIGHT) * Math.min(1, this.depth) : 0;
    this.nightA += (want - this.nightA) * Math.min(1, dt * 4);
    this.night.setVisible(this.nightA > 0.01).setPosition(x, y).setDisplaySize(side, side).setAlpha(this.nightA);
    const l = LANTERN * this.reach * this.veil * (still ? 1 : 1 + 0.03 * Math.sin(T * 1.7));
    this.glows[0].setVisible(true).setPosition(x, y - 4).setTint(0xffd2a0).setScale(l / R, (l / R) * 0.85).setAlpha(0.3);
    let n = 1;
    if (!low) for (const m of terrain.marks) {
      if (!m.lamp || n > LAMPS) continue;
      const r = m.lamp.r;
      if (m.ax + r < view.x || m.ax - r > view.right || m.ay + r < view.y || m.ay - r > view.bottom) continue;
      const waver = still ? 1 : 0.92 + 0.05 * Math.sin(T * 7 + m.x) + 0.04 * Math.sin(T * 12.7 + m.y);
      this.glows[n++].setVisible(true).setPosition(m.ax, m.ay - 6).setTint(b.light).setScale((r / R) * waver, (r / R) * 0.85 * waver).setAlpha(0.62 * waver * Math.max(0, m.img.alpha * 1.6 - 0.6));
    }
    for (; n < FLASH; n++) this.glows[n].setVisible(false);
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i], g = this.glows[FLASH + i];
      f.t += dt;
      const on = f.t < f.dur && !low;
      g.setVisible(on);
      if (on) g.setAlpha(f.a * (1 - f.t / f.dur));
    }
  }
}
