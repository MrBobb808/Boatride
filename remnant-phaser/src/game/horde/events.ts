// One event in each stage of the Horde, between the horn and the monarch (POLISH_PLAN §13f). Each may be left alone:
//   the old altar (a shrine): hold its ring while the horde presses in, for a level-up card; leaving drains it;
//   a caravan of survivors: keep it standing until it has crossed, for a chest of embers and gear;
//   a cursed brazier: lit by standing at it, it doubles every gem for a while, and three cursed elites come.
// What a stage holds is dealt from a seed (`stageEvent`): the date's for Today's Horde, the same for everyone, and the
// run's own otherwise. Its shape says what it is as well as its colour: twelve stones, a cart with its road, thorns.
// Everything is made once and drawn on two layers; nothing is created during a stage.
import Phaser from 'phaser';
import { sfx } from '../../../../remnant/src/audio/audio';
import { haptic } from '../../../../remnant/src/core/haptics';
import { rng } from './ground';
import { FOLK, type EventId } from './board';
import type { Horde } from '../../scenes/Horde';

export const EVENTS: EventId[] = ['shrine', 'caravan', 'brazier'];
const SAYS: Record<EventId, [string, string]> = {
  shrine: ['THE OLD ALTAR', 'Hold its ring for a gift'],
  caravan: ['A CARAVAN CROSSES', 'Keep the survivors standing'],
  brazier: ['A CURSED BRAZIER', 'Light it? Gems double, and elites come'],
};

export interface EventPlan { id: EventId; /** Seconds into the stage. */ at: number; /** Where it stands from the hero: a bearing, 0 to 1. */ turn: number }
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** The three kinds in the order a block of three stages holds them. */
function dealt(seed: string, block: number) {
  const r = rng(hash(`${seed}:${block}`)), o = [...EVENTS];
  r(); r();
  for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}
/** What `stage` holds under `seed`: each kind once in every three stages, never the same twice running. */
export function stageEvent(seed: string, stage: number): EventPlan {
  const n = Math.max(0, stage - 1), block = Math.floor(n / 3), o = dealt(seed, block);
  // Only the first two trade places, so a block's last is the same however it is asked for.
  if (block > 0 && dealt(seed, block - 1)[2] === o[0]) [o[0], o[1]] = [o[1], o[0]];
  const r = rng(hash(`${seed}/${stage}`));
  r(); r();
  return { id: o[n % 3], at: 12 + r() * 6, turn: r() };
}

/** Seen from above, the ground's circles are a little flat (as in hazards.ts). */
const FLAT = 0.8;
/** How far off it stands: past the narrow edge of the view, under three seconds' walk. */
const OFF = 240;
/** The altar: its ring, the seconds to hold it, how much faster it drains than it fills, and how long it waits. */
export const SHRINE = { r: 46, hold: 8, drain: 1.25, wait: 40, press: 1 };
/** The caravan: the road's length and the seconds to cross it, what it can bear, and the seconds between its raiders
 * (`raid` less a sixth of a second for each stage, down to one). It bears what the fuller field brings: with AUTO beside it about
 * one in ten is lost, and left alone it is scattered. */
export const CARAVAN = { len: 460, time: 24, life: 54, raid: 1.9, bite: 0.5, r: 24 };
/** The brazier: its ring, the seconds to light it, how long it waits, how long it burns, and when its elites come. */
export const BRAZIER = { r: 22, light: 1.2, wait: 30, burn: 20, elites: [0.6, 6.6, 12.6] };
/** The last moment of an event, fading. */
const OUT = 1.6;

type State = 'wait' | 'on' | 'lit' | 'won' | 'lost' | 'done';
const WALKERS = 3;
/** Where the survivors walk beside the cart, and the sides of the road. */
const FOLK_X = [-38, 6, -20], FOLK_Y = [4, 20, 24], SIDES = [-1, 1];

