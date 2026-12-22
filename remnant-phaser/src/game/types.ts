import type Phaser from 'phaser';
import type { Controls } from './controls';
import type { PhaserSave } from './save';
import type { Derived } from '../../../remnant/src/game/state';
import type { HitInfo } from '../../../remnant/src/game/entity';
import type { SkillId } from './abilities';

/** A blow aimed at Elior. `dir` is the way it travels (0: no side, e.g. a hazard). */
export interface Blow {
  dmg: number;
  dir: number;
  /** A melee attacker, staggered when the blow is parried or meets the Shield of Faith. */
  src?: { parried(): void; ent?: object };
  ranged?: boolean;
  /** Ground hazards (spikes, eruptions, fire waves): no dodge, parry or guard turns them; jump or leave. */
  hazard?: boolean;
  /** A blow too heavy to parry or block: dodge it. */
  unblockable?: boolean;
}

/** Anything Elior can strike: foes, bosses and their adds. */
export interface FoeLike {
  alive: boolean;
  hp?: number;
  /** An elite's Mark (the shared game/affixes.ts), if it carries one. */
  readonly mark?: import('../../../remnant/src/game/affixes').MarkId | null;
  removed: boolean;
  box: Phaser.Geom.Rectangle;
  x: number;
  hit(dmg: number, dir: number, force: number, crit?: boolean, details?: Partial<HitInfo>): boolean;
  update(dt: number): void;
  remove(): void;
  /** Its physics body, so the world can collide it with the room (classic foes collide themselves). */
  rect?: Phaser.GameObjects.Rectangle;
}

/** What the boss bar reads, from a Crown or a classic boss. */
export interface BossView {
  alive: boolean;
  state: string;
  hp: number;
  maxHp: number;
  ward: boolean;
  phaseMarks: number[];
  poise: number;
  maxPoise: number;
}

/** What actors need from the world scene (kept as an interface to avoid import cycles). */
export interface WorldApi {
  sc: Phaser.Scene;
  controls: Controls;
  save: PhaserSave;
  /** Elior's stats, derived from the save as the original does (game/state.ts derive). */
  /** The fighting hero's stats. */
  readonly d: Derived;
  /** Work the heroes' stats out again (after gear, points or a switch). */
  refreshStats(): void;
  /** Tile type at a tile coordinate (solid outside the room's sides). */
  tileAt(tx: number, ty: number): number;
  player: { x: number; y: number; feet: number; dead: boolean; hp: number; maxHp: number; hurt(h: Blow): boolean };
  foes(): FoeLike[];
  /** The Legendary Powers on the fighting hero's gear (game/legends.ts). */
  legends?: import('./legends').Legends;
  /** What a wet or chilled foe does under the next blow (game/reactions.ts). */
  reactions?: import('./reactions').Reactions;
  /** What the hero in play keeps doing, for the bosses that read a habit (game/counsel.ts). */
  counsel?: import('./counsel').Counsel;
  /** Hostile projectiles in flight (classic `Proj`s): centre x/y, size, and `remove` to destroy one. */
  enemyShots(): readonly { x: number; y: number; w: number; h: number; remove: boolean }[];
  castCovenant(id: SkillId): void;
  lightWave(): void;
  /** A generated sound; `x` pans it by where it is on screen. */
  playEffect(name: string, o?: { x?: number; vol?: number; pitch?: number }): void;
  /** A hero's blow landed. `rally` false for a light tick (burning ground): it wins back no Rally, spends no Close Call and sets off no reaction. */
  heroHit(f: FoeLike, damage: number, heavy: boolean, crit?: boolean, rally?: boolean, note?: import('./reactions').BlowNote): void;
  strikeLamps(box: { x: number; y: number; w: number; h: number }): void;
  /** A shot that broke on stone at `box`: a cracked wall falls to it (Uri's fire; the others' blows go by strikeLamps). */
  strikeWall?(box: { x: number; y: number; w: number; h: number }): void;
  /** A foe's blow about to land: what it takes (a Wilderness run's accursed chest deepens it). */
  foeBlow?(dmg: number): number;
  /** A blow that breaks no lamps (Uri's fire) but chips a cracked wall within `r` of (x, y) (game/waymarks.ts). */
  strikeWalls?(x: number, y: number, r: number): void;
  /** Hook-rings, warm vents and cracked walls (game/waymarks.ts). */
  waymarks?: import('./waymarks').Waymarks;
  /** Bring a new foe into the room (a boss's adds). */
  addFoe(f: FoeLike): void;
  /** Room width in pixels. */
  roomW(): number;
  banner(title: string, sub: string): void;
  toast(text: string): void;
  /** Balm is sealed (a replay under the Fire's Fasting). */
  readonly fasting: boolean;
  bossBar(name: string | null, sub?: string): void;
  onBossDefeated(key: string): void;
  /** A short freeze on a heavy impact. */
  hitstop(sec: number): void;
  /** A finishing moment: shake, slow motion and a push in (never for ordinary hits). */
  finale(x: number, y: number, power?: number): void;
  /** Once a room the AI partner pulls the player back up; true if it did. */
  partnerRevive?(): boolean;
  /** A Wilderness run's gift may turn back a fall from a blow (game/wilderness/run.ts, wildRevive). */
  turnFall?(): boolean;
  /** A short-lived light (POLISH_PLAN §11b). */
  flashLight?(x: number, y: number, r: number, c: string, d?: number): void;
  shake(intensity: number, ms: number): void;
  /** A ring of bent air spreading from a big blast (visuals.ts distortion map). */
  shockwave?(x: number, y: number, r: number, d?: number): void;
  /** Slow the fight (foes, projectiles, effects) but not the hero, for `sec` seconds. */
  slowTime(sec: number, scale: number): void;
  /** The letterbox and a slight push in, for a hero's cinematic combo (off again after). */
  cinematic?(on: boolean): void;
  /** Turn the summoned Echoes onto a foe, as a swap hands one over. */
  echoesFocus(f: FoeLike): void;
  floatText(x: number, y: number, text: string, color: string, crit?: boolean): void;
  spark(x: number, y: number, color: number, n?: number): void;
  /** An impact burst from the V02 sheet: 0 hit, 1 crit, 2 heavy, 3 parry. */
  burst(x: number, y: number, kind: number, heavy?: boolean, sheet?: 'vfx-impacts' | 'vfx-unshorn'): void;
  /** The Unshorn's impact frame at the point a fist lands (Visuals.impactFrame). */
  impactFrame(x: number, y: number, big: boolean): void;
  onFoeDied(xp: number, silver: number, x: number, y: number, eliteId?: string, foe?: import('../../../remnant/src/game/enemies').Enemy): void;
}
