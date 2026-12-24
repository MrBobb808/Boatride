// The roads out of a land (NEXT: the Horde as the field outside the gate). A land held opens two: each with its own
// monarch, its own danger and one boon. They are dealt from the run's seed, so Today's Horde, which has only the one
// road, sends everyone down the same. Neither is a land this run has crossed, until all nine are; and a Sally, which
// is three lands and three monarchs, never meets one of the three twice.
import { BIOMES, type Biome, type LandId } from './defs';
import { rng } from './ground';

export type BoonId = 'family' | 'relic' | 'rich' | 'well' | 'store';
export const BOONS: Record<BoonId, { name: string; says: string; icon: string }> = {
  family: { name: 'A family joins you', says: 'four more to bring in', icon: 'follow' },
  relic: { name: 'A relic waits there', says: 'choose one as you arrive', icon: 'star' },
  rich: { name: 'Rich ground', says: 'every shard is worth a quarter more', icon: 'shard' },
  well: { name: 'A well', says: 'half your health back, not a third', icon: 'water' },
  store: { name: 'An old store', says: 'one more redraw and one more banish', icon: 'store' },
};
/** What a road's boon does, in numbers. */
export const BOON = { family: 4, rich: 1.25, rest: 0.3, well: 0.5 };
export interface Road { land: Biome; boon: BoonId }

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const landOf = (id: LandId) => BIOMES.find((b) => b.id === id)!;

/** The two roads out of the run's last land. `crossed` holds every land so far, in order; `apart` keeps the monarchs apart. */
export function roads(seed: string, crossed: LandId[], apart: boolean): Road[] {
  const r = rng(hash(`${seed}|road|${crossed.length}`)), here = crossed[crossed.length - 1];
  r(); r();
  // Round again after all nine, but never straight back.
  const round = crossed.slice(Math.floor((crossed.length - 1) / BIOMES.length) * BIOMES.length);
  let lands = BIOMES.filter((b) => !round.includes(b.id));
  if (lands.length < 2) lands = BIOMES.filter((b) => b.id !== here && !round.slice(-4).includes(b.id));
  if (apart) { const met = new Set(crossed.map((id) => landOf(id).boss)), fresh = lands.filter((b) => !met.has(b.boss)); if (fresh.length >= 2) lands = fresh; }
  const pick = <T>(from: T[]) => from.splice(Math.floor(r() * from.length), 1)[0], left = [...lands], boons = Object.keys(BOONS) as BoonId[], out: Road[] = [];
  for (let i = 0; i < 3 && left.length; i++) {
    // Two monarchs to choose between, where there are two.
    const other = i ? left.filter((b) => out.every((o) => o.land.boss !== b.boss)) : left, land = pick(other.length ? [...other] : left);
    out.push({ land, boon: pick(boons) });
    left.splice(left.indexOf(land), 1);
  }
  return out;
}
