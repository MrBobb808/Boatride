/**
 * The Wilderness's own look (POLISH_PLAN §22 phase 5), painted in code: hard-edged pixels, one to a world unit, two or
 * three flat tones a material, lit from the right and above, under a warm near-black outline (art/ART_DIRECTION.md).
 * Everything here paints once, into a canvas its caller keeps (props.ts makes them textures, icons.ts puts them on the
 * cards); nothing here runs per frame. Kinds are told apart by shape first: a horned mask, a burning table, a stride.
 */
import { drawHumanoid, type HumanStyle } from '../../../../remnant/src/render/actors';
import { setPixelArt, setPixelDetail } from '../../../../remnant/src/render/pixelHero';
import { BASE_POSE, newJoints, solve, type Pose } from '../../../../remnant/src/render/skeleton';
import { DIMS } from '../../../../remnant/src/game/playerDims';
import type { Biome } from '../../../../remnant/src/game/tiles';
import type { RoadKind, Stop } from './gen';

export type Ctx = CanvasRenderingContext2D;
type Ramp = readonly [deep: string, shadow: string, base: string, light: string, hi: string];

export const INK = '#0c0608', BONE = '#efe2bc';
const BONE_SHADE = '#b09a74';
export const ROAD_COLOR: Record<RoadKind, string> = { den: '#e0705a', altar: '#b98ae8', passage: '#8fd0a8' };
const STOP_COLOR: Record<Stop, string> = { ...ROAD_COLOR, fight: '#c9bfae', guardian: '#e8c27a', rest: '#8fc8f0', boss: '#f6dea0' };

/** The stone the run's things are cut from, by land: pale in the villages and plains, violet-dark in the high
 * wilderness and by the forges, grey in the valley and by the sea. */
export type StoneId = 'sand' | 'grey' | 'dusk';
const STONE: Record<StoneId, Ramp> = {
  sand: ['#2c1c12', '#5c4128', '#8c6c44', '#b99562', '#e4c88e'],
  grey: ['#1c1a1c', '#403c3a', '#66605a', '#90887a', '#bcb29c'],
  dusk: ['#15101c', '#2e283a', '#4a4358', '#6f6782', '#9f95ae'],
};
export const stoneOf = (b: Biome): StoneId => (b === 'plain' || b === 'dura' || b === 'unwalled' ? 'sand' : b === 'hunt' || b === 'plague' || b === 'cinders' ? 'dusk' : 'grey');
/** The dust a guardian's steps raise there. */
export const stoneDust = (b: Biome) => STONE[stoneOf(b)][3];

const WOOD: Ramp = ['#1e120c', '#3c2616', '#5e3e24', '#86603a', '#b08a58'];
const GOLD: Ramp = ['#3a240e', '#7a5220', '#b8862e', '#e2b85a', '#fcdf9a'];
const IRON: Ramp = ['#121016', '#2c2832', '#4c4654', '#7a7282', '#b4aebc'];
const CLAY: Ramp = ['#3a1c12', '#6c3a22', '#9a5a34', '#c4824e', '#e6b07a'];

const packed = new Map<string, number>();
function pack(c: string) {
  let v = packed.get(c);
  if (v === undefined) { const n = parseInt(c.slice(1), 16); v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; packed.set(c, v); }
  return v;
}
/** A scatter that is the same each time. */
const hash = (x: number, y: number) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Four by four ordered dither, for light that fades in steps. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x: number, y: number) => (BAYER[(x & 3) + (y & 3) * 4] + 0.5) / 16;

/** A little sheet of pixels: whole ones, no soft edges. */
export class Pix {
  private a: Uint32Array;
  constructor(readonly w: number, readonly h: number) { this.a = new Uint32Array(w * h); }
  set(x: number, y: number, c: string) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.a[y * this.w + x] = pack(c); return this; }
  has(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.a[y * this.w + x] !== 0; }
  cut(x: number, y: number, w = 1, h = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.a[j * this.w + i] = 0; return this; }
  rect(x: number, y: number, w: number, h: number, c: string) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  each(x: number, y: number, w: number, h: number, f: (x: number, y: number) => string | null) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const c = f(i, j); if (c) this.set(i, j, c); } return this; }
  /** Points as x, y, x, y...: filled where a pixel's middle lies inside. */
  poly(p: number[], c: string) {
    for (let y = 0; y < this.h; y++) {
      const xs: number[] = [], m = y + 0.5;
      for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, y0 = p[i + 1], y1 = p[j + 1]; if (y0 <= m !== y1 <= m) xs.push(p[i] + ((m - y0) / (y1 - y0)) * (p[j] - p[i])); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x + 0.5 < xs[k + 1]; x++) this.set(x, y, c);
    }
    return this;
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: string) { return this.each(Math.floor(cx - rx), Math.floor(cy - ry), Math.ceil(rx * 2) + 2, Math.ceil(ry * 2) + 2, (x, y) => (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 ? c : null)); }
  line(x0: number, y0: number, x1: number, y1: number, c: string, wide = 1) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.rect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), wide, wide, c);
    return this;
  }
  /** Rows of letters, each a colour of `pal`; a dot or a space is left clear. */
  map(rows: readonly string[], pal: Record<string, string>, x = 0, y = 0) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) this.set(x + i, y + j, c); } }); return this; }
  /** A dark line about everything painted so far. */
  outline(c = INK) {
    const was = this.a.slice(), on = (x: number, y: number) => x >= 0 && y >= 0 && x < this.w && y < this.h && was[y * this.w + x] !== 0;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) this.set(x, y, c);
    return this;
  }
  canvas() {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const g = c.getContext('2d')!, img = g.createImageData(this.w, this.h);
    new Uint32Array(img.data.buffer).set(this.a);
    g.putImageData(img, 0, 0);
    return c;
  }
}

/** Courses of dressed stone: a lit top edge, a dark seam, and a face that is a little lighter to the right. */
function wall(p: Pix, x: number, y: number, w: number, h: number, s: Ramp, course = 7, long = 9, seed = 0) {
  p.each(x, y, w, h, (px, py) => {
    const row = Math.floor((py - y) / course), v = (py - y) % course, off = row % 2 ? Math.floor(long / 2) : 0, u = (px - x + off) % long, block = Math.floor((px - x + off) / long);
    if (v === course - 1 || (u === long - 1 && w > long)) return s[0];
    if (v === 0) return s[3];
    const n = hash(block + seed * 7, row + seed);
    if (hash(px + seed, py) < 0.05) return s[1];
    return px - x < 2 || v === course - 2 ? s[1] : px === x + w - 1 ? s[3] : n > 0.72 ? s[3] : s[2];
  });
}

// ---------------------------------------------------------------- signs

