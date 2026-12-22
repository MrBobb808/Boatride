// The home screen (the title scene's DOM): on one side the night, the wordmark and the journey (Continue, or Begin); on
// the other a solid page with today's next call and every way to play, each a row that starts it straight away or says
// what opens it. Upright the page is under the journey. Styles in home.css; All calls and the Chronicle (homeCards.ts)
// are fetched when they are opened. Built once per visit.
import './home.css';
import { CHAPTERS, RUSH_MIN, type ChapterDef } from '../../../remnant/src/game/chapters';
import { rushRoster } from '../../../remnant/src/game/rushKeys';
import { dailyFor, rankedUsed } from '../../../remnant/src/game/daily';
import { G } from '../classic/shim/ctx';
import { pushLayer, popLayer } from '../../../remnant/src/ui/dom';
import { HOME_ICONS } from '../../../remnant/src/ui/homeIcons';
import { int, count } from '../../../remnant/src/core/fmt';
import { chapterOf, roomName } from './roomFacts';
import { writeSave, type PhaserSave } from './save';
import { shouldRemind, noteReminded } from './backup';
import { backupButton, restoreButton } from './backupUi';
import { settleDay, progress, nextCall, MARKS, STEPS, type DayMode } from './day';

/** What the world does on arrival when the journey is entered from here (World.init's `mode`). */
export type HomeMode = 'chapters' | 'trial' | 'extreme' | 'gauntlet' | 'rush' | 'daily' | 'dayboss' | 'wilds';

/** The initial of the wordmark, as an illuminated letter: the one of its kind in the game. */
const INITIAL = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#E8BF66" d="M0 0h48v48H0z"/><path fill="#27418a" d="M2 2h44v44H2z"/><g fill="none" stroke="#6d8bd6" stroke-width="1.1"><path d="M3 38c6 0 9-3 9-7s-5-5-6-2M45 10c-6 0-9 3-9 7s5 5 6 2M10 3c0 5 3 8 7 8s5-4 2-5M38 45c0-5-3-8-7-8s-5 4-2 5"/><circle cx="41.5" cy="41.5" r="1.8"/><circle cx="6.5" cy="6.5" r="1.8"/></g><path d="M8 9.5c3 1 6 1 11 .3 11-1.5 17.5 1.200 17.500 7.500 0 4.200-3 6.700-7.500 7.500 3 3 4 9 7 11.500 1.500 1.200 3 1.200 4.500.7-2 3-9 4-12-1.500-2.500-4.500-3-8.500-8.500-9.500V34c0 2.500.8 4 3 5-5 1.500-10 1.500-15 0 2.500-1.200 3-3.500 3-6V17c0-3-.8-5.500-3-7.500zM20 13v9.800c5 .2 8.300-1.700 8.300-5.300S25 12.300 20 13z" fill="#f5d27c" fill-rule="evenodd"/></svg>`;
const COUNT = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen'];
const word = (n: number) => COUNT[n] ?? String(n);

