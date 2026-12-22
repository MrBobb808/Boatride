// Story cards over the scene: the cinematic title card (game/cinema.ts) and the
// "Previously…" recap shown when a save is resumed after time away.

import { h, btn } from './dom';
import { sheet } from './runPage';
import { calm } from '../core/fmt';
import { holdUI } from './ui';
import { input } from '../core/input';
import { sfx } from '../audio/audio';

let titleEl: HTMLElement | null = null;

/** Show a centred title card, or clear it with null. */
export function titleCard(title: string | null, sub = '') {
  if (titleEl) {
    const el = titleEl;
    titleEl = null;
    el.classList.add('out');
    setTimeout(() => el.remove(), 700);
  }
  if (!title) return;
  titleEl = h('div', { class: 'title-card' }, h('div', { class: 't-title' }, calm(title)), sub ? h('div', { class: 't-sub' }, sub) : null);
  document.getElementById('ui')!.appendChild(titleEl);
}

export interface RecapText {
  chapter: string;
  title: string;
  lines: string[];
}

let recapOpen = false;
export const recapShowing = () => recapOpen;

/** The recap card. Holds the game still; any press, tap or the button skips it, or it leaves by itself. */
export function showRecap(r: RecapText) {
  return new Promise<void>((resolve) => {
    if (recapOpen) return resolve();
    recapOpen = true;
    holdUI(1);
    const page = sheet(false, { k: 'recap', title: r.title, sub: `Previously, in ${r.chapter}`, body: r.lines.map((l) => h('p', null, l)), foot: [btn('Continue', () => close(), 'btn go', { 'data-autofocus': '', 'data-k': 'recap_skip' })] }, () => close(), 'recap'), layer = page.el;
    layer.classList.add('recap-layer');
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      recapOpen = false;
      clearTimeout(timer);
      off();
      page.close();
      holdUI(-1);
      sfx('uiConfirm');
      input.flush();
      resolve();
    };
    const timer = window.setTimeout(close, 14000);
    // Skippable from anywhere: a tap outside the card, or any game button.
    layer.addEventListener('pointerup', (e) => {
      if (!(e.target as HTMLElement).closest('button')) close();
    });
    const off = input.onAction((a, repeat) => {
      if (!repeat && (a === 'attack' || a === 'jump' || a === 'interact' || a === 'back' || a === 'menu')) close();
    });
  });
}
