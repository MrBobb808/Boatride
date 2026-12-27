// The way through Chapter XIV (remnant/src/game/rooms14.ts) asks no more than a plain jump, for any hero, in either
// direction. The heroes are measured first (how high a plain jump lifts each, how far, and the vault onto a lip); then
// every room's tiles, as the game loads them, are searched for the footings a plain jump can reach (scripts/reach.mjs):
// from every door and altar to every door, and from anywhere a hero can fall to; with an arena's gate shut (and no way over
// one, in any chapter, with every jump there is); the same on a replay and in a later cycle; and no hidden room by a plain jump. Then the slowest hero plays the search's own way
// through every room, both ways, and the others the rooms that used to stop them. Last, the main path of every other
// chapter is searched: none asks more than the Eagle Plume that Chapter I gives, and the third jump opens no door there
// that the second did not. Frames are 1/60 s, stepped by hand and unpainted. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';
import { reach, plainJump } from './reach.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const HEROES = ['elior', 'tirzah', 'uri', 'barak'];
/** The rooms a wall used to stop a plain jump in, one way or the other (PORTING.md lists the spots). */
const MENDED = ['olive_terraces', 'watch_hill', 'alarm_village', 'vineyard_road', 'dust_road', 'north_pass', 'siege_lines', 'fallen_walls', 'steep_places', 'rent_valley', 'gog_ascent', 'temple_threshold'];

