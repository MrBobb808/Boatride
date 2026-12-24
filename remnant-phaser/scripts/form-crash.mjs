// Combos in the second transformation, as a phone plays them (the owner's crash of 23 December 2026). A form's sheets are
// drawn ahead of the press, a little each frame, and taking up both forms keeps a bounded amount of memory; and nothing
// that goes wrong mid-move holds the hero for good: a super whose film cannot start still lands, a thrown weapon coming
// back does not pull him out of an execution, one cut short gives him back to sight, a sheet that cannot be drawn is
// tried once and stood in for. `?fx` turns on the lit path a real GPU takes (headless Chromium's is software).
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const { base, close } = await serve(), browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const until = (page, fn, arg, ms = 40000) => page.waitForFunction(fn, arg, { timeout: ms }), E = (page, fn, arg) => page.evaluate(fn, arg);
/** Elior on the road with one foe that will not fall, the Mantle's gauge empty. */
const stage = async (counted = false) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } }); page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message));
  // Every canvas made, and every texture on the GPU, by its size.
  if (counted) await page.addInitScript(() => {
    const make = document.createElement.bind(document), made = [], tex = new Map(); let cur = null;
    document.createElement = (t, ...a) => { const e = make(t, ...a); if (String(t).toLowerCase() === 'canvas') made.push(new WeakRef(e)); return e; };
    for (const C of [WebGLRenderingContext, WebGL2RenderingContext].map((x) => x.prototype)) {
      const bind = C.bindTexture, put = C.texImage2D, drop = C.deleteTexture;
      C.bindTexture = function (t, x) { cur = x; return bind.call(this, t, x); };
      C.texImage2D = function (...a) { const s = a.length >= 9 ? { width: a[3], height: a[4] } : a.at(-1); if (cur && s) tex.set(cur, s.width * s.height * 4); return put.apply(this, a); };
      C.deleteTexture = function (x) { tex.delete(x); return drop.call(this, x); };
    }
    window.held = () => { let mb = 0, n = 0; for (const r of made) { const c = r.deref(); if (c && c.width * c.height > 1) { mb += c.width * c.height * 4; n++; } } for (const v of tex.values()) mb += v; return { mb: Math.round(mb / 1e6), n }; };
  });
  await page.goto(base + '?debug&nostory&autostart&fresh&fx'); await until(page, () => window.__remnant?.world?.player, null, 60000);
  await E(page, () => {
    const w = window.__remnant.world, s = w.save; w.loadRoom('ashen_road', 'left'); s.flags.relic_taken = s.flags.mantle_known = s.flags.unshorn = true; s.level = 60; s.mantle = 0; w.refreshStats();
    const p = w.player, q = w.classic.ents.find((e) => e.kind === 'husk'), x = q.x - 200, y = q.y; for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
    const f = window.foe = w.classic.spawnEnemy('husk', x + 40, y); f.hp = f.maxHp = 9e6; f.dmg = 0; window.home = { x: x + 40, y }; p.hp = p.maxHp; p.placeAt(x - 20, y, 1); p.grantInvuln(999);
  });
  await inFrames(page, () => window.__remnant.world.player.state === 'free' && window.__remnant.world.player.onGround, 240, 'he stands on the road');
  return page;
};
/** What ends by itself does so in the game's own frames (an execution or a super without its film in under 70), however few a second a busy machine draws. */
const inFrames = async (page, fn, n, what) => {
  const from = await E(page, () => window.__remnant.game.loop.frame);
  await page.waitForFunction(`(${fn})() || window.__remnant.game.loop.frame > ${from + n}`, null, { timeout: 120000 });
  const at = await E(page, () => { const R = window.__remnant, p = R.world.player; return JSON.stringify({ frame: R.game.loop.frame, state: p.state, ult: p.powers.ult.phase, done: p.powers.ult.done, ground: p.onGround }); });
  assert.ok(await page.evaluate(`(${fn})()`), `${what} within ${n} frames (from ${from}: ${at})`);
};
const free = (page) => inFrames(page, () => { const R = window.__remnant, p = R.world.player; return p.state === 'free' && !R.G.inCutscene && p.sprite.visible; }, 240, 'he is free and seen again');
const exists = (page, k) => E(page, (k) => window.__remnant.game.textures.exists(k), k);

