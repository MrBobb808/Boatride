// The Horde's controls and readouts. Built for a phone held upright: a stick wherever the left thumb lands, four
// buttons in the right thumb's arc, bars along the top. Sideways, the same pieces reflow. Cards (level-ups, a
// cleared stage, the end of a run) are the shared DOM pages (remnant/src/ui/runPage.ts, scenes/Horde.ts).
import Phaser from 'phaser';
import { dpr } from '../screen';
import { safe, measureSafe } from '../../../../remnant/src/ui/safe';
import { bakeActionIcons } from '../actionIcons';
import { bakeAbilityIcons } from '../abilityIcons';
import { input, type Action } from '../../../../remnant/src/core/input';
import { settings } from '../../classic/shim/settings';
import { calm, int, num } from '../../../../remnant/src/core/fmt';
import { heroFace } from '../heroFace';
import { BLACK, BONE, DIM, GOLD, GROUND, INK, LIFE, READ, SOFT, TITLE, css, dropHudTextures, glyph, pausePlate, plate } from '../hud/kit';
import { STREAK } from './streak';
import { calmMotion } from '../ultimateFilm';
import type { Horde } from '../../scenes/Horde';
import type { HeroId } from './defs';

/** Each hero's skill (its own picture) and transformation (as on the journey's HUD), with their names. */
const FACES: Record<HeroId, [string, string, string, string]> = {
  elior: ['action-ultimate', 'Storm', 'mantle', 'Mantle'],
  tirzah: ['ability-rain', 'Rain', 'feather', 'Wings'],
  uri: ['ability-pillar_fire', 'Fire', 'core', 'Crown'],
  barak: ['action-attack_barak', 'Stars', 'beast', 'Beast'],
};

/** Elior's violet, Tirzah's dawn gold, Uri's ember, Barak's lightning. */
const PIPS = [0xb48cff, 0xffe6a8, 0xff9a50, 0x9fe6ff];
export type Act = 'dash' | 'skill' | 'form' | 'switch';
/** The story's controls, carried over: Jump and Dodge dash, Attack and the skills cast, the Mantle's keys transform. */
const BINDS: [Action, Act | 'pause'][] = [['dodge', 'dash'], ['jump', 'dash'], ['attack', 'skill'], ['skill1', 'skill'], ['skill2', 'skill'], ['heavy', 'skill'], ['transform', 'form'], ['ultimate', 'form'], ['skill3', 'form'], ['switch', 'switch'], ['menu', 'pause']];
interface Button { a: Act; x: number; y: number; r: number; g: Phaser.GameObjects.Image; icon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; look: string }

export interface Readout {
  hp: number; maxHp: number; xp: number; xpNext: number; level: number;
  stage: number; time: number; stageTime: number; kills: number; silver: number;
  hero: string; heroId: HeroId; other: string;
  cd: Record<Act, number>; gauge: number; form: number;
  /** Each hero's gauge (Elior, Tirzah, Uri, Barak); three full with the hero in play's (the Trinity); a switch now lands as a tag combo. */
  gauges: number[]; trinity: boolean; tag: boolean;
  boss: { name: string; title: string; hp: number; max: number } | null;
  /** People brought in this run. */
  folk: number;
  /** The stage's event, in a few words (events.ts), or nothing. */
  event: string; streak: number; streakLeft: number;
}

/** A figure in a hood, gold on black, for the count of the people brought in. */
function personTexture(h: Horde, k: number) {
  const key = 'hud-hz-person', W = 13, H = 17;
  if (h.textures.exists(key)) return key;
  const t = h.textures.createCanvas(key, Math.ceil(W * k), Math.ceil(H * k))!, g = t.getContext();
  g.scale(k, k); g.lineJoin = 'round';
  g.beginPath(); g.moveTo(6.5, 1.2); g.bezierCurveTo(9.4, 1.2, 9.8, 4, 9, 6.2); g.lineTo(11.6, 15.4); g.lineTo(1.4, 15.4); g.lineTo(4, 6.2); g.bezierCurveTo(3.2, 4, 3.6, 1.2, 6.5, 1.2); g.closePath();
  g.strokeStyle = BLACK; g.lineWidth = 2.4; g.stroke(); g.fillStyle = css(GOLD); g.fill();
  g.fillStyle = BLACK; g.beginPath(); g.ellipse(6.5, 4.7, 1.35, 1.7, 0, 0, Math.PI * 2); g.fill();
  t.refresh();
  return key;
}

