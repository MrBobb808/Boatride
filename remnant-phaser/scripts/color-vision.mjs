// Settings → Accessibility → Colour vision (remnant/src/ui/colorVision.ts, src/game/colorVision.ts): each correction
// keeps white and grey as they are and pulls apart colours its kind of colour blindness confuses (a foe's red mark
// against green ground); chosen in Settings it is the last pass of every running scene's camera and an SVG filter on
// the menus; Off takes both away; the choice is remembered and the home screen opens with it. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push(e.stack ?? e.message));
p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
const E = (fn, a) => p.evaluate(fn, a);
const until = (fn, a, timeout = 30000) => p.waitForFunction(fn, a, { timeout });

// How each kind sees (Machado et al. 2009, severity 1), to judge the corrections by.
const SIM = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
const mul = (m, c, stride = 3) => [0, 1, 2].map((r) => Math.min(1, Math.max(0, m[r * stride] * c[0] + m[r * stride + 1] * c[1] + m[r * stride + 2] * c[2])));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// Pairs each kind confuses: a red mark on green ground (red–green), a blue sky against a green field (blue–yellow).
const PAIRS = { protanopia: [[0.78, 0.2, 0.18], [0.3, 0.52, 0.18]], deuteranopia: [[0.78, 0.2, 0.18], [0.3, 0.52, 0.18]], tritanopia: [[0.25, 0.45, 0.85], [0.25, 0.62, 0.45]] };

/** The world's camera, the HUD's and the home screen's: their last pass, whether it is on, and its matrix. */
const CAMS = () => window.__remnant.game.scene.getScenes(true).flatMap((s) => s.cameras.cameras.map((c) => {
  const list = c.filters.external.list, last = list[list.length - 1];
  return { scene: s.sys.settings.key, last: last?.constructor?.name, isCm: !!last?.colorMatrix, active: !!last?.active, m: last?.colorMatrix ? Array.from(last.colorMatrix.getData()).slice(0, 15) : null };
}));

try {
  await p.goto(base + '?debug&nostory&autostart&fresh');
  await until(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, 60000);
  assert.equal(await E(() => window.__remnant.colorVision().on), false, 'off by default');
  assert.equal(await E(() => document.getElementById('ui').style.filter), '', 'the menus carry no filter while it is off');

  for (const kind of ['protanopia', 'deuteranopia', 'tritanopia']) {
    await E(() => window.__remnant.G.ui.openMenu('set_access'));
    await p.click(`[data-k="color_vision${kind}"]`);
    await until((k) => window.__remnant.colorVision().on && window.__remnant.colorVision().kind === k, kind, 10000);
    const st = await E(() => window.__remnant.colorVision());
    const m = [0, 1, 2, 5, 6, 7, 10, 11, 12].map((i) => st.values[i]);
    // White and the greys stay as they are.
    for (let r = 0; r < 3; r++) assert.ok(Math.abs(m[r * 3] + m[r * 3 + 1] + m[r * 3 + 2] - 1) < 0.02, `${kind}: row ${r} keeps white (${m.slice(r * 3, r * 3 + 3).map((v) => v.toFixed(3))})`);
    // The confused pair grows apart as that eye sees it.
    const [a, b] = PAIRS[kind], before = dist(mul(SIM[kind], a), mul(SIM[kind], b)), after = dist(mul(SIM[kind], mul(m, a)), mul(SIM[kind], mul(m, b)));
    assert.ok(after > before * 1.3, `${kind}: the pair it confuses moves apart (${before.toFixed(3)} → ${after.toFixed(3)})`);
    // Every running camera ends in the correction, on, with this matrix.
    await p.waitForTimeout(400);
    const cams = await E(CAMS);
    assert.ok(cams.some((c) => c.scene === 'world'), `the journey's camera is among them (${cams.map((c) => c.scene)})`);
    for (const c of cams) {
      assert.ok(c.isCm && c.active, `${kind}: ${c.scene}'s camera ends in the correction (${JSON.stringify(c)})`);
      assert.ok(c.m.every((v, i) => Math.abs(v - st.values[i]) < 1e-5), `${kind}: ${c.scene}'s matrix is the correction`);
    }
    const dom = await E(() => ({ f: document.getElementById('ui').style.filter, v: document.querySelector('#remnant-cv feColorMatrix')?.getAttribute('values') }));
    assert.ok(dom.f.includes('remnant-cv') && dom.v?.split(' ').length === 20, `${kind}: the menus wear the SVG filter (${JSON.stringify(dom)})`);
    if (kind === 'protanopia') await p.screenshot({ path: 'qa/color-vision-protanopia.png' });
    await E(() => window.__remnant.G.ui.closeMenu?.());
    await p.keyboard.press('Escape');
  }

  // A room change rebuilds the world's passes; the correction stays last.
  await E(() => window.__remnant.warp('sanctuary', 'altar'));
  await until((r) => window.__remnant.world.room.id === r && !window.__remnant.world.transitioning, 'sanctuary');
  await p.waitForTimeout(500);
  for (const c of await E(CAMS)) assert.ok(c.isCm && c.active, `after a door, ${c.scene}'s camera still ends in the correction (${JSON.stringify(c)})`);

  // Off takes it away from the canvas and the menus.
  await E(() => window.__remnant.G.ui.openMenu('set_access'));
  await p.click('[data-k="color_visionoff"]');
  await until(() => !window.__remnant.colorVision().on, null, 10000);
  await p.waitForTimeout(400);
  for (const c of await E(CAMS)) assert.ok(!(c.isCm && c.active), `off: ${c.scene}'s camera has no correction running (${JSON.stringify(c)})`);
  assert.equal(await E(() => document.getElementById('ui').style.filter), '', 'off: the menus lose the filter');

  // Remembered: the home screen opens with the choice.
  await E(() => window.__remnant.G.ui.openMenu('set_access'));
  await p.click('[data-k="color_visiondeuteranopia"]');
  await until(() => window.__remnant.colorVision().kind === 'deuteranopia', null, 10000);
  await p.goto(base + '?debug');
  await until(() => window.__remnant?.game?.scene?.isActive('title'), null, 60000);
  await until(() => window.__remnant.colorVision().kind === 'deuteranopia', null, 10000);
  await p.waitForTimeout(500);
  const home = await E(CAMS);
  assert.ok(home.length && home.every((c) => c.isCm && c.active), `the home screen opens corrected (${JSON.stringify(home.map((c) => [c.scene, c.isCm, c.active]))})`);
  assert.ok((await E(() => document.getElementById('ui').style.filter)).includes('remnant-cv'), 'and its menus too');

  assert.deepEqual(errors, [], `no page errors (${errors.join(' | ')})`);
  console.log('Colour vision: three corrections keep white and part the colours each confuses; every camera ends in the pass, the menus wear it, Off removes it, and the home screen remembers it');
  console.log('phaser color-vision: all checks passed');
} finally {
  await browser.close();
  close();
}
