// One hero at a time wears a piece, and the Equipment page says who: a piece on Uri says so on Elior's page and its
// button asks to take it; Equip best never takes one, puts on the strongest free piece, and Undo puts the old one back;
// a locked piece is not swapped. Run after `npm run build`.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
page.on('pageerror', (e) => errors.push(e.message));
const E = (fn, arg) => page.evaluate(fn, arg);
const until = (fn, arg, timeout = 20000) => page.waitForFunction(fn, arg, { timeout }).catch((e) => { throw Error(`${e.message}\n${fn}\n${errors.join('\n')}`); });
const click = async (k) => { await page.click(`[data-k="${k}"]`); await page.waitForTimeout(60); };
const text = (k) => E((k) => document.querySelector(`[data-k="${k}"]`)?.textContent, k);

try {
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await until(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, 60000);
  await E(() => {
    const R = window.__remnant, w = R.world, s = w.save;
    for (const [uid, plus, lootPower] of [['g_uri', 9, 900], ['g_best', 4, 400], ['g_weak', 0, 0]]) s.inventory.push({ uid, id: 'iron_cap', rarity: 3, plus, affixes: [], lootPower: lootPower || undefined, perk: uid === 'g_best' ? 'banked' : undefined });
    R.kitOf(s, 'uri').equipment.helm = 'g_uri';
    w.refreshStats(); R.G.ui.openMenu('equipment');
  });
  await page.waitForTimeout(250);
  await click('slot_helm');
  const worn = await E(() => window.__remnant.world.save.equipment.helm);
  assert.match(await text('it_g_uri'), /Worn by Uri/, 'a piece on Uri says so on Elior\'s page');
  assert.equal(await E(() => document.querySelector('.dock h2').textContent), 'Iron Cap +4', 'the page opens on the best piece no one wears');
  assert.match(await E(() => document.querySelector('.dock').textContent), /Banked\. It works for Uri only/, 'a hero line that does nothing here says so');
  await page.screenshot({ path: 'qa/hero-gear.png' });

  // ---- Equip best leaves Uri's, and Undo puts the old piece back
  await click('equip_best');
  const his = () => E(() => [window.__remnant.world.save.equipment.helm, window.__remnant.world.save.kits.uri.equipment.helm]);
  assert.deepEqual(await his(), ['g_best', 'g_uri'], 'Equip best takes the strongest free piece, never a worn one');
  assert.ok(await E(() => document.querySelector('[data-k=equip_best]').disabled), 'and says the best is on');
  await click('undo');
  assert.deepEqual(await his(), [worn, 'g_uri'], 'Undo puts the old one back');

  // ---- a locked worn piece is not swapped
  await click('it_' + worn); await click('lock_' + worn);
  assert.ok(await E(() => { const b = document.querySelector('[data-k=equip_best]'); return b.disabled && /locked/.test(b.textContent); }), 'a locked piece is not swapped');
  await click('lock_' + worn);

  // ---- taking it from Uri is a choice, and he goes without
  await click('it_g_uri');
  assert.equal(await text('equip'), 'Take from Uri');
  await click('equip');
  assert.deepEqual(await his(), ['g_uri', undefined], 'taken: Elior wears it and Uri does not');

  // ---- and what Elior wears is not offered to Uri
  await click('sec_uri'); await click('ur_slot_helm');
  assert.ok(await E(() => !document.querySelector('[data-k=ur_it_g_uri]') && !!document.querySelector('[data-k=ur_it_g_best]')), 'Elior\'s own piece stays his');
  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser hero gear: all checks passed');
} finally { await browser.close(); close(); }
