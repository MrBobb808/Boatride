// The checks' walker for the Wilderness (scripts/wilderness-roads.mjs): put into the page, it crosses a room by the
// touch stick and the jump button alone, one frame at a time, reading only the tiles a player sees. It runs right;
// at a wall it jumps to its top, at spikes or a gap to the next footing, steering in the air to land on it; it waits
// out a vent that is warning or burning. `high` makes it climb to whatever footing is within a plain jump above.
export function installWalker() {
  const w = window.__remnant.world, game = w.game, T = { empty: 0, oneway: 4, spikes: 5 };
  game.loop.stop();
  let now = game.loop.time;
  // Every frame is played; one in a dozen is drawn, so nine lands fit in a test's time and every drawing is still tried.
  let frame = 0;
  for (const [o, k] of [[w.art, 'render'], [w.classic, 'render'], [game.scene, 'render']]) { const draw = o[k].bind(o); o[k] = (...a) => { if (frame % 12 === 0) draw(...a); }; }
  window.step = (n) => { for (let i = 0; i < n; i++, frame++) game.step(now += 1000 / 60, 1000 / 60); };
  const tile = (x, y) => w.tileAt(x, y), solid = (t) => t !== T.empty && t !== T.oneway && t !== T.spikes;
  /** Where a hero whose feet are at row `f` could next stand in column `x`: a row, or null (spikes, or nothing). */
  const footing = (x, f, high) => {
    if (high) for (let y = f - 3; y < f; y++) if ((solid(tile(x, y)) || tile(x, y) === T.oneway) && tile(x, y - 1) === T.empty && !solid(tile(x, y - 2))) return y;
    let y = f;
    // A wall ahead: its top.
    if (solid(tile(x, f - 1))) { y = f - 1; while (y > 0 && solid(tile(x, y - 1))) y--; return y; }
    while (y < w.gh && !solid(tile(x, y)) && tile(x, y) !== T.oneway) { if (tile(x, y) === T.spikes) return null; y++; }
    if (y >= w.gh) return null;
    // A plank or stone a little above counts as the next footing over a trench.
    return y;
  };
  const above = (x, f) => { for (let y = f - 1; y >= f - 3; y--) if (tile(x, y) === T.oneway || (solid(tile(x, y)) && !solid(tile(x, y - 1)))) return y; return null; };
  /** Cross to `done()`; `highFrom` is the column from which it takes the high way. Returns the frames it took. */
  window.walk = (done, { highFrom = 1e9, max = 60 * 90 } = {}) => {
    const c = w.controls;
    let aim = null, held = 0, hurts = 0, jumps = 0, hp = w.player.hp, i = 0;
    for (; i < max && !done(); i++) {
      const p = w.player, b = p.body;
      if (!b || w.transitioning) { window.step(1); continue; }
      if (p.hp < hp) hurts++;
      hp = p.hp;
      let ax = 1;
      const col = Math.floor(p.x / 16), f = Math.round(p.feet / 16);
      if (p.onGround && held <= 0) {
        aim = null;
        const high = col >= highFrom, front = Math.floor((b.right + 6) / 16);
        const next = footing(front, f, high);
        if (next === null || next < f) {
          // The footing to land on: this wall's top, or the first beyond the gap.
          let x = front;
          if (next === null) while (x < front + 8 && footing(x, f, false) === null && above(x, f) === null) x++;
          const row = next ?? above(x, f) ?? footing(x, f, false);
          let wide = 1; while (wide < 3 && (above(x + wide, f) ?? footing(x + wide, f, false)) === row) wide++;
          aim = (x + (next !== null ? 0.6 : Math.min(1, wide / 2))) * 16;
          held = 30; jumps++;
          c.setTouch('jump', true);
        } else {
          const v = w.classic.ents.find((e) => e.fire && Math.abs(e.x - p.x) < 60 && e.x > p.x - 8);
          if (v && !v.fire.remove && v.x - p.x > 18) ax = 0;
        }
      }
      if (held > 0 && --held <= 0) c.setTouch('jump', false);
      if (aim !== null) ax = Math.abs(aim - p.x) > 5 ? Math.sign(aim - p.x) : 0;
      c.setTouchAxis(ax, 0);
      window.step(1);
      if (p.onGround && held < 24) { held = 0; c.setTouch('jump', false); }
    }
    c.setTouchAxis(0, 0); c.setTouch('jump', false);
    return { ok: i < max, frames: i, hurts, jumps, x: Math.round(w.player.x / 16), feet: Math.round(w.player.feet / 16) };
  };
}

