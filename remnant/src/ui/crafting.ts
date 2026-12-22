// Pack, Crafting, and Dov's Forge tab: what can be made now stands first; beside it what it costs and what is carried.
import { G, flag } from '../game/ctx';
import { ITEMS } from '../game/data';
import { payMaterials, makeItem, addMaterial, derive } from '../game/state';
import { SHARD, stow } from '../game/economy';
import { ELIXIRS, type ElixirId } from '../game/elixirs';
import { restRecipes } from '../game/settlement';
import { sfx } from '../audio/audio';
import { h } from './dom';
import { int, count } from '../core/fmt';
import { ic, primary, row, strip } from './kit';
import { listPage, dock, type PageCtx } from './page';

/** `many`: it stacks, so more than one can be made at a press. */
interface Recipe { id: string; name: string; desc: string; cost: Record<string, number>; forge: boolean; make: () => void; icon: string; many?: boolean; shut?: () => string | null }

/** Elixirs brewed from salvage, for those who would rather not pay Ilan. */
const BREWS: { id: ElixirId; cost: Record<string, number> }[] = [
  { id: 'might', cost: { sentinel_steel: 1, veil_shard: 3 } },
  { id: 'warding', cost: { iron_scrap: 4, veil_shard: 2 } },
  { id: 'swiftness', cost: { veil_shard: 4, iron_scrap: 1 } },
  { id: 'focus', cost: { covenant_fragment: 1, veil_shard: 1 } },
  { id: 'insight', cost: { veil_shard: 3, iron_scrap: 2 } },
];
const VIALS = 6;

function recipes(): Recipe[] {
  const s = G.save;
  const give = (id: string) => () => { const it = makeItem(id); s.inventory.push(it); G.ui.itemGet(it); };
  return [
    { id: 'frag', name: 'Purify Veil Shards', desc: 'Five Veil Shards burn clean into one Covenant Fragment.', cost: { veil_shard: 5 }, forge: false, icon: 'fragment', many: true, make: () => addMaterial(s, 'covenant_fragment', 1) },
    { id: 'vial', name: 'Balm Vial', desc: `One more Balm charge for good, up to ${VIALS}.`, cost: { covenant_fragment: 2, silver: 40 }, forge: false, icon: 'vial', shut: () => (s.balmMax >= VIALS ? `At most ${VIALS} vials` : null), make: () => { s.balmMax++; s.balm++; } },
    { id: 'visor', name: 'Sentinel\'s Visor', desc: 'A helm of purified Sentinel steel. Defense, poise and Endurance.', cost: { sentinel_steel: 3, iron_scrap: 2, silver: 60 }, forge: true, icon: 'helm', make: give('sentinel_helm') },
    { id: 'plate', name: 'Bulwark Plate', desc: 'Black plate with gold seams. Heavy protection and health.', cost: { sentinel_steel: 5, iron_scrap: 4, covenant_fragment: 1, silver: 150 }, forge: true, icon: 'armor', make: give('bulwark_plate') },
    { id: 'sigil', name: 'Sigil of the Sentinel', desc: 'A relic that strengthens every Echo near you.', cost: { sentinel_steel: 2, covenant_fragment: 2 }, forge: true, icon: 'sigil', make: give('sentinel_sigil') },
    { id: 'blade', name: 'Covenant Blade', desc: 'Reforge a blade around light from the relic. Epic sword with crit and ability power.', cost: { covenant_fragment: 4, iron_scrap: 4, silver: 120 }, forge: true, icon: 'sword', shut: () => (flag('relic_taken') ? null : 'After the relic'), make: give('covenant_blade') },
    // Salvage put to work: Relic Shards for Ilan's curios, and elixirs brewed in the field.
    { id: 'shard', name: 'Fuse a Relic Shard', desc: 'Three Covenant Fragments and Sentinel steel, fused into the shard Ilan asks for his featured curios.', cost: { covenant_fragment: 3, sentinel_steel: 2 }, forge: true, icon: 'shard', many: true, make: () => addMaterial(s, SHARD, 1) },
    ...BREWS.map((b): Recipe => ({ id: 'brew_' + b.id, name: 'Brew: ' + ELIXIRS[b.id].name, desc: ELIXIRS[b.id].desc + ' Kept in your pack; five minutes once drunk.', cost: b.cost, forge: false, icon: 'flask', many: true, make: () => { stow(s, 'elixir_' + b.id); } })),
    // The settlement's forge adds its own work (empty anywhere else).
    ...restRecipes(),
  ];
}

