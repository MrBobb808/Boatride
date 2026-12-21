// Swift (POLISH_PLAN §22 phase 1): full run in a few frames, the roll that cancels any swing and rolls on into
// another, the vault onto a ledge just out of a jump's reach (and not one a whole tile higher), and the rally:
// a foe's blow can be won back by striking, a hazard's cannot, and what is not won back drains away. The honest roll:
// a roll mashed into another is safe only for its first moments (Settings → Forgiving rolls keeps it whole).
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
    window.put = put;
    w.save.flags.relic_taken = true;
    let now = game.loop.time;
    window.step = (n) => { for (let i = 0; i < n; i++) game.step(now += 1000 / 60, 1000 / 60); };
    // A button held for one frame, as a tap.
    window.tap = (k) => { w.controls.setTouch(k, true); window.step(1); w.controls.setTouch(k, false); };
    window.reset = (x) => { const p = w.player; w.controls.setTouchAxis(0, 0); p.placeAt(x, floor * 16, 1); p.invuln = 0; p.hp = p.maxHp; p.rally.clear(); window.step(12); };
  });
  const E = (fn, arg) => page.evaluate(fn, arg);

  // ---- ground control: near full run within a tenth of a second, a turn nearly as quick
  const run = await E(() => {
    const w = window.__remnant.world, p = w.player; window.reset(180);
    w.controls.setTouchAxis(1, 0); window.step(6); const early = p.body.velocity.x;
    window.step(40); const top = p.body.velocity.x;
    w.controls.setTouchAxis(-1, 0); window.step(5); const back = p.body.velocity.x;
    w.controls.setTouchAxis(0, 0); window.step(5); const stop = p.body.velocity.x;
    return { early, top, back, stop };
  });
  assert.ok(run.top > 100, `he runs (${JSON.stringify(run)})`);
  assert.ok(run.early >= run.top * 0.9, `full run within a tenth of a second (${JSON.stringify(run)})`);
  assert.ok(run.back <= -run.top * 0.8, `a turn at speed is near instant (${JSON.stringify(run)})`);
  assert.ok(Math.abs(run.stop) < run.top * 0.15, `letting go stops him (${JSON.stringify(run)})`);

  // ---- the roll: it cancels a swing from its first frame, and rolls on into another after 0.2 s
  const roll = await E(() => {
    const w = window.__remnant.world, p = w.player; window.reset(300);
    window.tap('attack'); const swung = p.state, swingT = p.st;
    window.tap('dodge'); const cancelled = p.state, untouchable = !p.vulnerable;
    for (let i = 0; i < 30 && p.st < 0.21; i++) window.step(1); const before = p.st;
    window.tap('dodge'); const again = p.state, after = p.st;
    window.step(40);
    return { swung, swingT, cancelled, untouchable, before, again, after, end: p.state };
  });
  assert.equal(roll.swung, 'attack', `a tap swings (${JSON.stringify(roll)})`);
  assert.equal(roll.cancelled, 'dodge', `the swing's first frames roll away (${JSON.stringify(roll)})`);
  assert.ok(roll.untouchable, 'the roll is untouchable');
  assert.ok(roll.again === 'dodge' && roll.after < roll.before && roll.after < 0.05, `a roll rolls on into another (${JSON.stringify(roll)})`);
  assert.equal(roll.end, 'free', 'and ends');

  // ---- the honest roll: the first is safe for most of its length, a roll rolled into another only for its first
  // moments, a third shorter still; 0.6 s without rolling makes the next fresh; Forgiving rolls keeps them all whole
  const honest = await E(() => {
    const { world: w, settings } = window.__remnant, p = w.player;
    const until = (t) => { for (let i = 0; i < 40 && p.state === 'dodge' && p.st < t; i++) window.step(1); return p.state === 'dodge' && !p.vulnerable; };
    const chain = () => {
      window.reset(300); window.step(60);
      window.tap('dodge'); const r = { first: until(0.25), n1: p.rolls.n };
      until(0.21); window.tap('dodge'); r.n2 = p.rolls.n; r.secondEarly = until(0.06); r.secondLate = until(0.16);
      until(0.21); window.tap('dodge'); r.n3 = p.rolls.n; r.thirdEarly = until(0.03); r.thirdLate = until(0.09);
      window.step(40 + 36); window.tap('dodge'); r.fresh = until(0.25); r.n4 = p.rolls.n;
      window.step(40);
      return r;
    };
    settings.forgivingRolls = false; const strict = chain();
    settings.forgivingRolls = true; const kind = chain();
    settings.forgivingRolls = false;
    // Uri's Flame Dash and the Lightning Step take their windows from the same chain.
    window.step(60); const dash = [p.beginRoll(0.24, 0.22), p.beginRoll(0.24, 0.22), p.beginRoll(0.24, 0.22)];
    return { strict, kind, dash };
  });
  const st = honest.strict;
  assert.ok(st.first && st.n1 === 0, `the first roll is untouchable to its end (${JSON.stringify(honest)})`);
  assert.ok(st.n2 === 1 && st.secondEarly && !st.secondLate, `a chained roll is safe only for its first moments (${JSON.stringify(honest)})`);
  assert.ok(st.n3 === 2 && st.thirdEarly && !st.thirdLate, `a third in a row for less (${JSON.stringify(honest)})`);
  assert.ok(st.fresh && st.n4 === 0, `0.6 s without rolling makes the next roll fresh (${JSON.stringify(honest)})`);
  const kd = honest.kind;
  assert.ok(kd.first && kd.secondLate && kd.thirdLate && kd.fresh, `Forgiving rolls keeps every roll whole (${JSON.stringify(honest)})`);
  assert.ok(honest.dash[0] === 0.24 && honest.dash[1] <= 0.12 && honest.dash[2] < honest.dash[1], `the Flame Dash chains as honestly (${JSON.stringify(honest)})`);

  // ---- the vault: a wall a few px above the jump's top is stepped onto; one a tile higher is not
  const vault = (rows) => E((rows) => {
    const w = window.__remnant.world, p = w.player, c = w.controls, f = window.floorRow;
    for (let x = 30; x < 34; x++) for (let y = f - 6; y < f; y++) window.put(x, y, y >= f - rows ? 1 : 0);
    window.reset(30 * 16 - 24);
    const n = p.vaults;
    c.setTouchAxis(1, 0); c.setTouch('jump', true);
    for (let i = 0; i < 90 && !(i > 5 && p.onGround); i++) window.step(1);
    c.setTouch('jump', false); window.step(10); c.setTouchAxis(0, 0); window.step(4);
    const out = { vaulted: p.vaults - n, feet: p.feet, top: (f - rows) * 16, x: p.x };
    for (let x = 30; x < 34; x++) for (let y = f - 6; y < f; y++) window.put(x, y, 0);
    return out;
  }, rows);
  const low = await vault(4), high = await vault(5);
  assert.ok(low.vaulted >= 1 && Math.abs(low.feet - low.top) < 2, `a ledge 64 px up is vaulted (${JSON.stringify(low)})`);
  assert.ok(high.vaulted === 0 && high.feet > high.top + 8, `a ledge 80 px up is still out of reach (${JSON.stringify(high)})`);

  // ---- the rally: a foe's blow is won back by striking, drains when not, and a hazard leaves none
  const rally = await E(() => {
    const w = window.__remnant.world, p = w.player; window.reset(300);
    const full = p.hp;
    p.hurt({ dmg: 40, dir: 1 });
    const hit = p.hp, pool = p.rally.pool;
    window.step(30);
    const held = p.rally.pool;
    w.heroHit({ x: p.x + 20, y: p.y, box: { centerY: p.y } }, 30, false);
    const won = p.hp, left = p.rally.pool;
    window.step(60 * 4);
    const drained = p.rally.pool, after = p.hp;
    p.invuln = 0; window.step(60);
    p.hurt({ dmg: 10, dir: 0, hazard: true });
    return { full, hit, pool, held, won, left, drained, after, hazard: p.rally.pool };
  });
  assert.ok(rally.hit < rally.full && Math.abs(rally.pool - (rally.full - rally.hit)) < 0.01, `a foe's blow fills the rally (${JSON.stringify(rally)})`);
  assert.ok(Math.abs(rally.held - rally.pool) < 0.01, `it holds a moment (${JSON.stringify(rally)})`);
  assert.ok(rally.won > rally.hit && rally.left < rally.pool, `a blow landed wins health back (${JSON.stringify(rally)})`);
  assert.ok(rally.drained === 0 && Math.abs(rally.after - rally.won) < 0.5, `the rest drains away, never into health (${JSON.stringify(rally)})`);
  assert.equal(rally.hazard, 0, 'a hazard leaves no rally');

  assert.deepEqual(errors, []);
  console.log('Swift: a run in a few frames, the roll cancel and chain, the honest roll, the vault, the rally');
} finally {
  await browser.close();
  close();
}
