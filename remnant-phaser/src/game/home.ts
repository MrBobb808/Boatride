// The home screen (the title scene's DOM): on one side the night, the wordmark and the road (Continue, or Begin); on the
// other Remnant's Rest, one row for each post open there (posts.ts) and Mara's board with today's next call. A new player
// is shown Begin and nothing else; the posts come as the journey opens them, and at most one still shut is hinted at.
// Upright the Rest is under the road. Styles in home.css; the ring's page, All calls and the Chronicle (homeCards.ts) are
// fetched when they are opened, which keeps the first screen in its budget. Built once per visit.
import './home.css';
import { CHAPTERS, type ChapterDef } from '../../../remnant/src/game/chapters';
import { TIER_NAME, scoreOf, tierAt } from '../../../remnant/src/game/restTier';
import { G } from '../classic/shim/ctx';
import { pushLayer, popLayer } from '../../../remnant/src/ui/dom';
import { HOME_ICONS } from '../../../remnant/src/ui/homeIcons';
import { int } from '../../../remnant/src/core/fmt';
import { chapterOf, roomName } from './roomFacts';
import { writeSave, type PhaserSave } from './save';
import { shouldRemind, noteReminded } from './backup';
import { backupButton, restoreButton } from './backupUi';
import { settleDay, progress, nextCall, MARKS, STEPS, type DayMode } from './day';
import { PLACES, hint, nextShut, postOpen, postState, type PostId } from './posts';

/** What the world does on arrival when the journey is entered from here (World.init's `mode`). */
export type HomeMode = 'chapters' | 'trial' | 'extreme' | 'gauntlet' | 'rush' | 'daily' | 'dayboss' | 'wilds' | 'watch' | 'horde' | 'board';

/** The initial of the wordmark, as an illuminated letter: the one of its kind in the game. */
const INITIAL = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#E8BF66" d="M0 0h48v48H0z"/><path fill="#27418a" d="M2 2h44v44H2z"/><g fill="none" stroke="#6d8bd6" stroke-width="1.1"><path d="M3 38c6 0 9-3 9-7s-5-5-6-2M45 10c-6 0-9 3-9 7s5 5 6 2M10 3c0 5 3 8 7 8s5-4 2-5M38 45c0-5-3-8-7-8s-5 4-2 5"/><circle cx="41.5" cy="41.5" r="1.8"/><circle cx="6.5" cy="6.5" r="1.8"/></g><path d="M8 9.5c3 1 6 1 11 .3 11-1.5 17.5 1.200 17.500 7.500 0 4.200-3 6.700-7.500 7.500 3 3 4 9 7 11.500 1.500 1.200 3 1.200 4.500.7-2 3-9 4-12-1.500-2.500-4.500-3-8.500-8.500-9.500V34c0 2.500.8 4 3 5-5 1.500-10 1.500-15 0 2.500-1.200 3-3.500 3-6V17c0-3-.8-5.500-3-7.500zM20 13v9.800c5 .2 8.300-1.700 8.300-5.300S25 12.300 20 13z" fill="#f5d27c" fill-rule="evenodd"/></svg>`;

/** The number of chapters, in words (there are fourteen, and never fewer). */
const COUNT = ['Fourteen', 'Fifteen', 'Sixteen'][CHAPTERS.length - 14] ?? CHAPTERS.length;

/** Who asks at each post the first time. */
const ASKS: Partial<Record<PostId, string>> = { wall: 'Azriel', field: 'Tobiah', proving: 'Azriel', wilds: 'Mara', board: 'Mara' };
/** The ways to play, a row each: a gold line, with a lozenge, where something waits. */
export function row(k: string, svg: string, name: string, says: string, on: boolean, go: () => void) {
  const b = pressable('hm-card', k, go);
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${svg}"/></svg>`;
  b.append(el('span', '', name, el('small', on ? 'on' : '', on ? el('i', 'hm-loz') : null, says)));
  return b;
}

