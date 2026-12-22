// The Wilderness's ground (POLISH_PLAN §22 phase 5): three hundred runs' rooms, both doors of every fork, each searched
// for a way across by walking and one plain jump alone (the hero's own size, speed, jump and gravity; no second jump, no
// dash, no vault). Every exit is reached standing, no spike touched; nowhere he can fall leaves him stuck; every foe,
// chest, altar and cracked wall stands on footing with open air about it, and can be come to (a flier has only the air); no room repeats the order
// of ground of the one walked before it; and what is hidden comes as often as it should. The search runs here, on the
// rows the game makes. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';
import { makeSearch } from './wild-bot.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const SEEDS = 300, T = 16;
const { explore, back, over } = makeSearch();

try {
  const page = await browser.newPage();
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround, null, { timeout: 60000 });

  // ---- the search itself: a wall of four tiles stops it, one of three does not; a pit of six stops it, one of three does not
  const probe = (cols) => { const rows = Array.from({ length: 22 }, (_, y) => cols.map((c) => (y >= c.top ? '#' : c.spike && y === c.top - 1 ? '^' : '.')).join('')); return { w: cols.length, h: 22, rows, spawns: { left: { x: 3, y: 18 } } }; };
  const flat = (n, top = 18, spike = false) => Array.from({ length: n }, () => ({ top, spike }));
  const crosses = (cols) => [...explore(probe(cols)).seen.values()].some((s) => s.x > (cols.length - 3) * T);
  assert.deepEqual([crosses([...flat(10), ...flat(8, 15)]), crosses([...flat(10), ...flat(8, 14)]), crosses([...flat(10), ...flat(3, 21, true), ...flat(8)]), crosses([...flat(10), ...flat(6, 21, true), ...flat(8)])], [true, false, true, false], 'the search jumps as he does, and no further');

  // And it sees what is missing: a well-shaft without its ledge holds him in.
  const shaft = await page.evaluate(() => { for (let s = 1; ; s++) { const p = window.__remnant.wilds.plan(s, 'g_'); if (p.chunks[p.ids[0]].includes('shaft')) return p.rooms[0]; } });
  const leaves = (room) => [...explore(room).seen.values()].some((s) => over(s, room.exits[0]));
  assert.deepEqual([leaves(shaft), leaves({ ...shaft, rows: shaft.rows.map((r) => r.replaceAll('=', '.')) })], [true, false], 'a shaft without its ledge is found out');

  const kinds = new Map(), secrets = { rooms: 0, niches: 0, kinds: {} }, sides = {}, hoards = {}, seenRows = new Map();
  const t = { rooms: 0, searched: 0, foes: 0, met: 0, high: 0, same: 0 }, wrong = [];
  const bad = (id, why) => { if (wrong.length < 12) wrong.push(`${id}: ${why}`); };
  for (let from = 1; from <= SEEDS; from += 25) {
    const plans = await page.evaluate(([a, b]) => { const out = []; for (let s = a; s < b; s++) out.push(window.__remnant.wilds.plan(s, 'g_')); return out; }, [from, from + 25]);
    for (const p of plans) {
      const stopOf = (id) => { const i = p.ids.indexOf(id); return i >= 0 ? p.stops[i] : Object.values(p.forks).flat().find((d) => d.id === id).stop; };
      sides[p.side.slot] = (sides[p.side.slot] ?? 0) + 1; hoards[p.hoard.slot] = (hoards[p.hoard.slot] ?? 0) + 1;
      // The order of ground: a room against each it can be walked into from, across a guardian and a well too.
      for (const slot of [1, 5, 9]) {
        const order = (id) => p.chunks[id].join(), roads = p.forks[slot].map((d) => d.id), walked = [[p.ids[slot - 1], roads[0]], [p.ids[slot - 1], roads[1]], ...(slot < 9 ? roads.map((r) => [r, p.ids[slot + 3]]) : [])];
        for (const [a, b] of walked) if (order(a) === order(b)) t.same++;
      }
      for (const room of p.all) {
        t.rooms++;
        const stop = stopOf(room.id), sec = p.secrets[room.id], fight = ['fight', 'den', 'altar'].includes(stop);
        if (fight) { secrets.rooms++; if (sec) { secrets.niches++; secrets.kinds[sec.kind] = (secrets.kinds[sec.kind] ?? 0) + 1; } for (const c of p.chunks[room.id]) kinds.set(c, (kinds.get(c) ?? 0) + 1); }
        if (room.rows.some((r) => r.includes('C')) !== !!sec) bad(room.id, 'a crack where nothing is hidden, or none where something is');
        const solid = (x, y) => '#BC'.includes(room.rows[y]?.[x] ?? '#'), foot = (x, y) => '#B='.includes(room.rows[y]?.[x] ?? '.');
        const clear = (x, y, n) => { for (let k = 1; k <= n; k++) if (solid(x, y - k) || room.rows[y - k][x] === '^') return false; return true; };
        for (const e of room.ents) if (e.t === 'enemy') { t.foes++; const air = !foot(e.x, e.y); if (!clear(e.x, e.y, 3) || solid(e.x - 1, e.y - 1) || solid(e.x + 1, e.y - 1)) bad(room.id, `a ${e.k} in stone at ${e.x},${e.y}`); if (air && !['wisp', 'drone', 'gale'].includes(e.k)) bad(room.id, `a ${e.k} with nothing under it at ${e.x},${e.y}`); if (!air && e.y < 14) t.high++; }
        const text = room.rows.join('') + JSON.stringify([room.exits.map((e) => [e.x, e.y]), room.ents.filter((e) => e.t === 'enemy').map((e) => [e.x, e.y])]);
        if (seenRows.has(text)) continue;
        seenRows.set(text, 1); t.searched++;
        if (stop === 'boss') continue;
        const { seen } = explore(room), all = [...seen], near = (x, row) => all.some(([, s]) => s.feet === row * T && Math.abs(s.x - (x * T + 8)) <= 14);
        for (const e of room.ents) if (e.t === 'enemy' && foot(e.x, e.y)) { t.met++; if (!near(e.x, e.y)) bad(room.id, `a ${e.k} out of reach at ${e.x},${e.y}`); }
        for (const [n, e] of room.exits.entries()) {
          // Reached with his feet on the ground (at a fork, the high door from its shelf and the low one from the floor).
          const goals = all.filter(([, s]) => over(s, e)).map(([k]) => k);
          if (!goals.length) bad(room.id, `${stop}: no way on foot to exit ${n} (${p.chunks[room.id] ?? ''})`);
        }
        // Wherever he falls, on spikes too, a way on is left (to the low door at a fork).
        const hurt = explore(room, { spikes: true }), out = back(hurt.seen, [...hurt.seen].filter(([, s]) => room.exits.some((e) => over(s, e))).map(([k]) => k));
        const stuck = [...hurt.seen].find(([k]) => !out.has(k));
        if (stuck) bad(room.id, `${stop}: stuck at ${Math.round(stuck[1].x / T)},${stuck[1].feet / T} (${p.chunks[room.id] ?? ''})`);
        const thing = (what, x, y) => { if (!foot(x, y) || !clear(x, y, 2)) bad(room.id, `${what} in stone or in the air at ${x},${y}`); else if (!near(x, y)) bad(room.id, `${what} out of reach at ${x},${y}`); };
        const groundOf = (x) => { let y = 2; while (!solid(x, y)) y++; return y; };
        if (stop === 'den' || stop === 'altar') thing(stop === 'den' ? 'the chest' : 'the altar', room.w - 13, groundOf(room.w - 13));
        if (p.ids[p.hoard.slot] === room.id) thing('the accursed chest', p.hoard.x, groundOf(p.hoard.x));
        if (p.ids[p.side.slot] === room.id) { thing('the side door\'s chest', p.side.at, p.side.feet); if (room.rows[p.side.feet - 1][p.side.x] !== 'G') bad(room.id, 'no gate'); }
        if (sec) {
          if (!near(sec.x - 1, sec.feet)) bad(room.id, 'the crack cannot be come to');
          if (near(sec.at, sec.feet)) bad(room.id, 'the hollow is open before its wall is broken');
          const after = [...explore(room, { hollow: sec }).seen.values()];
          if (!after.some((s) => s.feet === sec.feet * T && Math.abs(s.x - (sec.at * T + 8)) <= 14)) bad(room.id, 'the hollow cannot be walked into');
        }
      }
    }
  }
  assert.deepEqual(wrong, [], 'every room can be crossed, and all that stands in it stands on ground');
  assert.equal(t.same, 0, 'no room repeats the order of ground of the one before it');
  const share = secrets.niches / secrets.rooms;
  assert.ok(share > 0.21 && share < 0.29 && Object.keys(secrets.kinds).length === 3, `about one fight room in four hides something, of three kinds (${JSON.stringify(secrets)})`);
  assert.ok(sides[3] > 90 && sides[7] > 90 && hoards[4] > 90 && hoards[8] > 90, `the side door and the accursed chest each stand at either of their places (${JSON.stringify({ sides, hoards })})`);
  const every = ['step', 'pit', 'ledges', 'pillar', 'causeway', 'shaft', 'sunken', 'mound', 'ruin', 'stones', 'gallery'];
  assert.ok(every.every((k) => kinds.get(k) > 60) && kinds.get('ruin') + kinds.get('stones') + kinds.get('gallery') === secrets.rooms, `every piece of ground is used, and each land's own in every fight (${JSON.stringify([...kinds])})`);
  assert.ok(t.high > 50 && t.met > 1000, 'and foes stand on the galleries, every one on foot come to by a plain jump');
  console.log(`Ground: ${t.rooms} rooms of ${SEEDS} runs, ${t.searched} different, all crossed by one plain jump at a time and none a trap; ${t.foes} foes placed, ${t.met} on foot and all within reach; hidden in ${(share * 100).toFixed(0)}% of fights`);
  console.log(`Pieces: ${[...kinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')}`);
} finally {
  await browser.close();
  close();
}
