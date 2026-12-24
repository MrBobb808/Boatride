// Settings → Text size → Largest (×1.5; POLISH_PLAN §19 phase 8): on the smallest phone the game supports, an iPhone SE
// in landscape, every page of the pause menu and of the two stalls shows its text
// larger than at Extra large, with nothing running off the screen and no text cut off (pages scroll down instead).
// The home screen, the Watch (upright) and the Horde's level-up cards do the same, and the Horde's cards show the
// gold focus ring. Run after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const PAGES = ['quests', 'map', 'chapters', 'modes', 'valor', 'character', 'equipment', 'skills', 'abilities', 'progression', 'moves', 'crafting', 'store',
  'tz_character', 'tz_equipment', 'tz_skills', 'tz_abilities', 'tz_moves', 'ur_character', 'ur_equipment', 'ur_skills', 'ur_abilities', 'ur_moves', 'bk_character', 'bk_equipment', 'bk_skills', 'bk_moves', 'psalms', 'items', 'gear', 'echoes', 'imprints', 'lore', 'bestiary', 'codex', 'bk_abilities', 'set_sound', 'set_display', 'set_controls', 'set_access', 'set_game', 'system'];
const STALLS = { merchant: ['store', 'sell'], smith: ['temper', 'dismantle', 'imprint', 'reforge', 'forge'] };

/** Anything under `sel` that runs past the screen's sides (outside a strip that scrolls sideways), or text cut off. */
const OVERFLOW = (sel) => {
  const W = window.innerWidth, root = document.querySelector(sel);
  if (!root) return { missing: sel };
  const off = new Set(), clip = new Set();
  for (const e of root.querySelectorAll('*')) {
    const b = e.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    let p = e.parentElement, strip = false;
    while (p && p !== root) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') { strip = true; break; } p = p.parentElement; }
    if (!strip && (b.right > W + 1 || b.left < -1)) off.add(`${e.className || e.tagName}@${Math.round(b.left)}–${Math.round(b.right)}`);
    const cs = getComputedStyle(e);
    if (!e.children.length && e.textContent.trim() && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 2) clip.add(`${e.className || e.tagName}: ${e.textContent.trim().slice(0, 24)}`);
  }
  return { off: [...off].slice(0, 4), clip: [...clip].slice(0, 4) };
};

const open = async (device, textSize, q) => {
  const ctx = await browser.newContext({ ...devices[device] }), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript((ts) => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ textSize: ts, v: 5 })), textSize);
  await page.goto(base + q);
  return page;
};

