// The Wilderness (POLISH_PLAN §22 phase 2): a run of rooms made at its start. Every room can be crossed with a plain
// jump (steps and pit walls three tiles at most, pits three wide, a Passage's footings as near); a run is three lands
// of a fight, a room chosen at two doors, a guardian and a well, and the Morning Gate (the doors, the room kinds and
// the guardians themselves: scripts/wilderness-roads.mjs); the save's room stays where the run began. Foes drop manna and a cleared room its
// Strand; the well offers a Psalm worn for the run only and Strands for manna, and manna kept past it is lost; the
// boss falling ends the run with its pay; a fall ends it with no shade; leaving the run's rooms ends it; a run the app
// was closed on is offered again by the card (resumed at its room's door with its numbers, or abandoned). Run after
// `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ quality: 'low', coach: false })));
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround, null, { timeout: 60000 });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const settled = (id) => page.waitForFunction((id) => { const w = window.__remnant.world; return !w.transitioning && w.room.id === (id ?? w.room.id) && w.player?.onGround; }, id, { timeout: 30000 });
  await E(() => { const w = window.__remnant.world; w.save.flags.relic_taken = true; w.save.level = 20; w.refreshStats(); });

  // ---- every room a plain jump can cross, for forty runs
  const shape = await E(() => {
    const out = { runs: 0, fights: 0, worstRise: 0, widestPit: 0, stops: new Set(), forks: 0, passages: 0, widestStride: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const p = window.__remnant.wilds.plan(seed, 'probe_');
      out.runs++; out.stops.add(p.stops.map((s) => (['den', 'altar', 'passage'].includes(s) ? 'chosen' : s)).join(','));
      p.all.forEach((r) => {
        const i = p.ids.indexOf(r.id), stop = i >= 0 ? p.stops[i] : Object.values(p.forks).flat().find((d) => d.id === r.id).stop;
        if (stop === 'rest' || stop === 'boss' || stop === 'guardian') return;
        out.fights++;
        const passage = stop === 'passage';
        const top = r.interior ? 2 : 0;
        // Ground: the first stone below the ceiling in each column (ledges are one-way and not counted).
        const ground = [...Array(r.w).keys()].map((x) => { for (let y = top; y < r.h; y++) if ('#B'.includes(r.rows[y][x]) && x > 1) return y; return r.h; });
        let end = r.w;
        if (stop === 'fight') {
          // The fork's end: level ground, a step ledge three up, a shelf three more, and a door on each way out.
          end = r.w - 30; out.forks++;
          const g = ground[end], [lo, hi] = r.exits, at = (x, y) => r.rows[y][x];
          const step = [...Array(r.w).keys()].filter((x) => x > end && at(x, g - 3) === '='), shelf = [...Array(r.w).keys()].filter((x) => x > end && x < lo.x + 1 && at(x, g - 6) === '#');
          if (!step.length || !shelf.length || shelf[0] - step.at(-1) !== 1 || lo.x !== hi.x || lo.y !== g - 5 || lo.y + lo.h !== g || hi.y + hi.h !== g - 6 || lo.to === hi.to) out.worstRise = 500;
        }
        if (passage) {
          out.passages++;
          // Footings: columns to stand in (not over spikes), on the ground or a plank; none further than three across.
          let last = 2;
          for (let x = 3; x < r.w; x++) { const spiked = r.rows[ground[x] - 1][x] === '^', plank = r.rows.some((row) => row[x] === '='); if (!spiked || plank) { out.widestStride = Math.max(out.widestStride, x - last - 1); last = x; } }
        }
        for (let x = 2; x < end - 1; x++) if (passage) out.worstRise = Math.max(out.worstRise, ground[x] - ground[x + 1]); else out.worstRise = Math.max(out.worstRise, ground[x] - ground[x + 1], ground[x + 1] - ground[x] > 3 && ground[x + 1] < 21 ? 99 : 0);
        let run = 0; if (!passage) for (let x = 2; x < r.w; x++) { run = r.rows[20]?.[x] === '^' ? run + 1 : 0; out.widestPit = Math.max(out.widestPit, run); }
        const sp = r.spawns.left; if (!'#B'.includes(r.rows[sp.y][sp.x]) || r.rows[sp.y - 1][sp.x] !== '.') out.worstRise = 999;
      });
    }
    return { ...out, stops: [...out.stops].join(' ') };
  });
  assert.equal(shape.stops, 'fight,chosen,guardian,rest,fight,chosen,guardian,rest,fight,chosen,guardian,rest,boss', 'three lands of a fight, a room chosen, a guardian and a well, then the gate');
  assert.ok(shape.forks === 120 && shape.passages === 80 && shape.widestStride <= 3, `every fork has its two doors, a plain jump and another apart, and no Passage's footing is further than three tiles (${JSON.stringify(shape)})`);
  assert.ok(shape.worstRise <= 3, `no step or pit wall higher than three tiles (${JSON.stringify(shape)})`);
  assert.ok(shape.widestPit <= 3, `no pit wider than three tiles (${JSON.stringify(shape)})`);
  console.log(`Shape: ${shape.fights} rooms (${shape.forks} forks, ${shape.passages} Passages) in ${shape.runs} runs, steps ≤ ${shape.worstRise} tiles, pits ≤ ${shape.widestPit} wide`);

  // ---- a run begins: its rooms exist, the save's room stays put
  const start = await E(() => { const w = window.__remnant.world; return { room: w.room.id, spawn: w.save.spawn }; });
  await E(() => window.__remnant.wilds.start(4242));
  await settled();
  let st = await E(() => ({ s: window.__remnant.wilds.state(), room: window.__remnant.world.room.id, save: window.__remnant.world.save.room, rooms: Object.keys(window.__remnant.rooms).filter((k) => k.startsWith('wild_')).length, foes: window.__remnant.world.classic.ents.filter((e) => e.isFoe).length, visited: window.__remnant.world.save.visited.some((v) => v.startsWith('wild_')) }));
  assert.ok(st.room === st.s.ids[0] && st.rooms === 16 && st.s.ids.length === 13, `the run's rooms are made, thirteen to walk and the other door of each fork, and the first entered (${JSON.stringify(st)})`);
  assert.equal(st.save, start.room, 'the save still wakes where the run began');
  assert.ok(st.foes >= 3 && !st.visited, `foes stand in it, and it is not on the map (${JSON.stringify(st)})`);
  await page.screenshot({ path: 'qa/wilderness-room.png' });

  // ---- clearing the room: manna from each foe, a Strand from the last
  const clear = await E(() => {
    const w = window.__remnant.world, before = w.d.maxHp;
    for (const e of w.classic.ents.filter((e) => e.isFoe)) { e.hp = 0; e.die(); }
    const drops = w.classic.ents.filter((e) => e.loot && (e.loot.manna || e.loot.strand));
    for (const d of drops) { d.remove = true; w.collect(d.loot); }
    const s = window.__remnant.wilds.state();
    return { manna: s.manna, strands: s.strands, drops: drops.length, before, after: w.d.maxHp };
  });
  const strands = clear.strands.zeal + clear.strands.wisdom + clear.strands.endurance;
  assert.ok(clear.manna >= 3, `each foe drops manna (${JSON.stringify(clear)})`);
  assert.equal(strands, 1, 'the cleared room gives one Strand');
  assert.ok(clear.after > clear.before, `a Strand raises health (${JSON.stringify(clear)})`);

  // ---- the way on: the room's far end, by the low door
  // Stand on the ground a few tiles from it, and walk through.
  await E(() => { const w = window.__remnant.world, r = w.room, x = r.w - 17; let y = 13; while (y < r.h && r.rows[y][x] !== '#') y++; w.player.placeAt(x * 16 + 8, y * 16, 1); w.controls.setTouchAxis(1, 0); });
  await page.waitForFunction(() => window.__remnant.world.room.id === window.__remnant.wilds.state()?.ids[1], null, { timeout: 20000 });
  await E(() => window.__remnant.world.controls.setTouchAxis(0, 0));
  await settled();
  console.log('Run: the rooms are made, a cleared room pays manna and a Strand, and the low door leads on');

  // ---- the well: a Psalm for the run, a Strand for manna; manna kept past it is lost
  await E(() => { const w = window.__remnant.world, ids = window.__remnant.wilds.state().ids; w.collect({ manna: 30 }); w.goTo(ids[3], 'left'); });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_well]'), null, { timeout: 20000 });
  await page.screenshot({ path: 'qa/wilderness-well.png' });
  const psalm = await E(() => document.querySelector('[data-k^=wild_psalm_]').dataset.k.slice(11));
  const atk0 = await E(() => window.__remnant.world.d.atk);
  await page.click(`[data-k=wild_psalm_${psalm}]`);
  await page.click('[data-k=wild_strand_zeal]');
  const well = await E((p) => ({ s: window.__remnant.wilds.state(), wears: window.__remnant.psalms.wears(window.__remnant.world.save, p), owned: window.__remnant.world.save.psalms?.owned ?? [], atk: window.__remnant.world.d.atk }), psalm);
  assert.ok(well.wears && !well.owned.includes(psalm), `the Psalm is worn for the run, and not owned (${psalm})`);
  assert.ok(well.s.strands.zeal >= 1 && well.s.manna < 33 && well.atk > atk0, `manna buys a Strand of Zeal, and blows strike harder (${JSON.stringify(well)})`);
  await page.click('[data-k=wild_go_on]');
  await E(() => window.__remnant.world.goTo(window.__remnant.wilds.state().ids[4], 'left'));
  await settled();
  assert.equal(await E(() => window.__remnant.wilds.state().manna), 0, 'manna kept past the well is lost');
  console.log(`Well: ${psalm} for the run, a Strand of Zeal for manna, the rest of the manna lost after`);

  // ---- the Morning Gate: the boss rises; its fall ends the run and pays
  const silver0 = await E(() => window.__remnant.world.save.silver);
  await E(() => window.__remnant.world.goTo(window.__remnant.wilds.state().ids[12], 'left'));
  await page.waitForFunction(() => window.__remnant.world.classic.boss, null, { timeout: 20000 });
  const boss = await E(() => ({ key: window.__remnant.wilds.state().bossKey, hp: window.__remnant.world.classic.boss.maxHp }));
  assert.ok(boss.hp >= 1800, `a boss stands at the gate (${JSON.stringify(boss)})`);
  await E(() => { const c = window.__remnant.world.classic; c.onBossDefeated(c.boss); });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_end]'), null, { timeout: 20000 });
  const won = await E(() => ({ text: document.querySelector('[data-k=wild_end]').textContent, silver: window.__remnant.world.save.silver, wins: window.__remnant.world.save.flags.wild_wins, defeated: window.__remnant.world.save.defeated.includes(window.__remnant.wilds.state().bossKey) }));
  assert.ok(/Morning Gate is passed/.test(won.text) && won.silver > silver0 && won.wins === 1, `the gate passed pays silver (${JSON.stringify(won)})`);
  assert.equal(await E(() => window.__remnant.world.save.wild?.learned.length), 1, 'the gate teaches its own Pattern');
  assert.match(won.text, /learned /, 'and the end card names it');
  await page.screenshot({ path: 'qa/wilderness-gate.png' });
  await page.click('[data-k=wild_leave]');
  await settled(start.room);
  const back = await E((p) => ({ st: window.__remnant.wilds.state(), rooms: Object.keys(window.__remnant.rooms).filter((k) => k.startsWith('wild_')).length, wears: window.__remnant.psalms.wears(window.__remnant.world.save, p), bare: window.__remnant.world.d === window.__remnant.world.heroD() }), psalm);
  assert.ok(!back.st && back.rooms === 0 && !back.wears && back.bare, `leaving clears the run, its rooms, Psalm and Strands (${JSON.stringify(back)})`);
  console.log(`Gate: ${boss.key} at ${boss.hp} health; its fall paid ${won.silver - silver0} silver and the way home`);

  // ---- a fall ends the run, with no shade
  await E(() => window.__remnant.wilds.start(77));
  await settled();
  const shades0 = await E(() => (window.__remnant.world.save.shades ?? []).length);
  await E(() => { const p = window.__remnant.world.player; p.invuln = 0; p.hurt({ dmg: 1e6, dir: 1 }); });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_end]'), null, { timeout: 20000 });
  assert.match(await E(() => document.querySelector('[data-k=wild_end]').textContent), /The run ends/);
  assert.equal(await E(() => (window.__remnant.world.save.shades ?? []).length), shades0, 'no shade is left in a room that will be gone');
  await page.click('[data-k=wild_leave]');
  await settled(start.room);
  assert.ok(await E(() => window.__remnant.world.player.hp === window.__remnant.world.player.maxHp), 'home whole');
  console.log('Fall: the run ended, no shade, home whole');

  // ---- Patterns (phase 3): found at a land's end, learned at the well, kept; the wells' lasting steps
  await E(() => { const s = window.__remnant.world.save; s.wild = { learned: [], vial: 0, strand: 0, reroll: 0 }; });
  await E(() => window.__remnant.wilds.start(314));
  await settled();
  await E(() => window.__remnant.world.goTo(window.__remnant.wilds.state().ids[2], 'left'));
  await settled();
  const found = await E(() => {
    const w = window.__remnant.world;
    for (const e of w.classic.ents.filter((e) => e.isFoe)) { e.hp = 0; e.die(); }
    const drops = w.classic.ents.filter((e) => e.loot && (e.loot.manna || e.loot.strand || e.loot.pattern));
    for (const d of drops) { d.remove = true; w.collect(d.loot); }
    return { carried: window.__remnant.wilds.state().carried, scrolls: drops.filter((d) => d.loot.pattern).length };
  });
  assert.ok(found.scrolls === 1 && found.carried.length === 1, `the land's guardian leaves a Pattern (${JSON.stringify(found)})`);
  const pid = found.carried[0];
  await E(() => { const w = window.__remnant.world; w.collect({ manna: 60 }); w.goTo(window.__remnant.wilds.state().ids[3], 'left'); });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_well]'), null, { timeout: 20000 });
  await page.screenshot({ path: 'qa/wilderness-patterns.png' });
  const manna0 = await E(() => window.__remnant.wilds.state().manna);
  await page.click(`[data-k=wild_learn_${pid.replace(':', '_')}]`);
  await page.click('[data-k=wild_step_vial]');
  const learnt = await E(() => ({ wild: window.__remnant.world.save.wild, s: window.__remnant.wilds.state(), vialBtn: document.querySelector('[data-k=wild_step_vial]').disabled }));
  assert.ok(learnt.wild.learned.includes(pid) && learnt.s.carried.length === 0, `learned at the well, kept in the save (${JSON.stringify(learnt)})`);
  assert.ok(learnt.wild.vial === 1 && learnt.s.vials === 1 && learnt.vialBtn && learnt.s.manna === manna0 - 12 - 30, `A Second Jar is bought once, and serves this run too (${JSON.stringify(learnt)})`);
  await page.click('[data-k=wild_go_on]');
  const drank = await E(() => { const w = window.__remnant.world, p = w.player; w.save.balm = 0; p.hp = 10; p.startHeal(); return { state: p.state, vials: window.__remnant.wilds.state().vials, balm: w.save.balm }; });
  assert.ok(drank.state === 'heal' && drank.vials === 0 && drank.balm === 0, `the spare vial is drunk once the journey's Balm is gone (${JSON.stringify(drank)})`);
  // A new run: a Strand to begin with, the spare vial again, and a gift chosen at the start.
  await E(() => { const w = window.__remnant.world.save.wild; w.strand = 2; if (!w.learned.includes('gift:serpent')) w.learned.push('gift:serpent'); });
  await E(() => window.__remnant.world.goTo('sanctuary', 'start'));
  await settled('sanctuary');
  await E(() => window.__remnant.wilds.start(2718));
  await page.waitForFunction(() => document.querySelector('[data-k=wild_gift_serpent]'), null, { timeout: 20000 });
  await page.click('[data-k=wild_gift_serpent]');
  const begun = await E(() => window.__remnant.wilds.state());
  assert.ok(begun.gift === 'serpent' && begun.vials === 1 && begun.strands.zeal + begun.strands.wisdom + begun.strands.endurance === 2, `the lasting steps and the gift carry into the run (${JSON.stringify(begun)})`);
  const turned = await E(() => { const p = window.__remnant.world.player; p.invuln = 0; p.hurt({ dmg: 1e6, dir: 1 }); return { dead: p.dead, hp: p.hp, max: p.maxHp, revived: window.__remnant.wilds.state().revived }; });
  assert.ok(!turned.dead && turned.revived && Math.abs(turned.hp - turned.max / 2) <= 1, `the Serpent of Brass turns back the first fall (${JSON.stringify(turned)})`);
  await E(() => { const p = window.__remnant.world.player; p.invuln = 0; p.hurt({ dmg: 1e6, dir: 1 }); });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_end]'), null, { timeout: 20000 });
  await page.click('[data-k=wild_leave]');
  await settled(start.room);
  console.log(`Patterns: ${pid} found at a land's end and learned at the well; A Second Jar bought and drunk; two Strands and the Serpent at a new run's start, which turned back one fall`);

  // ---- the Refiner's Fire on a run (phase 4): heat 1 opens first; passing it seals it, pays a cape and opens heat 2
  await E(() => { window.__remnant.world.save.wild.learned = []; delete window.__remnant.world.save.wild.heat; });
  await E(() => window.__remnant.world.goTo('sanctuary', 'start'));
  await settled('sanctuary');
  await E(() => window.__remnant.wilds.card());
  await page.waitForFunction(() => document.querySelector('[data-k=wild_start]'), null, { timeout: 10000 });
  const card = await E(() => ({ h1: !!document.querySelector('[data-k=wild_run_1]'), h2: !!document.querySelector('[data-k=wild_run_2]'), daily: document.querySelector('[data-k=wild_daily]')?.textContent ?? '' }));
  assert.ok(card.h1 && !card.h2 && /ranked/.test(card.daily), `the card offers heat 1 alone and Today's Wilderness (${JSON.stringify(card)})`);
  await page.screenshot({ path: 'qa/wilderness-heat-card.png' });
  await page.click('[data-k=wild_not_now]');
  const foeHp = async (heat) => {
    await E((h) => window.__remnant.wilds.start(4242, { heat: h }), heat);
    await settled();
    const r = await E(() => ({ heat: window.__remnant.wilds.state().heat, hp: window.__remnant.world.classic.ents.filter((e) => e.isFoe).map((e) => e.maxHp) }));
    return r;
  };
  const cold = await foeHp(0);
  await E(() => window.__remnant.world.goTo('sanctuary', 'start'));
  await settled('sanctuary');
  const hot = await foeHp(1);
  assert.equal(hot.heat, 1, 'the run runs at heat 1');
  assert.ok(hot.hp.length === cold.hp.length && hot.hp.every((v, i) => Math.abs(v / cold.hp[i] - 1.4) < 0.05), `Tried Metal: foes have 40% more health (${JSON.stringify({ cold, hot })})`);
  await E(() => window.__remnant.world.goTo(window.__remnant.wilds.state().ids[12], 'left'));
  await page.waitForFunction(() => window.__remnant.world.classic.boss, null, { timeout: 20000 });
  await E(() => { const c = window.__remnant.world.classic; c.onBossDefeated(c.boss); });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_end]'), null, { timeout: 20000 });
  const sealed = await E(() => ({ text: document.querySelector('[data-k=wild_end]').textContent, heat: window.__remnant.world.save.wild.heat, capes: window.__remnant.world.save.store?.capes ?? [], again: document.querySelector('[data-k=wild_again]').textContent }));
  assert.ok(sealed.heat === 1 && sealed.capes.includes('wild_sand') && /first time/.test(sealed.text) && /heat 1/.test(sealed.again), `heat 1 passed is kept and pays its cape (${JSON.stringify(sealed)})`);
  await page.click('[data-k=wild_leave]');
  await settled(start.room);
  await E(() => window.__remnant.wilds.card());
  await page.waitForFunction(() => document.querySelector('[data-k=wild_start]'), null, { timeout: 10000 });
  assert.ok(await E(() => !!document.querySelector('[data-k=wild_run_2]') && !document.querySelector('[data-k=wild_run_3]')), 'heat 2 opens, and no further');
  await page.click('[data-k=wild_not_now]');

  // ---- Fasting (heat 3): no spare vial, and the well restores no Balm
  await E(() => { const w = window.__remnant.world.save.wild; w.heat = 2; w.vial = 1; w.learned = []; });
  await E(() => window.__remnant.wilds.start(4242, { heat: 3 }));
  await settled();
  const fast = await E(() => window.__remnant.wilds.state());
  assert.ok(fast.heat === 3 && fast.vials === 0, `the spare vial is sealed under Fasting (${JSON.stringify(fast)})`);
  await E(() => { const w = window.__remnant.world; w.save.balm = 0; w.goTo(window.__remnant.wilds.state().ids[3], 'left'); });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_well]'), null, { timeout: 20000 });
  assert.equal(await E(() => window.__remnant.world.save.balm), 0, 'the well restores no Balm under Fasting');
  await page.click('[data-k=wild_go_on]');
  await E(() => window.__remnant.world.goTo('sanctuary', 'start'));
  await settled('sanctuary');
  console.log('Heat: Tried Metal ×1.4 on every foe; heat 1 passed pays Wilderness Sand and opens heat 2; Fasting seals the vial and the well\'s Balm');

  // ---- Today's Wilderness: the date's seed, the day's first run ranked on its own board
  await E(() => { window.__remnant.world.save.wild.learned = []; return window.__remnant.wilds.start(1, { daily: true }); });
  await settled();
  const day1 = await E(() => window.__remnant.wilds.state());
  assert.ok(day1.daily && day1.ranked && day1.heat === 0 && day1.seed !== 1, `today's run takes the date's seed and is ranked (${JSON.stringify(day1)})`);
  await E(() => { const p = window.__remnant.world.player; p.invuln = 0; p.hurt({ dmg: 1e6, dir: 1 }); });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_end]'), null, { timeout: 20000 });
  const ranked = await E(() => ({ text: document.querySelector('[data-k=wild_end]').textContent, board: JSON.parse(localStorage.getItem('remnant.wilds-board.v1') ?? 'null'), runs: window.__remnant.world.save.flags.wild_day_runs }));
  assert.ok(/ranked: place 1/.test(ranked.text) && ranked.board?.length === 1 && ranked.runs === 1, `the ranked run is on the board (${JSON.stringify(ranked)})`);
  await page.click('[data-k=wild_leave]');
  await settled(start.room);
  await E(() => window.__remnant.wilds.start(2, { daily: true }));
  await settled();
  const day2 = await E(() => window.__remnant.wilds.state());
  assert.ok(day2.seed === day1.seed && !day2.ranked, `the same rooms again, unranked (${JSON.stringify(day2)})`);
  await E(() => window.__remnant.world.goTo('sanctuary', 'start'));
  await settled('sanctuary');
  const counted = await E(() => { const f = window.__remnant.world.save.flags; return { rooms: f.wild_rooms, day: f.wild_day_runs, gates: f.wild_wins }; });
  assert.ok(counted.rooms >= 1 && counted.day === 2 && counted.gates === 2, `the Day's calls can read the Wilderness (${JSON.stringify(counted)})`);
  console.log(`Today's Wilderness: seed ${day1.seed}, the first run ranked (place 1), the second the same rooms unranked`);

  // ---- walking out of the run some other way ends it
  await E(() => window.__remnant.wilds.start(99));
  await settled();
  await E(() => window.__remnant.world.goTo('sanctuary', 'start'));
  await settled('sanctuary');
  assert.equal(await E(() => window.__remnant.wilds.state()), null, 'leaving the run\'s rooms ends it');

  // ---- a closed app keeps the run: the card offers it again, at the door of the room it was in, with its numbers
  const home = await E(() => { const w = window.__remnant.world; w.save.wild.learned = []; w.save.wild.reroll = 0; return w.save.room; });
  await E(() => window.__remnant.wilds.start(5150, { heat: 1 }));
  await settled();
  await E(() => {
    const w = window.__remnant.world;
    for (const e of w.classic.ents.filter((e) => e.isFoe)) { e.hp = 0; e.die(); }
    for (const d of w.classic.ents.filter((e) => e.loot && (e.loot.manna || e.loot.strand))) { d.remove = true; w.collect(d.loot); }
    w.collect({ manna: 40 });
    w.goTo(window.__remnant.wilds.state().ids[3], 'left');
  });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_well]'), null, { timeout: 20000 });
  const kept = await E(() => document.querySelector('[data-k^=wild_psalm_]').dataset.k.slice(11));
  await page.click(`[data-k=wild_psalm_${kept}]`);
  await page.click('[data-k=wild_strand_endurance]');
  const was = await E(() => ({ s: window.__remnant.wilds.state(), saved: window.__remnant.wilds.saved() }));
  assert.ok(was.saved && was.saved.i === 3 && was.saved.manna === was.s.manna && was.saved.psalms.includes(kept) && was.saved.found.includes(0), `the run is kept in the save as it changes (${JSON.stringify(was.saved)})`);
  const reload = async () => {
    await page.goto(base + '?debug&nostory&autostart');
    await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  };
  await reload();
  const woke = await E(() => ({ st: window.__remnant.wilds.state(), room: window.__remnant.world.room.id, save: window.__remnant.world.save.room, stored: JSON.parse(localStorage.getItem('remnant-phaser.save.v2')).wild?.run ?? null, rooms: Object.keys(window.__remnant.rooms).filter((k) => k.startsWith('wild_')).length }));
  assert.ok(!woke.st && woke.room === home && woke.save === home && woke.rooms === 0, `the app wakes on the journey, where the run began (${JSON.stringify(woke)})`);
  assert.ok(woke.stored?.seed === 5150 && woke.stored.i === 3, 'the run is in the journey\'s own save (and so in every backup)');
  await E(() => window.__remnant.wilds.card());
  await page.waitForFunction(() => document.querySelector('[data-k=wild_resume]'), null, { timeout: 10000 });
  const offer = await E(() => ({ first: document.querySelector('[data-k=wild_start] button').dataset.k, text: document.querySelector('[data-k=wild_resume]').textContent, abandon: !!document.querySelector('[data-k=wild_abandon]'), fresh: !!document.querySelector('[data-k=wild_run_0]') }));
  assert.ok(offer.first === 'wild_resume' && /the well · heat 1/.test(offer.text) && offer.abandon && !offer.fresh, `the card offers the run first, with its land, room and heat (${JSON.stringify(offer)})`);
  await page.screenshot({ path: 'qa/wilderness-resume.png' });
  await page.click('[data-k=wild_resume]');
  await page.waitForFunction((id) => window.__remnant.world.room.id === id && !window.__remnant.world.transitioning, was.s.ids[3], { timeout: 20000 });
  await page.waitForFunction(() => document.querySelector('[data-k=wild_well]'), null, { timeout: 20000 });
  const back2 = await E((p) => ({ s: window.__remnant.wilds.state(), wears: window.__remnant.psalms.wears(window.__remnant.world.save, p), taken: !document.querySelector('[data-k^=wild_psalm_]'), save: window.__remnant.world.save.room, x: window.__remnant.world.player.x }), kept);
  for (const k of ['seed', 'i', 'manna', 'heat', 'gift', 'kills']) assert.deepEqual(back2.s[k], was.s[k], `resumed with the same ${k} (${JSON.stringify({ was: was.s, now: back2.s })})`);
  assert.deepEqual(back2.s.strands, was.s.strands, 'and the same Strands');
  assert.ok(back2.wears && back2.taken && back2.save === home && back2.x < 80, `the run's Psalm is worn again, the well's Psalm stays taken, the hero is at the door, and the journey's room has not moved (${JSON.stringify(back2)})`);
  await page.click('[data-k=wild_go_on]');
  console.log(`Resume: a reload woke on the journey; the card took the run up at the well (heat 1, ${back2.s.manna} manna, ${kept} worn)`);

  // A ranked run taken up on another day goes on unranked; a cleared room stands empty when taken up at its door.
  await E(() => window.__remnant.world.goTo(window.__remnant.wilds.state().ids[4], 'left'));
  await settled();
  await E(() => { const w = window.__remnant.world; for (const e of w.classic.ents.filter((e) => e.isFoe)) { e.hp = 0; e.die(); } for (const d of w.classic.ents.filter((e) => e.loot)) { d.remove = true; w.collect(d.loot); } });
  await reload();
  await E(() => { const w = window.__remnant.world, r = w.save.wild.run; r.daily = true; r.ranked = true; r.day = '2000-01-01'; });
  await E(() => window.__remnant.wilds.card());
  await page.waitForFunction(() => document.querySelector('[data-k=wild_resume]'), null, { timeout: 10000 });
  assert.match(await E(() => document.querySelector('[data-k=wild_start]').textContent), /another day: it goes on unranked/);
  await page.click('[data-k=wild_resume]');
  await page.waitForFunction((id) => window.__remnant.world.room.id === id && !window.__remnant.world.transitioning, was.s.ids[4], { timeout: 20000 });
  const later = await E(() => ({ s: window.__remnant.wilds.state(), foes: window.__remnant.world.classic.ents.filter((e) => e.isFoe && !e.remove).length }));
  assert.ok(later.s.daily && !later.s.ranked && later.foes === 0, `unranked, and the cleared room is empty (${JSON.stringify(later)})`);

  // Leaving the World without a reload (to the title, the Horde, the Watch) keeps the run: the next World offers it.
  await E(() => { const w = window.__remnant.world; window.oldHero = w.player; w.quitToTitle(); });
  await page.waitForFunction(() => window.__remnant.game.scene.isActive('title'), null, { timeout: 20000 });
  await E(() => window.__remnant.game.scene.getScene('title').scene.start('world', { fresh: false }));
  await page.waitForFunction(() => { const w = window.__remnant.world; return w.player && w.player !== window.oldHero && w.room && !w.transitioning && w.player.onGround; }, null, { timeout: 30000 });
  const anew = await E(() => ({ saved: window.__remnant.wilds.saved()?.i, st: window.__remnant.wilds.state(), room: window.__remnant.world.room.id }));
  assert.ok(anew.saved === 4 && !anew.st && !anew.room.startsWith('wild_'), `a run left for the title is still kept, not in memory (${JSON.stringify(anew)})`);
  await E(() => window.__remnant.wilds.card());
  await page.waitForFunction(() => document.querySelector('[data-k=wild_resume]'), null, { timeout: 10000 });
  await page.click('[data-k=wild_resume]');
  await page.waitForFunction((id) => window.__remnant.world.room.id === id && !window.__remnant.world.transitioning, was.s.ids[4], { timeout: 20000 });
  // A fight not yet won keeps the manna it was entered with (its foes all stand again); a room cleared with its
  // Strand still lying on the floor gives it when taken up again.
  await E(() => window.__remnant.world.goTo(window.__remnant.wilds.state().forks[5].find((d) => d.stop !== 'passage').id, 'left'));
  await settled();
  const five = await E(() => window.__remnant.wilds.state().ids[5]);
  const entry = await E(() => {
    const w = window.__remnant.world, m0 = window.__remnant.wilds.state().manna;
    const f = w.classic.ents.find((e) => e.isFoe && !e.remove); f.hp = 0; f.die();
    w.collect({ manna: 9 }); w.persist();
    return { m0, saved: window.__remnant.wilds.saved().manna, live: window.__remnant.wilds.state().manna };
  });
  assert.ok(entry.live > entry.m0 && entry.saved === entry.m0, `the saved run keeps the manna it entered the fight with (${JSON.stringify(entry)})`);
  const owed = await E(() => {
    const w = window.__remnant.world;
    w.player.styleMeter.peak = 0;
    for (const e of w.classic.ents.filter((e) => e.isFoe && !e.remove)) { e.hp = 0; e.die(); }
    w.persist();
    const st = window.__remnant.wilds.state();
    return { strands: st.strands.zeal + st.strands.wisdom + st.strands.endurance, saved: window.__remnant.wilds.saved().owed };
  });
  assert.ok(owed.saved?.strand, `a cleared room's Strand not yet in hand is kept as owed (${JSON.stringify(owed)})`);
  await reload();
  await E(() => window.__remnant.wilds.card());
  await page.waitForFunction(() => document.querySelector('[data-k=wild_resume]'), null, { timeout: 10000 });
  await page.click('[data-k=wild_resume]');
  await page.waitForFunction((id) => window.__remnant.world.room.id === id && !window.__remnant.world.transitioning, five, { timeout: 20000 });
  const paid = await E(() => { const st = window.__remnant.wilds.state(); return { strands: st.strands.zeal + st.strands.wisdom + st.strands.endurance, owed: window.__remnant.wilds.saved()?.owed ?? null }; });
  assert.ok(paid.strands === owed.strands + 1 && !paid.owed, `taken up again, the room gives its Strand (${JSON.stringify({ owed, paid })})`);
  console.log(`Kept: a run left for the title is offered again; a fight's manna is kept from its entry (${entry.m0}); an owed Strand is given on resume`);

  // Abandon: the run ends as a fall would, and the card offers a new one.
  await reload();
  const board0 = await E(() => (JSON.parse(localStorage.getItem('remnant.wilds-board.v1') ?? '[]') ?? []).length);
  await E(() => window.__remnant.wilds.card());
  await page.waitForFunction(() => document.querySelector('[data-k=wild_abandon]'), null, { timeout: 10000 });
  await page.click('[data-k=wild_abandon]');
  await page.waitForFunction(() => document.querySelector('[data-k=wild_run_0]'), null, { timeout: 10000 });
  const gone = await E(() => ({ saved: window.__remnant.wilds.saved(), stored: JSON.parse(localStorage.getItem('remnant-phaser.save.v2')).wild?.run ?? null, st: window.__remnant.wilds.state(), board: (JSON.parse(localStorage.getItem('remnant.wilds-board.v1') ?? '[]') ?? []).length }));
  assert.ok(!gone.saved && !gone.stored && !gone.st && gone.board === board0, `abandoning clears the kept run; an unranked run goes on no board (${JSON.stringify(gone)})`);
  await page.click('[data-k=wild_not_now]');
  // A kept run that will not read is dropped, and the journey loads all the same.
  await E(() => { const w = window.__remnant.world; w.save.wild.run = { seed: 'x', i: 99, ret: 5 }; w.persist(); });
  await reload();
  assert.equal(await E(() => window.__remnant.wilds.saved()), null, 'a broken kept run is dropped on load');
  console.log('Resume: a ranked run of another day goes on unranked; a cleared room stands empty; Abandon clears the kept run; a broken one is dropped');

  assert.deepEqual(errors, []);
  console.log('Wilderness: rooms made to be crossed, manna and Strands, the well, the gate, the fall, the way out');
} finally {
  await browser.close();
  close();
}
