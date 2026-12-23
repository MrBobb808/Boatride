// Collection: the inscriptions read, and every kind of foe slain (bestiary.ts knows them). Trophies are valor.ts,
// weapon mastery and the armor sets progression.ts, and the Codex is the Phaser build's (codexMenu.ts).
import { G } from '../game/ctx';
import { LORE } from '../game/data';
import { h } from './dom';
import { int } from '../core/fmt';
import { ic, row } from './kit';
import { listPage, dock, type PageCtx } from './page';

let on: string | null = null;
export function lorePage(c: PageCtx) {
  const s = G.save, list = s.lore.filter((id) => LORE[id]), sel = list.includes(on!) ? on! : list[list.length - 1], L = sel ? LORE[sel] : null;
  return listPage({
    cls: 'words', head: list.length ? h('span', null, `${int(list.length)} of ${int(Object.keys(LORE).length)} read`) : null,
    rows: [...list].reverse().map((id) => row({ k: 'l_' + id, on: id === sel, go: () => { on = id; c.rerender(); }, lead: h('span', { class: 'tile dark' }, ic('book')), name: LORE[id].title, sub: LORE[id].ref })),
    empty: 'No inscriptions yet. Those you read on walls and stones are kept here, word for word.',
    dock: L ? dock(c, { title: L.title, sub: L.ref, moreK: 'lore_read',
      text: () => [h('p', { class: 'verse big' }, '“' + L.text + '”'), L.note ? h('p', null, L.note) : null, !/KJV/.test(L.ref) ? null : h('p', { class: 'dim' }, 'Scripture is quoted from the King James Version. The kingdoms and people of this story are fictional.')] }) : null,
  });
}
