// The backdrops of Chapters XI to XIII, which stand on Chapter X's coast tiles and props (envGrecia.ts). Each is known at a
// glance by its sky, its light and what stands on its horizon:
//   XI, the gods of the nations: a red sky under altar smoke, the high places burning on their hills, groves and pillars,
//     and in Hinnom the furnace god himself; the light is the altars'.
//   XII, the time of trouble: rain out of grey violet, one pale break low in the sky, the holy mountain against it and the
//     king's tents and spears ranked below, a line of sea on either hand (Daniel 11:45).
//   XIII, the stones of fire: dusk over Tyrus, the sun going down beside the walled city in the midst of the sea, its
//     windows lit, its ships at anchor.
// Halls and tents are dry: only Chapter X's are flooded. Far things are pale and near ones dark, and the strip the figures
// stand against (h * 0.82 to 0.9) is kept a plain, middle tone, so they read.

import { rgba, mix, poly, type Ctx } from './draw';
import { RNG, hash2 } from '../core/math';
import { blob, tier, wrapNoise, fillRidge } from './env4';

type Nation = 11 | 12 | 13;
/** The chapter a coast room belongs to. Only the chapters' own seeds count: hidden rooms and the Wilderness's Red Sea stay X's. */
export function nationOf(seed: number): 10 | Nation {
  const n = Math.floor(seed / 100);
  return n >= 11 && n <= 13 && seed % 100 <= 5 ? (n as Nation) : 10;
}

interface Tone {
  sky: readonly (readonly [number, string])[]; hall: readonly (readonly [number, string])[]; cloud: readonly [string, string, string];
  /** The light along the horizon, the land or water under it, then the strip behind the figures from its far edge to its foot. */
  glow: string; land: string; plain: readonly [string, string];
  far: string; mid: string; near: string; close: string; rim: string; ambient: string; fog: string;
}
const TONE: Record<Nation, Tone> = {
  11: {
    sky: [[0, '#170a12'], [0.2, '#32141a'], [0.42, '#6a2a20'], [0.65, '#a84c28'], [1, '#d88040']], hall: [[0, '#12080a'], [1, '#321614']],
    cloud: ['#12080e', '#2a1218', '#7a3020'], glow: '#d8682e', land: '#5a2a26', plain: ['#7c3f32', '#a06046'],
    far: '#4a2022', mid: '#42242a', near: '#2e191d', close: '#150a0e', rim: '#ff9a50', ambient: '#1c0e12', fog: '#b87850',
  },
  12: {
    sky: [[0, '#20202e'], [0.2, '#3a3a4e'], [0.42, '#62627a'], [0.65, '#a0a0aa'], [1, '#ccc8bc']], hall: [[0, '#0c0c14'], [1, '#22222e']],
    cloud: ['#1a1a26', '#343446', '#86869a'], glow: '#d8d4c4', land: '#666a7e', plain: ['#565a6e', '#74788e'],
    far: '#50526a', mid: '#36374a', near: '#26273a', close: '#13141e', rim: '#e4e0d4', ambient: '#14151f', fog: '#aeb0be',
  },
  13: {
    sky: [[0, '#1c1838'], [0.18, '#3a2a56'], [0.34, '#74426a'], [0.5, '#c06a5c'], [0.68, '#eca264'], [1, '#f6c88a']], hall: [[0, '#140e1a'], [1, '#38222c']],
    cloud: ['#2c2048', '#5c3a5e', '#d8805e'], glow: '#f4a860', land: '#a8645c', plain: ['#90566a', '#a86c66'],
    far: '#4e304e', mid: '#38243e', near: '#281a30', close: '#150e1c', rim: '#ffc880', ambient: '#191426', fog: '#d49a80',
  },
};
/** The darkness and the haze of a coast room take its chapter's colours. */
export const nationAir = (n: Nation): { readonly ambient: string; readonly fog: string } => TONE[n];

const LAMP = '#ffd08a', FIRE = '#ff8a3a', FIRE_HI = '#ffe0a0';

function box(ctx: Ctx, c: string, x: number, y: number, w: number, h: number) {
  // Whole pixels: these stand beside pixel sprites.
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}
function line(ctx: Ctx, c: string, lw: number, pts: number[]) {
  ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}
function add(ctx: Ctx, c: string, x: number, y: number, rx: number, ry: number, a: number) {
  ctx.globalCompositeOperation = 'lighter'; blob(ctx, c, x, y, rx, ry, a); ctx.globalCompositeOperation = 'source-over';
}
/** A wash from nothing at y0 to its full strength at y1. */
function wash(ctx: Ctx, c: string, w: number, y0: number, y1: number, a: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, rgba(c, 0)); g.addColorStop(1, rgba(c, a));
  ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0));
}
function plain(ctx: Ctx, T: Tone, w: number, h: number, y: number) {
  const g = ctx.createLinearGradient(0, y, 0, h * 0.91); g.addColorStop(0, T.plain[0]); g.addColorStop(1, T.plain[1]);
  ctx.fillStyle = g; ctx.fillRect(0, y, w, h - y);
}
/** Leaves in two-pixel rows with a ragged edge, a few lit on top. */
function leaves(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, col: string, lit: string | null, rng: RNG) {
  for (let y = -ry; y < ry; y += 2) { const hw = rx * Math.sqrt(1 - (y / ry) ** 2) + rng.range(-2.5, 1.5); if (hw > 1) box(ctx, col, cx - hw, cy + y, hw * 2, 2); }
  if (lit) for (let i = 0; i < rx * 0.7; i++) { const a = rng.range(-0.9, 0.9); box(ctx, lit, cx + rx * a * 0.85, cy - ry * Math.sqrt(1 - a * a) * rng.range(0.35, 0.9), rng.range(2, 4), 1); }
}
/** A flame in stepped pixels with its light on the air. */
function flame(ctx: Ctx, x: number, y: number, s: number, glow = 1) {
  add(ctx, FIRE, x, y - s * 0.4, s * 3.4, s * 2.6, 0.5 * glow);
  box(ctx, '#d8501e', x - s * 0.5, y - s * 0.6, s, s * 0.6); box(ctx, FIRE, x - s * 0.34, y - s, s * 0.68, s * 0.9);
  box(ctx, FIRE_HI, x - s * 0.16, y - s * 0.6, s * 0.34, s * 0.5); box(ctx, FIRE, x + s * 0.02, y - s * 1.35, s * 0.2, s * 0.4);
}

// ---------------------------------------------------------------- skies

const skyG: Record<string, CanvasGradient> = {}, skyH: Record<string, number> = {};
const SKY_KEY: Record<Nation, readonly [string, string]> = { 11: ['11', '11in'], 12: ['12', '12in'], 13: ['13', '13in'] };

/** Rain slanting in the wind, on the coast of X and over the tents of XII. */
export function seaRain(ctx: Ctx, w: number, h: number, t: number) {
  if (tier() === 0) return;
  const k = h / 720, n = tier() === 2 ? 70 : 40;
  ctx.strokeStyle = 'rgba(190,210,220,0.18)';
  ctx.lineWidth = Math.max(1, k);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = (hash2(i, 97) * w + t * 260 * k) % (w + 40 * k) - 20 * k;
    const y = (hash2(i, 98) * h + t * 900 * k) % h;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 10 * k, y + 26 * k);
  }
  ctx.stroke();
}

