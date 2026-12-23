// The pages every hero has: Character, Equipment, Skills, Abilities and Moves. Each is written once and draws whichever
// hero is chosen from what he gives here (`HeroDef`): Elior from this shared code, Tirzah, Uri and Barak from the Phaser
// build. A page holds no numbers of its own; it asks the hero, and tells him what was pressed.
import { ITEMS, SLOT_NAMES, STAT_KEYS, STAT_INFO, RARITY_NAMES, FAMILY_NAMES, xpToNext, type ItemInst, type Slot, type StatKey } from '../game/data';
import { itemMods, getItem, type Derived } from '../game/state';
import { GEAR_SETS } from '../game/progression';
import { LEGENDS } from '../game/legendary';
import { rankedName } from '../game/legendRanks';
import { perkOf } from '../game/perks';
import { isLocked, toggleLock } from '../game/economy';
import { G } from '../game/ctx';
import { sfx } from '../audio/audio';
import { h } from './dom';
import { int, num, pct, ms, dec, count } from '../core/fmt';
import { ic, loz, pips, cells, gauge, button, primary, strip, row, kv, compare, upBy, points, verse, details, offerUndo, fading } from './kit';
import { derivedRows, changes, might, atCap, DERIVED_TIPS } from './statTips';
import { gearIcon, tile, rarityStyle, modLines, legendLine, perkLine } from './itemView';
import type { Kid, PageCtx } from './page';

export interface TreeNode { id: string; tree: string; name: string; desc: string; ranks: number; cost: number; req: string[]; row: number; col: number; icon: string; verse?: string }
export interface AbilityRow { id: string; name: string; icon: () => Node; cost: number; cd: number; desc: string; verse?: string; open: boolean; why?: string }
export interface SuperRow { id: string; name: string; icon: string; desc: string; open: boolean; why?: string }
export interface MoveRow { name: string; how: Kid | Kid[]; says: string; ok?: boolean; why?: string; k?: string }
export interface MoveGroup { title: string; rows: MoveRow[]; fold?: boolean; k?: string }
export interface HoneLine { id: string; name: string; desc: string; at: number; max: number }

export interface HeroDef {
  id: string;
  name: string;
  /** Before every control's name on his pages (`tz_st_vit`); Elior's have none. */
  pre: string;
  face?: () => HTMLCanvasElement | null;
  /** The word after his name: a title he wears. */
  title?: () => string | null;
  self(): { level: number; xp: number; statPoints: number; skillPoints: number; stats: Record<StatKey, number> };
  numbers(): Derived;
  withStat(k: StatKey, n: number): Derived;
  spend(k: StatKey, n: number): boolean;
  /** The eight figures beside his stats. */
  figures: string[];
  /** Behind All numbers: how he grows, and what else is his. */
  about?: () => (Kid | [string, string])[];
  board?: () => void;
  slots: readonly Slot[];
  worn(): Partial<Record<Slot, string>>;
  withGear(slot: Slot, uid: string): Derived;
  wear(slot: Slot, uid: string | null): boolean;
  /** A slot that is never left empty (the weapon, the bow). */
  keeps?: Slot;
  /** Pieces he may not take, and who else wears one he may. */
  barred?(uid: string): boolean;
  wearer?(uid: string): string | null;
  trees: { id: string; name: string; blurb: string }[];
  nodes: TreeNode[];
  rank(id: string): number;
  can(id: string): boolean;
  learn(id: string, n: number): number;
  withRank(id: string, n: number): Derived;
  hone?: { lines(): HoneLine[]; open(): boolean; take(id: string, n: number): boolean; line: string };
  abilities: { fixed?: string; slots(): (string | null)[]; list(): AbilityRow[]; put?(id: string | null, slot: number): void; supers(): { on: string; list: SuperRow[]; put?(id: string): void; how?(id: string): string } };
  moves(): { groups: MoveGroup[]; lead?: Kid };
  /** After anything was spent or learned, or a piece was `worn` or taken off. */
  changed(worn?: boolean): void;
}

/** How many points a press spends, kept across pages and heroes. */
let amount = 1;
export const batch = () => amount;
const AMOUNTS = [1, 5, 10, 25, 50];
export const amounts = (c: PageCtx) => strip(AMOUNTS.map((n): [number, string] => [n, String(n)]), amount, (n) => { amount = n; c.rerender(); }, 'points_', 'Points to spend at once');

// ---------------------------------------------------------------- Character

