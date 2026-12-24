// The streak: foes felled one after another, each within two and a half seconds of the last. It holds its breath while a
// card is open, a monarch comes in or a field is swept, and it gives something back as it grows.
import type { HeroId } from './defs';
import type { Horde } from '../../scenes/Horde';

export const STREAK = { window: 2.5, shown: 10, draw: 25, stagger: 60, gauge: 120, strike: 250, again: 150, rest: 20 };
const BLOW: Record<HeroId, 'holy' | 'fire' | 'storm'> = { elior: 'holy', tirzah: 'holy', uri: 'fire', barak: 'storm' };

export class Streak {
  n = 0;
  best = 0;
  /** Seconds left before it is lost. */
  t = 0;
  /** What it has given this run, by kind (for the checks). */
  readonly gave = { draw: 0, stagger: 0, gauge: 0, strike: 0 };
  private struck = -99;
  private due = STREAK.strike;

  constructor(private h: Horde) {}

  /** A foe felled by the hero's hand. */
  add() {
    const h = this.h;
    this.n++; this.t = STREAK.window; this.best = Math.max(this.best, this.n);
    if (this.n === STREAK.draw) { this.gave.draw++; h.pickups.draw(h.hero.x, h.hero.y, 260); this.told(0x9fd8ff, 1.1); }
    else if (this.n === STREAK.stagger) { this.gave.stagger++; h.swarm.near(h.hero.x, h.hero.y, 170, (f) => { if (f.ward <= 0) { f.slowT = 1; f.slowK = 0.05; } }); this.told(0xffe2a0, 2.7); }
    else if (this.n === STREAK.gauge) { this.gave.gauge++; h.gauge = Math.min(1, h.gauge + 0.25); this.told(0xffc860, 1.3); }
    // Owed from here on, and paid as soon as twenty seconds have gone since the last.
    if (this.n >= this.due && h.clock - this.struck >= STREAK.rest) { this.due = this.n + STREAK.again; this.struck = h.clock; this.gave.strike++; h.arsenal.knots(BLOW[h.heroId]); this.told(0xfff0c8, 2.2); }
  }
  private told(tint: number, ring: number) { const h = this.h; h.arsenal.wave(h.hero.x, h.hero.y, ring, tint); h.ui.swell(); h.sfx('levelup', 0.22); }

  update(dt: number) { if (this.n && (this.t -= dt) <= 0) this.end(); }
  private end() { this.n = 0; this.t = 0; this.due = STREAK.strike; }
  /** A new run. */
  reset() { this.end(); this.best = 0; this.struck = -99; this.gave.draw = this.gave.stagger = this.gave.gauge = this.gave.strike = 0; }
}
