// The Horde's formations (the field's director). Between the trickle at the view's edge and the stage's event the host
// comes on as a body, every twelve to sixteen seconds: a rush down a marked lane, a wall of shields with archers behind
// it, two columns from opposite sides, a ring that rises with one gap, a flock on the wing, and from the second stage a
// standard-bearer with his band. Each is marked on the ground first and has its own way to be broken or left. `deal` is
// pure, so Today's Horde sends the same bodies in the same order to everyone. A land that has no foe of the kind a
// formation needs is not dealt it. Every foe comes from the same pool as the rest (foes.ts): nothing is created here.
import Phaser from 'phaser';
import { sfx } from '../../../../remnant/src/audio/audio';
import { BIOMES, FOES, stageTime, type FoeMode } from './defs';
import { rng } from './ground';
import type { Foe } from './foes';
import type { Horde } from '../../scenes/Horde';

export type WaveId = 'rush' | 'wall' | 'pincer' | 'ring' | 'banner' | 'flock';
export interface WavePlan { id: WaveId; /** Seconds since the one before (the first: since the stage began). */ gap: number; /** 0 to 1: which side, which way the gap lies, how the lane leans. */ turn: number }

/** The first formation of a stage, the time between two, how long the ground is marked, and the quiet before a monarch. */
export const WAVES = { first: 14, least: 12, most: 16, tell: 1.1, quiet: 6 };
/** No formation is more than this, and none brings the field above it. */
export const MOST = 34, FIELD = 230;
/** The rush: half its lane's width, how fast it runs and for how long. */
export const RUSH = { half: 60, speed: 130, time: 4 };
/** The ring: how far off it rises, and half the angle of its gap (70 degrees in all). */
export const RING = { r: 190, gap: (35 / 180) * Math.PI };

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** The land's foe of a kind: its fastest for a rush, its lightest otherwise; nothing if it has none. */
export function foeOf(foes: string[], mode: FoeMode): string | null {
  let best: string | null = null;
  for (const id of foes) {
    const k = FOES[id];
    if (k.mode !== mode) continue;
    if (!best || (mode === 'lunge' ? k.speed > FOES[best].speed : k.hp < FOES[best].hp)) best = id;
  }
  return best;
}

/** The formations a land can send at a stage. */
export function wavesOf(stage: number, foes: string[]): WaveId[] {
  const out: WaveId[] = ['pincer', 'ring'];
  if (foeOf(foes, 'lunge')) out.push('rush');
  if (foeOf(foes, 'tank')) out.push('wall');
  if (foeOf(foes, 'drift')) out.push('flock');
  if (stage >= 2) out.push('banner');
  return out;
}

/** The `i`th formation of a stage under `seed`: never the one before it again, nor (with four or more to choose from) the one before that. */
export function deal(seed: string, stage: number, i: number, foes: string[] = BIOMES[(stage - 1) % BIOMES.length].foes): WavePlan {
  const all = wavesOf(stage, foes), r = rng(hash(`${seed}|wave|${stage}`));
  r(); r();
  let last: WaveId | '' = '', before: WaveId | '' = '';
  for (let n = 0; ; n++) {
    const can = all.filter((id) => id !== last && (all.length < 4 || id !== before)), id = can[Math.min(can.length - 1, Math.floor(r() * can.length))];
    const gap = n ? WAVES.least + r() * (WAVES.most - WAVES.least) : WAVES.first, turn = r();
    if (n >= i) return { id, gap, turn };
    before = last; last = id;
  }
}

const SAYS: Record<WaveId, string> = { rush: 'They charge!', wall: 'A wall of shields', pincer: 'From both sides!', ring: 'They close round you · find the gap', banner: 'Strike the standard-bearer', flock: 'A flock on the wing' };
/** What answers a broken body: how many shields must fall, and how long the rest falter. */
const BREAK = 5, FALTER = 2, STAGGER = 2.5;
/** Bodies on the field at once that still have a leader or a line to break. */
const BANDS = 4;
interface Band { id: number; kind: WaveId; fell: number; bearer: Foe | null; pole: Phaser.GameObjects.Image }