const SIGNS: Record<Stop, readonly string[]> = {
  // A horned mask with lit eyes.
  den: ['s..............s', '#s............s#', '##............##', '###..........###', '.###s.####.s###.', '..############..', '...##########...', '...#kk####kk#...', '...#okk##kko#...', '...##ok##ko##...', '....########....', '....s##kk##s....', '.....######.....', '.....#k##k#.....', '......#..#......'],
  // A table of stone, horned at its corners, with a flame standing on it.
  altar: ['.......o........', '......oo........', '......ooo.......', '.....oo#o.......', '.....o##oo......', '.....o###o......', '......o#o.......', '#..............#', '##............##', '.##############.', '.ssssssssssssss.', '...##########...', '...###kkkk##s...', '...##########...', '..ssssssssssss..'],
  // Three strokes of a stride, each further on, over broken ground.
  passage: ['................', '##...##...##....', '.##...##...##...', '..##...##...##..', '...##...##...##.', '...##...##...##.', '..##...##...##..', '.##...##...##...', '##...##...##....', '................', '................', 'ooooo..ooo...oo.', 'ooooo..ooo...oo.'],
  // Two blades crossed.
  fight: ['##............##', '#s#..........#s#', '.#s#........#s#.', '..#s#......#s#..', '...#s#....#s#...', '....#s#..#s#....', '.....#s##s#.....', '......#ss#......', '......#ss#......', 'o....#s##s#....o', 'oo..#s#..#s#..oo', '.oo#s#....#s#oo.', '..oo#......#oo..', '..ooo......ooo..', '.oo.oo....oo.oo.', 'oo............oo'],
  // A great head over two shoulders.
  guardian: ['......####......', '.....######.....', '....########....', '....#kk##kk#....', '....#ok##ko#....', '....########....', '.....##kk##.....', '..oo..####..oo..', '.oooooooooooooo.', 'oooooooooooooooo', 'ooo.oooooooo.ooo', 'ooo.oooooooo.ooo', 'ooo.oooooooo.ooo', 'ooo.oo....oo.ooo'],
  // A drop over the well's rim.
  rest: ['.......o........', '......ooo.......', '......ooo.......', '.....oo#oo......', '.....o#ooo......', '.....ooooo......', '......ooo.......', '................', '.##############.', '################', '.sssssssssssss..', '.###s####s####..', '.sssssssssssss..', '.s###s####s###..', '.sssssssssssss..'],
  // A gate with the morning in it.
  boss: ['.....####.......', '...########.....', '..###....###....', '.##..o.....##...', '.##.....o..##...', '##.o..ooo.o.##..', '##...ooooo..##..', '##..ooooooo.##..', '##..ooooooo.##..', '##oooooooooo##..', '##..........##..', '##.oooooooo.##..', '##...oooo...##..', '###........###..'],
};
/** The round plaque every sign is cut on, 24 by 24, with a ring of its kind's colour. */
function plaque(ring: string) {
  const p = new Pix(24, 24);
  p.each(0, 0, 24, 24, (x, y) => { const d = Math.hypot(x - 11.5, y - 11.5); return d > 11.9 ? null : d > 10.9 ? INK : d > 9.6 ? ring : '#1a1218'; });
  return p;
}
const kept = new Map<string, HTMLCanvasElement>();
/** Paint once, keep, and give the same canvas after. */
export function once(key: string, make: () => HTMLCanvasElement) {
  let c = kept.get(key);
  if (!c) { c = make(); kept.set(key, c); }
  return c;
}
/** A room's sign: over a door, and on the run card. */
export const signArt = (kind: Stop) => once(`sign:${kind}`, () => {
  const col = STOP_COLOR[kind], p = plaque(col), rows = SIGNS[kind], g = new Pix(24, 24);
  g.map(rows, { '#': BONE, s: BONE_SHADE, o: col, k: INK }, 4, 4 + Math.floor((16 - rows.length) / 2));
  // The plaque's face shows round the emblem: only its middle holds the cut figure.
  const c = p.canvas(); c.getContext('2d')!.drawImage(g.canvas(), 0, 0);
  return c;
});
/** An hourglass, its sand run down with the time: `stage` 4 (all above) to 0 (all below). */
export const glassArt = (stage: number) => once(`glass:${stage}`, () => {
  const p = plaque(stage ? '#f6dea0' : '#8a8090'), run = 4 - stage, sand = '#e0a03c';
  p.rect(6, 4, 12, 2, WOOD[4]).rect(6, 5, 12, 1, WOOD[2]).rect(6, 18, 12, 2, WOOD[4]).rect(6, 19, 12, 1, WOOD[2]);
  // Half a bulb's width at each row, closing to the neck and opening again.
  const half = [4, 4, 4, 3, 2, 1, 1, 2, 3, 4, 4, 4];
  half.forEach((n, i) => { p.rect(12 - n, 6 + i, n * 2, 1, '#3a4654').set(12 - n - 1, 6 + i, '#c4dcea').set(12 + n, 6 + i, '#c4dcea'); });
  for (let i = 1; i < 6; i++) if (i > run + 0 && stage) p.rect(12 - half[i], 6 + i, half[i] * 2, 1, sand);
  for (let i = 0; i < 1 + run; i++) if (run || i === 0) p.rect(12 - half[11 - i], 17 - i, half[11 - i] * 2, 1, sand);
  if (stage) p.rect(12, 11, 1, 6, sand);
  return p.canvas();
});

// ---------------------------------------------------------------- the two doors of a fork