/** Their pictures, painted once: the altar's stones, the brazier, the cart, its ass, the survivors, two flames, a chest. */
export function eventTextures(sc: Phaser.Scene) {
  if (sc.textures.exists('hz-altar')) return;
  type G = CanvasRenderingContext2D;
  const sheet = (key: string, w: number, h: number, n: number, draw: (g: G, i: number) => void) => {
    const t = sc.textures.createCanvas(key, w * n, h)!, g = t.getContext();
    for (let i = 0; i < n; i++) { g.save(); g.translate(i * w, 0); draw(g, i); g.restore(); t.add(i, 0, i * w, 0, w, h); }
    t.refresh();
  };
  const P = (g: G, c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // Twelve unhewn stones in four courses.
  sheet('hz-altar', 52, 40, 1, (g) => {
    const r = rng(4711), stone = (x: number, y: number, w: number, h: number) => {
      const c = ['#8d8678', '#9a9384', '#7c7669'][Math.floor(r() * 3)];
      P(g, '#1d1a18', x, y + 1, w, h - 2); P(g, '#1d1a18', x + 1, y, w - 2, h);
      P(g, c, x + 1, y + 1, w - 2, h - 2); P(g, '#c2baa6', x + 2, y + 1, w - 5, 1); P(g, '#c2baa6', x + 1, y + 2, 1, h - 5); P(g, '#56503f', x + 2, y + h - 2, w - 3, 1);
      for (let i = 0; i < 4; i++) P(g, r() < 0.5 ? '#6a6456' : '#aaa290', x + 2 + Math.floor(r() * (w - 4)), y + 2 + Math.floor(r() * (h - 4)));
    };
    for (const [y, xs] of [[28, [2, 14, 26, 38]], [19, [5, 17, 29, 38]], [10, [9, 20, 31]], [4, [13]]] as [number, number[]][]) xs.forEach((x, i) => { if (y === 4) stone(12, 3, 28, 8); else stone(x, y, (xs[i + 1] ?? (y === 28 ? 50 : y === 19 ? 48 : 43)) - x + 1, 11); });
  });
  // An iron bowl on three legs, thorns standing from its rim.
  sheet('hz-brazier', 34, 38, 1, (g) => {
    P(g, '#141016', 8, 18, 3, 19); P(g, '#141016', 23, 18, 3, 19); P(g, '#141016', 16, 20, 3, 18);
    P(g, '#4a3c4e', 9, 20, 1, 15); P(g, '#4a3c4e', 24, 20, 1, 15); P(g, '#4a3c4e', 17, 22, 1, 14); P(g, '#2a2030', 10, 28, 14, 2);
    P(g, '#141016', 4, 11, 26, 6); P(g, '#141016', 6, 17, 22, 4); P(g, '#141016', 10, 21, 14, 2);
    P(g, '#3a2c40', 5, 12, 24, 4); P(g, '#3a2c40', 7, 16, 20, 4); P(g, '#7b6384', 6, 12, 14, 1); P(g, '#5b466a', 8, 16, 8, 1);
    for (const x of [3, 9, 15, 21, 28]) { P(g, '#141016', x, 6, 3, 6); P(g, '#a07cb0', x + 1, 7, 1, 4); P(g, '#141016', x + 1, 4, 1, 2); }
    P(g, '#6b1f3a', 8, 13, 18, 1); P(g, '#c23a5c', 11, 13, 3, 1); P(g, '#c23a5c', 19, 13, 2, 1);
  });
  // Flames, white-hot to clear, tinted where they burn.
  sheet('hz-flame', 24, 34, 4, (g, f) => {
    for (let y = 0; y < 34; y++) {
      const u = 1 - y / 33, half = Math.max(0, (u < 0.25 ? 6 + u * 12 : 9.5 * (1 - (u - 0.25) / 0.75)) + Math.sin(y * 0.55 + f * 1.57) * 1.7), cx = 12 + Math.sin(y * 0.28 - f * 1.57) * u * 3;
      for (let x = 0; x < 24; x++) { const d = Math.abs(x - cx) / Math.max(0.6, half); if (d < 1) P(g, d < 0.4 && u < 0.6 ? '#ffffff' : d < 0.72 ? '#d8d8d8' : 'rgba(150,150,150,0.75)', x, y); }
    }
  });
  // The cart, drawn heading right: a cloth hood over sacks, and a pennant.
  sheet('hz-cart', 54, 46, 4, (g, f) => {
    P(g, '#1c130c', 6, 29, 42, 7); P(g, '#7a5230', 7, 30, 40, 5); P(g, '#a4754a', 7, 30, 40, 1); for (let x = 14; x < 46; x += 8) P(g, '#4f331c', x, 31, 1, 4);
    P(g, '#1c130c', 47, 31, 7, 3); P(g, '#7a5230', 47, 32, 7, 1);
    for (let y = 0; y < 21; y++) { const w = Math.round(17 * Math.sqrt(1 - ((20 - y) / 21) ** 2)); P(g, '#2a2119', 25 - w - 1, 9 + y, w * 2 + 2, 1); P(g, y < 5 ? '#f3e6c8' : y < 14 ? '#ddcba4' : '#bda980', 25 - w, 9 + y, w * 2, 1); }
    for (const x of [15, 25, 35]) P(g, '#a8946c', x, 12 + Math.abs(x - 25) / 4, 1, 17 - Math.abs(x - 25) / 4);
    P(g, '#3a2a1c', 34, 18, 6, 11); P(g, '#6d5a3d', 35, 22, 5, 7); P(g, '#c9a25a', 36, 22, 3, 2);
    P(g, '#1c130c', 9, 1, 1, 28); P(g, '#e2b85a', 10, 1, 9, 4); P(g, '#f6dea0', 10, 1, 9, 1); P(g, '#e2b85a', 10, 5, 5, 2);
    for (const cx of [15, 39]) {
      for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; P(g, '#1c130c', Math.round(cx + Math.cos(t) * 8), Math.round(37 + Math.sin(t) * 8), 1, 1); P(g, '#8a6038', Math.round(cx + Math.cos(t) * 7), Math.round(37 + Math.sin(t) * 7), 1, 1); }
      for (let k = 0; k < 4; k++) { const t = (k / 4) * Math.PI * 2 + (f / 4) * (Math.PI / 2); for (let q = 1; q < 7; q++) P(g, '#a4754a', Math.round(cx + Math.cos(t) * q), Math.round(37 + Math.sin(t) * q)); }
      P(g, '#1c130c', cx - 1, 36, 3, 3); P(g, '#e2b85a', cx, 37);
    }
  });
  sheet('hz-ass', 34, 28, 4, (g, f) => {
    const s = [0, 1, 0, -1][f], leg = (x: number, k: number) => { P(g, '#1a1614', x + k, 17, 3, 11); P(g, '#6f675f', x + 1 + k, 17, 1, 9); };
    leg(7, s); leg(11, -s); leg(19, -s); leg(23, s);
    P(g, '#1a1614', 5, 9, 22, 10); P(g, '#8a8178', 6, 10, 20, 8); P(g, '#a89e92', 7, 10, 17, 2); P(g, '#5f574f', 7, 16, 18, 2); P(g, '#1a1614', 3, 10, 2, 7);
    P(g, '#a03a2c', 11, 8, 9, 5); P(g, '#d2694a', 11, 8, 9, 1);
    P(g, '#1a1614', 24, 3, 5, 10); P(g, '#8a8178', 25, 4, 3, 9); P(g, '#1a1614', 26, 4, 8, 6); P(g, '#8a8178', 27, 5, 6, 4); P(g, '#d8d0c4', 31, 7, 2, 2); P(g, '#1a1614', 29, 6);
    P(g, '#1a1614', 24, 0, 2, 5); P(g, '#1a1614', 28, 0, 2, 5);
  });
  // A man with a staff, a woman with a bundle, a child; four steps each.
  const LOOKS: [string, string, string, number][] = [['#5b6f8e', '#8aa3c4', '#c9a25a', 0], ['#8a4a44', '#bf7a68', '#e8d8b8', 3], ['#6f7a3c', '#a3ae62', '#d8c48a', 11]];
  sheet('hz-folk', 20, 34, WALKERS * 4, (g, i) => {
    const [robe, hi, veil, low] = LOOKS[Math.floor(i / 4)], step = [0, 1, 0, -1][i % 4], bob = i % 2 ? 1 : 0, top = low + bob, dark = '#17120f';
    const back = '#3a2c22', lo = ['#3c4c68', '#5f2f2c', '#4a5226'][Math.floor(i / 4)], hem = 30;
    P(g, dark, 6 + step, 30, 4, 4); P(g, dark, 11 - step, 30, 4, 4); P(g, '#a07a54', 7 + step, 31, 2, 2); P(g, '#a07a54', 12 - step, 31, 2, 2);
    // The robe, wider to the hem, its back in shade and a fold or two down the front.
    for (let y = top + 8; y <= hem; y++) {
      const u = (y - top - 8) / (hem - top - 8), w = Math.round(3 + 3.4 * Math.sqrt(u)), x0 = 10 - w;
      P(g, dark, x0 - 1, y, w * 2 + 3, 1); P(g, robe, x0, y, w * 2 + 1, 1); P(g, lo, x0, y, Math.max(1, Math.round(w * 0.6)), 1);
      if (u > 0.35) P(g, lo, 11, y); P(g, hi, x0 + w * 2 - 1, y);
    }
    P(g, dark, 6, hem, 9, 1); P(g, veil, 6, top + 17 - Math.floor(low / 2), 9, 1);
    // The head in a veil that falls on the shoulders, the face turned the way they go.
    for (const [y, x, w] of [[0, 7, 6], [1, 6, 8], [2, 5, 10], [3, 5, 10], [4, 5, 10], [5, 5, 10], [6, 5, 9], [7, 5, 8], [8, 4, 9], [9, 4, 8]]) P(g, dark, x, top + y, w, 1);
    P(g, veil, 7, top + 1, 6, 1); P(g, veil, 6, top + 2, 8, 2); P(g, veil, 6, top + 4, 4, 5); P(g, veil, 5, top + 8, 6, 1); P(g, hi, 7, top + 1, 4, 1);
    P(g, '#c89a72', 10, top + 4, 4, 3); P(g, '#a4784f', 10, top + 4, 1, 3); P(g, dark, 12, top + 4); if (i < 4) P(g, back, 10, top + 6, 4, 2);
    if (i < 4) { P(g, dark, 15, top + 2, 3, 32 - top); P(g, '#a4754a', 16, top + 3, 1, 30 - top); P(g, dark, 13, 16 + bob, 4, 4); P(g, robe, 12, 17 + bob, 3, 2); P(g, '#c89a72', 15, 17 + bob, 2, 2); }
    else if (i < 8) { P(g, dark, 11, 15 + bob, 8, 7); P(g, '#d9c79a', 12, 16 + bob, 6, 5); P(g, '#a8946c', 12, 19 + bob, 6, 2); P(g, '#a03a2c', 14, 16 + bob, 1, 5); P(g, '#c89a72', 11, 19 + bob, 2, 2); }
  });
  sheet('hz-cache', 22, 18, 1, (g) => {
    P(g, '#17120f', 0, 3, 22, 15); P(g, '#2f5c7a', 1, 9, 20, 8); P(g, '#4a86a8', 1, 2, 20, 6); P(g, '#7fc0dc', 2, 2, 18, 1);
    P(g, '#e2b85a', 0, 8, 22, 2); for (const x of [4, 16]) P(g, '#e2b85a', x, 1, 2, 16); P(g, '#fff1b8', 9, 7, 4, 5); P(g, '#17120f', 10, 9, 2, 2);
  });
}