export function nationSky(ctx: Ctx, n: Nation, w: number, h: number, interior: boolean, t: number) {
  const T = TONE[n], key = SKY_KEY[n][interior ? 1 : 0], k = h / 720;
  let g = skyG[key];
  if (!g || skyH[key] !== h) {
    g = ctx.createLinearGradient(0, 0, 0, h);
    for (const [o, c] of interior ? T.hall : T.sky) g.addColorStop(o, c);
    skyG[key] = g; skyH[key] = h;
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (interior) return;
  // the first stars over Tyrus
  if (n === 13) for (let i = 0; i < 26; i++) { ctx.fillStyle = i % 3 ? 'rgba(232,220,255,0.5)' : 'rgba(255,246,220,0.85)'; ctx.fillRect(Math.floor(hash2(i, 61) * w), Math.floor(hash2(i, 62) * hash2(i, 63) * h * 0.4), 1, 1); }
  // smoke over the altars, rain cloud over the tents, long thin bars of cloud lit from under at dusk
  const flat = n === 13, m = flat ? 5 : 6;
  for (let i = 0; i < m; i++) {
    const span = w + 700 * k, x = ((t * (flat ? 2 + i : 5 + i * 2) * k + hash2(i, 91 + n) * span) % span) - 350 * k, y = h * (flat ? 0.1 + i * 0.07 : 0.04 + i * 0.065);
    blob(ctx, i < 3 ? T.cloud[0] : T.cloud[1], x, y, (230 + i * 30) * k, (flat ? 9 + i * 2 : 44 + i * 5) * k, 0.55);
    blob(ctx, T.cloud[2], x + 50 * k, y + (flat ? 7 : 30) * k, (170 + i * 14) * k, (flat ? 5 : 15) * k, flat ? 0.5 : 0.26);
  }
  if (n !== 12) return;
  // far lightning, with no bolt to be seen: the host's own noise is enough
  const ph = t % 9.5;
  if (ph < 0.3) { ctx.fillStyle = rgba('#e8ecff', (ph < 0.08 ? 0.16 : ph < 0.16 ? 0.05 : 0.12) * (1 - ph / 0.3)); ctx.fillRect(0, 0, w, h); }
  seaRain(ctx, w, h, t);
}

// ---------------------------------------------------------------- XI · the high places

/** A high place: a stepped altar with four horns, its fire burning and its smoke going up. */
function highPlace(ctx: Ctx, x: number, base: number, s: number, col: string, rim: string, rng: RNG) {
  for (let i = 0; i < 16; i++) blob(ctx, i % 3 ? '#2a1218' : '#54261f', x + i * i * s * 0.022 + rng.range(-2, 2), base - s * (0.98 + i * 0.17), s * (0.2 + i * 0.075), s * (0.24 + i * 0.05), 0.62 - i * 0.026);
  for (let i = 0; i < 4; i++) { const hw = s * (0.62 - i * 0.12), y = base - s * 0.17 * (i + 1); box(ctx, col, x - hw, y, hw * 2, s * 0.17 + 1); box(ctx, rgba(rim, 0.22 + i * 0.12), x - hw, y, hw * 2, 1); }
  const top = base - s * 0.68;
  box(ctx, col, x - s * 0.17, top - s * 0.16, s * 0.34, s * 0.16);
  box(ctx, col, x - s * 0.17, top - s * 0.23, s * 0.07, s * 0.08); box(ctx, col, x + s * 0.1, top - s * 0.23, s * 0.07, s * 0.08);
  // the stair up its face
  for (let y = base - 1; y > top; y -= 2) box(ctx, rgba(rim, 0.3), x - s * 0.06, y, s * 0.12, 1);
  flame(ctx, x, top - s * 0.15, s * 0.22);
}
/** The furnace god of Hinnom: a bull's head on a seated body, its arms held out, a fire where its heart should be. */
function molech(ctx: Ctx, x: number, base: number, s: number, col: string, rim: string) {
  add(ctx, FIRE, x, base - s * 0.4, s * 0.9, s * 0.7, 0.4);
  box(ctx, col, x - s * 0.42, base - s * 0.14, s * 0.84, s * 0.14); box(ctx, col, x - s * 0.34, base - s * 0.24, s * 0.68, s * 0.12);
  poly(ctx, [x - s * 0.28, base - s * 0.2, x - s * 0.22, base - s * 0.66, x + s * 0.22, base - s * 0.66, x + s * 0.28, base - s * 0.2], col);
  box(ctx, col, x - s * 0.29, base - s * 0.68, s * 0.58, s * 0.08);
  poly(ctx, [x - s * 0.12, base - s * 0.66, x - s * 0.14, base - s * 0.86, x + s * 0.14, base - s * 0.86, x + s * 0.12, base - s * 0.66], col);
  box(ctx, col, x - s * 0.09, base - s * 0.76, s * 0.18, s * 0.13); box(ctx, rgba(rim, 0.45), x - s * 0.05, base - s * 0.69, 2, 1); box(ctx, rgba(rim, 0.45), x + s * 0.035, base - s * 0.69, 2, 1);
  for (const d of [-1, 1]) {
    box(ctx, col, x + (d > 0 ? s * 0.12 : -s * 0.2), base - s * 0.8, s * 0.08, s * 0.045);
    poly(ctx, [x + d * s * 0.1, base - s * 0.86, x + d * s * 0.3, base - s * 0.93, x + d * s * 0.32, base - s * 1.1, x + d * s * 0.24, base - s * 0.98, x + d * s * 0.1, base - s * 0.79], col);
    box(ctx, FIRE_HI, x + d * s * 0.07 - 1, base - s * 0.81, 2, 1);
    // the arms, bent at the elbow, open hands before the fire
    poly(ctx, [x + d * s * 0.22, base - s * 0.64, x + d * s * 0.36, base - s * 0.6, x + d * s * 0.38, base - s * 0.34, x + d * s * 0.16, base - s * 0.3, x + d * s * 0.16, base - s * 0.36, x + d * s * 0.29, base - s * 0.4, x + d * s * 0.27, base - s * 0.54], col);
    line(ctx, rgba(rim, 0.6), 1, [x + d * s * 0.29, base - s * 0.68, x + d * s * 0.37, base - s * 0.59, x + d * s * 0.385, base - s * 0.35]);
  }
  box(ctx, '#d8501e', x - s * 0.13, base - s * 0.54, s * 0.26, s * 0.26); box(ctx, FIRE_HI, x - s * 0.09, base - s * 0.42, s * 0.18, s * 0.14);
  for (let i = -1; i <= 1; i++) box(ctx, col, x + i * s * 0.07 - 1, base - s * 0.54, 2, s * 0.26);
}
/** A pillar set up in a grove, or a carved pole with its cross-bars. */
function idolPost(ctx: Ctx, x: number, base: number, s: number, col: string, rim: string, pole: boolean) {
  if (!pole) { const w = s * 0.2; box(ctx, col, x - w, base - s * 0.86, w * 2, s * 0.86); box(ctx, col, x - w * 0.6, base - s * 0.94, w * 1.2, s * 0.1); box(ctx, rgba(rim, 0.35), x - w, base - s * 0.86, 1, s * 0.86); return; }
  box(ctx, col, x - s * 0.045, base - s, s * 0.09, s);
  for (const [y, hw] of [[0.95, 0.16], [0.8, 0.22], [0.62, 0.14]]) box(ctx, col, x - s * hw, base - s * y, s * hw * 2, s * 0.045);
  box(ctx, col, x - s * 0.09, base - s * 1.1, s * 0.18, s * 0.12); box(ctx, rgba(rim, 0.4), x - s * 0.045, base - s, 1, s);
  for (const d of [-1, 1]) box(ctx, col, x + d * s * 0.2 - 1, base - s * 0.8, 2, s * 0.24);
}
/** A terebinth of the groves: a forked trunk under a wide dark crown. */
function grove(ctx: Ctx, x: number, base: number, s: number, col: string, lit: string | null, rng: RNG) {
  poly(ctx, [x - s * 0.09, base, x - s * 0.05, base - s * 0.45, x - s * 0.24, base - s * 0.66, x - s * 0.18, base - s * 0.7, x, base - s * 0.54, x + s * 0.2, base - s * 0.72, x + s * 0.25, base - s * 0.67, x + s * 0.06, base - s * 0.44, x + s * 0.09, base], col);
  for (const [dx, dy, r] of [[0, 0.8, 0.34], [-0.28, 0.7, 0.24], [0.3, 0.72, 0.25], [-0.1, 0.92, 0.22], [0.16, 0.9, 0.2]]) leaves(ctx, x + dx * s, base - dy * s, r * s * rng.range(0.9, 1.1), r * s * 0.5, col, lit, rng);
}

function gods(b: Builder) {
  const { mk, scatter, seed, slot, res } = b, T = TONE[11], hinnom = slot === 3, heights = slot === 4;
  mk(0.02, 0.02, (ctx, w, h) => {
    const hz = h * 0.8, fr = new RNG(seed + 1), n = wrapNoise(w, 130, seed + 2, 3), n2 = wrapNoise(w, 240, seed + 3, 3);
    wash(ctx, T.glow, w, hz - 190, hz - 8, 0.9);
    fillRidge(ctx, w, h, (x) => hz - 34 - n2(x) * 44, mix(T.far, T.glow, 0.5));
    // the hills with a high place on each: [across, how high, how large]
    const tops: [number, number, number][] = hinnom ? [[0.1, 46, 22], [0.62, 54, 26], [0.86, 40, 20]] : heights ? [[0.3, 58, 46], [0.09, 30, 20], [0.55, 40, 24], [0.8, 34, 22]] : [[0.27, 46, 34], [0.08, 26, 18], [0.5, 36, 24], [0.72, 30, 20], [0.9, 38, 24]];
    const hy = (x: number) => { let y = hz + 4 - n(x) * 12; for (const [at, up, s] of tops) for (const o of [-w, 0, w]) y -= up * Math.exp(-(((x - at * w - o) / (s * 2.3)) ** 2)); return y; };
    fillRidge(ctx, w, h, hy, T.far);
    for (const [at, , s] of tops) {
      const x = at * w, y = hy(x) + 4;
      highPlace(ctx, x, y, s, mix(T.far, '#000000', 0.18), T.rim, new RNG(seed + Math.floor(at * 100)));
      // they go up to it by torchlight
      for (let i = 1; i < 12; i++) { const px = x + Math.sin(i * 1.25) * s * (0.5 + i * 0.09); box(ctx, i % 3 ? FIRE : FIRE_HI, px, hy(px) + 3 + i * 2.2, 1, 2); }
    }
    if (hinnom) molech(ctx, w * 0.33, hz + 10, 104, mix(T.far, '#000000', 0.3), T.rim);
    for (let i = 0; i < 26; i++) box(ctx, rgba(FIRE, 0.7), fr.range(0, w), hz + fr.range(12, 24), 2, 1);
  });
  mk(0.05, 0.035, (ctx, w, h) => {
    const base = h * 0.835, fr = new RNG(seed + 4), n = wrapNoise(w, 170, seed + 5, 3), hy = (x: number) => base - n(x) * 12, col = mix(T.plain[0], T.far, 0.55);
    scatter(w, fr, 90, 190, 30, (x, r) => { if (r.chance(0.4)) flame(ctx, x, hy(x) + 2, r.range(4, 6), 0.7); else for (let i = 0; i < 3; i++) idolPost(ctx, x + i * 10, hy(x) + 4, r.range(12, 20), col, T.rim, false); });
    scatter(w, fr, 70, 150, 40, (x, r) => grove(ctx, x, hy(x) + 3, r.range(26, 38), col, null, r));
    ctx.save(); ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w; x += 6) ctx.lineTo(x, hy(x)); ctx.lineTo(w, h); ctx.clip(); plain(ctx, T, w, h, base - 14); ctx.restore();
    for (let i = 0; i < 46; i++) box(ctx, rgba(T.far, 0.22), fr.range(0, w), base + fr.range(4, h * 0.075), fr.range(8, 30), 1);
  });
  mk(0.11, 0.06, (ctx, w, h) => {
    const base = h * 0.895, fr = new RNG(seed + 12), dense = slot === 1;
    scatter(w, fr, dense ? 90 : 150, dense ? 170 : 290, 70, (x, r) => grove(ctx, x, base + 2, r.range(80, 116), T.mid, rgba(T.rim, 0.2), r));
    scatter(w, fr, 120, 230, 30, (x, r) => idolPost(ctx, x, base + 2, r.range(44, 72), T.mid, T.rim, r.chance(0.6)));
    if (!dense) scatter(w, fr, 330, 480, 60, (x, r) => { const s = r.range(28, 36); highPlace(ctx, x, base + 2, s, T.mid, T.rim, r); });
    box(ctx, T.mid, 0, base, w, h - base);
  }, res);
  mk(0.22, 0.1, (ctx, w, h) => {
    const base = h * 0.915, fr = new RNG(seed + 17);
    scatter(w, fr, 170, 320, 40, (x, r) => { const pole = r.chance(0.5); idolPost(ctx, x, base + 2, r.range(60, pole ? 120 : 80), T.near, T.rim, pole); });
    box(ctx, T.near, 0, base, w, h - base);
  });
  // An old oak of the grove close to the eye, its boughs hanging into the view.
  mk(0.4, 0.15, (ctx, w, h) => {
    const base = h * 0.96, fr = new RNG(seed + 22);
    scatter(w, fr, 380, 560, 120, (x, r) => {
      const tw = r.range(8, 12);
      poly(ctx, [x - tw * 1.6, base, x - tw * 0.8, base - 60, x - tw * 0.7, 0, x + tw * 0.7, 0, x + tw * 0.9, base - 70, x + tw * 1.8, base], T.close);
      for (let i = 0; i < 6; i++) { const d = i & 1 ? 1 : -1, bx = x + d * r.range(34, 92), by = h * (0.2 + i * 0.066); poly(ctx, [x, by + 34, x, by + 26, bx, by - 2, bx, by + 3], T.close); leaves(ctx, bx, by, r.range(24, 38), r.range(9, 14), T.close, null, r); leaves(ctx, bx - d * 20, by - 9, r.range(16, 26), 9, T.close, null, r); }
    });
    box(ctx, T.close, 0, base, w, h - base);
  });
}

