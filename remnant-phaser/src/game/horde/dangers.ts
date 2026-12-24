// What a land does of itself, from the second stage on: one danger each, marked on the ground like a monarch's blow and
// drawn from the same pool (hazards.ts), so AUTO reads it too. It strikes foes as well as the hero (`both`), so a horde
// can be led into it. The first comes twenty seconds in, then every eighteen to twenty-four, never with a monarch or
// while an altar's ring is held. When they come is dealt from the run's seed; where, from the hero.
import Phaser from 'phaser';
import { sfx } from '../../../../remnant/src/audio/audio';
import { rng } from './ground';
import { RING0, RINGV, type Hazard } from './hazards';
import type { DangerId } from './defs';
import type { Horde } from '../../scenes/Horde';

export const DANGERS = { first: 20, least: 18, most: 24, tell: 1.3 };
/** The flood: the dry ground's radius, how long the water stands, and what it leaves of anyone's pace. */
export const FLOOD = { r: 190, time: 6, slow: 0.58 };
/** The dust devil: its reach, its pace and its life. */
const DEVIL = { r: 40, v: 40, time: 7 };
const SAYS: Record<DangerId, string> = { cinders: 'Cinders fall', bricks: 'A tower comes down', devil: 'A dust devil', ice: 'The ice breaks', spores: 'The marsh breathes out', slag: 'Fire in the ground', graves: 'The graves open · stand on one to shut it', water: 'The water rises · keep to the dry ground', ring: 'A ring of fire · find the gap' };
const SOUND: Record<DangerId, string> = { cinders: 'fireBurst', bricks: 'stoneCrack', devil: 'stormGust', ice: 'stoneCrack', spores: 'waveWhoosh', slag: 'stoneCrack', graves: 'veil', water: 'waveWhoosh', ring: 'charge' };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const GRAVES = 4;

function dangerTextures(sc: Phaser.Scene) {
  if (sc.textures.exists('hz-devil')) return;
  // A funnel of dust in four turns: rings of it, wide above and narrow at the foot, with grit flung round them.
  const W = 96, H = 112, t = sc.textures.createCanvas('hz-devil', W * 4, H)!, g = t.getContext();
  for (let f = 0; f < 4; f++) {
    for (let y = 104; y >= 4; y -= 2) {
      const u = 1 - (y - 4) / 100, half = 6 + u * 12 + u * u * 22, cx = f * W + W / 2 + Math.sin(u * 4 + f * 1.57) * 5, thin = u > 0.85 ? (1 - u) / 0.15 : 1;
      for (let x = -half; x <= half; x += 2) {
        // Bands wound round a body: slanting across it, close together at its sides, a dark edge to it.
        const k = x / half, turn = Math.sin(Math.asin(Math.max(-1, Math.min(1, k))) * 2 + y * 0.17 - f * 1.57), grit = Math.sin(x * 12.9 + y * 7.3 + f) * 0.18;
        const c = Math.abs(k) > 0.9 ? '84,74,54' : turn + grit > 0.62 ? '250,243,222' : turn + grit > -0.1 ? '205,190,152' : '146,132,100';
        g.fillStyle = `rgba(${c},${((Math.abs(k) > 0.9 ? 0.5 : 0.8) * thin).toFixed(2)})`; g.fillRect(Math.round(cx + x), y, 2, 2);
      }
    }
    for (let i = 0; i < 16; i++) { const a = i * 2.4 + f * 1.57, u = (i % 8) / 8, r = 16 + u * 26; g.fillStyle = i % 3 ? '#cdbf9a' : '#6e6248'; g.fillRect(Math.round(f * W + W / 2 + Math.cos(a) * r), Math.round(100 - u * 84 + Math.sin(a) * 4), 2, 2); }
    t.add(f, 0, f * W, 0, W, H);
  }
  t.refresh();
  // The flood: clear within its dry ring (half of a half), the water round it with a pale edge.
  const S = 512, w = sc.textures.createCanvas('hz-flood', S, S)!, c = w.getContext(), hole = (FLOOD.r / 1300) * (S / 2), e = c.createRadialGradient(S / 2, S / 2, hole, S / 2, S / 2, S / 2);
  c.fillStyle = 'rgba(14,52,50,1)'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 1500; i++) { const x = (i * 137.5) % S, y = (i * 61.7 + Math.floor(i / 9) * 13) % S; c.fillStyle = i % 3 ? 'rgba(60,140,122,0.5)' : 'rgba(160,232,206,0.34)'; c.fillRect(Math.round(x), Math.round(y), 3 + (i % 4), 1); }
  c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(S / 2, S / 2, hole, 0, Math.PI * 2); c.fill();
  c.globalCompositeOperation = 'destination-in'; e.addColorStop(0, 'rgba(0,0,0,0.62)'); e.addColorStop(0.25, 'rgba(0,0,0,0.9)'); e.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = e; c.fillRect(0, 0, S, S);
  w.refresh();
}