export class HordeUI {
  /** The stick's pull, -1..1 on each axis. */
  mx = 0;
  my = 0;
  readonly pressed = new Set<Act | 'pause'>();
  private k = dpr();
  private W = 0;
  private H = 0;
  private top = 0;
  /** The insets the layout was made for, and the wait until they are checked again. */
  private safeKey = '';
  private safeT = 1;
  private bars: Phaser.GameObjects.Graphics;
  private barsKey = '';
  /** The rings round the buttons: a recharge, the transformation's gauge, each hero's pip. */
  private rings: Phaser.GameObjects.Graphics;
  private ringKey = '';
  /** Settings, Text size, on the canvas. */
  private T = 1;
  private stickG: Phaser.GameObjects.Graphics;
  private stick: { id: number; ox: number; oy: number; x: number; y: number } | null = null;
  private buttons: Button[] = [];
  private texts: Record<string, Phaser.GameObjects.Text> = {};
  private pause!: { x: number; y: number; r: number };
  private banner: Phaser.GameObjects.Text;
  private bannerSub: Phaser.GameObjects.Text;
  private bannerT = 0;
  private toastT = 0;
  private toastText: Phaser.GameObjects.Text;
  /** AUTO, under the pause button. */
  private autoBtn: Phaser.GameObjects.Image;
  private autoIcon: Phaser.GameObjects.Image;
  private pauseBtn: Phaser.GameObjects.Image;
  private autoOn: boolean | null = null;
  /** A small figure and a number beside the kills: the people brought in. It swells as more come. */
  private folkIcon: Phaser.GameObjects.Image;
  private folkT = 0;
  count(_n: number) { this.folkT = 0.6; }

  /** The streak: how many in a row, a thin bar of the time left, and a swell as it gives something back. */
  private streakG: Phaser.GameObjects.Graphics;
  private streakAt = { x: 0, y: 0, low: 0 };
  private swellT = 0; private streakTold = 0;
  swell() { this.swellT = 0.45; }

