// Ilan's store and what is parted with (game/economy.ts): Buy, Sell and Buy back, at his stall and from Pack, Store;
// and Dov's Dismantle, which is the same list with twice the salvage and no silver. Pieces are ticked, and go together.
import { G } from '../game/ctx';
import { ITEMS, RARITY_COLORS, RARITY_NAMES, SLOT_NAMES, type ItemInst, type Slot } from '../game/data';
import { derive, itemMods } from '../game/state';
import { storeOffers, buyOffer, storeBlocked, OFFER_KINDS, SHARD, keepReason, sellPrice, salvageOf, sellItem, dismantleItem, junk, junkBelow, buyback, BUYBACK, needsConfirm, canBuyBack, buyBack, type Offer, type OfferKind } from '../game/economy';
import { restStock } from '../game/settlement';
import { ELIXIRS, elixirOn, elixirLeft } from '../game/elixirs';
import { LEGENDS, teaches } from '../game/legendary';
import { ROMAN, rankText, teachLine } from '../game/legendRanks';
import { sfx } from '../audio/audio';
import { h } from './dom';
import { int, count, span } from '../core/fmt';
import { ic, pips, primary, button, row, strip, compare, twice } from './kit';
import { itemSub, legendLine, modLines, perkLine, rarityStyle, tile } from './itemView';
import { changes } from './statTips';
import { costTable, shortOf } from './crafting';
import { fitsOn } from './heroes';
import { worth, change, type HeroDef } from './heroPages';
import { listPage, dock, filters, type Filter, type Kid, type PageCtx } from './page';

/** The kinds in a word each, for the narrow column; the list's head has the whole name. */
const KIND: Record<OfferKind, [string, string]> = { rest: ['Caravan', 'journey'], featured: ['Featured', 'star'], supply: ['Supplies', 'scrap'], elixir: ['Elixirs', 'flask'], gear: ['Arms', 'sword'], tome: ['Tomes', 'book'], cape: ['Capes', 'mantle'], surprise: ['Curiosity', 'pack'] };
/** The time until the stock turns over, at the player's own midnight. */
function untilTomorrow() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return span(Math.max(60, (next.getTime() - now.getTime()) / 1000));
}

let kind: OfferKind | null = null, offer: string | null = null;
/** A stall was opened: the caravans' wares first where there are any, else what is featured. */
export function storeOpened() { kind = null; offer = null; ticked.clear(); }

export function buyPage(c: PageCtx, atStall: boolean, lead?: Kid) {
  const s = G.save, offers = storeOffers(s, atStall ? restStock() : []), kinds = OFFER_KINDS.filter((k) => offers.some((o) => o.kind === k.id));
  if (!kinds.some((k) => k.id === kind)) kind = kinds[0].id;
  const list = offers.filter((o) => o.kind === kind), sel = list.find((o) => o.key === offer) ?? list.find((o) => !o.closed) ?? list[0], ex = elixirOn(s);
  const cost = (o: Offer) => ({ silver: o.silver, ...(o.shards ? { [SHARD]: o.shards } : {}) }), lookOf = (o: Offer) => (o.item ? tile(o.item) : h('span', { class: 'tile', style: `color:${o.color ?? RARITY_COLORS[o.rarity]}` }, ic(o.icon)));
  return listPage({
    side: filters(kinds.map((k) => ({ id: k.id, label: KIND[k.id][0], icon: KIND[k.id][1] })), kind!, (id) => { kind = id as OfferKind; offer = null; c.rerender(); }, 'kind_', 'Kinds of wares'), scroll: kind!, cls: 'store',
    head: [lead, h('span', null, kind === 'featured' ? `New wares in ${untilTomorrow()}` : OFFER_KINDS.find((k) => k.id === kind)!.label), ex && kind === 'elixir' ? h('span', { class: 'gain', 'data-k': 'elixir_on' }, `${ELIXIRS[ex].name}, ${count(Math.ceil(elixirLeft(s) / 60), 'minute')} left`) : null],
    rows: list.map((o) => row({ k: 'offer_' + o.key, on: o === sel, off: !!o.closed, go: () => { offer = o.key; c.rerender(); }, attrs: { 'data-offer': o.key, 'data-silver': String(o.silver), 'data-shards': String(o.shards ?? 0) }, lead: lookOf(o), name: o.name,
      sub: o.closed ?? (o.item ? RARITY_NAMES[o.item.rarity] : null), side: o.closed ? null : [h('span', { class: s.silver >= o.silver ? '' : 'loss' }, int(o.silver)), h('small', { class: o.shards && (s.materials[SHARD] ?? 0) < o.shards ? 'loss' : '' }, o.shards ? count(o.shards, 'shard') : 'silver')] })),
    dock: dock(c, {
      title: sel.name, sub: sel.item ? [h('span', { style: rarityStyle(sel.item.rarity) }, pips(sel.item.rarity)), `${RARITY_NAMES[sel.item.rarity]} ${SLOT_NAMES[ITEMS[sel.item.id].slot as Slot].toLowerCase()}`] : OFFER_KINDS.find((k) => k.id === sel.kind)!.label, moreK: 'offer_more',
      text: () => [sel.item ? versus(sel.item, c.short ? 3 : 5) : h('p', null, sel.why), sel.closed ? h('p', { class: 'dim' }, sel.closed) : null],
      price: sel.closed ? undefined : () => [costTable(cost(sel))],
      more: sel.item ? () => [h('p', null, sel.why), h('div', null, modLines(itemMods(sel.item!))), versus(sel.item!, 99), legendLine(sel.item!), perkLine(sel.item!)] : undefined,
      act: [primary('Buy', () => {
        const said = buyOffer(s, sel);
        if (!said) return;
        sfx('loot');
        if (!sel.item && sel.kind !== 'gear') G.ui.toast(said, 'good');
        G.d = derive(s); c.rerender();
      }, { k: 'buy_' + sel.key, auto: true, off: sel.closed ? (/^Sold/.test(sel.closed) ? 'Sold' : 'Not now') : shortOf(cost(sel)) })],
    }),
  });
}
/** A piece against what the hero in play wears there. */
function versus(it: ItemInst, most: number) {
  const H = fitsOn(it), slot = ITEMS[it.id].slot as Slot;
  if (!H) return null;
  // The piece is not in the pack: it is set beside what is there for the sum, and taken out again.
  G.save.inventory.push(it);
  try { return compare(`On ${H.name}`, changes(H.numbers(), H.withGear(slot, it.uid)), most, 'offer_versus'); } finally { G.save.inventory.pop(); }
}