const NOTES: Record<StatKey, string> = {
  vit: 'Each point above 5 adds 24 health and 0.75% total health, and strengthens health from armor.',
  str: 'Each point adds 5% damage, and 1.5 base attack above 5. Above 60, each adds 35% as much.',
  agi: 'Each point adds 1.2% attack speed, 0.5% critical chance and 0.4% critical damage, less above 60. Caps: 300% and 75%.',
  end: 'Each point adds damage reduction and poise, and above 5, 8 health and 0.5% Echo health. Reduction stops at 90%.',
  res: 'Each point adds 6% super charge, parry time and critical damage, and above 5, 0.8% Echo damage. Less above 60.',
  wis: 'Each point adds 12 energy, 3.5% ability power and 0.8% skill recharge. Power and recharge gain less above 60.',
};
/** What a stat moves, and the words for it. */
const MOVES: Record<StatKey, [string, string][]> = {
  vit: [['Health', 'health']],
  str: [['Attack power', 'attack power']],
  agi: [['Attack speed', 'speed'], ['Critical chance', 'critical chance'], ['Critical damage', 'critical damage']],
  end: [['Health', 'health'], ['Damage reduction', 'reduction']],
  res: [['Echo damage', 'Echo damage'], ['Super charge rate', 'super charge'], ['Parry window', 'parry'], ['Critical damage', 'critical damage']],
  wis: [['Ability power', 'ability power'], ['Covenant Energy', 'energy']],
};
/** What this press buys, in a few words; `capped` when nothing it moves can grow. */
function buys(now: Derived, then: Derived, k: StatKey) {
  const a = derivedRows(now), b = derivedRows(then), got: string[] = [], full: string[] = [], little: string[] = [];
  for (const [label, word] of MOVES[k]) {
    const i = a.findIndex((f) => f[0] === label), was = a[i][1], is = b[i][1], show = a[i][2], by = is - was;
    if (atCap(a[i])) { full.push(word); continue; }
    if (by <= 0) continue;
    if (show !== num && by < 0.0005) { little.push(word); continue; }
    got.push(show === ms ? `+${ms(by)} ${word}` : show === num ? `+${num(by) === '0' ? dec(by) : num(by)} ${word}` : `+${pct(by)} ${word}`);
  }
  if (!got.length) { const t = full.length ? full.join(' and ') + ' at cap' : little.length ? 'a little ' + little[0] : 'nothing more for this hero'; return { text: t[0].toUpperCase() + t.slice(1), capped: !!full.length }; }
  return { text: got.slice(0, 2).join(', ') + (got.length < 2 && full.length ? `, ${full[0]} at cap` : ''), capped: false };
}

const tipKey = (label: string) => 'dtip_' + label.toLowerCase().replace(/ /g, '_');
const statOn: Record<string, StatKey> = {};
export function characterPage(H: HeroDef, c: PageCtx) {
  const s = H.self(), d = H.numbers(), P = H.pre, pts = Math.floor(s.statPoints), n = Math.min(amount, pts);
  const on = statOn[H.id] ?? 'str', next = xpToNext(s.level), part = s.xp / next;
  const note = h('p', { class: 'note' });
  const say = (k: StatKey) => { note.replaceChildren(h('b', null, STAT_INFO[k].name + '. '), NOTES[k]); };
  say(on);
  const rows = STAT_KEYS.map((k) => {
    const got = buys(d, H.withStat(k, n || 1), k), all = Math.round(d.stats[k]), own = Math.round(s.stats[k]), gear = all - own;
    const pick = h('button', { type: 'button', class: 'pick', 'data-nav': '', 'data-k': `${P}stat_${k}`, onclick: () => choose(k) },
      h('span', { class: 'nm' }, STAT_INFO[k].name), h('span', { class: 'by' + (got.capped ? ' capd' : ''), 'data-k': `${P}preview_${k}` }, n || got.capped ? got.text : `${got.text.split(', ')[0]} a point`),
      h('span', { class: 'val' }, int(all)), h('span', { class: 'own' }, gear ? `${int(own)} ${gear > 0 ? '+' : '−'} ${int(Math.abs(gear))}` : null));
    const add = n ? h('button', { type: 'button', class: 'add', 'data-nav': '', 'data-k': `${P}st_${k}`, 'data-autofocus': k === on ? '' : undefined, 'aria-label': `Raise ${STAT_INFO[k].name} by ${n}`, 'data-tip': `${STAT_INFO[k].name}, ${n === 1 ? 'one point' : n + ' points'}: ${got.text}. ${NOTES[k]}`, 'data-tip-hold': '',
      onfocus: () => mark(k), onclick: () => { statOn[H.id] = k; if (H.spend(k, amount)) { sfx('uiConfirm'); H.changed(); c.rerender(); } } }, `+${n}`) : null;
    return h('div', { class: 'st' + (n ? '' : ' flat') + (k === on ? ' on' : ''), 'data-stat': k }, pick, add);
  });
  const mark = (k: StatKey) => { statOn[H.id] = k; say(k); rows.forEach((r) => r.classList.toggle('on', r.dataset.stat === k)); };
  const choose = (k: StatKey) => { sfx('ui'); mark(k); };
  const figs = derivedRows(d), fig = (label: string) => figs.find((f) => f[0] === label)!;
  const title = H.title?.();
  const bare = !n && STAT_KEYS.every((k) => Math.round(d.stats[k]) === Math.round(s.stats[k]));
  return h('div', { class: 'pg char scroll' + (bare ? ' bare' : '') },
    h('div', null,
      h('div', { class: 'chead' },
        h('div', { class: 'id' }, h('h1', null, H.name, title ? h('small', { 'data-k': 'worn_title' }, title) : null), h('div', { class: 'sub' }, `Level ${int(s.level)}`, h('span', { class: 'to' }, `, ${Math.floor(part * 100)}% to ${int(s.level + 1)}`))),
        pts ? [h('div', { class: 'pts' }, h('span', { class: 'fig', 'data-k': `${P}points` }, int(pts)), pts === 1 ? 'point' : 'points'), amounts(c)]
          : h('div', { class: 'sub', 'data-k': `${P}no_points` }, `3 points at level ${int(s.level + 1)}`)),
      gauge(part), rows, note),
    h('div', { class: 'side' },
      h('div', { class: 'figs' }, ['Attack power', 'Health'].map((l) => h('div', { 'data-tip': DERIVED_TIPS[l], 'data-k': tipKey(l) }, l, h('b', { class: 'fig' }, fig(l)[2](fig(l)[1]))))),
      h('div', { class: 'kvs' }, H.figures.map((l) => { const f = fig(l); return kv(l, f[2](f[1]), atCap(f), DERIVED_TIPS[l], tipKey(l)); })),
      h('div', { class: 'act' }, button('All numbers', () => allNumbers(H), { k: `${P}numbers` }), H.board ? button('Board', H.board, { k: H.id + '_board' }) : null)));
}