export interface HomeHooks {
  save: PhaserSave | null;
  live: { slot: number; save: { level: number; room: string } }[];
  /** Continue the journey, optionally straight into a mode. */
  play: (mode?: HomeMode) => void;
  /** A new journey (the caller picks the slot). Returns false when a second tap is wanted first. */
  begin: () => boolean;
  /** Copy a live-game slot in. Returns false when a second tap is wanted first. */
  bringLive: (slot: number) => boolean;
  watch: () => void;
  horde: () => void;
}

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string | null)[]) => {
  const e = document.createElement(tag); if (cls) e.className = cls; for (const c of kids) if (c) e.append(c); return e;
};
export const pressable = (cls: string, k: string, go: (b: HTMLButtonElement) => void, ...kids: (Node | string | null)[]) => {
  const b = el('button', cls, ...kids); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => go(b)); return b;
};
/** A call's own words, and what it says in brackets after them. */
export const callText = (text: string): [string, string] => { const i = text.indexOf(' ('); return i < 0 ? [text, ''] : [text.slice(0, i), text.slice(i + 2, -1)]; };

/** The shared chapter and Trial checks read `G.save`; on the home screen the world has not set it yet. */
function withSave<T>(save: PhaserSave, fn: () => T): T {
  const was = G.save; G.save = save;
  try { return fn(); } finally { G.save = was; }
}

export class Home {
  readonly root: HTMLElement;
  /** The ground Elior stands on, over the wordmark (CSS px), for the canvas to place him. */
  readonly stage: HTMLElement;
  /** What the night behind it shows of the Rest: its tier (-1 with no journey) and the wall's lamps. */
  lights = [-1, 0];
  private foot: HTMLElement;

  constructor(private h: HomeHooks) {
    // The night is the whole of it until there is somewhere besides the road to go.
    this.root = el('div', 'hm' + (PLACES.some((id) => postOpen(h.save, id)) ? '' : ' fresh'));
    const mark = el('div', 'hm-word');
    mark.innerHTML = INITIAL + '<div aria-hidden="true"><h1>emnant</h1><p>Ascension</p></div>';
    mark.setAttribute('role', 'heading'); mark.setAttribute('aria-label', 'Remnant: Ascension');
    this.stage = el('div', 'hm-stage');
    this.foot = el('p', 'hm-ver hm-s hm-dim');
    const right = this.rest();
    right.append(this.foot);
    this.root.append(el('div', 'hm-side', this.stage, mark, this.journey()), right);
    document.body.appendChild(this.root);
    // A controller moves between every button here (✕ presses; the first is focused: Continue or Begin).
    pushLayer({ el: this.root, nav: 'button' });
  }

  /** The version line under everything. */
  version(text: string, fresh: boolean) { this.foot.textContent = text; this.foot.classList.toggle('fresh', !fresh); this.foot.dataset.k = 'title_version'; }

  destroy() { popLayer(this.root); }

  /** Fade the page out as a mode starts (the scene change follows). */
  leave() { this.root.classList.add('hm-leave'); }

  // ---------------------------------------------------------------- the journey