export class StageEvents {
  /** What seeds the run's events: set by the scene before the first stage, and again at the camp's Begin. */
  seed = '';
  plan!: EventPlan;
  state: State = 'done';
  /** Its place (the caravan's moves), and how long it has been here. */
  x = 0; y = 0; t = 0;
  /** The altar's (or the lighting's) fill, 0 to 1; what the caravan can still bear, 0 to 1; seconds of burning left. */
  fill = 0; life = 1; burn = 0;
  /** Won in this run, banked with it (board.ts `HordeSave.events`). */
  readonly won: Record<EventId, number> = { shrine: 0, caravan: 0, brazier: 0 };
  private dir = 1;
  private sway = 0;
  private outT = 0;
  private pressT = 0;
  private biteT = 0;
  private bitT = 0;
  private sent = 0;
  private clock = 0;
  private inside = false;
  private readonly at = { x: 0, y: 0 };
  private g: Phaser.GameObjects.Graphics;
  private bars: Phaser.GameObjects.Graphics;
  private arrow: Phaser.GameObjects.Graphics;
  private thing: Phaser.GameObjects.Image;
  private flame: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private cart: Phaser.GameObjects.Image;
  private ass: Phaser.GameObjects.Image;
  private folk: Phaser.GameObjects.Image[] = [];
  /** The line under the stage's clock, remade only when what it says changes. */
  line = '';
  private lineKey = -1;

