// The front of the wall he keeps: the lit edge of the walk, a parapet with a lamp in each gap, and courses of stone below
// (the skill bar floats over them). Painted in code from the place's own ground colours into one canvas, painted again at
// each gate, so a gate costs one upload and nothing per frame. The lamps are the watch's own count: one burns for each
// Ascension, twelve at most (`lampsLit`), from the middle of the view outwards. The stone answers the Ascensions too
// (ascension.ts `riseLook().course`): broken at first, then mended, hung with banners, carved, and at last gilded.
import type Phaser from 'phaser';

/** Units of wall seen under the floor line, and the canvas behind them (deeper and wider, so a shake never shows an edge). */
export const WALL_SEEN = 46;
const W = 332, H = 60, OVER = 16;
/** A lamp stands in every gap of the parapet, this far apart. */
const PERIOD = 25, LAMPS = 12;
/** The gap each lamp burns in, in the order they are lit. */
const ORDER = [5, 3, 7, 4, 6, 2, 8, 1, 9, 0, 10, 11];
const GOLD: Rgb = [242, 196, 92];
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
  /** Seconds since a new lamp was lit: its light runs along the others (`ripple`). */
  private rt = 99;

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
  lampX(i: number) { return PERIOD / 2 + ORDER[i] * PERIOD; }

  /** Paint the wall in a place's ground colours (scenes.ts `ground`: the fill, and the lit edge), its stone at `course`, its
   * banners of the cape he wears. */
  build(ground: [number, number], course = 1, banner = '#8a1c28') {
    const tex = this.sc.textures.get(KEY) as Phaser.Textures.CanvasTexture, c = tex.getContext();
    const lo = rgb(ground[0]), hi = rgb(ground[1]);
    const face = mix(lo, hi, 0.5), dark = mix(lo, BLACK, 0.45), joint = mix(lo, BLACK, 0.7), edge = mix(hi, WHITE, 0.42);
    const box = (x: number, y: number, w: number, h: number, col: Rgb) => { c.fillStyle = css(col); c.fillRect(x, y, w, h); };
    box(0, 0, W, H, joint);
    // The walk: a lit lip, then its flags, darker toward the parapet's foot.
    box(0, 0, W, 1, course >= 4 ? GOLD : edge); box(0, 1, W, 1, course >= 4 ? mix(GOLD, lo, 0.45) : mix(hi, WHITE, 0.12));
    for (let x = -4, i = 0; x < W; i++) {
      const w = 17 + Math.floor(hash(i, 1) * 13);
      box(x, 2, w - 1, 6, mix(face, hi, 0.12 + hash(i, 2) * 0.22)); box(x, 2, w - 1, 1, mix(face, WHITE, 0.14)); box(x, 7, w - 1, 1, dark);
      x += w;
    }
    // The parapet: a merlon between each pair of gaps, lit from above and from the left.
    for (let i = -1; i <= LAMPS; i++) {
      const gap = OVER + i * PERIOD + PERIOD / 2, x = Math.round(gap + 5), w = PERIOD - 10;
      box(Math.round(gap - 5), 9, 10, 9, dark);
      if (course < 1 && hash(i, 7) < 0.62) {
        // Broken: what is left of it steps down to one side, its stones lying in the gap.
        const left = hash(i, 8) < 0.5;
        for (let k = 0; k < w; k++) { const along = left ? k / w : 1 - k / w, top = 12 + Math.round(along * 4 + hash(i * 31 + (k >> 1), 9) * 2); box(x + k, 9, 1, 9, dark); box(x + k, top, 1, 18 - top, mix(face, hi, 0.08)); box(x + k, top, 1, 1, mix(hi, WHITE, 0.16)); }
        box(x + (left ? w - 2 : -2), 16, 4, 2, mix(face, hi, 0.3)); box(x + (left ? w + 1 : -5), 17, 2, 1, mix(face, hi, 0.2));
      } else {
        box(x, 9, w, 9, mix(face, hi, 0.1)); box(x, 9, w, 1, course >= 5 ? GOLD : mix(hi, WHITE, 0.24)); box(x, 10, 1, 8, mix(face, WHITE, 0.16)); box(x + w - 1, 10, 1, 8, dark);
        if (course >= 5) { box(x, 10, w, 1, mix(GOLD, lo, 0.4)); box(x + 6, 12, 3, 4, mix(GOLD, lo, 0.25)); box(x + 7, 12, 1, 4, GOLD); }
        else if (hash(i, 5) > 0.55) box(x + 4 + Math.floor(hash(i, 6) * 6), 12, 3, 1, joint);
      }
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
    // The carved course under the ledge: palms and pomegranates between two bands.
    if (course >= 3) {
      const ground2 = mix(lo, hi, 0.3), cut = mix(hi, GOLD, 0.5);
      box(0, 22, W, 9, ground2); box(0, 22, W, 1, cut); box(0, 30, W, 1, mix(cut, BLACK, 0.35));
      for (let x = 6, i = 0; x < W; x += 12, i++) {
        if (i % 2) { box(x, 25, 3, 3, cut); box(x + 1, 24, 1, 5, cut); box(x + 1, 25, 1, 1, mix(cut, WHITE, 0.5)); }
        else { box(x + 1, 24, 1, 6, cut); box(x - 1, 25, 1, 2, cut); box(x + 3, 25, 1, 2, cut); box(x, 24, 1, 1, cut); box(x + 2, 24, 1, 1, cut); }
      }
    }
    // The banners: his cape's colour with a gold hem, one between every third pair of lamps.
    if (course >= 2) {
      const cloth = rgb(parseInt(banner.slice(1), 16));
      for (let i = 1; i < LAMPS; i += 3) {
        const x = Math.round(OVER + i * PERIOD + PERIOD / 2 + 8), w = 10;
        box(x - 1, 19, w + 2, 1, GOLD);
        for (let k = 0; k < w; k++) { const tail = 38 - Math.abs(k - (w - 1) / 2) * 1.1; box(x + k, 20, 1, tail - 20, mix(cloth, BLACK, k < 2 ? 0.05 : k > 7 ? 0.4 : 0.18 + (k % 3) * 0.05)); box(x + k, tail - 1, 1, 1, GOLD); }
        box(x + 4, 24, 2, 6, GOLD); box(x + 3, 25, 4, 1, GOLD);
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

  /** A new lamp has been lit: it flares, and its light runs along the older ones, a gap at a time. */
  ripple() { this.rt = 0; }

  /** The flames move a little (`still` with Reduce motion). */
  tick(dt: number, still: boolean) {
    if (still || this.lit <= 0) return;
    this.t += dt; this.rt += dt;
    const n = Math.min(this.lit, LAMPS), from = ORDER[n - 1], big = n >= LAMPS ? 1.25 : 1;
    for (let i = 0; i < n; i++) {
      const l = this.lamps[i], a = Math.sin(this.t * 6.1 + i * 2.3), b = Math.sin(this.t * 9.7 + i * 1.1);
      const at = (this.rt - Math.abs(ORDER[i] - from) * 0.06) / 0.5, flare = at > 0 && at < 1 ? Math.sin(at * Math.PI) * (i === n - 1 ? 1 : 0.55) : 0;
      l.glow.setAlpha(0.42 + a * 0.05 + flare * 0.5).setScale(0.62 * big * (1 + flare), 0.5 * big * (1 + flare));
      l.flame.setScale(big * (1 + b * 0.08 + flare * 0.6), big * (1 + a * 0.14 + flare));
    }
  }

  destroy() { this.img.destroy(); for (const l of this.lamps) { l.glow.destroy(); l.flame.destroy(); } this.lamps = []; }
}
