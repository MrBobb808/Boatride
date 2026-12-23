// Pack: what is carried to be used (items, with the materials and keepsakes under them), and every piece of gear, for
// whichever hero is chosen, worn from here.
import { G } from '../game/ctx';
import { ITEMS, RARITY_COLORS, SLOT_NAMES, type ItemInst, type Slot } from '../game/data';
import { derive } from '../game/state';
import { PACK, packCount, usePack, readers, BALM_CAP } from '../game/economy';
import { ELIXIRS, elixirOn, elixirLeft } from '../game/elixirs';
import { sfx } from '../audio/audio';
import { h } from './dom';
import { int, count } from '../core/fmt';
import { ic, loz, primary, button, row, strip, details } from './kit';
import { gearDock, worth, change, SLOT_ICON, type HeroDef } from './heroPages';
import { HEROES, heroInPlay } from './heroes';
import { itemSub, tile } from './itemView';
import { listPage, dock, filters, group, type PageCtx } from './page';

/** A bag, a book, a bottle: anything that is counted and not worn. */
const thing = (icon: string, color?: string) => h('span', { class: 'tile dark', style: color ? `color:${color}` : undefined }, ic(icon));
export const materials = () => Object.entries(G.save.materials).filter(([id, n]) => n > 0 && ITEMS[id]);

let item: string | null = null;
export function itemsPage(c: PageCtx) {
  const s = G.save, use = Object.keys(PACK).filter((id) => packCount(s, id) > 0), mats = materials().map(([id]) => id), keys = s.keyItems.filter((id, i) => ITEMS[id] && s.keyItems.indexOf(id) === i), ex = elixirOn(s);
  const all = [...use, ...mats, ...keys], sel = all.includes(item!) ? item! : all[0], num = (id: string) => (PACK[id] && use.includes(id) ? packCount(s, id) : mats.includes(id) ? s.materials[id] : 1);
  const look = (id: string) => (use.includes(id) ? { name: PACK[id].name, icon: PACK[id].icon, color: PACK[id].color } : { name: ITEMS[id].name, icon: ITEMS[id].icon, color: RARITY_COLORS[ITEMS[id].rarity] });
  const line = (id: string) => { const l = look(id); return row({ k: 'item_' + id, on: id === sel, go: () => { item = id; c.rerender(); }, attrs: { 'data-pack': use.includes(id) ? id : undefined }, lead: thing(l.icon, l.color), name: l.name, side: keys.includes(id) ? null : int(num(id)) }); };
  const spend = (id: string, hero?: string) => {
    const said = usePack(s, id, hero);
    if (!said) { G.ui.toast(id === 'balm_vial' ? `You already carry ${BALM_CAP} Balm charges.` : 'Not now.'); return; }
    sfx('uiConfirm'); G.ui.toast(said, 'good');
    G.d = derive(s); G.world.autosave(true); c.rerender();
  };
  const read = (id: string) => { const close = details(`Who reads the ${PACK[id].name}?`, [h('p', null, PACK[id].desc), h('div', { class: 'choice', style: 'margin-top:12px' }, readers(s).map((r) => button([HEROES.find((H) => H.id === r.id)?.face?.() ?? ic('heroes'), r.name], () => { close(); spend(id, r.id); }, { k: `use_${id}_${r.id}`, auto: r.id === heroInPlay().id })))], 'reader_card'); };
  const page = listPage({
    head: ex ? h('span', { class: 'gain', 'data-k': 'pack_elixir' }, `${ELIXIRS[ex].name}, ${count(Math.ceil(elixirLeft(s) / 60), 'minute')} left`) : null,
    rows: [use.length ? group('To use') : null, ...use.map(line), mats.length ? group('Materials') : null, ...mats.map(line), keys.length ? group('Keepsakes') : null, ...keys.map(line)],
    empty: [h('p', null, 'Nothing yet. Elixirs, Balm vials, tomes, satchels and materials wait here until you use them.'), button('Visit the store', () => c.goto('store'), { k: 'pack_store' })],
    dock: !sel ? null : (() => {
      const u = use.includes(sel), l = look(sel), P = PACK[sel];
      return dock(c, {
        title: l.name, sub: u ? 'To use' : keys.includes(sel) ? 'Keepsake' : 'Material', side: keys.includes(sel) ? null : [h('span', { class: 'fig' }, int(num(sel))), h('span', { class: 'sub' }, 'carried')],
        text: () => [h('p', null, u ? P.desc : ITEMS[sel].desc), !u && ITEMS[sel].lore ? h('p', { class: 'verse' }, ITEMS[sel].lore) : null],
        act: u ? [primary(P.verb, () => (P.hero && readers(s).length > 1 ? read(sel) : spend(sel)), { k: 'use_' + sel, auto: true, off: sel === 'balm_vial' && s.balmMax >= BALM_CAP ? `${BALM_CAP} at most` : null })] : mats.includes(sel) ? [button('Open Crafting', () => c.goto('crafting'), { k: 'item_craft', cls: 'wide' })] : undefined,
      });
    })(),
  });
  return page;
}

