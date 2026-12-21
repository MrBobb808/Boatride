// Gear rolls shared by the world and arena rewards.
import { ITEMS } from './data';
import type { Loot } from './tiles';

/** Where a drop is found: the hero's level and the chapter (or its equivalent in the Horde and the Trial). */
export interface GearDepth { level: number; chapter: number;
  /** The most Power a drop there may carry (the Trial's arena: its round's, `waveLootPower`, so a drop keeps to the wave). */
  cap?: number }

// The pool widens with the chapter (`from`): plain pieces only, never a story keepsake, and none whose base would
// outgrow the chapters' trophies once Power and rarity are on it.
const GEAR_POOL: { id: string; w: number; from: number }[] = [
  { id: 'iron_cap', w: 3, from: 1 }, { id: 'chain_hauberk', w: 3, from: 1 }, { id: 'bronze_gauntlets', w: 3, from: 1 }, { id: 'greaves', w: 3, from: 1 },
  { id: 'copper_ring', w: 3, from: 1 }, { id: 'ember_lamp', w: 2, from: 1 }, { id: 'ring_of_vigil', w: 1, from: 1 }, { id: 'bell_shard', w: 1, from: 1 },
  { id: 'rusted_greatsword', w: 2, from: 1 }, { id: 'archer_bracers', w: 1, from: 1 }, { id: 'watchman_spear', w: 1, from: 1 }, { id: 'pilgrim_boots', w: 1, from: 1 },
  { id: 'sentinel_helm', w: 2, from: 2 }, { id: 'bulwark_plate', w: 2, from: 2 }, { id: 'sentinel_sigil', w: 1, from: 2 }, { id: 'brickmaker_wraps', w: 2, from: 2 },
  { id: 'tower_greaves', w: 2, from: 2 }, { id: 'pilgrim_band', w: 2, from: 2 }, { id: 'crimson_mantle', w: 2, from: 2 },
  { id: 'ember_brand', w: 2, from: 3 }, { id: 'frostwake_spear', w: 2, from: 3 },
].filter((g) => !ITEMS[g.id]?.unique);

/** The deepest chapter the journey has reached: the one after the last finished. */
export function reachedChapter(flags: Record<string, unknown>) {
  let done = 0;
  for (let n = 1; n <= 14; n++) if (flags['ch' + n + '_done']) done = n;
  return Math.min(14, done + 1);
}

/** The Trial's round as a chapter's depth: a new chapter every five rounds, to the last. */
export const trialChapter = (round: number) => Math.min(14, 1 + Math.floor(Math.max(0, round) / 5));

/** Gear Power for a drop: it climbs with the hero's level and the chapter, so a piece found late is worth carrying.
 * Tirzah's drops (archerLootPower) use the same numbers. */
export const gearPower = (level: number, chapter: number) =>
  Math.round(6 + Math.pow(Math.max(1, level), 1.35) + Math.min(14, Math.max(1, chapter)) * 3);

/** The highest rarity a drop can reach there: Legendary, Covenant from the Fallen Crowns (VII) on. */
export const gearRarityCap = (chapter: number) => (chapter >= 7 ? 5 : 4);

/**
 * One piece of Elior's kind of gear (Uri and Barak wear the same kinds). Without a depth it is the original's roll:
 * the early pool, no Power, Legendary at most. With one, the pool widens with the chapter, rarity rises with it
 * (a step at VI and another at XI) and its Power follows the hero's level, so a legendary from Gog beats one from
 * Chapter I.
 */
export function rollGear(minBoost = 0, at?: GearDepth, random = Math.random): Loot {
  const ch = at ? Math.min(14, Math.max(1, Math.floor(at.chapter) || 1)) : 1;
  let total = 0;
  for (const g of GEAR_POOL) if (g.from <= ch) total += g.w;
  let r = random() * total;
  let id = GEAR_POOL[0].id;
  for (const g of GEAR_POOL) {
    if (g.from > ch) continue;
    r -= g.w;
    if (r <= 0) { id = g.id; break; }
  }
  const base = ITEMS[id].rarity;
  const roll = random();
  let boost = roll < 0.6 ? 0 : roll < 0.9 ? 1 : roll < 0.985 ? 2 : 3;
  boost = Math.max(boost, minBoost, at ? Math.floor((ch - 1) / 5) : 0);
  const rarity = Math.min(at ? gearRarityCap(ch) : 4, base + boost);
  return at ? { item: id, rarity, power: Math.min(gearPower(at.level, ch), at.cap ?? Infinity) } : { item: id, rarity };
}
