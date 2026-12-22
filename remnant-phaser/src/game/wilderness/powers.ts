/**
 * A Legendary Power for one run (POLISH_PLAN §22 phase 5): the second well offers three that act for the hero in play,
 * in an order from the run's seed, and the one taken is carried to the run's end. It is never on a piece of gear and
 * never in the Codex: `Legends.refresh` adds it to the powers the worn gear gives (`wildPower` in run.ts).
 */
import { LEGEND_IDS, legendActsFor, type Wearer } from '../../../../remnant/src/game/legendary';
import { rng } from './gen';

/** Elior's powers Uri and Barak may wear but never set off: they have no plunge that ends in his slam. */
const IDLE: Partial<Record<Wearer, readonly string[]>> = { uri: ['samson'], barak: ['samson'] };
export const powerActs = (id: string, hero: Wearer) => legendActsFor(id, hero) && !IDLE[hero]?.includes(id);

const SALT: Record<Wearer, number> = { elior: 0x1b56c4e9, tirzah: 0x2f0b4a27, uri: 0x3c6ef372, barak: 0x5be0cd19 };
/** The three powers a run offers a hero, by its seed; `worn` (the powers of the hero's own gear) are passed over. */
export function powerOffer(seed: number, hero: Wearer, worn: ReadonlySet<string>): string[] {
  const r = rng(seed ^ SALT[hero]), all = LEGEND_IDS.filter((id) => powerActs(id, hero));
  for (let i = all.length - 1; i > 0; i--) { const j = r.int(0, i); [all[i], all[j]] = [all[j], all[i]]; }
  return all.filter((id) => !worn.has(id)).slice(0, 3);
}

/** The power taken: its place among the three, and what it is for each hero who has carried it. */
export interface RunPower { slot: number; by: Partial<Record<Wearer, string>> }
/** The run's power for a hero. One that acts for him is the same power; else the one in the same place of what the
 * seed offers him takes its part, and is his from then on. */
export function powerFor(p: RunPower, seed: number, hero: Wearer, worn: ReadonlySet<string>): string | null {
  const own = p.by[hero];
  if (own) return own;
  const shared = Object.values(p.by).find((id) => powerActs(id, hero) && !worn.has(id)), offer = powerOffer(seed, hero, worn);
  const id = shared ?? offer[Math.min(p.slot, offer.length - 1)];
  if (id) p.by[hero] = id;
  return id ?? null;
}