export const DOOR = { w: 58, h: 55 } as const;
/** One of a fork's doors: an arch of dressed stone, and in and about it a hint of what is behind. */
export function doorArt(kind: RoadKind, stone: StoneId) {
  const s = STONE[stone], p = new Pix(DOOR.w, DOOR.h), cx = 29, sy = 22, R = 21, r = 13, H = DOOR.h;
  const dark = kind === 'passage' ? '#241c18' : '#08050a';
  p.each(0, 0, DOOR.w, H, (x, y) => {
    const dx = x + 0.5 - cx, dy = y + 0.5 - sy, d = y < sy ? Math.hypot(dx, dy) : Math.abs(dx);
    if (d > R) return null;
    if (d <= r) return dark;
    if (y >= sy) return null;
    // The arch's own stones, wedge by wedge.
    const a = Math.atan2(-dy, dx) / Math.PI * 9, f = a - Math.floor(a), lit = Math.cos(Math.atan2(-dy, dx) - 0.9);
    if (d < r + 1.2) return s[0];
    if (f < 0.12) return s[0];
    if (d > R - 1.3) return lit > 0.35 ? s[4] : lit > -0.2 ? s[3] : s[2];
    return lit > 0.55 ? s[3] : lit < -0.35 ? s[1] : hash(Math.floor(a), 3) > 0.6 ? s[3] : s[2];
  });
  wall(p, cx - R, sy, 7, H - sy, s, 7, 20, 1); wall(p, cx + r + 1, sy, 7, H - sy, s, 7, 20, 2);
  p.rect(cx - r - 1, sy, 1, H - sy, s[0]).rect(cx + r, sy, 1, H - sy, s[0]);
  // Footings, a step wider than the jambs.
  for (const x of [cx - R - 1, cx + r]) p.rect(x, H - 6, 9, 5, s[2]).rect(x, H - 6, 9, 1, s[4]).rect(x, H - 1, 9, 1, s[0]);
  p.outline();
  if (kind === 'den') {
    // Horns out of the arch's shoulders, eyes in the dark, clawed stone and what is left of those who went in.
    for (const d of [-1, 1]) {
      const X = (x: number) => cx + d * x - (d < 0 ? 1 : 0);
      for (let y = 1; y < 16; y++) { const u = (15 - y) / 14, x = 18 + Math.sin(Math.min(1, u * 1.15) * 2.2) * 8, n = Math.max(1, Math.round(5 * (1 - u) + 0.6)); for (let k = -1; k <= n; k++) p.set(X(Math.round(x - n / 2) + k), y, k < 0 || k === n ? INK : (d > 0) === (k > n / 2) || n === 1 ? BONE : BONE_SHADE); }
      p.set(X(5), 31, '#ffb04a').set(X(6), 30, '#ffb04a').set(X(7), 30, '#ff6a3a').set(X(6), 31, '#ff6a3a').set(X(5), 32, '#a02a1a');
    }
    p.poly([cx - 9, 38, cx - 4, 33, cx + 4, 33, cx + 9, 38, cx + 11, 55, cx - 11, 55], '#150a0c');
    for (let i = 0; i < 3; i++) p.line(cx - R + 1 + i * 2, 30 + i, cx - R + 3 + i * 2, 40 + i, INK);
    p.rect(cx - 9, H - 2, 9, 1, BONE_SHADE).set(cx - 10, H - 3, BONE).set(cx - 10, H - 1, BONE).set(cx, H - 3, BONE).set(cx, H - 1, BONE);
    p.map(['.###.', '#####', '#k#k#', '#####', '.#.#.'], { '#': BONE, k: INK }, cx + 4, H - 6);
  } else if (kind === 'altar') {
    // Chains hung across the way, a row of violet flames on the sill, and marks burned into the jambs.
    const lit = '#b98ae8', core = '#f0e2ff', deep = '#6a3ab0';
    p.each(cx - r, 34, r * 2, H - 34, (x, y) => (Math.abs(x + 0.5 - cx) < (y - 30) * 0.5 && dither(x, y) < (y - 34) / 34 ? '#2c1846' : null));
    for (let i = 0; i < 25; i++) { const y = 14 + Math.round(Math.sin((i / 24) * Math.PI) * 10); p.set(cx - 12 + i, y, i % 3 === 2 ? IRON[1] : IRON[3]); p.set(cx - 12 + i, y + 1, i % 3 === 0 ? IRON[3] : IRON[0]); }
    for (let y = 25; y < 33; y++) p.set(cx, y, y % 3 ? IRON[3] : IRON[1]);
    p.map(['.k.', 'klk', 'lcl', 'klk', '.k.'], { k: IRON[2], l: lit, c: core }, cx - 1, 33);
    for (const [x, h] of [[-9, 5], [-4, 7], [3, 8], [8, 5]]) { p.rect(cx + x, H - h, 2, h, '#cfc2ac').rect(cx + x, H - h, 1, h, '#8c8070'); p.set(cx + x, H - h - 2, lit).set(cx + x + 1, H - h - 1, lit).set(cx + x, H - h - 1, core).set(cx + x, H - h - 3, lit).set(cx + x - 1, H - h - 1, deep); }
    for (const x of [cx - R + 2, cx + r + 3]) p.map(['c.c', 'lcl', '.l.', '.l.', '.l.', 'lll'], { c: core, l: lit }, x, 32);
    // Two thorns of iron on its shoulders.
    for (const d of [-1, 1]) for (let i = 0; i < 8; i++) { const w = 4 - (i >> 1), x = cx + d * (18 + (i >> 1)) - (w >> 1); p.rect(x - 1, 9 - i, w + 2, 1, INK).rect(x, 9 - i, Math.max(1, w), 1, i > 4 ? IRON[4] : IRON[2]).set(x + Math.max(1, w) - 1, 9 - i, IRON[4]); }
  } else {
    // Open right through: a road running away to a pale sky, cloths blown along it, and the arch half fallen.
    p.each(cx - r, 8, r * 2, 26, (x, y) => (p.has(x, y) && Math.hypot(x + 0.5 - cx, Math.min(0, y + 0.5 - sy)) <= r - 0.5 && Math.abs(x + 0.5 - cx) < r ? (y < 17 ? '#5a7a78' : y < 25 ? '#8ab0a0' : '#d4e4c4') : null));
    p.poly([cx - 13, 34, cx - 8, 28, cx - 3, 31, cx + 4, 26, cx + 9, 31, cx + 13, 29, cx + 13, 36, cx - 13, 36], '#4a5a50');
    p.each(cx - r, 35, r * 2, H - 35, (x, y) => (Math.abs(x + 0.5 - cx) < 2 + (y - 34) * 0.62 ? (y % 5 === 0 ? '#a89468' : '#c8b484') : '#3e3a2c'));
    for (const y of [40, 46]) p.map(['#..', '.#.', '#..'], { '#': '#fff6dc' }, cx - 1, y);
    p.rect(cx - r, sy, 1, H - sy, s[0]).rect(cx + r - 1, sy, 1, H - sy, s[0]);
    // The arch's left shoulder is down: its stones lie on the sill.
    p.cut(cx - R - 1, 0, 14, 9).cut(cx - R - 1, 9, 6, 4).each(cx - R, 9, 14, 1, (x) => (p.has(x, 9) ? INK : null));
    for (const [x, w, h] of [[0, 8, 5], [6, 5, 3]]) { p.rect(x, H - h, w, h, s[2]).rect(x, H - h, w, 1, s[4]).rect(x, H - 1, w, 1, s[0]).rect(x, H - h, 1, h, s[1]); }
    for (const [y, c, e] of [[20, '#8fd0a8', '#4a8a68'], [27, '#e8e0c4', '#a89a78']] as const) for (let i = 0; i < 10; i++) { const x = cx + R + i, dy = Math.round(Math.sin(i * 0.8) * 1.6); if (x < DOOR.w) p.set(x, y + dy, c).set(x, y + 1 + dy, c).set(x, y + 2 + dy, i > 7 ? c : e); }
  }
  return p.canvas();
}

// ---------------------------------------------------------------- the well and its keeper

