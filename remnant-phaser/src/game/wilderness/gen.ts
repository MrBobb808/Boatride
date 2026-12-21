/**
 * The Wilderness (POLISH_PLAN §22 phases 2 and 5): a run's rooms, made when it begins and gone when it ends. Each
 * fight room is stitched from short chunks (`CHUNKS`: a step, a pit, a broken causeway, a well-shaft, a sunken way, a
 * mound and more, and one piece of its tier's own) that a plain jump can always cross: a step is at most three tiles, a
 * pit three wide and never deeper than a jump out (scripts/wilderness-ground.mjs searches every room of 300 seeds). A land is a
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
 * elites, the two rooms its fork leads to, and whether its foes keep clear of a chest or an altar at the far end.
 * `avoid`: the chunk orders of the rooms walked before it, none of which it repeats. */
export interface FightOpts { foes?: number | null; elites?: number; fork?: [string, string]; prize?: boolean; tier: number; avoid?: string[] }

/** How many foes a fight of this depth holds before the seed adds up to two. */
export const foesAt = (depth: number) => 3 + Math.floor(depth / 2);

/** A hollow in a mound behind a cracked wall (tiles): the crack's column and top row, how many columns are hollow behind
 * it, their middle and floor, and what lies there. The rows show it as stone until the wall falls (run.ts opens it), so
 * the crack is all there is to see. */
export interface SecretDef { x: number; y: number; h: number; w: number; at: number; feet: number; kind: 'manna' | 'vial' | 'strand' }
/** About one fight room in four hides one. */
const SECRET = 0.25;

/**
 * The pieces of ground a fight room is stitched from. `w` is the most columns one takes (the descent to the lowest
 * ground for those that dig, `low`, is counted apart). Every way through is one plain jump at a time: three tiles up or
 * across at the most, and whoever falls in can climb out ahead.
 */
export type ChunkId = 'step' | 'pit' | 'ledges' | 'pillar' | 'causeway' | 'shaft' | 'sunken' | 'mound' | 'ruin' | 'stones' | 'gallery';
const CHUNKS: Record<ChunkId, { w: number; low?: boolean }> = {
  step: { w: 10 }, pit: { w: 8, low: true }, ledges: { w: 12 }, pillar: { w: 9 },
  causeway: { w: 22, low: true }, shaft: { w: 20 }, sunken: { w: 20, low: true }, mound: { w: 20 },
  ruin: { w: 15 }, stones: { w: 16 }, gallery: { w: 17 },
};
/** Every land's ground, and the piece that belongs to each tier of lands alone: a roofless house in the lands of
 * villages, standing stones in the high wilderness, a gallery on two floors by the forges and the sea. */
const SHARED: ChunkId[] = ['step', 'pit', 'ledges', 'pillar', 'causeway', 'shaft', 'sunken', 'mound'];
export const SIGNATURE: ChunkId[] = ['ruin', 'stones', 'gallery'];

/** One fight room and what its ground hides. */
export interface FightRoom { room: RoomDef; chunks: ChunkId[]; secret?: SecretDef }

/** One fight room of the run, `depth` rooms in (0 first). Its order of ground is never that of a room walked just before. */
export function fightRoom(r: Rng, land: Land, depth: number, id: string, next: string, label: string, o: FightOpts): FightRoom {
  const secret = r.next() < SECRET ? r.pick(['manna', 'vial', 'strand'] as const) : null;
  let out = stitch(r, land, depth, id, next, label, o, secret);
  while (o.avoid?.includes(out.chunks.join())) out = stitch(r, land, depth, id, next, label, o, secret);
  return out;
}

