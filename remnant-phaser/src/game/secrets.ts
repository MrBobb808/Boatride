// The hidden rooms (the roadmap's Big swing B, step 2; this build only): three secrets in each of Chapters II, X and
// XIV. The shared rooms are patched once as the game starts, as pilot.ts patches Chapter I: a mouth in the rock behind
// a waymark (waymarkData.ts), and past it a small room of its own that no map shows until it has been entered.
//
// Every secret has a waymark and a second way in, and none is in a plain jump's reach (about four rows and a half):
//   the ring's    from the ledge near by, the Eagle Plume's second jump and an air dash;
//   the vent's    the same from a ledge near by; a well-timed air dash is enough for two (the Kiln, the Ember Hollow);
//   the wall's    any hero's blows, or the Trumpet.
// Kept light: the save and the home screen may read it. Heights are measured in scripts/waymarks.mjs.
import { ROOMS } from '../shared';
import { ITEMS } from '../../../remnant/src/game/data';
import { MapBuilder, type RoomDef, type EntDef, type Loot, type EnemyKind } from '../../../remnant/src/game/tiles';
import { FALLEN_CHAPTERS } from '../../../remnant/src/game/fallenChapters';
import { CH2_ROOM_IDS } from '../../../remnant/src/game/rooms2';
import { CH14_ROOM_IDS } from '../../../remnant/src/game/rooms14';
import { addWaymarks } from './waymarkData';
import type { PhaserSave } from './save';

export type SecretMark = 'ring' | 'vent' | 'crack';
/** `item`: the keepsake or the Page (a key item); a legendary cache rolls its piece when it is opened. */
export interface Secret { id: string; ch: 2 | 10 | 14; parent: string; mark: SecretMark; gift: 'legend' | 'keepsake' | 'page'; item?: string }
/** A secret's id is its room's; its chest's is `<id>_cache`; the waymark's and the parent's spawn are the id too. */
export const SECRETS: Secret[] = [
  { id: 'hid_kiln', ch: 2, parent: 'brickworks', mark: 'vent', gift: 'page', item: 'psalter_5' },
  { id: 'hid_gallery', ch: 2, parent: 'hall_of_tongues', mark: 'ring', gift: 'legend' },
  { id: 'hid_names', ch: 2, parent: 'tower_lower', mark: 'crack', gift: 'keepsake', item: 'keep_mould' },
  { id: 'hid_lookout', ch: 10, parent: 'stormwall_cliffs', mark: 'ring', gift: 'legend' },
  { id: 'hid_scrolls', ch: 10, parent: 'drowned_library', mark: 'vent', gift: 'keepsake', item: 'keep_jar' },
  { id: 'hid_cellar', ch: 10, parent: 'chittim_harbor', mark: 'crack', gift: 'keepsake', item: 'keep_lamp' },
  { id: 'hid_cleft', ch: 14, parent: 'steep_places', mark: 'ring', gift: 'legend' },
  { id: 'hid_ember', ch: 14, parent: 'gog_ascent', mark: 'vent', gift: 'legend' },
  { id: 'hid_press', ch: 14, parent: 'watch_hill', mark: 'crack', gift: 'keepsake', item: 'keep_bell' },
];
/** The keepsakes that stand in Remnant's Rest once found (game/keepsakes.ts draws them), in their places on the stone. */
export const KEEPSAKES: { id: string; name: string; desc: string }[] = [
  { id: 'keep_mould', name: 'The Brickmaker\'s Mould', desc: 'A wooden brick mould, one name cut small on the inside of every wall.' },
  { id: 'keep_jar', name: 'The Dry Jar', desc: 'A sealed scroll jar. The library drowned around it and not a drop got in.' },
  { id: 'keep_lamp', name: 'The Harbour Lamp', desc: 'The hand lamp the keepers of Chittim carried up the tower. It still takes a flame.' },
  { id: 'keep_bell', name: 'The Vintage Bell', desc: 'A small bell rung when the grapes came in. Hidden from the host, clapper and all.' },
];

