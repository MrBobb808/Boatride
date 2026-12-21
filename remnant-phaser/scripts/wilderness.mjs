// The Wilderness (POLISH_PLAN §22 phase 2): a run of rooms made at its start. Every fight room can be crossed with a
// plain jump (steps and pit walls three tiles at most, pits three wide); a run is three lands of three fights, a well
// after each and the Morning Gate; the save's room stays where the run began. Foes drop manna and a cleared room its
// Strand; the well offers a Psalm worn for the run only and Strands for manna, and manna kept past it is lost; the
// boss falling ends the run with its pay; a fall ends it with no shade; leaving the run's rooms ends it. Run after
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
    const out = { runs: 0, fights: 0, worstRise: 0, widestPit: 0, stops: '' };
    for (let seed = 1; seed <= 40; seed++) {
      const p = window.__remnant.wilds.plan(seed, 'probe_');
      out.runs++; out.stops = p.stops.join(',');
      p.rooms.forEach((r, i) => {
        if (p.stops[i] !== 'fight') return;
        out.fights++;
        const top = r.interior ? 2 : 0;
        // Ground: the first stone below the ceiling in each column (ledges are one-way and not counted).
        const ground = [...Array(r.w).keys()].map((x) => { for (let y = top; y < r.h; y++) if ('#B'.includes(r.rows[y][x]) && x > 1) return y; return r.h; });
        for (let x = 2; x < r.w - 1; x++) out.worstRise = Math.max(out.worstRise, ground[x] - ground[x + 1], ground[x + 1] - ground[x] > 3 && ground[x + 1] < 21 ? 99 : 0);
        let run = 0; for (let x = 2; x < r.w; x++) { run = r.rows[20]?.[x] === '^' ? run + 1 : 0; out.widestPit = Math.max(out.widestPit, run); }
        const sp = r.spawns.left; if (!'#B'.includes(r.rows[sp.y][sp.x]) || r.rows[sp.y - 1][sp.x] !== '.') out.worstRise = 999;
      });
    }
    return out;
  });
  assert.equal(shape.stops, 'fight,fight,fight,rest,fight,fight,fight,rest,fight,fight,fight,rest,boss', 'three lands of three fights, a well after each, then the gate');
  assert.ok(shape.worstRise <= 3, `no step or pit wall higher than three tiles (${JSON.stringify(shape)})`);
  assert.ok(shape.widestPit <= 3, `no pit wider than three tiles (${JSON.stringify(shape)})`);
  console.log(`Shape: ${shape.fights} fight rooms in ${shape.runs} runs, steps ≤ ${shape.worstRise} tiles, pits ≤ ${shape.widestPit} wide`);

  // ---- a run begins: its rooms exist, the save's room stays put
  const start = await E(() => { const w = window.__remnant.world; return { room: w.room.id, spawn: w.save.spawn }; });
  await E(() => window.__remnant.wilds.start(4242));
  await settled();
  let st = await E(() => ({ s: window.__remnant.wilds.state(), room: window.__remnant.world.room.id, save: window.__remnant.world.save.room, rooms: Object.keys(window.__remnant.rooms).filter((k) => k.startsWith('wild_')).length, foes: window.__remnant.world.classic.ents.filter((e) => e.isFoe).length, visited: window.__remnant.world.save.visited.some((v) => v.startsWith('wild_')) }));
  assert.ok(st.room === st.s.ids[0] && st.rooms === 13, `the run's thirteen rooms are made and the first entered (${JSON.stringify(st)})`);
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

  // ---- the way on: the room's far edge
  // Stand on the ground a few tiles from the far edge, and walk off it.
  await E(() => { const w = window.__remnant.world, r = w.room, x = r.w - 4; let y = 2; while (y < r.h && r.rows[y][x] !== '#') y++; w.player.placeAt(x * 16 + 8, y * 16, 1); w.controls.setTouchAxis(1, 0); });
  await page.waitForFunction(() => window.__remnant.world.room.id === window.__remnant.wilds.state()?.ids[1], null, { timeout: 20000 });
  await E(() => window.__remnant.world.controls.setTouchAxis(0, 0));
  await settled();
  console.log('Run: the rooms are made, a cleared room pays manna and a Strand, and the far edge leads on');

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
  assert.ok(found.scrolls === 1 && found.carried.length === 1, `the land's last fight leaves a Pattern (${JSON.stringify(found)})`);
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

  // ---- walking out of the run some other way ends it
  await E(() => window.__remnant.wilds.start(99));
  await settled();
  await E(() => window.__remnant.world.goTo('sanctuary', 'start'));
  await settled('sanctuary');
  assert.equal(await E(() => window.__remnant.wilds.state()), null, 'leaving the run\'s rooms ends it');

  assert.deepEqual(errors, []);
  console.log('Wilderness: rooms made to be crossed, manna and Strands, the well, the gate, the fall, the way out');
} finally {
  await browser.close();
  close();
}
