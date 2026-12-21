/**
 * What stands in the Wilderness's rooms besides its foes (POLISH_PLAN §22 phase 5): a fork's two doors with the sign
 * over each of what is behind it, a Den's chest, a Cursed Altar, and a Passage's lines, vents of fire and wafers of
 * manna. All drawn here in code, once each, into textures at one pixel per world unit. Every kind has its own shape
 * (a horned mask, a burning altar, a running stride), never only a colour.
 */
import Phaser from 'phaser';
import { TILE } from '../../shared';
import { Entity } from '../../../../remnant/src/game/entity';
import { FirePillar } from '../../../../remnant/src/game/babylon';
import { ellipse, glow, poly, type Ctx } from '../../../../remnant/src/render/draw';
import { G } from '../../classic/shim/ctx';
import { settings } from '../../classic/shim/settings';
import type { World } from '../../scenes/World';
import type { RoadKind, Stop } from './gen';

export const ROAD_NAME: Record<RoadKind, string> = { den: 'Elite Den', altar: 'Cursed Altar', passage: 'Passage' };
export const ROAD_LINE: Record<RoadKind, string> = { den: 'a strong foe, a chest', altar: 'a curse for double manna', passage: 'no foes: cross it quickly' };
const INK = '#0c0810', BONE = '#efe2bc';
export const ROAD_COLOR: Record<RoadKind, string> = { den: '#e0705a', altar: '#b98ae8', passage: '#8fd0a8' };

const STOP_COLOR: Record<Stop, string> = { ...ROAD_COLOR, fight: '#c9bfae', guardian: '#e8c27a', rest: '#8fc8f0', boss: '#f6dea0' };

/** A room's sign, 24 by 24: over a door, and on the run card. */
export function stopSign(c: Ctx, kind: Stop) {
  const col = STOP_COLOR[kind];
  c.fillStyle = INK; c.strokeStyle = col; c.lineWidth = 1.5;
  c.beginPath(); c.arc(12, 12, 11, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = BONE;
  if (kind === 'den') {
    // A horned mask.
    poly(c, [5, 4, 9, 9, 7, 11], BONE); poly(c, [19, 4, 15, 9, 17, 11], BONE);
    poly(c, [7, 9, 17, 9, 16, 15, 12, 20, 8, 15], BONE);
    poly(c, [8.5, 11.5, 11, 13.5, 8.8, 14], INK); poly(c, [15.5, 11.5, 13, 13.5, 15.2, 14], INK);
  } else if (kind === 'altar') {
    // A table of stone with a flame standing on it.
    c.fillRect(6, 14, 12, 2); c.fillRect(8, 16, 8, 3); c.fillRect(6, 19, 12, 1.5);
    poly(c, [12, 3.5, 15.5, 9, 14.5, 13, 9.5, 13, 8.5, 9], col); poly(c, [12, 7.5, 13.6, 10.5, 12, 13, 10.4, 10.5], BONE);
  } else if (kind === 'passage') {
    // Three strokes of a stride, each further on, over broken ground.
    c.strokeStyle = BONE; c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const x of [6, 10.5, 15]) { c.beginPath(); c.moveTo(x, 6.5); c.lineTo(x + 3.5, 10.5); c.lineTo(x, 14.5); c.stroke(); }
    c.fillRect(5, 17.5, 4, 1.8); c.fillRect(12, 17.5, 3, 1.8); c.fillRect(17, 17.5, 2, 1.8);
  } else if (kind === 'fight') {
    // Two blades crossed.
    c.strokeStyle = BONE; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(6.5, 6.5); c.lineTo(17, 17); c.moveTo(17.5, 6.5); c.lineTo(7, 17); c.stroke();
    c.strokeStyle = col; c.beginPath(); c.moveTo(14, 17.5); c.lineTo(17.5, 14); c.moveTo(10, 17.5); c.lineTo(6.5, 14); c.stroke();
  } else if (kind === 'guardian') {
    // A great head over two shoulders.
    poly(c, [8, 5, 16, 5, 16.5, 11, 12, 13, 7.5, 11], BONE); poly(c, [3.5, 19, 6, 13, 18, 13, 20.5, 19], col);
    c.fillStyle = INK; c.fillRect(9, 8, 2, 1.8); c.fillRect(13, 8, 2, 1.8);
  } else if (kind === 'rest') {
    // A drop over the well's rim.
    poly(c, [12, 4, 15.5, 10, 14.5, 13, 9.5, 13, 8.5, 10], col); c.fillRect(6, 15, 12, 2); c.fillRect(7, 17, 10, 2.5);
  } else {
    // A gate with the morning in it.
    c.fillRect(5, 6, 3, 13); c.fillRect(16, 6, 3, 13); c.fillRect(5, 4.5, 14, 2.5); poly(c, [8, 19, 8, 14, 12, 10, 16, 14, 16, 19], col);
  }
}