export const chestOf = (s: Secret) => `${s.id}_cache`;
export const secretByChest = (chest: string) => SECRETS.find((s) => chestOf(s) === chest);
export const secretsOf = (ch: number) => SECRETS.filter((s) => s.ch === ch);
export const secretFound = (s: PhaserSave, id: string) => !!s.secretsFound?.includes(id);
export const secretCount = (s: PhaserSave, ch: number) => secretsOf(ch).filter((x) => secretFound(s, x.id)).length;
/** The Chapters page's few words for a chapter that hides rooms: " · Hidden rooms 1/3". Never "secrets" or "caches":
 * these chapters count three or more hidden caches of their own (CH2_SECRETS and the like). */
export const secretNote = (s: PhaserSave, ch: number) => { const n = secretsOf(ch).length; return n ? ` · Hidden rooms ${secretCount(s, ch)}/${n}` : ''; };

/** Marks a secret found. False if it was already: it never pays twice. */
export function findSecret(s: PhaserSave, id: string) {
  if (secretFound(s, id)) return false;
  (s.secretsFound ??= []).push(id);
  return true;
}
/** Repairs the list as a save loads: known ids only, once each, and any whose chest the save remembers open. */
export function settleSecrets(s: PhaserSave) {
  const had: unknown[] = Array.isArray(s.secretsFound) ? s.secretsFound : [], opened: unknown[] = Array.isArray(s.opened) ? s.opened : [];
  const found = SECRETS.filter((x) => had.includes(x.id) || opened.includes(chestOf(x))).map((x) => x.id);
  if (found.length) s.secretsFound = found; else delete s.secretsFound;
}

// ---------------------------------------------------------------- the patch

/** Write tiles over a shared room. */
const put = (id: string, x: number, y: number, w: number, h: number, c: string) => {
  const r = ROOMS[id].rows;
  for (let j = y; j < y + h; j++) r[j] = r[j].slice(0, x) + c.repeat(w) + r[j].slice(x + w);
};
type Rect = [x: number, y: number, w: number, h: number];
/** The mouth's opening in its parent (three or four rows high, its floor under it), and which way it leads. */
interface Mouth { at: Rect; dir: 1 | -1; spawn: [x: number, y: number, face: 1 | -1]; sealed?: boolean }
const D = (k: string, x: number, y: number, o: Partial<Extract<EntDef, { t: 'decor' }>> = {}): EntDef => ({ t: 'decor', k, x, y, ...o });
const L = (k: Extract<EntDef, { t: 'light' }>['k'], x: number, y: number, r?: number, c?: string): EntDef => ({ t: 'light', k, x, y, r, c });
const F = (k: EnemyKind, x: number, y: number): EntDef => ({ t: 'enemy', k, x, y, face: -1 });

/** Cuts the mouth, joins the parent and the hidden room both ways, and hangs the room off the chapter. */
function hide(id: string, name: string, m: Mouth, map: [number, number], loot: Loot[], w: number, build: (b: MapBuilder, f: number) => { chest: [number, number]; ents: EntDef[] }, o: Partial<RoomDef> = {}) {
  const s = SECRETS.find((x) => x.id === id)!, p = ROOMS[s.parent], [mx, my, mw, mh] = m.at, H = 18, f = 14;
  if (!m.sealed) put(s.parent, mx, my, mw, mh, '.');
  // Entered by the side the mouth leads from: rock all round but for the doorway.
  const b = new MapBuilder(w, H), door = m.dir > 0 ? 0 : w - 1;
  b.rect(0, 0, w, 3).rect(0, f, w, H - f).rect(0, 0, 2, f).rect(w - 2, 0, 2, f).clear(m.dir > 0 ? 0 : w - 2, f - 4, 2, 4);
  const inside = build(b, f);
  ROOMS[id] = {
    id, name, region: p.region, biome: p.biome, music: p.music, dark: 0.42, weather: 'motes', map: { x: map[0], y: map[1] }, seed: 2100 + SECRETS.indexOf(s) * 13,
    interior: true, w, h: H, rows: b.rows(), secret: true,
    spawns: { start: { x: m.dir > 0 ? 3 : w - 4, y: f, face: m.dir } },
    exits: [{ x: door, y: f - 4, w: 1, h: 4, to: s.parent, spawn: id }],
    ents: [{ t: 'chest', x: inside.chest[0], y: inside.chest[1], id: `${id}_cache`, secret: true, loot }, ...inside.ents],
    ...o,
  } as (typeof ROOMS)[string];
  p.exits.push({ x: m.dir > 0 ? mx + mw - 1 : mx, y: my, w: 1, h: mh, to: id, spawn: 'start' });
  p.spawns[id] = { x: m.spawn[0], y: m.spawn[1], face: m.spawn[2] };
  addWaymarks(s.parent, { t: 'mouth', id: `${id}_mouth`, x: mx, y: my, w: mw, h: mh, dir: m.dir });
  if (s.ch === 2) CH2_ROOM_IDS.add(id);
  else if (s.ch === 14) CH14_ROOM_IDS.add(id);
  else { const c = FALLEN_CHAPTERS.find((x) => x.n === s.ch)!; (c.hidden ??= []).push(id); }
}