let who: string | null = null, slotOn = 'all', piece: string | null = null;
/** The pack was opened anew: Gear shows the hero in play. */
export const gearOpened = () => { who = null; piece = null; };
export function gearPage(c: PageCtx) {
  const s = G.save, H: HeroDef = HEROES.find((x) => x.id === who) ?? heroInPlay(), worn = H.worn();
  if (slotOn !== 'all' && !H.slots.includes(slotOn as Slot)) slotOn = 'all';
  const mine = s.inventory.filter((it) => H.slots.includes(ITEMS[it.id]?.slot as Slot)), slot = (it: ItemInst) => ITEMS[it.id].slot as Slot, list = mine.filter((it) => slotOn === 'all' || slot(it) === slotOn);
  const by = new Map<string, number>();
  for (const sl of H.slots) if (slotOn === 'all' || sl === slotOn) for (const [uid, v] of worth(H, sl, mine.filter((it) => slot(it) === sl && !H.barred?.(it.uid)))) by.set(uid, v);
  const on = (it: ItemInst) => worn[slot(it)] === it.uid, order = H.slots as readonly string[];
  list.sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew) || order.indexOf(slot(a)) - order.indexOf(slot(b)) || Number(on(b)) - Number(on(a)) || (by.get(b.uid) ?? -1) - (by.get(a.uid) ?? -1));
  const sel = list.find((it) => it.uid === piece) ?? list[0], news = mine.filter((it) => it.isNew).length;
  const wearer = (it: ItemInst) => HEROES.find((x) => x !== H && Object.values(x.worn()).includes(it.uid))?.name;
  return listPage({
    side: filters([{ id: 'all', label: 'All', icon: 'modes', n: news }, ...H.slots.map((sl) => ({ id: sl, label: SLOT_NAMES[sl], icon: SLOT_ICON[sl] }))], slotOn, (id) => { slotOn = id; piece = null; c.rerender(); }, 'gear_slot_', 'Slots'),
    head: [h('span', null, count(list.length, 'piece')), HEROES.length > 1 ? strip(HEROES.map((x): [string, string] => [x.id, x.name]), H.id, (id) => { who = id; piece = null; c.rerender(); }, 'gear_who_', 'Whose gear') : null], cls: 'gears',
    rows: list.map((it) => row({ k: 'gear_' + it.uid, on: it === sel, go: () => { piece = it.uid; it.isNew = false; c.rerender(); }, lead: tile(it), name: [ITEMS[it.id].name, it.plus ? h('small', null, ` +${it.plus}`) : null],
      sub: [it.isNew ? h('span', { class: 'new' }, loz(), 'New, ') : null, ...(on(it) ? [ic('check', 'tick'), 'Worn'] : wearer(it) ? [`Worn by ${wearer(it)}`] : [itemSub(it)])] as Node[], side: on(it) || !by.has(it.uid) ? null : change(by.get(it.uid)!) })),
    empty: `Nothing for ${H.name} here yet. Chests, foes and Ilan's stall may have something.`, scroll: H.id + slotOn,
    dock: !sel ? null : H.barred?.(sel.uid) ? dock(c, { title: ITEMS[sel.id].name, sub: `Worn by ${wearer(sel) ?? 'Elior'}`, text: () => [h('p', null, `It is Elior's while he wears it. Take it off him to give it to ${H.name}.`)] })
      : gearDock(H, c, sel, slot(sel), by.get(sel.uid) ?? 0, (uid) => { if (!H.wear(slot(sel), uid)) return false; sfx('uiConfirm'); H.changed(true); c.rerender(); return true; }),
  });
}
