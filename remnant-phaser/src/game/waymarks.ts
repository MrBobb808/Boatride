// Waymarks: traversal objects that answer a hero's own movement (the roadmap's Big swing B; this build only).
// - The hook-ring: an iron ring hung in the air. The Sundered Chains catch it (the chain button, on any device) and
//   carry Elior to the footing it was set for. The aim is soft: the nearest ring whose whole way is clear lights up
//   with a star and four corner ticks, and only a lit ring can be caught, so a throw never ends in stone.
// - The warm vent: a grate breathing hot air. Uri, holding Jump, rides its column to the top on his Updraft.
// - The cracked wall: any hero's blows bring it down (three of them). It is Chapter I's own breakable tile, so the
//   breaking, the save's record of it and the physics are the shared ones; what it hides stands as stone till then.
// The moves live with the heroes (player.ts, uriKit.ts); where the marks stand is data (waymarkData.ts). Everything
// that moves here is pooled when the room loads, and nothing allocates per frame.
import Phaser from 'phaser';
import { ROOMS, CHAR_TILE, T, TILE, isSolid } from '../shared';
import { Grid } from '../../../remnant/src/game/tiles';
import { TileCache } from '../../../remnant/src/render/environment';
import { G } from '../classic/shim/ctx';
import { sfx } from '../classic/shim/audio';
import { fx } from '../../../remnant/src/render/fx';
import { READ } from './hud/kit';
import { settings } from '../classic/shim/settings';
import { WAYMARKS, crackFlag, crackOpen, syncRows, type CrackDef, type MouthDef, type RingDef, type VentDef } from './waymarkData';
import { hasChains, hookRange } from './chains';
import type { World } from '../scenes/World';

/** A ring in play: its middle, how high his feet hang under it, and the footing (x, feet) it sets him on. */
export interface Ring { id: string; x: number; y: number; hang: number; landX: number; landY: number; art: Phaser.GameObjects.Container; iron: Phaser.GameObjects.Image }
export interface Vent { id: string; x0: number; x1: number; floor: number; top: number; wisps: Phaser.GameObjects.Image[]; marks: Phaser.GameObjects.Image[]; grate: Phaser.GameObjects.Image }
interface Mouth { def: MouthDef; img: Phaser.GameObjects.Image }
interface Crack { def: CrackDef; hp: number; hitCd: number; mote: number; tex: Phaser.Textures.CanvasTexture; img: Phaser.GameObjects.Image }

/** Blows a cracked wall takes, and the least time between two that count (a whirl is not five blows). */
export const CRACK_BLOWS = 3;
const CRACK_CD = 0.16;
/** His hand holds a ring this far over his feet. */
const ARM = 42;
/** Settings → Text size, for the one line of text drawn in the world (the menus' --fs-k). */
const TEXT_K: Record<string, number> = { normal: 1, large: 1.125, xl: 1.3, xxl: 1.5 };
/** Half his body, and a hair, for a way that must not brush stone. */
const HALF = 6.5, TALL = 34;

export class Waymarks {
  rings: Ring[] = [];
  vents: Vent[] = [];
  private cracks: Crack[] = [];
  private mouths: Mouth[] = [];
  private objs: Phaser.GameObjects.GameObject[] = [];
  /** The ring the chain would catch now (null: none in reach with a clear way), and whether a press would take it
   * rather than a foe. */
  aimed: Ring | null = null;
  ready = false;
  /** A line for the hint bar while a mark is at hand. */
  hint: string | null = null;
  private star: Phaser.GameObjects.Image;
  private ticks: Phaser.GameObjects.Image;
  /** The key or button that throws, under a lit ring (on a phone the CHAINS button itself comes up instead). */
  private key: Phaser.GameObjects.Text;
  private aimT = 0;
  private clock = 0;
  /** Times each has been used, for the checks. */
  readonly tally = { rings: 0, let: 0, vent: 0, blows: 0, walls: 0 };

  constructor(private w: World) {
    textures(w);
    this.star = w.add.image(0, 0, 'wm-star').setDepth(18.6).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.ticks = w.add.image(0, 0, 'wm-ticks').setDepth(18.6).setVisible(false);
    this.key = w.add.text(0, 0, '', { fontFamily: READ, fontSize: '9px', fontStyle: 'bold', color: '#fff1c8', stroke: '#140c06', strokeThickness: 3 }).setOrigin(0.5, 0).setResolution(4).setDepth(18.7).setVisible(false);
  }

  // ---------------------------------------------------------------- the room

