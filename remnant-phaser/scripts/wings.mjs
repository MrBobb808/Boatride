// The Bearing Wings (src/game/wings.ts, wingsFx.ts): the third jump Chapter XIV lends every hero. Given at the chapter's
// door, and at once to a journey that has been there, in this cycle or an earlier one; kept through New Game+; a hero
// without the Plume jumps twice with it. By touch, by key and by pad, for all four; a little higher than the Plume's; on
// top of it the Psalm of the Four Winds; again after a pogo, out of water and off a ring. One card, once, and one lesson.
// Frames are 1/60 s, stepped by hand. Run after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const VERSE = 'As an eagle stirreth up her nest, fluttereth over her young, spreadeth abroad her wings, taketh them, beareth them on her wings';

const open = async (o, q, set = {}) => {
  const page = await (await browser.newContext(o)).newPage();
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript((set) => {
    if (!localStorage.getItem('remnant-phaser.settings.v1')) localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ fps: 'auto', quality: 'low', ...set }));
    window.__pad = { index: 0, id: 'DualSense Wireless Controller', mapping: 'standard', connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 })) };
    navigator.getGamepads = () => (window.__padOn ? [window.__pad] : []);
  }, set);
  await page.goto(base + q);
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && window.__remnant.phys.backend === 'wasm', null, { timeout: 60000 });
  return page;
};
/** Stop the loop and step it by hand, unpainted but for pictures. */
const byHand = (page) => page.evaluate(() => {
  const R = window.__remnant, { world: w, game } = R; game.loop.stop();
  let now = game.loop.time, paint = false; const render = game.scene.render.bind(game.scene), art = w.art.render.bind(w.art);
  game.scene.render = (r) => { if (paint) render(r); else w.cameras.main.preRender(); }; w.art.render = () => { if (paint) art(); };
  w.save.flags.relic_taken = true;
  const c = w.controls, T = (window.T = {
    w,
    step(n = 1) { while (n-- > 0) { const p = w.player; if (p && !p.dead) p.hp = p.maxHp; game.step((now += 1000 / 60), 1000 / 60); } },
    show() { paint = true; T.step(1); paint = false; },
    room(id, spawn = 'start') { w.loadRoom(id, spawn); for (const e of w.classic.ents) if (e.isFoe) e.remove = true; T.step(12); },
    hero(h) { w.save.playableHero = h; w.refreshStats(); T.step(2); },
    press: { touch: (on) => c.setTouch('jump', on), pad: (on) => { window.__padOn = true; const b = window.__pad.buttons[0]; b.pressed = on; b.value = +on; window.__pad.timestamp++; } },
    /** Up from the floor, a press of `by` at the top of each rise, `n` presses in all: how high it takes him, and each leap's lift. */
    leaps(n, by = 'touch') {
      const p = w.player; T.step(10); const y0 = p.feet, L0 = p.wingLeaps, rises = []; let from = y0, top = y0;
      for (let k = 0; k < n; k++) { T.press[by](true); T.step(2); if (k && p.body.velocity.y > -200) { T.press[by](false); break; } from = Math.min(p.feet, y0); top = p.feet; for (let i = 0; i < 40 && p.body.velocity.y < -20; i++) { T.step(); top = Math.min(top, p.feet); } T.press[by](false); T.step(); rises.push(from - top); }
      const out = { high: y0 - top, rises: rises.map((r) => Math.round(r)), wings: p.wingLeaps - L0, left: p.airJumps };
      for (let i = 0; i < 300 && !p.onGround; i++) T.step(); return out;
    },
  });
});