/** Kinds of gear, a hero's and another's of the same sort under one word. */
const SORTS: (Filter & { slots: string[] })[] = [
  { id: 'all', label: 'All', icon: 'modes', slots: [] },
  { id: 'arms', label: 'Weapons', icon: 'sword', slots: ['weapon', 'bow', 'dagger', 'quiver'] },
  { id: 'head', label: 'Head', icon: 'helm', slots: ['helm', 'hood'] },
  { id: 'body', label: 'Body', icon: 'armor', slots: ['armor', 'garb'] },
  { id: 'hands', label: 'Hands', icon: 'gauntlet', slots: ['gauntlets'] },
  { id: 'feet', label: 'Feet', icon: 'boot', slots: ['boots'] },
  { id: 'charms', label: 'Charms', icon: 'ring', slots: ['relic', 'ring', 'amulet', 'charm'] },
];
export const isGear = (it: ItemInst) => !!ITEMS[it.id] && !['material', 'key', 'consumable'].includes(ITEMS[it.id].slot);
export const sorts = (on: string, set: (id: string) => void, k: string, also: Filter[] = []) => filters([...SORTS, ...also], on, set, k, 'Kinds of gear');
export const ofSort = (sort: string) => { const slots = SORTS.find((x) => x.id === sort)?.slots ?? []; return (it: ItemInst) => isGear(it) && (!slots.length || slots.includes(ITEMS[it.id].slot)); };

/** How each piece would serve a hero whose kind it is, against what he wears there (as the hero pages reckon it). */
function serves(pieces: ItemInst[]) {
  const by = new Map<string, number>(), kinds = new Map<string, { H: HeroDef; slot: Slot; list: ItemInst[] }>();
  for (const it of pieces) { const H = fitsOn(it), slot = ITEMS[it.id].slot as Slot; if (!H) continue; const k = H.id + slot; if (!kinds.has(k)) kinds.set(k, { H, slot, list: [] }); kinds.get(k)!.list.push(it); }
  for (const { H, slot, list } of kinds.values()) for (const [uid, v] of worth(H, slot, list)) by.set(uid, v);
  return by;
}

const ticked = new Set<string>();
let sort = 'all', back = 0;
/** Selling (silver and salvage, with buy back) or dismantling (twice the salvage, no silver). What is worn, locked or a
 * keepsake is not here. */
