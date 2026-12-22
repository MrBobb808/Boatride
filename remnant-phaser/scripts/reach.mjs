// Where a hero can get to in a room, worked out from its tiles (used by ch14-walls.mjs; not a check itself).
//
// Footings are stretches of floor he can walk end to end; from each, leaps are flown with the game's own numbers
// (src/game/player.ts: JUMP_V, GRAV, RUN, the vault of swift.ts, the body of 12 by 34) against the room's grid, a step
// at a time as the physics takes them, with a spread of steering a thumb can do. Edges run from a footing to where each
// leap or fall ends: another footing, water, or a door. The numbers are checked against the running game by the caller.

const TILE = 16, DT = 1 / 150, FRAME = DT * 2, GRAV = 1500, JUMP_V = 430, BREACH_V = 440, MAX_FALL = 560, RUN = 142, VAULT = 13, HW = 6, H = 34;
const ACC = 2600;
/** Tile kinds (remnant/src/game/tiles.ts T). */
const SOLID = new Set([1, 2, 3, 6, 9, 10, 11]), ONEWAY = 4, SPIKES = 5, VEIL = 7, WATER = 8;

/**
 * `room`: { w, h, t } (kinds, row by row), exits and so on. `o.air`: jumps in the air he has (0 a plain jump, 1 the
 * Eagle Plume's). `o.speed`: his run, as a share of RUN. `o.hazards`: he may wade spikes and fire. `o.gates`: shut.
 */