  constructor(private h: Horde) {
    eventTextures(h);
    const img = (key: string) => h.wl(h.add.image(0, 0, key, 0).setOrigin(0.5, 1).setVisible(false));
    this.g = h.wl(h.add.graphics().setDepth(-20500));
    this.bars = h.wl(h.add.graphics().setDepth(94000));
    this.arrow = h.ul(h.add.graphics());
    this.thing = img('hz-altar');
    this.glow = h.wl(h.add.image(0, 0, 'glow').setVisible(false).setBlendMode(Phaser.BlendModes.ADD));
    this.flame = img('hz-flame').setBlendMode(Phaser.BlendModes.ADD);
    this.cart = img('hz-cart'); this.ass = img('hz-ass');
    for (let i = 0; i < WALKERS; i++) this.folk.push(img('hz-folk'));
  }

  /** A stage begins: its event is dealt (or is `id`), and waits for its moment. */
  stage(n: number, id?: EventId) { this.plan = stageEvent(this.seed, n); if (id) this.plan.id = id; this.hide(); this.state = 'wait'; }
  get id() { return this.plan.id; }
  /** Here, and still to be won or lost. */
  get live() { return this.state === 'on' || this.state === 'lit'; }
  /** The hero is holding the altar's ring. */
  get holding() { return this.state === 'on' && this.id === 'shrine' && this.inside; }
  /** What a gem is worth while the brazier burns. */
  get gems() { return this.state === 'lit' ? 2 : 1; }

  /** Called while the horde comes: the event arrives when its moment does, before the monarch or not at all. */
  due(stageT: number) { if (this.state === 'wait' && stageT >= this.plan.at && !this.h.boss) this.begin(); }

