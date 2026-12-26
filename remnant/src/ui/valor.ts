// The Trials of Valor page in the pause menu (the trophies, the title and
// cape Elior wears), and the card and chime when a trophy is won.

import { G } from '../game/ctx';
import { h, topLayer } from './dom';
import { int } from '../core/fmt';
import { ic, row, kv, gauge, button, primary, details } from './kit';
import { listPage, dock, filters, type PageCtx } from './page';
import { iconUrl } from './icons';
import { islandNotify } from './island';
import { SFX, sfx, mtof } from '../audio/audio';
import {
  TROPHIES, VALOR_CATS, CAPES, valorOf, hasTrophy, titleOf, capesEarned, titlesEarned, onTrophy,
  type Trophy, type ValorCat,
} from '../game/valor';

// A rising bell figure over a low fifth: brighter than loot, shorter than a level-up.
SFX.trophy = (a, t, v) => {
  const d = a.out(0, 1.2);
  [67, 71, 74, 79, 86].forEach((m, i) => a.osc('sine', mtof(m), t + i * 0.075, 1.3 - i * 0.12, d, 0.11 * v, 0.003));
  a.osc('triangle', mtof(43), t, 1.5, d, 0.09 * v, 0.03);
  a.osc('triangle', mtof(50), t + 0.05, 1.4, d, 0.06 * v, 0.03);
};

const reward = (t: Trophy) => [t.title ? `Title: ${t.title}` : '', t.cape ? `Cape: ${CAPES[t.cape].name}` : ''].filter(Boolean).join(', ');

// ---------------------------------------------------------------- the card when one is won

const queue: Trophy[] = [];
let showing = false;

function next() {
  // A page is up: the news waits for the game under it.
  if (queue.length && topLayer()) { showing = true; setTimeout(next, 600); return; }
  const t = queue.shift();
  if (!t) { showing = false; return; }
  showing = true;
  const prize = reward(t);
  const card = h('div', { class: 'valor-toast', 'data-trophy': t.id },
    h('img', { src: iconUrl(t.icon, '#f6dea0'), alt: '' }),
    h('div', null, h('div', { class: 'eyebrow' }, 'Trial of Valor won'), h('b', null, t.name), prize ? h('small', null, prize) : null),
  );
  // In the lane for news where the host keeps one: over the status or a boss's life it hid what a fight is read by.
  (document.querySelector('#ui.laned > .toasts') ?? document.getElementById('ui'))?.appendChild(card);
  sfx('trophy', { vol: 0.8 });
  islandNotify(t.name.toUpperCase(), '#f6dea0', 'crown', 2.4);
  setTimeout(() => card.classList.add('out'), 3400);
  setTimeout(() => { card.remove(); next(); }, 3900);
}

onTrophy((t) => {
  queue.push(t);
  if (!showing) next();
});

// ---------------------------------------------------------------- the page

const CAT_ICON: Record<ValorCat, string> = { Bosses: 'crown', Flawless: 'shield', Combat: 'sword', Growth: 'stats', Trial: 'trial', Journey: 'journey' };
let filter: ValorCat | 'All' = 'All', on: string | null = null;

