// How a piece of gear is shown, wherever it is: its icon, its name, its lines, its Legendary Power and its hero line.
import { G } from '../game/ctx';
import { ITEMS, MOD_LABEL, RARITY_COLORS, RARITY_NAMES, type ItemInst, type ModKey, type WeaponFamily } from '../game/data';
import { LEGENDS, legendOf, codexRank, RANK_MAX } from '../game/legendary';
import { ROMAN, rankText, rankHeld, rankedName, teachLine } from '../game/legendRanks';
import { perkOf } from '../game/perks';
import { h } from './dom';
import { int, dec } from './fmt';
import { img } from './icons';
import { ic, type Change } from './kit';
import { MOD_TIPS } from './statTips';

const FAMILY_ICON: Record<WeaponFamily, string> = { blade: 'sword', spear: 'spear', greatsword: 'greatsword' };
export const gearIcon = (id: string) => (ITEMS[id].family ? FAMILY_ICON[ITEMS[id].family!] : ITEMS[id].icon);
export const itemIcon = (it: ItemInst | { id: string; rarity: number }) => img(gearIcon(it.id), RARITY_COLORS[it.rarity]);
export const tile = (it: ItemInst) => h('span', { class: 'tile', style: rarityStyle(it.rarity) }, ic(gearIcon(it.id)));
export const rarityStyle = (r: number) => `color:${RARITY_COLORS[r]}`;

export function itemName(it: ItemInst) {
  return ITEMS[it.id].name + (it.lootPower ? ` · Power ${it.lootPower}` : '') + (it.trialTier ? ` · Ascension ${it.trialTier}` : '') + (it.plus ? ` +${it.plus}` : '') + (it.legend && LEGENDS[it.legend] ? ` ✦ ${rankedName(G.save, it.legend)}` : '') + (perkOf(it) ? ` ◆ ${perkOf(it)!.name}` : '');
}

/** A piece's Legendary Power, as the item cards show it: its rank in the Codex and what that adds, then what breaking
 * this piece down would do. */
export function legendLine(it: ItemInst) {
  const l = legendOf(it), s = G.save;
  if (!l || !it.legend) return null;
  const r = codexRank(s, it.legend), held = rankHeld(it.legend, r);
  return h('p', { class: 'legend-line', style: `color:${l.color}`, 'data-k': 'legend_line' }, h('b', null, `${l.name}${r ? `, rank ${ROMAN[r]}` : ''}. `), l.desc, held ? ` ${held}` : null,
    h('span', { class: 'sub', style: 'margin-top:2px', 'data-k': 'legend_next' }, teachLine(s, it)));
}
/** A power's rank, what it adds, and what the next one gives: the Codex page and Dov's Imprint tab. */
export function rankLines(id: string) {
  const r = codexRank(G.save, id), held = rankHeld(id, r);
  return h('div', { 'data-k': 'rank_' + id, 'data-rank': String(r) },
    h('p', null, r ? `Rank ${ROMAN[r]} of III` : 'Not yet learned'),
    held ? h('p', { class: 'gain' }, held) : null,
    h('p', { class: 'dim' }, !r ? 'Break down a piece that carries it to learn it.' : r < RANK_MAX ? `Rank ${ROMAN[r + 1]}, from another piece broken down: ${rankText(id, r + 1)}` : 'Its deepest rank.'));
}
/** A piece's hero line (game/perks.ts), as the item cards show it. */
export function perkLine(it: ItemInst) {
  const p = perkOf(it);
  return p ? h('p', { class: 'perk-line', style: `color:${p.color}`, 'data-k': 'perk_line' }, h('b', null, `${p.name}. `), p.desc) : null;
}

/** The one line under a piece's name in a list: its power by name, else its hero line, its Ascension or its rarity. */
export function itemSub(it: ItemInst) {
  const p = perkOf(it);
  return it.legend && LEGENDS[it.legend] ? rankedName(G.save, it.legend) : p ? p.name : it.trialTier ? `Ascension ${it.trialTier}` : RARITY_NAMES[it.rarity];
}
/** What changes between two sets of a piece's own lines, for the compare table. */
export function lineChanges(now: Partial<Record<ModKey, number>>, then: Partial<Record<ModKey, number>>): Change[] {
  return (Object.keys(then) as ModKey[]).flatMap((k) => {
    const a = now[k] ?? 0, b = then[k] ?? 0, was = modText(k, a), is = modText(k, b), n = (t: string) => t.match(/[\d,.]+%?/)?.[0] ?? t;
    return was === is ? [] : [{ label: is.replace(/^\+?[\d,.]+%? /, '').replace(/^./, (x) => x.toUpperCase()), now: n(was), then: n(is), better: b > a, size: Math.abs(b - a) / Math.max(1, Math.abs(b)) }];
  });
}

/** A line as it is written, its number whole from a hundred up and with separators. */
export const modText = (k: ModKey, v: number) => MOD_LABEL[k](Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).replace(/\d{4,}/g, (n) => int(Number(n)));

export function modLines(m: Partial<Record<ModKey, number>>, cmp?: Partial<Record<ModKey, number>>) {
  const keys = new Set<ModKey>([...Object.keys(m), ...(cmp ? Object.keys(cmp) : [])] as ModKey[]);
  const out: HTMLElement[] = [];
  for (const k of keys) {
    const v = m[k] ?? 0;
    if (!v && !cmp) continue;
    const diff = cmp ? v - (cmp[k] ?? 0) : 0;
    out.push(h('div', { 'data-tip': MOD_TIPS[k], 'data-k': 'mtip_' + k, class: 'tipped' }, v ? modText(k, v) : h('span', { class: 'muted' }, MOD_LABEL[k](0).replace('+0', '—')),
      cmp && Math.abs(diff) > 0.05 ? h('span', { class: diff > 0 ? 'up' : 'down', style: 'margin-left:8px;font-size:0.85em' }, (diff > 0 ? '▲ ' : '▼ ') + (Math.abs(diff) >= 100 ? int(Math.abs(diff)) : dec(Math.abs(diff)))) : null));
  }
  return out;
}
