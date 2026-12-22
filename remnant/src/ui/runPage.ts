// What stands outside the pause menu, on the menus' own parts: a full page over a run (a well, a camp, the end of a run),
// a card over the held scene (a gift, a choice), the rows that offer something at a price, and the page that says how it
// went. Styles in cards.css; both keep their head and foot in view and scroll between them.
import './cards.css';
import { h, pushLayer, popLayer } from './dom';
import { ic, loz, row, primary, button, verse, fading } from './kit';
import { sfx } from '../audio/audio';
import type { Action } from '../core/input';
import type { Kid } from './page';

/** A card that opens by itself meets hands still at play, and jump is confirm, dodge is back: presses are let by until
 * none has come for this long (ms), from its opening and then after each. While it settles its controls take no touch
 * (`.settling`, cards.css). */
const SETTLE = { open: 600, again: 400 };

interface Parts { k: string; title: Kid | Kid[]; sub?: Kid | Kid[]; /** At the head's right: what can be spent. */ purse?: Kid | Kid[]; body: Kid[]; /** Beside the buttons: what else is so. */ note?: Kid | Kid[]; foot: Kid[]; /** It opens by itself, not at a press (SETTLE). */ sudden?: boolean; /** The menu button that opened it closes it again, as Back does. */ toggles?: boolean }
export interface Sheet { el: HTMLElement; /** Drawn again with new parts, on the same control and at the same place (or on `focus`). */ draw(p: Parts, focus?: string): void; close(): void; /** Is this press one from the game before it (a `sudden` sheet's own keys ask)? */ stray(): boolean }

/** A page (`full`, solid: nothing is drawn behind it) or a card over the scene. `host` is where it is put. */
export function sheet(full: boolean, first: Parts, back?: () => void, cls = '', host = document.getElementById('ui')!): Sheet {
  const layer = h('div', { class: 'layer ' + (full ? 'full' : 'dim'), 'data-k': first.k });
  const box = h('div', { class: (full ? 'fpage ' : 'kcard ') + cls, role: 'dialog', 'aria-modal': 'true' });
  layer.appendChild(box);
  let shut = false;
  const draw = (p: Parts, focus?: string) => {
    const was = (document.activeElement as HTMLElement | null)?.dataset?.k, at = box.querySelector('.in')?.scrollTop ?? 0, kids = p.foot.filter(Boolean);
    const inner = fading(h('div', { class: 'in scroll' }, p.body));
    box.replaceChildren(h('header', null, h('div', { class: 'ti' }, h('h2', null, p.title), p.sub ? h('p', null, p.sub) : null), p.purse ? h('div', { class: 'have' }, p.purse) : null), inner,
      ...(kids.length || p.note ? [h('footer', null, h('p', { class: 'note' }, p.note ?? ''), h('div', { class: 'act' }, kids))] : []));
    inner.scrollTop = at;
    const to = focus ?? (box.isConnected ? was : undefined);
    if (to) (box.querySelector<HTMLElement>(`[data-k="${to}"]:not([disabled])`) ?? box.querySelector<HTMLElement>('[data-autofocus]:not([disabled]), [data-nav]:not([disabled])'))?.focus({ preventScroll: true });
  };
  draw(first);
  host.appendChild(layer);
  let calm = first.sudden ? performance.now() + SETTLE.open : 0;
  const stray = () => { const now = performance.now(); if (now >= calm) return false; calm = now + SETTLE.again; return true; };
  const s: Sheet = { el: layer, draw, stray, close: () => { if (shut) return; shut = true; popLayer(layer); } };
  if (first.sudden) {
    layer.addEventListener('click', (e) => { if (e.isTrusted && stray()) { e.stopPropagation(); e.preventDefault(); } }, true);
    const settle = () => { const left = calm - performance.now(); layer.classList.toggle('settling', left > 0); if (left > 0 && !shut) setTimeout(settle, left + 1); };
    settle();
  }
  pushLayer({ el: layer, onBack: back, onAction: (a: Action) => {
    if (a === 'menu' && first.toggles && back) { back(); return true; }
    return (a === 'confirm' || a === 'back') && stray();
  } });
  return s;
}

