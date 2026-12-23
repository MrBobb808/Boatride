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
    const f = window.foe = w.classic.spawnEnemy('husk', x + 40, y); f.hp = f.maxHp = 9e6; f.dmg = 0; p.hp = p.maxHp; p.placeAt(x - 20, y, 1); p.grantInvuln(999);
  });
  await until(page, () => window.__remnant.world.player.state === 'free' && window.__remnant.world.player.onGround);
  return page;
};
const free = (page) => until(page, () => { const R = window.__remnant, p = R.world.player; return p.state === 'free' && !R.G.inCutscene && p.sprite.visible; }, null, 25000);
const exists = (page, k) => E(page, (k) => window.__remnant.game.textures.exists(k), k);

const memory = async () => {
  const page = await stage(true), M = 'action-elior-blade-mantle', before = await E(page, () => window.held());
  assert.ok(!await exists(page, M), 'the Mantle is not drawn while its gauge is low');
  await E(page, () => { window.__remnant.world.save.mantle = 70; });
  await until(page, () => window.__remnant.game.textures.exists('action-elior-blade-mantle~L') && window.__remnant.game.textures.exists('action-elior-fists-unarmed~L'), null, 60000);
  assert.equal(await E(page, () => window.__remnant.world.player.formKey), null, 'both forms are drawn and lit before he takes one up');
  await E(page, () => { window.__remnant.world.player.mantleT = 60; });
  await until(page, () => window.__remnant.game.textures.exists('action-elior-blade-mantle-unarmed~L'), null, 60000);
  assert.ok(await E(page, () => !window.__remnant.world.player.powers.weaponFlight), 'and the empty hand before he throws');
  const after = await E(page, () => window.held()), more = after.mb - before.mb;
  assert.ok(more < 130 && after.n - before.n < 100, `three more lit sheets keep little (${more} MB and ${after.n - before.n} canvases more)`);
  assert.deepEqual(page.errors, []);
  console.log(`Both forms and the empty hand, drawn ahead and lit: ${more} MB more, ${after.n - before.n} canvases more`); await page.close();
};
const film = async () => {
  const page = await stage(); await E(page, () => { const w = window.__remnant.world; w.player.mantleT = 60; w.classic.shapeOf = () => { throw Error('out of canvas memory'); }; window.hp0 = window.foe.hp; w.save.rally = 100; });
  await page.keyboard.press('KeyT'); await until(page, () => window.__remnant.world.player.powers.ult.done > 0); await free(page);
  assert.ok(await E(page, () => window.foe.hp < window.hp0), 'the blow lands without its film'); assert.deepEqual(page.errors, ['out of canvas memory'], 'and it is told once');
  // A sheet that cannot be drawn: once, not every frame.
  page.errors.length = 0;
  await E(page, () => { const w = window.__remnant.world; w.player.mantleT = 0; w.save.mantle = 0; window.tries = 0; const make = document.createElement.bind(document); document.createElement = (t, ...a) => { if (t === 'canvas') { window.tries++; throw Error('no more canvases'); } return make(t, ...a); }; w.d.family = 'spear'; });
  await page.waitForTimeout(2500);
  const s = await E(page, () => ({ tries: window.tries, tex: window.__remnant.world.player.sprite.texture.key, moving: window.__remnant.world.player.state })), frames = await E(page, () => window.__remnant.game.loop.frame);
  await until(page, (n) => window.__remnant.game.loop.frame > n + 5, frames);
  assert.ok(s.tries < 5 && s.tex.startsWith('action-elior-blade') && s.moving === 'free', `he fights on in a sheet he has (${JSON.stringify(s)})`);
  console.log('A film or a sheet that cannot be made: the blow lands, he fights on'); await page.close();
};
const execution = async () => {
  const page = await stage();
  // The combo: the weapon thrown, then an execution while it is still out. Every kill plays through, and he is there after it.
  let caught = 0;
  for (let i = 0; i < 4; i++) {
    await E(page, () => { const w = window.__remnant.world, p = w.player, f = window.foe; p.mantleT = 60; p.powers.throwCd = 0; f.hp = f.maxHp; f.staggered = 9; f.body.vx = 0; p.placeAt(f.x - 30, f.y, 1); });
    await until(page, () => window.__remnant.world.player.onGround);
    const r = await E(page, () => new Promise((done) => {
      const w = window.__remnant.world, p = w.player, P = p.powers, f = window.foe; f.staggered = 9; P.throwWeapon(); P.tryExecution(); const began = p.state === 'execute' && !!P.fin, fin = P.fin;
      // Back in his hand at the worst moment, whichever way the kill was drawn.
      if (began) { fin.hidden = true; P.weaponImpact(f); }
      done({ began, still: p.state });
    }));
    if (r.began) { caught++; assert.equal(r.still, 'execute', 'the weapon coming back leaves him in the execution'); }
    await until(page, () => !window.__remnant.world.player.powers.fin, null, 25000); await free(page);
    await E(page, () => { const w = window.__remnant.world, f = window.foe; if (f.dying || f.remove) { window.foe = w.classic.spawnEnemy('husk', w.player.x + 40, w.player.feet); window.foe.hp = window.foe.maxHp = 9e6; window.foe.dmg = 0; } });
  }
  assert.ok(caught > 0, 'an execution began with the weapon out');
  // Taken out of one some other way (a trade of places with an Echo): he is seen again.
  assert.equal(await E(page, () => { const p = window.__remnant.world.player; p.powers.fin = { hidden: true }; p.powers.render(); return p.sprite.visible; }), false); await free(page);
  assert.deepEqual(page.errors, []); console.log(`Executions with the weapon out (${caught}) and one cut short: he is always given back`); await page.close();
};
const only = process.argv[2], parts = { memory, film, execution };
await Promise.all(Object.entries(parts).filter(([k]) => !only || only === k).map(([, f]) => f()));
await browser.close(); close(); console.log('phaser form crash: all checks passed');
