// Reactions between elements (src/game/reactions.ts), each set off alone by one hero's own presses and thrown things:
// Shatter (a chilled foe under a heavy blow, a plunge and a combo's last blow, once in its cooldown, its neighbours
// caught, never by a light blow), Wet (holy water, the Holy Flood, water, rain, and not under a roof), Barak's further
// leap and the Shock that holds a foe, frost's longer hold, Steam that reels and dries, a boss that gives only poise,
// the one-time line, and the damage Shatter and the leap add to a fight. Driven frame by frame at 60 fps.
// Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
/** A page with the loop stopped and stepped by hand, and the fixtures the checks share. */
const open = async (viewport, query = '', quality = 'low') => {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript(([q, coach]) => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ fps: 'auto', quality: q, coach })), [quality, !!query]);
  await page.goto(base + '?debug&nostory&autostart&fresh&fixedstep' + query);
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround, null, { timeout: 60000 });
  await page.evaluate(() => {
    const { world: w, game } = window.__remnant; game.loop.stop();
    const draw = game.scene.render;
    // Drawn only when a picture is wanted: the checks read the world, not the screen. The camera still says what it sees,
    // as drawing would have it do: the Holy Flood falls over the view, and fell where the last drawn frame had left it.
    window.drawn = (on) => { game.scene.render = on ? draw : () => w.cameras.main.preRender(); };
    window.drawn(false);
    let now = game.loop.time;
    window.step = (n, stop) => { for (let i = 0; i < n; i++) { if (stop?.()) return true; game.step(now += 1000 / 60, 1000 / 60); } return !!stop?.(); };
    window.tap = (k, frames = 1) => { w.controls.setTouch(k, true); window.step(frames); w.controls.setTouch(k, false); };
    // Up or down held with a button.
    window.tapWith = (y, k) => { w.controls.setTouchAxis(0, y); window.step(2); window.tap(k); w.controls.setTouchAxis(0, 0); };
    window.free = () => { if (!window.step(240, () => w.player.state === 'free' && w.player.onGround)) throw Error('he never came free: ' + w.player.state); };
    window.tally = () => ({ ...w.reactions.tally });
    window.isWet = (e) => w.reactions.isWet(e);
    window.wield = (id) => { const uid = 'rx_' + id; if (!w.save.inventory.some((i) => i.uid === uid)) w.save.inventory.push({ uid, id, rarity: 3, plus: 0, affixes: [] }); w.save.equipment.weapon = uid; w.refreshStats(); };
    window.be = (hero) => { w.save.playableHero = hero; w.save.mantle = 0; w.refreshStats(); };
    // A level floor in a dry room, the hero at 300, and foes that stand where they are put and never strike.
    window.stage = (at, kind = 'knight', room = 'sanctuary') => {
      w.loadRoom(room, 'start');
      for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
      const floor = w.gh - 3; window.floorY = floor * 16;
      for (let x = 2; x < w.gw - 2; x++) { for (let y = 1; y < floor; y++) { w.setTile(x, y, 0); w.classic.grid.set(x, y, 0); } w.setTile(x, floor, 1); w.classic.grid.set(x, floor, 1); }
      w.save.flags.relic_taken = true; w.save.sub = 'holy_water';
      const p = w.player; p.placeAt(300, window.floorY, 1); p.untouchable = 1e9; p.hp = p.maxHp;
      window.foes = at.map((x) => window.put(x, kind));
      window.step(20); window.free();
      return w.room.id;
    };
    window.put = (x, kind = 'knight', y = window.floorY) => {
      const e = w.classic.spawnEnemy(kind, x, y);
      e.hp = e.maxHp = 1e7; e.poise = e.maxPoise = 1e6; e.executable = () => false; e.think = function () { this.body.vx = 0; }; e.home = x;
      e.taken = []; const take = e.takeHit.bind(e); e.takeHit = (h) => { const hp = e.hp, ok = take(h); if (ok && !h.dot) e.taken.push({ kind: h.kind, dealt: hp - e.hp, poise: h.poise }); return ok; };
      return e;
    };
    // Back to where they were put, their blows forgotten.
    window.settle = () => { for (const e of window.foes) { e.x = e.home; e.body.vx = e.body.vy = 0; e.taken.length = 0; } const p = w.player; p.placeAt(300, window.floorY, 1); window.step(4); window.free(); };
    // Heavy held a moment and let go: the charged blow.
    window.heavy = () => { window.tap('heavy', 4); window.step(60, () => w.player.state === 'free'); window.free(); };
    window.flask = () => { w.save.hearts = 50; window.tap('sub'); };
  });
  return page;
};

