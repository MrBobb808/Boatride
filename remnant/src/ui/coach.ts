// First-time coaching: when a system first matters (a foe in reach, the first
// Echo, a full Mantle gauge, a sub-weapon), a small card names the control,
// pulses its button and waits for the player to try it. Optional and
// skippable; each lesson is shown once per journey (SaveData.coached) and
// Settings → Replay tutorials arms them again. Checks are flag reads each
// frame and a throttled scan for nearby foes: nothing allocates per frame.

import { G } from '../game/ctx';
import { input, type Action } from '../core/input';
import { settings } from '../core/settings';
import { sfx } from '../audio/audio';
import { MANTLE_LV } from '../game/mantle';
import { SUBS, type SubId } from '../game/subweapons';
import { h, btn, layerCount } from './dom';
import { iconUrl } from './icons';
import { isMenuOpen } from './menus';

interface Lesson {
  id: string;
  title: string;
  text: string;
  act: Action;
  /** The touch button's label (its aria-label), to light it up, and its icon. */
  touch: string;
  icon: string;
  steps: string[];
  /** Whether the lesson's moment has come (checked a few times a second). */
  ready: () => boolean;
  /** Steps completed so far (checked every frame while the card is up). */
  progress: () => number;
  /** A hands-on lesson (a host build's, for a hero taken for the first time): prompts shown one at a time, each with
   * its own control and cleared by doing it. Asked for as the card opens; it stands in for text, steps and progress. */
  prompts?: () => CoachPrompt[];
  /** Comes at once: it does not wait its turn, and an ordinary tip on screen makes way (to come again later). */
  now?: boolean;
  /** Still its moment. When it is not, the card goes; with nothing done yet, it comes again another time. */
  still?: () => boolean;
}
export interface CoachPrompt {
  act: Action;
  /** An icon's name, or a picture of the button as a data URL. */
  icon: string;
  /** What to do, naming the control as the device in use has it. */
  text: () => string;
  /** The move's name, on the card's row of steps. */
  step: string;
  did: () => boolean;
}

const near = { t: 0, foe: false };
/** A foe Elior could fight is close: the moment to teach fighting. */
export function foeNear() { return near.foe; }
const s = () => G.save;
const p = () => G.world.player;
let heartsAt = 0;
let orders: (string | undefined)[] = [];

function ordersChanged() {
  const list = s().echoes;
  for (let i = 0; i < list.length && i < orders.length; i++) if (list[i].order !== orders[i]) return true;
  return false;
}
function squadOut() {
  for (const e of G.world.echoes) if (!e.remove && e.despawn <= 0 && e.hp > 0) return true;
  return false;
}
const done = (id: string) => !!s().coached?.[id];

/** A host build's own lesson, tried before the tips below. */
export function addLesson(l: Lesson) { if (!LESSONS.some((x) => x.id === l.id)) LESSONS.unshift(l); }

