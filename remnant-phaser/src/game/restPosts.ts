// The posts of Remnant's Rest where they stand (this build only): what the shared room is given for them, once, before
// anything reads it (roomPatches.ts): a door to walk out of at each post, Azriel moved to the gate he keeps, and the
// watch-wall behind it. Painted in code and baked with the room's own props, so they cost a frame nothing.
import { ROOMS, TILE } from '../shared';
import { REST_ID, restGround } from '../../../remnant/src/game/restRoom';
import { restHostProps } from '../../../remnant/src/render/envRest';
import type { PostId } from './posts';

/** Where each post is, in tiles. The board's is the plaza's own. */
export const POST_X: Partial<Record<PostId, number>> = { field: 5, wall: 12, board: 34, proving: 65.5, wilds: 119 };
/** Azriel, under the wall-walk: clear of the altar at 9 and of the ladder at 12. */
export const AZRIEL_X = 14.5;

const O = '#1c1016', WOOD = '#6a4630', DARK = '#3e2818', LIT = '#a4704a';
type Ctx = CanvasRenderingContext2D;
const box = (c: Ctx, col: string, x: number, y: number, w: number, h: number) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
/** One sharpened stake, its foot at (x, y0) and its tip at y1. */
function stake(c: Ctx, x: number, y0: number, y1: number, col: string) {
  box(c, O, x - 4, y1 + 5, 8, y0 - y1 - 5); box(c, O, x - 3, y1 + 2, 6, 4); box(c, O, x - 1, y1 - 1, 2, 4);
  box(c, col, x - 3, y1 + 6, 6, y0 - y1 - 7); box(c, col, x - 2, y1 + 3, 4, 4); box(c, LIT, x, y1 + 1, 1, 3);
  box(c, LIT, x + 2, y1 + 6, 1, y0 - y1 - 7); box(c, DARK, x - 3, y1 + 6, 1, y0 - y1 - 7);
}
/** The watch-wall, from the gate to the first tent: stakes, a plank walk behind their tips, and the ladder up to it. */
restHostProps.rest_watchwall = (c, _e, rng) => {
  const x0 = -98, x1 = 34, walk = -46;
  // The stakes, none of one height: it was put up by tired people in a hurry.
  for (let x = x0; x <= x1; x += 8) stake(c, x, 0, walk - 24 - Math.round(rng.range(0, 8)), rng.chance(0.4) ? '#5c3c2a' : WOOD);
  // The rail the stakes are lashed to, and the walk with its legs and braces.
  box(c, O, x0 - 4, -26, x1 - x0 + 8, 5); box(c, '#7a5236', x0 - 4, -25, x1 - x0 + 8, 3);
  for (let x = x0 + 4; x < x1; x += 24) { box(c, '#b8946a', x, -27, 2, 7); box(c, '#7a6a52', x + 2, -27, 1, 7); }
  for (const x of [x0 + 6, x0 + 58, x1 - 4]) { box(c, O, x - 3, walk, 6, -walk); box(c, WOOD, x - 2, walk, 4, -walk - 1); box(c, LIT, x + 1, walk, 1, -walk - 1); }
  box(c, O, x0 - 6, walk - 1, x1 - x0 + 12, 7); box(c, '#7a5236', x0 - 5, walk, x1 - x0 + 10, 5); box(c, LIT, x0 - 5, walk, x1 - x0 + 10, 1);
  for (let x = x0; x < x1; x += 13) box(c, DARK, x, walk, 1, 5);
  // The ladder, standing out from the walk at x 0.
  for (const x of [-7, 5]) { box(c, O, x - 1, walk - 12, 4, 12 - walk); box(c, '#b07a4c', x, walk - 11, 2, 10 - walk); }
  for (let y = -6; y > walk - 8; y -= 8) { box(c, O, -6, y - 1, 12, 4); box(c, '#c08a5a', -5, y, 10, 2); }
};

let patched = false;
export function patchRest() {
  if (patched) return;
  patched = true;
  const r = ROOMS[REST_ID];
  for (const id of ['field', 'wall', 'board', 'proving', 'wilds'] as const) { const x = POST_X[id]!; r.spawns[id] = { x, y: restGround(x), face: id === 'field' ? -1 : 1 }; }
  // First, so the gate, the altar and the people stand before it.
  r.ents.unshift({ t: 'decor', k: 'rest_watchwall', x: POST_X.wall!, y: restGround(POST_X.wall!) });
  // The watchman's lamp at the walk's end.
  r.ents.push({ t: 'light', k: 'glow', x: 13.6, y: restGround(13) - 5.2, r: 54, c: '#ffb060' });
  for (const e of r.ents) if (e.t === 'npc' && e.k === 'azriel') { e.x = AZRIEL_X; e.face = -1; }
}
export const restY = (x: number) => restGround(x) * TILE;
