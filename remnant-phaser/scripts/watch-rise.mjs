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
  // The battle is seen whole behind the bar with the button standing (a browser once left a strip of it out, unpainted).
  await waitFrames(page, 3);
  const strip = await E(page, async (png) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = img.width; c.height = img.height; g.drawImage(img, 0, 0);
    // (Left of the bar, from the top of the screen to the wall: what is not painted is clear in the picture.)
    const k = img.width / innerWidth, d = g.getImageData(Math.round(3 * k), 0, 1, Math.round(300 * k)).data; let blank = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 255) blank++;
    return [blank, d.length / 4];
  }, (await page.screenshot()).toString('base64'));
  assert.equal(strip[0], 0, `nothing of the battle is left unpainted on the Ascend tab (${strip})`);
  // Two quick taps are one; the second must come after what it says could be read.
  const twice = await E(page, () => { const b = document.querySelector('[data-k=wt_ascend]'); b.click(); b.click(); return [b.textContent, window.__remnant.watch.w.ascensions]; });
  assert.deepEqual(twice, ['Tap again: begin a new watch', 0], 'a double tap does not ascend');
  await page.waitForTimeout(400);
  await page.click('[data-k=wt_ascend]');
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
    const s = window.__remnant.watch, R = window.__remnant, out = {}, D = R.watchDefs, plain = (w) => { const { last, daily, feats, ...rest } = w; return JSON.stringify(rest); }, A0 = (i) => Object.values(R.watchAscension.RELICS)[i];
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
    // Begun while a holder's fall is played: its prize goes with it, and a relic's news waits for the wall. A cape he
    // chose before gives way to the one just earned (the fifth brings one), and stays when none is.
    begin(2, 9); end(); s.w.stage = 30; s.w.paid = []; s.startStage(30); for (let i = 0; i < 5; i++) s.tick(1 / 30);
    s.damage(s.foes.find((f) => f.boss && f.alive), 1e18, true, false); for (let i = 0; i < 40; i++) s.tick(1 / 30);
    out.prize = [s.prize.img.visible]; s.w.best = 70; s.w.look = 1; s.beginAscension(); out.prize.push(s.prize.img.visible); s.ui.toast('before'); s.relicWon({ relic: A0(0), rank: 1, first: true }); out.waits = document.querySelector('.wt-toast').textContent; end(); out.stays = [s.w.ascensions, s.w.look ?? null];
    s.w.best = 70; s.beginAscension(); end(); out.newest = [s.w.ascensions, s.w.look ?? null];
    begin(4, 9); out.gift = s.rising.full; s.rising.t = 1; s.rising.skip(); s.rising.close(); end();
    const count = () => [Object.keys(s.textures.list).length, s.children.length];
    begin(8, 9); end(); const first = count();
    for (let i = 0; i < 10; i++) { begin(8 + i, 9); end(); }
    out.count = [first, count()];
    R.settings.reduceFlashes = false; cam.flash = flash;
    return out;
  });
  assert.ok(runs.skip && runs.same && runs.flashes === 0 && runs.short > 2.5 && runs.short < 3.5 && !runs.card && runs.gift, `skipping, watching and leaving give one save; short after three (${JSON.stringify(runs)})`);
  assert.deepEqual([runs.prize, runs.waits, runs.stays, runs.newest], [[true, false], 'before', [4, 1], [5, null]], `begun in a holder's fall, nothing of it stays over the show; the newest cape is worn when it is earned (${JSON.stringify(runs)})`);
  assert.deepEqual(runs.count[1], runs.count[0], 'ten Ascensions leave no sprite and no texture behind');
  // How it shows afterwards: cape, lamps, stone and dawn told apart, and any earned cape worn again.
  const looks = await E(shows, () => { const s = window.__remnant.watch, A = window.__remnant.watchAscension; return { looks: [0, 1, 2, 3, 4, 5, 6, 8, 12].map((n) => Object.values(A.riseLook(n)).join()), worn: s.keys.base }; });
  assert.equal(new Set(looks.looks).size, 9, `each looks different (${looks.looks.join(' ')})`);
  const cape = await E(shows, () => { const s = window.__remnant.watch; s.w.ascensions = 5; s.scene.resume(); s.ui.show('hero'); const q = (k) => document.querySelector(`[data-k=${k}]`); q('wt_look_1').click(); const linen = s.keys.base; q('wt_look_4').click(); const shut = s.keys.base === linen; q('wt_look_3').click(); return { linen, shut, now: s.keys.base, look: s.w.look ?? null, left: s.textures.exists(linen) }; });
  assert.ok(cape.linen.includes('wt-linen') && cape.shut && cape.now.includes('wt-white') && cape.look === null && !cape.left, `an earned cape is worn, a locked one is not (${JSON.stringify(cape)})`);
  // ---- the gifts: each at its number and not before
  const gifts = await E(shows, () => {
    const s = window.__remnant.watch, R = window.__remnant, D = R.watchDefs, out = {};
    s.scene.pause(); R.settings.reduceFlashes = true;
    const at = (n, more = {}) => { const w = D.newWatch(1); Object.assign(w, { level: 12, ascensions: n, best: 40, bestEver: 80, lastBest: 80, risesSeen: 9 }, more); delete w.fresh; s.w = s.save.watch = w; s.settle(); s.wearyGate = 0; s.tirzah?.destroy(); s.tirzah = null; return w; };
    const run = (secs) => { for (let i = 0; i < secs * 30; i++) s.tick(1 / 30); };
    // Not Weary: a deadly blow, before and after; once a gate.
    const down = () => { s.hp = 1; s.hurt(1e9); const knee = s.kneelT > 0; run(0.9); return { knee, up: s.fallen <= 0, hp: s.hp / D.watchStats(s.w).maxHp, safe: s.safeT > 0, auto: s.w.auto }; };
    at(0, { stage: 23 }); s.startStage(23); out.weak = down(); at(1, { stage: 23 }); s.startStage(23); out.weary = down(); out.twice = down();
    // The Known Road: four foes, ten foes' pay.
    const pay = (n) => { const w = at(n, { level: 60, up: { attack: 120, health: 120 } }); s.startStage(23); const xp = () => { let t = w.xp; for (let l = 60; l < w.level; l++) t += D.watchXpNext(l); return t; }, need = s.need, c0 = w.coins, x0 = xp(), k0 = w.tally?.kills ?? 0; let t = 0; while (w.stage === 23 && t < 120) { s.tick(1 / 30); t += 1 / 30; } return { need, coins: (w.coins - c0) / D.watchStats(w).coinMult, xp: xp() - x0, kills: (w.tally?.kills ?? 0) - k0, essence: Object.values(w.essence ?? {}).reduce((a, b) => a + b, 0), t }; };
    out.slow = pay(1); out.road = pay(2);
    out.edge = [69, 70, 20].map((n) => D.killsFor(s.w, n));
    // Tobiah: off until asked, and he spends only on upgrades.
    let w = at(3, { coins: 1e6, seals: 9 }); run(2.2); out.idle = Object.keys(w.up).length; s.ui.show('up'); document.querySelector('[data-k=wt_autobuy]').click(); run(3.2); out.bought = Object.values(w.up).reduce((a, b) => a + b, 0); out.kept = [w.seals, w.skills ? Object.keys(w.skills).length : 0];
    at(2); s.ui.show('up'); out.noSwitch = !document.querySelector('[data-k=wt_autobuy]');
    // Tirzah and the chains.
    const watchFor = (n) => { at(n, { stage: 3, up: { health: 60 } }); s.startStage(3); let hauled = 0; for (let i = 0; i < 1500; i++) { s.tick(1 / 30); if (s.haul) hauled++; } return { arrows: s.tirzah?.tally.landed ?? 0, hauled }; };
    out.three = watchFor(3); out.four = watchFor(4); out.five = watchFor(5);
    // Live against away, at half the pace, at 0, 2 and 4.
    out.rates = [0, 2, 4].map((n) => { const w = at(n, { stage: 15, up: { attack: 40, health: 40, speed: 20 }, lastBest: 34 }); s.startStage(15); const a = s.awayReport(480); run(240); return { climb: +((a.to - 15) / Math.max(1, w.stage - 15)).toFixed(2), coins: +(a.coins / w.coins).toFixed(2) }; });
    R.settings.reduceFlashes = false; s.scene.resume();
    return out;
  });
  assert.ok(!gifts.weak.knee && gifts.weary.knee && gifts.weary.up && Math.abs(gifts.weary.hp - 0.5) < 0.06 && gifts.weary.safe && gifts.weary.auto && !gifts.twice.knee && !gifts.twice.up, 'Not Weary: from the first Ascension, once a gate');
  assert.ok(gifts.slow.need === 10 && gifts.road.need === 4 && gifts.road.kills === 10 && gifts.road.essence === gifts.slow.essence && Math.abs(gifts.road.coins / gifts.slow.coins - 1) < 0.01 && Math.abs(gifts.road.xp / gifts.slow.xp - 1) < 0.01 && gifts.road.t < gifts.slow.t * 0.75, 'the Known Road: four foes, the same pay, sooner');
  assert.deepEqual(gifts.edge, [4, 10, 10], 'known up to ten below the last best, and a holder is one all the same');
  assert.ok(gifts.idle === 0 && gifts.bought >= 3 && gifts.bought <= 4 && gifts.kept.join() === '9,0' && gifts.noSwitch, "Tobiah's Count: off until asked, upgrades only");
  assert.ok(!gifts.three.arrows && !gifts.three.hauled && gifts.four.arrows > 15 && !gifts.four.hauled && gifts.five.hauled > 10, 'Tirzah at the fourth, the chains at the fifth');
  assert.ok(gifts.rates.every((r) => r.climb > 0.6 && r.climb < 1.3 && r.coins > 0.4 && r.coins < 1.3), `live and away stay together (${JSON.stringify(gifts.rates)})`);
  await shows.context().close();

  // ---- Reduce motion: the whole screen from the first frame, and still the whole of it when the phone is turned
  const calm = await open({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' });
  const share = () => E(calm, () => { const s = window.__remnant.watch, c = s.cameras.main; return [c.width / s.scale.width, c.height / s.scale.height].map((v) => +v.toFixed(2)); });
  await E(calm, () => { const s = window.__remnant.watch; s.scene.pause(); delete s.w.fresh; s.w.best = 21; s.beginAscension(); s.tick(1 / 30); });
  const upright = await share();
  await calm.setViewportSize({ width: 852, height: 393 });
  await calm.waitForFunction(() => window.__remnant.watch.scale.width > window.__remnant.watch.scale.height, null, { timeout: 20000 });
  await waitFrames(calm, 2);
  assert.deepEqual([upright, await share()], [[1, 1], [1, 1]], 'turned in the middle of it, the show keeps the whole screen');
  // Left in the middle of a fight and opened again, nothing of that fight (or of an older welcome) is carried in.
  await E(calm, () => { const s = window.__remnant.watch; while (s.rising) { s.rising.skip(); document.querySelector('[data-k=wt_rise_done]')?.click(); s.tick(1 / 30); } s.scene.resume(); s.startStage(2); s.engaged = s.foes[0]; s.foes[0].alive = true; s.shot = { clip: 'b1', t: 0, dur: 9, hitAt: 1, hit: false, mult: 1, target: s.foes[0] }; s.fallen = 1; s.awayRelics.push({ relic: Object.values(window.__remnant.watchAscension.RELICS)[0], rank: 1, first: true }); window.old = s.hero; s.scene.restart(); });
  await calm.waitForFunction(() => window.__remnant.watch.hero !== window.old && window.__remnant.watch.w, null, { timeout: 30000 });
  assert.deepEqual(await E(calm, () => { const s = window.__remnant.watch; return [s.engaged && s.foes.includes(s.engaged), s.shot?.dur === 9, s.fallen > 0, s.awayRelics.length].map((v) => v || 0); }), [0, 0, 0, 0], 'a new visit begins clean');
  await calm.context().close();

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
  console.log("phaser watch rise: the way to the next Ascension in sight; gate 2's fall tells it within a second, with a light and a button; the tab's numbers, ladder and two taps; the Ascension played out, saved once however it ends, nothing left behind; its capes; the five gifts, each at its number; Not yet folds it; the welcome card's line; nothing cut at Largest; the arrows reach it; all checks passed");
} finally {
  await browser.close();
  close();
}
