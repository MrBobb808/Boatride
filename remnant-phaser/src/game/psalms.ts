// Psalms (POLISH_PLAN §12d, after Hollow Knight's charms): each boss leaves one, and each changes how you play:
// combat, movement, or the Echoes and partner. Worn Psalms cost slots: three to begin, one more per Psalter Page
// found (three hidden in secret chests, two from bosses), up to seven. Every hero wears the same Psalms.
// Saved as the optional PhaserSave.psalms; Psalter Pages are key items.
import { ITEMS } from '../../../remnant/src/game/data';
import { ROOMS } from '../shared';
import type { PhaserSave } from './save';
import type { Derived } from '../../../remnant/src/game/state';
import type { PlayableHero } from './style';

export type PsalmId = 'broken_idol' | 'open_gate' | 'banner' | 'swarm' | 'furnace' | 'balance' | 'wind' | 'watch' | 'four_winds' | 'hunt' | 'cleansing' | 'refiner' | 'high_places' | 'firmament' | 'fetters' | 'bucklers' | 'walls' | 'hail';
export interface Psalm { id: PsalmId; name: string; cost: number; boss: string; bossName: string; kind: 'Combat' | 'Movement' | 'Echoes'; desc: string }

const P = (id: PsalmId, name: string, cost: number, boss: string, bossName: string, kind: Psalm['kind'], desc: string): Psalm => ({ id, name, cost, boss, bossName, kind, desc });
export const PSALMS: Psalm[] = [
  P('broken_idol', 'Psalm of the Broken Idol', 1, 'idol', 'the Gilded Idol', 'Combat', 'Heavy blows break a foe\'s guard 40% faster.'),
  P('open_gate', 'Psalm of the Open Gate', 2, 'gatekeeper', 'the Gatekeeper', 'Movement', 'A second air dash before you land.'),
  P('banner', 'Psalm of the Banner', 2, 'marshal', 'the Crimson Marshal', 'Echoes', 'Your Echoes strike 25% harder.'),
  P('swarm', 'Psalm of the Swarm', 2, 'locust_king', 'the Locust King', 'Combat', 'The third blow of a combo strikes twice: light follows the blade into the foe.'),
  P('furnace', 'Psalm of the Furnace', 1, 'golden_image', 'the Image of Gold', 'Combat', 'A perfect parry heals 8% of your health.'),
  P('balance', 'Psalm of the Balance', 1, 'weigher', 'the Weigher', 'Combat', 'Critical blows return 6 Covenant Energy.'),
  P('wind', 'Psalm of the Wind', 2, 'storm_prince', 'the Prince of the Storm', 'Movement', 'The air dash carries 40% further.'),
  P('watch', 'Psalm of the Watch', 2, 'persia_prince', 'the Prince of Persia', 'Echoes', 'The partner can pull you up twice in a room, not once.'),
  P('four_winds', 'Psalm of the Four Winds', 3, 'grecia_prince', 'the Prince of Grecia', 'Movement', 'With the Eagle Plume, one more jump in the air.'),
  P('hunt', 'Psalm of the Hunt', 2, 'beast_monarch', 'Varkhos', 'Combat', 'A foe you parry takes 50% more damage for 4 seconds.'),
  P('cleansing', 'Psalm of the Cleansing', 2, 'plague_monarch', 'Morvane', 'Echoes', 'Your Echoes have 30% more health.'),
  P('refiner', 'Psalm of the Refiner', 2, 'cinder_monarch', 'Azkar', 'Combat', 'A perfect parry makes your next three blows critical.'),
  P('high_places', 'Psalm of the High Places', 2, 'nation_gods', 'the Gods of the Nations', 'Combat', 'Every blow you take lands 8% lighter.'),
  P('firmament', 'Psalm of the Firmament', 2, 'north_king', 'the King of the North', 'Combat', 'Critical blows land 15% harder.'),
  P('fetters', 'Psalm of the Broken Fetters', 2, 'tyrus_prince', 'the Prince of Tyrus', 'Combat', 'Your blows break a foe\'s guard 20% sooner.'),
  P('bucklers', 'Psalm of the Bucklers', 2, 'meshech_tubal', 'the Princes of Meshech and Tubal', 'Combat', 'Your health is 12% greater.'),
  P('walls', 'Psalm of the Fallen Walls', 2, 'siege_colossus', 'the Engine of the North', 'Combat', 'Covenant Energy returns 25% faster.'),
  P('hail', 'Psalm of the Hail', 3, 'gog_prince', 'Gog', 'Combat', 'Your abilities recharge 15% faster.'),
];
export const PSALM = Object.fromEntries(PSALMS.map((p) => [p.id, p])) as Record<PsalmId, Psalm>;

