// The Ascension played out on the wall. Everything it changes is already decided and saved before the first frame
// (scenes/Watch.ts `ascend`): this only shows it, so closing the page in the middle of it loses nothing and repeats
// nothing. The foes draw back and the night comes down; Elior kneels while light gathers to him from the lamps; wings of
// light open behind him and bear him up; the sky turns to its new dawn, and he comes down onto the wall in his new look,
// where a new lamp catches and its light runs along the others. Then the card. The LORD renews him: he stays a man, and
// the wings are light behind him for a moment, never his own.
//
// The first three, and any that brings a gift, play in full (7 s with the card); the rest in three seconds. A tap, a key or
// a button goes straight to the card. With Reduce motion nothing moves: the sky changes over him and the wings stand at rest.
import Phaser from 'phaser';
import type { AscendView } from './defs';
import * as A from './ascension';
import type { WallFront } from './wall';
import { paintSky } from './dawn';
import { wingTexture } from '../wingArt';
import { actionFrame } from '../actionArt';
import { settings } from '../../classic/shim/settings';
import { audio, sfx } from '../../../../remnant/src/audio/audio';
import { pushLayer, popLayer } from '../../../../remnant/src/ui/dom';
import { el, svg } from './bits';

const VERSE = 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.';
/** When each part begins, in seconds, and how far he is borne up. */
interface Times { kneel: number; wings: number; rise: number; bloom: number; fall: number; land: number; card: number; lift: number }
const FULL: Times = { kneel: 0.75, wings: 2.2, rise: 3.4, bloom: 4.35, fall: 4.62, land: 4.95, card: 5.6, lift: 150 };
const SHORT: Times = { kneel: 0.3, wings: 0.55, rise: 1.25, bloom: 1.7, fall: 1.88, land: 2.1, card: 2.65, lift: 62 };
const STILL: Times = { kneel: 0, wings: 0.6, rise: 99, bloom: 2.1, fall: 99, land: 2.1, card: 4.4, lift: 0 };
/** From here on it can be skipped; the card waits this long before the wall goes on without an answer. */
const SKIP_AT = 0.6, WAIT = 6, OUT = 0.4;
/** Where he kneels (the middle of the wall), and how large the great wings are drawn. */
const MID = 150, WING = 0.95;

/** Where the camera is and what it shows, in canvas pixels: the view's size, its zoom, its middle, the floor's height in it, and how high above the floor (in units) the place is painted. */
export interface Framing { w: number; h: number; zoom: number; x: number; floor: number; sky: number }
export interface ShowStage {
  sc: Phaser.Scene; hero: Phaser.GameObjects.Sprite; shade: Phaser.GameObjects.Image;
  ground: number; floor: number; hx: number;
  /** The sheet he is drawn from now. */
  key(): string;
  foes: readonly { img: Phaser.GameObjects.Image }[];
  /** The set pieces standing before him. */
  front(): Phaser.GameObjects.Image[];
  wall: WallFront;
  sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  rest(): Framing;
  /** The new watch takes the old one's place: his look, the wall, the place. */
  settle(): void;
  flash(ms: number, r: number, g: number, b: number): void;
  land(): void;
  /** Over: the wall goes on. */
  done(): void;
}

interface Feather { img: Phaser.GameObjects.Image; a: number; far: number; wait: number; vx: number; vy: number; spin: number }
const out3 = (u: number) => 1 - (1 - u) ** 3, smooth = (u: number) => u * u * (3 - 2 * u);
const part = (t: number, from: number, secs: number) => Phaser.Math.Clamp((t - from) / secs, 0, 1);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