try {
  const page = await open({ viewport: { width: 1180, height: 545 } }, '?debug&nostory&autostart&fresh&fixedstep');
  const E = (fn, arg) => page.evaluate(fn, arg);
  await byHand(page);

  // ---- lent at the door, not before; two jumps without the Plume, three with it, four with the Four Winds
  const before = await E(() => { T.room('village_square', 'left'); return { keys: [...T.w.save.keyItems], one: T.leaps(4) }; });
  assert.deepEqual([before.keys, before.one.rises.length, before.one.wings], [[], 1, 0], `one jump in Chapter I (${JSON.stringify(before)})`);
  const lent = await E(() => { T.room('gog_hub'); const s = T.w.save, item = window.__remnant.gear.ITEMS.bearing_wings; return { keys: [...s.keyItems], item: [item?.name, item?.slot, item?.icon], bare: T.leaps(5) }; });
  assert.deepEqual([lent.keys, lent.item], [['bearing_wings'], ['Bearing Wings', 'key', 'eagle']], 'the chapter lends them at its door');
  assert.deepEqual([lent.bare.rises.length, lent.bare.wings], [2, 1], `without the Plume he jumps twice there (${JSON.stringify(lent.bare)})`);
  const counts = await E(() => {
    const s = T.w.save, out = {}; s.keyItems.push('eagle_wings');
    for (const h of ['elior', 'tirzah', 'uri', 'barak']) { T.hero(h); T.room('gog_hub'); out[h] = { plain: T.leaps(1), two: T.leaps(2), three: T.leaps(5) }; }
    T.hero('elior'); window.__remnant.psalms.grantForBoss(s, 'grecia_prince'); s.psalms.worn = ['four_winds']; T.step(4); out.winds = T.leaps(6); s.psalms.worn = []; T.step(4);
    return out;
  });
  for (const h of ['elior', 'tirzah', 'uri', 'barak']) {
    const { plain, two, three } = counts[h];
    assert.deepEqual([three.rises.length, three.wings, two.wings, plain.wings], [3, 1, 0, 0], `${h} jumps three times, the last on the wings (${JSON.stringify(counts[h])})`);
    assert.ok(three.rises[2] > three.rises[1] + 6 && three.high > two.high + 50, `${h}: the wings lift a little higher than the Plume (${JSON.stringify(three)})`);
  }
  assert.deepEqual([counts.winds.rises.length, counts.winds.wings], [4, 1], `the Four Winds are worth one more still (${JSON.stringify(counts.winds)})`);
  console.log(`Jumps: one before the chapter, two there without the Plume, three with it (${counts.elior.three.rises.join(' + ')} px up, ${(counts.elior.three.high / 16).toFixed(1)} tiles), four with the Four Winds; all four heroes`);

  // ---- by key and by pad as by touch
  await E(() => { T.room('gog_hub'); });
  const key = await (async () => { const at = await E(() => ({ y: T.w.player.feet, n: T.w.player.wingLeaps })); for (let k = 0; k < 3; k++) { await page.keyboard.down('Space'); await E(() => { T.step(2); T.step(20); }); await page.keyboard.up('Space'); await E(() => T.step(1)); } return E((at) => { const p = T.w.player, r = { high: at.y - p.feet, wings: p.wingLeaps - at.n }; for (let i = 0; i < 300 && !p.onGround; i++) T.step(); return r; }, at); })();
  assert.ok(key.wings === 1 && key.high > 130, `three presses of Space (${JSON.stringify(key)})`);
  const pad = await E(() => { const r = T.leaps(3, 'pad'); window.__padOn = false; return r; });
  assert.equal(pad.wings, 1, `three presses of the pad (${JSON.stringify(pad)})`);

  // ---- seen and heard: one pair of wings, thrown down and folded; nothing made while they beat
  const look = await E(() => {
    const w = T.w, p = w.player, heard = []; const play = w.playEffect.bind(w); w.playEffect = (n, o) => { heard.push(n); play(n, o); };
    T.step(10); const n0 = w.children.length; T.leaps(2); T.step(10);
    T.press.touch(true); T.step(20); T.press.touch(false); T.step(); T.press.touch(true); T.step(20); T.press.touch(false); T.step(); T.press.touch(true); T.step(7);
    const pair = p.wingBeat.pair, up = pair.map((i) => i.visible), n1 = w.children.length; T.show();
    window.after = () => { T.press.touch(false); T.step(60); w.playEffect = play; return pair.map((i) => i.visible); };
    return { up, beats: heard.filter((n) => n === 'wingBeat').length, grew: n1 - n0 };
  });
  await page.screenshot({ path: 'qa/wings-beat.png' });
  const folded = await E(() => window.after());
  assert.deepEqual([look.up, look.beats, folded], [[true, true], 1, [false, false]], `the wings beat once and fold (${JSON.stringify(look)})`);

  // ---- after a pogo, out of the water, off a ring
  const again = await E(() => {
    const w = T.w, p = () => w.player, out = {}; const spend = () => { for (let k = 0; k < 3; k++) { T.press.touch(true); T.step(20); T.press.touch(false); T.step(); } };
    T.room('gog_hub'); spend(); out.spent = p().airJumps; const hop = () => { p().pogo(); T.step(); const n = p().wingLeaps; T.press.touch(true); T.step(2); T.press.touch(false); return [p().wingLeaps - n, Math.round(-p().body.velocity.y)]; }; const one = hop(); out.pogo = one[0]; T.step(80);
    // With the Four Winds over them it is still the wings' leap that comes back, no weaker.
    const s = w.save; s.psalms.worn = ['four_winds']; T.room('gog_hub'); spend(); T.press.touch(true); T.step(20); T.press.touch(false); T.step(); out.windsSpent = p().airJumps; out.winds = [hop(), one]; s.psalms.worn = []; T.step(80);
    T.room('river_measure', 'left'); p().placeAt(110 * 16, 26 * 16, 1); T.step(60); out.swims = p().water.swimming;
    for (let i = 0; i < 60 && p().water.swimming; i++) { T.press.touch(i % 6 < 3); T.step(); } T.press.touch(false); T.step(); out.breached = [p().water.swimming, p().airJumps];
    const m = p().wingLeaps; for (let k = 0; k < 2; k++) { T.press.touch(true); T.step(8); T.press.touch(false); T.step(); } out.wet = p().wingLeaps - m;
    w.save.flags.sundered_chains = true; T.hero('elior'); T.room('steep_places', 'left'); p().placeAt(61 * 16 + 8, 24 * 16, 1); T.step(16);
    const ring = w.waymarks.aimed?.id; w.controls.setTouch('chain', true); T.step(2); w.controls.setTouch('chain', false); for (let i = 0; i < 60 && p().hook.phase !== 'reel'; i++) T.step(); T.step(3); const on = !!p().onRing; T.press.touch(true); T.step(2); T.press.touch(false); T.step(2);
    out.ring = [ring, on, !!p().onRing, p().airJumps];
    return out;
  });
  assert.deepEqual([again.spent, again.pogo, again.swims, again.breached, again.wet], [0, 1, true, [false, 2], 1], `a pogo gives the wings back, and the water both jumps (${JSON.stringify(again)})`);
  assert.deepEqual([again.windsSpent, again.winds[0]], [0, again.winds[1]], `and with the Four Winds worn the same leap (${JSON.stringify(again)})`);
  assert.deepEqual(again.ring, ['hid_cleft', true, false, 2], 'and so does letting go of a ring');
  console.log('By touch, key and pad; one beat of the wings, folded again; again after a pogo, out of the water and off a ring');

  // ---- what a story hangs on is not leapt over: its lines stand to the ceiling (or the ledge above them)
  const lines = await E(() => { const out = {}; for (const [room, id] of [['temple_steps', 'steps_cutscene'], ['idol_antechamber', 'regent'], ['temple_threshold', 'threshold'], ['watch_hill', 'gog_cloud']]) { T.room(room, Object.keys(window.__remnant.rooms[room].spawns)[0]); const w = T.w, t = w.triggers.find((t) => t.id === id).r, tx = Math.floor(t.x / 16), ty = Math.round(t.y / 16), e = w.room.ents.find((e) => e.t === 'trigger' && e.id === id); out[id] = [ty === 0 || [0, 1, 2].slice(0, e.w).some((k) => w.tileAt(tx + k, ty - 1) !== 0), Math.round((t.y + t.height) / 16) === e.y + e.h]; } return out; });
  assert.deepEqual(lines, { steps_cutscene: [true, true], regent: [true, true], threshold: [true, true], gog_cloud: [true, true] }, 'no scene of the story is jumped over');

  // ---- the card: once, with the verse; and a journey that has been there gets them wherever it is
  const card = () => E(() => { const c = document.querySelector('[data-k=gift_wings]'); if (!c) return null; const b = c.querySelector('[data-k=gift_close]').getBoundingClientRect(), r = c.getBoundingClientRect(); return { text: c.textContent, close: [b.width, b.height], in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; });
  await E(() => { for (const b of document.querySelectorAll('.banner')) b.remove(); });
  await page.waitForFunction(() => { T.step(6); return document.querySelector('[data-k=gift_wings]') || T.w.save.lore.includes('deu3211'); }, null, { timeout: 20000 });
  assert.ok(await E(() => T.w.save.lore.includes('deu3211')), 'the save remembers the card was shown');
  await E(() => { document.querySelector('[data-k=gift_wings]')?.remove(); const s = T.w.save; s.lore = s.lore.filter((l) => l !== 'deu3211').concat('ezk382'); s.keyItems = ['eagle_wings']; s.flags = { relic_taken: true }; s.visited = []; s.ng = 3; T.step(4); T.room('village_square', 'left'); });
  const back = await E(() => { for (let i = 0; i < 400 && !document.querySelector('[data-k=gift_wings]'); i++) { for (const b of document.querySelectorAll('.banner')) b.remove(); T.step(); } return [...T.w.save.keyItems]; });
  const c1 = await card();
  assert.deepEqual(back, ['eagle_wings', 'bearing_wings'], 'a fourth cycle that was there before has them at once, in Chapter I');
  assert.ok(c1 && c1.text.includes(VERSE) && c1.text.includes('Deuteronomy 32:11 (KJV)') && c1.text.includes('Jump a third time') && c1.in && Math.min(...c1.close) >= 44, `the card (${JSON.stringify(c1)})`);
  await E(() => T.show()); await page.screenshot({ path: 'qa/wings-card.png' });
  // A banner takes the middle of the screen: the card stands aside for it and comes back after.
  const aside = await E(() => { const seen = () => getComputedStyle(document.querySelector('[data-k=gift_wings]')).visibility; T.w.banner('THE SUNDERED CHAINS', 'forged'); T.step(); const under = seen(); for (const b of document.querySelectorAll('.banner')) b.remove(); T.step(); return [under, seen()]; });
  assert.deepEqual(aside, ['hidden', 'visible'], 'the card and a banner are never on screen together');
  await page.click('[data-k=gift_close]');
  await E(() => { T.room('gog_hub'); T.step(200); });
  assert.equal(await card(), null, 'and never again');
  console.log('Card: the verse and its reference, closed with a tap, shown once; a journey three cycles on is given them where it stands');

  // ---- the lesson, once
  const lesson = await E(async () => {
    const w = T.w, s = w.save; w.classic.storyEnabled = true; s.coached = Object.fromEntries(window.__remnant.lessons.map((l) => [l.id, 2])); delete s.coached.wings; window.__remnant.G.debug = false;
    s.flags.ch14_intro = true; T.room('gog_hub'); const card = () => document.querySelector('[data-k=coach_wings]'), out = {};
    for (let i = 0; i < 900 && !card(); i++) { for (const b of document.querySelectorAll('.banner')) b.remove(); T.step(); } out.text = card()?.textContent ?? null;
    T.leaps(2); T.step(5); out.two = s.coached.wings; T.leaps(3); T.step(140); out.done = [s.coached.wings, !!card()]; T.step(600); out.again = !!card();
    return out;
  });
  assert.ok(lesson.text?.includes('third time'), `the coach teaches it (${JSON.stringify(lesson)})`);
  assert.deepEqual([lesson.two, lesson.done, lesson.again], [1, [2, false], false], `two jumps are not enough, three are; once (${JSON.stringify(lesson)})`);
  console.log('Lesson: taught once, learned by leaping a third time');
  await page.context().close();

  // ---- New Game+ carries them, and the card does not come back; a phone upright shows the card whole
  const phone = await open({ ...devices['iPhone SE'] }, '?debug&nostory&autostart&fresh');
  await phone.evaluate(() => { const w = window.__remnant.world; Object.assign(w.save.flags, { ch1_done: true, ending_done: true, ch14_intro: true, ch14_done: true }); window.__remnant.warp('village_square', 'left'); });
  await phone.waitForSelector('[data-k=gift_wings]', { timeout: 60000 });
  const fit = await phone.evaluate(() => { const r = document.querySelector('[data-k=gift_wings]').getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth, r.height < innerHeight * 0.5]; });
  await phone.waitForTimeout(500); await phone.screenshot({ path: 'qa/wings-card-phone.png' });
  assert.deepEqual(fit, [true, true, true], 'the card fits an iPhone SE upright');
  await phone.evaluate(() => document.querySelector('[data-k=gift_close]').click());
  await phone.evaluate(() => window.__remnant.G.ui.openMenu('system'));
  await phone.waitForSelector('[data-k=ngp]', { state: 'attached' });
  // It asks: the first press arms it, the second begins the cycle.
  await phone.click('[data-k=ngp]'); await phone.waitForFunction(() => document.querySelector('[data-k=ngp]')?.classList.contains('warn')); await phone.click('[data-k=ngp]');
  await phone.waitForFunction(() => { const w = window.__remnant.world; return w.save.ng === 1 && w.room.id === 'sanctuary' && !w.transitioning; }, null, { timeout: 60000 });
  await phone.waitForTimeout(4000);
  const ng = await phone.evaluate(() => ({ wings: window.__remnant.world.save.keyItems.includes('bearing_wings'), told: window.__remnant.world.save.lore.includes('deu3211'), card: !!document.querySelector('[data-k=gift_wings]') }));
  assert.deepEqual(ng, { wings: true, told: true, card: false }, 'New Game+ keeps the wings and does not tell him twice');
  console.log('New Game+: kept, and the card stays shut');

  // ---- Largest text on the smallest phone, both ways up: clear of the hero and of every button, touches passing under it;
  // it waits for the foes to be gone; an inscription another edition wrote does not shut the page; and it goes with the
  // journey it was for.
  for (const [name, device] of [['upright', 'iPhone SE'], ['sideways', 'iPhone SE landscape']]) {
    const se = await open({ ...devices[device] }, '?debug&nostory&autostart&fresh', { textSize: 'xxl', v: 5 });
    await se.evaluate(() => { const w = window.__remnant.world; Object.assign(w.save.flags, { ch1_done: true, relic_taken: true, ch14_intro: true, ch14_done: true }); w.save.keyItems.push('eagle_wings'); window.__remnant.warp('village_square', 'left'); });
    await se.waitForFunction(() => { const w = window.__remnant.world; return w.room.id === 'village_square' && !w.transitioning && w.player.onGround; }, null, { timeout: 60000 });
    if (name === 'upright') {
      await se.evaluate(() => { const w = window.__remnant.world; for (const e of w.classic.ents) if (e.isFoe) e.remove = true; window.foe = w.classic.spawnEnemy('husk', w.player.x + 120, w.player.feet); window.foe.update = () => {}; });
      await se.waitForTimeout(6000);
      assert.equal(await se.evaluate(() => !window.foe.remove && !!document.querySelector('[data-k=gift_wings]')), false, 'no card with a foe at hand');
      await se.evaluate(() => { window.foe.remove = true; });
    }
    await se.waitForSelector('[data-k=gift_wings]', { timeout: 60000 });
    await se.waitForTimeout(500); await se.screenshot({ path: `qa/wings-card-largest-${name}.png` });
    const at = await se.evaluate(() => {
      const w = window.__remnant.world, r = document.querySelector('[data-k=gift_wings]').getBoundingClientRect(), v = w.cameras.main.worldView, k = innerWidth / v.width, p = w.player, d = devicePixelRatio;
      const hit = (x0, y0, x1, y1) => x1 > r.left && x0 < r.right && y1 > r.top && y0 < r.bottom, under = [];
      if (hit((p.x - 8 - v.x) * k, (p.feet - 44 - v.y) * k, (p.x + 8 - v.x) * k, (p.feet - v.y) * k)) under.push('hero');
      for (const b of w.hud.btns) if (['attack', 'jump', 'dodge'].includes(b.a)) { const q = w.hud.scale.width / innerWidth; if (hit((b.x - b.r) / q, (b.y - b.r) / q, (b.x + b.r) / q, (b.y + b.r) / q)) under.push(b.a); }
      const c = document.querySelector('[data-k=gift_close]').getBoundingClientRect(), on = (x, y) => document.elementFromPoint(x, y)?.closest('[data-k]')?.dataset.k ?? 'game';
      return { under, card: [r.left, r.top, r.width, r.height].map(Math.round), body: on(r.left + r.width / 2, r.bottom - 6), close: [on(c.left + c.width / 2, c.top + c.height / 2), Math.min(c.width, c.height) >= 44], in: r.left >= 0 && r.right <= innerWidth, text: document.querySelector('[data-k=gift_wings]').textContent };
    });
    assert.deepEqual([at.under, at.body, at.close, at.in, at.text.includes('Jump a third time')], [[], 'game', ['gift_close', true], true, true], `${name}: ${JSON.stringify(at)}`);
    console.log(`Largest text, an iPhone SE ${name}: the card is ${at.card[2]} by ${at.card[3]} px, clear of the hero and the buttons`);
    if (name === 'sideways') { await se.context().close(); continue; }
    const page = await se.evaluate(async () => { const G = window.__remnant.G; G.save.lore.unshift('from_elsewhere'); G.ui.openMenu('lore'); await new Promise((r) => setTimeout(r, 300)); const t = document.querySelector('.menu')?.textContent ?? ''; G.save.lore.shift(); return [t.includes('The Bearing Wings'), t.includes('from_elsewhere')]; });
    assert.deepEqual(page, [true, false], 'the Inscriptions pass over one this edition does not know');
    assert.ok(await se.evaluate(() => !!document.querySelector('[data-k=gift_wings]')), 'the card waits under the menu');
    await se.evaluate(() => { window.__remnant.G.ui.closeMenu?.(); window.__remnant.world.quitToTitle(); });
    await se.waitForSelector('.hm-card', { state: 'attached', timeout: 60000 });
    assert.equal(await se.evaluate(() => !!document.querySelector('[data-k=gift_wings]')), false, 'and goes when he leaves for the title');
    await se.context().close();
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('Bearing Wings: all checks passed');
} finally {
  await browser.close();
  close();
}
