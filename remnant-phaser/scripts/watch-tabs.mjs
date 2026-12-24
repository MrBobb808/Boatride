// Browser verification of the Watch's five tabs (game/watch/ui.ts): a new watch shows Upgrade, Hero and Ascend; Skills
// comes at Watch level 5 and Daily when gate 1 falls, each told in a line; a watch already begun shows all five. What the
// old seven tabs held is within two taps by touch, by the keys and by a pad (the shadows on Skills' switch, the feats on
// Hero's row); five upgrades stand where three did; and at Largest on a 375x667 phone every tab shows, a whole upgrade
// row shows and nothing is cut. Run after `npm run build`.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const failures = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const frames = (page, n = 3) => E(page, (n) => new Promise((ok) => { const g = window.__remnant.game, at = g.loop.frame + n, f = () => (g.loop.frame >= at ? ok(true) : setTimeout(f, 30)); f(); }), n);
const enter = async (page) => {
  await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title'), null, { timeout: 60000 });
  await page.click('[data-k=title_watch]');
  await page.waitForFunction(() => window.__remnant?.watch?.w && document.querySelector('.wt-tabs'), null, { timeout: 60000 });
};
async function open(options, large = false) {
  const page = await (await browser.newContext(options)).newPage();
  page.on('pageerror', (error) => failures.push(error.message));
  await page.goto(base + '?debug&posts');
  await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title'), null, { timeout: 60000 });
  if (large) await E(page, () => document.documentElement.classList.add('text-xxl'));
  await enter(page);
  return page;
}
const tabs = (page) => E(page, () => [...document.querySelectorAll('.wt-tab')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => b.dataset.k.replace('wt_tab_', '')));
const at = (page) => E(page, () => ({ page: document.querySelector('.wt-panel').dataset.tab, on: document.querySelector('.wt-tab.on').dataset.k.replace('wt_tab_', ''), focus: document.activeElement?.dataset?.k ?? '' }));
/** The news line's words as it changes, over some seconds of the wall. */
const news = (page, secs) => E(page, (secs) => { const s = window.__remnant.watch, t = document.querySelector('.wt-toast'), said = []; for (let i = 0; i < secs * 30; i++) { s.tick(1 / 30); s.ui.tick(1 / 30); if (t.classList.contains('on') && said.at(-1) !== t.textContent) said.push(t.textContent); } return said; }, secs);

