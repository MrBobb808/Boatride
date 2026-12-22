// The Trial's Game Over card and its leaderboards: this device's board, and
// in the claude.ai preview a shared one for everyone who plays there.

import { h, btn } from './dom';
import { holdUI } from './ui';
import { input } from '../core/input';
import { sfx } from '../audio/audio';
import { music } from '../audio/music';
import { settings, saveSettings } from '../core/settings';
import { formatTime } from '../core/math';
import { loadBoard, renameRun, rushClock, type RunEntry, type BoardId } from '../game/board';
import { pullBoard, cloudActive } from '../game/cloud';
import { shareButton } from './share';
import { details, strip } from './kit';
import { int, count } from '../core/fmt';
import { resultPage } from './runPage';

export interface RunStats { rounds: number; kills: number; time: number; level: number; levels: number; from: number; bossOnly?: boolean; extreme?: boolean; rematch?: boolean; contract?: string;
  /** Boss Rush: bosses in the run, whether all fell, and the best run before this one. */
  rush?: { total: number; done: boolean; best: RunEntry | null } }

function rows(list: { name: string; rounds: number; kills: number; time: number; level: number; total?: number; done?: boolean; mine?: boolean }[], empty: string, rush = false) {
  if (!list.length) return h('p', { class: 'dim' }, empty);
  // The rush ranks by time, so its rows show bosses beaten of the run and the level it was run at.
  return h('table', { class: 'board' }, h('tr', null, h('th', null, 'Place'), h('th', null, 'Name'), h('th', null, rush ? 'Bosses' : 'Round'), h('th', null, rush ? 'Level' : 'Kills'), h('th', null, 'Time')),
    list.map((e, i) => h('tr', { class: 'b-row' + (e.mine ? ' mine' : '') }, h('td', null, String(i + 1)), h('td', { class: 'b-name' }, e.name || 'Elior'),
      h('td', null, h('b', null, rush ? `${e.rounds} of ${e.total ?? e.rounds}` : int(e.rounds))), h('td', null, int(rush ? e.level : e.kills)), h('td', null, rush ? (e.done ? rushClock(e.time) : 'unfinished') : formatTime(e.time)))));
}

/** The board tabs: this device, and everyone (only where a shared board exists). */
function boardBox(highlight: number | null, top = 10, bossOnly: BoardId = false) {
  const box = h('div', { class: 'col' });
  let view: 'device' | 'all' = 'device';
  const render = () => {
    box.replaceChildren();
    // One board needs no choice between boards.
    if (cloudActive() && !bossOnly) box.appendChild(strip([['device', 'This device'], ['all', 'Everyone']], view, (v) => { view = v as typeof view; render(); }, 'lb_', 'Which board'));
    if (view === 'device') {
      box.appendChild(rows(loadBoard(bossOnly).slice(0, top).map((e) => ({ ...e, mine: e.id === highlight })), bossOnly === 'rush' ? 'No Boss Rush runs yet.' : 'No ranked runs yet. Start from round 1 to get on this board.', bossOnly === 'rush'));
    } else {
      const wait = h('p', { class: 'dim' }, 'Loading…');
      box.appendChild(wait);
      void pullBoard(20).then((list) => {
        if (view !== 'all') return;
        wait.replaceWith(rows((list ?? []).map((d) => ({
          name: String(d.name ?? 'Elior'), rounds: Number(d.rounds) || 0, kills: Number(d.kills) || 0, time: Number(d.time) || 0, level: Number(d.level) || 0, mine: !!d.me,
        })), list ? 'No one is on the shared board yet.' : 'The shared board could not be reached.'));
      });
    }
  };
  render();
  return box;
}

/** Open the leaderboard on its own (from Journey, Modes). */
export function openLeaderboard(bossOnly: BoardId = false) {
  const [title, how] = bossOnly === 'rush' ? ['The Boss Rush', 'Finished runs first, the fastest on top; then those that beat the most bosses.'] : bossOnly === 'extreme' ? ['Extreme Survival', 'By the round each run reached.'] : bossOnly ? ['The Boss Gauntlet', 'By bosses defeated. Only a run from boss 1 is ranked.'] : ['The Trial of the Remnant', 'By the round each run reached. Only a run from round 1 is ranked.'];
  details(`${title}, best runs`, [h('p', null, how), boardBox(null, 10, bossOnly)], 'lb');
}

