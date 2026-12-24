// What a press on a phone must not do by accident, and what must never cover what: the finger that opens the command wheel
// lifts and the wheel stays; a key listened for is forgotten when its page is left; news stands on the head of a page and
// never on what it asks, and news from before the page waits behind it; the notice that pages moved is a line of the page;
// a card is over everything on the page under it; and with the largest text on an iPhone SE an ability still says what it
// does, a lesson and a hint stand clear of the status, the wheel's names keep to their slices, and the Horde's three
// gifts are seen at once, and the Watch's bar keeps to its half. Run after `npm run build`.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { enrich } from './rich-save.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const phone = async (width, height, textSize = 'normal', q = '&nostory&autostart') => {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((t) => { if (!localStorage.getItem('remnant-phaser.settings.v1')) localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ v: 5, textSize: t })); }, textSize);
  const ready = () => page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  await page.goto(base + '?debug&nostory&autostart&fresh'); await ready();
  await enrich(page);
  await page.goto(base + '?debug' + q);
  if (q.includes('autostart')) { await ready(); await page.touchscreen.tap(width / 2, 60); }
  return { page, E: (f, a) => page.evaluate(f, a), ctx };
};
const wheel = (E) => E(() => { const h = window.__remnant.world.hud; return { open: h.wheelOpen, names: h.wheelOpen ? h.wheelItems.map((i) => i.label) : [] }; });