/** Every figure with what it means, and what else belongs to the hero. */
function allNumbers(H: HeroDef) {
  const d = H.numbers();
  const long = (label: string, value: string, text?: string) => h('div', { class: 'kv2 long' }, h('div', { class: 'ln' }, h('span', { style: 'color:var(--bone)' }, label), h('b', null, value)), text ? h('p', null, text) : null);
  details(`${H.name}, all numbers`, [
    ...derivedRows(d).map((f) => long(f[0], f[2](f[1]) + (atCap(f) ? ', at cap' : ''), DERIVED_TIPS[f[0]])),
    long('Weapon', FAMILY_NAMES[d.family], DERIVED_TIPS.Weapon),
    h('h3', null, 'The six stats'), ...STAT_KEYS.map((k) => long(STAT_INFO[k].name, dec(d.stats[k]), STAT_INFO[k].desc)),
    ...(H.about?.() ?? []).map((x) => (Array.isArray(x) ? long(x[0], x[1]) : x)),
    h('p', null, 'Any altar gives every point back, for nothing: rest there, then Learn anew.'),
  ], 'all_numbers');
}

// ---------------------------------------------------------------- Equipment

export const SLOT_ICON: Record<string, string> = { weapon: 'sword', helm: 'helm', armor: 'armor', gauntlets: 'gauntlet', boots: 'boot', relic: 'lamp', ring: 'ring', bow: 'bow', quiver: 'quiver', dagger: 'dagger', hood: 'hood', garb: 'armor', amulet: 'feather', charm: 'shard' };
/** The kind of weapon in a word (its family has a name of its own). */
const KIND: Record<string, string> = { blade: 'sword', spear: 'spear', greatsword: 'greatsword' };
const PLURAL: Record<string, string> = { boots: 'pairs of boots', gauntlets: 'pairs of gauntlets', armor: 'pieces of armor' };
const eqOn: Record<string, { slot: Slot; uid: string | null }> = {};

/** How much stronger (a part: 0.09 is 9%) the hero is with each piece that fits a slot, worked out once per change. */
const worthOf = new Map<string, { key: string; by: Map<string, number> }>();
export function worth(H: HeroDef, slot: Slot, pieces: ItemInst[]) {
  const s = H.self(), worn = H.worn(), key = JSON.stringify([worn, s.level, s.stats, G.save.elixir ?? 0, H.nodes.reduce((a, n) => a + H.rank(n.id), 0)]) + pieces.map((i) => i.uid + i.plus + i.affixes.map((a) => a.v).join()).join();
  const at = H.id + slot, had = worthOf.get(at);
  if (had?.key === key) return had.by;
  const base = might(H.numbers()), by = new Map(pieces.map((it) => [it.uid, it.uid === worn[slot] ? 0 : might(H.withGear(slot, it.uid)) / base - 1]));
  worthOf.set(at, { key, by });
  return by;
}
export const change = (v: number) => (Math.abs(v) < 0.005 ? h('small', { class: 'dim' }, 'same') : h('small', { class: v > 0 ? 'gain' : 'loss' }, ic(v > 0 ? 'up' : 'down', 'in'), pct(Math.round(Math.abs(v) * 100) / 100)));

