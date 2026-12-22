// The keeping stone in Remnant's Rest (this build only): a long low stone past the watchtower where the keepsakes of the
// hidden rooms (game/secrets.ts) stand once they are found, each in its own place; a bare place is a worn hollow, so
// the stone says there are more. It is not there until the first is brought home. Painted in code, once a visit.
import type Phaser from 'phaser';
import { TILE } from '../shared';
import { REST_ID, restGround } from '../../../remnant/src/game/restRoom';
import { KEEPSAKES } from './secrets';
import type { World } from '../scenes/World';

/** Its middle, in tiles: the open grass at the valley's far end. */
export const KEEP_X = 124;
const W = 86, H = 40, GAP = 19;
const O = '#120c10';
type Px = (x: number, y: number, w: number, h: number, c: string) => void;

/** Each on a base line `y`, its middle at `x`. */
const DRAW: Record<string, (p: Px, x: number, y: number) => void> = {
  // The brick mould: an open wooden box leaning back, a brick in one half of it.
  keep_mould: (p, x, y) => {
    p(x - 8, y - 11, 16, 11, O); p(x - 7, y - 10, 14, 9, '#7a5230'); p(x - 7, y - 10, 14, 2, '#a8784a');
    p(x - 5, y - 7, 4, 5, '#2a1a10'); p(x + 1, y - 7, 4, 5, '#b05a34'); p(x + 1, y - 7, 4, 1, '#d8845a');
    p(x - 1, y - 8, 2, 7, '#8f6238'); p(x - 4, y - 5, 2, 1, '#c9a070');
  },
  // The scroll jar: tall, lidded, a wax seal at its throat.
  keep_jar: (p, x, y) => {
    p(x - 5, y - 14, 10, 14, O); p(x - 4, y - 19, 8, 6, O);
    p(x - 4, y - 13, 8, 12, '#b07a4c'); p(x - 4, y - 13, 2, 12, '#dcaa78'); p(x + 2, y - 12, 2, 11, '#83522e');
    p(x - 3, y - 18, 6, 3, '#8a5a34'); p(x - 1, y - 20, 2, 2, '#dcaa78'); p(x - 3, y - 15, 6, 1, '#3a2416');
    p(x - 1, y - 14, 3, 3, '#b8323a'); p(x - 4, y - 7, 8, 1, '#5e3a22'); p(x - 4, y - 5, 8, 1, '#5e3a22');
  },
  // The hand lamp: a brass cage with a flame in it.
  keep_lamp: (p, x, y) => {
    p(x - 5, y - 15, 10, 15, O); p(x - 3, y - 20, 6, 5, O); p(x - 2, y - 19, 4, 4, '#241a18');
    p(x - 4, y - 14, 8, 2, '#d8b05a'); p(x - 4, y - 3, 8, 2, '#a87c34'); p(x - 4, y - 12, 1, 9, '#c9a04a'); p(x + 3, y - 12, 1, 9, '#8a6428');
    p(x - 3, y - 12, 6, 9, '#4a2c1c'); p(x - 1, y - 8, 2, 4, '#ffb347'); p(x - 1, y - 6, 2, 2, '#fff1c4'); p(x, y - 10, 1, 2, '#ff8a3a');
  },
  // The vintage bell, hung in a little wooden yoke with a vine leaf on it.
  keep_bell: (p, x, y) => {
    p(x - 8, y - 18, 3, 18, O); p(x + 5, y - 18, 3, 18, O); p(x - 8, y - 19, 16, 4, O);
    p(x - 7, y - 18, 1, 17, '#8f6238'); p(x + 6, y - 18, 1, 17, '#6a4424'); p(x - 7, y - 18, 14, 2, '#a8784a');
    p(x - 3, y - 14, 6, 3, '#c98f3a'); p(x - 4, y - 11, 8, 4, '#d8a24a'); p(x - 5, y - 7, 10, 2, '#a8702a'); p(x - 3, y - 13, 1, 5, '#ffe0a0'); p(x - 1, y - 5, 2, 2, '#5a3a1a');
    p(x + 2, y - 20, 4, 3, '#6a9a4a'); p(x + 3, y - 21, 2, 1, '#8aba5e');
  },
};

/** As the Rest loads: the stone, its keepsakes, and a word on each for whoever looks. */
export function keepsakeProps(w: World, keep: (o: Phaser.GameObjects.GameObject) => void, interact: (i: { x: number; y: number; label: string; use: () => void }) => void) {
  if (w.room.id !== REST_ID) return;
  const have = KEEPSAKES.filter((k) => w.save.keyItems.includes(k.id));
  if (!have.length) return;
  const key = 'keeping-stone';
  if (w.textures.exists(key)) w.textures.remove(key);
  const tex = w.textures.createCanvas(key, W, H)!, g = tex.getContext(), top = H - 12;
  const p: Px = (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); };
  // The stone: a long slab on two rough blocks, lichen on its shoulder.
  p(1, top, W - 2, 6, O); p(8, top + 5, 12, 7, O); p(W - 20, top + 5, 12, 7, O);
  p(2, top + 1, W - 4, 4, '#7c7484'); p(2, top + 1, W - 4, 1, '#b4aabb'); p(9, top + 6, 10, 6, '#575062'); p(W - 19, top + 6, 10, 6, '#575062');
  p(5, top + 2, 6, 1, '#7f9468'); p(W - 14, top + 3, 8, 1, '#7f9468'); p(30, top + 3, 5, 1, '#5f5868'); p(52, top + 4, 7, 1, '#5f5868');
  KEEPSAKES.forEach((k, i) => {
    const x = Math.round(W / 2 + (i - (KEEPSAKES.length - 1) / 2) * GAP);
    if (have.includes(k)) DRAW[k.id](p, x, top + 1); else { p(x - 5, top + 1, 10, 1, '#4c4556'); p(x - 4, top + 2, 8, 1, '#645c70'); }
  });
  tex.refresh();
  const x = KEEP_X * TILE, y = restGround(KEEP_X) * TILE;
  keep(w.add.image(x, y + 1, key).setOrigin(0.5, 1).setDepth(1.4));
  let n = 0;
  interact({ x, y, label: 'Look', use: () => { const k = have[n++ % have.length]; w.banner(k.name.toUpperCase(), k.desc); w.playEffect('lore', { x }); } });
}
