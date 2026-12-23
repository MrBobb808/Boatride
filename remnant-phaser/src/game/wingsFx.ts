// The Bearing Wings seen, heard and taught (wings.ts has the gift itself): a pair of great pale wings beaten once behind
// the hero as the third jump takes him, the card that says what he has been given, and the coach's one lesson in it.
import Phaser from 'phaser';
import { settings } from '../classic/shim/settings';
import { G } from '../classic/shim/ctx';
import { h, btn, layerCount } from '../../../remnant/src/ui/dom';
import { ic } from '../../../remnant/src/ui/kit';
import { LESSONS } from '../../../remnant/src/ui/coach';
import { LORE, ITEMS } from '../../../remnant/src/game/data';
import { haptic } from '../../../remnant/src/core/haptics';
import { heavyButtonFor } from './moveInfo';
import type { WorldApi } from './types';
import type { World } from '../scenes/World';
import { hasWings, WINGS, WINGS_LORE } from './wings';

const KEY = 'bearing-wing', W = 44, H = 34, ROOT = { x: 3, y: 24 };
/** Seconds the wings show: raised, thrown down, gone. */
const LIFE = 0.46;

/** One wing, painted a pixel at a time once: seven long feathers fanned from the shoulder and a row of short ones over them. */
function wingTexture(sc: Phaser.Scene) {
  if (sc.textures.exists(KEY)) return;
  const t = sc.textures.createCanvas(KEY, W, H)!, x = t.context;
  const feather = (ang: number, len: number, wide: number, tone: string, edge: string) => {
    for (let i = 0; i <= len; i++) {
      const u = i / len, bend = u * u * 5, cx = ROOT.x + Math.cos(ang) * i, cy = ROOT.y - Math.sin(ang) * i + bend, r = wide * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.72));
      for (let k = -Math.ceil(r); k <= Math.ceil(r); k++) { if (Math.abs(k) > r) continue; x.fillStyle = k >= r - 1 ? edge : tone; x.fillRect(Math.round(cx), Math.round(cy + k), 1, 1); }
    }
  };
  const long = ['#c99a4e', '#d8ac5e', '#e4bd70', '#edcd86', '#f4dba0', '#f9e8bf', '#fff3da'];
  for (let i = 0; i < 7; i++) feather(-0.28 + i * 0.2, 26 + i * 2.4, 2.3, long[i], '#9a6f34');
  for (let i = 0; i < 6; i++) feather(-0.12 + i * 0.2, 14 + i, 2.6, '#fff8e8', '#e8c88c');
  t.refresh();
}

export class WingBeat {
  private readonly pair: Phaser.GameObjects.Image[] = [];
  private t = LIFE;
  constructor(private readonly w: WorldApi) {
    wingTexture(w.sc);
    for (const side of [-1, 1]) this.pair.push(w.sc.add.image(0, 0, KEY).setOrigin(side > 0 ? ROOT.x / W : 1 - ROOT.x / W, ROOT.y / H).setFlipX(side < 0).setDepth(9.5).setVisible(false));
  }

  beat(x: number, feet: number) {
    this.t = 0;
    this.w.playEffect('wingBeat', { x });
    this.w.spark(x, feet - 6, 0xfff0cc, 8);
    if (!settings.reduceFlashes) this.w.flashLight?.(x, feet - 22, 120, '#ffe6b0', 0.3);
    haptic('light');
  }

  /** Every frame, from Player.draw: only two images move, and nothing while they are folded. */
  update(dt: number, x: number, feet: number) {
    if (this.t >= LIFE) return;
    this.t += dt;
    const u = Math.min(1, this.t / LIFE), down = Math.min(1, u / 0.55), ease = 1 - (1 - down) * (1 - down), fade = u < 0.5 ? 1 : 1 - (u - 0.5) * 2;
    for (let i = 0; i < 2; i++) {
      const d = i ? 1 : -1, im = this.pair[i];
      im.setVisible(u < 1).setPosition(Math.round(x) + d * 2, Math.round(feet) - 25).setRotation(d * (-0.75 + ease * 1.5)).setScale(1, 1 - ease * 0.18).setAlpha(fade * 0.95);
    }
  }
  destroy() { for (const im of this.pair) im.destroy(); }
}