export function equipmentPage(H: HeroDef, c: PageCtx) {
  const s = G.save, P = H.pre, worn = H.worn();
  const st = (eqOn[H.id] ??= { slot: H.slots[0], uid: null }), slot = st.slot;
  const inSlot = (sl: Slot) => s.inventory.filter((it) => ITEMS[it.id]?.slot === sl && !H.barred?.(it.uid));
  const stronger = (sl: Slot) => { const l = inSlot(sl), w = worth(H, sl, l); return l.some((it) => it.uid !== worn[sl] && !H.wearer?.(it.uid) && w.get(it.uid)! >= 0.005); };
  const slots = h('div', { class: 'slots', role: 'group', 'aria-label': 'Slots' }, H.slots.map((sl) => { const more = stronger(sl); return h('button', { type: 'button', 'aria-description': more ? 'a stronger piece waits' : undefined, class: 'slot' + (sl === slot ? ' on' : ''), 'data-nav': '', 'data-k': `${P}slot_${sl}`, 'aria-pressed': String(sl === slot), onclick: () => { sfx('ui'); st.slot = sl; st.uid = null; c.rerender(); } },
    ic(worn[sl] && getItem(s, worn[sl]) ? gearIcon(getItem(s, worn[sl])!.id) : SLOT_ICON[sl]), h('span', null, SLOT_NAMES[sl]), more ? loz('pt') : null); }));
  const pieces = inSlot(slot), w = worth(H, slot, pieces), wornIt = getItem(s, worn[slot]);
  pieces.sort((a, b) => Number(b.uid === worn[slot]) - Number(a.uid === worn[slot]) || w.get(b.uid)! - w.get(a.uid)! || b.rarity - a.rarity);
  const best = pieces.filter((it) => !H.wearer?.(it.uid)).reduce<ItemInst | null>((a, it) => (w.get(it.uid)! > (a ? w.get(a.uid)! : 0.004) ? it : a), null);
  // A slot opens on the stronger piece that waits, else on what is worn.
  if (!pieces.some((i) => i.uid === st.uid)) st.uid = (best ?? pieces[0])?.uid ?? null;
  const sel = pieces.find((i) => i.uid === st.uid);
  const wear = (uid: string | null) => { if (H.wear(slot, uid)) { sfx('uiConfirm'); H.changed(true); c.rerender(); return true; } return false; };
  const list = h('div', { class: 'rows', 'data-scroll': '' }, pieces.length ? pieces.map((it) => {
    const mine = it.uid === worn[slot], who = H.wearer?.(it.uid), l = it.legend && LEGENDS[it.legend], p = perkOf(it);
    return row({ k: `${P}it_${it.uid}`, on: it === sel, go: () => { st.uid = it.uid; it.isNew = false; c.rerender(); }, lead: tile(it),
      name: [ITEMS[it.id].name, it.plus ? h('small', null, ` +${it.plus}`) : null],
      sub: [it.isNew && !mine ? h('span', { class: 'new' }, loz(), 'New, ') : null, mine ? [ic('check', 'tick'), 'Worn'] as unknown as Kid : who ? `Worn by ${who}` : l ? rankedName(s, it.legend!) : p ? p.name : it.trialTier ? `Ascension ${it.trialTier}` : RARITY_NAMES[it.rarity]].flat(),
      side: mine ? null : change(w.get(it.uid)!) });
  }) : h('div', { class: 'empty' }, `Nothing for this slot yet. Chests, foes and Ilan's stall may have something.`));
  fading(list);
  const locked = !!wornIt && isLocked(s, wornIt);
  const bestBtn = button('Equip best', () => {
    if (!best) return;
    const was = worn[slot] ?? null, name = ITEMS[best.id].name;
    st.uid = best.uid; best.isNew = false;
    if (wear(best.uid)) offerUndo(`${name} is on.`, () => { if (was) { st.uid = was; wear(was); } else wear(null); });
  }, { k: `${P}equip_best`, off: !pieces.length ? 'None yet' : !best ? 'Best is on' : locked ? 'Worn is locked' : null });
  const nWord = pieces.length === 1 ? `1 ${SLOT_NAMES[slot].toLowerCase()}` : `${pieces.length} ${PLURAL[slot] ?? SLOT_NAMES[slot].toLowerCase() + 's'}`;
  return h('div', { class: 'pg eq' }, slots,
    h('div', { class: 'lst' }, h('div', { class: 'hdr' }, h('span', null, pieces.length > 1 ? `${nWord}, strongest first` : nWord), bestBtn), list),
    sel ? gearDock(H, c, sel, slot, w.get(sel.uid)!, wear) : h('div', { class: 'dock' }, h('div', { class: 'mid' }, h('p', null, 'Nothing chosen.'))));
}

export function gearDock(H: HeroDef, c: PageCtx, it: ItemInst, slot: Slot, by: number, wear: (uid: string | null) => boolean) {
  const s = G.save, P = H.pre, base = ITEMS[it.id], mine = H.worn()[slot] === it.uid, who = H.wearer?.(it.uid), l = it.legend ? LEGENDS[it.legend] : null, p = perkOf(it), lock = isLocked(s, it);
  const kind = base.family ? KIND[base.family] : SLOT_NAMES[slot].toLowerCase();
  const diff = mine ? [] : changes(H.numbers(), H.withGear(slot, it.uid)), same = Math.abs(by) < 0.005;
  const act = mine
    ? button('Take off', () => { wear(null); }, { k: `${P}unequip`, cls: 'wide', off: H.keeps === slot ? 'Worn' : null })
    : primary(who ? `Take from ${who}` : 'Equip', () => { it.isNew = false; wear(it.uid); }, { k: `${P}equip`, auto: true });
  return h('div', { class: 'dock' },
    h('div', { class: 'hd' }, h('div', null, h('h2', null, base.name, it.plus ? h('small', null, ` +${it.plus}`) : null), h('div', { class: 'sub' }, h('span', { style: rarityStyle(it.rarity) }, pips(it.rarity)), `${RARITY_NAMES[it.rarity]} ${kind}`)),
      mine ? h('div', { class: 'r sub' }, 'Worn') : h('div', { class: 'r' }, h('span', { class: 'fig' + (same ? '' : by > 0 ? ' gain' : ' loss') }, same ? 'Same' : upBy(pct(Math.round(Math.abs(by) * 100) / 100), by > 0)), same ? null : h('span', { class: 'sub' }, by > 0 ? 'stronger' : 'weaker'))),
    h('div', { class: 'mid' },
      mine ? h('div', { class: 'soft', style: 'font-size:var(--f14)' }, modLines(itemMods(it)).slice(0, 6))
        : compare(who ? `If taken from ${who}` : 'If equipped', diff, c.short ? 3 : 5, `${P}if_equipped`) ?? h('p', { class: 'dim', 'data-k': `${P}if_equipped` }, 'No change to the numbers.'),
      l ? h('p', null, h('b', { style: 'color:var(--bone)' }, l.name + '. '), l.desc) : null,
      p ? h('p', { class: p.hero === H.id ? '' : 'dim' }, h('b', { style: p.hero === H.id ? 'color:var(--bone)' : '' }, p.name + '. '), p.hero === H.id ? p.desc : `It works for ${p.hero[0].toUpperCase() + p.hero.slice(1)} only.`) : null),
    h('div', { class: 'act' }, act, button('Details', () => gearDetails(H, c, it, slot), { k: `${P}gear_details` }),
      base.unique ? null : button('', () => { toggleLock(s, it); c.rerender(); }, { k: 'lock_' + it.uid, icon: lock ? 'lock' : 'unlock', cls: 'sq' + (lock ? ' primary' : ''), label: lock ? 'Unlock: it can be sold or dismantled again' : 'Lock: keep it from being sold or dismantled' })));
}

