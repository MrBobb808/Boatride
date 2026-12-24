// The Horde as the field outside the gate (scenes/Horde.ts, src/game/horde/). Its first minute fights at once: a ring
// climbs out of the ground, the first card is seconds away, and formations come on, each marked and each one that can
// be walked out of (waves.ts). Its nine lands are lit and furnished, and from the second stage each strikes in its own
// way, hero and horde alike (lands.ts, light.ts, dangers.ts). A first run is a Sally: out from the gate, three lands by
// the roads chosen, then dawn (gate.ts, roads.ts). Monarchs come in state and sweep the field as they fall, and elites have natures
// (boss.ts, fall.ts, elites.ts); evolved weapons look it, and the sixth and twelfth levels bring gifts (weapons.ts, gifts.ts). The scene is stepped by hand, so the times are the game's own and not the machine's.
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
    F.empty = (stage) => { h.boss?.destroy(); h.boss = null; h.startStage(stage); h.spawning = (dt) => h.waves.update(dt); h.waves.wait = 1e9; h.swarm.clear(); h.hazards.clear(); h.pickups.clear(); h.arsenal.lv.clear(); h.gifts.clear(); h.giftsDue = 0; h.auto = false; F.stick = null; h.hp = h.maxHp; h.invuln = 0; h.hero.x = h.hero.y = 0; h.cameras.main.preRender(); };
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

  // ---- nine lands: each with its own ground, lamps and landmarks, and its own danger, which can be walked out of
  {
    const p = await open({ width: 393, height: 852 });
    const lands = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = [];
      for (let stage = 1; stage <= 9; stage++) {
        F.empty(stage); F.step(0.2);
        const g = h.textures.get('hz-ground-' + h.biome.id).getSourceImage(), px = g.getContext('2d').getImageData(0, 0, g.width, g.height).data, sum = [0, 0, 0]; let n = 0;
        for (let i = 0; i < px.length; i += 404) { for (let c = 0; c < 3; c++) sum[c] += px[i + c]; n++; }
        const land = { id: h.biome.id, tile: g.width, look: sum.map((v) => Math.round(v / n)), kept: h.textures.getTextureKeys().filter((k) => k.startsWith('hz-ground-')).length, marks: h.terrain.marks.length, lamps: h.terrain.marks.filter((m) => m.lamp).length, lit: h.light.glows.filter((o) => o.visible).length, hits: 0, foes: 0, tell: 9, clear: h.terrain.marks.every((m) => Math.hypot(m.x, m.y) > 40) };
        // Its danger, eight times over, on one who walks straight out of it one way or another (or, failing that, as AUTO reads the ground); no dash.
        const hurt = h.hurtHero; let hits = 0; h.hurtHero = () => { hits++; return false; };
        for (let i = 0; i < 8; i++) {
          let best = 99;
          for (let way = 0; way <= 12 && best; way++) {
            h.event.seed = 'way' + i; h.dangers.stage(); h.hazards.clear(); h.hazards.update(0); h.swarm.clear(); h.hero.x = h.hero.y = 0; h.autoMx = h.autoMy = 0; hits = 0;
            h.auto = way === 12; F.stick = h.auto ? null : [Math.cos(way * 2.618), Math.sin(way * 2.618)];
            h.dangers.strike(h.biome.danger); for (const z of h.hazards.list) if (z.alive) land.tell = Math.min(land.tell, z.tell);
            F.step(3.4, () => { h.cds.dash = 9; h.pickups.clear(); if (h.biome.id === 'graves') h.swarm.clear(); if (hits) return false; });
            best = Math.min(best, hits);
          }
          land.hits += best;
        }
        F.stick = [0, 0];
        // And on foes who stand in it.
        h.auto = false; h.dangers.clear(); h.hazards.clear(); h.hazards.update(0); h.hero.x = h.hero.y = 0; h.dangers.strike(h.biome.danger);
        const row = [], z = h.hazards.list.find((o) => o.alive && o.both);
        for (let i = 0; i < 6; i++) { const on = z ? z.tell + 0.6 : 0, f = h.spawnFoe(z ? z.x + z.dx * z.len / 2 + z.vx * on + i * 3 : 260 + i * 9, z ? z.y + z.dy * z.len / 2 + z.vy * on : 0, h.biome.foes[2]); f.speed = 0; f.shootT = 99; row.push([f, f.hp]); }
        if (land.id === 'graves') { h.swarm.clear(); F.step(3); land.foes = h.swarm.count; }
        else { let wet = 0; F.step(3.2, () => { for (const [f] of row) { f.mt = 0; if (h.dangers.wet(f.x, f.y)) wet++; } }); land.foes = z ? row.filter(([f, hp]) => !f.alive || f.hp < hp).length : wet; }
        h.hurtHero = hurt; out.push(land);
      }
      return out;
    });
    for (const l of lands) assert.ok(l.tile === 1024 && l.kept <= 2 && l.marks >= 12 && l.lamps >= 4 && l.lit >= 2 && l.clear, `${l.id}: its own ground, at most two kept, landmarks and lamps, one in view from the first, none on his feet (${JSON.stringify(l)})`);
    for (const l of lands) assert.ok(l.hits === 0 && (l.tell >= 1.2 || l.id === 'mire') && l.foes > 0, `${l.id}: its danger is marked 1.2 s ahead, walked out of eight times of eight, and falls on the horde too (${JSON.stringify(l)})`);
    for (let i = 0; i < 9; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(...[0, 1, 2].map((c) => lands[i].look[c] - lands[j].look[c])) > 6, `${lands[i].id} is not ${lands[j].id} by its ground alone`);

    // When it comes: twenty seconds in, then every 18 to 24; never in the first stage, with a monarch, or while an altar is held.
    const when = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, D = h.dangers, out = { gaps: [] }, real = D.strike.bind(D); let last = 0; D.strike = () => { out.gaps.push(+(h.stageT - last).toFixed(1)); last = h.stageT; };
      h.hurtHero = () => false; h.auto = false; F.stick = [0, 0];
      const run = (stage) => { F.empty(stage); h.event.plan.at = 1e9; last = 0; for (let t = 0; t < 110 * 10; t++) { h.stageT = t / 10; D.due(0.1, 999); } };
      run(1); out.first = out.gaps.length; run(3); out.third = out.gaps.slice();
      out.gaps.length = 0; h.boss = {}; for (let i = 0; i < 400; i++) D.due(0.1, 999); h.boss = null; h.event.state = 'on'; h.event.plan.id = 'shrine'; h.event.inside = true; for (let i = 0; i < 400; i++) D.due(0.1, 999); out.held = out.gaps.length; h.event.inside = false; h.event.hide(); D.strike = real;
      // The lights: a blow lights the ground and is gone; Low keeps the dark and the lantern; Reduce flashes softens.
      F.empty(2); F.step(0.1); const lit = () => h.light.glows.slice(8).filter((o) => o.visible).length;
      h.light.flash(20, 20, 60, 0xffffff, 0.3); F.step(0.02); out.flash = lit(); out.bright = Math.max(...h.light.glows.slice(8).map((o) => o.visible ? o.alpha : 0)); F.step(0.5); out.gone = lit();
      return out;
    });
    assert.ok(when.first === 0 && when.third.length >= 4 && Math.abs(when.third[0] - 20) < 0.3 && when.third.slice(1).every((g) => g >= 17.8 && g <= 24.2) && when.held === 0, `a land strikes twenty seconds in and then every 18 to 24 (${JSON.stringify(when)})`);
    assert.ok(when.flash === 1 && when.gone === 0 && when.bright > 0.5, `a blow lights the ground for a moment (${JSON.stringify(when)})`);

    // ---- as many as there can ever be: what a step costs
    const full = await E(p, () => {
      const h = window.__remnant.horde, F = window.F; F.empty(3); h.hurtHero = () => false; h.hp = h.maxHp = 1e9;
      for (let i = 0; i < 300; i++) { const a = i * 2.4, r = 90 + (i % 40) * 6; h.spawnFoe(Math.cos(a) * r, Math.sin(a) * r); }
      const n = h.swarm.count, ms = []; for (let i = 0; i < 180; i++) { const t = performance.now(); F.step(1 / 60); ms.push(performance.now() - t); }
      ms.sort((a, b) => a - b); return { n, p50: +ms[90].toFixed(1), p90: +ms[162].toFixed(1), objects: h.worldLayer.length };
    });
    assert.ok(full.n === 230 && full.p50 < 16, `the field holds 230, and a step of it fits a frame (${JSON.stringify(full)})`);
    console.log(`Lands: nine grounds told apart, every danger walked out of; first at ${when.third[0]} s, then ${when.third.slice(1).join(', ')}; 230 foes cost ${full.p50} ms a step at the middle, ${full.p90} at the ninetieth`);
    await p.close();

    const low = await open({ width: 393, height: 852 }, '&nocamp&fresh', {}, () => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ quality: 'low', reduceFlashes: true, v: 5 })));
    const dim = await E(low, () => { const h = window.__remnant.horde, F = window.F; F.empty(2); h.light.flash(0, 0, 60, 0xffffff, 0.5); F.step(0.1); const a = { glows: h.light.glows.filter((o) => o.visible).length, dark: h.light.dark.visible && h.light.dark.alpha > 0.4 }, was = h.light.glows[0].scaleX; F.step(0.7); a.steady = h.light.glows[0].scaleX === was; return a; });
    assert.deepEqual(dim, { glows: 1, dark: true, steady: true }, 'at Low quality only the dark and his lantern are left, and with Reduce flashes it does not breathe');
    await low.close();
  }

  // ---- a monarch comes in state: nothing harms or is harmed until it has roared; the dash passes it by; and its fall
  // sweeps the field, each foe burning where it stands
  {
    const p = await open({ width: 393, height: 852 });
    const crowd = `(n) => { const h = window.__remnant.horde; for (let i = 0; i < n; i++) { const a = i * 2.4, r = 60 + (i * 13) % 190; h.spawnFoe(Math.cos(a) * r, Math.sin(a) * r); } }`;
    const come = await E(p, (crowd) => {
      const h = window.__remnant.horde, F = window.F, out = []; h.damageMade = 0;
      const more = eval(crowd);
      for (const stage of [1, 2, 3]) {
        F.empty(stage); more(60); h.met = {}; h.arsenal.lv.set('blade', 3); h.gauges[h.hero.id] = 1; F.step(0.05); h.hp = h.maxHp; h.raiseBoss();
        const b = h.boss, hp = b.hp, foes = h.swarm.list.filter((f) => f.alive).map((f) => [f, f.hp]), o = { name: b.name, hurt: 0, dark: 0, bars: 0, over: +(h.hero.y - b.y).toFixed(0), said: null, shut: false };
        const t0 = F.clock;
        F.step(4, () => { if (!b.entering) return false; h.invuln = 0; o.dark = Math.max(o.dark, h.light.dark.alpha); if (h.ui.frame[0].visible) o.bars++; if (b.harms) o.hurt++; h.hurtHero(9); if (o.said === null && h.ui.banner.text.toUpperCase() === b.name) o.said = +(F.clock - t0).toFixed(2); h.acts(); if (!h.readout().boss) o.shut = true; });
        o.sec = +(F.clock - t0).toFixed(2); o.lost = h.maxHp - h.hp; o.hit = b.hit(100) > 0; b.hp = hp; o.foes = foes.filter(([f, was]) => f.alive && f.hp === was).length; o.near = foes.filter(([f]) => Math.hypot(f.x - b.x, f.y - b.y) < 90 || Math.hypot(f.x - h.hero.x, f.y - h.hero.y) < 34).length;
        // The same one again in the run comes quicker; and a dash goes straight to the roar.
        b.destroy(); h.boss = null; h.raiseBoss(); let t1 = F.clock; F.step(4, () => !!h.boss.entering); o.again = +(F.clock - t1).toFixed(2);
        h.boss.destroy(); h.boss = null; h.met = {}; h.raiseBoss(); t1 = F.clock; F.step(0.3); o.early = h.boss.skip(); F.step(0.2); h.cds.dash = 0; o.skip = h.boss.skip(); F.step(4, () => !!h.boss.entering); o.skipped = +(F.clock - t1).toFixed(2);
        h.boss.destroy(); h.boss = null; h.fastEntrance = true; h.raiseBoss(); o.fast = h.boss.entering; h.fastEntrance = false; h.boss.destroy(); h.boss = null;
        out.push(o);
      }
      return out;
    }, crowd);
    for (const o of come) {
      assert.ok(o.hurt === 0 && o.lost === 0 && o.foes === 60 && o.hit, `${o.name}: neither side can harm the other until it has come (${JSON.stringify(o)})`);
      assert.ok(Math.abs(o.sec - 2.2) < 0.06 && Math.abs(o.said - 1.4) < 0.06 && Math.abs(o.again - 1.2) < 0.06 && !o.early && o.skip && Math.abs(o.skipped - 1.3) < 0.08 && o.fast === false, `${o.name}: 2.2 s the first time, named at 1.4, 1.2 s after that, and the dash goes on to the roar (${JSON.stringify(o)})`);
      assert.ok(o.over === 150 && o.dark > 0.8 && o.bars > 60 && o.shut && o.near === 0, `${o.name}: over him, in the dark, between two bars, with room made round both (${JSON.stringify(o)})`);
    }
    const fell = await E(p, (crowd) => {
      const h = window.__remnant.horde, F = window.F, more = eval(crowd), out = [];
      for (const [stage, n] of [[1, 60], [2, 230], [3, 120]]) {
        F.empty(stage); more(n); h.fastEntrance = true; F.step(0.1); h.raiseBoss(); const loot = h.loot.length, silver = h.silver, v = h.cameras.main.worldView, o = { n: h.swarm.count, ms: [] }, card = h.openCleared; let at = 0; h.openCleared = () => { at = F.clock; };
        const t0 = F.clock; h.boss.hp = 0; h.boss.alive = false; F.step(1 / 60); o.now = [h.boss === null, h.loot.length - loot, h.silver > silver, h.swarm.count];
        const seen = h.swarm.list.filter((f) => f.alive && f.img.visible).length;
        let lost = 0; F.step(3.4, () => { const dt = F.clock - t0; if (!o.clear && !h.swarm.count) o.clear = +dt.toFixed(2); for (const f of h.swarm.list) if (!f.alive && f.img.visible && !f.ashT) lost++; if (!o.shards && h.fallen.shards.filter((s) => s.t >= 0).length === 10) o.shards = +dt.toFixed(2); });
        o.ash = [seen, h.fallen.burnt, lost]; o.gone = h.swarm.list.filter((f) => f.img.visible).length; o.card = +(at - t0).toFixed(2); h.openCleared = card; h.pendingLevels = 0; h.pickups.clear(); out.push(o);
      }
      // What the sweep costs at its fullest.
      F.empty(3); h.hurtHero = () => false; more(300); h.raiseBoss(); F.step(0.5); const ms = []; h.boss.alive = false; for (let i = 0; i < 90; i++) { const t = performance.now(); F.step(1 / 60); ms.push(performance.now() - t); } ms.sort((a, b) => a - b); h.fallen.clear(); h.swarm.hold = null; h.pendingLevels = 0;
      return { out, p50: +ms[45].toFixed(1), top: +ms[88].toFixed(1) };
    }, crowd);
    for (const o of fell.out) {
      assert.ok(o.now[0] && o.now[1] === 1 && o.now[2] && o.now[3] === o.n, `what a fall leaves is settled at once, and the field is still there (${JSON.stringify(o)})`);
      assert.ok(o.clear <= 1.5 && o.ash[0] === o.ash[1] && o.ash[2] === 0 && o.gone === 0 && o.shards >= 0.45 && o.shards < 0.6, `every foe in view burns where it stood, all by a second and a half (${JSON.stringify(o)})`);
      assert.ok(Math.abs(o.card - 2.8) < 0.08, `and the card waits for it (${o.card})`);
    }
    assert.ok(fell.top < 16.7, `the sweep of a full field fits a frame (${JSON.stringify(fell)})`);
    console.log(`Monarchs: ${come.map((o) => o.name).join(', ')} come in 2.2 s and 1.2 s after, unharmed and harming none; falls sweep ${fell.out.map((o) => o.n).join(', ')} foes clear by ${fell.out.map((o) => o.clear).join(', ')} s (at 230, ${fell.p50} ms a step at the middle, ${fell.top} at worst)`);

    // ---- elites: each its own nature
    const el = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, o = {}, make = (stage, t, x = 90, y = -60) => { F.empty(stage); h.elites.clear(); const f = h.spawnFoe(x, y, h.biome.foes[0], true); const sp = f.speed; h.elites.name(f, t); f.was = sp; return f; };
      h.hurtHero = () => false;
      let f = make(6, 'swift'); o.swift = +(f.speed / f.was).toFixed(2); F.step(0.1); o.tag = [h.elites.tags[0].text.text, h.elites.tags[0].text.visible, h.elites.tags[0].light.visible];
      // (The blow is what lands: no critical, and nothing of the cards this run has taken.)
      Object.defineProperty(h, 'crit', { get: () => 0, configurable: true }); f = make(6, 'warded'); f.speed = 0; h.damage(f, (f.maxHp * 0.2) / h.dmgMult, 1, 0, 200); o.held = f.kx === 0 && f.ward > 0; h.damage(f, (f.maxHp * 0.1) / h.dmgMult, 1, 0, 200); o.broke = f.ward === 0 && f.slowT > 0.9; delete h.crit;
      f = make(6, 'caller'); f.speed = 0; const got = []; F.step(13, () => { got.push(h.swarm.count - 1); }); o.called = [got[115], got[130], got[500], got.at(-1)];
      f = make(6, 'burning', 300, 0); let most = 0; F.step(9, () => { most = Math.max(most, h.hazards.list.filter((z) => z.alive && z.look === 'embers').length); }); o.fires = [most, h.elites.burning];
      f = make(6, 'splitting'); F.step(0.1); h.kill(f, true); o.split = h.swarm.count; o.untag = h.elites.tags.every((t) => !t.foe || t.foe === null);
      f = make(6, 'marksman'); f.speed = 0; let lanes = 0, tell = 9; F.step(3, () => { const z = h.hazards.list.filter((q) => q.alive); if (z.length > lanes) { lanes = z.length; tell = z[0].tell; } }); o.lanes = [lanes, tell];
      const kinds = (stage) => { h.startStage(stage); const k = new Set(); for (let i = 0; i < 60; i++) { const e = h.spawnFoe(200, 200, h.biome.foes[0], true); h.elites.name(e); k.add(e.trait); h.swarm.kill(e); } h.elites.clear(); return [...k].sort().join(' '); };
      o.first = kinds(1); o.later = kinds(2);
      // Hurt nobody on Low, and a chest is found by its light.
      F.empty(2); h.pickups.drop('chest', 60, 60, 1); h.pickups.drop('gem', 90, 60, 1); F.step(0.5); o.beam = h.pickups.beams.filter((b) => b.visible).length; h.pickups.clear(); o.dark = h.pickups.beams.filter((b) => b.visible).length;
      return o;
    });
    assert.ok(el.swift === 1.35 && el.tag.join() === 'The Swift,true,true' && el.held && el.broke, `the Swift is a third quicker, and the Warded stands until its ward is struck through (${JSON.stringify(el)})`);
    assert.ok(el.called.join() === '0,5,10,10' && el.fires[0] === 4 && el.fires[1] <= 4 && el.split === 2 && el.untag && el.lanes[0] === 3 && el.lanes[1] >= 0.9, `the Caller calls five each six seconds, the Burning leaves four fires at most, the Splitting two foes, the Marksman three marked lanes (${JSON.stringify(el)})`);
    assert.ok(el.first === 'swift warded' && el.later.split(' ').length === 6 && el.beam === 1 && el.dark === 0, `the first land has only the two, and a chest stands in its light (${JSON.stringify(el)})`);
    console.log('Elites: six natures, two of them in the first land, each as it says; a chest in a column of light');
    await p.close();

    const calm = await open({ width: 844, height: 390 }, '&nocamp&fresh', { reducedMotion: 'reduce' });
    const still = await E(calm, (crowd) => { const h = window.__remnant.horde, F = window.F; F.empty(1); eval(crowd)(30); h.raiseBoss(); const v = h.cameras.main.worldView, t0 = F.clock, zoom = h.cameras.main.zoom, o = { bars: 0, zoom: true }; F.step(3, () => { if (h.ui.frame[0].visible) o.bars++; if (h.cameras.main.zoom !== zoom) o.zoom = false; return !!h.boss.entering; }); o.sec = +(F.clock - t0).toFixed(2); o.in = h.boss.x > v.x + 30 && h.boss.x < v.right - 30 && h.boss.y - 90 > v.y - 40 && h.boss.y < v.bottom; const f = h.swarm.list.find((q) => q.alive), sy = f.img.scaleY; h.swarm.burn(f); h.swarm.ashes(0.1); o.fade = f.img.scaleY === sy && f.img.visible; return o; }, crowd);
    assert.ok(still.sec <= 0.86 && still.bars === 0 && still.zoom && still.in && still.fade, `with Reduce motion it is there in 0.8 s, with no bars and no drawing in, in view sideways too (${JSON.stringify(still)})`);
    await calm.close();
  }

  // ---- power that can be seen: an evolved weapon has a look of its own, nothing crescent-shaped flies from a hero, the
  // evolution is a moment, and the cards say what a choice is
  {
    const p = await open({ width: 393, height: 852 });
    const evo = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, A = h.arsenal, out = { looks: {}, crescents: 0 };
      h.hurtHero = () => false;
      const field = (hero) => { F.empty(3); A.clear(); A.evolved.clear(); h.hero.hero = hero; h.shaman.show(false); for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 40 + (i * 17) % 130, f = h.spawnFoe(Math.cos(a) * r, Math.sin(a) * r, h.biome.foes[i % 3]); f.speed = 0; f.hp = f.maxHp = 1e9; } };
      // What is drawn, by sheet and row, over two seconds.
      const seen = () => { const s = new Set(); F.step(2, () => { for (const a of A.anims) if (a.t >= 0) s.add(`${a.img.texture.key}:${a.f0}`); for (const m of A.missiles) if (m.t >= 0) { s.add(`${m.img.texture.key}:fly`); if (m.kind === 'crescent') out.crescents++; } for (const f of A.fires) if (f.t >= 0) s.add(`${f.img.texture.key}:ground`); for (const [k, f0, n] of [['vfx-abilities-2', 40, 8], ['vfx-abilities-1', 24, 4]]) if (A.anims.filter((a) => a.t >= 0 && a.img.texture.key === k && a.f0 === f0).length >= n) s.add(`${k}:${f0} all round`); if (A.halo.visible) s.add('halo'); if (A.seal.visible) s.add('seal'); if (A.linked) s.add('links'); if (A.bolts.some((b) => b.t >= 0)) s.add('bolt'); }); return [...s]; };
      for (const [w, hero] of [['blade', 'elior'], ['bow', 'tirzah'], ['flame', 'uri'], ['spark', 'barak'], ['seraphs', 'elior'], ['pillar', 'elior'], ['lion', 'elior'], ['chains', 'elior'], ['hallowed', 'elior'], ['frost', 'elior']]) {
        field(hero); A.lv.set(w, 6); A.t.set(w, 0); const was = seen(); field(hero); A.lv.set(w, 6); A.t.set(w, 0); A.evolved.add(w); const now = seen();
        out.looks[w] = [was, now.filter((k) => !was.includes(k))];
      }
      // The moment: the horde thrown back, the world slowed, named a breath later.
      field('elior'); F.step(1 / 60); h.closeCard(); h.ui.bannerT = 0; h.passives.might = 1; A.evolved.clear(); A.lv.clear(); A.lv.set('blade', 6); const near = h.swarm.list.filter((f) => f.alive && Math.hypot(f.x, f.y) < 60), at = near.map((f) => Math.hypot(f.x, f.y)), hp = near.map((f) => f.hp);
      out.evolved = h.evolve(); out.slow = h.slow; F.step(0.2, null, false); out.unnamed = h.ui.bannerT <= 0; A.lv.clear(); F.step(0.9, null, false); out.named = h.ui.banner.text; out.thrown = near.every((f, i) => Math.hypot(f.x, f.y) > at[i] + 12 && f.hp <= hp[i]); out.back = h.slow;
      // Every weapon at once, evolved, in the thick of it: what a step costs, and no more shown at once than the pool holds.
      F.empty(3); h.hurtHero = () => false; for (let i = 0; i < 200; i++) { const a = i * 2.4, r = 50 + (i % 40) * 5, f = h.spawnFoe(Math.cos(a) * r, Math.sin(a) * r); f.hp = f.maxHp = 1e9; }
      for (const w of ['blade', 'seraphs', 'pillar', 'lion', 'chains', 'hallowed', 'frost']) { A.lv.set(w, 6); A.evolved.add(w); }
      const ms = []; let most = 0; for (let i = 0; i < 240; i++) { const t = performance.now(); F.step(1 / 60); ms.push(performance.now() - t); most = Math.max(most, A.anims.filter((a) => a.t >= 0).length); } ms.sort((a, b) => a - b); out.cost = [+ms[120].toFixed(1), +ms[216].toFixed(1), most]; A.evolved.clear(); A.lv.clear(); h.pendingLevels = 0;
      return out;
    });
    for (const [w, [was, now]] of Object.entries(evo.looks)) assert.ok(now.length > 0, `${w}: evolved, it is drawn as it was not before (${was} | ${now})`);
    assert.equal(evo.crescents, 0, 'nothing crescent-shaped flies from a hero');
    assert.ok(evo.evolved && evo.slow === 0.15 && evo.unnamed && evo.named === 'Sword of the Spirit' && evo.thrown && evo.back === 1, `an evolution slows the world, throws the horde back unhurt, and is then named (${JSON.stringify({ ...evo, looks: 0 })})`);
    assert.ok(evo.cost[0] < 5 && evo.cost[2] <= 56, `all of them evolved among two hundred foes cost under 5 ms a step at the middle (${evo.cost})`);

    // The card: three unlike choices, each with its picture, its kind by shape and colour, and what it still needs.
    const cards = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, A = h.arsenal, out = {}, real = h.choices, kinds = () => [...document.querySelectorAll('.hz-card')].map((c) => [c.querySelector('.hd b').textContent, c.querySelector('[data-kind]').dataset.kind, c.querySelector('.last')?.textContent ?? '', (() => { const v = c.querySelector('canvas'); if (!v) return 0; const d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; })()]);
      const show = (set) => { h.closeCard(); h.choices = () => set.map(([kind, id]) => ({ kind, id })); h.pendingLevels = 1; h.giftsDue = 0; h.openLevelUp(); h.choices = real; return kinds(); };
      F.empty(1); h.hero.hero = 'elior'; for (const k in h.passives) h.passives[k] = 0; A.lv.set('blade', 5); h.passives.reach = 1; A.lv.set('flame', 2);
      out.one = show([['weapon', 'blade'], ['weapon', 'flame'], ['passive', 'might']]); out.two = show([['weapon', 'pillar'], ['weapon', 'lion'], ['passive', 'swift']]); out.three = show([['weapon', 'seraphs'], ['weapon', 'chains'], ['weapon', 'hallowed']]); out.four = show([['weapon', 'frost'], ['weapon', 'spark'], ['weapon', 'bow']]);
      // What touches him as the card opens is thrown off as it closes, and none is hurt.
      h.closeCard(); F.empty(1); A.clear(); A.evolved.clear(); const f = h.spawnFoe(10, 0, 'knight'); f.hp = f.maxHp = 1e6; h.hurtHero = () => false; F.step(1 / 60); h.choices = () => ['swift', 'vigor', 'armor'].map((id) => ({ kind: 'passive', id })); h.pendingLevels = 1; F.step(1 / 60); const open = !!h.overlay; F.press('hz_card_0'); h.choices = real; F.step(0.15); out.off = [open, Math.hypot(f.x, f.y) > 20, f.hp === f.maxHp, f.maxHp - f.hp, [...A.lv].join()]; h.swarm.clear();
      // The partner a finished weapon waits for comes about three times as often.
      const share = () => { let n = 0; for (let i = 0; i < 1500; i++) if (h.choices().some((c) => c.id === 'might')) n++; return n / 1500; };
      A.lv.clear(); A.lv.set('blade', 5); for (const k in h.passives) h.passives[k] = 0; const before = share(); A.lv.set('blade', 6); out.share = [+before.toFixed(2), +share().toFixed(2)];
      let twice = 0; for (let i = 0; i < 400; i++) { const c = h.choices(); if (new Set(c.map((o) => o.kind + o.id)).size !== 3) twice++; } out.twice = twice;
      return out;
    });
    assert.deepEqual(cards.one.map((c) => c.slice(0, 3)), [['Covenant Blade', 'weapon', 'Needs Might to evolve'], ['Hand of Flame', 'weapon', 'Reach: you have it. Evolves at level 6'], ['Might', 'partner', 'Covenant Blade evolves with it at level 6']], 'a card says what it still needs, and a partner is shown as one');
    for (const c of [...cards.one, ...cards.two, ...cards.three, ...cards.four]) assert.ok(c[1] !== 'weapon' ? c[3] === 0 : c[3] > 300, `${c[0]}: a weapon's picture is cut from its own effect (${c})`);
    assert.ok(cards.two[2][1] === 'passive' && cards.off.slice(0, 3).every(Boolean) && cards.twice === 0 && cards.share[1] > cards.share[0] * 1.7, `the horde is thrown off as a card closes, a finished weapon's partner comes oftener, and no card offers one thing twice (${JSON.stringify(cards.share)}, ${cards.off})`);

    // ---- the gifts: at the sixth level and the twelfth, one of three, two a run, and each does what it says
    const gifts = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = {};
      F.again(); const A = h.arsenal; F.empty(1); const offers = []; h.level = 5; h.xp = 0;
      for (let n = 0; n < 9; n++) { const at = h.level; while (h.level === at) h.collect('gem', 3); while (h.pendingLevels && !h.overlay) { h.openLevelUp(); offers.push([document.querySelector('[data-k=hz_level] h2').textContent, document.querySelectorAll('.hz-card [data-kind=gift]').length, new Set(h.offer).size]); F.press('hz_card_0'); } }
      out.offers = offers; out.had = h.gifts.size; out.rows = h.stats().find(([k]) => k === 'Gifts')?.[1].split(', ').length;
      // A chest's card is never one, and with two had none is offered.
      h.giftsDue = 1; h.pendingLevels = 1; h.openLevelUp(); out.third = document.querySelectorAll('.hz-card [data-kind=gift]').length; h.closeCard(); h.giftsDue = 0; h.pendingLevels = 0;
      const only = (id, hero = 'elior') => { F.empty(1); A.clear(); h.hero.hero = hero; h.gifts.clear(); h.gifts.add(id); h.hurtHero = () => false; h.stillT = 0; for (const k in h.cds) h.cds[k] = 0; h.tagUntil = 0; for (const k in h.passives) h.passives[k] = 0; };
      only('trumpets'); A.lv.set('blade', 1); A.volleys = 0; A.trumpets = 0; const f = h.spawnFoe(40, 0); f.speed = 0; f.hp = f.maxHp = 1e9; f.mass = 1; F.step(20, () => { if (A.trumpets) return false; f.x = 40; f.y = 0; f.kx = f.ky = 0; }); out.trumpets = [A.volleys, f.kx > 100]; F.step(0.3); out.trumpets.push(f.x > 80);
      only('lamp'); h.hero.look(1); h.ui.pressed.add('dash'); F.step(0.3); out.lamp = [A.fires.filter((q) => q.t >= 0).length]; const g = h.spawnFoe(40, 0); g.speed = 0; g.hp = g.maxHp = 1e9; F.step(0.6); out.lamp.push(g.hp < g.maxHp); F.step(2.2); out.lamp.push(A.fires.filter((q) => q.t >= 0).length);
      const sw = () => { h.cds.switch = 0; h.tagUntil = 0; h.switchHero(); const c = h.cds.switch; h.tagWindow(); return [c, +(h.tagUntil - h.time.now / 1000).toFixed(1)]; };
      only('two'); const quick = sw(); h.gifts.clear(); out.two = [quick, sw()];
      const crit = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(h), 'crit'); Object.defineProperty(h, 'crit', { get: () => 0, configurable: true });
      only('firstfruits'); const q = h.spawnFoe(40, 0); q.hp = q.maxHp = 1e6; h.damage(q, 10, 0, 0, 0); const a = 1e6 - q.hp; h.damage(q, 10, 0, 0, 0); out.first = +(a / (1e6 - q.hp - a)).toFixed(2);
      only('still'); h.auto = false; F.stick = [0, 0]; const d0 = h.dmgMult, r0 = h.areaMult; F.step(0.45); const wait = h.dmgMult === d0; F.step(0.1); out.still = [wait, +(h.dmgMult / d0).toFixed(2), +(h.areaMult / r0).toFixed(2), h.stillRing.visible]; F.stick = [1, 0]; F.step(0.05); out.still.push(h.dmgMult === d0, h.stillRing.visible); F.stick = null;
      only('gleaning'); h.hp = h.maxHp * 0.5; h.xp = 0; for (let i = 0; i < 24; i++) h.collect('gem', 0); const none = h.hp; h.collect('gem', 0); out.glean = [+(none / h.maxHp).toFixed(2), +(h.hp / h.maxHp).toFixed(2)]; h.clock += 1; for (let i = 0; i < 24; i++) { h.clock += 0.2; h.collect('gem', 0); } h.collect('gem', 0); out.glean.push(+(h.hp / h.maxHp).toFixed(2));
      delete h.crit; h.gifts.clear(); h.pendingLevels = 0;
      return out;
    });
    assert.ok(gifts.offers.filter((o) => o[1] === 3).length === 2 && gifts.offers[0][0] === 'A gift' && gifts.offers[0][1] === 3 && gifts.offers.every((o) => o[2] === 3 && (o[1] === 3 || o[1] === 0)) && gifts.had === 2 && gifts.rows === 2 && gifts.third === 0, `gifts come at the sixth and the twelfth level, three to choose from, two a run (${JSON.stringify(gifts)})`);
    assert.ok(gifts.trumpets[0] === 10 && gifts.trumpets[1] && gifts.trumpets[2] && gifts.lamp[0] === 4 && gifts.lamp[1] && gifts.lamp[2] === 0, `the Trumpets sound at the tenth volley, and the dash leaves burning ground for a while (${JSON.stringify(gifts)})`);
    assert.deepEqual([gifts.two, gifts.first, gifts.still, gifts.glean], [[[2.5, 2.6], [5, 1.6]], 2, [true, 1.3, 1.3, true, true, false], [0.5, 0.54, 0.54]], 'and the other four do what they say');
    console.log(`Power: ten weapons look other when evolved; all at once among 200 foes ${evo.cost[0]} ms a step at the middle, ${evo.cost[1]} at the ninetieth, ${evo.cost[2]} effects at most; six gifts, each as it says; a waited-for partner ${cards.share.join(' to ')}`);
    await p.close();

    // The largest text on the smallest phone: a gift card and a weapon card, all three reached by keys and in the page.
    const se = await open({ width: 375, height: 667 }, '&nocamp&fresh', { reducedMotion: 'reduce' }, () => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ textSize: 'xxl', reduceFlashes: true, v: 5 })));
    for (const gift of [1, 0]) {
      await E(se, (gift) => { const h = window.__remnant.horde; window.F.empty(1); h.closeCard(); h.giftsDue = gift; h.pendingLevels = 1; h.openLevelUp(); }, gift); await se.waitForTimeout(700);
      const fit = []; for (let i = 0; i < 3; i++) { fit.push(await E(se, (i) => { const c = document.querySelector(`[data-k=hz_card_${i}]`); c.focus(); c.scrollIntoView({ block: 'nearest' }); const b = c.getBoundingClientRect(), n = document.querySelector('[data-k=hz_level] .in').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= n.top - 2 && b.bottom <= n.bottom + 2 && c.scrollWidth <= c.clientWidth + 1 && [...c.querySelectorAll('b, .does, .last')].every((e) => e.scrollWidth <= e.clientWidth + 1); }, i)); }
      assert.deepEqual(fit, [true, true, true], `each card fits an iPhone SE at the largest text (${gift ? 'gifts' : 'weapons'}: ${fit})`);
      await se.keyboard.press('Digit3'); assert.ok(await E(se, () => !window.__remnant.horde.overlay), 'and is taken by its number');
    }
    const calm = await E(se, () => { const h = window.__remnant.horde, F = window.F, A = h.arsenal; F.empty(1); A.evolved.clear(); A.lv.set('blade', 6); h.passives.might = 1; const zoom = h.cameras.main.zoom; h.evolve(); const o = [h.slow, h.cameras.main.zoom === zoom]; F.step(0.1); o.push(h.ui.banner.text, A.anims.some((a) => a.t >= 0 && a.img.texture.key === 'arts-tirzah')); return o; });
    assert.deepEqual(calm, [1, true, 'Sword of the Spirit', true], 'with Reduce motion an evolution is its light alone');
    await se.close();
  }

  // ---- the streak, the eyes at a transformation, and the Trinity's film when it is at hand
  {
    const p = await open({ width: 393, height: 852 });
    const run = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, S = h.streak, out = {}; h.hurtHero = () => false;
      const fell = (n) => { for (let i = 0; i < n; i++) { const f = h.spawnFoe(400, 400); f.hp = 1; h.damage(f, 1e6, 0, 0, 0); h.pickups.clear(); } };
      F.empty(3); S.reset(); fell(9); F.step(0.1); out.hid = h.ui.texts.streak.visible; fell(1); F.step(0.2); out.shown = [h.ui.texts.streak.visible, h.ui.texts.streak.text];
      // Held while a card is open and while a monarch comes; lost after two seconds and a half.
      h.pendingLevels = 1; h.openLevelUp(); const t = S.t; F.step(4, null, false); out.held = S.t === t; h.closeCard(); h.pendingLevels = 0; F.step(2.6); out.lost = S.n;
      fell(24); h.pickups.drop('gem', 240, 0, 1); h.pickups.drop('gem', 300, 0, 1); { const f = h.spawnFoe(400, 400); f.hp = 1; h.damage(f, 1e6, 0, 0, 0); } out.gems = [230, 290].map((x) => h.pickups.list.find((d) => d.alive && d.x >= x && d.x < x + 30)?.pull);
      fell(34); const near = h.spawnFoe(150, 0), far = h.spawnFoe(230, 0), hp = near.hp; h.swarm.rebuild(); { const f = h.spawnFoe(400, 400); f.hp = 1; h.damage(f, 1e6, 0, 0, 0); } out.stagger = [S.n, near.slowT > 0.9, far.slowT > 0, near.hp === hp];
      h.formUses = 0; fell(59); h.gauge = 0; fell(1); out.gauge = [S.n, +h.gauge.toFixed(2)];
      F.empty(3); for (let i = 0; i < 50; i++) { const f = h.spawnFoe(80 + (i % 5) * 8, (i % 10) * 6); f.hp = f.maxHp = 1e6; } F.step(1 / 60); S.t = 9; fell(130); out.strike = [S.n, S.gave.strike]; F.step(0.6); out.struck = h.swarm.list.filter((f) => f.alive && f.hp < f.maxHp).length; S.t = 9; fell(160); out.early = S.gave.strike; h.clock += 20; fell(1); out.again = S.gave.strike; out.best = S.best;
      // What a monarch's fall sweeps away does not count.
      const n = S.n; h.hush = true; h.hush = false; const f = h.spawnFoe(60, 0); h.sweep(f); out.swept = S.n === n; F.empty(1);
      // A transformation shows whose it is.
      h.cutIn.next = 0; h.gauge = 1; h.ui.pressed.add('form'); F.step(0.1); out.eyes = [h.cutIn.shown, h.cutIn.active, h.ink.drawn.burst, h.cutIn.img.displayList === h.uiLayer, h.ink.marks[0].img.displayList === h.worldLayer]; F.step(1); out.gone = h.cutIn.active; h.endForm();
      out.row = h.stats().find(([k]) => k === 'Longest streak')?.[1];
      return out;
    });
    assert.deepEqual([run.hid, run.shown, run.held, run.lost], [false, [true, '10 in a row'], true, 0], 'a streak is told from ten, holds its breath under a card, and ends two and a half seconds after the last');
    assert.deepEqual([run.gems, run.stagger, run.gauge], [[true, false], [60, true, false, true], [120, 0.27]], `twenty-five draw the near gems, sixty stagger the near foes unhurt, a hundred and twenty fill a quarter of the gauge (${JSON.stringify(run)})`);
    assert.ok(run.strike[0] === 250 && run.strike[1] === 1 && run.struck >= 5 && run.early === 1 && run.again === 2 && run.best === 411 && run.row === '411' && run.swept, `two hundred and fifty strike the thickest knots, and not again within twenty seconds (${JSON.stringify(run)})`);
    assert.deepEqual([run.eyes, run.gone], [[1, true, 1, true, true], false], 'the hero\'s eyes and his ink are shown on the Horde\'s own layers as he transforms');

    const trinity = async (page, warm) => {
      await E(page, () => { const h = window.__remnant.horde, F = window.F; F.empty(3); h.hurtHero = () => false; h.hero.hero = 'elior'; h.formT = 0; for (const k in h.gauges) h.gauges[k] = 0; h.arsenal.clear(); h.filmFor = ''; h.filmT = 0; h.gauges.elior = 1; h.gauges.uri = 1; h.gauges.barak = 0.4; F.step(1.2); window.cold = h.filmFor; h.gauges.barak = 0.6; });
      if (warm) { await E(page, () => window.F.step(1.2)); await page.waitForTimeout(700); }
      return E(page, () => { const h = window.__remnant.horde, F = window.F; for (let i = 0; i < 40; i++) { const a = i * 2.4, f = h.spawnFoe(Math.cos(a) * 60, Math.sin(a) * 60); f.hp = f.maxHp = 1e6; } F.step(1 / 60); const n = h.trinities, t = h.stageT; h.gauges.barak = 1; h.ui.pressed.add('form'); F.step(0.2, null, false); return { cold: window.cold, asked: h.filmFor, film: !!document.querySelector('[data-k=ult_film]'), held: !!h.overlay && h.time.paused, moved: +(h.stageT - t).toFixed(2), told: h.trinities - n, hit: h.swarm.list.filter((f) => f.alive && f.hp < f.maxHp).length, spent: Object.values(h.gauges).every((g) => g < 0.1) }; });
    };
    const plain = await trinity(p, false); await E(p, () => window.F.step(1.5));
    assert.ok(plain.cold === '' && !plain.film && plain.told === 1 && plain.spent && plain.moved > 0, `with no film at hand the Trinity falls at once, and none was fetched before it was near (${JSON.stringify(plain)})`);
    const shown = await trinity(p, true);
    assert.ok(shown.asked === 'army' && shown.film && shown.held && shown.moved < 0.05 && shown.told === 1 && shown.hit === 0, `with it ready the field is held and the film shown (${JSON.stringify(shown)})`);
    await p.waitForTimeout(500); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/s6-film-a.png` });
    // Held to skip, as on the journey; the three blows fall as it ends.
    await p.mouse.move(180, 400); await p.mouse.down(); await p.waitForFunction(() => !window.__remnant.horde.overlay, null, { timeout: 20000 }); await p.mouse.up();
    const after = await E(p, () => { const h = window.__remnant.horde, F = window.F; F.step(0.7); return { banner: h.ui.banner.text, hit: h.swarm.list.filter((f) => f.alive && f.hp < f.maxHp).length, running: !h.time.paused }; });
    assert.ok(after.banner === 'Trinity' && after.hit > 10 && after.running, `and as it ends all three blows fall (${JSON.stringify(after)})`);
    const gone = await E(p, () => { const h = window.__remnant.horde; const f = h.film('army', () => { window.late = true; }); return [f, !!h.overlay]; }); await E(p, () => window.F.again()); await p.waitForTimeout(400);
    assert.deepEqual([gone, await E(p, () => [!!window.late, !!document.querySelector('[data-k=ult_film]'), window.__remnant.horde.time.paused])], [[true, true], [false, false, false]], 'a run left under a film takes it along');
    console.log(`Streaks: told from ten, paid at 25, 60, 120 and 250, ${run.struck} foes struck; the eyes and the ink on their own layers; the Trinity falls at once without a film, and behind it with one`);
    await p.close();
  }

  // ---- the standards: raised by a monarch's fall and kept, what they open, and older records
  {
    const p = await open({ width: 375, height: 667 }, '&nocamp&fresh', {}, () => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ textSize: 'xxl', v: 5 })));
    const st = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = {}, rec = () => h.save.horde; h.hurtHero = () => false; h.fastEntrance = true;
      const fell = (stage, muts, low) => { F.empty(stage); h.muts = muts; h.least = 1; h.hp = h.maxHp; h.raiseBoss(); F.step(0.6); if (low) { h.hp = h.maxHp * 0.4; F.step(0.05); h.hp = h.maxHp; } for (let i = 0; i < 400 && h.boss; i++) { h.boss.hit(1e12); F.step(1 / 30, null, false); h.hp = h.maxHp; } h.raisedNow = [...h.raised]; };
      rec() && delete rec().lands; fell(1, [], true); out.one = { ...rec().lands }; F.step(3.2, () => { h.pendingLevels = 0; }, false); out.line = document.querySelector('[data-k=hz_raised]')?.textContent; out.roads = document.querySelectorAll('[data-k=hz_next],[data-k^=hz_road_]').length; out.wrote = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /save|slot/i.test(k) && localStorage.getItem(k).includes('"horde"')))).horde?.lands; h.closeCard();
      fell(1, ['iron'], false); out.two = { ...rec().lands }; F.step(3.2, () => { h.pendingLevels = 0; }, false); h.closeCard();
      fell(1, [], false); out.same = { ...rec().lands }; out.said = h.raised; F.step(3.2, () => { h.pendingLevels = 0; }, false); h.closeCard();
      // It fell, and then he did: the standard stands.
      h.muts = []; h.fall(); out.kept = { ...rec().lands };
      return out;
    });
    assert.deepEqual([st.one, st.two, st.same, st.kept], [{ ashen: 1 }, { ashen: 7 }, { ashen: 7 }, { ashen: 7 }], `a land's standards are raised one by one, and kept though the run falls (${JSON.stringify(st)})`);
    assert.ok(st.line.startsWith('A standard raised here') && st.roads === 2 && st.wrote.ashen === 1 && st.said.length === 3 && st.said[2].includes('Roar of the Lion'), `the card shows them, the save has them at once, and three open the Lion (${JSON.stringify(st)})`);
    await E(p, () => window.F.again());
    const camp = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = {}, all = ['ashen', 'shinar', 'valley', 'hunt', 'plague', 'cinders', 'graves', 'mire', 'pit'], q = (k) => document.querySelector(`[data-k=${k}]`), open = (n, more = {}) => { h.closeCard(); const lands = {}; for (let i = 0; i < n; i++) { const id = all[Math.floor(i / 3)]; lands[id] = (lands[id] ?? 0) | (1 << (i % 3)); } h.save.horde = { best: 3, runs: 4, kills: 9, bestKills: 9, embers: 0, lands, ...more }; h.openCamp(); };
      open(2); out.two = [q('hz_start_lion').disabled, !!q('hz_mut_moonless'), q('hz_standards').querySelectorAll('svg').length, q('hz_next_standard').textContent]; const order = [...document.querySelectorAll('[data-k=hz_camp] .in [data-k]')].map((e) => e.dataset.k); out.order = ['hz_mode_sally', 'hz_standards', 'hz_board', 'hz_muts', 'hz_deeds'].map((k) => order.indexOf(k));
      const p = document.querySelector('[data-k=hz_camp] .fpage'), g = q('hz_begin').getBoundingClientRect(); out.fits = p.scrollWidth <= innerWidth + 1 && g.bottom <= innerHeight && [...p.querySelectorAll('[data-k=hz_standards] span')].every((e) => e.scrollWidth <= e.clientWidth + 1);
      open(3); F.press('hz_start_lion'); out.three = [q('hz_start_lion').getAttribute('aria-pressed'), h.save.horde.start]; F.press('hz_begin'); out.lion = h.arsenal.level('lion');
      open(11); out.eleven = [q('hz_start_chains').disabled, q('hz_start_frost').disabled, !!q('hz_mut_moonless')];
      open(18); F.press('hz_mut_moonless'); out.moon = [...h.save.horde.muts]; F.press('hz_begin'); out.veil = [h.light.veil, h.muts.join()]; F.empty(1); F.step(0.1); const r = h.light.glows[0].scaleX; h.light.veil = 1; F.step(1 / 60); out.reach = +(r / h.light.glows[0].scaleX).toFixed(2);
      // Eighteen: a gift at the third level too, and a third road (one alone in Today's Horde).
      h.level = 2; h.xp = 0; h.giftsDue = 0; while (h.level < 3) h.collect('gem', 3); out.gift = h.giftsDue; h.pendingLevels = 0; h.giftsDue = 0;
      h.openCleared({ silver: 1 }); out.roads = document.querySelectorAll('[data-k=hz_next],[data-k^=hz_road_]').length; h.closeCard(); h.daily = true; h.openCleared({ silver: 1 }); out.day = document.querySelectorAll('[data-k=hz_next],[data-k^=hz_road_]').length; h.closeCard(); h.daily = false;
      open(0, { best: 1, sallies: 1 }); out.sally = !!q('hz_mut_iron'); open(0, { best: 2 }); out.shut = !q('hz_mut_iron'); h.closeCard();
      return out;
    });
    assert.ok(camp.two[0] && !camp.two[1] && camp.two[2] === 9 && camp.two[3].startsWith('At 3') && camp.fits && camp.order.every((n, i, a) => n >= 0 && (!i || n > a[i - 1])), `the camp: the run, the standards, then what is kept, the hardships and the deeds, fitting an iPhone SE at the largest text (${JSON.stringify(camp)})`);
    assert.deepEqual([camp.three, camp.lion, camp.eleven, camp.moon, camp.veil, camp.reach], [['true', 'lion'], 1, [false, true, false], ['moonless'], [0.6, 'moonless'], 0.6], 'three open the Lion, nine the Chains, twelve Moonless, whose lantern reaches less far');
    assert.deepEqual([camp.gift, camp.roads, camp.day, camp.sally, camp.shut], [1, 3, 1, true, true], 'eighteen a gift at the third level, six a third road, and a Sally held the hardships');
    // Older and damaged records, read as the game reads them.
    const reads = (horde) => E(p, (horde) => { const h = window.__remnant.horde; h.closeCard(); h.bank(); const k = 'remnant-phaser.save.v2', s = JSON.parse(localStorage.getItem(k)); s.horde = horde; localStorage.setItem(k, JSON.stringify(s)); window.F.again({}); return h.save.horde; }, horde);
    const old = await reads({ best: 4, runs: 7, kills: 900, bestKills: 300, embers: 55, board: { might: 2 }, muts: ['iron'], nights: 1, events: { shrine: 3 }, start: 'hallowed', mode: 'night', dayRun: '2026-12-01', dayBest: { key: '2026-12-01', stage: 3, kills: 80 } });
    assert.ok(old && old.lands.ashen === 1 && old.lands.shinar === 1 && old.lands.valley === 1 && Object.keys(old.lands).length === 3 && old.embers === 55 && old.board.might === 2 && old.nights === 1 && old.start === 'hallowed' && old.mode === 'night' && old.dayBest.stage === 3 && old.muts.join() === 'iron', `an older record is given the monarchs it shows were felled, and keeps the rest (${JSON.stringify(old)})`);
    const bad = await reads({ best: 9, runs: 1, kills: 0, bestKills: 0, bestStreak: -4, lands: { ashen: 15, nowhere: 7, mire: 'x', pit: 2.9 }, muts: ['moonless', 'none'], start: 'frost', mode: 'sally', sallies: 'many' });
    assert.ok(bad && JSON.stringify(bad.lands) === '{"ashen":7,"pit":2}' && bad.bestStreak === 0 && bad.muts.length === 0 && bad.start === undefined && bad.mode === 'sally' && bad.sallies === 0, `a damaged one is repaired, and given nothing it has not won (${JSON.stringify(bad)})`);
    await p.close();
    console.log('Standards: three to a land, raised by falls and kept at once; what 3, 6, 9, 12 and 18 open; older and damaged records read');
  }

  // ---- a first run is a Sally: the gate, three lands and three monarchs by the roads taken, then dawn
  {
    const p = await open({ width: 393, height: 852 }, '&fresh');
    const out = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, o = { sally: h.sally, camp: !!h.overlay, ends: [], bosses: [], roads: [], caravan: h.event.id, gate: h.gate.up, most: 0 };
      F.step(1.5); o.quiet = h.swarm.count; o.clock = h.stageT; o.banner = h.ui.banner.text;
      F.step(1.2); o.ring = h.swarm.count; h.auto = true;
      let stage = 0; const t0 = F.clock;
      // AUTO plays it all; it is not let fall, since what is under test is the run's road and not its luck.
      F.step(900, () => {
        if (!h.held) h.hp = Math.max(h.hp, h.maxHp * 0.35);
        if (h.boss && o.bosses.length < h.stage) o.bosses.push(h.boss.name);
        if (h.stage !== stage) { stage = h.stage; o.ends.push(h.stageEnd); }
        if (document.querySelector('[data-k=hz_next]')) { const rows = [...document.querySelectorAll('[data-k=hz_next], [data-k^=hz_road_]')].map((b) => b.textContent); if (o.roads.length < h.stage) o.roads.push(rows); F.press(o.roads.length === 1 ? 'hz_next' : 'hz_road_1'); }
        if (h.gate.up && h.held) o.dawn = Math.min(o.dawn ?? 1, h.light.depth);
        if (document.querySelector('[data-k=hz_results]')) return false;
      });
      o.sec = Math.round(F.clock - t0); o.lands = [...h.crossed]; o.folk = h.folk; o.won = { ...h.event.won }; o.embers = h.embersWon; o.kills = h.kills; o.title = document.querySelector('[data-k=hz_results] h2')?.textContent; o.page = document.querySelector('[data-k=hz_results]')?.textContent ?? ''; o.rec = { ...h.save.horde };
      return o;
    });
    assert.ok(out.sally && !out.camp && out.gate && out.caravan === 'caravan' && out.quiet === 0 && out.clock === 0 && out.ring >= 10 && out.banner === 'The Field', `a new save's first run sets out at once from the gate, with a caravan to come (${JSON.stringify({ ...out, page: '' })})`);
    assert.ok(new Set(out.lands).size === 3 && new Set(out.bosses).size === 3 && out.ends.join() === '60,70,80' && out.roads.length === 2 && out.roads.every((r) => r.length === 2 && r[0] !== r[1]), `three lands, three monarchs, two roads between each (${out.lands}, ${out.bosses}, ${out.ends})`);
    assert.ok(out.title === 'The field is held' && /came in at the gate/.test(out.page) && /Psalm 3:6 \(KJV\)/.test(out.page) && /The camp is open/.test(out.page) && out.dawn < 0.2, `then dawn, and the results count the people (${out.title}, the dark at ${out.dawn})`);
    assert.ok(out.folk >= 9 + 6 * out.won.caravan && out.rec.folk === out.folk && out.rec.sallies === 1 && !out.rec.nights && out.rec.mode === 'sally', `they are banked, and the Sally with them (${JSON.stringify(out.rec)}, ${out.folk})`);
    const plain = Math.round((out.kills / 20 + 2 * 12 + 3 * 4) * 1.2);
    assert.ok(out.embers - plain >= 0 && out.embers - plain <= 40, `a Sally held pays ×1.2 embers, and its caravans' (${out.embers}, ${plain} without)`);
    console.log(`The Sally: ${out.lands.join(', ')} (${out.bosses.join(', ')}) in ${out.sec} s of play, ${out.folk} brought in, ${out.kills} felled, +${out.embers} embers`);

    // ---- the ways out: home from home, the journey from the journey, and the same after Fight again
    await E(p, () => { window.F.press('hz_again'); window.F.draw(); window.F.draw(); window.F.hold(); });
    const camp = await E(p, () => ({ from: window.__remnant.horde.from, modes: [...document.querySelectorAll('[data-k^=hz_mode_]')].map((b) => b.dataset.k.slice(8)), on: document.querySelector('[data-k^=hz_mode_].primary').dataset.k }));
    assert.deepEqual(camp, { from: 'title', modes: ['sally', 'night', 'day', 'endless'], on: 'hz_mode_sally' }, 'the next opens at the camp, with four kinds of run');
    const way = async (from, k, ready) => {
      await E(p, ([from, k]) => { const h = window.__remnant.horde, F = window.F; if (!h.sys.isActive()) { for (const s of h.game.scene.getScenes(true)) s.scene.stop(); h.game.scene.start('horde', { from }); F.draw(); F.draw(); } else F.again({ from }); if (k === 'hz_return') { F.press('hz_begin'); if (h.overlay) h.closeCard(); h.openPause(); F.press('hz_leave'); F.press('hz_again'); F.draw(); F.draw(); F.press('hz_begin'); if (h.overlay) h.closeCard(); h.openPause(); F.press('hz_leave'); } F.press(k); h.game.loop.wake(); }, [from, k]);
      await until(p, ready); await E(p, () => window.__remnant.horde.game.loop.sleep());
    };
    const title = () => window.__remnant.horde.game.scene.isActive('title'), world = () => window.__remnant.horde.game.scene.isActive('world');
    await way('title', 'hz_camp_leave', title); await way('world', 'hz_camp_leave', world); await way('title', 'hz_return', title); await way('world', 'hz_return', world);
    console.log('Ways out: the camp and the results both go back where the run was begun from, after Fight again too');
    await p.close();
  }

  // ---- the roads: neither crossed already nor the same, the same for everyone today, and each boon does what it says
  {
    const p = await open({ width: 375, height: 667 }, '&nocamp&fresh', {}, () => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ textSize: 'xxl', v: 5 })));
    const deals = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = { bad: [], day: [], boons: {} };
      const card = () => { h.cleared = true; h.openCleared({ silver: 5 }); return [...document.querySelectorAll('[data-k=hz_next], [data-k^=hz_road_]')].map((b) => b.textContent); };
      const lands = {}; for (let s = 1; s <= 9; s++) { h.startStage(s); lands[h.biome.name] = h.biome; }
      const named = (t) => Object.keys(lands).find((n) => t.startsWith(n));
      for (let seed = 0; seed < 12; seed++) {
        h.event.seed = 'run:' + seed; h.startStage(1); const seen = ['The Ashen Fields'];
        for (let s = 2; s <= 12; s++) { const r = card().map(named), round = seen.slice(Math.floor((seen.length - 1) / 9) * 9); if (r.length !== 2 || r[0] === r[1] || r.includes(seen[seen.length - 1]) || (round.length < 8 && r.some((n) => round.includes(n)))) out.bad.push([seed, s, ...r]); F.press(seed % 2 ? 'hz_next' : 'hz_road_1'); seen.push(h.biome.name); }
      }
      for (let k = 0; k < 2; k++) { h.daily = true; h.event.seed = 'day:2026-11-10'; h.startStage(1); const path = []; for (let s = 2; s <= 6; s++) { const r = card(); path.push(r.length + r[0]); F.press('hz_next'); } out.day.push(path.join('|')); } h.daily = false;
      // The boons, each found on some road.
      for (let seed = 0; seed < 60 && Object.keys(out.boons).length < 5; seed++) {
        h.event.seed = 'b' + seed; h.startStage(1); h.hp = h.maxHp * 0.2; const rows = card(), was = { folk: h.folk, re: h.rerolls, ban: h.banishes }, name = (rows[0].match(/A family|A relic|Rich ground|A well|An old store/) ?? [])[0];
        F.press('hz_next'); const o = { hp: +(h.hp / h.maxHp).toFixed(2), folk: h.folk - was.folk, re: h.rerolls - was.re, ban: h.banishes - was.ban, rich: h.rich, gift: h.giftRelic };
        if (o.gift) { h.openT = 0; h.pendingLevels = 1; h.openLevelUp(); o.offer = h.offer; h.closeCard(); h.pendingLevels = 0; }
        out.boons[name] = o;
      }
      h.event.seed = 'run:4'; h.night = true; h.startStage(3); card(); h.night = false;
      return out;
    });
    assert.deepEqual(deals.bad, [], 'two roads after every land, unlike each other, and neither one crossed already');
    assert.ok(deals.day[0] === deals.day[1] && deals.day[0].split('|').every((r) => r[0] === '1'), 'today\'s Horde has one road, the same for everyone');
    const B = deals.boons;
    assert.ok(B['A family'].folk === 4 && B['A well'].hp === 0.7 && B['Rich ground'].hp === 0.5 && B['Rich ground'].rich === 1.25 && B['An old store'].re === 1 && B['An old store'].ban === 1 && B['A relic'].gift && B['A relic'].offer.length === 3, `each boon does what it says (${JSON.stringify(B)})`);
    assert.ok(!B['A relic'].offer.some((n) => /Covenant Blade|Might|Swift|Haste|Reach|Vigor|Renewal|Gathering|Fortune|Precision|Plenty|Bulwark/.test(n)), 'and a relic\'s road offers relics');
    await p.waitForTimeout(700);
    const fit = await E(p, () => { const c = document.querySelector('[data-k=hz_cleared] .kcard'), b = c.getBoundingClientRect(), inn = c.querySelector('.in').getBoundingClientRect(), rows = ['hz_next', 'hz_road_1'].map((k) => document.querySelector(`[data-k=${k}]`)); return { on: document.activeElement.dataset.k, wide: rows.every((r) => r.scrollWidth <= r.clientWidth + 1), in: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, seen: rows.map((r) => r.getBoundingClientRect().bottom <= inn.bottom + 1) }; });
    await p.screenshot({ path: 'qa/horde-roads.png' });
    assert.ok(fit.on === 'hz_next' && fit.wide && fit.in && fit.seen[0], `the roads fit an iPhone SE at the largest text, the first in hand (${JSON.stringify(fit)})`);
    await p.keyboard.press('ArrowDown'); assert.equal(await E(p, () => document.activeElement.dataset.k), 'hz_road_1', 'the keys move between them');
    await p.keyboard.press('Enter'); await until(p, () => window.__remnant.horde.stage === 4 && !document.querySelector('[data-k=hz_cleared]'));
    await E(p, () => { const h = window.__remnant.horde; h.cleared = true; h.openCleared({ silver: 5 }); }); await p.waitForTimeout(700); await p.locator('[data-k=hz_road_1]').tap(); await until(p, () => window.__remnant.horde.stage === 5);
    console.log('Roads: 132 deals sound, today\'s the same twice, five boons as they say, by keys and by touch at the largest text');
    await p.close();
  }

  // ---- Reduce motion: a short, still opening and dawn; and an older or damaged save is read for what it is
  {
    const p = await open({ width: 844, height: 390 }, '&fresh', { reducedMotion: 'reduce' });
    const calm = await E(p, () => { const h = window.__remnant.horde, F = window.F, o = { open: h.openT }; const f = h.gate.folk[0].img, x = f.x; F.step(0.4); o.still = f.x === x && f.visible; o.dust = h.gate.dust.some((d) => d.visible); F.step(0.6); o.on = h.swarm.count > 0; h.stage = 3; h.cleared = true; h.openCleared({ silver: 5 }); let t = 0; F.step(4, () => { t += 1 / 60; return !document.querySelector('[data-k=hz_results]'); }); o.dawn = +t.toFixed(1); return o; });
    assert.ok(calm.open <= 0.6 && calm.still && !calm.dust && calm.on && calm.dawn <= 0.9, `with Reduce motion both are a short cross-fade (${JSON.stringify(calm)})`);
    const saves = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = [];
      for (const horde of [{ best: 4, runs: 9, kills: 900, bestKills: 200, mode: 'night' }, { best: 2, runs: 3, kills: 9, bestKills: 9, mode: 'sally', sallies: 'x', folk: -4 }, { best: 2, runs: 3, kills: 9, bestKills: 9, mode: 'nonsense', sallies: 2.7, folk: 1e12 }]) {
        const s = JSON.parse(localStorage.getItem('remnant-phaser.save.v2')); s.horde = horde; localStorage.setItem('remnant-phaser.save.v2', JSON.stringify(s));
        F.again({}); const r = h.save.horde; out.push([r.mode, r.sallies, r.folk, document.querySelector('[data-k^=hz_mode_].primary')?.dataset.k]);
      }
      return out;
    });
    assert.deepEqual(saves, [['night', 0, 0, 'hz_mode_night'], ['sally', 0, 0, 'hz_mode_sally'], ['endless', 2, 1e7, 'hz_mode_endless']], 'a saved kind of run is kept, and odd amounts are repaired');
    console.log('Reduce motion: a short, still opening and dawn; older and damaged records read');
    await p.close();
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