export class AscendShow {
  t = 0;
  private readonly T: Times;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly low = settings.quality === 'low';
  private night: Phaser.GameObjects.Image;
  private dawn: Phaser.GameObjects.Image;
  private sun: Phaser.GameObjects.Image;
  private halo: Phaser.GameObjects.Image;
  private base: Phaser.GameObjects.Rectangle;
  private swirl: Phaser.GameObjects.Image;
  private burst: Phaser.GameObjects.Image;
  private wings: Phaser.GameObjects.Image[] = [];
  private feathers: Feather[] = [];
  private root = el('div', 'wt-show');
  private verse = el('div', 'verse');
  private card: HTMLElement | null = null;
  private count: { e: HTMLElement; to: number }[] = [];
  private from: number;
  private at: number;
  private settled = false;
  private landed = false;
  private rung = 0;
  private cardT = 0;
  /** How far down the screen the floor stands while the card is up. */
  private room = 0;
  private outT = -1;

  /** `n`: the Ascension this is. `full`: played whole, with its verse and its card. */
  constructor(private s: ShowStage, private v: AscendView, readonly n: number, readonly full: boolean) {
    this.T = this.calm ? (full ? STILL : { ...STILL, card: 3 }) : full ? FULL : SHORT;
    this.from = s.hx; this.at = this.calm ? s.hx : MID;
    const { sc, floor } = s, add = sc.add, light = Phaser.BlendModes.ADD, sky = A.riseLook(n).sky;
    paintSky(sc, 'wt-night', 240, 360, A.riseLook(n - 1).sky * 0.3, this.low ? 60 : 130);
    paintSky(sc, 'wt-daybreak', 240, 360, 0.25 + sky * 0.75, 50);
    this.night = add.image(MID, floor, 'wt-night').setOrigin(0.5, 1).setScale(1.55).setDepth(3.3).setAlpha(0);
    this.dawn = add.image(MID, floor, 'wt-daybreak').setOrigin(0.5, 1).setScale(1.55).setDepth(3.31).setAlpha(0);
    this.sun = add.image(MID, floor, 'glow').setTint(0xffdf9a).setBlendMode(light).setDepth(3.32).setAlpha(0).setScale(5);
    this.halo = add.image(this.at, floor, 'glow').setOrigin(0.5, 0.9).setTint(0xffe2a6).setBlendMode(light).setDepth(3.4).setAlpha(0).setScale(0.9, 6);
    this.base = add.rectangle(MID, floor + 57, 400, 320, 0x08070f).setOrigin(0.5, 0).setDepth(6.9);
    this.burst = add.image(0, 0, 'vfx-transform', 24).setBlendMode(light).setDepth(4.3).setVisible(false);
    this.swirl = add.image(0, 0, 'vfx-transform', 16).setBlendMode(light).setDepth(5.6).setVisible(false);
    const wing = wingTexture(sc, 'wt-wing', 2);
    for (let i = 0; i < (this.low || this.calm ? 2 : 4); i++) {
      const right = i % 2 === 1, w = add.image(0, 0, wing.key).setOrigin(right ? wing.ox : 1 - wing.ox, wing.oy).setFlipX(!right).setDepth(i > 1 ? 4.45 : 4.4).setVisible(false);
      if (i > 1) w.setBlendMode(light).setTint(0xffd98a);
      this.wings.push(w);
    }
    if (!sc.textures.exists('wt-feather')) {
      const c = sc.textures.createCanvas('wt-feather', 12, 5)!, g = c.getContext();
      // A quill along the middle, its vane widest near the root and torn at the tip.
      const row = (y: number, x: number, w: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, 1); };
      row(0, 5, 4, '#ffe3a4'); row(1, 3, 8, '#ffeec4'); row(2, 0, 11, '#fff9ea'); row(3, 3, 7, '#f2c878'); row(4, 4, 4, '#cf9d4a'); c.refresh();
    }
    for (let i = 0; i < (this.calm ? 0 : this.low ? 10 : 22); i++)
      this.feathers.push({ img: add.image(0, 0, 'wt-feather').setDepth(i % 3 ? 5.7 : 4.2).setVisible(false), a: i * 2.399, far: 60 + (i % 5) * 22, wait: (i % 11) * 0.07, vx: 0, vy: 0, spin: i % 2 ? 1 : -1 });