/** Everything the dock leaves out. */
function gearDetails(H: HeroDef, c: PageCtx, it: ItemInst, slot: Slot) {
  const base = ITEMS[it.id], worn = getItem(G.save, H.worn()[slot]), mine = worn?.uid === it.uid, d = H.numbers(), set = base.set ? GEAR_SETS[base.set] : null;
  const close = details([base.name, it.plus ? ` +${it.plus}` : ''], [
    h('p', null, h('span', { style: rarityStyle(it.rarity) }, pips(it.rarity)), `${RARITY_NAMES[it.rarity]} ${SLOT_NAMES[slot].toLowerCase()}${base.family ? `, ${FAMILY_NAMES[base.family]}` : ''}${it.lootPower ? `, Power ${int(it.lootPower)}` : ''}`),
    h('div', { style: 'margin-top:8px' }, modLines(itemMods(it), !mine && worn ? itemMods(worn) : undefined)),
    !mine && worn ? h('p', { class: 'dim' }, `Compared with ${ITEMS[worn.id].name}${worn.plus ? ` +${worn.plus}` : ''}, worn now.`) : null,
    mine ? null : compare('If equipped', changes(d, H.withGear(slot, it.uid)), 99),
    legendLine(it), perkLine(it),
    set ? [h('h3', null, set.name), h('p', null, `${d.sets[base.set!]} of 3 worn.`), h('p', { class: d.sets[base.set!] >= 2 ? 'gain' : '' }, `Two pieces: ${set.two}`), h('p', { class: d.sets[base.set!] >= 3 ? 'gain' : '' }, `All three: ${set.three}`)] as unknown as Kid : null,
    h('p', null, base.desc),
    it.trialWave ? h('p', null, `Earned at Trial wave ${it.trialWave}${it.trialTier ? `. Ascension ${it.trialTier}: +${Math.min(100, it.trialTier) * 15}% base gear power` : ''}.`) : null,
    it.lootWave ? h('p', null, `Wave ${it.lootWave} reward.`) : null,
    base.lore ? h('p', { class: 'verse' }, base.lore) : null,
  ].flat() as Kid[], 'gear_card', [base.unique || !c.mini ? null : button(isLocked(G.save, it) ? 'Unlock' : 'Lock', () => { toggleLock(G.save, it); close(); c.rerender(); }, { k: 'gear_card_lock', icon: isLocked(G.save, it) ? 'lock' : 'unlock' }), button('Weapon mastery and armor sets', () => { close(); c.goto('progression'); }, { k: 'view_progression' })]);
}

// ---------------------------------------------------------------- Skills

const nodeOn: Record<string, { tree: string; node: string }> = {};
const NSVG = 'http://www.w3.org/2000/svg';
const svg = (cls: string, box: string, inner: string) => { const e = document.createElementNS(NSVG, 'svg'); e.setAttribute('class', cls); e.setAttribute('viewBox', box); e.setAttribute('aria-hidden', 'true'); e.innerHTML = inner; return e; };
/** Where a node stands across its row: two stand left and right, one in the middle. */
const across = (n: TreeNode, line: TreeNode[]) => (line.length === 1 ? 0.5 : (line.indexOf(n) + 0.5) / line.length);
const linesOf = (nodes: TreeNode[]) => [0, 1, 2, 3].map((r) => nodes.filter((n) => n.row === r).sort((a, b) => a.col - b.col)).filter((l) => l.length);
type Mark = 'done' | 'part' | 'shut';
const markOf = (H: HeroDef, n: TreeNode): Mark => (H.rank(n.id) >= n.ranks ? 'done' : H.rank(n.id) > 0 || opened(H, n) ? 'part' : 'shut');
/** Its prerequisites are met (it may still want points). The last of a branch needs both; the others either. */
const opened = (H: HeroDef, n: TreeNode) => !n.req.length || (n.row === 3 ? n.req.every((r) => H.rank(r) > 0) : n.req.some((r) => H.rank(r) > 0));
const after = (H: HeroDef, n: TreeNode) => { const names = n.req.map((r) => H.nodes.find((x) => x.id === r)!); const miss = n.row === 3 ? names.filter((x) => !H.rank(x.id)) : names; return 'after ' + miss.map((x) => x.name).join(n.row === 3 ? ' and ' : ' or '); };

function miniMap(H: HeroDef, nodes: TreeNode[]) {
  const L = linesOf(nodes), at = new Map<string, [number, number]>();
  L.forEach((l, i) => l.forEach((n) => at.set(n.id, [5 + i * 16, l.length === 1 ? 12 : 5 + (14 * l.indexOf(n)) / (l.length - 1)])));
  const line = nodes.flatMap((n) => n.req.map((r) => { const a = at.get(r)!, b = at.get(n.id)!; return `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`; })).join('');
  const dot = nodes.map((n) => { const [x, y] = at.get(n.id)!, m = markOf(H, n); return `<path d="M${x} ${y - 4}l4 4-4 4-4-4z" fill="${m === 'done' ? 'var(--gold)' : 'var(--ground)'}" stroke="${m === 'shut' ? 'var(--dim)' : 'var(--gold)'}"${m === 'shut' ? ' stroke-dasharray="2 1.5"' : ''}/>`; }).join('');
  return svg('mini-map', '0 0 58 24', `<path d="${line}" stroke="var(--edge)" fill="none"/>${dot}`);
}

