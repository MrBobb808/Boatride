// Nothing is drawn behind a menu (src/game/still.ts). With the pause menu, a card or a stall open the renderer makes no
// draw call and uploads no texture, the canvas keeps its last picture, the menu's keys still work, and on closing the
// world is drawn again. The phone turned under an open menu is drawn once more, then held. Run after `npm run build`;
// `--json` prints the numbers.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  // An iPhone's insets, so the status round the Dynamic Island is there too.
  await (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 62, right: 62, bottom: 20, top: 0 } });
  page.on('pageerror', (e) => errors.push(e.message));
  const E = (fn, arg) => page.evaluate(fn, arg);
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  await E(() => {
    const gl = window.__remnant.game.renderer.gl, C = (window.__c = { draws: 0, up: 0, ms: 0, steps: 0 });
    for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = gl[n]?.bind(gl); if (o) gl[n] = (...a) => { C.draws++; return o(...a); }; }
    for (const n of ['texImage2D', 'texSubImage2D']) { const o = gl[n].bind(gl); gl[n] = (...a) => { C.up++; return o(...a); }; }
    window.__remnant.game.events.on('prestep', () => { C.at = performance.now(); C.steps++; });
    window.__remnant.game.events.on('postrender', () => { C.ms += performance.now() - C.at; });
  });
  const over = async (ms = 1200) => { await E(() => { const c = window.__c; c.draws = c.up = c.ms = c.steps = 0; }); await page.waitForTimeout(ms); return E(() => { const c = window.__c, n = c.steps || 1; return { draws: +(c.draws / n).toFixed(1), uploads: +(c.up / n).toFixed(1), ms: +(c.ms / n).toFixed(2), steps: c.steps }; }); };
  await page.waitForTimeout(1500);
  const play = await over();
  assert.ok(play.draws > 5 && play.uploads > 0, `playing, the world is drawn (${JSON.stringify(play)})`);
  const shut = async (name, openIt, closeIt) => {
    await E(openIt); await page.waitForTimeout(900);
    const r = await over();
    assert.deepEqual([r.draws, r.uploads], [0, 0], `${name}: nothing is drawn and no texture is uploaded (${JSON.stringify(r)})`);
    assert.ok(r.steps > 5, `${name}: the game's step still runs`);
    if (closeIt) { await E(closeIt); await page.waitForTimeout(400); const back = await over(700); assert.ok(back.draws > 5, `${name}: closed, the world is drawn again (${JSON.stringify(back)})`); }
    return r;
  };
  const menu = await shut('the pause menu', () => window.__remnant.G.ui.openMenu('character'));
  // The phone turned while it is open: drawn at the new size, then held again.
  await page.setViewportSize({ width: 440, height: 956 }); await page.waitForTimeout(1500);
  const turned = await over(700); assert.deepEqual([turned.draws, turned.uploads], [0, 0], 'turned under the menu, it is held again');
  await page.setViewportSize({ width: 956, height: 440 }); await page.waitForTimeout(1500);
  await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('#ui .menu')); await page.waitForTimeout(400);
  assert.ok((await over(700)).draws > 5, 'Back closes it and the world is drawn again');
  const card = await shut('a card over the scene', () => { void window.__remnant.G.ui.choice('A choice', 'What then?', [{ label: 'This' }, { label: 'That' }]); }, () => document.querySelector('[data-k=choice_0]').click());
  await shut('a stall', () => window.__remnant.G.ui.openShop('smith'), () => document.querySelector('[data-k=shop_leave]').click());
  console.log(`Per frame: playing ${play.draws} draws, ${play.uploads} uploads, ${play.ms} ms; the menu open ${menu.draws}, ${menu.uploads}, ${menu.ms} ms; a card ${card.draws}, ${card.uploads}, ${card.ms} ms`);
  if (process.argv.includes('--json')) console.log(JSON.stringify({ play, menu, card }));
  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser menu cost: all checks passed');
} finally {
  await browser.close();
  close();
}