export function partPage(c: PageCtx, dismantle: boolean, lead?: Kid) {
  const s = G.save, free = s.inventory.filter((it) => isGear(it) && !keepReason(s, it));
  if (dismantle && sort === 'back') sort = 'all';
  const side = sorts(sort, (id) => { sort = id; c.rerender(); }, 'part_', dismantle || !buyback.length ? [] : [{ id: 'back', label: 'Buy back', icon: 'back', n: buyback.length }]);
  if (sort === 'back') return backPage(c, side, lead);
  const by = serves(free), list = free.filter(ofSort(sort)).sort((a, b) => (by.get(a.uid) ?? 0) - (by.get(b.uid) ?? 0) || a.rarity - b.rarity || a.plus - b.plus);
  for (const uid of ticked) if (!free.some((it) => it.uid === uid)) ticked.delete(uid);
  const chosen = free.filter((it) => ticked.has(it.uid)), spare = junk(s);
  const mats: Record<string, number> = {}; for (const it of chosen) for (const [k, n] of Object.entries(salvageOf(it, dismantle))) mats[k] = (mats[k] ?? 0) + n;
  const silver = dismantle ? 0 : chosen.reduce((n, it) => n + sellPrice(it), 0), verb = dismantle ? 'Dismantle' : 'Sell', one = chosen.length === 1 ? chosen[0] : null;
  // What goes for good asks twice: anything dismantled, a sale of Rare or better, and one that buy back could not hold.
  const asks = dismantle || chosen.length > BUYBACK || chosen.some((it) => needsConfirm(it) || it.legend);
  const kinds = [...RARITY_NAMES.keys()].reverse().map((r): [number, number] => [r, chosen.filter((it) => it.rarity === r).length]).filter(([, n]) => n), top = kinds.length ? RARITY_NAMES[kinds[0][0]] : '', unseen = chosen.filter((it) => !list.includes(it)).length;
  const part = () => {
    let got = 0; const said: string[] = [];
    for (const it of chosen) {
      const rank = teaches(s, it);
      if (!(dismantle ? dismantleItem(s, it) : sellItem(s, it))) continue;
      got++; if (rank) said.push(rank === 1 ? `${LEGENDS[it.legend!].name} is written in the Codex. Dov can imprint it.` : `${LEGENDS[it.legend!].name} deepens to rank ${ROMAN[rank]}: ${rankText(it.legend!, rank)}`);
    }
    ticked.clear();
    if (!got) return;
    sfx(dismantle ? 'hitMetal' : 'pickup');
    G.ui.toast(dismantle ? `${count(got, 'piece')} dismantled` : `Sold ${count(got, 'piece')} for ${int(silver)} silver`, 'loot');
    if (said.length) { sfx('loot'); for (const t of said.slice(0, 3)) G.ui.toast(t, 'good'); }
    G.d = derive(s); c.rerender();
  };
  const all = chosen.length ? `${verb} ${int(chosen.length)}` : verb, k = dismantle ? 'dis_go' : 'sell_go';
  const untick = () => button('Clear', () => { ticked.clear(); c.rerender(); }, { k: 'part_clear' });
  const rule = () => h('div', null, h('p', { class: 'dim' }, 'Junk is spare gear up to:'), strip([0, 1, 2, 3].map((r): [number, string] => [r, RARITY_NAMES[r]]), junkBelow(s), (r) => { (s.store ??= {}).junk = r; c.rerender(); }, 'junk_', 'What counts as junk'), h('p', { class: 'dim' }, 'Untempered and without a power, where something as rare is worn.'));
  const teach = chosen.filter((it) => it.legend && LEGENDS[it.legend]);
  return listPage({
    side, scroll: sort, cls: 'part',
    head: [lead, h('span', null, `${count(list.length, 'piece')}, weakest first`), button(spare.length ? `Choose junk, ${int(spare.length)}` : 'No junk', () => { for (const it of spare) ticked.add(it.uid); c.rerender(); }, { k: 'choose_junk', off: spare.length ? null : 'No junk' })],
    rows: list.map((it) => { const yes = ticked.has(it.uid); return row({ k: (dismantle ? 'dis_' : 'sell_') + it.uid, on: yes, go: () => { if (yes) ticked.delete(it.uid); else ticked.add(it.uid); c.rerender(); },
      lead: [h('span', { class: 'tickbox' + (yes ? ' on' : '') }, yes ? ic('check') : null), tile(it)] as unknown as Node, name: [ITEMS[it.id].name, it.plus ? h('small', null, ` +${it.plus}`) : null], sub: itemSub(it) === RARITY_NAMES[it.rarity] ? RARITY_NAMES[it.rarity] : `${RARITY_NAMES[it.rarity]}, ${itemSub(it)}`,
      side: dismantle ? change(by.get(it.uid) ?? 0) : [int(sellPrice(it)), change(by.get(it.uid) ?? 0)] }); }),
    empty: free.length ? 'Nothing of this kind to part with.' : 'Nothing to part with. What is worn, locked or a keepsake stays with you.',
    dock: dock(c, {
      title: one ? [ITEMS[one.id].name, one.plus ? h('small', null, ` +${one.plus}`) : null] : chosen.length ? `${int(chosen.length)} chosen` : dismantle ? 'Dismantle' : 'Sell', sub: one ? (itemSub(one) === top ? top : `${top}, ${itemSub(one)}`) : kinds.length ? kinds.slice(0, 3).map(([r, n]) => `${int(n)} ${RARITY_NAMES[r]}`).join(', ') : null, side: silver ? [h('span', { class: 'fig' }, int(silver)), h('span', { class: 'sub' }, 'silver')] : null, moreK: 'part_more',
      text: () => (chosen.length ? [unseen ? h('p', { class: 'loss', 'data-k': 'part_unseen' }, `${one ? 'It is' : `${int(unseen)} of them ${unseen === 1 ? 'is' : 'are'}`} not in the list beside this.`) : null, one ? perkLine(one) : null, h('div', null, h('p', { class: 'dim' }, 'You get'), Object.entries(mats).map(([id, n]) => h('div', { class: 'kv2', 'data-got': id }, h('span', null, ITEMS[id].name), h('span', null, h('b', { class: 'gain' }, '+' + int(n)), h('small', null, ` have ${int(s.materials[id] ?? 0)}`))))),
          ...teach.slice(0, 2).map((it) => h('p', { class: teaches(s, it) ? 'gain' : 'dim', 'data-k': 'teach_' + it.uid }, h('b', null, `${LEGENDS[it.legend!].name}. `), teachLine(s, it))), teach.length > 2 ? h('p', { class: 'dim' }, `And ${count(teach.length - 2, 'more power')}.`) : null]
        : [h('p', null, dismantle ? 'Dov breaks gear down for twice the salvage of a sale, and no silver.' : 'Silver and salvage for each piece. Epic and better also give Relic Shards.'), rule(), h('p', { class: 'dim' }, 'Beside each piece: how it would serve against what is worn. What is worn, locked or a keepsake is not shown.')]),
      act: [asks && chosen.length ? twice(all, one ? `${verb.toLowerCase()} this ${top} piece` : `${verb.toLowerCase()} ${int(chosen.length)}, up to ${top}`, part, { k, cls: 'go', auto: true }) : primary(all, part, { k, auto: true, off: chosen.length ? null : 'Tick a piece' }), chosen.length && !c.mini ? untick() : null],
      also: chosen.length && c.mini ? () => [untick()] : undefined,
    }),
  });
}

