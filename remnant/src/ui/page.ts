// What a page is given by the shell that shows it (the pause menu, a stall), and the one layout most of them share: a
// list, and beside it the dock with the chosen thing and its action.
import type { Action } from '../core/input';
import { sfx } from '../audio/audio';
import { h } from './dom';
import { ic, button, details, fading } from './kit';

export type Kid = Node | string | number | null | undefined | false;
export interface PageCtx {
  rerender(): void;
  /** Another page of the menu, by its name. */
  goto(page: string): void;
  /** Leaves the menu (or the stall) for the game. */
  close(): void;
  /** The page's own use of a key or a pad's button, until another page opens; true when it took it. */
  keys(fn: ((a: Action) => boolean) | null): void;
  /** Whether the dock is one line (large text on a small screen), the page short, or the phone upright. */
  mini: boolean; short: boolean; tall: boolean;
}

export interface Filter { id: string; label: string; icon: string; n?: number }
/** The column (a strip, upright) that narrows a list: a slot, a kind of ware, a kind of trophy. */
export function filters(list: Filter[], on: string, set: (id: string) => void, k: string, label: string) {
  return h('div', { class: 'slots', role: 'group', 'aria-label': label }, list.map((f) => h('button', { type: 'button', class: 'slot' + (f.id === on ? ' on' : ''), 'data-nav': '', 'data-k': k + f.id, 'aria-pressed': String(f.id === on), onclick: () => { sfx('ui'); set(f.id); } },
    ic(f.icon), h('span', null, f.label), f.n ? h('b', { class: 'mark' }, f.n > 99 ? '99+' : String(f.n)) : null)));
}

/** A list and its dock. `scroll` names the list, so each keeps its own place. With nothing in it the dock goes too, and
 * the page is one sentence and what mends it (`empty`). */
export function listPage(o: { side?: HTMLElement | null; head?: Kid | Kid[]; rows: Kid[]; empty?: Kid | Kid[]; dock: HTMLElement | null; scroll?: string; k?: string; cls?: string }) {
  const some = o.rows.some(Boolean), beside = some ? o.dock : null;
  return h('div', { class: `pg ${o.side ? 'eq' : 'two'} ${o.cls ?? ''}${beside || o.side ? '' : ' alone'}`, 'data-k': o.k }, o.side ?? null,
    h('div', { class: 'lst' }, o.head && (some || o.side) ? h('div', { class: 'hdr' }, o.head) : null, fading(h('div', { class: 'rows', 'data-scroll': o.scroll ?? '' }, some ? o.rows : h('div', { class: 'empty' }, o.empty)))), beside);
}
/** A line between two groups of one list. */
export const group = (title: string, k?: string) => h('h2', { class: 'grp', 'data-k': k }, title);

export interface DockOpts {
  k?: string; title: Kid | Kid[]; sub?: Kid | Kid[]; side?: Kid | Kid[];
  /** What it says of the chosen thing, made anew each time it is asked for. */
  text?: () => Kid[];
  act?: Kid[];
  /** What it costs: always in view above the action (behind Details where the dock is one line). */
  price?: () => Kid[];
  /** Lesser buttons, in a row above the action (behind Details where the dock is one line). */
  also?: () => Kid[];
  /** What Details holds; without it Details appears only where `text` does not fit. */
  more?: () => Kid[]; moreK?: string;
}
let card: { key: string; body: HTMLElement } | null = null;
/** The chosen thing and what can be done with it. It never scrolls: where the dock is one line, or its text is longer
 * than its room, the text waits behind Details. */
export function dock(c: PageCtx, o: DockOpts) {
  const key = o.moreK ?? 'more', all = () => [o.sub ? h('p', { class: 'dim' }, o.sub) : null, ...(c.mini && o.also ? [h('div', { class: 'also' }, o.also())] : []), ...(o.more ?? o.text ?? (() => []))(), ...(o.price?.() ?? [])];
  const open = () => { const body = h('div', null, all()); card = { key, body }; details(o.title, [body], key + '_card'); };
  // Something pressed in the open card redrew the page: the card says what is so now.
  if (card?.body.isConnected && card.key === key) {
    const held = (document.activeElement as HTMLElement | null)?.dataset?.k, body = card.body;
    body.replaceChildren(...all().filter((x): x is Node => x instanceof Node));
    if (held) body.querySelector<HTMLElement>(`[data-k="${held}"]:not([disabled])`)?.focus({ preventScroll: true });
  }
  const detail = () => button('Details', open, { k: key });
  const text = c.mini ? [] : (o.text?.() ?? []).filter(Boolean), mid = h('div', { class: 'mid' }, text);
  const act = h('div', { class: 'act' }, o.act ?? null, o.more || (c.mini && (o.text || o.also || o.price)) ? detail() : null), also = c.mini || !o.also ? null : h('div', { class: 'also' }, o.also()), price = c.mini || !o.price ? null : h('div', { class: 'price-of' }, o.price());
  const el = h('div', { class: 'dock', 'data-k': o.k },
    h('div', { class: 'hd' }, h('div', null, h('h2', null, o.title), o.sub ? h('div', { class: 'sub' }, o.sub) : null), o.side ? h('div', { class: 'r' }, o.side) : null), mid, also?.childNodes.length ? also : null, price?.childNodes.length ? price : null, act.childNodes.length ? act : null);
  // Once, when it is laid out.
  if (text.length) requestAnimationFrame(() => {
    if (mid.scrollHeight <= mid.clientHeight + 3) return;
    // Whole rows go behind Details, the smallest changes first; only prose fades out.
    const rows = mid.lastElementChild?.matches('.cmp') ? [...mid.querySelectorAll('.cmp:last-child tr')] : [];
    while (rows.length > 3 && mid.scrollHeight > mid.clientHeight + 3) rows.pop()!.remove();
    if (mid.scrollHeight > mid.clientHeight + 3) mid.classList.add('long');
    if (!o.more) { act.appendChild(detail()); if (!act.isConnected) el.appendChild(act); }
  });
  return el;
}
/** Nothing is chosen, or there is nothing to choose. */
export const noDock = (says: string) => h('div', { class: 'dock none' }, h('div', { class: 'mid' }, h('p', { class: 'dim' }, says)));
