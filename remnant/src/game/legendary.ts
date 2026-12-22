// Legendary Powers: build-changing effects carried on gear, one per piece, up to seven worn at once.
// Bosses always drop a legendary piece, elites often, chests sometimes, ordinary foes rarely. Breaking one down
// (a sale or Dov's Dismantle) writes its power into the Codex for good, and Dov imprints a learned power onto
// another piece. Another piece of a power already learned deepens it, to rank III (SaveData.codexRank; what the ranks do
// is legendRanks.ts). The effects themselves are the Phaser build's (remnant-phaser/src/game/legends.ts). Uri and Barak (Phaser
// build) wear Elior's kinds of gear and have powers of their own; Brimstone ('both') is any hero's.
import { ITEMS, ARCHER_SLOTS, type ItemInst, type Rarity } from './data';
import type { SaveData } from './state';
import type { Loot } from './tiles';

/** A hero who wears gear. Uri's and Barak's gear is of Elior's kinds (helm, armor, weapon...), Tirzah's her own. */
export type Wearer = 'elior' | 'tirzah' | 'uri' | 'barak';
export type LegendHero = Wearer | 'both';
export interface Legend { name: string; hero: LegendHero; desc: string; color: string }

export const LEGENDS: Record<string, Legend> = {
  chariot: { name: 'Chariot of Fire', hero: 'elior', color: '#ff9a3a', desc: 'Dodging leaves a road of fire that burns every foe who crosses it.' },
  thunder: { name: 'Voice of Thunder', hero: 'elior', color: '#c9b8ff', desc: 'Critical blows call down lightning that leaps to four more foes.' },
  jericho: { name: 'Trumpet of Jericho', hero: 'elior', color: '#ffe6a8', desc: 'A perfect parry looses a shockwave that hurls back and wounds every foe nearby.' },
  gideon: { name: 'Swords of Gideon', hero: 'elior', color: '#fff1c4', desc: 'A combo\'s finishing blow calls three swords of light that circle you for six seconds, cutting all they touch.' },
  samson: { name: 'Samson\'s Fall', hero: 'elior', color: '#ffb347', desc: 'A plunge brings falling stars down along the floor on either side.' },
  pillar: { name: 'Pillar of Fire', hero: 'elior', color: '#ff7a3a', desc: 'Heavy blows raise a pillar of fire beneath the foe.' },
  whirlwind: { name: 'Whirlwind', hero: 'elior', color: '#9fd8ff', desc: 'Every eighth blow in a chain raises a whirlwind that drags foes in and shreds them.' },
  brimstone: { name: 'Brimstone', hero: 'both', color: '#ff6a3a', desc: 'Foes you slay burst into fire that spreads to those beside them.' },
  hawk_split: { name: 'Quiver of the Hawk', hero: 'tirzah', color: '#a6efdc', desc: 'An arrow that slays splits into three bolts that seek new foes.' },
  falling_star: { name: 'Falling Star', hero: 'tirzah', color: '#fff6dc', desc: 'Charged and perfect arrows burst in a blast of starlight where they strike.' },
  arrow_rain: { name: 'Rain of Arrows', hero: 'tirzah', color: '#ffd27a', desc: 'Every sixth arrow that lands calls a rain of arrows down on its foe.' },
  hawk_spirit: { name: 'Spirit of the Hawk', hero: 'tirzah', color: '#c8f0e4', desc: 'Critical arrows loose a spirit hawk that strikes up to three foes.' },
  wind_volley: { name: 'Wind Volley', hero: 'tirzah', color: '#dff4ff', desc: 'Dodging looses a fan of five arrows of wind behind you.' },
  coals: { name: 'Coals of Juniper', hero: 'uri', color: '#ff7a2a', desc: 'Uri\'s Combust leaves a bed of coals that burns every foe standing in it.' },
  kindled: { name: 'Kindled Heart', hero: 'uri', color: '#ffb347', desc: 'Uri\'s Heat cools half as fast, and once he is Warm it never falls below Warm.' },
  returning_arc: { name: 'The Returning Bolt', hero: 'barak', color: '#8fdcff', desc: 'Barak\'s Chain Lightning, at its last foe, leaps back to the first and strikes it again.' },
  static_field: { name: 'Field of Static', hero: 'barak', color: '#bff0ff', desc: 'Barak\'s Thunder Drop leaves a field of static where he lands that shocks every foe in it.' },
};
export const LEGEND_IDS = Object.keys(LEGENDS);

/** Whose kind of gear a piece is. */
export const gearHero = (id: string): 'elior' | 'tirzah' => ((ARCHER_SLOTS as string[]).includes(ITEMS[id]?.slot) ? 'tirzah' : 'elior');
/** The powers that drop for a hero. */
export const legendsFor = (hero: Wearer) => LEGEND_IDS.filter((k) => LEGENDS[k].hero === hero || LEGENDS[k].hero === 'both');
/** Does a power act for this hero? Uri and Barak, in Elior's kinds of gear, also carry his powers where their blows
 * reach the same hooks. */
export const legendActsFor = (id: string, hero: Wearer) => {
  const h = LEGENDS[id]?.hero;
  return !!h && (h === hero || h === 'both' || (h === 'elior' && (hero === 'uri' || hero === 'barak')));
};
/** The kind of gear a power goes on (null: any). */
const legendGear = (h: LegendHero) => (h === 'both' ? null : h === 'tirzah' ? 'tirzah' : 'elior');

/** Who is fighting, for the drops (a host build sets it; the original edition has only Elior and Tirzah's gear). */
let wearerNow: () => Wearer = () => 'elior';
export function setLegendWearer(fn: () => Wearer) { wearerNow = fn; }
export const legendOf = (it: ItemInst | undefined | null) => (it?.legend ? LEGENDS[it.legend] : undefined);