try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 545 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ fps: 'auto', quality: 'low', coach: false })));
  await page.goto(base + '?debug&nostory&autostart&fresh&fixedstep');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && window.__remnant.phys.backend === 'wasm', null, { timeout: 60000 });
  const E = (fn, arg) => page.evaluate(fn, arg);
  await E(() => {
    const R = window.__remnant, { world: w, game, rooms } = R; game.loop.stop();
    let now = game.loop.time; game.scene.render = () => w.cameras.main.preRender(); w.art.render = () => {};
    const c = w.controls, goTo = w.goTo.bind(w);
    w.save.flags.relic_taken = true;
    const T = (window.T = {
      w, goTo, went: null,
      step(n = 1) { while (n-- > 0) { const p = w.player; if (p && !p.dead) p.hp = p.maxHp; game.step((now += 1000 / 60), 1000 / 60); } },
      hero(h) { w.save.playableHero = h; w.refreshStats(); },
      /** A room with nobody and nothing about in it, its doors noted and not taken. */
      room(id, spawn) { w.goTo = goTo; w.loadRoom(id, spawn); for (const e of w.classic.ents) if (e.isFoe || 'stopX' in e || 'tremors' in e || 'traded' in e) e.remove = true; T.went = null; w.goTo = (to) => { T.went ??= to; }; T.step(12); },
      axis(d, y = 0) { c.setTouchAxis(d, y); },
      jump(on) { c.setTouch('jump', on); },
      /** Along the footing he stands on, a long way is not walked: he is set down six tiles short of x. */
      near(x) { const p = w.player, d = Math.sign(x - p.x); if (p.onGround && Math.abs(x - p.x) > 130) { p.placeAt(x - d * 96, p.feet, d); T.step(2); } },
      /** Walk to x on the footing he stands on. */
      walk(x, near = 3) { const p = w.player; T.near(x); for (let i = 0; i < 1500 && Math.abs(p.x - x) > near && !T.went; i++) { T.axis(Math.sign(x - p.x)); T.step(); } T.axis(0); T.step(2); return Math.abs(p.x - x) <= 8 || !!T.went; },
      /** Play one leap of the search; true if he comes down on the footing it said. */
      leap(L, from, to) {
        const p = w.player, wet = from.kind === 'swim';
        if (L.how === 'walk') { T.walk(L.x + Math.sign(L.x - p.x) * 6); return true; }
        if (!wet) { const x0 = L.x - L.d0 * 10, run = L.d0 && x0 >= from.a && x0 <= from.b && !w.room.exits.some((e) => x0 + 16 > e.x * 16 && x0 - 16 < (e.x + e.w) * 16 && p.feet > e.y * 16 && p.feet - 34 < (e.y + e.h) * 16); if (!T.walk(run ? x0 : L.x)) return false; }
        if (L.how === 'drop') { T.axis(0, 1); c.setTouch('down', true); T.jump(true); T.step(2); T.jump(false); c.setTouch('down', false); }
        else if (wet) { let near = false; for (let i = 0; i < 1500 && p.water.swimming; i++) { const gap = L.x - p.x; near ||= Math.abs(gap) <= 6; T.axis(near ? L.d0 : Math.sign(gap)); T.jump(near && i % 14 < 3); T.step(); } T.jump(true); }
        else { T.axis(L.d0); for (let i = 0; i < 14 && L.d0 && (L.x - p.x) * L.d0 > 2; i++) T.step(); if (L.how === 'leap') T.jump(true); }
        // Held for the whole leap: a press in the air would be a second jump, which this never makes.
        let t = 0, up = false;
        for (let i = 0; i < 260 && !T.went; i++) {
          T.axis(t < L.ts || L.ts === undefined ? L.d0 : L.d1); T.step(); t += 1 / 75;
          if (!p.onGround) up = true;
          // Let go at the top: held through the fall, Uri's Updraft would carry him further than a jump does.
          if (p.body.velocity.y > 0) T.jump(false);
          if (up && (p.onGround || (p.water.swimming && i > 8))) break;
          if (!up && i > 40) break;
        }
        T.jump(false); T.axis(0); T.step(3);
        return !!T.went || (to.kind === 'swim' ? p.water.swimming : p.onGround && Math.abs(p.feet - to.row * 16) < 1 && p.x >= to.a - 9 && p.x <= to.b + 9);
      },
      /** Play a whole way through a room, without the Plume and without the wings the door has just lent. Each leap may be tried again from where it begins (a player would). */
      play(id, spawn, legs, door) {
        T.room(id, spawn); w.save.keyItems = []; T.step(2); const p = w.player, out = { leaps: 0, again: 0 };
        for (const g of legs) {
          let ok = false; out.leaps += g.leaps[0].how === 'walk' ? 0 : 1;
          for (const L of g.leaps) { if ((ok = T.leap(L, g.a, g.b)) || T.went) break; out.again++; if (g.a.kind === 'foot') { p.placeAt(L.x, g.a.row * 16, L.d0 || 1); T.step(4); } else if (!p.water.swimming) break; }
          if (!ok) return { ...out, fail: `${g.name} (he is at column ${(p.x / 16).toFixed(1)}, row ${(p.feet / 16).toFixed(1)})` };
          if (T.went) break;
        }
        T.near(door);
        for (let i = 0; i < 400 && !T.went; i++) { T.axis(Math.sign(door - p.x) || 1); T.step(); }
        T.axis(0);
        return { ...out, went: T.went };
      },
    });
  });

  // ---------------------------------------------------------------- the heroes' own limits
  const plain = plainJump();
  const limits = await E((HEROES) => {
    const R = window.__remnant, w = T.w, W = 60, H = 30, g = Array.from({ length: H }, (_, y) => Array(W).fill(y >= 24 ? '#' : '.'));
    for (let y = 20; y < 24; y++) for (let x = 40; x < W; x++) g[y][x] = '#';
    R.rooms.walls_test = { ...R.rooms.crypt, id: 'walls_test', w: W, h: H, rows: g.map((r) => r.join('')), spawns: { start: { x: 5, y: 24, face: 1 } }, exits: [], ents: [] };
    const out = {};
    for (const h of HEROES) {
      T.hero(h); w.save.keyItems = []; T.room('walls_test', 'start'); const p = w.player;
      const leap = (d) => { p.placeAt(5 * 16 + 8, 384, 1); T.step(4); T.axis(d); T.step(12); if (d) out[h] = { run: p.body.velocity.x / 142 }; const x0 = p.x; let top = 384, n = 0; T.jump(true); do { T.step(); top = Math.min(top, p.feet); n++; } while ((n < 4 || !p.onGround) && n < 60); const x = p.x; T.jump(false); T.axis(0); T.step(60); return { rise: 384 - top, reach: x - x0 }; };
      const up = leap(0), on = leap(1);
      p.placeAt(37 * 16, 384, 1); T.step(4); T.axis(1); T.step(6); T.jump(true); T.step(60); T.jump(false); T.axis(0); T.step(4);
      out[h] = { ...out[h], rise: up.rise, reach: on.reach, wall4: p.feet === 320 && p.vaults > 0, body: [p.body.width, p.body.height] };
    }
    return out;
  }, HEROES);
  for (const h of HEROES) {
    const l = limits[h];
    assert.ok(Math.abs(l.rise - plain.rise) < 0.6 && l.reach >= plain.reach - 0.5, `${h}'s plain jump is the search's (${l.rise.toFixed(1)} up, ${l.reach.toFixed(1)} on; ${JSON.stringify(plain)})`);
    assert.deepEqual([l.wall4, l.body], [true, [12, 34]], `${h} vaults onto a wall of four tiles on one jump (${JSON.stringify(l)})`);
  }
  console.log(`Heroes: a plain jump lifts each of the four ${(plain.rise / 16).toFixed(2)} tiles; it carries ${HEROES.map((h) => `${h} ${(limits[h].reach / 16).toFixed(2)}`).join(', ')}; every one vaults a wall of four`);

  // ---------------------------------------------------------------- the rooms, as the game loads them
  const load = (ids, prep) => E(([ids, prep]) => {
    const w = T.w, R = window.__remnant, s = w.save, keep = JSON.stringify([s.flags, s.ng, s.replay, s.keyItems]);
    const list = ids ?? Object.keys(R.rooms).filter((id) => id !== 'walls_test');
    Object.assign(s.flags, prep.flags ?? {}); s.ng = prep.ng ?? 0; if (prep.replay) s.replay = prep.replay;
    const out = list.map((id) => {
      w.goTo = T.goTo; w.loadRoom(id, Object.keys(R.rooms[id].spawns)[0]); const r = w.room;
      if (prep.gate) w.closeGate(true); else if (prep.crack) for (let i = 0; i < w.grid.length; i++) if (w.grid[i] === 6) w.grid[i] = 0;
      const t = [...w.grid]; if (prep.gate) w.closeGate(false);
      return { id, w: w.gw, h: w.gh, t, chapter: R.chapterOf(id), exits: r.exits.map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h, to: e.to, spawn: e.spawn, cond: e.cond, secret: !!R.rooms[e.to]?.secret })), spawns: r.spawns, secret: !!r.secret, gates: w.gates.length, drawn: r.rows.join(''), triggers: r.ents.filter((e) => e.t === 'trigger').map((e) => ({ id: e.id, x: e.x, y: e.y, w: e.w, h: e.h })) };
    });
    const [f, ng, rep, keys] = JSON.parse(keep); s.flags = f; s.ng = ng; s.replay = rep; s.keyItems = keys;
    return out;
  }, [ids, prep]);
  const all = await load(null, {});
  const XIV = all.filter((r) => r.chapter === 14 && !r.secret), hidden = all.filter((r) => r.chapter === 14 && r.secret);
  assert.deepEqual([XIV.length, hidden.length], [26, 3], 'twenty-six rooms and three hidden ones');

  /** Everything a plain jump cannot do in a room. */
  const plan = new Map();
  const faults = (r, label = '') => {
    const out = [], g = reach(r), wade = reach(r, { hazards: true }), far = reach(r, { hazards: true, air: 2 });
    const doors = r.exits.map((e, i) => ({ ...e, i })), main = doors.filter((e) => !e.secret), ways = Object.entries(r.spawns).filter(([n]) => !n.startsWith('hid_'));
    if (!label) plan.set(r.id, { r, g });
    for (const [name, s] of ways) {
      const at = g.under(s.x, s.y); if (at < 0) { out.push(`${r.id}${label}: nothing under the way in from ${name} (${s.x},${s.y})`); continue; }
      for (const e of main) if (!g.route(at, e.i)) out.push(`${r.id}${label}: from ${name} (column ${s.x}, row ${s.y}) no plain way to ${e.to}`);
      for (const e of doors) if (e.secret && wade.doorsFrom(wade.under(s.x, s.y)).has(e.i)) out.push(`${r.id}${label}: ${e.to} is open to a plain jump`);
    }
    // Anywhere three jumps and a fall can put him, one jump gets him out of, both ways.
    const seen = new Set(); for (const [, s] of ways) for (const n of far.from(far.under(s.x, s.y)).seen) seen.add(far.place(n));
    wade.nodes.forEach((n, i) => { if (!seen.has(wade.place(i))) return; const d = wade.doorsFrom(i); for (const e of main) if (!d.has(e.i)) out.push(`${r.id}${label}: no plain way out of ${wade.place(i)} to ${e.to}`); });
    return out;
  };
  const bad = [...XIV, ...hidden].flatMap((r) => faults(r));
  assert.deepEqual(bad, [], 'every room of Chapter XIV is walked on a plain jump, from either door and from anywhere in it');
  console.log(`Search: ${XIV.length} rooms and ${hidden.length} hidden ones, every door to every door on a plain jump, no spikes waded, nowhere to be caught, no hidden room by a plain jump`);

  // ---- the tiles that move: a hidden wall broken, an arena shut behind him, a replay, a later cycle
  const ids = [...XIV, ...hidden].map((r) => r.id), same = (a, b) => a.filter((r, i) => r.t.some((k, j) => k !== b[i].t[j])).map((r) => r.id), first = [...XIV, ...hidden];
  const later = { flags: { ch13_done: true, ch14_intro: true, ch14_done: true, ch14_shaken: true, ch14_refuge: true, ch14_cloud: true, ch14_herald: true, ch14_princes_done: true, ch14_engine_done: true, ch14_gog_done: true, ch14_threshold: true, ch14_salt_done: true } };
  assert.deepEqual(same(await load(ids, later), first), [], 'the chapter done, its rooms stand as they did');
  assert.deepEqual(same(await load(ids, { ...later, replay: 14 }), first), [], 'and on a replay');
  assert.deepEqual(same(await load(ids, { ng: 3 }), first), [], 'and three cycles on');
  const broken = (await load(ids, { crack: true })).filter((r, i) => r.t.some((k, j) => k !== first[i].t[j]));
  assert.deepEqual(broken.map((r) => r.id), ['watch_hill'], 'one hidden wall in the chapter');
  assert.deepEqual(broken.flatMap((r) => faults({ ...r, exits: r.exits.filter((e) => !e.secret) }, ' (its hidden wall broken)')), []);
  const shut = (await load(ids, { gate: true })).filter((r) => r.gates);
  assert.deepEqual(shut.map((r) => r.id), ['princes_tents', 'engine_hill', 'gog_mountain', 'salt_marshes'], 'four arenas');
  for (const r of shut) {
    const g = reach(r), t = r.triggers[0], at = g.under(t.x + 1, t.y + t.h); if (r.id !== 'salt_marshes') assert.ok(g.route(at, r.exits.findIndex((e) => e.cond)), `${r.id}: with the gate shut behind him the far door is still a plain way off`);
    assert.ok([...g.from(at).seen].every((i) => g.nodes[i].kind !== 'foot' || g.route(i, 1) || r.id === 'salt_marshes'), `${r.id}: and no corner of it holds him`);
  }
  // Every arena in the game, its gate shut: from any line that shuts one, the Plume, the wings and the Four Winds on top
  // find no way over it, only the far door its boss keeps. The gates as the rooms draw them (nine tiles) would let him out.
  const arenas = (await load(null, { gate: true })).filter((r) => r.gates);
  const leaves = (r) => { const g = reach(r, { air: 3, hazards: true }), out = new Set(); for (const t of r.triggers) for (const i of g.doorsFrom(g.under(t.x + 1, t.y))) if (!r.exits[i].cond) out.add(`${r.id} → ${r.exits[i].to}`); return [...out]; };
  assert.deepEqual(arenas.flatMap(leaves), [], 'no arena is left over its shut gate');
  const tents = arenas.find((r) => r.id === 'princes_tents');
  assert.deepEqual(leaves({ ...tents, t: tents.t.map((k, i) => (k === 11 && tents.drawn[i] !== 'G' ? 0 : k)) }), ['princes_tents → ford_of_host'], 'a nine-tile gate would be leapt');
  // And played, by a hero with both: against the shut gate he comes down in the arena, and a door gives onto nothing; open, he goes.
  const held = await E((ids) => ids.map((id) => {
    const w = T.w, p = () => w.player; w.save.keyItems = ['eagle_wings', 'bearing_wings'];
    T.room(id, 'left'); const gate = Math.max(...w.gates.map((i) => i % w.gw)), ex = w.room.exits.find((e) => e.x === 0), floor = Math.max(...w.gates.map((i) => Math.floor(i / w.gw))) + 1, top = Math.min(...w.gates.map((i) => Math.floor(i / w.gw)));
    w.closeGate(true); p().placeAt((gate + 1) * 16 + 10, floor * 16, -1); T.step(4); let high = p().feet;
    for (let k = 0; k < 3; k++) { T.axis(-1); T.jump(true); for (let i = 0; i < 22; i++) { T.step(); high = Math.min(high, p().feet); } T.jump(false); T.step(); }
    for (let i = 0; i < 200; i++) T.step(); T.axis(0);
    const out = { id, top, rose: (floor * 16 - high) / 16, inside: p().x > (gate + 1) * 16, over: T.went };
    p().placeAt((ex.x + ex.w) * 16, floor * 16, -1); T.step(4); out.door = T.went; w.closeGate(false); T.step(4); out.open = T.went; w.save.keyItems = []; return out;
  }), shut.map((r) => r.id));
  for (const o of held) assert.ok(o.rose > 9.5 && o.inside && o.over === null && o.door === null && o.open, `${o.id}: three jumps at the shut gate leave him in the arena (${JSON.stringify(o)})`);
  console.log(`Moving tiles: the same on a replay and in a fourth cycle; the winepress wall broken; four arenas with the gate shut, and none of the game's ${arenas.length} left over its gate`);

  // ---------------------------------------------------------------- played
  const tally = {}; let leaps = 0, again = 0;
  await E((f) => { Object.assign(T.w.save.flags, f, { ch14_shaken: false }); }, later.flags);
  for (const h of ['tirzah', 'elior', 'uri', 'barak']) {
    const t0 = Date.now(), list = h === 'tirzah' ? XIV.map((r) => r.id) : MENDED; let ways = 0;
    await E((h) => { T.hero(h); T.w.save.keyItems = []; }, h);
    for (const id of list) {
      // Each at his own pace: a faster hero steers a different leap.
      const { r } = plan.get(id), g = h === 'tirzah' ? plan.get(id).g : reach(r, { speed: limits[h].run }), prev = r.exits.findIndex((e) => e.x === 0), next = r.exits.findIndex((e) => e.x > 0 && !e.secret);
      for (const [spawn, door] of [['left', next], ['right', prev]]) {
        if (door < 0 || !r.spawns[spawn]) continue;
        const way = g.route(g.under(r.spawns[spawn].x, r.spawns[spawn].y), door), node = (i) => { const { kind, row, a, b } = g.nodes[i]; return { kind, row, a, b }; };
        const legs = way.legs.map((l) => ({ leaps: l.leaps, a: node(l.from), b: node(l.to), name: `${g.place(l.from)} to ${g.place(l.to)}` }));
        const out = await E(([id, spawn, legs, x]) => T.play(id, spawn, legs, x), [id, spawn, legs, way.x]);
        assert.equal(out.went, r.exits[door].to, `${h} crosses ${id} from the ${spawn} on plain jumps (${JSON.stringify(out)})`);
        ways++; leaps += out.leaps; again += out.again;
      }
    }
    tally[h] = `${ways} ways in ${Math.round((Date.now() - t0) / 1000)} s`;
  }
  console.log(`Played, on plain jumps: ${Object.entries(tally).map(([h, n]) => `${h} ${n}`).join(', ')}; ${leaps} leaps, ${again} of them taken again`);

  // ---------------------------------------------------------------- the other chapters
  // Chapter I's seals, falls and barred passages open by its story, not by a leap; past it every hero has the Plume.
  const STORY = new Set(['cistern', 'temple_steps', 'temple_hall', 'crypt', 'upper_gallery']), plumed = [], opened = [], stuck = [];
  for (const r of all) {
    if (r.chapter === 14 || r.secret) continue;
    const G = [0, 1, 2].map((air) => reach(r, { air, hazards: true }));
    for (const [name, s] of Object.entries(r.spawns)) for (const [i, e] of r.exits.entries()) {
      if (name.startsWith('hid_') || e.secret) continue;
      const need = G.findIndex((g) => g.doorsFrom(g.under(s.x, s.y)).has(i));
      if (need === 1) plumed.push(`${r.id} → ${e.to}`); else if (need === 2) opened.push(`${r.id} → ${e.to}`); else if (need < 0 && !STORY.has(r.id)) stuck.push(`${r.id} → ${e.to}`);
    }
  }
  assert.deepEqual([opened, stuck], [[], []], 'no door of Chapters I to XIII waits for a third jump, and none is out of reach');
  console.log(`Chapters I–XIII: ${[...new Set(plumed)].length} doors ask the Eagle Plume (${[...new Set(plumed)].join(', ')}); none asks more, and the third jump opens none`);

  assert.deepEqual(errors, [], 'no page errors');
  console.log('Chapter XIV walls: all checks passed');
} finally {
  await browser.close();
  close();
}
