/**
 * What stands in the Wilderness's rooms besides its foes (POLISH_PLAN §22 phase 5): a fork's two doors with the sign
 * over each of what is behind it, a Den's chest, a Cursed Altar, the accursed chest, a well and its keeper, the door
 * that shuts with its lamps, a Passage's lines, vents of fire and wafers of manna. The art is art.ts's, painted once
 * each into textures at one pixel per world unit; what is lit adds its light to the room's own list (render/lighting.ts).
 */
import Phaser from 'phaser';
import { TILE } from '../../shared';
import { Entity } from '../../../../remnant/src/game/entity';
import { FirePillar } from '../../../../remnant/src/game/babylon';
import { dropArt } from '../../../../remnant/src/game/props';
import { ellipse, glow, poly, type Ctx } from '../../../../remnant/src/render/draw';
import { lighting } from '../../classic/shim/lighting';
import { G } from '../../classic/shim/ctx';
import { READ } from '../hud/kit';
import { settings } from '../../classic/shim/settings';
import type { World } from '../../scenes/World';
import * as art from './art';
import { patternEmblem } from './icons';
import type { RoadKind } from './gen';

export const ROAD_NAME: Record<RoadKind, string> = { den: 'Elite Den', altar: 'Cursed Altar', passage: 'Passage' };
/** Short: at the largest text each must stay one line, clear of the HUD's column on the smallest phone. */
export const ROAD_LINE: Record<RoadKind, string> = { den: 'a guarded chest', altar: 'double manna', passage: 'no foes: run' };
const INK = art.INK;

// A Strand or a Pattern lying on the ground wears the same icon the cards name it by.
dropArt.draw = (ctx, loot, x, y) => {
  const c = loot.strand ? art.emblemArt(loot.strand) : loot.pattern ? art.scrollArt(patternEmblem(loot.pattern)) : null;
  if (!c) return false;
  ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y + 3 - c.height));
  lighting.add(x, y - 6, 40, '#ffe6b0', 0.8, 0.2);
  return true;
};

/** A texture of the run's own, painted the first time it is asked for and kept. */
function texture(w: World, key: string, make: () => HTMLCanvasElement) {
  if (!w.textures.exists(key)) w.textures.addCanvas(key, make());
  return key;
}
/** Frames side by side in one texture (`0`, `1`...), and the animation that turns them; the key of both. */
function strip(w: World, key: string, n: number, fps: number, make: (i: number) => HTMLCanvasElement) {
  if (!w.textures.exists(key)) {
    const first = make(0), sheet = document.createElement('canvas');
    sheet.width = first.width * n; sheet.height = first.height;
    const c = sheet.getContext('2d')!;
    for (let i = 0; i < n; i++) c.drawImage(i ? make(i) : first, i * first.width, 0);
    const t = w.textures.addCanvas(key, sheet)!;
    for (let i = 0; i < n; i++) t.add(i, 0, i * first.width, 0, first.width, first.height);
  }
  if (!w.anims.exists(key)) w.anims.create({ key, frames: Array.from({ length: n }, (_, frame) => ({ key, frame })), frameRate: fps, repeat: -1 });
  return key;
}

/** A light of the room's that a prop gives: the dark falls back from it, and it lights what passes. */
class PropLight extends Entity {
  constructor(x: number, y: number, public r: number, private c: string, public a: number, private flicker = 0) { super(x, y, 1, 1); this.grav = 0; this.collide = false; this.layer = 0; }
  update() {}
  draw() {}
  lights() { if (this.a > 0) lighting.add(this.x, this.y, this.r, this.c, this.a * (1 - this.flicker * (0.5 + 0.5 * Math.sin(G.time * 9 + this.x))), 0.3); }
}
function light(w: World, x: number, y: number, r: number, c: string, a: number, flicker = 0) { const l = new PropLight(x, y, r, c, a, flicker); w.classic.add(l); return l; }

/** World text that follows Settings → Text size, as the menus do (`--fs-k`). */
const TEXT_K = { normal: 1, large: 1.125, xl: 1.3, xxl: 1.5 } as const;
function label(w: World, x: number, y: number, text: string, wide = 116) {
  return w.add.text(x, y, text, { fontFamily: READ, fontSize: `${9.5 * (TEXT_K[settings.textSize] ?? 1)}px`, color: '#F2ECDF', stroke: '#07060A', strokeThickness: 3, wordWrap: { width: wide } }).setOrigin(0).setResolution(4).setDepth(20);
}
/** Words set in a room (their right edge at `t.x`, their top at `top`) that the HUD's column or its pause button would lie
 * over stand just under those instead: an upright phone, or a small one, has a door's sign at the top of the screen. */
