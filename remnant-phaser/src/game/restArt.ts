// What stands in Remnant's Rest at each post, and what is won there, drawn (this build only; hung on the shared room by
// restPosts.ts): the wall's stages, its lamps and the field's pennants, the camp the caravans pitched, the ring of
// stones, the waymark and its roses. Everything still is painted once, as the room is baked, from the counts of
// `restSigns`; only the asking marks, the settlers and the posts' few lights are drawn each frame.
import { G } from '../classic/shim/ctx';
import { TILE } from '../shared';
import { Entity } from '../../../remnant/src/game/entity';
import { restHostProps } from '../../../remnant/src/game/restRoom';
import { restProp } from '../../../remnant/src/render/envRest';
import { lighting } from '../../../remnant/src/render/lighting';
import { makeCanvas, type Ctx } from '../../../remnant/src/render/draw';
import { drawHumanoid, type HumanStyle } from '../../../remnant/src/render/actors';
import { newJoints, solve } from '../../../remnant/src/render/skeleton';
import { NPC_DEFS } from '../../../remnant/src/game/props';
import { postOpen } from './posts';
import { restSigns, restY, type LandId } from './restPosts';
import type { PhaserSave } from './save';

const O = '#1c1016', WOOD = '#6a4630', DARK = '#3e2818', LIT = '#a4704a', STONE = '#8d8798', STONE_LIT = '#b9b3c2', STONE_DK = '#5b5568';
const save = () => G.save as unknown as PhaserSave;
const box = (c: Ctx, col: string, x: number, y: number, w: number, h: number) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
/** A soft round light baked into the picture (one small gradient, as the room is painted). */
function halo(c: Ctx, x: number, y: number, r: number, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,205,120,${a})`); g.addColorStop(1, 'rgba(255,190,100,0)');
  c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- the wall and the field

/** One sharpened stake, its foot at (x, y0) and its tip at y1. */
function stake(c: Ctx, x: number, y0: number, y1: number, col: string) {
  box(c, O, x - 4, y1 + 5, 8, y0 - y1 - 5); box(c, O, x - 3, y1 + 2, 6, 4); box(c, O, x - 1, y1 - 1, 2, 4);
  box(c, col, x - 3, y1 + 6, 6, y0 - y1 - 7); box(c, col, x - 2, y1 + 3, 4, 4); box(c, LIT, x, y1 + 1, 1, 3);
  box(c, LIT, x + 2, y1 + 6, 1, y0 - y1 - 7); box(c, DARK, x - 3, y1 + 6, 1, y0 - y1 - 7);
}
/** Dressed stone from (x0, 0) up to `top`, in courses that break joint. */
function masonry(c: Ctx, x0: number, x1: number, top: number, rnd: () => number) {
  box(c, O, x0 - 1, top - 1, x1 - x0 + 2, 1 - top);
  for (let y = 0, row = 0; y > top; y -= 8, row++) for (let x = x0 - (row & 1 ? 8 : 0); x < x1; x += 16) {
    const a = Math.max(x, x0), b = Math.min(x + 15, x1), h = Math.min(7, y - top), k = rnd();
    if (b <= a) continue;
    box(c, k < 0.25 ? '#7d7788' : k > 0.8 ? '#9a94a4' : STONE, a, y - h, b - a, h);
    box(c, STONE_LIT, a, y - h, b - a, 1); box(c, STONE_DK, a, y - 1, b - a, 1);
  }
}
const PENNANT: Record<LandId, string> = { ashen: '#ff8a3a', shinar: '#e0b45c', valley: '#d8d0b0', hunt: '#9fd4f4', plague: '#9ed15a', cinders: '#e4502a', graves: '#a58cff', mire: '#6fd3a0', pit: '#c8343a' };

/** The watch-wall, from the gate to the first tent: stakes, a plank walk behind their tips, and the ladder up to it;
 * stone at its foot, then to the walk, then a parapet, as the Watch's best stage grows. */
restHostProps.rest_watchwall = (c, _e, rng) => {
  const x0 = -98, x1 = 34, walk = -46, s = restSigns(save()), rnd = () => rng.range(0, 1);
  // A pole for each land the field has been held in, behind everything, a pennant for each of its watches.
  s.poles.forEach(({ land, n }, i) => {
    const x = x0 + 8 + i * 14, top = -92 - (i % 3) * 7;
    box(c, O, x - 1, top - 2, 4, -top); box(c, '#a4835a', x, top - 1, 2, -top); box(c, '#f0d080', x, top - 3, 2, 2);
    for (let k = 0; k < n; k++) for (let j = 0; j < 7; j++) {
      const y = top + 1 + k * 8 + (j >> 2), h = 7 - j;
      box(c, O, x + 2 + j, y - 1, 1, h + 1); box(c, PENNANT[land], x + 2 + j, y, 1, h - 1);
    }
  });
  // The stakes, none of one height: it was put up by tired people in a hurry. From stage ten they stand closer.
  for (let x = x0, i = 0; x <= x1; x += 8, i++) {
    const y1 = walk - 24 - Math.round(rng.range(0, 8)), col = rng.chance(0.4) ? '#5c3c2a' : WOOD;
    if (!postOpen(save(), 'wall') && i % 3 === 2) continue;
    stake(c, x, 0, s.wall >= 1 ? walk - 30 - (i & 1) * 3 : y1, col);
  }
  if (s.wall >= 1) { box(c, O, x0 - 4, walk - 15, x1 - x0 + 8, 4); box(c, '#7a5236', x0 - 4, walk - 14, x1 - x0 + 8, 2); }
  const stone = s.wall >= 3 ? walk : s.wall === 2 ? -17 : 0;
  // The rail the stakes are lashed to, and the walk with its legs and braces.
  if (stone > walk) {
    box(c, O, x0 - 4, -26, x1 - x0 + 8, 5); box(c, '#7a5236', x0 - 4, -25, x1 - x0 + 8, 3);
    for (let x = x0 + 4; x < x1; x += 24) { box(c, '#b8946a', x, -27, 2, 7); box(c, '#7a6a52', x + 2, -27, 1, 7); }
    for (const x of [x0 + 6, x0 + 58, x1 - 4]) { box(c, O, x - 3, walk, 6, -walk); box(c, WOOD, x - 2, walk, 4, -walk - 1); box(c, LIT, x + 1, walk, 1, -walk - 1); }
  }
  if (stone) masonry(c, x0 - 3, x1 + 3, stone, rnd);
  if (s.wall >= 4) {
    // The parapet, and the Rest's banner hung from it.
    for (let x = x0 - 3; x < x1; x += 14) { box(c, O, x - 1, walk - 13, 10, 13); box(c, STONE, x, walk - 12, 8, 12); box(c, STONE_LIT, x, walk - 12, 8, 1); box(c, STONE_DK, x + 7, walk - 11, 1, 11); }
    const bx = -58; box(c, O, bx - 1, walk + 5, 20, 31); box(c, '#2a3a6a', bx, walk + 6, 18, 27);
    for (let j = 0; j < 9; j++) { box(c, '#2a3a6a', bx + j, walk + 33, 1, 5 - Math.abs(4 - (j % 9))); box(c, '#2a3a6a', bx + 9 + j, walk + 33, 1, 5 - Math.abs(4 - j)); }
    box(c, '#e8c060', bx, walk + 6, 18, 2); box(c, '#e8c060', bx + 8, walk + 12, 2, 14); box(c, '#e8c060', bx + 4, walk + 16, 10, 2);
  }
  box(c, O, x0 - 6, walk - 1, x1 - x0 + 12, 7); box(c, '#7a5236', x0 - 5, walk, x1 - x0 + 10, 5); box(c, LIT, x0 - 5, walk, x1 - x0 + 10, 1);
  for (let x = x0; x < x1; x += 13) box(c, DARK, x, walk, 1, 5);
  // The ladder, standing out from the walk at x 0.
  for (const x of [-7, 5]) { box(c, O, x - 1, walk - 12, 4, 12 - walk); box(c, '#b07a4c', x, walk - 11, 2, 10 - walk); }
  for (let y = -6; y > walk - 8; y -= 8) { box(c, O, -6, y - 1, 12, 4); box(c, '#c08a5a', -5, y, 10, 2); }
  // A lamp on the walk for every Ascension.
  for (let i = 0; i < s.lamps; i++) {
    const x = x0 + 5 + i * 11, y = walk - 10 - (i & 1) * 2;
    halo(c, x + 2, y + 3, 11, 0.4);
    box(c, O, x - 1, y - 2, 6, 11); box(c, '#5a3c22', x, y - 1, 4, 9); box(c, '#ffd27a', x, y + 1, 4, 5); box(c, '#fff4cc', x + 1, y + 2, 2, 3);
  }
};

/** What the caravans pitched: tents, and the cart that brought the last of them. */
restHostProps.rest_camp = (c, e, rng) => {
  if (restSigns(save()).camp < (e.v ?? 1)) return;
  c.save(); c.scale(0.86, 0.86);
  restProp(c, { t: 'decor', k: e.v === 3 ? 'rest_cart' : 'rest_tent', x: 0, y: 0, v: e.v === 2 ? 1 : 2 });
  c.restore();
  if (e.v === 3) return;
  // What they carried, set down at the door.
  for (let i = 0; i < 3; i++) { const x = 24 + i * 7, h = 5 + Math.round(rng.range(0, 3)); box(c, O, x - 1, -h - 1, 8, h + 1); box(c, i & 1 ? '#8a6a48' : '#6f7a86', x, -h, 6, h); box(c, '#c8b890', x, -h, 6, 1); }
};

// ---------------------------------------------------------------- the ring, the waymark, the board

/** The proving ring: ten old stones about the ground the watch once stood on, one lit for every ten rounds held. */
restHostProps.rest_ring = (c) => {
  if (!postOpen(save(), 'proving')) return;
  const lit = restSigns(save()).ring;
  c.fillStyle = 'rgba(20,14,24,.35)'; c.beginPath(); c.ellipse(0, -2, 58, 8, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(196,184,160,.35)'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, -2, 46, 5, 0, 0, Math.PI * 2); c.stroke();
  // Back to front, so the near ones stand before the far; turned a little, so none stands square behind another.
  const at = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + 0.16 + ((i >> 1) + 0.5) * (i & 1 ? -1 : 1) * (Math.PI / 5); return { i, x: Math.cos(a) * 54, y: Math.sin(a) * 7 - 2 }; }).sort((a, b) => a.y - b.y);
  for (const { i, x: fx, y: fy } of at) {
    const x = Math.round(fx), y = Math.round(fy), back = y < -2, h = (back ? 27 : 12) + ((i * 7) % 6), w = i % 3 ? 8 : 10, on = i < lit;
    if (on) halo(c, x, y - h + 4, 18, 0.5);
    box(c, O, x - w / 2 - 1, y - h + 1, w + 2, h); box(c, O, x - w / 2 + 1, y - h - 1, w - 2, 3);
    const face = back ? '#665f70' : '#7d7684';
    box(c, face, x - w / 2, y - h + 2, w, h - 2); box(c, face, x - w / 2 + 1, y - h, w - 2, 2);
    box(c, back ? '#837c8e' : '#a39cab', x - w / 2, y - h + 2, 2, h - 3); box(c, '#5f7a4a', x - w / 2 + 1, y - h, w - 4, 1); box(c, STONE_DK, x + w / 2 - 2, y - h + 2, 2, h - 2); box(c, '#5f7a4a', x - w / 2, y - 3, w, 2);
    const m = Math.round(y - h * 0.62);
    // A small flame cut in each, that takes the light when its ten rounds are held.
    const cut = on ? '#ffe9a8' : '#4a4456';
    box(c, cut, x - 1, m - 3, 2, 2); box(c, cut, x - 2, m - 1, 4, 4); box(c, cut, x - 1, m + 3, 2, 1);
    if (on) box(c, '#fff8e0', x - 1, m, 2, 2);
  }
};

/** The last sign of the road at the Rest's east end, and a rose bed at its foot for every gate passed. */
restHostProps.rest_waymark = (c) => {
  if (!postOpen(save(), 'wilds')) return;
  const beds = restSigns(save()).roses;
  box(c, O, -8, -7, 16, 8); box(c, STONE, -7, -6, 14, 6); box(c, STONE_LIT, -7, -6, 14, 1);
  box(c, O, -5, -50, 10, 44); box(c, STONE, -4, -49, 8, 43); box(c, STONE_LIT, -4, -49, 2, 43); box(c, STONE_DK, 2, -48, 2, 42);
  box(c, O, -4, -53, 8, 4); box(c, STONE_LIT, -3, -52, 6, 3);
  for (let y = -40; y < -12; y += 5) box(c, STONE_DK, -2, y, 3 + (y % 2), 1);
  // The board that points east, and a strip of cloth someone tied there to be found again.
  box(c, O, -6, -45, 26, 9); box(c, O, 20, -43, 3, 5); box(c, '#9a6c42', -5, -44, 25, 7); box(c, '#c08a5a', -5, -44, 25, 1); box(c, '#9a6c42', 20, -42, 2, 3); box(c, DARK, 0, -41, 12, 1);
  box(c, '#c8443a', -8, -38, 4, 3); box(c, '#a83028', -10, -35, 3, 8); box(c, '#c8443a', -7, -35, 2, 6);
  for (let i = 0; i < beds; i++) {
    const x = (i & 1 ? 1 : -1) * (15 + (i >> 1) * 11);
    box(c, O, x - 6, -4, 12, 5); box(c, '#5a3a28', x - 5, -3, 10, 3);
    for (const [dx, dy] of [[-4, -8], [0, -12], [3, -7]]) {
      box(c, '#3f6a34', x + dx, dy + 2, 1, -dy - 4); box(c, '#5a8a44', x + dx - 1, dy + 4, 3, 1);
      box(c, O, x + dx - 2, dy - 2, 5, 5); box(c, i % 3 === 2 ? '#f2e2d8' : '#d8485a', x + dx - 1, dy - 1, 3, 3); box(c, i % 3 === 2 ? '#fff' : '#ff8a90', x + dx - 1, dy - 1, 1, 1);
    }
  }
};

/** A lamp over Mara's board while three days or more have been kept in a row. */
restHostProps.rest_boardlamp = (c) => {
  if (!restSigns(save()).streak) return;
  halo(c, 0, -52, 22, 0.55);
  box(c, O, -17, -58, 2, 58); box(c, WOOD, -17, -57, 1, 57); box(c, O, -17, -59, 20, 3); box(c, LIT, -16, -58, 18, 1);
  box(c, O, -3, -56, 7, 10); box(c, '#ffd27a', -2, -54, 5, 6); box(c, '#fff4cc', -1, -53, 3, 4);
};

// ---------------------------------------------------------------- drawn each frame

/** A small gold mark over whoever, or whatever, is asking. */
export class AskMark extends Entity {
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(private at: Entity, private up: number, private on: () => boolean) {
    super(at.x, at.y, 4, 4);
    this.layer = 9; this.grav = 0; this.collide = false;
  }
  update() { this.x = this.at.x; this.y = this.at.y; if (this.at.remove) this.remove = true; }
  draw(c: Ctx) {
    if (!this.on()) return;
    const x = Math.round(this.x), y = Math.round(this.y - this.up + (this.still ? 0 : Math.sin(G.time * 2.4) * 2));
    for (let i = 0; i < 6; i++) { box(c, O, x - i - 1, y - 6 + i, i * 2 + 2, 1); box(c, O, x - i - 1, y + 6 - i, i * 2 + 2, 1); }
    box(c, O, x - 7, y, 14, 1);
    for (let i = 0; i < 5; i++) { box(c, '#ffe6a8', x - i, y - 4 + i, i * 2 || 1, 1); box(c, '#d8a848', x - i, y + 4 - i, i * 2 || 1, 1); }
    box(c, '#fff8e0', x - 1, y - 1, 2, 2);
  }
  lights() { if (this.on()) lighting.add(this.x, this.y - this.up, 36, '#ffd890', 0.45, 0.2); }
}

/** A post to be stood at: a prompt, and what it does. What it looks like is baked with the room. */
export class PostStand extends Entity {
  range = 30;
  constructor(tile: number, private says: string, private go: () => void, private glow: [up: number, r: number] | null = null) {
    super(tile * TILE, restY(tile), 20, 30);
    this.layer = 3; this.grav = 0; this.collide = false;
  }
  prompt() { return this.says; }
  interact() { if (!G.world.transitioning && !G.inCutscene) this.go(); }
  update() {}
  draw() {}
  lights() { if (this.glow) lighting.add(this.x, this.y - this.glow[0], this.glow[1], '#ffcf80', 0.6, 0.3); }
}

/** Someone who came in by the field road, at the tents. Each is painted once as the room is made, on a sheet of his own,
 * and only breathes after: six of them cost the frame a dozen small copies. */
export class Settler extends Entity {
  private img = makeCanvas(64, 64).c;
  constructor(tile: number, private look: number) {
    super(tile * TILE, restY(tile), 10, 34);
    this.layer = 2; this.grav = 0; this.collide = false; this.face = look & 1 ? -1 : 1;
    const c = this.img.getContext('2d') as Ctx, [coat, coatDark, hair, hairKind, skin, hood] = COATS[look % COATS.length], j = newJoints(), of = NPC_DEFS.mara;
    // What they still hold on to: a staff, a bundle in both arms, or nothing.
    const holds = look % 3, pose = { ...of.base, ...(holds === 1 ? { fUA: 1, fFA: 1.8, bUA: 0.9, bFA: 1.9 } : { fUA: 0.15, fFA: 0.4, bUA: -0.1, bFA: 0.3 }), lean: holds === 0 ? 0.12 : 0.04 };
    c.save(); c.translate(32, 60); c.scale(look % 3 === 2 ? 0.76 : 0.92, look % 3 === 2 ? 0.76 : 0.92);
    solve(pose, of.dims, true, j);
    if (holds === 0) { box(c, O, 11, -35, 4, 36); box(c, '#a4835a', 12, -34, 2, 34); }
    drawHumanoid(c, j, { ...of.style, coat, coatDark, hair, hairKind, skin, glove: skin, pants: coatDark, trim: null, weapon: 'none', ...(hood ? { scarf: hood } : {}) }, look, 0, 0, 0);
    if (holds === 1) { box(c, O, 1, -26, 12, 10); box(c, '#c8b890', 2, -25, 10, 8); box(c, '#a08a60', 2, -21, 10, 2); }
    c.restore();
  }
  update() {}
  draw(c: Ctx) {
    const x = Math.round(this.x), y = Math.round(this.y), b = Math.sin(G.time * 1.5 + this.look * 1.7) > 0.2 ? 1 : 0;
    c.save(); c.translate(x, y); if (this.face < 0) c.scale(-1, 1);
    c.drawImage(this.img, 0, 42, 64, 22, -32, -18, 64, 22);
    c.drawImage(this.img, 0, 0, 64, 42, -32, -60 + b, 64, 42);
    c.restore();
  }
}
type Coat = [coat: string, dark: string, hair: string, kind: HumanStyle['hairKind'], skin: string, scarf: string | null];
const COATS: Coat[] = [['#7a5a4a', '#543c30', '#8e8a86', 'short', '#c9986f', '#4a5a6a'], ['#4a6a78', '#344c58', '#3a2418', 'braid', '#b07a52', null], ['#8a6a40', '#62492a', '#4a3020', 'short', '#d9ab88', null], ['#5f6f4a', '#435034', '#2a1c14', 'short', '#8a5a3a', '#a8623a'], ['#6a5a8a', '#4a3e64', '#5a2a1a', 'braid', '#d9ab88', null], ['#8a4a3a', '#643228', '#6a4a2a', 'short', '#c9986f', null]];
/** Where they stand, at the tents. */
export const SETTLER_X = [58.6, 111.4, 113.2, 60.2, 107.6, 104];
