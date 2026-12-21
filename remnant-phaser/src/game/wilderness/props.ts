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

/** The accursed chest: black wood under crossed chains with a skull for a clasp, a row of iron thorns along its lid, and
 * a cold red light. Its shape alone tells it from a Den's. */
export function hoardProp(w: World, x: number, feet: number, open: boolean) {
  const paint = (lid: boolean) => (c: Ctx) => {
    poly(c, [3, 30, 3, 18, 31, 18, 31, 30], '#241a22', INK, 1);
    c.fillStyle = '#6e6470'; c.fillRect(3, 28, 28, 1.6); c.fillRect(3, 18, 1.6, 12); c.fillRect(29.4, 18, 1.6, 12);
    if (lid) {
      poly(c, [3, 18, 5, 10, 29, 10, 31, 18], '#33242e', INK, 1);
      for (let i = 0; i < 5; i++) poly(c, [6 + i * 5, 10, 8 + i * 5, 3, 10 + i * 5, 10], '#8a7a86', INK, 0.8);
      c.strokeStyle = '#a89aa6'; c.lineWidth = 1.6; c.setLineDash([2.4, 1.2]);
      c.beginPath(); c.moveTo(5, 12); c.lineTo(29, 29); c.moveTo(29, 12); c.lineTo(5, 29); c.stroke(); c.setLineDash([]);
      poly(c, [13, 17, 14, 14.5, 20, 14.5, 21, 17, 20, 22, 14, 22], '#efe2d8', INK, 1);
      c.fillStyle = INK; c.fillRect(14.6, 17, 1.9, 2); c.fillRect(17.5, 17, 1.9, 2); c.fillRect(16.4, 20, 1.2, 2);
    } else { poly(c, [3, 17, 0, 6, 4, 3, 30, 3, 31, 17], '#1a1218', INK, 1); c.fillStyle = '#ff5a5a'; c.fillRect(6, 15, 22, 2.4); }
  };
  const shut = texture(w, 'wild-hoard', 34, 32, paint(true)), ajar = texture(w, 'wild-hoard-open', 34, 32, paint(false));
  const g = w.add.image(x, feet - 14, 'glow').setTint(0xff4a4a).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2).setAlpha(open ? 0.12 : 0.4).setDepth(1.4);
  const i = w.add.image(x, feet, open ? ajar : shut).setOrigin(0.5, 30 / 32).setDepth(1.5);
  w.keep(g); w.keep(i);
  return { open: () => { i.setTexture(ajar); g.setAlpha(0.12); } };
}

/** The well itself: a ring of stones with a beam and a rope over it, and light on the water. */
export function wellProp(w: World, x: number, feet: number) {
  const key = texture(w, 'wild-well', 48, 52, (c) => {
    c.fillStyle = '#4a3626'; c.fillRect(7, 8, 3, 32); c.fillRect(38, 8, 3, 32); c.fillRect(4, 6, 40, 3.5);
    c.fillStyle = '#7a5c40'; c.fillRect(7, 8, 1, 32); c.fillRect(38, 8, 1, 32); c.fillRect(4, 6, 40, 1);
    c.fillStyle = '#c9b48a'; c.fillRect(23.4, 9, 1.2, 14); poly(c, [19, 22, 29, 22, 27.5, 29, 20.5, 29], '#6a4a2a', INK, 0.8);
    ellipse(c, 24, 35, 19, 4, 0, '#6e6670'); ellipse(c, 24, 35, 15, 2.6, 0, '#12283a'); ellipse(c, 21, 34.6, 6, 0.9, 0, '#8fc8f0');
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) { c.fillStyle = (row + i) % 2 ? '#5c5560' : '#6a626e'; c.fillRect(5 + i * 7.8 - (row % 2 ? 1.5 : 0), 37.5 + row * 5, 7, 4.3); }
  });
  w.keep(w.add.image(x, feet, key).setOrigin(0.5, 1).setDepth(1.5));
}

/** The side door's sign, over its gate and to the left of it: an hourglass and a line that says until when it stands
 * open and what the run's clock says now. */
export function sideSign(w: World, x: number, feet: number) {
  const key = texture(w, 'wild-glass', 48, 48, (c) => {
    c.scale(2, 2);
    c.fillStyle = INK; c.strokeStyle = '#f6dea0'; c.lineWidth = 1.5; c.beginPath(); c.arc(12, 12, 11, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = BONE; c.fillRect(6, 4.5, 12, 1.8); c.fillRect(6, 17.7, 12, 1.8);
    poly(c, [7.5, 6.5, 16.5, 6.5, 12.6, 12, 16.5, 17.5, 7.5, 17.5, 11.4, 12], BONE); poly(c, [9.5, 9, 14.5, 9, 12, 12], '#c98a3a'); poly(c, [9, 17.5, 15, 17.5, 12, 14], '#c98a3a');
  });
  w.keep(w.add.image(x, feet - 62, key).setScale(0.5).setDepth(1.6));
  const t = label(w, x - 122, feet - 84, '');
  w.keep(t);
  return t;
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

/** What a hollow behind a cracked wall holds: a heap of manna, a jar of Balm or a Strand, taken by whoever reaches it. */
export class Hidden extends Entity {
  constructor(x: number, y: number, private kind: 'manna' | 'vial' | 'strand', private color: string, private take: () => void) { super(x, y, 14, 14); this.grav = 0; this.collide = false; this.layer = 9; }
  update() {
    const p = G.world.player;
    if (Math.abs(p.x - this.x) < 20 && Math.abs(p.y - this.y) < 30) { this.remove = true; this.take(); }
  }
  draw(ctx: Ctx) {
    const x = this.x, y = this.y - 6 + Math.sin(G.time * 3) * 1.2;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 20, this.color, 0.6);
    ctx.globalCompositeOperation = 'source-over';
    if (this.kind === 'manna') for (let i = 0; i < 6; i++) { const a = x - 6 + (i % 3) * 6 + (i > 2 ? 3 : 0) - (i > 2 ? 1 : 0), b = y + (i > 2 ? -2 : 2); ellipse(ctx, a, b, 4, 2.8, 0, '#6a5a3a'); ellipse(ctx, a, b, 3.4, 2.2, 0, '#f4ecc8'); }
    else if (this.kind === 'vial') { poly(ctx, [x - 2, y - 8, x + 2, y - 8, x + 2, y - 4, x + 5, y + 1, x + 4, y + 6, x - 4, y + 6, x - 5, y + 1, x - 2, y - 4], '#8fd0a8', INK, 1); ctx.fillStyle = '#e8fff0'; ctx.fillRect(x - 3, y - 1, 1.4, 4); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x - 2.4, y - 10, 4.8, 2.4); }
    else { ctx.strokeStyle = INK; ctx.lineWidth = 4; for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(x - 6, y + 6); ctx.quadraticCurveTo(x + 7, y + 2, x, y - 2); ctx.quadraticCurveTo(x - 6, y - 5, x + 6, y - 8); ctx.stroke(); ctx.strokeStyle = this.color; ctx.lineWidth = 2; } }
  }
}

/** A tile's column and row as the middle of its floor, in pixels. */
export const px = (t: number) => t * TILE + TILE / 2;