export class Dangers {
  private wait: number = DANGERS.first;
  private i = 0;
  private r: () => number = Math.random;
  /** How many have come this stage, for the checks. */
  come = 0;
  private devil: Phaser.GameObjects.Image;
  private wind: Hazard | null = null;
  private graves: { x: number; y: number; t: number }[] = [];
  private water: Phaser.GameObjects.Image;
  private floodT = 0;
  private fx = 0; private fy = 0;
  private g: Phaser.GameObjects.Graphics;
  private clock = 0;

  constructor(private h: Horde) {
    dangerTextures(h);
    this.devil = h.wl(h.add.image(0, 0, 'hz-devil', 0).setOrigin(0.5, 0.95).setVisible(false));
    this.water = h.wl(h.add.image(0, 0, 'hz-flood').setDepth(-20600).setVisible(false));
    this.g = h.wl(h.add.graphics().setDepth(-20550));
    for (let i = 0; i < GRAVES; i++) this.graves.push({ x: 0, y: 0, t: 0 });
  }

  stage() { this.wait = DANGERS.first; this.i = 0; this.come = 0; this.r = rng(hash(`${this.h.event.seed}|land|${this.h.stage}`)); this.r(); this.r(); this.clear(); }
  /** Whatever is under way is over (a monarch has fallen, a stage begins). */
  clear() { this.wind = null; this.floodT = 0; this.water.setVisible(false); this.devil.setVisible(false); this.g.clear(); this.h.swarm.flood = null; for (const o of this.graves) o.t = 0; }

  /** Called while the horde comes. */
  due(dt: number, end: number) {
    const h = this.h;
    if (h.stage < 2 || h.boss || h.event.holding) return;
    if ((this.wait -= dt) > 0 || end - h.stageT < 5) return;
    this.wait = DANGERS.least + this.r() * (DANGERS.most - DANGERS.least); this.i++;
    this.strike(h.biome.danger);
  }

  /** The land's danger, laid round where the hero stands (the checks call it too). */
  strike(id: DangerId) {
    const h = this.h, z = h.hazards, hx = h.hero.x, hy = h.hero.y, r = this.r, T = DANGERS.tell, dmg = 9 * h.foeDmg, a = r() * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    this.come++;
    const mine = (o: Hazard, look = '') => { o.both = true; o.look = look; return o; };
    if (id === 'cinders') for (let i = 0; i < 5; i++) { const b = a + (i / 4) * Math.PI * 2, q = i ? 78 + r() * 46 : 0; mine(z.blast(hx + Math.cos(b) * q, hy + Math.sin(b) * q * 0.8, 34, T + i * 0.16, dmg, true), 'fall'); }
    else if (id === 'bricks') { const len = 460; mine(z.lane(hx - c * len / 2, hy - s * len / 2, c, s, len, 45, T + 0.1, 1.5, dmg * 1.3), 'bricks'); }
    else if (id === 'devil') { const o = mine(z.cloud(hx - c * 130, hy - s * 110, DEVIL.r, T, DEVIL.time, dmg * 0.7), 'devil'); o.vx = c * DEVIL.v; o.vy = s * DEVIL.v; this.wind = o; }
    else if (id === 'ice') for (let i = 0; i < 3; i++) mine(z.blast(hx + c * (i - 1) * 82, hy + s * (i - 1) * 74, 42, T + i * 0.2, dmg, false), 'ice').cold = 1.5;
    else if (id === 'spores') for (let i = 0; i < 3; i++) { const b = a + i * 2.1, q = i ? 92 + r() * 40 : 0; mine(z.cloud(hx + Math.cos(b) * q, hy + Math.sin(b) * q * 0.8, 40, T + i * 0.12, 6, dmg * 0.6)); }
    else if (id === 'slag') for (const k of [0.45, -0.75]) { const vx = Math.cos(a + k), vy = Math.sin(a + k); mine(z.lane(hx - vx * 230, hy - vy * 230, vx, vy, 460, 20, T + (k < 0 ? 0.35 : 0), 1, dmg * 1.2, true)); }
    else if (id === 'graves') for (let i = 0; i < GRAVES; i++) { const o = this.graves[i], b = a + (i / GRAVES) * Math.PI * 2, q = 72 + r() * 30; o.x = hx + Math.cos(b) * q; o.y = hy + Math.sin(b) * q * 0.85; o.t = T + 0.3 + i * 0.25; const m = z.grave(o.x, o.y, 20, o.t); m.look = 'grave'; }
    else if (id === 'water') { this.floodT = FLOOD.time + T; this.fx = hx + c * 40; this.fy = hy + s * 40; }
    else {
      // From a point he can walk round: its gap lies no farther along than the walk he has before it reaches him.
      const d = 118, far = ((T + 0.1 + (d - RING0) / RINGV) * 96 * 0.45) / d, o = z.ring(hx - c * d, hy - s * d, a + (r() < 0.5 ? -1 : 1) * Math.min(1.3, Math.PI / 4 + far * r()), Math.PI / 4, T + 0.1, dmg * 1.1);
      mine(o);
    }
    h.ui.toast(SAYS[id]);
    sfx(SOUND[id], { vol: 0.45 });
  }