  /** Before the room is built: its rows as this journey has left them. */
  sync() { syncRows(this.w.save.flags); }

  /** The room's marks, on the classic grid before its tiles are drawn. */
  load() {
    this.clear();
    const w = this.w, id = w.room.id, g = w.classic.grid;
    for (const m of WAYMARKS[id] ?? []) {
      if (m.t !== 'crack' || crackOpen(w.save.flags, id, m)) continue;
      m.hides?.rows.forEach((row, i) => { for (let k = 0; k < row.length; k++) g.set(m.hides!.x + k, m.hides!.y + i, CHAR_TILE[row[k]] ?? T.Empty); });
      for (let y = m.y; y < m.y + m.h; y++) for (let x = m.x; x < m.x + m.w; x++) g.set(x, y, T.Cracked);
      this.addCrack(m);
    }
    for (const m of WAYMARKS[id] ?? []) if (m.t === 'ring') this.addRing(m); else if (m.t === 'vent') this.addVent(m); else if (m.t === 'mouth') this.addMouth(m);
  }

  clear() {
    for (const o of this.objs) o.destroy();
    for (const c of this.cracks) this.dropCrack(c);
    this.objs = []; this.rings = []; this.vents = []; this.cracks = []; this.mouths = [];
    this.aimed = null; this.ready = false; this.hint = null; this.aimT = 0;
    if (this.star.scene) { this.star.setVisible(false); this.ticks.setVisible(false); this.key.setVisible(false); }
  }
  destroy() { this.clear(); this.star.destroy(); this.ticks.destroy(); this.key.destroy(); }

  // ---------------------------------------------------------------- the hook-ring

  private addRing(m: RingDef) {
    const w = this.w, x = m.x * TILE + 8, y = m.y * TILE + 8, landX = m.to.x * TILE + 8, landY = m.to.y * TILE;
    // Carried in over the lip, never into it: his feet pass a little above the footing.
    const r: Ring = { id: m.id, x, y, hang: Math.min(y + ARM, landY - 5), landX, landY, art: w.add.container(0, 0).setDepth(8), iron: w.add.image(x, y, 'wm-ring') };
    // What holds it: a chain up to a ceiling near above, else a crook standing on the footing.
    const g = w.add.graphics();
    let up = 0;
    while (up < 10 && !isSolid(w.tileAt(m.x, m.y - 1 - up) as T)) up++;
    if (up < 10 && m.y - 1 - up >= 0) {
      const top = (m.y - up) * TILE;
      g.fillStyle(0x15100e, 1).fillRect(x - 4, top, 8, 3);
      for (let yy = top + 3, i = 0; yy < y - 8; yy += 4, i++) { const wd = i % 2 ? 2 : 4; g.fillStyle(0x15100e, 1).fillRect(x - wd / 2 - 1, yy, wd + 2, 4); g.fillStyle(0x7d8794, 1).fillRect(x - wd / 2, yy, wd, 3); }
    } else {
      const dir = Math.sign(m.x - m.to.x) || 1;
      let col = m.to.x;
      while (col !== m.x && this.floorAt((col + dir) * TILE + 8, landY)) col += dir;
      const px = col * TILE + 8 + dir * 4, head = y - 16, reach = Math.abs(x - px);
      const bar = (c: number, o: number, wd: number) => {
        g.fillStyle(c, 1).fillRect(px - wd / 2 + o, head + 6, wd, landY - head - 6);
        // The crook: up, over and down to the ring.
        for (let i = 0; i <= 14; i++) { const u = i / 14; g.fillRect(Math.round(px + Math.sign(x - px || 1) * reach * u - wd / 2 + o), Math.round(head + 6 - Math.sin(u * Math.PI) * 6 - u * 2), Math.max(wd, reach / 12), wd); }
        g.fillRect(x - wd / 2 + o, head + 2, wd, 8);
      };
      bar(0x15100e, 0, 5); bar(0x6a5a48, 0, 3); g.fillStyle(0xa8957a, 1).fillRect(px - 1, head + 8, 1, landY - head - 12);
      g.fillStyle(0x15100e, 1).fillRect(px - 5, landY - 3, 10, 3);
    }
    r.art.add([g, r.iron]);
    this.objs.push(r.art);
    this.rings.push(r);
    if (!this.setDown(r)) console.warn(`[waymarks] ring ${m.id} in ${w.room.id} has no clear footing`);
  }