export function reach(room, o = {}) {
  const { w, h, t } = room, air = o.air ?? 0, run = RUN * (o.speed ?? 1), wpx = w * TILE;
  const at = (x, y) => (x < 0 || x >= w ? 1 : y < 0 ? 0 : y >= h ? 1 : t[y * w + x]);
  const solid = (x, y) => SOLID.has(at(x, y));
  const hurts = (x, y) => { const k = at(x, y); return k === SPIKES || k === VEIL; };
  /** Does his body fit with his feet at (cx, feet)? */
  const fits = (cx, feet) => {
    if (cx < HW || cx > wpx - HW || feet - H < 0) return false;
    for (let y = Math.floor((feet - H) / TILE); y <= Math.floor((feet - 0.01) / TILE); y++) for (let x = Math.floor((cx - HW) / TILE); x <= Math.floor((cx + HW - 0.01) / TILE); x++) if (solid(x, y)) return false;
    return true;
  };
  const inHazard = (cx, feet) => {
    for (let y = Math.floor((feet - H) / TILE); y <= Math.floor((feet - 1) / TILE); y++) for (let x = Math.floor((cx - HW + 2) / TILE); x <= Math.floor((cx + HW - 2) / TILE); x++) if (hurts(x, y)) return true;
    return false;
  };
  const held = (cx, row) => { for (let x = Math.floor((cx - HW) / TILE); x <= Math.floor((cx + HW - 0.01) / TILE); x++) { const k = at(x, row); if (SOLID.has(k) || k === ONEWAY) return true; } return false; };

  // ---------------------------------------------------------------- water he swims in (two tiles deep and more)
  const pool = new Int32Array(w * h).fill(-1), pools = [];
  const surfaceOf = (x, y) => { let top = y; while (top > 0 && at(x, top - 1) === WATER) top--; return { top, air: top === 0 || !solid(x, top - 1) }; };
  const deep = (x, y) => { if (at(x, y) !== WATER) return false; let a = y, b = y; while (at(x, a - 1) === WATER) a--; while (at(x, b + 1) === WATER) b++; return b - a >= 1; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (pool[y * w + x] >= 0 || !deep(x, y)) continue;
    const id = pools.length, cells = [[x, y]]; pool[y * w + x] = id;
    for (let i = 0; i < cells.length; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [cx, cy] = [cells[i][0] + dx, cells[i][1] + dy];
      if (cx >= 0 && cy >= 0 && cx < w && cy < h && pool[cy * w + cx] < 0 && deep(cx, cy)) { pool[cy * w + cx] = id; cells.push([cx, cy]); }
    }
    pools.push(cells);
  }

  // ---------------------------------------------------------------- footings
  /** A way from one footing to another, with the leaps that do it (a handful, from different places). */
  const link = (nd, to, leap) => { if (to < 0 || to === nd.i) return; const l = nd.out.get(to); if (!l) nd.out.set(to, [leap]); else if (l.length < 12 && !l.some((o) => Math.abs(o.x - leap.x) < 8 && o.d0 === leap.d0)) l.push(leap); };
  const seat = Array.from({ length: h + 1 }, () => new Int32Array(wpx + 1).fill(-1)), nodes = [];
  for (let row = 1; row <= h; row++) {
    let cur = null;
    for (let x = HW; x <= wpx - HW; x++) {
      const feet = row * TILE, haz = held(x, row) && fits(x, feet) ? inHazard(x, feet) : null;
      const col = Math.floor(x / TILE), wet = row > 0 && deep(col, row - 1);
      if (haz === null || wet || (haz && !o.hazards)) { cur = null; continue; }
      if (!cur || cur.haz !== haz) { const before = cur; cur = { i: nodes.length, kind: 'foot', row, a: x, b: x, haz, out: new Map(), doors: new Set(), walk: new Map() }; nodes.push(cur); if (before) { link(before, cur.i, { how: 'walk', x }); link(cur, before.i, { how: 'walk', x: x - 1 }); } }
      cur.b = x; seat[row][x] = cur.i;
    }
  }
  const swimAt = nodes.length;
  pools.forEach((cells, i) => nodes.push({ i: swimAt + i, kind: 'swim', cells, haz: false, out: new Map(), doors: new Set(), walk: new Map() }));

  const doors = room.exits.map((e) => ({ x0: e.x * TILE, y0: e.y * TILE, x1: (e.x + e.w) * TILE, y1: (e.y + e.h) * TILE }));
  const doorAt = (cx, feet) => { for (let i = 0; i < doors.length; i++) { const d = doors[i]; if (cx + HW > d.x0 && cx - HW < d.x1 && feet > d.y0 && feet - H < d.y1) return i; } return -1; };

  // The kinds with a border of rock round them, so that a flight reads them without asking whether it is still inside.
  const M = 4, PW = w + M * 2, TOP = 8, PH = h + TOP + 8, sol = new Uint8Array(PW * PH), haz = new Uint8Array(PW * PH), thin = new Uint8Array(PW * PH);
  for (let y = -TOP; y < h + 8; y++) for (let x = -M; x < w + M; x++) { const i = (y + TOP) * PW + x + M; sol[i] = +solid(x, y); haz[i] = +(hurts(x, y) && x >= 0 && x < w && y >= 0 && y < h); thin[i] = +(at(x, y) === ONEWAY); }
  const box = (k, c0, c1, r0, r1) => { for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) if (k[(y + TOP) * PW + x + M]) return true; return false; };
  const anyHaz = haz.includes(1), G2 = GRAV * FRAME, STEP = ACC * FRAME;

  /** Fly from (x, feet) with a first speed and a steer: `d0` until `ts`, then `d1`; a jump in the air once he rises no
   * faster than `thr`. Returns the footing he comes down on, or -1. */
  const fly = (x, feet, vx, vy, d0, ts, d1, thr, drop, from) => {
    let time = 0, jumps = air, c0 = Math.floor((x - HW) / TILE), c1 = Math.floor((x + HW - 0.01) / TILE), r0 = Math.floor((feet - H) / TILE), r1 = Math.floor((feet - 0.01) / TILE);
    for (let n = 0; n < 450; n++) {
      const d = time < ts ? d0 : d1, want = d * run - vx;
      vx += want > STEP ? STEP : want < -STEP ? -STEP : want;
      if (jumps > 0 && thr !== null && vy > thr) { jumps--; vy = -JUMP_V * 0.9; }
      // Across, then up or down, as phys.stepBody does.
      let wall = 0;
      if (vx) {
        let nx = x + vx * FRAME, a = Math.floor((nx - HW) / TILE), b = Math.floor((nx + HW - 0.01) / TILE);
        if ((a !== c0 || b !== c1) && box(sol, a, b, r0, r1)) { wall = vx > 0 ? 1 : -1; nx = wall > 0 ? b * TILE - HW : (a + 1) * TILE + HW; a = Math.floor((nx - HW) / TILE); b = Math.floor((nx + HW - 0.01) / TILE); vx = 0; }
        x = nx; c0 = a; c1 = b;
      }
      // Two steps of the physics to a frame: this is where they leave him.
      let ny = feet + (Math.min(MAX_FALL, vy) * 2 + (vy < MAX_FALL ? 1.5 * G2 : 0)) * DT;
      vy = Math.min(MAX_FALL, vy + G2);
      if (ny < feet) {
        const r = Math.floor((ny - H) / TILE);
        if (ny - H < 0 || (r !== r0 && box(sol, c0, c1, r, r))) { vy = 0; ny = feet; }
      } else {
        const r = Math.floor((ny - 0.0001) / TILE);
        if (r !== r1 && r !== Math.floor((feet - 0.0001) / TILE) && (box(sol, c0, c1, r, r) || (!(drop && time < 0.2) && box(thin, c0, c1, r, r)))) {
          const hit = doorAt(x, r * TILE); if (hit >= 0) from.doors.add(hit);
          const px = Math.max(HW, Math.min(wpx - HW, Math.round(x))), line = seat[r];
          return line[px] >= 0 ? line[px] : line[px - 1] >= 0 ? line[px - 1] : line[px + 1] ?? -1;
        }
      }
      feet = ny; r0 = Math.floor((feet - H) / TILE); r1 = Math.floor((feet - 0.01) / TILE);
      // Against a wall whose top is just over his feet: the vault (Player.vault).
      if (wall && d === wall && vy > -200) {
        const c = wall > 0 ? c1 + 1 : c0 - 1;
        for (let r = Math.floor((feet - VAULT) / TILE); r <= Math.floor((feet - 1) / TILE); r++) {
          const top = r * TILE; if (top >= feet || feet - top > VAULT || !solid(c, r) || solid(c, r - 1)) continue;
          const px = wall > 0 ? c * TILE + 8 : (c + 1) * TILE - 8;
          if (fits(px, top) && !inHazard(px, top) && seat[r][px] >= 0) { const hit = doorAt(px, top); if (hit >= 0) from.doors.add(hit); return seat[r][px]; }
        }
      }
      time += FRAME;
      const hit = doorAt(x, feet); if (hit >= 0) from.doors.add(hit);
      if (anyHaz && !o.hazards && inHazard(x, feet)) return -1;
      if (pools.length && vy > 0) { const col = Math.floor(x / TILE), row = Math.floor((feet - 16) / TILE); if (row >= 0 && row < h && pool[row * w + col] >= 0) return swimAt + pool[row * w + col]; }
      if (feet > h * TILE + 40) return -1;
    }
    return -1;
  };

  const THR = air ? [-30, 150, 400] : [null], TS = [0.07, 0.14, 0.21, 0.28, 0.35, 0.42, 0.5];
  const launch = (nd, x, feet, vy) => {
    for (const thr of THR) {
      const go = (vx, d0, ts, d1) => link(nd, fly(x, feet, vx, vy, d0, ts, d1, thr, false, nd), { how: nd.kind === 'swim' ? 'breach' : 'leap', x, vx, d0, ts, d1 });
      for (const d0 of [-1, 0, 1]) { go(d0 * run, d0, 9, d0); for (const d1 of [-1, 0, 1]) if (d1 !== d0) for (const ts of TS) go(d0 * run, d0, ts, d1); }
      // A run-up let go of at the lip, and a standing start.
      for (const d of [-1, 1]) go(0, d, 9, d);
    }
  };
  for (const nd of nodes) {
    if (nd.kind === 'foot') {
      const feet = nd.row * TILE, xs = new Set([nd.a, nd.b]);
      for (let x = Math.ceil(nd.a / 8) * 8; x <= nd.b; x += 8) xs.add(x);
      for (let x = nd.a; x <= nd.b; x += 4) { const hit = doorAt(x, feet); if (hit >= 0) { nd.doors.add(hit); if (!nd.walk.has(hit)) nd.walk.set(hit, x); } }
      for (const x of xs) {
        // In a doorway (or a step from it) he has already left.
        if (doorAt(x - 10, feet) >= 0 || doorAt(x + 10, feet) >= 0) continue;
        launch(nd, x, feet, -JUMP_V);
        // Down through a one-way ledge.
        let through = true; for (let c = Math.floor((x - HW) / TILE); c <= Math.floor((x + HW - 0.01) / TILE); c++) if (solid(c, nd.row)) through = false;
        if (through) for (const d of [-1, 0, 1]) link(nd, fly(x, feet, 0, 10, d, 9, d, null, true, nd), { how: 'drop', x, d0: d, ts: 9, d1: d });
      }
      // Off either end.
      for (const [x, d] of [[nd.a - 1, -1], [nd.b + 1, 1]]) if (x >= HW && x <= wpx - HW && fits(x, feet)) for (const thr of THR) for (const [d1, ts] of [[d, 9], [0, 0.03], [-d, 0.03], [-d, 0.1], [-d, 0.2]]) link(nd, fly(x, feet, d * run, 0, d, ts, d1, thr, false, nd), { how: 'fall', x, d0: d, ts, d1 });
    } else {
      for (const [cx, cy] of nd.cells) {
        const x = cx * TILE + 8;
        for (const [q, y] of [[x, (cy + 1) * TILE], [x - 8, (cy + 1) * TILE], [x + 8, (cy + 1) * TILE]]) { const hit = doorAt(q, y); if (hit >= 0) nd.doors.add(hit); }
        const s = surfaceOf(cx, cy); if (s.top !== cy || !s.air) continue;
        const feet = Math.min(s.top * TILE + 33, (() => { let b = cy; while (at(cx, b + 1) === WATER) b++; return (b + 1) * TILE; })());
        for (const q of [x - 2, x, x + 2]) if (fits(q, feet)) launch(nd, q, feet, -BREACH_V);
        // Wading out: a floor beside the pool his feet can swim over.
        for (const d of [-1, 1]) for (let r = s.top; r <= s.top + 2; r++) { const q = (cx + d) * TILE + 8; if (seat[r]?.[q] >= 0 && fits(q, r * TILE)) link(nd, seat[r][q], { how: 'wade', x: q, d0: d }); }
      }
    }
  }

  /** The footing under a spawn (or any place): straight down from it. */
  const under = (tx, ty) => { const x = tx * TILE + 8; for (let row = ty; row <= h; row++) { if (row > 0 && pool[(row - 1) * w + tx] >= 0) return swimAt + pool[(row - 1) * w + tx]; if (seat[row][x] >= 0) return seat[row][x]; if (row < h && solid(tx, row) && row > ty) return -1; } return -1; };
  /** The way from `start` to a footing where door `i` is walked into, by the leaps with the most room in them (those many
   * run-ups do); null if there is none. */
  const route = (start, i) => {
    if (start < 0) return null;
    const cost = new Map([[start, 0]]), way = new Map(), done = new Set();
    for (;;) {
      let n = -1; for (const [k, c] of cost) if (!done.has(k) && (n < 0 || c < cost.get(n))) n = k;
      if (n < 0) return null;
      done.add(n);
      if (nodes[n].walk.has(i)) { const path = [n]; while (path[0] !== start) path.unshift(way.get(path[0])); return { path, legs: path.slice(1).map((to, k) => ({ from: path[k], to, leaps: nodes[path[k]].out.get(to) })), x: nodes[n].walk.get(i) }; }
      for (const [to, leaps] of nodes[n].out) { const c = cost.get(n) + 1 + 12 / leaps.length ** 1.5; if (!cost.has(to) || c < cost.get(to)) { cost.set(to, c); way.set(to, n); } }
    }
  };
  const from = (start) => { const seen = new Set(), way = new Map(); if (start < 0) return { seen, way }; seen.add(start); const q = [start]; for (const i of q) for (const to of nodes[i].out.keys()) if (!seen.has(to)) { seen.add(to); way.set(to, i); q.push(to); } return { seen, way }; };
  const doorsFrom = (start) => { const out = new Set(); for (const i of from(start).seen) for (const d of nodes[i].doors) out.add(d); return out; };
  const place = (i) => { const n = nodes[i]; return n.kind === 'foot' ? `row ${n.row}, columns ${Math.floor(n.a / TILE)}-${Math.floor(n.b / TILE)}` : `water, columns ${Math.min(...n.cells.map((c) => c[0]))}-${Math.max(...n.cells.map((c) => c[0]))}`; };
  return { nodes, under, from, doorsFrom, route, place };
}

/** What the numbers above come to on level ground: how high a plain jump lifts his feet and how far it carries him (px). */
export function plainJump(speed = 1) {
  let y = 0, vy = -JUMP_V, top = 0, n = 0;
  while (y < 0 || n === 0) { y += (vy * 2 + 1.5 * GRAV * FRAME) * DT; vy += GRAV * FRAME; top = Math.min(top, y); n++; }
  return { rise: -top, reach: n * FRAME * RUN * speed, frames: n };
}
