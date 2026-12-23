// The icons as pictures: drawn once from their paths (iconPaths.ts) into small canvases, for the HUD, and as data URLs
// for the pages that still use images. New menu parts draw the same paths as SVG (kit.ts `ic`).
import { makeCanvas } from '../render/draw';
import { iconParts, iconPath } from './iconPaths';

const cache = new Map<string, HTMLCanvasElement>();
const urlCache = new Map<string, string>();

export function icon(name: string, color = '#f2d48a', size = 64): HTMLCanvasElement {
  const key = name + color + size;
  let c = cache.get(key);
  if (c) return c;
  const m = makeCanvas(size, size), ctx = m.ctx, [line, fill] = iconParts(name);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 1.7;
  if (line) ctx.stroke(new Path2D(line));
  if (fill) ctx.fill(new Path2D(fill));
  c = m.c;
  cache.set(key, c);
  return c;
}

export function iconUrl(name: string, color = '#f2d48a'): string {
  const key = iconPath(name) + color;
  let u = urlCache.get(key);
  if (!u) {
    u = icon(name, color, 64).toDataURL('image/png');
    urlCache.set(key, u);
  }
  return u;
}

export function img(name: string, color?: string, cls = '') {
  const i = document.createElement('img');
  i.src = iconUrl(name, color);
  i.alt = '';
  if (cls) i.className = cls;
  i.draggable = false;
  return i;
}