export class Waves {
  private i = 0;
  private wait: number = WAVES.first;
  private plan: WavePlan | null = null;
  private tell = 0;
  private serial = 0;
  private bands: Band[] = [];
  /** Where the marked one enters, and the way it goes. */
  private x = 0; private y = 0; private dx = 1; private dy = 0;
  /** Where the hero stood when the ground was marked. */
  private cx = 0; private cy = 0;
  /** What has come this stage, for the checks. */
  readonly seen: WaveId[] = [];

  constructor(private h: Horde) {
    if (!h.textures.exists('hz-banner')) {
      const t = h.textures.createCanvas('hz-banner', 14, 34)!, g = t.getContext(), P = (c: string, x: number, y: number, w = 1, q = 1) => { g.fillStyle = c; g.fillRect(x, y, w, q); };
      // A pole with a gilded head, and a torn red cloth with a pale beast's eye on it.
      P('#17120f', 1, 0, 4, 34); P('#8a6038', 2, 3, 2, 31); P('#c08a50', 2, 3, 1, 31); P('#ffe6a0', 2, 0, 2, 3); P('#e2b85a', 1, 2, 4, 1);
      P('#17120f', 4, 4, 10, 17); P('#a8242c', 4, 5, 9, 14); P('#d8484a', 4, 5, 9, 2); P('#741420', 11, 7, 2, 12);
      for (const [x, d] of [[4, 2], [6, 0], [8, 3], [10, 1], [12, 2]]) g.clearRect(x, 17 + d, 2, 6);
      P('#f3e6c8', 6, 10, 5, 3); P('#17120f', 8, 10, 1, 3); P('#f3e6c8', 7, 9, 3, 5); P('#17120f', 8, 10, 1, 3);
      t.refresh();
    }
    for (let i = 0; i < BANDS; i++) this.bands.push({ id: 0, kind: 'rush', fell: 0, bearer: null, pole: h.wl(h.add.image(0, 0, 'hz-banner').setOrigin(0.2, 1).setVisible(false)) });
  }

  /** A stage begins: its formations are dealt afresh. */
  stage() {
    this.i = 0; this.wait = WAVES.first; this.plan = null; this.tell = 0; this.seen.length = 0;
    for (const b of this.bands) { b.id = 0; b.bearer = null; b.pole.setVisible(false); }
  }

  /** What comes next, and in how long (for the checks). */
  get next() { return { ...deal(this.h.event.seed, this.h.stage, this.i, this.h.biome.foes), wait: this.wait }; }

  /** Called while the horde comes; `end` is the second the monarch arrives. */
  update(dt: number, end: number = stageTime(this.h.stage)) {
    const h = this.h;
    if (this.plan) { if ((this.tell -= dt) <= 0) this.come(); return; }
    // None with a monarch, in the last breath before one, or while the altar's ring is held (the horde presses in there anyway).
    if (h.boss || end - h.stageT < WAVES.quiet || h.event.holding) return;
    if ((this.wait -= dt) > 0) return;
    if (h.swarm.count > FIELD - 24) { this.wait = 3; return; }
    this.mark(deal(h.event.seed, h.stage, this.i, h.biome.foes));
  }

