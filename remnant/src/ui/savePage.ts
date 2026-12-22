// Settings, Save: the journey kept, its three slots, a host build's backup, the code that carries one between devices,
// New Game+ and the way out.
import { G, flag } from '../game/ctx';
import { ROOMS } from '../game/rooms';
import { saveSlot, listSlots, lastSlot, deleteSlot, exportCode, importCode } from '../game/save';
import { returnToTitle, startNewGamePlus, loadGameSlot } from '../app';
import { h } from './dom';
import { int, span } from '../core/fmt';
import { primary, button, setting, twice } from './kit';
import { openMenu } from './menus';
import type { Kid, PageCtx } from './page';

/** The boxes a host build adds of its own, already made of these parts. */
type Host = Partial<Record<'recoveryMenu' | 'offlineMenu' | 'backupMenu', () => HTMLElement | null>>;
const when = (ms: number) => new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function savePage(c: PageCtx) {
  const s = G.save, W = G.world as unknown as Host;
  const slot = (sl: ReturnType<typeof listSlots>[number]) => {
    const n = sl.slot + 1, mine = sl.slot === G.slot, d = sl.data;
    return h('div', { class: 'slotrow' + (mine ? ' on' : '') }, h('div', null, h('span', { class: 'nm' }, `Slot ${n}`, mine ? h('small', null, ' in play') : null), h('span', { class: 'sub' }, d ? `Level ${int(d.level)}, ${ROOMS[d.room]?.name ?? d.room}. ${span(d.playtime)}, ${when(d.updated)}` : 'Empty')),
      mine ? null : h('div', { class: 'also' }, d ? button('Load', () => { G.world.autosave(true); c.close(); loadGameSlot(sl.slot); }, { k: 'ld' + sl.slot }) : null,
        d ? twice('Overwrite', `overwrite slot ${n}`, () => { saveSlot(sl.slot, s); G.ui.toast(`Saved to slot ${n}`, 'good'); c.rerender(); }, { k: 'sv' + sl.slot }) : button('Save here', () => { saveSlot(sl.slot, s); G.ui.toast(`Saved to slot ${n}`, 'good'); c.rerender(); }, { k: 'sv' + sl.slot }),
        d ? twice('Delete', `delete slot ${n}`, () => { deleteSlot(sl.slot); c.rerender(); }, { k: 'dl' + sl.slot }) : null));
  };
  const area = h('textarea', { class: 'code', 'data-nav': '', 'data-k': 'code', 'aria-label': 'Save code', placeholder: 'A save code goes here.' });
  const code: Kid[] = [h('h2', null, 'Save code'), h('p', { class: 'note' }, 'On iPhone, the Home Screen app and Safari keep separate saves. Copy a code from one and import it in the other.'), area,
    h('div', { class: 'also' }, s ? button('Copy my code', () => {
      const t = exportCode(G.save); area.value = t;
      navigator.clipboard?.writeText(t).then(() => G.ui.toast('Save code copied', 'good')).catch(() => { area.select(); G.ui.toast('Select the code and copy it', 'info'); });
    }, { k: 'exp' }) : null, twice('Import', s ? 'replace this slot' : 'begin from this code', () => {
      const d = importCode(area.value);
      if (!d) { G.ui.toast('That code could not be read.', 'warn'); return; }
      saveSlot(s ? G.slot : 0, d); c.close(); loadGameSlot(s ? G.slot : 0);
    }, { k: 'imp' }))];
  // Opened from the title, before any journey is loaded.
  if (!s) return h('div', { class: 'pg read scroll set', 'data-scroll': '' }, lastSlot() !== null ? setting('Your last journey', 'Its chapters and every other way to play are in its menu.', button('Continue to game modes', () => { const at = lastSlot(); c.close(); if (at !== null && loadGameSlot(at)) openMenu('modes'); }, { k: 'load_game_modes' }), 'load_game_modes') : null, code as Node[]);
  return h('div', { class: 'pg read scroll set', 'data-scroll': '' },
    h('div', { class: 'sr open first' }, h('span', { class: 'nm' }, 'This journey'), h('div', { class: 'also' }, primary('Save now', () => { G.world.autosave(); G.ui.toast('Saved', 'good'); c.rerender(); }, { k: 'save', auto: true }), twice('Quit to title', 'save and quit', () => { G.world.autosave(true); c.close(); returnToTitle(); }, { k: 'quit' })),
      h('p', { class: 'why' }, 'It also saves itself at altars, at story moments and between rooms.')),
    h('h2', null, 'Slots'), listSlots().map(slot),
    W.backupMenu?.(), W.recoveryMenu?.(), code as Node[], W.offlineMenu?.(),
    flag('ch1_done') ? [h('h2', null, 'New Game+'), setting('Begin Chapter I again', 'All you have won stays yours: levels, gear, skills, Echoes and records. The story, its rooms and its bosses begin again, and foes grow stronger and give more experience.', twice('Begin New Game+', 'begin Chapter I again', () => { c.close(); startNewGamePlus(); }, { k: 'ngp' }), 'ngp')] : null);
}
