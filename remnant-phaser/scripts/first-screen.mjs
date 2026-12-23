// The first screen's script stays small (NEXT_PLAN A3): the home screen loads Phaser, Boot and Title; the journey,
// the Horde and the Watch come in their own chunks, and the menus' styles with them. Run after `npm run build`.
// `node scripts/first-screen.mjs --measure` also times the home screen on a throttled 4G profile (not run in CI).
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

// Phaser alone is about 1.37 MB minified; the game's own share is held to what it measured when the rooms and the menus'
// styles left the first screen (22 December 2026), and 10 KB: a new thing there pays for itself.
const BUDGET = 2_280_000;
const dist = resolve('dist');
const html = await readFile(resolve(dist, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<(?:script[^>]*src|link[^>]*rel="modulepreload"[^>]*href)="([^"]+\.js)"/g)].map((m) => m[1].replace(/^.*?assets\//, 'assets/'));
const styles = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+\.css)"/g)].map((m) => m[1].replace(/^.*?assets\//, 'assets/'));
let bytes = 0, css = 0;
for (const s of new Set(scripts)) bytes += (await stat(resolve(dist, s))).size;
for (const s of new Set(styles)) css += (await stat(resolve(dist, s))).size;
bytes += css;
const lazy = (await readdir(resolve(dist, 'assets'))).filter((f) => /^(World|Horde|Watch|Hud)-.*\.js$/.test(f));
const fail = (m) => { console.error('FAIL', m); process.exit(1); };
console.log(`first screen: ${(bytes / 1e6).toFixed(3)} MB in ${new Set(scripts).size} script(s) and ${(css / 1e3).toFixed(1)} KB of styles; lazy scene chunks: ${lazy.length}`);
if (!scripts.length) fail('no entry script found in index.html');
if (!styles.length) fail('no entry stylesheet found in index.html');
if (bytes > BUDGET) fail(`the first screen is ${bytes} bytes, over the ${BUDGET} budget: load the new code on demand (src/game/scenes.ts)`);
if (lazy.length < 4) fail(`World, Hud, Horde and Watch must each be their own chunk, found ${lazy.join(', ') || 'none'}`);

if (process.argv.includes('--measure')) {
  const { chromium } = await import('playwright');
  const { serve } = await import('./serve.mjs');
  const { base, close } = await serve();
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  // Chrome DevTools' "Fast 4G": 9 Mbit/s down, 1.5 up, 60 ms.
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 });
  const t0 = Date.now();
  await page.goto(base + '?fresh', { waitUntil: 'commit' });
  const paint = await page.evaluate(() => new Promise((r) => { const e = performance.getEntriesByName('first-contentful-paint')[0]; if (e) r(e.startTime); else new PerformanceObserver((l) => r(l.getEntries()[0].startTime)).observe({ type: 'paint', buffered: true }); }));
  await page.waitForSelector('[data-k^="title_"]', { timeout: 120000 });
  console.log(`throttled 4G: first paint ${Math.round(paint)} ms, home screen ${Date.now() - t0} ms`);
  await browser.close(); close();
}
console.log('first-screen OK');