function texture(w: World, key: string, cw: number, ch: number, paint: (c: Ctx) => void) {
  if (!w.textures.exists(key)) {
    const t = w.textures.createCanvas(key, cw, ch)!;
    paint(t.getContext());
    t.refresh();
  }
  return key;
}

/** World text that follows Settings → Text size, as the menus do (`--fs-k`). */
const TEXT_K = { normal: 1, large: 1.125, xl: 1.3, xxl: 1.5 } as const;
function label(w: World, x: number, y: number, text: string) {
  return w.add.text(x, y, text, { fontFamily: 'Georgia, serif', fontSize: `${9.5 * (TEXT_K[settings.textSize] ?? 1)}px`, color: '#f6dea0', stroke: '#07050a', strokeThickness: 3, wordWrap: { width: 116 } }).setOrigin(0).setResolution(4).setDepth(20);
}

/** One of a fork's doors: a stone arch at the room's edge standing on `feet`, its sign over it, its label on the wall beside (above a phone's
 * buttons, and never over the hero). */
export function doorProp(w: World, x: number, feet: number, kind: RoadKind) {
  const arch = texture(w, 'wild-door', 40, 54, (c) => {
    c.fillStyle = '#2c2630'; c.beginPath(); c.moveTo(0, 54); c.lineTo(0, 18); c.quadraticCurveTo(20, -12, 40, 18); c.lineTo(40, 54); c.fill();
    c.fillStyle = '#0a070e'; c.beginPath(); c.moveTo(6, 54); c.lineTo(6, 21); c.quadraticCurveTo(20, 0, 34, 21); c.lineTo(34, 54); c.fill();
    c.fillStyle = '#4a4250'; for (let i = 0; i < 4; i++) { c.fillRect(0, 22 + i * 8, 5, 1); c.fillRect(35, 22 + i * 8, 5, 1); }
    c.fillStyle = '#8a7a5a'; c.fillRect(1, 52, 38, 2); poly(c, [16, 4, 24, 4, 22, 11, 18, 11], '#8a7a5a');
  });
  const sign = texture(w, `wild-sign-${kind}`, 48, 48, (c) => { c.scale(2, 2); stopSign(c, kind); });
  const light = w.add.image(x, feet - 20, 'glow').setTint(Phaser.Display.Color.HexStringToColor(ROAD_COLOR[kind]).color).setBlendMode(Phaser.BlendModes.ADD).setScale(1.5).setAlpha(0.4).setDepth(1.4);
  const a = w.add.image(x, feet, arch).setOrigin(0.5, 1).setDepth(1.5);
  const s = w.add.image(x, feet - 64, sign).setScale(0.5).setDepth(1.6);
  const t = label(w, x + 26, feet - 84, `${ROAD_NAME[kind]}\n${ROAD_LINE[kind]}`).setVisible(false);
  for (const o of [light, a, s, t]) w.keep(o);
  return t;
}