export function skillsPage(H: HeroDef, c: PageCtx) {
  const P = H.pre, self = H.self(), of = (t: string) => H.nodes.filter((n) => n.tree === t);
  const spent = (t: string) => of(t).reduce((a, n) => a + H.rank(n.id), 0), whole = (t: string) => of(t).reduce((a, n) => a + n.ranks, 0);
  // It opens on the branch that holds the next node that can be learned.
  const next = H.nodes.find((n) => H.can(n.id)) ?? H.nodes.find((n) => H.rank(n.id) < n.ranks && opened(H, n)) ?? H.nodes[0];
  const st = (nodeOn[H.id] ??= { tree: next.tree, node: next.id });
  const show = (tree: string) => { sfx('ui'); st.tree = tree; const l = of(tree); if (l.length && !l.some((n) => n.id === st.node)) st.node = (l.find((n) => H.can(n.id)) ?? l.find((n) => H.rank(n.id) < n.ranks && opened(H, n)) ?? l[0]).id; c.rerender(); };
  const tabs = [...H.trees.map((t) => t.id), ...(H.hone ? ['hone'] : [])], honing = st.tree === 'hone', honeAt = H.hone?.lines() ?? [];
  const honeSum = honeAt.reduce((a, l) => a + l.at, 0), honeAll = honeAt.reduce((a, l) => a + l.max, 0);
  const nameOf = (t: string) => (t === 'hone' ? 'Past the tree' : H.trees.find((x) => x.id === t)!.name);
  const sumOf = (t: string) => (t === 'hone' ? (H.hone!.open() || honeSum ? `${honeSum} of ${honeAll}` : 'when all is learned') : `${int(spent(t))} of ${int(whole(t))}`);
  let head: HTMLElement;
  if (c.mini) {
    const i = tabs.indexOf(st.tree), go = (by: number) => show(tabs[(i + by + tabs.length) % tabs.length]);
    head = h('div', { class: 'steps' }, button('', () => go(-1), { icon: 'prev', cls: 'sq', k: `${P}br_prev`, label: 'The branch before' }), h('span', { class: 'nm', 'data-k': `${P}br_name` }, nameOf(st.tree), ' ', h('small', null, sumOf(st.tree))), button('', () => go(1), { icon: 'next', cls: 'sq', k: `${P}br_next`, label: 'The next branch' }));
  } else head = h('div', { class: 'brs', role: 'group', 'aria-label': 'Branches' }, tabs.map((t) => h('button', { type: 'button', class: 'br' + (t === st.tree ? ' on' : ''), 'data-nav': '', 'data-k': `${P}br_${t}`, 'aria-pressed': String(t === st.tree), onclick: () => show(t) }, h('b', null, nameOf(t)), h('span', null, sumOf(t)), t === 'hone' ? null : miniMap(H, of(t)))));
  if (honing) return h('div', { class: 'pg tree' }, head, honeRows(H, c, honeAt), h('div', { class: 'dock' }, h('div', { class: 'hd' }, h('h2', null, 'Past the tree'), points(Math.floor(self.skillPoints))), h('div', { class: 'mid' }, h('p', null, H.hone!.line)), H.hone!.open() && self.skillPoints >= 1 && honeSum < honeAll ? amounts(c) : null));
  const nodes = of(st.tree), L = linesOf(nodes);
  const lines = c.mini ? null : (() => {
    const X = (n: TreeNode) => { const l = L.find((x) => x.includes(n))!; return l.length === 1 ? 50 : 50 + (across(n, l) - 0.5) * 100; }, Y = (n: TreeNode) => ((L.findIndex((x) => x.includes(n)) + 0.5) / L.length) * 100, half = 50 / L.length;
    return svg('lines', '0 0 100 100', nodes.flatMap((n) => n.req.map((r) => { const a = nodes.find((x) => x.id === r)!; const m = Y(n) - half; return `<path vector-effect="non-scaling-stroke" class="${H.rank(a.id) ? '' : 'no'}" d="M${X(a)} ${Y(a)}V${m}H${X(n)}V${Y(n)}"/>`; })).sort((a, b) => Number(b.includes('"no"')) - Number(a.includes('"no"'))).join(''));
  })();
  lines?.setAttribute('preserveAspectRatio', 'none');
  const cell = (n: TreeNode) => {
    const rk = H.rank(n.id), m = markOf(H, n);
    return h('button', { type: 'button', class: 'nd' + (m === 'done' ? ' done learned' : m === 'shut' ? ' shut' : '') + (rk > 0 ? ' learned' : '') + (H.can(n.id) ? ' avail' : '') + (n.id === st.node ? ' on' : ''), 'data-nav': '', 'data-k': `${P}sk_${n.id}`, 'aria-pressed': String(n.id === st.node), 'data-autofocus': n.id === st.node && !c.mini ? '' : undefined, onclick: () => { sfx('ui'); st.node = n.id; c.rerender(); } },
      ic(m === 'shut' ? 'lock' : n.icon), h('span', { class: 'tx' }, h('span', { class: 'nm' }, n.name), h('span', { class: 'sub' }, m === 'done' ? [ic('check', 'in'), 'Learned'] : m === 'shut' ? 'Locked' : `${rk} of ${n.ranks}`)),
      m === 'part' && n.ranks > 1 ? h('span', { class: 'fill' }, h('i', { style: `width:${(rk / n.ranks) * 100}%` })) : null);
  };
  const body = h('div', { class: 'nodes' + (c.mini ? ' scroll' : ''), 'data-scroll': '' }, lines, c.mini ? L.flat().map(cell) : L.map((l) => h('div', { class: 'nrow' }, l.map(cell))));
  return h('div', { class: 'pg tree' }, head, body, nodeDock(H, c, H.nodes.find((n) => n.id === st.node)!));
}

