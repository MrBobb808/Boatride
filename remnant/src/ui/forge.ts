// Dov's own work on a piece: Temper (a step stronger), Imprint (a power from the Codex) and Reforge (one line rolled
// again, never worse). Dismantling is trade.ts, and what he makes from materials crafting.ts.
import { G } from '../game/ctx';
import { ITEMS, RARITY_NAMES, type ItemInst } from '../game/data';
import { derive, itemMods, isWorn, upgradeCost, MAX_PLUS, payMaterials } from '../game/state';
import { SHARD } from '../game/economy';
import { LEGENDS, imprintCost, imprintable, imprint } from '../game/legendary';
import { ROMAN, rankedName } from '../game/legendRanks';
import { reforge, reforgeCost, lineRange, lineAt, betterChance, REFORGE_SHARD } from '../game/reforge';
import { sfx } from '../audio/audio';
import { h } from './dom';
import { int, pct, count } from '../core/fmt';
import { ic, pips, primary, button, row, twice, compare } from './kit';
import { itemSub, lineChanges, modText, rankLines, rarityStyle, tile } from './itemView';
import { costTable, shortOf } from './crafting';
import { wearerOf, HEROES } from './heroes';
import { isGear, ofSort, sorts } from './trade';
import { listPage, dock, type PageCtx } from './page';

const names = (it: ItemInst) => [ITEMS[it.id].name, it.plus ? h('small', null, ` +${it.plus}`) : null];
const worn = (it: ItemInst) => { const H = wearerOf(it.uid); return H ? (HEROES.length > 1 ? `Worn by ${H.name}` : 'Worn') : null; };
const kindOf = (it: ItemInst) => [h('span', { style: rarityStyle(it.rarity) }, pips(it.rarity)), [RARITY_NAMES[it.rarity], worn(it)?.replace('Worn', 'worn')].filter(Boolean).join(', ')];
/** What is worn first, then the finest. */
const finest = (a: ItemInst, b: ItemInst) => Number(isWorn(G.save, b.uid)) - Number(isWorn(G.save, a.uid)) || b.rarity - a.rarity || (b.lootPower ?? 0) - (a.lootPower ?? 0);
let sort = 'all';
const side = (c: PageCtx, k: string) => sorts(sort, (id) => { sort = id; c.rerender(); }, k);

// ---------------------------------------------------------------- Temper

let tempering: string | null = null, finished = false;
export function temperPage(c: PageCtx) {
  const s = G.save, gear = s.inventory.filter(ofSort(sort)).sort(finest), todo = gear.filter((it) => it.plus < MAX_PLUS), done = gear.filter((it) => it.plus >= MAX_PLUS);
  const list = finished ? [...todo, ...done] : todo, sel = list.find((it) => it.uid === tempering) ?? list[0];
  return listPage({
    side: side(c, 'temper_'), scroll: sort,
    head: [h('span', null, `${int(todo.length)} to temper`), done.length ? button(finished ? 'Hide finished' : `Show finished, ${int(done.length)}`, () => { finished = !finished; c.rerender(); }, { k: 'temper_done' }) : null],
    rows: list.map((it) => { const full = it.plus >= MAX_PLUS, short = full ? null : shortOf(upgradeCost(it)); return row({ k: 'temper_' + it.uid, on: it === sel, go: () => { tempering = it.uid; c.rerender(); }, lead: tile(it), name: names(it), sub: worn(it) ?? itemSub(it), side: full ? h('small', null, 'Finished') : short ? h('small', null, `+${it.plus + 1}`) : h('small', { class: 'gain' }, ic('up', 'in'), `+${it.plus + 1}`) }); }),
    empty: done.length ? 'Every piece here is fully tempered.' : 'No gear to temper yet.',
    dock: !sel ? null : (() => {
      const cost = upgradeCost(sel), full = sel.plus >= MAX_PLUS;
      return dock(c, {
        title: names(sel), sub: kindOf(sel), text: () => [full ? h('p', null, 'Fully tempered.') : compare(`At +${sel.plus + 1}`, lineChanges(itemMods(sel), itemMods({ ...sel, plus: sel.plus + 1 })), c.short ? 3 : 5),
          !full && ITEMS[sel.id].family && sel.plus < 3 && !c.short ? h('p', { class: 'dim' }, 'A weapon begins to glow at +3, and burns with white fire at +5.') : null],
        price: full ? undefined : () => [costTable(cost)],
        act: [primary(`Temper to +${sel.plus + 1}`, () => { if (!payMaterials(s, cost)) return; sel.plus++; tempering = sel.uid; if (sel.plus >= MAX_PLUS) finished = true; sfx('hitMetal'); sfx('loot'); G.d = derive(s); c.rerender(); }, { k: 'tmp_' + sel.uid, auto: true, off: full ? 'Finished' : shortOf(cost) })],
      });
    })(),
  });
}

