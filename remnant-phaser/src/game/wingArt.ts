// One wing of light, painted a feather at a time: the Bearing Wings' (wingsFx.ts) and, larger and with more feathers, the
// pair that opens behind Elior as he ascends (watch/ascendShow.ts).
import type Phaser from 'phaser';

const W = 44, H = 34, ROOT = { x: 3, y: 24 };
const LONG = ['#c99a4e', '#d8ac5e', '#e4bd70', '#edcd86', '#f4dba0', '#f9e8bf', '#fff3da'];

/** Paint a wing once under `key`, `size` times the Bearing Wings' own: the long feathers fanned from the shoulder and a row
 * of short ones over them (a larger wing has more of each). `ox`, `oy` are its root, for a sprite's origin. */
export function wingTexture(sc: Phaser.Scene, key: string, size = 1) {
  const at = { key, ox: ROOT.x / W, oy: ROOT.y / H };
  if (sc.textures.exists(key)) return at;
  const t = sc.textures.createCanvas(key, W * size, H * size)!, x = t.context, more = size > 1 ? 1.6 : 1, n = Math.round(7 * more), m = Math.round(6 * more);
  const feather = (ang: number, len: number, wide: number, tone: string, edge: string) => {
    for (let i = 0; i <= len; i++) {
      const u = i / len, bend = u * u * 5 * size, cx = ROOT.x * size + Math.cos(ang) * i, cy = ROOT.y * size - Math.sin(ang) * i + bend, r = wide * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.72));
      for (let k = -Math.ceil(r); k <= Math.ceil(r); k++) { if (Math.abs(k) > r) continue; x.fillStyle = k >= r - 1 ? edge : tone; x.fillRect(Math.round(cx), Math.round(cy + k), 1, 1); }
    }
  };
  for (let i = 0; i < n; i++) { const f = n > 7 ? (i * 6) / (n - 1) : i; feather(-0.28 + f * 0.2, (26 + f * 2.4) * size, (2.3 * size) / (more > 1 ? 1.15 : 1), LONG[Math.round(f)], '#9a6f34'); }
  for (let i = 0; i < m; i++) { const f = m > 6 ? (i * 5) / (m - 1) : i; feather(-0.12 + f * 0.2, (14 + f) * size, (2.6 * size) / more, '#fff8e8', '#e8c88c'); }
  t.refresh();
  return at;
}