/** "You survived N rounds": the end of a run. */
export function gameOver(st: RunStats, entry: RunEntry | null, place: number, best: boolean): Promise<'again' | 'leave'> {
  return new Promise((resolve) => {
    holdUI(1);
    music.stop(1.2);
    document.querySelectorAll('#ui .banner').forEach((b) => b.remove());
    if (st.rush?.done) sfx('lootRare', { vol: 0.6 });
    else sfx('death', { vol: 0.5, pitch: 0.7 });
    const nameBox = entry ? h('input', { type: 'text', maxlength: '16', value: entry.name, 'data-nav': '', 'data-k': 'go_name', 'aria-label': 'Name on the board' }) as HTMLInputElement : null;
    const rush = st.rush, board: BoardId = rush ? 'rush' : st.extreme ? 'extreme' : !!st.bossOnly;
    const mode = rush ? 'The Boss Rush' : st.rematch ? 'Original-form rematch' : st.bossOnly ? 'The Boss Gauntlet' : st.extreme ? 'Extreme Survival' : 'The Trial of the Remnant';
    const unit = rush ? `of ${rush.total} bosses beaten` : st.rematch ? 'forms defeated' : st.bossOnly ? count(st.rounds, 'boss defeated', 'bosses defeated').replace(/^\S+ /, '') : count(st.rounds, 'round survived', 'rounds survived').replace(/^\S+ /, '');
    const pb = rush?.best ? (rush.best.done ? rushClock(rush.best.time) : `${rush.best.rounds} of ${rush.best.total ?? rush.best.rounds}`) : null;
    const why = rush ? 'Beat at least one boss to get on the Boss Rush board.' : st.contract ? `${st.contract}. Contracts are unranked. Mastery and earned gear stay with you.` : st.rematch ? 'Original-form rematches are unranked. Your earned imprints are saved; absorb them in Echoes.' : `This run began at round ${st.from}, so it is not ranked. Start from round 1 to get on the board.`;
    const page = resultPage({ k: 'gameover', sudden: true, over: mode, title: rush ? (rush.done ? 'The rush is run' : 'The rush ends') : st.bossOnly || st.rematch ? 'The bouts end' : 'You held as long as you could',
      figure: int(st.rounds), unit, best: best ? h('span', { class: 'new-best' }, 'New best') : pb ? `Your best is ${pb}.` : null,
      takings: [...(rush ? [] : [['Kills', int(st.kills)] as [string, string]]), ['Time', rush ? rushClock(st.time) : formatTime(st.time)], ['Level', int(st.level), st.levels > 0 ? `+${st.levels}` : '']],
      more: [entry ? h('label', { class: 'go-name' }, h('span', null, place > 0 ? `Place ${place} on this device, as` : 'Ranked, as'), nameBox) : h('p', { class: 'dim' }, why), st.rematch ? null : boardBox(entry?.id ?? null, 3, board)],
      verse: rush ? '“I have fought a good fight, I have finished my course, I have kept the faith.” — 2 Timothy 4:7 (KJV)' : '“Be thou faithful unto death, and I will give thee a crown of life.” — Revelation 2:10 (KJV)',
      main: { text: rush ? 'Run it again' : 'Again from round 1', k: 'go_again', go: () => done('again') },
      others: [st.rematch || st.contract ? null : shareButton(rush ? { mode, big: `${st.rounds}/${rush.total}`, unit: 'BOSSES BEATEN', lines: [['Time', rushClock(st.time)], ['Level', int(st.level)]] } : { mode, big: int(st.rounds), unit: st.bossOnly ? 'BOSSES DEFEATED' : st.rounds === 1 ? 'ROUND' : 'ROUNDS', lines: [['Kills', int(st.kills)], ['Time', formatTime(st.time)], ['Level', int(st.level)]] }),
        btn('Leave', () => done('leave'), 'btn', { 'data-k': 'go_leave' })], back: () => done('leave') });
    page.el.classList.add('gameover');
    const done = (c: 'again' | 'leave') => {
      if (entry && nameBox) {
        const name = nameBox.value.trim().slice(0, 16) || 'Elior';
        if (name !== entry.name) renameRun(entry.id, name, board);
        if (name !== settings.name) {
          settings.name = name;
          saveSettings();
        }
      }
      page.close();
      holdUI(-1);
      input.flush();
      resolve(c);
    };
  });
}