  private begin() {
    const h = this.h, hx = h.hero.x, hy = h.hero.y, { id, turn } = this.plan;
    this.state = 'on'; this.t = this.fill = this.burn = this.outT = 0; this.life = 1; this.sent = 0; this.bitT = 0; this.pressT = 0.4; this.biteT = 0; this.inside = false;
    if (id === 'caravan') {
      // It crosses in front of the hero, above or below, from one side to the other.
      this.dir = turn < 0.5 ? 1 : -1; this.sway = ((turn * 4) % 1 < 0.5 ? -1 : 1) * (55 + ((turn * 8) % 1) * 35);
      this.x = hx - this.dir * CARAVAN.len / 2; this.y = hy + this.sway;
      h.swarm.prey = this.at; this.at.x = this.x; this.at.y = this.y;
    } else {
      const a = turn * Math.PI * 2;
      this.x = Math.round(hx + Math.cos(a) * OFF); this.y = Math.round(hy + Math.sin(a) * OFF);
      this.thing.setTexture(id === 'shrine' ? 'hz-altar' : 'hz-brazier');
    }
    h.ui.banners(SAYS[id][0], SAYS[id][1], 3);
    sfx(id === 'shrine' ? 'bell' : id === 'caravan' ? 'rally' : 'veil', { vol: 0.6 }); haptic('select');
  }

  /** The monarch comes: whatever is unfinished is over. */
  close() { if (this.live) this.end('lost'); else if (this.state === 'wait') this.state = 'done'; }

  private end(how: 'won' | 'lost') {
    this.state = how; this.outT = OUT; this.h.swarm.prey = null;
    if (how === 'won') { this.won[this.id]++; if (this.id === 'caravan') this.h.welcome(FOLK.caravan); }
  }

  private hide() {
    this.state = 'done'; this.h.swarm.prey = null;
    for (const o of [this.thing, this.flame, this.glow, this.cart, this.ass, ...this.folk]) o.setVisible(false).setAlpha(1);
    this.g.clear(); this.bars.clear(); this.arrow.clear(); this.say(-1);
  }

  // ---------------------------------------------------------------- the step

  update(dt: number) {
    if (this.state === 'wait' || this.state === 'done') return;
    const h = this.h;
    this.clock += dt; this.t += dt;
    if (this.live) {
      if (!h.standing) { this.close(); }
      else if (this.id === 'shrine') this.shrine(dt);
      else if (this.id === 'caravan') this.caravan(dt);
      else this.brazier(dt);
    } else if ((this.outT -= dt) <= 0) { this.hide(); return; }
    this.draw(dt);
  }

  private within(r: number) { const dx = this.h.hero.x - this.x, dy = (this.h.hero.y - this.y) / FLAT; return dx * dx + dy * dy < r * r; }

  private shrine(dt: number) {
    const h = this.h, was = this.inside;
    // A Phantom chain that carries him off brings him back (weapons.ts); the ring holds meanwhile.
    this.inside = this.within(SHRINE.r) || (was && h.carried);
    if (this.inside) {
      if (!was) { sfx('glyphBurn', { vol: 0.4 }); if (this.fill <= 0) h.ui.toast('Hold the ring!'); }
      this.fill = Math.min(1, this.fill + dt / SHRINE.hold);
      // The horde feels it: more of them come in from the near edges while the ring is held.
      if ((this.pressT -= dt) <= 0) { this.pressT = SHRINE.press; h.enter(); }
      if (this.fill >= 1) {
        this.end('won');
        h.gift('A GIFT OF THE ALTAR');
        h.arsenal.boom('vfx-transform', 8, 8, this.x, this.y - 20, 0.7, 0.9);
        sfx('altar'); haptic('phase');
      }
      return;
    }
    if (was) h.ui.toast('The ring is dimming · go back');
    this.fill = Math.max(0, this.fill - (dt / SHRINE.hold) * SHRINE.drain);
    if (this.t > SHRINE.wait) { this.end('lost'); h.ui.toast('The altar falls dark'); sfx('mantleEnd', { vol: 0.4 }); }
  }

  private caravan(dt: number) {
    const h = this.h, v = CARAVAN.len / CARAVAN.time;
    this.x += this.dir * v * dt; this.y -= (this.sway * 0.5 / CARAVAN.time) * dt;
    this.at.x = this.x; this.at.y = this.y;
    if ((this.pressT -= dt) <= 0) { this.pressT = Math.max(1, CARAVAN.raid - h.stage / 6); const f = h.enter(this.x, this.y); if (f) f.hunts = true; }
    this.bitT = Math.max(0, this.bitT - dt);
    if ((this.biteT -= dt) <= 0) {
      this.biteT = CARAVAN.bite;
      let n = 0;
      h.swarm.near(this.x, this.y - 4, CARAVAN.r, () => { n++; });
      if (n) { this.life -= Math.min(4, n) / CARAVAN.life; this.bitT = 0.18; sfx('hit', { vol: 0.3, gap: 200 }); }
    }
    if (this.life <= 0) {
      this.life = 0; this.end('lost');
      h.ui.toast('The caravan is scattered'); sfx('wallBreak', { vol: 0.6 }); haptic('hurt');
    } else if (this.t >= CARAVAN.time) {
      this.end('won');
      h.pickups.drop('cache', this.x, this.y + 8, 1);
      h.ui.toast('They are through · six more go in at the gate'); sfx('levelup', { vol: 0.6 }); haptic('phase');
    }
  }