/** The last ten sales. */
function backPage(c: PageCtx, side: HTMLElement, lead?: Kid) {
  const s = G.save; back = Math.min(back, buyback.length - 1);
  const sale = buyback[back];
  if (!sale) { sort = 'all'; return listPage({ side, rows: [], empty: 'Nothing sold since the game was opened. The last ten sales wait here until it is closed.', dock: null }); }
  const cost = { silver: sale.silver, ...sale.mats };
  return listPage({ side, scroll: 'back', cls: 'part', head: [lead, h('span', null, 'Kept until the game is closed')],
    rows: buyback.map((x, i) => row({ k: 'back_' + i, on: i === back, go: () => { back = i; c.rerender(); }, lead: tile(x.it), name: [ITEMS[x.it.id].name, x.it.plus ? h('small', null, ` +${x.it.plus}`) : null], sub: itemSub(x.it), side: [int(x.silver), h('small', null, 'silver')] })),
    dock: dock(c, { title: ITEMS[sale.it.id].name, sub: RARITY_NAMES[sale.it.rarity], text: () => [h('p', null, 'The salvage goes back with the silver.')], price: () => [costTable(cost)],
      act: [primary('Buy back', () => { if (buyBack(s, sale)) { sfx('loot'); c.rerender(); } }, { k: 'back_go', auto: true, off: canBuyBack(s, sale) ? null : shortOf(cost) ?? 'Not now' })] }) });
}

let page: 'buy' | 'sell' = 'buy';
/** Pack, Store: Buy and Sell from anywhere outside a fight. */
export function storePage(c: PageCtx) {
  const no = storeBlocked();
  if (no) return listPage({ rows: [], empty: `${no} The store opens here once you are clear of danger, or at Ilan's stall.`, dock: null });
  const lead = strip([['buy', 'Buy'], ['sell', 'Sell']], page, (v) => { page = v as typeof page; c.rerender(); }, 'store_', 'Buy or sell');
  return page === 'buy' ? buyPage(c, false, lead) : partPage(c, false, lead);
}
