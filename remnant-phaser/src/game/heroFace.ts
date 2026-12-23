// Each hero's face for the menus: the head of the figure he stands as on the field, cut once from his own sheet.
import type Phaser from 'phaser';
import { actionAtlas, actionFrame } from './actionArt';
import { barakPose } from './barakArt';
import type { PlayableHero } from './style';

const SIDE = 24;
const cut = new Map<PlayableHero, HTMLCanvasElement>();

/** A fresh canvas of the face (a page may show one twice), or null until his sheet is in. */
export function heroFace(sc: Phaser.Scene, hero: PlayableHero): HTMLCanvasElement | null {
  const src = cut.get(hero) ?? make(sc, hero);
  if (!src) return null;
  cut.set(hero, src);
  const c = document.createElement('canvas');
  c.width = c.height = SIDE;
  c.getContext('2d')!.drawImage(src, 0, 0);
  return c;
}

function make(sc: Phaser.Scene, hero: PlayableHero) {
  const pose = hero === 'barak' ? barakPose('idle', 0, false) : null;
  let key: string, frame: string | number;
  try { key = pose ? pose.key : actionAtlas(sc, hero as 'elior', 'blade'); frame = pose ? pose.frame : actionFrame(sc, key, 'idle', 0); } catch { return null; }
  if (!sc.textures.exists(key)) return null;
  const f = sc.textures.getFrame(key, frame), w = f.cutWidth, hh = f.cutHeight;
  const all = document.createElement('canvas');
  all.width = w; all.height = hh;
  const x = all.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, w, hh, 0, 0, w, hh);
  // The top of him, and the middle of what is there for the next few rows: that is his head. Barak's sheet is drawn larger.
  const px = x.getImageData(0, 0, w, hh).data;
  let top = -1, bottom = 0, sum = 0, n = 0;
  for (let y = 0; y < hh; y++) for (let i = 0; i < w; i++) if (px[(y * w + i) * 4 + 3] > 128) { if (top < 0) top = y; bottom = y; if (y < top + 10) { sum += i; n++; } }
  if (top < 0) return null;
  const size = Math.max(12, Math.round((bottom - top) * (hero === 'barak' ? 0.42 : 0.36))), c = document.createElement('canvas');
  c.width = c.height = SIDE;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = size > SIDE * 1.5;
  g.drawImage(all, Math.round(sum / n - size / 2), top - Math.round(size * 0.06), size, size, 0, 0, SIDE, SIDE);
  return c;
}
