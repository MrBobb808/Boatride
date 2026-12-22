// The three monarchs' own fights (the roadmap's big swing C; hazards.ts holds what they lay on the ground).
//   Varkhos, the hunt: lanes marked across the ground, and he bounds along them, two or three in a chain.
//   Morvane, the pestilence: spore clouds that take the ground away for a while, and a trail of them where she walks.
//   Azkar, the cinders: rings of fire with one gap, furrows of fire, and ground that erupts.
// Every number here is held to one rule: from the moment a mark stops moving, a hero at the plain walk (96 px a second)
// who takes a quarter second to see it can still step clear. scripts/horde.mjs measures it.
import { HordeBoss, type Move, type Phase } from './boss';
import { RING0, RINGV, type Hazards } from './hazards';
import type { BossId } from './defs';
import type { Horde } from '../../scenes/Horde';

/** The plain walk, which every way out is measured by. */
const WALK = 96;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

class Varkhos extends HordeBoss {
  protected readonly moves: Move[] = [
    { id: 'pounce', weight: (_p, d) => (d > 120 ? 4 : 2.5) },
    // Close: a sweep of the claws. Lanes laid quickly one on another, each across the hero: two, then three.
    { id: 'rake', weight: (_p, d) => (d < 95 ? 5 : 0) },
    { id: 'cross', weight: () => 3 },
    { id: 'brood', weight: () => 1.4 },
  ];
  protected readonly last = { id: 'chase', name: 'THE LAST CHASE', says: 'Five lanes, one after another · step off each' };
  /** The lanes laid in this move: his own copies, since the pool may use a spent one again. */
  private lanes = Array.from({ length: 5 }, () => ({ x: 0, y: 0, dx: 1, dy: 0, len: 0 }));
  private laid = 0;
  private count = 0;
  /** Where the next lane of a run starts. */
  private ex = 0;
  private ey = 0;
  /** The first lane of a pounce, while it still turns. */
  private turning: ReturnType<Hazards['lane']> | null = null;

  /** On a run of lanes only the lanes harm: where he comes down between them, his body does not. */
  get harms() { return super.harms && !(this.state === 'act' && this.laid > 0); }

  protected begin(id: string) {
    this.laid = 0; this.ex = this.x; this.ey = this.y;
    if (id === 'pounce') { this.count = this.phase === 1 ? 2 : 3; this.turning = this.mark(1, 0.42); this.h.sfx('bossRoar', 0.5); }
    else if (id === 'rake') { this.count = this.phase === 1 ? 1 : 2; this.claw(0.85); }
    else if (id === 'cross') { this.count = this.phase === 1 ? 2 : 3; this.h.sfx('bossRoar', 0.5); }
    else if (id === 'chase') this.count = 5;
    else { this.pose = 'call'; this.h.sfx('bossRoar', 0.6); }
  }

  /** A lane from where he will be, through the hero and on. */
  private mark(tell: number, dur: number) {
    const h = this.h, dx = h.hero.x - this.ex, dy = h.hero.y - this.ey, d = Math.hypot(dx, dy) || 1, len = clamp(d + 105, 170, 360);
    const z = h.hazards.lane(this.ex, this.ey, dx / d, dy / d, len, 26, tell, dur, this.dmg * 1.45), l = this.lanes[this.laid++];
    l.x = this.ex; l.y = this.ey; l.dx = z.dx; l.dy = z.dy; l.len = len;
    this.ex += z.dx * len; this.ey += z.dy * len;
    return z;
  }
  private claw(tell: number) {
    const h = this.h, dx = h.hero.x - this.x, dy = h.hero.y - this.y, d = Math.hypot(dx, dy) || 1;
    this.look(); this.pose = 'wind';
    h.hazards.sweep(this.x, this.y, dx / d, dy / d, 84, 1.05, tell, this.dmg * 1.2);
  }
  /** Bound along lane `i`, `u` of the way (0 to 1). */
  private bound(i: number, u: number) {
    const l = this.lanes[i];
    if (this.lift <= 0) this.h.sfx('jump', 0.6);
    this.x = l.x + l.dx * l.len * u; this.y = l.y + l.dy * l.len * u;
    this.lift = Math.max(0.1, Math.sin(u * Math.PI) * 34); this.pose = 'strike'; this.face = l.dx >= 0 ? 1 : -1;
  }
  /** Down at the end of lane `i`. */
  private down(i: number) {
    const l = this.lanes[i];
    this.x = l.x + l.dx * l.len; this.y = l.y + l.dy * l.len; this.lift = 0;
    this.h.arsenal.boom('vfx-impacts', 12, 6, this.x, this.y, 0.35, 0.7);
    this.h.land('large'); this.h.sfx('bossSlam', 0.5);
  }