  constructor(private h: Horde) {
    if (!h.textures.exists('action-dodge')) bakeActionIcons(h);
    if (!h.textures.exists('ability-rain')) bakeAbilityIcons(h);
    const ul = <T extends Phaser.GameObjects.GameObject>(o: T) => h.ul(o);
    for (let i = 0; i < 2; i++) this.frame.push(ul(h.add.image(0, 0, '__WHITE').setTint(0x000000).setVisible(false)));
    this.bars = ul(h.add.graphics());
    this.stickG = ul(h.add.graphics());
    dropHudTextures(h);
    this.T = ({ normal: 1, large: 1.1, xl: 1.2, xxl: 1.3 })[settings.textSize] ?? 1;
    const font = (size: number, color = BONE, weight = '', family = READ) => ({ fontFamily: family, fontSize: `${size * this.T * this.k}px`, color: css(color), fontStyle: weight, stroke: BLACK, strokeThickness: 2 * this.k });
    const text = (o: Phaser.Types.GameObjects.Text.TextStyle, x = 0, y = 0) => ul(h.add.text(0, 0, '', o).setOrigin(x, y));
    this.rings = ul(h.add.graphics());
    this.texts.level = text({ ...font(14, BONE, '600'), strokeThickness: 0 }, 0.5, 0.5);
    this.texts.stage = text(font(14, BONE, '600'), 0.5, 0);
    this.texts.kills = text(font(14, SOFT), 1, 0);
    this.texts.hp = text(font(14));
    this.texts.folk = text(font(14, BONE, '600'), 0, 0);
    this.folkIcon = ul(h.add.image(0, 0, personTexture(h, this.k)).setOrigin(0, 0).setVisible(false));
    this.streakG = ul(h.add.graphics());
    this.texts.streak = text(font(17, GOLD, '600'), 0, 0);
    this.texts.event = text(font(14, GOLD, '600'), 0.5, 0);
    this.texts.boss = text(font(14, BONE, '600'), 0, 1);
    this.texts.pct = text(font(14), 1, 1);
    this.banner = text(font(28, BONE, '', TITLE), 0.5, 0.5).setAlpha(0);
    this.bannerSub = text({ ...font(16, SOFT), align: 'center' }, 0.5, 0).setAlpha(0);
    this.toastText = text({ ...font(14, BONE, '600'), strokeThickness: 0, align: 'center', backgroundColor: 'rgba(16,15,22,0.9)', padding: { x: 12 * this.k, y: 7 * this.k } }, 0.5, 0.5).setAlpha(0);
    this.pauseBtn = ul(h.add.image(0, 0, pausePlate(h, 24 * this.k)));
    this.autoBtn = ul(h.add.image(0, 0, plate(h, 'small', 22 * this.k)).setName('hz_auto')); this.autoIcon = ul(h.add.image(0, 0, glyph(h, 'play', css(BONE), 24 * this.k)));
    this.texts.auto = text(font(12, BONE, '600'), 0.5, 0);
    for (const a of ['dash', 'skill', 'form', 'switch'] as Act[]) {
      const g = ul(h.add.image(0, 0, plate(h, 'move', 24 * this.k))), icon = ul(h.add.image(0, 0, glyph(h, 'dodge', css(BONE), 24 * this.k)));
      this.buttons.push({ a, x: 0, y: 0, r: 0, g, icon, label: text(font(12, BONE, '600'), 0.5, 0), look: '' });
    }
    h.input.addPointer(3);
    h.input.on('pointerdown', this.down, this);
    h.input.on('pointermove', this.move, this);
    h.input.on('pointerup', this.up, this);
    h.input.on('pointerupoutside', this.up, this);
    // N switches too (the shared input's Switch is X); every other key and the controller come through the
    // shared input service (remnant/src/core/input.ts), which claims its keys before Phaser sees them.
    h.input.keyboard?.on('keydown-N', () => this.pressed.add('switch'));
    // P: AUTO.
    h.input.keyboard?.on('keydown-P', () => { if (!h.overlay) h.toggleAuto(); });
    this.layout();
  }