export const WELL = { w: 64, h: 66 } as const;
export function wellArt(stone: StoneId) {
  const s = STONE[stone], p = new Pix(WELL.w, WELL.h), cx = 32, rim = 44, H = WELL.h;
  // Posts, the beam with its roller and crank, a little roof of reeds.
  for (const x of [12, 48]) { p.rect(x, 12, 4, 34, WOOD[2]).rect(x + 3, 12, 1, 34, WOOD[4]).rect(x, 12, 1, 34, WOOD[1]); for (const y of [18, 27, 35]) p.rect(x + 1, y, 1, 4, WOOD[1]); }
  p.poly([4, 13, 14, 2, 50, 2, 60, 13], '#8a6c3e');
  p.each(4, 2, 56, 11, (x, y) => (p.has(x, y) ? (y === 2 ? '#e0c078' : (x + (y >> 2) * 2) % 4 === 0 ? '#5a4224' : y % 4 === 1 ? '#c09a58' : hash(x, y) > 0.86 ? '#c09a58' : null) : null));
  for (let x = 4; x < 60; x += 3) p.rect(x, 13, 1, 1 + ((x * 7) % 3), '#a88448');
  p.rect(16, 20, 32, 3, WOOD[2]).rect(16, 20, 32, 1, WOOD[4]).rect(16, 22, 32, 1, WOOD[1]).rect(52, 21, 3, 1, IRON[3]).rect(54, 21, 1, 5, IRON[3]).rect(54, 26, 3, 1, WOOD[4]);
  for (let x = 26; x < 38; x += 2) p.rect(x, 20, 1, 3, '#d8c494');
  // The ring of stones about the water.
  p.ell(cx, rim, 24, 6, s[3]);
  p.each(8, rim, 48, H - rim, (x, y) => {
    const u = (x + 0.5 - cx) / 24; if (Math.abs(u) > 1) return null;
    const top = rim + Math.sqrt(1 - u * u) * 6; if (y < top) return null;
    const v = Math.floor(y - top), row = Math.floor(v / 5), a = Math.asin(u) * 5 + (row % 2 ? 0.5 : 0) + 20, f = a - Math.floor(a);
    if (y >= H - 1 || v % 5 === 4 || f < 0.1) return s[0];
    return v % 5 === 0 ? (u > -0.3 ? s[4] : s[3]) : u > 0.45 ? s[3] : u < -0.6 ? s[1] : hash(Math.floor(a), row) > 0.6 ? s[3] : s[2];
  });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; p.line(cx + Math.cos(a) * 18, rim + Math.sin(a) * 4.2, cx + Math.cos(a) * 23, rim + Math.sin(a) * 5.6, s[1]); }
  p.each(8, rim - 6, 48, 6, (x, y) => (((x + 0.5 - cx) / 24) ** 2 + ((y + 0.5 - rim) / 6) ** 2 <= 1 && ((x + 0.5 - cx) / 24) ** 2 + ((y - 0.5 - rim) / 6) ** 2 > 1 ? s[4] : null));
  p.ell(cx, rim, 18, 4, '#0a1420').ell(cx, rim + 1, 16.5, 3, '#1c4a66').ell(cx + 3, rim + 1.5, 9, 1.5, '#3c86a8').rect(cx + 2, rim + 1, 8, 1, '#a8e0f0').rect(cx - 10, rim + 2, 5, 1, '#6ab8d0');
  // The rope and its bucket of hide, wet at the lip.
  p.rect(cx - 1, 23, 1, 10, '#e2d0a0').rect(cx, 23, 1, 10, '#a08a5a');
  p.poly([cx - 6, 34, cx + 5, 34, cx + 4, 43, cx - 5, 43], CLAY[1]).rect(cx - 6, 33, 11, 2, WOOD[4]).rect(cx - 5, 33, 9, 1, '#6ab8d0').rect(cx + 2, 35, 2, 7, CLAY[2]).line(cx - 5, 32, cx - 1, 29, WOOD[3]).line(cx + 4, 32, cx, 29, WOOD[3]);
  p.outline();
  // Grass where the water spills.
  for (const [x, h] of [[5, 4], [7, 6], [9, 3], [55, 5], [57, 7], [59, 3]]) p.line(x, H - 1, x + (x < 32 ? -1 : 1), H - h, x % 3 ? '#6e8a46' : '#94b05c');
  return p.canvas();
}

export const KEEPER = { w: 60, h: 66, frames: 8, fps: 6 } as const;
/** The keeper of the wells: an old water-carrier in undyed wool, stooped, a jar on his shoulder and a dipper held out. */
const KEEPER_STYLE: HumanStyle = {
  skin: '#8a5a3a', hair: '#d8d2c6', hairKind: 'short', beard: '#e6e0d4', coat: '#a8926a', coatDark: '#7a6648', skirt: 24, trim: '#3e6a86',
  pants: '#7a6648', boots: '#5a3a24', glove: '#8a5a3a', belt: '#3e6a86', plate: null, helm: 'cap', helmColor: '#e4d8ba', eye: '#fff', eyeGlow: 0,
  outline: '#0a070c', weapon: 'none', offhand: 'none', bulk: 0.92, scarf: '#3e6a86',
};
function jarArt() {
  const p = new Pix(18, 20);
  p.ell(9, 11.5, 7, 7, CLAY[2]).rect(6, 2, 6, 4, CLAY[2]).rect(5, 1, 8, 2, CLAY[3]);
  p.each(0, 0, 18, 20, (x, y) => (p.has(x, y) ? (x > 12 && y > 5 && y < 15 ? CLAY[4] : x > 10 ? CLAY[3] : x < 5 || y > 16 ? CLAY[1] : null) : null));
  p.rect(6, 1, 6, 1, '#3c86a8').each(2, 8, 14, 1, (x) => (p.has(x, 8) ? '#e8d4a4' : null)).each(2, 10, 14, 1, (x) => (p.has(x, 10) && x % 2 ? '#3a1c12' : null));
  p.line(3, 5, 5, 3, CLAY[1]).line(14, 3, 15, 6, CLAY[4]);
  return p.outline().canvas();
}
/** One frame of his standing, painted by the game's own figure painter (render/pixelHero.ts); `face` −1 looks left. */
export function keeperArt(frame: number, face: 1 | -1) {
  const c = document.createElement('canvas'), u = (frame / KEEPER.frames) * Math.PI * 2, sip = Math.max(0, Math.sin(u));
  c.width = KEEPER.w; c.height = KEEPER.h;
  const g = c.getContext('2d')!, pose: Pose = {
    ...BASE_POSE, lean: 0.2 + Math.sin(u) * 0.02, head: 0.06 + Math.sin(u + 0.6) * 0.05, y: Math.round(Math.sin(u) * 0.8),
    fUA: 0.75 + sip * 0.12, fFA: 1.25 + sip * 0.16, bUA: 2.75, bFA: 3.3, fTh: 0.16, fSh: -0.2, bTh: -0.12, bSh: -0.1,
  };
  const j = solve(pose, { ...DIMS, torso: 12, thigh: 7.8, shin: 7.8 }, true, newJoints());
  g.setTransform(face, 0, 0, 1, 30, KEEPER.h - 1);
  // The jar rides behind his head, on the shoulder away from us.
  const jar = once('jar', jarArt), jx = Math.round(j.shBX - 15), jy = Math.round(j.shBY - 17);
  g.imageSmoothingEnabled = false;
  g.drawImage(jar, jx, jy);
  setPixelArt(true); setPixelDetail(2);
  try { drawHumanoid(g, j, KEEPER_STYLE, 0.4); } finally { setPixelArt(false); }
  // The dipper, and a drop that falls from it.
  const d = new Pix(12, 26);
  d.line(0, 3, 4, 3, WOOD[3]).rect(4, 2, 6, 4, CLAY[1]).rect(4, 2, 6, 1, '#8fd4ea').rect(8, 3, 2, 3, CLAY[3]).outline();
  if (frame >= 3 && frame <= 6) d.set(7, 7 + (frame - 3) * 5, '#a8e0f0').set(7, 8 + (frame - 3) * 5, '#5ab0d0');
  g.drawImage(d.canvas(), Math.round(j.haFX) - 1, Math.round(j.haFY) - 3);
  return c;
}

