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
