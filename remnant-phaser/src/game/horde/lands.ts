// What makes each of the Horde's nine lands a place: the large things painted into its ground (a rutted road, laid
// stones, a frozen pond, rows of graves) and the landmarks that stand on it, some of them lit. All of it is painted
// once, in the land's own colours; the trees, stones and carts are the CC0 props (ccProps.ts), given the land's light on
// their upper edges.
import type Phaser from 'phaser';
import type { Biome, LandId } from './defs';
import { PROPS } from '../ccProps';

type G = CanvasRenderingContext2D;
type R = () => number;

// ---------------------------------------------------------------- the ground's large features

/** The side of a land's ground tile, in px. */
export const TILE = 1024;

/** A rectangle that wraps at the tile's edges, so the tile repeats without a seam. */
export function dot(g: G, x: number, y: number, w: number, h: number) {
  x = ((Math.round(x) % TILE) + TILE) % TILE; y = ((Math.round(y) % TILE) + TILE) % TILE;
  g.fillRect(x, y, w, h);
  const ox = x + w > TILE, oy = y + h > TILE;
  if (ox) g.fillRect(x - TILE, y, w, h);
  if (oy) g.fillRect(x, y - TILE, w, h);
  if (ox && oy) g.fillRect(x - TILE, y - TILE, w, h);
}