/** Collection, Valor: the trophies by kind, those won first, and what they give to wear. */
export function valorPage(c: PageCtx): HTMLElement {
  const s = G.save, v = valorOf(s), won = (t: Trophy) => hasTrophy(s, t.id), hid = (t: Trophy) => !!t.hidden && !won(t);
  const list = TROPHIES.filter((t) => filter === 'All' || t.cat === filter), part = (t: Trophy) => { const p = t.prog?.(s); return p && p[1] > 1 ? Math.min(1, p[0] / p[1]) : 0; };
  const rows = [...list].sort((a, b) => Number(won(a)) - Number(won(b)) || Number(hid(a)) - Number(hid(b)) || part(b) - part(a)), sel = list.find((t) => t.id === on) ?? rows[0];
  const title = (id?: string) => { v.title = id; c.rerender(); }, cape = (id?: string) => { v.cape = id; G.world.player.styleKey = ''; c.rerender(); };
  const swatch = (id: string) => h('span', { class: 'tile', style: `color:${CAPES[id].trim};background:${CAPES[id].c}` });
  const line = (t: Trophy) => { const p = t.prog?.(s), got = won(t); return row({ k: 'trophy_' + t.id, on: t === sel, off: !got, go: () => { on = t.id; c.rerender(); }, attrs: { 'data-trophy': t.id, 'data-won': String(got) }, lead: h('span', { class: 'tile dark' + (got ? ' gold' : '') }, ic(hid(t) ? 'sigil' : t.icon)), name: hid(t) ? '???' : t.name, sub: got ? [ic('check', 'tick'), 'Won'] as unknown as string : hid(t) ? 'A hidden trial' : p && p[1] > 1 ? `${int(Math.floor(p[0]))} of ${int(p[1])}` : 'Not yet won' }); };
  return listPage({
    side: filters([{ id: 'All', label: 'All', icon: 'modes' }, ...VALOR_CATS.map((x) => ({ id: x, label: x, icon: CAT_ICON[x] }))], filter, (id) => { filter = id as ValorCat; on = null; c.rerender(); }, 'vf_', 'Kinds of trial'), scroll: filter,
    head: [h('span', { 'data-k': 'valor_count' }, `${list.filter(won).length} of ${list.length} won`), h('div', { class: 'tools' }, button('Title', () => wear('Title', titlesEarned(s).map((t) => ({ id: t.id, name: t.title! })), titleOf(s) ? v.title : undefined, title, 'title_', 'None', 'Win a trial that gives a title to wear one.'), { k: 'valor_title' }),
      button('Cape', () => wear('Cape', capesEarned(s).map((x) => ({ id: x, name: CAPES[x].name, lead: swatch(x) })), v.cape, cape, 'cape_', 'Default', 'Win a trial that gives a cape, or buy one of Ilan, to wear it. It shows at any level; the Shadow Mantle covers it while it burns.'), { k: 'valor_cape' }))],
    rows: rows.map(line),
    dock: dock(c, {
      title: hid(sel) ? '???' : sel.name, sub: `${sel.cat}, ${won(sel) ? (v.got[sel.id] ? `won ${new Date(v.got[sel.id]).toLocaleDateString()}` : 'known from your journey') : 'not yet won'}`,
      text: () => { const p = sel.prog?.(s); return [h('p', null, hid(sel) ? 'A hidden trial. Its name is told when it is won.' : sel.desc), !won(sel) && !hid(sel) && p && p[1] > 1 ? h('div', null, kv('So far', `${int(Math.floor(p[0]))} of ${int(p[1])}`), gauge(part(sel))) : null,
        !hid(sel) && sel.title ? kv('Title', sel.title) : null, !hid(sel) && sel.cape ? kv('Cape', CAPES[sel.cape].name) : null, sel.cat === 'Flawless' ? h('p', { class: 'dim' }, 'Parries and blocks are allowed. Story fights, the Boss Gauntlet and the Boss Rush all count.') : null]; },
      act: !won(sel) || (!sel.title && !sel.cape) ? undefined : [
        sel.title ? primary('Wear the title', () => title(sel.id), { k: 'wear_title', auto: true, off: v.title === sel.id ? 'Title worn' : null }) : null,
        sel.cape ? (sel.title ? button : primary)('Wear the cape', () => cape(sel.cape), { k: 'wear_cape', off: v.cape === sel.cape ? 'Cape worn' : null }) : null],
    }),
  });
}
function wear(what: string, list: { id: string; name: string; lead?: Node }[], now: string | undefined, set: (id?: string) => void, k: string, none: string, says: string) {
  const line = (id: string | undefined, name: string, lead?: Node) => row({ k: k + (id ?? 'none'), on: now === id, go: () => { close(); set(id); }, lead, name, side: now === id ? h('small', null, ic('check', 'in'), 'Worn') : null });
  const close = details(what, [line(undefined, none), ...list.map((x) => line(x.id, x.name, x.lead)), h('p', null, says)], k + 'card');
}
