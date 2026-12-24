// The sky the Ascensions bring (ascension.ts `riseLook().sky`): from the deep of the night, by rose, to gold. The Ascension
// is played under it (ascendShow.ts), and afterwards the same dawn lies thinly behind each place, over its furthest layer.
import type Phaser from 'phaser';

type Rgb = [number, number, number];
const SKIES: [number, Rgb[]][] = [
  [0, [[9, 8, 32], [24, 20, 70], [52, 40, 104], [86, 62, 128]]],
  [0.4, [[22, 24, 78], [82, 52, 122], [176, 84, 122], [240, 150, 122]]],
  [1, [[58, 92, 160], [176, 146, 150], [246, 186, 104], [255, 232, 168]]],
];
const STOPS = [0, 0.42, 0.74, 1];
/** The sky's colours from its height to its foot, `t` of the way to day. */
function colours(t: number): Rgb[] {
  let i = 0;
  while (i < SKIES.length - 2 && t > SKIES[i + 1][0]) i++;
  const [a, A] = SKIES[i], [b, B] = SKIES[i + 1], k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return A.map((c, n) => c.map((v, j) => Math.round(v + (B[n][j] - v) * k)) as Rgb);
}
/** Paint the sky at `t` (0 the night, 1 the day) under `key`, once or again. `stars`: how thick they stand. */
export function paintSky(sc: Phaser.Scene, key: string, w: number, h: number, t: number, stars = 0) {
  const tex = (sc.textures.exists(key) ? sc.textures.get(key) : sc.textures.createCanvas(key, w, h)!) as Phaser.Textures.CanvasTexture, c = tex.getContext(), col = colours(t);
  // Banded, as pixel skies are: a step every few rows.
  const g = c.createLinearGradient(0, 0, 0, h);
  col.forEach((v, i) => g.addColorStop(STOPS[i], `rgb(${v.join()})`));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < stars; i++) {
    const r = (n: number) => { const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5453; return v - Math.floor(v); }, y = r(2) * r(2) * h * 0.8;
    c.fillStyle = `rgba(255,248,226,${((1 - t * 0.9) * (0.35 + r(3) * 0.65) * (1 - y / h)).toFixed(2)})`;
    c.fillRect(Math.floor(r(1) * w), Math.floor(y), 1, 1);
    if (r(4) > 0.93) { c.fillRect(Math.floor(r(1) * w) - 1, Math.floor(y), 3, 1); c.fillRect(Math.floor(r(1) * w), Math.floor(y) - 1, 1, 3); }
  }
  tex.refresh();
  return key;
}
