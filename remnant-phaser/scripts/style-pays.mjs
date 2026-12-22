// Style that pays (POLISH_PLAN §22): the Close Call (a roll timed through a foe's blow slows the world a moment,
// refills the Rally band and readies a counter that the next blow landed spends), the style rank paying back more of
// the Rally and filling the form's gauge faster, Uri's casts each counting as their own move, and the Wilderness
// grading each room: at A or better a choice of three seeded Strands, two kept at SSS, by touch or by keys.
// Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const RANKS = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ fps: 'auto', quality: 'low', coach: false })));
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround, null, { timeout: 60000 });
  await page.evaluate(() => window.__remnant.world.loadRoom('sanctuary', 'start'));
  await page.waitForFunction(() => window.__remnant.world.player.onGround);
  const E = (fn, arg) => page.evaluate(fn, arg);

  // A flat floor, the loop stopped and stepped by hand at 60 fps (as swift.mjs does), and one foe held still.
  await E(() => {
    const { world: w, game } = window.__remnant; game.loop.stop();
    for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
    const floor = w.gh - 3;
    const put = (x, y, t) => { w.setTile(x, y, t); w.classic.grid.set(x, y, t); };
    for (let x = 2; x < w.gw - 2; x++) { for (let y = 3; y < floor; y++) put(x, y, 0); put(x, floor, 1); }
    w.save.flags.relic_taken = true; w.save.level = 30; w.refreshStats();
    let now = game.loop.time;
    window.step = (n) => { for (let i = 0; i < n; i++) game.step(now += 1000 / 60, 1000 / 60); };
    window.tap = (k) => { w.controls.setTouch(k, true); window.step(1); w.controls.setTouch(k, false); };
    window.reset = () => { const p = w.player; w.controls.setTouchAxis(0, 0); p.placeAt(300, floor * 16, 1); p.invuln = 0; p.hp = p.maxHp; p.rally.clear(); p.closeCallT = 0; p.styleMeter.score = 0; window.step(50); };
    window.reset();
    const f = w.classic.spawnEnemy('husk', w.player.x + 30, w.player.feet);
    f.hp = f.maxHp = 1e7; f.think = function () { this.body.vx = 0; };
    window.foe = f;
    // The foe's own blow, as its attacks land it: a box over the hero, a fresh hit set each swing.
    window.swing = () => { f.face = -1; f.hitSet = new Set(); return f.strike(-120, -60, 240, 90); };
    window.view = () => w.foes().find((v) => v.e === f);
  });

  // ---- the Close Call: a blow that would have landed meets the roll's untouchable frames
  const cc = await E(() => {
    const w = window.__remnant.world, p = w.player; window.reset();
    p.hurt({ dmg: 60, dir: 1 });
    const wound = p.rally.pool;
    window.step(150); p.invuln = 0;
    // What a blow is worth: the hero's power, by the counter that every blow of his own carries (Player.counterMult).
    const drained = p.rally.pool, hp = p.hp, base = p.power() * p.counterMult;
    window.tap('dodge'); window.step(3);
    const rolling = p.state, landed = window.swing();
    const slow = w.classic.slowT;
    return { wound, drained, rolling, landed, hp, after: p.hp, calls: p.closeCalls, counter: p.closeCallT, pool: p.rally.pool, slow, ratio: p.power() * p.counterMult / base };
  });
  assert.equal(cc.rolling, 'dodge', `he is rolling (${JSON.stringify(cc)})`);
  assert.ok(!cc.landed && cc.after === cc.hp, `the blow passes through the roll (${JSON.stringify(cc)})`);
  assert.equal(cc.calls, 1, `a Close Call (${JSON.stringify(cc)})`);
  assert.ok(cc.slow > 0.1, `the world slows a moment (${JSON.stringify(cc)})`);
  assert.ok(cc.drained < cc.wound - 5 && Math.abs(cc.pool - cc.wound) < 0.5, `the Rally band is refilled (${JSON.stringify(cc)})`);
  assert.ok(cc.counter > 0.5 && Math.abs(cc.ratio - 1) < 0.01, `a counter is ready, and rides the blow, not his power (${JSON.stringify(cc)})`);
  // The same roll and the same strike, with and without a blow passing through the roll (the damage roll held still; whole numbers, so within a rounding).
  const blows = await E(() => {
    const p = window.__remnant.world.player, f = window.foe, random = Math.random;
    const strike = (close) => {
      f.setState('idle'); f.poise = f.maxPoise = 1e6; f.hitstun = 0;
      window.reset(); f.body.x = 340; f.body.vx = 0; Math.random = () => 0.5;
      window.tap('dodge'); window.step(3); if (close) window.swing();
      for (let i = 0; i < 40 && p.state !== 'free'; i++) window.step(1);
      const ready = p.closeCallT, lost = [];
      p.placeAt(f.body.x - 24, p.feet, 1);
      window.tap('attack');
      for (let i = 0; i < 90 && lost.length < 2; i++) { const hp = f.hp; window.step(1); if (f.hp < hp) lost.push(hp - f.hp); if (i === 20) window.tap('attack'); }
      Math.random = random;
      return { ready, lost };
    };
    return { plain: strike(false), counter: strike(true) };
  });
  assert.ok(blows.plain.ready === 0 && blows.counter.ready > 0, `only the timed roll readies a counter (${JSON.stringify(blows)})`);
  assert.ok(Math.abs(blows.counter.lost[0] - blows.plain.lost[0] * 1.5) <= 1.25, `the next blow lands half again harder (${JSON.stringify(blows)})`);
  assert.ok(blows.counter.lost[1] === blows.plain.lost[1], `and only that one (${JSON.stringify(blows)})`);
  // Wounded, and a counter ready again, for the spending below.
  await E(() => { const p = window.__remnant.world.player; window.reset(); window.foe.body.x = p.x + 30; p.hurt({ dmg: 60, dir: 1 }); window.step(150); p.invuln = 0; window.tap('dodge'); window.step(3); window.swing(); });
  const spend = await E(() => {
    const w = window.__remnant.world, p = w.player, v = window.view();
    const hp = p.hp; w.heroHit(v, 20, false);
    return { counter: p.closeCallT, won: p.hp - hp };
  });
  assert.ok(spend.counter === 0 && spend.won > 0, `the next blow landed spends the counter and wins back health (${JSON.stringify(spend)})`);
  const late = await E(() => {
    const w = window.__remnant.world, p = w.player; window.reset();
    window.tap('dodge'); window.step(3); window.swing();
    window.step(60);
    return { counter: p.closeCallT, calls: p.closeCalls };
  });
  assert.equal(late.counter, 0, `an unspent counter lapses (${JSON.stringify(late)})`);

  // Not on the ground standing still, and not in the moment untouchable after a wound: only a roll counts.
  const none = await E(() => {
    const w = window.__remnant.world, p = w.player; window.reset();
    const n = p.closeCalls;
    p.hurt({ dmg: 10, dir: 1 }); window.step(20);
    const during = window.swing();
    window.step(60); p.invuln = 0; const hp = p.hp; const hit = window.swing();
    return { during, hit, lost: hp - p.hp, added: p.closeCalls - n };
  });
  assert.ok(!none.during && none.hit && none.lost > 0 && none.added === 0, `a wound's grace or a blow taken is no Close Call (${JSON.stringify(none)})`);

  // Reduce motion: the Close Call still counts, without the slow-down.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const still = await E(() => {
    const w = window.__remnant.world, p = w.player; window.reset();
    const n = p.closeCalls; window.tap('dodge'); window.step(3); window.swing();
    return { added: p.closeCalls - n, slow: w.classic.slowT };
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  assert.ok(still.added === 1 && still.slow <= 0, `Reduce motion skips the slow-down (${JSON.stringify(still)})`);

  // Uri's Flame Dash is a roll too.
  const uri = await E(() => {
    const w = window.__remnant.world, p = w.player; window.reset();
    p.switchHero('uri'); window.step(60); p.invuln = 0;
    const n = p.closeCalls; window.tap('dodge'); window.step(2);
    const cast = p.flame.cast; const landed = window.swing();
    window.step(60);
    const out = { cast, landed, added: p.closeCalls - n, back: p.switchHero('elior') };
    window.step(60);
    return out;
  });
  assert.ok(uri.cast === 'dash' && !uri.landed && uri.added === 1 && uri.back, `Uri's Flame Dash through a blow is a Close Call (${JSON.stringify(uri)})`);
  console.log(`Close Call: the roll and the Flame Dash through a blow, the slow-down (none with Reduce motion), the Rally refilled, a ×1.5 counter spent by the next blow`);

  // ---- the rank pays: more of the Rally per blow, the gauge faster
  const pay = await E(() => {
    const w = window.__remnant.world, p = w.player, v = window.view();
    const at = (score) => {
      window.reset();
      p.hurt({ dmg: Math.round(p.maxHp * 0.5), dir: 1 }); p.invuln = 0; p.styleMeter.score = score;
      const hp = p.hp; w.heroHit(v, 20, false); const won = p.hp - hp;
      w.save.mantle = 0; w.heroHit(v, 20, false); const gauge = w.save.mantle;
      return { rank: p.styleMeter.rank, won, gauge, hero: p.hero };
    };
    return { d: at(0), sss: at(260) };
  });
  assert.ok(pay.d.rank === 0 && pay.sss.rank === 6 && pay.d.hero === 'elior', `D and SSS (${JSON.stringify(pay)})`);
  assert.ok(Math.abs(pay.sss.won / pay.d.won - 1.6) < 0.02, `SSS wins back 1.6× the Rally per blow (${JSON.stringify(pay)})`);
  assert.ok(pay.d.gauge > 0 && Math.abs(pay.sss.gauge / pay.d.gauge - 1.36) < 0.02, `SSS fills the gauge 1.36× as fast (${JSON.stringify(pay)})`);

  // ---- Uri's casts are moves of their own: varying them ranks him up; one cast repeated does not
  const uriStyle = await E(() => {
    const w = window.__remnant.world, p = w.player; window.reset();
    p.switchHero('uri'); window.step(30);
    const v = window.view(), k = p.flame;
    // Unmarked, so no Combust joins in: only the casts themselves count here.
    const go = (ids) => { p.styleMeter.score = 0; for (const id of ids) { k.move = id; k.strike(v, 1, 1, 1, false, 60, 0, false); } return p.styleMeter.rank; };
    const varied = go(['fireball', 'flame-bolt', 'flame-wave', 'pillar', 'ring-of-fire', 'geyser', 'meteor', 'flame-dash']);
    const same = go(Array(8).fill('fireball'));
    k.move = null; p.styleMeter.score = 0; k.strike(v, 0.2, 0, 0.2, false); const ground = p.styleMeter.score;
    window.step(30); p.switchHero('elior'); window.step(30);
    return { varied, same, ground };
  });
  assert.ok(uriStyle.varied >= 3 && uriStyle.same <= 1 && uriStyle.ground === 0, `Uri ranks by varying his casts; burning ground alone feeds nothing (${JSON.stringify(uriStyle)})`);
  console.log(`Rank pays: SSS wins back ${(pay.sss.won / pay.d.won).toFixed(2)}× the Rally and fills the gauge ${(pay.sss.gauge / pay.d.gauge).toFixed(2)}×; Uri varied: ${RANKS[uriStyle.varied]}, one cast repeated: ${RANKS[uriStyle.same]}`);

  // ---- the Wilderness grades each room
  // A fresh page, its loop running as in play.
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround, null, { timeout: 60000 });
  await E(() => { const w = window.__remnant.world; w.save.flags.relic_taken = true; w.save.level = 20; w.refreshStats(); });
  const settled = (id) => page.waitForFunction((id) => { const w = window.__remnant.world; return !w.transitioning && w.room.id === (id ?? w.room.id) && w.player?.onGround; }, id, { timeout: 30000 });
  const SEED = 4242;
  // The offer is the seed's and the room's alone (the same for every player of Today's Wilderness).
  const offerOf = (seed, i) => { const k = ['zeal', 'wisdom', 'endurance'], a = (seed + i) % 3, flip = ((seed >>> 3) + i * 7) % 2; return [k[a], k[(a + 1 + flip) % 3], k[(a + 2 - flip) % 3]]; };
  await E((seed) => window.__remnant.wilds.start(seed), SEED);
  await settled();
  const clearRoom = (score) => E((score) => {
    const w = window.__remnant.world, p = w.player;
    p.styleMeter.score = score; p.noteStyle('graded');
    for (const e of w.classic.ents.filter((e) => e.isFoe)) { e.hp = 0; e.die(); }
    for (const d of w.classic.ents.filter((e) => e.loot && (e.loot.manna || e.loot.strand || e.loot.pattern))) { d.remove = true; w.collect(d.loot); }
    return window.__remnant.wilds.state();
  }, score);
  const a = await clearRoom(80);
  await page.waitForSelector('[data-k=wild_grade]', { timeout: 5000 });
  await page.waitForTimeout(700); // the card lets presses by until the hands at play have rested (run.ts SETTLE)
  const offered = await E(() => [...document.querySelectorAll('[data-k=wild_grade] button')].map((b) => b.dataset.k.replace('wild_grade_', '')));
  assert.deepEqual(offered, offerOf(SEED, 0), `an A room offers its three seeded Strands (${JSON.stringify({ offered, state: a })})`);
  assert.deepEqual(a.offer, offered, 'the run reports the same offer');
  assert.equal(a.grades[0], 3, `the room is graded A (${JSON.stringify(a.grades)})`);
  // Choose by touch: the second Strand, not the room's own.
  await page.click(`[data-k=wild_grade_${offered[1]}]`);
  await page.waitForSelector('[data-k=wild_grade]', { state: 'detached', timeout: 3000 });
  const s1 = await E(() => window.__remnant.wilds.state().strands);
  assert.ok(s1[offered[1]] === 1 && s1.zeal + s1.wisdom + s1.endurance === 1, `one Strand, the one chosen (${JSON.stringify(s1)})`);

  // The next room at SSS: two kept, the first by keys (the card's focused button).
  const ids = await E(() => { const s = window.__remnant.wilds.state(); s.ids[1] = s.forks[1].find((d) => d.stop !== 'passage').id; return s.ids; });
  await E((id) => window.__remnant.world.goTo(id, 'left'), ids[1]);
  await settled(ids[1]);
  const b = await clearRoom(260);
  await page.waitForSelector('[data-k=wild_grade]', { timeout: 5000 });
  await page.waitForTimeout(700); // the card lets presses by until the hands at play have rested (run.ts SETTLE)
  const offered2 = await E(() => [...document.querySelectorAll('[data-k=wild_grade] button')].map((b) => b.dataset.k.replace('wild_grade_', '')));
  assert.deepEqual(offered2, offerOf(SEED, 1), `the second room's offer follows the seed (${JSON.stringify(offered2)})`);
  const focused = await E(() => document.activeElement?.dataset?.k);
  assert.equal(focused, `wild_grade_${offered2[0]}`, 'the card opens with its first Strand in focus');
  await page.keyboard.press('Enter');
  const stillOpen = await E(() => !!document.querySelector('[data-k=wild_grade]'));
  assert.ok(stillOpen, 'at SSS the card stays for a second choice');
  await page.click(`[data-k=wild_grade_${offered2[2]}]`);
  await page.waitForSelector('[data-k=wild_grade]', { state: 'detached', timeout: 3000 });
  const s2 = await E(() => window.__remnant.wilds.state());
  const total = s2.strands.zeal + s2.strands.wisdom + s2.strands.endurance;
  assert.ok(total === 3 && s2.grades[1] === 6, `SSS keeps two Strands (${JSON.stringify(s2)})`);

  // Below A, the room's own Strand drops as before.
  await E((id) => window.__remnant.world.goTo(id, 'left'), ids[2]);
  await settled(ids[2]);
  const c = await clearRoom(0);
  await page.waitForTimeout(800);
  const cardC = await E(() => !!document.querySelector('[data-k=wild_grade]'));
  const total3 = c.strands.zeal + c.strands.wisdom + c.strands.endurance;
  assert.ok(!cardC && total3 === 4 && c.strands[offerOf(SEED, 2)[0]] >= 1 && c.grades[2] < 3, `a room below A gives its own Strand, no card (${JSON.stringify(c)})`);
  console.log(`Wilderness grades: ${s2.grades.concat(c.grades[2]).map((g) => RANKS[g]).join(', ')}; offers ${offered.join('/')} then ${offered2.join('/')}; touch and keys`);

  assert.deepEqual(errors, []);
  console.log('Style that pays: the Close Call, the rank paying the Rally and the gauge, Uri\'s varied casts, graded rooms');
} finally {
  await browser.close();
  close();
}
