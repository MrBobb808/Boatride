// The lens (src/game/lensFx.ts, driven by screenFx.ts), the game's own post-processing pass, under Settings →
// Post-processing. Cinematic keeps it on at rest at High quality (the film curve, the sharpening, the lens's edge);
// Moments brings it only for a finisher's punch, a wound or a form; Off never. A finisher parts the colours and
// pushes in; low health drains the colour and reddens the edges; each hero's form tints it its own way (the Mantle
// violet, Barak's Beast storm-blue); its shader compiles without a WebGL error. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
const E = (fn, arg) => p.evaluate(fn, arg);
const until = (fn, arg, timeout = 20000) => p.waitForFunction(fn, arg, { timeout });
const frames = (n) => E((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const lens = () => E(() => { const l = window.__remnant.world.visuals.screen.lens; return l && { active: l.active, curve: l.curve, sharpen: l.sharpen, ab: l.aberration, punch: l.punch, wound: l.wound, tint: [...l.tint] }; });
try {
  await mkdir('qa', { recursive: true });
  // `fx` keeps the passes on in this software-rendered browser.
  await p.goto(base + '?debug&nostory&autostart&fresh&fx');
  await until(() => window.__remnant?.world?.player?.onGround, null, 60000);
  await E(() => { window.__remnant.settings.quality = 'high'; window.__remnant.warp('bellows_foundry', 'start'); });
  await until(() => window.__remnant.world.room.id === 'bellows_foundry' && !window.__remnant.world.transitioning, null, 30000);
  await frames(20);
  assert.ok(await lens(), 'the lens is on the camera');

  // ---- Cinematic at rest: on, with the curve, the sharpening and the lens's edge
  const rest = await lens();
  assert.ok(rest.active && rest.curve > 0.2 && rest.sharpen > 0 && rest.ab > 0 && rest.wound === 0 && rest.tint[3] < 0.01, `Cinematic keeps the lens at rest (${JSON.stringify(rest)})`);
  await p.screenshot({ path: 'qa/lens-cinematic.png' });

  // ---- Off: never; Moments: not at rest, but a finisher brings it, parting the colours and pushing in
  await E(() => { window.__remnant.settings.postFx = 'off'; window.__remnant.world.finale(window.__remnant.world.player.x, window.__remnant.world.player.y, 1); });
  await frames(3);
  assert.equal((await lens()).active, false, 'Off: not even for a finisher');
  await frames(40);
  await E(() => { window.__remnant.settings.postFx = 'moments'; });
  await frames(5);
  assert.equal((await lens()).active, false, 'Moments: off at rest');
  // Its peak over the next frames (it eases out within a few tenths of a second).
  const hit = await E(() => new Promise((res) => {
    const w = window.__remnant.world, l = w.visuals.screen.lens, peak = { active: false, punch: 0, ab: 0 };
    w.finale(w.player.x, w.player.y, 1.2);
    let n = 0;
    const f = () => { peak.active ||= l.active; peak.punch = Math.max(peak.punch, l.punch); peak.ab = Math.max(peak.ab, l.aberration); if (++n < 12) requestAnimationFrame(f); else res(peak); };
    requestAnimationFrame(f);
  }));
  assert.ok(hit.active && hit.punch > 0.3 && hit.ab > 0.005, `a finisher punches in and parts the colours (${JSON.stringify(hit)})`);
  await until(() => !window.__remnant.world.visuals.screen.lens.active, null, 15000);

  // ---- low health: the wound, and it lifts when he is whole again
  await E(() => { window.__remnant.settings.postFx = 'cinematic'; const pl = window.__remnant.world.player; window.__low = setInterval(() => { pl.hp = Math.max(1, Math.round(pl.maxHp * 0.08)); }, 40); });
  await until(() => window.__remnant.world.visuals.screen.lens.wound > 0.3);
  await p.screenshot({ path: 'qa/lens-wound.png' });
  await E(() => { clearInterval(window.__low); const pl = window.__remnant.world.player; pl.hp = pl.maxHp; });
  await until(() => window.__remnant.world.visuals.screen.lens.wound < 0.01, null, 15000);

  // ---- the forms: the Mantle's violet (blue over red), Barak's storm (blue well over red)
  await E(() => { window.__remnant.world.player.mantleT = 30; });
  await until(() => window.__remnant.world.visuals.screen.lens.tint[3] > 0.4, null, 15000);
  const mantle = (await lens()).tint;
  assert.ok(mantle[2] > mantle[0], `the Mantle tints violet (${mantle})`);
  await E(() => { const pl = window.__remnant.world.player; pl.mantleT = 0; });
  await until(() => window.__remnant.world.visuals.screen.lens.tint[3] < 0.05, null, 15000);
  await until(() => window.__remnant.world.player.state === 'free');
  await E(() => { const pl = window.__remnant.world.player; pl.switchCd = 0; pl.switchHero('barak'); });
  await until(() => window.__remnant.world.player.hero === 'barak');
  await E(() => { window.__remnant.world.player.mantleT = 30; });
  await until(() => window.__remnant.world.visuals.screen.lens.tint[3] > 0.4, null, 15000);
  const beast = (await lens()).tint;
  assert.ok(beast[2] - beast[0] > 0.15, `the Tempest Beast tints storm-blue (${beast})`);
  await p.screenshot({ path: 'qa/lens-beast.png' });

  const glErrors = errors.filter((e) => /shader|compile|webgl/i.test(e) && !/ReadPixels/.test(e));
  assert.deepEqual(glErrors, [], 'the lens shader compiles');
  assert.deepEqual(errors.filter((e) => !/GL Driver Message/.test(e)), []);
  console.log(`Lens: Cinematic at rest (curve ${rest.curve}, sharpen ${rest.sharpen}); Moments only for a finisher (punch ${hit.punch.toFixed(2)}, aberration ${hit.ab.toFixed(4)}); Off never; the wound at low health; the Mantle violet, the Beast storm-blue`);
  console.log('phaser lens: all checks passed');
} finally { await browser.close(); await close(); }
