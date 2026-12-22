/**
 * The icons a card puts beside a Strand, a gift or a Pattern it names (art.ts paints them): the same drawing as the
 * thing on the ground. Each is hidden from a screen reader, since its name always stands beside it.
 */
import { emblemArt, scrollArt, type EmblemId } from './art';

/** What is drawn for a Pattern's id (`gift:<id>`, `psalm:<id>`): the gift itself, or a harp for any Psalm. */
export const patternEmblem = (id: string) => (id.startsWith('gift:') ? (id.slice(5) as EmblemId) : 'psalm');

/** A copy to stand in the page, `size` CSS pixels high at the normal text size and growing with it. */
function icon(src: HTMLCanvasElement, name: string, size: number) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d')!.drawImage(src, 0, 0);
  c.dataset.icon = name;
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = `height:calc(${size}px*var(--fs-k,1));width:auto;flex:0 0 auto;image-rendering:pixelated;vertical-align:middle`;
  return c;
}
/** A Strand or a gift. */
export const emblemIcon = (id: EmblemId, size = 32) => icon(emblemArt(id), id, size);
/** A Pattern, on its scroll. */
export const patternIcon = (id: string, size = 40) => icon(scrollArt(patternEmblem(id)), `scroll-${patternEmblem(id)}`, size);

/** A row of icons, each with its own few words, that wraps on a narrow screen. */
export function iconRow(items: readonly (readonly [HTMLCanvasElement, string])[], key: string) {
  const row = document.createElement('div');
  row.dataset.k = key;
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;font-size:calc(14px*var(--fs-k,1));line-height:1.3;color:#e8dcc0';
  for (const [i, text] of items) {
    const one = document.createElement('span'), t = document.createElement('span');
    one.style.cssText = 'display:inline-flex;align-items:center;gap:6px';
    t.textContent = text;
    one.append(i, t);
    row.appendChild(one);
  }
  return row;
}
