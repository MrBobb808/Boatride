// A stage's monarch: one of the Fallen Crowns' painted atlases (game/bosses.ts cuts their frames), seen from above.
// This is what the three share: the walk, the choice of a move (weighted, by phase and distance, never the same twice
// running), the phases at half and a fifth of its health, and the opening after each move when it stands spent, its
// touch harmless and every blow on it landing harder. What each one does is in monarchs.ts; the marks it lays on the
// ground in hazards.ts.
import Phaser from 'phaser';
import { bossScale } from '../bosses';
import { BOSS_NAMES, type BossId } from './defs';
import type { Horde } from '../../scenes/Horde';

const TEX: Record<BossId, string> = { beast_monarch: 'varkhos', plague_monarch: 'morvane', cinder_monarch: 'azkar' };
/** Each monarch's frames by what it is doing (bossFrames.ts): standing, winding up, striking, calling, spent. */
const POSES: Record<BossId, Record<Pose, number>> = {
  beast_monarch: { stand: 0, wind: 1, strike: 2, call: 4, spent: 6 },
  plague_monarch: { stand: 0, wind: 1, strike: 2, call: 2, spent: 6 },
  cinder_monarch: { stand: 0, wind: 1, strike: 2, call: 1, spent: 3 },
};
export type Pose = 'stand' | 'wind' | 'strike' | 'call' | 'spent';
export type Phase = 1 | 2 | 3;
/** Health at which the second and third phases begin. */
const PHASE2 = 0.5, PHASE3 = 0.2;
/** A blow on a spent monarch lands this much harder. */
export const OPEN_HURT = 1.25;
const ROAR = 0.8;

/** One of a monarch's moves: how likely it is now (0: not now), and what it is called on screen, for a last move. */
export interface Move { id: string; weight: (phase: Phase, d: number) => number }

export abstract class HordeBoss {
  x: number;
  y: number;
  hp: number;
  readonly maxHp: number;
  readonly name: string;
  readonly title: string;
  /** Its body's radius, for blows and its touch. */
  readonly r = 26;
  alive = true;
  phase: Phase = 1;
  /** Seconds since it came. */
  age = 0;
  state: 'walk' | 'act' | 'open' | 'roar' = 'walk';
  /** The move under way (or the last), and how many times each has been used. */
  move = '';
  readonly used: Record<string, number> = {};
  private before = '';
  private img: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private feet: Phaser.GameObjects.Graphics;
  /** Seconds in this state. */
  protected st = 0;
  /** Where the move under way has got to: a step for the monarch's own use, and when that step began. */
  protected step = 0;
  protected mt = 0;
  protected pose: Pose = 'stand';
  /** Height off the ground (a bound). */
  protected lift = 0;
  private rest = 1.8;
  private openFor = 1.5;
  private sinceCall = 0;
  private flashT = 0;
  /** The frame on screen. */
  private shown = -1;
  private animT = 0;
  protected face = 1;

  protected abstract readonly moves: Move[];
  /** The last move, which opens the third phase and comes back every third move after. */
  protected abstract readonly last: { id: string; name: string; says: string };
  /** Begin the chosen move: lay its first marks. */
  protected abstract begin(id: string, d: number): void;
  /** A step of the move under way; true once it is over. */
  protected abstract act(id: string, dt: number): boolean;
  private sinceLast = 0;

  constructor(protected h: Horde, readonly id: BossId, x: number, y: number, hp: number, protected dmg: number) {
    this.x = x; this.y = y; this.maxHp = this.hp = hp;
    [this.name, this.title] = BOSS_NAMES[id];
    this.shadow = h.wl(h.add.image(x, y, 'hz-shadow').setScale(3.2, 2.6));
    this.img = h.wl(h.add.image(x, y, TEX[id], `${id}-0`).setScale(bossScale(h, id) * 0.7));
    this.feet = h.wl(h.add.graphics().setDepth(-19000));
  }

  /** Its body hurts to touch now: not while it is spent, nor in a bound (the lane is what harms). */
  get harms() { return this.state !== 'open' && this.state !== 'roar' && this.lift <= 0; }
  get open() { return this.state === 'open'; }

  update(dt: number) {
    if (!this.alive) return;
    const h = this.h, hx = h.hero.x, hy = h.hero.y;
    const dx = hx - this.x, dy = hy - this.y, d = Math.hypot(dx, dy) || 1;
    this.age += dt; this.st += dt; this.mt += dt; this.animT += dt; this.flashT = Math.max(0, this.flashT - dt);
    const want: Phase = this.hp <= this.maxHp * PHASE3 ? 3 : this.hp <= this.maxHp * PHASE2 ? 2 : 1;
    if (want > this.phase) this.turn(want);
    if (this.state === 'walk') {
      this.pose = 'stand';
      // Left behind, it comes faster (never as fast as a hero walks), so the fight stays on the screen.
      const v = d > 330 ? 88 : d > 230 ? 66 : 32 + this.phase * 4;
      if (d > 30) { this.x += (dx / d) * v * dt; this.y += (dy / d) * v * dt; }
      this.face = dx >= 0 ? 1 : -1;
      if ((this.rest -= dt) <= 0) this.choose(d);
    } else if (this.state === 'act') {
      if (this.act(this.move, dt)) this.spend(this.move === this.last.id ? 2.4 : 1.75 - this.phase * 0.2);
    } else if (this.state === 'open') {
      this.pose = 'spent';
      if (this.st >= this.openFor) { this.state = 'walk'; this.st = 0; this.rest = 1.1 - this.phase * 0.2; }
    } else {
      this.pose = 'call';
      if (this.st >= ROAR) { this.state = 'walk'; this.st = 0; this.rest = this.phase === 3 ? 0 : 0.4; }
    }
    if (this.harms && (hx - this.x) ** 2 + (hy - this.y) ** 2 < (this.r + 10) ** 2) h.hurtHero(this.dmg);
    this.drawBody();
  }