// ---------------------------------------------------------------- XII · the tents of the king

/** The glorious holy mountain, one face to the light and one from it. */
function holyMount(ctx: Ctx, x: number, base: number, s: number, lit: string, dark: string, rng: RNG) {
  const L = [-1.5, 0, -1.18, 0.16, -0.95, 0.24, -0.72, 0.48, -0.5, 0.58, -0.34, 0.82, -0.16, 0.9, 0, 1.08], R = [0.12, 0.96, 0.3, 0.86, 0.46, 0.6, 0.72, 0.5, 0.98, 0.26, 1.3, 0.14, 1.7, 0], pts: number[] = [];
  for (const q of [L, R]) for (let i = 0; i < q.length; i += 2) pts.push(x + q[i] * s, base - q[i + 1] * s);
  poly(ctx, pts, dark);
  // the lit face runs down from the summit in broken spurs
  poly(ctx, [x, base - s * 1.08, x - s * 0.16, base - s * 0.9, x - s * 0.34, base - s * 0.82, x - s * 0.5, base - s * 0.58, x - s * 0.72, base - s * 0.48, x - s * 0.95, base - s * 0.24, x - s * 1.18, base - s * 0.16, x - s * 1.5, base,
    x - s * 0.7, base, x - s * 0.56, base - s * 0.2, x - s * 0.38, base - s * 0.16, x - s * 0.3, base - s * 0.44, x - s * 0.12, base - s * 0.36, x - s * 0.1, base - s * 0.7, x + s * 0.04, base - s * 0.62], lit);
  for (let i = 0; i < 20; i++) { const f = rng.range(0.1, 0.9), y = base - s * f, wd = (1 - f) * s; box(ctx, rgba(dark, 0.5), x - wd * rng.range(0.3, 1), y, rng.range(3, 10), 1); box(ctx, rgba(lit, 0.28), x + wd * rng.range(0.15, 0.9), y, rng.range(3, 9), 1); }
}
/** Spears in their ranks, a standard here and there. */
function ranks(ctx: Ctx, x0: number, x1: number, base: number, k: number, col: string, rng: RNG) {
  for (let x = x0; x < x1; x += rng.range(3, 6) * k) {
    const up = rng.range(12, 21) * k; box(ctx, col, x, base - up, 1, up);
    box(ctx, col, x - 1.5 * k, base - 9 * k, 3 * k, 9 * k);
    if (rng.chance(0.07)) { box(ctx, col, x, base - up - 9 * k, 1, 10 * k); box(ctx, col, x + 1, base - up - 9 * k, 8 * k, 5 * k); }
  }
}
/** A pavilion of the palace: a peaked roof over a scalloped edge, walls in broad stripes, a pennant. */
function pavilion(ctx: Ctx, x: number, base: number, s: number, col: string, stripe: string, rim: string, lamp: boolean) {
  const eave = base - s * 0.46, hw = s * 0.62;
  poly(ctx, [x - hw * 1.08, eave, x - hw * 0.4, eave - s * 0.24, x, base - s, x + hw * 0.4, eave - s * 0.24, x + hw * 1.08, eave], col);
  box(ctx, col, x - hw, eave, hw * 2, s * 0.47);
  const n = 8, st = (hw * 2) / n;
  for (let i = 0; i < n; i += 2) box(ctx, stripe, x - hw + i * st, eave + 2, st, s * 0.44);
  for (let i = 0; i <= n; i++) box(ctx, col, x - hw * 1.06 + i * st * 1.05, eave, st * 0.7, s * 0.07);
  line(ctx, rim, 1, [x - hw * 1.08, eave, x - hw * 0.4, eave - s * 0.24, x, base - s]);
  box(ctx, col, x, base - s * 1.24, 1, s * 0.26); poly(ctx, [x + 1, base - s * 1.24, x + s * 0.2, base - s * 1.18, x + 1, base - s * 1.12], col);
  line(ctx, col, 1, [x - hw * 1.08, eave, x - hw * 1.5, base]); line(ctx, col, 1, [x + hw * 1.08, eave, x + hw * 1.5, base]);
  if (lamp) { poly(ctx, [x - s * 0.1, base, x, base - s * 0.34, x + s * 0.1, base], '#c89058'); add(ctx, '#e0a060', x, base - s * 0.14, s * 0.4, s * 0.3, 0.3); }
  else poly(ctx, [x - s * 0.1, base, x, base - s * 0.34, x + s * 0.1, base], mix(col, '#000000', 0.35));
}
/** A bare tree of the sleepers' field. */
function bare(ctx: Ctx, x: number, y: number, len: number, a: number, lw: number, d: number, col: string, rng: RNG) {
  const x1 = x + Math.sin(a) * len, y1 = y - Math.cos(a) * len;
  line(ctx, col, lw, [x, y, x1, y1]);
  if (d > 0) for (const s of [-1, 1]) bare(ctx, x1, y1, len * 0.7, a + s * rng.range(0.3, 0.7), Math.max(1, lw * 0.62), d - 1, col, rng);
}

