// The altar's card: go on, spend what was won, walk out at another altar, learn anew. Travel and the host's own page are
// second pages of the same card, so Back steps out of them first.
import { G, flag } from '../game/ctx';
import { ROOMS, chapterOf } from '../game/rooms';
import { nextChapter, travelToChapter, trainingOpen, modeHost } from '../game/chapters';
import { altarName, travelGroups, travelBlocked, travelTo } from '../game/travel';
import { h, pushLayer, popLayer, clear, focusFirst } from './dom';
import { ic, loz, primary, button, twice, fading } from './kit';
import { count, int } from '../core/fmt';
import { HEROES } from './heroes';
import { installTips } from './statTips';
import { pause } from './shell';
import { openMenu } from './menus';
import { startNewGamePlus } from '../app';
import type { Kid } from './page';

/** A host build's own page of the altar's card (the Phaser build's Learn anew): its line in the list, and what it
 * shows, redrawn by `redraw`. */
interface AltarPage { id: string; label: string; sub: () => string; page: (redraw: () => void) => (HTMLElement | null)[] }
let altarPage: AltarPage | null = null;
export function setAltarPage(p: AltarPage) { altarPage = p; }
/** A host build's own first line of the card, over the road's next (the Phaser build's way back to where the hero was
 * called from); `go` runs once the card is closed. */
export const altarHost: { first: ((id: string) => { k: string; icon: string; name: string; sub: string; go: () => void } | null) | null } = { first: null };