try {
  // ---- every page of the pause menu, at Extra large and at Largest
  const body = {};
  for (const ts of ['xl', 'xxl']) {
    const page = await open('iPhone SE landscape', ts, '?debug&nostory&autostart&fresh');
    await page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
    await E(page, () => { const s = window.__remnant.world.save; s.level = 30; for (const sp of ['sentinel', 'archer', 'knight']) { const i = { uid: 'e_' + sp, species: sp, level: 5, xp: 0, stage: 0, hp: 999, absorptions: 1 }; s.echoes.push(i); s.active.push(i.uid); } window.__remnant.world.refreshStats(); });
    for (const t of PAGES) {
      const r = await E(page, async ([t, overflow]) => {
        window.__remnant.G.ui.openMenu(t);
        await new Promise((r) => setTimeout(r, 200));
        const out = new Function(`return (${overflow})`)()('.menu');
        out.fs = parseFloat(getComputedStyle(document.querySelector('.menu-body')).fontSize);
        return out;
      }, [t, OVERFLOW.toString()]);
      if (ts === 'xxl') {
        assert.ok(!r.missing, `${t}: the page opens`);
        assert.deepEqual(r.off, [], `${t} at Largest: nothing runs off the screen`);
        assert.deepEqual(r.clip, [], `${t} at Largest: no text cut off`);
      }
      body[ts] = r.fs;
    }
    if (ts === 'xxl') {
      await page.screenshot({ path: 'qa/text-largest-menu.png' });
      await E(page, () => window.__remnant.G.ui.openMenu('map')); await page.waitForTimeout(150);
      const map = await E(page, () => document.querySelector('.map-wrap').getBoundingClientRect().height);
      assert.ok(map >= 200, `the map keeps its page at Largest (${map} px high)`);
      await E(page, () => document.querySelector('[data-k=menu_resume]').click()); await page.waitForTimeout(250);
      for (const [kind, tabs] of Object.entries(STALLS)) {
        await E(page, (k) => window.__remnant.G.ui.openShop(k), kind);
        for (const t of tabs) {
          await E(page, (t) => document.querySelector(`[data-k=shop_${t}]`).click(), t); await page.waitForTimeout(150);
          const r = await E(page, (o) => new Function(`return (${o})`)()('.stall'), OVERFLOW.toString());
          assert.deepEqual([r.off, r.clip], [[], []], `${kind}'s ${t} at Largest: nothing off the screen or cut`);
        }
        await E(page, () => document.querySelector('[data-k=shop_leave]').click()); await page.waitForTimeout(100);
      }
    }
    await page.context().close();
  }
  assert.ok(body.xxl > body.xl * 1.1, `the menus' text is larger at Largest (${body.xl} → ${body.xxl} px)`);
  console.log(`Pause menu: all ${PAGES.length} pages fit an iPhone SE sideways at Largest; text ${body.xl} → ${body.xxl} px`);

  // ---- the home screen and the Watch, upright
  {
    const page = await open('iPhone SE', 'xxl', '?debug&posts');
    await page.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title') && document.querySelector('.hm-card'), null, { timeout: 60000 });
    const home = await E(page, (o) => new Function(`return (${o})`)()('.hm'), OVERFLOW.toString());
    assert.deepEqual([home.off, home.clip], [[], []], `the home screen at Largest (${JSON.stringify(home)})`);
    await page.click('[data-k=title_watch]');
    await page.waitForFunction(() => window.__remnant?.watch?.w && document.querySelector('.wt-card'), null, { timeout: 30000 });
    await page.waitForTimeout(400);
    // A new watch opens its tabs as it goes; here all five stand. Shadows is a page inside Skills, and Feats inside Hero.
    await E(page, () => { delete window.__remnant.watch.w.fresh; window.__remnant.watch.ui.refresh(); });
    for (const tab of ['up', 'skills', 'shadows', 'daily', 'hero', 'feats', 'ascend']) {
      await page.locator(`[data-k=wt_tab_${tab}]`).first().click();
      await page.waitForTimeout(150);
      const r = await E(page, (o) => new Function(`return (${o})`)()('.wt-root'), OVERFLOW.toString());
      assert.deepEqual(r.off, [], `the Watch's ${tab} tab at Largest: nothing off the screen`);
    }
    // Each label over the wall stays inside its own chip, on the smallest phone and the one after it.
    for (const [width, height] of [[320, 568], [375, 667]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(500);
      const over = await E(page, () => [...document.querySelectorAll('.wt-statline span')].flatMap((s) => {
        const r = document.createRange(); r.selectNode(s.firstChild);
        const t = r.getBoundingClientRect(), c = s.getBoundingClientRect();
        return t.left < c.left + 1 || t.right > c.right - 1 ? [`${s.firstChild.data}: ${t.left.toFixed(1)}–${t.right.toFixed(1)} in ${c.left.toFixed(1)}–${c.right.toFixed(1)}`] : [];
      }));
      assert.deepEqual(over, [], `the Watch's numbers at Largest, ${width} px wide: every label inside its chip`);
    }
    await page.screenshot({ path: 'qa/text-largest-watch.png' });
    console.log('Home and the Watch: every tab fits an iPhone SE upright at Largest');
    await page.context().close();
  }

  // ---- the Horde's level-up cards: they fit, and the focused one wears the ring
  {
    const page = await open('iPhone SE', 'xxl', '?debug&horde');
    await page.waitForFunction(() => window.__remnant?.horde?.hero?.sprite && window.__remnant.game.scene.isActive('horde'), null, { timeout: 60000 });
    await E(page, () => { const h = window.__remnant.horde; h.hurtHero = () => {}; h.pendingLevels = 1; });
    await page.waitForFunction(() => document.querySelector('.hz-card'), null, { timeout: 15000 });
    await page.keyboard.press('ArrowDown');
    const r = await E(page, (o) => {
      const out = new Function(`return (${o})`)()('[data-k=hz_level]'), f = document.activeElement, s = getComputedStyle(f);
      out.ring = f.closest('[data-k=hz_level]') ? `${s.outlineStyle} ${s.outlineColor}` : `focus on ${f.className || f.tagName}`;
      return out;
    }, OVERFLOW.toString());
    assert.deepEqual(r.off, [], 'the Horde\'s cards at Largest: nothing off the screen');
    assert.match(r.ring, /solid rgb\(242, 236, 223\)/, `the focused Horde card wears the bone ring (${r.ring})`);
    await page.screenshot({ path: 'qa/text-largest-horde.png' });
    console.log(`Horde: the level-up cards fit at Largest; the focused one: ${r.ring}`);
    await page.context().close();
  }

  // ---- the pages over a run, sideways: the camp, a well, the Wilderness's start, the end of a run
  {
    const page = await open('iPhone SE landscape', 'xxl', '?debug&nostory&autostart&fresh');
    await page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
    const fits = async (k, what) => {
      await page.waitForSelector(`[data-k=${k}]`, { timeout: 20000 }); await page.waitForTimeout(200);
      const r = await E(page, ([o, k]) => { const root = document.querySelector(`[data-k=${k}]`), out = new Function(`return (${o})`)()(`[data-k=${k}]`), go = root.querySelector('.btn.go')?.getBoundingClientRect(); out.go = !!go && go.bottom <= innerHeight && go.top >= 0; return out; }, [OVERFLOW.toString(), k]);
      assert.deepEqual([r.off, r.clip], [[], []], `${what} at Largest: nothing off the screen or cut`);
      return r.go;
    };
    await E(page, () => { window.__remnant.world.save.flags.relic_taken = true; window.__remnant.wilds.card(); });
    assert.ok(await fits('wild_start', 'the Wilderness\'s start'), 'its gold button is on screen');
    await page.click('[data-k=wild_begin]');
    await page.waitForFunction(() => window.__remnant.wilds.state() && !window.__remnant.world.transitioning && /^wild_/.test(window.__remnant.world.room.id), null, { timeout: 30000 });
    await E(page, () => { const well = Object.keys(window.__remnant.rooms).find((k) => /^wild_/.test(k) && /well/i.test(k + window.__remnant.rooms[k].name)); window.__remnant.warp(well, 'start'); });
    assert.ok(await fits('wild_well', 'the well'), 'Go on is on screen');
    await page.waitForTimeout(700); // a card that opens by itself lets presses by until the hands at play have rested (ui/runPage.ts SETTLE)
    await page.click('[data-k=wild_go_on]');
    await E(page, () => { const p = window.__remnant.world.player; p.invuln = 0; p.hurt({ dmg: 1e6, dir: 1 }); });
    await fits('wild_end', 'the end of a run');
    await page.context().close();
    const h = await open('iPhone SE landscape', 'xxl', '?debug&horde');
    await h.waitForFunction(() => window.__remnant?.horde?.hero?.sprite, null, { timeout: 60000 });
    await E(h, () => { const g = window.__remnant.horde; if (g.overlay) g.closeCard(); Object.assign(g.save.horde ??= {}, { best: 12, runs: 4, kills: 0, bestKills: 0, embers: 1840 }); g.pendingLevels = 0; g.openCamp(); });
    await h.waitForSelector('[data-k=hz_camp]');
    const camp = await E(h, (o) => { const out = new Function(`return (${o})`)()('[data-k=hz_camp]'), go = document.querySelector('[data-k=hz_begin]').getBoundingClientRect(); return { ...out, go: go.bottom <= innerHeight }; }, OVERFLOW.toString());
    assert.deepEqual(camp, { off: [], clip: [], go: true }, 'the camp at Largest: nothing off the screen or cut, Begin in reach');
    await h.context().close();
    console.log('Runs: the camp, the well, the Wilderness\'s start and a run\'s end fit an iPhone SE sideways at Largest');
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser text size: all checks passed');
} finally {
  await browser.close();
  close();
}
