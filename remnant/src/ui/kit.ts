// The parts the menus are built from, once each: icons, lozenges, buttons (and the kind that must be pressed twice),
// the amount picker, the compare table, a card of details, the short line that offers to undo. Styles in kit.css.
import { h, btn, pushLayer, popLayer } from './dom';
import { iconParts } from './iconPaths';
import { sfx } from '../audio/audio';
import { int } from '../core/fmt';
import { installTips, hideTip } from './statTips';

type Kid = Node | string | number | null | undefined | false;
const NS = 'http://www.w3.org/2000/svg';

/** An icon as an SVG that takes the colour of the text around it. */
export function ic(name: string, cls = '') {
  const s = document.createElementNS(NS, 'svg'), [line, fill] = iconParts(name);
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic ' + cls); s.setAttribute('aria-hidden', 'true');
  for (const [d, c] of [[line, ''], [fill, 'f']]) if (d) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); if (c) p.setAttribute('class', c); s.appendChild(p); }
  return s;
}
/** A lozenge: filled gold waits, outlined can be chosen, dashed is shut. */
export const loz = (cls = '') => h('i', { class: 'loz ' + cls, 'aria-hidden': 'true' });
/** Rarity as small lozenges (the word always stands beside them). */
export const pips = (n: number) => h('span', { class: 'pips', 'aria-hidden': 'true' }, Array.from({ length: n + 1 }, () => loz()));
export const cells = (total: number, have: number) => h('span', { class: 'cells', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) => h('i', { class: i < have ? 'd' : i === have ? 'x' : '' })));
export const gauge = (part: number) => h('div', { class: 'gauge' }, h('i', { style: `width:${Math.max(0, Math.min(100, part * 100)).toFixed(1)}%` }));

interface Opts { k?: string; cls?: string; auto?: boolean; icon?: string; label?: string; off?: string | null }
/** An outlined button; `off` disables it and is what it then says. */
export function button(text: Kid | Kid[], go: () => void, o: Opts = {}) {
  return btn(o.off ? o.off : [o.icon ? ic(o.icon) : null, ...(Array.isArray(text) ? text : [text])], go, 'btn ' + (o.cls ?? ''), { 'data-k': o.k, 'data-autofocus': o.auto ? '' : undefined, 'aria-label': o.label, disabled: !!o.off });
}
/** The one gold button of a page. */
export const primary = (text: Kid | Kid[], go: () => void, o: Opts = {}) => button(text, go, { ...o, cls: 'go ' + (o.cls ?? '') });

/** A button that asks: the first press arms it (red, "Press again: ..."), the second does it. It stands down after four
 * seconds, or when focus leaves it. */
export function twice(text: string, again: string, go: () => void, o: Opts = {}) {
  let armed = 0;
  const rest = () => { if (armed) clearTimeout(armed); armed = 0; b.classList.remove('warn'); b.textContent = text; };
  const b: HTMLButtonElement = button(text, () => {
    if (armed) { rest(); go(); return; }
    armed = window.setTimeout(rest, 4000);
    b.classList.add('warn'); b.textContent = 'Press again: ' + again;
  }, o);
  b.addEventListener('blur', rest);
  return b;
}

/** A strip of choices, one of them on. */
export function strip<T extends string | number>(opts: [T, string][], on: T, set: (v: T) => void, k: string, label: string) {
  return h('div', { class: 'kseg', role: 'group', 'aria-label': label }, opts.map(([v, t]) => h('button', { type: 'button', 'data-nav': '', class: v === on ? 'on' : '', 'data-k': k + v, 'aria-pressed': String(v === on), onclick: () => { sfx('ui'); set(v); } }, t)));
}

/** On or off, in one press. */
export function toggle(on: boolean, set: (v: boolean) => void, k: string, label: string) {
  return h('button', { type: 'button', class: 'switch' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(on), 'aria-label': label, 'data-nav': '', 'data-k': k, onclick: () => { sfx('ui'); set(!on); } }, h('i', null, h('b', null, on ? 'On' : 'Off')));
}
/** A slider with its value beside it. `show` writes the value. */
export function slider(v: number, o: { min: number; max: number; step: number; k: string; label: string; show?: (v: number) => string }, set: (v: number) => void) {
  const show = o.show ?? ((x: number) => Math.round(x * 100) + '%'), out = h('output', null, show(v));
  const i = h('input', { type: 'range', min: String(o.min), max: String(o.max), step: String(o.step), value: String(v), 'data-nav': '', 'data-k': o.k, 'aria-label': o.label });
  i.addEventListener('input', () => { const x = parseFloat(i.value); out.textContent = show(x); set(x); });
  return h('div', { class: 'slide' }, i, out);
}
/** A setting: its name, which opens what it does, and its control. */
export function setting(name: string, why: string, ctl: Node, k: string) {
  if (!why) return h('div', { class: 'sr' }, h('span', { class: 'nm' }, name), ctl);
  const says = h('p', { class: 'why', hidden: !told.has(k) }, why);
  const b = h('button', { type: 'button', class: 'nm ask', 'data-nav': '', 'data-k': 'why_' + k, 'aria-expanded': String(told.has(k)), onclick: () => { sfx('ui'); if (!told.delete(k)) told.add(k); says.hidden = !told.has(k); b.setAttribute('aria-expanded', String(told.has(k))); } }, name);
  return h('div', { class: 'sr' }, b, ctl, says);
}
/** What was opened on a page, kept while it is redrawn. */
const told = new Set<string>(), folds = new Map<string, boolean>();
/** A part of a page folded under its title. */
export function fold(k: string, title: Kid | Kid[], open: boolean, ...rows: (Kid | Kid[])[]) {
  const d = h('details', { class: 'fold', open: folds.get(k) ?? open }, h('summary', { 'data-nav': '', tabindex: '0', 'data-k': k }, ic('next'), title), rows as Kid[]);
  d.addEventListener('toggle', () => folds.set(k, d.open));
  return d;
}