/** The five Psalter Pages: two in Chapter I's secret chests, two from bosses, and the fifth in a hidden room of Chapter
 * II (game/secrets.ts pays it). */
export const PAGE_CHESTS: Record<string, string> = { cistern_chest: 'psalter_1', road_far_roof: 'psalter_2' };
export const PAGE_BOSSES: Record<string, string> = { marshal: 'psalter_3', storm_prince: 'psalter_4' };
export const BASE_SLOTS = 3, MAX_SLOTS = 7;
/** One Page more than the slots can grow: any four fill them, and the one found last has a legendary piece under it
 * (World.pieceUnder), wherever it was. */
export const PAGES = 5;

/** Story flags that mark a boss beaten in saves from before Psalms (the rewards flag came later). */
const BEATEN: Record<string, string> = { idol: 'idol_defeated', gatekeeper: 'gate_open', marshal: 'marshal_raised', locust_king: 'ch3_king_done', golden_image: 'ch4_image_done', weigher: 'ch5_weigher_done', storm_prince: 'ch6_storm_done', persia_prince: 'ch6_prince_done', grecia_prince: 'ch10_done', nation_gods: 'ch11_done', north_king: 'ch12_done', tyrus_prince: 'ch13_done', meshech_tubal: 'ch14_princes_done', siege_colossus: 'ch14_engine_done', gog_prince: 'ch14_gog_done' };

let ready = false;
/** The Psalter Pages are key items, and the two chests hold one each. Once, at startup. */
export function registerPsalms() {
  if (ready) return;
  ready = true;
  for (let n = 1; n <= PAGES; n++) {
    const id = `psalter_${n}`;
    ITEMS[id] = { id, name: 'Psalter Page', slot: 'key', rarity: 4, icon: 'book', value: 0, desc: `A leaf of an old psalter. Each opens room for one Psalm more, up to ${MAX_SLOTS} (on the Psalms page).` } as (typeof ITEMS)[string];
  }
  for (const r of Object.values(ROOMS)) for (const e of r.ents) if (e.t === 'chest' && PAGE_CHESTS[e.id] && !e.loot.some((l) => l.item === PAGE_CHESTS[e.id])) e.loot.push({ item: PAGE_CHESTS[e.id] });
}

const state = (s: PhaserSave) => (s.psalms ??= { owned: [], worn: [] });
export const slots = (s: PhaserSave) => Math.min(MAX_SLOTS, BASE_SLOTS + s.keyItems.filter((k) => k.startsWith('psalter_')).length);
export const used = (s: PhaserSave) => (s.psalms?.worn ?? []).reduce((n, id) => n + (PSALM[id]?.cost ?? 0), 0);
export const owns = (s: PhaserSave, id: PsalmId) => !!s.psalms?.owned.includes(id);
/** Psalms worn for one Wilderness run only (game/wilderness/run.ts): never written to the save. */
export const runWorn = new Set<PsalmId>();
/** Is this Psalm worn? Cheap enough for per-frame checks (a short array). */
export const wears = (s: PhaserSave, id: PsalmId) => !!s.psalms?.worn.includes(id) || (runWorn.size > 0 && runWorn.has(id));

