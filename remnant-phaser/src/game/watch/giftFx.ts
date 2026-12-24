// What two of the Ascensions' gifts look like on the wall (ascension.ts GIFTS): the wings of light that flare behind him
// as he rises from a fall (Not Weary), and the chain that reaches a far foe and hauls it in (the Sundered Chains). A few
// sprites, made the first time they are needed and kept; nothing is made while they play.
import Phaser from 'phaser';
import { wingTexture } from '../wingArt';

const LINKS = 12;

export class GiftFx {
  private wings: Phaser.GameObjects.Image[] = [];
  private links: Phaser.GameObjects.Image[] = [];
  private hook: Phaser.GameObjects.Image | null = null;
  constructor(private sc: Phaser.Scene) {}

  /** The wings behind his shoulders: `u` 0 folded, 1 spread; `a` how bright. */
  wing(x: number, y: number, u: number, a: number) {
    if (!this.wings.length) {
      const w = wingTexture(this.sc, 'wt-wing', 2);
      for (const right of [false, true]) this.wings.push(this.sc.add.image(0, 0, w.key).setOrigin(right ? w.ox : 1 - w.ox, w.oy).setFlipX(!right).setDepth(4.4));
    }
    this.wings.forEach((w, i) => { const side = i ? 1 : -1; w.setVisible(a > 0).setPosition(x + side * 2, y).setRotation(side * (0.9 - u * 1.2)).setScale(0.62 * (0.4 + 0.6 * u), 0.62).setAlpha(a); });
  }
  hideWings() { for (const w of this.wings) w.setVisible(false); }

  /** The chain from his hand to (x, y), sagging by `slack`. */
  chain(hx: number, hy: number, x: number, y: number, slack: number) {
    if (!this.links.length) {
      const paint = (key: string, w: number, h: number, rows: [number, number, number, number, string][]) => { const t = this.sc.textures.createCanvas(key, w, h)!, c = t.getContext(); for (const [a, b, l, m, col] of rows) { c.fillStyle = col; c.fillRect(a, b, l, m); } t.refresh(); };
      if (!this.sc.textures.exists('wt-link')) paint('wt-link', 7, 5, [[1, 0, 5, 1, '#3a2a1e'], [1, 4, 5, 1, '#3a2a1e'], [0, 1, 1, 3, '#3a2a1e'], [6, 1, 1, 3, '#3a2a1e'], [1, 1, 5, 1, '#d9a564'], [1, 3, 5, 1, '#8a6238'], [1, 2, 1, 1, '#d9a564'], [5, 2, 1, 1, '#ffd79a']]);
      if (!this.sc.textures.exists('wt-hook')) paint('wt-hook', 14, 7, [[0, 2, 9, 3, '#3a2a1e'], [1, 3, 8, 1, '#e8e2d4'], [8, 1, 5, 2, '#e8e2d4'], [11, 2, 2, 3, '#ffb35a'], [9, 4, 3, 2, '#ff8a3a'], [8, 0, 4, 1, '#3a2a1e']]);
      for (let i = 0; i < LINKS; i++) this.links.push(this.sc.add.image(0, 0, 'wt-link').setDepth(5.4));
      this.hook = this.sc.add.image(0, 0, 'wt-hook').setDepth(5.5).setOrigin(0.3, 0.5);
    }
    const n = Math.min(LINKS, Math.max(2, Math.ceil(Math.hypot(x - hx, y - hy) / 7)));
    this.links.forEach((l, i) => {
      l.setVisible(i < n);
      if (i >= n) return;
      const u = (i + 0.5) / n;
      l.setPosition(hx + (x - hx) * u, hy + (y - hy) * u + Math.sin(u * Math.PI) * slack * 14).setRotation(Math.atan2(y - hy, x - hx) + Math.cos(u * Math.PI) * slack * 0.5).setScale(1, i % 2 ? 1 : 0.6);
    });
    this.hook!.setVisible(true).setPosition(x, y).setRotation(Math.atan2(y - hy, x - hx));
  }
  hideChain() { for (const l of this.links) l.setVisible(false); this.hook?.setVisible(false); }
}
