// The posts of Remnant's Rest where they stand (this build only): what the shared room is given for them, once, before
// anything reads it (roomPatches.ts): a door to walk out of at each post, Azriel moved to the gate he keeps, and the
// watch-wall behind it; and what is counted there of what has been won (`restSigns`). What they look like is restArt.ts,
// so this stays free of the renderer for the checks that read the rooms alone.
import { ROOMS, TILE } from '../shared';
import { REST_ID, restGround } from '../../../remnant/src/game/restRoom';
import type { PostId } from './posts';
import type { PhaserSave } from './save';

/** Where each post is, in tiles. The board's is the plaza's own. */
export const POST_X: Partial<Record<PostId, number>> = { field: 5, wall: 12, board: 34, proving: 65.5, wilds: 119 };
/** Azriel, under the wall-walk: clear of the altar at 9 and of the ladder at 12. */
export const AZRIEL_X = 14.5;

// ---------------------------------------------------------------- what has been won there

/** The Horde's lands, in its own order. */
export const LAND_IDS = ['ashen', 'shinar', 'valley', 'hunt', 'plague', 'cinders', 'graves', 'mire', 'pit'] as const;
export type LandId = (typeof LAND_IDS)[number];
/** What the field will keep of itself (its own engineer writes these; a save without them reads as none). */
interface Field { best?: number; runs?: number; events?: { caravan?: number }; lands?: Partial<Record<LandId, number>>; folk?: number; sallies?: number }
export const fieldOf = (s: PhaserSave) => (s.horde ?? {}) as Field;
const n = (v: unknown) => (typeof v === 'number' && v > 0 ? Math.floor(v) : 0);
const steps = (v: number, at: number[]) => at.filter((x) => v >= x).length;

export interface RestSigns {
  /** 0 stakes, 1 a palisade, 2 stone footings, 3 a whole wall, 4 a parapet and banner. */
  wall: number; lamps: number; poles: { land: LandId; n: number }[]; camp: number; settlers: number; ring: number; roses: number; streak: boolean;
}
/** What the Rest shows of the other ways to play, counted from what each already keeps. It changes nothing: the
 * settlement's tier, stock and prices never read it. */
export function restSigns(s: PhaserSave): RestSigns {
  const w = s.watch, h = fieldOf(s), caravans = n(h.events?.caravan);
  const poles = h.lands && typeof h.lands === 'object'
    ? LAND_IDS.map((land) => { const b = n(h.lands![land]); return { land, n: (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1) }; }).filter((p) => p.n)
    : LAND_IDS.slice(0, steps(n(h.best), [3, 6, 9, 12, 15])).map((land) => ({ land, n: 1 }));
  return {
    wall: steps(Math.max(n(w?.bestEver), n(w?.best)), [10, 30, 60, 100]), lamps: Math.min(12, n(w?.ascensions)), poles,
    camp: steps(caravans, [1, 3, 6]), settlers: Math.min(6, caravans), ring: Math.min(10, Math.floor(n(s.flags.trial_best) / 10)),
    roses: Math.min(7, n(s.flags.wild_wins)), streak: n(s.day?.streak) >= 3,
  };
}

// ---------------------------------------------------------------- the room's own changes

let patched = false;
export function patchRest() {
  if (patched) return;
  patched = true;
  const r = ROOMS[REST_ID];
  for (const id of ['field', 'wall', 'board', 'proving', 'wilds'] as const) { const x = POST_X[id]!; r.spawns[id] = { x, y: restGround(x), face: id === 'field' ? -1 : 1 }; }
  // First, so the gate, the altar and the people stand before it.
  r.ents.unshift({ t: 'decor', k: 'rest_watchwall', x: POST_X.wall!, y: restGround(POST_X.wall!) });
  // The rest behind what the room already has there, so a camp or a ring reads as standing further in. Each paints
  // nothing until its post is open, or its caravan in (restArt.ts).
  const back = (k: string, x: number, v?: number) => r.ents.unshift({ t: 'decor', k, x, y: restGround(x), v });
  back('rest_camp', 59.5, 1); back('rest_camp', 112.4, 2); back('rest_camp', 105.4, 3);
  r.ents.push({ t: 'decor', k: 'rest_boardlamp', x: POST_X.board!, y: restGround(POST_X.board!) }, { t: 'decor', k: 'rest_ring', x: POST_X.proving!, y: restGround(POST_X.proving!) }, { t: 'decor', k: 'rest_waymark', x: POST_X.wilds!, y: restGround(POST_X.wilds!) });
  // The watchman's lamp at the walk's end.
  r.ents.push({ t: 'light', k: 'glow', x: 13.6, y: restGround(13) - 5.2, r: 54, c: '#ffb060' });
  for (const e of r.ents) if (e.t === 'npc' && e.k === 'azriel') { e.x = AZRIEL_X; e.face = -1; }
}
export const restY = (x: number) => restGround(x) * TILE;
