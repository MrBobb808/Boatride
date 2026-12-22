// The Psalms page, one every hero has (the shared menu's Heroes section): the slots in use, every Psalm (those not yet
// won say who holds them), and Wear or Take off. A Psalm that does nothing for the hero shown is dimmed, with why (it
// stays wearable).
import { addMenuTab, type MenuPageKit } from '../../../remnant/src/ui/menus';
import { h } from '../../../remnant/src/ui/dom';
import { ic, loz, row, button, primary, fading } from '../../../remnant/src/ui/kit';
import { sfx } from '../classic/shim/audio';
import { PSALMS, slots, used, owns, wears, wear, takeOff, psalmIdle, MAX_SLOTS, PAGES, type PsalmId } from './psalms';
import type { PlayableHero } from './style';
import type { PhaserSave } from './save';

interface Host { save: PhaserSave; refreshStats(): void; persist(): void }

export function addPsalmsMenu(host: Host) {
  let on: PsalmId | null = null;
  const cost = (n: number) => h('span', { class: 'pips', title: `${n} ${n === 1 ? 'slot' : 'slots'}` }, Array.from({ length: n }, () => loz()), h('span', { class: 'sr' }, `${n} slots`));
  function page(kit: MenuPageKit) {
    const s = host.save, have = slots(s), use = used(s), hero = kit.hero.id as PlayableHero;
    const rank = (id: PsalmId) => (wears(s, id) ? 0 : owns(s, id) ? 1 : 2);
    const list = [...PSALMS].sort((a, b) => rank(a.id) - rank(b.id)), sel = list.find((p) => p.id === on) ?? list[0];
    const pages = s.keyItems.filter((k) => k.startsWith('psalter_')).length;
    const mine = owns(s, sel.id), worn = wears(s, sel.id), short = sel.cost - (have - use), idle = psalmIdle(hero, sel.id);
    const done = (sound: string) => { sfx(sound as 'uiBack'); host.refreshStats(); host.persist(); kit.rerender(); };
    return h('div', { class: 'pg two' },
      h('div', { class: 'lst' },
        h('div', { class: 'hdr' }, h('span', { class: 'gold', style: 'display:flex;gap:7px;align-items:center', 'aria-hidden': 'true' }, Array.from({ length: MAX_SLOTS }, (_, i) => loz(i < use ? '' : i < have ? 'open' : 'dash'))), h('span', { 'data-k': 'psalms_used' }, `${use} of ${have} slots used`)),
        fading(h('div', { class: 'rows', 'data-scroll': '' }, list.map((p) => {
          const own = owns(s, p.id), wearing = wears(s, p.id), no = psalmIdle(hero, p.id);
          return row({ k: 'psalm_' + p.id, on: p === sel, off: !own || !!no, go: () => { on = p.id; kit.rerender(); }, attrs: { 'data-idle': no ? '1' : '0' },
            name: p.name, sub: [wearing ? [ic('check', 'tick'), 'Worn. '] as unknown as Node : !own ? `${p.bossName[0].toUpperCase()}${p.bossName.slice(1)} holds it. ` : null, no ?? p.desc].flat(), side: cost(p.cost) });
        })))),
      h('div', { class: 'dock' },
        h('div', { class: 'hd' }, h('div', null, h('h2', null, sel.name), h('div', { class: 'sub' }, `${sel.kind}, ${sel.cost} ${sel.cost === 1 ? 'slot' : 'slots'}`))),
        h('div', { class: 'mid' }, h('p', null, sel.desc), idle ? h('p', { class: 'dim' }, `Nothing for ${kit.hero.name}. ${idle}`) : null,
          h('p', { class: 'dim' }, `Every hero wears the same ones. Psalter Pages found: ${pages} of ${PAGES}, each a slot more, up to ${MAX_SLOTS}.`)),
        h('div', { class: 'act' }, worn ? button('Take off', () => { takeOff(s, sel.id); done('uiBack'); }, { k: 'ps_' + sel.id, cls: 'wide', auto: true })
          : primary('Wear', () => { if (wear(s, sel.id)) done('uiConfirm'); }, { k: 'ps_' + sel.id, auto: true, off: !mine ? `Defeat ${sel.bossName}` : short > 0 ? `Needs ${short} more ${short === 1 ? 'slot' : 'slots'}` : null }))));
  }
  addMenuTab('heroes', { id: 'psalms', label: 'Psalms', icon: 'psalms' }, page);
}