  protected act(id: string) {
    const h = this.h;
    if (id === 'pounce') {
      const tell = this.step ? 0.8 : 1, dur = 0.42, z = this.turning;
      // The first lane turns with the hero, then holds still for the last two thirds of a second.
      if (this.step === 0 && z && this.mt < tell - 0.66) {
        const l = this.lanes[0], dx = h.hero.x - l.x, dy = h.hero.y - l.y, d = Math.hypot(dx, dy) || 1;
        z.dx = l.dx = dx / d; z.dy = l.dy = dy / d; z.len = l.len = clamp(d + 105, 170, 360); this.look();
      }
      if (this.mt < tell) { this.pose = 'wind'; return false; }
      if (this.mt < tell + dur) { this.bound(this.step, (this.mt - tell) / dur); return false; }
      this.down(this.step);
      if (this.step + 1 >= this.count) return true;
      this.ex = this.x; this.ey = this.y; this.mark(0.8, dur); this.next(); this.look();
      return false;
    }
    if (id === 'cross' || id === 'chase') {
      // The lanes are laid one after another, each through where the hero is then, and he runs them in that order: every
      // one stands marked for the same time before he comes.
      const every = id === 'chase' ? 0.55 : 0.42, tell = 1.2, dur = every - 0.06;
      if (this.laid < this.count && this.mt >= this.laid * every) { this.mark(tell, dur); h.sfx('spearThrust', 0.35); }
      const t = this.mt - this.step * every - tell;
      if (t < 0) { this.pose = 'wind'; if (this.step === 0) this.look(); return false; }
      if (t < dur) { this.bound(this.step, t / dur); return false; }
      this.down(this.step++);
      return this.step >= this.count;
    }
    if (id === 'rake') {
      const tell = this.step ? 0.8 : 0.85;
      if (this.mt < tell) return false;
      if (this.pose !== 'strike') { this.pose = 'strike'; h.sfx('bossSweep', 0.6); h.land('medium'); }
      if (this.mt < tell + 0.25) return false;
      if (this.step + 1 >= this.count) return true;
      this.next(); this.claw(0.8);
      return false;
    }
    if (this.mt >= 0.6 && this.step === 0) { this.callBrood(); this.next(); }
    return this.step > 0 && this.mt > 0.3;
  }
}

class Morvane extends HordeBoss {
  protected readonly moves: Move[] = [
    { id: 'spores', weight: () => 4 },
    { id: 'volley', weight: () => 2.5 },
    { id: 'trail', weight: (p, d) => (d > 90 ? (p > 1 ? 3 : 1.2) : 0) },
    { id: 'brood', weight: () => 1.4 },
  ];
  protected readonly last = { id: 'marsh', name: 'THE CLOSING MARSH', says: 'Leave by the break in the spores' };

  protected begin(id: string) {
    const h = this.h, hx = h.hero.x, hy = h.hero.y;
    if (id === 'spores') {
      // One falls on the hero, one ahead of them; the rest behind them, in an arc that leaves her side open.
      const n = this.phase === 1 ? 3 : 5, life = this.phase === 1 ? 6.5 : 7.5, away = Math.atan2(hy - this.y, hx - this.x), v = Math.hypot(h.hero.vx, h.hero.vy);
      const ahead = v > 20 ? Math.atan2(h.hero.vy, h.hero.vx) : away + (Math.random() < 0.5 ? -1 : 1) * 1.2;
      this.pod(hx, hy, 45, 1.05, life);
      this.pod(hx + Math.cos(ahead) * 96, hy + Math.sin(ahead) * 78, 41, 1.15, life);
      for (let i = 2; i < n; i++) { const a = away + ((i - 2) / Math.max(1, n - 3) - 0.5) * 2.2 + (Math.random() - 0.5) * 0.4, q = 115 + Math.random() * 45; this.pod(hx + Math.cos(a) * q, hy + Math.sin(a) * q * 0.8, 38, 1.2 + i * 0.08, life); }
      h.sfx('waveWhoosh', 0.5);
    } else if (id === 'volley') { h.sfx('stormGust', 0.4); }
    else if (id === 'trail') h.sfx('monarchRoar', 0.5);
    else if (id === 'marsh') {
      // The old clouds are drawn in; eight fall in a ring round the hero with a ninth's place left open, toward her when
      // she stands outside it, and then its middle bursts.
      h.hazards.lift();
      const d = Math.hypot(this.x - hx, this.y - hy), open = d > 210 ? Math.atan2(this.y - hy, this.x - hx) : Math.atan2(hy - this.y, hx - this.x);
      for (let i = 1; i < 9; i++) { const a = open + (i / 9) * Math.PI * 2; this.pod(hx + Math.cos(a) * 134, hy + Math.sin(a) * 134 * 0.8, 46, 0.8 + i * 0.03, 3); }
      const burst = h.hazards.blast(hx, hy, 104, 3.1, this.dmg * 1.7);
      burst.a = open; burst.gap = 1;
    } else this.pose = 'call';
  }
  private pod(x: number, y: number, r: number, tell: number, life: number) { this.h.hazards.cloud(x, y, r, tell, life, this.dmg * 0.55); }

