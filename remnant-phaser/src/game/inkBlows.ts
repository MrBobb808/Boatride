// Ordinary blows in the ultimates' ink and light (POLISH_PLAN §24; art/tools/ultimates/blows.py): the arc of a cut, the
// star where it lands, the line a killing one leaves. Each is two pictures, a dark brush shape and the light over it in
// the hero's or the weapon's colour, so a blow reads on a bright sky as well as in a dark hall.
import Phaser from 'phaser';
import { settings } from '../classic/shim/settings';
import { calmMotion } from './ultimateFilm';
import { ELEMENTS, type Element } from '../../../remnant/src/game/power';

export const INK_ROWS = { cut: 0, back: 1, heavy: 2, rise: 3, spin: 4, thrust: 5, hit: 6, burst: 7, fell: 8 } as const;
export type InkRow = keyof typeof INK_ROWS;
/** 192 px cells; a row is six frames of ink, then the six of light that lie over them. */
export const INK_SHEET = 'ink-blows', INK_CELL = 192, FRAMES = 6;
/** Where each frame ends, of the whole: a smear, two held drawings, then the stroke breaking up. */
const BEATS = [0.08, 0.34, 0.52, 0.68, 0.84];
export function inkFrame(u: number) { let f = 0; while (f < 5 && u >= BEATS[f]) f++; return f; }

/** The light, with its ink beneath: shown, hidden and destroyed as one. */
export class InkImage extends Phaser.GameObjects.Image {
  declare ink: Phaser.GameObjects.Image;
  /** `place` puts each picture on a scene's own layer (the Horde has two cameras); without it they stand on the scene. */
  constructor(sc: Phaser.Scene, depth: number, place?: (o: Phaser.GameObjects.Image) => unknown) {
    super(sc, 0, 0, INK_SHEET, FRAMES);
    this.ink = sc.add.image(0, 0, INK_SHEET, 0).setDepth(depth).setVisible(false);
    sc.add.existing(this);
    if (place) { place(this.ink); place(this); }
    this.setDepth(depth + 0.01).setVisible(false);
  }
  override setVisible(v: boolean) { super.setVisible(v); this.ink?.setVisible(v); return this; }
  override destroy(fromScene?: boolean) { this.ink?.destroy(fromScene); super.destroy(fromScene); }
  /** `flip` mirrors it left to right, its angle with it. */
  draw(row: InkRow, frame: number, x: number, y: number, size: number, angle: number, flip: boolean, tint: number, alpha = 1) {
    const at = INK_ROWS[row] * FRAMES * 2 + frame, s = size / INK_CELL, a = flip ? -angle : angle;
    this.ink.setFrame(at).setPosition(x, y).setScale(s).setAngle(a).setFlipX(flip).setAlpha(alpha * 0.92);
    this.setFrame(at + FRAMES).setPosition(x, y).setScale(s).setAngle(a).setFlipX(flip).setTint(tint).setAlpha(alpha).setVisible(true);
    return this;
  }
}

/** A blow's colour: its element's, lightened so the light stays light; without one, the hero's own. */
const EL = Object.fromEntries((Object.keys(ELEMENTS) as Element[]).map((id) => {
  const c = Phaser.Display.Color.HexStringToColor(ELEMENTS[id].c), up = (v: number) => Math.round(v + (255 - v) * 0.34);
  return [id, (up(c.red) << 16) | (up(c.green) << 8) | up(c.blue)];
})) as Record<Element, number>;
const OWN: Record<string, number> = { elior: 0xffe2a8, tirzah: 0xc8fff0, uri: EL.fire, barak: 0xa8e4ff };
export const blowTint = (el: Element | null | undefined, hero: string) => (hero === 'barak' ? OWN.barak : el ? EL[el] : OWN[hero] ?? OWN.elior);

/** How a sword's or a spear's move is drawn: its stroke, the size of it, and how often it repeats in its window. */
export interface Stroke { row: InkRow; size: number; angle: number; dy: number; beats: number }
const st = (row: InkRow, size: number, angle = 0, dy = -22, beats = 1): Stroke => ({ row, size, angle, dy, beats });
const STROKES: Record<string, Stroke> = {
  b1: st('cut', 88, 0, -25), b2: st('back', 88, 0, -26), b3: st('heavy', 94, -8, -33), b4: st('rise', 98, 0, -40),
  air1: st('cut', 94, -10), air2: st('back', 94, 10), air3: st('heavy', 100, 24, -26),
  g1: st('cut', 112, 0, -26), g2: st('back', 112, 0, -26), g3: st('heavy', 112, -8, -38),
  launch: st('rise', 100, 0, -42), comet: st('rise', 110, 0, -46), rend: st('cut', 104, 58, -18, 2),
  heavy: st('heavy', 104, -8, -36), cross: st('heavy', 122, -14, -40, 2), storm: st('spin', 106, 0, -24, 2), pstrike: st('cut', 100, -18),
  dash: st('thrust', 60), counter: st('thrust', 72), flurry: st('thrust', 58, 0, -26, 5), flurryEnd: st('thrust', 72), s1: st('thrust', 62), s2: st('thrust', 62), s3: st('thrust', 82),
};
const PLAIN = st('cut', 94), HEAVY = st('heavy', 94, -8, -33);
export const strokeOf = (id: string, heavy: boolean) => STROKES[id] ?? (heavy ? HEAVY : PLAIN);