  private brazier(dt: number) {
    const h = this.h;
    if (this.state === 'lit') {
      const from = BRAZIER.burn - this.burn;
      this.burn -= dt;
      if (this.sent < BRAZIER.elites.length && from >= BRAZIER.elites[this.sent]) {
        const f = h.enter(undefined, undefined, true);
        if (f) { f.cursed = true; this.sent++; h.ui.toast('A cursed elite comes'); sfx('howl', { vol: 0.5 }); }
      }
      if (this.burn <= 0) { this.end('won'); h.ui.toast('The brazier burns out'); sfx('mantleEnd', { vol: 0.5 }); }
      return;
    }
    // Only the player lights it: AUTO's own walk never counts.
    const was = this.inside;
    this.inside = !h.steered && this.within(BRAZIER.r);
    if (this.inside && !was) sfx('charge', { vol: 0.4 });
    this.fill = Phaser.Math.Clamp(this.fill + (this.inside ? dt / BRAZIER.light : -dt / BRAZIER.light), 0, 1);
    if (this.fill >= 1) {
      this.state = 'lit'; this.burn = BRAZIER.burn; this.sent = 0;
      h.ui.banners('THE BRAZIER BURNS', 'Every gem is worth double, and elites come', 2.4);
      sfx('fireBurst'); sfx('roar', { vol: 0.5 }); haptic('heavy'); h.shake(0.008, 300);
    } else if (this.t > BRAZIER.wait && !this.inside) { this.end('lost'); h.ui.toast('The brazier sinks into the ground'); }
  }

  // ---------------------------------------------------------------- AUTO

  /** Where AUTO should be, and how near: the altar's ring, or the caravan's side. 0: nowhere. */
  goal(out: { x: number; y: number }) {
    if (this.state !== 'on' || this.id === 'brazier') return 0;
    out.x = this.x; out.y = this.y;
    return this.id === 'shrine' ? SHRINE.r * 0.7 : 58;
  }
  /** An unlit brazier, which AUTO keeps away from. */
  get shun() { return this.state === 'on' && this.id === 'brazier'; }

  // ---------------------------------------------------------------- drawing

  private say(k: number, head = '', n = -1, tail = '') { if (k !== this.lineKey) { this.lineKey = k; this.line = n < 0 ? head : head + n + tail; } }

  private draw(dt: number) {
    const g = this.g, b = this.bars, gone = this.live ? 1 : Math.max(0, this.outT / OUT), T = this.clock;
    g.clear(); b.clear(); this.arrow.clear();
    if (this.id === 'caravan') this.drawCaravan(dt, gone);
    else {
      const altar = this.id === 'shrine', lit = this.state === 'lit' || (this.state === 'won' && !altar), up = Math.min(1, this.t * 2.5);
      this.thing.setVisible(true).setPosition(this.x, this.y + 6).setDepth(this.y + 6).setAlpha(gone * up);
      // The altar's fire grows as the ring is held; the brazier's burns red-violet once lit.
      const heat = altar ? 0.35 + 0.65 * (this.state === 'won' ? 1 : this.fill) : lit ? 1.25 : 0.15 + this.fill * 0.6;
      this.flame.setVisible(true).setFrame(Math.floor(T * 10) % 4).setPosition(this.x, this.y - (altar ? 30 : 20)).setScale(heat, heat * (1 + 0.08 * Math.sin(T * 13))).setDepth(this.y + 7).setAlpha(gone * up).setTint(altar ? 0xffd070 : 0xff4a78);
      this.glow.setVisible(true).setPosition(this.x, this.y - (altar ? 36 : 28)).setTint(altar ? 0xffc860 : 0xd8306a).setScale(0.5 + heat * 0.9).setAlpha((0.25 + 0.12 * Math.sin(T * 7)) * gone * up).setDepth(this.y + 8);
      if (altar) this.drawRing(gone); else this.drawThorns(gone, lit);
    }
    if (this.live) this.point();
    if (!this.live) this.say(-1);
    else if (this.id === 'shrine') { const p = Math.round(this.fill * 20) * 5; this.say(p, 'The altar, ', p, '%'); }
    else if (this.id === 'caravan') { const p = Math.ceil(this.life * 20) * 5; this.say(1000 + p, 'The caravan, ', p, '%'); }
    else if (this.state === 'lit') { const s = Math.ceil(this.burn); this.say(2000 + s, 'Gems ×2, ', s, ' s'); }
    else this.say(3000, 'A cursed brazier');
  }

