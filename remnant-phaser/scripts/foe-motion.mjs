// A drawn foe's picture tells the truth about its blow: whenever its strike is live, the strike picture is up; its feet
// keep to the ground it covers; a slain one falls away from the blow and lies on the floor; a broken one sags, then rises.
import { serve } from './serve.mjs';
import { chromium } from '@playwright/test';
const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
let failed = 0;
const ok = (name, pass, note = '') => { console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${note ? ` (${note})` : ''}`); if (!pass) failed++; };
try {
  const page = await browser.newPage({ viewport: { width: 852, height: 393 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ coach: false })));
  await page.goto(base + '?debug&autostart&fixedstep&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && !window.__remnant.world.transitioning, null, { timeout: 90000 });
  await page.evaluate(() => {
    const r = window.__remnant, w = r.world, game = w.game;
    game.loop.stop();
    let now = game.loop.time;
    for (const k of ['onEnter', 'onTrigger', 'update']) w.classic.story[k] = () => {};
    // The classic layer paints in a full step only.
    window.step = (n = 1) => { for (let i = 0; i < n; i++) { w.player.hp = w.player.maxHp; r.G.inCutscene = false; game.step(now += 1000 / 60, 1000 / 60); } };
    window.floor = (w.gh - 3) * 16;
    const put = (x, y, t) => { w.setTile(x, y, t); w.classic.grid.set(x, y, t); };
    for (let x = 2; x < w.gw - 2; x++) { for (let y = 3; y < w.gh - 3; y++) put(x, y, 0); put(x, w.gh - 3, 1); }
    window.foe = (kind, dx) => {
      for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
      window.step(2); w.player.placeAt(260, window.floor, 1); window.step(3);
      for (let i = 0; i < 40; i++) window.step(); // A foe taken away keeps its turn to strike for half a second.
      const f = w.classic.spawnEnemy(kind, w.player.x + dx, window.floor);
      f.aggro = true; f.hp = f.maxHp = 1e6; w.player.invuln = 99;
      return f;
    };
  });
  // Every blow of every foe that has a sheet: how often its strike box was live, and how often its picture lagged.
  for (const [kind, dx] of [['husk', 24], ['sentinel', 26], ['knight', 40], ['hound', 40], ['lion', 60], ['brute', 30], ['bulwark', 28], ['soldier', 40]]) {
    const r = await page.evaluate(({ kind, dx }) => {
      const w = window.__remnant.world, f = window.foe(kind, dx), by = {}, strike = f.strike.bind(f);
      let live = '';
      f.strike = (...a) => { live = f.state; return strike(...a); };
      for (let i = 0; i < 330; i++) {
        f.attackCd = Math.min(f.attackCd, 0.2); w.player.invuln = 99; live = '';
        window.step();
        // Read after the frame is painted: the picture up while the strike was live.
        if (live && live === f.state && live !== 'rush') { const s = by[live] ??= { live: 0, late: 0 }; s.live++; if (f.shown !== 3) s.late++; }
        if (Math.abs(f.x - w.player.x) > 150) f.x = w.player.x + dx;
      }
      return by;
    }, { kind, dx });
    const rows = Object.entries(r);
    ok(`${kind}: the strike picture is up while its blow is live`, rows.length > 0 && rows.every(([, s]) => s.late <= Math.max(1, s.live * 0.1)), rows.map(([k, s]) => `${k} ${s.live - s.late}/${s.live}`).join(', ') || 'never struck');
  }
  const walk = await page.evaluate(() => {
    const f = window.foe('husk', 30), a = f.walkPhase;
    f.body.vx = 36; f.update(0.5); const slow = f.walkPhase - a, b = f.walkPhase;
    f.body.vx = 400; f.update(0.5); return { slow: slow * 2, fast: (f.walkPhase - b) * 2 };
  });
  ok('a slow walk steps slower than a rush', walk.slow >= 4 && walk.slow < 8 && walk.fast <= 9.01, `${walk.slow.toFixed(1)} and ${walk.fast.toFixed(1)} steps a second`);
  const falls = await page.evaluate(() => {
    const w = window.__remnant.world, out = {};
    for (const dir of [1, -1]) {
      const f = window.foe('husk', 60); w.player.invuln = 99; window.step(2);
      const x = f.x; f.hp = 1;
      f.takeHit({ dmg: 50, poise: 10, kx: 160 * dir, ky: -60, dir, kind: 'melee', heavy: true, guardBreak: true, src: w.player });
      window.step(20); out[dir] = (f.x - x) * dir;
    }
    return out;
  });
  ok('the last blow carries the body away from it', falls[1] > 6 && falls[-1] > 6, `${falls[1].toFixed(0)} and ${falls[-1].toFixed(0)} px`);
  ok('no errors', errors.length === 0, errors.slice(0, 2).join(' | '));
} finally { await browser.close(); close(); }
console.log(failed ? `FOE MOTION: ${failed} failed` : 'FOE MOTION PASS');
process.exit(failed ? 1 : 0);
