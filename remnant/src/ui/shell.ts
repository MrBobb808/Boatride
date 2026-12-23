// What every full page shares, the pause menu's and a stall's: the shape of the screen, the pause, the notice to the
// host that a page covers the world, and each list's own place.
import { G } from '../game/ctx';
import { input } from '../core/input';
import { audio } from '../audio/audio';

export function pause(on: boolean) {
  G.paused = on;
  if (!audio.ready) return;
  audio.setMuffled(on);
  if (!on) input.flush();
}

let onPage: (open: boolean) => void = () => {};
/** A full page is up (true) or gone: a host build stops drawing the world behind it. */
export function setPageHook(fn: (open: boolean) => void) { onPage = fn; }
/** Tells the host how it stands now; `show` overrides it while a page only steps aside (the touch layout's editor). */
export const pageShown = (show = !!document.querySelector('#ui > .menu')) => onPage(show);

/** The page's classes and what the pages need to know, from the screen's own shape and the text size: upright (`tall`)
 * or sideways (`land`), large text on a short screen (`big`: one column), and a dock of a single line (`mini`). */
export function shape(): { cls: string; ctx: { mini: boolean; short: boolean; tall: boolean } } {
  const w = innerWidth, hh = innerHeight, k = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs-k')) || 1;
  const tall = hh > w || (w < 600 && hh >= 420), big = !tall && ((hh < 520 && k >= 1.25) || w < 760), mini = big || (tall && hh / k < 800);
  return { cls: (tall ? 'tall' : 'land') + (big ? ' big' : '') + (mini ? ' mini' : ''), ctx: { tall, mini, short: tall ? hh / k < 900 : hh / k < 430 } };
}

/** Where each list was scrolled to; none takes another's place. */
const scrolled = new Map<string, number>();
const scroller = (body: HTMLElement) => body.querySelector<HTMLElement>('[data-scroll], .scroll');
/** Before a page is torn down. */
export function keepPlace(body: HTMLElement) { const was = scroller(body); if (was && body.dataset.at) scrolled.set(body.dataset.at, was.scrollTop); }
/** After it is built: where it was left, or, the first time, on what is chosen. */
export function takePlace(body: HTMLElement) {
  const sc = scroller(body), key = `${body.dataset.tab}:${sc?.dataset.scroll ?? ''}`;
  body.dataset.at = key;
  if (!sc) return;
  const at = scrolled.get(key), on = at === undefined ? sc.querySelector<HTMLElement>('.kr.on') : null;
  if (on) { const r = on.getBoundingClientRect(), box = sc.getBoundingClientRect(); if (r.bottom > box.bottom - 28) sc.scrollTop = r.top - box.top - box.height / 2 + r.height / 2; } else sc.scrollTop = at ?? 0;
}