  /** The next move: weighted by phase and distance, never the last one again while another will do. */
  private choose(d: number) {
    let id = '';
    // The last move opens the third phase, then returns every third move.
    if (this.phase === 3 && (!this.used[this.last.id] || this.sinceLast >= 2)) id = this.last.id;
    else {
      let total = 0;
      for (const m of this.moves) total += this.weigh(m, d);
      let r = Math.random() * total;
      for (const m of this.moves) { const w = this.weigh(m, d); if (w <= 0) continue; id = m.id; r -= w; if (r <= 0) break; }
    }
    this.start(id || this.moves[0].id, d);
  }
  private weigh(m: Move, d: number) {
    // A brood called lately is brood enough, and a full field needs none.
    if (m.id === this.move || (m.id === 'brood' && (this.sinceCall < 3 || this.h.swarm.count > 110))) return 0;
    // And the one before last is less likely than the rest, so two moves do not simply take turns.
    return m.weight(this.phase, d) * (m.id === this.before ? 0.35 : 1);
  }

  /** Begin a move (the checks call this too). */
  start(id: string, d = Math.hypot(this.h.hero.x - this.x, this.h.hero.y - this.y)) {
    this.before = this.move; this.move = id; this.used[id] = (this.used[id] ?? 0) + 1;
    this.state = 'act'; this.st = 0; this.step = 0; this.mt = 0; this.pose = 'wind'; this.lift = 0;
    this.sinceCall = id === 'brood' ? 0 : this.sinceCall + 1;
    this.look();
    if (id === this.last.id) { this.sinceLast = 0; this.h.ui.banners(this.last.name, this.last.says, 2); this.h.sfx('bossRoar', 0.7); }
    else this.sinceLast++;
    this.begin(id, d);
  }

  protected look() { this.face = this.h.hero.x >= this.x ? 1 : -1; }
  /** On to the move's next step. */
  protected next() { this.step++; this.mt = 0; }

  private spend(sec: number) { this.state = 'open'; this.st = 0; this.openFor = sec; this.lift = 0; this.h.sfx('bossStomp', 0.3); }

  /** A phase turns: whatever has not struck yet is taken up, and it roars a moment before going on. */
  private turn(p: Phase) {
    this.phase = p; this.state = 'roar'; this.st = 0; this.lift = 0; this.sinceLast = 0;
    this.h.hazards.lift();
    this.h.arsenal.boom('vfx-impacts', 18, 6, this.x, this.y - 20, 0.5, 1.6);
    this.h.sfx('monarchRoar', 0.8); this.h.shake(0.008, 300);
    if (p === 2) this.h.ui.toast(`${this.name} fights harder`);
  }

  /** Its brood rises round it. */
  protected callBrood() {
    const h = this.h, n = this.phase === 1 ? 6 : 8;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; h.spawnFoe(this.x + Math.cos(a) * 50, this.y + Math.sin(a) * 40); }
    h.arsenal.boom('vfx-status', 40, 8, this.x, this.y, 0.6, 1.2);
    h.sfx('summon', 0.6);
  }

  /**
   * A blow: what it took of the monarch's health (0 if none). No blow carries it past a phase's turn: it holds
   * there until the turn is made (in `update`), however many land in one step.
   */
  hit(dmg: number) {
    if (!this.alive) return 0;
    if (this.open) dmg *= OPEN_HURT;
    const floor = this.phase === 1 ? this.maxHp * PHASE2 : this.phase === 2 ? this.maxHp * PHASE3 : 0;
    this.hp = Math.max(Math.min(this.hp, floor), this.hp - dmg);
    this.flashT = 0.06;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; }
    return dmg;
  }

  private drawBody() {
    const f = POSES[this.id][this.pose], m = this.feet.clear();
    const bob = this.state === 'walk' ? Math.abs(Math.sin(this.animT * 6)) * 3 : 0;
    if (f !== this.shown) {
      this.shown = f;
      this.img.setTexture(TEX[this.id], `${this.id}-${f}`);
      // The kneeling Morvane's cell holds the tip of the next pose's wing: cut away.
      if (this.id === 'plague_monarch' && f === 6) { const w = this.img.frame.width; this.img.setCrop(w * 0.17, 0, w, this.img.frame.height); } else this.img.setCrop();
    }
    this.img.setPosition(Math.round(this.x), Math.round(this.y - bob - this.lift)).setFlipX(this.face < 0).setDepth(this.y);
    if (this.flashT > 0) this.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else if (this.phase > 1) this.img.setTint(this.phase === 3 ? 0xff8f80 : 0xffc4b4).setTintMode(Phaser.TintModes.MULTIPLY);
    else this.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.shadow.setPosition(this.x, this.y + 2).setScale(3.2 - this.lift * 0.02, 2.6 - this.lift * 0.018).setDepth(-40000 + this.y * 0.001);
    if (!this.open) return;
    // Spent: a gold ring closes round its feet as the opening runs out, and three sparks turn over its head.
    const left = Math.max(0, 1 - this.st / this.openFor);
    m.lineStyle(3, 0xf6dea0, 0.9).beginPath().arc(this.x, this.y - 4, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left).strokePath();
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); m.lineBetween(this.x + c * 48, this.y - 4 + s * 48, this.x + c * 56, this.y - 4 + s * 56); }
  }

  destroy() { this.img.destroy(); this.shadow.destroy(); this.feet.destroy(); }
}