/** The Den's chest: shut until its guards fall, then opened by hand. */
export function chestProp(w: World, x: number, feet: number, open: boolean) {
  const paint = (lid: boolean) => (c: Ctx) => {
    poly(c, [2, 22, 2, 12, 26, 12, 26, 22], '#5a3a1e', INK, 1);
    c.fillStyle = '#c9a04a'; c.fillRect(2, 16, 24, 1.6); c.fillRect(12.6, 14, 2.8, 5);
    if (lid) poly(c, [2, 12, 4, 6, 24, 6, 26, 12], '#6a4424', INK, 1);
    else { poly(c, [2, 11, 0, 3, 3, 1, 25, 1, 26, 11], '#3a2412', INK, 1); c.fillStyle = '#ffe6a8'; c.fillRect(5, 9, 18, 2); }
  };
  const shut = texture(w, 'wild-chest', 28, 24, paint(true)), ajar = texture(w, 'wild-chest-open', 28, 24, paint(false));
  const i = w.add.image(x, feet, open ? ajar : shut).setOrigin(0.5, 22 / 24).setDepth(1.5);
  w.keep(i);
  return { open: () => i.setTexture(ajar) };
}

/** The Cursed Altar: a table of dark stone under a violet flame that goes out once the bargain is made. */
export function altarProp(w: World, x: number, feet: number, spent: boolean) {
  const key = texture(w, 'wild-altar', 40, 30, (c) => {
    poly(c, [2, 8, 38, 8, 35, 13, 5, 13], '#4a4054', INK, 1);
    poly(c, [8, 13, 32, 13, 30, 26, 10, 26], '#332c3c', INK, 1);
    poly(c, [4, 26, 36, 26, 38, 30, 2, 30], '#4a4054', INK, 1);
    c.fillStyle = '#b98ae8'; c.fillRect(19, 15, 2, 9); c.fillRect(16, 18, 8, 2);
  });
  const flame = texture(w, 'wild-altar-flame', 16, 24, (c) => { poly(c, [8, 0, 14, 11, 12, 22, 4, 22, 2, 11], '#8a5ac8'); poly(c, [8, 8, 11, 15, 8, 22, 5, 15], '#efe2ff'); });
  w.keep(w.add.image(x, feet, key).setOrigin(0.5, 1).setDepth(1.5));
  if (spent) return { spend: () => {} };
  const f = w.add.image(x, feet - 22, flame).setOrigin(0.5, 1).setDepth(1.6);
  const g = w.add.image(x, feet - 32, 'glow').setTint(0xb98ae8).setBlendMode(Phaser.BlendModes.ADD).setScale(1.3).setAlpha(0.5).setDepth(1.4);
  w.tweens.add({ targets: f, scaleY: 0.8, scaleX: 1.08, yoyo: true, repeat: -1, duration: 220, ease: 'Sine.inOut' });
  w.keep(f); w.keep(g);
  return { spend: () => { f.setVisible(false); g.setVisible(false); } };
}

/** The guardian's bar over the way out: a lattice of thorn and iron, gone when it falls. */
export function barProp(w: World, x: number, feet: number) {
  const key = texture(w, 'wild-bar', 24, 96, (c) => {
    c.fillStyle = '#2a2420'; for (const bx of [2, 10, 18]) c.fillRect(bx, 0, 4, 96);
    c.fillStyle = '#6e6458'; for (const bx of [2, 10, 18]) c.fillRect(bx, 0, 1, 96);
    for (let y = 6; y < 96; y += 14) { poly(c, [0, y, 24, y + 6, 24, y + 9, 0, y + 3], '#4a2a24', INK, 0.8); poly(c, [7, y + 1, 9, y - 4, 11, y + 2], '#8a4a3a'); poly(c, [15, y + 7, 17, y + 12, 19, y + 8], '#8a4a3a'); }
  });
  const i = w.add.image(x, feet, key).setOrigin(0.5, 1).setDepth(1.6);
  w.keep(i);
  return { lift: () => { i.setVisible(false); } };
}