/** One row that was chosen or can be. */
export function row(o: { k: string; on?: boolean; off?: boolean; go: () => void; lead?: Kid; name: Kid | Kid[]; sub?: Kid | Kid[]; side?: Kid | Kid[]; auto?: boolean; attrs?: Record<string, string | undefined> }) {
  return h('button', { type: 'button', class: 'kr' + (o.on ? ' on' : '') + (o.off ? ' off' : ''), 'data-nav': '', 'data-k': o.k, 'aria-pressed': String(!!o.on), 'data-autofocus': o.auto ? '' : undefined, ...o.attrs, onclick: () => { sfx('ui'); o.go(); } },
    o.lead ?? null, h('span', { class: 'tx' }, h('span', { class: 'nm' }, o.name), o.sub ? h('span', { class: 'sub' }, o.sub) : null), o.side ? h('span', { class: 'r' }, o.side) : null);
}
/** A label and its figure. */
export const kv = (label: string, value: string, cap = false, tip?: string, k?: string) => h('div', { class: 'kv2', 'data-tip': tip, 'data-k': k }, h('span', null, label), h('span', null, cap ? h('small', null, 'cap') : null, h('b', null, value)));

export interface Change { label: string; now: string; then: string; better: boolean; size: number }
/** Now and then, for what changes; the largest change first. */
export function compare(title: string, list: Change[], most = 5, k?: string, plain: [string, string, string][] = []) {
  if (!list.length && !plain.length) return null;
  return h('table', { class: 'cmp', 'data-k': k }, h('tr', null, h('th', null, title), h('th', null, 'now'), h('th', null, 'then')),
    plain.map(([a, b, c]) => h('tr', null, h('td', null, a), h('td', null, b), h('td', null, c))),
    [...list].sort((a, b) => b.size - a.size).slice(0, most).map((c) => h('tr', null, h('td', null, c.label), h('td', null, c.now), h('td', { class: c.better ? 'gain' : 'loss' }, ic(c.better ? 'up' : 'down', 'in'), c.then))));
}
export const upBy = (v: string, better: boolean) => h('span', { class: better ? 'gain' : 'loss' }, ic(better ? 'up' : 'down', 'in'), v);
export const points = (n: number, gold = true) => h('div', { class: 'pts' }, h('span', { class: 'fig' + (gold ? ' gold' : ''), 'data-k': 'points_left' }, int(n)), n === 1 ? 'point' : 'points');

/** A verse as it is written down in the data: "the words" — Reference (KJV). */
export function verse(text?: string | null) {
  if (!text) return null;
  const at = text.lastIndexOf(' — ');
  return h('p', { class: 'verse' }, at > 0 ? text.slice(0, at) : text, at > 0 ? h('cite', null, text.slice(at + 3)) : null);
}

/** A card over the page, with everything the dock left out. Back or Close returns to the control that opened it. */
export function details(title: Kid | Kid[], body: Kid[], k = 'details', foot?: Kid[]) {
  const from = document.activeElement as HTMLElement | null, key = from?.dataset?.k;
  const close = () => {
    hideTip();
    popLayer(layer);
    const back = from?.isConnected ? from : key ? document.querySelector<HTMLElement>(`#ui [data-k="${key}"]`) : null;
    back?.focus({ preventScroll: true });
  };
  const layer = h('div', { class: 'layer dim' }, h('div', { class: 'kcard', role: 'dialog', 'data-k': k },
    h('header', null, h('h2', null, title), button('Close', close, { k: k + '_close', auto: true })),
    h('div', { class: 'in scroll' }, body), foot ? h('div', { class: 'act', style: 'padding:10px 16px 12px 24px' }, foot) : null));
  document.getElementById('ui')!.appendChild(layer);
  installTips(layer);
  pushLayer({ el: layer, onBack: close });
  return close;
}

let undoEl: HTMLElement | null = null, undoT = 0;
export function dropUndo() { undoEl?.remove(); undoEl = null; clearTimeout(undoT); }
/** What was just done, with Undo for five seconds. It joins the page's own controls, so a controller can reach it. */
export function offerUndo(text: string, undo: () => void) {
  dropUndo();
  const host = document.querySelector('#ui > .menu') ?? document.getElementById('ui')!;
  undoEl = h('div', { class: 'undo', role: 'status' }, h('span', null, text), button('Undo', () => { dropUndo(); undo(); }, { k: 'undo' }));
  host.appendChild(undoEl);
  undoT = window.setTimeout(dropUndo, 5000);
}

/** Fades a list's last lines while there is more below. */
export function fading(el: HTMLElement) {
  const set = () => el.classList.toggle('end', el.scrollTop + el.clientHeight >= el.scrollHeight - 4);
  el.classList.add('fade'); el.addEventListener('scroll', set, { passive: true }); requestAnimationFrame(set);
  return el;
}