// ---------------------------------------------------------------- the card

let card: HTMLElement | null = null;
let calm = 0, upFor = 0;

function shut() { card?.remove(); card = null; }
/** The card is up: the coach and the reactions' lines wait for it (World.update, reactions.ts). */
export const wingsCardUp = () => !!card;

/** Not the moment for it: a scene, a menu, a boss, or a foe near enough to be fighting. */
function busy(w: World) {
  if (G.inCutscene || G.paused || layerCount() > 0 || G.world.transitioning || w.classic.bossActive) return true;
  const { x, feet } = w.player;
  return w.foes().some((f) => f.alive && Math.abs(f.x - x) < 260 && Math.abs(f.box.bottom - feet) < 140);
}

/** Every frame of the World: once he has the wings and the moment is quiet, the card says so, once for good. */
export function tickWingsCard(w: World, dt: number) {
  if (card) {
    // A banner takes the middle of the screen: the card stands aside for it, and has its time after.
    const hush = busy(w) || !!document.querySelector('.banner');
    card.classList.toggle('hush', hush);
    if (!hush && (upFor += dt) > 16) shut();
    return;
  }
  const s = w.save;
  if (!hasWings(s) || s.lore.includes(WINGS_LORE)) return;
  calm = busy(w) || document.querySelector('.coach, .dialogue, .banner') ? 0 : calm + dt;
  if (calm < 1.2) return;
  calm = upFor = 0;
  s.lore.push(WINGS_LORE);
  const L = LORE[WINGS_LORE], both = s.keyItems.includes('eagle_wings'), how = both ? 'Jump a third time in the air' : 'Jump again in the air', host = document.getElementById('ui')!;
  const says = h('p', null, how + (both ? ': the wings bear every hero up once more, on every journey.' : ': the wings bear every hero up, on every journey.'));
  const words = h('p', { class: 'verse' }, `“${L.text}”`, h('cite', null, L.ref));
  // Play goes on under it, so only Close takes a touch.
  card = h('div', { class: 'coach gift', role: 'status', 'data-k': 'gift_wings' },
    h('div', { class: 'coach-key' }, ic('eagle')), h('div', { class: 'eyebrow' }, ITEMS[WINGS].name),
    btn('Close', shut, 'btn small coach-skip', { 'data-k': 'gift_close' }), says, words);
  host.appendChild(card);
  // Large text on a phone: clear of the hero and of the buttons that stand highest beside it, without the verse (it is kept in the
  // Inscriptions), and on a small one with the lesson alone.
  const cam = w.cameras.main, z = host.clientWidth / w.scale.width, touch = w.controls.device === 'touch', low = (w.player.feet - 48 - cam.worldView.y) * cam.zoom * z;
  const end = Math.min(low, ...w.hud.btns.filter((b) => touch && (b.a === 'transform' || (b.a === 'heavy' && heavyButtonFor(w.player.hero)))).map((b) => (b.y - b.r) * z - 4)), over = () => card!.getBoundingClientRect().bottom > end;
  if (over()) words.remove();
  if (over()) says.textContent = how + '.';
  w.events.once('shutdown', shut);
  w.playEffect('wingBeat');
  w.persist();
}

// ---------------------------------------------------------------- the lesson

let world: World | null = null, before = 0;
/** The room's player changes with every door: the lesson counts from where he was when it opened. */
const leaps = () => world?.player?.wingLeaps ?? 0;

export function teachWings(w: World) {
  world = w; before = Math.min(before, leaps());
  if (LESSONS.some((l) => l.id === 'wings')) return;
  LESSONS.push({
    id: 'wings', title: 'The third jump', text: 'Jump, jump again in the air, and once more: the Bearing Wings take you up a third time.', act: 'jump', touch: 'Jump', icon: 'eagle',
    steps: ['Jump three times before you land'],
    ready: () => { before = leaps(); return !card && !!G.save?.lore.includes(WINGS_LORE) && hasWings(G.save) && G.save.keyItems.includes('eagle_wings'); },
    progress: () => (leaps() > before ? 1 : 0),
  });
}
