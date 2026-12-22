// Journey, Chapters: a line for each of the fourteen, opened on the one under way; beside it what it is and the way
// there. The game's other ways to play are modes.ts.
import { G } from '../game/ctx';
import { ROOMS, chapterOf } from '../game/rooms';
import { CHAPTERS, chapterOpen, travelToChapter, type ChapterDef } from '../game/chapters';
import { h } from './dom';
import { int } from '../core/fmt';
import { ic, primary, button, row, kv } from './kit';
import { listPage, dock, type PageCtx } from './page';

/** A host build that can play a finished chapter again (the Phaser build) sets `start`; the page then offers Replay. It
 * may also say what seal a chapter bears and how many of its hidden rooms are found. */
export const chapterReplay: { start: ((c: ChapterDef) => void) | null; seal?: (c: ChapterDef) => string | null; hidden?: (c: ChapterDef) => [number, number] | null } = { start: null };

let on: number | null = null;
export function chaptersPage(c: PageCtx) {
  const s = G.save, W = G.world, here = chapterOf(W.room.id), busy = W.bossActive || W.transitioning, hides = CHAPTERS.some((x) => x.reached() && chapterReplay.hidden?.(x));
  const sel = CHAPTERS.find((x) => x.n === on) ?? CHAPTERS.find((x) => x.n === here) ?? CHAPTERS[0], open = chapterOpen(sel), at = here === sel.n && sel.reached();
  const state = (x: ChapterDef) => (!chapterOpen(x) ? `After Chapter ${CHAPTERS[x.n - 2].roman}` : here === x.n && x.reached() ? 'You are here' : x.done() ? 'Done' : x.reached() ? 'Under way' : 'Ready to begin');
  const altars = Object.values(ROOMS).filter((r) => chapterOf(r.id) === sel.n && !r.secret && r.id !== 'trial_arena').flatMap((r) => r.ents.filter((e) => e.t === 'altar').map((e) => (e as { id: string }).id));
  const found = chapterReplay.hidden?.(sel), leave = (go: () => void) => () => { c.close(); go(); };
  return listPage({
    head: [h('span', null, `${CHAPTERS.filter((x) => x.done()).length} of ${CHAPTERS.length} done`), hides ? h('span', null, 'Hidden rooms') : null],
    rows: CHAPTERS.map((x) => { const f = x.reached() ? chapterReplay.hidden?.(x) : null, seal = chapterReplay.seal?.(x); return row({ k: `ch_${x.n}`, on: x === sel, off: !chapterOpen(x), go: () => { on = x.n; c.rerender(); }, attrs: { 'data-hidden': f ? f.join('/') : undefined },
      lead: h('span', { class: 'rn' }, x.roman), name: x.title, sub: [here === x.n && x.reached() ? h('span', { class: 'gold' }, state(x)) : state(x), seal ? `, ${seal}` : null] as unknown as string, side: f ? h('span', { class: 'plain' }, `${f[0]} of ${f[1]}`) : null }); }),
    dock: dock(c, {
      title: sel.title, sub: [`Chapter ${sel.roman}`, chapterReplay.seal?.(sel) ? `, ${chapterReplay.seal(sel)}` : ''].join(''),
      text: () => (!open ? [h('p', null, `It opens when Chapter ${CHAPTERS[sel.n - 2].roman} is done.`)] : [h('p', null, sel.blurb), h('div', null, kv('Made for level', int(sel.level), false, undefined, 'ch_level'), sel.reached() && altars.length ? kv('Altars kindled', `${altars.filter((a) => s.altarsLit.includes(a)).length} of ${altars.length}`) : null, sel.reached() && found ? kv('Hidden rooms found', `${found[0]} of ${found[1]}`) : null),
        busy ? h('p', { class: 'dim' }, 'The way opens when this fight is done.') : null]),
      act: !open ? [button([ic('lock', 'in'), 'Locked'], () => {}, { k: 'ch_locked', cls: 'wide', off: 'Locked' })]
        : [at ? primary('Show on map', () => c.goto('map'), { k: 'ch_map', auto: true }) : primary(sel.reached() ? 'Travel' : 'Begin', leave(() => travelToChapter(sel)), { k: 'ch_go', auto: true, off: busy ? 'Not now' : null })],
      also: () => (!open ? [] : [sel.done() && chapterReplay.start ? button('Replay', leave(() => chapterReplay.start!(sel)), { k: 'ch_replay', off: busy ? 'Not now' : null }) : null, at ? button('To its camp', leave(() => travelToChapter(sel)), { k: 'ch_go', off: busy ? 'Not now' : null }) : null]),
    }),
  });
}