// ---- the search (scripts/wilderness-ground.mjs runs it over every room of three hundred runs; the page's own `route`
// below follows it). Self-contained, so it can be put into the page as text.
export function makeSearch() {
  // ---- the hero as game/player.ts makes him: 12 by 34, run 142, jump 430, gravity 1500
  const HW = 6, TALL = 34, RUN = 142, JUMP = 430, GRAV = 1500, DT = 1 / 60, SNAP = 8, T = 16;
  const AIR = 0, SOLID = 1, WAY = 2, SPIKE = 3;
  function grid(room, hollow) {
    const g = new Uint8Array(room.w * room.h);
    for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) { const c = room.rows[y][x]; g[y * room.w + x] = c === '=' ? WAY : c === '^' ? SPIKE : c === '.' || c === 'G' || (hollow && x >= hollow.x && x <= hollow.x + hollow.w && y >= hollow.y && y < hollow.y + hollow.h) ? AIR : SOLID; }
    return g;
  }
  /** Every place he can stand, and where each step, fall and jump from it leads. `spikes`: may he touch them (hurt)? */
  function explore(room, { spikes = false, hollow = null } = {}) {
    const g = grid(room, hollow), { w, h } = room, at = (x, y) => (x < 0 || x >= w ? SOLID : y < 0 ? AIR : y >= h ? SOLID : g[y * w + x]);
    /** 1 stone, 2 spikes, 0 clear, for his body with its feet at (x, feet). */
    const body = (x, feet) => { let r = 0; for (let y = Math.floor((feet - TALL) / T); y <= Math.floor((feet - 0.01) / T); y++) for (let c = Math.floor((x - HW + 0.01) / T); c <= Math.floor((x + HW - 0.01) / T); c++) { const t = at(c, y); if (t === SOLID) return 1; if (t === SPIKE) r = 2; } return r; };
    const held = (x, feet) => { if (feet % T) return false; const y = feet / T; for (let c = Math.floor((x - HW + 0.01) / T); c <= Math.floor((x + HW - 0.01) / T); c++) { const t = at(c, y); if (t === SOLID || t === WAY) return true; } return false; };
    const ok = (x, feet) => { const b = body(x, feet); return b === 0 || (b === 2 && spikes); };
    /** Fly from (x, feet) with a steady push: where he lands, or null (out of the room, or on spikes he may not touch). */
    const fly = (x, feet, vx, vy) => {
      for (let n = 0; n < 240; n++) {
        const nx = x + vx * DT;
        if (body(nx, feet) !== 1) x = nx;
        vy = Math.min(vy + GRAV * DT, 520);
        const ny = feet + vy * DT;
        if (vy < 0) { if (body(x, ny) === 1) vy = 0; else feet = ny; }
        else {
          const row = Math.floor(ny / T), top = row * T;
          if (feet <= top + 0.01 && ny >= top && held(x, top)) { feet = top; if (!ok(x, feet)) return null; const s = Math.round(x / SNAP) * SNAP; for (const c of [s, s - SNAP, s + SNAP]) if (held(c, feet) && ok(c, feet)) return [c, feet, n + 1]; return null; }
          feet = ny;
        }
        if (!spikes && body(x, feet) === 2) return null;
        if (feet > h * T + 60) return null;
      }
      return null;
    };
    const key = (x, feet) => (feet / T) * 4096 + x / SNAP, start = [room.spawns.left.x * T + 8, room.spawns.left.y * T];
    const seen = new Map([[key(...start), { x: start[0], feet: start[1], to: [] }]]), todo = [seen.get(key(...start))];
    const go = (from, p, vx, jump) => { if (!p) return; const k = key(...p); from.to.push({ k, vx, jump, cost: p[2] ?? SNAP / RUN / DT }); if (!seen.has(k)) { const s = { x: p[0], feet: p[1], to: [] }; seen.set(k, s); todo.push(s); } };
    while (todo.length) {
      const s = todo.pop();
      for (const d of [-1, 1]) { const x = s.x + d * SNAP; if (ok(x, s.feet)) go(s, held(x, s.feet) ? [x, s.feet] : fly(x, s.feet, d * RUN, 0), d * RUN, false); }
      for (const vx of [-RUN, -RUN / 2, 0, RUN / 2, RUN]) go(s, fly(s.x, s.feet, vx, -JUMP), vx, true);
    }
    return { seen, key };
  }
  const over = (s, e) => s.x + HW > e.x * T && s.x - HW < (e.x + e.w) * T && s.feet > e.y * T && s.feet - TALL < (e.y + e.h) * T;
  /** The places from which `goal` can still be come to. */
  function back(seen, goals) {
    const from = new Map(); for (const [k, s] of seen) for (const { k: t } of s.to) { if (!from.has(t)) from.set(t, []); from.get(t).push(k); }
    const done = new Set(goals), todo = [...goals];
    while (todo.length) for (const k of from.get(todo.pop()) ?? []) if (!done.has(k)) { done.add(k); todo.push(k); }
    return done;
  }
  return { explore, back, over };
}