function stitch(r: Rng, land: Land, depth: number, id: string, next: string, label: string, o: FightOpts, hides: SecretDef['kind'] | null): FightRoom {
  const tail = o.fork ? FORK.tail : 0;
  // A fork's level end holds no foes, so its room is longer for it.
  const w = 72 + r.int(0, 3) * 8 + (tail ? 24 : 0), body = w - tail;
  const b = new MapBuilder(w, H);
  if (land.interior) b.rect(0, 0, w, 2);
  const ground: number[] = new Array(w).fill(BASE);
  const spikes: number[] = [];
  const ledges: { x: number; y: number; w: number }[] = [];
  /** Stone over the open ground (roofs, lintels) and what is hollowed out of it. */
  const stone: { x: number; y: number; w: number; h: number; c: string }[] = [];
  let secret: SecretDef | undefined, gallery: { x: number; y: number } | null = null;
  let g = BASE, x = 0;
  const put = (n: number, y: number) => { for (let i = 0; i < n && x < body; i++) ground[x++] = y; };
  const flat = (n: number) => put(n, g);
  /** A gap before footing at row `ahead`: spikes at a foot a plain jump below it. */
  const gap = (n: number, ahead: number) => { for (let i = 0; i < n; i++) { spikes.push(x); put(1, Math.min(21, ahead + 3)); } };
  const down = () => { while (g < BASE) { g = Math.min(BASE, g + MAX_STEP); flat(3); } };
  const lay: Record<ChunkId, () => void> = {
    step: () => {
      const up = g > TOP && (g === BASE || r.next() < 0.5);
      g = Math.max(TOP, Math.min(BASE, g + (up ? -r.int(1, MAX_STEP) : r.int(1, MAX_STEP))));
      flat(r.int(6, 10));
    },
    // A shallow pit, only in the lowest ground: three wide, spikes at its foot, three tiles out (a jump clears four).
    pit: () => { flat(2); gap(PIT_W, BASE); flat(3); },
    ledges: () => {
      const x0 = x, n = r.int(8, 12);
      flat(n);
      const lw = r.int(4, 6), lx = x0 + r.int(1, Math.max(1, n - lw - 1));
      ledges.push({ x: lx, y: g - 4, w: lw });
      if (g - 8 >= 4 && r.next() < 0.5) ledges.push({ x: lx + r.int(-2, 2), y: g - 8, w: r.int(3, 5) });
    },
    pillar: () => { flat(3); put(2, Math.max(TOP - 1, g - r.int(2, MAX_STEP))); flat(4); },
    // A broken causeway: slabs a tile or two over the ground, spikes in the breaks between them.
    causeway: () => {
      flat(2);
      for (let n = r.int(1, 2); n > 0; n--) { const y = g - r.int(1, 2), sw = r.int(3, 4); gap(r.int(2, PIT_W), y); stone.push({ x, y, w: sw, h: 1, c: 'B' }); put(sw, y); }
      gap(r.int(2, PIT_W), g); flat(3);
    },
    // A well-shaft: over a low rim, in, and out by a ledge half way up its far wall.
    shaft: () => {
      flat(2);
      stone.push({ x, y: g - 3, w: 2, h: 3, c: 'B' }); put(2, g - 3);
      ledges.push({ x: x + 4, y: g - 3, w: 3 }); flat(7);
      stone.push({ x, y: g - 6, w: 3, h: 6, c: 'B' }); put(3, g - 6);
      put(3, g - 3); flat(3);
    },
    // A sunken way: down under a roof of stone and up again, or over the roof.
    sunken: () => {
      flat(2); put(3, 21);
      const n = r.int(6, 8);
      stone.push({ x, y: BASE - 1, w: n, h: 1, c: '#' });
      put(n + 4, 21); flat(3);
    },
    // A mound with a ledge before it. Now and then its face is cracked, and it is hollow.
    mound: () => {
      flat(1); ledges.push({ x, y: g - 2, w: 3 }); flat(5);
      const top = g - 4;
      if (hides && !secret) {
        stone.push({ x, y: g - 3, w: 1, h: 3, c: 'C' });
        secret = { x, y: g - 3, h: 3, w: 4, at: x + 3, feet: g, kind: hides };
      }
      put(7, top); put(3, g - 2); flat(4);
    },
    // A roofless house: two broken walls over their doorways, and the floor of its upper room.
    ruin: () => {
      flat(2);
      const x0 = x, n = r.int(9, 11);
      for (const wx of [x0, x0 + n - 1]) stone.push({ x: wx, y: g - r.int(6, 8), w: 1, h: 0, c: 'B' });
      for (const st of stone) if (!st.h) st.h = g - 3 - st.y;
      ledges.push({ x: x0 + 1, y: g - 4, w: n - 2 });
      flat(n + 2);
    },
    // Standing stones, the middle one the tallest: up from the first to it, and down by the last.
    stones: () => {
      flat(3);
      for (const [i, y] of [2, 4, 2].entries()) { stone.push({ x, y: g - y, w: 2, h: 1, c: 'B' }); put(2, g - y); if (i < 2) flat(2); }
      flat(r.int(2, 3));
    },
    // A gallery on two floors: long ledges, a plain jump apart, and a foe on the lower one.
    gallery: () => {
      const n = r.int(12, 13);
      flat(2);
      ledges.push({ x, y: g - 3, w: n }, { x: x + 3, y: g - 6, w: n - 6 });
      gallery = { x: x + 1 + r.int(0, 1), y: g - 3 };
      flat(n + 2);
    },
  };
  flat(10);
  // Before a fork the ground comes back down in steps, so both doors stand in view from the same level; before a prize
  // the last fourteen tiles are level, so it too stands clear of a phone's buttons.
  const end = body - (o.fork ? 14 : o.prize ? 22 : 8);
  // Each land has its own piece in every room; the rest come from a shuffled hand, so none comes twice before all have
  // come once. A room that hides something begins with what it needs, so the seed's word is always kept.
  const chunks: ChunkId[] = [], own = SIGNATURE[o.tier], hand = [...SHARED];
  for (let i = hand.length - 1; i > 0; i--) { const j = r.int(0, i); [hand[i], hand[j]] = [hand[j], hand[i]]; }
  if (hides) { hand.splice(hand.indexOf('mound'), 1); hand.unshift(...(r.next() < 0.5 ? [own, 'mound' as const] : ['mound' as const, own])); } else hand.splice(r.int(0, 1), 0, own);
  while (x < end) {
    // The first in the hand that fits; near the end, level ground.
    const k = hand.findIndex((c) => x + CHUNKS[c].w + (CHUNKS[c].low && g < BASE ? 6 : 0) <= end);
    if (k < 0) { flat(Math.min(3, end - x)); continue; }
    const c = hand.splice(k, 1)[0];
    if (CHUNKS[c].low) down();
    chunks.push(c);
    lay[c]();
  }
  if (o.fork) down();
  while (x < w) ground[x++] = g;
  // The left wall: the run goes one way.
  b.rect(0, land.interior ? 2 : 0, 2, H);
  layGround(b, ground, spikes);
  for (const l of stone) b.rect(l.x, l.y, l.w, l.h, l.c);
  // A ledge never cuts into its neighbour's stone.
  for (const l of ledges) for (let lx = Math.max(2, l.x); lx < Math.min(l.x + l.w, body); lx++) if (b.g[l.y][lx] === '.') b.g[l.y][lx] = '=';
  let exits: string | Exits = next;
  if (o.fork) {
    const top = BASE - FORK.rise * 2;
    b.plat(body + FORK.step, BASE - FORK.rise, FORK.stepW);
    b.rect(body + FORK.shelf, top, w - body - FORK.shelf, 1);
    b.rect(w - FORK.wall, 0, FORK.wall, H);
    const door = w - FORK.wall - 1;
    exits = [{ x: door, y: top + 1, w: 1, h: BASE - top - 1, to: o.fork[0], spawn: 'left' }, { x: door, y: 0, w: 1, h: top, to: o.fork[1], spawn: 'left' }];
  }
  // Foes on level ground, a third more for each land passed, fliers above, one on a gallery. The elites come first, the
  // nearer the far end, and never from the air. None stands where there is stone.
  const ents: EntDef[] = [];
  const level = (cx: number) => ground[cx - 1] === ground[cx] && ground[cx + 1] === ground[cx] && ground[cx] < 21;
  const open = (cx: number, feet: number, h: number) => { for (let y = feet - h; y < feet; y++) for (let i = -1; i <= 1; i++) if ((b.g[y]?.[cx + i] ?? '#') !== '.' && b.g[y][cx + i] !== '=') return false; return true; };
  const more = r.int(0, 2), n = Math.min(9, o.foes ?? foesAt(depth) + more), elites = o.elites ?? 0;
  const far = (o.fork ? body - 4 : o.prize ? w - 18 : w - 8);
  const up = gallery as { x: number; y: number } | null;
  for (let i = 0, tries = 0; i < n && tries < 200; tries++) {
    const elite = i < elites;
    if (i === elites && up && up.x > 15 && open(up.x, up.y, 3)) { ents.push({ t: 'enemy', k: r.pick(land.foes), x: up.x, y: up.y, face: -1 }); i++; continue; }
    const cx = r.int(elite ? Math.floor(w * 0.5) : 16, far);
    if (!level(cx)) continue;
    const flier = r.next() < 0.22 && !elite, y = flier ? ground[cx] - 5 : ground[cx];
    if (!open(cx, y, 3)) continue;
    ents.push({ t: 'enemy', k: flier ? r.pick(land.fliers) : r.pick(land.foes), x: cx, y, face: -1, ...(elite ? { elite: `wild_elite_${i}` } : {}) });
    i++;
  }
  if (land.dark > 0.3) for (let lx = 12; lx < w - 6; lx += 18) ents.push({ t: 'light', k: 'glow', x: lx, y: ground[lx] - 3, r: 90, c: '#ffd9a0' });
  if (o.fork) for (const y of [BASE - 3, BASE - FORK.rise * 2 - 3]) ents.push({ t: 'light', k: 'glow', x: w - FORK.wall - 2, y, r: 80, c: '#ffe6a8' });
  if (o.prize) ents.push({ t: 'light', k: 'glow', x: w - PRIZE, y: g - 2, r: 80, c: '#ffd9a0' });
  return { room: frame(land, id, label, w, b.rows(), ground[3], exits, ents, land.seed + depth), chunks, secret };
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
export function passageRoom(r: Rng, land: Land, depth: number, id: string, next: string, label: string): { room: RoomDef; def: PassageDef; chunks: string[] } {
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
  const chunks: string[] = [];
  let prev = '';
  while (ground.length < long - 34) {
    if (!deck.length) { deck.push('pits', 'stones', 'planks', 'fire', 'climb'); for (let i = deck.length - 1; i > 0; i--) { const j = r.int(0, i); [deck[i], deck[j]] = [deck[j], deck[i]]; } if (deck[deck.length - 1] === prev) deck.reverse(); }
    const k = (prev = deck.pop()!) as (typeof deck)[number];
    chunks.push(k);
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
  return { room: frame(land, id, label, w, b.rows(), BASE, next, ents, land.seed + 20 + depth), def, chunks };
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

/** A side door off a well (tiles): the column of its gate, its floor, and where its chest stands. */
export interface SideDef { slot: number; shut: number; x: number; feet: number; at: number }
/** The wells it may stand at, and how many seconds into the run it shuts at each: about twice what AUTO, which neither
 * looks about nor lingers, needs to come there. */
export const SIDE_SHUT: Record<number, number> = { 3: 210, 7: 420 };

/** A rest between lands: level ground, a warm light, and the way on. With a side door, a chamber in the rock over the way
 * out, two plain jumps up, behind a gate (T.Gate: open until World.closeGate shuts it). */
export function restRoom(land: Land, id: string, next: string, side = false): { room: RoomDef; side?: Omit<SideDef, 'slot' | 'shut'> } {
  const w = side ? 56 : 40, b = new MapBuilder(w, H);
  if (land.interior) b.rect(0, 0, w, 2);
  b.rect(0, land.interior ? 2 : 0, 2, H);
  b.rect(0, BASE, w, H - BASE);
  const ents: EntDef[] = [
    { t: 'light', k: 'glow', x: 20, y: BASE - 2, r: 140, c: '#ffe6a8' },
    { t: 'light', k: 'lantern', x: 14, y: BASE - 4 },
    { t: 'light', k: 'lantern', x: 26, y: BASE - 4 },
  ];
  const name = 'A Well in the Wilderness', gate = 40, feet = BASE - 6;
  if (side) {
    b.plat(30, BASE - 3, 5);
    b.rect(gate - 3, feet, w - gate + 3, 1).rect(gate, 0, w - gate, feet - 3).rect(w - 4, 0, 4, feet);
    b.rect(gate, feet - 3, 1, 3, 'G');
    ents.push({ t: 'light', k: 'glow', x: gate + 7, y: feet - 1, r: 90, c: '#ffd9a0' }, { t: 'light', k: 'glow', x: gate + 6, y: BASE - 2, r: 90, c: '#ffe6a8' });
  }
  const room = frame(land, id, name, w, b.rows(), BASE, next, ents, land.seed + 50);
  return side ? { room, side: { x: gate, feet, at: gate + 8 } } : { room };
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
export interface Road { id: string; stop: RoadKind; land: Land; room: RoomDef }
/** A run's rooms. `ids`, `stops`, `lands` and `rooms` are the thirteen walked: at a fork, the low door's until a door is
 * taken (`takeDoor`). `forks` holds both doors' rooms by their place in the run; `all` is every room made. */
export interface Plan { ids: string[]; stops: Stop[]; lands: Land[]; rooms: RoomDef[]; forks: Record<number, [Road, Road]>; all: RoomDef[]; passages: Record<string, PassageDef>;
  /** By room: the order of its ground (for the checks), and what a cracked wall in it hides. */
  chunks: Record<string, string[]>; secrets: Record<string, SecretDef>;
  /** The side door that shuts, and the accursed chest: the fight it stands at the start of, and its column. */
  side: SideDef; hoard: { slot: number; x: number } }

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
  const stops: Stop[] = [], landOf: Land[] = [], rooms: RoomDef[] = [], forks: Plan['forks'] = {}, passages: Plan['passages'] = {}, chunks: Plan['chunks'] = {}, secrets: Plan['secrets'] = {};
  const at = (i: number) => `${prefix}${seed.toString(36)}_${i}`, high = (i: number) => `${at(i)}h`;
  const add = (stop: Stop, land: Land, room: RoomDef) => { stops.push(stop); landOf.push(land); rooms.push(room); };
  const fight = (f: FightRoom) => { chunks[f.room.id] = f.chunks; if (f.secret) secrets[f.room.id] = f.secret; return f.room; };
  // Which well has the side door and which fight the accursed chest: the seed's word too, drawn apart from the ground.
  const odd = rng(seed ^ 0x51ed270b), hoard = { slot: odd.pick([4, 8]), x: 9 };
  let side: SideDef = { slot: odd.pick([3, 7]), shut: 0, x: 0, feet: 0, at: 0 };
  /** The orders of the rooms walked just before: the last fight, and both doors' rooms. */
  let before: string[] = [];
  lands.forEach((land, t) => {
    const i = t * 4, d = t * 3;
    const first = fight(fightRoom(r, land, d, at(i), at(i + 1), `${land.name} · two ways`, { foes: foesAt(d) + 1, fork: [at(i + 1), high(i + 1)], tier: t, avoid: before }));
    add('fight', land, first);
    before = [chunks[first.id].join()];
    const kinds = ROADS.filter((k) => k !== left[t]);
    if (r.next() < 0.5) kinds.reverse();
    const other = r.pick(LANDS[t].filter((l) => l !== land));
    const road = (kind: RoadKind, id: string, on: Land): Road => {
      const next = at(i + 2), dd = d + 1;
      if (kind === 'passage') { const p = passageRoom(r, on, dd, id, next, 'A Passage'); passages[id] = p.def; chunks[id] = p.chunks; return { id, stop: kind, land: on, room: p.room }; }
      const room = fight(fightRoom(r, on, dd, id, next, kind === 'altar' ? 'A Cursed Altar' : 'An Elite Den', { foes: (kind === 'altar' ? 3 : 2) + t, ...(kind === 'den' ? { elites: t === 2 ? 2 : 1 } : {}), prize: true, tier: t, avoid: before }));
      before.push(chunks[id].join());
      return { id, stop: kind, land: on, room };
    };
    const pair: [Road, Road] = [road(kinds[0], at(i + 1), land), road(kinds[1], high(i + 1), other)];
    forks[i + 1] = pair;
    add(pair[0].stop, pair[0].land, pair[0].room);
    add('guardian', land, guardianRoom(land, d + 2, at(i + 2), at(i + 3)));
    const rest = restRoom(land, at(i + 3), at(i + 4), i + 3 === side.slot);
    if (rest.side) side = { slot: i + 3, shut: SIDE_SHUT[i + 3], ...rest.side };
    add('rest', land, rest.room);
  });
  add('boss', lands[2], bossRoom(lands[2], at(12)));
  return { ids: rooms.map((x) => x.id), stops, lands: landOf, rooms, forks, all: [...rooms, ...FORK_SLOTS.map((i) => forks[i][1].room)], passages, chunks, secrets, side, hoard };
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
