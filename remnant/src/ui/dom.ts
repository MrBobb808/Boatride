// Tiny DOM helpers and spatial navigation, so every menu works with touch,
// mouse, keyboard and controller alike.

import { input, type Action } from '../core/input';
import { sfx } from '../audio/audio';

type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, unknown> & { class?: string; style?: string };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Attrs | null, ...kids: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = String(v);
      else if (k === 'style') el.setAttribute('style', String(v));
      else if (k.startsWith('on') && typeof v === 'function') {
        const ev = k.slice(2).toLowerCase();
        if (ev === 'click') {
          const born = performance.now();
          el.addEventListener('click', (e) => {
            e.preventDefault();
            if (ghostClick(e as MouseEvent, born)) return;
            (v as (e: Event) => void)(e);
          });
        } else el.addEventListener(ev, v as EventListener);
      } else if (k === 'html') el.innerHTML = String(v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  const add = (c: Child | Child[]) => {
    if (Array.isArray(c)) c.forEach(add);
    else if (c === null || c === undefined || c === false) return;
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}

export function btn(label: Child | Child[], onClick: () => void, cls = 'btn', attrs: Attrs = {}) {
  return h('button', {
    class: cls, 'data-nav': '', type: 'button', ...attrs,
    onclick: () => {
      if ((attrs as { disabled?: boolean }).disabled) return;
      sfx('ui');
      onClick();
    },
  }, label);
}

export function clear(el: HTMLElement) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

// ---------------------------------------------------------------- layers & navigation

interface Layer {
  el: HTMLElement;
  onBack?: () => void;
  onAction?: (a: Action) => boolean;
  /** Which controls a controller moves between (default `[data-nav]`): a host build's own screens can name theirs. */
  nav?: string;
}

const stack: Layer[] = [];
let lastLayerAt = 0;
let pressAt = -1;
window.addEventListener('pointerdown', () => { pressAt = performance.now(); }, { capture: true, passive: true });

// Ghost-click guard: the tap that opens a layer (or reveals dialogue choices)
// must not also press the button that appears under the same finger. Only
// that tap is dropped: a button built after the press began. Every fresh tap
// counts, however quickly it follows. (A blanket time window here used to eat
// deliberate first taps for 380 ms after any menu opened.)
function ghostClick(e: MouseEvent, born: number) {
  if (e.detail > 0) return pressAt >= 0 && born > pressAt;
  // Keyboard or controller: one press must not open a layer and confirm in it too.
  return performance.now() - lastLayerAt < 150;
}

/** What the open layers do to the scene: a page covers all of it, a card stands over it dimmed, or neither. */
let onCover: ((c: 'page' | 'card' | null) => void) | null = null;
export function setCoverHook(fn: typeof onCover) { onCover = fn; }
function tellCover() {
  if (!onCover) return;
  const top = stack[stack.length - 1]?.el;
  // The touch layout's editor shows the scene again.
  onCover(!top || top.matches('.tc-editor') ? null : stack.some((l) => l.el.matches('.menu, .full, .hm-page')) ? 'page' : stack.some((l) => l.el.matches('.dim')) ? 'card' : null);
}

export function pushLayer(l: Layer) {
  stack.push(l);
  tellCover();
  lastLayerAt = performance.now();
  setTimeout(() => focusFirst(l.el, l.nav), 30);
}
export function popLayer(el: HTMLElement) {
  const i = stack.findIndex((l) => l.el === el);
  if (i >= 0) stack.splice(i, 1);
  el.remove();
  tellCover();
  const top = stack[stack.length - 1];
  if (top && !top.el.contains(document.activeElement)) focusFirst(top.el, top.nav);
}
/** Drops every layer that stands on this one (a card of details, when the page under it goes). */
export function popAbove(el: HTMLElement) {
  const i = stack.findIndex((l) => l.el === el);
  if (i >= 0) for (const l of stack.splice(i + 1)) l.el.remove();
  tellCover();
}
export function topLayer() {
  // A layer taken off the page without being popped (its scene went away under it) must not go on answering the keys.
  while (stack.length && !stack[stack.length - 1].el.isConnected) stack.pop();
  return stack[stack.length - 1] ?? null;
}
export function layerCount() {
  return stack.length;
}

const NAV = '[data-nav]';
const navOf = (sel = NAV) => sel.split(',').map((x) => x.trim() + ':not([disabled])').join(',');

export function focusFirst(root: HTMLElement, sel = NAV) {
  if (input.lastDevice === 'touch') return;
  const el = (root.querySelector('[data-autofocus]') as HTMLElement) ?? navCandidates(root, sel)[0];
  el?.focus({ preventScroll: false });
}

function navCandidates(root: HTMLElement, sel = NAV) {
  return Array.from(root.querySelectorAll<HTMLElement>(navOf(sel))).filter((e) => e.offsetParent !== null && e.getAttribute('aria-disabled') !== 'true');
}

type Dir = 'left' | 'right' | 'up' | 'down';
/** The control a step that way leads to: the nearest by the gap between their edges, those level with it first, so a
 * wide row beside a button is nearer than a small one past a corner. Where nothing lies squarely that way, the nearest
 * by the middle. */
function beside(r: DOMRect, els: HTMLElement[], dir: Dir) {
  const flat = dir === 'left' || dir === 'right', way = dir === 'right' || dir === 'down' ? 1 : -1;
  // [near edge, far edge] along the step, then across it.
  const span = (q: DOMRect) => (flat ? [q.left, q.right, q.top, q.bottom] : [q.top, q.bottom, q.left, q.right]);
  const [a0, a1, c0, c1] = span(r), mid = (a0 + a1) / 2, cmid = (c0 + c1) / 2;
  let best: HTMLElement | null = null, bs = Infinity, second: HTMLElement | null = null, ss = Infinity;
  for (const e of els) {
    const [b0, b1, d0, d1] = span(e.getBoundingClientRect()), ahead = ((b0 + b1) / 2 - mid) * way, off = Math.abs((d0 + d1) / 2 - cmid);
    if (ahead <= 4) continue;
    if (ahead + off * 2.2 < ss) { ss = ahead + off * 2.2; second = e; }
    const gap = way > 0 ? b0 - a1 : a0 - b1, aside = Math.max(0, d0 - c1, c0 - d1);
    if (gap < -4 && aside > 0) continue;
    const score = Math.max(0, gap) + (aside > 0 ? 24 : 0) + aside * 2.2 + off * 0.15 + ahead * 0.02;
    if (score < bs) { bs = score; best = e; }
  }
  return best ?? second;
}

/** On a page of a list and its dock (page.ts): right of a row is what can be done with it, however far down that stands,
 * and left of that the row again; a button level with the control on that side still comes first. */
function acrossDock(cur: HTMLElement, els: HTMLElement[], dir: Dir) {
  if (dir !== 'left' && dir !== 'right') return null;
  const rows = cur.closest('.rows'), dock = cur.closest('.dock'), home = dir === 'right' ? rows : dock, r = cur.getBoundingClientRect();
  if (!home || !cur.closest('.pg')) return null;
  const there = home.parentElement!.closest('.pg')!.querySelector<HTMLElement>(dir === 'right' ? '.dock' : '.rows');
  if (!there || els.some((e) => { if (e === cur || !home.contains(e)) return false; const q = e.getBoundingClientRect(); return q.top < r.bottom - 4 && r.top < q.bottom - 4 && (dir === 'right' ? q.left >= r.right - 4 : q.right <= r.left + 4); })) return null;
  const to = els.filter((e) => there.contains(e));
  return to.find((e) => (dir === 'right' ? e.hasAttribute('data-autofocus') : e.classList.contains('on'))) ?? to[0] ?? null;
}

function move(dir: Dir) {
  const top = topLayer();
  if (!top) return;
  const els = navCandidates(top.el, top.nav);
  if (!els.length) return;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !top.el.contains(cur) || !els.includes(cur)) {
    els[0].focus();
    return;
  }
  // A card taller than its page's view is read to its end before the focus leaves it.
  const page = dir === 'up' || dir === 'down' ? cur.closest<HTMLElement>('.scroll, .rows') : null, r = cur.getBoundingClientRect(), view = page?.getBoundingClientRect();
  const turn = () => { const at = page!.scrollTop; page!.scrollBy(0, (dir === 'down' ? 0.7 : -0.7) * page!.clientHeight); return page!.scrollTop !== at; };
  if (view && (dir === 'down' ? r.bottom > view.bottom + 8 : r.top < view.top - 8) && turn()) return;
  const best = acrossDock(cur, els, dir) ?? beside(r, els.filter((e) => e !== cur), dir);
  // What stands before a page's first control, or after its last, is read too before the focus leaves the page.
  if (page && best && !page.contains(best) && (dir === 'up' ? page.scrollTop : page.scrollHeight - page.clientHeight - page.scrollTop) > 24 && turn()) return;
  if (best) {
    best.focus();
    best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    sfx('ui', { vol: 0.5 });
  } else if (view) turn();
}

