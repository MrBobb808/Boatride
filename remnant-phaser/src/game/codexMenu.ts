// Collection → Codex: every Legendary Power, whose it is, the rank it is held at, what that adds and what the next rank
// gives (the shared game/legendRanks.ts). Learned ones first; Dov imprints them.
import { addMenuTab, rankLines } from '../../../remnant/src/ui/menus';
import { h } from '../../../remnant/src/ui/dom';
import { G } from '../classic/shim/ctx';
import { LEGENDS, LEGEND_IDS, RANK_MAX, codexRank, type LegendHero } from '../../../remnant/src/game/legendary';

const WHOSE: Record<LegendHero, string> = { elior: 'Elior', tirzah: 'Tirzah', uri: 'Uri', barak: 'Barak', both: 'Any hero' };

export function addCodexMenu() {
  addMenuTab('collection', { id: 'codex', label: 'Codex', icon: 'sigil' }, () => {
    const s = G.save, ids = LEGEND_IDS.slice().sort((a, b) => Number(codexRank(s, b) > 0) - Number(codexRank(s, a) > 0));
    const learned = ids.filter((id) => codexRank(s, id)).length, deepest = ids.filter((id) => codexRank(s, id) >= RANK_MAX).length;
    return h('div', { class: 'col scroll', style: 'flex:1' },
      h('div', { class: 'box' }, h('h3', null, 'The Codex'),
        h('p', { class: 'muted' }, 'Break a legendary piece down (sell it, or have Dov dismantle it) and its power is written here for good. Another piece of the same power deepens it, to rank III, on every piece that carries it. Dov imprints a learned power onto other gear.'),
        h('div', { class: 'eyebrow', 'data-k': 'codex_count' }, `${learned} of ${ids.length} learned · ${deepest} at rank III`)),
      h('div', { class: 'ability-catalog' }, ids.map((id) => {
        const l = LEGENDS[id], known = codexRank(s, id) > 0;
        return h('div', { class: 'ability-card' + (known ? ' equipped' : ''), 'data-nav': '', tabindex: 0 },
          h('h3', { style: `color:${known ? l.color : 'var(--muted)'}` }, `✦ ${l.name}`),
          h('div', { class: 'eyebrow' }, WHOSE[l.hero]),
          h('p', null, l.desc), rankLines(id));
      })));
  });
}
