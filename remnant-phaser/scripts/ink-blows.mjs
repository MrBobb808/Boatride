// Ordinary blows in the ultimates' ink (POLISH_PLAN §24; src/game/inkBlows.ts). Each move is drawn by its own stroke, and
// the frame a blow's pause holds is the whole of it, not its smear; the light and the ink under it go together. A hit,
// a heavy blow and a killing one leave their marks in the hero's own colour, from a pool that never grows, and nothing
// is left hanging. Reduce flashes dims them and keeps the room from going dark. A finisher strikes the hero's eyes across
// one side of the screen, clear of the touch buttons, once in six seconds, and not with the films off. Run after
// `npm run build`. SHOTS=<folder> keeps pictures.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve(), shots = process.env.SHOTS;
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const open = async (options, saved) => {
  const page = await (await browser.newContext(options)).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((s) => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ coach: false, quality: 'medium', ...s })), saved);
  await page.goto(base + '?debug&nostory&autostart&fixedstep&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  await page.evaluate(() => {
    const r = window.__remnant, w = r.world, g = w.game; g.loop.stop();
    let now = g.loop.time; window.step = (n) => { for (let i = 0; i < n; i++) g.step(now += 1000 / 60, 1000 / 60); };
    // Played without the renderer: what is read here is the game's own state, and drawing thousands of frames in software is slow.
    window.play = (n) => { for (let i = 0; i < n; i++) g.headlessStep(now += 1000 / 60, 1000 / 60); };
    Object.assign(w.save.flags, { relic_taken: true }); w.save.level = 30; w.refreshStats(); w.player.hp = w.player.maxHp;
    w.goTo('ashen_road', 'left'); window.step(80);
    const clear = () => { for (const e of w.classic.ents) if (e.isFoe) e.remove = true; };
    /** A hero alone with one still foe before him. */
    window.stage = (hero, dx, hp = 1e8) => {
      const p = w.player; clear(); window.play(90); p.switchCd = 0; if (p.hero !== hero) p.switchHero(hero); window.play(60);
      p.placeAt(200, p.feet, 1); window.play(20);
      const f = window.foe = w.classic.spawnEnemy('husk', p.x + dx, p.feet); f.hp = f.maxHp = hp; f.think = function () { this.body.vx = 0; }; f.executable = () => false; window.play(3); p.face = 1; return f;
    };
    const find = (o, n, d = 0) => { if (!o || typeof o !== 'object' || d > 3) return null; if (o.id === n && o.clip) return o; for (const v of Object.values(o)) { const m = find(v, n, d + 1); if (m) return m; } return null; };
    window.move = (id) => { const was = w.d.family; let m = null; for (const f of [was, 'blade', 'spear', 'greatsword']) { w.d.family = f; m ??= find(w.player.moves, id); } w.d.family = was; w.player.startMove(m); };
    window.at = (img) => ({ row: Math.floor(Number(img.frame.name) / 12), frame: Number(img.frame.name) % 12 - 6, ink: Number(img.ink.frame.name) % 12 });
  });
  return page;
};
try {
  const page = await open({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true }, {}), E = (f, a) => page.evaluate(f, a);

  // ---- the strokes: by move, whole when the blow lands, ink and light as one
  const ROW = { b1: 0, b2: 1, b3: 2, heavy: 2, g3: 2, launch: 3, storm: 4, s1: 5, s3: 5, flurry: 5 };
  for (const [id, row] of Object.entries(ROW)) {
    const seen = await E((id) => {
      const w = window.__remnant.world, p = w.player; window.stage('elior', 26); window.move(id);
      const out = { frames: [], rows: [], landed: null, smear: 0, apart: 0, below: 0 }; let hp = window.foe.hp;
      for (let i = 0; i < 140; i++) {
        window.play(1); const s = p.slash; if (p.smear.visible) out.smear++;
        if (s.visible !== s.ink.visible) out.apart++;
        if (s.visible) { const a = window.at(s); if (a.frame !== a.ink || s.x !== s.ink.x || s.scaleX !== s.ink.scaleX) out.apart++; out.frames.push(a.frame); if (!out.rows.includes(a.row)) out.rows.push(a.row); }
        if (!out.landed && window.foe.hp < hp) out.landed = s.visible ? window.at(s).frame : -1;
      }
      out.left = p.slash.visible || p.smear.visible; return out;
    }, id);
    assert.deepEqual(seen.rows, [row], `${id} is drawn by its own stroke (${JSON.stringify(seen)})`);
    assert.ok(seen.landed >= 1 && seen.landed <= 2, `${id}: the stroke is whole as the blow lands, not a smear (${JSON.stringify(seen)})`);
    assert.ok(seen.apart === 0 && !seen.left && seen.smear > 0 && new Set(seen.frames).size >= 3, `${id}: ink and light together, a smear, and nothing left (${JSON.stringify(seen)})`);
  }
  console.log(`Strokes: ${Object.keys(ROW).length} moves, each its own, whole as it lands`);

  // ---- the marks: by the weight of the blow, in the hero's colour; none added, none left
  const marks = await E(() => {
    const w = window.__remnant.world, ink = w.visuals.ink, out = {};
    for (const [hero, press] of [['elior', 'attack'], ['tirzah', 'attack'], ['uri', 'attack'], ['barak', 'attack']]) {
      window.stage(hero, 24); const n = { ...ink.drawn }; w.controls.setTouch(press, true); window.play(1); w.controls.setTouch(press, false);
      let tint = null; for (let i = 0; i < 50; i++) { window.play(1); const m = ink.marks.find((m) => m.t >= 0); if (m) tint ??= m.tint; }
      out[hero] = { hero: w.player.hero, hit: ink.drawn.hit + ink.drawn.burst - n.hit - n.burst, tint };
    }
    window.stage('elior', 26); let n = { ...ink.drawn }; w.visuals.impact(300, 300, true, false); out.heavy = ink.drawn.burst - n.burst;
    // A killing heavy blow: its line, and the room dark for a moment; a second at once has the line alone.
    window.stage('elior', 26, 1); n = { ...ink.drawn }; let dark = 0; const frame = w.visuals.impactFrame; w.visuals.impactFrame = function (...a) { dark++; return frame.apply(this, a); };
    window.move('heavy'); window.play(60); out.felled = { line: ink.drawn.fell - n.fell, dark, dead: !!(window.foe.dying || window.foe.remove) };
    w.visuals.impact(300, 300, true, false, 0xffffff, true); out.again = dark; delete w.visuals.impactFrame;
    // A storm of blows: the pool holds, the scene gains nothing, and all of it goes.
    const kids = w.children.list.length; for (let i = 0; i < 200; i++) { w.visuals.impact(300 + i, 300, i % 3 === 0, i % 5 === 0); if (i % 9 === 0) window.play(1); }
    out.kids = w.children.list.length - kids; window.play(60); out.left = ink.marks.filter((m) => m.t >= 0 || m.img.visible || m.img.ink.visible).length;
    return out;
  });
  for (const h of ['elior', 'tirzah', 'uri', 'barak']) assert.ok(marks[h].hero === h && marks[h].hit >= 1, `${h}'s blow leaves its star (${JSON.stringify(marks)})`);
  assert.equal(new Set(['elior', 'tirzah', 'uri', 'barak'].map((h) => marks[h].tint)).size, 4, `each in a colour of its own (${JSON.stringify(marks)})`);
  assert.ok(marks.heavy === 1 && marks.felled.dead && marks.felled.line === 1 && marks.felled.dark >= 1 && marks.again === marks.felled.dark, `a heavy blow bursts; a killing one leaves its line, and the room darkens once (${JSON.stringify(marks)})`);
  assert.ok(marks.kids === 0 && marks.left === 0, `200 blows add nothing to the scene and leave nothing on it (${JSON.stringify(marks)})`);
  console.log(`Marks: a star for each hero in his own colour, a burst, a killing line; the pool holds through 200 blows`);

  // ---- the cut-in
  const cut = await E(() => {
    const w = window.__remnant.world, hud = w.hud, c = hud.cutIn, out = {}; window.__remnant.settings.smartButtons = false; w.controls.setTouch('jump', true); window.play(1); w.controls.setTouch('jump', false); window.play(40); out.device = w.controls.device;
    for (const face of [1, -1]) {
      window.stage('elior', 26 * face); w.player.face = face; c.next = 0; const f = window.foe; f.executable = () => true; const n = c.shown;
      const began = w.classic.hero.tryExecution(); let box = null, over = [];
      for (let i = 0; i < 60; i++) { window.play(1); if (c.img.visible) { const b = c.img.getBounds(); if (b.height > 60) box = [b.x, b.y, b.right, b.bottom].map(Math.round); for (const x of hud.btns) if (x.g.visible && x.a !== 'switch' && x.x > b.x && x.x < b.right && x.y > b.y && x.y < b.bottom && !over.includes(x.a)) over.push(x.a); } }
      out[face] = { began, shown: c.shown - n, box, over, W: hud.scale.width, gone: !c.img.visible, again: c.show('elior', 1) };
      f.hp = 1; f.remove = true; window.play(200); w.player.state = 'free';
    }
    const films = window.__remnant.settings.films; window.__remnant.settings.films = 'off'; c.next = 0; const n = c.shown; w.cutIn(); out.off = c.shown - n; window.__remnant.settings.films = films;
    return out;
  });
  for (const f of ['1', '-1']) assert.ok(cut[f].began && cut[f].shown === 1 && cut[f].box && cut[f].gone && cut[f].again === false, `a finisher has its cut-in, once (${JSON.stringify(cut)})`);
  for (const f of ['1', '-1']) assert.ok(cut[f].box[2] < cut[f].W * 0.5 && !cut[f].over.length, `on a phone it stands on the stick's side, clear of the buttons (${JSON.stringify(cut)})`);
  assert.equal(cut.off, 0, 'none with the films off');
  if (shots) { await E(() => { const w = window.__remnant.world; window.stage('barak', 26); w.hud.cutIn.next = 0; w.cutIn(); window.step(12); }); await page.screenshot({ path: `${shots}/ink-cutin.png` }); }
  await page.context().close();

  // ---- Reduce flashes
  const calm = await open({ viewport: { width: 852, height: 393 } }, { reduceFlashes: true });
  const dim = await calm.evaluate(() => {
    const w = window.__remnant.world; let dark = 0; const frame = w.visuals.impactFrame; w.visuals.impactFrame = function (...a) { dark++; return frame.apply(this, a); };
    window.stage('elior', 26); w.visuals.impact(300, 300, true, true, 0xffffff, true); return { dark, alpha: Math.max(...w.visuals.ink.marks.filter((m) => m.t >= 0).map((m) => m.img.alpha)) };
  });
  assert.ok(dim.dark === 0 && dim.alpha < 0.6, `Reduce flashes: fainter marks, and the room stays lit (${JSON.stringify(dim)})`);
  console.log(`Cut-in: ${JSON.stringify(cut['1'].box)} of ${cut['1'].W}, once in six seconds, off with the films; Reduce flashes dims the marks`);
  assert.deepEqual(errors, []);
  console.log('phaser ink-blows: all checks passed');
} finally { await browser.close(); await close(); }