export const LESSONS: Lesson[] = [
  { id: 'combo', title: 'Combos', text: 'Press Attack again as each strike lands: three in a row make a full combo.', act: 'attack', touch: 'Attack', icon: 'attack',
    steps: ['Land a 3-hit combo'], ready: foeNear, progress: () => (p().comboHits >= 3 ? 1 : 0) },
  { id: 'dodge', title: 'Dodge', text: 'Dodge to slip through a blow. You cannot be hurt mid-dodge.', act: 'dodge', touch: 'Dodge', icon: 'dodge',
    steps: ['Dodge once'], ready: () => done('combo') && foeNear(), progress: () => (p().state === 'dodge' || p().state === 'airdash' ? 1 : 0) },
  { id: 'parry', title: 'Parry', text: 'Press Parry the instant a blow lands to turn it aside, then strike back while they reel.', act: 'parry', touch: 'Parry', icon: 'parry',
    steps: ['Parry a blow'], ready: () => done('dodge') && foeNear(), progress: () => (p().counterT > 0 ? 1 : 0) },
  { id: 'echo', title: 'Echoes', text: 'Open the command wheel with Echoes. Summon your squad, then choose Orders… and give one.', act: 'echo', touch: 'Echoes', icon: 'echo',
    steps: ['Summon an Echo', 'Give an order'], ready: () => s().echoes.length > 0,
    progress: () => (squadOut() ? (ordersChanged() ? 2 : 1) : 0) },
  { id: 'mantle', title: 'Shadow Mantle', text: 'Your Mantle gauge is full. Transform: you strike harder, take less harm and blink to your foes.', act: 'transform', touch: 'Mantle', icon: 'mantle',
    steps: ['Put on the Mantle'], ready: () => s().level >= MANTLE_LV && (s().mantle ?? 0) >= 100, progress: () => (p().mantleT > 0 ? 1 : 0) },
  { id: 'sub', title: 'Sub-weapon', text: 'Throw your sub-weapon. Each throw costs hearts; break lamps along the walls for more.', act: 'sub', touch: 'Sub', icon: 'dagger',
    steps: ['Throw it once'], ready: () => !!s().sub && (s().hearts ?? 0) >= (SUBS[s().sub as SubId]?.cost ?? 1), progress: () => ((s().hearts ?? 0) < heartsAt ? 1 : 0) },
];

let card: HTMLElement | null = null;
let stepsEl: HTMLElement;
let keyEl: HTMLElement;
let cur: Lesson | null = null;
let prompts: CoachPrompt[] | null = null;
let textEl: HTMLElement;
let device = '';
/** A lesson has the hands on the controls, not on its card: Interact held this long skips it on keys and pad. */
const SKIP_T = 0.7;
let skipT = 0;
let skipEl: HTMLElement;
let shown = 0;
let doneT = 0;
let rest = 4;
let lit: Element | null = null;

const quiet = () => G.inCutscene || G.paused || isMenuOpen() || layerCount() > 0 || G.world.transitioning || G.world.bossActive;

/** On touch, the button's own icon; with keys or a pad, the binding's name. */
function keyFace(l: { act: Action; icon: string; touch?: string }) {
  const key = input.lastDevice === 'touch' ? '' : input.label(l.act);
  return key ? h('span', null, key) : h('img', { src: l.icon.startsWith('data:') ? l.icon : iconUrl(l.icon, '#f6dea0'), alt: l.touch ?? '', style: l.icon.startsWith('data:') ? 'image-rendering:pixelated' : undefined });
}

function light(on: boolean) {
  document.dispatchEvent(new CustomEvent('remnant-coach', { detail: on && cur ? prompts?.[shown]?.act ?? cur.act : null }));
  lit?.classList.remove('coach-hl');
  lit = on && cur && input.lastDevice === 'touch' ? document.querySelector(`#touch .tc[aria-label="${cur.touch}"]`) : null;
  lit?.classList.add('coach-hl');
}

function renderSteps() {
  if (!cur) return;
  const steps = prompts ? prompts.map((q) => q.step) : cur.steps;
  stepsEl.replaceChildren(...steps.map((t, i) => h('li', { class: i < shown ? 'ok' : prompts && i === shown ? 'on' : '' }, i < shown ? '✓ ' : prompts && i === shown ? '◆ ' : '◇ ', h('span', null, t))));
}

/** Beside someone to talk to, Interact is theirs: the card names its key only when it would skip. */
let byButton = false;
function nameSkip() {
  byButton = input.lastDevice !== 'touch' && !G.world.nearInteractable();
  skipEl.textContent = byButton ? `Skip · hold ${input.label('interact')}` : 'Skip';
}

/** The prompt under way: its control, its words. Drawn again when a prompt clears or the device in the hand changes. */
function renderPrompt() {
  const q = prompts?.[shown];
  if (!q) return;
  device = input.lastDevice;
  keyEl.replaceChildren(keyFace(q));
  textEl.textContent = q.text();
  nameSkip();
  light(true);
}

