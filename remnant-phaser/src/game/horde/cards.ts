// What a level-up card shows of its choice: a picture cut from the weapon's own effect, and what kind of thing it is by a
// shape as well as a colour (a weapon a gold square, a passive a blue circle, a gift a green diamond, a partner the two
// joined). Pictures are made once and kept.
import type Phaser from 'phaser';
import { h } from '../../../../remnant/src/ui/dom';
import { ic } from '../../../../remnant/src/ui/kit';
import { bakeWeaponArt } from './looks';
import type { WeaponId } from './defs';

export type Kind = 'weapon' | 'passive' | 'gift' | 'partner' | 'boon';
const COLOUR = { gold: '#f0c25c', blue: '#7fb4ff', green: '#7fdc9a', plain: 'var(--dim)' };
const TINT: Record<Kind, string> = { weapon: COLOUR.gold, passive: COLOUR.blue, partner: COLOUR.blue, gift: COLOUR.green, boon: COLOUR.plain };
const NAME: Record<Kind, string> = { weapon: 'Weapon', passive: 'Passive', partner: 'Partner', gift: 'Gift', boon: 'Boon' };
const NS = 'http://www.w3.org/2000/svg';

/** The kind's own shape. */
export function kindMark(kind: Kind) {
  const s = document.createElementNS(NS, 'svg'), wide = kind === 'partner', add = (tag: string, o: Record<string, string>) => { const e = document.createElementNS(NS, tag); for (const k in o) e.setAttribute(k, o[k]); s.appendChild(e); };
  s.setAttribute('viewBox', wide ? '0 0 21 12' : '0 0 12 12'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', NAME[kind]); s.setAttribute('data-kind', kind);
  s.setAttribute('style', `width:${wide ? '1.4em' : '.8em'};height:.8em;margin-right:.4em;vertical-align:-.06em;flex:none`);
  if (kind === 'weapon' || wide) add('rect', { x: '1.5', y: '1.5', width: '9', height: '9', fill: COLOUR.gold });
  if (kind === 'passive') add('circle', { cx: '6', cy: '6', r: '5', fill: COLOUR.blue });
  if (wide) add('circle', { cx: '15', cy: '6', r: '5', fill: COLOUR.blue, stroke: '#0c0a10', 'stroke-width': '1' });
  if (kind === 'gift') add('path', { d: 'M6 0 12 6 6 12 0 6Z', fill: COLOUR.green });
  if (kind === 'boon') add('path', { d: 'M1 6h10', stroke: 'currentColor', 'stroke-width': '2' });
  return s;
}

/** Where each weapon's picture is cut from: its sheet, the frame, and how it is turned. */
const FROM: Record<WeaponId, [string, number, number?]> = {
  blade: ['vfx-slashes', 2], bow: ['arrows', 0, -0.6], flame: ['vfx-status', 4], spark: ['arts-barak', 14], seraphs: ['vfx-impacts', 19], pillar: ['hz-column', 2],
  lion: ['vfx-abilities-1', 27], chains: ['hz-links', 0], hallowed: ['hz-seal', 0], crescent: ['vfx-impacts', 19], frost: ['vfx-abilities-2', 43],
};
const PX = 80;
const drawn = new Map<WeaponId, HTMLCanvasElement>();

/** A weapon's effect, trimmed to what is drawn in it and fitted to the tile. */
function cut(sc: Phaser.Scene, id: WeaponId) {
  const had = drawn.get(id);
  if (had) return had;
  bakeWeaponArt(sc);
  const [tex, frame, turn = 0] = FROM[id], f = sc.textures.getFrame(tex, frame), out = document.createElement('canvas');
  out.width = out.height = PX;
  if (!f) return out;
  const g = out.getContext('2d')!, w = f.cutWidth, ht = f.cutHeight, one = document.createElement('canvas');
  one.width = w; one.height = ht;
  const o = one.getContext('2d', { willReadFrequently: true })!;
  o.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, w, ht, 0, 0, w, ht);
  const px = o.getImageData(0, 0, w, ht).data; let l = w, r = 0, t = ht, b = 0;
  for (let y = 0; y < ht; y += 2) for (let x = 0; x < w; x += 2) if (px[(y * w + x) * 4 + 3] > 70) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  if (r <= l || b <= t) return out;
  const k = (PX - 4) / Math.max(r - l, b - t);
  g.imageSmoothingEnabled = k < 1; g.translate(PX / 2, PX / 2); g.rotate(turn); g.scale(k, k); g.drawImage(one, l, t, r - l, b - t, -(r - l) / 2, -(b - t) / 2, r - l, b - t);
  drawn.set(id, out);
  return out;
}

/** The card's tile: a weapon's own effect, or the sign of anything else, framed in its kind's shape and colour. */
export function cardTile(sc: Phaser.Scene, kind: Kind, icon: string, weapon?: WeaponId) {
  const round = kind === 'passive' || kind === 'partner' ? '50%' : kind === 'gift' ? '14px 4px' : '4px', style = `border-color:${kind === 'boon' ? 'var(--rule)' : TINT[kind]};border-radius:${round};color:${kind === 'boon' ? 'var(--bone)' : TINT[kind]};overflow:hidden`;
  if (!weapon) return h('span', { class: 'tile dark', style }, ic(icon));
  // Each card needs a canvas of its own: one element cannot stand in two.
  const mine = document.createElement('canvas'); mine.width = mine.height = PX; mine.getContext('2d')!.drawImage(cut(sc, weapon), 0, 0);
  mine.setAttribute('style', 'width:min(40px,100%);height:auto;aspect-ratio:1;image-rendering:auto'); mine.setAttribute('aria-hidden', 'true');
  return h('span', { class: 'tile dark', style }, mine);
}