// ---------------------------------------------------------------- the cursed altar

export const ALTAR = { w: 54, h: 36 } as const;
/** A table of dark stone horned at its corners and chained to the ground, its seams alight; `spent`, split and cold. */
export function altarArt(spent: boolean) {
  const s = STONE.dusk, p = new Pix(ALTAR.w, ALTAR.h), H = ALTAR.h, lit = spent ? s[0] : '#b98ae8', core = spent ? s[0] : '#f0e2ff';
  p.poly([12, 14, 42, 14, 39, 30, 15, 30], s[2]).each(12, 14, 31, 16, (x, y) => (p.has(x, y) ? (x < 18 ? s[1] : x > 36 ? s[3] : hash(x >> 2, y >> 2) > 0.8 ? s[1] : null) : null));
  p.rect(9, 30, 36, 5, s[2]).rect(9, 30, 36, 1, s[4]).rect(9, 34, 36, 1, s[0]).rect(9, 31, 2, 3, s[1]);
  p.rect(6, 9, 42, 5, s[2]).rect(6, 9, 42, 1, s[4]).rect(6, 13, 42, 1, s[0]).rect(44, 10, 4, 3, s[3]).rect(6, 10, 3, 3, s[1]);
  // The horns of it.
  for (const [x, d] of [[6, -1], [44, 1]]) for (let i = 0; i < 8; i++) p.rect(x + (i > 3 ? d * (i - 3) >> 1 : 0) + (d < 0 ? 0 : Math.min(3, i >> 1)), 8 - i, Math.max(1, 4 - (i >> 1)), 1, i > 5 ? s[4] : i % 2 ? s[2] : s[3]);
  p.outline();
  // Seams that glow: a broken ring of thorns cut into its face.
  for (const [x0, y0, x1, y1] of [[21, 17, 27, 15], [27, 15, 33, 18], [33, 18, 31, 25], [31, 25, 25, 27], [25, 27, 20, 23], [20, 23, 21, 17]]) p.line(x0, y0, x1, y1, lit);
  for (const [x, y] of [[23, 14], [30, 14], [35, 21], [28, 28], [18, 20], [22, 27]]) p.set(x, y, lit);
  p.line(26, 18, 28, 21, core).line(28, 21, 26, 24, core);
  // Chains from its horns to the ground.
  if (!spent) for (const d of [-1, 1]) for (let i = 0; i < 22; i++) { const x = 27 + d * (20 + Math.round(Math.sin((i / 21) * Math.PI * 0.5) * 5)), y = 12 + i; p.set(x, y, i % 4 === 3 ? IRON[1] : IRON[4]).set(x + 1, y, i % 4 === 1 ? IRON[4] : INK); }
  else {
    // Broken through, its chains fallen.
    for (const [x, y] of [[27, 8], [27, 9], [26, 10], [27, 11], [28, 12], [28, 13], [27, 14], [26, 15], [26, 16], [27, 17]]) p.rect(x, y, 2, 1, INK);
    for (const x of [2, 45]) for (let i = 0; i < 7; i++) p.set(x + i, H - 1 - (i % 3 === 1 ? 1 : 0), IRON[i % 2 ? 3 : 2]);
    p.rect(20, 8, 12, 1, '#8a8090').rect(22, 7, 7, 1, '#b8aebc').rect(27, 8, 2, 1, INK);
  }
  return p.canvas();
}
export const FLAME = { w: 20, h: 28, frames: 4 } as const;
/** The altar's fire: jagged and torn, as what is fallen is. */
export function altarFlameArt(frame: number) {
  const p = new Pix(FLAME.w, FLAME.h), k = [0, 1.5, 0.5, -1.2][frame], h = [0, 3, 1, 4][frame];
  p.poly([3, 27, 1, 17, 5 + k, 19, 4, 9 + h, 8 + k, 14, 10 + k, 1 + h, 13 + k, 12, 17, 7 + h, 16, 18, 19, 16, 16, 27], '#5a2ea0');
  p.poly([5, 27, 4, 20, 7 + k, 21, 7, 14 + h, 10 + k, 17, 11 + k, 7 + h, 13, 17, 15, 13 + h * 0.5, 14, 27], '#9a62e0');
  p.poly([7, 27, 7, 22, 10 + k, 13 + h, 12, 22, 12, 27], '#d8b8ff');
  p.poly([8, 27, 8.5, 23, 10 + k * 0.5, 18 + h, 11.5, 23, 11.5, 27], '#fbf4ff');
  const y = 4 + ((frame * 5) % 8);
  p.set(3 + frame, y, '#d8b8ff').set(16 - frame, y + 3, '#9a62e0');
  return p.canvas();
}

// ---------------------------------------------------------------- the chests

