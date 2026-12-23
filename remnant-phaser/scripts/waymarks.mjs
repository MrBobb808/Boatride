// Waymarks (src/game/waymarks.ts): the hook-ring the Sundered Chains catch, the warm vent Uri's Updraft rides, the
// cracked wall any hero breaks into a room it hid, and the hidden chest. Proved in a small room added at run time and
// played frame by frame at 60 fps: a ring lights only when its whole way is clear, is caught by key, by touch and by
// pad, and sets Elior on its footing; a blow, a door, a switch or a jump lets him go cleanly; the vent carries Uri to
// its top and nobody else; the wall and its room look, read on the map and block as stone until three blows (any
// hero's) bring it down, and stay open after. No hero ever ends inside stone.
// Then the hidden rooms of Chapters II, X and XIV (src/game/secrets.ts): no plain jump reaches one, from any footing near
// it (and which two an air dash alone does); every hero gets in by the second way; each is entered by its waymark, pays once, shows on the map and in the
// Chapters page's count only when found; and the guide never leads to one. Run after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];

/** Open the game on the test room, its loop stopped and stepped by hand. */
const open = async (ctx, quality = 'low') => {
  const page = await ctx.newPage();
  await page.addInitScript((q) => { window.__q = q; }, quality);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); if (m.text().includes('[waymarks]')) errors.push(m.text()); });
  await page.addInitScript(() => {
    localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ fps: 'auto', quality: window.__q ?? 'low', coach: false }));
    // A pad that is there only once a test asks for it.
    window.__pad = { index: 0, id: 'DualSense Wireless Controller', mapping: 'standard', connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 })) };
    navigator.getGamepads = () => (window.__padOn ? [window.__pad] : []);
  });
  await page.goto(base + '?debug&nostory&autostart&fresh&fixedstep');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && window.__remnant.phys.backend === 'wasm', null, { timeout: 60000 });
  await page.evaluate(() => {
    const R = window.__remnant, { world: w, game, rooms } = R;
    game.loop.stop();
    // The room: floor on row 34, a ledge on row 25 with a ring on a crook, a one-way loft on row 16 under a ring on a
    // chain, a ring walled off, a vent below a shelf on row 18, and a mass of rock with a room in it.
    const W = 88, H = 38, g = Array.from({ length: H }, () => Array(W).fill('.'));
    const rect = (x, y, ww, hh, ch) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) g[j][i] = ch; };
    rect(0, 0, W, 2, '#'); rect(0, 0, 2, H, '#'); rect(W - 2, 0, 2, H, '#'); rect(0, 34, W, 4, '#');
    rect(20, 25, 8, 2, '#'); rect(30, 6, 5, 1, '#'); rect(33, 16, 6, 1, '=');
    rect(3, 28, 7, 1, '#'); rect(3, 21, 1, 7, '#');
    rect(48, 18, 6, 1, '#'); rect(64, 24, 22, 10, '#');
    rooms.wm_test = { ...rooms.crypt, id: 'wm_test', name: 'The Proving Room', biome: 'crypt', interior: true, dark: 0.45, w: W, h: H, rows: g.map((r) => r.join('')),
      spawns: { start: { x: 12, y: 34, face: 1 }, far: { x: 58, y: 34, face: 1 } }, exits: [],
      ents: [{ t: 'light', k: 'torch', x: 14, y: 30 }, { t: 'light', k: 'torch', x: 42, y: 30 }, { t: 'light', k: 'torch', x: 60, y: 31 }, { t: 'light', k: 'brazier', x: 75, y: 34, cond: 'wm_t_wall' },
        { t: 'chest', x: 72, y: 34, id: 'wm_t_chest', secret: true, loot: [{ silver: 50 }] }] };
    R.waymarkData.addWaymarks('wm_test',
      { t: 'ring', id: 't_crook', x: 18, y: 22, to: { x: 21, y: 25 } },
      { t: 'ring', id: 't_chain', x: 32, y: 14, to: { x: 35, y: 16 } },
      { t: 'ring', id: 't_shut', x: 6, y: 25, to: { x: 6, y: 28 } },
      { t: 'vent', id: 't_vent', x: 43, y: 34, w: 4, h: 18 },
      { t: 'crack', id: 't_wall', x: 64, y: 30, w: 2, h: 4, hides: { x: 66, y: 28, rows: ['............', '............', '............', '............', '............', '............'] } });
    w.save.level = 30; w.save.flags.sundered_chains = true; w.save.flags.relic_taken = true; w.refreshStats();
    w.classic.storyEnabled = true;
    // Frames are played without being painted (software GL is most of their cost); a picture paints its own. The
    // camera still follows, for a ring lights only in view.
    let now = game.loop.time, paint = false; const render = game.scene.render.bind(game.scene); game.scene.render = (r) => { if (paint) render(r); else w.cameras.main.preRender(); };
    const art = w.art.render.bind(w.art); w.art.render = () => { if (paint) art(); };
    const T = (window.T = {
      w, stuck: 0, frames: 0,
      /** `n` frames of 1/60 s; every one checks that his body is out of the stone. */
      step(n = 1) {
        for (let i = 0; i < n; i++) {
          game.step((now += 1000 / 60), 1000 / 60); T.frames++;
          const b = w.player.body; if (!b || w.transitioning) continue;
          for (let y = Math.floor((b.top + 1) / 16); y <= Math.floor((b.bottom - 1) / 16); y++) for (let x = Math.floor((b.left + 1) / 16); x <= Math.floor((b.right - 1) / 16); x++)
            if ([1, 2, 3, 6, 9, 10].includes(w.tileAt(x, y))) T.stuck++;
        }
      },
      until(f, n = 600) { for (let i = 0; i < n; i++) { if (f()) return true; T.step(); } return !!f(); },
      show() { paint = true; T.step(1); paint = false; },
      tap(a) { w.controls.setTouch(a, true); T.step(2); w.controls.setTouch(a, false); },
      hero(h) { w.save.playableHero = h; w.refreshStats(); T.step(2); },
      put(col, row, face = 1) { const p = w.player; if (w.controls.axis) w.controls.setTouchAxis(0, 0); p.switchCd = 0; p.placeAt(col * 16 + 8, row * 16, face); p.hookCd = 0; p.invuln = 0; p.airJumps = 0; p.hp = p.maxHp; T.step(12); },
      at() { const p = w.player; return { col: Math.floor(p.x / 16), row: p.feet / 16, ground: p.onGround, state: p.state, ring: p.onRing?.id ?? null, gravity: p.body.gravity.y }; },
      go(spawn = 'start') { w.loadRoom('wm_test', spawn); T.step(20); },
    });
    T.go();
  });
  return page;
};

