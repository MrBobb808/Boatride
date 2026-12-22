// What the canvas HUD is drawn with: the menus' colours and faces (remnant/src/ui/tokens.css), the button plates and the
// icons, each painted once per size into a texture. Shape says what kind a button is, size how often it is used: a circle
// is a move, a rounded square an ability, a quatrefoil a gauge that is full.
import type Phaser from 'phaser';
import { icon } from '../../../../remnant/src/ui/icons';

export const GROUND = 0x100f16, PRESS = 0x2a2735, EDGE = 0x7a7389, BONE = 0xf2ecdf, SOFT = 0xc4bdcb, DIM = 0x9f98ac, GOLD = 0xe8bf66, LIFE = 0xd9525b, RALLY = 0xf0b27a, ENERGY = 0x6fa8dc, WORSE = 0xf29089;
export const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
export const INK = '#1a1408', BLACK = '#07060a';
/** Names, everything read or pressed, and Scripture (the same three voices as the menus). */
export const TITLE = 'Optima, Candara, "Palatino Linotype", Palatino, serif';
export const READ = '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif';

export type Plate = 'strike' | 'move' | 'small' | 'square' | 'full' | 'chip';
/** [fill, its strength, line, its strength] at rest, then pressed. */
const PAINT: Record<Plate, [string, number, string, number]> = {
  strike: ['#f2ecdf', 0.94, '#f2ecdf', 0], move: ['#2a2735', 0.92, '#f2ecdf', 0.62], small: ['#100f16', 0.86, '#f2ecdf', 0.4], square: ['#100f16', 0.86, '#f2ecdf', 0.4],
  full: ['#e8bf66', 1, '#ffe9b4', 1], chip: ['#100f16', 0.86, '#f2ecdf', 0],
};
const DOWN: Record<Plate, string> = { strike: '#ffffff', move: '#4a455c', small: '#3a3548', square: '#3a3548', full: '#f7dc9a', chip: '#3a3548' };

/** A plate's texture for a radius of `r` device pixels; the art is `size` across (a quatrefoil is a little wider). */
export function plate(sc: Phaser.Scene, kind: Plate, r: number, down = false) {
  r = Math.max(4, Math.round(r));
  const key = `hud-${kind}-${r}${down ? '-d' : ''}`;
  if (sc.textures.exists(key)) return key;
  const line = Math.max(1.5, r / 18), over = kind === 'full' ? r * 0.06 : 0, s = Math.ceil((r + over + line) * 2), m = s / 2;
  const t = sc.textures.createCanvas(key, s, s)!, c = t.getContext(), [fill, fa, edge, ea] = PAINT[kind];
  const path = new Path2D();
  if (kind === 'square') path.roundRect(m - r, m - r, r * 2, r * 2, r * 0.2);
  else if (kind === 'full') { const q = r * 0.6; for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { path.moveTo(m + x * (r - q + over) + q, m + y * (r - q + over)); path.arc(m + x * (r - q + over), m + y * (r - q + over), q, 0, Math.PI * 2); } }
  else path.arc(m, m, r, 0, Math.PI * 2);
  if (kind === 'full') { c.strokeStyle = edge; c.lineWidth = line * 2; c.stroke(path); }
  c.globalAlpha = fa; c.fillStyle = down ? DOWN[kind] : fill; c.fill(path);
  if (kind === 'full') c.fillRect(m - r * 0.42, m - r * 0.42, r * 0.84, r * 0.84);
  else if (ea) { c.globalAlpha = ea; c.strokeStyle = edge; c.lineWidth = line; c.stroke(path); }
  t.refresh();
  return key;
}

/** The pause button: its plate with the two bars on it. */
export function pausePlate(sc: Phaser.Scene, r: number) {
  const key = plate(sc, 'chip', r), own = 'hud-pause-' + key;
  if (sc.textures.exists(own)) return own;
  const src = sc.textures.get(key).getSourceImage() as HTMLCanvasElement, s = src.width, t = sc.textures.createCanvas(own, s, s)!, c = t.getContext();
  c.drawImage(src, 0, 0); c.fillStyle = css(BONE);
  for (const x of [0.4, 0.54]) c.fillRect(s * x, s * 0.34, s * 0.06, s * 0.32);
  t.refresh();
  return own;
}

/** An icon's texture in a colour, sharp at the size it is shown. */
export function glyph(sc: Phaser.Scene, name: string, color = css(BONE), px = 64) {
  px = Math.max(24, Math.ceil(px / 8) * 8);
  const key = `hud-ic-${name}-${color}-${px}`;
  if (!sc.textures.exists(key)) sc.textures.addCanvas(key, icon(name, color, px));
  return key;
}

/** Drop every texture made here (the screen changed size, so the next ones differ). */
export function dropHudTextures(sc: Phaser.Scene) {
  for (const k of sc.textures.getTextureKeys()) if (k.startsWith('hud-') && !k.startsWith('hud-face-')) sc.textures.remove(k);
}
