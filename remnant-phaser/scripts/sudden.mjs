// What stands over play and what goes with it (remnant/src/ui/runPage.ts, ui.ts, scenes/Hud.ts). A card that opens by
// itself meets hands still at play: jump is confirm and dodge is back, so the blessing between waves, Take heart, and
// the Horde's level-up and results let the first presses by, and answer once the hands have settled. The button that
// opened the Horde's pause closes it. News said over a card is ordinary news once that card is gone: it waits behind the
// next one, two at most. A timed line goes on its time through a turn of the phone, and none is left over the home
// screen; nor is a boss's bar left when it is over. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const open = async (q, size = { width: 956, height: 440 }) => {
  const page = await (await browser.newContext({ viewport: size })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.goto(`${base}?debug${q}`);
  return page;
};
/** In the page: a key goes down and up the moment `sel` is there (no waiting on this script), three times in all. */
const mash = (page, sel, code) => E(page, ([sel, code]) => new Promise((done) => {
  const key = (t) => window.dispatchEvent(new KeyboardEvent(t, { code, key: code, bubbles: true }));
  const go = () => { if (!document.querySelector(sel)) { setTimeout(go, 10); return; } let n = 0; const tick = () => { key('keydown'); setTimeout(() => key('keyup'), 30); if (++n < 3) setTimeout(tick, 170); else setTimeout(() => done(!!document.querySelector(sel)), 120); }; setTimeout(tick, 170); };
  go();
}), [sel, code]);
/** The hands are still: what the card waits for. */
const settled = (page, sel) => page.waitForFunction((sel) => document.querySelector(sel) && !document.querySelector(sel).closest('.settling'), sel, { timeout: 20000 });