try {
  { // ---- a phone held sideways
    const { page, E, ctx } = await phone(956, 440);
    await page.waitForFunction(() => window.__remnant.world.hud.btns.some((b) => b.a === 'echo' && b.fade > 0.9), null, { timeout: 15000 });
    const cdp = await ctx.newCDPSession(page), at = await E(() => { const b = window.__remnant.world.hud.btns.find((x) => x.a === 'echo'); return { x: b.x / devicePixelRatio, y: b.y / devicePixelRatio }; });
    const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [] });
    const named = (name) => E((n) => { const i = window.__remnant.world.hud.wheelItems.find((x) => x.label === n); return { x: i.t.x / devicePixelRatio, y: i.t.y / devicePixelRatio }; }, name);
    for (const ms of [40, 400]) {
      await touch('touchStart', at); await page.waitForTimeout(ms);
      await page.waitForFunction(() => window.__remnant.world.hud.wheelOpen, null, { timeout: 5000 });
      await touch('touchEnd'); await page.waitForTimeout(200);
      assert.ok((await wheel(E)).open, `a ${ms} ms tap on the Echo button leaves the wheel open`);
      const s = await named('Stance'); await page.touchscreen.tap(s.x, s.y); await page.waitForTimeout(150);
      assert.ok((await wheel(E)).names.includes('Defensive'), 'and the next tap turns its page');
      await page.touchscreen.tap(4, 220); await page.waitForTimeout(150); await page.touchscreen.tap(4, 220); await page.waitForTimeout(150);
      assert.ok(!(await wheel(E)).open, 'a tap outside goes back, then closes it');
    }
    // Held and slid onto a slice, it is picked as the finger lifts.
    await touch('touchStart', at); await page.waitForFunction(() => window.__remnant.world.hud.wheelOpen);
    const st = await named('Stance'); await touch('touchMove', st); await page.waitForTimeout(60); await touch('touchEnd'); await page.waitForTimeout(200);
    assert.ok((await wheel(E)).names.includes('Defensive'), 'held and slid onto a slice, the slice is picked');
    await E(() => window.__remnant.world.hud.closeWheel());
    console.log('Wheel: a tap opens it and it stays; tap, or hold and slide, chooses');

    // ---- the notice that pages moved, and news
    const over = (sel) => E((sel) => { document.getAnimations().forEach((a) => { try { a.finish(); } catch {} });
      const seen = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, a = [...document.querySelectorAll(sel)].filter(seen).map((e) => e.getBoundingClientRect());
      const page = [...document.querySelectorAll('.menu-body :is(.btn, .kr, .nm, .fig, h1, h2, .st, .kseg, p)')].filter((e) => seen(e) && !e.closest('.moved')).map((e) => [e.className || e.tagName, e.getBoundingClientRect()]);
      return { n: a.length, hits: a.flatMap((r) => page.filter(([, b]) => b.left < r.right - 1 && b.right > r.left + 1 && b.top < r.bottom - 1 && b.bottom > r.top + 1).map(([k]) => k)) }; }, sel);
    for (const [w, h] of [[956, 440], [440, 956]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400);
      await E(() => { delete window.__remnant.world.save.flags.menu_moved; window.__remnant.world.toast('7 Psalms from bosses you have beaten'); window.__remnant.G.ui.openMenu('character'); }); await page.waitForTimeout(250);
      const old = await over('.toast'), line = await over('.moved');
      assert.deepEqual([old.n, line.n, line.hits], [0, 1, []], `news from before waits, and the notice covers nothing (${JSON.stringify({ old, line })})`);
      await page.click('[data-k=moved_close]'); await page.waitForTimeout(80);
      assert.equal((await over('.moved')).n, 0, 'Close puts the notice away');
      for (const t of ['character', 'equipment', 'modes']) {
        await E((t) => { window.__remnant.G.ui.openMenu(t); window.__remnant.world.toast('Better: +9.3% Ability power is now +11.2% Ability power'); }, t); await page.waitForTimeout(200);
        const news = await over('.toast'); assert.deepEqual(news, { n: 1, hits: [] }, `on ${t} the news covers nothing the page says (${JSON.stringify(news)})`);
      }
      await page.screenshot({ path: `qa/menu-care-news-${w}.png` });
      await page.click('[data-k=menu_resume]'); await page.waitForTimeout(700);
      assert.ok(await E(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.startsWith('7 Psalms') && t.getBoundingClientRect().height > 0)), 'closed, the news from before is read');
      await page.waitForTimeout(3600);
    }
    await page.setViewportSize({ width: 956, height: 440 }); await page.waitForTimeout(300);
    console.log('News: on the head of the page, never on what it asks; what came before waits; the notice is a line of the page');

    // ---- a key listened for, and the page left
    const keys = () => E(() => JSON.parse(localStorage.getItem('remnant-phaser.settings.v1')).keys ?? null);
    for (const [k, leave] of [['kb_attack', 'menu_resume'], ['kb_jump', 'tab_set_sound']]) {
      await E(() => window.__remnant.G.ui.openMenu('set_controls')); await page.waitForTimeout(260);
      const was = JSON.stringify(await keys());
      await E((k) => document.querySelector(`[data-k=${k}]`).click(), k);
      assert.equal(await E((k) => document.querySelector(`[data-k=${k}]`).textContent, k), 'Press a key');
      await E((k) => document.querySelector(`[data-k=${k}]`).click(), leave); await page.waitForTimeout(200);
      await page.keyboard.press('KeyD'); await page.waitForTimeout(80);
      assert.equal(JSON.stringify(await keys()), was, `the page left, the next key is bound to nothing (${k})`);
      if (leave !== 'menu_resume') { await E(() => window.__remnant.G.ui.openMenu('set_controls')); await page.waitForTimeout(60); assert.notEqual(await E((k) => document.querySelector(`[data-k=${k}]`).textContent, k), 'Press a key'); await E(() => document.querySelector('[data-k=menu_resume]').click()); }
      await page.waitForTimeout(200);
    }
    console.log('Keys: leaving Controls stops the listening');
    await ctx.close();
  }

  { // ---- an iPhone SE held sideways, the largest text
    const { page, E, ctx } = await phone(667, 375, 'xxl');
    const top = (k) => E((k) => { const card = document.querySelector(`[data-k=${k}]`); return [...card.querySelectorAll('header h2, header button, .in button, .in .kv2 > :first-child')].filter((e) => { const b = e.getBoundingClientRect(), i = card.querySelector('.in').getBoundingClientRect(); return e.closest('header') || (b.top >= i.top && b.bottom <= i.bottom); }).map((e) => { const b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return [e.textContent.slice(0, 24), card.contains(hit)]; }); }, k);
    await E(() => window.__remnant.G.ui.openMenu('character')); await page.waitForTimeout(250);
    for (const [open, k] of [['hero_pick', 'hero_choice'], ['all_numbers', null]]) {
      await E((o) => (document.querySelector(`[data-k=${o}]`) ?? [...document.querySelectorAll('.menu-body .btn')].find((b) => b.textContent === 'All numbers')).click(), open); await page.waitForTimeout(150);
      const card = k ?? await E(() => document.querySelector('.layer.dim .kcard').dataset.k), list = await top(card);
      assert.ok(list.length > 2 && list.every(([, over]) => over), `nothing of the page shows through a card (${JSON.stringify(list)})`);
      await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    }
    for (const t of ['abilities', 'ur_abilities']) {
      await E((t) => window.__remnant.G.ui.openMenu(t), t); await page.waitForTimeout(200);
      await E(() => [...document.querySelectorAll('.menu .dock .btn')].find((b) => b.textContent === 'Details').click()); await page.waitForTimeout(150);
      const says = await E(() => document.querySelector('.layer.dim .kcard .in').textContent);
      assert.ok(says.length > 60 && /energy/.test(says), `Details says what an ability does (${t}: ${says.slice(0, 80)})`);
      await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    }
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    // The wheel: every picture, name and state inside its own slice.
    await E(() => { const s = window.__remnant.world.save; for (const sp of ['brute', 'lion']) s.echoes.push({ uid: 'x_' + sp, species: sp, level: 35, xp: 0, stage: 2, hp: 999, absorptions: 2 }); });
    for (const p of ['main', 'squad', 'orders', 'heroes', 'choose']) {
      const out = await E((p) => { const h = window.__remnant.world.hud, w = h.wheel; h.openWheel(p); const n = w.items.length, half = Math.PI / n + 0.03, bad = [];
        w.items.forEach((it, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; for (const o of [it.i, it.t, it.s]) if (o) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = o.x - w.cx + sx * o.displayWidth * 0.4, y = o.y - w.cy + sy * o.displayHeight * 0.4, d = Math.hypot(x, y); let off = Math.abs(Math.atan2(y, x) - a) % (Math.PI * 2); if (off > Math.PI) off = Math.PI * 2 - off; if (d < w.inner || d > w.outer || off > half) { bad.push(it.label); break; } } });
        const px = Math.min(...w.items.map((i) => parseFloat(i.t.style.fontSize))) / devicePixelRatio; return { bad, px }; }, p);
      await page.waitForTimeout(80); await page.screenshot({ path: `qa/menu-care-wheel-${p}.png` }); await E(() => window.__remnant.world.hud.closeWheel());
      assert.ok(!out.bad.length && out.px >= 12, `the ${p} wheel's names keep to their slices, none under 12 px (${JSON.stringify(out)})`);
    }
    // In play: a hint and a lesson against the status, the room's name and a banner.
    await E(() => { const u = window.__remnant.G.ui; u.hint('A loft far overhead. A stronger leap might reach it.'); u.banner('The Market of Hearthward', 'The Ashen Village'); }); await page.waitForTimeout(700);
    const lanes = await E(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }, h = window.__remnant.hud, k = devicePixelRatio, c = h.column.map((v) => v / k); return { hint: r(document.querySelector('.hint')), banner: r(document.querySelector('.banner')), status: [c[0], c[1], c[0] + c[2], c[1] + c[3]] }; });
    const apart = (a, b) => a[0] >= b[2] - 1 || a[2] <= b[0] + 1 || a[1] >= b[3] - 1 || a[3] <= b[1] + 1;
    assert.ok(apart(lanes.hint, lanes.banner) && apart(lanes.hint, lanes.status) && apart(lanes.banner, lanes.status), `a hint stands clear of the status and the banner (${JSON.stringify(lanes)})`);
    await page.screenshot({ path: 'qa/menu-care-lanes.png' });
    console.log('Largest text on an SE: cards are whole, abilities say what they do, the wheel and the lanes hold');
    await ctx.close();
  }

  { // ---- the Horde's gifts on the same phone
    const { page, E, ctx } = await phone(667, 375, 'xxl', '&horde&nocamp');
    await page.waitForFunction(() => window.__remnant?.horde?.hero, null, { timeout: 60000 }); await page.waitForTimeout(500);
    for (let i = 0; i < 4; i++) {
      await E(() => { const h = window.__remnant.horde; h.hurtHero = () => {}; if (!h.overlay) h.pendingLevels = 1; });
      await page.waitForSelector('.hz-card', { timeout: 15000 }); await page.waitForTimeout(250);
      const gifts = await E(() => { const box = document.querySelector('.kcard.bare > .in').getBoundingClientRect(); return [...document.querySelectorAll('.hz-card')].map((c) => { const n = c.querySelector('.hd b').getBoundingClientRect(), d = c.querySelector('.does').getBoundingClientRect(); return { name: c.querySelector('.hd b').textContent, seen: n.bottom <= box.bottom + 1 && d.bottom <= box.bottom + 1 }; }); });
      assert.ok(gifts.length === 3 && gifts.every((g) => g.seen), `all three gifts and what they do are in view (${JSON.stringify(gifts)})`);
      if (!i) await page.screenshot({ path: 'qa/menu-care-gifts.png' });
      await E(() => document.querySelector('.hz-card').click()); await page.waitForTimeout(250);
    }
    console.log('Horde: three gifts seen at once');
    await ctx.close();
  }
  for (const size of ['normal', 'xxl']) { // ---- the Watch in half of that screen: the bar keeps to its side, and nothing on it or on the tabs is cut
    const { page, E, ctx } = await phone(667, 375, size, '&watch');
    if (!(await page.waitForFunction(() => window.__remnant?.watch?.w, null, { timeout: 8000 }).catch(() => null))) { await page.click('[data-k=title_watch]'); await page.waitForFunction(() => window.__remnant?.watch?.w && document.querySelector('.wt-tabs'), null, { timeout: 60000 }); }
    // The title he wears is whole in its box: the box is as wide as the longest line it may show asks for.
    const title = async () => { await page.click('[data-k=wt_tab_hero]'); await page.locator('[data-k=wt_tab_feats]').first().click(); return E(() => { const s = document.querySelector('[data-k=wt_title]'), c = s.cloneNode(true); c.style.cssText = 'flex:none;width:auto;position:absolute;visibility:hidden'; s.parentElement.append(c); const need = c.offsetWidth; c.remove(); return { need, has: s.offsetWidth, titles: s.options.length, says: s.options[0].text }; }); };
    const untitled = await title();
    await E(() => { const sc = window.__remnant.watch, w = sc.w; Object.assign(w, { level: 120, up: { attack: 200, health: 200, speed: 100, crit: 80, regen: 25 }, coins: 8.4e12 }); sc.startStage(95); }); await page.waitForTimeout(1500);
    const half = await E(() => { const at = document.querySelector('.wt-panel').getBoundingClientRect().left, cam = window.__remnant.watch.cameras.main, hud = document.querySelector('.wt-hud').getBoundingClientRect();
      const cut = [...document.querySelectorAll('.wt-statline b, .wt-tab span, .wt-coins')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), out = [...document.querySelectorAll('.wt-hud *')].filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().right > at + 0.5).map((e) => e.textContent.slice(0, 20));
      out.push(...[...document.querySelectorAll('.wt-skillbar > *, .wt-tab')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.textContent));
      return { cut, out, top: Math.round(cam.y / devicePixelRatio - hud.top), low: Math.round((cam.y + cam.height) / devicePixelRatio - innerHeight), wide: Math.round(cam.width / devicePixelRatio - at) }; });
    assert.ok(!half.cut.length && !half.out.length && half.top <= 1 && half.low <= 1 && Math.abs(half.wide) <= 1, `the Watch's bar keeps to its half with whole figures, the wall behind it down to the foot (${size}: ${JSON.stringify(half)})`);
    await page.screenshot({ path: `qa/menu-care-watch-${size}.png` });
    await E(() => { const w = window.__remnant.watch.w; w.tally = { ...w.tally, kills: 1e6, stages: 1e4, casts: 1e4, buys: 1e4, gates: 250, elites: 2500 }; w.ascensions = 15; w.level = 150; w.shadows = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((k) => [k, { lv: 1 }])); });
    await page.waitForFunction(() => (window.__remnant.watch.w.feats ?? []).length > 20, null, { timeout: 15000 });
    const titled = await title();
    assert.ok(untitled.titles === 1 && titled.titles > 20 && [untitled, titled].every((t) => t.need <= t.has), `the title box shows its line whole, with no feat and with any title (${size}: ${JSON.stringify({ untitled, titled })})`);
    await ctx.close();
  }
  console.log('Watch: sideways on an SE the bar, the figures and the tabs are whole');
  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser menu care: all checks passed');
} finally { await browser.close(); close(); }