  /** Mark the ground where `plan` will come (the checks call it themselves too). */
  mark(plan: WavePlan) {
    const h = this.h, hero = h.hero, s = h.span, z = h.hazards, side = plan.turn < 0.5 ? -1 : 1, lean = (((plan.turn * 7) % 1) - 0.5) * 0.4, upright = s.h > s.w;
    this.plan = plan; this.tell = WAVES.tell; this.i++; this.seen.push(plan.id);
    this.wait = deal(h.event.seed, h.stage, this.i, h.biome.foes).gap;
    // They come in over the nearer pair of the screen's edges, leaning a little.
    const a = upright ? (side < 0 ? 0 : Math.PI) + lean : (side < 0 ? Math.PI / 2 : -Math.PI / 2) + lean, off = Math.min(s.w, s.h) / 2 + 26;
    this.dx = Math.cos(a); this.dy = Math.sin(a);
    this.cx = hero.x; this.cy = hero.y;
    this.x = hero.x - this.dx * off; this.y = hero.y - this.dy * off;
    if (plan.id === 'rush') z.lane(this.x, this.y, this.dx, this.dy, off * 2, RUSH.half, WAVES.tell, (off * 2) / RUSH.speed, 0).soft = true;
    else if (plan.id === 'wall') z.lane(this.x, this.y, this.dx, this.dy, 74, 9 * 13, WAVES.tell, 0.5, 0).soft = true;
    else if (plan.id === 'banner') z.lane(this.x, this.y, this.dx, this.dy, 86, 44, WAVES.tell, 0.5, 0).soft = true;
    else if (plan.id === 'flock') z.lane(this.x, this.y, this.dx, this.dy, 74, 70, WAVES.tell, 0.5, 0).soft = true;
    else if (plan.id === 'pincer') for (const k of [-1, 1]) z.lane(hero.x + this.dx * off * k, hero.y + this.dy * off * k, -this.dx * k, -this.dy * k, 86, 26, WAVES.tell, 0.5, 0).soft = true;
    else { this.x = hero.x; this.y = hero.y; z.gap(hero.x, hero.y, RING.r, plan.turn * Math.PI * 2 - Math.PI, RING.gap, WAVES.tell); }
    h.ui.toast(SAYS[plan.id]);
    sfx(plan.id === 'rush' || plan.id === 'flock' ? 'howl' : 'horn', { vol: 0.35 });
  }

  private band(kind: WaveId) {
    // The oldest band gives way if every one still stands.
    let b = this.bands[0];
    for (const o of this.bands) if (o.id < b.id) b = o;
    b.id = ++this.serial; b.kind = kind; b.fell = 0; b.bearer = null; b.pole.setVisible(false);
    return b;
  }

  /** One foe of the body, `ahead` along its way and `aside` across it from where it enters. */
  private put(id: string, ahead: number, aside: number, band: number, speed = 0, time = 0, elite = false) {
    const f = this.h.spawnFoe(this.x + this.dx * ahead - this.dy * aside, this.y + this.dy * ahead + this.dx * aside, id, elite);
    if (!f) return null;
    f.band = band; f.mdx = this.dx; f.mdy = this.dy; f.mt = time; f.mv = speed; f.face = this.dx >= 0 ? 1 : -1;
    // A body has no stragglers of the caravan's.
    f.hunts = false;
    return f;
  }

