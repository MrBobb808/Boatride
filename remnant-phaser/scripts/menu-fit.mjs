// Every page of the pause menu, held to the same measure on every screen it is read on: the six sections always in
// sight, every control big enough for a thumb, nothing off the screen or cut, the page's one gold button in reach
// without scrolling and one scrolling area each, and no raw number anywhere on them. The stalls the same. With a level
// 700 save full of long names, and with a new one. Run after `npm run build`.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { enrich } from './rich-save.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const KIND = ['character', 'equipment', 'skills', 'abilities', 'moves'];
const PAGES = [...['', 'tz_', 'ur_', 'bk_'].flatMap((p) => KIND.map((k) => p + k)), 'psalms', 'quests', 'map', 'chapters', 'modes', 'echoes', 'imprints', 'items', 'gear', 'crafting', 'store', 'lore', 'bestiary', 'valor', 'progression', 'codex',
  'set_sound', 'set_display', 'set_controls', 'set_access', 'set_game', 'system'];
const STALLS = { merchant: ['store', 'sell'], smith: ['temper', 'dismantle', 'imprint', 'reforge', 'forge'] };
// Sizes in CSS px, with the insets of an iPhone 18 Pro (island at one side) and an iPhone SE.
const SCREENS = [['land', 956, 440, [0, 62, 20, 62]], ['up', 440, 956, [62, 0, 34, 0]], ['se', 667, 375, [0, 0, 0, 0]], ['seup', 375, 667, [20, 0, 0, 0]]];

const measure = ([page, stall]) => {
  // As it stands, not as it arrives (the page fades in over 120 ms).
  document.getAnimations().forEach((a) => { try { a.finish(); } catch {} });
  const root = document.querySelector('#ui .menu'), W = innerWidth, H = innerHeight, bad = [], cs = (e) => getComputedStyle(e);
  const box = (e) => e.getBoundingClientRect(), seen = (e) => { const b = box(e); return b.width > 0 && b.height > 0; }, name = (e) => e.dataset.k || e.className || e.tagName;
  const inside = (b) => b.left >= -1 && b.top >= -1 && b.right <= W + 1 && b.bottom <= H + 1;
  const secs = [...root.querySelectorAll('.sec')];
  if (!stall) if (secs.length !== 6 || !secs.every((e) => inside(box(e)))) bad.push(`sections: ${secs.length}, all in sight ${secs.every((e) => inside(box(e)))}`);
  if (!inside(box(root.querySelector(stall ? '[data-k=shop_leave]' : '[data-k=menu_resume]')))) bad.push('the way out is off the screen');
  const tabs = [...root.querySelectorAll('.tab')];
  for (const [i, t] of tabs.entries()) { const b = box(t), l = box(t.querySelector('span')); if (!inside(b)) bad.push(`tab off: ${name(t)}`); if (tabs[i + 1] && l.right > box(tabs[i + 1].querySelector('span')).left - 2) bad.push(`tab labels touch: ${name(t)}`); }
  const small = [...root.querySelectorAll('[data-nav]')].filter((e) => { const b = box(e); return seen(e) && (b.width < 43.5 || b.height < 43.5); });
  if (small.length) bad.push(`under 44 px: ${small.slice(0, 4).map((e) => `${name(e)} ${Math.round(box(e).width)}x${Math.round(box(e).height)}`)}`);
  for (const e of root.querySelectorAll('.menu-body *')) {
    const b = box(e); if (!seen(e)) continue;
    if (b.right > W + 1 || b.left < -1) { bad.push(`off the side: ${name(e)}`); break; }
    if (!e.children.length && e.textContent.trim() && cs(e).overflow !== 'visible' && e.scrollWidth > e.clientWidth + 2) bad.push(`cut: ${e.textContent.trim().slice(0, 30)}`);
  }
  const scrolls = [...root.querySelectorAll('.menu-body, .menu-body *')].filter((e) => /auto|scroll/.test(cs(e).overflowY) && e.scrollHeight > e.clientHeight + 2);
  const most = root.querySelector('.pg.eq') && root.matches('.big') ? 2 : 1;
  if (scrolls.length > most) bad.push(`${scrolls.length} scrolling areas: ${scrolls.map(name)}`);
  // What does not scroll is not cut at the bottom either (a dock never scrolls, so it must fit).
  const body = box(root.querySelector('.menu-body'));
  for (const e of root.querySelectorAll('.menu-body :is(.dock, .dock .act, .note, .side)')) if (seen(e) && !scrolls.some((s) => s.contains(e)) && box(e).bottom > body.bottom + 1) bad.push(`below the page: ${name(e)} by ${Math.round(box(e).bottom - body.bottom)}`);
  // What does not fit in it waits behind Details.
  for (const e of root.querySelectorAll('.dock .mid')) if (seen(e) && e.scrollHeight > e.clientHeight + 3 && ![...e.parentElement.querySelectorAll('.act .btn')].some((b) => b.textContent === 'Details')) bad.push(`the dock's text does not fit, by ${e.scrollHeight - e.clientHeight}`);
  const gold = [...root.querySelectorAll('.menu-body .btn.go')].filter(seen);
  if (gold.length > 1) bad.push(`${gold.length} gold buttons`);
  if (gold.some((e) => !inside(box(e)))) bad.push('the gold button is off the screen');
  for (const e of root.querySelectorAll('.menu-body button')) if (seen(e) && e.scrollWidth > e.clientWidth + 1) { bad.push(`wider than its button: ${e.textContent.trim().slice(0, 30)}`); break; }
  // (The game's version is a date and a time, 2026.12.22.0631, and its build two hashes, phaser-9ae16248-dffa036a28.)
  const text = root.querySelector('.menu-body').innerText.replace(/\b\d{4}\.\d\d\.\d\d\.\d{4}\b|\bphaser-[\da-f]+-[\da-f]+\b/g, ''), raw = [...(text.match(/\d+\.\d{3,}/g) ?? []), ...(text.match(/(?<![\d,.])\d{5,}/g) ?? []), ...(text.match(/NaN|undefined|Infinity/g) ?? [])];
  if (raw.length) bad.push(`raw numbers: ${raw.slice(0, 4)}`);
  return bad;
};