  private journey() {
    const { save } = this.h, box = el('section', 'hm-journey');
    const done = save ? withSave(save, () => CHAPTERS.map((c) => c.done())) : [], n = done.filter(Boolean).length;
    const cells = el('div', 'hm-cells', ...CHAPTERS.map((_c, i) => el('i', done[i] ? 'd' : i === done.lastIndexOf(true) + 1 ? 'x' : '')));
    cells.id = 'title_subtitle'; cells.setAttribute('role', 'img'); cells.setAttribute('aria-label', `${COUNT} chapters, ${n} complete`);
    if (save) {
      const ch = this.chapterHere(save), fact = (label: string, v: string, after = '') => el('span', '', label, el('b', '', v), after);
      const all = PLACES.some((id) => postOpen(save, id)) ? pressable('hm-all', 'title_chapters', () => this.h.play('chapters'), 'Chapters') : null;
      box.append(el('div', 'hm-road', el('b', '', 'The Road'), all), el('p', 'hm-s', save.room === 'trial_arena' ? 'In the Trial of the Remnant' : ch ? `Chapter ${ch.roman}, ${ch.title}` : 'Your journey'), el('h2', 'hm-where', roomName(save.room) ?? 'The Sanctuary'),
        el('p', 'hm-s hm-facts', fact('Level ', int(save.level)), save.ng ? fact('New Game+ ', int(save.ng)) : null, fact('', int(save.silver ?? 0), ' silver')), cells, this.lead('Continue', () => this.h.play()));
    } else box.append(el('p', 'hm-s', 'Chapter I'), el('h2', 'hm-where', 'The Ashen Village'), cells, this.lead('Begin', () => this.h.begin()), el('p', 'hm-s hm-lamp', 'Hearthward is the last lamp on the road.'));

    const links = el('div', 'hm-links'), note = el('p', 'hm-note hm-s');
    const say = (msg: string) => { note.textContent = msg; };
    note.dataset.k = 'title_backup_note';
    // The live game's slots share this origin's storage: one can be copied in (the live slot is untouched).
    if (this.h.live.length) box.append(el('div', 'hm-live', ...this.h.live.map(({ slot, save: live }, i) => pressable('hm-btn', `title_live_${i}`, (b) => {
      if (!this.h.bringLive(slot)) { b.textContent = 'Press again: replaces this build\'s journey'; b.classList.add('warn'); }
    }, `Bring live slot ${slot + 1}, level ${live.level}, ${roomName(live.room) ?? live.room}`))));
    if (save) {
      links.append(pressable('', 'title_second', (b) => { if (!this.h.begin()) { b.textContent = 'Press again: a new journey'; b.classList.add('warn'); } }, 'New journey'));
      const keep = backupButton('', () => {}, say, 'Back up');
      if (shouldRemind(save.playtime ?? 0)) {
        keep.classList.add('due');
        say('It has been a while since this journey was backed up.');
        noteReminded();
      }
      links.append(keep);
    }
    // Sound, text size and the rest may be wanted before anything else is.
    else links.append(pressable('', 'title_settings', () => void import('../../../remnant/src/ui/settingsStandalone').then((m) => m.openSettingsStandalone(), this.lost), 'Settings'));
    links.append(restoreButton('', say, save ? 'Restore' : undefined));
    box.append(links, note);
    return box;
  }

  private lead(label: string, go: () => void) {
    const b = pressable('hm-go', 'title_first', go, label);
    b.dataset.autofocus = '';
    return b;
  }

  private chapterHere(save: PhaserSave): ChapterDef | undefined {
    // In the Rest, between chapters, it is the next one the road goes on to.
    if (save.room === 'remnant_rest') return withSave(save, () => CHAPTERS.find((c) => !c.done()) ?? CHAPTERS[CHAPTERS.length - 1]);
    const n = chapterOf(save.room);
    return CHAPTERS.find((c) => c.n === n);
  }

  // ---------------------------------------------------------------- Remnant's Rest