  private come() {
    const h = this.h, foes = h.biome.foes, { id, turn } = this.plan!, more = 2 * (h.stage - 1), n = (base: number) => Math.min(MOST, base + more);
    this.plan = null;
    if (id === 'rush') {
      const k = foeOf(foes, 'lunge') ?? foes[0], total = n(18), across = Math.ceil(total / 3);
      for (let i = 0; i < total; i++) { const row = Math.floor(i / across); this.put(k, -row * 34 - (i % 2) * 9, ((i % across) - (across - 1) / 2 + (row % 2 ? 0.25 : -0.25)) * ((RUSH.half * 2 - 18) / across), 0, RUSH.speed, RUSH.time); }
      h.shake(0.003, 500);
    } else if (id === 'wall') {
      const b = this.band('wall').id, line = Math.min(13, 9 + (h.stage - 1)), k = foeOf(foes, 'tank') ?? foes[0], bow = foeOf(foes, 'ranged') ?? foes[0], rear = Math.min(MOST - line, 6 + (h.stage - 1));
      for (let i = 0; i < line; i++) this.put(k, 0, (i - (line - 1) / 2) * 26, b, 30, 11);
      for (let i = 0; i < rear; i++) this.put(bow, -46, (i - (rear - 1) / 2) * 34, 0, 30, 5);
    } else if (id === 'pincer') {
      const each = Math.floor(n(18) / 2), k = foes[0];
      for (let side = 0; side < 2; side++) {
        for (let i = 0; i < each; i++) this.put(k, -Math.floor(i / 2) * 20, (i % 2 ? 11 : -11), 0, 70, 2.2);
        this.x = this.cx * 2 - this.x; this.y = this.cy * 2 - this.y; this.dx *= -1; this.dy *= -1;
      }
    } else if (id === 'ring') {
      const total = n(14), a0 = turn * Math.PI * 2 - Math.PI + RING.gap, sweep = Math.PI * 2 - RING.gap * 2;
      for (let i = 0; i < total; i++) { const a = a0 + ((i + 0.5) / total) * sweep; h.rise(foes[0], this.x + Math.cos(a) * RING.r, this.y + Math.sin(a) * RING.r); }
    } else if (id === 'flock') {
      const total = Math.min(MOST, 24 + more), k = foeOf(foes, 'drift') ?? foes[0];
      for (let i = 0; i < total; i++) { const f = this.put(k, -Math.floor(i / 3) * 30 - (i % 3 === 1 ? 0 : 12), ((i % 3) - 1) * 30, 0, 84, 6); if (f) { f.ms = 135; f.mp = Math.floor(i / 3) * 0.85; } }
    } else {
      const b = this.band('banner'), heavy = foes.slice(2).filter((f) => FOES[f].mode !== 'ranged'), lead = heavy[Math.floor(turn * 977) % Math.max(1, heavy.length)] ?? foes[2], total = n(12);
      b.bearer = this.put(lead, 30, 0, b.id, 0, 0, true);
      if (b.bearer) b.bearer.speed *= 1.25;
      for (let i = 0; i < total; i++) { const f = this.put(i % 4 === 3 ? foes[1] : foes[0], -Math.floor(i / 5) * 24, ((i % 5) - 2) * 24, b.id); if (f) f.speed *= 1.25; }
    }
  }

  /** A foe has fallen: a wall that has lost five shields falters, and a band whose bearer is down is staggered. */
  fell(f: Foe) {
    if (!f.band) return;
    const b = this.bands.find((o) => o.id === f.band);
    if (!b) return;
    if (b.bearer === f) {
      b.bearer = null; b.pole.setVisible(false);
      this.falter(b.id, STAGGER, 0.05, 1);
      this.h.ui.toast('Their standard is down'); sfx('wallBreak', { vol: 0.5 });
      this.h.arsenal.boom('vfx-impacts', 18, 6, f.x, f.y, 0.35, 0.7, 0xffb0a0);
    } else if (b.kind === 'wall' && ++b.fell === BREAK) {
      this.falter(b.id, FALTER, 0.35, 0);
      this.h.ui.toast('The wall is broken'); sfx('wallBreak', { vol: 0.5 });
    }
  }
  private falter(id: number, sec: number, k: number, more: number) {
    for (const f of this.h.swarm.list) if (f.alive && f.band === id) { f.slowT = sec; f.slowK = k; f.mt = 0; f.more = more; }
  }

  /** The standards stand over their bearers. */
  draw() {
    for (const b of this.bands) {
      const f = b.bearer;
      if (!f) continue;
      if (!f.alive || f.band !== b.id) { b.bearer = null; b.pole.setVisible(false); continue; }
      b.pole.setVisible(true).setPosition(Math.round(f.x) - f.face * 10, Math.round(f.y - f.img.scaleY * 26)).setFlipX(f.face < 0).setOrigin(f.face < 0 ? 0.8 : 0.2, 1).setRotation(Math.sin(f.animT * 5) * 0.06).setDepth(f.y + 0.5).setScale(1.7);
    }
  }
}