const have = (k: string) => (k === 'silver' ? G.save.silver : G.save.materials[k] ?? 0);
export const costName = (k: string) => (k === 'silver' ? 'Silver' : ITEMS[k].name);
/** What a thing costs, against what is carried. */
export function costTable(cost: Record<string, number>, n = 1) {
  return h('table', { class: 'cmp cost' }, h('tr', null, h('th', null, 'It takes'), h('th', null, 'needs'), h('th', null, 'have')),
    Object.entries(cost).filter(([, v]) => v > 0).map(([k, v]) => h('tr', { 'data-cost': k }, h('td', null, costName(k)), h('td', null, int(v * n)), h('td', { class: have(k) >= v * n ? '' : 'loss' }, int(have(k))))));
}
/** The first thing it is short of, in words: "Needs 3 Veil Shards". */
export function shortOf(cost: Record<string, number>) {
  const k = Object.keys(cost).find((x) => have(x) < cost[x]);
  if (!k) return null;
  const n = cost[k] - have(k), name = k === 'silver' ? 'silver' : costName(k);
  return `Needs ${int(n)} ${n > 1 && /(Shard|Fragment|Core)$/.test(name) ? name + 's' : name}`;
}
const most = (cost: Record<string, number>) => Math.floor(Math.min(...Object.entries(cost).map(([k, v]) => have(k) / v)));

let on: string | null = null, amount = 1;
const AMOUNTS: [number, string][] = [[1, '1'], [5, '5'], [10, '10'], [999, 'All']];
export function craftingPage(c: PageCtx, forge = false) {
  const atForge = forge || G.world.room.id === 'sanctuary', s = G.save;
  const no = (r: Recipe) => r.shut?.() ?? (r.forge && !atForge ? 'At Dov\'s forge' : shortOf(r.cost)), rank = (r: Recipe) => (!no(r) ? 0 : r.shut?.() ? 3 : r.forge && !atForge ? 2 : 1);
  const list = recipes().sort((a, b) => rank(a) - rank(b)), sel = list.find((r) => r.id === on) ?? list[0], off = no(sel), n = sel.many ? Math.max(1, Math.min(amount, most(sel.cost))) : 1;
  return listPage({
    head: h('span', null, `${list.filter((r) => !no(r)).length} of ${list.length} can be made now`),
    rows: list.map((r) => { const why = no(r); return row({ k: 'recipe_' + r.id, on: r === sel, off: !!why, go: () => { on = r.id; c.rerender(); }, lead: h('span', { class: 'tile dark' }, ic(r.icon)), name: r.name, sub: why ?? (r.many ? `Enough for ${int(most(r.cost))}` : 'Can be made') }); }),
    dock: dock(c, {
      title: sel.name, sub: sel.forge ? 'Forged by Dov' : 'Made anywhere', text: () => [h('p', null, sel.desc), sel.many && most(sel.cost) > 1 ? strip(AMOUNTS, amount, (v) => { amount = v; c.rerender(); }, 'craft_n_', 'How many') : null],
      price: () => [costTable(sel.cost, n)],
      act: [primary(n > 1 ? `Make ${int(n)}` : 'Make', () => {
        let made = 0;
        while (made < n && payMaterials(s, sel.cost)) { sel.make(); made++; }
        if (!made) return;
        sfx('loot'); G.d = derive(s); on = sel.id;
        if (sel.id === 'vial') G.ui.toast(`Balm charges: ${s.balmMax}`, 'good'); else if (sel.many) G.ui.toast(`${sel.id === 'frag' ? ITEMS.covenant_fragment.name : sel.id === 'shard' ? ITEMS[SHARD].name : sel.name.replace('Brew: ', '')}, ${count(made, 'made', 'made')}`, 'loot');
        c.rerender();
      }, { k: 'cr_' + sel.id, auto: true, off })],
    }),
  });
}