  /** Lay the pieces out for the screen as it is now (upright or sideways). */
  layout() {
    // The insets as the phone reports them now (the value read at start-up can be stale: 0 before the status bar settles).
    measureSafe();
    this.safeKey = `${safe.top},${safe.right},${safe.bottom},${safe.left}`;
    const k = this.k, W = this.h.scale.width, H = this.h.scale.height, portrait = H > W;
    this.W = W; this.H = H;
    this.top = Math.max(safe.top * k, 6 * k);
    const unit = Math.min(W, H) / k, big = Math.max(30, Math.min(44, unit * (portrait ? 0.11 : 0.085))) * k;
    // The right thumb's arc: dash biggest and lowest, the others around it.
    const bx = W - Math.max(safe.right * k, 0) - big * 1.55, by = H - Math.max(safe.bottom * k, 8 * k) - big * 1.45;
    const place: Record<Act, [number, number, number]> = portrait
      ? { dash: [bx, by, big], skill: [bx - big * 2.15, by + big * 0.35, big * 0.78], form: [bx - big * 0.55, by - big * 2.15, big * 0.78], switch: [bx - big * 2.3, by - big * 1.7, big * 0.66] }
      : { dash: [bx, by, big * 0.95], skill: [bx - big * 2.05, by + big * 0.3, big * 0.74], form: [bx - big * 0.2, by - big * 2.25, big * 0.74], switch: [bx - big * 2.05, by - big * 1.85, big * 0.62] };
    for (const b of this.buttons) { [b.x, b.y, b.r] = place[b.a]; b.label.setPosition(b.x, b.y + b.r + 3 * k); b.look = ''; }
    const left = Math.max((safe.left + 8) * k, 12 * k), right = W - Math.max(safe.right * k, 12 * k), row = this.top + 14 * k;
    this.pause = { x: right - 24 * k, y: row + 20 * k, r: 24 * k };
    this.pauseBtn.setPosition(this.pause.x, this.pause.y);
    this.autoBtn.setPosition(this.pause.x, this.pause.y + 56 * k); this.autoIcon.setPosition(this.pause.x, this.pause.y + 56 * k); this.texts.auto.setPosition(this.pause.x, this.pause.y + 80 * k);
    this.left = left; this.right = right; this.row = row;
    this.texts.level.setPosition(left + 20 * k, row + 16 * k);
    this.texts.hp.setPosition(left + 46 * k, row + 20 * k);
    // Sideways the stage stands at the middle of the top, upright under the health; the monarch's lane takes its place.
    const under = row + (20 + 20 * this.T) * k + 6 * k;
    this.texts.stage.setOrigin(portrait ? 0 : 0.5, 0).setPosition(portrait ? left + 46 * k : W / 2, portrait ? under : row);
    this.texts.kills.setOrigin(portrait ? 0 : 0.5, 0).setPosition(portrait ? left + 46 * k : W / 2, (portrait ? under : row) + 19 * this.T * k);
    this.lane = portrait ? { x: left, w: right - left - 60 * k, y: under + 20 * this.T * k } : { x: left + 46 * k + 212 * k + 30 * k, w: 0, y: row + 19 * this.T * k };
    if (!portrait) this.lane.w = Math.min(560 * k, right - 64 * k - this.lane.x);
    this.texts.event.setOrigin(portrait ? 0 : 0.5, 0).setPosition(portrait ? left + 46 * k : W / 2, (portrait ? under : row) + 38 * this.T * k);
    // Upright under the kills (under an event's line, while there is one); sideways under the health.
    const sy = portrait ? under + 38 * this.T * k + 2 * k : row + (22 + 19 * this.T) * k; this.streakAt = { x: left + 46 * k, y: sy, low: portrait ? sy + 19 * this.T * k : sy };
    this.barsKey = this.ringKey = '';
    // Where an event's arrow may stand: inside the bars, the buttons and the insets.
    this.edge.l = Math.max(safe.left * k, 0) + 40 * k; this.edge.r = W - Math.max(safe.right * k, 0) - 40 * k;
    this.edge.t = this.top + (portrait ? 124 : 104) * k; this.edge.b = H - Math.max(safe.bottom * k, 0) - 40 * k;
    this.edge.bx = bx - big * 3.4; this.edge.by = by - big * 2.8 - 30 * k;
    // Upright well above him; sideways straight under the stage's lines, in the event's place (its line comes after), so
    // its second line ends over his head.
    const by0 = portrait ? H * 0.32 : row + (38 * this.T + 2 + 17 * this.T) * k;
    this.midX = portrait ? 0 : W / 2;
    this.bannerY = by0; this.clearY = portrait ? Math.max(H * 0.215, under + (66 * this.T + 14) * k) : H * 0.7;
    this.banner.setPosition(W / 2, by0);
    this.bannerSub.setPosition(W / 2, by0 + 21 * this.T * k).setWordWrapWidth(Math.min(W - 32 * k, 560 * k));
    this.toastY = H * (portrait ? 0.62 : 0.72);
    this.toastText.setPosition(W / 2, this.toastY).setWordWrapWidth(Math.min(W - 56 * k, 460 * k));
  }

  /** The box an event's arrow keeps to, and the corner (`bx`, `by`) the buttons keep for themselves. */
  readonly edge = { l: 0, r: 0, t: 0, b: 0, bx: 0, by: 0 };
  /** Canvas pixels in a CSS pixel. */
  get px() { return this.k; }