    s.shade.setDepth(3.5);
    const skip = el('button', 'skip', 'Tap to skip');
    skip.dataset.k = 'wt_rise_skip';
    skip.onclick = () => this.skip();
    this.verse.append(el('p', '', `“${VERSE}”`), el('cite', '', 'Isaiah 40:31 (KJV)'));
    this.root.append(...(full ? [this.verse] : []), skip);
    document.body.appendChild(this.root);
    pushLayer({ el: this.root, nav: 'button', onBack: () => this.skip(), onAction: () => { if (this.card) return false; this.skip(); return true; } });
    audio.setMuffled(true);
    if (this.calm) this.frame(1);
  }

  /** The card is up. */
  get waiting() { return !!this.card; }

  tick(dt: number) {
    if (this.outT >= 0) { this.leave(dt); return; }
    if (this.card) {
      this.cardT += dt;
      const u = this.calm ? 1 : out3(part(this.cardT, 0.1, 0.8));
      for (const c of this.count) c.e.textContent = `×${mix(1, c.to, u).toFixed(2)}`;
      this.draw(dt);
      if (this.cardT >= WAIT) this.close();
      return;
    }
    this.t += dt;
    this.draw(dt);
    if (this.t >= this.T.card) { if (this.full) this.showCard(); else this.close(); }
  }

  /** Straight to the card (or, in the short one, to the wall). */
  skip() {
    if (this.card || this.outT >= 0 || this.t < SKIP_AT) return;
    this.change(); this.rung = 9;
    this.t = this.T.card;
    if (!this.landed) { this.landed = true; this.s.wall.light(A.riseLook(this.n).lamps); audio.setMuffled(false); }
    this.draw(0);
    if (this.full) this.showCard(); else this.close();
  }

  private change() { if (this.settled) return; this.settled = true; this.s.settle(); this.s.wall.light(A.riseLook(this.n - 1).lamps); }

  /** One sound as each part begins. */
  private ring(i: number, at: number, play: () => void) { if (this.rung === i && this.t >= at) { this.rung++; play(); } }

  private draw(dt: number) {
    const { s, t, T } = this, { hero, ground } = s, calm = this.calm;
    this.ring(0, T.kneel, () => sfx('bell', { vol: 0.35, pitch: 0.75 }));
    this.ring(1, T.wings, () => sfx('wingsForm', { vol: 0.7 }));
    this.ring(2, T.rise, () => sfx('wingBeat', { vol: 0.8 }));
    if (t >= T.bloom && !this.settled) { this.change(); s.flash(420, 255, 240, 200); if (this.rung < 9) sfx('levelup', { vol: 0.7 }); }
    if (t >= T.land && !this.landed) {
      this.landed = true;
      s.wall.light(A.riseLook(this.n).lamps); s.wall.ripple(); audio.setMuffled(false);
      sfx('bell', { vol: 0.8 });
      if (!calm) { sfx('bossSlam', { vol: 0.45 }); s.land(); this.scatter(); }
    }
    if (!calm) this.frame(smooth(part(t, 0, 0.8)));

    // The place he leaves: its foes grey and draw back, its sky goes down into the night.
    const gone = part(t, 0, 0.75), up = part(t, T.land + 0.05, 0.5);
    if (!this.settled) for (const f of s.foes) if (f.img.visible) { f.img.setTint(0x8c8cb0).setAlpha(1 - gone); if (!calm) f.img.x += dt * 170 * gone; }
    this.night.setAlpha(Math.min(gone * 1.2, 1) * (1 - up));
    const day = calm ? part(t, T.bloom, 0.6) : smooth(part(t, T.rise + 0.2, T.bloom - T.rise + 0.1));
    this.dawn.setAlpha(day * (1 - up));
    this.sun.setAlpha(day * 0.55 * (1 - up * 0.9)).setY(s.floor - 6 - day * 50);
    for (const p of s.front()) p.setAlpha(this.settled ? up : 1 - gone);

    // Elior: to the middle of the wall, down on one knee, up, borne aloft, and down again.
    const go = calm ? 1 : smooth(part(t, 0, T.kneel * 0.85)), x = mix(this.from, this.at, go);
    // (A screen on its side has less sky to be borne up into.)
    const high = T.lift * (s.sc.scale.width > s.sc.scale.height * 1.1 ? 0.72 : 1);
    let lift = 0, clip = 'idle', u = (t % 1.6) / 1.6;
    const down = part(t, T.kneel, 0.4), stand = part(t, (calm ? T.bloom : T.rise) - 0.2, 0.2);
    if (go < 1 && this.from !== this.at) { clip = 'run'; u = (t * 1.8) % 1; }
    else if (t < T.rise && stand < 1) { clip = 'death'; u = 0.33 * out3(down) * (1 - stand); }
    if (!calm && t >= T.rise) {
      const rise = part(t, T.rise, T.bloom - T.rise);
      lift = high * smooth(rise);
      if (rise < 0.35) { clip = 'jump'; u = rise / 0.35; } else { clip = 'invoke'; u = Math.min(0.5, 0.1 + (rise - 0.35)); }
      if (t >= T.fall) { const f = part(t, T.fall, T.land - T.fall); lift = high * (1 - f * f); clip = 'plunge'; u = 0.3 + f * 0.6; }
      if (t >= T.land) { lift = 0; const l = part(t, T.land, 0.42); clip = l < 1 ? 'land' : 'idle'; u = l < 1 ? l * l : ((t - T.land) % 1.6) / 1.6; }
    }
    this.lift = lift;
    const key = s.key();
    hero.setTexture(key, actionFrame(s.sc, key, clip, u)).setPosition(x, ground - lift).setAlpha(1).setFlipX(false).clearTint();
    s.shade.setVisible(true).setPosition(x, ground + 1).setScale(0.62 * (1 - lift / 260), 0.12).setAlpha(0.55 * (1 - lift / 200));
    // His shoulders: lower and further forward while he kneels.
    const bow = clip === 'death' ? u / 0.33 : 0, back = ground - lift - 30 + bow * 8;
    // The light that comes down on him, and round him.
    this.halo.setPosition(x, s.floor).setAlpha(Math.min(part(t, T.kneel, 1), 1 - part(t, T.fall, 0.3)) * (calm ? 0.3 : 0.34 + 0.06 * Math.sin(t * 5)));
    const g = part(t, T.kneel + 0.1, T.wings - T.kneel);
    this.swirl.setVisible(!calm && this.full && g > 0 && g < 1).setPosition(x, ground - 30).setScale(1.5 - g * 0.35).setFrame(16 + Math.min(7, Math.floor(g * 8)));
    const b = part(t, T.wings, 0.42);
    this.burst.setVisible(!calm && b > 0 && b < 1).setPosition(x, ground - 38).setScale(1.25).setFrame(24 + Math.min(3, Math.floor(b * 4)));
    this.openWings(x + bow * 5, back);
    this.drift(dt, x, back, g);
    this.verse.classList.toggle('on', t > (calm ? 0.2 : T.kneel) && t < T.card);
    this.root.classList.toggle('can', t > SKIP_AT + 0.4);
  }
  private lift = 0;

  /** The great wings: they open from behind his shoulders, beat once to lift him, hold him, and break into feathers. */
  private openWings(x: number, y: number) {
    const { t, T, calm } = this, open = part(t, T.wings + (calm ? 0 : 0.12), calm ? 0.6 : 0.62), shut = calm ? part(t, T.card - 0.6, 0.6) : part(t, T.land - 0.02, 0.22);
    const e = calm ? 1 : 1 + 2.2 * (open - 1) ** 3 + 1.2 * (open - 1) ** 2;
    // Down (positive) and raised (negative), as one wing's turn about the shoulder.
    let turn = calm ? -0.1 : mix(1.15, -0.32, e);
    if (!calm && t >= T.rise - 0.12) {
      const beat = part(t, T.rise - 0.12, 0.62);
      turn = -0.32 + Math.sin(Math.min(1, beat * 1.15) * Math.PI) * 1.05 * (beat < 1 ? 1 : 0) + (beat >= 1 ? Math.sin((t - T.rise) * 4) * 0.09 : 0);
      if (t >= T.fall) turn = mix(-0.32, -0.85, part(t, T.fall, 0.2));
    }
    this.wings.forEach((w, i) => {
      const side = i % 2 ? 1 : -1, glow = i > 1, k = WING * (glow ? 1.1 : 1);
      w.setVisible(open > 0 && shut < 1).setPosition(x - 1 + side * 2, y).setRotation(side * turn).setScale(k * mix(0.35, 1, Math.min(1, e)), k)
        .setAlpha((glow ? 0.3 : 0.94) * Math.min(1, open * 2.5) * (1 - shut));
    });
  }

  /** The feathers: in from the lamps to him, then scattered as he lands. */
  private drift(dt: number, x: number, y: number, g: number) {
    for (const f of this.feathers) {
      if (!this.landed) {
        const u = part(g, f.wait * 0.7, 0.55), r = f.far * (1 - smooth(u)), a = f.a + u * 2.6 * f.spin;
        f.img.setVisible(u > 0 && u < 1).setPosition(x + Math.cos(a) * r * 1.2, y + 8 + Math.sin(a) * r * 0.75 - r * 0.2).setRotation(a + 1.6).setAlpha(Math.sin(u * Math.PI) * 0.95);
      } else if (f.wait > 0) {
        f.wait -= dt; f.vy = Math.min(f.vy + dt * 90, 26); f.vx *= 1 - 1.6 * dt;
        f.img.setVisible(f.wait > 0).setPosition(f.img.x + (f.vx + Math.sin(f.wait * 4 + f.a) * 16) * dt, f.img.y + f.vy * dt).setRotation(Math.sin(f.wait * 3 + f.a) * 0.9).setAlpha(Math.min(1, f.wait));
      } else f.img.setVisible(false);
    }
  }
  private scatter() {
    const { s } = this;
    s.sparks.setParticleTint(0xffe2a0).explode(this.low ? 10 : 26, this.at, s.ground - 4);
    this.feathers.forEach((f, i) => {
      const a = Math.PI * (1.06 + (i / this.feathers.length) * 0.88);
      f.wait = 1.5 + (i % 5) * 0.28; f.vx = Math.cos(a) * (70 + (i % 4) * 34); f.vy = Math.sin(a) * (60 + (i % 3) * 40);
      f.img.setPosition(this.at + Math.cos(a) * 18, s.ground - 34 + Math.sin(a) * 14);
    });
  }

  /** The view: from the wall's own half of the screen (0) to the whole of it (1), a little above him as he rises. */
  private frame(k: number) {
    const { s } = this, cam = s.sc.cameras.main, W = s.sc.scale.width, H = s.sc.scale.height, side = W > H * 1.1, a = s.rest(), open = this.card;
    // (The card stands under him: on a short screen the floor goes up to make room for it.)
    const share = mix(side ? 0.7 : 0.6, this.room, open ? smooth(part(this.cardT, 0, 0.35)) : this.outT >= 0 && this.room ? 1 : 0), wide = Math.max(W / (side ? 300 : 168), side ? 0 : H / 420);
    // Once he has landed it draws in until the place fills it again.
    const zoom = mix(wide, Math.max(wide, (H * share) / (a.sky - 2)), smooth(part(this.t, this.T.land, 0.7))), half = W / zoom / 2, x = Phaser.Math.Clamp(this.at, half - 14, 314 - half);
    const w = Math.round(mix(a.w, W, k)), h = Math.round(mix(a.h, H, k)), z = mix(a.zoom, zoom, k), at = mix(a.floor, H * share, k);
    cam.setViewport(0, 0, w, h).setZoom(z).centerOn(mix(a.x, x, k), s.floor - this.lift * (side ? 1 : 0.7) * k + (h / 2 - at) / z);
  }

  /** What the Ascension gave: the watch it begins, his strength, the Seals, and the new thing on the wall. */
  private showCard() {
    const v = this.v, card = el('div', 'wt-rose'), three = el('div', 'three'), ok = el('button', 'wt-btn hot wt-big', 'Keep the watch');
    this.card = card;
    this.root.textContent = '';
    this.root.classList.add('carded');
    card.append(el('div', 'ttl', 'Renewed'), el('p', 'sub', `The ${A.nth(this.n + 1)} watch`));
    const stat = (name: string, val: string, to = 0) => { const d = el('div'), b = el('b', '', val); d.append(b, el('small', '', name)); three.appendChild(d); if (to) this.count.push({ e: b, to }); };
    stat('Blows', '×1.00', v.after.atk / v.now.atk); stat('Coins', '×1.00', v.after.coins / v.now.coins); stat(v.seals === 1 ? 'Seal' : 'Seals', `+${v.seals}`);
    card.appendChild(three);
    if (v.gift) {
      const g = el('div', 'gift'), ic = el('i'), t = el('span');
      ic.innerHTML = svg(v.gift.icon);
      t.append(el('b', '', v.gift.name), el('small', '', v.gift.line));
      g.append(ic, t); g.dataset.k = 'wt_rise_gift';
      card.appendChild(g);
    }
    ok.dataset.k = 'wt_rise_done';
    ok.onclick = () => { sfx('uiConfirm'); this.close(); };
    card.appendChild(ok);
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Renewed');
    this.root.appendChild(card);
    ok.focus({ preventScroll: true });
    this.makeRoom();
    sfx('lootRare', { vol: 0.5 });
  }

  /** Where the floor stands with the card under it. */
  private makeRoom() {
    if (!this.card) return;
    const H = window.innerHeight, wide = window.innerWidth > H * 1.1;
    this.room = wide ? 0.7 : Math.max(0.3, Math.min(0.6, (this.card.getBoundingClientRect().top - 26) / H));
  }
  /** The screen turned or changed its size: the whole of it again (nothing else would ask for it with Reduce motion). */
  refit() { if (this.outT < 0) { this.makeRoom(); this.frame(this.calm ? 1 : smooth(part(this.t, 0, 0.8))); } }

  /** The card is answered (or the short one is over): the view goes back to the wall's own. */
  private close() {
    if (this.outT >= 0) return;
    this.outT = 0; this.card = null;
    popLayer(this.root);
    if (this.calm) this.leave(OUT);
  }
  private leave(dt: number) {
    this.outT += dt;
    const u = smooth(Math.min(1, this.outT / OUT)), hx = this.s.hx;
    this.t += dt; this.draw(dt);
    if (this.outT >= OUT) { this.destroy(); this.s.done(); return; }
    // He walks back to his post as the view closes in on it.
    const key = this.s.key();
    if (hx !== this.at) this.s.hero.setTexture(key, actionFrame(this.s.sc, key, 'run', (this.outT * 1.8) % 1)).setX(mix(this.at, hx, u)).setFlipX(hx < this.at);
    this.s.shade.setX(this.s.hero.x);
    this.frame(1 - u);
  }

  destroy() {
    audio.setMuffled(false);
    if (this.root.isConnected) popLayer(this.root);
    for (const o of [this.night, this.dawn, this.sun, this.halo, this.base, this.burst, this.swirl, ...this.wings, ...this.feathers.map((f) => f.img)]) o.destroy();
    this.wings = []; this.feathers = [];
    for (const k of ['wt-night', 'wt-daybreak']) if (this.s.sc.textures.exists(k)) this.s.sc.textures.remove(k);
    // (Left in the middle of it, the wall's own pieces are gone already.)
    if (!this.s.shade.scene) return;
    for (const p of this.s.front()) p.setAlpha(1);
    this.s.shade.setDepth(2.5);
  }
}
