// The Horde between runs (src/game/horde/board.ts, scenes/Horde.ts; NEXT_PLAN.md D1). A first run starts at once; a
// run leaves embers and the results say so; the next run opens at the camp, where embers buy the board (a rank costs
// more than the last, and a full board is about 40% stronger, never several times); hardships open at a best stage of 3
// and pay more embers; the Long Night ends, held, when its fifth monarch falls; and the board's gifts reach the run.
// The events won on the way are kept, and enough of one is a deed that opens a relic to begin a run with; today's
// Horde deals everyone the same events.
// Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout });
const ready = (page) => until(page, () => window.__remnant?.horde?.hero?.sprite && window.__remnant.game.scene.isActive('horde'));

try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.goto(base + '?debug&horde&fresh');
  await ready(page);

  // ---- a first run starts at once, and leaving it pays embers
  assert.ok(await E(page, () => !window.__remnant.horde.overlay), 'a first run begins without the camp');
  const first = await E(page, () => { const h = window.__remnant.horde; h.kills = 400; h.stage = 3; h.openPause(); return { hp: h.maxHp, dmg: h.dmgMult, redraws: h.rerolls }; });
  await page.click('[data-k=hz_leave]');
  await page.waitForSelector('[data-k=hz_embers]');
  const paid = await E(page, () => ({ line: document.querySelector('[data-k=hz_embers]').textContent, embers: window.__remnant.horde.save.horde.embers, best: window.__remnant.horde.save.horde.best }));
  assert.ok(paid.embers === 56 && /\+56 ?56 to spend/.test(paid.line) && paid.best === 3, `400 foes and stage 3 leave 56 embers, and the card says so (${JSON.stringify(paid)})`);
  console.log(`Run: ${paid.line}`);

  // ---- the next run opens at the camp: the board
  await page.click('[data-k=hz_again]');
  await page.waitForSelector('[data-k=hz_begin]');
  await E(page, () => { window.__remnant.horde.save.horde.embers = 2000; });
  await page.click('[data-k=hz_board_might]'); // closes nothing: the camp redraws
  await page.waitForFunction(() => /rank 1 of 5/.test(document.querySelector('[data-k=hz_board_might]').getAttribute('aria-label')));
  const one = await E(page, () => ({ embers: window.__remnant.horde.save.horde.embers, text: document.querySelector('[data-k=hz_board_might]').getAttribute('aria-label') }));
  assert.ok(one.embers === 1970 && /60 embers/.test(one.text), `the first rank costs 30 and the next 60 (${JSON.stringify(one)})`);
  // Buy the whole board.
  for (let guard = 0; guard < 40; guard++) {
    const k = await E(page, () => [...document.querySelectorAll('[data-k^=hz_board_]')].find((b) => !b.disabled)?.dataset.k ?? null);
    if (!k) break;
    await page.click(`[data-k=${k}]`);
    await page.waitForTimeout(40);
  }
  const full = await E(page, () => { const h = window.__remnant.horde.save.horde; return { board: h.board, spent: 2000 - h.embers, muts: !!document.querySelector('[data-k=hz_mut_iron]') }; });
  assert.deepEqual(full.board, { might: 5, vigor: 5, haste: 3, reach: 3, redraw: 2, banish: 2, headstart: 3 }, 'every track fills to its cap and no further');
  assert.ok(full.spent > 1500 && full.spent < 2000, `the whole board costs many runs' embers (${full.spent})`);
  assert.ok(full.muts, 'hardships are offered from a best stage of 3');

  // ---- hardships and the Long Night, then Begin: the board's gifts and the hardships reach the run
  await page.click('[data-k=hz_muts]'); // the hardships are folded until one is chosen
  await page.click('[data-k=hz_mut_iron]');
  await page.waitForFunction(() => document.querySelector('[data-k=hz_mut_iron]').getAttribute('aria-checked') === 'true');
  await page.click('[data-k=hz_mut_frail]');
  await page.waitForFunction(() => document.querySelector('[data-k=hz_mut_frail]').getAttribute('aria-checked') === 'true');
  await page.click('[data-k=hz_mode_night]');
  await page.waitForFunction(() => document.querySelector('[data-k=hz_mode_night]').classList.contains('primary'));
  await page.screenshot({ path: 'qa/horde-camp.png' });
  const fits = await E(page, () => { const p = document.querySelector('[data-k=hz_camp] .fpage'), g = document.querySelector('[data-k=hz_begin]').getBoundingClientRect(); return p.scrollWidth <= innerWidth + 1 && g.bottom <= innerHeight; });
  assert.ok(fits, 'the camp fits a phone upright');
  await page.click('[data-k=hz_begin]');
  await until(page, () => !window.__remnant.horde.overlay || document.querySelector('[data-k=hz_level]'));
  const run = await E(page, () => { const h = window.__remnant.horde; return { hp: h.maxHp, dmg: h.dmgMult, redraws: h.rerolls, banishes: h.banishes, levels: h.pendingLevels + (document.querySelector('[data-k=hz_level]') ? 1 : 0), night: h.night, muts: h.muts, foeHp: h.foeHp }; });
  const power = (run.dmg / first.dmg) * (run.hp / 0.7 / first.hp) / 0.94; // damage × health ÷ cooldown, the hardship set aside
  assert.ok(Math.abs(run.dmg / first.dmg - 1.2) < 0.001 && Math.abs(run.hp / first.hp - 1.3 * 0.7) < 0.02, `a full board gives +20% damage and +30% health; Thin Mail takes 30% (${(run.dmg / first.dmg).toFixed(2)}, ${(run.hp / first.hp).toFixed(2)})`);
  assert.ok(power > 1.3 && power < 2, `a full board is stronger, never several times (×${power.toFixed(2)})`);
  assert.ok(run.redraws === 5 && run.banishes === 5 && run.levels === 3 && run.night && run.muts.join() === 'iron,frail', `redraws, banishes, the early levels, the Night and the hardships are in the run (${JSON.stringify(run)})`);
  console.log(`Camp: the board filled for ${full.spent} embers; a full board is ×${power.toFixed(2)}; Iron Host and Thin Mail chosen; the Long Night begun`);

  // ---- the Long Night ends, held, when its fifth monarch falls; hardships and the Night multiply the embers
  await E(page, () => { const h = window.__remnant.horde; if (h.overlay) h.closeCard(); h.pendingLevels = 0; h.hp = h.maxHp = 1e9; h.kills = 400; h.startStage(5); h.stageT = 1e4; });
  await until(page, () => window.__remnant.horde.boss, null, 30000);
  // Struck until it falls: no one blow carries a monarch past a phase's turn, so the first leaves it standing.
  await until(page, () => { const h = window.__remnant.horde; if (!h.boss) return true; h.pendingLevels = 0; if (h.overlay) h.closeCard(); h.bossHit(h.boss.x, h.boss.y, 999, 1e9); return false; });
  await page.waitForFunction(() => document.querySelector('[data-k=hz_results] h2')?.textContent === 'The Night is held' || (window.__remnant.horde.pendingLevels = 0, window.__remnant.horde.overlay && document.querySelector('[data-k=hz_level]') && (window.__remnant.horde.closeCard(), false)), null, { timeout: 60000 });
  const night = await E(page, () => ({ line: document.querySelector('[data-k=hz_embers]').parentElement.textContent, nights: window.__remnant.horde.save.horde.nights, won: window.__remnant.horde.embersWon, kills: window.__remnant.horde.kills }));
  const want = Math.round((night.kills / 20 + 4 * 12 + 5 * 4) * 1.6 * 1.5);
  assert.ok(night.nights === 1 && night.won === want && /Night held/.test(night.line), `the Night is held and pays ×1.6 for two hardships and ×1.5 for the end (${JSON.stringify(night)}, want ${want})`);
  await page.screenshot({ path: 'qa/horde-night.png' });
  console.log(`The Long Night: held at stage 5; ${night.line}`);

  // ---- today's Horde: the date's hardship, and the first run of the day is the ranked one
  const today = async () => {
    await page.goto(base + '?debug&horde');
    await ready(page);
    await page.waitForSelector('[data-k=hz_mode_day]');
    await page.click('[data-k=hz_mode_day]');
    await page.waitForFunction(() => document.querySelector('[data-k=hz_mode_day]').classList.contains('primary'));
    const label = await E(page, () => document.querySelector('[data-k=hz_mode_day]').textContent);
    await page.click('[data-k=hz_begin]');
    await until(page, () => !document.querySelector('[data-k=hz_begin]'));
    const run = await E(page, () => { const h = window.__remnant.horde; if (h.overlay) h.closeCard(); h.pendingLevels = 0; return { muts: h.muts, daily: h.daily }; });
    await E(page, () => { const h = window.__remnant.horde; h.kills = 222; h.stage = 3; h.openPause(); });
    await page.click('[data-k=hz_leave]');
    await page.waitForSelector('[data-k=hz_day_said]');
    return { label, run, said: await E(page, () => document.querySelector('[data-k=hz_day_said]').textContent), rec: await E(page, () => window.__remnant.horde.save.horde), runs: await E(page, () => window.__remnant.horde.save.flags.day_horde_runs) };
  };
  const t1 = await today();
  assert.ok(/Ranked: one run/.test(t1.label) && t1.run.daily && t1.run.muts.length === 1, `today's Horde has one hardship chosen by the date (${JSON.stringify(t1.run)}, ${t1.label})`);
  assert.ok(/ranked run/.test(t1.said) && t1.rec.dayBest?.stage === 3 && t1.runs === 1, `its first run is today's ranked one, and the Day counts it (${t1.said})`);
  const t2 = await today();
  assert.ok(/Practice/.test(t2.label) && /practice/.test(t2.said) && t2.rec.dayBest.stage === 3 && t2.runs === 1, `a second run today is practice and changes nothing (${t2.said})`);
  console.log(`Today's Horde: ${t1.label.match(/Horde(.*?),/)[1]}; the first run was ranked, the second practice`);

  // ---- today's stages hold the same events for everyone: twice today the same, and not what another run is dealt
  const dealtFor = async (mode) => {
    await page.goto(base + '?debug&horde');
    await ready(page);
    await page.waitForSelector(`[data-k=hz_mode_${mode}]`);
    await page.click(`[data-k=hz_mode_${mode}]`);
    await page.waitForFunction((m) => document.querySelector(`[data-k=hz_mode_${m}]`).classList.contains('primary'), mode);
    await page.click('[data-k=hz_begin]');
    await until(page, () => !document.querySelector('[data-k=hz_begin]'));
    return E(page, () => { const e = window.__remnant.horde.event, first = JSON.stringify(e.plan), all = []; for (let n = 1; n <= 9; n++) { e.stage(n); all.push({ ...e.plan }); } return { seed: e.seed, first, all }; });
  };
  const d1 = await dealtFor('day'), d2 = await dealtFor('day'), r1 = await dealtFor('endless'), r2 = await dealtFor('endless');
  assert.ok(/^day:\d{4}-\d\d-\d\d$/.test(d1.seed) && d1.first === JSON.stringify(d1.all[0]), `the date seeds today's events from the first stage (${d1.seed})`);
  assert.deepEqual(d1, d2, 'the same events, at the same moments and bearings, every time today');
  assert.ok(r1.seed !== r2.seed && JSON.stringify(r1.all) !== JSON.stringify(r2.all) && JSON.stringify(r1.all) !== JSON.stringify(d1.all), 'any other run is dealt its own');
  console.log(`Events: today ${d1.all.slice(0, 3).map((p) => p.id).join(', ')}, the same twice; other runs their own`);

  // ---- deeds: events are kept with the run, and the third of a kind opens a relic to begin with
  const camp = async () => { await page.goto(base + '?debug&horde'); await ready(page); await page.waitForSelector('[data-k=hz_begin]'); };
  const bankWith = async (won, embers = 0) => {
    await E(page, ([won, embers]) => { const h = window.__remnant.horde; if (h.overlay) h.closeCard(); h.pendingLevels = 0; Object.assign(h.event.won, won); h.eventEmbers = embers; h.kills = 0; h.stage = 1; h.openPause(); }, [won, embers]);
    await page.click('[data-k=hz_leave]');
    await page.waitForSelector('[data-k=hz_embers]');
    return E(page, () => ({ won: window.__remnant.horde.embersWon, line: document.querySelector('[data-k=hz_embers]').parentElement.textContent, said: document.querySelector('[data-k=hz_deed_done]')?.textContent ?? '', events: { ...window.__remnant.horde.save.horde.events }, stats: document.querySelector('[data-k=hz_results] .tk').textContent }));
  };
  await camp();
  const shut = await E(page, () => [...document.querySelectorAll('[data-k^=hz_deed_]')].map((b) => [b.disabled, b.textContent]));
  assert.ok(shut.length === 3 && shut.every(([off, text]) => off && /0 of 3/.test(text)), `three deeds, none done yet (${JSON.stringify(shut)})`);
  await page.click('[data-k=hz_begin]');
  const b1 = await bankWith({ shrine: 2, caravan: 1 }, 8);
  assert.ok(b1.events.shrine === 2 && b1.events.caravan === 1 && !b1.events.brazier && b1.said === '' && b1.won === Math.round(4 * 1.6) + 8 && /8 of them the caravans/.test(b1.line) && /altars 2, caravans 1/.test(b1.stats), `the run's events and the caravan's embers are banked and said, the caravan's not multiplied (${JSON.stringify(b1)})`);
  await camp();
  await page.click('[data-k=hz_begin]');
  await E(page, () => { window.__remnant.horde.save.horde.embers = 12345; });
  const b2 = await bankWith({ shrine: 1 }, 1050);
  assert.ok(/ 1,050 of them the caravans'/.test(b2.line) && /\+1,05\d13,40\d to spend/.test(b2.line), `embers print with separators (${b2.line})`);
  assert.ok(b2.events.shrine === 3 && /Hallowed Ground/.test(b2.said), `the third altar is a deed, and the card says what it opens (${b2.said})`);
  await camp();
  await page.click('[data-k=hz_deed_shrine]');
  await page.waitForFunction(() => document.querySelector('[data-k=hz_deed_shrine]').getAttribute('aria-pressed') === 'true');
  assert.ok(await E(page, () => document.querySelector('[data-k=hz_deed_caravan]').disabled && document.querySelector('[data-k=hz_camp] .fpage').scrollWidth <= innerWidth), 'only a finished deed can be chosen, and the camp still fits');
  await E(page, () => document.querySelector('[data-k=hz_deed_shrine]').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'qa/horde-deeds.png' });
  await page.click('[data-k=hz_begin]');
  await until(page, () => !document.querySelector('[data-k=hz_begin]'));
  const withRelic = await E(page, () => { const h = window.__remnant.horde; return { lv: h.arsenal.level('hallowed'), relics: h.arsenal.relics() }; });
  assert.deepEqual(withRelic, { lv: 1, relics: ['hallowed'] }, 'the run begins with Hallowed Ground at its first level, in one of its four places');
  await camp();
  await page.click('[data-k=hz_deed_shrine]');
  await page.waitForFunction(() => document.querySelector('[data-k=hz_deed_shrine]').getAttribute('aria-pressed') === 'false');
  await page.click('[data-k=hz_begin]');
  await until(page, () => !document.querySelector('[data-k=hz_begin]'));
  assert.equal(await E(page, () => window.__remnant.horde.arsenal.relics().length), 0, 'chosen again it is put back, and the run begins without it');
  console.log(`Deeds: ${b2.said}; chosen, the run began with it, and put back, without`);

  // ---- the strongest of the four heroes sets the foes' health as it does the run's, whoever is in play
  const kitted = async (str) => {
    await E(page, (str) => {
      const s = JSON.parse(localStorage.getItem('remnant-phaser.save.v2')), stats = { vit: 5, str, agi: 5, end: 5, res: 5, wis: 5 };
      s.playableHero = 'uri'; s.kits = { uri: { level: s.level, xp: 0, statPoints: 0, skillPoints: 0, stats, skills: {}, equipment: {} } };
      localStorage.setItem('remnant-phaser.save.v2', JSON.stringify(s));
    }, str);
    await page.goto(base + '?debug&horde&nocamp'); await ready(page);
    return E(page, () => { const h = window.__remnant.horde, of = Object.fromEntries(['elior', 'tirzah', 'uri', 'barak'].map((id) => [id, h.power(id)])); return { of, run: h.runPower, foe: h.foeHp, hero: h.heroId }; });
  };
  const plain = await kitted(5), strong = await kitted(200);
  assert.ok(strong.hero === 'uri' && strong.of.uri > 1.5 * Math.max(strong.of.elior, strong.of.tirzah), `Uri is the strongest by far (${JSON.stringify(strong)})`);
  assert.equal(strong.run, strong.of.uri, 'the run is measured by him');
  assert.ok(Math.abs(strong.foe / plain.foe - Math.pow(strong.run / plain.run, 0.6)) < 1e-6 && strong.foe > plain.foe * 1.2, `and its foes stand up to him (${plain.foe.toFixed(1)} to ${strong.foe.toFixed(1)})`);
  console.log(`Strength: a strong Uri's run meets foes of ×${(strong.foe / plain.foe).toFixed(2)} the health`);

  // ---- a damaged record is repaired
  const fixed = await E(page, () => {
    const s = JSON.parse(localStorage.getItem('remnant-phaser.save.v2'));
    s.horde.embers = -5; s.horde.board = { might: 99, nonsense: 3 }; s.horde.muts = 'all'; s.horde.mode = 7; s.horde.events = { shrine: 'x', caravan: 4.6, brazier: -2, nonsense: 9 }; s.horde.start = 'hallowed';
    localStorage.setItem('remnant-phaser.save.v2', JSON.stringify(s));
    return true;
  });
  void fixed;
  await page.goto(base + '?debug&horde');
  await ready(page);
  const rec = await E(page, () => window.__remnant.horde.save.horde);
  assert.ok(rec.embers === 0 && rec.board.might === 5 && !('nonsense' in rec.board) && rec.muts.length === 0 && rec.mode === 'endless' && JSON.stringify(rec.events) === '{"caravan":4}' && !('start' in rec), `odd amounts are repaired, never refused (${JSON.stringify(rec)})`);

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser horde board: all checks passed');
} finally {
  await browser.close();
  close();
}
