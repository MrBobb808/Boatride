// Browser verification of the Watch's Ascension in sight (game/watch/ascendTab.ts, ui.ts): the gold way under the stage
// bar says how far the next one is and follows a gate's fall within a second; when it is ready a light stands on the
// wall, the watch is told once, and a gold button opens the Ascend tab (never ascending by itself); the tab shows what it
// asks for, before and after, what stays, the ladder, and takes two taps; "Not yet" folds the button away until a third
// more Seals are on offer; the Ascension is done at the tap and then played out (ascendShow.ts); a pad reaches all of it; and at Largest on a small phone nothing is cut. Run after
// `npm run build`.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const failures = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
// Real frames: a loaded machine draws only a few a second.
const waitFrames = (page, n) => E(page, (n) => new Promise((ok) => { const g = window.__remnant.game, at = g.loop.frame + n, f = () => (g.loop.frame >= at ? ok(true) : setTimeout(f, 30)); f(); }), n);
const ff = (page, secs) => E(page, (secs) => { const w = window.__remnant.watch; for (let i = 0; i < secs * 30; i++) w.tick(1 / 30); }, secs);
const text = (page, k) => E(page, (k) => document.querySelector(`[data-k=${k}]`)?.textContent ?? null, k);
const seen = (page, k) => E(page, (k) => { const e = document.querySelector(`[data-k=${k}]`); return !!e && e.getBoundingClientRect().width > 0; }, k);
async function open(options, large = false) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (error) => failures.push(error.message));
  await page.goto(base + '?debug&posts');
  await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title'), null, { timeout: 60000 });
  if (large) await E(page, () => document.documentElement.classList.add('text-xxl'));
  await page.click('[data-k=title_watch]');
  await page.waitForFunction(() => window.__remnant?.watch?.w && document.querySelector('.wt-tabs'), null, { timeout: 60000 });
  return page;
}