let patched = false;
export function patchSecrets() {
  if (patched) return;
  patched = true;
  for (const k of KEEPSAKES) ITEMS[k.id] = { id: k.id, name: k.name, slot: 'key', rarity: 3, icon: 'scroll', value: 0, desc: `${k.desc} It has a place in Remnant's Rest.` } as (typeof ITEMS)[string];

  // ---------------------------------------------------------------- II: the brickworks' chimney (vent)
  // A brick flue hangs from the roof beside the western kiln, whose hot breath climbs to its mouth. The second way: from
  // the kiln loft up to a hoist board, then an air dash across (the Plume makes it easy).
  put('brickworks', 29, 1, 10, 8, 'B');
  put('brickworks', 15, 8, 3, 1, '=');
  addWaymarks('brickworks', { t: 'vent', id: 'hid_kiln', x: 25, y: 27, w: 3, h: 21 });
  hide('hid_kiln', 'The Cold Kiln', { at: [29, 4, 6, 3], dir: 1, spawn: [31, 7, -1] }, [12.4, 0.9], [{ silver: 180 }, { mat: 'covenant_fragment', n: 2 }], 34, (b, f) => {
    b.rect(20, f - 1, 12, 1, 'B').rect(23, f - 2, 9, 1, 'B');
    return { chest: [28, f - 2], ents: [D('brick_stack', 7, f), D('brick_stack', 10, f), D('kiln', 15, f, { w: 6 }), D('pitch_pot', 20, f - 1), D('brick_stack', 24, f - 2), D('chains', 18, 3, { h: 4 }), D('chains', 26, 3, { h: 3 }), L('torch', 6, f - 4), L('candles', 25, f - 2), L('glow', 15, f - 1, 60, '#ff8a3a')] };
  }, { biome: 'tower' });

  // ---------------------------------------------------------------- II: over the Hall of Tongues (ring)
  // A mason's gallery high in the east wall, a ring on a chain before it. The second way: the Plume and an air dash from
  // the archers' ledge.
  put('hall_of_tongues', 77, 9, 5, 1, 'B');
  addWaymarks('hall_of_tongues', { t: 'ring', id: 'hid_gallery', x: 75, y: 6, to: { x: 78, y: 9 } });
  hide('hid_gallery', 'The Unfinished Gallery', { at: [82, 6, 2, 3], dir: 1, spawn: [80, 9, -1] }, [31.6, -1.1], [{ silver: 220 }, { mat: 'veil_shard', n: 3 }], 38, (b, f) => {
    b.plat(14, f - 4, 7).rect(27, f - 2, 9, 2, 'B').rect(25, f - 1, 2, 1, 'B');
    return { chest: [32, f - 2], ents: [D('relief', 9, f, { w: 7 }), D('relief', 21, f, { w: 7, v: 2 }), D('scaffold', 14, f - 4, { w: 7, h: 4 }), D('banner', 23, 3, { h: 5, v: 1 }), D('brazier_tall', 28, f - 2), L('brazier', 28, f - 2), L('torch', 6, f - 4), F('archer', 17, f - 4), F('knight', 22, f)] };
  });

  // ---------------------------------------------------------------- II: under the First Course (cracked wall)
  addWaymarks('tower_lower', { t: 'crack', id: 'hid_names', x: 48, y: 29, w: 1, h: 3, hides: { x: 49, y: 29, rows: ['.', '.', '.'] } });
  hide('hid_names', 'The Bricklayers\' Rest', { at: [49, 29, 1, 3], dir: 1, spawn: [45, 32, -1], sealed: true }, [28.4, 2.4], [{ silver: 160 }, { mat: 'iron_scrap', n: 4 }], 30, (b, f) => {
    b.rect(18, f - 1, 10, 1, 'B');
    return { chest: [23, f - 1], ents: [D('bedroll', 7, f), D('bedroll', 11, f, { flip: true }), D('crates', 15, f), D('relief', 23, f - 1, { w: 7, v: 1 }), D('brick_stack', 26, f - 1), D('pitch_pot', 13, f), L('candles', 9, f), L('candles', 20, f - 1), L('torch', 15, f - 4)] };
  });

  // ---------------------------------------------------------------- X: the storm wall's lookout (ring)
  // The cliff leans out over the throne's gate; its keepers hung a ring to come and go by. The second way: the Plume and
  // an air dash from the last ledge.
  put('stormwall_cliffs', 102, 0, 8, 15, '#');
  addWaymarks('stormwall_cliffs', { t: 'ring', id: 'hid_lookout', x: 99, y: 9, to: { x: 103, y: 12 } });
  hide('hid_lookout', 'The Keepers\' Lookout', { at: [102, 9, 6, 3], dir: 1, spawn: [104, 12, -1] }, [24.4, 18.4], [{ silver: 900 }, { mat: 'radiant_core', n: 3 }], 38, (b, f) => {
    b.rect(26, f - 2, 10, 2).rect(23, f - 1, 3, 1).plat(12, f - 4, 7);
    return { chest: [32, f - 2], ents: [D('grecia_nets', 8, f), D('grecia_anchor', 13, f), D('grecia_statue', 20, f, { v: 1 }), D('grecia_banner', 28, f - 2, { h: 5 }), D('grecia_amphora', 35, f - 2), L('torch', 6, f - 4), L('brazier', 29, f - 2), L('glow', 32, f - 4, 70, '#c8d8ff'), F('undying', 18, f), F('archer', 15, f - 4)] };
  });

  // ---------------------------------------------------------------- X: over the Drowned Library (vent)
  // Warm air off the drowned floor climbs to a loft the water never reached. The second way: up by a broken shelf, then
  // the Plume and an air dash.
  put('drowned_library', 0, 2, 6, 8, '#');
  put('drowned_library', 12, 14, 4, 1, '=');
  addWaymarks('drowned_library', { t: 'vent', id: 'hid_scrolls', x: 9, y: 24, w: 3, h: 17 });
  hide('hid_scrolls', 'The Dry Scriptorium', { at: [1, 5, 5, 3], dir: -1, spawn: [4, 8, 1] }, [11.6, 16.8], [{ silver: 800 }, { mat: 'covenant_fragment', n: 4 }], 34, (b, f) => {
    b.rect(2, f - 2, 9, 2).rect(11, f - 1, 3, 1);
    return { chest: [6, f - 2], ents: [D('grecia_shelf', 27, f), D('grecia_shelf', 22, f, { v: 1 }), D('grecia_shelf', 17, f), D('grecia_amphora', 13, f - 1), D('grecia_amphora', 9, f - 2, { v: 1 }), D('grecia_shelf', 3.5, f - 2, { v: 1 }), L('lantern', 24, f - 6), L('lantern', 10, f - 7), L('glow', 6, f - 3, 70, '#ffb070')] };
  }, { seed: 2203 });

  // ---------------------------------------------------------------- X: behind the harbour light (cracked wall)
  addWaymarks('chittim_harbor', { t: 'crack', id: 'hid_cellar', x: 1, y: 17, w: 1, h: 3, hides: { x: 0, y: 17, rows: ['.', '.', '.'] } });
  hide('hid_cellar', 'The Lamp-Keepers\' Cellar', { at: [0, 17, 1, 3], dir: -1, spawn: [4, 20, 1], sealed: true }, [-2.4, 20.1], [{ silver: 700 }, { mat: 'radiant_core', n: 2 }], 30, (b, f) => {
    b.rect(2, f - 1, 10, 1);
    return { chest: [6, f - 1], ents: [D('grecia_amphora', 23, f), D('grecia_amphora', 20, f, { v: 1 }), D('grecia_nets', 16, f), D('grecia_shelf', 9.5, f - 1), D('grecia_anchor', 13, f), L('torch', 24, f - 4), L('candles', 4, f - 1), L('glow', 6, f - 3, 70, '#ffb060')] };
  }, { seed: 2303 });

  // ---------------------------------------------------------------- XIV: a cleft in the Steep Places (ring)
  // Under an eave of the cliff, so that no one falls into it from above. The second way: the Plume and an air dash from
  // the ledge below, or off the eave.
  put('steep_places', 66, 13, 4, 2, '#');
  put('steep_places', 60, 24, 2, 1, '='); // the ledge, two boards longer: upright, a phone sees no further than a leap off it
  addWaymarks('steep_places', { t: 'ring', id: 'hid_cleft', x: 67, y: 16, to: { x: 71, y: 19 } });
  hide('hid_cleft', 'The Cleft of the Rock', { at: [70, 15, 6, 4], dir: 1, spawn: [72, 19, -1] }, [159.2, 1.5], [{ silver: 1600 }, { mat: 'radiant_core', n: 5 }], 38, (b, f) => {
    b.rect(12, f - 1, 5, 1).rect(26, f - 2, 10, 2).rect(24, f - 1, 2, 1);
    return { chest: [32, f - 2], ents: [D('boundary_stone', 7, f), D('spear_cairn', 14, f - 1), D('broken_wall', 20, f, { w: 6 }), D('host_banner', 28, f - 2), L('brazier', 9, f), L('brazier', 29, f - 2), L('glow', 20, f, 80, '#ff6a2a'), F('knight', 18, f), F('sapper', 23, f)] };
  });

  // ---------------------------------------------------------------- XIV: the shaft Under the Cloud (vent)
  // The mountain breathes from the bottom of its shaft, under an eave again. The second way: the Plume from the ledge
  // across the shaft's mouth, or an air dash from the ones further back. A step is cut in the shaft, which had no way out for one who fell.
  put('gog_ascent', 58, 11, 4, 1, '#');
  put('gog_ascent', 56, 29, 2, 1, '=');
  addWaymarks('gog_ascent', { t: 'vent', id: 'hid_ember', x: 58, y: 35, w: 4, h: 22 });
  hide('hid_ember', 'The Ember Hollow', { at: [62, 12, 6, 3], dir: 1, spawn: [64, 15, -1] }, [191, 1.4], [{ silver: 1600 }, { mat: 'covenant_fragment', n: 5 }], 34, (b, f) => {
    b.rect(10, f, 5, 1, '.').rect(10, f + 1, 5, 1, '^').rect(22, f - 2, 10, 2).rect(20, f - 1, 2, 1);
    return { chest: [28, f - 2], ents: [D('broken_wall', 5, f, { w: 5 }), D('spear_cairn', 18, f), D('boundary_stone', 24, f - 2), L('glow', 12, f + 1, 90, '#ff6a2a'), L('brazier', 25, f - 2), L('glow', 28, f - 5, 70, '#ff7a3a')] };
  }, { weather: 'embers' });

  // ---------------------------------------------------------------- XIV: the hill's winepress (cracked wall)
  addWaymarks('watch_hill', { t: 'crack', id: 'hid_press', x: 50, y: 19, w: 2, h: 3, hides: { x: 52, y: 19, rows: ['.....', '.....', '.....'] } });
  hide('hid_press', 'The Old Winepress', { at: [52, 19, 5, 3], dir: 1, spawn: [47, 22, -1], sealed: true }, [24.2, 3.4], [{ silver: 1400 }, { mat: 'radiant_core', n: 4 }], 30, (b, f) => {
    b.rect(19, f - 1, 9, 1);
    return { chest: [24, f - 1], ents: [D('vine_row', 7, f, { w: 4 }), D('well', 14, f), D('vine_row', 19.5, f - 1, { w: 2 }), D('boundary_stone', 26, f - 1), L('candles', 11, f), L('lantern', 17, f - 6), L('candles', 21, f - 1)] };
  });
}
