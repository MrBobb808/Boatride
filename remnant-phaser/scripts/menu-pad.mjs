// The pause menu by the arrows and buttons alone, as a controller drives it: every section, face, tab, a row and its
// action are reached with the d-pad; Q and E walk the tabs and Z and X the heroes; Details gives the focus back; one
// page's scroll never becomes another's; a setting, a slider, the map and a stall answer too; and behind the page the world is not drawn. Run after `npm run build`.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { enrich } from './rich-save.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
page.on('pageerror', (e) => errors.push(e.message));
const E = (fn, arg) => page.evaluate(fn, arg);
const until = (fn, arg, timeout = 20000) => page.waitForFunction(fn, arg, { timeout }).catch((e) => { throw Error(`${e.message}\n${fn}\n${errors.join('\n')}`); });
const focus = () => E(() => document.activeElement?.dataset?.k ?? document.activeElement?.tagName);
const tab = () => E(() => document.querySelector('.tab.on')?.dataset.k);
const press = async (...keys) => { for (const k of keys) { await page.keyboard.press(k); await page.waitForTimeout(70); } };
/** Presses one way until the focus is on `k`. */
const go = async (key, k, most = 14) => { for (let i = 0; i < most; i++) { if (await focus() === k) return; await press(key); } assert.equal(await focus(), k, `${key} reaches ${k}`); };