function trouble(b: Builder) {
  const { mk, scatter, seed, slot, res } = b, T = TONE[12], river = slot === 0, sleepers = slot === 3, mount = slot === 4;
  mk(0.02, 0.02, (ctx, w, h) => {
    const hz = h * 0.8, fr = new RNG(seed + 1), n = wrapNoise(w, 200, seed + 2, 3), s = mount ? 104 : 76, x = w * (mount ? 0.3 : 0.27);
    wash(ctx, T.glow, w, hz - 170, hz - 30, 0.5);
    // the break: the one clear bar of sky, behind the mountain
    wash(ctx, '#f6eed8', w, hz - 74, hz - 10, 0.95);
    add(ctx, '#fff4dc', x - s * 0.5, hz - s * 0.95, s * 1.7, s * 0.7, mount ? 0.6 : 0.34);
    fillRidge(ctx, w, h, (q) => hz - 6 - n(q) * 26, mix(T.far, T.glow, 0.55));
    holyMount(ctx, x, hz + 2, s, mix(T.far, T.glow, 0.42), T.far, new RNG(seed + 3));
    // the seas on either hand
    box(ctx, T.land, 0, hz, w, h - hz); box(ctx, rgba('#e8e6da', 0.55), 0, hz, w, 1);
    for (let i = 0; i < 130; i++) box(ctx, rgba('#eceade', 0.42), fr.range(0, w), hz + fr.next() * fr.next() * 28, fr.range(4, 26), 1);
    if (mount) for (const [dx, a] of [[-0.62, 0.2], [-0.14, 0.3], [0.36, 0.18]]) {
      const bx = x + dx * s, g = ctx.createLinearGradient(0, hz - s * 2.2, 0, hz - s * 0.2); g.addColorStop(0, rgba('#fff4dc', a)); g.addColorStop(1, rgba('#fff4dc', 0));
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx - 6, 0); ctx.lineTo(bx + 6, 0); ctx.lineTo(bx - 26 + dx * 40, hz - s * 0.2); ctx.lineTo(bx - 58 + dx * 40, hz - s * 0.2); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    }
  });
  mk(0.05, 0.035, (ctx, w, h) => {
    const base = h * 0.835, fr = new RNG(seed + 4), col = mix(T.plain[0], T.far, 0.7);
    if (!sleepers) { scatter(w, fr, 34, river ? 150 : 74, 50, (x, r) => pavilion(ctx, x, base + 3, r.range(20, 34), col, mix(col, T.plain[1], 0.3), rgba(T.rim, 0.4), r.chance(0.3))); scatter(w, fr, 90, 180, 90, (x, r) => ranks(ctx, x, x + r.range(40, 80), base + 3, 1, col, r)); }
    else scatter(w, fr, 26, 60, 20, (x, r) => { const s = r.range(8, 15); box(ctx, col, x, base - s + 3, s * 0.6, s); box(ctx, col, x + 1, base - s + 1, s * 0.6 - 2, 3); });
    plain(ctx, T, w, h, base);
    for (let i = 0; i < (river ? 110 : 50); i++) box(ctx, river ? rgba('#eceade', 0.3) : rgba(T.far, 0.2), fr.range(0, w), base + fr.range(3, h * 0.075), fr.range(8, 34), 1);
  });
  mk(0.11, 0.06, (ctx, w, h) => {
    const base = h * 0.895, fr = new RNG(seed + 12), stripe = mix(T.mid, T.plain[0], 0.22), rim = rgba(T.rim, 0.32);
    if (river) scatter(w, fr, 14, 40, 20, (x, r) => { for (let i = 0; i < 5; i++) { const up = r.range(18, 44), dx = i * 3 + r.range(-2, 2); line(ctx, T.mid, 1, [x + dx, base + 1, x + dx + up * 0.12, base - up]); if (i & 1) box(ctx, T.mid, x + dx + up * 0.1, base - up, 2, 7); } });
    else if (sleepers) {
      scatter(w, fr, 60, 130, 40, (x, r) => { const s = r.range(18, 34); if (r.chance(0.4)) for (let i = 0; i < 6; i++) box(ctx, T.mid, x - s + i * 3, base - i * 2, s * 2 - i * 6, 3); else { box(ctx, T.mid, x, base - s, s * 0.62, s + 2); box(ctx, T.mid, x + 2, base - s - 3, s * 0.62 - 4, 4); box(ctx, rim, x, base - s, 1, s); } });
      scatter(w, fr, 240, 380, 60, (x, r) => bare(ctx, x, base + 2, r.range(24, 32), r.range(-0.1, 0.1), 5, 4, T.mid, r));
    } else {
      scatter(w, fr, mount ? 260 : 170, mount ? 420 : 280, 90, (x, r) => pavilion(ctx, x, base + 2, r.range(66, 92), T.mid, stripe, rim, r.chance(0.5)));
      scatter(w, fr, mount ? 90 : 170, mount ? 170 : 300, 90, (x, r) => ranks(ctx, x, x + r.range(40, 80), base + 2, 2, T.mid, r));
    }
    if (river) scatter(w, fr, 300, 460, 90, (x, r) => pavilion(ctx, x, base + 2, r.range(54, 70), T.mid, stripe, rim, true));
    box(ctx, T.mid, 0, base, w, h - base);
  }, res);
  mk(0.22, 0.1, (ctx, w, h) => {
    const base = h * 0.915, fr = new RNG(seed + 17);
    // spears leaning in their racks, a standard over them
    scatter(w, fr, 190, 340, 40, (x, r) => {
      if (r.chance(0.35)) { box(ctx, T.near, x, base - 110, 2, 112); box(ctx, T.near, x - 12, base - 108, 26, 2); poly(ctx, [x - 11, base - 107, x + 13, base - 107, x + 13, base - 70, x + 1, base - 62, x - 11, base - 70], T.near); return; }
      for (let i = 0; i < 6; i++) line(ctx, T.near, 1.5, [x - 14 + i * 6, base + 2, x - 6 + i * 3, base - r.range(48, 62)]);
      box(ctx, T.near, x - 16, base - 26, 36, 2);
    });
    box(ctx, T.near, 0, base, w, h - base);
  });
  // The pole and ropes of a tent close by.
  mk(0.4, 0.15, (ctx, w, h) => {
    const base = h * 0.96, fr = new RNG(seed + 22);
    scatter(w, fr, 400, 580, 130, (x) => {
      box(ctx, T.close, x - 4, 0, 8, base); for (let y = 24; y < h; y += 96) box(ctx, T.close, x - 6, y, 12, 5);
      line(ctx, T.close, 2, [x, h * 0.42, x + 120, base]); line(ctx, T.close, 2, [x, h * 0.42, x - 120, base]);
    });
    box(ctx, T.close, 0, base, w, h - base);
  });
}

// ---------------------------------------------------------------- XIII · Tyrus, in the midst of the sea