export function wear(s: PhaserSave, id: PsalmId) {
  const p = state(s);
  if (!p.owned.includes(id) || p.worn.includes(id) || used(s) + PSALM[id].cost > slots(s)) return false;
  p.worn.push(id);
  return true;
}
export function takeOff(s: PhaserSave, id: PsalmId) {
  const p = state(s), i = p.worn.indexOf(id);
  if (i < 0) return false;
  p.worn.splice(i, 1);
  return true;
}

/** A boss's Psalm (and Page, where it carries one). Returns what was new. */
export function grantForBoss(s: PhaserSave, key: string) {
  const p = state(s), out: { psalm?: Psalm; page?: string } = {};
  const psalm = PSALMS.find((x) => x.boss === key);
  if (psalm && !p.owned.includes(psalm.id)) { p.owned.push(psalm.id); out.psalm = psalm; }
  const page = PAGE_BOSSES[key];
  if (page && !s.keyItems.includes(page)) { s.keyItems.push(page); out.page = page; }
  return out;
}

/** Has this boss fallen to him in the story, in this cycle or one before it? Its trophy (valor.ts) outlasts them all.
 * New Game+ once dropped (newGamePlus.ts) the Psalms, the chains' fire and the Unshorn: what he won then is his again by this. */
export const fellBefore = (s: PhaserSave, boss: string) => s.valor?.got?.[`defeat_${boss}`] !== undefined;

/** Saves with bosses already beaten receive their Psalms (and Pages) on load. Returns the Psalms granted. */
export function syncPsalms(s: PhaserSave) {
  state(s);
  const got: Psalm[] = [];
  for (const x of PSALMS) {
    const beaten = s.flags[`tz_spoils_${x.boss}`] || s.flags[`defeated_${x.boss}`] || s.defeated?.includes(x.boss) || (BEATEN[x.boss] && s.flags[BEATEN[x.boss]])
      || fellBefore(s, x.boss);
    if (beaten) { const g = grantForBoss(s, x.boss); if (g.psalm) got.push(g.psalm); }
  }
  // A worn set that no longer fits (never expected) keeps the first Psalms that do.
  const p = s.psalms!;
  p.worn = p.worn.filter((id) => p.owned.includes(id));
  while (used(s) > slots(s)) p.worn.pop();
  return got;
}

/** The Psalms that are numbers on the fighting hero, folded into a hero's stats: Elior's by World.refreshStats, and
 * Tirzah's, Uri's and Barak's after their own (World.heroD), since every hero wears the same Psalms. The Echoes' two
 * (`echoes`) belong to Elior's numbers, which the others copy. */
export function psalmStats(s: PhaserSave, d: Derived, echoes = true) {
  if (echoes && wears(s, 'banner')) d.echoDmg *= 1.25;
  if (echoes && wears(s, 'cleansing')) d.echoHp *= 1.3;
  if (wears(s, 'high_places')) d.dr = Math.max(d.dr, Math.min(0.85, d.dr + 0.08));
  if (wears(s, 'firmament')) d.critDmg *= 1.15;
  if (wears(s, 'fetters')) d.heavyPoiseMult *= 1.2;
  if (wears(s, 'bucklers')) d.maxHp = Math.round(d.maxHp * 1.12);
  if (wears(s, 'walls')) d.ceRegen *= 1.25;
  if (wears(s, 'hail')) d.skillRecharge *= 1.15;
  return d;
}

/** Psalms that do nothing for a hero, and why (the Psalms page dims them). Uri fights with his shaman: no Echoes and
 * no partner come out for him. */
const IDLE: Partial<Record<PlayableHero, Partial<Record<PsalmId, string>>>> = {
  uri: {
    banner: 'Uri calls no Echoes: his shaman fights beside him.',
    cleansing: 'Uri calls no Echoes: his shaman fights beside him.',
    watch: 'No partner fights beside Uri.',
  },
};
export const psalmIdle = (hero: PlayableHero, id: PsalmId) => IDLE[hero]?.[id] ?? null;