/** Something that can be taken: its picture (or a lozenge), its name, what it does, and at the right its price. `pic` is a picture
 * of its own in place of an icon. `off`
 * says what is missing; it stays readable. */
export function offer(o: { k: string; name: Kid | Kid[]; says?: Kid | Kid[]; icon?: string; pic?: Node; on?: boolean; off?: string | null; price?: Kid; go: () => void; auto?: boolean; shut?: boolean }) {
  const r = row({ k: o.k, on: o.on, off: !!o.off || o.shut, go: o.go, lead: o.pic ? h('span', { class: 'tile dark' }, o.pic) : o.icon ? h('span', { class: 'tile dark' }, ic(o.icon)) : h('span', { class: 'pick' }, loz(o.on ? 'got' : 'open')), name: o.name, sub: o.says, side: o.price || o.off ? [o.price ?? null, o.off ? h('small', { class: 'loss' }, o.off) : null] : null, auto: o.auto });
  r.classList.add('offer');
  if (o.off || o.shut) r.disabled = true;
  return r;
}
/** A condition that can be ticked. */
export const tickRow = (o: { k: string; name: Kid; says?: Kid; side?: Kid; on: boolean; go: () => void; auto?: boolean }) => { const r = row({ k: o.k, on: o.on, go: o.go, lead: h('span', { class: 'tickbox' + (o.on ? ' on' : '') }, o.on ? ic('check') : null), name: o.name, sub: o.says, side: o.side, auto: o.auto }); r.classList.add('offer'); r.setAttribute('role', 'checkbox'); r.setAttribute('aria-checked', String(o.on)); return r; };
/** A group's title with a word at its right. */
export const head = (title: string, side?: Kid, k?: string) => h('h3', { class: 'gh', 'data-k': k }, title, side ? h('small', null, side) : null);

export interface Result {
  k: string; /** The mode, and as whom. */ over: Kid; title: string;
  /** The one figure, what it counts, and the best before it. */
  figure: string; unit: string; best?: Kid;
  /** What it brought: [label, value]. */
  takings: ([string, string] | [string, string, string] | null | undefined)[];
  /** Under them: a board, a name to enter, what was lost. In place of the verse where there is a rank to look at. */
  more?: Kid[]; verse?: string;
  main: { text: string; k: string; go: () => void }; others: Kid[]; back?: () => void; /** As a sheet's. */ sudden?: boolean;
}
/** How it went: one figure, the takings as rows, one gold button. */
export function resultPage(r: Result): Sheet {
  const s = sheet(true, { k: r.k, sudden: r.sudden, title: '', body: [h('div', { class: 'lft' },
    h('p', { class: 'over' }, r.over), h('h2', null, r.title),
    h('div', { class: 'big' }, h('b', null, r.figure), h('div', null, h('span', null, r.unit), r.best ? h('p', null, r.best) : null)), r.verse ? verse(r.verse) : null),
  h('div', { class: 'rgt' }, h('div', { class: 'tk' }, r.takings.filter((t) => t).map((t) => h('div', { class: 'kv2' }, h('span', null, t![0]), h('b', null, t![1], t![2] ? h('small', null, t![2]) : null)))), r.more ?? null,
    h('div', { class: 'res-act' }, primary(r.main.text, r.main.go, { k: r.main.k, auto: true }), h('div', { class: 'act' }, r.others)))], foot: [] }, r.back, 'res');
  s.el.querySelector('header')?.remove();
  return s;
}

/** A small question over the scene with its answers as buttons (`sudden`: as a sheet's). */
export function ask(k: string, title: string, says: Kid[], answers: { text: string; k: string; gold?: boolean; go: () => void }[], back?: () => void, sudden = false): Sheet {
  const s = sheet(false, { k, title, sudden, body: says.map((t) => (typeof t === 'string' ? h('p', null, t) : t)), foot: answers.map((a) => (a.gold ? primary : button)(a.text, () => { s.close(); sfx('uiConfirm'); a.go(); }, { k: a.k, auto: a.gold })) }, back && (() => { s.close(); back(); }), 'small');
  return s;
}