export const CHEST = { w: 36, h: 30 } as const;
/** The Den's chest: oak and gold with a horned clasp, clawed by what guards it; open, light stands in it. */
export function chestArt(open: boolean) {
  const p = new Pix(CHEST.w, CHEST.h), H = CHEST.h, top = 16;
  p.rect(4, top, 28, 13, WOOD[2]).each(4, top, 28, 13, (x, y) => ((y - top) % 5 === 4 ? WOOD[0] : x < 7 ? WOOD[1] : hash(x >> 2, y) > 0.8 ? WOOD[3] : null));
  if (!open) {
    p.poly([4, 16, 5, 9, 9, 5, 27, 5, 31, 9, 32, 16], WOOD[2]).each(4, 5, 28, 11, (x, y) => (p.has(x, y) ? (y === 5 ? WOOD[4] : y < 8 ? WOOD[3] : (y - 5) % 4 === 3 ? WOOD[1] : null) : null));
  } else {
    p.poly([4, 13, 2, 4, 6, 1, 30, 1, 34, 4, 32, 13], WOOD[1]).rect(5, 3, 26, 1, WOOD[0]).rect(6, 1, 24, 1, WOOD[3]);
    p.rect(5, 12, 26, 4, '#7a4a10').rect(7, 12, 22, 3, '#e8a832').rect(10, 11, 16, 3, '#ffdf7a').rect(13, 10, 9, 2, '#fff6d0');
    for (const [x, c] of [[8, '#7ab8ff'], [15, '#fff6d0'], [22, '#e0705a'], [26, '#fff6d0']] as const) p.rect(x, 11, 2, 2, c);
  }
  // Gold bands at its sides and rim.
  for (const x of [7, 26]) p.each(x, open ? top : 5, 3, open ? 13 : 24, (px, y) => (p.has(px, y) ? (px === x + 2 ? GOLD[4] : px === x ? GOLD[1] : (y - 6) % 6 === 0 ? GOLD[0] : GOLD[3]) : null));
  p.rect(4, top, 28, 2, GOLD[3]).rect(4, top, 28, 1, GOLD[4]).rect(4, H - 2, 28, 1, GOLD[1]);
  for (const x of [4, 30]) p.rect(x, H - 4, 2, 3, GOLD[2]);
  p.outline();
  // The clasp: the Den's own mask.
  p.map(['g.....g', 'gg...gg', '.ggggg.', '.gkgkg.', '.ggggg.', '..gkg..', '..ggg..'], { g: GOLD[4], k: INK }, 14, open ? 17 : 13);
  for (let i = 0; i < 3; i++) p.line(21 + i * 2, 21, 20 + i * 2, 26, WOOD[0]);
  return p.canvas();
}

export const HOARD = { w: 42, h: 38 } as const;
/** The accursed chest: black wood under crossed chains, a skull for its clasp and iron thorns along its lid; open, the
 * chains hang broken and a cold red light stands in it. */
export function hoardArt(open: boolean) {
  const p = new Pix(HOARD.w, HOARD.h), H = HOARD.h, BLACK: Ramp = ['#0e080c', '#1e141a', '#32222a', '#4a343c', '#6a4e56'], RED = '#ff4a3a', PALE = '#ffd0b8';
  p.poly([6, 22, 36, 22, 35, 37, 7, 37], BLACK[2]).each(6, 22, 31, 15, (x, y) => (p.has(x, y) ? ((y - 22) % 5 === 4 ? BLACK[0] : x < 10 ? BLACK[1] : x > 32 ? BLACK[4] : null) : null));
  if (!open) {
    p.poly([5, 22, 7, 14, 11, 11, 31, 11, 35, 14, 37, 22], BLACK[2]).each(5, 11, 32, 11, (x, y) => (p.has(x, y) ? (y === 11 ? BLACK[4] : y < 14 ? BLACK[3] : x < 10 ? BLACK[1] : null) : null));
    for (let i = 0; i < 6; i++) { const x = 8 + i * 5, h = i % 2 ? 9 : 6; p.poly([x - 1.4, 12, x + 0.8, 11 - h, x + 3, 12], IRON[2]).line(x + 1, 11 - h + 2, x + 1, 10, IRON[4]); }
  } else {
    p.poly([5, 20, 2, 8, 6, 4, 36, 4, 40, 8, 37, 20], BLACK[1]).rect(6, 6, 30, 1, BLACK[0]);
    for (let i = 0; i < 6; i++) { const x = 7 + i * 5; p.poly([x - 1, 5, x + 1, 0, x + 3, 5], IRON[2]); }
    p.rect(7, 17, 28, 6, '#5a0e12').rect(9, 18, 24, 4, '#c02a22').rect(12, 18, 18, 2, RED).rect(16, 18, 10, 1, PALE);
  }
  p.rect(5, 22, 32, 1, open ? IRON[3] : RED).rect(5, 23, 32, 1, IRON[1]).rect(7, 36, 28, 1, IRON[2]);
  p.outline();
  // The chains: across it both ways, or fallen at its feet.
  if (!open) for (const d of [-1, 1]) for (let i = 0; i < 25; i++) { const x = 21 + d * Math.round(-15 + i * 1.25), y = 13 + i; if (i === 24 || !p.has(x, y)) continue; const link = i % 4; p.set(x, y, link === 3 ? INK : IRON[4]).set(x + 1, y, link === 1 ? IRON[3] : link === 3 ? IRON[2] : INK).set(x - 1, y, link === 1 ? IRON[3] : INK); }
  else for (const x of [0, 33]) for (let i = 0; i < 9; i++) p.set(x + i, H - 2 - (i % 4 === 1 ? 1 : 0), IRON[4]).set(x + i, H - 1, IRON[i % 2]);
  p.map(['..#####..', '.#######.', '.#######.', '.#kk#kk#.', '.#rk#kr#.', '.###k###.', '..#####..', '..#k#k#..'], { '#': BONE, k: INK, r: open ? INK : RED }, 17, open ? 25 : 19);
  return p.canvas();
}

// ---------------------------------------------------------------- the door that shuts

