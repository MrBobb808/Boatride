// Browser verification of the Watch's fight (game/watch/wallFx.ts, holder.ts): his blows go in strings of their own, a
// dozen poses a minute, at the strength they always had; a holder's round costs what its old blows did when nobody
// answers, warns before every blow, and is turned (gold) or slipped (red) by a tap in time; at half its health it
// staggers with its clock held; its fall pays once and at once, plays in 2.6 s (1 s at a gate won before) and can be sent
// on; a holder that flees says how much was left and what would close it; and nothing is made anew as the wall runs at ×3.
// Run after `npm run build`.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const failures = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const frames = (page, n) => E(page, (n) => new Promise((done) => { const g = window.__remnant.game, from = g.loop.frame, look = () => (g.loop.frame - from >= n ? done() : setTimeout(look, 10)); look(); }), n);

try {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }), page = await context.newPage();
  page.on('pageerror', (error) => failures.push(error.message));
  await page.goto(base + '?debug&posts');
  await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title'), null, { timeout: 60000 });
  await page.click('[data-k=title_watch]');
  await page.waitForFunction(() => window.__remnant?.watch?.w && document.querySelector('.wt-tabs'), null, { timeout: 60000 });

  // ---- his blows
  const fight = await E(page, () => {
    const s = window.__remnant.watch, D = window.__remnant.watchDefs;
    s.scene.pause();
    // A wall of its own to test on: the same foes, never felled, so only his blows are measured.
    window.at = (more) => { const w = D.newWatch(1); Object.assign(w, { level: 10, best: 20, bestEver: 20, holderTold: true }, more); delete w.fresh; s.w = s.save.watch = w; s.settle(); s.startStage(w.stage); return w; };
    at({ stage: 11, up: { attack: 10, health: 400, speed: 10 } });
    const st = D.watchStats(s.w), clips = new Set(), same = []; let dealt = 0, last = '', string = '';
    const hit = s.damage.bind(s); s.damage = (f, d, ...rest) => { dealt += d; f.hp = f.max = 1e12; hit(f, d, ...rest); };
    s.startStage(11);
    let from = null;
    for (let i = 0; i < 90 * 60; i++) { s.tick(1 / 60); clips.add(s.hero.frame.name.replace(/^.*>/, '').split(':')[0]); if (from === null && dealt) { from = i; dealt = 0; } }
    delete s.damage;
    const own = dealt / ((90 * 60 - from) / 60);
    // The strings: never the same twice running.
    const Str = new s.strings.constructor(); let twice = false, before = null;
    for (let i = 0; i < 300; i++) { const c = Str.next(); string += c.clip; if (c.close) { if (string === before) twice = true; before = string; string = ''; } }
    // A rush and its elites as well, for the poses of a real minute.
    at({ stage: 12, up: { attack: 60, health: 60, speed: 8 } }); let sum = 0, most = 0;
    for (let i = 0; i < 60 * 60; i++) { s.tick(1 / 60); clips.add(s.hero.frame.name.replace(/^.*>/, '').split(':')[0]); most = Math.max(most, s.nums.filter((n) => n.life > 0 && n.f).length); }
    return { ratio: own / D.dpsOf(st), clips: [...clips], twice, most, coins: s.arcs.sent };
  });
  assert.ok(Math.abs(fight.ratio - 1.1) < 0.055 * 1.1, `his blows land at the strength they always had: 1.1 of the plain number (${fight.ratio})`);
  assert.ok(fight.clips.length >= 12 && !fight.twice, `a dozen poses, no string twice running (${fight.clips})`);
  assert.ok(fight.most <= 8 && fight.coins > 20, `eight numbers at most, and the coins fly (${fight.most}, ${fight.coins})`);

  // ---- a holder left alone: 36 seconds of it cost what three old blows a round did, at every gate
  const rounds = await E(page, () => {
    const s = window.__remnant.watch, D = window.__remnant.watchDefs, out = [];
    for (const g of [1, 2, 3, 4, 5, 6, 7, 8]) for (const half of [false, true]) {
      at({ stage: g * 10, best: 90, bestEver: 90 });
      const st = D.watchStats(s.w), f = s.foes.find((o) => o.boss && o.alive);
      let took = 0; s.hurt = (d) => { took += d; }; s.damage = () => {}; s.holder.begin(); if (half) { s.holder.breaks(0.4); }
      s.bossTimeLeft = 1e9; for (let i = 0; i < 600 && f.x > s.hx + 48; i++) s.tick(1 / 60);
      s.holder.begin(); if (half) s.holder.breaks(0.4); took = 0;
      for (let i = 0; i < 36 * 60; i++) s.tick(1 / 60);
      out.push({ g, half, ratio: took / (f.dmg * (1 - st.dr) * 30), t: { ...s.holder.tally } });
      delete s.hurt; delete s.damage;
    }
    return out;
  });
  assert.ok(rounds.every((r) => Math.abs(r.ratio - 1) < 0.03), `left alone it costs what it did (${JSON.stringify(rounds.map((r) => +r.ratio.toFixed(3)))})`);
  const all = rounds.at(-1).t;
  assert.ok(all.least >= 0.35 && all.rush > 10 && all.heavy > 20, `every blow warns, and from the half the rush comes in turn (${JSON.stringify(all)})`);

  // ---- answered: gold turned and paid back, red slipped; the wrong moment is only a quick blow
  const answers = await E(page, () => {
    const s = window.__remnant.watch, out = {};
    const until = (kind) => { for (let i = 0; i < 1200 && !(s.holder.next === kind && s.holder.open); i++) s.tick(1 / 60); };
    at({ stage: 10, best: 20, up: { health: 300 } }); s.bossTimeLeft = 1e9;
    let took = 0; const hurt = s.hurt; s.hurt = (d) => { took += d; };
    const f = s.foes.find((o) => o.boss && o.alive);
    f.hp = f.max = 1e15;
    for (let i = 0; i < 600 && f.x > s.hx + 48; i++) s.tick(1 / 60);
    out.early = s.holder.answer();
    until('heavy'); took = 0; s.tap(); out.gold = { clip: s.shot.clip, turned: s.holder.tally.turned, ring: s.holder.ring.visible }; for (let i = 0; i < 30; i++) s.tick(1 / 60);
    out.goldTook = took; out.dazed = s.holder.dazed > 0;
    s.holder.breaks(0.4); until('rush'); took = 0; s.tap(); out.red = { clip: s.shot.clip, slipped: s.holder.tally.slipped }; for (let i = 0; i < 26; i++) s.tick(1 / 60);
    out.redTook = took;
    delete s.hurt;
    // Half its health: a second's stagger, the clock held.
    at({ stage: 10, best: 20 }); s.foes.find((o) => o.boss).x = s.hx + 45; s.tick(1 / 60); s.damage(s.foes.find((o) => o.boss && o.alive), 1, false, false); const g = s.foes.find((o) => o.boss && o.alive); g.hp = g.max * 0.51; s.damage(g, g.max * 0.02, false, true);
    const c0 = s.bossTimeLeft; for (let i = 0; i < 30; i++) s.tick(1 / 60); out.held = s.bossTimeLeft === c0 && s.breakT > 0; for (let i = 0; i < 40; i++) s.tick(1 / 60); out.on = s.bossTimeLeft < c0;
    return out;
  });
  assert.ok(answers.early === null && answers.gold.clip === 'parry' && answers.gold.turned === 1 && answers.goldTook === 0 && answers.dazed, `the gold is turned (${JSON.stringify(answers)})`);
  assert.ok(answers.red.clip === 'roll' && answers.red.slipped === 1 && answers.redTook === 0 && answers.held && answers.on, `the red is slipped; at the half it staggers and its clock waits (${JSON.stringify(answers)})`);

  // At ×2 and ×3 the player has as long to read a great blow and to answer it as at ×1, and it costs the same.
  const fast = await E(page, () => {
    const s = window.__remnant.watch, out = [];
    for (const speed of [1, 2, 3]) {
      at({ stage: 10, best: 20, level: 45, speed, up: { health: 300 } }); s.w.autoSkills = false; s.bossTimeLeft = 1e9;
      const f = s.foes.find((o) => o.boss && o.alive), step = () => { f.hp = f.max = 1e15; s.stopT = 0; s.update(0, 1000 / 60); };
      let took = 0; s.hurt = (d) => { took += d; };
      for (let i = 0; i < 900 && f.x > s.hx + 48; i++) step();
      s.holder.begin(); took = 0; let warn = 0, open = 0, blows = 0; const n0 = s.holder.tally.heavy;
      for (let i = 0; i < 3600 / speed; i++) { step(); if (s.holder.next === 'heavy' && s.holder.wind > 0) warn++; if (s.holder.open) open++; }
      blows = s.holder.tally.heavy - n0;
      const cost = took / f.dmg / (1 - s.stats().dr);
      for (let i = 0; i < 900 && !s.holder.open; i++) step();
      out.push({ speed, warn: +(warn / blows / 60).toFixed(2), open: +(open / blows / 60).toFixed(2), cost: Math.round(cost), met: s.tap(), turned: s.ui.callEl.textContent });
      delete s.hurt;
    }
    return out;
  });
  assert.ok(fast.every((r) => r.warn >= 0.64 && r.warn < 0.8 && r.open >= 0.3 && r.open < 0.42 && r.met && /turned/i.test(r.turned)) && Math.max(...fast.map((r) => r.cost)) - Math.min(...fast.map((r) => r.cost)) <= 3, `as long to answer at every speed, at the same cost (${JSON.stringify(fast)})`);
  // ○ answers a holder without moving a controller off its place (it goes to Leave when there is nothing to answer),
  // and a holder that has fallen leaves nothing to answer.
  const circle = async () => { await E(page, () => { const b = window.__pad.buttons[1]; b.pressed = true; b.value = 1; window.__pad.timestamp++; }); await frames(page, 2); await E(page, () => { const b = window.__pad.buttons[1]; b.pressed = false; b.value = 0; window.__pad.timestamp++; }); await frames(page, 2); };
  await E(page, () => { window.__pad = { index: 0, id: 'DualSense Wireless Controller', mapping: 'standard', connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [window.__pad]; });
  const back = () => E(page, () => { document.querySelector('[data-k=wt_tab_up]').focus(); });
  const where = () => E(page, () => document.activeElement?.dataset.k);
  await E(page, () => { const s = window.__remnant.watch; at({ stage: 10, best: 20, up: { health: 300 } }); s.bossTimeLeft = 1e9; const f = s.foes.find((o) => o.boss && o.alive); f.hp = f.max = 1e15; for (let i = 0; i < 1800 && !s.holder.open; i++) s.tick(1 / 60); s.scene.resume(); s.tick = () => {}; });
  await back(); await circle(); await page.waitForFunction(() => window.__remnant.watch.holder.tally.turned > 0 && window.__remnant.watch.shot?.clip === 'parry', null, { timeout: 20000 });
  assert.equal(await where(), 'wt_tab_up', 'the answer leaves the controller where it was');
  const over = await E(page, () => { const s = window.__remnant.watch; delete s.tick; s.scene.pause(); at({ stage: 20, best: 20, level: 12 }); const f = s.foes.find((o) => o.boss && o.alive); s.bossTimeLeft = 1e9; for (let i = 0; i < 1800 && !s.holder.open; i++) { f.hp = f.max; s.tick(1 / 60); } s.damage(f, 1e15, true, false); for (let i = 0; i < 200; i++) s.tick(1 / 60); const met = s.tap(); s.scene.resume(); s.tick = () => {}; return { met, open: s.holder.open, stage: s.w.stage }; });
  assert.deepEqual(over, { met: false, open: false, stage: 21 }, 'a holder that has fallen leaves no blow to answer');
  await back(); await circle(); await page.waitForFunction(() => document.activeElement?.dataset.k === 'wt_leave', null, { timeout: 20000 });
  await E(page, () => { const s = window.__remnant.watch; delete s.tick; s.scene.pause(); navigator.getGamepads = () => []; });

  // ---- the fall: paid and saved at once, played after; shorter at a gate won before; a tap sends it on
  const falls = await E(page, () => {
    const s = window.__remnant.watch, out = {}, silver = s.save.silver;
    const fell = () => { for (let i = 0; i < 60; i++) s.tick(1 / 60); s.damage(s.foes.find((o) => o.boss && o.alive), 1e15, true, false); };
    const length = () => { let t = 0; while (s.fall && t < 9) { s.tick(1 / 60); t += 1 / 60; } return t; };
    at({ stage: 20, best: 20, level: 12 }); fell();
    out.now = { stage: s.w.stage, paid: s.w.paid.slice(), silver: s.save.silver - silver, essence: s.w.essence.marshal, saved: s.save.watch.stage, playing: !!s.fall };
    for (let i = 0; i < 100; i++) s.tick(1 / 60); out.prize = s.prize.t.text; out.first = length() + 100 / 60;
    out.after = { stage: s.w.stage, silver: s.save.silver - silver, essence: s.w.essence.marshal };
    s.startStage(20); fell(); out.again = length(); out.silver = s.save.silver - silver;
    s.w.paid = []; s.startStage(20); fell(); for (let i = 0; i < 24; i++) s.tick(1 / 60); s.tap(); out.skipped = length();
    // It flees: how much was left, and what would have closed it.
    at({ stage: 30, best: 30, up: { attack: 20, health: 400 } }); const f = s.foes.find((o) => o.boss && o.alive); f.hp = f.max * 0.41; s.bossTimeLeft = 0.01; s.tick(1 / 30);
    out.fled = document.querySelector('.wt-toast').textContent; out.back = s.w.stage;
    return out;
  });
  assert.deepEqual([falls.now.stage, falls.now.saved, falls.now.paid.join(), falls.now.essence, falls.now.playing], [21, 21, '2', 1, true], `all of it is his before the fall is played (${JSON.stringify(falls.now)})`);
  assert.ok(falls.now.silver > 0 && falls.after.silver === falls.now.silver && falls.after.essence === 1 && falls.prize === 'Cedar Sword', `and once (${JSON.stringify(falls)})`);
  assert.ok(Math.abs(falls.first - 2.6) < 0.1 && Math.abs(falls.again - 1) < 0.1 && falls.skipped < 0.1, `2.6 s, 1 s at a gate won before, and a tap sends it on (${JSON.stringify(falls)})`);
  assert.ok(/^Gate 3 is not taken yet\. 41% was left\. .+ \+\d+( or .+ \+\d+)? would close it\.$/.test(falls.fled) && falls.back === 29, falls.fled);

  // ---- ×3 for two minutes: no sprite and no texture made
  const cost = await E(page, () => {
    const s = window.__remnant.watch;
    at({ stage: 12, level: 45, speed: 3, ascensions: 5, best: 70, bestEver: 70, up: { attack: 90, health: 120, speed: 20 } });
    for (let i = 0; i < 900; i++) s.tick(1 / 30);
    const count = () => [s.children.length, Object.keys(s.textures.list).length], first = count(), t = performance.now();
    s.w.auto = false; s.startStage(12); for (let i = 0; i < 3600; i++) s.tick(1 / 30);
    return { first, last: count(), ms: (performance.now() - t) / 3600 };
  });
  assert.deepEqual(cost.last, cost.first, 'nothing is made as the wall runs');
  await context.close();

  // ---- Reduce motion: no coins fly, the tells stand
  const calm = await browser.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: 'reduce' }), quiet = await calm.newPage();
  quiet.on('pageerror', (error) => failures.push(error.message));
  await quiet.goto(base + '?debug&posts');
  await quiet.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title'), null, { timeout: 60000 });
  await quiet.click('[data-k=title_watch]');
  await quiet.waitForFunction(() => window.__remnant?.watch?.w && document.querySelector('.wt-tabs'), null, { timeout: 60000 });
  const still = await E(quiet, () => {
    const s = window.__remnant.watch, w = s.w; s.scene.pause(); delete w.fresh; w.level = 10; w.best = 20; w.up = { health: 200, attack: 40 }; s.startStage(8);
    for (let i = 0; i < 900; i++) s.tick(1 / 30);
    s.startStage(10); s.bossTimeLeft = 1e9; const f = s.foes.find((o) => o.boss && o.alive); f.hp = f.max = 1e15; let ring = 0; const size = new Set();
    for (let i = 0; i < 900; i++) { s.tick(1 / 60); if (s.holder.ring.visible) { ring++; size.add(s.holder.ring.scaleX); } }
    return { coins: s.arcs.sent, ring, sizes: size.size };
  });
  assert.ok(still.coins === 0 && still.ring > 30 && still.sizes === 1, `Reduce motion (${JSON.stringify(still)})`);
  await calm.close();
  assert.deepEqual(failures, []);
  console.log(`phaser watch holder: ${fight.clips.length} poses in his strings at ${fight.ratio.toFixed(3)} of the plain number (1.1 before); a holder left alone costs ${Math.min(...rounds.map((r) => r.ratio)).toFixed(3)}–${Math.max(...rounds.map((r) => r.ratio)).toFixed(3)} of its old blows at eight gates; gold turned, red slipped; the half; its fall paid once; what would close a gate; ${cost.ms.toFixed(3)} ms a step and nothing made; all checks passed`);
} finally {
  await browser.close();
  close();
}
