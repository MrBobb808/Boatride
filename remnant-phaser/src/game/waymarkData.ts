// Waymarks (the roadmap's Big swing B), the data: traversal objects placed in the shared rooms for this build only, as
// pilot.ts places its ledges. A room's marks are one row each; game/waymarks.ts makes them live when the room loads.
// Kept apart from the live code so that anything may read the table without the world's modules.
//
// All positions are in tiles, `y` being the row whose top edge a hero stands on (as for a chest or an altar).
import { ROOMS } from '../shared';

/** A hook-ring: the Sundered Chains catch it and carry Elior to `to`, a footing (column, row). Only a ring in
 * view lights: on a phone held sideways that is up to about ten rows over the ground it is thrown from. */
export interface RingDef { t: 'ring'; id: string; x: number; y: number; to: { x: number; y: number } }
/** A warm vent: `w` columns from `x`, rising `h` rows over its floor `y`. Uri's Updraft rides it while Jump is held. */
export interface VentDef { t: 'vent'; id: string; x: number; y: number; w: number; h: number }
/**
 * A cracked wall any hero's blows break (the tile, the breaking and the save's record are Chapter I's own Trumpet
 * walls; no Trumpet needed). `hides` is the room behind it, as rows of the tile legend: until the wall falls the
 * original's rows (which must be solid there) stand in the world, on the map and in the picture, so the cracks are the
 * only clue. Falling sets the flag `wm_<id>`: anything lit or dressed inside takes it as its `cond`; chests need none.
 */
export interface CrackDef { t: 'crack'; id: string; x: number; y: number; w: number; h: number; hides?: { x: number; y: number; rows: string[] } }
/** The mouth of a hidden room (game/secrets.ts): the opening, painted dark toward the way it leads (`dir`). */
export interface MouthDef { t: 'mouth'; id: string; x: number; y: number; w: number; h: number; dir: 1 | -1 }
/** How fast a vent carries Uri up (px/s). */
export const VENT_LIFT = 260;
export type WaymarkDef = RingDef | VentDef | CrackDef | MouthDef;

/** Every room's marks. */
export const WAYMARKS: Record<string, WaymarkDef[]> = {};
export const addWaymarks = (room: string, ...marks: WaymarkDef[]) => { (WAYMARKS[room] ??= []).push(...marks); };

export const crackFlag = (c: CrackDef) => `wm_${c.id}`;
type Flags = Record<string, unknown>;
/** Has the wall fallen? Its flag, or the shared record of broken tiles (written first, by the blow itself). */
export const crackOpen = (flags: Flags, room: string, c: CrackDef) =>
  !!flags[crackFlag(c)] || String(flags['broken:' + room] ?? '').split(';').includes(`${c.x},${c.y}`);

/** The rows as authored, kept so that another journey (another save slot) finds its walls whole. */
const authored: Record<string, string[]> = {};
const put = (rows: string[], x: number, y: number, text: string) => {
  if (y >= 0 && y < rows.length) rows[y] = rows[y].slice(0, x) + text + rows[y].slice(x + text.length);
};
/**
 * The rooms' rows for this journey: a fallen wall and what it hid stand open in them (the map reads the rows), the
 * rest is as authored. Called as a room loads and when a wall falls.
 */
export function syncRows(flags: Flags) {
  for (const id in WAYMARKS) {
    const r = ROOMS[id];
    if (!r || !WAYMARKS[id].some((m) => m.t === 'crack')) continue;
    const base = (authored[id] ??= r.rows.slice());
    for (let y = 0; y < base.length; y++) r.rows[y] = base[y];
    for (const m of WAYMARKS[id]) if (m.t === 'crack' && crackOpen(flags, id, m)) {
      m.hides?.rows.forEach((row, i) => put(r.rows, m.hides!.x, m.hides!.y + i, row));
      for (let i = 0; i < m.h; i++) put(r.rows, m.x, m.y + i, '.'.repeat(m.w));
    }
  }
}