  /** Where each button sits on screen, in CSS pixels (for the checks). */
  get spots() { const o: Record<string, { x: number; y: number; r: number }> = {}; for (const b of this.buttons) o[b.a] = { x: b.x / this.k, y: b.y / this.k, r: b.r / this.k }; o.pause = { x: this.pause.x / this.k, y: this.pause.y / this.k, r: this.pause.r / this.k }; return o; }

  /** `at` 'gate': out of the way of the gate, over it upright and under him sideways; 'foe': under him, so a monarch is seen. */
  banners(title: string, sub = '', dur = 2.4, at: 'gate' | 'foe' | '' = '') {
    const y = at === 'gate' ? this.clearY : at === 'foe' ? this.H * (this.H > this.W ? 0.575 : 0.66) : this.bannerY; this.under = at === 'foe'; this.banner.setY(y); this.bannerSub.setY(y + 21 * this.T * this.k);
    this.banner.setText(calm(title)).setScale(1); this.bannerSub.setText(sub); this.bannerT = dur;
    const room = this.W - 32 * this.k; if (this.banner.width > room) this.banner.setScale(room / this.banner.width);
  }
  /** The two bars that frame a coming monarch, under everything else on the screen: `u` of the way in. */
  private frame: Phaser.GameObjects.Image[] = [];
  letterbox(u: number) { const t = this.H * 0.1; this.frame.forEach((b, i) => b.setVisible(u > 0).setDisplaySize(this.W, t).setPosition(this.W / 2, i ? this.H + t / 2 - t * u : t * u - t / 2)); }
  /** Sideways, the middle of the stage's lines: moved right, never back, where a long health figure reaches them. */
  private midX = 0;
  private bannerY = 0; private clearY = 0;
  private left = 0; private right = 0; private row = 0; private lane = { x: 0, w: 0, y: 0 };
  /** Where the short lines stand, and that a banner stands there now: then they go above. */
  private toastY = 0; private under = false;
  toast(text: string) { this.toastText.setText(text); this.toastT = 2.6; }

  private hitButton(x: number, y: number): Act | 'pause' | null {
    for (const b of this.buttons) if ((x - b.x) ** 2 + (y - b.y) ** 2 < (b.r * 1.25) ** 2) return b.a;
    if ((x - this.pause.x) ** 2 + (y - this.pause.y) ** 2 < (this.pause.r * 1.2) ** 2) return 'pause';
    return null;
  }

  private down(p: Phaser.Input.Pointer) {
    if (this.h.overlay) return;
    if (Math.hypot(p.x - this.autoBtn.x, p.y - this.autoBtn.y) < 24 * this.k) { this.h.toggleAuto(); return; }
    const hit = this.hitButton(p.x, p.y);
    if (hit) { this.pressed.add(hit); return; }
    // The stick starts wherever the thumb lands below the bars, away from the buttons.
    if (!this.stick && p.y > this.top + 70 * this.k) this.stick = { id: p.id, ox: p.x, oy: p.y, x: p.x, y: p.y };
  }
  private move(p: Phaser.Input.Pointer) { if (this.stick && p.id === this.stick.id) { this.stick.x = p.x; this.stick.y = p.y; } }
  private up(p: Phaser.Input.Pointer) { if (this.stick && p.id === this.stick.id) this.stick = null; }
  release() { this.stick = null; this.mx = this.my = 0; this.pressed.clear(); }

