// Numbers as the player reads them (remnant/src/core/fmt.ts, whose table is fmt.test.mjs): whole, with thousands
// separators (three figures from ten million up), at most one decimal where a fraction means something, on every page of
// the pause menu and the HUD, for a hero many cycles on. And the stat row keeps its text: at any number, at Largest text,
// on an iPhone SE and an iPhone 18 Pro sideways, the words of a stat have at least half the row and the figure stays
// inside it. Run after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const SCREENS = { 'iPhone SE': { ...devices['iPhone SE landscape'] }, 'iPhone 18 Pro': { ...devices['iPhone 15 Pro landscape'], viewport: { width: 874, height: 402 }, screen: { width: 874, height: 402 } } };
const PAGES = ['character', 'equipment', 'skills', 'progression', 'crafting', 'store', 'items', 'gear', 'echoes', 'tz_character', 'tz_equipment', 'ur_character', 'ur_equipment', 'bk_character', 'bk_equipment', 'tz_moves', 'ur_moves', 'bk_moves', 'codex', 'psalms', 'bestiary', 'system', 'chapters'];

try {
  for (const [name, device] of Object.entries(SCREENS)) for (const textSize of name === 'iPhone SE' ? ['xxl'] : ['normal', 'xxl']) {
    const page = await (await browser.newContext(device)).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
    await page.addInitScript((ts) => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ textSize: ts, v: 5 })), textSize);
    await page.goto(base + '?debug&nostory&autostart&fresh');
    await page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
    if (name === 'iPhone SE') {
      const f = await page.evaluate(() => { const { int, dec, num, pct } = window.__remnant; return [int(604.2121970778013), int(0), int(-1234.6), num(1234567.89), int(999.7), dec(12.04), dec(3.25), dec(-0.04), int(1e15), int(NaN), pct(0.12345), pct(1.05), pct(9.999)]; });
      assert.deepEqual(f, ['604', '0', '-1,235', '1,234,568', '1,000', '12', '3.3', '0', '1,000,000,000,000,000', '0', '12.3%', '105%', '999.9%'], 'the formatter');
    }
    if (name === 'iPhone SE') {
      // A small gain is shown for what it is: half a point of attack is not "17 → 17".
      const gain = await page.evaluate(async () => {
        const R = window.__remnant, w = R.world, s = w.save, G = R.G, wait = () => new Promise((r) => setTimeout(r, 160)), give = (id, plus, uid) => { const it = R.gear.makeItem(id, 0, 0); Object.assign(it, { uid, plus, affixes: [] }); s.inventory.push(it); return uid; };
        s.equipment.weapon = give('militia_sword', 0, 'n_sword'); s.equipment.gauntlets = give('bronze_gauntlets', 1, 'n_g1'); give('bronze_gauntlets', 2, 'n_g2'); w.refreshStats();
        G.ui.openMenu('equipment'); await wait(); document.querySelector('[data-k=slot_gauntlets]').click(); await wait(); document.querySelector('[data-k=it_n_g2]').click(); await wait();
        const cells = [...document.querySelectorAll('[data-k=if_equipped] tr')].map((r) => [...r.children].map((c) => c.textContent)).find((r) => r[0] === 'Attack power'), before = w.d.atk; s.equipment.gauntlets = 'n_g2'; w.refreshStats();
        return { shown: cells && `${cells[1]} → ${cells[2]}`, want: `${R.dec(before)} → ${R.dec(w.d.atk)}`, whole: [before, w.d.atk].map((v) => R.int(v)) };
      });
      assert.ok(gain.shown === gain.want && gain.whole[0] === gain.whole[1], `the gain in attack power is seen though both round alike (${JSON.stringify(gain)})`);
    }
    // Three cycles on: hundreds of points in every stat, gear whose Power makes fractions of them, and a full purse.
    await page.evaluate(() => {
      const R = window.__remnant, w = R.world, s = w.save;
      Object.assign(s.flags, { ch1_done: true, relic_taken: true }); s.ng = 3; s.level = 486; s.silver = 128456789; s.xp = 1234567.4; s.statPoints = 1204; s.skillPoints = 300; s.materials = { iron_scrap: 45678, relic_dust: 12345, covenant_fragment: 9876 };
      s.stats = { vit: 589, str: 589, agi: 589, end: 589, res: 589, wis: 589 }; s.lore.push('deu3211');
      for (const id of ['covenant_blade', 'sentinel_visor', 'bulwark_plate']) { const it = R.gear.makeItem(R.gear.ITEMS[id] ? id : 'militia_sword', 5, 9); it.lootPower = 1487; it.affixes = ['vit', 'str', 'agi', 'end', 'res', 'wis', 'speed'].map((key) => ({ key, v: 7 })); s.inventory.push(it); s.equipment[R.gear.ITEMS[it.id].slot] = it.uid; }
      w.refreshStats(); w.player.hp = w.player.maxHp;
    });
    const raw = [], rows = [];
    for (const t of PAGES) {
      const r = await page.evaluate(async (t) => {
        window.__remnant.G.ui.openMenu(t); await new Promise((r) => setTimeout(r, 160));
        const menu = document.querySelector('.menu'), out = { raw: [], rows: [] };
        const walk = document.createTreeWalker(menu, NodeFilter.SHOW_TEXT);
        // Two decimals and more, or four figures and more run together (not a year, a verse's or a version's). The rules'
        // own 0.75% (a point of Vitality, a rank of Regeneration) is written so by hand and is not a sum.
        const RAW = /\d\.\d{2,}|(?<![\d.:#-])\d{4,}(?![\d:.])/, isRaw = (s) => RAW.test(s.replace(/\b0\.75%/g, ''));
        while (walk.nextNode()) { const e = walk.currentNode.parentElement, s = walk.currentNode.textContent; if (isRaw(s) && !/phaser-|202\d|KJV|Hz|build/i.test(s) && !e.closest('script,style')) out.raw.push(s.trim().slice(0, 90)); }
        for (const e of menu.querySelectorAll('[data-tip]')) if (isRaw(e.dataset.tip)) out.raw.push('tip: ' + e.dataset.tip.slice(0, 120));
        // A row's words (its name and what a point buys, beside or under it), its total, and what of that is his own.
        for (const e of menu.querySelectorAll('.st')) { const R = e.getBoundingClientRect(), [n, y, v, o] = ['.nm', '.by', '.val', '.own'].map((c) => e.querySelector(c)), box = (x) => x.getBoundingClientRect(), left = Math.min(box(n).left, box(y).left), edge = Math.min(box(v).left, box(o).width ? box(o).left : 1e9); if (R.width) out.rows.push({ text: (edge - left) / R.width, val: `${v.textContent} (${o.textContent})`, in: [v, o].every((x) => box(x).right <= R.right + 1 && x.scrollWidth <= x.clientWidth + 1) && [n, y].every((x) => box(x).right <= edge + 1), w: Math.round(edge - left) }); }
        return out;
      }, t);
      raw.push(...r.raw.map((x) => `${t}: ${x}`));
      if (r.rows.length) { rows.push(...r.rows); assert.ok(r.rows.length >= 6, `${t}: its stats`); for (const x of r.rows) assert.ok(x.text >= 0.5 && x.in, `${name} at ${textSize}, ${t}: the words keep half the row (${JSON.stringify(x)})`); }
      if (t === 'character') await page.screenshot({ path: `qa/numbers-${name === 'iPhone SE' ? 'se' : 'pro'}-${textSize}.png` });
    }
    assert.deepEqual([...new Set(raw)], [], `${name} at ${textSize}: no raw number on any page`);
    assert.ok(rows.some((r) => /^\d{3} \(589 \+ \d+\)$/.test(r.val)), `the total and what is added to it, whole (${rows[0].val})`);
    const hud = await page.evaluate(() => { const h = window.__remnant.world.hud; return [h.hpText.text, h.silverText.text]; });
    assert.ok(/^[\d,]+ of [\d,]+$/.test(hud[0]) && hud[1] === '128M silver', `the HUD (${hud.join(' · ')})`);
    console.log(`${name}, ${textSize} text: ${PAGES.length} pages with whole numbers; ${rows.length} stat rows, the narrowest words ${Math.min(...rows.map((r) => r.w))} px; ${hud.join(' · ')}`);
    await page.context().close();
  }
  assert.deepEqual(errors, [], 'no page errors');
  console.log('Numbers: all checks passed');
} finally {
  await browser.close();
  close();
}