function nodeDock(H: HeroDef, c: PageCtx, n: TreeNode) {
  const P = H.pre, pts = Math.floor(H.self().skillPoints), rk = H.rank(n.id), left = n.ranks - rk, open = opened(H, n);
  const by = Math.max(1, Math.min(amount, left, Math.floor(pts / n.cost) || 1)), many = n.ranks > 1;
  const diff = left > 0 ? changes(H.numbers(), H.withRank(n.id, by)) : [];
  const off = left <= 0 ? 'Learned' : !open ? 'Locked' : pts < n.cost ? `Needs ${count(n.cost, 'point')}` : null;
  const what = many ? `Learn ${count(by, 'rank')}${n.cost > 1 ? `, ${count(by * n.cost, 'point')}` : ''}` : `Learn, ${count(n.cost, 'point')}`;
  return h('div', { class: 'dock' },
    h('div', { class: 'hd' }, h('div', null, h('h2', null, n.name), h('div', { class: 'sub' }, H.trees.find((t) => t.id === n.tree)!.name + (n.req.length ? `, ${open && left > 0 ? 'open' : left <= 0 ? 'learned' : after(H, n)}` : ''))), h('div', { 'data-k': `${P}skill_points` }, points(pts))),
    // Where the table says it all, the rule waits in Details.
    h('div', { class: 'mid' }, many && diff.length ? null : h('p', null, n.desc),
      left > 0 && (many || diff.length) ? compare('', diff, c.short ? 2 : 4, `${P}node_change`, many ? [['Rank', String(rk), `${rk + by} of ${n.ranks}`]] : []) : null),
    many && left > 1 && pts >= n.cost && open ? amounts(c) : null,
    h('div', { class: 'act' }, primary(what, () => { if (H.learn(n.id, amount)) { sfx('levelup', { vol: 0.5 }); H.changed(); c.rerender(); } }, { k: `${P}learn`, off }),
      button('Details', () => details(n.name, [
        h('p', null, `${H.trees.find((t) => t.id === n.tree)!.name}, rank ${rk} of ${n.ranks}, ${count(n.cost, 'point')} a rank`),
        h('p', null, n.desc), verse(n.verse), h('p', null, !n.req.length ? 'It needs nothing before it.' : open ? 'What it needs is learned.' : `It opens ${after(H, n)}.`),
        diff.length ? compare(`With ${count(by, 'rank')} more`, diff, 99) : null,
        h('p', null, 'Any altar gives every point back, for nothing: rest there, then Learn anew.'),
      ], 'node_card'), { k: `${P}node_details` })));
}

function honeRows(H: HeroDef, c: PageCtx, list: HoneLine[]) {
  const open = H.hone!.open(), pts = Math.floor(H.self().skillPoints);
  return h('div', { class: 'hone', 'data-k': 'hone_' + H.id }, list.map((l) => {
    const n = Math.max(0, Math.min(amount, l.max - l.at, pts)), off = l.at >= l.max ? 'Full' : !n ? 'Needs a point' : null;
    return h('div', { class: 'kr' + (open || l.at ? '' : ' off'), style: 'cursor:default' }, h('span', { class: 'tx' }, h('span', { class: 'nm' }, l.name, h('small', null, ` ${l.at} of ${l.max}`)), h('span', { class: 'sub' }, l.desc + ' a step'), cells(l.max, l.at)),
      open || l.at ? button(`+${n || 1}`, () => { if (H.hone!.take(l.id, amount)) { sfx('uiConfirm'); H.changed(); c.rerender(); } }, { k: `hone_${H.id}_${l.id}`, off: off ?? (open ? null : 'Tree first'), label: `Raise ${l.name}` }) : null);
  }));
}

// ---------------------------------------------------------------- Abilities