  protected act(id: string, dt: number) {
    const h = this.h;
    if (id === 'spores') { if (this.mt > 0.45) this.pose = 'call'; return this.mt > 1.5; }
    if (id === 'volley') {
      // Fans of spores, each wave set between the last one's.
      const waves = this.phase === 1 ? 2 : 3;
      if (this.mt < (this.step ? 0.5 : 0.7)) return false;
      if (this.step >= waves) return true;
      this.pose = this.step % 2 ? 'wind' : 'strike'; this.look();
      const a0 = Math.atan2(h.hero.y - this.y, h.hero.x - this.x) + (this.step % 2 ? 0.2 : 0);
      for (let i = -3; i <= 3; i++) { const a = a0 + i * 0.4; h.swarm.shoot(this.x, this.y - 30, Math.cos(a), Math.sin(a), this.dmg * 0.7, 104); }
      h.sfx('fireBurst', 0.4); this.next();
      return false;
    }
    if (id === 'trail') {
      if (this.mt < 0.7) return false;
      // She walks the hero down, slower than they can walk, and the ground behind her sickens.
      const dx = h.hero.x - this.x, dy = h.hero.y - this.y, d = Math.hypot(dx, dy) || 1;
      this.pose = 'strike'; this.look();
      if (d > 20) { this.x += (dx / d) * 78 * dt; this.y += (dy / d) * 78 * dt; }
      if (this.mt > 0.7 + this.step * 0.48) { this.pod(this.x - (dx / d) * 14, this.y - (dy / d) * 10, 30, 0.45, 5.5); this.step++; }
      return this.mt > 3.4;
    }
    if (id === 'marsh') {
      this.pose = this.mt < 2.7 ? 'call' : 'strike';
      if (this.mt < 3.1) return false;
      h.land('huge'); h.sfx('bossSlam', 0.7);
      return true;
    }
    if (this.mt >= 0.6 && this.step === 0) { this.callBrood(); this.next(); }
    return this.step > 0 && this.mt > 0.3;
  }
}

class Azkar extends HordeBoss {
  protected readonly moves: Move[] = [
    { id: 'ring', weight: (_p, d) => (d < 270 ? 4 : 0) },
    { id: 'quake', weight: () => 2.5 },
    { id: 'furrow', weight: (_p, d) => (d < 330 ? 2.5 : 1) },
    { id: 'brood', weight: () => 1.4 },
  ];
  protected readonly last = { id: 'crown', name: 'THE CROWN OF EMBERS', says: 'Five rings · follow the turning gap' };
  private turnTo = 1;
  private count = 0;