let navInstalled = false;
/** Controller and keyboard navigation of the top layer. Safe to call more than once (it installs once). */
export function installNav() {
  if (navInstalled) return;
  navInstalled = true;
  input.onDevice((device) => {
    const top = topLayer();
    if (device !== 'touch' && top && !top.el.contains(document.activeElement)) focusFirst(top.el, top.nav);
  });
  input.onAction((a) => {
    if (input.lastDevice === 'touch') return;
    return navigate(a);
  });
}

/** One menu action on the top layer: move focus, confirm, go back, or the layer's own. */
export function navigate(a: Action): true | undefined {
  const top = topLayer();
  if (!top) return;
  if (top.onAction && top.onAction(a)) return true;
  let cur = document.activeElement as HTMLInputElement | null;
  // A busy phone can hear a press before the page's first control has the focus (pushLayer gives it a moment later): the
  // press is that control's, unless it is the one that opened the page.
  if (a === 'confirm' && !(cur && top.el.contains(cur)) && performance.now() - lastLayerAt >= 150) {
    focusFirst(top.el, top.nav);
    cur = document.activeElement as HTMLInputElement | null;
    if (!cur?.hasAttribute('data-autofocus')) return true;
  }
  if (cur && cur.tagName === 'INPUT' && cur.type === 'range' && (a === 'left' || a === 'right')) {
    const step = parseFloat(cur.step || '0.05');
    cur.value = String(Math.min(parseFloat(cur.max), Math.max(parseFloat(cur.min), parseFloat(cur.value) + (a === 'right' ? step : -step))));
    cur.dispatchEvent(new Event('input'));
    return true;
  }
  // A list of choices steps through them sideways.
  if (cur && cur.tagName === 'SELECT' && (a === 'left' || a === 'right')) {
    const sel = cur as unknown as HTMLSelectElement, n = sel.options.length;
    if (n) { sel.selectedIndex = (sel.selectedIndex + (a === 'right' ? 1 : -1) + n) % n; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    return true;
  }
  if (a === 'left' || a === 'right' || a === 'up' || a === 'down') { move(a); return true; }
  else if (a === 'confirm') {
    if (cur && top.el.contains(cur) && cur.matches(top.nav ?? NAV)) {
      if (cur.tagName === 'INPUT' || cur.tagName === 'SELECT') return;
      cur.click();
    }
    return true;
  } else if (a === 'back') {
    top.onBack?.();
    return true;
  }
}
