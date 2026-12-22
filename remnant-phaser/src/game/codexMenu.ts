// Collection, Codex: every Legendary Power, whose it is, the rank it is held at, what that adds and what the next rank
// gives (the shared game/legendRanks.ts). Learned ones first; Dov imprints them.
import { addMenuTab, rankLines } from '../../../remnant/src/ui/menus';
import { h } from '../../../remnant/src/ui/dom';
import { ic, row } from '../../../remnant/src/ui/kit';
import { listPage, dock } from '../../../remnant/src/ui/page';
import { G } from '../classic/shim/ctx';
import { LEGENDS, LEGEND_IDS, RANK_MAX, codexRank, type LegendHero } from '../../../remnant/src/game/legendary';
import { ROMAN } from '../../../remnant/src/game/legendRanks';

const WHOSE: Record<LegendHero, string> = { elior: 'Elior', tirzah: 'Tirzah', uri: 'Uri', barak: 'Barak', both: 'Any hero' };

export function addCodexMenu() {
  let on: string | null = null;
  addMenuTab('collection', { id: 'codex', label: 'Codex', icon: 'sigil' }, (c) => {
    const s = G.save, rank = (id: string) => codexRank(s, id), ids = LEGEND_IDS.slice().sort((a, b) => Number(rank(b) > 0) - Number(rank(a) > 0)), learned = ids.filter(rank).length, deepest = ids.filter((id) => rank(id) >= RANK_MAX).length;
    const sel = on ?? ids[0], l = LEGENDS[sel];
    return listPage({
      head: h('span', { 'data-k': 'codex_count' }, `${learned} of ${ids.length} learned, ${deepest} at rank III`),
      rows: ids.map((id) => row({ k: 'power_' + id, on: id === sel, off: !rank(id), go: () => { on = id; c.rerender(); }, lead: h('span', { class: 'tile dark', style: rank(id) ? `color:${LEGENDS[id].color}` : undefined }, ic(rank(id) ? 'sigil' : 'lock')), name: LEGENDS[id].name, sub: WHOSE[LEGENDS[id].hero], side: h('small', null, rank(id) ? `Rank ${ROMAN[rank(id)]}` : 'Not learned') })),
      dock: dock(c, { title: l.name, sub: WHOSE[l.hero], text: () => [h('p', null, l.desc), rankLines(sel), h('p', { class: 'dim' }, 'Selling or dismantling a piece writes its power here for good. Dov imprints a learned power on other gear.')] }),
    });
  });
}
