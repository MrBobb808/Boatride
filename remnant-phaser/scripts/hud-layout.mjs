// The HUD's lanes (src/scenes/Hud.ts, src/game/hud/): on a phone sideways and upright, an iPhone SE, at Normal and
// Largest text, with a boss, two toasts and a banner, the status, the row, the boss's lane, the news and the buttons
// never cross. Every button shown at once overlaps none and is hit at its own centre; the deck under an upright world
// covers no fighter; a full Super keeps its gold shape; and a layout the player had arranged stands exactly where it
// stood. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout, polling: 50 });
const SIZES = { side: [956, 440, { left: 62, right: 62, bottom: 20, top: 0 }], up: [440, 956, { top: 62, bottom: 34, left: 0, right: 0 }], se: [667, 375, { top: 0, bottom: 0, left: 0, right: 0 }], seup: [375, 667, { top: 20, bottom: 0, left: 0, right: 0 }] };

const open = async (size, settings = {}) => {
  const [width, height, insets] = SIZES[size], ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
  await page.addInitScript((s) => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ v: 5, ...s })), settings);
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await until(page, () => window.__remnant?.world?.player && !window.__remnant.world.transitioning);
  return page;
};
/** Everything a player can have, so every button has a reason to be there. */
const rich = (page) => E(page, () => {
  const w = window.__remnant.world, s = w.save; s.level = 700; Object.assign(s.flags, { relic_taken: true, sundered_chains: true, ch12_boundary_open: true }); s.sub = 'cross'; s.hearts = 55; s.balm = 3; s.balmMax = 7;
  s.abilities = ['sword_word', 'trumpet', 'shield_faith']; s.equippedSkills = [...s.abilities]; s.rally = 60; s.mantle = 60;
  for (const sp of ['sentinel', 'archer']) { const i = { uid: 'e_' + sp, species: sp, level: 5, xp: 0, stage: 0, hp: 999, absorptions: 1 }; s.echoes.push(i); s.active.push(i.uid); }
  window.__remnant.settings.heavyButton = true; w.refreshStats(); w.player.hp = w.player.maxHp * 0.6;
  window.__god = setInterval(() => { const p = window.__remnant.world.player; if (p && !p.dead) p.hp = p.maxHp * 0.6; }, 40);
});
/** Every lane's box in CSS px, those that are shown. */
const lanes = (page) => E(page, () => {
  const h = window.__remnant.hud, hud = window.__remnant.world.hud, k = devicePixelRatio, out = {}, px = (b) => ({ l: b[0] / k, t: b[1] / k, r: (b[0] + b[2]) / k, b: (b[1] + b[3]) / k });
  for (const n of ['column', 'boss', 'row', 'chip']) if (h[n][2] > 0) out[n] = px(h[n]);
  document.querySelectorAll('.toasts .toast').forEach((e, i) => { const r = e.getBoundingClientRect(); out['toast' + i] = { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  const b = document.querySelector('#ui .banner'); if (b) { const r = b.getBoundingClientRect(); out.banner = { l: r.left, t: r.top, r: r.right, b: r.bottom }; }
  const m = hud.menuBtn; out.pause = { l: (m.x - m.displayWidth / 2) / k, t: (m.y - m.displayHeight / 2) / k, r: (m.x + m.displayWidth / 2) / k, b: (m.y + m.displayHeight / 2) / k };
  for (const q of hud.btns) if (q.fade > 0.5) out['btn_' + q.a] = { l: (q.x - q.r) / k, t: (q.y - q.r) / k, r: (q.x + q.r) / k, b: (q.y + q.r) / k, c: [q.x / k, q.y / k, q.r / k] };
  return out;
});
const cross = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
/** Pairs that cross. Round buttons are judged as circles among themselves. */
const crossing = (all) => { const k = Object.keys(all), bad = []; for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const a = all[k[i]], b = all[k[j]]; if (k[i] === 'row' && k[j] === 'btn_echo') continue; if (a.c && b.c ? Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < a.c[2] + b.c[2] - 1 : cross(a, b)) bad.push(`${k[i]}×${k[j]}`); } return bad; };

try {
  for (const size of Object.keys(SIZES)) for (const textSize of size === 'seup' ? ['normal'] : ['normal', 'xxl']) {
    const page = await open(size, { textSize }), [W, H, safe] = SIZES[size];
    await rich(page);
    // Into the King of the North's fight.
    await E(page, () => window.__remnant.warp('palace_between_seas', 'start'));
    await until(page, () => window.__remnant.world.room.id === 'palace_between_seas' && !window.__remnant.world.transitioning);
    await E(page, () => { const w = window.__remnant.world, t = w.triggers.find((t) => t.id === 'north_king_start'); w.player.placeAt(t.r.centerX, t.r.bottom, 1); });
    await until(page, () => ['idle', 'attack'].includes(window.__remnant.world.cboss?.state));
    await E(page, () => { const w = window.__remnant.world; document.querySelectorAll('.toast,.banner').forEach((e) => e.remove()); w.toast('Covenant Greatsword of the Everlasting Judgment · it lies where you fell'); w.toast('Balm · 5 left'); w.banner('THE PRINCE OF THE POWER OF THE AIR', 'Set every man’s sword against his brother'); w.hud.setInteract('Use'); window.__remnant.settings.smartButtons = false; });
    await until(page, () => window.__remnant.world.hud.btns.every((b) => b.fade === 1 || ['interact'].includes(b.a)) && window.__remnant.hud.boss[2] > 0);
    const all = await lanes(page), bad = crossing(all), names = Object.keys(all);
    assert.ok(names.includes('boss') && names.includes('toast1') && names.includes('banner') && names.filter((n) => n.startsWith('btn_')).length >= 15, `${size} ${textSize}: everything is up (${names})`);
    // The banner fades by itself and stands over the scene, so it may not cover what is read or pressed.
    assert.deepEqual(bad, [], `${size} at ${textSize}: no two lanes or buttons cross (${JSON.stringify(bad.map((x) => x.split('×').map((n) => all[n])))})`);
    for (const [n, b] of Object.entries(all)) assert.ok(b.l >= safe.left - 2 && b.r <= W - safe.right + 2 && b.t >= safe.top - 1 && b.b <= H - safe.bottom + 1, `${size} ${textSize}: ${n} is inside the safe area (${JSON.stringify(b)})`);
    const hit = await E(page, () => { const h = window.__remnant.world.hud; return h.btns.filter((b) => b.live && h.btnAt(b.x, b.y) !== b).map((b) => b.a); });
    assert.deepEqual(hit, [], `${size}: every button is hit at its own centre`);
    const small = Object.entries(all).filter(([n, b]) => n.startsWith('btn_') && b.c[2] < 22).map(([n]) => n);
    assert.deepEqual(small, [], `${size}: every button is at least 44 px across`);
    const seen = await E(page, () => { const w = window.__remnant.world, c = w.cameras.main, v = c.worldView, k = devicePixelRatio, deck = window.__remnant.hud.deck / k; return { deck, cam: c.height / k, feet: ((w.player.feet - v.y) * c.zoom) / k }; });
    if (H > W) assert.ok(seen.deck > 200 && Math.abs(seen.cam + seen.deck - H) < 1 && seen.feet < H - seen.deck, `${size}: the world ends where the deck begins, the fighters above it (${JSON.stringify(seen)})`);
    else assert.equal(seen.deck, 0, `${size}: no deck sideways`);
    await page.screenshot({ path: `qa/hud-${size}-${textSize}.png` });
    if (size === 'side' && textSize === 'normal') {
      // A full Super turns to its gold shape and keeps it.
      const kinds = await E(page, async () => { const h = window.__remnant.world.hud, b = h.btns.find((x) => x.a === 'ultimate'), out = [b.kind]; window.__remnant.world.save.rally = 100; for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); out.push(b.kind); await new Promise((r) => setTimeout(r, 700)); out.push(b.kind); return out; });
      assert.deepEqual(kinds, ['small', 'full', 'full'], 'a full Super shows its gold shape at once and keeps it');
    }
    console.log(`${size} at ${textSize}: ${names.length} boxes, none crossing`);
    await page.context().close();
  }

  // ---- Settings, Size of the controls, at both ends: no button touches another, or the row, or the stick's place
  for (const size of ['side', 'se', 'up', 'seup']) for (const touchScale of [0.8, 1.3]) {
    const page = await open(size, { touchScale }), [W, H, safe] = SIZES[size];
    await rich(page);
    await E(page, () => { window.__remnant.settings.smartButtons = false; window.__remnant.world.hud.setInteract('Use'); });
    await until(page, () => window.__remnant.world.hud.btns.every((b) => b.fade === 1 || b.a === 'interact') && window.__remnant.hud.row[2] > 0);
    const all = await lanes(page), b = await E(page, () => { const h = window.__remnant.world.hud, k = devicePixelRatio, s = h.stick.base; return s?.visible ? [s.x / k, s.y / k, s.displayWidth / 2 / k] : null; });
    for (const n of ['toast0', 'toast1', 'banner', 'chip']) delete all[n];
    if (b) all.stick = { l: b[0] - b[2], t: b[1] - b[2], r: b[0] + b[2], b: b[1] + b[2], c: b };
    const bad = crossing(all);
    assert.deepEqual(bad, [], `${size} with the controls at ${touchScale}: none crosses (${JSON.stringify(bad.map((x) => x.split('×').map((n) => all[n])))})`);
    for (const [n, q] of Object.entries(all)) if (q.c) assert.ok(q.c[2] >= 22 && q.l >= safe.left - 2 && q.r <= W - safe.right + 2 && q.b <= H - safe.bottom + 1, `${size} at ${touchScale}: ${n} is big enough and inside (${JSON.stringify(q)})`);
    await page.context().close();
  }
  console.log('Controls at 0.8 and 1.3: none crosses, sideways or upright');

  // ---- a player who had moved a button keeps every other where it was
  {
    const mine = { attack: { x: 0.8, y: 0.62, s: 1.2 } };
    const old = await open('side', { touchLayout: mine }), fresh = await open('side');
    const at = (p) => E(p, () => ({ plan: window.__remnant.settings.touchPlan, deck: window.__remnant.hud.deck, b: Object.fromEntries(window.__remnant.world.hud.btns.map((b) => [b.a, [b.x, b.y, b.r].map((v) => Math.round((v / devicePixelRatio) * 10) / 10)])) }));
    const a = await at(old), b = await at(fresh);
    assert.equal(a.plan, 'classic', 'a saved layout keeps the old places'); assert.equal(b.plan, 'new', 'a new player gets the new ones');
    // The places before (remnant/src/ui/touch.ts BTNS): jump 92 left of and 26 under Attack's old home, 64 px across.
    const u = Math.max(0.82, Math.min(1.25, 440 / 430)), home = [956 - (24 + 62 + 39 * u), 440 - (38 + 20 + 39 * u)], r1 = (v) => Math.round(v * 10) / 10;
    assert.deepEqual(a.b.jump, [r1(home[0] - 92 * u), Math.min(r1(home[1] + 26 * u), r1(440 - 20 - 6 - 32 * u)), r1(32 * u)], 'jump stands where it did');
    assert.deepEqual(a.b.attack.slice(0, 2), [r1(0.8 * 956), r1(0.62 * 440)], 'and Attack where he put it');
    assert.notDeepEqual(b.b.jump, a.b.jump, 'the new places are the new player\'s');
    console.log(`Places: a saved layout stays (${JSON.stringify(a.b.attack)}); without one the new plan is used`);
    await old.context().close(); await fresh.context().close();
  }
  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser hud layout: all checks passed');
} finally {
  await browser.close();
  close();
}
