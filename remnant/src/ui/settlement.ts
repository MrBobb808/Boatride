// The notice board at Remnant's Rest: how the settlement stands, and the
// residents' requests to take on and turn in.

import { G } from '../game/ctx';
import { h, pushLayer, popLayer, clear, focusFirst } from './dom';
import { button, primary } from './kit';
import { int, count } from '../core/fmt';
import { ITEMS } from '../game/data';
import { sfx } from '../audio/audio';
import { pause } from './shell';
import { NPC_DEFS } from '../game/props';
import { REST_QUESTS, REST_TIERS, questPosted, questState, questReady, restTier, restNext, restResidents, restSave } from '../game/settlement';

let open = false;
/** A host build's own part of the board, above the residents' requests (the Phaser build's calls of the day), and a line
 * more of how the settlement stands. */
export const boardHost: { above: (() => Node | null) | null; folk: (() => string | null) | null } = { above: null, folk: null };

export function openBoard() {
  if (open || G.world.room.id !== 'remnant_rest') return;
  open = true;
  pause(true);
  sfx('uiOpen');
  const close = () => {
    if (!open) return;
    open = false;
    popLayer(layer);
    pause(false);
  };
  const head = h('h2', { 'data-k': 'rest_tier' }), body = h('div', { class: 'in scroll' }), card = h('div', { class: 'kcard altar', role: 'dialog', 'data-k': 'rest_board' }, h('header', null, head, button('Leave', close, { k: 'rest_close' })), body), layer = h('div', { class: 'layer dim' }, card);
  const render = () => {
    const held = (document.activeElement as HTMLElement | null)?.dataset?.k, top = body.scrollTop;
    clear(body);
    const tier = restTier(), titles = restSave().titles, next = restNext(), people = restResidents().length, list = REST_QUESTS.filter((q) => questPosted(q) || questState(q));
    head.textContent = `${REST_TIERS[tier].name}, the board`;
    body.append(h('p', null, `${REST_TIERS[tier].sub} ${count(people, 'familiar face lives', 'familiar faces live')} here.${next ? ` The Rest will grow with ${next}.` : ' The Rest is all it hoped to be.'}`),
      h('p', { class: 'dim', 'data-k': 'rest_titles' }, titles.length ? 'Titles: ' + titles.join(', ') : 'Help the residents to earn titles.'));
    const folk = boardHost.folk?.();
    if (folk) body.append(h('p', { 'data-k': 'rest_folk' }, folk));
    const own = boardHost.above?.();
    if (own) body.append(own, h('h3', null, 'What people have asked for'));
    if (!list.length) body.append(h('p', null, 'No requests yet. Come back as the Rest grows.'));
    for (const q of list) {
      const st = questState(q), [have, want] = st ? q.progress(st) : [0, 0], ready = !!st && !st.done && questReady(q);
      const reward = [q.reward.silver ? `${int(q.reward.silver)} silver` : '', ...Object.entries(q.reward.mats ?? {}).map(([m, n]) => `${n} ${ITEMS[m]?.name ?? m}`), q.reward.title ? `the title "${q.reward.title}"` : ''].filter(Boolean).join(', ');
      body.append(h('div', { class: 'slotrow' }, h('div', null, h('span', { class: 'nm' }, q.title), h('span', { class: 'sub' }, `${NPC_DEFS[q.giver]?.name ?? q.giver}: ${q.ask}`), h('span', { class: 'sub' }, `${st && !st.done ? `${Math.min(have, want)} of ${want}. ` : ''}For ${reward}.`)),
        (ready ? primary : button)(ready ? 'Turn in' : 'Take it on', () => { if (ready ? G.world.story.rest.turnIn(q.id) : G.world.story.rest.accept(q.id)) render(); }, { k: 'rq_' + q.id, off: st?.done ? 'Done' : st && !ready ? 'Under way' : null })));
    }
    body.scrollTop = top;
    const back = held ? card.querySelector<HTMLElement>(`[data-k="${held}"]:not([disabled])`) : null;
    if (back) back.focus({ preventScroll: true }); else focusFirst(card);
  };
  document.getElementById('ui')!.appendChild(layer);
  render();
  pushLayer({ el: layer, onBack: close });
}

export const boardOpen = () => open;
