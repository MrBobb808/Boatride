// The Watch's pacing (POLISH_PLAN §19 phase 3, G12; src/game/watch/balance.ts): a plain player played through on the
// live wall's stage model. Prints the first upgrades' waits, each gate's time and each Ascension against the last, and
// checks them against the idle-economy skill's targets: the first Ascension within ten model minutes, each of twelve at
// most ×1.6 the one before, the best stage never falling. Then the numbers under them: no best stage pays fewer Seals
// than the old rule did, and an Ascension never asks for more than stage 60. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const t = (s) => s < 120 ? `${s.toFixed(1)} s` : s < 7200 ? `${(s / 60).toFixed(1)} min` : s < 172800 ? `${(s / 3600).toFixed(1)} h` : `${(s / 86400).toFixed(1)} d`;
try {
  const page = await browser.newPage();
  await page.goto(base + '?debug&posts');
  await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title'), null, { timeout: 60000 });
  await page.click('[data-k=title_watch]');
  await page.waitForFunction(() => window.__remnant?.watchPace, null, { timeout: 30000 });
  const p = await page.evaluate(() => window.__remnant.watchPace(12));
  console.log('First upgrades, seconds apart:', p.firstBuys.map((s) => s.toFixed(1)).join(', '));
  console.log('Gates (first run):', p.gates.map((s, g) => (s != null ? `${g}: ${t(s)}` : null)).filter(Boolean).join(' · '));
  for (const [i, r] of p.runs.entries()) console.log(`Ascension ${i + 1}: ${t(r.secs)}, best stage ${r.best}, ${r.seals} Seals, ×${r.vsPrev} the one before`);
  if (process.argv.includes('--report')) process.exit(0);
  // The skill's targets: the first upgrades in seconds; each Ascension only a little longer than the last.
  // The model buys at the end of each stage, so the first ten come in bursts: their average wait is the measure.
  const tenth = p.firstBuys.reduce((a, b) => a + b, 0), each = tenth / p.firstBuys.length;
  console.log(`The first ten upgrades: ${t(tenth)} in all, ${each.toFixed(1)} s each on average`);
  assert.ok(each <= 10, `the first upgrades come seconds apart (${each.toFixed(1)} s each on average)`);
  assert.ok(p.runs[0].secs < 600, `the first Ascension comes within ten model minutes (${t(p.runs[0].secs)})`);
  assert.equal(p.runs.length, 12, 'twelve Ascensions played through');
  const climb = p.runs.map((r) => r.best);
  assert.ok(climb.every((b, i) => i === 0 || b >= climb[i - 1]) && climb[climb.length - 1] > climb[0] + 40, `each Ascension reaches as far or further (${climb})`);
  const later = p.runs.slice(1).map((r) => r.vsPrev);
  assert.ok(later.every((v) => v <= 1.6), `each Ascension takes at most ×1.6 the one before (${later})`);
  console.log(`Twelve Ascensions: ${t(p.runs.reduce((a, r) => a + r.secs, 0))} of model time`);
  // ---- the Seals and the stage each Ascension asks for
  const rule = await page.evaluate(() => {
    const D = window.__remnant.watchDefs, old = (b) => (b < 60 ? 0 : Math.floor(Math.sqrt(b - 59) * 3)), out = { less: [], falls: [], at: [], pays: {} };
    for (let b = 1; b <= 400; b++) { if (D.sealsFor(b) < old(b)) out.less.push(b); if (b > 1 && D.sealsFor(b) < D.sealsFor(b - 1)) out.falls.push(b); }
    for (const b of [20, 21, 31, 41, 51, 60, 70, 90]) out.pays[b] = D.sealsFor(b);
    // Every Ascension from 0 to 20, with the Forced March (each new watch begins further on) at every rank.
    for (let n = 0; n <= 20; n++) for (let march = 0; march <= 4; march++) {
      const w = { ...D.newWatch(), ascensions: n, tree: { march } }, at = D.readyAt(w);
      if (at < 1 + 10 * march + 10 || at > 60) out.at.push([n, march, at]);
    }
    return out;
  });
  assert.deepEqual([rule.less, rule.falls, rule.at], [[], [], []], `no best stage pays less than it did, more is never less, and an Ascension asks for ten stages past the start and never past 60 (${JSON.stringify(rule)})`);
  assert.deepEqual(rule.pays, { 20: 0, 21: 3, 31: 4, 41: 5, 51: 6, 60: 7, 70: 9, 90: 16 }, `the Seals by best stage (${JSON.stringify(rule.pays)})`);
  console.log('phaser watch pace: all checks passed');
} finally {
  await browser.close();
  close();
}
