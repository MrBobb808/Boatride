// The daily challenge's board and its result card (its line in Journey, Modes is modes.ts).

import { h, btn, pushLayer, popLayer } from './dom';
import { holdUI } from './ui';
import { input } from '../core/input';
import { sfx } from '../audio/audio';
import { music } from '../audio/music';
import { settings, saveSettings } from '../core/settings';
import { formatTime } from '../core/math';
import { ITEMS } from '../game/data';
import { dailyFor, loadDaily, renameDaily, DAILY_MODS, DAILY_WAVES, DAILY_REWARD, type DailyEntry, type DailyDef } from '../game/daily';
import { shareButton } from './share';
import { details } from './kit';
import { int } from './fmt';

const root = () => document.getElementById('ui')!;
export const dailyRewardText = `${DAILY_REWARD.silver} silver, ${DAILY_REWARD.covenant_fragment} ${ITEMS.covenant_fragment.name}s and a ${ITEMS.radiant_core.name}`;

function rows(list: (DailyEntry & { mine?: boolean })[], empty: string) {
  if (!list.length) return h('p', { class: 'dim' }, empty);
  return h('table', { class: 'board' }, h('tr', null, h('th', null, 'Place'), h('th', null, 'Name'), h('th', null, 'Score'), h('th', null, 'Waves'), h('th', null, 'Time')),
    list.map((e, i) => h('tr', { class: 'b-row' + (e.mine ? ' mine' : '') }, h('td', null, String(i + 1)), h('td', { class: 'b-name' }, e.name || 'Elior'), h('td', null, h('b', null, int(e.score))), h('td', null, `${e.waves} of ${DAILY_WAVES}`), h('td', null, formatTime(e.time)))));
}

/** Today's board on its own (Journey, Modes). */
export function openDailyBoard() {
  const def = dailyFor();
  details('The Daily Challenge, today\'s board', [h('p', null, `${def.mods.map((m) => DAILY_MODS[m].name).join(' and ')}. One ranked attempt a day on this device, the highest score first.`), rows(loadDaily(def.key).slice(0, 10), 'No ranked runs today yet.')], 'daily_board_card');
}

export interface DailyStats { waves: number; time: number; kills: number; level: number; score: number; done: boolean; ranked: boolean; reward: boolean; def: DailyDef }

/** The end of a daily run: its score, today's board, and the reward on a first clear. */
export function dailyOver(st: DailyStats, entry: DailyEntry | null, place: number, best: boolean): Promise<'again' | 'leave'> {
  return new Promise((resolve) => {
    holdUI(1);
    music.stop(1.2);
    root().querySelectorAll('.banner').forEach((b) => b.remove());
    sfx(st.done ? 'lootRare' : 'death', st.done ? { vol: 0.6 } : { vol: 0.5, pitch: 0.7 });
    const stat = (label: string, v: string) => h('div', { class: 'go-stat' }, h('b', null, v), h('span', null, label));
    const nameBox = entry ? h('input', { type: 'text', maxlength: '16', value: entry.name, 'data-nav': '', 'data-k': 'go_name', 'aria-label': 'Name on the board' }) as HTMLInputElement : null;
    const card = h('div', { class: 'chapter panel scroll gameover daily-over' },
      h('div', { class: 'go-cols' },
        h('div', { class: 'go-left' },
          h('div', { class: 'eyebrow' }, `Daily challenge · ${st.def.key}${st.ranked ? '' : ' · practice'}`),
          h('h2', null, st.done ? 'TRIAL WON' : 'THE TRIAL ENDS'),
          h('div', { class: 'go-round' }, `${st.score}`),
          h('div', { class: 'go-sub' }, 'SCORE'),
          best ? h('div', { class: 'go-best' }, 'BEST TODAY') : null,
          h('div', { class: 'go-stats' }, stat('Waves', `${st.waves}/${DAILY_WAVES}`), stat('Time', formatTime(st.time)), stat('Kills', `${st.kills}`)),
          st.reward ? h('p', { class: 'up', 'data-k': 'daily_reward' }, `Today's reward: ${dailyRewardText}.`) : null,
        ),
        h('div', { class: 'go-right' },
          entry
            ? h('div', { class: 'go-name' }, h('span', null, `Place ${place} today as`), nameBox)
            : h('p', { class: 'muted', 'data-k': 'daily_unranked' }, st.ranked ? 'Clear at least one wave to get on today\'s board.' : 'Practice runs are unranked.'),
          rows(loadDaily(st.def.key).slice(0, 5).map((e) => ({ ...e, mine: e.id === entry?.id })), 'No ranked runs today yet.'),
        ),
      ),
      h('p', { class: 'muted go-verse' }, '“This is the day which the LORD hath made; we will rejoice and be glad in it.” Psalm 118:24 (KJV)'),
      h('div', { class: 'row', style: 'justify-content:center;gap:10px;margin-top:8px' },
        btn('Practise again', () => done('again'), 'btn primary', { 'data-autofocus': '', 'data-k': 'go_again' }),
        st.ranked ? shareButton({ mode: `The Daily Challenge · ${st.def.key}`, big: `${st.score}`, unit: 'SCORE', lines: [['Waves', `${st.waves}/${DAILY_WAVES}`], ['Time', formatTime(st.time)], ['Kills', `${st.kills}`]], rules: st.def.mods.map((m) => DAILY_MODS[m].name).join(' · ') }) : null,
        btn('Leave the arena', () => done('leave'), 'btn', { 'data-k': 'go_leave' })),
    );
    const layer = h('div', { class: 'layer death' }, card);
    root().appendChild(layer);
    setTimeout(() => { card.scrollTop = 0; }, 60);
    const done = (c: 'again' | 'leave') => {
      if (entry && nameBox) {
        const name = nameBox.value.trim().slice(0, 16) || 'Elior';
        if (name !== entry.name) renameDaily(entry.date, entry.id, name);
        if (name !== settings.name) { settings.name = name; saveSettings(); }
      }
      popLayer(layer);
      holdUI(-1);
      input.flush();
      resolve(c);
    };
    pushLayer({ el: layer, onBack: () => done('leave') });
  });
}