function clearHud(w: World, t: Phaser.GameObjects.Text, top: number) {
  const cam = w.cameras.main, v = cam.worldView, z = cam.zoom, right = (t.x - v.x) * z, left = right - t.width * z, y = (top - v.y) * z;
  let foot = 0;
  for (const b of w.hudTop) if (left < b[0] + b[2] && right > b[0] && y < b[1] + b[3] + 4 * z) foot = Math.max(foot, b[1] + b[3]);
  t.setY(foot ? v.y + foot / z + 4 : top);
}
const still = (w: World, x: number, y: number, key: string, depth = 1.5) => { const i = w.add.image(x, y, key).setOrigin(0.5, 1).setDepth(depth); w.keep(i); return i; };

/** One of a fork's doors: a stone arch at the room's edge standing on `feet`, its sign over it, its label before it at the height of the
 * sign: over the head of whoever comes up, and never on the wall behind, where a phone's buttons are. */
export function doorProp(w: World, x: number, feet: number, kind: RoadKind) {
  const stone = art.stoneOf(w.room.biome as Parameters<typeof art.stoneOf>[0]);
  still(w, x, feet, texture(w, `wild-door-${kind}-${stone}`, () => art.doorArt(kind, stone)));
  still(w, x, feet - 56, texture(w, `wild-sign-${kind}`, () => art.signArt(kind)), 1.6);
  light(w, x, feet - 22, 62, art.ROAD_COLOR[kind], 0.55, kind === 'passage' ? 0 : 0.2);
  light(w, x, feet - 68, 26, '#f6dea0', 0.5);
  const t = label(w, x - 19, feet - 85, `${ROAD_NAME[kind]}\n${ROAD_LINE[kind]}`, 150).setOrigin(1, 0).setAlign('right').setVisible(false);
  w.keep(t);
  return { text: t, place: () => clearHud(w, t, feet - 85) };
}

/** The Den's chest (and the side door's): shut until its guards fall, then opened by hand. */
export function chestProp(w: World, x: number, feet: number, open: boolean) {
  const shut = texture(w, 'wild-chest', () => art.chestArt(false)), ajar = texture(w, 'wild-chest-open', () => art.chestArt(true));
  const i = still(w, x, feet, open ? ajar : shut), l = light(w, x, feet - 16, 44, '#ffd27a', open ? 0.6 : 0.3);
  return { open: () => { i.setTexture(ajar); l.a = 0.6; } };
}

/** The Cursed Altar: a horned table of dark stone in chains, under a violet flame; split and cold once the bargain is made. */
export function altarProp(w: World, x: number, feet: number, spent: boolean) {
  const cold = texture(w, 'wild-altar-spent', () => art.altarArt(true)), i = still(w, x, feet, spent ? cold : texture(w, 'wild-altar', () => art.altarArt(false)));
  if (spent) return { spend: () => {} };
  const key = strip(w, 'wild-altar-flame', art.FLAME.frames, 9, art.altarFlameArt);
  const f = w.add.sprite(x, feet - art.ALTAR.h + 10, key, 0).setOrigin(0.5, 1).setDepth(1.6).play(key);
  w.keep(f);
  const l = light(w, x, feet - 44, 84, '#b98ae8', 0.85, 0.25);
  return { spend: () => { f.setVisible(false).stop(); l.a = 0; i.setTexture(cold); } };
}

/** The accursed chest: black wood under crossed chains with a skull for a clasp, a row of iron thorns along its lid, and
 * a cold red light. Its shape alone tells it from a Den's. */
export function hoardProp(w: World, x: number, feet: number, open: boolean) {
  const shut = texture(w, 'wild-hoard', () => art.hoardArt(false)), ajar = texture(w, 'wild-hoard-open', () => art.hoardArt(true));
  const i = still(w, x, feet, open ? ajar : shut), l = light(w, x, feet - 16, 56, '#ff4a3a', open ? 0.25 : 0.65, 0.35);
  return { open: () => { i.setTexture(ajar); l.a = 0.25; } };
}

/** The well, and beside it its keeper: an old water-carrier who turns to whoever comes. */
export function wellProp(w: World, x: number, feet: number) {
  const stone = art.stoneOf(w.room.biome as Parameters<typeof art.stoneOf>[0]);
  still(w, x, feet, texture(w, `wild-well-${stone}`, () => art.wellArt(stone)));
  light(w, x, feet - 22, 50, '#8fd4ea', 0.4);
  const { frames, fps } = art.KEEPER, right = strip(w, 'wild-keeper-r', frames, fps, (i) => art.keeperArt(i, 1)), left = strip(w, 'wild-keeper-l', frames, fps, (i) => art.keeperArt(i, -1));
  const k = w.add.sprite(x + 56, feet + 1, left, 0).setOrigin(0.5, 1).setDepth(1.55).play(left);
  w.keep(k);
  light(w, x + 56, feet - 30, 46, '#ffe6b0', 0.45);
  return { face: (px: number) => { const want = px > k.x + 6 ? right : px < k.x - 6 ? left : k.texture.key; if (k.texture.key !== want) k.play(want); } };
}