export const SIDE = { w: 34, h: 72, lamps: 4 } as const;
/** The timed door's frame, about an opening a tile wide and three high: a post, a deep lintel, and four niches in it. */
export function sideArt(stone: StoneId) {
  const s = STONE[stone], p = new Pix(SIDE.w, SIDE.h), H = SIDE.h;
  wall(p, 2, 24, 7, H - 24, s, 8, 20, 4);
  p.rect(1, H - 6, 9, 6, s[2]).rect(1, H - 6, 9, 1, s[4]).rect(1, H - 1, 9, 1, s[0]);
  p.rect(0, 4, 34, 20, s[2]).each(0, 4, 34, 20, (x, y) => (y === 4 ? s[4] : y === 23 ? s[0] : y === 5 || x > 31 ? s[3] : x < 2 ? s[1] : hash(x >> 2, y >> 1) > 0.88 ? s[1] : null));
  p.rect(3, 1, 28, 3, s[3]).rect(3, 1, 28, 1, s[4]).rect(3, 3, 28, 1, s[1]);
  p.outline();
  for (let i = 0; i < SIDE.lamps; i++) p.rect(3 + i * 7, 9, 6, 11, INK).rect(4 + i * 7, 8, 4, 1, INK).rect(3 + i * 7, 20, 6, 1, s[4]);
  return p.canvas();
}
/** A little clay lamp in its niche: `burn` 0 out (a thread of smoke), 1 to 3 three shapes of its flame. */
export function lampArt(burn: number) {
  const p = new Pix(6, 12), c = burn ? CLAY : IRON;
  p.rect(0, 9, 5, 2, c[2]).rect(1, 11, 3, 1, c[1]).rect(0, 9, 5, 1, c[4]).set(5, 9, c[3]);
  if (!burn) p.set(4, 7, '#8a8494').set(3, 5, '#6a6474').set(4, 3, '#4a4654').set(3, 1, '#3a3644');
  else p.map([['..r.', '.ro.', '.oy.', 'oywo', 'oywo', '.oo.'], ['.r..', '.or.', 'ooy.', 'oywo', '.ywo', '.oo.'], ['....', '..r.', '.ro.', '.oy.', 'oywo', '.oo.']][burn - 1], { r: '#e0602a', o: '#f8a83a', y: '#fcdf6b', w: '#fffbe8' }, 2, 3);
  return p.canvas();
}
export const GLOW = { w: 46, h: 26 } as const;
/** The light that falls out of the open door along its floor, by how many lamps still burn: three bands, low and long. */
export function sideLightArt(stage: number) {
  const p = new Pix(GLOW.w, GLOW.h), reach = 6 + stage * 10, tall = 8 + stage * 4.5;
  p.each(0, 0, GLOW.w, GLOW.h, (x, y) => { const u = Math.hypot((GLOW.w - x) / reach, (GLOW.h - y) / tall); return u > 1 ? null : u > 0.84 ? (dither(x, y) < 0.5 ? '#4a2e10' : null) : u > 0.62 ? '#4a2e10' : u > 0.36 ? '#7a4c1c' : '#b07a34'; });
  return p.canvas();
}

// ---------------------------------------------------------------- the guardian's bar, a Passage's lines

/** The guardian's bar over the way out: spears of iron bound with thorn. */
export function barArt() {
  const p = new Pix(28, 100);
  for (const x of [4, 12, 20]) { p.rect(x, 8, 4, 92, IRON[2]).rect(x + 3, 8, 1, 92, IRON[4]).rect(x, 8, 1, 92, IRON[0]).poly([x - 1, 9, x + 2, 0, x + 5, 9], IRON[3]); }
  for (let y = 16; y < 98; y += 15) p.rect(2, y, 24, 3, IRON[1]).rect(2, y, 24, 1, IRON[3]);
  p.outline();
  // Thorn climbing it both ways.
  for (const d of [0, Math.PI]) for (let y = 12; y < 99; y++) { const x = 13 + Math.round(Math.sin(y * 0.16 + d) * 10); p.set(x, y, '#6a3a2a').set(x + 1, y, '#3a1e18'); if (y % 6 === 2) p.set(x - 1, y - 1, '#c07a5a').set(x - 2, y - 2, '#e8b090'); if (y % 6 === 5) p.set(x + 2, y - 1, '#c07a5a').set(x + 3, y - 2, '#e8b090'); }
  return p.canvas();
}
/** A Passage's line: two posts and a cord of cloths, green points where it begins and gold squares where it ends. */
export function lineArt(end: boolean) {
  const p = new Pix(38, 56);
  for (const x of [2, 32]) p.rect(x, 4, 4, 52, WOOD[2]).rect(x + 3, 4, 1, 52, WOOD[4]).rect(x, 4, 1, 52, WOOD[1]).rect(x, 2, 4, 2, WOOD[3]).rect(x, 13, 4, 2, '#c8b484');
  p.rect(6, 8, 26, 1, '#d8c494');
  for (let i = 0; i < 4; i++) {
    const x = 7 + i * 6;
    if (end) p.rect(x, 9, 6, 10, i % 2 ? '#4a3414' : '#f6dea0').rect(x + 5, 9, 1, 10, i % 2 ? '#2c1e0a' : '#c89a4a').rect(x, 14, 6, 5, i % 2 ? '#f6dea0' : '#4a3414');
    else p.poly([x, 9, x + 6, 9, x + 3, 19], '#8fd0a8').poly([x + 3, 9, x + 6, 9, x + 3, 19], '#58a07a');
  }
  return p.outline().canvas();
}

// ---------------------------------------------------------------- a guardian's weight

/** A heavy shadow, `w` across, darkest in the middle and broken at its edge. */
export function shadowArt(w: number) {
  const h = 11, p = new Pix(w, h);
  p.each(0, 0, w, h, (x, y) => { const d = Math.hypot((x + 0.5 - w / 2) / (w / 2), (y + 0.5 - h / 2) / (h / 2)); return d < 0.72 || (d < 1 && dither(x, y) > (d - 0.72) / 0.28) ? '#050308' : null; });
  return p.canvas();
}
export const PUFF = { w: 22, h: 16, frames: 5 } as const;
/** A billow of dust from a great foot, swelling and breaking up. */
export function puffArt(frame: number, c: string) {
  const p = new Pix(PUFF.w, PUFF.h), u = frame / (PUFF.frames - 1), r = 3 + u * 4;
  for (const [x, y, k] of [[7, 11, 1], [12, 10, 1.15], [16, 12, 0.8]]) p.ell(x + (x - 11) * u * 0.6, y - u * 3, r * k, r * k * 0.8, c);
  p.each(0, 0, PUFF.w, PUFF.h, (x, y) => (p.has(x, y) && !p.has(x, y - 1) ? '#efe6d4' : null));
  if (u > 0.3) for (let y = 0; y < PUFF.h; y++) for (let x = 0; x < PUFF.w; x++) if (dither(x, y) < (u - 0.3) * 1.15) p.cut(x, y);
  return p.canvas();
}

// ---------------------------------------------------------------- icons: Strands, gifts, Patterns