export function openAltar(id: string) {
  const s = G.save;
  pause(true);
  let away: 'travel' | 'host' | null = null;
  const title = h('h2'), headBtn = h('span'), body = fading(h('div', { class: 'in scroll' })), foot = h('div', { class: 'act foot' });
  const card = h('div', { class: 'kcard altar', role: 'dialog', 'data-k': 'altar_card' }, h('header', null, title, headBtn), body, foot), layer = h('div', { class: 'layer dim' }, card);
  const done = () => { popLayer(layer); pause(false); };
  const back = (k: string) => button('Back', () => show(null), { k, auto: true });
  const show = (to: typeof away) => {
    away = to;
    clear(body); clear(foot); clear(headBtn);
    body.append(...(to === 'travel' ? travelPage() : to === 'host' ? hostPage() : mainPage()).filter((x): x is Node => x instanceof Node));
    foot.style.display = foot.childNodes.length ? '' : 'none';
    body.scrollTop = 0;
    focusFirst(card);
  };
  const line = (o: { k: string; name: string; sub?: Kid; go: () => void; off?: string | null; mark?: boolean; icon: string }) => h('button', { type: 'button', class: 'kr' + (o.off ? ' off' : ''), 'data-nav': '', 'data-k': o.k, disabled: !!o.off, onclick: o.go },
    h('span', { class: 'tile dark' }, ic(o.icon)), h('span', { class: 'tx' }, h('span', { class: 'nm' }, o.name), h('span', { class: 'sub' }, o.off ?? o.sub)), o.mark ? h('span', { class: 'r gold' }, loz()) : ic('next'));
  const mainPage = (): Kid[] => {
    title.textContent = altarName(id);
    foot.append(primary('Continue', done, { k: 'altar_continue', auto: true }));
    const n = travelGroups(id).reduce((a, g) => a + g.stops.length, 0), nx = nextChapter();
    // Whoever has the most waiting is whose page opens.
    const held = HEROES.map((H) => ({ H, stat: Math.floor(H.self().statPoints), skill: Math.floor(H.self().skillPoints) })), most = [...held].sort((a, b) => b.stat + b.skill - a.stat - a.skill)[0], stat = held.reduce((a, x) => a + x.stat, 0), skill = held.reduce((a, x) => a + x.skill, 0);
    const own = altarHost.first?.(id), ask = ['horde', 'watch', 'trial', 'wilds'].map((m) => modeHost.asks?.(m)).find(Boolean);
    return [
      h('p', { class: 'dim' }, 'Health, Balm and energy restored. Your Echoes stand whole. Saved.'),
      own ? line({ ...own, go: () => { done(); own.go(); }, mark: true }) : null,
      nx ? line({ k: 'altar_journey', icon: 'journey', name: 'Journey on', sub: `Chapter ${nx.roman}, ${nx.title}`, go: () => { done(); travelToChapter(nx); }, mark: true }) : null,
      stat || skill ? line({ k: 'altar_spend', icon: 'stats', name: 'Spend points', sub: [stat ? count(stat, 'stat point') : '', skill ? count(skill, 'skill point') : ''].filter(Boolean).join(', '), go: () => { done(); openMenu(most.H.pre + (most.stat ? 'character' : 'skills')); }, mark: true }) : null,
      n ? line({ k: 'altar_travel', icon: 'map', name: 'Travel', sub: `${count(n, 'kindled altar')} to walk out at`, off: travelBlocked(), go: () => show('travel') }) : null,
      altarPage ? line({ k: 'altar_' + altarPage.id, icon: 'recall', name: altarPage.label, sub: altarPage.sub(), go: () => show('host') }) : null,
      modeHost.label ? (modeHost.hidden?.() ? null : line({ k: 'altar_modes', icon: 'modes', name: modeHost.label, sub: ask ? `${ask} is asking for you` : 'The posts, and what each of them keeps', mark: !!ask, go: () => { done(); openMenu('modes'); } }))
        : trainingOpen() ? line({ k: 'altar_modes', icon: 'modes', name: 'Modes', sub: s.flags.trial_best ? `The Trial and the rest. Best round ${int(Number(s.flags.trial_best))}` : 'The Trial of the Remnant and the rest', go: () => { done(); openMenu('modes'); } }) : null,
      flag('ch1_done') ? h('div', { class: 'slotrow' }, h('div', null, h('span', { class: 'nm' }, 'New Game+'), h('span', { class: 'sub' }, 'Chapter I again with all you have earned. Foes grow stronger.')), twice('Begin', 'begin', () => { done(); startNewGamePlus(); }, { k: 'altar_ngp' })) : null,
    ];
  };
  const hostPage = (): Kid[] => {
    title.textContent = altarPage!.label; card.dataset.page = altarPage!.id; headBtn.append(back('altar_back'));
    return [h('div', { 'data-k': 'anew_page' }), ...altarPage!.page(() => {
      const top = body.scrollTop, k = (document.activeElement as HTMLElement | null)?.dataset?.k;
      show('host');
      body.scrollTop = top;
      if (k) (card.querySelector(`[data-k="${k}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
    })];
  };
  const travelPage = (): Kid[] => {
    title.textContent = 'Walk out at another altar'; headBtn.append(back('travel_back'));
    const blocked = travelBlocked(), groups = travelGroups(id), here = groups.find((g) => g.n === chapterOf(G.world.room.id)) ?? groups[groups.length - 1];
    return [blocked ? h('p', { class: 'loss' }, blocked) : null, ...[here, ...groups.filter((g) => g !== here)].map((g) => h('details', { class: 'fold', open: g === here || g.n === 0 },
      h('summary', { 'data-nav': '', tabindex: '0', 'data-k': `travel_ch_${g.n}` }, ic('next'), g.n ? `Chapter ${g.roman}, ${g.title}` : g.title, h('small', null, int(g.stops.length))),
      h('div', { class: 'cols' }, g.stops.map((st) => { const room = ROOMS[st.room].name; return line({ k: 'travel_' + st.id, icon: 'lamp', name: st.name, sub: room.replace(/^The /, '') === st.name.replace(/^The /, '') ? null : room, off: blocked, go: () => { if (travelBlocked()) return; done(); travelTo(st.id); } }); }))))];
  };
  document.getElementById('ui')!.appendChild(layer);
  installTips(layer);
  show(null);
  pushLayer({ el: layer, onBack: () => (away ? show(null) : done()) });
}