/** A colour and how strongly it lies there, or nothing. */
type Ink = [string, number] | null;
const TAU = Math.PI * 2;
/** A fixed random number for a cell. */
const cellHash = (x: number, y: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

class Ground {
  constructor(readonly g: G, readonly r: R) {}
  private lay(x: number, y: number, ink: Ink, s = 2) { if (!ink) return; this.g.fillStyle = ink[0]; this.g.globalAlpha = ink[1]; dot(this.g, x, y, s, s); }
  /** A band that winds the whole way across the tile (down it, `down`), `v` from -1 to 1 across it. */
  band(at: number, sway: number, half: number, ink: (v: number, along: number, x: number, y: number) => Ink, down = false) {
    const p = this.r() * TAU, q = this.r() * TAU, e = this.r() * TAU;
    for (let s = 0; s < TILE; s += 2) {
      const u = (s / TILE) * TAU, c = at + Math.sin(u + p) * sway + Math.sin(u * 2 + q) * sway * 0.35, w = half * (1 + 0.1 * Math.sin(u * 5 + e) + 0.07 * Math.sin(u * 11 + q));
      for (let d = -Math.ceil(w); d <= w; d += 2) { const k = Math.round((c + d) / 2) * 2; const x = down ? k : s, y = down ? s : k; this.lay(x, y, ink(d / w, s, x, y)); }
    }
    this.g.globalAlpha = 1;
  }
  /** A rough-edged pool or patch; `e` is 0 at its middle and 1 at its edge. */
  blob(cx: number, cy: number, rx: number, ry: number, ink: (e: number, x: number, y: number) => Ink) {
    const p = this.r() * TAU, q = this.r() * TAU;
    for (let y = -ry * 1.3; y <= ry * 1.3; y += 2) for (let x = -rx * 1.3; x <= rx * 1.3; x += 2) {
      const a = Math.atan2(y / ry, x / rx), e = Math.hypot(x / rx, y / ry) / (1 + 0.13 * Math.sin(a * 3 + p) + 0.08 * Math.sin(a * 5 + q) + 0.04 * Math.sin(a * 11 + p));
      if (e <= 1) this.lay(Math.round((cx + x) / 2) * 2, Math.round((cy + y) / 2) * 2, ink(e, x, y));
    }
    this.g.globalAlpha = 1;
  }
  /** A crack that wanders and forks, drawn from its glow inward. */
  crack(x: number, y: number, a: number, len: number, inks: [string, number, number][], fork = 0.03) {
    const path: [number, number][] = [], more: [number, number, number][] = [];
    for (let i = 0; i < len; i++) { a += (this.r() - 0.5) * 0.7; x += Math.cos(a) * 3; y += Math.sin(a) * 2.6; path.push([x, y]); if (this.r() < fork && len > 24) more.push([x, y, a + (this.r() < 0.5 ? 1 : -1) * 0.9]); }
    for (const [c, al, w] of inks) { this.g.fillStyle = c; this.g.globalAlpha = al; path.forEach(([px, py], i) => { const k = Math.max(1, Math.round(w * Math.min(1, (path.length - i) / 14))); dot(this.g, px - k / 2, py - k / 2, k, k); }); }
    this.g.globalAlpha = 1;
    for (const [px, py, pa] of more) this.crack(px, py, pa, len * 0.4, inks, 0);
  }
  /** Laid stones: courses of `w` by `h`, some gone, light on their upper edges. */
  stones(c: string, lit: string, dark: string, w: number, h: number, gone: number): (e: number, x: number, y: number) => Ink {
    return (e, x, y) => {
      const row = Math.floor(y / h), ox = x + (row & 1 ? w / 2 : 0), col = Math.floor(ox / w), k = cellHash(col, row), fx = ox - col * w, fy = y - row * h;
      if (k < gone + (e > 0.7 ? (e - 0.7) * 2 : 0)) return null;
      if (fx < 2 || fy < 2) return [dark, 0.75];
      return [fy < 4 ? lit : k > 0.6 ? lit : c, fy < 4 ? 0.6 : 0.3 + k * 0.3];
    };
  }
}

/** Mud dried into plates: the distance between a spot's two nearest seeds is the crack. */
const plates = (x: number, y: number, s: number) => {
  const cx = Math.floor(x / s), cy = Math.floor(y / s); let a = 1e9, b = 1e9;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const m = TILE / s, u = ((cx + i) % m + m) % m, v = ((cy + j) % m + m) % m, d = Math.hypot((cx + i + cellHash(u, v)) * s - x, (cy + j + cellHash(v + 91, u)) * s - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return b - a;
};

/** Each land's three large things, over the noise every land has. */
export function paintLand(g: G, r: R, b: Biome) {
  const k = new Ground(g, r), [, light, dark, vein] = b.ground;
  const road = (lit: string, a: number) => (v: number, s: number): Ink => { const q = Math.abs(v); return q > 0.82 && r() < (q - 0.82) * 5 ? null : Math.abs(q - 0.42) < 0.1 ? [dark, 0.85] : q < 0.12 && r() < 0.3 ? [dark, 0.3] : [lit, a + 0.08 * Math.sin(s / 40) + (r() - 0.5) * 0.12]; };
  const scorch = (e: number): Ink => (e > 0.86 ? (r() < 0.12 ? [vein, 0.75] : r() < 0.5 ? ['#0c0908', 0.45] : null) : e > 0.5 ? ['#0c0908', 0.6 - (e - 0.5) * 0.3] : r() < 0.16 ? [light, 0.35] : ['#0c0908', 0.35 + e * 0.4]);
  switch (b.id) {
    case 'ashen':
      k.band(330, 60, 36, road('#7d7064', 0.46)); k.blob(250, 720, 104, 78, scorch); k.blob(800, 90, 64, 48, scorch); k.blob(720, 640, 120, 60, (e) => (r() < 1.1 - e ? [light, 0.2] : null));
      break;
    case 'shinar':
      k.blob(270, 280, 170, 120, k.stones('#8f7548', '#b99a63', dark, 34, 20, 0.12)); k.blob(790, 740, 130, 100, k.stones('#8f7548', '#b99a63', dark, 34, 20, 0.2)); k.band(560, 40, 30, road('#a58a5c', 0.4), true);
      for (let i = 0; i < 6; i++) k.band(640 + i * 16, 8, 3, (v, s) => (cellHash(s >> 5, i) < 0.6 ? [Math.abs(v) < 0.5 ? light : dark, 0.5] : null));
      break;
    case 'valley':
      k.band(560, 80, 92, (v, _s, x, y) => { const q = plates(x, y, 32), e = Math.abs(v); return e > 0.86 && r() < (e - 0.86) * 7 ? null : q < 2.6 ? [dark, 0.85] : q < 5 ? ['#a89d78', 0.5] : ['#8a8062', 0.45 * (1 - e * 0.5)]; });
      for (const [cx, cy, s, n] of [[260, 170, 1, 7], [800, 930, 0.8, 6]]) for (let i = 0; i < n; i++) for (const side of [-1, 1]) for (let q = 0; q < 40; q++) {
        // Ribs of something vast, lying in the ground on either side of its spine.
        const u = q / 40, len = (46 - Math.abs(i - n / 2) * 8) * s, x = cx + (i - n / 2) * 24 * s + Math.sin(u * 2.2) * 9, y = cy + side * (6 + u * len);
        g.globalAlpha = 0.85 - u * 0.4; g.fillStyle = '#1b1812'; dot(g, x - 1, y, 5, 3); g.fillStyle = u < 0.3 ? '#d8cfae' : '#a89f80'; dot(g, x, y, 3, 2); if (side > 0) { g.fillStyle = '#c4ba98'; dot(g, cx + (i - n / 2) * 24 * s - 4 + q * 0.6, cy - 2, 1, 5); }
      }
      g.globalAlpha = 1;
      break;
    case 'hunt': {
      const ice = (e: number, x: number, y: number): Ink => (e > 0.93 ? ['#f2fbff', 0.9] : e > 0.86 ? ['#6f8ea4', 0.7] : (x + y * 1.6 + 4000) % 74 < 5 && r() < 0.8 ? ['#e6f6ff', 0.5] : ['#86b4d0', 0.55 - e * 0.15]);
      k.blob(300, 300, 160, 104, ice); k.blob(800, 780, 112, 80, ice);
      for (const [x, y] of [[260, 280], [330, 330], [790, 770]]) for (let i = 0; i < 3; i++) k.crack(x, y, r() * TAU, 18, [['#eefaff', 0.8, 2]], 0.08);
      for (const [x, y, w, h] of [[760, 200, 170, 60], [180, 720, 150, 70], [520, 560, 120, 40]]) k.blob(x, y, w, h, (e, _x, q) => (q < 0 && e > 0.86 ? ['#ffffff', 0.55] : r() < 1.25 - e ? ['#c8dbe8', 0.34] : null));
      break;
    }
    case 'plague': case 'mire': {
      const sick = b.id === 'plague', deep = sick ? '#1a2610' : '#0c1c1a', skin = sick ? '#3f5a22' : '#1f4a44', edge = sick ? '#a8d860' : '#7fd8b0';
      const water = (e: number, x: number, y: number): Ink => (e > 0.95 ? ['#0d130a', 0.85] : e > 0.88 ? (r() < 0.7 ? [edge, 0.55] : null) : e > 0.76 && r() < 0.18 ? [edge, 0.4] : Math.sin(x * 0.05 + Math.sin(y * 0.12) * 2) > 0.94 ? [edge, 0.22] : [e < 0.6 ? deep : skin, 0.82]);
      if (sick) { k.blob(270, 260, 150, 100, water); k.blob(760, 640, 170, 110, water); k.blob(620, 110, 70, 46, water); }
      else {
        k.band(420, 70, 88, (v, s, _x, y) => water(Math.abs(v), s, y)); k.blob(230, 850, 120, 74, water);
        // Planks laid across the flood.
        for (let y = 0; y < 300; y += 9) { const x = 640 + Math.sin(y / 60) * 8, w = 44 + Math.round(r() * 8); if (r() < 0.14) continue; g.fillStyle = '#0e0c08'; dot(g, x - 1, 270 + y, w + 2, 8); g.fillStyle = r() < 0.5 ? '#5a4a34' : '#6b5a3e'; dot(g, x, 270 + y, w, 6); g.fillStyle = '#8a7752'; dot(g, x, 270 + y, w, 1); }
      }
      break;
    }
    case 'cinders': {
      const plate = (e: number, x: number, y: number): Ink => { const cx = Math.floor(x / 44), cy = Math.floor(y / 44), fx = x - cx * 44, fy = y - cy * 44, q = cellHash(cx, cy); if (q < 0.1 + (e > 0.75 ? 0.4 : 0)) return null; if (fx < 2 || fy < 2) return ['#0a0808', 0.9]; if ((fx < 8 && fx > 4 || fx > 38) && (fy < 8 && fy > 4 || fy > 38)) return ['#8a7a72', 0.8]; return [fy < 5 || fx < 4 ? '#6a5a54' : q > 0.6 ? '#4a4040' : '#3a3232', 0.7]; };
      k.blob(300, 640, 170, 130, plate); k.blob(830, 200, 120, 90, plate);
      const slag = (v: number, s: number): Ink => { const q = Math.abs(v), w = 0.42 + 0.14 * Math.sin(s / 23) + 0.1 * Math.sin(s / 7); return q < w * 0.45 ? ['#ffd27a', 0.95] : q < w ? ['#ff6a1c', 0.9] : q < w + 0.16 ? ['#8a2410', 0.8] : ['#0c0807', 0.75]; };
      k.band(330, 50, 15, slag); k.band(600, 60, 11, slag, true);
      break;
    }
    case 'graves':
      k.band(500, 46, 40, (v, s, x, y) => (Math.abs(v) > 0.8 && r() < 0.4 ? null : k.stones('#5a4f6a', '#7d7092', dark, 26, 18, 0.14)(0, x, y)));
      for (const [ox, oy] of [[120, 150], [620, 230], [220, 740], [720, 800]]) for (let i = 0; i < 5; i++) {
        // A row of graves, sunk, each with its heap of earth.
        const x = ox + i * 46, y = oy + Math.round(r() * 10), c = (al: number, s: string, a: number, q: number, w: number, h: number) => { g.globalAlpha = al; g.fillStyle = s; dot(g, x + a, y + q, w, h); };
        c(0.5, light, -3, -3, 30, 58); c(0.85, '#0c0912', 0, 0, 24, 52); c(0.6, '#191226', 2, 6, 20, 44); c(0.8, '#6a5c80', -3, -4, 30, 2); c(0.6, '#8d7bb0', -3, -4, 2, 56);
      }
      g.globalAlpha = 1;
      break;
    case 'pit': {
      const lava: [string, number, number][] = [['#0a0504', 0.8, 15], ['#7a1c0c', 0.8, 10], ['#ff5a1c', 0.9, 6], ['#ffd27a', 0.95, 2]];
      k.crack(120, 200, 0.4, 110, lava, 0.04); k.crack(620, 640, 2.2, 90, lava, 0.04); k.crack(900, 120, 1.8, 60, lava, 0.04);
      // A ring of an old burning, with its marks between two lines.
      const cx = 330, cy = 720; k.blob(cx, cy, 130, 104, (e) => ['#0c0605', 0.5 * (1 - e * 0.5)]);
      for (let i = 0; i < 900; i++) { const a = (i / 900) * TAU; for (const q of [118, 84]) { g.globalAlpha = 0.7; g.fillStyle = i % 9 < 7 ? '#a03018' : '#ff7a34'; dot(g, cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.8, 3, 2); } }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.fillStyle = '#ff7a34'; g.globalAlpha = 0.7; for (let j = 0; j < 5; j++) dot(g, cx + Math.cos(a) * 101 + ((i * 7 + j * 5) % 9) - 4, cy + Math.sin(a) * 81 + j * 2 - 4, 2 + ((i + j) % 3), 2); }
      g.globalAlpha = 1;
      break;
    }
  }
}

// ---------------------------------------------------------------- the landmarks

/** A lamp or a fire on a landmark: how far above its foot, how wide its light, and whether a flame burns there (its size). */
export interface Lamp { up: number; r: number; flame?: number }
type Paint = (P: (c: string, x: number, y: number, w?: number, h?: number) => void, r: R, light: string) => void;
interface Mark { w: number; h: number; frame?: string; scale?: number; paint?: Paint; lamp?: Lamp }

const DARK = '#120d0d';
/** A stone seen from the front: body, lit top, shaded foot. */
const block = (P: Parameters<Paint>[0], x: number, y: number, w: number, h: number, c: string, hi: string, lo: string) => { P(DARK, x - 1, y - 1, w + 2, h + 2); P(c, x, y, w, h); P(hi, x, y, w, 2); P(lo, x, y + h - 2, w, 2); P(lo, x + w - 2, y + 2, 2, h - 2); };
const rib = (P: Parameters<Paint>[0], x: number, side: number, tall: number, wide: number) => { for (let q = 0; q <= tall; q++) { const u = q / tall, bx = x + side * Math.sin(u * 2.5) * wide, w = u > 0.85 ? 2 : u > 0.5 ? 3 : 4; P('#1b1812', bx - 1, 61 - q, w + 2, 2); P(side < 0 ? '#c9c0a0' : '#efe6c8', bx, 61 - q, w, 1); P('#8f8668', side < 0 ? bx : bx + w - 1, 61 - q, 1, 1); } };

const MARKS: Record<string, Mark> = {
  cart: { w: 93, h: 75, frame: 'town-2', scale: 0.8 }, crates: { w: 73, h: 68, frame: 'town-0', scale: 0.7 }, barrel: { w: 24, h: 30, frame: 'town-4' }, well: { w: 65, h: 65, frame: 'town-6' },
  tree: { w: 166, h: 117, frame: 'graves-4', scale: 1.15 }, hung: { w: 166, h: 117, frame: 'graves-8', scale: 1.15 }, skulls: { w: 176, h: 170, frame: 'graves-9' },
  stone0: { w: 21, h: 37, frame: 'graves-0', scale: 1.15 }, stone1: { w: 27, h: 40, frame: 'graves-1', scale: 1.15 }, stone2: { w: 27, h: 33, frame: 'graves-2', scale: 1.15 }, stone3: { w: 19, h: 38, frame: 'graves-3', scale: 1.15 },
  mound: { w: 77, h: 65, frame: 'graves-5' }, statue: { w: 63, h: 75, frame: 'graves-7', scale: 1.1 }, grass: { w: 34, h: 29, frame: 'graves-6', scale: 1.3 },
  reeds: { w: 38, h: 35, frame: 'swamp-0', scale: 1.4 }, roots: { w: 55, h: 21, frame: 'swamp-1', scale: 1.4 }, fern: { w: 45, h: 32, frame: 'swamp-2', scale: 1.4 },
  fire: { w: 44, h: 26, lamp: { up: 14, r: 120, flame: 1 }, paint: (P, r) => {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; block(P, 21 + Math.cos(a) * 16 - 4, 16 + Math.sin(a) * 6 - 3, 8, 6, r() < 0.5 ? '#6b625c' : '#7b716a', '#a89c92', '#3a3430'); }
    P(DARK, 10, 10, 26, 7); P('#5a3a22', 11, 11, 24, 3); P('#3a2416', 13, 14, 20, 2); P('#ff9a3a', 16, 12, 12, 2); P('#ffe08a', 19, 12, 5, 1);
  } },
  posts: { w: 54, h: 58, paint: (P, r) => { for (const [x, h] of [[5, 34], [22, 52], [40, 26]]) { P(DARK, x - 1, 57 - h, 9, h); P('#2e2320', x, 58 - h, 7, h - 1); P('#5a4a42', x, 58 - h, 2, h - 1); for (let i = 0; i < 6; i++) P('#4a3c36', x + 2 + r() * 4, 60 - h + r() * (h - 8), 1, 4); P('#ff7a2a', x + 1 + r() * 3, 58 - h, 2, 2); P('#ffb060', x + 3, 60 - h, 1, 1); P(DARK, x + 4, 55 - h, 2, 3); } P(DARK, 11, 36, 32, 5); P('#3a2c26', 11, 37, 32, 3); } },
  bricks: { w: 74, h: 50, paint: (P, r) => { const rows = [[3, 62], [7, 54], [7, 40], [20, 26]]; rows.forEach(([x0, w], i) => { const y = 38 - i * 11; for (let x = 0; x < w; x += 15) block(P, x0 + x + (i & 1 ? 3 : 0), y, 13, 9, r() < 0.4 ? '#a87a48' : r() < 0.6 ? '#b98a54' : '#946a3c', '#dcb27a', '#6b4a28'); }); block(P, 58, 41, 12, 7, '#a87a48', '#dcb27a', '#6b4a28'); } },
  column: { w: 40, h: 84, paint: (P, r) => { P(DARK, 7, 14, 26, 62); P('#a48f6a', 8, 14, 24, 62); P('#d3bf94', 9, 14, 5, 62); P('#7c6a4a', 26, 14, 6, 62); for (const x of [15, 20, 25]) P('#8a7753', x, 16, 1, 60); block(P, 3, 74, 34, 8, '#a48f6a', '#d3bf94', '#6b5a3c'); P(DARK, 6, 4, 28, 12); for (let x = 7; x < 33; x += 2) { const t = 5 + Math.floor(r() * 8); P('#b8a47c', x, t, 2, 16 - t); P('#e6d4aa', x, t, 2, 1); } for (let i = 0; i < 5; i++) P('#5f5036', 10 + r() * 18, 20 + r() * 46, 3, 1); } },
  bowl: { w: 30, h: 48, lamp: { up: 44, r: 130, flame: 0.8 }, paint: (P) => { P(DARK, 11, 14, 8, 30); P('#8a6420', 12, 14, 6, 29); P('#e2b85a', 13, 14, 2, 29); block(P, 5, 42, 20, 4, '#b08434', '#f2d07a', '#6b4a18'); P(DARK, 2, 5, 26, 10); P('#c2923c', 3, 6, 24, 7); P('#f6dea0', 3, 6, 24, 2); P('#7a5620', 6, 12, 18, 2); P('#ffb040', 6, 5, 18, 2); } },
  ribs: { w: 92, h: 66, paint: (P) => { for (const [x, t, w] of [[20, 40, 11], [34, 52, 14], [48, 56, 14], [62, 44, 12]]) { rib(P, x, -1, t * 0.8, w); rib(P, x, 1, t, w); } P('#1b1812', 8, 58, 74, 6); P('#b9b08e', 9, 59, 72, 3); for (let x = 12; x < 78; x += 9) P('#efe6c8', x, 57, 5, 4); } },
  skull: { w: 60, h: 46, lamp: { up: 18, r: 90 }, paint: (P) => {
    for (const s of [-1, 1]) for (let q = 0; q < 24; q++) { const x = 30 + s * (12 + q * 0.7), y = 18 - Math.sin((q / 24) * 2.4) * 14; P('#1b1812', x - 2, y - 1, 6, 6); P('#a89f80', x - 1, y, 4, 4); P('#efe6c8', x - 1, y, 3, 1); }
    for (let y = 0; y < 30; y++) { const w = y < 14 ? 13 + Math.sin((y / 14) * 1.57) * 3 : 14 - (y - 14) * 0.45; P('#1b1812', 29 - w, 14 + y, w * 2 + 2, 1); P('#d8cfae', 30 - w, 14 + y, w * 2, 1); P('#f6efd6', 30 - w, 14 + y, 4, 1); P('#94896a', 28 + w, 14 + y, 2, 1); }
    P('#1b1812', 18, 22, 8, 7); P('#1b1812', 34, 22, 8, 7); P('#fff0c0', 21, 25, 2, 2); P('#fff0c0', 37, 25, 2, 2); P('#1b1812', 28, 34, 4, 5); for (let x = 22; x < 38; x += 3) P('#1b1812', x, 41, 1, 4);
  } },
  shard: { w: 52, h: 62, lamp: { up: 26, r: 120 }, paint: (P) => { for (const [x, h, w, lean] of [[8, 26, 8, -0.2], [38, 30, 8, 0.25], [17, 44, 10, -0.08], [28, 56, 11, 0.06]]) for (let q = 0; q < h; q++) { const u = q / h, half = Math.max(0.6, u > 0.7 ? (w / 2) * (1 - (u - 0.7) / 0.3) : w / 2), cx = x + 3 + lean * q, y = 60 - q; P('#16283a', cx - half - 1, y, half * 2 + 2, 1); P('#5f9cc8', cx - half, y, half * 2, 1); P('#d8f3ff', cx - half, y, Math.max(1, half * 0.7), 1); P('#2f6a94', cx + half * 0.5, y, half * 0.5, 1); if (u > 0.86) P('#ffffff', cx - half, y, half * 2, 1); } } },
  fungus: { w: 48, h: 40, lamp: { up: 20, r: 105 }, paint: (P) => { for (const [x, h, w] of [[9, 16, 7], [38, 20, 8], [23, 30, 12]]) { P(DARK, x - 2, 38 - h, 6, h); P('#b9c08a', x - 1, 38 - h, 4, h); P('#7f8a58', x + 1, 38 - h, 2, h); for (let q = 0; q < w * 0.8; q++) { const k = Math.sqrt(1 - (1 - q / (w * 0.8)) ** 2) * w; P(DARK, x + 1 - k - 1, 36 - h - w * 0.8 + q, k * 2 + 2, 1); P(q < 2 ? '#e8ffb0' : '#8fc93c', x + 1 - k, 36 - h - w * 0.8 + q, k * 2, 1); } P('#d8ff80', x + 1 - w * 0.6, 34 - h, 2, 2); P('#f4ffd0', x + w * 0.3, 32 - h, 3, 2); P('#e8ffb0', x + 1 - w, 36 - h, w * 2, 1); } } },
  furnace: { w: 58, h: 70, lamp: { up: 18, r: 135, flame: 0.7 }, paint: (P, r) => { for (let i = 0; i < 6; i++) for (let x = 0; x < 4; x++) { const y = 18 + i * 8, k = i & 1 ? 5 : 0, w = 12; if (i < 2 && (x === 0 || x === 3)) continue; block(P, 4 + x * 12 + k - (x === 3 && k ? 4 : 0), y, w - 1, 7, r() < 0.5 ? '#4a3f3c' : '#574a46', '#7d6c66', '#2a2220'); } block(P, 20, 2, 18, 18, '#4a3f3c', '#7d6c66', '#2a2220'); P(DARK, 18, 42, 22, 24); P('#8a2410', 20, 44, 18, 22); P('#ff6a1c', 22, 50, 14, 16); P('#ffd27a', 25, 57, 8, 9); P('#ff6a1c', 26, 3, 6, 2); } },
  anvil: { w: 48, h: 38, paint: (P) => { block(P, 13, 24, 22, 12, '#5a3a22', '#8a6038', '#38220f'); P(DARK, 16, 14, 16, 11); P('#5c565c', 17, 15, 14, 9); P(DARK, 3, 5, 42, 10); P('#6f6870', 9, 6, 35, 8); P('#b8b0b8', 4, 6, 40, 2); P('#6f6870', 4, 8, 6, 3); P('#ff6a1c', 24, 5, 8, 2); P('#ffd27a', 26, 5, 4, 1); } },
  slag: { w: 72, h: 42, lamp: { up: 12, r: 115 }, paint: (P, r) => { for (let y = 0; y < 34; y++) { const w = 6 + y * 0.8 + Math.sin(y * 0.9) * 2; P(DARK, 35 - w, 6 + y, w * 2 + 2, 1); P(y < 10 ? '#4a3a36' : '#352a28', 36 - w, 6 + y, w * 2, 1); P('#6a5650', 36 - w, 6 + y, 3, 1); } for (let i = 0; i < 6; i++) { let x = 24 + r() * 26, y = 12 + r() * 8; for (let q = 0; q < 14 && y < 38; q++) { P('#8a2410', x - 1, y, 4, 2); P('#ff6a1c', x, y, 2, 2); if (q % 3) P('#ffd27a', x, y, 1, 1); x += (r() - 0.5) * 5; y += 1.7; } } } },
  candles: { w: 38, h: 34, lamp: { up: 24, r: 100, flame: 0.45 }, paint: (P) => { block(P, 3, 24, 32, 8, '#5a5068', '#8d80a4', '#342c40'); for (const [x, h] of [[7, 9], [16, 16], [26, 11]]) { P(DARK, x - 1, 23 - h, 7, h + 1); P('#e8dcc8', x, 24 - h, 5, h); P('#b8a898', x + 3, 24 - h, 2, h); P('#b89cff', x + 1, 21 - h, 3, 3); P('#ffffff', x + 2, 22 - h, 1, 1); } } },
  willow: { w: 50, h: 52, lamp: { up: 38, r: 115 }, paint: (P, r) => { for (let i = 0; i < 13; i++) { const x = 6 + i * 3, h = 18 + r() * 24, lean = (r() - 0.5) * 0.3; for (let q = 0; q < h; q++) P(q > h - 7 ? '#8a6a3a' : i % 3 ? '#3f6a4a' : '#5f8f62', x + lean * q, 50 - q, q > h - 7 ? 3 : 2, 1); } for (const [x, y] of [[16, 12], [33, 8], [26, 24]]) { P('#2f7a5a', x - 2, y - 1, 7, 5); P('#2f7a5a', x - 1, y - 2, 5, 7); P('#baffd8', x - 1, y - 1, 5, 5); P('#ffffff', x, y, 3, 3); } } },
  vent: { w: 60, h: 24, lamp: { up: 16, r: 130, flame: 1.35 }, paint: (P, r) => { for (let y = 0; y < 18; y++) for (let x = -28; x < 28; x += 2) { const e = Math.hypot(x / 28, (y - 9) / 9); if (e > 1) continue; P(e > 0.72 ? (r() < 0.5 ? '#4a2c26' : '#382020') : e > 0.55 ? '#120807' : e > 0.35 ? '#ff5a1c' : '#ffd27a', 30 + x, 4 + y, 2, 1); } for (const [x, y] of [[4, 8], [50, 10], [14, 18], [40, 18]]) block(P, x, y, 7, 5, '#4a2c26', '#8a5040', '#241210'); } },
};