/** The walled city on its rock: houses in tiers behind the wall, the temple over them with its two bright pillars. */
function tyrus(ctx: Ctx, x: number, base: number, s: number, col: string, lit: string, rng: RNG) {
  const pale = mix(col, lit, 0.16), wall = s * 0.24;
  poly(ctx, [x - s * 1.12, base, x - s * 1.02, base - s * 0.08, x + s * 0.98, base - s * 0.08, x + s * 1.12, base], mix(col, '#000000', 0.3));
  add(ctx, '#ffb060', x, base - s * 0.45, s * 1.3, s * 0.6, 0.28);
  for (let row = 3; row >= 1; row--) {
    const hw = s * (1 - row * 0.2), y0 = base - wall * 0.8 - row * s * 0.12, c = mix(col, lit, 0.05 + row * 0.05);
    for (let q = x - hw; q < x + hw;) {
      const bw = rng.range(0.07, 0.13) * s, up = rng.range(0.08, 0.2) * s; box(ctx, c, q, y0 - up, bw, up + s * 0.3); box(ctx, rgba(lit, 0.5), q + bw - 1, y0 - up, 1, up);
      if (rng.chance(0.75)) box(ctx, LAMP, q + bw * rng.range(0.2, 0.6), y0 - up * rng.range(0.3, 0.8), Math.max(1, s * 0.016), Math.max(2, s * 0.024)); q += bw;
    }
  }
  // the temple on the height
  const ty = base - s * 0.62;
  box(ctx, col, x - s * 0.2, ty - s * 0.05, s * 0.4, s * 0.2); for (let i = 0; i < 6; i++) box(ctx, col, x - s * 0.17 + i * s * 0.062, ty - s * 0.2, s * 0.026, s * 0.16);
  box(ctx, LAMP, x - s * 0.03, ty - s * 0.17, s * 0.06, s * 0.13);
  box(ctx, col, x - s * 0.2, ty - s * 0.24, s * 0.4, s * 0.05); poly(ctx, [x - s * 0.21, ty - s * 0.24, x, ty - s * 0.34, x + s * 0.21, ty - s * 0.24], col); line(ctx, rgba(lit, 0.7), 1, [x, ty - s * 0.34, x + s * 0.21, ty - s * 0.24]);
  for (const [d, c] of [[-1, '#ffd070'], [1, '#7ae0b0']] as const) { box(ctx, col, x + d * s * 0.28 - s * 0.018, ty - s * 0.4, s * 0.036, s * 0.5); box(ctx, c, x + d * s * 0.28 - s * 0.024, ty - s * 0.44, s * 0.048, s * 0.05); add(ctx, c, x + d * s * 0.28, ty - s * 0.42, s * 0.13, s * 0.13, 0.5); }
  // the wall and its towers
  box(ctx, col, x - s, base - wall, s * 2, wall); box(ctx, rgba(lit, 0.35), x - s, base - wall, s * 2, 1);
  for (let q = x - s; q < x + s; q += 4) box(ctx, col, q, base - wall - 2, 2, 2);
  for (let i = 0; i <= 5; i++) { const tx = x - s + i * s * 0.4; box(ctx, pale, tx - s * 0.05, base - wall * 1.45, s * 0.1, wall * 1.45); box(ctx, pale, tx - s * 0.065, base - wall * 1.55, s * 0.13, wall * 0.14); box(ctx, LAMP, tx, base - wall * 1.1, Math.max(1, s * 0.016), Math.max(2, s * 0.03)); }
}
/** A ship of Tarshish: high at stem and stern, a striped sail set or the yard lowered. */
function ship(ctx: Ctx, x: number, wl: number, s: number, col: string, sail: string | null, stripe: string, lamp = true) {
  poly(ctx, [x - s * 1.02, wl - s * 0.46, x - s * 0.82, wl - s * 0.2, x + s * 0.76, wl - s * 0.2, x + s * 1.0, wl - s * 0.52, x + s * 1.06, wl - s * 0.48, x + s * 0.84, wl, x - s * 0.74, wl], col);
  box(ctx, col, x - 1, wl - s * 1.5, Math.max(1, s * 0.05), s * 1.35);
  if (sail) { const y = wl - s * 1.36, hw = s * 0.52, sh = s * 0.8; poly(ctx, [x - hw, y, x + hw, y, x + hw * 1.12, y + sh * 0.6, x + hw * 0.9, y + sh, x - hw * 0.94, y + sh, x - hw * 0.86, y + sh * 0.5], sail); for (let i = 0; i < 3; i++) box(ctx, stripe, x - hw * 0.72 + i * hw * 0.56, y + 1, hw * 0.22, sh - 2); box(ctx, col, x - hw * 1.08, y - 1, hw * 2.16, Math.max(1, s * 0.04)); }
  else { box(ctx, col, x - s * 0.55, wl - s * 0.98, s * 1.1, Math.max(2, s * 0.09)); line(ctx, col, 1, [x, wl - s * 1.48, x - s * 0.92, wl - s * 0.34]); line(ctx, col, 1, [x, wl - s * 1.48, x + s * 0.94, wl - s * 0.42]); }
  if (lamp) { box(ctx, LAMP, x + s * 0.97, wl - s * 0.62, 2, 2); add(ctx, '#ffb060', x + s * 0.98, wl - s * 0.6, s * 0.3, s * 0.24, 0.5); }
}
/** Dusk on the sea: the glow, the sun half down and its road on the water, ships, and the city. Also what the prince's seat looks out on. */
function dusk(ctx: Ctx, T: Tone, w: number, h: number, seed: number, cityX: number, city: number) {
  const hz = Math.round(h * 0.8), fr = new RNG(seed + 1), n = wrapNoise(w, 220, seed + 2, 3), sun = Math.round(cityX + city * 1.1 + 58);
  wash(ctx, T.glow, w, hz - 150, hz, 0.7);
  add(ctx, '#ff9450', sun, hz - 8, 190, 90, 0.42);
  // the sun, cut by the horizon
  for (let y = 0; y < 22; y++) { const hw = Math.sqrt(22 * 22 - y * y); box(ctx, y < 4 ? '#ffe2a0' : '#fff0c4', sun - hw, hz - y - 1, hw * 2, 1); }
  // Lebanon, far down the coast
  fillRidge(ctx, w, h, (x) => hz - Math.max(0, n(x) * 44 - 12) * Math.min(1, Math.max(0, x - sun - 60) / 60) * Math.min(1, (w - x) / 60), mix(T.land, T.glow, 0.45));
  const g = ctx.createLinearGradient(0, hz, 0, h * 0.9); g.addColorStop(0, '#d88a62'); g.addColorStop(0.35, T.land); g.addColorStop(1, T.plain[0]);
  ctx.fillStyle = g; ctx.fillRect(0, hz, w, h - hz);
  for (let i = 0; i < 120; i++) box(ctx, rgba(i & 1 ? '#ffd8a0' : '#6a3a58', 0.35), fr.range(0, w), hz + 2 + fr.next() * fr.next() * 60, fr.range(4, 20), 1);
  for (let y = 1; y < 64; y += 2) { const hw = 20 - y * 0.12 + fr.range(-6, 8); box(ctx, rgba('#fff0c4', 0.85 - y * 0.009), sun - hw * fr.range(0.4, 1), hz + y, hw * fr.range(0.8, 1.8), 1); }
  for (const [at, s] of [[0.53, 11], [0.66, 15], [0.81, 10], [0.94, 13]]) ship(ctx, at * w, hz + s * 0.5, s, T.far, mix(T.far, T.glow, 0.42), '#8a3450', false);
  tyrus(ctx, cityX, hz + 5, city, T.far, T.rim, new RNG(seed + 9));
  // the lit city lies broken on the water
  for (let i = 0; i < 40; i++) box(ctx, rgba(i % 3 ? T.far : LAMP, 0.5), cityX + fr.range(-1, 1) * city, hz + 6 + fr.next() * city * 0.32, fr.range(3, 12), 1);
}
/** A house of the merchants on the quay: flat roofs, an arch below, lamps in the windows, a sail for an awning. */
function store(ctx: Ctx, x: number, base: number, s: number, col: string, rim: string, rng: RNG) {
  const w = s * rng.range(0.8, 1.2), up = s * rng.range(0.7, 1), dark = mix(col, '#000000', 0.3);
  box(ctx, col, x, base - up, w, up); box(ctx, col, x - 2, base - up - 3, w + 4, 3); box(ctx, rgba(rim, 0.35), x - 2, base - up - 3, w + 4, 1);
  if (rng.chance(0.6)) { box(ctx, col, x + w * 0.5, base - up - s * 0.26, w * 0.42, s * 0.26); box(ctx, LAMP, x + w * 0.66, base - up - s * 0.16, 3, 5); }
  const n = Math.max(2, Math.floor(w / 18));
  for (let i = 0; i < n; i++) { const q = x + 7 + i * (w - 10) / n; box(ctx, rng.chance(0.55) ? LAMP : dark, q, base - up * 0.76, 4, 6); }
  const ax = x + w * 0.3; box(ctx, '#b06a3c', ax, base - s * 0.28, s * 0.24, s * 0.28); box(ctx, '#e8a860', ax + 2, base - s * 0.2, s * 0.24 - 4, s * 0.2); add(ctx, '#ffb060', ax + s * 0.12, base - s * 0.12, s * 0.42, s * 0.3, 0.32);
  if (rng.chance(0.6)) for (let i = 0; i < 6; i++) box(ctx, i & 1 ? mix(col, '#c84a4a', 0.35) : mix(col, '#e8c8a0', 0.4), ax - 5 + i * 5, base - s * 0.36, 5, 5);
}
function jars(ctx: Ctx, x: number, base: number, s: number, col: string, rim: string) {
  for (const [dx, dy] of [[0, 0], [0.7, 0], [1.4, 0], [0.35, 0.9], [1.05, 0.9]]) { const jx = x + dx * s, jy = base - dy * s; box(ctx, col, jx - s * 0.28, jy - s * 0.72, s * 0.56, s * 0.5); box(ctx, col, jx - s * 0.18, jy - s * 0.24, s * 0.36, s * 0.24); box(ctx, col, jx - s * 0.12, jy - s, s * 0.24, s * 0.3); box(ctx, rgba(rim, 0.3), jx - s * 0.28, jy - s * 0.72, 1, s * 0.4); }
}