  /** Does something hold a body up at (x, feet)? */
  private floorAt(x: number, feet: number) { const t = this.w.tileAt(Math.floor(x / TILE), Math.floor(feet / TILE)) as T; return isSolid(t) || t === T.OneWay; }
  /** His body at (x, feet), clear of stone, spikes and the Veil. */
  private clear2(x: number, feet: number) {
    const w = this.w;
    for (let ty = Math.floor((feet - TALL) / TILE); ty <= Math.floor((feet - 1) / TILE); ty++)
      for (let tx = Math.floor((x - HALF) / TILE); tx <= Math.floor((x + HALF) / TILE); tx++) {
        const t = w.tileAt(tx, ty) as T;
        if (isSolid(t) || t === T.Spikes || t === T.Veil) return false;
      }
    return true;
  }
  private wayClear(x0: number, f0: number, x1: number, f1: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, f1 - f0) / 5));
    for (let i = 0; i <= n; i++) if (!this.clear2(x0 + ((x1 - x0) * i) / n, f0 + ((f1 - f0) * i) / n)) return false;
    return true;
  }
  /** From the ring to the footing and down onto it. */
  private setDown(r: Ring) { return this.floorAt(r.landX, r.landY) && this.wayClear(r.x, r.hang, r.landX, r.hang) && this.wayClear(r.landX, r.hang, r.landX, r.landY); }

  /** Does he stand on (or leap from) the very footing it leads to? Then it has nothing to give him. */
  private walkable(r: Ring) {
    const p = this.w.player;
    if (p.feet > r.landY + 6 || p.feet < r.landY - 80) return false;
    for (let x = Math.min(p.x, r.landX); x < Math.max(p.x, r.landX); x += TILE) if (!this.floorAt(x, r.landY)) return false;
    return this.floorAt(p.x, r.landY);
  }

  /** The ring a throw would catch: in the chain's reach and sight, its whole way clear, and not where he stands. */
  aim(): Ring | null {
    const p = this.w.player, far = hookRange(this.w.save), hx = p.x, hy = p.feet - 31, view = this.w.cameras.main.worldView;
    let best: Ring | null = null, score = Infinity;
    for (const r of this.rings) {
      const dx = r.x - hx, dy = r.y - hy, d = Math.hypot(dx, dy);
      // Only one he can see (upright, a phone shows less to the sides than the chain can reach).
      if (r.x < view.x || r.x > view.right || r.y < view.y || r.y > view.bottom) continue;
      if (d > far || this.walkable(r)) continue;
      // The one ahead first; the one already lit holds against a near tie.
      const s = d * (dx * p.face < -12 ? 1.5 : 1) * (r === this.aimed ? 0.85 : 1);
      if (s >= score || !p.lineOfSight(r.x, r.y, hx, hy) || !this.wayClear(p.x, p.feet - 1, r.x, r.hang) || !this.setDown(r)) continue;
      score = s; best = r;
    }
    return best;
  }

  // ---------------------------------------------------------------- the warm vent

  private addVent(m: VentDef) {
    const w = this.w, floor = m.y * TILE, x0 = m.x * TILE, x1 = (m.x + m.w) * TILE;
    // A ceiling over the column is its end: his head stays under it.
    let top = floor - m.h * TILE;
    for (let x = m.x; x < m.x + m.w; x++) for (let y = m.y - 1; y * TILE >= top - TALL - 4 && y >= 0; y--) if (isSolid(w.tileAt(x, y) as T)) { top = Math.max(top, (y + 1) * TILE + TALL + 4); break; }
    const grate = w.add.image((x0 + x1) / 2, floor + 3, 'wm-grate').setDisplaySize(x1 - x0, 8).setDepth(1.2);
    const wisps = Array.from({ length: Math.min(18, m.w * 5) }, (_, i) => w.add.image(0, 0, 'wm-wisp').setDepth(6).setBlendMode(Phaser.BlendModes.ADD).setData('u', (i * 0.618) % 1).setData('x', (i * 0.382 + 0.1) % 1));
    const marks = Array.from({ length: 4 }, () => w.add.image((x0 + x1) / 2, floor, 'wm-rise').setDepth(18.6).setVisible(false));
    this.objs.push(grate, ...wisps, ...marks);
    this.vents.push({ id: m.id, x0, x1, floor, top, wisps, marks, grate });
  }
  /** The vent whose column holds a body at (x, feet). */
  ventAt(x: number, feet: number): Vent | null {
    for (const v of this.vents) if (x > v.x0 && x < v.x1 && feet > v.top - 10 && feet <= v.floor + 2) return v;
    return null;
  }

  // ---------------------------------------------------------------- the cracked wall

  private addCrack(def: CrackDef) {
    const w = this.w, key = `wm-crack-${def.id}`;
    if (w.textures.exists(key)) w.textures.remove(key);
    const tex = w.textures.createCanvas(key, def.w * TILE + 8, def.h * TILE + 4)!;
    const c: Crack = { def, hp: CRACK_BLOWS, hitCd: 0, mote: 0, tex, img: w.add.image(def.x * TILE - 4, def.y * TILE, key).setOrigin(0).setDepth(1.1) };
    this.cracks.push(c);
    this.drawCrack(c);
  }
  private dropCrack(c: Crack) { c.img.destroy(); if (this.w.textures.exists(c.tex.key)) this.w.textures.remove(c.tex.key); }
  /** Forked fissures down the wall, wider and more with each blow: a dark split, a lit edge, cold light through it. */
  private drawCrack(c: Crack) {
    const g = c.tex.getContext(), W = c.tex.width, H = c.tex.height, d = c.def, dealt = CRACK_BLOWS - c.hp;
    g.clearRect(0, 0, W, H);
    let s = (d.x * 73856093) ^ (d.y * 19349663);
    const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) | 0) >>> 16 & 1023) / 1023;
    const run = (x: number, y: number, n: number, lean: number, wd: number) => {
      for (let i = 0; i < n && y < H - 4; i++) {
        const nx = Phaser.Math.Clamp(x + lean + (rnd() - 0.5) * 7, 5, W - 6), ny = y + 3 + rnd() * 3;
        for (let k = 0; k <= 5; k++) {
          const px = Math.round(x + ((nx - x) * k) / 5), py = Math.round(y + ((ny - y) * k) / 5);
          g.fillStyle = 'rgba(214,222,232,0.5)'; g.fillRect(px + wd, py, 1, 1);
          g.fillStyle = '#07060a'; g.fillRect(px, py, wd, 2);
          if (wd > 1 && k % 2) { g.fillStyle = dealt ? '#e6f0ff' : '#9fb0c8'; g.fillRect(px + (wd >> 1), py, 1, 1); }
        }
        if (i % 3 === 1 && wd > 1) run(nx, ny, 3 + dealt, rnd() < 0.5 ? -4 : 4, 1);
        x = nx; y = ny;
      }
    };
    const n = Math.ceil(H / 4.5);
    run(W * 0.5, 1, n, 0, 2 + dealt);
    if (d.w > 1 || dealt) run(W * 0.28, H * 0.3, n, 0.4, 1 + (dealt > 1 ? 1 : 0));
    if (dealt > 1) run(W * 0.72, H * 0.12, n, -0.4, 2);
    // Rubble fallen at its foot, on both faces.
    g.fillStyle = '#07060a'; g.fillRect(0, H - 7, 5 + dealt, 3); g.fillRect(W - 6 - dealt, H - 7, 6 + dealt, 3);
    g.fillStyle = '#8a8494'; g.fillRect(1, H - 7, 2, 2); g.fillRect(W - 4, H - 7, 2, 2); if (dealt) g.fillRect(4, H - 6, 2, 1);
    c.tex.refresh();
  }

  /** A hero's blow, as a box in the world: it chips a cracked wall it meets, and the third brings it down. */
  strike(box: { x: number; y: number; w: number; h: number }) {
    if (!this.cracks.length) return;
    const p = this.w.player, near = p.x > box.x - 12 && p.x < box.x + box.w + 12 && p.y > box.y - 40 && p.y < box.y + box.h + 40;
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i], d = c.def, x0 = d.x * TILE, y0 = d.y * TILE, x1 = x0 + d.w * TILE, y1 = y0 + d.h * TILE;
      if (c.hitCd > 0 || box.x > x1 + 3 || box.x + box.w < x0 - 3 || box.y > y1 + 3 || box.y + box.h < y0 - 3) continue;
      // Where it lands; a long blow from his own hand does not reach it through other stone.
      const hx = Phaser.Math.Clamp(p.x, x0 - 1, x1 + 1), side = hx < x0 || hx > x1;
      const hy = side ? Phaser.Math.Clamp(p.feet - 20, y0 + 2, y1 - 2) : p.feet - 20 < y0 ? y0 - 1 : y1 + 1;
      if (near && !p.lineOfSight(hx, hy, p.x, p.feet - 20)) continue;
      this.chip(c, near ? hx : Phaser.Math.Clamp(box.x + box.w / 2, x0, x1), near ? hy : Phaser.Math.Clamp(box.y + box.h / 2, y0, y1));
    }
  }
  private chip(c: Crack, x: number, y: number) {
    c.hitCd = CRACK_CD; c.hp--; this.tally.blows++;
    const d = c.def, w = this.w;
    if (c.hp > 0) {
      this.drawCrack(c);
      sfx('stoneCrack', { pan: w.classic.pan(x), vol: 0.7, pitch: 1.25 - c.hp * 0.12 });
      fx.shards(x, y, 6, '#8a8494', 0.9); fx.dust(x, (d.y + d.h) * TILE - 2, 3, 0.9);
      w.hitstop(0.03); w.shake(0.004, 90);
      return;
    }
    // Chapter I's own breaking: the whole wall falls, the save records it, the shards and the sound are its.
    w.classic.breakWalls((d.x + 0.5) * TILE, (d.y + 0.5) * TILE, 2, true);
    this.fell(c);
  }

  /** The wall is down, by a blow or by the Trumpet: what it hid is shown, its stone fading from the picture. */
  private fell(c: Crack) {
    const w = this.w, d = c.def, id = w.room.id, before = ROOMS[id].rows.slice();
    this.cracks.splice(this.cracks.indexOf(c), 1);
    this.dropCrack(c);
    this.tally.walls++;
    w.save.flags[crackFlag(d)] = true;
    for (const m of this.mouths) if (!this.covers(m.def.x * TILE + 1, (m.def.y + 1) * TILE)) m.img.setVisible(true);
    this.sync();
    if (d.hides) this.cover(d.hides.x - 1, d.hides.y - 1, Math.max(...d.hides.rows.map((r) => r.length)) + 2, d.hides.rows.length + 2, before);
    w.art.repaint(Math.min(d.x, d.hides?.x ?? d.x) - 2, Math.min(d.y, d.hides?.y ?? d.y) - 2, Math.max(d.x + d.w, (d.hides?.x ?? 0) + (d.hides?.rows[0].length ?? 0)) + 2, Math.max(d.y + d.h, (d.hides?.y ?? 0) + (d.hides?.rows.length ?? 0)) + 2);
    w.persist();
  }
  /** The stone that stood there a moment ago, drawn once and faded away over the room behind it. */
  private cover(tx: number, ty: number, tw: number, th: number, rows: string[]) {
    const w = this.w, r = w.room, key = 'wm-cover';
    if (w.textures.exists(key)) return;
    const tex = w.textures.createCanvas(key, tw * TILE, th * TILE)!, g = tex.getContext(), cache = new TileCache(new Grid(rows), r.biome, r.interior, r.seed, [], w.classic.solid, () => false);
    g.setTransform(1, 0, 0, 1, -tx * TILE, -ty * TILE);
    cache.draw(g, { x: tx * TILE, y: ty * TILE, w: tw * TILE, h: th * TILE });
    cache.dispose(); tex.refresh();
    const img = w.add.image(tx * TILE, ty * TILE, key).setOrigin(0).setDepth(7.5);
    const done = () => { if (w.textures.exists(key)) w.textures.remove(key); };
    img.once('destroy', done);
    this.objs.push(img);
    w.tweens.add({ targets: img, alpha: 0, duration: 650, ease: 'Sine.in', onComplete: () => img.destroy() });
  }

  /** Is (x, y) in a room a cracked wall still hides? (A hidden chest asks.) */
  covers(x: number, y: number) {
    const tx = Math.floor(x / TILE), ty = Math.floor((y - 1) / TILE);
    for (const c of this.cracks) { const h = c.def.hides; if (h && ty >= h.y && ty < h.y + h.rows.length && tx >= h.x && tx < h.x + h.rows[0].length) return true; }
    return false;
  }

  /** The grid the room is painted from: a standing cracked wall, and what it hides, look as the rock around them. */
  artGrid(grid: Grid): Grid {
    if (!WAYMARKS[this.w.room.id]?.some((m) => m.t === 'crack')) return grid;
    const cracks = this.cracks, rows = this.w.room.rows, g = Object.create(grid) as Grid;
    g.get = (x, y) => {
      for (const c of cracks) {
        const d = c.def, h = d.hides;
        if ((x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) || (h && y >= h.y && y < h.y + h.rows.length && x >= h.x && x < h.x + h.rows[0].length)) {
          const t = CHAR_TILE[rows[y]?.[x]] ?? T.Empty;
          return t === T.Empty ? T.Stone : t;
        }
      }
      return grid.get(x, y);
    };
    return g;
  }

  // ---------------------------------------------------------------- the mouth of a hidden room

  /** The opening, dark toward the way it leads, with a breath of light from the room beyond. Painted once a visit. */
  private addMouth(def: MouthDef) {
    const w = this.w, key = `wm-mouth-${def.id}`, W = def.w * TILE, H = def.h * TILE;
    if (w.textures.exists(key)) w.textures.remove(key);
    const tex = w.textures.createCanvas(key, W, H)!, g = tex.getContext(), out = def.dir > 0 ? 0 : W, deep = W - out;
    const dark = g.createLinearGradient(out, 0, deep, 0);
    dark.addColorStop(0, 'rgba(7,5,9,0.55)'); dark.addColorStop(0.35, 'rgba(7,5,9,0.93)'); dark.addColorStop(1, '#050407');
    g.fillStyle = dark; g.fillRect(0, 0, W, H);
    // Broken stone hanging from its roof and rising from its floor, the same every visit.
    let s = def.x * 7919 + def.y * 104729;
    const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) | 0) >>> 16 & 1023) / 1023;
    for (let x = 0; x < W; x += 3) {
      const up = Math.round(1 + rnd() * 4), low = rnd() < 0.4 ? 1 : 0;
      g.fillStyle = '#0a070c'; g.fillRect(x, 0, 3, up + 1); g.fillRect(x, H - low, 3, low);
      g.fillStyle = 'rgba(190,176,168,0.28)'; g.fillRect(x, up, 2, 1);
    }
    // A lamp somewhere past the bend.
    const lamp = g.createRadialGradient(deep, H - 14, 1, deep, H - 14, Math.min(W, 46));
    lamp.addColorStop(0, 'rgba(255,196,120,0.5)'); lamp.addColorStop(0.4, 'rgba(255,150,70,0.16)'); lamp.addColorStop(1, 'rgba(255,150,70,0)');
    g.fillStyle = lamp; g.fillRect(0, 0, W, H);
    tex.refresh();
    const img = w.add.image(def.x * TILE, def.y * TILE, key).setOrigin(0).setDepth(0.6).setVisible(!this.covers(def.x * TILE + 1, (def.y + 1) * TILE));
    img.once('destroy', () => { if (w.textures.exists(key)) w.textures.remove(key); });
    this.mouths.push({ def, img });
    this.objs.push(img);
  }

  // ---------------------------------------------------------------- the frame

  update(dt: number) {
    if (!this.rings.length && !this.vents.length && !this.cracks.length) { if (this.hint) this.hint = null; return; }
    const w = this.w, p = w.player;
    this.clock += dt;
    this.hint = null;
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i], d = c.def;
      c.hitCd = Math.max(0, c.hitCd - dt);
      if (w.tileAt(d.x, d.y) !== T.Cracked) { this.fell(c); continue; }
      // A breath of dust out of the split now and then: air on the other side.
      if ((c.mote -= dt) <= 0) { c.mote = 0.7 + Math.random() * 0.8; if (Math.abs(d.x * TILE - p.x) < 320) { const side = p.x < (d.x + d.w / 2) * TILE ? d.x * TILE - 1 : (d.x + d.w) * TILE + 1; fx.dust(side, (d.y + 0.3 + Math.random() * (d.h - 0.6)) * TILE, 1, 0.6); } }
    }
    this.updateRings(dt);
    this.updateVents(dt);
  }

  private updateRings(dt: number) {
    if (!this.rings.length) return;
    const p = this.w.player, held = p.onRing;
    if ((this.aimT -= dt) <= 0) {
      this.aimT = 0.07;
      this.aimed = p.canChain && !held && !G.inCutscene ? this.aim() : null;
      this.ready = !!this.aimed && p.chainFree();
    }
    const t = this.clock, a = held ?? this.aimed;
    let near: Ring | null = null;
    const view = this.w.cameras.main.worldView;
    for (const r of this.rings) {
      r.iron.setTexture(r === a ? 'wm-ring-lit' : 'wm-ring').setAngle(r === held ? 0 : Math.sin(t * 1.7 + r.x) * 5);
      if (Math.abs(r.x - p.x) < 130 && p.feet > r.landY + 8 && p.feet - r.y < 240) near = r;
    }
    const show = !!this.aimed && !held;
    this.star.setVisible(show); this.ticks.setVisible(show);
    const dev = this.w.controls.device, label = show && this.ready && dev !== 'touch';
    this.key.setVisible(label);
    if (label) {
      const text = dev === 'keyboard' ? 'Y' : '↓ + △ / Y', k = TEXT_K[settings.textSize ?? 'normal'] ?? 1;
      if (this.key.text !== text) this.key.setText(text);
      this.key.setScale(k).setPosition(this.aimed!.x, this.aimed!.y + 21);
    }
    if (show) {
      const r = this.aimed!, on = this.ready;
      // The glint: a turning star that swells and closes, and the corner ticks drawn in round the ring.
      this.star.setPosition(r.x + 5, r.y - 5).setScale(on ? 0.75 + Math.abs(Math.sin(t * 3.2)) * 0.55 : 0.45).setAngle(t * 50).setAlpha(on ? 1 : 0.45);
      this.ticks.setPosition(r.x, r.y).setScale(on ? 1 + Math.sin(t * 6.4) * 0.07 : 1.15).setAlpha(on ? 0.95 : 0.35);
    }
    if (near && !held && !p.canChain && p.formT <= 0) this.hint = hasChains(this.w.save) ? "An iron ring. Elior's chains could catch it." : 'An iron ring, hung high. A thrown chain might catch it.';
    // The one who can catch it, where the screen is too narrow to show it from the ledge (upright, on a phone).
    else if (near && !held && !this.aimed && p.canChain && (near.x < view.x || near.x > view.right || near.y < view.y)) this.hint = 'An iron ring hangs just out of sight. Leap toward it, then {chain}: the chain will catch it.';
  }

  private updateVents(dt: number) {
    const w = this.w, p = w.player, uri = p.hero === 'uri', view = w.cameras.main.worldView, few = settings.quality === 'low' || settings.reduceFlashes;
    for (const v of this.vents) {
      const seen = v.x1 > view.x - 20 && v.x0 < view.right + 20, tall = v.floor - v.top;
      v.grate.setTint(uri ? 0xffffff : 0xc8b8a8);
      for (let i = 0; i < v.wisps.length; i++) {
        const s = v.wisps[i], on = seen && !(few && i % 2);
        if (s.visible !== on) s.setVisible(on);
        if (!on) continue;
        // They climb the whole column, so its height can be read from the ground.
        const k = (this.clock * (0.32 + (i % 3) * 0.07) * (160 / Math.max(120, tall)) + (s.getData('u') as number)) % 1;
        s.setPosition(v.x0 + 4 + (s.getData('x') as number) * (v.x1 - v.x0 - 8) + Math.sin(this.clock * 2.4 + i * 1.7 + k * 5) * 3, v.floor - 6 - k * tall)
          .setAlpha(Math.sin(Math.min(1, k * 1.06) * Math.PI) ** 0.6 * (uri ? 0.85 : 0.5)).setScale(1.2, 1.2 + k * 0.8);
      }
      // For the one hero it answers: chevrons climbing it.
      for (let i = 0; i < v.marks.length; i++) {
        const s = v.marks[i], on = seen && uri;
        if (s.visible !== on) s.setVisible(on);
        if (!on) continue;
        const k = (this.clock * 0.3 + i / v.marks.length) % 1;
        s.setY(v.floor - 12 - k * (tall - 12)).setAlpha(Math.sin(k * Math.PI) * 0.85);
      }
      if (!this.hint && p.x > v.x0 - 24 && p.x < v.x1 + 24 && Math.abs(p.feet - v.floor) < 20) this.hint = uri ? 'Warm air rises here. Hold {jump}: the Updraft rides it.' : "Warm air rises here. Uri's Updraft could ride it.";
    }
  }

  /** Lights in the frame's list, so each can be found in a dark room. */
  lights(list: { add(x: number, y: number, r: number, c: string, a?: number, bloom?: number): void }) {
    const a = this.w.player.onRing ?? this.aimed;
    for (const r of this.rings) list.add(r.x, r.y, r === a ? 58 : 34, r === a ? '#ffd27a' : '#aebccc', r === a ? 0.9 : 0.45, r === a ? 0.5 : 0);
    for (const v of this.vents) { list.add((v.x0 + v.x1) / 2, v.floor - 6, 34 + (v.x1 - v.x0) * 0.5, '#ff8a3a', 0.7, 0.35); list.add((v.x0 + v.x1) / 2, v.floor - (v.floor - v.top) * 0.5, 44, '#ffb070', 0.22, 0); }
    for (const m of this.mouths) if (m.img.visible) list.add((m.def.x + (m.def.dir > 0 ? m.def.w - 0.5 : 0.5)) * TILE, (m.def.y + m.def.h - 1) * TILE, 40, '#ffb870', 0.4, 0);
    for (const c of this.cracks) list.add((c.def.x + c.def.w / 2) * TILE, (c.def.y + c.def.h / 2) * TILE, 12 + c.def.h * 8, '#cfe0ff', 0.32, 0);
  }
  /** The air over a vent wavers (visuals.ts's distortion map). */
  hazeSources(add: (x: number, y: number, r: number, k: number) => void) {
    for (const v of this.vents) { add((v.x0 + v.x1) / 2, v.floor - 14, 26, 0.7); add((v.x0 + v.x1) / 2, v.floor - (v.floor - v.top) * 0.45, 30, 0.4); }
  }
}

