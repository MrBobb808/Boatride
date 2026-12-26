// Bosses that read a habit (roadmap "Steady upgrades"). One tracker watches what the hero in play has done over the last
// several seconds, and five bosses each notice one habit that suits them and answer it with a move of their own:
//   the Crimson Marshal      rolls chained            his combo, the second cut held until the next roll is spent
//   the Locust King          Balm drunk in his reach  one dive on the drinker, at once
//   the Weigher              one blow over and over   his count, opening under the hero and running out both ways
//   the Prince of the Storm  hanging in the air       both wings beaten down on whatever is off the stones
//   the Prince of Grecia     staying far off          his charge, which wheels and comes back once
// The moves live with the bosses (remnant/src/game, `answers(this, habit)`); this module is the host that says yes. A
// boss speaks his line the first time in a fight and is ringed each time. `ROWS` and `SHARP` are the whole tuning. The
// Prince of Tyrus reads blows by himself (bosses13.ts) and is not here. Nothing is allocated in a frame.
import type { WorldApi } from './types';
import type { Player } from './player';
import type { ClassicLayer } from '../classic/layer';
import type { BossBase } from '../../../remnant/src/game/bosses2';
import { setCounsel, type Habit } from '../../../remnant/src/game/counsel';
import { G } from '../classic/shim/ctx';
import { settings } from '../classic/shim/settings';
import { fx } from '../../../remnant/src/render/fx';
import { sfx } from '../classic/shim/audio';

interface Row {
  habit: Habit;
  /** What he says of it: original words, never scripture. */
  line: string;
  color: string;
  /** While this holds, the fight itself asks for the habit, and it does not count. */
  asked?: (b: BossBase) => boolean;
}
export const ROWS: Record<string, Row> = {
  marshal: { habit: 'roll', color: '#ff6a7a', line: 'You roll, and roll again. My second cut will wait for you.' },
  locust_king: { habit: 'balm', color: '#c9a8ff', line: 'Drink within my reach, and I drink after you.' },
  weigher: { habit: 'repeat', color: '#d8a8ff', line: 'One stroke, over and over. I have it numbered.' },
  // Out of reach in the clouds or become the storm, he must be fought from the air.
  storm_prince: { habit: 'air', color: '#bfe0ff', line: 'You hang in my house. Come down out of it.', asked: (b) => (b as BossBase & { aloft?: boolean }).aloft === true },
  grecia_prince: { habit: 'range', color: '#ff8a6a', line: 'Stand as far off as you like. I will cross it twice.',
    // While he calls the four winds nobody can stand near him.
    asked: (b) => (b as BossBase & { ward?: boolean }).ward === true },
};

/** How sharp the reading is, by Settings → Boss difficulty. `every`: the least seconds of play between two answers. */
interface Sharp { every: number; rolls: number; drinks: number; air: number; far: number; blows: number }
export const SHARP: Record<'normal' | 'hard' | 'merciless', Sharp> = {
  normal: { every: 30, rolls: 4, drinks: 2, air: 0.75, far: 0.7, blows: 12 },
  hard: { every: 13, rolls: 2, drinks: 1, air: 0.55, far: 0.5, blows: 8 },
  merciless: { every: 10, rolls: 2, drinks: 1, air: 0.48, far: 0.42, blows: 6 },
};
/** The seconds looked back over, and the least of them that must count; how far off is far (the Prince of Grecia keeps a
 * spear's length, 105); how near a drink must be; and what still counts as "now". */
export const LOOK = { window: 6, least: 3.5, far: 92, reach: 250, rolls: 5, now: 1.2, drink: 1.5, blow: 1.8 };

const RATE = 10, N = LOOK.window * RATE;
/** Style notes that are no blow of their own (style.ts hears them beside the blow, or without one). */
const NO_BLOW = new Set(['close_call', 'perfect_parry', 'jump_cancel', 'pogo', 'perfect_draw', 'interrupt', 'shot_down', 'recall', 'hook', 'combust']);
/** Moves that are steps of one string of plain strikes. */
const STRING: Record<string, string> = { 'arc-burst': 'spark-jab', 'flame-bolt': 'fireball', bow_perfect: 'bow_quick' };