function tyre(b: Builder) {
  const { mk, scatter, seed, slot, res } = b, T = TONE[13], strand = slot === 0, walls = slot === 4, holds = slot === 3;
  mk(0.02, 0.02, (ctx, w, h) => dusk(ctx, T, w, h, seed, w * (walls ? 0.24 : strand ? 0.2 : 0.17), walls ? 124 : strand ? 84 : 98));
  mk(0.05, 0.035, (ctx, w, h) => {
    const base = h * 0.84, fr = new RNG(seed + 4), col = mix(T.plain[0], T.far, 0.72);
    scatter(w, fr, holds ? 90 : 150, holds ? 170 : 290, 60, (x, r) => ship(ctx, x, base + 4, r.range(24, 38), col, r.chance(0.35) ? mix(col, T.glow, 0.3) : null, '#7a3a54'));
    plain(ctx, T, w, h, base);
    for (let i = 0; i < 130; i++) box(ctx, rgba(i % 3 ? '#ffc890' : T.far, 0.28), fr.range(0, w), base + 1 + fr.next() * h * 0.075, fr.range(5, 24), 1);
  });
  mk(0.11, 0.06, (ctx, w, h) => {
    const base = h * 0.895, fr = new RNG(seed + 12);
    if (walls) {
      // the great wall itself, the low sun full on its stones, its towers and its walk lit
      const top = base - 58, stone = mix(T.mid, T.plain[1], 0.62), joint = rgba(T.mid, 0.3);
      box(ctx, stone, 0, top, w, 60); for (let q = 0; q < w; q += 16) box(ctx, stone, q, top - 7, 9, 7);
      for (let y = top + 8; y < base; y += 9) { box(ctx, joint, 0, y, w, 1); for (let q = (y - top) % 2 ? 0 : 14; q < w; q += 28) box(ctx, joint, q, y, 1, 9); }
      box(ctx, T.rim, 0, top, w, 1);
      const tower = mix(T.mid, T.plain[1], 0.34);
      scatter(w, fr, 210, 300, 60, (x) => { box(ctx, tower, x - 24, top - 34, 48, 94); box(ctx, tower, x - 28, top - 40, 56, 8); for (let q = -28; q < 28; q += 8) box(ctx, tower, x + q, top - 45, 5, 6); box(ctx, rgba(T.rim, 0.5), x + 23, top - 32, 1, 90); box(ctx, LAMP, x - 2, top - 20, 4, 8); add(ctx, '#ffb060', x, top - 16, 30, 24, 0.4); });
    } else {
      scatter(w, fr, strand ? 260 : 130, strand ? 420 : 250, 90, (x, r) => store(ctx, x, base + 2, r.range(56, 78), T.mid, T.rim, r));
      scatter(w, fr, 150, 290, 40, (x, r) => jars(ctx, x, base + 1, r.range(12, 16), T.mid, T.rim));
      // the crane that lades the ships
      scatter(w, fr, 420, 600, 70, (x) => { box(ctx, T.mid, x, base - 84, 4, 86); line(ctx, T.mid, 3, [x - 18, base - 62, x + 46, base - 96]); line(ctx, T.mid, 1, [x + 44, base - 95, x + 44, base - 50]); box(ctx, T.mid, x + 37, base - 50, 14, 12); });
    }
    box(ctx, T.mid, 0, base, w, h - base);
  }, res);
  mk(0.22, 0.1, (ctx, w, h) => {
    const base = h * 0.915, fr = new RNG(seed + 17);
    scatter(w, fr, 200, 340, 40, (x, r) => {
      if (r.chance(0.45)) { box(ctx, T.near, x, base - 70, 3, 72); box(ctx, T.near, x, base - 70, 14, 2); box(ctx, T.near, x + 10, base - 68, 6, 9); box(ctx, LAMP, x + 12, base - 66, 2, 5); add(ctx, '#ffb060', x + 13, base - 63, 26, 22, 0.55); return; }
      for (let i = 0; i < 2; i++) { box(ctx, T.near, x + i * 40, base - 26, 8, 28); box(ctx, T.near, x + i * 40 - 1, base - 28, 10, 4); }
      ctx.strokeStyle = T.near; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 6, base - 20); ctx.quadraticCurveTo(x + 24, base - 2, x + 42, base - 20); ctx.stroke();
    });
    box(ctx, T.near, 0, base, w, h - base);
  });
  // A mast at the quay's edge, its shrouds and furled sail.
  mk(0.4, 0.15, (ctx, w, h) => {
    const base = h * 0.96, fr = new RNG(seed + 22);
    scatter(w, fr, 420, 600, 130, (x) => {
      box(ctx, T.close, x - 5, 0, 9, base);
      for (const d of [-1, 1]) line(ctx, T.close, 1.5, [x, h * 0.24, x + d * 96, base]);
      for (let i = -5; i <= 5; i++) box(ctx, T.close, x + i * 12 - 6, h * 0.36 + (i & 1), 13, 9);
    });
    box(ctx, T.close, 0, base, w, h - base);
  });
}

// ---------------------------------------------------------------- halls and the king's own tent

/** Courses of stone on a wall, two shades of one colour. */
function courses(ctx: Ctx, w: number, h: number, col: string, joint: string) {
  box(ctx, col, 0, 0, w, h);
  for (let y = 0; y < h; y += 14) { box(ctx, joint, 0, y, w, 1); for (let x = (y / 14) & 1 ? 0 : 16; x < w; x += 32) box(ctx, joint, x, y, 1, 14); }
}
/** Pillars from the roof to the floor, banded, one edge to the light. */
function pillars(b: Builder, ctx: Ctx, w: number, base: number, lo: number, hi: number, cw: number, col: string, rim: string, fr: RNG) {
  b.scatter(w, fr, lo, hi, 40, (x) => {
    box(ctx, col, x - cw / 2, 0, cw, base); box(ctx, rim, x + cw / 2 - 2, 0, 1, base);
    for (const f of [0.2, 0.66]) box(ctx, col, x - cw * 0.75, base * f, cw * 1.5, 7); box(ctx, col, x - cw * 0.8, base - 10, cw * 1.6, 10); box(ctx, col, x - cw * 0.65, base - 16, cw * 1.3, 6);
  });
}
/** Dagon as the house keeps him: a bearded king under a fish's head, scaled from the waist. */
function dagon(ctx: Ctx, x: number, base: number, s: number, col: string, rim: string) {
  box(ctx, col, x - s * 0.34, base - s * 0.1, s * 0.68, s * 0.1);
  poly(ctx, [x - s * 0.24, base - s * 0.1, x - s * 0.16, base - s * 0.44, x - s * 0.2, base - s * 0.7, x + s * 0.2, base - s * 0.7, x + s * 0.16, base - s * 0.44, x + s * 0.24, base - s * 0.1], col);
  poly(ctx, [x - s * 0.09, base - s * 0.68, x - s * 0.1, base - s * 0.86, x, base - s * 1.1, x + s * 0.1, base - s * 0.86, x + s * 0.09, base - s * 0.68], col);
  for (let r = 0; r < 6; r++) for (let i = -3; i <= 3; i++) box(ctx, rgba(rim, 0.34), x + i * s * 0.06 + (r & 1 ? s * 0.03 : 0) - 1, base - s * (0.14 + r * 0.05), 2, 1);
  for (const d of [-1, 1]) { poly(ctx, [x + d * s * 0.18, base - s * 0.68, x + d * s * 0.3, base - s * 0.56, x + d * s * 0.26, base - s * 0.36, x + d * s * 0.2, base - s * 0.36, x + d * s * 0.22, base - s * 0.52, x + d * s * 0.14, base - s * 0.58], col); box(ctx, FIRE_HI, x + d * s * 0.04 - 1, base - s * 0.83, 2, 1); }
  line(ctx, rgba(rim, 0.55), 1, [x + s * 0.02, base - s * 1.08, x + s * 0.1, base - s * 0.86, x + s * 0.09, base - s * 0.7, x + s * 0.2, base - s * 0.69, x + s * 0.3, base - s * 0.56]);
}
/** Baal with his arm drawn back and the storm's spear in it. */
function baal(ctx: Ctx, x: number, base: number, s: number, col: string, rim: string) {
  box(ctx, col, x - s * 0.32, base - s * 0.1, s * 0.64, s * 0.1);
  poly(ctx, [x - s * 0.26, base - s * 0.1, x - s * 0.08, base - s * 0.46, x + s * 0.08, base - s * 0.46, x + s * 0.22, base - s * 0.1, x + s * 0.1, base - s * 0.1, x, base - s * 0.34, x - s * 0.14, base - s * 0.1], col);
  poly(ctx, [x - s * 0.13, base - s * 0.42, x - s * 0.18, base - s * 0.74, x + s * 0.18, base - s * 0.74, x + s * 0.12, base - s * 0.42], col);
  poly(ctx, [x - s * 0.07, base - s * 0.72, x - s * 0.08, base - s * 0.86, x - s * 0.03, base - s * 1.12, x + s * 0.03, base - s * 1.12, x + s * 0.08, base - s * 0.86, x + s * 0.07, base - s * 0.72], col);
  line(ctx, col, s * 0.07, [x - s * 0.15, base - s * 0.7, x - s * 0.32, base - s * 0.62, x - s * 0.3, base - s * 0.9]); line(ctx, col, s * 0.07, [x + s * 0.15, base - s * 0.7, x + s * 0.34, base - s * 0.58]);
  line(ctx, col, 3, [x - s * 0.5, base - s * 0.98, x + s * 0.1, base - s * 0.86]); line(ctx, rgba(rim, 0.55), 1, [x + s * 0.07, base - s * 0.86, x + s * 0.18, base - s * 0.73, x + s * 0.34, base - s * 0.6]);
  for (const d of [-1, 1]) box(ctx, FIRE_HI, x + d * s * 0.035 - 1, base - s * 0.82, 2, 1);
}