/** The keepsakes' names and lines (src/game/secrets.ts), and a find's. */
const KEPT = [...(await readFile(new URL('../src/game/secrets.ts', import.meta.url), 'utf8')).matchAll(/id: 'keep_\w+', name: '((?:\\'|[^'])+)', desc: '((?:\\'|[^'])+)'/g)].map((m) => [m[1], m[2]].map((x) => x.replace(/\\'/g, "'")));
assert.equal(KEPT.length, 4);
KEPT.push([KEPT[0][0], "Hidden room 3 of 3 in this chapter. It has a place in Remnant's Rest."]);
const shot = async (page, path) => { await page.evaluate(() => T.show()); await page.screenshot({ path }); };

try {
  const page = await open(await browser.newContext({ viewport: { width: 1180, height: 545 } }));
  const E = (fn, arg) => page.evaluate(fn, arg);
  const key = async (k) => { await page.keyboard.down(k); await E(() => T.step(2)); await page.keyboard.up(k); };

  // ---- the hook-ring: lit only in reach with a clear way, caught, reeled in, set down on its footing
  const lit = await E(() => { const M = T.w.waymarks; T.put(14, 34); T.step(8); const near = M.aimed?.id ?? null, ready = M.ready, key = M.key.visible ? M.key.text : null; T.put(40, 34, -1); T.step(8); const far = M.aimed?.id ?? null; T.put(7, 34, -1); T.step(8); const shut = M.aimed?.id ?? null; return { near, ready, key, far, shut, rings: M.rings.length }; });
  assert.deepEqual([lit.rings, lit.near, lit.ready], [3, 't_crook', true], `the ring in reach lights (${JSON.stringify(lit)})`);
  assert.equal(lit.key, 'Y', 'and says which key');
  assert.notEqual(lit.shut, 't_shut', 'a ring behind stone never lights');
  assert.equal(lit.far, null, 'nor one out of reach');
  await E(() => { T.put(14, 34); T.step(10); });
  await shot(page, 'qa/waymarks-ring.png');
  await key('KeyY');
  const thrown = await E(() => ({ ...T.at(), live: T.w.player.chainFx.a.live }));
  assert.deepEqual([thrown.state, thrown.ring], ['hook', 't_crook'], `Y throws the chain at the ring (${JSON.stringify(thrown)})`);
  await E(() => { T.until(() => T.w.player.hook.phase === 'reel'); T.step(5); });
  await shot(page, 'qa/waymarks-reel.png');
  const up = await E(() => { const f0 = T.frames; T.until(() => !T.w.player.onRing); T.until(() => T.w.player.onGround, 60); return { ...T.at(), took: T.frames - f0, stuck: T.stuck, live: T.w.player.chainFx.a.live, aimed: T.w.waymarks.aimed?.id ?? null }; });
  assert.deepEqual([up.row, up.ground, up.state, up.ring], [25, true, 'free', null], `the chain set him on the ledge nine tiles up (${JSON.stringify(up)})`);
  assert.ok(up.col >= 20 && up.col <= 27 && up.stuck === 0 && !up.live, `on the footing, never in stone, the chain gone (${JSON.stringify(up)})`);
  assert.equal(up.gravity > 1000, true, 'his weight is back');
  console.log(`Ring: lit in reach (not behind stone, nor far off); ${up.took} frames from the bite to the ledge, nine tiles up`);

  // ---- from that ledge the next ring, over a one-way loft, by touch
  const two = await E(() => { T.put(27, 25); T.step(8); const aimed = T.w.waymarks.aimed?.id; T.tap('chain'); T.until(() => !T.w.player.onRing); T.until(() => T.w.player.onGround, 60); return { aimed, ...T.at(), stuck: T.stuck }; });
  assert.deepEqual([two.aimed, two.row, two.ground, two.stuck], ['t_chain', 16, true, 0], `the touch button catches the second ring, up onto a one-way loft (${JSON.stringify(two)})`);

  // ---- and by a pad: Down + the heavy button, from a jump
  const pad = await E(() => {
    T.put(14, 34); window.__padOn = true; const b = window.__pad.buttons, press = (i, on) => { b[i].pressed = on; b[i].value = on ? 1 : 0; window.__pad.timestamp++; };
    press(0, true); T.step(10); const aloft = !T.w.player.onGround; window.__pad.axes[1] = 1; T.step(2); press(3, true); T.step(3); const at = T.at(); press(3, false); press(0, false); window.__pad.axes[1] = 0;
    T.until(() => !T.w.player.onRing); T.until(() => T.w.player.onGround, 60); const end = T.at(), device = T.w.controls.device; window.__padOn = false; T.step(2); return { aloft, at, end, device };
  });
  assert.ok(pad.aloft && pad.at.ring === 't_crook' && pad.end.row === 25, `Down + heavy on a pad catches it from the air (${JSON.stringify(pad)})`);
  console.log(`Ring: also by touch (onto a one-way loft) and by pad (${pad.device}) from a jump`);

  // ---- from every place on the floor: lit means it lands, and never in stone
  const sweep = await E(() => {
    const out = { tried: 0, landed: 0, bad: [] };
    for (let col = 3; col < 40; col++) for (const lift of [0, 14]) {
      T.put(col, 34, col < 18 ? 1 : -1); if (lift) { T.w.controls.setTouch('jump', true); T.step(lift); T.w.controls.setTouch('jump', false); }
      const r = T.w.waymarks.aim(); if (!r || !T.w.player.chainFree()) continue;
      out.tried++; T.tap('chain'); T.until(() => !T.w.player.onRing, 120); T.until(() => T.w.player.onGround, 90);
      const a = T.at(); if (a.row === r.landY / 16) out.landed++; else out.bad.push({ col, lift, id: r.id, ...a });
    }
    return { ...out, stuck: T.stuck };
  });
  assert.ok(sweep.tried >= 20 && sweep.landed === sweep.tried && sweep.stuck === 0, `a lit ring always lands him (${JSON.stringify(sweep)})`);
  console.log(`Ring: ${sweep.landed} of ${sweep.tried} throws from the whole floor, standing and in the air, landed; never in stone`);

  // ---- a foe at hand keeps the chain; Up asks for the ring all the same
  const foe = await E(() => {
    const w = T.w; T.put(14, 34); const f = w.classic.spawnEnemy('husk', w.player.x + 70, 34 * 16); f.hp = f.maxHp = 1e7; f.think = function () { this.body.vx = 0; }; T.step(8);
    const ready = w.waymarks.ready, aimed = w.waymarks.aimed?.id; T.tap('chain'); const lash = T.at(); T.until(() => w.player.state === 'free', 120); T.step(30);
    w.controls.setTouch('up', true); T.tap('chain'); const ring = T.at(); w.controls.setTouch('up', false); T.until(() => !w.player.onRing, 120); f.remove = true; T.step(3);
    return { ready, aimed, lash: lash.state, ring: ring.ring };
  });
  assert.deepEqual(foe, { ready: false, aimed: 't_crook', lash: 'attack', ring: 't_crook' }, 'beside a foe the chains fight, unless Up is held');

  // ---- letting go: a blow, Jump, Dodge, a switch, a door
  const cut = await E(() => {
    const w = T.w, out = {}, grab = () => { T.put(14, 34); T.tap('chain'); T.until(() => w.player.hook.phase === 'reel', 40); T.step(4); return w.player.onRing?.id; };
    const settle = () => { T.until(() => w.player.onGround && w.player.state === 'free', 240); return T.at(); };
    out.g1 = grab(); w.player.hurt({ dmg: 1, dir: -1 }); out.hurt = T.at(); T.step(1); out.hurtLive = w.player.chainFx.a.live; out.hurtEnd = settle();
    out.g2 = grab(); w.controls.setTouch('jump', true); T.step(1); w.controls.setTouch('jump', false); out.jump = T.at(); out.jumpEnd = settle();
    out.g3 = grab(); w.controls.setTouch('dodge', true); T.step(1); w.controls.setTouch('dodge', false); out.dodge = T.at(); out.dodgeEnd = settle();
    out.g4 = grab(); w.player.switchCd = 0; out.switched = w.player.switchHero('tirzah'); out.sw = { ...T.at(), hero: w.player.hero }; out.swEnd = settle();
    T.hero('elior'); out.g5 = grab(); w.save.playableHero = 'uri'; T.step(1); out.set = T.at(); out.setEnd = settle(); T.hero('elior');
    out.g6 = grab(); w.classic.storyEnabled = false; w.goTo('sanctuary', 'start'); out.door = T.at(); T.until(() => !w.transitioning, 200); T.step(20); out.doorEnd = { room: w.room.id, ...T.at(), rings: w.waymarks.rings.length }; w.classic.storyEnabled = true; T.go();
    return { ...out, stuck: T.stuck };
  });
  for (const k of ['g1', 'g2', 'g3', 'g4', 'g5', 'g6']) assert.equal(cut[k], 't_crook', `${k}: he was on the ring (${JSON.stringify(cut[k])})`);
  assert.deepEqual([cut.hurt.state, cut.hurt.ring, cut.hurtLive], ['hurt', null, false], `a blow breaks the pull (${JSON.stringify(cut.hurt)})`);
  assert.deepEqual([cut.jump.ring, cut.dodge.ring, cut.dodge.state], [null, null, 'airdash'], 'Jump lets go; Dodge lets go into the air dash');
  assert.deepEqual([cut.switched, cut.sw.ring, cut.sw.hero, cut.sw.state], [true, null, 'tirzah', 'free'], 'a switch lets go, and the next hero is free');
  assert.deepEqual([cut.set.ring, cut.set.state], [null, 'free'], 'however the hero changes');
  assert.deepEqual([cut.door.ring, cut.doorEnd.room, cut.doorEnd.ground, cut.doorEnd.rings], [null, 'sanctuary', true, 0], 'a door lets go, and the next room has no marks of this one');
  for (const k of ['hurtEnd', 'jumpEnd', 'dodgeEnd', 'swEnd', 'setEnd']) assert.ok(cut[k].ground && cut[k].gravity > 1000, `${k}: back on his feet (${JSON.stringify(cut[k])})`);
  assert.equal(cut.stuck, 0, 'never in stone');
  console.log('Ring: a blow, Jump, Dodge, a switch, another hero and a door each let go cleanly');

  // ---- and whatever else takes him off it: the transformation, the super, an exchange of places. The ring is let go for
  // good: it lights again, and the next throw at a foe goes to the foe
  const taken = await E(() => {
    const w = T.w, out = {}, M = w.waymarks; let p = w.player;
    for (const how of ['transform', 'ultimate', 'exchange']) {
      T.go(); T.hero('elior'); p = w.player; p.mantleT = p.formT = 0; w.save.mantle = 100; w.save.rally = 100; w.save.supers = { elior: 'rally' }; w.classic.duel = false;
      T.put(14, 34); T.tap('chain'); T.until(() => p.hook.phase === 'reel', 40); T.step(4); const on = p.onRing?.id;
      if (how === 'exchange') p.placeAt(12 * 16 + 8, 34 * 16); else T.tap(how);
      const state = p.state, ring = p.onRing?.id ?? null; T.step(40); T.until(() => p.state === 'free' && p.onGround, 400); T.step(12);
      const a = T.at(), again = M.aimed?.id ?? null, ready = M.ready;
      // No placing by hand from here: he throws from where it left him.
      p.face = 1; p.hookCd = 0; const f = w.classic.spawnEnemy('husk', p.x + 150, 34 * 16); f.hp = f.maxHp = 1e7; f.think = function () { this.body.vx = 0; }; T.step(4); const hp = f.hp; T.tap('chain'); const thrown = T.at(); T.until(() => p.state !== 'hook', 120); T.step(20);
      out[how] = { on, state, ring, row: a.row, again, ready, thrown: thrown.state, at: thrown.ring, hit: f.hp < hp, end: T.at().row }; f.remove = true; T.step(3);
    }
    p.mantleT = p.formT = 0; w.save.mantle = w.save.rally = 0; T.go(); return { ...out, stuck: T.stuck };
  });
  for (const [how, state] of [['transform', 'transform'], ['ultimate', 'scripted'], ['exchange', 'free']])
    assert.deepEqual(taken[how], { on: 't_crook', state, ring: null, row: 34, again: 't_crook', ready: true, thrown: 'hook', at: null, hit: true, end: 34 }, `${how}: the ring is let go, lights again, and the next throw takes the foe (${JSON.stringify(taken[how])})`);
  assert.equal(taken.stuck, 0, 'never in stone');
  console.log('Ring: the transformation, the super and an exchange let go too; it lights again, and the next throw takes a foe');

  // ---- the chains are Elior's, and must have been won
  const others = await E(() => {
    const w = T.w, out = {}; for (const h of ['tirzah', 'uri', 'barak']) { T.hero(h); T.put(14, 34); T.step(8); out[h] = w.waymarks.aimed?.id ?? null; out[h + 'Hint'] = w.waymarks.hint; }
    T.hero('elior'); w.save.flags.sundered_chains = false; T.put(14, 34); T.step(8); out.none = w.waymarks.aimed?.id ?? null; w.save.flags.sundered_chains = true; return out;
  });
  assert.deepEqual([others.tirzah, others.uri, others.barak, others.none], [null, null, null, null], 'no ring lights for the others, nor before the chains are won');
  assert.match(others.tirzahHint, /Elior's chains/, 'the others are told whose it is');

  // ---- the warm vent: Uri, holding Jump, to the top and onto the shelf; let go, he comes down
  await E(() => { T.hero('uri'); T.put(44, 34); T.step(30); });
  await shot(page, 'qa/waymarks-vent.png');
  const ride = await E(() => {
    const w = T.w, p = w.player, c = w.controls; const hint = w.waymarks.hint;
    c.setTouch('jump', true); T.step(1); let top = 1e9; for (let i = 0; i < 100; i++) { T.step(); top = Math.min(top, p.feet); } const held = T.at(); window.__top = top;
    return { hint, held, top: top / 16, tally: w.waymarks.tally.vent, stuck: T.stuck };
  });
  await shot(page, 'qa/waymarks-vent-top.png');
  const shelf = await E(() => { const w = T.w, c = w.controls; c.setTouchAxis(1, 0); T.until(() => w.player.onGround || w.player.x > 51 * 16, 200); c.setTouchAxis(0, 0); T.until(() => w.player.onGround, 200); c.setTouch('jump', false); return { ...T.at(), stuck: T.stuck }; });
  assert.match(ride.hint, /Hold \{jump\}/, 'the vent says how');
  assert.ok(ride.held.row > 15 && ride.held.row < 17.5 && !ride.held.ground, `held, he hovers at the top of the column (${JSON.stringify(ride)})`);
  assert.deepEqual([shelf.row, shelf.ground, shelf.stuck], [18, true, 0], `and steers out onto the shelf sixteen tiles up (${JSON.stringify(shelf)})`);
  const plain = await E(() => {
    const w = T.w, out = {}, c = w.controls, apex = () => { c.setTouch('jump', true); let top = 1e9; for (let i = 0; i < 90; i++) { T.step(); top = Math.min(top, w.player.feet); } c.setTouch('jump', false); T.until(() => w.player.onGround, 200); return (34 * 16 - top) / 16; };
    T.put(38, 34); out.beside = apex(); for (const h of ['elior', 'tirzah', 'barak']) { T.hero(h); T.put(44, 34); out[h] = apex(); }
    // Let go halfway: down he comes. A blow halfway: the same, and holding on takes him up again.
    T.hero('uri'); T.put(44, 34); c.setTouch('jump', true); T.step(30); const mid = w.player.feet; c.setTouch('jump', false); T.step(20); out.letgo = w.player.feet > mid; T.until(() => w.player.onGround, 200);
    T.put(44, 34); c.setTouch('jump', true); T.step(30); w.player.hurt({ dmg: 1, dir: 0 }); T.step(1); const h0 = w.waymarks.tally.vent; T.step(8); out.hurtRides = w.waymarks.tally.vent - h0; out.hurtState = w.player.state; c.setTouch('jump', false); T.until(() => w.player.onGround, 200);
    // A switch halfway: the next hero falls.
    T.put(44, 34); c.setTouch('jump', true); T.step(30); w.player.switchCd = 0; out.sw = w.player.switchHero('barak'); const y = w.player.feet; c.setTouch('jump', false); T.step(24); out.fell = w.player.feet > y; T.until(() => w.player.onGround, 200); T.hero('elior');
    return { ...out, stuck: T.stuck };
  });
  assert.ok(plain.beside < 6 && plain.elior < 6 && plain.tirzah < 6 && plain.barak < 6, `beside it, or as another hero, a jump is only a jump (${JSON.stringify(plain)})`);
  assert.deepEqual([plain.letgo, plain.hurtRides, plain.hurtState, plain.sw, plain.fell, plain.stuck], [true, 0, 'hurt', true, true, 0], `letting go, a blow and a switch each end the ride (${JSON.stringify(plain)})`);
  console.log(`Vent: Uri rode it to row ${ride.held.row.toFixed(1)} (${(34 - ride.top).toFixed(1)} tiles; beside it a jump is ${plain.beside.toFixed(1)}) and out onto the shelf; the others only jump`);

  // ---- the cracked wall: stone to the eye, the map and the body; three blows; the room behind it
  const chestRead = () => E(() => { const w = T.w; return { cover: w.waymarks.covers(72 * 16, 34 * 16), prompt: w.classic.ents.find((e) => e.idKey === 'wm_t_chest')?.prompt(), cavity: w.tileAt(70, 31), wall: w.tileAt(64, 32), map: w.room.rows[31].slice(64, 78), art: w.art.cache.grid.get(70, 31), flag: !!w.save.flags.wm_t_wall, lamps: w.classic.ents.filter((e) => 'hanging' in e && e.smash && w.waymarks.covers(e.x, e.y)).length }; });
  await E(() => { T.put(60, 34); T.step(20); });
  await shot(page, 'qa/waymarks-crack.png');
  const shutWall = await chestRead();
  assert.deepEqual(shutWall, { cover: true, prompt: '', cavity: 0, wall: 6, map: '##############', art: 1, flag: false, lamps: 0 }, 'unbroken: the room behind is stone in the picture and on the map, its chest silent, the wall solid');
  const blows = {};
  for (const hero of ['elior', 'tirzah', 'uri', 'barak']) {
    blows[hero] = await E(async (hero) => {
      const w = T.w; delete w.save.flags.wm_t_wall; delete w.save.flags['broken:wm_test']; T.go('far'); T.hero(hero); T.put(hero === 'elior' || hero === 'barak' ? 62 : 58, 34);
      const n0 = w.waymarks.tally.blows; let presses = 0; const chipped = [];
      while (!w.save.flags.wm_t_wall && presses < 24) { T.tap('attack'); presses++; T.step(26); const b = w.waymarks.tally.blows - n0; if (b && b !== chipped.at(-1)) chipped.push(b); }
      return { presses, blows: w.waymarks.tally.blows - n0, open: w.tileAt(64, 32) === 0 && w.tileAt(65, 30) === 0, chipped };
    }, hero);
    assert.ok(blows[hero].open && blows[hero].blows === 3, `${hero} breaks it in three blows (${JSON.stringify(blows[hero])})`);
  }
  // From further off through other stone nothing chips it, and Elior's whirl counts once a beat.
  const chipOnce = await E(() => {
    const w = T.w; delete w.save.flags.wm_t_wall; delete w.save.flags['broken:wm_test']; T.go('far'); T.hero('elior'); const n = w.waymarks.tally.blows;
    const box = { x: 60 * 16, y: 30 * 16, w: 80, h: 40 }; T.put(61, 34); w.strikeLamps(box); w.strikeLamps(box); w.strikeLamps(box); return w.waymarks.tally.blows - n;
  });
  assert.equal(chipOnce, 1, 'one swing is one blow');
  await shot(page, 'qa/waymarks-chipped.png');
  await E(() => { const w = T.w; T.put(62, 34); while (!w.save.flags.wm_t_wall) { T.tap('attack'); T.step(18); } T.step(10); });
  await shot(page, 'qa/waymarks-fall.png');
  const opened = await chestRead();
  assert.deepEqual([opened.cover, opened.prompt, opened.wall, opened.map, opened.flag], [false, 'Open', 0, '..............', true], `fallen: the room is there, on the map too (${JSON.stringify(opened)})`);
  const inside = await E(() => { const w = T.w; w.controls.setTouchAxis(1, 0); T.until(() => w.player.x > 71.6 * 16, 200); w.controls.setTouchAxis(0, 0); T.step(40); return { ...T.at(), stuck: T.stuck }; });
  assert.ok(inside.col >= 71 && inside.row === 34 && inside.stuck === 0, `he walks in (${JSON.stringify(inside)})`);
  await shot(page, 'qa/waymarks-chest.png');
  const loot = await E(() => { const w = T.w; w.controls.setTouch('interact', true); T.step(2); w.controls.setTouch('interact', false); T.step(20); const took = w.save.opened.includes('wm_t_chest'); w.persist(); T.go('far'); return { took, wall: w.tileAt(64, 32), marks: w.waymarks.cracks.length, chest: w.classic.ents.find((e) => e.idKey === 'wm_t_chest')?.open }; });
  assert.deepEqual(loot, { took: true, wall: 0, marks: 0, chest: true }, 'the chest opens, and the wall stays down when he comes back');
  // The Trumpet's own way of breaking it still works, and another journey finds its wall whole.
  const horn = await E(() => { const w = T.w; delete w.save.flags.wm_t_wall; delete w.save.flags['broken:wm_test']; T.go('far'); const whole = w.tileAt(64, 32); w.classic.breakWalls(64 * 16, 32 * 16, 40, true); T.step(2); return { whole, down: w.tileAt(64, 32), flag: w.save.flags.wm_t_wall, map: w.room.rows[31][70] }; });
  assert.deepEqual(horn, { whole: 6, down: 0, flag: true, map: '.' }, 'the Trumpet brings it down as well');
  console.log(`Cracked wall: stone till it falls; ${Object.entries(blows).map(([h, b]) => `${h} ${b.presses} presses`).join(', ')}; the chest behind opens; the wall stays down`);

  // ---- on a phone, sideways and upright: the CHAINS button comes up for a ring with no foe about, and is big enough
  for (const [name, view] of [['side', { width: 874, height: 402 }], ['up', { width: 402, height: 874 }]]) {
    const phone = await open(await browser.newContext({ ...devices['iPhone 13'], viewport: view }), 'medium');
    const btn = await phone.evaluate(() => {
      const w = T.w, hud = window.__remnant.game.scene.getScene('hud'), b = hud.btns.find((x) => x.a === 'chain'), scale = devicePixelRatio > 1 ? window.__remnant.game.scale.width / innerWidth : 1;
      w.controls.setTouchAxis(0, 0); T.put(36, 34); T.step(240); const away = b.live; T.put(14, 34); T.step(30); return { away, live: b.live, label: b.t.text, stroke: hud.ring.visible && Math.hypot(hud.ring.x - b.x, hud.ring.y - b.y) < 1 ? hud.ring.lineWidth / hud.k : 0, px: (b.r * 2) / scale, x: b.x, y: b.y };
    });
    assert.ok(!btn.away && btn.live && btn.label === 'Hook' && btn.stroke > 3 && btn.px >= 44, `${name}: the chain button comes up by a ring, lit round, 44 px or more (${JSON.stringify(btn)})`);
    await shot(phone, `qa/waymarks-phone-${name}.png`);
    const done = await phone.evaluate(() => { const hud = window.__remnant.game.scene.getScene('hud'), b = hud.btns.find((x) => x.a === 'chain'); const pt = { id: 7, x: b.x, y: b.y, wasTouch: true }; hud.onDown(pt); T.step(2); hud.onUp(pt); T.until(() => !T.w.player.onRing); T.until(() => T.w.player.onGround, 60); return T.at(); });
    assert.equal(done.row, 25, `${name}: a thumb on it carries him up (${JSON.stringify(done)})`);
    await phone.evaluate(() => { T.hero('uri'); T.put(44, 34); T.w.controls.setTouch('jump', true); T.step(26); T.w.controls.setTouch('jump', false); });
    await shot(phone, `qa/waymarks-phone-vent-${name}.png`);
    await phone.evaluate(() => { T.hero('elior'); T.put(61, 34); T.step(40); });
    await shot(phone, `qa/waymarks-phone-crack-${name}.png`);
    await phone.evaluate(() => { const w = T.w; T.put(62, 34); while (!w.save.flags.wm_t_wall) { T.tap('attack'); T.step(18); } T.step(12); });
    await shot(phone, `qa/waymarks-phone-fall-${name}.png`);
    await phone.evaluate(() => { T.put(69, 34); T.step(60); });
    await shot(phone, `qa/waymarks-phone-chest-${name}.png`);
    await phone.context().close();
  }
  console.log('Phone: the chain button comes up beside a ring, sideways and upright, and carries him up');

  // ================================================================ the hidden rooms (src/game/secrets.ts)
  const hid = await open(await browser.newContext({ viewport: { width: 1180, height: 545 } }));
  const H = (fn, arg) => hid.evaluate(fn, arg);
  await H(() => {
    const R = window.__remnant, w = T.w, f = w.save.flags;
    // The three chapters done, so that no opening or scene stands in the way (but not the shaking: its aftershocks would
    // knock him about mid-leap).
    for (const k of ['ending_done', 'ch2_intro', 'ch2_done', 'ch2_tower_down', 'gate_open', 'guard_cleared', 'ch10_intro', 'ch10_done', 'ch10_rescued', 'ch10_boundary_open', 'ch14_intro', 'ch14_done', 'ch14_refuge', 'ch14_cloud', 'ch14_princes_done', 'ch14_engine_done', 'ch14_gog_done', 'relic_taken']) f[k] = true;
    w.save.defeated.push('gatekeeper', 'marshal', 'kiln_overseer', 'grecia_prince', 'gog_prince', 'meshech_tubal', 'siege_colossus');
    // Each opening, from its parent: the rectangle, and what is at hand there.
    const mouth = (s) => R.waymarkData.WAYMARKS[s.parent].find((m) => m.id === s.id + '_mouth');
    T.secrets = R.secrets; T.mouth = mouth;
    const goTo = w.goTo.bind(w);
    Object.assign(T, {
      goTo, went: null,
      /** Stand in a parent with no foes about and its doors only noted, not taken. */
      stage(room) { w.goTo = goTo; w.loadRoom(room, 'start'); this.calm(); T.went = null; w.goTo = (to) => { T.went ??= to; }; },
      calm() { for (const e of w.classic.ents) if (e.isFoe) e.remove = true; T.step(3);  },
      plume(on) { const k = w.save.keyItems.indexOf('eagle_wings'); if (on && k < 0) w.save.keyItems.push('eagle_wings'); if (!on && k >= 0) w.save.keyItems.splice(k, 1); },
      /** One leap toward the mouth from (col, row): run, jump at `edge` (or walk off), a second jump once falling slower
       * than `v2`, an air dash once past `v3`. True if it carries him through the mouth's door. */
      leap(o) {
        const p = w.player, c = w.controls, d = o.dir; T.went = null; T.put(o.col, o.row, d); if (p.feet !== o.row * 16) return null;
        const edge = o.edge * 16 + 8; c.setTouchAxis(o.back ? -d : d, 0);
        let n = 0, airN = 0, jumped = false, two = false, dashed = false;
        while (n++ < 200 && !T.went) {
          if (!jumped && !o.walk && (p.x - edge) * d >= 0) { c.setTouch('jump', true); jumped = true; }
          T.step();
          if (!p.onGround) airN++; else if (airN > 3) break;
          if (o.back && airN === o.back) c.setTouchAxis(d, 0);
          const vy = p.body.velocity.y;
          if (o.v2 !== undefined && !two && airN > 4 && vy > o.v2) { c.setTouch('jump', false); T.step(); c.setTouch('jump', true); two = true; }
          else if (o.v3 !== undefined && !dashed && (two || o.v2 === undefined) && airN > 8 && p.body.velocity.y > o.v3 && p.body.velocity.y > -200) { c.setTouch('dodge', true); T.step(2); c.setTouch('dodge', false); dashed = true; }
        }
        // Landed inside, short of the door: walk the last of it.
        const m = o.m; if (!T.went && p.onGround && Math.abs(p.feet - (m.y + m.h) * 16) < 1 && o.row !== m.y + m.h && Math.abs(p.x - (m.x + m.w / 2) * 16) < 144) { c.setTouchAxis(m.dir, 0); T.until(() => T.went, 90); }
        c.setTouch('jump', false); c.setTouchAxis(0, 0); T.until(() => p.onGround && p.state === 'free', 200);
        return T.went === o.id;
      },
    });
  });

  // ---- nine of them, three a chapter, each kind of waymark once; each joined both ways, and counted by its chapter
  const plan = await H(() => { const R = window.__remnant; return T.secrets.map((s) => { const m = T.mouth(s), r = R.rooms[s.id], p = R.rooms[s.parent]; return { ...s, m, door: p.exits.filter((e) => e.to === s.id).length, back: r.exits.map((e) => `${e.to}:${e.spawn}`), spawn: !!p.spawns[s.id], chest: r.ents.filter((e) => e.t === 'chest').map((e) => [e.id, e.secret]) }; }); });
  assert.equal(plan.length, 9);
  for (const ch of [2, 10, 14]) assert.deepEqual(plan.filter((s) => s.ch === ch).map((s) => s.mark).sort(), ['crack', 'ring', 'vent'], `Chapter ${ch} has one of each`);
  for (const s of plan) assert.deepEqual([s.door, s.back, s.spawn, s.chest], [1, [`${s.parent}:${s.id}`], true, [[`${s.id}_cache`, true]]], `${s.id}: joined to ${s.parent} both ways, one hidden chest`);
  assert.deepEqual(['legend', 'keepsake', 'page'].map((g) => plan.filter((s) => s.gift === g).length), [4, 4, 1]);

  // ---- no plain jump reaches one: from every ledge near by, running, walking off or stepping back under, at an even
  // pace and at the fastest the heroes can run
  const near = plan.filter((s) => s.mark !== 'crack'), DASHED = ['hid_kiln', 'hid_ember'];
  for (const s of near) {
    const r = await H((s) => {
      const w = T.w, m = s.m, d = m.dir, lip = d > 0 ? m.x : m.x + m.w - 1; T.stage(s.parent); T.hero('elior'); T.plume(false);
      const solid = (x, y) => { const t = w.tileAt(x, y); return t !== 0 && t !== 8 && t !== 5 && t !== 7; }, starts = [], floor = m.y + m.h;
      // The mouth's own footing, and the ledge before it, is already there.
      let own = lip; while (solid(own - d, floor)) own -= d;
      // Every place to stand within reach of a leap, the edges nearest the mouth first in each ledge.
      for (let y = 2; y < Math.min(w.gh, m.y + m.h + 9); y++) for (let k = -1; k < 18; k++) {
        const x = lip - d * (k + 1); if ((y === floor && (x - own) * d >= 0) || x < 1 || x >= w.gw - 1 || !solid(x, y) || solid(x, y - 1) || solid(x, y - 2)) continue;
        const edge = !solid(x + d, y) || solid(x + d, y - 1); if (edge || (k % 4 === 0)) starts.push([x, y]);
      }
      const base = w.eliorD.speed, out = { starts: starts.length, places: starts, tries: 0, into: [] };
      for (const speed of [base, 1.35]) { w.eliorD.speed = speed; for (const [x, y] of starts) for (const way of [{}, { walk: true }, { back: 5 }, { back: 12, walk: true }]) { const run = solid(x - d * 2, y) && !solid(x - d * 2, y - 1) && !way.back ? 2 : 0; out.tries++; if (T.leap({ col: x - d * run, row: y, edge: x, dir: d, m, id: s.id, ...way })) out.into.push([x, y, speed, way]); } }
      w.refreshStats(); return { ...out, stuck: T.stuck };
    }, s);
    assert.ok(r.starts >= 2 && r.tries >= 16, `${s.id}: places to try from (${JSON.stringify(r)})`);
    assert.deepEqual(r.into, [], `${s.id}: no plain jump reaches it (${JSON.stringify(r)})`);
    // One air dash, which every hero has from the start, does for the Kiln and the Ember Hollow if it is well timed; the
    // others ask the Plume as well.
    const dash = await H(([s, starts]) => {
      const w = T.w, d = s.m.dir, out = { tries: 0, into: [] };
      for (const [x, y] of starts) for (const walk of [false, true]) for (const v3 of [-190, -110, -30, 60, 150, 240, 330, 420]) { const run = w.tileAt(x - d * 2, y) !== 0 && w.tileAt(x - d * 2, y - 1) === 0 ? 2 : 0; out.tries++; if (T.leap({ col: x - d * run, row: y, edge: x, dir: d, m: s.m, id: s.id, walk, v3 })) out.into.push([x, y, walk, v3]); }
      return { ...out, stuck: T.stuck };
    }, [s, r.places]);
    assert.deepEqual([dash.into.length > 0, dash.stuck], [DASHED.includes(s.id), 0], `${s.id}: ${DASHED.includes(s.id) ? 'an air dash alone gets in' : 'an air dash alone does not'} (${JSON.stringify(dash)})`);
    console.log(`${s.id}: ${r.tries} plain leaps from ${r.starts} footings near it, none in; with an air dash ${dash.into.length} of ${dash.tries}`);
  }

  // ---- the second way: the Eagle Plume (and an air dash where the gap asks it), by every hero
  const SECOND = { hid_kiln: [17, 8, 1], hid_gallery: [69, 15, 1], hid_lookout: [94, 18, 1], hid_scrolls: [12, 14, -1], hid_cleft: [61, 24, 1], hid_ember: [59, 21, 1] };
  for (const s of near) {
    const got = {};
    for (const hero of ['elior', 'tirzah', 'uri', 'barak']) {
      got[hero] = await H(([s, hero, [x, y, d]]) => {
        const w = T.w; T.stage(s.parent); T.hero(hero); T.plume(true); w.waymarks.rings.length = w.waymarks.vents.length = 0; let tries = 0, hits = 0, first = null;
        for (const edge of s.id === 'hid_ember' ? [x] : [x, x - d * 2]) for (const v2 of [-150, -60, 40, 140]) for (const v3 of [undefined, -80, 20, 140]) { if (hits && tries >= 16) break; tries++; if (T.leap({ col: x - d * (s.id === 'hid_ember' ? 0 : 2), row: y, edge, dir: d, m: s.m, id: s.id, v2, v3 })) { hits++; first ??= { v2, v3: v3 ?? null }; } }
        return { tries, hits, first, stuck: T.stuck };
      }, [s, hero, SECOND[s.id]]);
    }
    console.log(`${s.id}: the second way in: ${Object.entries(got).map(([h, g]) => `${h} ${g.hits}/${g.tries}`).join(', ')} timings`);
    for (const [h, g] of Object.entries(got)) assert.ok(g.hits >= 2 && g.stuck === 0, `${s.id}: ${h} gets in without the waymark (${JSON.stringify(g)})`);
  }

  // ---- by its waymark, through the real doors: in, to the chest, paid once, counted, and out again
  await H(() => {
    const w = T.w, c = w.controls;
    Object.assign(T, {
      arrive(id) { const ok = T.until(() => w.room.id === id && !w.transitioning, 200); T.calm(); T.step(20); return ok; },
      /** Walks (and hops what stands in the way) to a column. */
      walk(col, n = 700) { const p = w.player; return T.until(() => { const dx = col * 16 + 8 - p.x, d = Math.sign(dx); if (Math.abs(dx) < 5) { c.setTouchAxis(0, 0); c.setTouch('jump', false); return true; } c.setTouchAxis(d, 0); const ahead = w.tileAt(Math.floor((p.x + d * 14) / 16), Math.floor((p.feet + 4) / 16)); c.setTouch('jump', p.onGround ? (d > 0 ? p.body.blocked.right : p.body.blocked.left) || ahead === 0 || ahead === 5 : p.body.velocity.y < 0); return false; }, n); },
      open() { const before = w.save.opened.length; w.controls.setTouch('interact', true); T.step(2); w.controls.setTouch('interact', false); T.step(200); return w.save.opened.length > before; },
      /** A page of the menu, read, and shut again. */
      async page(tab, read) { const wait = () => new Promise((r) => setTimeout(r, 60)), up = () => document.querySelector('[data-k=menu_resume]'); window.__remnant.G.ui.openMenu(tab); await wait(); const out = read(); for (let i = 0; i < 40 && up(); i++) { up().click(); await wait(); } return out; },
      note(ch) { return this.page('chapters', () => document.querySelector(`[data-k=ch_${ch}]`).querySelector('.plain')?.textContent ?? 'none'); },
      /** How many rooms the map draws, and what it says is explored. */
      async map() { const P = CanvasRenderingContext2D.prototype, s = P.strokeRect, clear = P.clearRect; let n = 0; P.clearRect = function (...a) { if (this.canvas.closest?.('.map-wrap')) n = 0; return clear.apply(this, a); }; P.strokeRect = function (...a) { if (this.canvas.closest?.('.map-wrap')) n++; return s.apply(this, a); }; const text = await this.page('map', () => document.querySelector('[data-k=explored]').textContent); P.strokeRect = s; P.clearRect = clear; return { n, text }; },
    });
    w.goTo = T.goTo; T.plume(true); w.save.gold = 0;
  });
  const names = { 2: 'II', 10: 'X', 14: 'XIV' }, FROM = { hid_kiln: [26, 27], hid_gallery: [66, 15], hid_lookout: [92, 18], hid_scrolls: [10, 24], hid_cleft: [57, 24], hid_ember: [59, 35], hid_names: [46, 32], hid_cellar: [3, 20], hid_press: [48, 22] };
  const seen = { 2: 0, 10: 0, 14: 0 };
  assert.match(await H(() => T.note(2)), /^0 of 3$/, 'the Chapters page counts them from nothing');
  assert.equal(await H(() => T.note(3)), 'none', 'a chapter without them says nothing of it');
  for (const s of plan) {
    const before = await H(async (s) => { const w = T.w; w.goTo = T.goTo; w.loadRoom(s.parent, 'start'); T.calm(); return { map: await T.map(), mouth: w.waymarks.mouths.map((m) => m.img.visible), sealed: w.room.rows[s.m.y + 1][s.m.x] === '#' }; }, s);
    assert.deepEqual([before.mouth, before.sealed], [[s.mark !== 'crack'], s.mark === 'crack'], `${s.id}: ${s.mark === 'crack' ? 'nothing shows but the cracks' : 'its mouth stands open'}`);
    await H(([s, [col, row]]) => { T.hero(s.mark === 'vent' ? 'uri' : 'elior'); T.put(col, row, s.m.dir); T.step(12); }, [s, FROM[s.id]]);
    await shot(hid, `qa/secret-${s.id}-way.png`);
    const way = await H((s) => {
      const w = T.w, c = w.controls, m = s.m, y = w.waymarks.tally;
      if (s.mark === 'ring') { const lit = w.waymarks.aimed?.id; T.tap('chain'); T.until(() => !w.player.onRing, 120); T.until(() => w.player.onGround, 60); if (lit !== s.id || w.player.feet !== (m.y + m.h) * 16) return { lit, ...T.at() }; }
      if (s.mark === 'vent') { c.setTouch('jump', true); T.until(() => w.player.feet < (m.y + m.h) * 16 - 4, 400); T.step(6); c.setTouchAxis(m.dir, 0); T.until(() => w.player.onGround || w.transitioning, 200); c.setTouch('jump', false); }
      if (s.mark === 'crack') { let n = 0; while (!w.save.flags['wm_' + s.id] && n++ < 12) { T.tap('attack'); T.step(22); } T.step(60); }
      c.setTouchAxis(m.dir, 0); T.until(() => w.transitioning || w.room.id === s.id, 200); c.setTouchAxis(0, 0); return { in: T.arrive(s.id), room: w.room.id, tally: { ...y }, stuck: T.stuck };
    }, s);
    assert.ok(way.in && way.stuck === 0, `${s.id}: its ${s.mark} leads in (${JSON.stringify(way)})`);
    // Inside: the chest walked to, opened, what it kept, the count.
    const inside = await H(async (s) => {
      const w = T.w, sv = w.save, pack = (l) => [sv.inventory.filter((i) => i.legend).length, sv.keyItems.filter((k) => k === s.item).length], slots0 = window.__remnant.psalms.slots(sv);
      const mapped = await T.map(), chest = window.__remnant.rooms[s.id].ents.find((e) => e.t === 'chest'), was = pack(), walked = T.walk(chest.x); T.step(20); const prompt = w.classic.updateInteract();
      return { mapped, was, walked, prompt, slots0, at: T.at() };
    }, s);
    assert.ok(inside.walked && inside.prompt === 'Open', `${s.id}: he walks to the chest (${JSON.stringify(inside)})`);
    await shot(hid, `qa/secret-${s.id}.png`);
    const paid = await H(async (s) => { const w = T.w, sv = w.save; const opened = T.open(); return { opened, now: [sv.inventory.filter((i) => i.legend).length, sv.keyItems.filter((k) => k === s.item).length], found: [...(sv.secretsFound ?? [])], slots: window.__remnant.psalms.slots(sv), note: await T.note(s.ch) }; }, s);
    seen[s.ch]++;
    assert.ok(paid.opened && paid.found.includes(s.id), `${s.id}: opened and found (${JSON.stringify(paid)})`);
    assert.deepEqual([paid.now[0] - inside.was[0], paid.now[1] - inside.was[1], paid.slots - inside.slots0], [s.gift === 'legend' ? 1 : 0, s.gift === 'legend' ? 0 : 1, s.gift === 'page' ? 1 : 0], `${s.id}: its ${s.gift} is in the pack (${JSON.stringify(paid)})`);
    assert.match(paid.note, new RegExp(`^${seen[s.ch]} of 3$`), `the Chapters page counts it (${paid.note})`);
    assert.equal(inside.mapped.n, before.map.n + 1, `${s.id}: on the map once entered, and not before (${JSON.stringify([before.map, inside.mapped])})`);
    assert.equal(inside.mapped.text.match(/(\d+)% explored/)[1] * 1 >= before.map.text.match(/(\d+)% explored/)[1] * 1, true, 'and never counted against the chapter\'s rooms');
    // Out by the door he came in by, onto the parent's floor, and not straight back in.
    const out = await H((s) => { const w = T.w, r = window.__remnant.rooms[s.id], e = r.exits[0]; const p = w.player; T.put(r.spawns.start.x, r.spawns.start.y, -s.m.dir); w.controls.setTouchAxis(-s.m.dir, 0); T.until(() => w.transitioning, 200); w.controls.setTouchAxis(0, 0); const ok = T.arrive(s.parent); T.step(60); return { ok, ...T.at(), room: w.room.id, stuck: T.stuck }; }, s);
    assert.ok(out.ok && out.room === s.parent && out.ground && out.stuck === 0, `${s.id}: and out again (${JSON.stringify(out)})`);
    // Again, on a replay of the chapter: open, empty, and nothing paid.
    const again = await H((s) => { const w = T.w, sv = w.save; sv.replay = s.ch; w.loadRoom(s.id, 'start'); T.calm(); const inv = sv.inventory.length, silver = sv.silver, keys = sv.keyItems.length, chest = w.classic.ents.find((e) => e.idKey === s.id + '_cache'); chest.interact(); w.secretOpened(s.id + '_cache', 0, 0); T.step(200); const r = { replay: sv.replay, open: chest.open, same: [sv.inventory.length - inv, sv.silver - silver, sv.keyItems.length - keys], found: sv.secretsFound.filter((x) => x === s.id).length }; delete sv.replay; return r; }, s);
    assert.deepEqual(again, { replay: s.ch, open: true, same: [0, 0, 0], found: 1 }, `${s.id}: found once, paid once, on a replay too`);
    console.log(`${s.id}: in by its ${s.mark}, a ${s.gift}, Hidden rooms ${seen[s.ch]}/3, out, and nothing on a second look`);
  }

  // A journey with every slot open already finds a legendary piece under the Page.
  const under = await H(() => { const w = T.w, sv = w.save, keys = sv.keyItems.slice(), found = sv.secretsFound.slice(); sv.keyItems = [...keys.filter((k) => !k.startsWith('psalter_')), 'psalter_1', 'psalter_2', 'psalter_3', 'psalter_4']; sv.secretsFound = []; const n = sv.inventory.filter((i) => i.legend).length; w.secretOpened('hid_kiln_cache', w.player.x, w.player.feet); const out = { slots: window.__remnant.psalms.slots(sv), page: sv.keyItems.includes('psalter_5'), legend: sv.inventory.filter((i) => i.legend).length - n }; sv.keyItems = keys; sv.secretsFound = found; return out; });
  assert.deepEqual(under, { slots: 7, page: true, legend: 1 }, 'the slots stay at seven, and the Page still pays');
  // So does any other found last: the Storm Prince's, beside his own piece, and Chapter I's in its chest.
  const last = await H(() => {
    const w = T.w, sv = w.save, keys = sv.keyItems.slice(), toast = w.toast, legends = () => sv.inventory.filter((i) => i.legend).length, out = {}; let said = []; w.toast = (t) => { said.push(t); toast.call(w, t); };
    const spoils = (pages) => { sv.keyItems = [...keys.filter((k) => !k.startsWith('psalter_')), ...pages]; delete sv.flags.tz_spoils_storm_prince; delete sv.flags.lg_spoils_storm_prince; said = []; const n = legends(); w.bossSpoils('storm_prince'); return { slots: window.__remnant.psalms.slots(sv), page: sv.keyItems.includes('psalter_4'), legends: legends() - n, more: said.some((t) => /one more Psalm can be worn/.test(t)), under: said.some((t) => /Psalter Page.*legendary piece/.test(t)) }; };
    out.fourth = spoils(['psalter_1', 'psalter_2', 'psalter_3']); out.fifth = spoils(['psalter_1', 'psalter_2', 'psalter_3', 'psalter_5']);
    sv.keyItems = [...keys.filter((k) => !k.startsWith('psalter_')), 'psalter_2', 'psalter_3', 'psalter_4', 'psalter_5']; let n = legends(); w.collect({ item: 'psalter_1' }); out.chest = legends() - n; n = legends(); w.collect({ item: 'psalter_1' }); out.twice = legends() - n;
    w.toast = toast; sv.keyItems = keys; return out;
  });
  assert.deepEqual(last, { fourth: { slots: 7, page: true, legends: 1, more: true, under: false }, fifth: { slots: 7, page: true, legends: 2, more: false, under: true }, chest: 1, twice: 0 }, 'whichever Page is found last pays a legendary piece, and says so');

  // ---- a cracked wall's second way: the Trumpet, blown before it
  for (const s of plan.filter((x) => x.mark === 'crack')) {
    const horn = await H(([s, [col, row]]) => { const w = T.w, sv = w.save; delete sv.flags['wm_' + s.id]; delete sv.flags['broken:' + s.parent]; w.loadRoom(s.parent, 'start'); T.calm(); T.hero('elior'); const whole = w.room.rows[s.m.y + 1][s.m.x] === '#'; if (!sv.abilities.includes('trumpet')) sv.abilities.push('trumpet'); sv.equippedSkills[0] = 'trumpet'; sv.ce = 100; T.put(col, row, s.m.dir); const n = w.waymarks.tally.blows; w.player.cds.trumpet = 0; T.tap('skill1'); T.step(60); w.controls.setTouchAxis(s.m.dir, 0); T.until(() => w.transitioning || w.room.id === s.id, 200); w.controls.setTouchAxis(0, 0); T.arrive(s.id); return { whole, blows: w.waymarks.tally.blows - n, room: w.room.id }; }, [s, FROM[s.id]]);
    assert.deepEqual([horn.whole, horn.room], [true, s.id], `${s.id}: the Trumpet opens it as well (${JSON.stringify(horn)})`);
  }
  console.log('Cracked walls: the Trumpet opens each as well');

  // ---- the guide keeps to the road: never to a mouth, and out of a hidden room by its door
  const led = await H(() => {
    const w = T.w, sv = w.save, up = w.guideTrail.update, out = {}; let goal = null; w.guideTrail.update = function (dt, x, y, g) { goal = g && { x: g.x, y: g.y }; return up.call(this, dt, x, y, g); };
    const f = sv.flags, keep = { ...f }, q = sv.quests, dead = sv.defeated.slice();
    for (const s of T.secrets) {
      Object.assign(f, keep); for (const k in q) q[k].done = true; sv.defeated = dead.filter((k) => !['marshal', 'grecia_prince', 'gog_prince'].includes(k));
      if (s.ch === 2) { q.m_tower = { stage: 2 }; f.ch2_done = false; f.guard_cleared = false; }
      if (s.ch === 10) { q.m_crown10 = { stage: 0 }; f.ch10_done = false; f.grecia_beacon_a = f.grecia_beacon_b = true; }
      if (s.ch === 14) { q.m_gog = { stage: s.parent === 'watch_hill' ? 1 : 5 }; f.ch14_done = false; f.ch14_gog_done = false; }
      const m = T.mouth(s), at = {}; for (const id of [s.parent, s.id]) { w.loadRoom(id, 'start'); T.calm(); goal = null; T.step(4); at[id] = goal; }
      const g = at[s.parent], e = window.__remnant.rooms[s.id].exits[0], h = at[s.id];
      out[s.id] = { led: !!g, mouth: !!g && g.x >= m.x * 16 && g.x <= (m.x + m.w) * 16 && g.y > m.y * 16 && g.y <= (m.y + m.h) * 16 + 4, home: !!h && Math.abs(h.x - (e.x + 0.5) * 16) < 10 };
    }
    Object.assign(f, keep); w.guideTrail.update = up; sv.defeated = dead; return out;
  });
  for (const s of plan) assert.deepEqual(led[s.id], { led: true, mouth: false, home: true }, `${s.id}: the trail passes it by, and leads out of it (${JSON.stringify(led[s.id])})`);
  console.log('Guide: from every parent the trail passes the mouth by; from every hidden room it leads out');

  // ---- the keepsakes stand in Remnant's Rest, and the shaft Under the Cloud has a way out
  const rest = await H(() => { const w = T.w; w.loadRoom('remnant_rest', 'start'); T.calm(); T.put(123, 18); T.step(20); const i = w.interactables.find((i) => i.label === 'Look'); const has = !!i; i?.use(); w.save.keyItems = w.save.keyItems.filter((k) => !k.startsWith('keep_')); w.loadRoom('remnant_rest', 'start'); const bare = w.interactables.some((i) => i.label === 'Look'); w.save.keyItems.push('keep_mould', 'keep_jar', 'keep_lamp', 'keep_bell'); w.loadRoom('remnant_rest', 'start'); T.calm(); T.put(121, 18); T.step(40); return { has, bare }; });
  assert.deepEqual(rest, { has: true, bare: false }, 'the keeping stone stands once there is something to keep');
  await shot(hid, 'qa/secret-rest.png');
  const shaft = await H(() => {
    const w = T.w, c = w.controls, out = {}; T.stage('gog_ascent'); T.plume(true);
    // Two jumps from where he stands; `steer` once he is off the floor.
    const hop = (steer) => { T.until(() => w.player.onGround && w.player.state === 'free', 60); c.setTouch('jump', true); T.step(4); T.until(() => w.player.body.velocity.y > -40, 60); c.setTouch('jump', false); T.step(); c.setTouch('jump', true); c.setTouchAxis(steer, 0); T.step(3); T.until(() => w.player.body.velocity.y > -20, 60); c.setTouch('jump', false); T.until(() => w.player.onGround, 120); c.setTouchAxis(0, 0); T.step(8); return w.player.feet / 16; };
    for (const h of ['elior', 'tirzah', 'uri', 'barak']) { T.hero(h); T.put(56, 35); out[h] = [hop(0), hop(-1)]; }
    return { out, stuck: T.stuck };
  });
  assert.deepEqual(shaft, { out: { elior: [29, 24], tirzah: [29, 24], uri: [29, 24], barak: [29, 24] }, stuck: 0 }, `one who falls in the shaft climbs out: to the step, and from the step over the rim (${JSON.stringify(shaft)})`);

  // ---- the save: kept, repaired as it loads, and never paid again
  const kept = await H(() => { const w = T.w; w.goTo = T.goTo; w.loadRoom('hid_press', 'start'); w.persist(); const k = 'remnant-phaser.save.v2', s = JSON.parse(localStorage.getItem(k)), n = s.secretsFound.length; s.secretsFound = ['hid_kiln', 'hid_kiln', 'nonsense', 7]; s.opened = s.opened.filter((x) => x !== 'hid_names_cache'); return { n, raw: JSON.stringify(s) }; });
  assert.equal(kept.n, 9, 'all nine are in the save');
  const back = await hid.context().newPage();
  back.on('pageerror', (e) => errors.push(e.message));
  await back.goto(base + '?debug&nostory');
  // (The first page saves on its way out.)
  await hid.close();
  await back.evaluate((raw) => { localStorage.setItem('remnant-phaser.save.v2', raw); }, kept.raw);
  await back.goto(base + '?debug&nostory&autostart');
  await back.waitForFunction(() => window.__remnant?.world?.player?.onGround, null, { timeout: 60000 });
  const mended = await back.evaluate(() => { const w = window.__remnant.world; return { room: w.room.id, found: [...w.save.secretsFound] }; });
  assert.deepEqual(mended, { room: 'hid_press', found: plan.map((s) => s.id).filter((x) => x !== 'hid_names') }, 'he wakes in the hidden room he saved in; the list is mended from the chests the save remembers');
  await back.context().close();
  console.log('Save: nine found kept; a damaged list mended; a journey saved inside a hidden room wakes there');

  // ---- on a phone, upright and sideways: a ring in its place, a mouth, a hidden room, the keeping stone
  for (const [name, view] of [['side', { width: 874, height: 402 }], ['up', { width: 402, height: 874 }]]) {
    const phone = await open(await browser.newContext({ ...devices['iPhone 13'], viewport: view }), 'medium');
    await phone.evaluate(() => { const w = T.w, f = w.save.flags; for (const k of ['ending_done', 'ch2_intro', 'ch2_done', 'ch10_intro', 'ch10_done', 'ch14_intro', 'ch14_done']) f[k] = true; w.save.defeated = ['marshal', 'grecia_prince', 'gog_prince']; });
    // What the stone and the finds say fits the screen, whichever way up.
    const wide = await phone.evaluate((names) => { const w = T.w; return names.map(([t, d]) => { w.banner(t.toUpperCase(), d); const b = document.querySelector('#ui .banner').getBoundingClientRect(); return [t, +(b.left / innerWidth).toFixed(3), +(b.right / innerWidth).toFixed(3)]; }); }, KEPT);
    for (const [t, l, r] of wide) assert.ok(l >= 0.02 && r <= 0.98, `${name}: "${t}" fits (${l} to ${r} of the width)`);
    // Upright, a phone shows about six tiles to a side: from its ledge a ring is lit, with the chain button up, or he is told
    // of it; either way a leap toward it lights it, and the chain takes it.
    if (name === 'up') for (const [id, room, col, row, floor] of [['hid_gallery', 'hall_of_tongues', 69, 15, 9], ['hid_lookout', 'stormwall_cliffs', 94, 18, 12], ['hid_cleft', 'steep_places', 61, 24, 19]]) {
      // Off the screen from the ledge: he is told, and told what to press. The others are told whose it is.
      const told = await phone.evaluate(([room, col, row]) => { const w = T.w; w.loadRoom(room, 'start'); for (const e of w.classic.ents) if (e.isFoe) e.remove = true; T.hero('elior'); T.put(col, row, 1); T.step(60); const hud = window.__remnant.game.scene.getScene('hud'), out = { lit: w.waymarks.aimed?.id ?? null, live: hud.btns.find((x) => x.a === 'chain').live, hint: w.waymarks.hint, text: hud.hintText.text }; T.hero('tirzah'); T.step(10); out.hers = w.waymarks.hint; T.hero('elior'); return out; }, [room, col, row]);
      assert.ok((told.lit ? told.lit === id && told.live : /out of sight/.test(told.hint) && /then HOOK/i.test(told.text)) && /Elior's chains/.test(told.hers), `upright: ${id}'s ring is lit or told of from its ledge (${JSON.stringify(told)})`);
      const got = await phone.evaluate(([room, col, row]) => { const w = T.w, c = w.controls; w.loadRoom(room, 'start'); for (const e of w.classic.ents) if (e.isFoe) e.remove = true; T.hero('elior'); T.put(col - 1, row, 1); T.step(60); c.setTouchAxis(1, 0); T.until(() => w.player.x >= col * 16 + 8, 60); c.setTouch('jump', true); T.step(3); T.until(() => w.waymarks.ready || w.player.onGround, 60); const lit = w.waymarks.aimed?.id ?? null; c.setTouch('jump', false); c.setTouchAxis(0, 0); T.tap('chain'); T.until(() => !w.player.onRing, 120); T.until(() => w.player.onGround, 60); return { lit, row: w.player.feet / 16 }; }, [room, col, row]);
      assert.deepEqual(got, { lit: id, row: floor }, `upright: a leap lights ${id}'s ring, and the chain lands him by its mouth`);
    }
    for (const [room, col, row, tag] of [['hall_of_tongues', 68, 15, 'ring'], ['steep_places', 59, 24, 'cleft'], ['stormwall_cliffs', 92, 18, 'cliffs'], ['gog_ascent', 59, 21, 'vent'], ['drowned_library', 12, 14, 'loft'], ['hid_lookout', 28, 12, 'room'], ['remnant_rest', 121, 18, 'rest']]) {
      const at = await phone.evaluate(([room, col, row, tag]) => { const w = T.w; w.save.keyItems = [...new Set([...w.save.keyItems, 'keep_mould', 'keep_jar', 'keep_lamp', 'keep_bell'])]; w.loadRoom(room, 'start'); for (const e of w.classic.ents) if (e.isFoe) e.remove = true; T.hero(tag === 'vent' ? 'uri' : 'elior'); T.put(col, row, 1); T.step(150); return { lit: w.waymarks.aimed?.id ?? null, live: window.__remnant.game.scene.getScene('hud').btns.find((x) => x.a === 'chain').live }; }, [room, col, row, tag]);
      if (name === 'side' && ['ring', 'cleft', 'cliffs'].includes(tag)) assert.ok(at.lit && at.live, `${name}: the ring in ${room} is in view, and the chain button up (${JSON.stringify(at)})`);
      await phone.waitForTimeout(3600);
      await shot(phone, `qa/secret-phone-${tag}-${name}.png`);
    }
    await phone.context().close();
  }
  console.log('Phone: every banner fits; sideways each ring is in view from its footing; upright it is lit or told of there, and after a leap toward it the chain takes it');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser waymarks: all checks passed');
} finally {
  await browser.close();
  close();
}
