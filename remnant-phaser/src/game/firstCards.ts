// The first time the Horde or the Watch opens: three cards (what you do, what grows, what ends it), one after another,
// each put away by a tap, a key or a pad button. The mode holds still behind them and starts when the last is gone, so
// they are never over a fight. Once each for a journey (`SaveData.coached`; Settings → Replay tutorials brings them
// back); with Coaching tips off, never. Scripted ?debug runs see none unless they ask with &coach, as with every tip.
import { h, pushLayer, popLayer } from '../../../remnant/src/ui/dom';
import { input } from '../../../remnant/src/core/input';
import { sfx } from '../classic/shim/audio';
import { settings } from '../classic/shim/settings';
import type { PhaserSave } from './save';

export type CardMode = 'horde' | 'watch';
/** The cards' own pictures, drawn here so the Horde need not load the journey's icons. */
const ICON = {
  step: 'M10 5h8v16l12 4v6H8V21z',
  shard: 'M20 4l8 13-8 19-8-19z',
  crown: 'M6 30V13l8 7 6-12 6 12 8-7v17z',
  blade: 'M31 4l5 5-17 17-5-5zM11 20l9 9-3 3-3-3-6 6-4-4 6-6-3-3z',
  climb: 'M5 24h7v11H5zM16 16h7v19h-7zM27 6h7v29h-7z',
  lamp: 'M20 4c5 6 5 9 0 13-5-4-5-7 0-13zM10 21h20l-4 14H14z',
} as const;
interface Card { icon: keyof typeof ICON; head: string; title: string | ((s: PhaserSave) => string); text: (s: PhaserSave) => string }
const touch = () => input.lastDevice === 'touch';
const CARDS: Record<CardMode, { name: string; cards: Card[] }> = {
  horde: { name: 'The Horde', cards: [
    { icon: 'step', head: 'What you do', title: 'Keep moving', text: () => `Your weapons strike by themselves. You steer ${touch() ? 'with your left thumb' : 'with the arrows or the stick'}, and press ${touch() ? 'Dash' : input.label('dodge')} to slip out of a closing ring.` },
    { icon: 'shard', head: 'What grows', title: 'Gather what falls', text: () => 'Every foe leaves a shard of light. Enough of them is a level, and each level is a choice of three: a weapon, a gift, or a stronger one.' },
    { icon: 'crown', head: 'What ends it', title: (s) => (s.horde?.runs ? 'The dawn, or a fall' : 'Three lands, then dawn'), text: (s) => s.horde?.runs ? 'A Sally ends when three lands are held, the Long Night with its fifth monarch, and an Endless run when he falls. Whatever he gathered comes back with him.' : 'Hold three lands and the road is clear. Fall, and you are carried back with what you gathered.' },
  ] },
  watch: { name: 'The Watch', cards: [
    { icon: 'blade', head: 'What you do', title: 'He fights, you build', text: () => `Elior holds the wall by himself, even while the game is closed. ${touch() ? 'Tap the wall' : 'Click the wall'} for an extra blow.` },
    { icon: 'climb', head: 'What grows', title: 'Coins into strength', text: () => 'Foes drop coins. Spend them in Upgrades, under the wall, as often as you can: each step makes the next foes fall sooner.' },
    { icon: 'lamp', head: 'What comes round', title: 'He rises renewed', text: () => 'When gate 2 falls, the watch can be relieved. Elior begins the wall again, stronger than before, and what he is keeps growing. You cannot lose what you have won.' },
  ] },
};

const debug = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
export const cardsDue = (s: PhaserSave, mode: CardMode) => settings.coach !== false && !s.coached?.[mode] && (!debug?.has('debug') || debug.has('coach'));

/** Show the three cards, then `done`. Returns a way to take them down unfinished (the scene is closing). */
export function firstCards(s: PhaserSave, mode: CardMode, done: () => void) {
  const { name, cards } = CARDS[mode];
  (s.coached ??= {})[mode] = 1;
  let i = 0, last = performance.now();
  // Straight from the home screen nothing has been pressed in play yet: a phone's words are touch words.
  if (input.lastDevice === 'keyboard' && matchMedia('(pointer: coarse)').matches) input.setDevice('touch');
  const icon = h('div', { class: 'fc-icon', 'aria-hidden': 'true', html: '<svg width="48" height="48" viewBox="0 0 40 40"><path fill="#F2ECDF"/></svg>' }), head = h('div', { class: 'eyebrow' }), title = h('h2', { class: 'title-text' });
  const text = h('p', { class: 'scroll' }), dots = h('div', { class: 'fc-dots' }), go = h('span', { class: 'muted' });
  const card = h('div', { class: 'panel first-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${name}: how it goes` },
    h('div', { class: 'fc-top' }, h('div', { class: 'eyebrow' }, name), icon, head), title, text, h('div', { class: 'fc-foot' }, dots, go));
  const layer = h('div', { class: 'layer dim', 'data-k': `first_${mode}`, style: 'position:fixed;inset:0;z-index:70;pointer-events:auto' }, card);
  /** On a small screen at the largest text the words may run past the card: a press reads on before it moves on. */
  const more = () => text.scrollTop + text.clientHeight < text.scrollHeight - 4;
  const foot = () => { go.textContent = `${touch() ? 'Tap' : 'Press any button'}${more() ? ' for the rest' : i < cards.length - 1 ? ' for the next' : ' to begin'}`; };
  text.addEventListener('scroll', foot);
  const draw = () => {
    const c = cards[i];
    icon.querySelector('path')!.setAttribute('d', ICON[c.icon]); head.textContent = c.head; title.textContent = typeof c.title === 'string' ? c.title : c.title(s); text.textContent = c.text(s);
    dots.textContent = cards.map((_c, n) => (n <= i ? '◆' : '◇')).join(''); dots.setAttribute('aria-label', `Card ${i + 1} of ${cards.length}`);
    card.dataset.card = String(i); text.scrollTop = 0; foot();
  };
  const key = (e: KeyboardEvent) => { if (!e.repeat) next(); };
  const close = () => { window.removeEventListener('keydown', key); popLayer(layer); };
  const next = () => {
    // One press is one card, though it may name several actions (Space is Jump and Confirm) or come by both ways below.
    const now = performance.now();
    if (now - last < 180) return;
    last = now;
    sfx('ui');
    if (more()) { text.scrollBy(0, text.clientHeight * 0.8); return; }
    if (++i < cards.length) { draw(); return; }
    close(); input.flush(); done();
  };
  layer.addEventListener('pointerdown', (e) => e.stopPropagation());
  layer.addEventListener('pointerup', (e) => { e.preventDefault(); e.stopPropagation(); next(); });
  document.body.appendChild(layer);
  draw();
  // Every button that means something, on keys or pad, puts a card away and reaches nothing behind it (a held one only
  // once); a key that means nothing to the game does too.
  pushLayer({ el: layer, onAction: (a) => { if (input.held(a) < 0.3) next(); return true; } });
  window.addEventListener('keydown', key);
  return close;
}
