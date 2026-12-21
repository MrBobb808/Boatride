// Readable crowds (the shared game/foeTokens.ts and the HUD's threat pips): a ring of eight husks around Elior
// never has more than three winding up or striking at once (two on Normal), the rest hold their swing and keep a
// short distance, and the swings still come and pass from foe to foe. With the tokens lifted (as in a boss fight)
// the same ring crowds in past three. An archer drawing out of view shows a pip at that edge of the screen.
// Driven frame by frame at 60 fps on a flat fixture. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ fps: 'auto', quality: 'low', coach: false })));
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround);
  await page.evaluate(() => window.__remnant.world.loadRoom('sanctuary', 'start'));
  await page.waitForFunction(() => window.__remnant.world.player.onGround);
  await page.evaluate(() => {
    const { world: w, game } = window.__remnant; game.loop.stop();
    for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
    const floor = w.gh - 3; window.floorRow = floor;
    const put = (x, y, t) => { w.setTile(x, y, t); w.classic.grid.set(x, y, t); };
    for (let x = 2; x < w.gw - 2; x++) { for (let y = 3; y < floor; y++) put(x, y, 0); put(x, floor, 1); }
    w.save.flags.relic_taken = true;
    let now = game.loop.time;
    // Elior stands and takes it: kept whole so the ring keeps swinging.
    window.step = (n) => { for (let i = 0; i < n; i++) { const p = w.player; p.hp = p.maxHp; game.step(now += 1000 / 60, 1000 / 60); } };
    window.clearFoes = () => { for (const e of w.classic.ents) if (e.isFoe) e.remove = true; window.step(2); };
  });
  const E = (fn, arg) => page.evaluate(fn, arg);

  // Eight husks about him; for ten seconds count how many are in their swing at once.
  const ring = (opts) => E((opts) => {
    const { world: w, settings, foeTokens } = window.__remnant, p = w.player;
    settings.bossDifficulty = opts.difficulty;
    const keep = foeTokens.exempt;
    if (opts.free) foeTokens.exempt = () => true;
    window.clearFoes();
    p.placeAt(w.gw * 8, window.floorRow * 16, 1); window.step(6);
    const foes = [];
    for (let i = 0; i < 8; i++) {
      const f = w.classic.spawnEnemy('husk', p.x + (i % 2 ? 1 : -1) * (34 + (i >> 1) * 22), p.feet);
      f.aggro = true; f.attackCd = 0.1 + i * 0.02; foes.push(f);
    }
    const waits0 = foeTokens.waits;
    let most = 0, tokensMost = 0, standOff = 0;
    const swung = new Set();
    for (let t = 0; t < 600; t++) {
      window.step(1);
      let n = 0, held = 0;
      for (const f of foes) { if (f.state === 'attack') { n++; swung.add(f.id); } if (foeTokens.held.has(f)) held++; }
      most = Math.max(most, n); tokensMost = Math.max(tokensMost, held);
      // Those made to wait hold back from him.
      for (const f of foes) if (f.waiting && Math.abs(f.x - p.x) >= 36) standOff++;
    }
    window.clearFoes();
    foeTokens.exempt = keep; settings.bossDifficulty = 'hard';
    return { most, tokensMost, swung: swung.size, waits: foeTokens.waits - waits0, standOff };
  }, opts);

  const hard = await ring({ difficulty: 'hard' });
  assert.ok(hard.most <= 3 && hard.tokensMost <= 3, `no more than three swing at once (${JSON.stringify(hard)})`);
  assert.ok(hard.most >= 2, `the pressure stays: two or three at a time (${JSON.stringify(hard)})`);
  assert.ok(hard.swung >= 5, `the swings pass from foe to foe (${JSON.stringify(hard)})`);
  assert.ok(hard.waits > 0 && hard.standOff > 0, `the rest wait, standing off (${JSON.stringify(hard)})`);
  const normal = await ring({ difficulty: 'normal' });
  assert.ok(normal.most <= 2 && normal.tokensMost <= 2, `two at once on Normal (${JSON.stringify(normal)})`);
  const free = await ring({ difficulty: 'hard', free: true });
  assert.ok(free.most > 3, `without the tokens (a boss fight) the ring crowds in (${JSON.stringify(free)})`);

  // ---- an archer drawing out of view: a pip at the screen's edge, on its side, gone once it looses
  const pip = await E(() => {
    const { world: w, game } = window.__remnant, p = w.player, hud = game.scene.getScene('hud');
    window.clearFoes();
    p.placeAt(w.gw * 8, window.floorRow * 16, 1); window.step(30);
    const v = w.cameras.main.worldView;
    // Out of view, at the far edge of its reach, it begins its draw.
    const a = w.classic.spawnEnemy('archer', v.right + 40, p.feet);
    window.step(1);
    a.aggro = true; a.target = p; a.attackCd = 0; a.setState('draw', 'draw', 0.05);
    let drew = false, seen = 0, x = 0, y = 0, onScreenPip = 0;
    for (let t = 0; t < 240; t++) {
      window.step(1);
      if (a.state === 'draw') {
        drew = true;
        if (hud.pipCount > 0) { seen++; x = hud.pipXY[0]; y = hud.pipXY[1]; }
      }
    }
    // Brought into view, its draw shows no pip.
    a.x = p.x + 60; a.attackCd = 0; a.state = 'move';
    for (let t = 0; t < 240; t++) { window.step(1); if (a.state === 'draw' && hud.pipCount > 0) onScreenPip++; }
    window.clearFoes(); window.step(1);
    return { drew, seen, x, y, W: hud.scale.width, H: hud.scale.height, onScreenPip, after: hud.pipCount, out: a.x > v.right };
  });
  assert.ok(pip.drew && pip.seen > 0, `an archer drawing out of view shows a pip (${JSON.stringify(pip)})`);
  assert.ok(pip.x > pip.W * 0.75 && pip.y > 0 && pip.y < pip.H, `at the edge on its side (${JSON.stringify(pip)})`);
  assert.equal(pip.onScreenPip, 0, `none while it is in view (${JSON.stringify(pip)})`);
  assert.equal(pip.after, 0, 'and none once it is gone');

  assert.deepEqual(errors, []);
  console.log(`Crowds: at most ${hard.most} of eight swing at once on Hard (${hard.swung} took turns), ${normal.most} on Normal, ${free.most} with the tokens lifted; an archer out of view shows a pip`);
} finally {
  await browser.close();
  close();
}