/** Painted once, pixel by pixel. */
function textures(sc: Phaser.Scene) {
  if (sc.textures.exists('wm-ring')) return;
  const make = (key: string, w: number, h: number, draw: (px: (x: number, y: number, c: string, a?: number) => void) => void) => {
    const tex = sc.textures.createCanvas(key, w, h)!, g = tex.getContext();
    draw((x, y, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, 1, 1); });
    g.globalAlpha = 1; tex.refresh();
  };
  // A forged ring under its staple: lit from above left; bright gold while the chain would take it.
  for (const [key, dark, mid, hi] of [['wm-ring', '#3a4048', '#77818e', '#c4ccd6'], ['wm-ring-lit', '#8a5a1e', '#ffc65a', '#fff6d8']] as const)
    make(key, 23, 23, (px) => {
      for (let y = 0; y < 23; y++) for (let x = 0; x < 23; x++) {
        const dx = x - 11, dy = y - 11, d = Math.hypot(dx, dy), l = (-dx - dy) / 14;
        if (d > 5.2 && d < 10.2) px(x, y, d > 9.2 || d < 6.2 ? '#0c0a0c' : l > 0.45 ? hi : l > -0.35 ? mid : dark);
      }
      for (let x = 9; x < 14; x++) for (let y = 0; y < 5; y++) px(x, y, x === 9 || x === 13 || y === 0 ? '#0c0a0c' : dark);
    });
  make('wm-star', 25, 25, (px) => {
    for (let i = -12; i <= 12; i++) { const a = 1 - Math.abs(i) / 13; px(12 + i, 12, '#fff6d8', a); px(12, 12 + i, '#fff6d8', a); if (Math.abs(i) < 8) { px(12 + i, 11, '#ffd27a', a * 0.5); px(12 + i, 13, '#ffd27a', a * 0.5); px(11, 12 + i, '#ffd27a', a * 0.5); px(13, 12 + i, '#ffd27a', a * 0.5); } if (Math.abs(i) < 5) { px(12 + i, 12 + i, '#ffe6a8', a * 0.8); px(12 + i, 12 - i, '#ffe6a8', a * 0.8); } }
  });
  make('wm-ticks', 37, 37, (px) => {
    // Two pixels of light over one of dark, so they stand out on snow and on night alike.
    for (const [cx, sx] of [[0, 1], [36, -1]]) for (const [cy, sy] of [[0, 1], [36, -1]]) for (const [o, c] of [[2, '#1a1008'], [1, '#ffd27a'], [0, '#fff6d8']] as const)
      for (let i = o; i < 9; i++) { px(cx + sx * i, cy + sy * o, c); px(cx + sx * o, cy + sy * i, c); }
  });
  // The grate: iron bars over a red throat.
  make('wm-grate', 48, 8, (px) => { for (let x = 0; x < 48; x++) for (let y = 0; y < 8; y++) px(x, y, x < 2 || x > 45 || y === 7 ? '#17100d' : y === 0 ? '#a08c78' : y === 1 ? '#54463c' : x % 6 < 3 ? (x % 6 ? '#2c2420' : '#5e5046') : y < 4 ? '#ffb45a' : y < 6 ? '#d8601e' : '#6a2410'); });
  make('wm-wisp', 5, 22, (px) => { for (let y = 0; y < 22; y++) { const a = Math.sin((y / 21) * Math.PI), x = 2 + Math.round(Math.sin(y * 0.45)); px(x, y, '#ffe2b0', a * 0.9); px(x - 1, y, '#ff9a4a', a * 0.45); px(x + 1, y, '#ff9a4a', a * 0.45); } });
  make('wm-rise', 19, 11, (px) => { for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) for (const x of [9 - i, 9 + i]) { px(x, i + k, k === 1 ? '#fff1c8' : '#7a3410', k === 1 ? 1 : 0.8); } });
}