  /**
   * A ring whose gap can be walked to: no farther round from the hero than two thirds of the plain walk they have
   * before it reaches them, less the time to see it.
   */
  private ring(tell: number, side: number, after = 0) {
    const h = this.h, dx = h.hero.x - this.x, dy = h.hero.y - this.y, d = Math.max(36, Math.hypot(dx, dy));
    // The next of a run is measured from the last one's gap, where the hero must be, over the time between the two.
    const time = after || tell - 0.25 + Math.max(0, d - RING0) / RINGV, off = Math.min(1.5, (time * WALK * 0.6) / Math.max(d, 70));
    this.at = (after ? this.at : Math.atan2(dy, dx)) + side * off * (0.75 + Math.random() * 0.25);
    h.hazards.ring(this.x, this.y, this.at, clamp(42 / d, 0.32, 0.7), tell, this.dmg * 1.15);
  }
  /** The last ring's gap. */
  private at = 0;
  private quakes(phase: Phase) {
    const h = this.h, hx = h.hero.x, hy = h.hero.y;
    // The hero's ground and the ground they are walking to; later, a line of them marching out to the hero and on.
    if (phase > 1 && Math.random() < 0.5) {
      const dx = hx - this.x, dy = hy - this.y, d = Math.hypot(dx, dy) || 1, n = Math.min(6, Math.ceil((d + 90) / 62));
      for (let i = 0; i < n; i++) h.hazards.blast(this.x + (dx / d) * (62 * (i + 1) - 10), this.y + (dy / d) * (62 * (i + 1) - 10), 42, 1 + i * 0.13, this.dmg * 1.4, true);
      return 1 + n * 0.13;
    }
    h.hazards.blast(hx, hy, 58, 1.05, this.dmg * 1.4, true);
    h.hazards.blast(hx + h.hero.vx * 0.55, hy + h.hero.vy * 0.55, 58, 1.15, this.dmg * 1.4, true);
    if (phase > 1) for (let i = 0; i < 2; i++) { const a = Math.random() * Math.PI * 2; h.hazards.blast(hx + Math.cos(a) * 150, hy + Math.sin(a) * 120, 58, 1.3, this.dmg * 1.4, true); }
    return 1.3;
  }

  protected begin(id: string) {
    const h = this.h;
    this.turnTo = Math.random() < 0.5 ? -1 : 1; this.rung = 0;
    if (id === 'ring') { this.count = this.phase === 1 ? 1 : 2; this.ring(1, this.turnTo); h.sfx('charge', 0.5); }
    else if (id === 'crown') { this.count = 5; this.ring(1.1, this.turnTo); }
    else if (id === 'quake') { this.aft = this.quakes(this.phase); h.sfx('monarchRoar', 0.4); }
    else if (id === 'furrow') {
      const dx = h.hero.x - this.x, dy = h.hero.y - this.y, a = Math.atan2(dy, dx), n = this.phase === 1 ? 1 : 3;
      for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * 0.7; h.hazards.lane(this.x, this.y, Math.cos(b), Math.sin(b), 350, 22, 1.1, 0.8, this.dmg * 1.25, true); }
      h.sfx('stoneCrack', 0.5);
    } else this.pose = 'call';
  }
  private aft = 0;

  protected act(id: string) {
    const h = this.h;
    if (id === 'ring' || id === 'crown') {
      const every = id === 'crown' ? 0.95 : 1.15, first = id === 'crown' ? 1.1 : 1;
      // Each ring's gap is shown before the last has gone by, and it lies on round the same way (or, in a pair, back).
      if (this.step + 1 < this.count && this.mt >= (this.step + 1) * every) { this.step++; this.ring(first, id === 'crown' ? this.turnTo : -this.turnTo, every); }
      const beat = (this.mt - first) / every, since = (beat - Math.floor(beat)) * every;
      this.pose = beat >= 0 && since < 0.3 ? 'strike' : 'wind';
      if (beat >= 0 && Math.floor(beat) >= this.rung) { this.rung = Math.floor(beat) + 1; h.land('large'); h.sfx('fireBurst', 0.7); h.arsenal.boom('vfx-status', 0, 8, this.x + this.face * 26, this.y + 6, 0.5, 1); this.look(); }
      if (this.mt < first + (this.count - 1) * every + 0.45) return false;
      return true;
    }
    if (id === 'quake') {
      if (this.mt > 1 && this.step === 0) { this.pose = 'strike'; h.land('large'); h.sfx('bossSlam', 0.7); this.next(); }
      return this.step > 0 && this.mt > this.aft - 0.75;
    }
    if (id === 'furrow') {
      if (this.mt > 1.1 && this.step === 0) { this.pose = 'strike'; h.land('medium'); h.sfx('pillarFire', 0.6); this.next(); }
      return this.step > 0 && this.mt > 0.6;
    }
    if (this.mt >= 0.6 && this.step === 0) { this.callBrood(); this.next(); }
    return this.step > 0 && this.mt > 0.3;
  }
  /** Rings loosed so far in this move. */
  private rung = 0;
}

const KINGS = { beast_monarch: Varkhos, plague_monarch: Morvane, cinder_monarch: Azkar };
/** The monarch of `id`, with its own fight. */
export const monarch = (h: Horde, id: BossId, x: number, y: number, hp: number, dmg: number): HordeBoss => new KINGS[id](h, id, x, y, hp, dmg);
