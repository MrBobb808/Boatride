// The Psalms that ride a landed blow, for the heroes whose blows are not Elior's swing (his reads them in player.ts
// strike()): Tirzah's arrows and dagger (bow.ts), Uri's fire (uriKit.ts) and Barak's lightning (barak.ts). Each kit
// asks psalmEdge before its blow lands and psalmLanded after; the two are called as a pair, with nothing between.
import { wears } from './psalms';
import type { PhaserSave } from './save';
import type { FoeLike } from './types';

/** What these Psalms need from the hero (the Player). */
interface Hero { clock: number; psalmCrits: number; maxCe: number; counterMult: number }

/** For the checks: how often each Psalm has ridden a blow that was not Elior's. */
export const psalmTally = { hunt: 0, refiner: 0, idol: 0, balance: 0, swarm: 0 };

/** What the Psalms add to the blow about to land. One object, reused: read it before the next blow. */
export const edge = { mult: 1, poise: 1, crit: false, spent: false };

/**
 * Before a blow lands: the Hunt's mark (half again as much on a parried foe), the Refiner's readied critical blows
 * (`light` ticks such as burning ground do not spend them), the Broken Idol (a heavy blow breaks a guard 40% faster)
 * and the Broken Fetters (every blow 20%). `crit` is the blow's own roll; `critDmg` what a critical blow multiplies by.
 */
export function psalmEdge(s: PhaserSave, p: Hero, f: FoeLike, heavy: boolean, crit: boolean, critDmg: number, light = false) {
  const marked = ((f as { e?: { psalmMarkT?: number } }).e ?? (f as { psalmMarkT?: number })).psalmMarkT ?? 0;
  const hunt = marked > p.clock, idol = heavy && wears(s, 'broken_idol');
  edge.spent = !light && p.psalmCrits > 0;
  // A Close Call's counter rides the blow as it lands (World.heroHit spends it), never a light tick.
  edge.mult = (hunt ? 1.5 : 1) * (edge.spent && !crit ? critDmg : 1) * (light ? 1 : p.counterMult);
  edge.crit = crit || edge.spent;
  edge.poise = (wears(s, 'fetters') ? 1.2 : 1) * (idol ? 1.4 : 1);
  if (hunt) psalmTally.hunt++;
  if (idol) psalmTally.idol++;
  return edge;
}

/**
 * After the blow landed (`crit` as it landed): a readied critical blow is spent, the Balance returns Covenant Energy
 * on a critical blow, and the Swarm strikes a combo's `third` blow twice, the light following it in.
 */
export function psalmLanded(s: PhaserSave, p: Hero, f: FoeLike, crit: boolean, spent: boolean, dmg: number, dir: number, third: boolean) {
  if (spent && p.psalmCrits > 0) { p.psalmCrits--; psalmTally.refiner++; }
  if (crit && wears(s, 'balance')) { s.ce = Math.min(p.maxCe, s.ce + 6); psalmTally.balance++; }
  if (third && wears(s, 'swarm') && f.alive && !f.removed && f.hit(Math.max(1, Math.round(dmg * 0.8)), dir, 0, false, { poise: 10 })) psalmTally.swarm++;
}
