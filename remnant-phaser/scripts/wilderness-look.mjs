// The Wilderness's own look (POLISH_PLAN §22 phase 5; src/game/wilderness/art.ts, props.ts, icons.ts). Everything a run
// sets in its rooms is painted in code into textures of whole, hard-edged pixels at one to a world unit: a fork's doors
// and signs by kind and by the land's stone, the altar and its flame, the chests, the well and its keeper, the timed
// door and its lamps, the lines and the guardian's bar. Each is proved drawn: the same frame rendered with and without
// it differs where it stands. None is made before a run, none twice, and nothing is painted while a room is played. A
// guardian has its shadow and raises dust as it walks; a Strand or a Pattern wears one icon on the ground and on every
// card that names it, each told apart by its shape. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ quality: 'low', coach: false })));
  const E = (fn, arg) => page.evaluate(fn, arg);
  await page.goto(base + '?debug&nostory&autostart&fixedstep&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  await E(() => {
    const r = window.__remnant, w = r.world, game = w.game, W = r.wilds;
    game.loop.stop();
    let now = game.loop.time, frame = 0;
    // Every frame is played, one in twenty drawn.
    for (const [o, k] of [[w.art, 'render'], [w.classic, 'render'], [game.scene, 'render']]) { const draw = o[k].bind(o); o['real' + k] = draw; o[k] = (...a) => { if (frame % 20 === 0) draw(...a); }; }
    window.step = (n) => { for (let i = 0; i < n; i++, frame++) game.step(now += 1000 / 60, 1000 / 60); };
    w.save.level = 25; w.save.flags.wild_fork = true; w.refreshStats(); w.player.hp = w.player.maxHp;
    window.foes = () => w.classic.ents.filter((e) => e.isFoe && e.kind && !e.remove && !e.dying);
    window.fell = () => { for (const e of window.foes()) for (let k = 0; k < 2 && !e.dying; k++) { e.invuln = 0; e.takeHit({ dmg: 1e9, poise: 0, kx: 0, ky: 0, dir: 0, kind: 'ability', noKnock: true }); } };
    window.shut = () => { for (let k = 0; k < 6; k++) { const b = document.querySelector('[data-k=wild_go_on],[data-k=wild_gift_none],[data-k=wild_grade] button:not(:disabled)'); if (!b) return; b.click(); window.step(3); } };
    window.wildKeys = () => w.textures.getTextureKeys().filter((k) => k.startsWith('wild-'));
    window.things = (key) => w.children.list.filter((o) => o.texture?.key && (key instanceof RegExp ? key.test(o.texture.key) : o.texture.key === key));
    window.enter = (id) => { w.goTo(id, 'left'); window.step(70); window.shut(); w.player.hp = w.player.maxHp; };
    // The camera goes with him at once: it eases only on the frames drawn, and few are.
    window.stand = (x, y, face = 1) => { w.player.placeAt(x, y, face); window.step(20); w.cameras.main.centerOn(w.player.x, w.player.feet - 24); window.step(60); };
    window.begin = (test) => { const ok = new Function('p', `return ${test}`); for (let s = 1; s < 4000; s++) if (ok(W.plan(s, 'q_'))) { if (W.state()) { w.goTo('sanctuary', 'start'); window.step(60); } W.start(s); window.step(60); return W.state(); } throw new Error('no seed: ' + test); };
    /** The pixels of the frame as it stands, drawn again with nothing moved on. */
    const picture = () => new Promise((done) => { const R = game.renderer; R.snapshot((img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); done(g.getImageData(0, 0, c.width, c.height)); }); R.preRender(); game.scene.realrender(R); R.postRender(); });
    const differ = (a, b) => { let n = 0; for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 24) n++; return n; };
    /** How many pixels of the screen one thing answers for, and what of it is soft (neither clear nor whole). */
    window.drawn = async (o) => {
      // A camera goes on after its hero each time it is drawn: held still for these.
      const cam = w.cameras.main, after = cam._follow; cam._follow = null;
      await picture(); const shown = await picture(), still = differ(shown, await picture()); o.setVisible(false); const gone = await picture(); o.setVisible(true); cam._follow = after;
      const f = o.frame, c = document.createElement('canvas'); c.width = f.cutWidth; c.height = f.cutHeight; const g = c.getContext('2d'); g.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
      const d = g.getImageData(0, 0, c.width, c.height).data; let soft = 0, full = 0; for (let i = 3; i < d.length; i += 4) { if (d[i] === 255) full++; else if (d[i]) soft++; }
      return { key: o.texture.key, px: differ(shown, gone), still, soft, full, scale: o.scaleX };
    };
    /** The same for what the classic layer draws: its canvas with and without one of its entities. */
    window.inked = (e) => {
      const shot = () => { w.classic.realrender(0); return w.classic.canvas.getContext('2d').getImageData(0, 0, w.classic.canvas.width, w.classic.canvas.height); };
      const a = shot(), own = Object.hasOwn(e, 'draw') ? e.draw : null; e.draw = () => {}; const b = shot(); if (own) e.draw = own; else delete e.draw;
      return differ(a, b);
    };
  });
  const seen = {};
  /** Everything of a kind in the room is drawn, whole-pixelled and at one to a world unit. */
  const drawn = async (key, least) => {
    const out = await E(async (k) => { const list = window.things(new RegExp(k)); const r = []; for (const o of list) r.push(await window.drawn(o)); return r; }, key);
    assert.ok(out.length, `${key}: nothing of it stands in the room`);
    for (const o of out) { assert.ok(o.px >= least && o.px > o.still * 4 && o.soft === 0 && o.full > 8 && o.scale === 1, `${o.key} is drawn in whole pixels, one to a world unit (${JSON.stringify(o)})`); seen[o.key] = o.px; }
    return out.map((o) => o.key);
  };

  assert.equal((await E(() => window.wildKeys())).length, 0, 'nothing of it is made before a run');

  // ---- the forks: both doors by kind, cut from the land's own stone, each under its sign
  const stones = { sand: 0, grey: 0, dusk: 0 }, kinds = new Set();
  for (const [land, stone, slot] of [['kadesh', 'sand', 0], ['sinai', 'dusk', 4], ['redsea', 'grey', 8]]) {
    for (const kind of slot === 4 ? ['passage'] : slot === 0 ? ['den'] : ['altar']) {
      const roads = await E(({ land, slot, kind }) => { const s = window.begin(`p.lands[${slot}].id === '${land}' && p.forks[${slot + 1}].some((d) => d.stop === '${kind}')`), w = window.__remnant.world; window.enter(s.ids[slot]); for (const e of window.foes()) e.remove = true; window.stand((w.room.w - 17) * 16, 18 * 16); return s.forks[slot + 1].map((d) => d.stop); }, { land, slot, kind });
      const doors = await drawn('^wild-door-', 900), signs = await drawn('^wild-sign-', 300);
      assert.deepEqual([...doors].sort(), roads.map((k) => `wild-door-${k}-${stone}`).sort(), `${land}'s two doors are of their kinds and its ${stone} stone`);
      assert.deepEqual([...signs].sort(), roads.map((k) => `wild-sign-${k}`).sort(), 'and each has its sign');
      stones[stone]++; roads.forEach((k) => kinds.add(k));
      await page.screenshot({ path: `qa/wilderness-look-${land}.png` });
    }
  }
  assert.ok(kinds.size === 3 && Object.values(stones).every(Boolean), 'all three kinds of door, in all three stones');
  // Kinds are told by shape: with their colour taken away, the three signs still differ over a good part of their face.
  const shapes = await E(() => {
    const w = window.__remnant.world, grey = (k) => { const s = w.textures.get(k).getSourceImage(), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, out = []; for (let i = 0; i < d.length; i += 4) out.push(d[i + 3] ? d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 > 90 : false); return out; };
    const ks = ['den', 'altar', 'passage'].map((k) => grey(`wild-sign-${k}`)), far = (a, b) => a.filter((v, i) => v !== b[i]).length / a.length;
    return [far(ks[0], ks[1]), far(ks[0], ks[2]), far(ks[1], ks[2])];
  });
  assert.ok(shapes.every((f) => f > 0.12), `the three signs differ in shape, not only in colour (${shapes.map((f) => f.toFixed(2))})`);
  console.log(`Doors: ${[...kinds].join(', ')} in sand, grey and dusk stone, each drawn with its sign; signs differ over ${Math.round(Math.min(...shapes) * 100)}% of their face or more without colour`);

  // ---- the well and its keeper: a few frames of idling, and he turns to whoever comes
  await E(() => { const s = window.begin('p.side.slot === 7'); window.enter(s.ids[3]); window.stand(16 * 16, 18 * 16); });
  await drawn('^wild-well-', 1500); await drawn('^wild-keeper-l', 700);
  const keeper = await E(() => {
    const k = window.things(/^wild-keeper/)[0], out = { frames: new Set(), left: k.texture.key }, src = k.texture.getSourceImage(), g = src.getContext('2d'), looks = new Set();
    for (let i = 0; i < 100; i++) { window.step(1); out.frames.add(k.frame.name); }
    for (let i = 0; i < 8; i++) { const d = g.getImageData(i * 60, 0, 60, src.height).data; let h = 0; for (let j = 0; j < d.length; j++) h = (h * 31 + d[j]) | 0; looks.add(h); }
    window.stand(k.x + 60, 18 * 16, -1); out.right = k.texture.key;
    return { ...out, frames: out.frames.size, looks: looks.size };
  });
  assert.ok(keeper.left === 'wild-keeper-l' && keeper.right === 'wild-keeper-r' && keeper.frames === 8 && keeper.looks >= 6, `the keeper idles over his frames and turns to the hero (${JSON.stringify(keeper)})`);
  await page.screenshot({ path: 'qa/wilderness-look-well.png' });
  console.log(`Well: the keeper idles over ${keeper.frames} frames, ${keeper.looks} of them different, and turns to face the hero`);

  // ---- the door that shuts: its four lamps go out one by one with the run's clock
  const side = await E(() => { const s = window.begin('p.side.slot === 3'); window.enter(s.ids[3]); window.stand((s.side.x - 6) * 16, 18 * 16); return s.side; });
  await drawn('^wild-side-(sand|grey|dusk)', 500); await drawn('^wild-lamp', 12); await drawn('^wild-glass', 300); await drawn('^wild-side-light', 100);
  const lamps = [];
  for (const share of [0.02, 0.3, 0.6, 0.9, 1.01]) lamps.push(await E(({ share, shut }) => { const w = window.__remnant.world; w.save.playtime += share * shut - window.__remnant.wilds.state().secs; window.step(20); return { lit: window.things('wild-lamp').length, out: window.things('wild-lamp-out').length, glass: window.things(/^wild-glass/)[0].texture.key, light: window.things(/^wild-side-light/)[0].visible }; }, { share, shut: side.shut }));
  assert.deepEqual(lamps.map((l) => l.lit), [4, 3, 2, 1, 0], `a lamp goes out with each quarter of the time (${JSON.stringify(lamps)})`);
  assert.ok(lamps.every((l) => l.lit + l.out === 4 && l.glass === `wild-glass-${l.lit}` && l.light === l.lit > 0), `and the hourglass and the light on the floor with them (${JSON.stringify(lamps)})`);
  await drawn('^wild-lamp-out', 8);
  console.log('Side door: four lamps, then three, two, one, none as its time runs out');

  // ---- the altar burns until its bargain is made; the chests open
  const altar = await E(() => { const s = window.begin(`p.forks[1].some((d) => d.stop === 'altar')`); window.enter(s.forks[1].find((d) => d.stop === 'altar').id); const w = window.__remnant.world, q = w.interactables[0]; for (const e of window.foes()) e.remove = true; window.stand(q.x - 46, q.y); return q.x; });
  await drawn('^wild-altar$', 700); await drawn('^wild-altar-flame', 150);
  await E((id) => { window.enter(id); window.fell(); window.step(90); window.shut(); const w = window.__remnant.world, q = w.interactables[0]; window.stand(q.x - 46, q.y); q.use(); window.step(3); document.querySelector('[data-k=wild_curse_take]').click(); window.step(60); }, await E(() => window.__remnant.world.room.id));
  await drawn('^wild-altar-spent', 700);
  assert.ok(await E(() => window.things('wild-altar').length === 0 && window.things('wild-altar-flame').every((f) => !f.visible)), 'the bargain made, its fire is out');
  await E(() => { const s = window.begin(`p.forks[1].some((d) => d.stop === 'den')`); window.enter(s.forks[1].find((d) => d.stop === 'den').id); window.fell(); window.step(90); window.shut(); const w = window.__remnant.world, q = w.interactables[0]; window.stand(q.x - 46, q.y); });
  await drawn('^wild-chest$', 500);
  await E(() => { window.__remnant.world.interactables[0].use(); window.step(20); });
  await drawn('^wild-chest-open', 500);
  const h = await E(() => { const s = window.begin('p.hoard.slot === 4'); window.enter(s.ids[4]); for (const e of window.foes()) e.remove = true; window.stand(s.hoard.x * 16 - 40, 18 * 16); return s.hoard; });
  await drawn('^wild-hoard$', 600);
  await E(() => { window.__remnant.world.interactables[0].use(); window.step(3); document.querySelector('[data-k=wild_hoard_open]').click(); window.step(420); });
  await drawn('^wild-hoard-open', 600);
  // A Passage's two lines, and the guardian's bar.
  await E(() => { const s = window.begin(`p.forks[1].some((d) => d.stop === 'passage')`); window.enter(s.forks[1].find((d) => d.stop === 'passage').id); const l = window.things('wild-line')[0]; window.stand(l.x - 30, l.y); });
  assert.ok(await E(() => window.things('wild-line').length === 1 && window.things('wild-line-end').length === 1), 'a line to begin at and one to end at');
  await drawn('^wild-line$', 300);
  await E(() => { const e = window.things('wild-line-end')[0]; window.stand(e.x - 30, e.y); });
  await drawn('^wild-line-end', 300);
  console.log(`Altar, Den chest, accursed chest (at column ${h.x}), both lines: drawn before and after they are used`);

  // ---- a guardian's weight: a shadow under it, dust from its steps, the bar behind it, and nothing painted as it walks
  const heavy = await E(() => {
    const w = window.__remnant.world, s = window.begin(`p.lands[4].id === 'paran'`); window.enter(s.ids[6]);
    const g = window.foes()[0], weight = w.classic.ents.find((e) => 'steps' in e && 'shadow' in e), out = { found: !!weight, still: weight.steps, dust: 0 };
    w.player.grantInvuln(1e6); w.player.placeAt(g.x - 150, 18 * 16, 1); window.step(10);
    out.shadow = window.inked(weight);
    const make = document.createElement.bind(document); const made = []; document.createElement = (t, ...a) => { const c = make(t, ...a); if (t === 'canvas') made.push(c); return c; };
    const keys = window.wildKeys().length;
    for (let k = 0; k < 40 && weight.steps < 6; k++) { w.player.placeAt(g.x + (k % 2 ? 190 : -190), 18 * 16, k % 2 ? -1 : 1); for (let n = 0, was = weight.steps; n < 6; n++) { window.step(5); if (weight.steps > was) { was = weight.steps; out.dust = Math.max(out.dust, window.inked(weight)); } } }
    document.createElement = make;
    // The shared painter's glow sprites (square, 128 or 256, one a colour, kept) may be met for the first time here.
    out.steps = weight.steps; out.made = made.map((c) => `${c.width}x${c.height}`).filter((m) => !/^(128x128|256x256)$/.test(m)); out.keys = window.wildKeys().length - keys;
    out.width = weight.shadow.width; out.body = g.body.w;
    window.stand(48 * 16, 18 * 16);
    return out;
  });
  assert.ok(heavy.found && heavy.shadow > 200 && heavy.width > heavy.body && heavy.steps >= heavy.still + 6 && heavy.dust > heavy.shadow, `the guardian throws a shadow wider than itself and dust with its steps (${JSON.stringify(heavy)})`);
  assert.ok(heavy.made.length === 0 && heavy.keys === 0, `and nothing is painted while it walks (${JSON.stringify(heavy)})`);
  await drawn('^wild-bar', 1200);
  console.log(`Guardian: a shadow ${heavy.width} wide under a body of ${Math.round(heavy.body)}, dust from ${heavy.steps} steps, nothing painted in the fight`);

  // ---- a Strand and a Pattern on the ground wear their icons
  const loot = await E(() => {
    const w = window.__remnant.world, p = w.player, out = {}; w.goTo(window.__remnant.wilds.state().ids[4], 'left'); window.step(70); for (const e of window.foes()) e.remove = true;
    for (const l of [{ strand: 'zeal' }, { strand: 'wisdom' }, { strand: 'endurance' }, { pattern: 'gift:quail' }, { pattern: 'psalm:hunt' }]) { w.classic.spawnLoot(p.x + 100, p.feet - 6, [l]); window.step(20); const d = w.classic.ents.filter((e) => e.loot && !e.remove).at(-1); out[Object.values(l)[0]] = window.inked(d); d.remove = true; window.step(2); }
    return out;
  });
  assert.ok(Object.values(loot).every((n) => n > 150), `each lies there as its own icon (${JSON.stringify(loot)})`);

  // ---- the cards: every Strand, gift and Pattern named has its icon, and the largest text still fits
  const cards = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds, out = {}, icons = (k) => [...document.querySelectorAll(`[data-k=${k}] [data-icon]`)].map((c) => c.dataset.icon);
    const fits = (k) => { document.documentElement.classList.add('text-xxl'); const r = document.querySelector(`[data-k=${k}]`), ok = r.scrollWidth <= r.clientWidth + 1 && [...r.querySelectorAll('button')].every((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height >= 44); document.documentElement.classList.remove('text-xxl'); return ok; };
    w.save.wild = { learned: ['gift:rock', 'gift:quail', 'gift:serpent', 'gift:rod', 'gift:cloud'], vial: 0, strand: 0, reroll: 0 };
    const s = window.begin(`p.stops[0] === 'fight'`);
    for (let k = 0; k < 90 && !document.querySelector('[data-k=wild_gift]'); k++) window.step(1);
    out.gift = icons('wild_gift'); out.giftFits = fits('wild_gift');
    document.querySelector('[data-k^=wild_gift_]').click();
    w.goTo(s.ids[2], 'left'); window.step(70); w.player.styleMeter.peak = 6; for (const e of window.foes()) for (let k = 0; k < 3 && !e.dying; k++) { e.invuln = 0; w.player.styleMeter.peak = 6; e.takeHit({ dmg: 1e9, poise: 0, kx: 0, ky: 0, dir: 0, kind: 'ability', noKnock: true }); }
    for (let k = 0; k < 120 && !document.querySelector('[data-k=wild_grade]'); k++) window.step(1);
    out.grade = icons('wild_grade'); out.gradeFits = fits('wild_grade'); window.shut();
    w.collect({ pattern: 'psalm:hunt' }); w.collect({ pattern: 'gift:quail' });
    w.goTo(s.ids[3], 'left'); window.step(70); for (let k = 0; k < 90 && !document.querySelector('[data-k=wild_well]'); k++) window.step(1);
    out.well = icons('wild_well'); out.wellFits = fits('wild_well');
    out.named = [...document.querySelectorAll('[data-k^=wild_learn_]')].every((b) => b.querySelector('[data-icon]')); window.shut();
    window.__remnant.G.ui.openMenu('map'); out.run = icons('run_card'); out.runFits = fits('run_card');
    // The three Strands by their outlines alone.
    const mask = (k) => { const c = document.querySelector(`[data-k=run_strands] [data-icon=${k}]`), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, m = []; for (let i = 3; i < d.length; i += 4) m.push(d[i] > 0); return m; };
    const [a, b, c] = ['zeal', 'wisdom', 'endurance'].map(mask), far = (x, y) => x.filter((v, i) => v !== y[i]).length / x.length;
    out.far = [far(a, b), far(a, c), far(b, c)]; w.persist();
    return out;
  });
  await page.screenshot({ path: 'qa/wilderness-look-run-card.png' });
  const strands = ['zeal', 'wisdom', 'endurance'];
  assert.ok(cards.gift.length === 3 && new Set(cards.gift).size === 3 && cards.giftFits, `each gift offered has its own icon (${JSON.stringify(cards.gift)})`);
  assert.deepEqual([[...cards.grade].sort(), cards.gradeFits], [[...strands].sort(), true], 'the grade card shows the three Strands');
  assert.ok(strands.every((k) => cards.well.filter((x) => x === k).length === 2) && cards.well.includes('scroll-psalm') && cards.well.includes('scroll-quail') && cards.named && cards.wellFits, `the well shows the Strands held and sold, and the Patterns carried (${JSON.stringify(cards.well)})`);
  assert.ok(strands.every((k) => cards.run.includes(k)) && cards.run.includes('scroll-psalm') && cards.run.includes('scroll-quail') && cards.gift.some((g) => cards.run.includes(g)) && cards.runFits, `the run card shows Strands, gift and Patterns (${JSON.stringify(cards.run)})`);
  assert.ok(cards.far.every((f) => f > 0.12), `the Strands differ in outline, not only in colour (${cards.far.map((f) => f.toFixed(2))})`);
  // The card of a run that waits, and the end card's lost Patterns.
  await page.goto(base + '?debug&nostory&autostart&fixedstep');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  await E(() => window.__remnant.wilds.card());
  const waits = await E(() => [...document.querySelectorAll('[data-k=wild_start] [data-icon]')].map((c) => c.dataset.icon));
  assert.ok(strands.every((k) => waits.includes(k)) && waits.includes('scroll-psalm') && waits.some((k) => cards.gift.includes(k)), `a run that waits shows what it holds (${JSON.stringify(waits)})`);
  console.log(`Icons: on the ground, and on the gift, grade, well, run and resume cards; Strand outlines differ by ${Math.round(Math.min(...cards.far) * 100)}% or more`);

  assert.deepEqual(errors, []);
  console.log(`Wilderness look: ${Object.keys(seen).length} textures, every one drawn in whole pixels where it stands`);
} finally {
  await browser.close();
  close();
}