const CORD = ['.ccCccCccCccCcc.', 'ccCccCccCccCccCc', '.CccCccCccCccCc.'];
/** Sixteen by sixteen. Each Strand is a cord (its last rows) bound to its own thing: a flame, a lamp, a shield. */
const EMBLEMS: Record<string, { rows: readonly string[]; pal: Record<string, string> }> = {
  zeal: { rows: ['.......r........', '......rr...r....', '......rrr..r....', '...r.rrorr.rr...', '...rrroorrrrr...', '..rrooooroorr...', '..rooyooyyorr...', '..royyyyyyoor...', '..rooywwyyor....', '...rooywwor.....', '....roowor......', '................', ...CORD], pal: { r: '#d8401c', o: '#ff7a4a', y: '#fcc84a', w: '#fffbe8', c: '#ff7a4a', C: '#7c2410' } },
  wisdom: { rows: ['...........y....', '..........yy....', '..........ywy...', '.........yww....', '..........yy....', '..bb......bb....', '.b..b.bbbbbb....', '.b..bbBBbbbbb...', '.b..bBBbbbbb....', '..bbbbbbbbb.....', '.....bddb.......', '....dddddd......', ...CORD], pal: { y: '#fcc84a', w: '#fffbe8', b: '#7ab8ff', B: '#e4f2ff', d: '#2e5a9a', c: '#7ab8ff', C: '#23467c' } },
  endurance: { rows: ['..gggggggggggg..', '..gLLLLGGGGGdg..', '..gLGGGooGGGdg..', '..gLGGooooGGdg..', '..gLGooggooGdg..', '..gLGooggooGdg..', '..gLGGooooGGdg..', '...gLGGooGGdg...', '...gGGGGGGGdg...', '....gGGGGGdg....', '.....ggGGgg.....', '.......gg.......', ...CORD], pal: { g: '#4a6a24', G: '#8ab84e', L: '#dcf4a8', o: '#f0e8c0', d: '#5e8230', c: '#b8e07a', C: '#41601e' } },
  // The gifts.
  rock: { rows: ['....ssss........', '..ssLLLsss......', '.sLLLssssss.....', '.sLssskssdss....', 'sLssskksssdss...', 'sLsssbkksssdss..', 'sssssbBkkssddss.', 'ssdssbBbkkssdds.', 'sddsbbBBbkkssdds', 'sdddbBBwbbkddddd', '.ddbbBwBBbbddd..', '..bbBBwBBBbb....', '.bbBwBBBBwBbbb..', 'bbBBBBwBBBBBBbb.', '.bbbbbbbbbbbbb..'], pal: { s: '#a08c6c', L: '#e4d2aa', d: '#6a5640', k: '#1a1214', b: '#2e78b0', B: '#6ab8e8', w: '#f0fbff' } },
  quail: { rows: ['.....y..........', '......y.........', '....bbyb........', '...bbbbbb.......', '..obkbwbb.......', '.oobbwwbbb......', '...bwwbbbbbb....', '...wwLbbdbbbb...', '...wLLbbbdbbbb..', '...LLLbdbbdbbbdd', '...LLLLbbdbbbddd', '....LLLLbbbbdd..', '.....LLLLLLd....', '......l..l......', '.....ll.ll......'], pal: { y: '#5a3a20', b: '#a8723e', d: '#5a3a20', w: '#f4e8cc', k: '#100a08', o: '#e8a83a', L: '#dcb67e', l: '#d88a3a' } },
  serpent: { rows: ['...ggggg........', '..ggkggGg.......', 'rrgggg.ggg......', '..ggg.wdgg......', '......wdgg......', '....ggggGg......', '...gggGG........', '...gg.wd........', '...ggggggg......', '....GGGGggg.....', '......wd.gg.....', '....ggggggg.....', '...gggGGGG......', '...gg.wd...gg...', '....ggggggggG...', '......wdGGG.....'], pal: { g: '#e2b85a', G: '#8a5a1e', k: '#1a0c08', r: '#e0503a', w: '#a87a4a', d: '#5a3a20' } },
  rod: { rows: ['..........pp....', '.........pffp...', '...pp....pffp...', '..pffp..wwpp....', '..pffp.gwwd.....', '...ppggwwd......', '.....gwwd..pp...', '.....wwd..pffp..', '....wwd.ggpffp..', '....wwdgg..pp...', '.gg.wwgg........', '.gGgwwd...aa....', '..ggwwd.ggaA....', '...wwd.gg.aA....', '...wwd..........', '...wwd..........'], pal: { p: '#f08aa8', f: '#ffe2ea', w: '#c49460', d: '#6a4426', g: '#7ab04a', G: '#b8e07a', a: '#e8c490', A: '#9a6a3a' } },
  cloud: { rows: ['.....wwww.......', '..wwwLLLwww.ww..', '.wLLwwwwwwwwLLw.', 'wLwwwwwwwwwwwwwb', '.bbwwwwwwwwwwbb.', '...bbwwwwwbbb...', '....wLLwwwb.....', '...wLwwwwwwb....', '...bwwwwwwbb....', '....bbwwwwb.....', '.....wLLwwb.....', '....wLwwwwwb....', '.ww.wwwwwwwbwww.', 'wLLwwwwwwwwwwLwb', '.bbbbwwwbbwbbbb.'], pal: { w: '#dfe6f0', L: '#ffffff', b: '#8896b4' } },
  // A Psalm: David's harp.
  psalm: { rows: ['...gg...........', '..gGgg.....gg...', '..g..gg...ggGg..', '..gg..gggggg.g..', '...g.w.w.w.gg...', '...gg.w.w.w.g...', '...gg.w.w.w.g...', '....g.w.w.w.g...', '....gg.w.w.w.g..', '....gg.w.w.w.g..', '.....g..w.w.wg..', '.....gg.w.w.gg..', '......gg.w.gg...', '.......gggggd...', '......ggGGGggd..', '.....dddddddd...'], pal: { g: '#9a6426', G: '#e2a850', w: '#6a5030', d: '#5a3a1a' } },
};
export type EmblemId = 'zeal' | 'wisdom' | 'endurance' | 'rock' | 'quail' | 'serpent' | 'rod' | 'cloud' | 'psalm';
export const EMBLEM_IDS = Object.keys(EMBLEMS) as EmblemId[];
/** An emblem by itself, 18 by 18 with its dark line about it. */
export const emblemArt = (id: EmblemId) => once(`icon:${id}`, () => new Pix(18, 18).map(EMBLEMS[id].rows, EMBLEMS[id].pal, 1, 1 + ((16 - EMBLEMS[id].rows.length) >> 1)).outline().canvas());
/** A Pattern: its emblem written on an open scroll, 24 by 28, so what is carried is never taken for what is held. */
export const scrollArt = (id: EmblemId) => once(`scroll:${id}`, () => {
  const p = new Pix(24, 28);
  p.rect(3, 4, 18, 20, '#e8d6a6').rect(3, 4, 1, 20, '#b89a62').rect(20, 4, 1, 20, '#fbf0cc').each(3, 4, 18, 20, (x, y) => (hash(x, y) > 0.95 ? '#cdb47c' : null));
  for (const y of [2, 22]) p.rect(1, y, 22, 4, '#8a5a30').rect(1, y, 22, 1, '#d09a5a').rect(1, y + 3, 22, 1, '#4a2c16').rect(1, y, 2, 4, '#e2b85a').rect(21, y, 2, 4, '#e2b85a');
  p.outline();
  const c = p.canvas();
  c.getContext('2d')!.drawImage(emblemArt(id), 3, 5);
  return c;
});
