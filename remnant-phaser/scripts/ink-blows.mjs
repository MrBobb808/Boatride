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
    const r = window.__remnant, w = r.world, g = w.game; g.loop.stop(); g.loop.delta = 1000 / 60;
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
  // ---- what must not be drawn as something it is not
  const odd = await E(() => {
    const w = window.__remnant.world, p = w.player, ink = w.visuals.ink, out = {};
    // Thunderhead held: no smear while it gathers, one as it goes.
    window.stage('barak', 40); w.controls.setTouch('heavy', true); let held = 0, after = 0; const hp = window.foe.hp;
    for (let i = 0; i < 28; i++) { window.play(1); if (p.smear.visible && window.foe.hp === hp) held++; } out.charging = p.barakCharge > 0;
    w.controls.setTouch('heavy', false); for (let i = 0; i < 40; i++) { window.play(1); if (p.smear.visible) after++; } out.charge = { held, after };
    // A cut to the left is the mirror of the same cut to the right; an upward one is the backhand.
    const cuts = w.classic.art.cuts, one = (a0, a1, face) => { w.classic.art.clear(); w.classic.art.slash(300, 300, 30, a0, a1, face, '#ffffff', 0.3, 0); const m = cuts.marks.find((m) => m.t >= 0); return { row: m.row, dx: Math.round((m.x - 300) * 10), dy: Math.round((m.y - 300) * 10), angle: Math.round(m.img.angle * 10), flip: m.img.flipX }; };
    out.right = one(-2, 0.6, 1); out.left = one(-2, 0.6, -1); out.up = one(1.2, -1.9, 1).row; w.classic.art.clear();
    return out;
  });
  assert.ok(odd.charging && odd.charge.held === 0 && odd.charge.after > 0, `the smear waits for the blow while the Thunderhead gathers (${JSON.stringify(odd)})`);
  assert.ok(odd.left.dx === -odd.right.dx && odd.left.dy === odd.right.dy && odd.left.angle === -odd.right.angle && odd.left.flip !== odd.right.flip && odd.right.row === 'cut' && odd.up === 'back', `a cut to the left mirrors one to the right (${JSON.stringify(odd)})`);
  // The blow that ends a round opens a card in the same frame: the dark frame clears under it.
  await E(() => { const w = window.__remnant.world; window.stage('elior', 26); w.visuals.impactFrame(300, 300, false); void window.__remnant.G.ui.choice('A card', '', [{ label: 'On', value: 1 }]); window.step(1); });
  await page.waitForTimeout(400);
  const under = await E(() => { window.step(2); const v = window.__remnant.world.visuals; return { card: !!document.querySelector('.layer'), dark: v.impactBack.visible }; });
  assert.deepEqual(under, { card: true, dark: false }, 'the dark frame does not stay under a card');
  await page.context().close();

  // ---- a boss between its phases is not a boss felled
  const fight = await open({ viewport: { width: 852, height: 393 } }, {});
  await fight.evaluate(() => window.__remnant.warp('princes_tents', 'left')); for (let i = 0; i < 60 && !(await fight.evaluate(() => { window.play(10); const w = window.__remnant.world; return w.room.id === 'princes_tents' && !w.transitioning; })); i++) await fight.waitForTimeout(100);
  await fight.evaluate(() => { const w = window.__remnant.world, t = w.triggers.find((t) => t.id.endsWith('_start')); w.player.placeAt(t.r.centerX, t.r.bottom, 1); w.player.grantInvuln(300); });
  const ready = () => fight.evaluate(() => { window.play(20); const w = window.__remnant.world, b = w.cboss; w.player.hp = w.player.maxHp; return !!b && b.fighting && w.player.state === 'free'; });
  for (let i = 0; i < 200 && !(await ready()); i++) await fight.waitForTimeout(50);
  const phase = await fight.evaluate(() => {
    const w = window.__remnant.world, b = w.cboss, ink = w.visuals.ink, n = ink.drawn.fell; let dark = 0; w.visuals.impactFrame = () => { dark++; };
    for (let i = 0; i < 80; i++) {
      const f = w.foes().find((f) => f.alive && w.classic.entityFor(f) === b); if (!f) { window.play(5); continue; }
      f.hit(b.maxHp * 0.02, 1, 0); w.heroHit(f, 1, true, true);
      if (!f.alive && b.hp > 0) return { crossed: true, left: +(b.hp / b.maxHp).toFixed(2), fell: ink.drawn.fell - n, dark };
      window.play(3);
    }
    return { crossed: false, hp: b.hp / b.maxHp };
  });
  assert.ok(phase.crossed && phase.left > 0.1 && phase.fell === 0 && phase.dark === 0, `a boss going into its next phase is not drawn as felled (${JSON.stringify(phase)})`);
  await fight.context().close();
  console.log(`Told apart: a held charge, a mirrored cut, a boss between phases (at ${Math.round(phase.left * 100)}%), the dark frame under a card`);

  // ---- upright, the finisher's foe is in the middle of the view: the eyes stand clear of him, at its foot
  for (const [width, height] of [[393, 852], [375, 667], [820, 1180]]) {
    const up = await open({ viewport: { width, height }, hasTouch: true, isMobile: true }, {});
    const seen = await up.evaluate(() => {
      const w = window.__remnant.world, hud = w.hud, c = hud.cutIn; w.loadRoom('village_square', 'left'); window.play(80);
      w.controls.setTouch('jump', true); window.play(1); w.controls.setTouch('jump', false); window.play(50);
      window.stage('elior', 26); window.step(40); c.next = 0; window.foe.executable = () => true; const began = w.classic.hero.tryExecution(); let over = 0, frames = 0, inView = 0, box = null, hid = null;
      // (Drawn: the camera goes to the foe on drawn frames alone.)
      for (let i = 0; i < 45; i++) {
        window.step(1); if (!c.img.visible) continue;
        const cam = w.cameras.main, v = cam.worldView, b = c.img.getBounds(), k = cam.zoom, f = window.foe.hurtbox();
        const l = (f.x - v.x) * k, t = (f.y - v.y) * k, rr = l + f.w * k, bb = t + f.h * k; frames++;
        if (b.x < rr && b.right > l && b.y < bb && b.bottom > t) { over++; hid ??= [b.x, b.y, b.right, b.bottom, l, t, rr, bb].map(Math.round); }
        if (rr > 0 && l < cam.width && t > 0 && bb < cam.height) inView++;
        box = { eyes: [b.x, b.y, b.right, b.bottom].map(Math.round), foe: [l, t, rr, bb].map(Math.round) };
      }
      return { began, device: w.controls.device, deck: hud.scale.height - hud.worldH, over, frames, inView, box, hid };
    });
    assert.ok(seen.began && seen.deck > 100 && seen.frames > 30 && seen.inView === seen.frames && seen.over === 0, `${width}x${height}: the finisher's foe is never under the eyes (${JSON.stringify(seen)})`);
    if (shots) { await up.evaluate(() => { const w = window.__remnant.world; window.stage('elior', 26); w.hud.cutIn.next = 0; window.foe.executable = () => true; w.classic.hero.tryExecution(); window.step(16); }); await up.screenshot({ path: `${shots}/ink-up-${width}.png` }); }
    await up.context().close();
  }
  console.log('Upright: the eyes lie at the foot of the view, clear of the finisher, on three screens');

  // ---- Reduce flashes
  const calm = await open({ viewport: { width: 852, height: 393 } }, { reduceFlashes: true });
  const dim = await calm.evaluate(() => {
    const w = window.__remnant.world; let dark = 0; const frame = w.visuals.impactFrame; w.visuals.impactFrame = function (...a) { dark++; return frame.apply(this, a); };
    window.stage('elior', 26); w.visuals.impact(300, 300, true, true, 0xffffff, true); return { dark, alpha: Math.max(...w.visuals.ink.marks.filter((m) => m.t >= 0).map((m) => m.img.alpha)) };
  });
  const her = await calm.evaluate(() => {
    const w = window.__remnant.world, p = w.player; window.stage('tirzah', 22); w.controls.setTouch('attack', true); window.play(1); w.controls.setTouch('attack', false);
    let alpha = 0, smear = 0; for (let i = 0; i < 40; i++) { window.play(1); if (p.bow.cut.visible) alpha = Math.max(alpha, p.bow.cut.alpha); if (p.smear.visible) smear++; }
    // At a keyboard the eyes come from behind the hero, and look in from whichever side that is.
    w.controls.device = 'keyboard'; const c = w.hud.cutIn, look = {};
    for (const face of [1, -1]) { c.next = 0; c.show('elior', face); window.play(12); look[face] = { x: c.img.x / w.hud.scale.width, flip: c.img.flipX }; c.clear(); }
    return { alpha, smear, look };
  });
  assert.ok(her.alpha > 0 && her.alpha < 0.6 && her.smear === 0, `Reduce flashes: the dagger's cuts are fainter, and no smear (${JSON.stringify(her)})`);
  assert.ok(her.look[1].x < 0.5 && !her.look[1].flip && her.look[-1].x > 0.5 && her.look[-1].flip, `the eyes look into the screen from either side (${JSON.stringify(her)})`);
  assert.ok(dim.dark === 0 && dim.alpha < 0.6, `Reduce flashes: fainter marks, and the room stays lit (${JSON.stringify(dim)})`);
  console.log(`Cut-in: ${JSON.stringify(cut['1'].box)} of ${cut['1'].W}, once in six seconds, off with the films; Reduce flashes dims the marks`);
  assert.deepEqual(errors, []);
  console.log('phaser ink-blows: all checks passed');
} finally { await browser.close(); await close(); }
