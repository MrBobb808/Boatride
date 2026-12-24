// The Horde as the field outside the gate (scenes/Horde.ts, src/game/horde/). Its first minute fights at once: a ring
// climbs out of the ground, the first card is seconds away, and formations come on, each marked and each one that can
// be walked out of (waves.ts). The scene is stepped by hand, so the times are the game's own and not the machine's.
// Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout });

/** A page on the Horde, its own loop asleep, with `F.step(seconds, each)` to run it: cards are taken as they come. */
async function open(size, query = '&nocamp&fresh', context = {}, save) {
  const page = await (await browser.newContext({ viewport: size, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ...context })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  if (save) await page.addInitScript(save);
  await page.goto(base + '?debug&horde' + query);
  await until(page, () => window.__remnant?.horde?.hero?.sprite && window.__remnant.game.scene.isActive('horde'));
  await E(page, () => {
    const h = window.__remnant.horde, game = h.game, F = window.F = { t: 1e6, clock: 0, stick: null };
    game.loop.sleep();
    F.hold = () => { const ui = h.ui.update.bind(h.ui); h.ui.update = (...a) => { ui(...a); if (F.stick) { h.ui.mx = F.stick[0]; h.ui.my = F.stick[1]; } }; };
    F.hold();
    /** The run begun again, as a player would. */
    F.again = (data) => { h.scene.restart(data); F.draw(); F.draw(); F.hold(); };
    F.step = (sec, each, cards = true) => {
      for (let i = 0; i < Math.round(sec * 60); i++) {
        F.t += 1000 / 60;
        if (h.overlay && cards) F.press('hz_card_0');
        else F.clock += 1 / 60;
        h.sys.step(F.t, 1000 / 60); h.cameras.main.preRender();
        if (each?.() === false) return;
      }
    };
    // A fresh tap: the menus let a click by that no press came before.
    F.press = (k) => { const b = document.querySelector(`[data-k=${k}]`); if (b) { window.dispatchEvent(new Event('pointerdown')); b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); } return !!b; };
    F.draw = () => { F.t += 1000 / 60; game.step(F.t, 1000 / 60); };
    /** An empty field on a stage, its trickle, first ring and formations held back. */
    F.empty = (stage) => { h.boss?.destroy(); h.boss = null; h.startStage(stage); h.spawning = (dt) => h.waves.update(dt); h.waves.wait = 1e9; h.swarm.clear(); h.hazards.clear(); h.pickups.clear(); h.arsenal.lv.clear(); h.auto = false; F.stick = null; h.hp = h.maxHp; h.invuln = 0; h.hero.x = h.hero.y = 0; h.cameras.main.preRender(); };
  });
  return page;
}

