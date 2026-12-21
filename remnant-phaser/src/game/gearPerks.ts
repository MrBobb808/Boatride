// Hero lines on drops (the shared game/perks.ts table): an Epic or better piece now and then carries a line that only
// one hero's kit reads. Tirzah's gear is hers alone, so her pieces can carry hers whoever finds them; Uri and Barak
// wear Elior's kinds of gear, so a piece carries theirs only when it falls for the one in play. The kits ask
// perkCount for what the hero wears: Barak's Chain Lightning (barak.ts), Uri's Heat (uriKit.ts), Tirzah's piercing
// shots (bow.ts).
import { ITEMS, ARCHER_SLOTS, type Slot } from '../../../remnant/src/game/data';
import { PERKS, type PerkHero } from '../../../remnant/src/game/perks';
import type { Loot } from '../../../remnant/src/game/tiles';
import type { SaveData } from '../../../remnant/src/game/state';
import type { PhaserSave } from './save';

/** The chance an Epic or better drop carries a hero line. */
export const PERK_CHANCE = 0.35;
const LINES: Record<PerkHero, string[]> = { tirzah: [], uri: [], barak: [] };
for (const [id, p] of Object.entries(PERKS)) LINES[p.hero].push(id);
const isHers = (slot: Slot | string) => (ARCHER_SLOTS as string[]).includes(slot);

/** Maybe give a drop a hero line, for the hero it can serve (see above). */
export function rollPerk(l: Loot, hero: string | undefined, random = Math.random): Loot {
  const base = l.item ? ITEMS[l.item] : undefined;
  if (!base || l.perk || (l.rarity ?? base.rarity) < 3) return l;
  const who: PerkHero | null = isHers(base.slot) ? 'tirzah' : hero === 'uri' || hero === 'barak' ? hero : null;
  if (!who || !LINES[who].length || random() >= PERK_CHANCE) return l;
  return { ...l, perk: LINES[who][Math.min(LINES[who].length - 1, Math.floor(random() * LINES[who].length))] };
}

// What each hero wears, counted at most four times a second: Uri's Heat asks every frame.
const counts = new Map<string, number>();
let countedAt = -1e9, countedFor: SaveData | null = null;
function recount(s: SaveData) {
  counts.clear();
  const ps = s as PhaserSave;
  const wear = (hero: PerkHero, eq: Partial<Record<string, string>> | undefined) => {
    if (!eq) return;
    for (const uid of Object.values(eq)) {
      if (!uid) continue;
      const it = s.inventory.find((i) => i.uid === uid);
      const p = it?.perk ? PERKS[it.perk] : undefined;
      // A line belongs to one hero, so its id alone is the key (no string is built on the per-frame path).
      if (p && p.hero === hero) counts.set(it!.perk!, (counts.get(it!.perk!) ?? 0) + 1);
    }
  };
  wear('tirzah', ps.archer?.equipment);
  wear('uri', ps.kits?.uri?.equipment);
  wear('barak', ps.kits?.barak?.equipment);
}

/** How many worn pieces of this hero carry the line. */
export function perkCount(s: SaveData, hero: PerkHero, id: string) {
  const now = performance.now();
  if (countedFor !== s || now - countedAt > 250) { recount(s); countedAt = now; countedFor = s; }
  return PERKS[id]?.hero === hero ? counts.get(id) ?? 0 : 0;
}

/** Count again now (after an equip, or for a test). */
export function recountPerks() { countedAt = -1e9; }
