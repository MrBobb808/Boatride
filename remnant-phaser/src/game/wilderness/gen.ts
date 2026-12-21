/**
 * The Wilderness (POLISH_PLAN §22 phase 2): a run's rooms, made when it begins and gone when it ends. Each fight room
 * is stitched from short chunks (flat ground, a step, a shallow pit, one-way ledges, a pillar) that a plain jump can
 * always cross: a step is at most three tiles, a pit three wide and never deeper than a jump out. The art is the
 * chapters' own, chosen by biome; nothing here is any other game's.
 */
import { MapBuilder, type Biome, type EnemyKind, type EntDef, type RoomDef } from '../../../../remnant/src/game/tiles';

/** A land of the run: a chapter's look and its foes. The names are the wildernesses of Exodus and Numbers. */
export interface Land { id: string; name: string; biome: Biome; music: string; foes: EnemyKind[]; fliers: EnemyKind[]; interior: boolean; dark: number; weather?: RoomDef['weather']; seed: number }

/** Three tiers, one land from each per run, in order. */
export const LANDS: Land[][] = [
  [
    { id: 'shur', name: 'The Wilderness of Shur', biome: 'village', music: 'village', foes: ['husk', 'hound', 'archer'], fliers: ['wisp'], interior: false, dark: 0.2, weather: 'ash', seed: 101 },
    { id: 'kadesh', name: 'The Wilderness of Kadesh', biome: 'plain', music: 'shinar', foes: ['husk', 'archer', 'brute', 'bulwark'], fliers: ['wisp'], interior: false, dark: 0.1, weather: 'dust', seed: 211 },
    { id: 'sin', name: 'The Wilderness of Sin', biome: 'valley', music: 'valley', foes: ['soldier', 'husk', 'hound', 'brute'], fliers: ['drone'], interior: false, dark: 0.25, weather: 'dust', seed: 307 },
  ],
  [
    { id: 'paran', name: 'The Wilderness of Paran', biome: 'dura', music: 'dura', foes: ['lion', 'priest', 'knight', 'brute'], fliers: ['drone'], interior: false, dark: 0.1, weather: 'dust', seed: 401 },
    { id: 'zin', name: 'The Wilderness of Zin', biome: 'hunt', music: 'hunt', foes: ['stalker', 'hound', 'archer', 'knight'], fliers: ['wisp'], interior: false, dark: 0.35, weather: 'motes', seed: 700 },
    { id: 'sinai', name: 'The Wilderness of Sinai', biome: 'plague', music: 'plague', foes: ['carrier', 'husk', 'soldier', 'bulwark'], fliers: ['drone'], interior: false, dark: 0.4, weather: 'drips', seed: 800 },
  ],
  [
    { id: 'etham', name: 'The Wilderness of Etham', biome: 'cinders', music: 'cinders', foes: ['golem', 'brute', 'priest', 'knight'], fliers: ['gale'], interior: true, dark: 0.45, weather: 'embers', seed: 900 },
    { id: 'redsea', name: 'By the Red Sea', biome: 'grecia', music: 'grecia', foes: ['undying', 'knight', 'bulwark', 'archer'], fliers: ['gale'], interior: false, dark: 0.3, weather: 'rain', seed: 1000 },
    { id: 'rephidim', name: 'Rephidim', biome: 'unwalled', music: 'village', foes: ['rider', 'standard', 'sapper', 'knight'], fliers: ['gale'], interior: false, dark: 0.2, weather: 'dust', seed: 1401 },
  ],
];

/** A small seeded random (mulberry32): the same seed makes the same run. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)), pick: <T>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)] };
}
type Rng = ReturnType<typeof rng>;

export const H = 22;
/** The ground's highest and lowest rows (feet stand on top of the row). */
const TOP = 14, BASE = 18;
export const MAX_STEP = 3, PIT_W = 3;

function frame(land: Land, id: string, name: string, w: number, rows: string[], spawnFeet: number, next: string | null, ents: EntDef[], seed: number): RoomDef {
  return {
    id, name, region: land.name, biome: land.biome, w, h: H, rows, music: land.music, dark: land.dark, weather: land.weather,
    map: { x: 0, y: 0 }, seed, interior: land.interior,
    spawns: { left: { x: 3, y: spawnFeet, face: 1 } },
    exits: next ? [{ x: w - 1, y: 0, w: 1, h: H, to: next, spawn: 'left' }] : [],
    ents,
  };
}

/** The ground's top row for each column, and the tiles to lay. */
function layGround(b: MapBuilder, ground: number[], spikes: number[]) {
  for (let x = 0; x < ground.length; x++) b.rect(x, ground[x], 1, H - ground[x]);
  for (const x of spikes) b.rect(x, ground[x] - 1, 1, 1, '^');
}

