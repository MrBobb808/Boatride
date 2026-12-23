// One bad frame never freezes the game (src/game/frameGuard.ts). Phaser asks for the next frame only once this one has
// come back, so a single error in a scene's update used to stop the loop for good. An error thrown once, one thrown on
// every frame and one from outside the scenes, playing and again behind an open menu, where the loop runs the game's
// undrawn step instead (src/game/still.ts): the frames go on, the picture is still drawn in play, the hero still walks
// when it is over, and the error is still reported as an uncaught one, once each. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround, null, { timeout: 60000 });
  /** Throws `kind`, then counts the frames begun and drawn over the next 20 the browser gives. */
  const after = (kind, where = '') => page.evaluate(async ([kind, where]) => {
    const { game, world: w, guard } = window.__remnant, was = guard.caught;
    let begun = 0, drawn = 0, held = 0; const pre = () => begun++, post = (renderer) => { if (renderer) drawn++; else held++; };
    game.events.on('prestep', pre); game.events.on('postrender', post);
    const boom = () => { throw new Error('frame-guard ' + kind + where); };
    if (kind === 'once') w.events.once('update', boom);
    else if (kind === 'always') w.events.on('preupdate', boom);
    else game.events.once('poststep', boom);
    for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));
    w.events.off('preupdate', boom); game.events.off('prestep', pre); game.events.off('postrender', post);
    return { begun, drawn, held, caught: guard.caught - was };
  }, [kind, where]);
  const once = await after('once'), always = await after('always'), outside = await after('outside');
  const said = JSON.stringify({ once, always, outside, errors });
  assert.ok(once.begun >= 15 && once.drawn >= 15 && once.caught === 1, `an error in one frame costs that frame alone (${said})`);
  assert.ok(always.begun >= 15 && always.drawn >= 15 && always.caught >= 15, `a scene that fails on every frame stops neither the loop nor the drawing (${said})`);
  assert.ok(outside.begun >= 15 && outside.drawn >= 14 && outside.caught === 1, `nor does one from outside the scenes (${said})`);
  // The same behind a page, where nothing is drawn: a frame that fails there costs that frame alone too.
  await page.evaluate(() => window.__remnant.G.ui.openMenu('character'));
  await page.waitForTimeout(900);
  const menu = { once: await after('once', ' behind a menu'), always: await after('always', ' behind a menu'), outside: await after('outside', ' behind a menu') }, menuSaid = JSON.stringify({ menu, errors });
  for (const [k, r] of Object.entries(menu)) assert.ok(r.drawn === 0 && r.begun >= 15 && r.held >= 14 && (k === 'always' ? r.caught >= 15 : r.caught === 1), `behind a menu the undrawn frames go on after an error (${k}: ${menuSaid})`);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#ui .menu'));
  await page.waitForTimeout(100);
  assert.deepEqual(errors, ['', ' behind a menu'].flatMap((w) => ['once', 'always', 'outside'].map((k) => `frame-guard ${k}${w}`)), 'each is still reported, once');
  // And the game plays on.
  const x0 = await page.evaluate(() => { const w = window.__remnant.world; w.controls.setTouchAxis(1, 0); return w.player.x; });
  await page.waitForFunction((x) => window.__remnant.world.player.x > x + 40, x0, { timeout: 30000 });
  console.log(`Frames: an error once cost 1 of ${once.begun}; one on every frame left ${always.drawn} of ${always.begun} drawn; behind a menu ${menu.outside.held} of ${menu.outside.begun} went on; each reported once; the hero walks on`);
  console.log('phaser frame guard: all checks passed');
} finally { await browser.close(); close(); }