/** How likely each source is to drop a legendary piece. */
export const LEGEND_CHANCE = { boss: 1, elite: 0.35, chest: 0.2, foe: 0.012 } as const;
export type LegendSource = keyof typeof LEGEND_CHANCE;

/** The deepest a power goes. */
export const RANK_MAX = 3;
/** A power's rank in the Codex: 0 until it is learned, then I to III. */
export const codexRank = (s: SaveData, id: string) => (s.codex?.includes(id) ? Math.min(RANK_MAX, Math.max(1, s.codexRank?.[id] ?? 1)) : 0);

/** A power for a piece of a hero's gear, leaning toward ones not yet learned, and once all are, toward ones that can
 * still deepen. */
export function rollLegend(s: SaveData | null, hero: Wearer, random = Math.random) {
  const all = legendsFor(hero), unlearned = all.filter((k) => !s?.codex?.includes(k));
  const fresh = unlearned.length || !s ? unlearned : all.filter((k) => codexRank(s, k) < RANK_MAX);
  const pool = fresh.length && random() < 0.7 ? fresh : all;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

/** The hero a drop of this kind of gear is for: Elior's kinds go to Uri or Barak while one of them fights. */
export function dropHero(item: string, wearer: Wearer = wearerNow()): Wearer {
  const kind = gearHero(item);
  return kind === 'elior' && (wearer === 'uri' || wearer === 'barak') ? wearer : kind;
}

/** Turn a gear drop into a legendary one: at least Legendary rarity, and a power for the hero it is for. */
export function legendary(s: SaveData | null, l: Loot, random = Math.random): Loot {
  if (!l.item || !ITEMS[l.item]) return l;
  return { ...l, rarity: Math.max(l.rarity ?? ITEMS[l.item].rarity, 4) as Rarity, legend: rollLegend(s, dropHero(l.item), random) };
}

/** The powers of the gear a hero wears (one per piece), into `out`. Uri's and Barak's gear (`eq`) is the host's. */
export function wornLegends(s: SaveData, hero: Wearer, out: Set<string>, eq?: Partial<Record<string, string>>) {
  out.clear();
  eq ??= hero === 'tirzah' ? s.archer?.equipment ?? {} : hero === 'elior' ? s.equipment : {};
  for (const uid of Object.values(eq)) {
    if (!uid) continue;
    const it = s.inventory.find((i) => i.uid === uid);
    if (it?.legend && legendActsFor(it.legend, hero)) out.add(it.legend);
  }
  return out;
}

/** The rank breaking this piece down would bring its power to: 1 for one not yet learned, 2 or 3 for a further piece of
 * one that is, 0 when it has nothing to teach. A piece teaches once (a sale bought back does not teach again), and a
 * power Dov imprinted came from the Codex. */
export function teaches(s: SaveData, it: Pick<ItemInst, 'legend' | 'taught'>) {
  if (!it.legend || !LEGENDS[it.legend]) return 0;
  const r = codexRank(s, it.legend);
  return r === 0 ? 1 : it.taught || r >= RANK_MAX ? 0 : r + 1;
}
/** Breaking a legendary piece down writes its power into the Codex, or deepens it there. Returns the rank it came to,
 * 0 when nothing changed. */
export function learnLegend(s: SaveData, it: ItemInst) {
  const to = teaches(s, it);
  if (!to) return 0;
  const id = it.legend!;
  if (to === 1) (s.codex ??= []).push(id);
  else (s.codexRank ??= {})[id] = to;
  it.taught = true;
  return to;
}
/** Keep a loaded Codex well-formed: ranks whole, II or III, and a power with a rank is one that was learned. */
export function settleCodex(s: SaveData) {
  if (s.codex !== undefined && !Array.isArray(s.codex)) delete s.codex;
  if (s.codex) s.codex = [...new Set(s.codex.filter((k) => typeof k === 'string'))];
  const was = s.codexRank as unknown;
  if (was === undefined) return;
  s.codexRank = {};
  if (was && typeof was === 'object' && !Array.isArray(was)) for (const [id, v] of Object.entries(was)) {
    const r = Math.min(RANK_MAX, Math.floor(Number(v)));
    if (!(r >= 2)) continue;
    s.codexRank[id] = r;
    if (!s.codex?.includes(id)) (s.codex ??= []).push(id);
  }
}

/** What Dov asks to imprint a learned power onto a piece. */
export function imprintCost(it: ItemInst) {
  return { silver: 400 + it.rarity * 250 + it.plus * 100, shards: 2 + Math.max(0, it.rarity - 2) };
}
/** The pieces a learned power can go onto: the hero's gear that does not already carry it. */
export function imprintable(s: SaveData, id: string) {
  const l = LEGENDS[id];
  if (!l) return [];
  return s.inventory.filter((it) => {
    const base = ITEMS[it.id];
    if (!base || ['material', 'key', 'consumable'].includes(base.slot) || it.legend === id) return false;
    const kind = legendGear(l.hero);
    return !kind || kind === gearHero(it.id);
  });
}
export function imprint(s: SaveData, it: ItemInst, id: string, shardKey: string) {
  const c = imprintCost(it);
  if (!s.codex?.includes(id) || !imprintable(s, id).includes(it) || s.silver < c.silver || (s.materials[shardKey] ?? 0) < c.shards) return false;
  s.silver -= c.silver;
  s.materials[shardKey] -= c.shards;
  it.legend = id;
  it.taught = true;
  return true;
}
