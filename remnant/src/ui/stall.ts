// Ilan's stall and Dov's forge: a page of their own with no rail, their name, their tabs, the purse and Leave. What is
// on the tabs is trade.ts, forge.ts and crafting.ts.
import { G } from '../game/ctx';
import { derive } from '../game/state';
import { SHARD } from '../game/economy';
import { sfx } from '../audio/audio';
import { input } from '../core/input';
import { h, btn, pushLayer, popLayer, clear } from './dom';
import { ic } from './kit';
import { int } from '../core/fmt';
import { installTips, hideTip } from './statTips';
import { shape, pause, pageShown, keepPlace, takePlace } from './shell';
import { buyPage, partPage, storeOpened } from './trade';
import { temperPage, imprintPage, reforgePage, forgeOpened } from './forge';
import { craftingPage } from './crafting';
import type { PageCtx } from './page';

interface StallTab { id: string; label: string; icon: string; page: (c: PageCtx) => HTMLElement }
const STALLS: Record<'merchant' | 'smith', { name: string; tabs: StallTab[] }> = {
  merchant: { name: 'Ilan\'s stall', tabs: [
    { id: 'store', label: 'Buy', icon: 'buy', page: (c) => buyPage(c, true) },
    { id: 'sell', label: 'Sell', icon: 'sell', page: (c) => partPage(c, false) },
  ] },
  smith: { name: 'Dov\'s forge', tabs: [
    { id: 'temper', label: 'Temper', icon: 'temper', page: temperPage },
    { id: 'dismantle', label: 'Dismantle', icon: 'dismantle', page: (c) => partPage(c, true) },
    { id: 'imprint', label: 'Imprint', icon: 'stamp', page: imprintPage },
    { id: 'reforge', label: 'Reforge', icon: 'reforge', page: reforgePage },
    { id: 'forge', label: 'Forge', icon: 'craft', page: (c) => craftingPage(c, true) },
  ] },
};

let el: HTMLElement | null = null, body: HTMLElement, stall = STALLS.merchant, tab = 'store';
export const stallOpen = () => !!el;

export function openShop(kind: 'merchant' | 'smith') {
  if (el) return;
  stall = STALLS[kind]; tab = stall.tabs[0].id;
  storeOpened(); forgeOpened();
  pause(true);
  sfx('uiOpen');
  el = h('div', { class: 'menu shell stall' });
  document.getElementById('ui')!.appendChild(el);
  installTips(el);
  renderShop();
  pageShown();
  pushLayer({ el, onBack: closeShop, onAction: (a) => {
    if (a !== 'tabL' && a !== 'tabR') return false;
    const all = stall.tabs, i = all.findIndex((t) => t.id === tab);
    turn(all[(i + (a === 'tabR' ? 1 : all.length - 1)) % all.length].id);
    return true;
  } });
}
function turn(id: string) { if (el && body.isConnected) keepPlace(body); tab = id; sfx('ui'); renderShop(); }

export function closeShop() {
  if (!el) return;
  popLayer(el);
  el = null;
  hideTip();
  pageShown();
  pause(false);
  G.world.player.styleKey = '';
  G.d = derive(G.save);
}

export function renderShop() {
  if (!el) return;
  const focusId = (document.activeElement as HTMLElement | null)?.dataset?.k, still = body?.isConnected && body.dataset.tab === tab;
  if (body?.isConnected) keepPlace(body);
  clear(el); hideTip();
  const s = shape(), ctx: PageCtx = { ...s.ctx, rerender: renderShop, goto: () => {}, close: closeShop, keys: () => {} }, shards = G.save.materials[SHARD] ?? 0;
  el.className = `menu shell stall ${s.cls}`;
  body = h('main', { class: 'menu-body' + (still ? ' still' : ''), 'data-tab': tab }, stall.tabs.find((t) => t.id === tab)!.page(ctx));
  el.append(h('header', { class: 'menu-top' }, h('h1', { class: 'stall-name' }, stall.name),
    h('div', { class: 'tabs', role: 'tablist' }, stall.tabs.map((t) => h('button', { type: 'button', class: 'tab' + (t.id === tab ? ' on' : ''), 'data-nav': '', role: 'tab', 'aria-selected': String(t.id === tab), 'data-k': 'shop_' + t.id, onclick: () => turn(t.id) }, ic(t.icon), h('span', null, t.label)))),
    h('div', { class: 'purse', 'data-k': 'purse' }, h('span', null, h('b', null, int(G.save.silver)), h('small', null, 'silver')), shards ? h('span', null, h('b', null, int(shards)), h('small', null, 'shards')) : null),
    btn([ic('back'), h('span', null, 'Leave')], closeShop, 'btn menu-close', { 'data-k': 'shop_leave', 'aria-label': 'Leave' })), body);
  takePlace(body);
  if (input.lastDevice === 'touch') return;
  const back = focusId ? el.querySelector<HTMLElement>(`[data-k="${focusId}"]:not([disabled])`) : null;
  (back ?? body.querySelector<HTMLElement>('[data-autofocus]:not([disabled])') ?? body.querySelector<HTMLElement>('[data-nav]:not([disabled])'))?.focus({ preventScroll: true });
}