/** A Passage's line: two posts and a cord of cloths between them, green to begin and gold to end. */
export function lineProp(w: World, x: number, feet: number, end: boolean) {
  const key = texture(w, end ? 'wild-line-end' : 'wild-line', 34, 52, (c) => {
    c.fillStyle = '#4a3a2a'; c.fillRect(1, 4, 3, 48); c.fillRect(30, 4, 3, 48);
    c.fillStyle = '#7a6246'; c.fillRect(1, 4, 1, 48); c.fillRect(30, 4, 1, 48); c.fillRect(0, 6, 34, 1.5);
    for (let i = 0; i < 4; i++) {
      const cx = 7 + i * 7;
      if (end) { c.fillStyle = i % 2 ? '#f6dea0' : '#5a4420'; c.fillRect(cx - 3, 8, 6, 9); } else poly(c, [cx - 3, 8, cx + 3, 8, cx, 16], '#8fd0a8');
    }
  });
  w.keep(w.add.image(x, feet, key).setOrigin(0.5, 1).setDepth(1.5));
}

/** A vent of fire in the floor: the fire-priest's own pillar (it warns with a closing ring, then burns), on a clock. */
export class Vent extends Entity {
  /** The whole turn, in seconds: a warning, a short fire, and as long again to pass. */
  static readonly TURN = 2.6;
  private t: number;
  private fire: FirePillar;
  constructor(x: number, y: number, phase: number, dmg: number) {
    super(x, y, 1, 1);
    this.grav = 0; this.collide = false; this.layer = 3;
    this.t = phase * Vent.TURN;
    this.fire = new FirePillar(x, y, dmg, null, 0.8);
    this.fire.remove = true;
  }
  update(dt: number) {
    this.t += dt;
    if (this.t < Vent.TURN) return;
    this.t -= Vent.TURN;
    // The same pillar rises each time, and only while the hero is near enough to see it.
    if (Math.abs(G.world.player.x - this.x) > 420 || !this.fire.remove) return;
    const f = this.fire;
    f.t = 0; f.tickT = 0; f.erupted = false; f.remove = false; f.hitSet.clear();
    G.world.add(f);
  }
  draw(ctx: Ctx) {
    ellipse(ctx, this.x, this.y - 0.5, 15, 2.6, 0, '#6a3a20');
    ellipse(ctx, this.x, this.y - 0.5, 13, 1.8, 0, '#140a08');
    ctx.fillStyle = '#ff8a3a';
    for (let i = -1; i <= 1; i++) ctx.fillRect(this.x + i * 7 - 1, this.y - 2 - (Math.sin(G.time * 6 + i * 2) + 1), 2, 2);
  }
}

/** A wafer of manna lying on the way: taken by whoever passes over it. */
export class Wafer extends Entity {
  constructor(x: number, y: number, private n: number) { super(x, y, 8, 8); this.grav = 0; this.collide = false; this.layer = 9; }
  update() {
    const p = G.world.player;
    if (Math.abs(p.x - this.x) < 16 && Math.abs(p.y - 20 - this.y) < 30) { this.remove = true; G.world.collect({ manna: this.n }); }
  }
  draw(ctx: Ctx) {
    const y = this.y + Math.sin(G.time * 3 + this.x) * 1.5;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, this.x, y, 11, '#f4ecc8', 0.7);
    ctx.globalCompositeOperation = 'source-over';
    ellipse(ctx, this.x, y, 4, 2.8, 0, '#6a5a3a');
    ellipse(ctx, this.x, y, 3.4, 2.2, 0, '#f4ecc8');
  }
}

/** A tile's column and row as the middle of its floor, in pixels. */
export const px = (t: number) => t * TILE + TILE / 2;