/** One move's blows come this close together (s); one that rains down may leave longer gaps. */
const ONE_MOVE = 0.25, RAINS: Record<string, number> = { rain: 0.6, jonathan: 0.6 };

/** What every jump in the air past the Plume's adds to a leap's length: with the Bearing Wings' (game/wings.ts) an ordinary
 * leap hangs 1.4 times as long, so hanging must fill that much more of the seconds; never all of them (`most`). */
export const LEAP = { more: 0.41, most: 0.9 };
/** The share of the seconds in the air that is hanging, for a hero with `jumps` in the air. */
export const airShare = (s: { air: number }, jumps: number) => (jumps > 1 ? Math.min(LEAP.most, s.air * (1 + LEAP.more * (jumps - 1))) : s.air);

/** The share of the last `N` samples in which something was so, of those that count. */
class Share {
  /** 0 a sample that does not count, 1 not so, 2 so. */
  private readonly ring = new Uint8Array(N);
  private i = 0;
  private counted = 0;
  private yes = 0;
  /** Seconds since it was last so. */
  since = 99;
  add(on: boolean, counts = true) {
    const v = !counts ? 0 : on ? 2 : 1, old = this.ring[this.i];
    this.counted += (v ? 1 : 0) - (old ? 1 : 0);
    this.yes += (v === 2 ? 1 : 0) - (old === 2 ? 1 : 0);
    this.ring[this.i] = v;
    this.i = (this.i + 1) % N;
    this.since = v === 2 ? 0 : this.since + 1 / RATE;
  }
  /** Nothing is made of less than `LOOK.least` seconds. */
  get share() { return this.counted < LOOK.least * RATE ? 0 : this.yes / this.counted; }
  clear() { this.ring.fill(0); this.counted = this.yes = 0; this.since = 99; }
}

export class Counsel {
  /** Off only in the checks that weigh a fight with and without it. */
  on = true;
  /** Every answer of this fight: what, when, and whether he spoke (for the checks). */
  readonly answered: { key: string; habit: Habit; t: number; spoke: boolean }[] = [];
  /** Seconds of play. */
  t = 0;
  private boss: BossBase | null = null;
  private next = 0;
  private said = false;
  private sampleT = 0;
  private hero = '';
  private state = '';
  // What the hero has done.
  readonly air = new Share();
  readonly far = new Share();
  /** When the last chained rolls began, newest first. */
  private readonly rolls = new Float64Array(6).fill(-99);
  private drinkT = -99;
  drinks = 0;
  private blowId = '';
  private family = '';
  private blowT = -99;
  /** When the last blow of that move landed, counted or not. */
  private hitT = -99;
  /** Blows of one kind landed running. */
  run = 0;

  constructor(private w: WorldApi & { hud: { caption(t: string | null, secs?: number): void } }, private L: ClassicLayer, private p: () => Player) { setCounsel(this.ask); }

  /** A new room, a new boss or another hero: nothing is held against him. */
  clear() {
    this.boss = null;
    this.answered.length = 0;
    this.forget();
  }
  private forget() {
    this.air.clear(); this.far.clear(); this.rolls.fill(-99);
    this.drinkT = this.blowT = this.hitT = -99; this.drinks = this.run = 0; this.family = this.blowId = '';
  }
  destroy() { setCounsel(null); }

  /** A boss with a row of his own stands: his fight begins with nothing against the hero. */
  private meet(b: BossBase) {
    if (b === this.boss || !(b.key in ROWS) || b.dying) return;
    this.boss = b; this.said = false; this.next = 0; this.answered.length = 0; this.forget();
  }