interface Card { id: string; k?: string; name: string; icon: string; status: string; locked?: string; /** Something waits here: gold, with a lozenge. */ on?: boolean; go: () => void }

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
  private foot: HTMLElement;

  constructor(private h: HomeHooks) {
    this.root = el('div', 'hm' + (h.save ? '' : ' fresh'));
    const mark = el('div', 'hm-word');
    mark.innerHTML = INITIAL + '<div aria-hidden="true"><h1>emnant</h1><p>Ascension</p></div>';
    mark.setAttribute('role', 'heading'); mark.setAttribute('aria-label', 'Remnant: Ascension');
    this.stage = el('div', 'hm-stage');
    this.foot = el('p', 'hm-ver hm-s hm-dim');
    const today = this.today(), right = this.modes();
    if (today) right.prepend(...today);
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
    cells.id = 'title_subtitle'; cells.setAttribute('role', 'img'); cells.setAttribute('aria-label', `${word(CHAPTERS.length)} chapters, ${n} complete`);
    if (save) {
      const ch = this.chapterHere(save), fact = (label: string, v: string, after = '') => el('span', '', label, el('b', '', v), after);
      box.append(el('p', 'hm-s', save.room === 'trial_arena' ? 'In the Trial of the Remnant' : ch ? `Chapter ${ch.roman}, ${ch.title}` : 'Your journey'), el('h2', 'hm-where', roomName(save.room) ?? 'The Sanctuary'),
        el('p', 'hm-s hm-facts', fact('Level ', int(save.level)), save.ng ? fact('New Game+ ', int(save.ng)) : null, fact('', int(save.silver ?? 0), ' silver')), cells, this.lead('Continue', () => this.h.play()));
    } else box.append(el('p', 'hm-s', 'Chapter I'), el('h2', 'hm-where', 'The Ashen Village'), cells, this.lead('Begin', () => this.h.begin()));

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
    const n = chapterOf(save.room);
    return CHAPTERS.find((c) => c.n === n);
  }

  // ---------------------------------------------------------------- today

  /** Today in two lines: how many calls are answered and the streak, then the next call with one button to it. Only with
   * a journey: the Day lives in its save. */
  private today() {
    const s = this.h.save;
    if (!s) return null;
    if (settleDay(s).length) writeSave(s);
    const d = s.day!, next = nextCall(s), paid = d.calls.filter((c) => c.paid).length;
    const streak = el('span', 'hm-s', `${paid} of ${d.calls.length} done, day ${d.streak} in a row`);
    streak.dataset.k = 'title_streak';
    const [text] = next ? callText(next.text) : ['Every call answered today'], all = pressable('hm-btn', 'title_calls', () => void this.page((m) => m.openCalls(s, (mode) => this.start(mode))), 'All calls');
    const line = el('div', 'hm-next', el('span', '', text, el('small', '', next ? `${next.goal > 1 ? `${int(progress(s, next))} of ${int(next.goal)}, ` : ''}${MARKS.call} marks` : 'New ones tomorrow')));
    if (next) { const go = pressable('hm-btn', 'title_answer', () => this.start(next.mode), 'Go'); go.setAttribute('aria-label', `Go: ${next.text}`); line.append(go); }
    line.append(all);
    const top = el('div', 'hm-top', 'Today', streak);
    top.dataset.k = 'title_today';
    return [top, line];
  }

  private start(mode: DayMode) {
    if (mode === 'watch') this.h.watch();
    else if (mode === 'horde') this.h.horde();
    else this.h.play(mode === 'journey' ? undefined : mode);
  }
  private page(open: (m: typeof import('./homeCards')) => void) {
    return import('./homeCards').then(open, () => this.version('That could not load. Check the connection and try again.', false));
  }

  // ---------------------------------------------------------------- the ways to play

  private modes() {
    const box = el('section', 'hm-modes'), grid = el('div', 'hm-grid');
    // A first visit is not greeted by nine modes (NEXT_PLAN E2): until the covenant relic is recovered only those
    // already open are shown, and each one that opens later carries a "New" mark until it is first tried.
    const s = this.h.save, flags = (s?.flags ?? {}) as Record<string, unknown>;
    const young = !s || !flags.relic_taken;
    const all = this.cards(), shown = young ? all.filter((c) => !c.locked) : all;
    for (const c of shown) {
      const isNew = !!s && !c.locked && !young && !c.k && c.id !== 'chapters' && !flags[`seen_${c.id}`] || c.id === 'watch' && !s?.watch;
      const says = el('small', c.on || isNew ? 'on' : '', c.on || isNew ? el('i', 'hm-loz') : null, c.locked ?? (c.on || !isNew ? c.status : c.id === 'rush' ? `New, ${c.status}` : 'New'));
      const b = pressable('hm-card' + (c.locked ? ' locked' : '') + (isNew ? ' new' : ''), c.k ?? `title_${c.id}`, () => {
        if (c.locked) return;
        if (s && !c.k && !flags[`seen_${c.id}`]) { s.flags[`seen_${c.id}`] = true; writeSave(s); }
        c.go();
      });
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HOME_ICONS[c.icon]}"/></svg>`;
      b.append(el('span', '', c.name, says));
      if (c.locked) b.setAttribute('aria-disabled', 'true');
      grid.appendChild(b);
    }
    box.appendChild(grid);
    if (shown.length < all.length) {
      const more = el('p', 'hm-more hm-s hm-dim', `${word(all.length - shown.length)} more modes open as you play.`);
      more.dataset.k = 'title_more_modes';
      box.appendChild(more);
    }
    return box;
  }

  private cards(): Card[] {
    const s = this.h.save;
    const noJourney = 'After you begin';
    // The Trial opens with the covenant relic (or any round already won); the shared check reads the board too.
    const flags = (s?.flags ?? {}) as Record<string, unknown>;
    const trialBest = Math.max(Number(flags.trial_best ?? 0), ...(s?.trialMilestones ?? []));
    const bossBest = Number(flags.boss_trial_best ?? 0), hardest = Number(flags.extreme_best ?? 0);
    const trialOpen = !!s && (!!flags.relic_taken || trialBest > 0 || bossBest > 0);
    const arena = !s ? noJourney : trialOpen ? undefined : 'After the covenant relic, Chapter I';
    const rush = s ? rushRoster(s.defeated ?? []).length : 0;
    const chaptersDone = s ? withSave(s, () => CHAPTERS.filter((c) => c.done()).length) : 0;
    const used = rankedUsed(dailyFor().key);
    const w = s?.watch, horde = s?.horde?.best, run = s?.wild?.run, chests = w?.daily?.chests ?? 0;
    const list: Card[] = [
      { id: 'chapters', icon: 'chapters', name: 'Chapters', status: `${chaptersDone} of ${CHAPTERS.length} complete`, locked: s ? undefined : noJourney, go: () => this.h.play('chapters') },
      { id: 'watch', icon: 'watch', name: 'The Watch', status: !w ? 'Keeps itself' : chests ? (chests > 1 ? `${int(chests)} chests ready` : 'Chest ready') : `Stage ${int(w.stage)}`, on: chests > 0, go: () => this.h.watch() },
      { id: 'horde', icon: 'horde', name: 'The Horde', status: horde ? `Best stage ${int(horde)}` : 'Endless stages', go: () => this.h.horde() },
      { id: 'wilds', icon: 'wilds', name: 'The Wilderness', status: run ? `Run waits, room ${run.i + 1} of 13` : s?.wild?.heat ? `Heat ${s.wild.heat} passed` : flags.wild_wins ? count(Number(flags.wild_wins), 'gate passed', 'gates passed') : flags.wild_best ? `Deepest room ${flags.wild_best}` : 'New rooms each run', on: !!run && trialOpen, locked: arena, go: () => this.h.play('wilds') },
      { id: 'trial', icon: 'trial', name: 'Trial of the Remnant', status: trialBest > 0 ? `Best round ${int(trialBest)}` : 'Endless rounds', locked: arena, go: () => this.h.play('trial') },
      { id: 'extreme', icon: 'pillar', name: 'Extreme Survival', status: hardest ? `Best round ${int(hardest)}` : 'The Trial, brutal', locked: arena, go: () => this.h.play('extreme') },
      { id: 'gauntlet', icon: 'crown', name: 'Boss Gauntlet', status: bossBest > 0 ? `Best round ${int(bossBest)}` : 'Boss after boss', locked: arena, go: () => this.h.play('gauntlet') },
      { id: 'rush', icon: 'rush', name: 'Boss Rush', status: `${rush} bosses ready`, locked: !s ? noJourney : rush >= RUSH_MIN ? undefined : `Beat ${RUSH_MIN} bosses first`, go: () => this.h.play('rush') },
      { id: 'daily', icon: 'daily', name: 'Daily Challenge', status: used ? 'Practice open' : 'Ranked run open', on: !used && trialOpen, locked: arena, go: () => this.h.play('daily') },
    ];
    if (s?.day) list.push({ id: 'chronicle', k: 'title_chron_open', icon: 'scroll', name: 'The Chronicle', status: s.day.chron.step >= STEPS ? 'Finished' : `Step ${s.day.chron.step + 1} of ${STEPS}`, go: () => void this.page((m) => m.openChronicle(s)) });
    return list;
  }
}
