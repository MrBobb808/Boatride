// Waymarks (src/game/waymarks.ts): the hook-ring the Sundered Chains catch, the warm vent Uri's Updraft rides, the
// cracked wall any hero breaks into a room it hid, and the hidden chest. Proved in a small room added at run time and
// played frame by frame at 60 fps: a ring lights only when its whole way is clear, is caught by key, by touch and by
// pad, and sets Elior on its footing; a blow, a door, a switch or a jump lets him go cleanly; the vent carries Uri to
// its top and nobody else; the wall and its room look, read on the map and block as stone until three blows (any
// hero's) bring it down, and stay open after. No hero ever ends inside stone. Run after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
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
      w.controls.setTouchAxis(0, 0); T.put(36, 34); T.step(240); const away = b.live; T.put(14, 34); T.step(30); return { away, live: b.live, label: b.t.text, stroke: b.g.lineWidth / hud.k, px: (b.r * 2) / scale, x: b.x, y: b.y };
    });
    assert.ok(!btn.away && btn.live && btn.label === 'HOOK' && btn.stroke > 3 && btn.px >= 44, `${name}: the chain button comes up by a ring, lit round, 44 px or more (${JSON.stringify(btn)})`);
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

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser waymarks: all checks passed');
} finally {
  await browser.close();
  close();
}