try {
  const page = await open({ width: 956, height: 440 });
  const E = (fn, arg) => page.evaluate(fn, arg);

  // ---------------------------------------------------------------- Shatter
  const shatter = await E(() => {
    const w = window.__remnant.world, r = {};
    window.be('elior'); window.wield('frostwake_spear'); window.stage([332, 382, 470]);
    const [f, near, far] = window.foes;
    // A light thrust chills, and a second one on the chilled foe is only a thrust.
    window.tap('attack'); window.free(); r.chill = f.chill; r.afterLight = window.tally().shatter;
    window.step(40); window.settle(); window.tap('attack'); window.free(); r.lightOnChill = window.tally().shatter;
    // Heavy: it bursts, the chill is spent though the blade is frost, and the burst is its own blow.
    window.settle(); const c0 = f.chill; near.chill = 0; near.taken.length = 0; window.heavy();
    r.heavy = window.tally().shatter; r.had = c0; r.left = f.chill; r.burst = f.taken.filter((h) => h.kind === 'ability').length;
    r.near = near.taken.filter((h) => h.kind === 'ability').length; r.far = far.taken.length; r.dealt = w.reactions.tally.dealt;
    // Chilled again at once: it waits its cooldown, and then goes off again.
    window.stage([332]); window.tap('attack'); window.free(); window.settle(); window.heavy(); r.one = window.tally().shatter - r.heavy;
    window.settle(); window.tap('attack'); window.free(); r.again = window.foes[0].chill; window.settle(); window.heavy(); r.soon = window.tally().shatter - r.heavy;
    window.step(330); window.settle(); window.tap('attack'); window.free(); window.settle(); window.heavy(); r.later = window.tally().shatter - r.heavy;
    return r;
  });
  assert.ok(shatter.chill > 0 && shatter.afterLight === 0 && shatter.lightOnChill === 0, `a light blow chills and does not shatter (${JSON.stringify(shatter)})`);
  assert.ok(shatter.had > 0 && shatter.heavy >= 1 && shatter.left === 0 && shatter.burst === 1, `a heavy blow shatters the chilled foe and spends the chill (${JSON.stringify(shatter)})`);
  assert.ok(shatter.near >= 1 && shatter.far === 0 && shatter.dealt > 0, `the burst catches the neighbour, not the one beyond it (${JSON.stringify(shatter)})`);
  assert.ok(shatter.one === 1 && shatter.again > 0 && shatter.soon === 1 && shatter.later === 2, `it waits its cooldown on that foe (${JSON.stringify(shatter)})`);
  const ways = await E(() => {
    const w = window.__remnant.world, p = () => w.player, r = {};
    // The combo's last blow: three presses, the first two chill, the third shatters.
    window.stage([332]); let n = window.tally().shatter;
    const seen = []; window.tap('attack');
    for (const i of [1, 2]) { window.step(60, () => p().atk.id === p().moves.combo[i - 1].id && p().swung); window.tap('attack'); window.step(60, () => p().atk.id === p().moves.combo[i].id); seen.push([p().atk.id, window.tally().shatter - n]); }
    window.free(); r.combo = { seen, end: window.tally().shatter - n };
    // The plunge: chilled from the ground, then struck from above.
    window.stage([332]); n = window.tally().shatter; window.tap('attack'); window.free(); r.chilled = window.foes[0].chill; r.before = window.tally().shatter - n;
    p().placeAt(332, window.floorY - 90, 1); w.controls.setTouchAxis(0, 1); window.step(1); window.tap('attack'); r.state = p().state; window.step(60, () => window.tally().shatter > n); w.controls.setTouchAxis(0, 0);
    r.plunge = window.tally().shatter - n; window.free();
    return r;
  });
  assert.ok(ways.combo.seen.every(([, n]) => n === 0) && ways.combo.end === 1, `only the third blow of the string shatters (${JSON.stringify(ways)})`);
  assert.ok(ways.chilled > 0 && ways.before === 0 && ways.state === 'plunge' && ways.plunge === 1, `a plunge shatters (${JSON.stringify(ways)})`);
  console.log(`Shatter: by a heavy blow, the string's last blow and a plunge; not by a light one; the chill is spent; one neighbour caught; its cooldown held`);

  // ---------------------------------------------------------------- Wet
  const wet = await E(() => {
    const w = window.__remnant.world, r = {};
    window.be('elior'); window.wield('militia_sword'); window.stage([370, 520]);
    const [a, b] = window.foes;
    r.dry = window.isWet(a); window.flask(); window.step(90); r.flask = window.isWet(a); r.beyond = window.isWet(b);
    r.drops = w.reactions.drops.filter((d) => d.visible).length;
    window.step(60 * 9); r.dried = window.isWet(a);
    // The Holy Flood: Up + Sub with ten hearts.
    window.stage([200, 400]); w.save.hearts = 20; window.tapWith(-1, 'sub'); window.step(150); r.flood = window.foes.map(window.isWet); r.hearts = w.save.hearts;
    return r;
  });
  assert.ok(!wet.dry && wet.flask && !wet.beyond && wet.drops === 1 && !wet.dried, `a flask of holy water wets the foe it catches, for a while (${JSON.stringify(wet)})`);
  assert.ok(wet.hearts === 10 && wet.flood.some(Boolean), `the Holy Flood wets what it falls on (${JSON.stringify(wet)})`);
  const places = await E(() => {
    const w = window.__remnant.world, rooms = Object.values(window.__remnant.rooms), r = {};
    // Rain: every room of the storm coast and of Chapter XII where it falls; under a roof laid over it a foe stays dry.
    r.rainy = rooms.filter((o) => o.weather === 'rain').map((o) => o.id);
    const rainRoom = window.__remnant.rooms.palace_tents ? 'palace_tents' : r.rainy[0]; r.weather = window.__remnant.rooms[rainRoom].weather;
    window.stage([400, 560], 'knight', rainRoom);
    for (let x = 32; x < 39; x++) w.classic.grid.set(x, 3, 1);
    const roofed = window.put(560); window.foes.push(roofed); window.step(30); r.rain = window.isWet(window.foes[0]); r.roof = window.isWet(roofed);
    // Standing water: a foe put in the flooded temple's.
    w.loadRoom('sunken_temple', 'start'); for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
    const g = w.classic.grid; let at = null;
    for (let y = 2; y < w.gh - 1 && !at; y++) for (let x = 4; x < w.gw - 4 && !at; x++) if (w.room.rows[y][x] === 'w' && w.room.rows[y + 1][x] === '#') at = [x * 16 + 8, (y + 1) * 16];
    r.at = at; if (at) { const e = window.put(at[0], 'knight', at[1]); window.step(30); r.water = window.isWet(e); }
    void g; return r;
  });
  assert.ok(places.rainy.length >= 6 && places.weather === 'rain', `there are rooms where it rains (${places.rainy})`);
  assert.ok(places.rain && !places.roof, `rain wets a foe under open sky and not one under a roof (${JSON.stringify(places)})`);
  assert.ok(places.at && places.water, `a foe standing in water is Wet (${JSON.stringify(places)})`);
  console.log(`Wet: by a flask, the Holy Flood, the flooded temple's water and the rain (${places.rainy.length} rooms), not under a roof; it dries`);

  // ---------------------------------------------------------------- lightning and frost on a Wet foe
  const bolt = await E(() => {
    const w = window.__remnant.world, r = {};
    window.be('barak'); window.wield('militia_sword'); w.refreshStats();
    const cast = (soak) => {
      window.stage([360, 425, 490, 555, 620]); if (soak) { window.flask(); window.step(150); window.settle(); }
      const wetAt = window.foes.map(window.isWet), n = window.tally(); window.tap('heavy'); window.step(60, () => window.foes[0].taken.length); const first = window.foes[0];
      let held = 0; while (first.hurtT > 0 && held < 200) { window.step(1); held++; }
      window.free(); const t = window.tally();
      return { wetAt, struck: window.foes.filter((e) => e.taken.length).length, held, dealt: window.foes.map((e) => e.taken[0]?.dealt ?? 0), shock: t.shock - n.shock, leaps: t.leaps - n.leaps };
    };
    r.dry = cast(false); r.wet = cast(true);
    // Struck again at once, still Wet: held no longer than any blow holds.
    window.settle(); const n = window.tally().shock, f = window.foes[0]; r.stillWet = window.isWet(f); window.tap('heavy'); window.step(60, () => f.taken.length); let held = 0; while (f.hurtT > 0 && held < 200) { window.step(1); held++; } r.again = { shock: window.tally().shock - n, held };
    // Frost: a thrust holds a Wet foe longer than a dry one.
    window.be('elior'); window.wield('frostwake_spear'); const thrust = (soak) => { window.stage([340]); if (soak) { window.flask(); window.step(150); window.settle(); } window.tap('attack'); window.step(40, () => window.foes[0].chill > 0); return window.foes[0].chill; };
    r.frost = [thrust(false), thrust(true)];
    return r;
  });
  assert.equal(bolt.dry.struck, 3, `on dry foes Chain Lightning strikes three (${JSON.stringify(bolt.dry)})`);
  assert.ok(bolt.wet.wetAt[0] && !bolt.wet.wetAt[3] && bolt.wet.struck === 4 && bolt.wet.leaps === 1, `from a Wet foe it leaps once more (${JSON.stringify(bolt.wet)})`);
  assert.ok(bolt.wet.dealt[3] < bolt.wet.dealt[2], 'the further leap is the weakest');
  assert.ok(bolt.dry.shock === 0 && bolt.wet.shock === 1 && bolt.wet.held > bolt.dry.held * 1.8 && bolt.wet.held < 70, `lightning holds a Wet foe a moment (${bolt.dry.held} → ${bolt.wet.held} frames)`);
  assert.ok(bolt.stillWet && bolt.again.shock === 0 && bolt.again.held <= bolt.dry.held + 2, `and not again at once (${JSON.stringify(bolt.again)})`);
  assert.ok(bolt.frost[0] > 1.5 && bolt.frost[1] > bolt.frost[0] * 1.8, `frost holds a Wet foe about twice as long (${bolt.frost})`);
  console.log(`Lightning: 3 dry foes struck, 4 from a Wet one; held ${bolt.dry.held} → ${bolt.wet.held} frames, not again at once; frost holds ${bolt.frost.map((x) => x.toFixed(1)).join(' → ')} s`);

  // ---------------------------------------------------------------- Steam
  const steam = await E(() => {
    const w = window.__remnant.world, r = {};
    const burn = (hero, soak, act) => {
      window.be(hero); window.stage([360]); const f = window.foes[0];
      if (soak) { window.flask(); window.step(150); window.settle(); }
      f.poise = f.maxPoise; const wetNow = window.isWet(f), n = window.tally().steam; act(); if (!window.step(120, () => f.taken.length)) throw Error(hero + ' never struck');
      const own = f.taken.reduce((s, h) => s + h.poise, 0); return { wetNow, went: window.tally().steam - n, over: Math.round(f.maxPoise - f.poise - own), held: f.hurtT, wet: window.isWet(f), f };
    };
    const take = ({ f, ...o }) => { void f; return o; };
    r.dry = take(burn('uri', false, () => window.tap('attack')));
    const one = burn('uri', true, () => window.tap('attack')); r.uri = take(one);
    // Dried, a flask at once does not wet it again; later it does.
    window.free(); window.settle(); window.flask(); window.step(80); r.soon = window.isWet(one.f); window.step(330); window.settle(); window.flask(); window.step(150); r.later = window.isWet(one.f);
    // Elior alone can too: his chains carry fire.
    w.save.flags.sundered_chains = true; window.wield('militia_sword'); r.chains = take(burn('elior', true, () => window.tap('chain')));
    return r;
  });
  assert.ok(steam.dry.went === 0 && steam.dry.over === 0, `fire on a dry foe is only fire (${JSON.stringify(steam.dry)})`);
  assert.ok(steam.uri.wetNow && steam.uri.went === 1 && steam.uri.over === 40 && steam.uri.held > 0.45 && !steam.uri.wet, `Uri's fireball on a Wet foe bursts into steam: it reels and is dry (${JSON.stringify(steam.uri)})`);
  assert.ok(!steam.soon && steam.later, `it cannot be wetted again at once (${JSON.stringify({ soon: steam.soon, later: steam.later })})`);
  assert.ok(steam.chains.wetNow && steam.chains.went === 1 && !steam.chains.wet, `Elior's chains do it too (${JSON.stringify(steam.chains)})`);
  console.log('Steam: Uri\'s fireball and Elior\'s chains on a Wet foe; 40 poise and a reel; dry, and not wetted again for a while');

  // ---------------------------------------------------------------- beside the Legendary Powers (game/legends.ts)
  const powers = await E(() => {
    const w = window.__remnant.world, s = w.save, r = {};
    const wear = (id, rank) => { s.inventory = s.inventory.filter((i) => i.uid !== 'rx_helm'); s.inventory.push({ uid: 'rx_helm', id: 'iron_cap', rarity: 4, plus: 0, affixes: [], legend: id }); s.equipment.helm = 'rx_helm'; s.codex = [id]; s.codexRank = rank > 1 ? { [id]: rank } : {}; w.refreshStats(); w.legends.refresh(); };
    // The Chariot at rank III: he rolls past a foe and the road slows it; a heavy blow while it is slow is only a blow.
    const cross = (soak) => { window.stage([345]); if (soak) { window.flask(); window.step(150); window.settle(); } window.tap('dodge'); window.step(40, () => window.foes[0].chill > 0); };
    const blow = () => { const f = window.foes[0], n = window.tally().shatter; window.settle(); window.tap('heavy', 4); let at = 0; window.step(60, () => { if (f.taken.some((h) => h.kind === 'melee')) return true; at = f.chill; return false; }); window.free(); return { slow: at, went: window.tally().shatter - n }; };
    window.be('elior'); window.wield('militia_sword'); wear('chariot', 3);
    cross(false); r.road = blow();
    // Nor does the wet hold it: only frost lasts twice as long on a Wet foe.
    cross(true); window.step(20); r.wetRoad = { wet: window.isWet(window.foes[0]), chill: window.foes[0].chill };
    // True frost on a foe the road has slowed Shatters as ever.
    cross(false); window.wield('frostwake_spear'); window.settle(); window.tap('attack'); window.free(); r.frost = blow();
    // Brimstone: a foe the burst fells, that the blow itself never reached, burns too.
    wear('brimstone', 1); window.stage([332, 398]); const [f, near] = window.foes; window.tap('attack'); window.free(); window.settle();
    near.hp = 1; const n = w.legends.tally.brimstone ?? 0; window.heavy(); window.step(20);
    r.brim = { blows: near.taken.map((h) => h.kind), fell: near.dying || near.remove, went: (w.legends.tally.brimstone ?? 0) - n, first: f.dying };
    delete s.equipment.helm; window.wield('militia_sword'); w.legends.refresh();
    return r;
  });
  assert.ok(powers.road.slow > 0 && powers.road.went === 0, `a foe slowed by the Chariot's fire has no ice to Shatter (${JSON.stringify(powers)})`);
  assert.ok(powers.wetRoad.wet && powers.wetRoad.chill > 0 && powers.wetRoad.chill <= 1, `nor does the wet hold that slowness (${JSON.stringify(powers.wetRoad)})`);
  assert.ok(powers.frost.went === 1, `frost laid over it Shatters (${JSON.stringify(powers.frost)})`);
  assert.ok(powers.brim.fell && !powers.brim.first && powers.brim.blows.join() === 'ability' && powers.brim.went === 1, `a foe felled by the burst sets off Brimstone (${JSON.stringify(powers.brim)})`);
  console.log("Powers: the Chariot's road slows without ice to Shatter or wet to hold it; a foe the burst fells feeds Brimstone");

  // ---------------------------------------------------------------- a boss gives only poise
  const boss = await E(() => {
    const w = window.__remnant.world, r = {};
    // A boss fought in the open under rain, which keeps him Wet.
    const room = Object.values(window.__remnant.rooms).find((o) => o.weather === 'rain' && o.ents.some((e) => e.t === 'boss')); r.room = room?.id;
    window.be('barak'); w.loadRoom(room.id, 'left');
    const t = w.triggers.find((t) => t.id.endsWith('_start')); w.player.placeAt(t.r.centerX, t.r.bottom, 1); w.player.untouchable = 1e9;
    if (!window.step(1500, () => w.cboss?.fighting)) throw Error('the boss never woke: ' + w.cboss?.state);
    const b = w.cboss, p = w.player; b.think = () => {}; const wake = b.update.bind(b); void wake;
    r.name = b.key; r.hp0 = b.hp; window.step(30); r.wet = window.isWet(b);
    const f = w.classic.playerFoes().find((v) => v.e === b), crit = w.d.crit;
    void crit; const rnd = Math.random; Math.random = () => 0.5;
    const strike = (on) => { w.reactions.on = on; p.placeAt(b.x - 60, b.y, 1); b.state = 'idle'; const hp = b.hp, po = (b.poise = b.maxPoise), n = window.tally().shock; window.tap('heavy'); window.step(40, () => b.hp < hp); window.free(); return { hp: hp - b.hp, poise: po - b.poise, shock: window.tally().shock - n, max: b.maxPoise }; };
    r.with = strike(true); r.soon = strike(true); r.without = strike(false);
    // One blow short of his knee: the reaction takes him no further than his last point.
    w.reactions.on = true; window.step(60 * 12); p.placeAt(b.x - 60, b.y, 1); b.state = 'idle'; b.poise = r.without.poise + 3; const n = window.tally().shock, hp = b.hp;
    window.tap('heavy'); window.step(40, () => b.hp < hp); r.last = { shock: window.tally().shock - n, poise: b.poise, state: b.state }; Math.random = rnd; void f;
    return r;
  });
  assert.ok(boss.wet, `the boss stands Wet in the rain (${JSON.stringify(boss)})`);
  assert.ok(boss.with.shock === 1 && boss.soon.shock === 0 && boss.without.shock === 0, `once in its cooldown (${JSON.stringify(boss)})`);
  assert.ok(boss.with.hp === boss.without.hp && boss.with.poise > boss.without.poise && boss.with.poise - boss.without.poise <= boss.with.max * 0.05 + 0.5, `no damage, and at most a twentieth of his poise (${JSON.stringify(boss)})`);
  assert.ok(boss.last.shock === 1 && boss.last.poise > 0 && boss.last.state !== 'kneel', `it never brings him to his knee (${JSON.stringify(boss.last)})`);
  console.log(`Boss (${boss.name}): the same damage, ${(boss.with.poise - boss.without.poise).toFixed(0)} poise of ${boss.with.max}, once in its cooldown, never his last`);

  // ---------------------------------------------------------------- Marks, and what each blow weighs
  const marks = await E(() => {
    const w = window.__remnant.world, r = {}, M = window.__remnant.marks, p = () => w.player;
    // Tirzah's held arrow, which Shatters, from across the room and from close by, at a chilled foe with and without a ward.
    const arrow = (x, ward) => {
      window.be('tirzah'); window.wield('militia_sword'); window.stage([x]); const f = window.foes[0]; if (ward) M.markFoe(f, 'warded');
      f.chill = 3; const n = window.tally().shatter; w.controls.setTouch('attack', true); window.step(60); f.chill = 3; w.controls.setTouch('attack', false);
      window.step(60, () => f.taken.length > 0 || f.mark?.glintAt > 0); window.step(4); return { went: window.tally().shatter - n, hurt: f.taken.length, chill: f.chill > 0, turned: (f.mark?.glintAt ?? -1) > 0 };
    };
    r.far = arrow(520, false); r.warded = arrow(520, true); r.close = arrow(350, true);
    // Uri's quick fire on a Wet foe in stone skin: shrugged, no Steam; once a heavy blow has cracked it, as on any.
    window.be('uri'); window.stage([380]); const s = window.foes[0]; M.markFoe(s, 'stone');
    const ball = () => { w.reactions.soak(s); window.settle(); const n = window.tally().steam; window.tap('attack'); window.step(60, () => s.taken.length > 0); window.step(20); return { went: window.tally().steam - n, wet: window.isWet(s), poise: s.taken[0]?.poise, hurt: s.taken.length }; };
    r.whole = ball(); s.mark.cracked = true; s.mark.crackedUntil = window.__remnant.G.time + 60; r.cracked = ball();
    // A heavy blow on chilled stone cracks it and Shatters it at once.
    window.be('elior'); window.wield('frostwake_spear'); window.stage([332]); const c = window.foes[0]; M.markFoe(c, 'stone'); c.chill = 9;
    const n = window.tally().shatter; window.tap('attack'); window.step(20); r.quick = { went: window.tally().shatter - n, cracked: c.mark.cracked }; window.settle(); c.chill = 9; window.heavy(); r.heavy = { went: window.tally().shatter - n, cracked: c.mark.cracked };
    // Every blow of every hero weighs the same on stone skin and on ice.
    const V = Object.getPrototypeOf(w.foes()[0]), hit = V.hit, hero = w.heroHit.bind(w), odd = new Set(), seen = {}; let last = null, on = '';
    V.hit = function (...a) { last = a[4] ?? {}; return hit.apply(this, a); };
    w.heroHit = (f, d, heavy, crit, rally = true, note) => { if (rally) { const cracks = !!(last.heavy || last.guardBreak || last.cracks), breaks = !!(note?.breaks ?? heavy); (seen[on] ??= [0, 0])[+cracks]++; if (cracks !== breaks) odd.add(`${on}: cracks ${cracks}, breaks ${breaks} (${p().state} ${p().atk?.id ?? ''})`); } return hero(f, d, heavy, crit, rally, note); };
    w.save.flags.sundered_chains = true;
    for (const h of ['elior', 'tirzah', 'uri', 'barak']) {
      on = h; window.be(h); window.stage([336, 366, 420]);
      const again = () => { for (const e of window.foes) { e.x = e.home; e.y = window.floorY; e.body.vx = e.body.vy = 0; } p().placeAt(300, window.floorY, 1); p().ce = 999; window.step(4); };
      const DO = [() => { for (let i = 0; i < 40; i++) window.tap('attack', 5); }, () => { for (let i = 0; i < 4; i++) { window.tap('heavy', 6); window.step(30); } }, () => { window.tap('heavy', 60); window.step(40); }, () => { window.tapWith(-1, 'attack'); window.step(40); }, () => { window.tap('dodge'); window.step(6); window.tap('attack'); window.step(50); },
        () => { window.tap('jump'); window.step(10); for (let i = 0; i < 4; i++) window.tap('attack', 6); window.step(50); }, () => { window.tap('jump'); window.step(14); window.tapWith(1, 'attack'); window.step(60); }, () => { for (let i = 0; i < 5; i++) window.tap('chain', 12); window.step(40); }, () => { w.controls.setTouch('attack', true); window.step(70); w.controls.setTouch('attack', false); window.step(40); },
        () => { p().counterT = 1; window.tap('attack'); window.step(40); }, () => { p().placeAt(326, window.floorY, 1); for (let i = 0; i < 6; i++) window.tap('attack', 8); }, ...['skill1', 'skill2', 'skill3'].map((k) => () => { w.save.ce = 999; window.tap(k); window.step(80); })];
      for (const go of DO) { again(); go(); window.step(200, () => p().state === 'free' && p().onGround); }
    }
    V.hit = hit; w.heroHit = hero;
    r.odd = [...odd]; r.seen = seen;
    return r;
  });
  assert.ok(marks.far.went === 1 && marks.warded.went === 0 && marks.warded.turned && marks.warded.hurt === 0 && marks.warded.chill && marks.close.went === 1, `a ward turns the arrow aside and nothing goes off; from close by it does (${JSON.stringify([marks.far, marks.warded, marks.close])})`);
  assert.ok(marks.whole.hurt > 0 && marks.whole.went === 0 && marks.whole.wet && marks.cracked.went === 1 && !marks.cracked.wet, `stone skin shrugs the quick fire and its steam, until it is cracked (${JSON.stringify([marks.whole, marks.cracked])})`);
  assert.ok(marks.quick.went === 0 && !marks.quick.cracked && marks.heavy.went === 1 && marks.heavy.cracked, `a heavy blow cracks stone and Shatters its ice in one (${JSON.stringify([marks.quick, marks.heavy])})`);
  assert.deepEqual(marks.odd, [], 'what cracks stone skin is what Shatters');
  for (const [h, n] of Object.entries(marks.seen)) assert.ok(n[0] >= 3 && n[1] >= 3, `${h}: quick blows and heavy ones were both struck (${n})`);
  console.log(`Marks: a turned shot and a shrugged blow set nothing off; ${Object.entries(marks.seen).map(([h, n]) => `${h} ${n[0]} quick, ${n[1]} heavy`).join('; ')}: the same on stone as on ice`);

  // ---------------------------------------------------------------- a guardian of the Wilderness is held to a boss's share
  const lord = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds, r = {}, rnd = Math.random;
    window.be('elior'); window.wield('militia_sword'); w.loadRoom('sanctuary', 'start'); W.start(3); window.step(60); w.goTo(W.state().ids[2], 'left'); window.step(60);
    const g = w.classic.ents.find((e) => e.isFoe && e.kind && !e.remove); r.stop = W.state().stop; r.boss = !!g.isBoss;
    g.think = () => {}; g.hp = g.maxHp = 1e7; w.player.untouchable = 1e9;
    // One blow of lightning, fire and frost each, with the reactions on and off.
    const strike = (id, on) => {
      const f = w.foes().find((v) => v.e === g); w.reactions.on = true; g.chill = 0; w.reactions.states.delete(g); if (id !== 'shatter') w.reactions.soak(g); else g.chill = 5;
      w.reactions.on = on; g.poise = g.maxPoise; g.hurtT = 0.2; const hp = g.hp, n = window.tally()[id];
      // (The same die for both, and only here: the engine names its textures by dice.)
      Math.random = () => 0.5; f.hit(100, 1, 0.5, false, { poise: 5, cracks: id === 'shatter' }); w.heroHit(f, 100, false, false, true, { breaks: id === 'shatter', el: { shock: 'storm', steam: 'fire' }[id] ?? null }); Math.random = rnd;
      return { hp: hp - g.hp, poise: g.maxPoise - g.poise, went: window.tally()[id] - n, hold: g.hurtT, staggered: g.staggered };
    };
    for (const id of ['shatter', 'steam', 'shock']) r[id] = [strike(id, true), strike(id, false)];
    // Never its last: the reaction leaves it a point to stand on. And frost holds it no longer for the wet.
    w.reactions.on = true; window.step(60 * 13); w.reactions.states.delete(g); w.reactions.soak(g); g.poise = 6; w.foes().find((v) => v.e === g).hit(100, 1, 0.5, false, { poise: 5 }); w.heroHit(w.foes().find((v) => v.e === g), 100, false, false, true, { el: 'fire' }); r.last = [g.poise, g.staggered];
    g.chill = 2.2; w.reactions.settle(g, null); r.chill = g.chill; r.max = g.maxPoise;
    w.goTo('sanctuary', 'start'); window.step(60);
    return r;
  });
  assert.ok(lord.stop === 'guardian' && lord.boss, `a guardian stands there, a boss to every blow (${JSON.stringify(lord)})`);
  for (const id of ['shatter', 'steam', 'shock']) { const [on, off] = lord[id]; assert.ok(on.went === 1 && off.went === 0 && on.hp === off.hp && on.hold === off.hold && on.staggered <= 0 && on.poise > off.poise && on.poise - off.poise <= lord.max * 0.05 + 0.01, `${id}: a little of its stance, no wound and no hold (${JSON.stringify(lord[id])})`); }
  assert.ok(lord.last[0] > 0 && lord.last[1] <= 0 && lord.chill === 2.2, `never its last, nor a longer frost (${JSON.stringify([lord.last, lord.chill])})`);
  console.log(`Guardian: ${['shatter', 'steam', 'shock'].map((id) => `${id} ${(lord[id][0].poise - lord[id][1].poise).toFixed(1)}`).join(', ')} poise of ${lord.max.toFixed(0)}, no wound, no hold, never its last`);

  // ---------------------------------------------------------------- what it adds to a fight
  // A frost spear on three foes, strings and heavies for forty seconds: what Shatter dealt, of all that was dealt. The
  // fights with and without the reactions are weighed in POLISH_PLAN §22 (scratch runs); this holds the added damage.
  const share = await E(() => {
    const w = window.__remnant.world, weigh = (hero, weapon, at, heavyAt) => {
      window.be(hero); window.wield(weapon); window.stage(at, 'knight', hero === 'barak' ? 'palace_tents' : 'sanctuary');
      const t0 = window.tally(), rnd = Math.random; let a = 7;
      Math.random = () => { a = (a * 48271) % 2147483647; return a / 2147483647; };
      for (let f = 0; f < 60 * 40; f++) {
        if (f % 40 === 0) for (const e of window.foes) { e.x = e.home; e.body.vx = 0; }
        const c = f % 240; w.controls.setTouch('attack', c < 160 && f % 9 === 0); w.controls.setTouch('heavy', heavyAt === 'tap' ? c >= 160 && f % 40 === 0 : c >= 175 && c < 190);
        // His strings carry him in among them: back before the first of them for the heavies, and whenever he has strayed.
        const p = w.player, n = window.foes[0]; if (p.state === 'free' && (c === 158 || c === 198 || (f % 60 === 0 && Math.abs(n.home - p.x) > 50))) p.placeAt(n.home - 34, window.floorY, 1);
        window.step(1);
      }
      Math.random = rnd;
      const t = window.tally(), dealt = window.foes.reduce((s, e) => s + 1e7 - e.hp, 0);
      return { dealt, added: t.dealt - t0.dealt, share: (t.dealt - t0.dealt) / dealt, shatter: t.shatter - t0.shatter, shock: t.shock - t0.shock, leaps: t.leaps - t0.leaps };
    };
    return { frost: weigh('elior', 'frostwake_spear', [334, 372, 410]), storm: weigh('barak', 'militia_sword', [340, 400, 460, 520, 580], 'tap') };
  });
  assert.ok(share.frost.shatter >= 6 && share.frost.share > 0.01 && share.frost.share <= 0.1, `Shatter adds at most a tenth to a frost fight (${JSON.stringify(share.frost)})`);
  assert.ok(share.storm.leaps >= 4 && share.storm.share > 0 && share.storm.share <= 0.1, `the further leap adds at most a tenth to Barak's fight in the rain (${JSON.stringify(share.storm)})`);
  console.log(`Damage: Shatter ${(share.frost.share * 100).toFixed(1)}% of a frost fight (${share.frost.shatter} in 40 s); the further leap ${(share.storm.share * 100).toFixed(1)}% of Barak's in the rain (${share.storm.leaps})`);
  await page.close();

  // ---------------------------------------------------------------- the line, said once; and how it looks
  for (const [name, view] of [['sideways', { width: 844, height: 390 }], ['upright', { width: 390, height: 844 }]]) {
    const pg = await open(view, '&coach', 'high');
    const said = await pg.evaluate(() => {
      const w = window.__remnant.world, r = {}, lines = [], toast = w.toast.bind(w); w.toast = (t) => { lines.push(t); toast(t); };
      window.be('elior'); window.wield('frostwake_spear'); window.stage([338, 384]); w.reactions.taughtAt = -99;
      const burst = () => { window.tap('attack'); window.free(); window.settle(); window.heavy(); };
      burst(); r.first = lines.slice(); r.kept = w.save.coached?.rx_shatter; window.step(360); window.settle(); burst(); r.second = lines.length; r.n = window.tally().shatter;
      return r;
    });
    assert.ok(said.first.filter((l) => l.startsWith('Shatter:')).length === 1 && said.kept === 2, `the first Shatter says what it is (${JSON.stringify(said)})`);
    assert.ok(said.n >= 2 && said.second === said.first.length, `and only the first (${JSON.stringify(said)})`);
    // A lesson's card, or the wings', has the screen: the line waits for another time, and the card for the line.
    const turns = await pg.evaluate(() => {
      const w = window.__remnant.world, r = {}, lines = [], toast = w.toast.bind(w); w.toast = (t) => { lines.push(t); toast(t); };
      const card = document.createElement('div'); card.className = 'coach'; document.getElementById('ui').append(card);
      w.reactions.taughtAt = -99; window.stage([338]); window.flask(); window.step(150); r.under = [lines.filter((l) => l.startsWith('Wet:')).length, w.save.coached.rx_wet ?? 0, window.isWet(window.foes[0])]; card.remove();
      // The same foe, dry again and wetted anew: now it is said, and the wings' card, due at once, lets it be read.
      window.step(60 * 7); for (const e of window.foes) e.remove = true; w.save.keyItems.push('bearing_wings'); w.save.lore = w.save.lore.filter((l) => l !== 'deu3211');
      const f = window.put(420); w.reactions.soak(f); r.said = [lines.filter((l) => l.startsWith('Wet:')).length, w.reactions.speaking]; f.remove = true;
      let at = 0; window.step(60 * 20, () => { at++; for (const b of document.querySelectorAll('.banner')) b.remove(); return !!document.querySelector('[data-k=gift_wings]'); }); r.card = [!!document.querySelector('[data-k=gift_wings]'), w.reactions.speaking, at / 60];
      document.querySelector('[data-k=gift_close]')?.click(); w.save.lore.push('deu3211');
      w.toast = toast; window.stage([338, 384]);
      return r;
    });
    assert.deepEqual([turns.under, turns.said, turns.card.slice(0, 2)], [[0, 0, true], [1, true], [true, false]], `one thing taught at a time (${JSON.stringify(turns)})`);
    const shot = async (what, fn) => { const ok = await pg.evaluate(fn); assert.ok(ok, `${what} went off for its picture`); await pg.screenshot({ path: `qa/reactions-${what}-${name}.png` }); };
    await shot('shatter', () => { const w = window.__remnant.world; window.step(330); window.settle(); window.tap('attack'); window.free(); window.settle(); const n = window.tally().shatter; window.drawn(true); w.controls.setTouch('heavy', true); window.step(4); w.controls.setTouch('heavy', false); const ok = window.step(80, () => window.tally().shatter > n); window.step(14); return ok; });
    await shot('steam', () => { const w = window.__remnant.world; window.drawn(false); window.be('uri'); window.stage([370, 440]); window.flask(); window.step(150); const n = window.tally().steam; window.settle(); window.drawn(true); window.tap('attack'); const ok = window.step(120, () => window.tally().steam > n); window.step(18); void w; return ok; });
    await shot('shock', () => { window.drawn(false); window.be('barak'); window.stage([360, 420, 480, 540], 'knight', 'palace_tents'); window.step(30); const n = window.tally().shock; window.drawn(true); window.tap('heavy'); const ok = window.step(120, () => window.tally().shock > n); window.step(6); return ok; });
    await pg.close();
  }
  assert.deepEqual(errors, []);
  console.log('phaser reactions: all checks passed');
} finally { await browser.close(); close(); }