/** The side door's frame about its gate (`x`, the opening's left edge), its four lamps, and its sign: an hourglass and
 * a line that says until when it stands open and what the run's clock says now. A lamp goes out with each quarter of
 * the time, the light on the floor draws in with them, and the last burns quick in its last half minute. */
export function sideProp(w: World, x: number, feet: number) {
  const stone = art.stoneOf(w.room.biome as Parameters<typeof art.stoneOf>[0]), left = x - 10, top = feet - art.SIDE.h;
  still(w, left + art.SIDE.w / 2, feet, texture(w, `wild-side-${stone}`, () => art.sideArt(stone)), 1.55);
  const floor = w.add.image(left + 2, feet, texture(w, 'wild-side-light-4', () => art.sideLightArt(4))).setOrigin(1, 1).setDepth(1.4).setAlpha(0.4).setBlendMode(Phaser.BlendModes.ADD);
  const glass = w.add.image(left + 17, top - 1, texture(w, 'wild-glass-4', () => art.glassArt(4))).setOrigin(0.5, 1).setDepth(1.6);
  const burning = strip(w, 'wild-lamp', 3, 8, (i) => art.lampArt(i + 1)), out = texture(w, 'wild-lamp-out', () => art.lampArt(0));
  const lamps = Array.from({ length: art.SIDE.lamps }, (_, i) => { const s = w.add.sprite(left + 3 + i * 7, top + 8, burning, i % 3).setOrigin(0).setDepth(1.58).play({ key: burning, startFrame: i % 3 }); w.keep(s); return s; });
  const glow = light(w, left + 17, top + 14, 60, '#ffb35c', 0.7, 0.15), spill = light(w, left + 4, feet - 14, 60, '#ffcf8a', 0.6);
  light(w, left + 17, top - 13, 28, '#f6dea0', 0.6);
  const text = label(w, left, top - 26, '').setOrigin(1, 0).setAlign('right');
  for (const o of [floor, glass, text]) w.keep(o);
  let stage = 4;
  return { text, get lit() { return stage; },
    place: () => clearHud(w, text, top - 26),
    tell: (share: number, last: boolean) => {
    const now = Math.max(0, Math.min(4, Math.ceil(share * 4)));
    for (let i = 0; i < 4; i++) if (i < now) lamps[i].anims.timeScale = last ? 2.4 : 1;
    if (now === stage) return;
    stage = now;
    // They go out from the far end in, so the last to burn is the one nearest whoever comes up to the door.
    lamps.forEach((l, i) => { if (i >= now && l.texture.key !== out) l.stop().setTexture(out); });
    glass.setTexture(texture(w, `wild-glass-${now}`, () => art.glassArt(now)));
    floor.setVisible(now > 0);
    if (now) floor.setTexture(texture(w, `wild-side-light-${now}`, () => art.sideLightArt(now)));
    glow.a = 0.7 * now / 4; glow.r = 34 + now * 7; spill.a = 0.6 * now / 4;
  } };
}

/** The guardian's bar over the way out: spears of iron bound with thorn, gone when it falls. */
export function barProp(w: World, x: number, feet: number) {
  const i = still(w, x, feet, texture(w, 'wild-bar', art.barArt), 1.6);
  return { lift: () => { i.setVisible(false); } };
}

/** A Passage's line: two posts and a cord of cloths between them, green points to begin and gold squares to end. */
export function lineProp(w: World, x: number, feet: number, end: boolean) {
  still(w, x, feet, texture(w, end ? 'wild-line-end' : 'wild-line', () => art.lineArt(end)));
  light(w, x, feet - 40, 44, end ? '#f6dea0' : '#8fd0a8', 0.5);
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
  constructor(x: number, y: number, private kind: 'manna' | 'vial' | 'zeal' | 'wisdom' | 'endurance', private color: string, private take: () => void) { super(x, y, 14, 14); this.grav = 0; this.collide = false; this.layer = 9; }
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
    else { const c = art.emblemArt(this.kind); ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2)); }
  }
}

/** A tile's column and row as the middle of its floor, in pixels. */
export const px = (t: number) => t * TILE + TILE / 2;
