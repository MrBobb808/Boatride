// The front of the wall he keeps: the lit edge of the walk, a parapet with a lamp in each gap, and courses of stone below
// (the skill bar floats over them). Painted in code from the place's own ground colours into one canvas, painted again at
// each gate, so a gate costs one upload and nothing per frame. The lamps are the watch's own count: one burns for each
// Ascension, twelve at most (`lampsLit`).
import type Phaser from 'phaser';

/** Units of wall seen under the floor line, and the canvas behind them (deeper and wider, so a shake never shows an edge). */
export const WALL_SEEN = 46;
const W = 332, H = 60, OVER = 16;
/** A lamp stands in every gap of the parapet, this far apart. */
const PERIOD = 25, LAMPS = 12;
const KEY = 'wt-wall', FLAME = 'wt-flame';

type Rgb = [number, number, number];
const rgb = (c: number): Rgb => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: Rgb) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const WHITE: Rgb = [255, 244, 224], BLACK: Rgb = [4, 4, 10];
/** The same stones every time: a small hash in place of chance. */
const hash = (a: number, b: number) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };

export class WallFront {
  private img: Phaser.GameObjects.Image;
  private lamps: { glow: Phaser.GameObjects.Image; flame: Phaser.GameObjects.Image }[] = [];
  private t = 0;
  lit = -1;

  constructor(private sc: Phaser.Scene, private floor: number) {
    if (!sc.textures.exists(KEY)) sc.textures.createCanvas(KEY, W, H);
    if (!sc.textures.exists(FLAME)) {
      const f = sc.textures.createCanvas(FLAME, 5, 8)!, c = f.getContext();
      c.fillStyle = '#ff9a3c'; c.fillRect(1, 2, 3, 5); c.fillRect(0, 4, 5, 3); c.fillRect(2, 0, 1, 3);
      c.fillStyle = '#ffe9a8'; c.fillRect(1, 4, 3, 3); c.fillRect(2, 3, 1, 2);
      f.refresh();
    }
    this.img = sc.add.image(-OVER, floor, KEY).setOrigin(0, 0).setDepth(7);
    for (let i = 0; i < LAMPS; i++) {
      const x = this.lampX(i);
      this.lamps.push({
        glow: sc.add.image(x, floor + 11, 'glow').setTint(0xffa850).setBlendMode('ADD').setScale(0.62, 0.5).setAlpha(0.42).setDepth(7.1).setVisible(false),
        flame: sc.add.image(x, floor + 14, FLAME).setOrigin(0.5, 1).setDepth(7.2).setVisible(false),
      });
    }
  }

  /** Where the `i`th lamp stands (0 to 11). */
  lampX(i: number) { return PERIOD / 2 + i * PERIOD; }

  /** Paint the wall in a place's ground colours (scenes.ts `ground`: the fill, and the lit edge). */
  build(ground: [number, number]) {
    const tex = this.sc.textures.get(KEY) as Phaser.Textures.CanvasTexture, c = tex.getContext();
    const lo = rgb(ground[0]), hi = rgb(ground[1]);
    const face = mix(lo, hi, 0.5), dark = mix(lo, BLACK, 0.45), joint = mix(lo, BLACK, 0.7), edge = mix(hi, WHITE, 0.42);
    const box = (x: number, y: number, w: number, h: number, col: Rgb) => { c.fillStyle = css(col); c.fillRect(x, y, w, h); };
    box(0, 0, W, H, joint);
    // The walk: a lit lip, then its flags, darker toward the parapet's foot.
    box(0, 0, W, 1, edge); box(0, 1, W, 1, mix(hi, WHITE, 0.12));
    for (let x = -4, i = 0; x < W; i++) {
      const w = 17 + Math.floor(hash(i, 1) * 13);
      box(x, 2, w - 1, 6, mix(face, hi, 0.12 + hash(i, 2) * 0.22)); box(x, 2, w - 1, 1, mix(face, WHITE, 0.14)); box(x, 7, w - 1, 1, dark);
      x += w;
    }
    // The parapet: a merlon between each pair of gaps, lit from above and from the left.
    for (let i = -1; i <= LAMPS; i++) {
      const gap = OVER + i * PERIOD + PERIOD / 2, x = Math.round(gap + 5), w = PERIOD - 10;
      box(Math.round(gap - 5), 9, 10, 9, dark);
      box(x, 9, w, 9, mix(face, hi, 0.1)); box(x, 9, w, 1, mix(hi, WHITE, 0.24)); box(x, 10, 1, 8, mix(face, WHITE, 0.16)); box(x + w - 1, 10, 1, 8, dark);
      if (hash(i, 5) > 0.55) box(x + 4 + Math.floor(hash(i, 6) * 6), 12, 3, 1, joint);
      // The lamp's iron: a bowl on a foot, there whether it burns or not.
      const lx = Math.round(gap) - 3;
      box(lx, 14, 7, 2, mix(hi, BLACK, 0.25)); box(lx, 14, 7, 1, mix(hi, WHITE, 0.2)); box(lx + 2, 16, 3, 2, mix(hi, BLACK, 0.5));
    }
    // The ledge under it, then the courses, each stone its own tone, darker as the wall goes down.
    box(0, 18, W, 1, mix(hi, WHITE, 0.16)); box(0, 19, W, 2, face); box(0, 21, W, 1, joint);
    for (let r = 0; r < 4; r++) {
      const y = 22 + r * 10, sink = 0.12 + r * 0.17;
      for (let x = -((r * 9) % 20), i = 0; x < W; i++) {
        const w = 15 + Math.floor(hash(i, r + 10) * 12), col = mix(mix(lo, hi, 0.16 + hash(i, r + 20) * 0.26), BLACK, sink);
        box(x, y, w - 1, 9, col); box(x, y, w - 1, 1, mix(col, WHITE, 0.1)); box(x + w - 2, y + 1, 1, 8, mix(col, BLACK, 0.3));
        x += w;
      }
    }
    tex.refresh();
  }

  /** Light the first `n` lamps. */
  light(n: number) {
    if (n === this.lit) return;
    this.lit = n;
    this.lamps.forEach((l, i) => { l.glow.setVisible(i < n); l.flame.setVisible(i < n); });
  }

  /** The flames move a little (`still` with Reduce motion). */
  tick(dt: number, still: boolean) {
    if (still || this.lit <= 0) return;
    this.t += dt;
    for (let i = 0; i < this.lit && i < LAMPS; i++) {
      const l = this.lamps[i], a = Math.sin(this.t * 6.1 + i * 2.3), b = Math.sin(this.t * 9.7 + i * 1.1);
      l.glow.setAlpha(0.42 + a * 0.05);
      l.flame.setScale(1 + b * 0.08, 1 + a * 0.14);
    }
  }

  destroy() { this.img.destroy(); for (const l of this.lamps) { l.glow.destroy(); l.flame.destroy(); } this.lamps = []; }
}