/** The house of Dagon and the seat of the gods: red stone, the idols against their own firelight. */
function idolHall(b: Builder) {
  const { mk, scatter, seed, slot } = b, T = TONE[11], col = '#2c1416';
  mk(0.04, 0.03, (ctx, w, h) => {
    const base = Math.round(h * 0.875);
    courses(ctx, w, h, '#4a241e', 'rgba(20,6,6,0.25)');
    wash(ctx, '#12060a', w, h * 0.75, 0, 0.75);
    const idols: [number, (c: Ctx, x: number, y: number, s: number, a: string, r: string) => void][] = slot === 5 ? [[0.12, dagon], [0.3, molech], [0.48, baal], [0.7, dagon], [0.88, molech]] : [[0.28, dagon], [0.78, dagon]];
    for (const [at, draw] of idols) {
      // the niche behind each, lit by the bowls at its feet
      const x = at * w, s = slot === 5 ? 118 : 150;
      box(ctx, '#7a3a26', x - s * 0.42, base - s * 1.24, s * 0.84, s * 1.24); box(ctx, '#7a3a26', x - s * 0.34, base - s * 1.3, s * 0.68, s * 0.08);
      add(ctx, FIRE, x, base - s * 0.2, s * 0.8, s * 0.9, 0.5);
      draw(ctx, x, base, s, col, T.rim);
      for (const d of [-1, 1]) { box(ctx, col, x + d * s * 0.52 - 2, base - 26, 4, 26); box(ctx, col, x + d * s * 0.52 - 8, base - 30, 16, 5); flame(ctx, x + d * s * 0.52, base - 29, 9); }
    }
    const g = ctx.createLinearGradient(0, base, 0, h * 0.92); g.addColorStop(0, '#6a3224'); g.addColorStop(1, '#84482e'); ctx.fillStyle = g; ctx.fillRect(0, base, w, h - base); box(ctx, '#a8603a', 0, base, w, 1);
    wash(ctx, T.glow, w, h * 0.72, h * 0.92, 0.3);
  });
  mk(0.1, 0.06, (ctx, w, h) => {
    pillars(b, ctx, w, h * 0.9, 220, 330, 22, col, rgba(T.rim, 0.4), new RNG(seed + 6)); box(ctx, col, 0, h * 0.9, w, h * 0.1);
  });
  mk(0.18, 0.08, (ctx, w, h) => {
    const base = h * 0.915, fr = new RNG(seed + 12);
    scatter(w, fr, 200, 340, 40, (x, r) => { if (r.chance(0.5)) { box(ctx, '#1e0e12', x - 24, base - 22, 48, 5); box(ctx, '#1e0e12', x - 18, base - 18, 6, 20); box(ctx, '#1e0e12', x + 12, base - 18, 6, 20); box(ctx, '#1e0e12', x - 8, base - 30, 14, 9); } else jars(ctx, x, base, 13, '#1e0e12', T.rim); });
    box(ctx, '#1e0e12', 0, base, w, h - base);
  });
  mk(0.42, 0.16, (ctx, w, h) => pillars(b, ctx, w, h, 460, 640, 28, T.close, rgba(T.rim, 0.12), new RNG(seed + 22)));
}

/** The vault of the sealed book: cold arches of jars, and one shaft of day on the book. */
function vault(b: Builder) {
  const { mk, scatter, seed } = b, T = TONE[12], col = '#1e1f2c';
  mk(0.04, 0.03, (ctx, w, h) => {
    const base = Math.round(h * 0.875), fr = new RNG(seed + 2);
    courses(ctx, w, h, '#3e4154', 'rgba(8,8,16,0.26)');
    wash(ctx, '#0a0a12', w, h * 0.72, 0, 0.8);
    // niches of sealed jars, a scroll laid across here and there
    for (let row = 0; row < 2; row++) for (let x = 24 + (row & 1) * 26; x < w; x += 52) {
      const y = base - 96 - row * 48; box(ctx, '#1c1d2a', x - 14, y, 30, 34); box(ctx, '#1c1d2a', x - 11, y - 4, 24, 4); box(ctx, '#565a70', x - 14, y + 34, 30, 2);
      if (fr.chance(0.35)) { box(ctx, '#8a8474', x - 10, y + 27, 20, 5); box(ctx, '#9a4a40', x - 1, y + 27, 3, 5); } else for (const d of [-6, 5]) { box(ctx, '#5c5d70', x + d - 4, y + 16, 9, 17); box(ctx, '#74768a', x + d - 2, y + 11, 5, 5); }
    }
    for (const at of [0.3, 0.8]) {
      const x = at * w; box(ctx, '#383a4e', x - 40, base - 128, 80, 128); box(ctx, '#383a4e', x - 32, base - 136, 64, 8);
      // the book, wound and sealed, on its stand
      box(ctx, col, x - 26, base - 34, 52, 34); box(ctx, col, x - 34, base - 8, 68, 8); box(ctx, '#e0d4b4', x - 24, base - 48, 48, 13); box(ctx, '#fff4d8', x - 24, base - 48, 48, 3); box(ctx, '#8a7a5c', x - 28, base - 51, 5, 19); box(ctx, '#8a7a5c', x + 23, base - 51, 5, 19);
      box(ctx, '#a03a34', x - 3, base - 49, 6, 16);
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(224,226,240,0.13)'; ctx.beginPath(); ctx.moveTo(x + 40, 0); ctx.lineTo(x + 74, 0); ctx.lineTo(x + 34, base); ctx.lineTo(x - 40, base); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      add(ctx, '#dfe0f0', x, base - 46, 90, 56, 0.28);
    }
    const g = ctx.createLinearGradient(0, base, 0, h * 0.92); g.addColorStop(0, '#4a4c60'); g.addColorStop(1, '#606278'); ctx.fillStyle = g; ctx.fillRect(0, base, w, h - base); box(ctx, '#7c7e94', 0, base, w, 1);
    wash(ctx, '#8a8ca4', w, h * 0.72, h * 0.92, 0.16);
  });
  mk(0.1, 0.06, (ctx, w, h) => {
    const base = h * 0.9; pillars(b, ctx, w, base, 230, 340, 30, col, rgba(T.rim, 0.24), new RNG(seed + 6)); box(ctx, col, 0, base, w, h - base);
  });
  mk(0.18, 0.08, (ctx, w, h) => {
    const base = h * 0.915, fr = new RNG(seed + 12);
    scatter(w, fr, 200, 340, 40, (x, r) => { if (r.chance(0.5)) { box(ctx, '#161722', x - 22, base - 24, 46, 26); box(ctx, '#2a2b3a', x - 22, base - 18, 46, 1); box(ctx, '#8a7a5c', x - 2, base - 20, 5, 6); } else jars(ctx, x, base, 14, '#161722', T.rim); });
    box(ctx, '#161722', 0, base, w, h - base);
  });
  mk(0.42, 0.16, (ctx, w, h) => pillars(b, ctx, w, h, 460, 640, 30, T.close, rgba(T.rim, 0.1), new RNG(seed + 22)));
}

/** The tabernacle of his palace between the seas (Daniel 11:45): striped hangings, and the grey sea where they are drawn back. */
function kingsTent(b: Builder) {
  const { mk, scatter, seed } = b, T = TONE[12], col = '#241a2c';
  mk(0.04, 0.03, (ctx, w, h) => {
    const base = Math.round(h * 0.875), hz = h * 0.8, fr = new RNG(seed + 2);
    const g = ctx.createLinearGradient(0, h * 0.4, 0, hz); g.addColorStop(0, '#50506a'); g.addColorStop(1, '#d4d0c4'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, hz);
    holyMount(ctx, w * 0.3, hz + 1, 60, mix(T.far, T.glow, 0.45), T.far, new RNG(seed + 3));
    box(ctx, T.land, 0, hz, w, h - hz); box(ctx, '#e8e6da', 0, hz, w, 2); for (let i = 0; i < 90; i++) box(ctx, rgba('#eceade', 0.34), fr.range(0, w), hz + fr.range(3, 40), fr.range(4, 22), 1);
    // the hangings between the openings, striped, their edges bound in gold
    for (const [x0, x1] of [[-60, 190], [424, 690], [900, 964]]) {
      box(ctx, '#43304c', x0, 0, x1 - x0, base); for (let x = x0; x < x1; x += 28) { box(ctx, '#583a54', x, 0, 13, base); box(ctx, 'rgba(12,6,18,0.3)', x + 24, 0, 3, base); }
      for (const [e, d] of [[x0, -1], [x1, 1]]) { poly(ctx, [e, 0, e + d * 96, 0, e + d * 88, h * 0.62, e + d * 50, h * 0.7, e + d * 10, h * 0.76, e, h * 0.76], '#4c3452'); line(ctx, '#a8864c', 2, [e + d * 96, 0, e + d * 88, h * 0.62, e + d * 50, h * 0.7, e + d * 10, h * 0.76]); box(ctx, '#c8a05a', e - 5, h * 0.755, 10, 5); }
    }
    wash(ctx, '#0c0812', w, h * 0.66, 0, 0.7);
    const f = ctx.createLinearGradient(0, base, 0, h * 0.92); f.addColorStop(0, '#5a4860'); f.addColorStop(1, '#6e5c72'); ctx.fillStyle = f; ctx.fillRect(0, base, w, h - base); box(ctx, '#a8864c', 0, base, w, 1);
    wash(ctx, '#a89cb0', w, h * 0.74, h * 0.92, 0.2);
  });
  mk(0.1, 0.06, (ctx, w, h) => {
    const base = h * 0.9, fr = new RNG(seed + 6);
    scatter(w, fr, 240, 350, 40, (x) => { box(ctx, col, x - 6, 0, 12, base); box(ctx, rgba(T.rim, 0.3), x + 4, 0, 1, base); for (let y = 30; y < base; y += 92) box(ctx, '#a8864c', x - 7, y, 14, 3); box(ctx, col, x - 12, base - 8, 24, 8); });
    // the scalloped edge of the roof, hung with tassels
    for (let x = 0; x < w; x += 32) { box(ctx, col, x, 0, 32, h * 0.56); box(ctx, col, x + 3, h * 0.56, 26, 6); box(ctx, col, x + 8, h * 0.56 + 6, 16, 5); box(ctx, '#a8864c', x + 15, h * 0.56 + 11, 2, 8); }
    box(ctx, col, 0, base, w, h - base);
  });
  mk(0.18, 0.08, (ctx, w, h) => {
    const base = h * 0.915, fr = new RNG(seed + 12);
    scatter(w, fr, 200, 340, 40, (x, r) => { if (r.chance(0.5)) { box(ctx, '#1a1220', x, base - 62, 3, 64); box(ctx, '#1a1220', x - 8, base - 64, 19, 4); flame(ctx, x + 1, base - 64, 7, 0.8); } else { for (let i = 0; i < 5; i++) line(ctx, '#1a1220', 2, [x - 12 + i * 7, base + 2, x - 5 + i * 3, base - 58]); box(ctx, '#1a1220', x - 15, base - 24, 34, 3); } });
    box(ctx, '#1a1220', 0, base, w, h - base);
  });
  mk(0.42, 0.16, (ctx, w, h) => {
    scatter(w, new RNG(seed + 22), 460, 640, 60, (x) => { box(ctx, T.close, x - 7, 0, 14, h); poly(ctx, [x - 60, 0, x + 60, 0, x + 12, h * 0.6, x - 12, h * 0.6], T.close); });
  });
}

