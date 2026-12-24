// The guide's "what now?" card (the HUD's objective chip, or O on a keyboard): the chapter's main quest, what to do
// next and where it is, the rooms between here and there, and every step still ahead to the chapter's boss.
import { QUESTS } from '../../../remnant/src/game/story';
import { CHAPTERS } from '../../../remnant/src/game/chapters';
import { ROOMS, chapterOf } from '../../../remnant/src/game/rooms';
import { FALLEN_CHAPTERS } from '../../../remnant/src/game/fallenChapters';
import { guidePoint, guideRoute, guideRoom } from '../../../remnant/src/game/guide';
import { h } from '../../../remnant/src/ui/dom';
import { sheet } from '../../../remnant/src/ui/runPage';
import { button, primary, fold } from '../../../remnant/src/ui/kit';
import { holdUI } from '../../../remnant/src/ui/ui';
import { openMenu } from '../../../remnant/src/ui/menus';
import { input } from '../classic/shim/input';
import { sfx } from '../classic/shim/audio';
import { G } from '../classic/shim/ctx';
import { runView } from './wilderness/run';

/** Each chapter's main quests, in story order. */
const MAIN: Record<number, string[]> = {
  1: ['m_expedition', 'm_dark', 'm_return'], 2: ['m_tower'], 3: ['m_valley'], 4: ['m_dura'], 5: ['m_feast'], 6: ['m_persia'],
  7: ['m_crown7'], 8: ['m_crown8'], 9: ['m_crown9'], 10: ['m_crown10'], 11: ['m_crown11'], 12: ['m_crown12'], 13: ['m_crown13'],
};

export interface Brief {
  chapter: string;
  quest: string | null;
  now: string;
  /** In the Wilderness: the curses carried, and what they pay. */
  bears?: string;
  where: string | null;
  route: string[];
  ahead: string[];
}

/** What the card says: worked out fresh each time it opens. */
export function brief(): Brief {
  const run = runView();
  if (run) return wildBrief(run);
  const s = G.save, here = G.world.room.id;
  const goal = guideRoom() ?? here, n = chapterOf(goal), ch = CHAPTERS.find((c) => c.n === n);
  const open = (id: string) => !!s.quests[id] && !s.quests[id].done;
  // The chapter the marker leads into decides the quest; failing that, the last main quest still open.
  const id = (MAIN[n] ?? []).find(open) ?? Object.values(MAIN).flat().reverse().find(open) ?? null;
  const q = id ? QUESTS.find((x) => x.id === id) : undefined, stage = id ? s.quests[id].stage : 0;
  const g = guidePoint(), route = guideRoute().map((r) => ROOMS[r]?.name ?? r);
  return {
    chapter: ch ? `Chapter ${ch.roman}, ${ch.title}` : 'The journey',
    quest: q?.title ?? null,
    now: q?.stages[Math.min(stage, q.stages.length - 1)] ?? (g ? 'Follow the trail of light.' : 'Nothing presses right now: explore, rest at an altar, or open Chapters to journey on.'),
    where: g ? g.target.label : null,
    route,
    ahead: id?.startsWith('m_crown') ? crownSteps(Number(id.slice(7))) : q ? q.stages.slice(stage + 1) : [],
  };
}