  private rest() {
    const box = el('section', 'hm-modes'), s = this.h.save, grid = el('div', 'hm-grid');
    // Reached, it goes by its own name and size; before that these are only things the road has to offer.
    const there = !!s && (s.visited?.includes('remnant_rest') || (s.settlement?.seen ?? -1) >= 0);
    const tier = there ? tierAt(scoreOf(s.flags, withSave(s, () => CHAPTERS.filter((c) => c.done()).length))) : 0;
    const w = s?.watch, horde = s?.horde?.best, best = Number(s?.flags.trial_best) || 0, run = s?.wild?.run, chests = w?.daily?.chests ?? 0, lamps = Math.min(w?.ascensions ?? 0, 12);
    this.lights = [s ? tier : -1, Math.max(0, Math.floor(lamps) || 0)];
    const add = (id: PostId, mode: HomeMode, k: string, icon: string, name: string, says: string, on: boolean, go: () => void) => {
      const state = postState(s, id);
      // One still asking goes through the journey, so whoever asks is met first (postScenes.ts).
      if (state !== 'shut') grid.append(row(k, HOME_ICONS[icon], name, state === 'asked' ? `${ASKS[id]} is asking for you` : says, on || state === 'asked', state === 'asked' ? () => this.h.play(mode) : go));
    };
    add('wall', 'watch', 'title_watch', 'watch', 'The Watch', chests ? `On the wall. ${chests > 1 ? `${int(chests)} chests are` : 'A chest is'} ready` : w ? `On the wall. Stage ${int(w.stage)}${lamps ? `, ${int(lamps)} ${lamps > 1 ? 'lamps' : 'lamp'} lit` : ''}` : 'On the wall, by night', chests > 0, () => this.h.watch());
    add('field', 'horde', 'title_horde', 'horde', 'The Horde', 'The field outside the gate' + (horde ? `. Best stage ${int(horde)}` : ''), false, () => this.h.horde());
    add('proving', 'trial', 'title_proving', 'trial', 'The Proving', best ? `The ring of stones. Best round ${int(best)}` : 'The ring of stones', false, () => void this.page((m) => m.openProving(s!, (mode) => this.h.play(mode))));
    add('wilds', 'wilds', 'title_wilds', 'wilds', 'The Wilderness', run ? `A run waits, room ${run.i + 1} of 13` : 'The way across' + (s?.wild?.heat ? `. Best heat ${s.wild.heat}` : ''), !!run, () => this.h.play('wilds'));
    if (grid.childElementCount) box.append(el('h2', 'hm-rest', there ? 'Remnant\'s Rest' : 'On the road', there ? el('span', 'hm-s', TIER_NAME[tier]) : null), grid);
    if (!s) return box;
    box.append(...this.board(s));
    const shut = nextShut(s, PLACES);
    if (shut) { const p = el('p', 'hm-more hm-s hm-dim', hint(shut)); p.dataset.k = 'title_more_modes'; box.append(p); }
    return box;
  }

  /** Mara's board in two lines: how many of today's calls are answered and the streak, then the next with one button to it. */
  private board(s: PhaserSave) {
    if (!postOpen(s, 'board')) return [];
    const top = el('div', 'hm-top', 'Mara\'s Board'), line = el('div', 'hm-next');
    top.dataset.k = 'title_today';
    if (postState(s, 'board') === 'asked') {
      line.append(el('span', '', el('small', 'on', el('i', 'hm-loz'), 'Mara is asking for you')), pressable('hm-btn', 'title_board', () => this.h.play('board'), 'Go to her'));
      return [top, line];
    }
    if (settleDay(s).length) writeSave(s);
    const d = s.day;
    if (!d) return [];
    const next = nextCall(s), paid = d.calls.filter((c) => c.paid).length, streak = el('span', 'hm-s', `${paid} of ${d.calls.length} done, day ${d.streak} in a row`);
    streak.dataset.k = 'title_streak';
    line.append(el('span', '', next ? callText(next.text)[0] : 'Every call answered today', el('small', '', next ? `${next.goal > 1 ? `${int(progress(s, next))} of ${int(next.goal)}, ` : ''}${MARKS.call} marks` : 'New ones tomorrow')));
    if (next) { const go = pressable('hm-btn', 'title_answer', () => this.start(next.mode), 'Go'); go.setAttribute('aria-label', `Go: ${next.text}`); line.append(go); }
    line.append(pressable('hm-btn', 'title_calls', () => void this.page((m) => m.openCalls(s, (mode) => this.start(mode))), 'All calls'));
    top.append(streak, pressable('hm-all', 'title_chron_open', () => void this.page((m) => m.openChronicle(s)), 'Chronicle'));
    top.lastElementChild!.setAttribute('aria-label', d.chron.step >= STEPS ? 'The Chronicle, finished' : `The Chronicle, step ${d.chron.step + 1} of ${STEPS}`);
    return [top, line];
  }

  private start(mode: DayMode) {
    if (mode === 'watch' && postState(this.h.save, 'wall') === 'kept') this.h.watch();
    else if (mode === 'horde' && postState(this.h.save, 'field') === 'kept') this.h.horde();
    else this.h.play(mode === 'journey' ? undefined : mode);
  }
  private page(open: (m: typeof import('./homeCards')) => void) { return import('./homeCards').then(open, this.lost); }
  private lost = () => this.version('That could not load. Check the connection and try again.', false);
}
