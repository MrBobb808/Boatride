/**
 * The Wilderness (POLISH_PLAN §22 phases 2 and 5): a run's rooms, made when it begins and gone when it ends. Each
 * fight room is stitched from short chunks (flat ground, a step, a shallow pit, one-way ledges, a pillar) that a plain
 * jump can always cross: a step is at most three tiles, a pit three wide and never deeper than a jump out. A land is a
 * fight whose far end stands at two doors (a FORK: one on the ground, one on a shelf two plain jumps up), the room
 * chosen (an Elite Den, a Cursed Altar or a Passage), its guardian, and a well. The art is the chapters' own, chosen by
 * biome; nothing here is any other game's.
 */
import { MapBuilder, type Biome, type EnemyKind, type EntDef, type RoomDef } from '../../../../remnant/src/game/tiles';

/** A land of the run: a chapter's look and its foes. The names are the wildernesses of Exodus and Numbers. */
export interface Land { id: string; name: string; biome: Biome; music: string; foes: EnemyKind[]; fliers: EnemyKind[]; interior: boolean; dark: number; weather?: RoomDef['weather']; seed: number;
  /** The land's guardian (guardian.ts): which of its foes, and its name. */
  guardian: { k: EnemyKind; name: string } }

/** Three tiers, one land from each per run, in order. */
export const LANDS: Land[][] = [
  [
    { id: 'shur', name: 'The Wilderness of Shur', biome: 'village', music: 'village', foes: ['husk', 'hound', 'archer'], fliers: ['wisp'], interior: false, dark: 0.2, weather: 'ash', seed: 101, guardian: { k: 'hound', name: 'The Great Hound of Shur' } },
    { id: 'kadesh', name: 'The Wilderness of Kadesh', biome: 'plain', music: 'shinar', foes: ['husk', 'archer', 'brute', 'bulwark'], fliers: ['wisp'], interior: false, dark: 0.1, weather: 'dust', seed: 211, guardian: { k: 'brute', name: 'The Ironbound of Kadesh' } },
    { id: 'sin', name: 'The Wilderness of Sin', biome: 'valley', music: 'valley', foes: ['soldier', 'husk', 'hound', 'brute'], fliers: ['drone'], interior: false, dark: 0.25, weather: 'dust', seed: 307, guardian: { k: 'soldier', name: 'The Locust Captain of Sin' } },
  ],
  [
    { id: 'paran', name: 'The Wilderness of Paran', biome: 'dura', music: 'dura', foes: ['lion', 'priest', 'knight', 'brute'], fliers: ['drone'], interior: false, dark: 0.1, weather: 'dust', seed: 401, guardian: { k: 'lion', name: 'The Brazen Lion of Paran' } },
    { id: 'zin', name: 'The Wilderness of Zin', biome: 'hunt', music: 'hunt', foes: ['stalker', 'hound', 'archer', 'knight'], fliers: ['wisp'], interior: false, dark: 0.35, weather: 'motes', seed: 700, guardian: { k: 'stalker', name: 'The Antlered One of Zin' } },
    { id: 'sinai', name: 'The Wilderness of Sinai', biome: 'plague', music: 'plague', foes: ['carrier', 'husk', 'soldier', 'bulwark'], fliers: ['drone'], interior: false, dark: 0.4, weather: 'drips', seed: 800, guardian: { k: 'carrier', name: 'The Swarm-Mother of Sinai' } },
  ],
  [
    { id: 'etham', name: 'The Wilderness of Etham', biome: 'cinders', music: 'cinders', foes: ['golem', 'brute', 'priest', 'knight'], fliers: ['gale'], interior: true, dark: 0.45, weather: 'embers', seed: 900, guardian: { k: 'golem', name: 'The Slag Giant of Etham' } },
    { id: 'redsea', name: 'By the Red Sea', biome: 'grecia', music: 'grecia', foes: ['undying', 'knight', 'bulwark', 'archer'], fliers: ['gale'], interior: false, dark: 0.3, weather: 'rain', seed: 1000, guardian: { k: 'undying', name: 'The Undying of the Red Sea' } },
    { id: 'rephidim', name: 'Rephidim', biome: 'unwalled', music: 'village', foes: ['rider', 'standard', 'sapper', 'knight'], fliers: ['gale'], interior: false, dark: 0.2, weather: 'dust', seed: 1401, guardian: { k: 'rider', name: 'The Horseman of Rephidim' } },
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
const TOP = 14;
export const BASE = 18;
export const MAX_STEP = 3, PIT_W = 3;

type Exits = { x: number; y: number; w: number; h: number; to: string; spawn: string }[];
function frame(land: Land, id: string, name: string, w: number, rows: string[], spawnFeet: number, next: string | null | Exits, ents: EntDef[], seed: number): RoomDef {
  return {
    id, name, region: land.name, biome: land.biome, w, h: H, rows, music: land.music, dark: land.dark, weather: land.weather,
    map: { x: 0, y: 0 }, seed, interior: land.interior,
    spawns: { left: { x: 3, y: spawnFeet, face: 1 } },
    exits: Array.isArray(next) ? next : next ? [{ x: w - 1, y: 0, w: 1, h: H, to: next, spawn: 'left' }] : [],
    ents,
  };
}

/** The ground's top row for each column, and the tiles to lay. */
function layGround(b: MapBuilder, ground: number[], spikes: number[]) {
  for (let x = 0; x < ground.length; x++) b.rect(x, ground[x], 1, H - ground[x]);
  for (const x of spikes) b.rect(x, ground[x] - 1, 1, 1, '^');
}

/** The fork's end, in tiles: level ground, a step ledge three tiles up and a shelf three more, a door on each against
 * a wall (`wall` tiles thick, so on a phone the doors stand clear of the buttons in the corner). */
export const FORK = { tail: 30, step: 4, stepW: 5, shelf: 9, rise: 3, wall: 11 } as const;

/** A chest or an altar stands this many tiles from the room's right edge. */
const PRIZE = 13;

/** What a fight room holds besides its ground: how many foes (null for the depth's own number), how many of them
 * elites, the two rooms its fork leads to, and whether its foes keep clear of a chest or an altar at the far end. */
export interface FightOpts { foes?: number | null; elites?: number; fork?: [string, string]; prize?: boolean }

/** How many foes a fight of this depth holds before the seed adds up to two. */
export const foesAt = (depth: number) => 3 + Math.floor(depth / 2);

/** One fight room of the run, `depth` rooms in (0 first). */
export function fightRoom(r: Rng, land: Land, depth: number, id: string, next: string, label: string, o: FightOpts = {}): RoomDef {
  const tail = o.fork ? FORK.tail : 0;
  // A fork's level end holds no foes, so its room is longer for it.
  const w = 64 + r.int(0, 3) * 8 + (tail ? 16 : 0), body = w - tail;
  const b = new MapBuilder(w, H);
  if (land.interior) b.rect(0, 0, w, 2);
  const ground: number[] = new Array(w).fill(BASE);
  const spikes: number[] = [];
  const ledges: { x: number; y: number; w: number }[] = [];
  let g = BASE, x = 0;
  const flat = (n: number) => { for (let i = 0; i < n && x < body; i++) ground[x++] = g; };
  flat(10);
  // Before a fork the ground comes back down in steps, so both doors stand in view from the same level; before a prize
  // the last fourteen tiles are level, so it too stands clear of a phone's buttons.
  const end = body - (o.fork ? 20 : o.prize ? 26 : 10);
  while (x < end) {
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
  if (o.fork) { while (g < BASE) { g = Math.min(BASE, g + MAX_STEP); flat(3); } }
  while (x < w) ground[x++] = g;
  // The left wall: the run goes one way.
  b.rect(0, land.interior ? 2 : 0, 2, H);
  layGround(b, ground, spikes);
  for (const l of ledges) if (!o.fork || l.x + l.w < body - 2) b.plat(l.x, l.y, l.w);
  let exits: string | Exits = next;
  if (o.fork) {
    const top = BASE - FORK.rise * 2;
    b.plat(body + FORK.step, BASE - FORK.rise, FORK.stepW);
    b.rect(body + FORK.shelf, top, w - body - FORK.shelf, 1);
    b.rect(w - FORK.wall, 0, FORK.wall, H);
    const door = w - FORK.wall - 1;
    exits = [{ x: door, y: top + 1, w: 1, h: BASE - top - 1, to: o.fork[0], spawn: 'left' }, { x: door, y: 0, w: 1, h: top, to: o.fork[1], spawn: 'left' }];
  }
  // Foes on level ground, a third more for each land passed, fliers above. The elites come first, the nearer the far
  // end, and never from the air.
  const ents: EntDef[] = [];
  const level = (cx: number) => ground[cx - 1] === ground[cx] && ground[cx + 1] === ground[cx] && ground[cx] < 21;
  const more = r.int(0, 2), n = Math.min(9, o.foes ?? foesAt(depth) + more), elites = o.elites ?? 0;
  const far = (o.fork ? body - 4 : o.prize ? w - 18 : w - 8);
  for (let i = 0, tries = 0; i < n && tries < 120; tries++) {
    const elite = i < elites;
    const cx = r.int(elite ? Math.floor(w * 0.5) : 16, far);
    if (!level(cx)) continue;
    const flier = r.next() < 0.22 && !elite;
    ents.push({ t: 'enemy', k: flier ? r.pick(land.fliers) : r.pick(land.foes), x: cx, y: flier ? ground[cx] - 5 : ground[cx], face: -1, ...(elite ? { elite: `wild_elite_${i}` } : {}) });
    i++;
  }
  if (land.dark > 0.3) for (let lx = 12; lx < w - 6; lx += 18) ents.push({ t: 'light', k: 'glow', x: lx, y: ground[lx] - 3, r: 90, c: '#ffd9a0' });
  if (o.fork) for (const y of [BASE - 3, BASE - FORK.rise * 2 - 3]) ents.push({ t: 'light', k: 'glow', x: w - FORK.wall - 2, y, r: 80, c: '#ffe6a8' });
  if (o.prize) ents.push({ t: 'light', k: 'glow', x: w - PRIZE, y: g - 2, r: 80, c: '#ffd9a0' });
  return frame(land, id, label, w, b.rows(), ground[3], exits, ents, land.seed + depth);
}

/** Where the Den's chest and the Cursed Altar stand: on the last level ground (tiles). */
export const prizeAt = (room: RoomDef) => { const x = room.w - PRIZE; let y = 2; while (y < room.h && !'#B'.includes(room.rows[y][x])) y++; return { x, y }; };

/** The Passage's lines, in tiles from the left and the right wall: the time is taken between them. */
export const START_X = 6, FINISH = 9;
/** A vent of fire in the floor (timed: it warns, then burns), and a wafer of manna on the way. */
export interface PassageDef { vents: { x: number; y: number; phase: number }[]; manna: { x: number; y: number }[] }

/**
 * A Passage: no foes, and ground made for moving: spiked pits three wide, stepping stones over spikes, planks over a
 * trench, a climb, vents of fire that warn before they burn. Every footing is within a plain jump of the last (three
 * tiles across, three up), and whoever falls in can always jump out forward (a foot three tiles below what is ahead).
 */
export function passageRoom(r: Rng, land: Land, depth: number, id: string, next: string, label: string): { room: RoomDef; def: PassageDef } {
  const long = 104 + r.int(0, 2) * 8;
  const ground: number[] = [], spikes: number[] = [], planks: { x: number; y: number; w: number }[] = [];
  const def: PassageDef = { vents: [], manna: [] };
  const g = BASE;
  const flat = (n: number, at: number = g) => { for (let i = 0; i < n; i++) ground.push(at); };
  /** A gap before footing at row `ahead`: spikes at a foot a plain jump below it. */
  const gap = (n: number, ahead: number) => { for (let i = 0; i < n; i++) { spikes.push(ground.length); ground.push(Math.min(21, ahead + 3)); } };
  const manna = (dx: number, y: number) => def.manna.push({ x: ground.length + dx, y });
  flat(10);
  const deck: ('pits' | 'stones' | 'planks' | 'fire' | 'climb')[] = [];
  let prev = '';
  while (ground.length < long - 34) {
    if (!deck.length) { deck.push('pits', 'stones', 'planks', 'fire', 'climb'); for (let i = deck.length - 1; i > 0; i--) { const j = r.int(0, i); [deck[i], deck[j]] = [deck[j], deck[i]]; } if (deck[deck.length - 1] === prev) deck.reverse(); }
    const k = (prev = deck.pop()!) as (typeof deck)[number];
    if (k === 'pits') {
      for (let i = r.int(2, 3); i > 0; i--) { manna(1, g - 5); gap(PIT_W, g); flat(4); }
    } else if (k === 'stones') {
      // Stones two or three wide, up to two rows above or below the last.
      let at = g;
      for (let i = r.int(3, 4); i > 0; i--) { at = Math.max(TOP, Math.min(BASE, at + r.pick([-2, -1, 1, -2]))); gap(r.int(2, 3), at); manna(1, at - 2); flat(r.int(2, 3), at); }
      while (at < BASE) { at = Math.min(BASE, at + 3); flat(2, at); }
      flat(3);
    } else if (k === 'planks') {
      // A trench of spikes with planks over it: jump from plank to plank, or fall and climb out ahead.
      const x0 = ground.length, n = r.int(3, 4);
      for (let i = 0; i < n; i++) { const px = x0 + 2 + i * 5, py = g - (i % 2 ? 2 : 1); planks.push({ x: px, y: py, w: 3 }); def.manna.push({ x: px + 1, y: py - 2 }); }
      gap(n * 5 + 2, g);
      flat(5);
    } else if (k === 'fire') {
      const n = r.int(1, 2);
      for (let i = 0; i < n; i++) { def.vents.push({ x: ground.length + 4 + i * 6, y: g, phase: r.next() }); }
      manna(4 + (n - 1) * 3, g - 2);
      flat(3 + n * 6);
    } else {
      // A climb of two or three steps, each a plain jump, and down again.
      const n = r.int(2, 3); let at = g;
      for (let i = 0; i < n && at - 3 >= 8; i++) { at -= 3; flat(4, at); }
      manna(-2, at - 2);
      while (at < BASE) { at = Math.min(BASE, at + 3); flat(2, at); }
      flat(3);
    }
  }
  flat(14);
  const w = ground.length, b = new MapBuilder(w, H);
  if (land.interior) b.rect(0, 0, w, 2);
  b.rect(0, land.interior ? 2 : 0, 2, H);
  layGround(b, ground, spikes);
  for (const l of planks) b.plat(l.x, l.y, l.w);
  const ents: EntDef[] = [];
  for (let lx = 10; lx < w - 6; lx += 16) ents.push({ t: 'light', k: 'glow', x: lx, y: Math.min(ground[lx], BASE) - 4, r: 90, c: '#ffd9a0' });
  return { room: frame(land, id, label, w, b.rows(), BASE, next, ents, land.seed + 20 + depth), def };
}

/** A land's guardian: wide level ground to fight on, low ledges to either side to leap from. */
export function guardianRoom(land: Land, depth: number, id: string, next: string): RoomDef {
  const w = 56, b = new MapBuilder(w, H);
  if (land.interior) b.rect(0, 0, w, 2);
  b.rect(0, land.interior ? 2 : 0, 2, H);
  b.rect(0, BASE, w, H - BASE);
  b.plat(15, BASE - 3, 6).plat(22, BASE - 6, 5).plat(40, BASE - 3, 6);
  const ents: EntDef[] = [
    { t: 'light', k: 'brazier', x: 9, y: BASE - 1 },
    { t: 'light', k: 'brazier', x: 50, y: BASE - 1 },
    { t: 'light', k: 'glow', x: 32, y: BASE - 4, r: 130, c: '#ffd9a0' },
    { t: 'enemy', k: land.guardian.k, x: 36, y: BASE, face: -1 },
  ];
  return frame(land, id, land.guardian.name, w, b.rows(), BASE, next, ents, land.seed + depth);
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

export type Stop = 'fight' | 'den' | 'altar' | 'passage' | 'guardian' | 'rest' | 'boss';
/** The kinds of room behind a fork's doors. */
export type RoadKind = 'den' | 'altar' | 'passage';
export const ROADS: RoadKind[] = ['den', 'altar', 'passage'];
/** A room with something to win in it (a fight, a crossing), so it is cleared, graded and counted; not a well or the gate. */
export const isTrial = (s: Stop) => s !== 'rest' && s !== 'boss';
/** Trials before room `i` (a land is four rooms, the fourth its well): how hard its foes are. */
export const depthOf = (i: number) => i - Math.floor(i / 4);

/** One door of a fork and the room behind it. */
export interface Road { id: string; stop: RoadKind; land: Land; room: RoomDef; passage?: PassageDef }
/** A run's rooms. `ids`, `stops`, `lands` and `rooms` are the thirteen walked: at a fork, the low door's until a door is
 * taken (`takeDoor`). `forks` holds both doors' rooms by their place in the run; `all` is every room made. */
export interface Plan { ids: string[]; stops: Stop[]; lands: Land[]; rooms: RoomDef[]; forks: Record<number, [Road, Road]>; all: RoomDef[]; passages: Record<string, PassageDef> }

/** The places of the forks' rooms in a run: the second room of each land. */
export const FORK_SLOTS = [1, 5, 9];

/**
 * A whole run: in each of three lands a fight that ends at two doors, the room chosen, the land's guardian and a well;
 * then the Morning Gate. Everything is made here from the seed alone, both doors' rooms too, so no choice changes what
 * another holds. A fork never offers the same kind twice, and each kind is left out of one fork in the three, so every
 * run offers two Dens, two Altars and two Passages. The high door's room is drawn in another land of the same tier.
 */
export function planRun(seed: number, prefix = 'wild_'): Plan {
  const r = rng(seed);
  const lands = LANDS.map((tier) => r.pick(tier));
  const left = [...ROADS];
  for (let i = left.length - 1; i > 0; i--) { const j = r.int(0, i); [left[i], left[j]] = [left[j], left[i]]; }
  const stops: Stop[] = [], landOf: Land[] = [], rooms: RoomDef[] = [], forks: Plan['forks'] = {}, passages: Plan['passages'] = {};
  const at = (i: number) => `${prefix}${seed.toString(36)}_${i}`, high = (i: number) => `${at(i)}h`;
  const add = (stop: Stop, land: Land, room: RoomDef) => { stops.push(stop); landOf.push(land); rooms.push(room); };
  lands.forEach((land, t) => {
    const i = t * 4, d = t * 3;
    add('fight', land, fightRoom(r, land, d, at(i), at(i + 1), `${land.name} · two ways`, { foes: foesAt(d) + 1, fork: [at(i + 1), high(i + 1)] }));
    const kinds = ROADS.filter((k) => k !== left[t]);
    if (r.next() < 0.5) kinds.reverse();
    const other = r.pick(LANDS[t].filter((l) => l !== land));
    const road = (kind: RoadKind, id: string, on: Land): Road => {
      const next = at(i + 2), dd = d + 1;
      if (kind === 'passage') { const p = passageRoom(r, on, dd, id, next, 'A Passage'); passages[id] = p.def; return { id, stop: kind, land: on, room: p.room, passage: p.def }; }
      if (kind === 'altar') return { id, stop: kind, land: on, room: fightRoom(r, on, dd, id, next, 'A Cursed Altar', { foes: 3 + t, prize: true }) };
      return { id, stop: kind, land: on, room: fightRoom(r, on, dd, id, next, 'An Elite Den', { foes: 2 + t, elites: t === 2 ? 2 : 1, prize: true }) };
    };
    const pair: [Road, Road] = [road(kinds[0], at(i + 1), land), road(kinds[1], high(i + 1), other)];
    forks[i + 1] = pair;
    add(pair[0].stop, pair[0].land, pair[0].room);
    add('guardian', land, guardianRoom(land, d + 2, at(i + 2), at(i + 3)));
    add('rest', land, restRoom(land, at(i + 3), at(i + 4)));
  });
  add('boss', lands[2], bossRoom(lands[2], at(12)));
  return { ids: rooms.map((x) => x.id), stops, lands: landOf, rooms, forks, all: [...rooms, ...FORK_SLOTS.map((i) => forks[i][1].room)], passages };
}

/** A fork's door taken (0 the low, 1 the high): its room is the run's room at that place from here on. */
export function takeDoor(p: Plan, slot: number, side: number) {
  const d = p.forks[slot]?.[side];
  if (!d) return;
  p.ids[slot] = d.id; p.stops[slot] = d.stop; p.lands[slot] = d.land; p.rooms[slot] = d.room;
}
/** Which door of which fork a room stands behind, or null. */
export function doorTo(p: Plan, id: string): { slot: number; side: number } | null {
  for (const slot of FORK_SLOTS) for (let side = 0; side < 2; side++) if (p.forks[slot][side].id === id) return { slot, side };
  return null;
}