  /** A roll, Flame Dash or Lightning Step begins; `n` > 0 when it was chained on another (swift.ts RollChain). */
  rolled(n: number) {
    if (n <= 0) return;
    this.rolls.copyWithin(1, 0);
    this.rolls[0] = this.t;
  }
  /** A move has landed (style.ts's name for it). The steps of one string are one kind of blow; a move's many hits, one,
   * however long it goes on (each is measured from the hit before it). */
  blow(move: string) {
    if (NO_BLOW.has(move)) return;
    const again = move === this.blowId && this.t - this.hitT < (RAINS[move] ?? ONE_MOVE);
    this.hitT = this.t;
    if (again) return;
    const plain = move.replace(/[-_]?\d+$/, ''), family = STRING[plain] ?? plain;
    this.run = family === this.family && this.t - this.blowT < 3 ? this.run + 1 : 1;
    this.family = family; this.blowId = move; this.blowT = this.t;
  }

  update(dt: number) {
    this.t += dt;
    const b = this.L.boss as BossBase | null, p = this.p();
    // The Weigher's pans and halves stand as bosses too; only one with a row of his own is read for.
    if (b) this.meet(b);
    const boss = this.boss;
    if (!boss) return;
    if (boss.remove || boss.dying) { this.boss = null; return; }
    if (p.hero !== this.hero) { this.hero = p.hero; this.forget(); }
    const st = p.state;
    if (st !== this.state) {
      // A cast or a throw between blows is another kind of blow.
      if (st === 'cast') { this.run = 0; this.family = ''; }
      if (st === 'heal' && Math.abs(p.x - boss.x) < LOOK.reach) { this.drinks++; this.drinkT = this.t; }
      this.state = st;
    }
    if ((this.sampleT += dt) < 1 / RATE) return;
    this.sampleT = Math.min(this.sampleT - 1 / RATE, 1 / RATE);
    // Only a fight counts: not his rising, his kneeling or a cutscene.
    if (G.inCutscene || p.dead || (boss.state !== 'idle' && boss.state !== 'attack')) return;
    // Nor what the fight itself asks for: the seconds pass, and are held neither for him nor against him.
    const counts = !ROWS[boss.key].asked?.(boss);
    this.air.add(!p.onGround && st !== 'swim' && st !== 'hurt', counts);
    // Far, and not on his way in.
    const dx = boss.x - p.x;
    // The four winds outlast the seconds looked back over: he remembers what went before them, or he would have
    // forgotten it each time he came to choose, and in his last phase hardly ever answer.
    if (counts) this.far.add(Math.abs(dx) > LOOK.far && p.body.velocity.x * Math.sign(dx) < 60);
    else this.far.since += 1 / RATE;
  }

  /** Has the hero the habit now, as sharply as this difficulty looks? It must be fresh: stop, and it is gone. */
  has(h: Habit, s: Sharp = this.sharp): boolean {
    switch (h) {
      case 'roll': return this.t - this.rolls[s.rolls - 1] < LOOK.rolls && this.t - this.rolls[0] < LOOK.now * 2;
      case 'balm': return this.t - this.drinkT < LOOK.drink && this.drinks >= s.drinks;
      case 'air': return this.air.share >= airShare(s, this.p().airJumpCount()) && this.air.since < LOOK.now;
      case 'range': return this.far.share >= s.far && this.far.since < LOOK.now;
      case 'repeat': return this.run >= s.blows && this.t - this.blowT < LOOK.blow;
    }
  }
  get sharp() { return SHARP[settings.bossDifficulty] ?? SHARP.hard; }

  /** A boss free to act asks (remnant/src/game/counsel.ts). */
  private ask = (b: BossBase, h: Habit): boolean => {
    this.meet(b);
    if (!this.on || b !== this.boss || this.t < this.next || this.p().dead) return false;
    const row = ROWS[b.key];
    if (row.habit !== h || !this.has(h)) return false;
    this.next = this.t + this.sharp.every;
    this.answered.push({ key: b.key, habit: h, t: this.t, spoke: !this.said });
    const r = b.hurtbox();
    fx.ring(b.x, r.y - 6, 30, 6, row.color, 0.45, 2);
    sfx('veil', { pan: this.L.pan(b.x), pitch: 1.4, vol: 0.5 });
    if (!this.said) { this.said = true; this.w.hud.caption(`${b.name}: “${row.line}”`, 3.4); }
    return true;
  };
}
