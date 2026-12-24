// The pages the home screen opens, fetched only then: the Proving (the ring of stones: the Trial and what is held in the
// same ring), All calls (the day's and the week's, each with its way in) and the Chronicle (the month's thirty steps, and
// what an earlier month still owes).
import { CAPES } from '../../../remnant/src/game/valor';
import './homeCards.css';
import { rushRoster } from '../../../remnant/src/game/rushKeys';
import { dailyFor, rankedUsed } from '../../../remnant/src/game/daily';
import { ICON_PATHS } from '../../../remnant/src/ui/iconPaths';
import { popLayer, pushLayer } from '../../../remnant/src/ui/dom';
import { int, count } from '../../../remnant/src/core/fmt';
import { dayBoss, progress, stepProgress, stepOf, stepText, monthName, buyOwed, MARKS, STEPS, STEP_MARKS, OWED_COST, type DayCall, type DayMode } from './day';
import { el, pressable, callText, row, type HomeMode } from './home';
import { RING, hint, nextShut, postOpen } from './posts';
import { writeSave, type PhaserSave } from './save';

/** A full page with its title and Back in the head. */
function page(k: string, title: string, sub: string, inner: HTMLElement) {
  const root = el('div', 'hm-page'), back = pressable('hm-btn', k === 'chronicle' ? 'chron_back' : `${k}_back`, () => close(), 'Back');
  const close = () => popLayer(root);
  root.dataset.k = k; root.setAttribute('role', 'dialog'); if (k !== 'proving') back.dataset.autofocus = '';
  root.append(el('header', '', el('div', '', el('h1', '', title), el('p', 'hm-s', sub)), back), inner);
  document.body.appendChild(root);
  pushLayer({ el: root, nav: 'button', onBack: close });
  return close;
}
/** The ring: what is open in it, each row starting it, and a hint at one thing still to come. */
export function openProving(s: PhaserSave, start: (mode: HomeMode) => void) {
  const f = s.flags as Record<string, unknown>, best = (k: string, none: string) => (Number(f[k]) > 0 ? `Best round ${int(Number(f[k]))}` : none);
  const used = rankedUsed(dailyFor().key), rush = rushRoster(s.defeated ?? []).length;
  const list = el('div', 'hm-in hm-ring'), add = (mode: 'trial' | 'daily' | 'rush' | 'gauntlet' | 'extreme', icon: string, name: string, what: string, says: string, on = false) => {
    if (!postOpen(s, mode === 'trial' ? 'proving' : mode)) return;
    const b = row(`title_${mode}`, ICON_PATHS[icon], name, says, on, () => { close(); start(mode); });
    b.lastElementChild!.append(el('small', '', what));
    list.append(b);
  };
  add('trial', 'trial', 'Trial of the Remnant', 'Rounds without end, each harder.', best('trial_best', 'No round stood yet'));
  add('daily', 'daily', 'Daily Challenge', 'Ten waves, the same for everyone today.', used ? 'Practice open' : 'Ranked run open', !used);
  add('rush', 'rush', 'Boss Rush', 'Every boss you have beaten, in a row.', rush === 1 ? '1 boss ready' : `${rush} bosses ready`);
  add('gauntlet', 'crown', 'Boss Gauntlet', 'A stronger boss each round.', best('boss_trial_best', 'No round stood yet'));
  add('extreme', 'pillar', 'Extreme Survival', 'The Trial at its hardest, with no blessings dropped.', best('extreme_best', 'No round stood yet'));
  const shut = nextShut(s, RING);
  if (shut) { const p = el('p', 'hm-more hm-s hm-dim', hint(shut)); p.dataset.k = 'proving_shut'; list.append(p); }
  const close = page('proving', 'The Proving', 'The ring of stones near the Rest.', list);
  (list.querySelector('button') as HTMLElement).dataset.autofocus = '';
}
function tick() { const t = el('i', 'hm-tick'); t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7"/></svg>'; return t; }

export function openCalls(s: PhaserSave, start: (mode: DayMode) => void) {
  const d = s.day!, boss = dayBoss(s), sp = stepProgress(d);
  const row = (c: DayCall, weekly: boolean) => {
    const [text, more] = callText(c.text), clean = c.mode === 'dayboss' && !!c.paid && s.flags.day_boss_medal === s.flags.day_boss_done;
    const says = [c.mode === 'dayboss' && boss ? `${boss.name}, under ${boss.condName}. ${clean ? 'Untouched: the medal is yours' : 'Untouched wins a medal'}` : more, `${weekly ? MARKS.weekly : MARKS.call} marks${c.paid ? ', done' : c.goal > 1 ? `, ${int(progress(s, c, weekly))} of ${int(c.goal)}` : ''}${!c.paid && c.mins ? `, about ${c.mins} min` : ''}`];
    const li = el('li', 'hm-li' + (c.paid ? ' done' : ''), tick(), el('span', '', text, ...says.filter(Boolean).map((t) => el('small', '', t))));
    li.dataset.k = weekly ? 'title_weekly' : 'title_call';
    if (!c.paid) { const go = pressable('hm-btn', `go_${c.tally}`, () => { close(); start(c.mode); }, 'Go'); go.setAttribute('aria-label', `Go: ${c.text}`); li.append(go); }
    return li;
  };
  const group = (title: string, side: string, list: DayCall[], weekly: boolean) => el('div', '', el('h2', '', title, el('span', 'hm-s hm-dim', side)), el('ol', '', ...list.map((c) => row(c, weekly))));
  const inner = el('div', 'hm-in', group('Today', `all of them, ${MARKS.all} more`, d.calls, false), group('This week', '', d.weekly, true));
  const chron = el('p', 'hm-s', sp.done ? `The Chronicle of ${monthName(d.chron.month)} is finished.` : `Chronicle of ${monthName(d.chron.month)}: step ${d.chron.step + 1} of ${STEPS}, ${sp.have} of ${sp.need} marks. Next: ${stepText(s, d.chron.step + 1, d.chron.month)}.`);
  chron.dataset.k = 'title_chronicle'; chron.style.marginTop = '12px';
  inner.lastElementChild!.append(chron);
  const close = page('calls', 'All calls', `Day ${d.streak} in a row. One missed day a week is forgiven.`, inner);
}

export function openChronicle(s: PhaserSave) {
  const d = s.day!, month = d.chron.month, sp = stepProgress(d), at = d.chron.step + 1;
  const list = el('ol', '');
  for (let n = 1; n <= STEPS; n++) {
    const st = stepOf(n, month), li = el('li', 'hm-step' + (n < at ? ' got' : n === at ? ' next' : '') + (st.kind === 'cape' || st.kind === 'legend' ? ' big' : ''), el('b', '', String(n)), el('span', '', stepText(s, n, month)), el('span', 'r', n < at ? 'Given' : n === at ? 'Next' : ''));
    list.append(li);
  }
  const bar = el('div', 'hm-bar', el('i')); (bar.firstElementChild as HTMLElement).style.width = `${sp.done ? 100 : Math.round((sp.have / sp.need) * 100)}%`;
  const info = el('div', '', el('p', 'hm-fig', sp.done ? 'Every step given' : stepText(s, at, month)), bar, el('p', 'hm-s', sp.done ? 'A new one opens with the month.' : `${sp.have} of ${STEP_MARKS} marks to step ${at}. ${int(d.chron.marks)} earned this month.`), el('p', 'hm-s hm-dim', `Each call of the day gives ${MARKS.call}, all of them ${MARKS.all} more, each of the week ${MARKS.weekly}. Nothing here is sold, and nothing earned is taken back.`));
  info.lastElementChild!.setAttribute('style', 'margin-top:8px');
  if (d.owed?.length) {
    info.append(el('h2', '', 'From earlier months', el('span', 'hm-s hm-dim', count(d.spare ?? 0, 'spare mark'))));
    for (const id of d.owed) {
      const b = pressable('hm-btn hm-owed', 'chron_owed', () => { if (buyOwed(s, id)) { writeSave(s); close(); openChronicle(s); } }, `${CAPES[id]?.name ?? id}, ${OWED_COST} spare marks`);
      b.disabled = (d.spare ?? 0) < OWED_COST;
      info.append(b);
    }
  }
  const close = page('chronicle', `The Chronicle of ${monthName(month)}`, sp.done ? 'Finished' : `Step ${at} of ${STEPS}`, el('div', 'hm-in hm-steps', info, el('div', '', list)));
  list.children[Math.max(0, at - 3)]?.scrollIntoView({ block: 'start' });
}