const memory = async () => {
  const page = await stage(true), M = 'action-elior-blade-mantle', before = await E(page, () => window.held());
  assert.ok(!await exists(page, M), 'the Mantle is not drawn while its gauge is low');
  // The game's own frames begin it; then slice after slice without waiting for this machine to draw between them.
  await E(page, () => { const w = window.__remnant.world, P = w.player.powers, slice = P.warmForms.bind(P); window.own = 0; P.warmForms = () => { window.own++; slice(); }; window.slice = slice; w.save.mantle = 70; });
  await inFrames(page, () => window.own > 3, 60, 'the game draws them itself');
  const slices = await E(page, async () => { const P = window.__remnant.world.player.powers; let n = 0; while (!P.warmed && n < 9000) { for (let i = 0; i < 20 && !P.warmed; i++, n++) window.slice(); await new Promise((r) => setTimeout(r)); } return n; });
  assert.ok(slices > 40 && slices < 9000, `they are drawn in many small slices (${slices})`);
  for (const k of [M, 'action-elior-fists-unarmed', M + '-unarmed']) assert.ok(await exists(page, k + '~L'), `${k} is drawn and lit`);
  assert.equal(await E(page, () => window.__remnant.world.player.formKey), null, 'both forms, and his empty hand for the throw, are drawn and lit before he takes one up');
  const after = await E(page, () => window.held()), more = after.mb - before.mb;
  assert.ok(more < 130 && after.n - before.n < 100, `three more lit sheets keep little (${more} MB and ${after.n - before.n} canvases more)`);
  assert.deepEqual(page.errors, []);
  console.log(`Both forms and the empty hand, drawn ahead and lit: ${more} MB more, ${after.n - before.n} canvases more`); await page.close();
};
const film = async () => {
  const page = await stage(); await E(page, () => { const w = window.__remnant.world; w.player.mantleT = 60; w.classic.shapeOf = () => { throw Error('out of canvas memory'); }; window.hp0 = window.foe.hp; w.save.rally = 100; });
  await page.keyboard.press('KeyT'); await inFrames(page, () => window.__remnant.world.player.powers.ult.done > 0, 160, 'the super ends without its film'); await free(page);
  assert.ok(await E(page, () => window.foe.hp < window.hp0), 'the blow lands without its film'); assert.deepEqual(page.errors, ['out of canvas memory'], 'and it is told once');
  // Uri's own sheet, drawn while there is room and not yet lit; and a count of the world's steps that reach their end.
  await E(page, () => { const w = window.__remnant.world, p = w.player, sync = w.hud.sync.bind(w.hud); window.whole = 0; w.hud.sync = (x) => { sync(x); window.whole++; }; w.visuals.lights.on = false; w.save.mantle = 0; p.mantleT = 0; w.save.flags.uri_joined = true; p.switchCd = 0; p.switchHero('uri'); });
  await inFrames(page, () => window.__remnant.game.textures.exists('action-uri'), 240, "Uri's sheet is drawn"); await E(page, () => { const p = window.__remnant.world.player; p.switchCd = 0; p.switchHero('elior'); }); await free(page);
  // A sheet that cannot be drawn: once, not every frame.
  page.errors.length = 0; const lost = await E(page, () => window.__remnant.guard.caught);
  await E(page, () => { const w = window.__remnant.world; w.visuals.lights.on = true; window.tries = 0; const make = document.createElement.bind(document); document.createElement = (t, ...a) => { if (t === 'canvas') { window.tries++; throw Error('no more canvases'); } return make(t, ...a); }; w.d.family = 'spear'; });
  const steps = async (n) => { const from = await E(page, () => window.whole); await page.waitForFunction((n) => window.whole > n || window.__remnant.guard.caught > 40, from + n, { timeout: 90000 }); return E(page, () => ({ tries: window.tries, hero: window.__remnant.world.player.hero, tex: window.__remnant.world.player.sprite.texture.key, state: window.__remnant.world.player.state })); };
  await steps(8); const s = await steps(8);
  assert.ok(s.tries < 5 && s.tex.startsWith('action-elior-blade') && s.state === 'free', `he fights on in a sheet he has (${JSON.stringify(s)})`);
  // Uri: his sheet cannot be lit, then his form cannot be drawn. Each is tried once, and he keeps the sheet that is his own.
  await E(page, () => { const p = window.__remnant.world.player; p.switchCd = 0; p.switchHero('uri'); }); const unlit = await steps(8);
  await E(page, () => { window.__remnant.world.player.mantleT = 60; }); await steps(8); const u = await steps(1), v = await steps(16);
  assert.ok(unlit.tries > s.tries && unlit.tex === 'action-uri' && !(await exists(page, 'action-uri~L')), `Uri goes without his own light (${JSON.stringify(unlit)})`);
  assert.ok(u.hero === 'uri' && u.tex === 'action-uri' && u.tries > unlit.tries && v.tries - u.tries < 6, `his form is stood in for by his own sheet, and nothing is tried again every frame (${JSON.stringify([unlit, u, v])})`);
  assert.equal(await E(page, () => window.__remnant.guard.caught), lost, 'no step of the world was lost to it');
  assert.ok(page.errors.length >= 3 && page.errors.every((e) => e === 'no more canvases'), `each is told (${page.errors})`);
  console.log(`A film or a sheet that cannot be made: the blow lands, he fights on; Uri's form as ${u.tex}`); await page.close();
};
const execution = async () => {
  const page = await stage();
  // The combo: the weapon thrown, then an execution while it is still out. Every kill plays through, and he is there after it.
  let caught = 0;
  for (let i = 0; i < 4; i++) {
    await E(page, () => { const w = window.__remnant.world, p = w.player, f = window.foe; p.mantleT = 60; p.powers.throwCd = 0; f.hp = f.maxHp; f.staggered = 9; f.body.vx = 0; p.placeAt(f.x - 30, f.y, 1); });
    await inFrames(page, () => window.__remnant.world.player.onGround, 120, 'he lands');
    const r = await E(page, () => new Promise((done) => {
      const w = window.__remnant.world, p = w.player, P = p.powers, f = window.foe; f.staggered = 9; P.throwWeapon(); P.tryExecution(); const began = p.state === 'execute' && !!P.fin, fin = P.fin;
      // Back in his hand at the worst moment, whichever way the kill was drawn.
      if (began) { fin.hidden = true; P.weaponImpact(f); }
      done({ began, still: p.state });
    }));
    if (r.began) { caught++; assert.equal(r.still, 'execute', 'the weapon coming back leaves him in the execution'); }
    await inFrames(page, () => !window.__remnant.world.player.powers.fin, 160, 'the execution ends'); await free(page);
    await E(page, () => { const w = window.__remnant.world, f = window.foe; if (f.dying || f.remove) { window.foe = w.classic.spawnEnemy('husk', w.player.x + 40, w.player.feet); window.foe.hp = window.foe.maxHp = 9e6; window.foe.dmg = 0; } });
  }
  assert.ok(caught > 0, 'an execution began with the weapon out');
  // Taken out of one some other way (a trade of places with an Echo): he is seen again.
  assert.equal(await E(page, () => { const p = window.__remnant.world.player; p.powers.fin = { hidden: true }; p.powers.render(); return p.sprite.visible; }), false); await free(page);
  // Barak's string and Uri's cast are blows like any other: the weapon coming home still takes them in after it. What is
  // paid for (a vial, an ability, a super, a dash, a fire gathering) is never cut off by it.
  const stay = await E(page, () => { const w = window.__remnant.world, p = w.player, f = window.foe, at = window.home, V = w.classic.playerView, was = p.state, out = []; p.mantleT = 60; p.formT = 0; f.body.x = at.x; f.body.y = at.y; p.placeAt(at.x - 60, at.y, 1); if (!V.blinkSpot(f)) return ['he cannot reach the foe'];
    for (const s of ['heal', 'cast', 'storm', 'bolt', 'dodge', 'hurt', 'charge', 'scripted', 'transform']) { p.state = s; p.powers.weaponImpact(f); if (p.state !== s) out.push(s); }
    for (const c of ['skill', 'charge', 'great', 'nova', 'dash', 'meteor', 'geyser']) { p.state = 'flame'; p.flame.cast = c; p.powers.weaponImpact(f); if (p.state !== 'flame') out.push('fire: ' + c); }
    for (const m of ['chain', 'thunderhead', 'drop']) { p.state = 'lightning'; p.barakMove = m; p.powers.weaponImpact(f); if (p.state !== 'lightning') out.push('storm: ' + m); }
    p.flame.cast = null; p.state = was; return out; });
  assert.deepEqual(stay, [], 'nothing paid for is cut off by the weapon coming home');
  for (const [hero, state] of [['barak', 'lightning'], ['uri', 'flame']]) {
    const s = await E(page, ([hero, state]) => { const w = window.__remnant.world, p = w.player; p.switchCd = 0; p.switchHero(hero); p.mantleT = 60; p.formT = 0; const f = window.foe, at = window.home; f.body.x = at.x; f.body.y = at.y; f.body.vx = f.body.vy = 0; p.placeAt(at.x - 60, at.y, 1); p.state = state; p.barakMove = 'jab1'; p.flame.cast = state === 'flame' ? 'ball' : null; const x = p.x; p.powers.weaponImpact(window.foe); return { hero: p.hero, state: p.state, moved: Math.abs(p.x - x), foe: Math.round(f.x - at.x) }; }, [hero, state]);
    assert.ok(s.hero === hero && s.state === 'attack' && s.moved > 40, `${hero} goes in after his weapon from the middle of a blow (${JSON.stringify(s)})`); await free(page);
  }
  assert.deepEqual(page.errors, []); console.log(`Executions with the weapon out (${caught}) and one cut short: he is always given back`); await page.close();
};
const only = process.argv[2], parts = { memory, film, execution };
await Promise.all(Object.entries(parts).filter(([k]) => !only || only === k).map(([, f]) => f()));
await browser.close(); close(); console.log('phaser form crash: all checks passed');
