// Fixed cameras (the gamedev playbook's rule: judge from pictures, never from code). Photographs the same places every
// time, so a change to how the game looks can be put beside what it was, and measures how well what matters stands out:
// `edge` is the difference in lightness (CIE L*, 0–100) between a figure's outline and what is behind it, `lost` the part
// of that outline with less than 8 of it. Every room of every chapter with the hero in the middle of it and up to three
// of its foes; then the Horde's lands, the Watch's places and the home screen.
//   node scripts/shots.mjs <folder> [rooms|horde|watch|home] [prefix, a,list,of,rooms or n/of]   (default: all of it)
//   python3 .claude/skills/gamedev/scripts/compare.py shots/before shots/after shots/compare
// A report, not a check: not part of CI. Run after `npm run build`.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { serve } from './serve.mjs';

const [out = 'shots/now', part = '', pick = ''] = process.argv.slice(2);
const wants = (p) => !part || part === p;
await mkdir(out, { recursive: true });
const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const open = async (viewport) => {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  await page.addInitScript(() => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ quality: 'high', coach: false })));
  return page;
};
const save = async (name, url) => writeFile(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));

/** In the page: the frame as it stands, and how far a figure stands out of it. */
const tools = () => {
  const game = window.__remnant.game;
  window.picture = () => new Promise((done) => { game.renderer.snapshot((img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); done(c); }); game.renderer.preRender(); game.scene.render(game.renderer); game.renderer.postRender(); });
  const light = (d, i) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, y = 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };
  /** A foe's own body in the classic layer's canvas (its glow is not whole): each edge against what lies a pixel outside. */
  window.bodyOut = (shown, e) => {
    const w = window.__remnant.world, L = w.classic, v = w.cameras.main.worldView, ents = L.ents, W = shown.width, H = shown.height, k = W / v.width;
    L.ents = [e]; L.render(); L.ents = ents;
    const cw = L.canvas.width, ch = L.canvas.height, m = L.ctx.getImageData(0, 0, cw, ch).data, a = shown.getContext('2d').getImageData(0, 0, W, H).data, ox = Math.floor(v.x), oy = Math.floor(v.y);
    const body = (x, y) => x >= 0 && y >= 0 && x < cw && y < ch && m[(y * cw + x) * 4 + 3] > 250;
    const at = (x, y) => { const sx = Math.round((ox + x + 0.5 - v.x) * k), sy = Math.round((oy + y + 0.5 - v.y) * k); return sx < 0 || sy < 0 || sx >= W || sy >= H ? -1 : light(a, (sy * W + sx) * 4); };
    const ds = []; let inL = 0, outL = 0;
    for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) if (body(x, y)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]]) if (!body(x + dx, y + dy) && !body(x + 2 * dx, y + 2 * dy)) { const i = at(x, y), o = at(x + dx, y + dy); if (i < 0 || o < 0) continue; ds.push(Math.abs(i - o)); inL += i; outL += o; }
    L.render();
    if (ds.length < 30) return null;
    ds.sort((p, q) => p - q);
    return { edge: Math.round(ds[ds.length >> 1]), lost: Math.round(ds.filter((d) => d < 8).length / ds.length * 100), on: Math.round(inL / ds.length), behind: Math.round(outL / ds.length) };
  };
  /** `shown` and `gone`: the same frame with a figure and without. */
  window.standsOut = (shown, gone) => {
    const W = shown.width, H = shown.height, a = shown.getContext('2d').getImageData(0, 0, W, H).data, b = gone.getContext('2d').getImageData(0, 0, W, H).data;
    const on = new Uint8Array(W * H); let n = 0;
    for (let i = 0, p = 0; p < on.length; i += 4, p++) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 14) { on[p] = 1; n++; }
    if (n < 150) return null;
    const ds = []; let inL = 0, outL = 0;
    for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
      const p = y * W + x; if (!on[p]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!on[p + dx + dy * W] && !on[p + 3 * dx + 3 * dy * W]) { const i = light(a, (p - dx - dy * W) * 4), o = light(a, (p + 2 * dx + 2 * dy * W) * 4); ds.push(Math.abs(i - o)); inL += i; outL += o; }
    }
    if (ds.length < 40) return null;
    ds.sort((x, y) => x - y);
    return { edge: Math.round(ds[ds.length >> 1]), lost: Math.round(ds.filter((v) => v < 8).length / ds.length * 100), on: Math.round(inL / ds.length), behind: Math.round(outL / ds.length) };
  };
};
const rows = [];
try {
  if (wants('rooms')) {
    const page = await open({ width: 852, height: 393 }), E = (fn, arg) => page.evaluate(fn, arg);
    await page.goto(base + '?debug&posts&autostart&fixedstep&fresh');
    await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && !window.__remnant.world.transitioning, null, { timeout: 60000 });
    await E(tools);
    await E(() => {
      const r = window.__remnant, w = r.world, game = w.game; game.loop.stop(); let now = game.loop.time;
      // The story's people stand where they do, and none of its scenes begin.
      const st = w.classic.story; for (const k of ['onEnter', 'onTrigger']) st[k] = () => {}; if (r.G.ui?.closeAll) r.G.ui.closeAll();
      w.save.level = 30; w.refreshStats(); window.solid = (x, y) => { const t = w.tileAt(x, y); return [1, 2, 3, 6, 9].includes(t); };
      window.step = (n) => { for (let i = 0; i < n; i++) game[i % 15 === 14 || i === n - 1 ? 'step' : 'headlessStep'](now += 1000 / 60, 1000 / 60); };
    });
    let ids = await E(() => Object.keys(window.__remnant.rooms).filter((id) => id !== 'trial_arena').concat('trial_arena'));
    const [k, of] = pick.split('/').map(Number);
    ids = of ? ids.filter((_, i) => i % of === k) : pick.includes(',') ? ids.filter((id) => pick.split(',').includes(id)) : ids.filter((id) => id.startsWith(pick));
    for (const id of ids) {
      const got = await E(async (id) => {
        const r = window.__remnant, w = r.world, cam = w.cameras.main;
        for (const k of ['intro_done', 'cold_open', 'ending_done']) w.save.flags[k] = true;
        w.goTo(id, Object.keys(r.rooms[id].spawns)[0]);
        for (let i = 0; i < 40 && (w.room.id !== id || w.transitioning); i++) { window.step(10); await new Promise((d) => setTimeout(d, 0)); }
        if (w.room.id !== id) return null;
        window.step(30); r.G.inCutscene = false; document.querySelectorAll('.dialogue, .title-card, .layer').forEach((e) => e.remove());
        // The ground nearest the middle that he can stand on.
        const W = w.gw * 16, spots = [0.5, 0.32, 0.7], hero = [], shots = []; let first = '';
        // The camera set down where it is wanted, and the room's art and actors drawn again for that view.
        const aim = (x, y) => { cam.centerOn(x, y); cam.preRender(); w.art.render(); w.classic.render(); };
        const wait = () => new Promise((d) => setTimeout(d, 0));
        for (const at of spots) {
          let feet = 0, x = W * at; for (let tx = 0; tx < 14 && !feet; tx++) for (const s of [1, -1]) { const cx = Math.floor(W * at / 16) + s * tx; for (let y = 3; y < w.gh - 1; y++) if (!window.solid(cx, y - 1) && !window.solid(cx, y - 2) && !window.solid(cx, y - 3) && window.solid(cx, y)) { feet = y * 16; x = cx * 16 + 8; } if (feet) break; }
          if (!feet) { x = w.player.x; feet = w.player.feet; }
          w.player.placeAt(x, feet, 1); window.step(16); w.player.hp = w.player.maxHp; w.player.invuln = 0; w.player.sprite.setAlpha(1); const after = cam._follow; cam._follow = null; aim(w.player.x, w.player.feet - 24); await wait();
          await window.picture(); const shown = await window.picture(), parts = w.children.list.filter((o) => o.visible && (o === w.player.sprite || o.getData?.('hero')));
          for (const o of parts) o.setVisible(false); const gone = await window.picture(); for (const o of parts) o.setVisible(true); cam._follow = after;
          hero.push(window.standsOut(shown, gone)); if (!first) first = shown.toDataURL();
        }
        const foes = [];
        for (const e of w.classic.ents.filter((e) => e.isFoe && e.kind && !e.remove && !e.dying).slice(0, 3)) {
          w.player.placeAt(Math.max(24, e.x - 84), e.y - 2, 1); const ex = e.x, ey = e.y; window.step(3); w.player.hp = w.player.maxHp; w.player.invuln = 0; if (Math.abs(e.x - ex) + Math.abs(e.y - ey) > 60 || !w.classic.ents.includes(e)) continue; const after = cam._follow; cam._follow = null; aim(e.x - 42, e.y - 24); await wait(); await window.picture(); const shown = await window.picture(), s = window.bodyOut(shown, e); cam._follow = after;
          if (s) foes.push({ kind: e.kind, ...s }); if (shots.length < 1) shots.push(shown.toDataURL());
        }
        return { first, foe: shots[0], hero, foes };
      }, id).catch((e) => { errors.push(`${id}: ${e.message}`); return null; });
      if (!got) { console.log(`${id}: not photographed`); continue; }
      await save(`room-${id}`, got.first); if (got.foe) await save(`foe-${id}`, got.foe);
      const h = got.hero.filter(Boolean), worst = h.sort((a, b) => a.edge - b.edge)[0];
      rows.push({ id, hero: worst, foes: got.foes });
      console.log(`${id}: hero edge ${worst?.edge} lost ${worst?.lost}% (${worst?.on} on ${worst?.behind}); foes ${got.foes.map((f) => `${f.kind} ${f.edge}/${f.lost}%`).join(', ')}`);
    }
    await page.context().close();
  }
  if (wants('horde')) {
    const page = await open({ width: 393, height: 852 }), E = (fn, arg) => page.evaluate(fn, arg);
    await page.goto(base + '?debug&horde&nocamp&fixedstep'); await page.waitForFunction(() => window.__remnant?.horde?.hero?.sprite && window.__remnant.game.scene.isActive('horde'), null, { timeout: 60000 }); await E(tools);
    for (let n = 1; n <= 9; n++) {
      const s = await E(async (n) => {
        const h = window.__remnant.horde, game = h.game; h.hurtHero = () => {}; h.startStage?.(n); if (!h.startStage) { h.stage = n; h.scene.restart?.({ from: 'title', stage: n }); }
        for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; h.spawnFoe(h.hero.x + Math.cos(a) * (70 + (i % 5) * 26), h.hero.y + Math.sin(a) * (70 + (i % 5) * 26)); }
        const to = game.loop.frame + 25; await new Promise((d) => { const t = () => (game.loop.frame >= to ? d() : requestAnimationFrame(t)); t(); });
        const o = h.hero.sprite; game.loop.sleep(); await window.picture(); const shown = await window.picture(); o.setVisible(false); const gone = await window.picture(); o.setVisible(true); game.loop.wake();
        return { url: shown.toDataURL(), hero: window.standsOut(shown, gone) };
      }, n).catch((e) => { errors.push(`horde ${n}: ${e.message}`); return null; });
      if (s) { await save(`horde-${n}`, s.url); rows.push({ id: `horde-${n}`, hero: s.hero }); console.log(`horde ${n}: hero ${JSON.stringify(s.hero)}`); }
    }
    await page.context().close();
  }
  if (wants('watch')) {
    const page = await open({ width: 393, height: 852 }), E = (fn, arg) => page.evaluate(fn, arg);
    await page.goto(base + '?debug&posts'); await page.waitForFunction(() => document.querySelector('[data-k=title_watch]')); await page.waitForTimeout(800); await page.click('[data-k=title_watch]');
    await page.waitForFunction(() => window.__remnant?.watch?.w, null, { timeout: 60000 });
    for (let i = 0; i < 8; i++) {
      await E((i) => { const sc = window.__remnant.watch, w = sc.w; w.best = 90; Object.assign(w.up, { attack: 5, health: 300 }); sc.ui.closeCard?.(); document.querySelectorAll('.wt-card, .coach').forEach((e) => e.remove()); sc.startStage(i * 10 + 3); }, i);
      await page.waitForTimeout(2200); await page.screenshot({ path: `${out}/watch-${i + 1}.png` });
    }
    await page.context().close();
  }
  if (wants('home')) {
    for (const [n, viewport] of [['home', { width: 393, height: 852 }], ['home-wide', { width: 852, height: 393 }]]) { const page = await open(viewport); await page.goto(base + '?debug&posts'); await page.waitForFunction(() => document.querySelector('[data-k=title_watch]')); await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${n}.png` }); await page.context().close(); }
  }
  await writeFile(`${out}/stands-out${part ? '-' + part : ''}${pick ? '-' + pick.replace('/', 'of').slice(0, 40) : ''}.json`, JSON.stringify(rows, null, 1));
  if (errors.length) console.log('errors', errors.slice(0, 6).join('\n'));
} finally { await browser.close(); close(); }
