// What the Horde's own checks share (horde-field.mjs, horde-power.mjs): a page on the Horde with its loop asleep, stepped by hand.
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
export const errors = [];
export const E = (page, fn, arg) => page.evaluate(fn, arg);
export const until = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout });

/** A page on the Horde, its own loop asleep, with `F.step(seconds, each)` to run it: cards are taken as they come. */
export async function open(size, query = '&nocamp&fresh', context = {}, save) {
  const page = await (await browser.newContext({ viewport: size, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ...context })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  if (save) await page.addInitScript(save);
  await page.goto(base + '?debug&horde' + query);
  await until(page, () => window.__remnant?.horde?.hero?.sprite && window.__remnant.game.scene.isActive('horde'));
  await E(page, () => {
    const h = window.__remnant.horde, game = h.game, F = window.F = { t: 1e6, clock: 0, stick: null };
    game.loop.sleep();
    F.hold = () => { const ui = h.ui.update.bind(h.ui); h.ui.update = (...a) => { ui(...a); if (F.stick) { h.ui.mx = F.stick[0]; h.ui.my = F.stick[1]; } }; };
    F.hold();
    /** The run begun again, as a player would. */
    F.again = (data) => { h.scene.restart(data); F.draw(); F.draw(); F.hold(); };
    F.step = (sec, each, cards = true) => {
      for (let i = 0; i < Math.round(sec * 60); i++) {
        F.t += 1000 / 60;
        if (h.overlay && cards) F.press('hz_card_0');
        else F.clock += 1 / 60;
        h.sys.step(F.t, 1000 / 60); h.cameras.main.preRender();
        if (each?.() === false) return;
      }
    };
    // A fresh tap: the menus let a click by that no press came before.
    F.press = (k) => { const b = document.querySelector(`[data-k=${k}]`); if (b) { window.dispatchEvent(new Event('pointerdown')); b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); } return !!b; };
    F.draw = () => { F.t += 1000 / 60; game.step(F.t, 1000 / 60); };
    /** An empty field on a stage, its trickle, first ring and formations held back. */
    F.empty = (stage) => { h.boss?.destroy(); h.boss = null; h.startStage(stage); h.spawning = (dt) => h.waves.update(dt); h.waves.wait = 1e9; h.swarm.clear(); h.hazards.clear(); h.pickups.clear(); h.arsenal.lv.clear(); h.gifts.clear(); h.giftsDue = 0; h.auto = false; F.stick = null; h.hp = h.maxHp; h.invuln = 0; h.hero.x = h.hero.y = 0; h.cameras.main.preRender(); };
  });
  return page;
}

export async function done() { await browser.close(); await close(); }
export { base, browser };
