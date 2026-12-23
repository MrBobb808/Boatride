// Behind a page or a card that covers the scene nothing is drawn: the canvas keeps the last picture it was given, so the
// menu has the phone to itself and the phone stays cool. The game's own step still runs (the menus' keys, the loader),
// only without a renderer, and as guarded as a drawn one (frameGuard.ts, installed first). A page that covers everything
// stops the drawing at once; a card over the scene leaves it half a second to settle first.
import type Phaser from 'phaser';
import { setCoverHook } from '../../../remnant/src/ui/dom';

export const still = { on: false };
let game: Phaser.Game, step: ((t: number, d: number) => void) | null = null, wait = 0;

function set(on: boolean) {
  if (on === still.on) return;
  still.on = on;
  const loop = game.loop;
  if (on) { step = loop.callback as typeof step; loop.callback = game.headlessStep.bind(game); }
  else if (step) { loop.callback = step; step = null; }
}
/** Draw again for a moment, then hold still: the canvas was cleared (the phone turned, the app came back). */
function again() {
  if (!still.on) return;
  set(false);
  clearTimeout(wait); wait = window.setTimeout(() => set(cover !== null), 250);
}
let cover: 'page' | 'card' | null = null;
export function installStill(g: Phaser.Game) {
  game = g;
  setCoverHook((c) => {
    cover = c;
    clearTimeout(wait);
    if (!c) set(false); else if (c === 'page') set(true); else if (!still.on) wait = window.setTimeout(() => set(cover !== null), 500);
  });
  g.scale.on('resize', again);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
}