/** One fight room of the run, `depth` rooms in (0 first). */
export function fightRoom(r: Rng, land: Land, depth: number, id: string, next: string, label: string): RoomDef {
  const w = 64 + r.int(0, 3) * 8;
  const b = new MapBuilder(w, H);
  if (land.interior) b.rect(0, 0, w, 2);
  const ground: number[] = new Array(w).fill(BASE);
  const spikes: number[] = [];
  const ledges: { x: number; y: number; w: number }[] = [];
  let g = BASE, x = 0;
  const flat = (n: number) => { for (let i = 0; i < n && x < w; i++) ground[x++] = g; };
  flat(10);
  while (x < w - 10) {
    const kind = r.pick(['flat', 'step', 'step', 'pit', 'ledges', 'ledges', 'pillar'] as const);
    if (kind === 'step') {
      const up = g > TOP && (g === BASE || r.next() < 0.5);
      g = Math.max(TOP, Math.min(BASE, g + (up ? -r.int(1, MAX_STEP) : r.int(1, MAX_STEP))));
      flat(r.int(6, 10));
    } else if (kind === 'pit' && g === BASE) {
      // A shallow pit, only in the lowest ground: three wide, spikes at its foot, three tiles out (a jump clears four).
      flat(2);
      for (let i = 0; i < PIT_W && x < w; i++) { ground[x] = 21; spikes.push(x); x++; }
      flat(3);
    } else if (kind === 'ledges') {
      const x0 = x, n = r.int(8, 12);
      flat(n);
      const lw = r.int(4, 6), lx = x0 + r.int(1, Math.max(1, n - lw - 1));
      ledges.push({ x: lx, y: g - 4, w: lw });
      if (g - 8 >= 4 && r.next() < 0.5) ledges.push({ x: lx + r.int(-2, 2), y: g - 8, w: r.int(3, 5) });
    } else if (kind === 'pillar') {
      flat(3);
      const ph = r.int(2, MAX_STEP), x0 = x;
      g -= ph; flat(2); g += ph;
      for (let i = x0; i < x0 + 2 && i < w; i++) ground[i] = Math.max(TOP - 1, ground[i]);
      flat(4);
    } else flat(r.int(6, 10));
  }
  while (x < w) ground[x++] = g;
  // The left wall: the run goes one way.
  b.rect(0, land.interior ? 2 : 0, 2, H);
  layGround(b, ground, spikes);
  for (const l of ledges) b.plat(l.x, l.y, l.w);
  // Foes on level ground, a third more for each land passed, fliers above.
  const ents: EntDef[] = [];
  const level = (cx: number) => ground[cx - 1] === ground[cx] && ground[cx + 1] === ground[cx] && ground[cx] < 21;
  const n = Math.min(9, 3 + Math.floor(depth / 2) + r.int(0, 2));
  for (let i = 0, tries = 0; i < n && tries < 80; tries++) {
    const cx = r.int(16, w - 8);
    if (!level(cx)) continue;
    const flier = r.next() < 0.22;
    ents.push({ t: 'enemy', k: flier ? r.pick(land.fliers) : r.pick(land.foes), x: cx, y: flier ? ground[cx] - 5 : ground[cx], face: -1 });
    i++;
  }
  if (land.dark > 0.3) for (let lx = 12; lx < w - 6; lx += 18) ents.push({ t: 'light', k: 'glow', x: lx, y: ground[lx] - 3, r: 90, c: '#ffd9a0' });
  return frame(land, id, label, w, b.rows(), ground[3], next, ents, land.seed + depth);
}

/** A rest between lands: level ground, a warm light, and the way on. */
export function restRoom(land: Land, id: string, next: string): RoomDef {
  const w = 40, b = new MapBuilder(w, H);
  if (land.interior) b.rect(0, 0, w, 2);
  b.rect(0, land.interior ? 2 : 0, 2, H);
  b.rect(0, BASE, w, H - BASE);
  const ents: EntDef[] = [
    { t: 'light', k: 'glow', x: 20, y: BASE - 2, r: 140, c: '#ffe6a8' },
    { t: 'light', k: 'lantern', x: 14, y: BASE - 4 },
    { t: 'light', k: 'lantern', x: 26, y: BASE - 4 },
  ];
  return frame(land, id, 'A Well in the Wilderness', w, b.rows(), BASE, next, ents, land.seed + 50);
}

/** The last room: an arena the size the Boss Rush expects (floor at row 18, the boss rising at tile 36). */
export function bossRoom(land: Land, id: string): RoomDef {
  const w = 56, b = new MapBuilder(w, H);
  b.rect(0, 0, w, 2);
  b.rect(0, BASE, w, H - BASE);
  b.rect(0, 2, 2, BASE - 2).rect(54, 2, 2, BASE - 2);
  b.plat(12, 13, 8).plat(36, 13, 8).plat(24, 9, 8);
  const ents: EntDef[] = [
    { t: 'light', k: 'brazier', x: 6, y: 8 },
    { t: 'light', k: 'brazier', x: 50, y: 8 },
    { t: 'light', k: 'glow', x: 28, y: 14, r: 120, c: '#ffe6a8' },
  ];
  return frame({ ...land, interior: true }, id, 'The Morning Gate', w, b.rows(), BASE, null, ents, land.seed + 99);
}

export type Stop = 'fight' | 'rest' | 'boss';
export interface Plan { ids: string[]; stops: Stop[]; lands: Land[]; rooms: RoomDef[] }

/** A whole run: three lands of three fights, a well after each, then the Morning Gate. */
export function planRun(seed: number, prefix = 'wild_'): Plan {
  const r = rng(seed);
  const lands = LANDS.map((tier) => r.pick(tier));
  const stops: Stop[] = [], landOf: Land[] = [];
  for (const land of lands) { for (let i = 0; i < 3; i++) { stops.push('fight'); landOf.push(land); } stops.push('rest'); landOf.push(land); }
  stops.push('boss'); landOf.push(lands[2]);
  const ids = stops.map((_, i) => `${prefix}${seed.toString(36)}_${i}`);
  let fights = 0;
  const rooms = stops.map((s, i) => {
    const next = ids[i + 1] ?? null;
    if (s === 'rest') return restRoom(landOf[i], ids[i], next!);
    if (s === 'boss') return bossRoom(landOf[i], ids[i]);
    const label = `${landOf[i].name} · ${(fights % 3) + 1} of 3`;
    return fightRoom(r, landOf[i], fights++, ids[i], next!, label);
  });
  return { ids, stops, lands: landOf, rooms };
}