  update(dt: number) {
    const h = this.h; this.clock += dt;
    if (h.boss && (this.wind || this.floodT > 0.6)) { this.floodT = Math.min(this.floodT, 0.6); if (this.wind) this.wind.dur = Math.min(this.wind.dur, Math.max(0, this.wind.t - this.wind.tell) + 0.4); }
    // The dust devil walks its way over the ground.
    const w = this.wind;
    if (w) {
      if (!w.alive || w.look !== 'devil') { this.wind = null; this.devil.setVisible(false); }
      else { const on = w.t >= w.tell, left = w.tell + w.dur - w.t; this.devil.setVisible(true).setFrame(Math.floor(this.clock * 12) % 4).setPosition(w.x, w.y + 6).setDepth(w.y + 6).setScale(1, on ? 1 : 0.2 + 0.8 * (w.t / w.tell)).setAlpha(on ? Math.min(1, left * 2) * 0.95 : 0.35 + 0.4 * (w.t / w.tell)); }
    }
    // The graves give up their dead, unless someone stands on them.
    for (const o of this.graves) if (o.t > 0 && (o.t -= dt) <= 0) {
      if ((h.hero.x - o.x) ** 2 + ((h.hero.y - o.y) / 0.8) ** 2 < 24 * 24) { sfx('stoneCrack', { vol: 0.4 }); h.arsenal.boom('vfx-impacts', 18, 6, o.x, o.y, 0.3, 0.4, 0xd0b8ff); continue; }
      for (let i = 0; i < 3; i++) h.rise(h.biome.foes[0], o.x + (i - 1) * 16, o.y + (i === 1 ? -8 : 4));
    }
    if (this.floodT > 0) this.flood(dt);
  }

  private flood(dt: number) {
    const h = this.h, T = DANGERS.tell, age = FLOOD.time + T - (this.floodT -= dt), up = Math.min(1, age / T), out = Math.min(1, Math.max(0, this.floodT) / 0.6), k = up * out, g = this.g.clear();
    if (this.floodT <= 0) { this.water.setVisible(false); h.swarm.flood = null; return; }
    this.water.setVisible(true).setPosition(this.fx, this.fy).setDisplaySize(2600, 2600 * 0.8).setAlpha(0.72 * k);
    // Its edge laps at the dry ground.
    const lap = Math.sin(this.clock * 2.2) * 4;
    g.lineStyle(5, 0x6fd8b4, 0.5 * k).strokeEllipse(this.fx, this.fy, FLOOD.r * 2 + lap, (FLOOD.r * 2 + lap) * 0.8, 64);
    g.lineStyle(2, 0xe0fff2, 0.85 * k).strokeEllipse(this.fx, this.fy, FLOOD.r * 2 - 6 + lap, (FLOOD.r * 2 - 6 + lap) * 0.8, 64);
    if (age >= T) h.swarm.flood = this.at(); else h.swarm.flood = null;
  }
  private readonly dry = { x: 0, y: 0, r: FLOOD.r };
  private at() { this.dry.x = this.fx; this.dry.y = this.fy; return this.dry; }
  /** Is (x, y) under the water? */
  wet(x: number, y: number) { const f = this.h.swarm.flood; return !!f && (x - f.x) ** 2 + ((y - f.y) / 0.8) ** 2 > f.r * f.r; }
}
