// A gate's holder, readable. Its fight goes round in 3.6 seconds and three parts of its strength, what its old blow every
// 1.2 seconds came to: one Blow (a third of a second's warning) and one Heavy (0.7 s, a gold ring closing on it: turn it).
// From half its health the Heavy takes turns with a Rush (0.7 s, a red lane along the wall: slip it). A tap, a key or a
// button in the last 0.35 s answers it; left alone, the fight costs exactly what it always did. With the wall run at ×2
// or ×3 its warnings begin that much sooner, so they last as long for the player (`pace`). Its poses come from its own
// sheet; the ring and the lane are the only things drawn for it.
import Phaser from 'phaser';
import { TELL } from '../tells';

export type HolderBlow = 'blow' | 'heavy' | 'rush';
/** One round: when each blow lands, and its share of the holder's strength. */
export const ROUND = 3.6;
const BEATS: { at: number; parts: number; wind: number }[] = [{ at: 0.9, parts: 1, wind: 0.35 }, { at: 3, parts: 2, wind: 0.7 }];
/** How long before a great blow lands it can be answered; how long a turned one leaves the holder dazed. */
export const ANSWER = 0.35, DAZED = 0.8;

export class Holder {
  /** The round's clock, the blow coming, and how long until it lands. */
  private t = 0;
  private i = 0;
  private great = 0;
  next: HolderBlow = 'blow';
  left = 0;
  dazed = 0;
  /** How fast the wall runs (×1 to ×3): the player's 0.35 s is that many times as long on its clock. */
  pace = 1;
  /** Answered already: the blow comes to nothing when it lands. */
  private answered: 'heavy' | 'rush' | null = null;
  private broke = false;
  private ring: Phaser.GameObjects.Image;
  private lane: Phaser.GameObjects.Image;
  /** For tests: what it has thrown, and the least warning given. */
  readonly tally = { blow: 0, heavy: 0, rush: 0, turned: 0, slipped: 0, least: 9 };

  constructor(sc: Phaser.Scene) {
    if (!sc.textures.exists('wt-ring')) {
      const t = sc.textures.createCanvas('wt-ring', 64, 64)!, c = t.getContext();
      for (const [r, w, a] of [[29, 5, 0.25], [28, 2.5, 1], [22, 1, 0.5]]) { c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w; c.beginPath(); c.arc(32, 32, r, 0, Math.PI * 2); c.stroke(); }
      t.refresh();
    }
    if (!sc.textures.exists('wt-lane')) {
      // Chevrons pointing his way, so that the lane reads without its colour.
      const t = sc.textures.createCanvas('wt-lane', 96, 10)!, c = t.getContext();
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(0, 0, 96, 10); c.fillStyle = '#ffffff'; c.fillRect(0, 0, 96, 1); c.fillRect(0, 9, 96, 1);
      for (let x = 6; x < 96; x += 14) for (let y = 1; y < 9; y++) c.fillRect(x + Math.abs(y - 4.5), y, 3, 1);
      t.refresh();
    }
    this.ring = sc.add.image(0, 0, 'wt-ring').setTint(TELL.parry).setBlendMode(Phaser.BlendModes.ADD).setDepth(8.2).setVisible(false);
    this.lane = sc.add.image(0, 0, 'wt-lane').setTint(TELL.dodge).setOrigin(0, 0.5).setDepth(3.2).setVisible(false);
  }

  /** A fight begun, or over: nothing of the last one is left to answer. */
  begin() { this.t = 0; this.i = 0; this.great = 0; this.next = 'blow'; this.left = BEATS[0].at; this.dazed = 0; this.answered = null; this.broke = false; this.hide(); }
  hide() { this.ring.setVisible(false); this.lane.setVisible(false); }

  /** Its health passes the half: true once. */
  breaks(hp: number) { if (this.broke || hp > 0.5) return false; this.broke = true; this.hide(); return true; }

  /** A great blow is coming and can be answered now. */
  get open() { return this.next !== 'blow' && !this.answered && this.left > 0 && this.left <= ANSWER * this.pace; }
  /** A great blow wound up, or only just landed: a press now was meant for it. */
  get near() { return this.next !== 'blow' ? this.wind > 0 : this.t < 0 && this.t + ROUND - BEATS[1].at < 0.4 * this.pace; }
  /** Answer it: what it was. */
  answer(): 'heavy' | 'rush' | null {
    if (!this.open) return null;
    const what = this.next as 'heavy' | 'rush';
    this.answered = what; this.tally[what === 'heavy' ? 'turned' : 'slipped']++;
    return what;
  }

  /** One step of its fight (`dt` 0 while he is out of its reach). Returns the parts of its strength that land now. */
  step(dt: number): { kind: HolderBlow; parts: number } | null {
    if (this.dazed > 0) { this.dazed -= dt; return null; }
    this.t += dt;
    const b = BEATS[this.i];
    this.left = b.at - this.t;
    if (this.left > 0) return null;
    const kind = this.next, answered = this.answered;
    this.tally[kind]++; this.tally.least = Math.min(this.tally.least, this.warn(b) / this.pace);
    this.answered = null;
    if (++this.i >= BEATS.length) { this.i = 0; this.t -= ROUND; }
    // (Phases of its round: the Heavy, and from the half the Rush in turn.)
    this.next = this.i === 0 ? 'blow' : this.broke && this.great++ % 2 === 0 ? 'rush' : 'heavy';
    this.left = BEATS[this.i].at - this.t;
    if (answered) { if (answered === 'heavy') this.dazed = DAZED; return { kind, parts: 0 }; }
    return HIT[kind];
  }
  /** How long a blow is wound up, on its own clock: never past the blow before it. */
  private warn(b: typeof BEATS[number]) { return Math.min(b.wind * this.pace, b === BEATS[0] ? b.at + ROUND - BEATS[1].at : b.at - BEATS[0].at); }
  /** Winding up now, and how far (0 to 1). */
  get wind() { const w = this.warn(BEATS[this.i]); return this.dazed > 0 || this.left > w ? 0 : 1 - Math.max(0, this.left) / w; }

  /** Its tells: the ring closing on it, or the lane from it to him. */
  draw(x: number, y: number, hx: number, floor: number, calm: boolean) {
    const u = this.wind, gold = u > 0 && this.next === 'heavy' && !this.answered, red = u > 0 && this.next === 'rush' && !this.answered;
    this.ring.setVisible(gold); this.lane.setVisible(red);
    const now = this.open ? 1 : 0.62;
    if (gold) this.ring.setPosition(x, y).setScale(calm ? 0.8 : 1.7 - u * 0.95).setAlpha(Math.min(1, u * 2) * now);
    if (red) this.lane.setPosition(hx - 26, floor).setDisplaySize(Math.max(20, x - hx + 26), 9).setAlpha(Math.min(1, u * 2) * now);
  }
  destroy() { this.ring.destroy(); this.lane.destroy(); }
}
const HIT: Record<HolderBlow, { kind: HolderBlow; parts: number }> = { blow: { kind: 'blow', parts: 1 }, heavy: { kind: 'heavy', parts: 2 }, rush: { kind: 'rush', parts: 2 } };