/** Sixteen landmarks a land: what stands there, and how many of each. */
const STANDS: Record<LandId, [string, number][]> = {
  ashen: [['fire', 4], ['cart', 2], ['posts', 5], ['tree', 2], ['barrel', 1], ['crates', 2]],
  shinar: [['bowl', 4], ['bricks', 5], ['column', 5], ['crates', 1], ['well', 1]],
  valley: [['skull', 4], ['ribs', 5], ['tree', 4], ['hung', 3]],
  hunt: [['shard', 5], ['tree', 6], ['hung', 3], ['posts', 2]],
  plague: [['fungus', 6], ['reeds', 4], ['fern', 3], ['roots', 2], ['hung', 1]],
  cinders: [['furnace', 4], ['slag', 4], ['anvil', 4], ['column', 2], ['posts', 2]],
  graves: [['candles', 4], ['stone0', 1], ['stone1', 2], ['stone2', 1], ['stone3', 1], ['mound', 3], ['statue', 3], ['tree', 1]],
  mire: [['willow', 5], ['fern', 3], ['reeds', 3], ['grass', 2], ['hung', 3]],
  pit: [['vent', 5], ['skulls', 4], ['slag', 3], ['ribs', 2], ['posts', 2]],
};
export const MARK_COUNT = 16;