/** In the Wilderness: the room under foot, the way on, what is carried, and what is still ahead in this land. */
function wildBrief(v: NonNullable<ReturnType<typeof runView>>): Brief {
  const g = guidePoint(), last = Math.floor(v.i / 4) * 4 + 3;
  const names = { fight: 'Two ways', den: 'the Elite Den', altar: 'the Cursed Altar', passage: 'the Passage', guardian: 'the land\'s guardian', rest: 'the well', boss: 'the Morning Gate' };
  return {
    chapter: `${v.land}, room ${v.i + 1} of ${v.road.length}`,
    quest: v.now[0].toUpperCase() + v.now.slice(1),
    now: `${v.fork ? `At the far end stand two doors. Low: ${v.fork[0]}. High: ${v.fork[1]}. Choose one; there is no way back.` : v.now.endsWith('Passage') ? 'Cross to the far line. The quicker, the better its grade; fire warns before it burns.' : v.now === 'the guardian' ? 'Fell it for the land\'s Pattern. Watch for the marks on the ground.' : v.now === 'the well' ? 'Rest, spend your manna, and go on.' : 'Clear the room, then go on to the right.'}`,
    bears: v.curses.length ? `You bear ${v.curses.map((c) => c.name).join(' and ')}: ${v.curses.map((c) => c.line).join(' ')} Manna ×${v.mult}.` : undefined,
    where: g ? g.target.label : null,
    route: [],
    ahead: v.road.slice(v.i + 1, last + 1).map((r) => (r.stop ? names[r.stop] : 'a room of your choosing')),
  };
}

/** A Crown chapter's road to its boss, spelled out: each objective still to do after the next, then the throne. */
function crownSteps(n: number) {
  const c = FALLEN_CHAPTERS.find((x) => x.n === n);
  if (!c) return [];
  const verb = n === 7 ? 'Defeat' : n === 8 ? 'Cleanse' : n === 9 ? 'Release' : n === 11 ? 'Cast down' : n === 12 ? 'Overturn' : n === 13 ? 'Break' : 'Relight';
  const left = c.objectives.filter((o) => !G.save.flags[o.flag]);
  return [
    ...left.slice(1).map((o) => `${verb} the ${o.name} in ${ROOMS[o.room]?.name ?? o.room}${n === 7 ? '' : ' (clear its guards first)'}.`),
    `With both done the throne is unsealed: rest at the altar on ${ROOMS[c.ridge]?.name ?? c.ridge}, then face ${c.name} in ${ROOMS[c.arena]?.name ?? c.arena}.`,
  ];
}

/** One quiet line under the road's own objective, from whoever is waiting elsewhere (game/postScenes.ts). */
export const hintHost: { line: (() => string | null) | null } = { line: null };

let open = false;
export const hintOpen = () => open;

/** Show the card. It holds the game still; Close, Back or a tap outside dismisses it. */
export function showHint() {
  if (open || !G.save || !G.world?.room) return;
  open = true;
  holdUI(1);
  const b = brief(), waiting = runView() ? null : hintHost.line?.() ?? null;
  const route = b.route.length > 1 ? b.route.map((r, i) => (i ? ` → ${r}` : `${r} (you)`)).join('') : b.where ? 'It is in this room. Follow the trail of light to it.' : null;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true; open = false;
    card.close(); holdUI(-1); sfx('uiBack'); input.flush();
  };
  const to = (page: string) => () => { close(); openMenu(page); };
  const card = sheet(false, { k: 'guide_card', title: b.quest ?? 'What now?', sub: b.chapter, body: [
    h('p', { class: 'bone', 'data-k': 'guide_now' }, b.now), b.bears ? h('p', { class: 'dim' }, b.bears) : null,
    b.where ? h('div', { class: 'kv2 long' }, h('div', { class: 'ln' }, h('span', null, 'Head for'), h('b', null, b.where)), route ? h('p', null, route) : null) : null,
    waiting ? h('p', { class: 'dim', 'data-k': 'guide_rest' }, waiting) : null,
    b.ahead.length ? fold('guide_ahead', `Still ahead, ${b.ahead.length}`, false, h('ol', { class: 'ahead' }, b.ahead.map((t) => h('li', null, t)))) : null,
  ], foot: [...(runView() ? [button('The run', to('map'), { k: 'guide_map' })] : [button('Quests', to('quests'), { k: 'guide_journal' }), button('Chapters', to('chapters'), { k: 'guide_chapters' }), button('Show on map', to('map'), { k: 'guide_map' })]), primary('Close', close, { k: 'guide_close', auto: true })] }, close, 'guide');
  card.el.addEventListener('pointerup', (e) => { if (e.target === card.el) close(); });
  sfx('uiConfirm');
}