try {
  for (const [how, size] of [['upright', { width: 393, height: 852 }], ['sideways', { width: 844, height: 390 }]]) {
    // ---- a new save's first half minute, the hero walking slowly
    const p = await open(size);
    const first = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = { most: 0, ring: 0 };
      F.step(0.6); out.ring = h.swarm.count; out.near = h.swarm.list.filter((f) => f.alive && Math.hypot(f.x - h.hero.x, f.y - h.hero.y) < 190).length; out.under = h.swarm.list.filter((f) => f.alive && f.riseT > 0).length;
      F.step(29.4, () => { const a = F.clock * 0.35; F.stick = [Math.cos(a) * 0.45, Math.sin(a) * 0.45]; h.hp = Math.max(h.hp, h.maxHp * 0.5); out.most = Math.max(out.most, h.swarm.count); if (h.kills && !out.kill) out.kill = +F.clock.toFixed(1); if (h.overlay && !out.card) out.card = +F.clock.toFixed(1); });
      out.kills = h.kills; out.waves = [...h.waves.seen];
      return out;
    });
    assert.ok(first.near >= 12 && first.under > 0, `a ring climbs out of the ground round him (${JSON.stringify(first)})`);
    assert.ok(first.kill <= 3.5 && first.card <= 12 && first.kills >= 30, `the first falls by three seconds, the first card comes by twelve, and thirty are down by thirty (${JSON.stringify(first)})`);
    assert.ok(first.waves.length >= 1 && first.most <= 230, 'the first formation has come');

    // ---- one who only stands there is not dead at once
    const still = await E(p, () => { const h = window.__remnant.horde, F = window.F; let least = 1e9; for (let n = 0; n < 3; n++) { F.again(); F.stick = [0, 0]; let at = 40; const t = F.clock; F.step(40, () => { if (h.dead) { at = F.clock - t; return false; } }); least = Math.min(least, at); } return +least.toFixed(1); });
    assert.ok(still >= 25, `standing still in the first land is not death before twenty-five seconds (${still} s)`);
    console.log(`First minute, ${how}: first kill ${first.kill} s, first card ${first.card} s, ${first.kills} felled by 30 s, ${first.waves.join(', ')}; standing still lasted ${still === 40 ? 'past 40' : still} s at worst of three`);
    await p.close();

    // ---- the formations: what each brings, and that each can be walked out of from its mark
    const w = await open(size);
    const forms = await E(w, () => {
      const h = window.__remnant.horde, F = window.F, out = {};
      for (const [id, stage] of [['rush', 1], ['wall', 1], ['pincer', 1], ['ring', 1], ['banner', 2], ['flock', 3]]) {
        F.empty(stage); let hits = 0; const hurt = h.hurtHero; h.hurtHero = () => { hits++; return false; };
        h.waves.mark({ id, gap: 9, turn: 0.2 }); const said = h.ui.toastText.text;
        F.step(1); const early = h.swarm.count, marks = h.hazards.live;
        const z = h.hazards.list.find((o) => o.alive);
        // Out across the lane, or out by the gap; from the rest, straight away from where they come.
        const a = id === 'ring' ? z.a : id === 'rush' || id === 'flock' ? Math.atan2(z.dx, -z.dy) : Math.atan2(h.waves.dy, h.waves.dx) + (id === 'pincer' ? Math.PI / 2 : 0);
        F.stick = [Math.cos(a), Math.sin(a)]; h.hazards.list.forEach((o) => { if (o.alive && !o.soft) hits += 100; });
        F.step(5); out[id] = { said, early, marks, n: h.swarm.count, hits };
        h.hurtHero = hurt;
      }
      return out;
    });
    for (const [id, o] of Object.entries(forms)) assert.ok(o.early === 0 && o.marks > 0 && o.n >= 12 && o.n <= 34 && o.hits === 0 && o.said, `${id}: marked before it comes, up to 34 foes, and walked out of unhurt (${JSON.stringify(o)})`);

    // ---- each has its answer
    const answers = await E(w, () => {
      const h = window.__remnant.horde, F = window.F, out = {}, alive = () => h.swarm.list.filter((f) => f.alive);
      F.empty(1); h.hurtHero = () => false; h.waves.mark({ id: 'wall', gap: 9, turn: 0.2 }); F.step(1.3);
      const wall = alive().filter((f) => f.band); for (const f of wall.slice(0, 4)) h.kill(f, true); out.four = wall.filter((f) => f.alive && f.slowT > 0).length; h.kill(wall[4], true); out.five = wall.filter((f) => f.alive).every((f) => f.slowT > 1.5 && f.mt === 0);
      F.empty(2); h.waves.mark({ id: 'banner', gap: 9, turn: 0.2 }); F.step(2);
      const lead = alive().find((f) => f.elite), band = alive().filter((f) => f.band === lead.band && f !== lead); out.band = band.length; out.pole = h.waves.bands.some((b) => b.pole.visible);
      h.kill(lead, true); out.staggered = band.every((f) => f.slowT > 2 && f.slowK < 0.1); h.pickups.clear(); h.kill(band[0], true); out.gems = h.pickups.list.filter((d) => d.alive && d.kind === 'gem').length; F.step(0.05); out.down = !h.waves.bands.some((b) => b.pole.visible);
      // Rising, a foe can neither strike nor be struck.
      F.empty(1); const r = h.rise('husk', 20, 0); F.step(0.1); out.rising = [h.swarm.nearest(0, 0, 60) === null, r.x === 20]; F.step(0.6); out.risen = h.swarm.nearest(0, 0, 60) === r && !r.img.isCropped;
      // Out of sight a foe walks at twice its pace.
      F.empty(1); const far = h.spawnFoe(h.span.w / 2 + 200, 0, 'husk'), x0 = far.x; F.step(0.5); const fast = x0 - far.x; far.x = 150; far.y = 0; F.step(0.5); out.pace = +(fast / (150 - far.x)).toFixed(1);
      return out;
    });
    assert.ok(answers.four === 0 && answers.five, 'five shields down and the wall falters');
    assert.ok(answers.band >= 12 && answers.pole && answers.staggered && answers.gems === 2 && answers.down, `the standard down, its band stands staggered and leaves a gem more each (${JSON.stringify(answers)})`);
    assert.ok(answers.rising.every(Boolean) && answers.risen && answers.pace === 2, `what is still climbing out neither moves nor is struck, and the unseen hurry (${JSON.stringify(answers)})`);
    console.log(`Formations, ${how}: ${Object.entries(forms).map(([k, v]) => `${k} ${v.n}`).join(', ')}, all walked out of unhurt`);

    if (how === 'upright') {
      // ---- the deal: pure, never one twice running, none a land cannot send, and none by a monarch or a held altar
      const deals = await E(w, () => {
        const h = window.__remnant.horde, F = window.F; delete h.spawning; const out = { twice: 0, same: true, first: 0, gaps: [99, 0], kinds: {} };
        const read = (seed, stage, i) => { h.event.seed = seed; h.stage = stage; h.waves.i = i; const n = h.waves.next; return n; };
        for (let stage = 1; stage <= 9; stage++) { h.startStage(stage); const kinds = new Set(); let was = ''; for (let i = 0; i < 60; i++) { const a = read('day:2026-11-10', stage, i), b = read('day:2026-11-10', stage, i); if (a.id === was) out.twice++; was = a.id; kinds.add(a.id); if (a.id !== b.id || a.gap !== b.gap) out.same = false; if (!i) out.first = a.gap; else out.gaps = [Math.min(out.gaps[0], a.gap), Math.max(out.gaps[1], a.gap)]; } out.kinds[h.biome.id] = [...kinds].sort().join(' '); }
        h.hurtHero = () => false; h.event.seed = 'x'; h.startStage(1); h.event.plan = { id: 'shrine', at: 1, turn: 0.1 }; h.stageT = 13; h.waves.wait = 1; F.step(0.1); h.event.inside = true; h.event.state = 'on'; h.hero.x = h.event.x; h.hero.y = h.event.y + 10; F.step(4, () => { h.hero.x = h.event.x; h.hero.y = h.event.y + 10; h.event.fill = 0.2; }); out.held = h.waves.seen.length; h.event.hide(); F.step(3); out.after = h.waves.seen.length;
        h.startStage(1); h.event.plan = { id: 'brazier', at: 1, turn: 0.1 }; h.stageT = 71; h.waves.wait = 0; F.step(4.5); out.late = [h.waves.seen.length, h.boss ? 1 : 0]; F.step(2, () => h.boss ? false : true); h.waves.wait = 0; F.step(1); out.boss = [h.waves.seen.length, !!h.boss];
        return out;
      });
      assert.ok(deals.twice === 0 && deals.same && deals.first === 14 && deals.gaps[0] >= 12 && deals.gaps[1] <= 16, `sixty deals a land never repeat one twice running, and a seed always deals the same (${JSON.stringify(deals)})`);
      assert.ok(!/banner/.test(deals.kinds.ashen) && !/rush/.test(deals.kinds.shinar) && !/flock/.test(deals.kinds.shinar) && !/wall/.test(deals.kinds.graves) && /flock/.test(deals.kinds.valley), `no land is dealt a formation it has no foes for (${JSON.stringify(deals.kinds)})`);
      assert.ok(deals.held === 0 && deals.after === 1 && deals.late.join() === '0,0' && deals.boss.join() === '0,true', `none while the altar is held, in the last breath before a monarch, or beside one (${JSON.stringify(deals)})`);
    }
    await w.close();
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('horde field: all checks passed');
} catch (e) {
  console.error(e);
  console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  await close();
}