export interface Stand { key: string; w: number; h: number; lamp?: Lamp }
/** The landmarks of a land, their pictures painted if they are not yet. */
export function stands(sc: Phaser.Scene, b: Biome, rand: R): Stand[] {
  const out: Stand[] = [];
  for (const [name, n] of STANDS[b.id]) for (let i = 0; i < n; i++) out.push({ key: markTexture(sc, b, name), ...size(name), lamp: MARKS[name].lamp });
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const size = (name: string) => { const m = MARKS[name], s = m.scale ?? 1; return { w: Math.ceil(m.w * s) + 8, h: Math.ceil(m.h * s) + 8 }; };

const layer = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; return { c, g }; };

/** A landmark in a land: its shadow on the ground, itself, and the land's light along its upper edges (snow, in the wood). */
export function markTexture(sc: Phaser.Scene, b: Biome, name: string) {
  const key = `hz-mark-${b.id}-${name}`;
  if (sc.textures.exists(key)) return key;
  const m = MARKS[name], { w, h } = size(name), s = m.scale ?? 1, art = layer(w, h), lit = layer(w, h), light = `#${b.light.toString(16).padStart(6, '0')}`;
  if (m.frame) { const f = sc.textures.getFrame(PROPS, m.frame); if (f) art.g.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 4, 5, Math.round(m.w * s), Math.round(m.h * s)); }
  else { let q = 7 + name.length * 131; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; art.g.translate(4, 5); m.paint!((c, x, y, pw = 1, ph = 1) => { art.g.fillStyle = c; art.g.fillRect(Math.round(x), Math.round(y), Math.round(pw), Math.round(ph)); }, r, light); art.g.setTransform(1, 0, 0, 1, 0, 0); }
  const snow = b.id === 'hunt' && !m.lamp;
  lit.g.drawImage(art.c, 0, 0); lit.g.globalCompositeOperation = 'source-in'; lit.g.fillStyle = snow ? '#eaf6ff' : light; lit.g.fillRect(0, 0, w, h);
  lit.g.globalCompositeOperation = 'destination-out'; lit.g.drawImage(art.c, 0, snow ? 3 : 1);
  const t = sc.textures.createCanvas(key, w, h)!, g = t.getContext();
  g.fillStyle = 'rgba(0,0,0,0.42)'; g.beginPath(); g.ellipse(w / 2, h - 5, Math.min(w * 0.42, 44), 4.5, 0, 0, TAU); g.fill();
  g.drawImage(art.c, 0, 0); g.globalAlpha = snow ? 0.92 : 0.5; g.drawImage(lit.c, 0, 0); g.globalAlpha = 1;
  t.refresh();
  return key;
}

/** A land in small, for the road's card: its ground under its own light, and what stands on it. */
export function landPicture(sc: Phaser.Scene, b: Biome) {
  const S = 34, { c, g } = layer(S, S), [name] = STANDS[b.id].find(([n]) => MARKS[n].lamp) ?? STANDS[b.id][0], f = sc.textures.getFrame(markTexture(sc, b, name)), light = `#${b.light.toString(16).padStart(6, '0')}`;
  let q = 77; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  g.fillStyle = b.ground[0]; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) { g.fillStyle = b.ground[r() < 0.5 ? 1 : 2]; g.fillRect(Math.floor(r() * S), Math.floor(r() * S), 1 + Math.floor(r() * 3), 1); }
  const lamp = g.createRadialGradient(17, 22, 1, 17, 22, 19); lamp.addColorStop(0, light); lamp.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.55; g.fillStyle = lamp; g.fillRect(0, 0, S, S); g.globalAlpha = 1;
  if (f) { const k = Math.min(1, 28 / f.cutWidth, 30 / f.cutHeight), w = Math.round(f.cutWidth * k), t = Math.round(f.cutHeight * k); g.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, Math.round((S - w) / 2), S - 2 - t, w, t); }
  return c;
}