try {
  const page = await open({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });

  // ---- a new watch: three tabs, five upgrades in sight, and the other two as he earns them
  assert.deepEqual(await tabs(page), ['up', 'hero', 'ascend'], 'a new watch shows three tabs');
  const rows = await E(page, () => { const foot = document.querySelector('.wt-tabs').getBoundingClientRect().top; return [...document.querySelectorAll('.wt-card')].map((c) => c.getBoundingClientRect()).filter((r) => r.bottom <= foot).map((r) => [Math.round(r.height), Math.round(foot - r.top)]); });
  assert.ok(rows.length >= 5 && rows.every(([h]) => h <= 62), `five whole upgrades, one row each (${JSON.stringify(rows)})`);
  await E(page, () => { const s = window.__remnant.watch; s.w.level = 5; s.changed?.(); });
  const skills = await news(page, 8);
  assert.deepEqual(await tabs(page), ['up', 'skills', 'hero', 'ascend'], 'Skills at Watch level 5');
  assert.ok(skills.includes('Skills is open · learn abilities'), `told in a line (${JSON.stringify(skills)})`);
  assert.ok(await E(page, () => document.querySelector('[data-k=wt_tab_skills]').classList.contains('dot')), 'with a dot until it is opened');
  await E(page, () => { const w = window.__remnant.watch.w; w.best = w.bestEver = 11; });
  const daily = await news(page, 8);
  assert.deepEqual([await tabs(page), daily.includes('Daily is open · quests and chests'), await E(page, () => window.__remnant.watch.w.fresh ?? null)], [['up', 'skills', 'daily', 'hero', 'ascend'], true, null], `Daily when gate 1 falls (${JSON.stringify(daily)})`);

  // ---- two taps to everything the seven tabs held
  await page.click('[data-k=wt_tab_skills]');
  assert.equal((await at(page)).page, 'skills', 'one tap: the abilities');
  assert.ok(!(await E(page, () => document.querySelector('[data-k=wt_tab_skills]').classList.contains('dot'))), 'looked at: no dot');
  await page.click('[data-k=wt_tab_shadows]');
  assert.deepEqual([(await at(page)).page, (await at(page)).on], ['shadows', 'skills'], 'two: the shadows, still under Skills');
  await page.click('[data-k=wt_tab_abilities]');
  assert.equal((await at(page)).page, 'skills', 'and back');
  await page.click('[data-k=wt_tab_hero]');
  const hero = await E(page, () => {
    const c = document.querySelector('[data-k=wt_me]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height - 12).data;
    let lit = 0, left = c.width, right = 0, top = c.height, foot = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const x = (i / 4) % c.width, y = Math.floor(i / 4 / c.width); lit++; left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); foot = Math.max(foot, y); }
    return { lit, left, right, top, foot, numbers: document.querySelectorAll('[data-k=wt_stats] span').length, next: document.querySelectorAll('.wt-list li').length, blades: document.querySelectorAll('.wt-blade').length };
  });
  assert.ok(hero.lit > 500 && hero.top > 2 && hero.foot >= 58 && hero.right - hero.left > 30, `his picture stands on the wall, whole (${JSON.stringify(hero)})`);
  assert.deepEqual([hero.numbers, hero.next], [5, 2], 'five numbers, and the next two things his levels open');
  await page.click('[data-k=wt_next_all]');
  assert.ok((await E(page, () => document.querySelectorAll('.wt-list li').length)) > 8, 'All shows them all');
  await page.click('[data-k=wt_tab_feats]');
  assert.deepEqual([(await at(page)).page, (await at(page)).on], ['feats', 'hero'], "two taps: the feats, still under Hero");
  await page.click('[data-k=wt_feats_back]');
  assert.equal((await at(page)).page, 'hero');
  for (const p of ['shadows', 'feats']) { await E(page, (p) => window.__remnant.watch.ui.show(p), p); assert.equal((await at(page)).page, p, `show('${p}') still works`); }

  // ---- a watch begun before the tabs came one by one shows all five at once, whatever its level
  await E(page, () => { const s = window.__remnant.watch, w = s.w; w.level = 1; w.best = w.bestEver = 1; delete w.fresh; s.persist(); });
  await page.goto(base + '?debug&posts');
  await enter(page);
  assert.equal((await tabs(page)).length, 5, 'a watch already begun: all five');
  await page.context().close();

  // ---- Largest on a small phone, by the keys and a pad
  const small = await open({ viewport: { width: 375, height: 667 } }, true);
  await E(small, () => { const s = window.__remnant.watch, w = s.w; delete w.fresh; w.level = 24; w.coins = 98765; w.up = { attack: 45, health: 45, speed: 20 }; w.essence = { brute: 200 }; s.arm(); s.ui.show('up'); s.ui.refresh(); });
  await frames(small);
  const fit = () => E(small, () => {
    const t = [...document.querySelectorAll('.wt-tab')].map((b) => b.getBoundingClientRect()), over = [...document.querySelectorAll('.wt-hud *, .wt-panel *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || (e.scrollWidth > e.clientWidth + 1 && !['inline', 'contents'].includes(getComputedStyle(e).display))); });
    return { five: t.length === 5 && t.every((r) => r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1), over: over.map((e) => `${e.className || e.tagName}: ${e.textContent.slice(0, 30)}`) };
  });
  const whole = await E(small, () => { const foot = document.querySelector('.wt-tabs').getBoundingClientRect().top; return [...document.querySelectorAll('.wt-card')].filter((c) => c.getBoundingClientRect().bottom <= foot).length; });
  assert.ok(whole >= 1, `a whole upgrade shows at Largest (${whole})`);
  for (const p of ['up', 'skills', 'shadows', 'daily', 'hero', 'feats', 'ascend']) {
    await E(small, (p) => window.__remnant.watch.ui.show(p), p); await frames(small, 2);
    assert.deepEqual(await fit(), { five: true, over: [] }, `${p} at Largest on 375x667: five tabs, nothing cut`);
  }
  // L1/R1 (Q and ] on the keys) step the five, and the pages inside count as their tab.
  const pad = async (button) => {
    await E(small, (b) => { const p = { index: 0, id: 'pad', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === b, value: i === b ? 1 : 0, touched: false })) }; navigator.getGamepads = () => [p]; window.__pad = p; }, button);
    await frames(small, 4);
    await E(small, () => { for (const b of window.__pad.buttons) { b.pressed = false; b.value = 0; } });
    await frames(small, 4);
  };
  await E(small, () => window.__remnant.watch.ui.show('up'));
  const walked = [];
  for (let i = 0; i < 5; i++) { await pad(5); walked.push((await at(small)).page); }
  assert.deepEqual(walked, ['skills', 'daily', 'hero', 'ascend', 'up'], 'R1 steps the five');
  await pad(5);
  await E(small, () => document.querySelector('[data-k=wt_tab_shadows]').focus());
  await pad(0);
  assert.deepEqual(await at(small), { page: 'shadows', on: 'skills', focus: 'wt_tab_shadows' }, 'the pad turns the switch and keeps its place');
  await pad(4);
  assert.equal((await at(small)).page, 'up', 'L1 from the shadows is the tab before Skills');
  await E(small, () => { window.__remnant.watch.ui.show('hero'); document.querySelector('[data-k=wt_tab_feats]').focus(); });
  await small.keyboard.press('Enter'); await frames(small, 2);
  assert.deepEqual([(await at(small)).page, (await at(small)).focus], ['feats', 'wt_feats_back'], 'the keys open the feats, on the way back');
  await small.keyboard.press('Enter'); await frames(small, 2);
  assert.deepEqual([(await at(small)).page, (await at(small)).focus], ['hero', 'wt_tab_feats'], 'and back to its row');
  await small.keyboard.press('KeyQ'); await frames(small, 3);
  assert.equal((await at(small)).page, 'daily', 'Q steps back a tab');
  await small.context().close();
  assert.deepEqual(failures, []);
  console.log('phaser watch tabs: three tabs, then Skills at level 5 and Daily at gate 1, each told; five upgrade rows; the seven old pages within two taps by touch, keys and pad; five tabs at Largest on 375x667 with nothing cut; an older watch shows all five; all checks passed');
} finally {
  await browser.close();
  close();
}