function open(l: Lesson) {
  cur = l; shown = 0; doneT = 0;
  prompts = l.prompts?.() ?? null;
  (s().coached ??= {})[l.id] = 1;
  heartsAt = s().hearts ?? 0;
  orders = s().echoes.map((e) => e.order);
  keyEl = h('div', { class: 'coach-key', 'aria-hidden': 'true' }, keyFace(l));
  stepsEl = h('ul', { class: 'coach-steps' + (prompts ? ' row' : '') });
  textEl = h('p', null, l.text);
  card = h('div', { class: 'coach', role: 'status', 'data-k': 'coach_' + l.id },
    keyEl,
    h('div', { class: 'coach-body' },
      h('div', { class: 'eyebrow' }, 'Try it: ' + l.title),
      textEl,
      stepsEl),
    skipEl = btn('Skip', () => close(false), 'btn small coach-skip', { 'data-k': 'coach_skip', 'aria-label': 'Skip this tip' }));
  skipT = 0;
  renderSteps();
  document.getElementById('ui')!.appendChild(card);
  if (prompts) renderPrompt(); else light(true);
  sfx('ui', { vol: 0.5 });
}

function close(finished: boolean) {
  if (!cur || !card) return;
  if (finished) s().coached![cur.id] = 2;
  light(false);
  card.remove();
  card = null; cur = null; prompts = null; rest = finished ? 3 : 6;
}

/** A lesson that does not wait its turn, if its moment has come (asked every frame). */
function dueNow() {
  for (let i = 0; i < LESSONS.length; i++) { const l = LESSONS[i]; if (l.now && !done(l.id) && l.ready()) return l; }
  return null;
}

/** Put the card away with nothing learned: its lesson comes again at its next moment. */
function shelve() {
  if (cur) delete s().coached![cur.id];
  close(false);
}

// Scripted ?debug runs stay free of cards unless they ask for them with &coach.
const debugCoach = typeof location !== 'undefined' && new URLSearchParams(location.search).has('coach');

/** Called once a frame by the HUD. */
export function tickCoach(dt: number) {
  if (!G.save || !G.world?.player || (G.debug && !debugCoach)) return;
  if (settings.coach === false) { if (card) close(false); return; }
  const hush = quiet();
  if (card) {
    card.classList.toggle('hush', hush);
    if (doneT <= 0 && cur!.still && !cur!.still()) { if (shown) close(false); else shelve(); return; }
    if (hush) return;
    if (doneT > 0) { doneT -= dt; if (doneT <= 0) close(true); return; }
    if (prompts) {
      if (byButton !== (input.lastDevice !== 'touch' && !G.world.nearInteractable())) nameSkip();
      skipT = byButton && input.rawDown('interact') ? skipT + dt : 0;
      if (skipT >= SKIP_T) { close(false); return; }
    }
    const n = prompts ? shown + (prompts[shown].did() ? 1 : 0) : cur!.progress();
    if (prompts && n === shown && device !== input.lastDevice) renderPrompt();
    if (n > shown) {
      shown = n; renderSteps();
      if (shown >= (prompts ?? cur!.steps).length) { doneT = 1.4; card.classList.add('done'); light(false); sfx('uiConfirm'); }
      else if (prompts) { renderPrompt(); sfx('ui', { vol: 0.6 }); }
    }
    if (!cur!.now && doneT <= 0) { const l = dueNow(); if (l) { shelve(); open(l); } }
    return;
  }
  if (hush) return;
  const at = dueNow();
  if (at) { open(at); return; }
  if (rest > 0) { rest -= dt; return; }
  near.t -= dt;
  if (near.t <= 0) {
    near.t = 0.3;
    near.foe = false;
    const px = G.world.player.x, py = G.world.player.y;
    for (const e of G.world.ents) if (e.isFoe && !e.dying && !e.remove && !e.isBoss && Math.abs(e.x - px) < 220 && Math.abs(e.y - py) < 90) { near.foe = true; break; }
    for (const l of LESSONS) if (!done(l.id) && l.ready()) { open(l); break; }
  }
}

/** Settings → Replay tutorials: every lesson may play again on this journey. */
export function replayCoach() {
  if (card) close(false);
  if (G.save) G.save.coached = {};
  rest = 1;
}