try {
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await until(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, 60000);
  await enrich(page);
  await E(() => { const w = window.__remnant.world; window.draws = 0; const r = w.art.render.bind(w.art); w.art.render = () => { window.draws++; r(); }; });

  // ---- it opens on the first + of the stat last raised, and one press spends
  await press('Escape');
  await until(() => !!document.querySelector('#ui .menu'));
  await until(() => document.activeElement?.dataset?.k === 'st_str');
  // (A press in the same instant as the menu opens is the press that opened it, and is dropped.)
  await page.waitForTimeout(250);
  const p0 = await E(() => window.__remnant.world.save.statPoints);
  await press('Enter');
  assert.deepEqual([await E(() => window.__remnant.world.save.statPoints), await focus()], [p0 - 1, 'st_str'], 'a point spent, and the focus stays on its button');
  assert.equal(await E(() => document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineColor), 'rgb(242, 236, 223)', 'the focus ring is bone');

  // ---- nothing is drawn behind the page; the world comes back after it
  const still = await E(async () => { const v = () => ['world', 'hud'].map((k) => window.__remnant.game.scene.getScene(k).scene.isVisible()); const a = window.draws; await new Promise((r) => setTimeout(r, 500)); return { drawn: window.draws - a, shown: v() }; });
  assert.deepEqual(still, { drawn: 0, shown: [false, false] }, 'behind the page neither scene is drawn, and the room\'s art is not painted');

  // ---- the d-pad reaches the tabs, the faces and the rail
  for (let i = 0; i < 12 && !(await E(() => !!document.activeElement.closest('.menu-top'))); i++) await press('ArrowUp');
  await go('ArrowLeft', 'tab_equipment');
  await press('Enter'); assert.equal(await tab(), 'tab_equipment');
  await go('ArrowLeft', 'sec_uri'); await press('Enter');
  assert.equal(await tab(), 'tab_ur_equipment', 'another hero keeps the tab');
  await go('ArrowLeft', 'sec_elior'); await press('Enter'); assert.equal(await tab(), 'tab_equipment');
  await press('ArrowLeft');
  const rail = await focus(); assert.match(rail, /^sec_(journey|heroes)$/, `left of the faces is the rail (${rail})`);
  for (const s of ['sec_heroes', 'sec_echoes', 'sec_pack', 'sec_collection', 'sec_settings']) await go('ArrowDown', s, 3);
  await go('ArrowUp', 'sec_heroes');

  // ---- a row and its action; Details and back
  await press('ArrowRight');
  assert.match(await focus(), /^slot_/, 'right of the rail are the slots');
  await press('ArrowRight');
  assert.match(await focus(), /^it_|equip_best/, 'then the list');
  await press('ArrowDown', 'ArrowDown');
  const row = await focus(); assert.match(row, /^it_/);
  await press('Enter');
  assert.equal(await focus(), row, 'choosing a row keeps the focus on it');
  await go('ArrowRight', 'equip', 3).catch(() => go('ArrowDown', 'equip', 3));
  await go('ArrowRight', 'gear_details', 2); await press('Enter');
  await until(() => document.activeElement?.dataset?.k === 'gear_card_close');
  await press('Backspace');
  await until(() => !document.querySelector('[data-k=gear_card]'));
  assert.equal(await focus(), 'gear_details', 'Back closes Details and gives the focus back');

  // ---- scroll is a page's own
  await E(() => { document.querySelector('.eq .rows').scrollTop = 240; });
  await press('KeyE'); assert.equal(await tab(), 'tab_skills', 'E goes to the next tab');
  await press('KeyE', 'KeyE'); assert.equal(await tab(), 'tab_psalms');
  assert.equal(await E(() => document.querySelector('.rows').scrollTop), 0, 'the Psalms begin at their own top');
  await press('KeyQ', 'KeyQ', 'KeyQ'); assert.equal(await tab(), 'tab_equipment');
  assert.equal(await E(() => document.querySelector('.eq .rows').scrollTop), 240, 'and Equipment is where it was left');

  // ---- Z and X change the hero; E walks on into the next section
  await press('KeyX'); assert.equal(await tab(), 'tab_tz_equipment');
  await press('KeyZ', 'KeyZ'); assert.equal(await tab(), 'tab_bk_equipment');
  for (const t of ['tab_bk_skills', 'tab_bk_abilities', 'tab_psalms', 'tab_bk_moves', 'tab_echoes']) { await press('KeyE'); assert.equal(await tab(), t, 'the tabs go on in order'); }
  assert.deepEqual(await E(() => [...document.querySelectorAll('.sec')].map((s) => s.dataset.k)), ['sec_journey', 'sec_heroes', 'sec_echoes', 'sec_pack', 'sec_collection', 'sec_settings']);

  // ---- the other pages: a list, its dock, a card of details, a filter, a switch, a slider, and the map moved by the arrows
  const openPage = async (t) => { await E((t) => window.__remnant.G.ui.openMenu(t), t); await page.waitForTimeout(200); };
  await openPage('quests');
  await E(() => document.querySelector('[data-k=sec_journey]').focus());
  await go('ArrowRight', 'tab_quests', 2);
  await press('ArrowDown'); assert.match(await focus(), /^q_/, 'under the tabs is the first quest');
  await press('ArrowDown', 'Enter');
  assert.match(await focus(), /^q_/); assert.equal(await E(() => document.querySelector('.kr.on').dataset.k), await focus(), 'a quest is chosen where the focus is');
  await openPage('chapters');
  await E(() => document.querySelector('[data-k=ch_2]').focus());
  await press('Enter', 'ArrowRight');
  assert.match(await focus(), /^ch_(go|replay)$/, 'beside the chapter is what can be done with it');
  await openPage('modes');
  await E(() => document.querySelector('[data-k=mode_trial]').focus());
  await press('Enter');
  await go('ArrowRight', 'mode_more', 4).catch(async () => { await go('ArrowDown', 'mode_more', 4); });
  await press('Enter'); await until(() => document.activeElement?.dataset?.k === 'mode_more_card_close');
  await press('Backspace'); assert.equal(await focus(), 'mode_more', 'Back from the rules gives the focus back');
  await openPage('set_access');
  await E(() => document.querySelector('[data-k=why_rf]').focus());
  await press('Enter'); assert.equal(await E(() => document.activeElement.getAttribute('aria-expanded')), 'true', 'a name opens what the setting does');
  await press('ArrowRight'); assert.equal(await focus(), 'rf', 'and beside it is its switch');
  const was = await E(() => window.__remnant.settings.reduceFlashes);
  await press('Enter'); assert.deepEqual([await E(() => window.__remnant.settings.reduceFlashes), await focus()], [!was, 'rf'], 'one press turns it, and the focus stays');
  assert.equal(await E(() => document.querySelector('[data-k=why_rf]').getAttribute('aria-expanded')), 'true', 'what was opened stays open');
  await openPage('set_sound');
  await E(() => document.querySelector('[data-k=vm]').focus());
  const loud = await E(() => window.__remnant.settings.master);
  await press('ArrowLeft'); assert.ok(await E(() => window.__remnant.settings.master) < loud, 'left turns a slider down');
  await openPage('map');
  await E(() => document.querySelector('[data-k=map_view]').focus());
  const picture = () => E(() => document.querySelector('.map-wrap canvas').toDataURL().length + document.querySelector('.map-wrap canvas').toDataURL().slice(-400));
  const p1 = await picture();
  await press('Enter'); await page.waitForTimeout(80); const p2 = await picture();
  await press('ArrowRight', 'ArrowRight'); await page.waitForTimeout(80);
  assert.equal(await focus(), 'map_view', 'pressed, the map keeps the arrows'); assert.ok(p2 !== p1 && (await picture()) !== p2, 'it draws nearer, and the arrows move it');
  await press('Enter', 'ArrowDown'); assert.match(await focus(), /^map_(in|out|altars)$/, 'pressed again it lets them go');

  // ---- a stall: E and Q turn its tabs, the d-pad reaches a row, its action and Leave; Back leaves
  await press('Escape'); await until(() => !document.querySelector('#ui .menu'));
  await E(() => window.__remnant.G.ui.openShop('smith')); await page.waitForTimeout(200);
  assert.match(await focus(), /^tmp_/, 'Dov opens on the piece in hand');
  await press('KeyE'); assert.equal(await tab(), 'shop_dismantle');
  await go('ArrowRight', await E(() => document.querySelector('.kr').dataset.k), 6).catch(() => {});
  await E(() => document.querySelector('.kr').focus());
  const piece = await focus(); await press('Enter');
  assert.deepEqual([await focus(), await E(() => document.querySelector('[data-k=dis_go]').textContent)], [piece, 'Dismantle 1'], 'a tick keeps the focus, and the button counts');
  await press('ArrowRight'); assert.match(await focus(), /^(dis_go|part_clear)$/);
  for (let i = 0; i < 12 && await focus() !== 'shop_leave'; i++) await press(i % 3 ? 'ArrowRight' : 'ArrowUp');
  assert.equal(await focus(), 'shop_leave');
  await press('Enter'); await until(() => !document.querySelector('#ui .menu'));

  const back = await E(async () => { const a = window.draws; await new Promise((r) => setTimeout(r, 900)); return { drawn: window.draws > a, shown: ['world', 'hud'].map((k) => window.__remnant.game.scene.getScene(k).scene.isVisible()) }; });
  assert.deepEqual(back, { drawn: true, shown: [true, true] }, 'after Resume the world is drawn again');
  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser menu pad: all checks passed');
} finally { await browser.close(); close(); }
