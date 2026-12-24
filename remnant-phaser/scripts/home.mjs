// The home screen (scenes/Title.ts, game/home.ts): one place, which grows with the journey. With no journey, Begin is the
// only way to play. In Chapter I there is the road and one hint. From the Rest on, its posts stand in rows, each saying
// how far it has come or who is asking for him there; the ring holds the Trial and its kin on a page of their own, and
// Mara's board holds the day. A row starts its mode straight away. It all fits a phone upright and sideways, and a pad
// walks it from Continue down. Run after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const KEY = 'remnant-phaser.save.v2';

try {
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  const home = async () => {
    await page.goto(base + '?debug');
    await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title') && document.querySelector('.hm [data-k=title_version]'), null, { timeout: 60000 });
  };
  const rows = () => E(page, () => Object.fromEntries([...document.querySelectorAll('.hm-card')].map((c) => [c.dataset.k.slice(6), c.querySelector('small').textContent])));
  const hint = () => E(page, () => [...document.querySelectorAll('.hm [data-k=title_more_modes]')].map((e) => e.textContent).join());
  const buttons = () => E(page, () => [...document.querySelectorAll('.hm button')].map((b) => b.dataset.k));
  /** Nothing runs off the sides, every row is a thumb high, and none of its words are cut. */
  const whole = () => E(page, () => { const h = document.querySelector('.hm'), all = [...document.querySelectorAll('.hm-card')].map((c) => c.getBoundingClientRect());
    return { wide: h.scrollWidth <= h.clientWidth + 1 && all.every((r) => r.right <= innerWidth), low: Math.min(...all.map((r) => r.height)), on: all.every((r) => r.bottom <= innerHeight), cut: [...document.querySelectorAll('.hm :is(p, span, small, b, h2)')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent) }; });
  /** The save as it stands, changed. */
  const change = (o) => E(page, ([k, o]) => { const s = JSON.parse(localStorage.getItem(k)); for (const [n, v] of Object.entries(o)) if (n === 'flags') Object.assign(s.flags, v); else if (v === null) delete s[n]; else s[n] = v; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, o]);

  // ---- no journey yet: Begin, and what may be wanted before it
  await home();
  assert.deepEqual(await buttons(), ['title_first', 'title_settings', 'backup_restore'], 'a new player is offered Begin, Settings and Restore');
  assert.equal(await E(page, () => document.querySelector('[data-k=title_first]').textContent), 'Begin');
  assert.match(await E(page, () => document.querySelector('.hm').textContent), /Hearthward is the last lamp on the road\./);
  assert.ok(!/Horde|Watch|Trial|modes|Today/.test(await E(page, () => document.querySelector('.hm').textContent)), 'no way to play is named, none counted');
  assert.deepEqual([(await whole()).wide, (await whole()).cut], [true, []], 'it fits a phone');
  await page.screenshot({ path: 'qa/home-new.png' });
  await page.click('[data-k=title_settings]');
  await page.waitForFunction(() => document.querySelector('#ui .menu'), null, { timeout: 30000 });
  assert.equal(await E(page, () => getComputedStyle(document.querySelector('.hm')).visibility), 'hidden', 'the settings are not covered by the home screen');
  console.log('New: Begin is the only way to play');

  // ---- Chapter I: the road, and one thing hinted at
  await home();
  await page.click('[data-k=title_first]');
  await page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  await E(page, () => { const w = window.__remnant.world, s = w.save; s.level = 30; s.silver = 1234; s.playtime = 700; w.persist(); });
  await home();
  assert.deepEqual([await rows(), await hint()], [{}, 'There is a place past Hearthward the road does not show.'], 'in Chapter I only a hint');
  assert.match(await E(page, () => document.querySelector('.hm-journey').textContent), /The Road.*Level 30.*1,234 silver.*Continue/, 'the journey card shows where it stands');
  await page.screenshot({ path: 'qa/home-road.png' });

  // ---- Chapter I ended: the Rest, and who is asking
  await change({ flags: { ending_done: true, relic_taken: true, intro_done: true }, defeated: ['idol'], visited: ['sanctuary', 'remnant_rest'] });
  await home();
  assert.deepEqual([await rows(), await hint()], [{ watch: 'Azriel is asking for you' }, 'Tobiah hears something beyond the gate at night.'], 'one post, asking, and the next hinted at');
  assert.match(await E(page, () => document.querySelector('.hm-rest').textContent), /^Remnant's RestA Camp of Tents$/, 'under the settlement\'s own name');
  assert.ok(await E(page, () => !!document.querySelector('[data-k=title_board]') && !document.querySelector('[data-k=title_answer]')), 'and Mara asks for him at the board before there are calls');
  await page.screenshot({ path: 'qa/home-asked.png' });
  console.log('The Rest: opened by Chapter I, with Azriel and Mara asking and nothing else named but by a hint');

  // ---- later, everything kept
  const every = Object.fromEntries(['wall', 'board', 'field', 'proving', 'wilds', 'daily', 'rush', 'gauntlet', 'extreme'].map((k) => [k, 1]));
  await change({ posts: { open: every, seen: every }, defeated: ['idol', 'gatekeeper'], horde: { best: 6, runs: 4 }, wild: { heat: 2 }, flags: { gate_open: true, trial_best: 14, ch3_intro: true } });
  await home();
  assert.deepEqual(await rows(), { watch: 'On the wall, by night', horde: 'The field outside the gate. Best stage 6', proving: 'The ring of stones. Best round 14', wilds: 'The way across. Best heat 2' }, 'four places, each with one line');
  assert.equal(await hint(), '', 'nothing left to hint at');
  assert.ok(await E(page, () => !!document.querySelector('[data-k=title_today]') && !!document.querySelector('[data-k=title_answer]') && !!document.querySelector('[data-k=title_chron_open]')), 'Mara\'s board has the day, its next call and the Chronicle');
  for (const [name, width, height] of [['upright', 393, 852], ['sideways', 852, 393], ['large', 440, 956]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction((w) => innerWidth === w && document.querySelector('.hm-card'), width, { timeout: 20000 });
    await page.waitForTimeout(500);
    const w = await whole();
    assert.ok(w.wide && w.on && w.low >= 56 && !w.cut.length, `${name}, the four places are on screen, whole (${JSON.stringify(w)})`);
    await page.screenshot({ path: `qa/home-${name}.png` });
  }
  await page.setViewportSize({ width: 393, height: 852 });
  await home();

  // ---- the ring's page: the Trial and its kin, and a row that starts its mode
  await page.click('[data-k=title_proving]');
  await page.waitForSelector('[data-k=proving]');
  assert.deepEqual(await E(page, () => [...document.querySelectorAll('[data-k=proving] .hm-card')].map((b) => b.dataset.k)), ['title_trial', 'title_daily', 'title_rush', 'title_gauntlet', 'title_extreme'], 'the ring holds five');
  assert.match(await E(page, () => document.querySelector('[data-k=title_rush]').textContent), /2 bosses ready/, 'the Boss Rush counts the bosses ready');
  await page.screenshot({ path: 'qa/home-proving.png' });
  await page.click('[data-k=proving_back]');
  assert.equal(await E(page, () => !!document.querySelector('[data-k=proving]')), false, 'Back closes it');
  await page.click('[data-k=title_proving]'); await page.click('[data-k=title_trial]');
  await page.waitForFunction(() => window.__remnant?.world?.room?.id === 'trial_arena' && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  assert.equal(await E(page, () => document.querySelector('.hm, .hm-page')), null, 'the home screen is gone once the mode starts');
  console.log('The Proving: five in the ring; the Trial\'s row went straight to the arena');

  // ---- Chapters, on the road's own card, opens the Chapters page on the journey
  await home();
  await page.click('[data-k=title_chapters]');
  await page.waitForFunction(() => !!document.querySelector('#ui .menu [data-k=ch_1]'), null, { timeout: 60000 });
  console.log('Chapters: opened the Chapters page');

  // ---- the Daily Challenge opens Modes on itself, its own button ready
  await home();
  await page.click('[data-k=title_proving]'); await page.click('[data-k=title_daily]');
  await page.waitForFunction(() => !!document.querySelector('#ui .menu [data-k=mode_daily]'), null, { timeout: 60000 });
  await page.waitForTimeout(300);
  const daily = await E(page, () => { const r = document.querySelector('[data-k=mode_daily]'), b = r.getBoundingClientRect(), l = r.closest('.rows').getBoundingClientRect(); return { on: r.classList.contains('on'), seen: b.top >= l.top - 1 && b.bottom <= l.bottom + 1, gold: document.querySelector('.menu .btn.go').dataset.k }; });
  assert.deepEqual(daily, { on: true, seen: true, gold: 'daily_ranked' }, `the card opens the mode it names (${JSON.stringify(daily)})`);
  console.log('Daily: the card opened Modes on the Daily Challenge');

  // ---- a pad walks it: Continue, then the rows in their order; a kept post starts at once
  await home();
  await E(page, () => { document.querySelector('[data-k=title_first]').focus(); });
  const order = ['title_first'];
  for (let i = 0; i < 12 && order.at(-1) !== 'title_wilds'; i++) { await page.keyboard.press('ArrowDown'); const k = await E(page, () => document.activeElement?.dataset?.k); if (k !== order.at(-1)) order.push(k); }
  assert.deepEqual(order.filter((k) => /first|watch|horde|proving|wilds/.test(k)), ['title_first', 'title_watch', 'title_horde', 'title_proving', 'title_wilds'], `down from Continue come the posts in order (${order})`);
  await page.click('[data-k=title_watch]');
  await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('watch'), null, { timeout: 30000 });
  console.log(`By the keys: ${order.join(', ')}; the Watch's row went into the Watch`);

  // ---- a journey from before the posts keeps every mode it had, under the road until it reaches the Rest
  await page.goto(base + 'manifest.webmanifest');
  await change({ posts: null, flags: { ending_done: false }, visited: ['sanctuary', 'ashen_road'], settlement: null, watch: null });
  await home();
  assert.deepEqual([Object.keys(await rows()), await E(page, () => document.querySelector('.hm-rest').textContent)], [['watch', 'horde', 'proving', 'wilds'], 'On the road'], 'an old journey keeps its modes');

  // ---- on the smallest phone at the largest text nothing is cut, either way up
  await E(page, () => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ textSize: 'xxl', v: 5 })));
  for (const [width, height] of [[375, 667], [667, 375]]) {
    await page.setViewportSize({ width, height }); await home(); await page.waitForTimeout(300);
    const w = await whole();
    assert.ok(w.wide && !w.cut.length && w.low >= 56, `${width}×${height} at Largest (${JSON.stringify(w)})`);
    await page.click('[data-k=title_proving]'); await page.waitForSelector('[data-k=proving]');
    const p = await E(page, () => { const l = document.querySelector('.hm-ring'); return { wide: l.scrollWidth <= l.clientWidth + 1, over: [...l.querySelectorAll('.hm-card')].filter((c) => c.querySelector('span').offsetHeight > c.clientHeight).length }; });
    assert.deepEqual(p, { wide: true, over: 0 }, `the ring's rows are as tall as their words at Largest, ${width}×${height}`);
    await page.screenshot({ path: `qa/home-largest-${width}.png` });
  }
  console.log('An old journey keeps its modes; an iPhone SE at Largest cuts nothing');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser home: all checks passed');
} finally {
  await browser.close();
  close();
}