/** `window.route(done, exit)`: cross the room to its nth exit (or to a box in tiles) as the search says, by the stick and one plain jump: the
 * quickest way from wherever he stands, worked out once a room and read again at every landing. */
export async function installRoute(page) {
  await page.evaluate(`window.search = (${makeSearch})()`);
  await page.evaluate(() => {
    const w = window.__remnant.world;
    window.route = (done, exit = 0, max = 60 * 90) => {
      const { explore, over } = window.search, room = w.room, c = w.controls, { seen } = explore(room), from = new Map(), far = new Map();
      for (const [k, s] of seen) for (const e of s.to) { if (!from.has(e.k)) from.set(e.k, []); from.get(e.k).push([k, e.cost + (e.jump ? 6 : 0)]); }
      let edge = [...seen].filter(([, s]) => over(s, typeof exit === 'object' ? exit : room.exits[exit])).map(([k]) => k);
      for (const k of edge) far.set(k, 0);
      while (edge.length) { const next = []; for (const k of edge) for (const [p, cost] of from.get(k) ?? []) { const d = far.get(k) + cost; if (d < (far.get(p) ?? Infinity) - 0.01) { far.set(p, d); next.push(p); } } edge = next; }
      const pace = () => 142 * (w.player.hero === 'barak' ? 1.22 : 1) * Math.min(1.35, w.d.speed);
      let i = 0, jumps = 0, up = 0, vx = 0;
      for (; i < max && !done(); i++) {
        const p = w.player;
        if (!p.body || w.transitioning) { window.step(1); continue; }
        if (p.onGround && up <= 0) {
          let best = null, bd = 1e9;
          for (const [k, s] of seen) if (s.feet === Math.round(p.feet / 16) * 16 && Math.abs(s.x - p.x) < 12 && far.has(k)) { const d = Math.abs(s.x - p.x); if (d < bd) { bd = d; best = s; } }
          const e = best?.to.filter((e) => far.has(e.k)).sort((a, b) => far.get(a.k) + a.cost - far.get(b.k) - b.cost)[0];
          // Stand where the jump was reckoned from before leaping.
          if (e?.jump && bd > 2.5) vx = Math.sign(best.x - p.x) * 40;
          else if (e) { vx = e.vx; if (e.jump) { c.setTouch('jump', true); up = 24; jumps++; } }
          else vx = 142;
        }
        c.setTouchAxis(Math.max(-1, Math.min(1, vx / pace())), 0);
        window.step(1);
        if (up > 0 && --up <= 0) c.setTouch('jump', false);
      }
      c.setTouchAxis(0, 0); c.setTouch('jump', false);
      return { ok: i < max, frames: i, jumps, x: Math.round(w.player.x / 16), feet: Math.round(w.player.feet / 16) };
    };
  });
}