try {
  // ---- the journey's own
  {
    const page = await open('&nostory&autostart');
    await page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
    await page.keyboard.press('KeyA');
    const bless = () => E(page, () => { window.__got = undefined; void window.__remnant.G.ui.choice('Wave 1 cleared', 'Choose one.', [{ label: 'One', sub: 'a' }, { label: 'Two', sub: 'b' }, { label: 'Three', sub: 'c' }], 'blessing').then((i) => { window.__got = i; }); });
    for (const [code, name, want] of [['Escape', 'back', -1], ['Space', 'confirm', 0]]) {
      await bless();
      assert.ok(await mash(page, '[data-k=blessing]', code) && await E(page, () => window.__got === undefined), `a ${name} meant for the fight answers no blessing`);
      await settled(page, '[data-k=blessing]');
      await page.keyboard.press(code);
      await page.waitForFunction(() => window.__got !== undefined, null, { timeout: 5000 });
      assert.equal(await E(page, () => window.__got), want, `settled, ${name} answers it`);
    }
    await E(page, () => window.__remnant.world.offerHeart('gilded_idol'));
    assert.ok(await mash(page, '[data-k=heart]', 'Space') && await E(page, () => window.__remnant.world.save.flags.heart_gilded_idol === undefined), 'nor does a jump take heart, or refuse it');
    await settled(page, '[data-k=heart]'); await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__remnant.world.save.flags.heart_gilded_idol === 'yes', null, { timeout: 5000 });

    // ---- news over a card
    const news = await E(page, async () => {
      const ui = window.__remnant.G.ui, box = document.querySelector('#ui > .toasts'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const list = () => [...box.querySelectorAll('.toast')].map((t) => [t.textContent, t.classList.contains('over'), getComputedStyle(t).display !== 'none']);
      box.querySelectorAll('.toast').forEach((t) => t.remove());
      const card = () => { const e = document.createElement('div'); e.className = 'layer dim'; document.getElementById('ui').append(e); return e; };
      const a = card(); ui.toast('First: over it'); ui.toast('Second: over it'); const over = list();
      a.remove(); const b = card(); await wait(0); const next = list();
      b.remove(); ui.toast('Third: in play'); await wait(0); const after = list();
      box.querySelectorAll('.toast').forEach((t) => t.remove());
      return { over, next, after };
    });
    assert.ok(news.over.length === 2 && news.over.every(([, over, seen]) => over && seen), `news of a card stands over it (${JSON.stringify(news.over)})`);
    assert.ok(news.next.length === 2 && news.next.every(([, over, seen]) => !over && !seen), `the next card opens with none of it on its head (${JSON.stringify(news.next)})`);
    assert.deepEqual(news.after.map(([t, over]) => [t.slice(0, 5), over]), [['Third', false], ['Secon', false]], 'and in play there are two at most, in one look');

    // ---- a timed line, and a boss's bar
    const said = () => E(page, () => document.querySelector('#ui > .caption')?.textContent ?? null);
    await E(page, () => window.__remnant.world.hud.caption('Two doors, and no way back.', 3));
    await page.setViewportSize({ width: 440, height: 956 }); await page.waitForTimeout(700);
    assert.equal(await said(), 'Two doors, and no way back.', 'a turn of the phone does not cut the line short');
    await page.waitForFunction(() => !document.querySelector('#ui > .caption'), null, { timeout: 15000 });
    await page.setViewportSize({ width: 956, height: 440 }); await page.waitForTimeout(700);
    const wide = await E(page, () => { window.__remnant.world.hud.caption('Two doors, and no way back.\n“Stand ye in the ways, and see”\nJeremiah 6:16 (KJV)'); const c = document.querySelector('#ui > .caption'), r = document.createRange(); r.selectNodeContents(c); const q = [...r.getClientRects()]; return [c.getBoundingClientRect().width, Math.max(...q.map((x) => x.right)) - Math.min(...q.map((x) => x.left))]; });
    assert.ok(wide[0] - wide[1] < 40, `its plate is as wide as its words (${wide.map(Math.round)})`);
    const bar = await E(page, async () => {
      const w = window.__remnant.world, h = w.hud, wait = () => new Promise((r) => setTimeout(r, 400));
      Object.defineProperty(w, 'bossView', { configurable: true, get: () => ({ alive: true, state: 'idle', hp: 60, maxHp: 100, poise: 5, maxPoise: 10, ward: false, phaseMarks: [0.5] }) });
      h.bossBar('The Test'); await wait(); const up = h.bossG.visible && h.bossTitle.visible;
      h.bossBar(null); await wait(); const down = !h.bossG.visible && !h.bossTitle.visible;
      delete w.bossView; return [up, down];
    });
    assert.deepEqual(bar, [true, true], 'the bar is drawn while the boss stands, and none of it after');
    await E(page, () => { const w = window.__remnant.world; w.hud.caption('Still speaking.', 60); w.scene.stop('hud'); w.scene.start('title'); });
    await page.waitForSelector('.hm-card', { timeout: 60000 });
    assert.equal(await said(), null, 'nothing said in the world stands over the home screen');
    console.log('The journey: no blessing and no heart is answered by the fight\'s own presses; news keeps to its card and to two; a line goes on time through a turn and with its world; a boss\'s bar goes with the boss');
    await page.context().close();
  }

  // ---- the Horde's
  {
    const page = await open('&horde&nocamp');
    await page.waitForFunction(() => window.__remnant?.horde?.hero, null, { timeout: 60000 });
    await page.keyboard.press('KeyA');
    const H = (f, a) => E(page, f, a);
    await H(() => { const h = window.__remnant.horde; h.hurtHero = () => {}; if (h.overlay) h.closeCard(); h.pendingLevels = 1; h.__took = 0; const chose = h.chose.bind(h); h.chose = (c) => { h.__took++; chose(c); }; });
    const rolls = await H(() => window.__remnant.horde.rerolls);
    assert.ok(await mash(page, '[data-k=hz_level]', 'Space') && await H(() => window.__remnant.horde.__took === 0), 'a dash as the level comes takes no card');
    await H(() => window.__remnant.horde.closeCard()); await H(() => { window.__remnant.horde.pendingLevels = 1; });
    assert.ok(await mash(page, '[data-k=hz_level]', 'KeyR') && await H((n) => window.__remnant.horde.rerolls === n, rolls), 'and the transformation\'s key rerolls none away');
    await settled(page, '[data-k=hz_level]'); await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__remnant.horde.__took === 1 && !window.__remnant.horde.overlay, null, { timeout: 5000 });

    await H(() => { window.__remnant.horde.pendingLevels = 0; });
    await page.waitForTimeout(400); await page.keyboard.press('Tab', { delay: 80 });
    await page.waitForSelector('[data-k=hz_paused]', { timeout: 5000 });
    await page.waitForTimeout(300); await page.keyboard.press('Tab', { delay: 80 });
    await page.waitForFunction(() => !document.querySelector('[data-k=hz_paused]'), null, { timeout: 5000 });
    await page.waitForTimeout(400);
    assert.ok(await H(() => !window.__remnant.horde.overlay), 'the button that opened the pause closes it, once');

    await H(() => { const h = window.__remnant.horde; h.dead = true; h.openResults(false); });
    assert.ok(await mash(page, '[data-k=hz_results]', 'Space'), 'a dash after the fall does not pass the results by');
    await settled(page, '[data-k=hz_results]'); await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('[data-k=hz_results]'), null, { timeout: 10000 });
    console.log('The Horde: neither a dash nor the transformation\'s key answers the level-up or the results until the hands settle; the menu button closes the pause it opened');
    await page.context().close();
  }
  assert.deepEqual(errors, [], 'no page errors');
} finally { await browser.close(); await close(); }