  /** The altar's ring: twelve stones that light one by one as it is held, and the ground within filling with light. */
  private drawRing(gone: number) {
    const g = this.g, r = SHRINE.r, k = this.state === 'won' ? 1 : this.fill, held = this.inside && this.live;
    g.fillStyle(0xffc860, (0.06 + 0.1 * k) * gone).fillEllipse(this.x, this.y, r * 2, r * 2 * FLAT);
    if (k > 0) g.fillStyle(0xffe6a0, 0.16 * gone).fillEllipse(this.x, this.y, r * 2 * k, r * 2 * k * FLAT);
    g.lineStyle(held ? 3 : 2, held ? 0xfff1c4 : 0xe2b85a, (held ? 0.95 : 0.7) * gone).strokeEllipse(this.x, this.y, r * 2, r * 2 * FLAT, 48);
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * Math.PI * 2, x = this.x + Math.cos(a) * r, y = this.y + Math.sin(a) * r * FLAT, on = k * 12 >= i + 0.98;
      g.fillStyle(0x1d1a18, gone).fillRect(x - 5, y - 6, 10, 9).fillStyle(on ? 0xfff1c4 : 0x7c7669, gone).fillRect(x - 4, y - 5, 8, 7);
      if (on) g.fillStyle(0xffc860, gone).fillRect(x - 4, y, 8, 2);
    }
  }

  /** The brazier's ring: thorns pointing in, which redden as it catches and fall away as it burns down. */
  private drawThorns(gone: number, lit: boolean) {
    const g = this.g, r = lit ? 34 : BRAZIER.r + 6, k = lit ? this.burn / BRAZIER.burn : this.fill, n = 16;
    g.fillStyle(0x3a0a20, (lit ? 0.45 : 0.3) * gone).fillEllipse(this.x, this.y, r * 2, r * 2 * FLAT);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), on = (i + 0.5) / n <= k;
      if (lit && !on) continue;
      const bx = this.x + c * r, by = this.y + s * r * FLAT, w = 4;
      g.fillStyle(on ? 0xff5a86 : 0xa07cb0, (on ? 1 : 0.75) * gone).fillTriangle(bx - s * w, by + c * w * FLAT, bx + s * w, by - c * w * FLAT, this.x + c * (r - 11), this.y + s * (r - 11) * FLAT);
    }
  }

  private drawCaravan(dt: number, gone: number) {
    const g = this.g, b = this.bars, d = this.dir, lost = this.state === 'lost', on = this.live, walk = on || this.state === 'won', f = walk ? Math.floor(this.clock * 7) % 4 : 0;
    // Won, they go on their way as they fade; scattered, they run from the cart.
    if (this.state === 'won') this.x += d * (CARAVAN.len / CARAVAN.time) * dt;
    const x = this.x, y = this.y, flee = lost ? (OUT - this.outT) * 70 : 0, hurt = this.bitT > 0.08;
    this.cart.setVisible(true).setFrame(f).setFlipX(d < 0).setPosition(x - d * 8, y + 8).setDepth(y + 8).setAlpha(gone).setRotation(lost ? d * 0.35 * (1 - gone) : 0);
    this.ass.setVisible(true).setFrame(lost ? Math.floor(this.clock * 12) % 4 : f).setFlipX(d < 0).setPosition(x + d * (32 + flee), y + 8).setDepth(y + 8.5).setAlpha(gone);
    for (let i = 0; i < WALKERS; i++) {
      const o = this.folk[i], ox = FOLK_X[i] * d, oy = FOLK_Y[i], away = i === 1 ? 1 : -1;
      o.setVisible(true).setFrame(i * 4 + (lost ? Math.floor(this.clock * 12 + i) % 4 : (f + i) % 4)).setFlipX(lost ? away * d < 0 : d < 0).setPosition(x + ox + away * d * flee, y + oy + (lost ? (i - 1) * flee * 0.4 : 0)).setDepth(y + oy).setAlpha(gone);
      if (hurt) o.setTint(0xff9a8a); else o.clearTint();
    }
    if (hurt) this.cart.setTint(0xff9a8a); else this.cart.clearTint();
    g.fillStyle(0x07060a, 0.35 * gone).fillEllipse(x - d * 6, y + 7, 58, 12).fillEllipse(x + d * 32, y + 7, 28, 8);
    if (!on) return;
    // The road ahead in chevrons, and the two posts it is making for.
    const left = CARAVAN.time - this.t, ex = x + d * (CARAVAN.len / CARAVAN.time) * left, ey = y - (this.sway * 0.5 / CARAVAN.time) * left;
    g.lineStyle(2.5, 0x9fe6ff, 0.55);
    for (let q = 62 + ((this.clock * 24) % 30); q < Math.abs(ex - x) - 8; q += 30) { const cx = x + d * q, cy = y + ((ey - y) * q) / Math.max(1, Math.abs(ex - x)); g.lineBetween(cx - d * 5, cy - 6, cx, cy).lineBetween(cx, cy, cx - d * 5, cy + 6); }
    for (const s of SIDES) g.fillStyle(0x07060a, 0.9).fillRect(ex - 3, ey + s * 26 - 22, 6, 24).fillStyle(0x9fe6ff, 1).fillRect(ex - 2, ey + s * 26 - 21, 4, 22).fillTriangle(ex + 2, ey + s * 26 - 21, ex + 2, ey + s * 26 - 11, ex + 2 - d * 14, ey + s * 26 - 16);
    // What it can still bear.
    const w = 52, bx = x - d * 6 - w / 2, by = y - 46;
    b.fillStyle(0x07060a, 0.85).fillRect(bx - 1, by - 1, w + 2, 6).fillStyle(this.life < 0.35 ? 0xff5a4a : 0x9fe6ff, 1).fillRect(bx, by, w * this.life, 4);
    b.fillStyle(0x07060a, 0.85); for (let i = 1; i < 4; i++) b.fillRect(bx + (w * i) / 4 - 0.5, by, 1, 4);
  }

  /** Off the screen, an arrow at its edge says where it is, with a sign of what it is. */
  private point() {
    if (this.state === 'lit') return;
    const h = this.h, v = h.cameras.main.worldView, box = h.ui.edge, W = h.scale.width, H = h.scale.height, k = h.ui.px;
    const sx = ((this.x - v.x) / v.width) * W, sy = ((this.y - 14 - v.y) / v.height) * H, pad = 6 * k;
    if (!v.width || (sx > pad && sx < W - pad && sy > pad && sy < H - pad)) return;
    const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy;
    // Out along the ray from the middle to the box's edge.
    const q = Math.min(dx > 0 ? (box.r - cx) / dx : dx < 0 ? (box.l - cx) / dx : Infinity, dy > 0 ? (box.b - cy) / dy : dy < 0 ? (box.t - cy) / dy : Infinity);
    // Never under the buttons: over their corner it stands above them.
    const x = cx + dx * q, down = cy + dy * q, y = x > box.bx && down > box.by ? box.by : down, a = Math.atan2(dy, dx), c = Math.cos(a), s = Math.sin(a), g = this.arrow, R = 17 * k;
    const col = this.id === 'shrine' ? 0xffd070 : this.id === 'caravan' ? 0x9fe6ff : 0xff6a92, beat = 3 * k * (0.5 + 0.5 * Math.sin(this.clock * 6));
    const tx = x + c * (R + 13 * k + beat), ty = y + s * (R + 13 * k + beat), mx = x + c * (R + 3 * k + beat), my = y + s * (R + 3 * k + beat), wide = 9 * k;
    g.fillStyle(0x07060a, 0.78).fillCircle(x, y, R).lineStyle(2 * k, col, 1).strokeCircle(x, y, R);
    g.fillStyle(col, 1).fillTriangle(tx, ty, mx - s * wide, my + c * wide, mx + s * wide, my - c * wide);
    if (this.id === 'shrine') {
      for (let i = 0; i < 3; i++) g.fillRect(x - (9 - i * 2.5) * k, y + (5 - i * 4.5) * k, (18 - i * 5) * k, 3.4 * k);
      g.fillTriangle(x - 3 * k, y - 5.5 * k, x + 3 * k, y - 5.5 * k, x, y - 12 * k);
    } else if (this.id === 'caravan') {
      g.lineStyle(2.4 * k, col, 1).strokeCircle(x, y, 9 * k);
      for (let i = 0; i < 3; i++) { const w = (i / 3) * Math.PI, ox = Math.cos(w) * 9 * k, oy = Math.sin(w) * 9 * k; g.lineBetween(x - ox, y - oy, x + ox, y + oy); }
    } else {
      g.fillRect(x - 9 * k, y + 3 * k, 18 * k, 4 * k).fillTriangle(x - 6 * k, y + 1 * k, x + 6 * k, y + 1 * k, x, y - 12 * k);
      for (const o of SIDES) g.fillTriangle(x + o * 6 * k, y + 1 * k, x + o * 10 * k, y + 1 * k, x + o * 10 * k, y - 7 * k);
    }
  }
}