  update(dt: number, s: Readout, held = false) {
    const k = this.k, W = this.W, g = this.bars;
    if (this.h.scale.width !== this.W || this.h.scale.height !== this.H) this.layout();
    // Once a second, see whether the status bar or the island's inset changed since (cheap: one computed style).
    else if ((this.safeT -= dt) <= 0) { this.safeT = 1; measureSafe(); if (`${safe.top},${safe.right},${safe.bottom},${safe.left}` !== this.safeKey) this.layout(); }
    // The stick, or the keys and the controller's left stick.
    if (!held) {
      input.enabled = true; input.poll(); input.beginStep();
      for (const [a, act] of BINDS) if (input.pressed(a)) this.pressed.add(act);
      input.endStep();
    }
    if (this.autoOn !== this.h.auto) { this.autoOn = this.h.auto; this.autoBtn.setTexture(plate(this.h, this.autoOn ? 'full' : 'small', (this.autoOn ? 20 : 22) * k)); this.autoIcon.setTexture(glyph(this.h, 'play', this.autoOn ? INK : css(BONE), 24 * k)).setDisplaySize(22 * k, 22 * k); this.texts.auto.setText(this.autoOn ? 'On' : 'Auto'); }
    let mx = input.axisX, my = input.axisY;
    this.stickG.clear();
    if (this.stick) {
      const R = 46 * k, dx = this.stick.x - this.stick.ox, dy = this.stick.y - this.stick.oy, d = Math.hypot(dx, dy);
      // A long drag drags the stick's base along, so the thumb never runs out of room.
      if (d > R) { this.stick.ox += (dx / d) * (d - R); this.stick.oy += (dy / d) * (d - R); }
      const ex = this.stick.x - this.stick.ox, ey = this.stick.y - this.stick.oy, m = Math.min(1, Math.hypot(ex, ey) / R);
      if (m > 0.12) { const a = Math.atan2(ey, ex); mx = Math.cos(a) * m; my = Math.sin(a) * m; }
      this.stickG.fillStyle(GROUND, 0.35).fillCircle(this.stick.ox, this.stick.oy, R).lineStyle(1.5 * k, BONE, 0.5).strokeCircle(this.stick.ox, this.stick.oy, R);
      this.stickG.fillStyle(BONE, 0.75).fillCircle(this.stick.ox + Math.min(R, Math.hypot(ex, ey)) * Math.cos(Math.atan2(ey, ex)), this.stick.oy + Math.min(R, Math.hypot(ex, ey)) * Math.sin(Math.atan2(ey, ex)), 18 * k);
    } else if (this.h.touch) {
      // A faint ring shows where the stick waits.
      const x = Math.max(safe.left * k, 0) + 80 * k, y = this.H - Math.max(safe.bottom * k, 8 * k) - 90 * k;
      this.stickG.lineStyle(1.5 * k, BONE, 0.25).strokeCircle(x, y, 46 * k).fillStyle(BONE, 0.14).fillCircle(x, y, 18 * k);
    }
    const n = Math.hypot(mx, my);
    if (n > 1) { mx /= n; my /= n; }
    this.mx = mx; this.my = my;

    // Experience across the whole top, the level and health under it, the monarch's lane beside (or, upright, below).
    const q = (v: number, w: number) => Math.round(Math.max(0, Math.min(1, v)) * w), left = this.left, bw = this.right - left, hx = left + 46 * k, hw = Math.min(212 * k, this.pause.x - 40 * k - hx), L = this.lane;
    const key = `${q(s.xp / s.xpNext, bw)},${q(s.hp / s.maxHp, hw)},${s.boss ? q(s.boss.hp / s.boss.max, L.w) : -1}`;
    if (key !== this.barsKey) {
      this.barsKey = key;
      g.clear();
      g.fillStyle(0x07060a, 0.8).fillRect(left, this.top, bw, 5 * k).fillStyle(GOLD, 1).fillRect(left, this.top, q(s.xp / s.xpNext, bw), 5 * k);
      const cx = left + 20 * k, cy = this.row + 16 * k, r = 20 * k;
      g.fillStyle(GROUND, 0.9).lineStyle(1.5 * k, BONE, 0.85).beginPath().moveTo(cx, cy - r).lineTo(cx + r, cy).lineTo(cx, cy + r).lineTo(cx - r, cy).closePath().fillPath().strokePath();
      g.fillStyle(0x07060a, 0.8).fillRect(hx - k, this.row - k, hw + 2 * k, 18 * k).fillStyle(LIFE, 1).fillRect(hx, this.row, q(s.hp / s.maxHp, hw), 16 * k);
      if (s.boss) {
        g.fillStyle(0x07060a, 0.8).fillRect(L.x - k, L.y - k, L.w + 2 * k, 14 * k).fillStyle(BONE, 1).fillRect(L.x, L.y, q(s.boss.hp / s.boss.max, L.w), 12 * k);
        // Where its phases turn.
        g.fillStyle(0x07060a, 1).fillRect(L.x + L.w * 0.5 - k, L.y - 2 * k, 2 * k, 16 * k).fillRect(L.x + L.w * 0.2 - k, L.y - 2 * k, 2 * k, 16 * k);
      }
    }
    const T = this.texts, put = (t: Phaser.GameObjects.Text, v: string) => { if (t.text !== v) t.setText(v); };
    T.boss.setVisible(!!s.boss); T.pct.setVisible(!!s.boss);
    if (s.boss) { put(T.boss, calm(s.boss.name)); T.boss.setPosition(L.x, L.y - 3 * k); put(T.pct, `${Math.ceil((s.boss.hp / s.boss.max) * 100)}%`); T.pct.setPosition(L.x + L.w, L.y - 3 * k); }
    T.event.setVisible(!s.boss && !!s.event && !(this.midX && this.bannerT > 0)); put(T.event, s.event);
    const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
    put(T.level, String(s.level)); T.level.setScale(Math.min(1, (26 * k) / Math.max(1, T.level.width)));
    T.stage.setVisible(!s.boss); put(T.stage, `Stage ${s.stage}, ${mm}:${String(ss).padStart(2, '0')}`);
    T.kills.setVisible(!s.boss); put(T.kills, `${int(s.kills)} felled, ${num(s.silver, true)} silver`);
    const some = s.folk > 0 && !s.boss;
    this.folkIcon.setVisible(some); T.folk.setVisible(some);
    if (some) {
      this.folkT = Math.max(0, this.folkT - dt);
      put(T.folk, int(s.folk));
      const x = T.kills.x + T.kills.width * (1 - T.kills.originX) + 12 * k, up = 1 + Math.sin((this.folkT / 0.6) * Math.PI) * 0.35;
      this.folkIcon.setPosition(x, T.kills.y + 1 * k).setScale(this.T * up); T.folk.setPosition(x + 15 * this.T * k, T.kills.y).setScale(up);
    }
    // Drawn while there is one, and written at most ten times a second.
    this.streakTold -= dt; this.swellT = Math.max(0, this.swellT - dt);
    const run = s.streak >= STREAK.shown; T.streak.setVisible(run); this.streakG.clear();
    if (run) {
      const at = this.streakAt, y = T.event.visible && s.event ? at.low : at.y, up = calmMotion() ? 1 : 1 + 0.15 * Math.sin((this.swellT / 0.45) * Math.PI);
      if (this.streakTold <= 0) { this.streakTold = 0.1; put(T.streak, `${int(s.streak)} in a row`); }
      T.streak.setPosition(at.x, y).setScale(up);
      const w = 84 * this.T * k, by = y + 22 * this.T * k;
      this.streakG.fillStyle(0x07060a, 0.7).fillRect(at.x - k, by - k, w + 2 * k, 5 * k).fillStyle(GOLD, 1).fillRect(at.x, by, w * Math.max(0, Math.min(1, s.streakLeft)), 3 * k);
    }
    put(T.hp, `${int(Math.ceil(s.hp))} of ${int(s.maxHp)}`);
    if (this.midX) {
      const x = Math.max(hx + hw, T.hp.x + T.hp.width) + 14 * k + Math.max(T.stage.width, T.kills.width, s.event ? T.event.width : 0) / 2;
      if (x > this.midX) this.midX = x;
      if (T.stage.x !== this.midX) for (const t of [T.stage, T.kills, T.event]) t.setX(this.midX);
    }

    const [skillIcon, skillName, formIcon, formName] = FACES[s.heroId], full = s.gauge >= 1 || s.trinity;
    let rk = '';
    for (const b of this.buttons) {
      const cd = s.cd[b.a], ready = b.a === 'form' ? full || s.form > 0 : cd <= 0, tag = b.a === 'switch' && s.tag && cd <= 0;
      const gold = (b.a === 'form' && full && s.form <= 0) || tag, kind = gold ? 'full' : b.a === 'dash' ? 'move' : 'small';
      const look = `${kind}${b.a === 'skill' ? skillIcon : b.a === 'form' ? formIcon : b.a === 'switch' ? s.other : ''}`;
      if (look !== b.look) {
        b.look = look;
        b.g.setTexture(plate(this.h, kind, b.r)).setPosition(b.x, b.y);
        const face = 'hud-face-' + s.other.toLowerCase(), c = gold ? INK : css(BONE);
        if (b.a === 'switch' && !this.h.textures.exists(face)) { const f = heroFace(this.h, s.other.toLowerCase() as HeroId); if (f) this.h.textures.addCanvas(face, f); }
        const pic = b.a === 'skill' ? skillIcon : b.a === 'switch' && this.h.textures.exists(face) ? face : glyph(this.h, b.a === 'dash' ? 'dodge' : b.a === 'form' ? formIcon : 'switch', c, b.r * 1.05);
        const size = b.r * (b.a === 'switch' && pic === face ? 1.4 : b.a === 'skill' ? 1.2 : 1.05);
        b.icon.setTexture(pic).setPosition(b.x, b.y).setDisplaySize(size, size);
      }
      b.icon.setAlpha(ready ? 1 : 0.45); b.g.setAlpha(ready ? 1 : 0.8);
      put(b.label, b.a === 'dash' ? 'Dash' : b.a === 'skill' ? skillName : b.a === 'form' ? (s.trinity ? 'Trinity' : formName) : tag ? 'Tag!' : s.other);
      const fill = b.a === 'form' ? (s.form > 0 ? s.form : Math.min(1, s.gauge)) : 1 - Math.min(1, cd);
      rk += `${Math.round(fill * 90)}${gold}${s.form > 0};`;
    }
    for (const v of s.gauges) rk += Math.round(v * 20) + '.';
    if (rk !== this.ringKey) {
      this.ringKey = rk;
      const G = this.rings.clear();
      for (const b of this.buttons) {
        const cd = s.cd[b.a], form = b.a === 'form', fill = form ? (s.form > 0 ? s.form : Math.min(1, s.gauge)) : 1 - Math.min(1, cd), r = b.r + 1.5 * k;
        // A recharge sweeps round the rim; the transformation's gauge fills it.
        if (fill < 1 || (form && s.form > 0)) G.lineStyle(4 * k, 0x07060a, 0.7).strokeCircle(b.x, b.y, r).lineStyle(3 * k, form && s.form > 0 ? GOLD : form ? SOFT : DIM, 1).beginPath().arc(b.x, b.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill).strokePath();
        // A pip over the form button for each hero's gauge.
        if (form) s.gauges.forEach((v, i) => {
          const px = b.x + (i - (s.gauges.length - 1) / 2) * 11 * k, py = b.y - b.r - 11 * k;
          G.fillStyle(0x07060a, 0.8).fillCircle(px, py, 4.6 * k).fillStyle(PIPS[i], v >= 1 ? 1 : 0.6).fillCircle(px, py, (v >= 1 ? 3.8 : 0.8 + 2 * v) * k);
        });
      }
    }

    this.bannerT -= dt; this.toastT -= dt;
    this.toastText.setY(this.under && this.bannerT > 0 ? this.H * 0.235 : this.toastY);
    const ba = Math.max(0, Math.min(1, this.bannerT * 2, (2.4 - this.bannerT) * 4));
    // A card covers the middle of the screen; the banner waits behind it.
    this.banner.setAlpha(this.h.overlay ? 0 : ba); this.bannerSub.setAlpha(this.h.overlay ? 0 : ba);
    this.toastText.setAlpha(Math.max(0, Math.min(1, this.toastT * 2)));
  }

  destroy() {
    this.h.input.off('pointerdown', this.down, this);
    this.h.input.off('pointermove', this.move, this);
    this.h.input.off('pointerup', this.up, this);
    this.h.input.off('pointerupoutside', this.up, this);
  }
}