try {
  const page = await open({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });

  // ---- the way there, in sight from the first minute
  const way = () => E(page, () => { const r = document.querySelector('[data-k=wt_rise]'); return { says: r.querySelector('small').textContent, fill: parseFloat(r.querySelector('.track b').style.width), pips: r.querySelectorAll('.pips i').length, ready: r.classList.contains('ready') }; });
  await ff(page, 0.3);
  assert.deepEqual(await way(), { says: 'Ascension at gate 2', fill: 0, pips: 1, ready: false }, 'a fresh watch: the way to gate 2, one gate on it, nothing walked');
  await E(page, () => { const s = window.__remnant.watch, w = s.w; w.level = 12; w.up = { attack: 60, health: 60, speed: 8 }; w.best = 20; s.startStage(20); });
  await ff(page, 0.3);
  const near = await way();
  assert.ok(near.fill === 95 && !near.ready && !(await seen(page, 'wt_rise_go')), `at gate 2 the way is all but walked and no button stands (${JSON.stringify(near)})`);
  // The holder falls: the bar, the light, the news and the button within a second of the wall's time.
  const told = await E(page, () => {
    const s = window.__remnant.watch; s.kills = 0; for (let i = 0; i < 90 && s.foes.every((f) => !f.boss || !f.alive); i++) s.tick(1 / 30);
    const f = s.foes.find((o) => o.alive && o.boss); s.damage(f, 1e12, true, false);
    let t = 0; while (t < 1 && document.querySelector('[data-k=wt_rise_go]').hidden) { s.tick(1 / 30); t += 1 / 30; }
    return { t, stage: s.w.stage, best: s.w.best, call: document.querySelector('.wt-call').textContent, dot: document.querySelector('[data-k=wt_tab_ascend]').classList.contains('dot'), told: s.riseTold };
  });
  assert.ok(told.t < 1 && told.best === 21 && told.call === 'The Watch is Relieved' && told.dot && told.told, `gate 2's fall is told at once (${JSON.stringify(told)})`);
  await page.waitForFunction(() => window.__remnant.watch.riseLight.alpha > 0.2, null, { timeout: 20000 });
  assert.deepEqual(await way(), { says: 'Ready · 3 Seals', fill: 100, pips: 1, ready: true }, 'the way is walked');
  const go = await E(page, () => { const b = document.querySelector('[data-k=wt_rise_go]'), r = b.getBoundingClientRect(); return { says: b.textContent, h: r.height, right: innerWidth - r.right }; });
  assert.ok(go.says === 'Ascend · +3 Seals' && go.h >= 52 && go.right >= 8 && go.right < 30, `a gold button at the wall's right (${JSON.stringify(go)})`);

  // ---- the button opens the tab and never ascends; the tab says what it gives
  await page.click('[data-k=wt_rise_go]');
  await waitFrames(page, 2);
  const tab = await E(page, () => {
    const s = window.__remnant.watch, v = window.__remnant.watchDefs.ascendView(s.w), q = (k) => document.querySelector(`[data-k=${k}]`), rows = [...document.querySelectorAll('.wt-ba .r')].map((r) => [...r.children].map((c) => c.textContent));
    return { asc: s.w.ascensions, on: document.querySelector('.wt-tab.on').dataset.k, head: q('wt_track').querySelector('.wt-h span').textContent, line: q('wt_track').querySelector('p:last-child').textContent, rows, want: [window.__remnant.watchDefs.fmt(v.now.atk), window.__remnant.watchDefs.fmt(v.after.atk)],
      gift: q('wt_gift').textContent, ladder: [...q('wt_ladder').children].map((l) => l.className), tree: !!q('wt_tree_shut') && !q('wt_seals'), go: q('wt_rise_go').hidden, btn: q('wt_ascend').textContent };
  });
  assert.ok(tab.asc === 0 && tab.on === 'wt_tab_ascend' && tab.go, `it opens the Ascend tab and ascends nothing (${JSON.stringify(tab)})`);
  assert.deepEqual([tab.head, tab.line, tab.btn], ['First Ascension', 'Ready. Staying to stage 30 makes it 4 Seals.', 'Ascend for 3 Seals']);
  assert.deepEqual([tab.rows[0][1], tab.rows[0][3], tab.rows[2][1], tab.rows[2][3]], [...tab.want, '0', '3'], `before and after are ascendView's (${JSON.stringify(tab.rows)})`);
  assert.ok(tab.gift.startsWith('Not Weary') && tab.ladder.join() === 'next,,,,,' && tab.tree, `the gift, the ladder and the shut tree (${JSON.stringify(tab)})`);

  // ---- "Not yet": the button folds into the bar until a third more Seals are on offer
  await page.click('[data-k=wt_not_yet]');
  await ff(page, 0.3);
  assert.ok(!(await seen(page, 'wt_rise_go')) && (await way()).ready, 'folded: the bar still says it is ready');
  await E(page, () => { window.__remnant.watch.w.best = 31; });
  await ff(page, 0.3);
  assert.equal(await text(page, 'wt_rise_go'), 'Ascend · +4 Seals', 'a third more Seals: it stands again');
  await E(page, () => { window.__remnant.watch.w.best = 21; });

  // ---- two taps, and the second disarms by itself
  await page.click('[data-k=wt_rise]');
  await page.click('[data-k=wt_ascend]');
  assert.equal(await text(page, 'wt_ascend'), 'Tap again: begin a new watch');
  await page.waitForFunction(() => document.querySelector('[data-k=wt_ascend]')?.textContent === 'Ascend for 3 Seals', null, { timeout: 15000 });
  assert.equal(await E(page, () => window.__remnant.watch.w.ascensions), 0, 'one tap alone ascends nothing');
  await page.click('[data-k=wt_ascend]'); await page.click('[data-k=wt_ascend]');
  // ---- done and saved before anything moves; then it is played out on the wall, once
  const kept = () => E(page, () => { const s = window.__remnant.watch; return { asc: s.w.ascensions, seals: s.w.seals, best: s.w.best, lastBest: s.w.lastBest, seen: s.w.risesSeen, saved: s.save.watch.ascensions }; });
  assert.deepEqual(await kept(), { asc: 1, seals: 3, best: 1, lastBest: 21, seen: 1, saved: 1 }, 'ascended and saved at the tap');
  await page.waitForFunction(() => window.__remnant.watch.rising?.t > 0, null, { timeout: 30000 });
  const at = (t) => E(page, (t) => { const s = window.__remnant.watch; while (s.rising && !s.rising.waiting && s.rising.t < t) s.tick(1 / 60); return { t: s.rising?.t, hushed: document.querySelector('.wt-root').classList.contains('wt-hush'), wings: s.rising?.wings.filter((w) => w.visible).length, up: s.rising && 146 - s.hero.y, lamps: s.wall.lit, wall: s.cameras.main.height / innerHeight, kills: s.kills, verse: document.querySelector('.wt-show .verse')?.textContent, card: !!document.querySelector('.wt-rose') }; }, t);
  const kneel = await at(1.5), held = await kept(), wings = await at(3.2), aloft = await at(4.3), down = await at(5.2);
  assert.ok(kneel.hushed && kneel.verse === '“But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.”Isaiah 40:31 (KJV)' && !kneel.card, `he kneels under the verse, the bar and panel gone (${JSON.stringify(kneel)})`);
  assert.ok(wings.wings >= 2 && wings.up === 0 && aloft.up > 120 && aloft.lamps === 0 && aloft.wall > 0.95 && down.up === 0 && down.lamps === 1 && down.wings === 0, `wings, borne up, down again, a lamp lit (${JSON.stringify([wings, aloft, down])})`);
  await at(6);
  assert.deepEqual(held, await kept(), 'nothing is given twice while it plays');
  const card = await E(page, () => ({ said: document.querySelector('.wt-rose').textContent, focus: document.activeElement?.dataset.k, muted: !!window.__remnant.watch.rising }));
  assert.ok(card.said.startsWith('RenewedThe second watch') && card.said.includes('+3Seals') && card.said.includes('Not Weary') && card.focus === 'wt_rise_done', `the card (${JSON.stringify(card)})`);
  await page.click('[data-k=wt_rise_done]');
  await E(page, () => { const s = window.__remnant.watch; for (let i = 0; i < 60 && s.rising; i++) s.tick(1 / 60); });
  assert.ok(await E(page, () => !window.__remnant.watch.rising && !document.querySelector('.wt-show') && !document.querySelector('.wt-hush')), 'the wall goes on');
  await page.waitForFunction(() => document.querySelector('[data-k=wt_back]'), null, { timeout: 30000 });
  await ff(page, 0.3);
  const after = await E(page, () => { const s = window.__remnant.watch, q = (k) => document.querySelector(`[data-k=${k}]`); return { seals: s.w.seals, stage: s.w.stage, light: s.riseLight.alpha, ascend: !!q('wt_ascend'), go: q('wt_rise_go').hidden, head: q('wt_track').querySelector('.wt-h span').textContent, ladder: [...q('wt_ladder').children].map((l) => l.className), tree: !!q('wt_seals') }; });
  assert.deepEqual(after, { seals: 3, stage: 1, light: 0, ascend: false, go: true, head: 'Second Ascension', ladder: ['got', 'next', '', '', '', ''], tree: true }, `a new watch: no dead button, the next one named, the tree open (${JSON.stringify(after)})`);
  assert.equal((await way()).says, 'Ascension at gate 3');
  await page.click('[data-k=wt_back]');
  assert.equal(await E(page, () => document.querySelector('.wt-tab.on').dataset.k), 'wt_tab_up', 'back to the wall');

  // ---- the welcome card says how near it is
  const away = [];
  for (const best of [8, 24, 31]) {
    await E(page, (best) => { const s = window.__remnant.watch; s.w.best = best; s.ui.welcome(s.awayReport(3600), 3600); }, best);
    away.push(await text(page, 'wt_away_rise'));
    await page.click('[data-k=wt_collect]');
  }
  assert.deepEqual(away, ['Three gates to the next Ascension', 'One gate to the next Ascension', 'Ascension ready']);
  await page.context().close();

  // ---- the show and its cost: skipped, watched and closed in the middle leave the same save; ten leave nothing behind
  const shows = await open({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  const runs = await E(shows, () => {
    const s = window.__remnant.watch, R = window.__remnant, out = {}, D = R.watchDefs, plain = (w) => { const { last, daily, feats, ...rest } = w; return JSON.stringify(rest); };
    s.scene.pause(); delete s.w.fresh; R.settings.reduceFlashes = true;
    let flashes = 0; const cam = s.cameras.main, flash = cam.flash; cam.flash = (...a) => { flashes++; return flash.apply(cam, a); };
    const begin = (n, seen) => { const w = D.newWatch(1); Object.assign(w, { level: 30, ascensions: n, seals: n * 5, best: 70, bestEver: 70, risesSeen: seen }); delete w.fresh; s.w = s.save.watch = w; s.settle(); s.beginAscension(); };
    const end = () => { for (let i = 0; i < 900 && s.rising; i++) s.tick(1 / 30); };
    begin(0, 0); const early = (s.tick(0.1), s.rising.skip(), s.rising.waiting); while (s.rising.t < 1) s.tick(1 / 30); const mid = plain(JSON.parse(JSON.stringify(s.save.watch)));
    s.rising.skip(); out.skip = s.rising.waiting && !early; document.querySelector('[data-k=wt_rise_done]').click(); end(); const skipped = plain(s.w);
    begin(0, 0); end(); out.same = plain(s.w) === skipped && mid === skipped; out.flashes = flashes;
    // Seen three times and no gift in it: the short one, no card.
    begin(8, 5); let t = 0, card = false; while (s.rising) { s.tick(1 / 30); t += 1 / 30; card ||= !!document.querySelector('.wt-rose'); } out.short = t; out.card = card;
    // A gift always plays in full.
    begin(4, 9); out.gift = s.rising.full; s.rising.t = 1; s.rising.skip(); s.rising.close(); end();
    const count = () => [Object.keys(s.textures.list).length, s.children.length];
    begin(8, 9); end(); const first = count();
    for (let i = 0; i < 10; i++) { begin(8 + i, 9); end(); }
    out.count = [first, count()];
    R.settings.reduceFlashes = false; cam.flash = flash;
    return out;
  });
  assert.ok(runs.skip && runs.same && runs.flashes === 0 && runs.short > 2.5 && runs.short < 3.5 && !runs.card && runs.gift, `skipping, watching and leaving give one save; short after three (${JSON.stringify(runs)})`);
  assert.deepEqual(runs.count[1], runs.count[0], 'ten Ascensions leave no sprite and no texture behind');
  // How it shows afterwards: cape, lamps, stone and dawn told apart, and any earned cape worn again.
  const looks = await E(shows, () => { const s = window.__remnant.watch, A = window.__remnant.watchAscension; return { looks: [0, 1, 2, 3, 4, 5, 6, 8, 12].map((n) => Object.values(A.riseLook(n)).join()), worn: s.keys.base }; });
  assert.equal(new Set(looks.looks).size, 9, `each looks different (${looks.looks.join(' ')})`);
  const cape = await E(shows, () => { const s = window.__remnant.watch; s.w.ascensions = 5; s.scene.resume(); s.ui.show('hero'); const q = (k) => document.querySelector(`[data-k=${k}]`); q('wt_look_1').click(); const linen = s.keys.base; q('wt_look_4').click(); const shut = s.keys.base === linen; q('wt_look_3').click(); return { linen, shut, now: s.keys.base, look: s.w.look ?? null, left: s.textures.exists(linen) }; });
  assert.ok(cape.linen.includes('wt-linen') && cape.shut && cape.now.includes('wt-white') && cape.look === null && !cape.left, `an earned cape is worn, a locked one is not (${JSON.stringify(cape)})`);
  await shows.context().close();

  // ---- a pad, at Largest on a small phone: every new control in reach, nothing cut
  const small = await open({ viewport: { width: 375, height: 667 } }, true);
  await E(small, () => { const s = window.__remnant.watch, w = s.w; w.coins = 98765; w.rate = 4321; w.level = 12; w.up = { attack: 60, health: 60 }; w.best = 24; s.startStage(24); });
  await ff(small, 0.4);
  const cut = () => E(small, () => [...document.querySelectorAll('.wt-hud *, .wt-panel *, .wt-rise-go')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')); }).map((e) => `${e.className || e.tagName}: ${e.textContent.slice(0, 30)}`));
  assert.deepEqual(await cut(), [], 'nothing runs off at Largest, the button standing');
  // The Transform key answers the Ascension when no Mantle is due.
  await small.keyboard.press('KeyG');
  await small.waitForFunction(() => document.querySelector('.wt-tab.on').dataset.k === 'wt_tab_ascend', null, { timeout: 15000 });
  await ff(small, 0.3);
  assert.deepEqual(await cut(), [], 'nor on the Ascend tab');
  const reach = new Set();
  await E(small, () => document.querySelector('[data-k=wt_leave]').focus());
  for (let i = 0; i < 40; i++) { reach.add(await E(small, () => document.activeElement?.dataset?.k ?? '')); await small.keyboard.press('ArrowDown'); await waitFrames(small, 1); if (i === 24) await E(small, () => document.querySelector('[data-k=wt_tab_ascend]').focus()); if (i > 24) await small.keyboard.press('ArrowUp'); }
  assert.ok(reach.has('wt_rise') && reach.has('wt_ascend'), `the arrows reach the bar and the button (${[...reach].join()})`);
  await small.context().close();
  assert.deepEqual(failures, []);
  console.log("phaser watch rise: the way to the next Ascension in sight; gate 2's fall tells it within a second, with a light and a button; the tab's numbers, ladder and two taps; the Ascension played out, saved once however it ends, nothing left behind; its capes; Not yet folds it; the welcome card's line; nothing cut at Largest; the arrows reach it; all checks passed");
} finally {
  await browser.close();
  close();
}