// ---------------------------------------------------------------- Imprint

let power: string | null = null, onto: string | null = null, choosing: 'power' | 'piece' = 'power';
export const forgeOpened = () => { choosing = 'power'; sort = 'all'; finished = false; };
const WHOSE: Record<string, string> = { both: 'any hero\'s gear', tirzah: 'Tirzah\'s gear', uri: 'Uri\'s and Elior\'s kinds of gear, and acts while Uri wears it', barak: 'Barak\'s and Elior\'s kinds of gear, and acts while Barak wears it', elior: 'Elior\'s gear' };
export function imprintPage(c: PageCtx) {
  const s = G.save, codex = (s.codex ?? []).filter((k) => LEGENDS[k]);
  if (!codex.length) return listPage({ k: 'codex_empty', rows: [], empty: 'Your Codex is empty. Break a legendary piece down, by selling it or on Dov\'s Dismantle, and its power is written there for good. Bosses always drop such a piece; elites often do.', dock: null });
  if (!codex.includes(power!)) { power = codex[0]; choosing = 'power'; }
  const sel = power!, l = LEGENDS[sel], fit = imprintable(s, sel).sort(finest);
  if (choosing === 'power') return listPage({
    scroll: 'powers', head: h('span', null, `${count(codex.length, 'power')} learned. Choose one`),
    rows: codex.map((k) => row({ k: 'codex_' + k, on: k === sel, go: () => { power = k; onto = null; c.rerender(); }, lead: h('span', { class: 'tile dark', style: `color:${LEGENDS[k].color}` }, ic('sigil')), name: LEGENDS[k].name, sub: LEGENDS[k].desc.split('. ')[0].replace(/\.$/, '') + '.', side: h('small', null, `Rank ${ROMAN[Math.max(1, s.codexRank?.[k] ?? 1)]}`) })),
    dock: dock(c, { title: rankedName(s, sel), sub: `Goes on ${WHOSE[l.hero]}`, text: () => [h('p', null, l.desc), rankLines(sel)],
      act: [primary(`Choose a piece, ${int(fit.length)} fit`, () => { choosing = 'piece'; onto = null; c.rerender(); }, { k: 'imprint_piece', auto: true, off: fit.length ? null : 'No piece fits it' })] }),
  });
  const it = fit.find((x) => x.uid === onto) ?? fit[0];
  const back = button([ic('prev'), rankedName(s, sel)], () => { choosing = 'power'; c.rerender(); }, { k: 'imprint_back', label: 'Another power' });
  return listPage({
    scroll: 'pieces', head: [back, h('span', null, count(fit.length, 'piece') + (c.mini ? '' : ', the worn first'))],
    rows: fit.map((x) => row({ k: 'onto_' + x.uid, on: x === it, go: () => { onto = x.uid; c.rerender(); }, lead: tile(x), name: names(x), sub: x.legend && LEGENDS[x.legend] ? `Replaces ${rankedName(s, x.legend)}` : worn(x) ?? RARITY_NAMES[x.rarity] })),
    empty: 'No piece fits this power.',
    dock: !it ? null : (() => {
      const cost = imprintCost(it), bill = { silver: cost.silver, [SHARD]: cost.shards }, short = shortOf(bill);
      const go = () => { if (!imprint(s, it, sel, SHARD)) return; sfx('hitMetal'); sfx('loot'); G.ui.toast(`${l.name} is imprinted on ${ITEMS[it.id].name}`, 'good'); G.d = derive(s); choosing = 'power'; c.rerender(); };
      return dock(c, { title: names(it), sub: kindOf(it), text: () => [h('p', null, h('b', { class: 'bone' }, `${rankedName(s, sel)}. `), l.desc), it.legend && LEGENDS[it.legend] ? h('p', { class: 'loss' }, `It loses ${rankedName(s, it.legend)}.`) : null, h('p', { class: 'dim' }, 'One power on a piece. An imprinted piece teaches the Codex nothing more.')], price: () => [costTable(bill)],
        act: [short ? primary('Imprint', go, { k: 'imp_' + it.uid, off: short }) : twice('Imprint', it.legend ? 'replace its power' : 'imprint it', go, { k: 'imp_' + it.uid, cls: 'go', auto: true })] });
    })(),
  });
}

