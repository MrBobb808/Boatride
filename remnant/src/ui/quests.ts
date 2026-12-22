// Journey, Quests: the main story first and open, the side quests under it, what is done folded away with its count.
import { G } from '../game/ctx';
import { QUESTS, type QuestDef } from '../game/story';
import { h } from './dom';
import { int } from '../core/fmt';
import { ic, loz, primary, button, row } from './kit';
import { listPage, dock, noDock, type PageCtx } from './page';

const kind = (q: QuestDef) => (q.kind === 'main' ? 'Main story' : 'Side quest');
/** Inscriptions Mara asks for. */
const TEMPLE = ['eph610', 'eph612', 'cor104', 'isa4031', 'josh620'];
let on: string | null = null, showDone = false;

export function questsPage(c: PageCtx) {
  const s = G.save, all = QUESTS.filter((q) => s.quests[q.id]);
  const open = all.filter((q) => !s.quests[q.id].done).sort((a, b) => Number(b.kind === 'main') - Number(a.kind === 'main')), done = all.filter((q) => s.quests[q.id].done);
  const now = (q: QuestDef) => q.stages[Math.min(s.quests[q.id].stage, q.stages.length - 1)];
  const sel = all.find((q) => q.id === on && (showDone || !s.quests[q.id].done)) ?? open[0] ?? (showDone ? done[0] : undefined);
  const line = (q: QuestDef) => row({ k: 'q_' + q.id, on: q === sel, go: () => { on = q.id; c.rerender(); }, name: q.title,
    sub: s.quests[q.id].done ? [ic('check', 'tick'), 'Done'] : h('span', { class: 'two-lines' }, now(q)), side: h('small', null, kind(q)) });
  return listPage({
    head: h('span', null, open.length ? `Open, ${int(open.length)}` : 'Nothing open'),
    rows: [...open.map(line), done.length ? button([`Done, ${int(done.length)}`, ic('next')], () => { showDone = !showDone; c.rerender(); }, { k: 'q_done', cls: 'unfold' + (showDone ? ' open' : '') }) : null, ...(showDone ? done.map(line) : [])],
    empty: 'No quests yet. The story brings the first, and what you are asked to do is kept here.',
    dock: sel ? questDock(c, sel) : noDock('Every quest is done.'),
  });
}

function questDock(c: PageCtx, q: QuestDef) {
  const s = G.save, st = s.quests[q.id], at = Math.min(st.stage, q.stages.length - 1);
  const step = (text: string, now: boolean) => h('p', { class: 'step' + (now ? ' now' : '') }, now ? loz() : ic('check'), h('span', null, text));
  return dock(c, {
    title: q.title, sub: kind(q) + (st.done ? ', done' : ''),
    text: () => [
      st.done ? h('p', null, q.done) : null,
      ...q.stages.slice(0, st.done ? q.stages.length : at).map((t) => step(t, false)), st.done ? null : step(q.stages[at], true),
      q.id === 's_secrets' ? h('p', { class: 'dim' }, `${s.secrets.length} of 5 found.`) : null,
      q.id === 's_mara' ? h('p', { class: 'dim' }, `Temple inscriptions remembered: ${TEMPLE.filter((l) => s.lore.includes(l)).length}`) : null,
    ],
    act: st.done || q.kind !== 'main' ? undefined : [primary('Show on map', () => c.goto('map'), { k: 'q_map', auto: true })],
  });
}