/** The house of merchandise (Ezekiel 27): dry floors stacked with the goods of the nations, lamps on long cords. */
function merchandise(b: Builder) {
  const { mk, scatter, seed } = b, T = TONE[13], col = '#281a26', GOODS = ['#6a3048', '#7a4a30', '#3e4a66', '#7a6238', '#5a3a62'];
  mk(0.04, 0.03, (ctx, w, h) => {
    const base = Math.round(h * 0.875), fr = new RNG(seed + 2);
    courses(ctx, w, h, '#523840', 'rgba(20,8,16,0.22)');
    wash(ctx, '#140c18', w, h * 0.72, 0, 0.75);
    for (let x = 0; x < w; x += 128) {
      // two boards of goods over head height, corded bales and jars; a barred window to the dusk between. The wall below is bare
      for (let r = 0; r < 2; r++) {
        const y = base - 122 + r * 38;
        for (let q = x + 10; q < x + 80;) { const gw = fr.range(15, 28), gh = fr.range(12, 24), c = mix(fr.pick(GOODS), '#4a3238', 0.35); if (fr.chance(0.7)) { box(ctx, c, q + 1, y + 30 - gh, gw - 2, gh); box(ctx, c, q, y + 32 - gh, gw, gh - 4); box(ctx, mix(c, LAMP, 0.3), q + 1, y + 30 - gh, gw - 2, 1); box(ctx, mix(c, '#000000', 0.35), q + gw * 0.35, y + 30 - gh, 1, gh); box(ctx, mix(c, '#000000', 0.35), q + gw * 0.7, y + 30 - gh, 1, gh); } else { box(ctx, '#7a5040', q + 3, y + 14, 11, 16); box(ctx, '#7a5040', q + 6, y + 9, 5, 6); box(ctx, '#a87454', q + 13, y + 15, 1, 12); } q += gw + 3; }
        box(ctx, '#7a5a44', x + 6, y + 30, 88, 2); box(ctx, col, x + 6, y + 32, 88, 2); for (const e of [12, 84]) box(ctx, col, x + e, y + 32, 3, 9);
      }
      box(ctx, '#e09a60', x + 101, base - 150, 18, 30); for (let i = 0; i < 3; i++) box(ctx, col, x + 105 + i * 5, base - 150, 1, 30); add(ctx, '#ffb060', x + 110, base - 132, 40, 44, 0.3);
    }
    const g = ctx.createLinearGradient(0, base, 0, h * 0.92); g.addColorStop(0, '#6e4a46'); g.addColorStop(1, '#8a6250'); ctx.fillStyle = g; ctx.fillRect(0, base, w, h - base); box(ctx, '#b07e58', 0, base, w, 1);
    wash(ctx, '#ffb470', w, h * 0.72, h * 0.92, 0.18);
  });
  mk(0.1, 0.06, (ctx, w, h) => {
    const base = h * 0.9, fr = new RNG(seed + 6); pillars(b, ctx, w, base, 240, 350, 18, col, rgba(T.rim, 0.4), fr);
    scatter(w, fr, 170, 260, 40, (x) => { box(ctx, col, x, 0, 1, h * 0.7); box(ctx, col, x - 4, h * 0.7, 9, 3); box(ctx, LAMP, x - 2, h * 0.7 + 3, 5, 6); add(ctx, '#ffb060', x, h * 0.7 + 6, 54, 46, 0.5); });
    box(ctx, col, 0, base, w, h - base);
  });
  mk(0.18, 0.08, (ctx, w, h) => {
    const base = h * 0.915, fr = new RNG(seed + 12);
    scatter(w, fr, 160, 290, 40, (x, r) => { if (r.chance(0.55)) jars(ctx, x, base, r.range(14, 18), '#1c121e', T.rim); else { box(ctx, '#1c121e', x - 18, base - 22, 34, 24); box(ctx, '#1c121e', x - 8, base - 40, 26, 19); box(ctx, rgba(T.rim, 0.2), x - 18, base - 22, 34, 1); } });
    box(ctx, '#1c121e', 0, base, w, h - base);
  });
  mk(0.42, 0.16, (ctx, w, h) => pillars(b, ctx, w, h, 460, 640, 24, T.close, rgba(T.rim, 0.14), new RNG(seed + 22)));
}

/** The seat in the midst of the seas: a colonnade open to the dusk, and along its wall the nine stones of Ezekiel 28:13, burning. */
function seaSeat(b: Builder) {
  const { mk, scatter, seed } = b, T = TONE[13], col = '#2c1c34';
  const STONES = ['#e0503a', '#f0a840', '#d8e0f0', '#5ad0b0', '#4a8a70', '#d85a40', '#4a70e0', '#50c070', '#d04878'];
  mk(0.04, 0.03, (ctx, w, h) => {
    const base = Math.round(h * 0.875), hz = h * 0.8, g = ctx.createLinearGradient(0, h * 0.3, 0, hz);
    for (const [o, c] of T.sky) g.addColorStop(o, c); ctx.fillStyle = g; ctx.fillRect(0, 0, w, hz + 1);
    dusk(ctx, T, w, h, seed, w * 0.2, 84);
    // the low wall, a stone set and burning every few paces
    box(ctx, '#5c3c52', 0, base - 16, w, h - base + 16); box(ctx, '#c08060', 0, base - 17, w, 2); box(ctx, '#74506a', 0, base - 3, w, 3);
    for (let x = 28, i = 0; x < w; x += 56.8, i++) { const c = STONES[i % 9]; add(ctx, c, x, base - 8, 24, 18, 0.55); box(ctx, col, x - 5, base - 13, 10, 10); box(ctx, c, x - 3, base - 11, 6, 6); box(ctx, '#fff8e8', x - 2, base - 10, 2, 2); }
    const f = ctx.createLinearGradient(0, base, 0, h * 0.92); f.addColorStop(0, '#7a5264'); f.addColorStop(1, '#94686a'); ctx.fillStyle = f; ctx.fillRect(0, base, w, h - base);
  });
  mk(0.1, 0.06, (ctx, w, h) => {
    const base = h * 0.9, fr = new RNG(seed + 6);
    pillars(b, ctx, w, base, 230, 330, 20, col, rgba(T.rim, 0.5), fr);
    // purple curtains looped to the beam
    box(ctx, col, 0, 0, w, h * 0.5); for (let x = 0; x < w; x += 128) { ctx.fillStyle = '#4c2450'; ctx.beginPath(); ctx.moveTo(x, h * 0.5); ctx.quadraticCurveTo(x + 64, h * 0.68, x + 128, h * 0.5); ctx.fill(); ctx.strokeStyle = '#c89050'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, h * 0.5); ctx.quadraticCurveTo(x + 64, h * 0.68, x + 128, h * 0.5); ctx.stroke(); }
    box(ctx, col, 0, base, w, h - base);
  });
  mk(0.18, 0.08, (ctx, w, h) => {
    const base = h * 0.915, fr = new RNG(seed + 12);
    scatter(w, fr, 220, 360, 40, (x, r) => { if (r.chance(0.5)) jars(ctx, x, base, 14, '#1e1424', T.rim); else { box(ctx, '#1e1424', x, base - 60, 3, 62); box(ctx, '#1e1424', x - 7, base - 62, 17, 4); flame(ctx, x + 1, base - 62, 7, 0.8); } });
    box(ctx, '#1e1424', 0, base, w, h - base);
  });
  mk(0.42, 0.16, (ctx, w, h) => pillars(b, ctx, w, h, 460, 640, 26, T.close, rgba(T.rim, 0.14), new RNG(seed + 22)));
}

interface Builder {
  mk: (fx: number, fy: number, draw: (ctx: Ctx, w: number, h: number) => void, r?: number) => void;
  scatter: (w: number, rng: RNG, lo: number, hi: number, reach: number, f: (x: number, r: RNG) => void) => void;
  seed: number; slot: number; res: number;
}

/** Room place in its chapter: 0 camp, 1 trail, 2 the hall, 3 the side field, 4 ridge, 5 the boss's seat. */
export function nationParallax(b: Builder, n: Nation, interior: boolean) {
  const seat = b.slot === 5;
  if (n === 11) return interior ? idolHall(b) : gods(b);
  if (n === 12) return interior ? (seat ? kingsTent : vault)(b) : trouble(b);
  return interior ? (seat ? seaSeat : merchandise)(b) : tyre(b);
}