// ---------------------------------------------------------------- Reforge

let forging: { uid: string; line: number } | null = null;
/** Each piece with rolled lines; the chosen one opens on its lines, each with where it stands in its range. */
export function reforgePage(c: PageCtx) {
  const s = G.save, gear = s.inventory.filter((it) => isGear(it) && it.affixes.length && ofSort(sort)(it)).sort(finest);
  const best = (it: ItemInst) => it.affixes.reduce((b, _, i) => (betterChance(it, i) > betterChance(it, b) ? i : b), 0), it = gear.find((x) => x.uid === forging?.uid) ?? gear[0];
  const line = it ? (forging?.uid === it.uid && it.affixes[forging.line] ? forging.line : best(it)) : 0;
  const bar = (x: ItemInst, i: number) => h('span', { class: 'range' + (lineAt(x, i) >= 1 ? ' full' : '') }, h('i', { style: `width:${Math.round(lineAt(x, i) * 100)}%` }));
  const text = (x: ItemInst, i: number) => modText(x.affixes[i].key, x.affixes[i].v);
  return listPage({
    side: side(c, 'reforge_'), scroll: sort, head: h('span', null, `${count(gear.length, 'piece')} with rolled lines`),
    rows: gear.flatMap((x) => { const open = x === it, left = x.affixes.filter((_, i) => betterChance(x, i) > 0).length; return [
      row({ k: 'rf_' + x.uid, on: open, go: () => { forging = { uid: x.uid, line: best(x) }; c.rerender(); }, lead: tile(x), name: names(x), sub: worn(x) ?? RARITY_NAMES[x.rarity], side: h('small', null, left ? count(left, 'line') : 'At its best') }),
      ...(open ? x.affixes.map((_, i) => row({ k: `rf_${x.uid}_${i}`, on: i === line, go: () => { forging = { uid: x.uid, line: i }; c.rerender(); }, attrs: { 'data-line': '', 'data-chance': String(Math.round(betterChance(x, i) * 100)) }, name: text(x, i), sub: bar(x, i), side: betterChance(x, i) > 0 ? [pct(Math.round(betterChance(x, i) * 100) / 100), h('small', null, 'to better')] : h('small', null, 'at its best') })) : [])]; }),
    empty: 'No piece with a rolled line here. Rare gear and better carries them; Dov rolls one again, within its own range.',
    dock: !it ? null : (() => {
      const r = lineRange(it, it.affixes[line].key), ch = betterChance(it, line), cost = reforgeCost(it), bill = { silver: cost.silver, [REFORGE_SHARD]: cost.shards };
      return dock(c, {
        title: text(it, line), sub: ['On ', ...names(it)], side: ch > 0 ? [h('span', { class: 'fig' }, pct(Math.round(ch * 100) / 100)), h('span', { class: 'sub' }, 'to better it')] : null,
        text: () => [r ? h('div', { class: 'rangeline' }, h('span', null, int(r.lo)), bar(it, line), h('span', null, int(r.hi))) : null, h('p', null, ch > 0 ? 'He keeps the better of the old and the new. It is never made worse.' : 'It stands at the top of its range.')], price: ch > 0 ? () => [costTable(bill)] : undefined,
        act: [primary('Reforge', () => { const was = text(it, line), out = reforge(s, it, line); if (!out) return; forging = { uid: it.uid, line }; sfx('hitMetal'); G.ui.toast(out.now > out.was ? `Better: ${was} is now ${text(it, line)}` : `No better this time. It stays ${was}`, out.now > out.was ? 'good' : 'info'); G.d = derive(s); c.rerender(); }, { k: 'rf_go', auto: true, off: ch <= 0 ? 'At its best' : shortOf(bill) })],
      });
    })(),
  });
}
