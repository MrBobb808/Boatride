// How his blows look on the wall. Four strings of cuts instead of one, never the same twice running: each blow keeps the
// swing's time, and each string's weight averages what the one chain's did, so only the look changes, never the pace. And
// the coins a foe leaves: they spring out, rest on the wall a moment and fly to the purse (the purse itself is paid when
// the foe falls). Everything is pooled; a blow or a coin makes nothing new.
import Phaser from 'phaser';
import { settings } from '../../classic/shim/settings';

/** One blow of a string: its clip (all baked in his own sheet), its share of his blow, and whether it closes the string. */
export interface Cut { clip: string; mult: number; close: boolean }
const cut = (clip: string, mult = 1): Cut => ({ clip, mult, close: mult > 1 });
/** Each averages 1.1. */
export const STRINGS: Cut[][] = [
  [cut('b1'), cut('b2'), cut('b3', 1.3)],
  [cut('b1'), cut('b2'), cut('flurry'), cut('pstrike', 1.4)],
  [cut('b2'), cut('b3'), cut('cross', 1.3)],
  [cut('b1'), cut('rend', 1.2)],
];
export class Strings {
  private s = 3; private i = 9;
  next(): Cut {
    if (this.i >= STRINGS[this.s].length) { this.i = 0; this.s = (this.s + 1 + Math.floor(Math.random() * (STRINGS.length - 1))) % STRINGS.length; }
    return STRINGS[this.s][this.i++];
  }
}

const SPRING = 0.42, REST = 0.22, FLY = 0.34;
interface Coin { img: Phaser.GameObjects.Image; t: number; x0: number; x1: number; high: number; wait: number }

export class CoinArcs {
  private pool: Coin[] = [];
  /** For tests: coins sent since the scene began. */
  sent = 0;
  constructor(sc: Phaser.Scene, private floor: number) {
    if (!sc.textures.exists('wt-coin')) {
      const t = sc.textures.createCanvas('wt-coin', 5, 5)!, c = t.getContext(), box = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
      box(1, 0, 3, 5, '#9a5a12'); box(0, 1, 5, 3, '#9a5a12'); box(1, 1, 3, 3, '#ffc93f'); box(1, 1, 2, 1, '#fff3b8'); box(1, 2, 1, 1, '#fff3b8'); box(3, 3, 1, 1, '#d98a1c');
      t.refresh();
    }
    for (let i = 0; i < 40; i++) this.pool.push({ img: sc.add.image(0, 0, 'wt-coin').setDepth(8.5).setVisible(false), t: -1, x0: 0, x1: 0, high: 0, wait: 0 });
  }
  /** `n` coins out of a foe at x (fewer on the lowest quality). */
  spill(x: number, n: number) {
    if (settings.quality === 'low') n = Math.ceil(n / 2);
    for (const c of this.pool) {
      if (n <= 0) return;
      if (c.t >= 0) continue;
      n--; this.sent++;
      c.t = 0; c.x0 = x; c.x1 = x + (Math.random() - 0.35) * 46; c.high = 16 + Math.random() * 22; c.wait = Math.random() * 0.16;
      c.img.setPosition(x, this.floor - 16).setAlpha(1).setScale(1).setVisible(true);
    }
  }
  /** `px`, `py`: where the purse stands in the view now. */
  tick(dt: number, px: number, py: number) {
    for (const c of this.pool) {
      if (c.t < 0) continue;
      c.t += dt;
      const lie = this.floor - 3;
      if (c.t < SPRING) {
        const u = c.t / SPRING;
        c.img.setPosition(c.x0 + (c.x1 - c.x0) * u, lie - 14 * (1 - u) - Math.sin(u * Math.PI) * c.high).setScale(Math.abs(Math.cos(c.t * 16)) * 0.7 + 0.3, 1);
      } else if (c.t < SPRING + REST + c.wait) c.img.setPosition(c.x1, lie).setScale(1);
      else {
        const u = (c.t - SPRING - REST - c.wait) / FLY;
        if (u >= 1) { c.t = -1; c.img.setVisible(false); continue; }
        const k = u * u;
        c.img.setPosition(c.x1 + (px - c.x1) * k, lie + (py - lie) * k - Math.sin(u * Math.PI) * 14).setAlpha(1 - k * 0.35);
      }
    }
  }
  clear() { for (const c of this.pool) { c.t = -1; c.img.setVisible(false); } }
}