const abOn: Record<string, { slot: number; id: string | null }> = {};
export function abilitiesPage(H: HeroDef, c: PageCtx) {
  const P = H.pre, A = H.abilities, slots = A.slots(), list = A.list(), sup = A.supers(), st = (abOn[H.id] ??= { slot: 0, id: null }), onSuper = st.slot === 3;
  const name = (id: string | null) => list.find((a) => a.id === id)?.name ?? 'Empty', supNow = sup.list.find((x) => x.id === sup.on) ?? sup.list[0];
  const pickSlot = (i: number) => { sfx('ui'); st.slot = i; st.id = i === 3 ? sup.on : slots[i]; c.rerender(); };
  const btns = h('div', { class: 'btns' }, h('div', { class: 'dim' }, A.fixed ? 'Always on the buttons' : 'On your buttons'), [0, 1, 2, 3].map((i) => {
    const a = list.find((x) => x.id === slots[i]);
    return h('button', { type: 'button', class: 'ab' + (i === st.slot ? ' on' : ''), 'data-nav': '', 'data-k': i === 3 ? `${P}ls_super` : `${P}ls_${i}`, 'aria-pressed': String(i === st.slot), 'aria-label': i === 3 ? `Super: ${supNow.name}` : `Button ${i + 1}: ${name(slots[i])}`, onclick: () => pickSlot(i) },
      h('span', { class: 'tile dark' }, i === 3 ? ic(supNow.icon) : a ? a.icon() : ic('abilities')), h('span', { style: 'min-width:0' }, h('small', null, i === 3 ? 'Super' : String(i + 1)), h('span', { class: 'nm' }, i === 3 ? supNow.name : name(slots[i]))));
  }));
  if (onSuper) {
    const sel = sup.list.find((x) => x.id === st.id) ?? supNow, on = sel.id === supNow.id;
    return h('div', { class: 'pg abl' }, btns, fading(h('div', { class: 'rows lst scroll', 'data-scroll': '' }, sup.list.map((x) => row({ k: `${P}super_${x.id}`, on: x === sel, off: !x.open, go: () => { st.id = x.id; c.rerender(); }, lead: h('span', { class: 'tile dark' }, ic(x.open ? x.icon : 'lock')), name: x.name, sub: x.open ? x.id === supNow.id ? [ic('check', 'tick'), 'Chosen'] : 'A full Super gauge' : x.why })))),
      h('div', { class: 'dock' }, h('div', { class: 'hd' }, h('div', null, h('h2', null, sel.name), h('div', { class: 'sub' }, sup.how?.(sel.id) ?? 'Super, spends the whole gauge'))), h('div', { class: 'mid' }, h('p', null, sel.desc)),
        sup.put || c.mini ? h('div', { class: 'act' }, sup.put ? primary('Choose', () => { sup.put!(sel.id); sfx('uiConfirm'); c.rerender(); }, { k: `${P}super_put`, off: !sel.open ? 'Locked' : on ? 'Chosen' : null }) : null,
          c.mini ? button('Details', () => details(sel.name, [h('p', { class: 'dim' }, sup.how?.(sel.id) ?? 'Super, spends the whole gauge'), h('p', null, sel.desc), sel.open ? null : h('p', { class: 'dim' }, sel.why)], 'ability_card'), { k: `${P}ability_details` }) : null) : null));
  }
  const sel = list.find((a) => a.id === st.id) ?? list.find((a) => a.id === slots[st.slot]) ?? list.find((a) => a.open) ?? list[0], at = slots.indexOf(sel.id), clears = !!A.put && at === st.slot && sel.open, clear = () => { A.put!(null, st.slot); c.rerender(); };
  // Where the dock is one line, what it does and taking it off wait behind Details.
  const tell = () => { const close = details(sel.name, [h('p', { class: 'dim' }, `${sel.cost} energy, ready again in ${dec(sel.cd)} s`), h('p', null, sel.desc), verse(sel.verse), sel.open ? null : h('p', { class: 'dim' }, sel.why), A.fixed ? h('p', { class: 'dim' }, A.fixed) : null], 'ability_card', clears ? [button(`Take off button ${st.slot + 1}`, () => { close(); clear(); }, { k: `${P}ability_clear` })] : undefined); };
  return h('div', { class: 'pg abl' }, btns,
    fading(h('div', { class: 'rows lst scroll', 'data-scroll': '' }, [...list].sort((a, b) => Number(b.open) - Number(a.open)).map((a) => { const i = slots.indexOf(a.id); return row({ k: `${P}ab_${a.id}`, on: a === sel, off: !a.open, go: () => { st.id = a.id; c.rerender(); }, lead: h('span', { class: 'tile dark' }, a.open ? a.icon() : ic('lock')), name: a.name, sub: a.open ? `${a.cost} energy, ${dec(a.cd)} s` : a.why, side: a.open && i >= 0 ? h('span', { class: 'cap' }, String(i + 1)) : null }); }))),
    h('div', { class: 'dock' }, h('div', { class: 'hd' }, h('div', null, h('h2', null, sel.name), h('div', { class: 'sub' }, `${sel.cost} energy, ready again in ${dec(sel.cd)} s`))),
      h('div', { class: 'mid' }, h('p', null, sel.desc), verse(sel.verse), A.fixed ? h('p', { class: 'dim' }, A.fixed) : null),
      A.put || c.mini ? h('div', { class: 'act' }, A.put ? primary(`Put on button ${st.slot + 1}`, () => { A.put!(sel.id, st.slot); sfx('uiConfirm'); c.rerender(); }, { k: `${P}ability_put`, auto: true, off: !sel.open ? 'Locked' : at === st.slot ? `On button ${at + 1}` : null }) : null,
        c.mini ? button('Details', tell, { k: `${P}ability_details` }) : clears ? button('Clear', clear, { k: `${P}ability_clear` }) : null) : null));
}

// ---------------------------------------------------------------- Moves

/** Its rows only say something, but a controller scrolls a page by the focus moving, so each can hold it. */
export function movesPage(H: HeroDef) {
  const { groups, lead } = H.moves();
  const one = (r: MoveRow) => h('div', { class: 'mv' + (r.ok === false ? ' off' : ''), 'data-k': r.k ?? 'mv_row', 'data-nav': '', tabindex: '0' }, h('div', { class: 'ln' }, h('span', { class: 'nm' }, r.name), h('span', { class: 'how' }, r.how)), h('div', { class: 'sub' }, r.ok === false && r.why ? h('b', { class: 'soft', style: 'font-weight:600' }, `${r.why[0].toUpperCase()}${r.why.slice(1)}. `) : null, r.says));
  return h('div', { class: 'pg read scroll', 'data-scroll': '', 'data-k': `moves_${H.id}` }, lead ?? null, groups.map((g) => {
    const rows = h('div', { class: 'cols' }, g.rows.map(one));
    return g.fold ? h('details', { class: 'fold' }, h('summary', { 'data-nav': '', 'data-k': g.k ?? 'mv_more', tabindex: '0' }, ic('next'), `${g.title}, ${g.rows.filter((r) => r.ok !== false).length} of ${g.rows.length}`), rows) : [h('h2', null, g.title), rows];
  }).flat());
}
