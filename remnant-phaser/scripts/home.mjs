// The home screen (scenes/Title.ts, game/home.ts): the journey card and every game mode as a card. With no journey,
// Begin leads and the modes that need one say so; with one, Continue shows where it stands, the modes open by what
// the journey has done, and a card starts its mode straight away (the Trial's arena, the Chapters page, the Watch).
// All of them fit a phone upright and sideways without scrolling. Run after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const MODES = ['chapters', 'watch', 'horde', 'wilds', 'trial', 'extreme', 'gauntlet', 'rush', 'daily'];

try {
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  const home = async () => {
    await page.goto(base + '?debug');
    await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title') && document.querySelector('.hm-card'), null, { timeout: 60000 });
    await page.waitForTimeout(400);
  };
  const cards = () => E(page, () => Object.fromEntries([...document.querySelectorAll('.hm-card:not([data-k=title_chron_open])')].map((c) => [c.dataset.k.slice(6), { locked: c.classList.contains('locked'), text: c.textContent }])));
  const fits = () => E(page, () => { const h = document.querySelector('.hm'); return h.scrollWidth <= h.clientWidth + 1; });

  // ---- no journey yet
  await home();
  let c = await cards();
  // A first visit is not greeted by nine cards: only the modes already open, and a word on the rest.
  assert.deepEqual(Object.keys(c), ['watch', 'horde'], `a new player sees only the open modes (${Object.keys(c)})`);
  assert.ok(!c.watch.locked && !c.horde.locked, 'the Watch and the Horde need no journey');
  assert.match(await E(page, () => document.querySelector('[data-k=title_more_modes]')?.textContent ?? ''), /^Seven more modes open as you play/, 'the rest are named as coming');
  assert.equal(await E(page, () => document.querySelector('[data-k=title_first]').textContent), 'Begin');
  assert.ok(await fits(), 'no sideways scroll on a phone');
  await page.screenshot({ path: 'qa/home-new.png' });

  // ---- a journey with the relic recovered and two bosses beaten
  await page.click('[data-k=title_first]');
  await page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  await E(page, () => { const w = window.__remnant.world, s = w.save; s.level = 30; s.silver = 1234; s.flags.relic_taken = true; s.defeated = [...new Set([...(s.defeated ?? []), 'idol', 'gatekeeper'])]; w.persist(); });
  await home();
  c = await cards();
  assert.ok(MODES.every((m) => !c[m].locked), `with the relic and two bosses every mode is open (${MODES.filter((m) => c[m].locked)})`);
  assert.deepEqual(Object.keys(c), MODES, 'with the relic every game mode has a card');
  const fresh = await E(page, () => [...document.querySelectorAll('.hm-card.new')].map((b) => b.dataset.k.slice(6)));
  assert.ok(['wilds', 'trial', 'gauntlet', 'rush', 'daily', 'extreme'].every((m) => fresh.includes(m)) && !fresh.includes('chapters'), `the modes that just opened are marked new (${fresh})`);
  const journey = await E(page, () => document.querySelector('.hm-journey').textContent);
  assert.ok(/Level 30/.test(journey) && /1,234 silver/.test(journey) && /Continue/.test(journey), `the journey card shows where it stands (${journey})`);
  assert.ok(/2 bosses ready/.test(c.rush.text), 'the Boss Rush counts the bosses ready');
  await page.screenshot({ path: 'qa/home.png' });

  // ---- a card starts its mode: the Trial's arena
  await page.click('[data-k=title_trial]');
  await page.waitForFunction(() => window.__remnant?.world?.room?.id === 'trial_arena' && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  assert.equal(await E(page, () => document.querySelector('.hm')), null, 'the home screen is gone once the mode starts');
  assert.ok(await E(page, () => window.__remnant.world.save.flags.seen_trial), 'trying a mode clears its mark');
  console.log('Trial: the card went straight to the arena');

  // ---- Chapters opens the Chapters page on the journey
  await home();
  await page.click('[data-k=title_chapters]');
  await page.waitForFunction(() => !!document.querySelector('#ui .menu [data-k=ch_1]'), null, { timeout: 60000 });
  console.log('Chapters: the card opened the Chapters page');

  // ---- the Daily Challenge opens Modes on itself, its own button ready
  await home();
  await page.click('[data-k=title_daily]');
  await page.waitForFunction(() => !!document.querySelector('#ui .menu [data-k=mode_daily]'), null, { timeout: 60000 });
  await page.waitForTimeout(300);
  const daily = await E(page, () => { const r = document.querySelector('[data-k=mode_daily]'), b = r.getBoundingClientRect(), l = r.closest('.rows').getBoundingClientRect(); return { on: r.classList.contains('on'), seen: b.top >= l.top - 1 && b.bottom <= l.bottom + 1, gold: document.querySelector('.menu .btn.go').dataset.k }; });
  assert.deepEqual(daily, { on: true, seen: true, gold: 'daily_ranked' }, `the card opens the mode it names (${JSON.stringify(daily)})`);
  console.log('Daily: the card opened Modes on the Daily Challenge');

  // ---- sideways
  await home();
  await page.setViewportSize({ width: 852, height: 393 });
  await page.waitForFunction(() => document.querySelector('.hm-card'), null, { timeout: 20000 });
  await page.waitForTimeout(500);
  assert.ok(await fits(), 'no sideways scroll on a phone held sideways');
  // All nine modes and the Chronicle are on screen at once either way up, no name cut and none under 44 px.
  const whole = () => E(page, () => { const all = [...document.querySelectorAll('.hm-card')].map((c) => c.getBoundingClientRect()), s = document.querySelector('.hm'), m = document.querySelector('.hm-modes');
    return { n: all.length, cols: new Set(all.map((r) => Math.round(r.left))).size, on: all.every((r) => r.bottom <= innerHeight && r.right <= innerWidth), low: Math.min(...all.map((r) => r.height)), scroll: s.scrollHeight - s.clientHeight + (m.scrollHeight - m.clientHeight), cut: [...document.querySelectorAll('.hm-card span, .hm-card small')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) }; });
  const side = await whole();
  assert.ok(side.n === 10 && side.cols === 2 && side.on && side.low >= 44 && side.scroll <= 1 && !side.cut.length, `sideways, the nine modes and the Chronicle are all on screen, two columns beside the journey (${JSON.stringify(side)})`);
  await page.screenshot({ path: 'qa/home-landscape.png' });
  await page.setViewportSize({ width: 440, height: 956 });
  await page.waitForFunction(() => document.querySelector('.hm-card'), null, { timeout: 20000 });
  await page.waitForTimeout(500);
  const up = await whole();
  assert.ok(up.n === 10 && up.cols === 2 && up.on && up.low >= 44 && up.scroll <= 1 && !up.cut.length, `upright, they are all under the journey with no scrolling (${JSON.stringify(up)})`);
  await page.setViewportSize({ width: 852, height: 393 });
  await page.waitForFunction(() => document.querySelector('.hm-card'), null, { timeout: 20000 });
  await page.waitForTimeout(500);

  // ---- the Watch's card goes in
  await page.click('[data-k=title_watch]');
  await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('watch'), null, { timeout: 30000 });
  console.log('Watch: the card went into the Watch');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser home: all checks passed');
} finally {
  await browser.close();
  close();
}