const wrong = [], errors = [];
let n = 0;
try {
  for (const save of ['late', 'new']) for (const [name, width, height, safe] of SCREENS) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }), page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '?debug&nostory&autostart&fresh');
    const ready = () => page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
    await ready();
    if (save === 'late') { await enrich(page); await page.goto(base + '?debug&nostory&autostart'); await ready(); }
    await page.addStyleTag({ content: `:root{--sat:${safe[0]}px!important;--sar:${safe[1]}px!important;--sab:${safe[2]}px!important;--sal:${safe[3]}px!important}` });
    await page.touchscreen.tap(width / 2, 60);
    for (const size of ['normal', 'xxl']) {
      await page.evaluate((s) => { document.documentElement.classList.toggle('text-xxl', s === 'xxl'); window.__remnant.G.ui.openMenu('quests'); dispatchEvent(new Event('resize')); }, size);
      await page.waitForTimeout(250);
      const look = async (t, stall) => {
        await page.waitForTimeout(160);
        const bad = await page.evaluate(measure, [t, stall]);
        n++;
        if (bad.length) { wrong.push(`${save} ${name} ${size} ${t}: ${bad.join('; ')}`); if (process.env.SHOT) await page.screenshot({ path: `qa/fit-${save}-${name}-${size}-${t}.png` }); }
      };
      for (const t of PAGES) { await page.evaluate((t) => window.__remnant.G.ui.openMenu(t), t); await look(t, false); }
      await page.evaluate(() => document.querySelector('[data-k=menu_resume]').click()); await page.waitForTimeout(250);
      for (const [kind, tabs] of Object.entries(STALLS)) {
        await page.evaluate((k) => window.__remnant.G.ui.openShop(k), kind);
        for (const t of tabs) { await page.evaluate((t) => document.querySelector(`[data-k=shop_${t}]`).click(), t); await look('shop_' + t, true); }
        await page.evaluate(() => document.querySelector('[data-k=shop_leave]').click()); await page.waitForTimeout(100);
      }
    }
    await ctx.close();
  }
  console.log(`${n} pages measured`);
  assert.deepEqual(wrong, [], `every page keeps to the measure:\n${wrong.join('\n')}`);
  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser menu fit: all checks passed');
} finally { await browser.close(); close(); }