interface Mark { img: InkImage; row: InkRow; t: number; d: number; x: number; y: number; size: number; angle: number; flip: boolean; tint: number }

/** The marks blows leave on the world, from a fixed pool. */
export class InkBlows {
  readonly marks: Mark[];
  /** How many of each have been drawn (for the checks). */
  readonly drawn: Record<InkRow, number> = { cut: 0, back: 0, heavy: 0, rise: 0, spin: 0, thrust: 0, hit: 0, burst: 0, fell: 0 };
  constructor(sc: Phaser.Scene, depth: number, n: number, place?: (o: Phaser.GameObjects.Image) => unknown) {
    this.marks = Array.from({ length: n }, () => ({ img: new InkImage(sc, depth, place), row: 'hit' as InkRow, t: -1, d: 1, x: 0, y: 0, size: 1, angle: 0, flip: false, tint: 0xffffff }));
  }
  put(row: InkRow, x: number, y: number, size: number, angle: number, flip: boolean, tint: number, d: number) {
    // The pool full, the mark nearest its end gives way.
    let m = this.marks[0];
    for (const o of this.marks) { if (o.t < 0) { m = o; break; } if (o.t / o.d > m.t / m.d) m = o; }
    m.row = row; m.x = x; m.y = y; m.size = size; m.angle = angle; m.flip = flip; m.tint = tint; m.d = d; m.t = 0; this.drawn[row]++;
    this.show(m);
  }
  private show(m: Mark) { m.img.draw(m.row, inkFrame(m.t / m.d), m.x, m.y, m.size, m.angle, m.flip, m.tint, settings.reduceFlashes ? 0.55 : 1); }
  update(dt: number) {
    for (const m of this.marks) {
      if (m.t < 0) continue;
      if ((m.t += dt) >= m.d) { m.t = -1; m.img.setVisible(false); } else this.show(m);
    }
  }
  clear() { for (const m of this.marks) { m.t = -1; m.img.setVisible(false); } }
  destroy() { for (const m of this.marks) m.img.destroy(); }
}

/** A finisher's cut-in: the hero's eyes on a slant, struck across one side of the screen for half a second (Hud). */
export const CUTINS = 'ink-cutins', CUT_ROW: Record<string, number> = { elior: 0, tirzah: 1, uri: 2, barak: 3 };
const CUT_T = 0.62;
export class CutIn {
  private img: Phaser.GameObjects.Image; private t = -1; private from = 1; private next = 0; private view = 0;
  shown = 0;
  constructor(private sc: Phaser.Scene, depth: number, place?: (o: Phaser.GameObjects.Image) => unknown) { this.img = sc.add.image(0, 0, CUTINS, 0).setDepth(depth).setVisible(false); place?.(this.img); }
  get active() { return this.t >= 0; }
  /** At most one in six seconds, so a run of executions does not hide the fight. It comes from behind the hero, who looks
   * toward `face`; on touch always from the stick's side, clear of the buttons. `view` is how much of the screen's height shows the world. */
  show(hero: string, face: number, touch = false, view = this.sc.scale.height) {
    if (this.sc.time.now < this.next) return false;
    this.next = this.sc.time.now + 6000; this.t = 0; this.from = touch ? (settings.leftHanded ? 1 : -1) : -face; this.shown++; this.view = view;
    // The portraits look to the right, so one on the right side is turned to look in.
    this.img.setFrame(CUT_ROW[hero] ?? 0).setFlipX(this.from > 0); this.update(0); return true;
  }
  update(dt: number) {
    if (this.t < 0) return;
    this.t += Math.min(dt, 0.05);
    if (this.t >= CUT_T) { this.t = -1; this.img.setVisible(false); return; }
    const W = this.sc.scale.width, H = this.sc.scale.height, up = H > W, w = up ? Math.min(W * 0.72, this.view * 0.6) : Math.min(W * 0.36, H * 0.95), s = w / 512;
    // In fast, a slow drift while it is read, out fast; under reduced motion it stands where it is and fades.
    const u = this.t / CUT_T, inn = Math.min(1, u / 0.16), out = Math.max(0, (u - 0.8) / 0.2), calm = calmMotion();
    const slide = calm ? 0 : (1 - inn) * (1 - inn) * -W * 0.4 + (u - 0.5) * W * 0.02 + out * out * W * 0.04;
    const x = this.from < 0 ? W * (up ? 0.4 : 0.24) + slide : W * (up ? 0.6 : 0.76) - slide;
    // Upright, the camera brings the foe to the middle of the view and a finisher may throw him to the top of it: the panel
    // lies over the ground at its foot, just above the buttons.
    this.img.setPosition(x, up ? this.view - 84 * s : H * 0.44).setScale(s, calm ? s : s * (1 - out * 0.85)).setAlpha(calm ? Math.min(inn, 1 - out) : 1).setVisible(true);
  }
  clear() { this.t = -1; this.img.setVisible(false); }
}
