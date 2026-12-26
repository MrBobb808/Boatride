// Marks (the shared game/affixes.ts): visible traits on elites, each asking for a different answer, and every hero
// having one. Warded turns aside shots and casts from range and is struck close by; stone skin shrugs off quick blows
// until a heavy one, or a chain's last, cracks it; the Kindled's swing leaves a line of fire a jump or a roll clears;
// Rallying quickens the foes near it and its fall unsteadies them. A Mark is refused by a foe that leaves an Echo or
// carries a story name; the roll is one draw of the function given; each is named once; the pips are shapes. Then the
// places they come from: Extreme Survival's elites (AUTO fells them with every hero, its health kept full: that it can
// strike each down is shown, not that it would live) and the Refiner's Fire's Elites Marked. Stepped by hand at 60 fps, through the buttons a player presses. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const HEROES = ['elior', 'tirzah', 'uri', 'barak'];
const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const say = (o) => JSON.stringify(o);
try {
  await mkdir('qa', { recursive: true });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && m.text().includes('classic actor fault')) errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ fps: 'auto', quality: 'low' })));
  const E = (fn, arg) => page.evaluate(fn, arg);
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround, null, { timeout: 60000 });
  await E(() => window.__remnant.world.loadRoom('sanctuary', 'start'));
  await page.waitForFunction(() => window.__remnant.world.player.onGround);
  await E(() => {
    const { world: w, game, marks } = window.__remnant, C = w.controls; game.loop.stop();
    const floor = w.gh - 3;
    const put = (x, y, t) => { w.setTile(x, y, t); w.classic.grid.set(x, y, t); };
    for (let x = 2; x < w.gw - 2; x++) { for (let y = 3; y < floor; y++) put(x, y, 0); put(x, floor, 1); }
    const s = w.save;
    s.flags.relic_taken = s.flags.intro_done = s.flags.ending_done = s.flags.sundered_chains = true; s.level = 40; s.sub = 'dagger'; s.coached = {};
    w.refreshStats();
    let now = game.loop.time;
    // Nothing is drawn while it steps (only the last step of a call with `show`): the checks read the world.
    const draw = [game.scene.render, w.classic.render];
    window.show = (on) => { game.scene.render = on ? draw[0] : () => w.cameras.main.preRender(); w.classic.render = on ? draw[1] : () => {}; };
    window.show(false);
    // Whole, and never lucky: a critical blow would blur the shares measured here.
    window.step = (n) => { for (let i = 0; i < n; i++) { w.d.crit = 0; game.step(now += 1000 / 60, 1000 / 60); } };
    window.home = floor * 16;
    window.clearFoes = () => { for (const e of w.classic.ents) if (e.isFoe || e.team === 'enemy') e.remove = true; window.step(3); };
    window.rest = () => { const p = w.player; C.setTouchAxis(0, 0); for (const b of ['attack', 'heavy', 'sub', 'dodge', 'jump', 'chain']) C.setTouch(b, false); for (let i = 0; i < 200 && (p.state !== 'free' || !p.onGround); i++) window.step(1); p.hp = p.maxHp; p.invuln = 0; s.hearts = 50; s.ce = p.maxCe; s.mantle = 0; };
    window.be = (h) => { const p = w.player; window.rest(); p.switchCd = 0; if (p.hero !== h) p.switchHero(h); window.step(30); return p.hero; };
    // A foe that stands where it is put. `mark` null: an ordinary one, to measure against.
    window.dummy = (mark, dx, kind = 'soldier') => {
      const p = w.player, e = mark ? marks.spawn(mark, kind, p.x + dx, p.feet) : w.classic.spawnEnemy(kind, p.x + dx, p.feet);
      e.hp = e.maxHp = 1e8; e.poise = e.maxPoise = 1e9; e.guardCheck = () => false; e.think = function () { this.body.vx = 0; };
      const x = e.x; e.stay = () => { e.x = x; e.y = p.feet; e.body.vx = e.body.vy = 0; };
      return e;
    };
    // Tap a button (held `hold` frames), then let it play out for `then` more.
    window.tap = (b, hold = 1, then = 40) => { C.setTouch(b, true); window.step(hold); C.setTouch(b, false); window.step(then); };
    window.fresh = () => {
      // Uri's orc would chant his own fire: he is called only where he is wanted.
      if (w.player.flame.out) w.player.flame.toggleOrc();
      window.clearFoes(); w.player.flame.clearRoom(); window.rest(); w.player.placeAt(400, window.home, 1); window.step(8);
    };
  });

  // ---- the rules: who may carry a Mark, and a roll that is the same for the same draw
  const rules = await E(() => {
    const { world: w, marks: m } = window.__remnant, p = w.player;
    window.fresh();
    const story = w.classic.spawnEnemy('knight', p.x + 100, p.feet, 'gog_champion'), boss = w.classic.spawnEnemy('knight', p.x + 120, p.feet);
    boss.isBoss = true;
    const plain = w.classic.spawnEnemy('knight', p.x + 140, p.feet), before = { hp: plain.maxHp, dmg: plain.dmg, poise: plain.maxPoise, xp: plain.stats.xp };
    const refused = [m.markFoe(story, 'stone'), m.markElite(boss, 'stone')], storyClean = !story.mark && story.purifiable;
    // A story foe stays refused even where a mode has said it leaves no Echo.
    story.purifiable = false; refused.push(m.markFoe(story, 'stone'));
    const took = m.markElite(plain, 'stone'), twice = m.markFoe(plain, 'warded');
    let draws = 0; const rnd = () => { draws++; return 0.6; };
    const roll = [m.rollMark(rnd), m.rollMark(rnd), m.rollMark(rnd, 'wisp')];
    const seen = new Set(); for (let i = 0; i < 100; i++) seen.add(m.rollMark(() => i / 100));
    const flier = new Set(); for (let i = 0; i < 100; i++) flier.add(m.rollMark(() => i / 100, 'drone'));
    const out = { refused, storyClean, took, twice, mark: plain.mark.id, hp: plain.maxHp / before.hp, dmg: plain.dmg / before.dmg, poise: plain.maxPoise / before.poise, xp: plain.stats.xp / before.xp, name: plain.name, echo: plain.purifiable, draws, roll, seen: [...seen], flier: [...flier].sort() };
    window.clearFoes();
    return out;
  });
  assert.deepEqual([rules.refused, rules.storyClean, rules.took, rules.twice], [[false, false, false], true, true, false], `a story foe and a boss refuse a Mark, a plain foe takes one and only one (${say(rules)})`);
  assert.ok(Math.abs(rules.hp - 2) < 0.01 && Math.abs(rules.dmg - 1.15) < 0.01 && Math.abs(rules.poise - 1.6) < 0.01 && rules.xp === 2 && /^Elite /.test(rules.name) && !rules.echo, `it is an elite, and leaves no Echo (${say(rules)})`);
  assert.ok(rules.draws === 3 && rules.roll[0] === rules.roll[1], `a roll is one draw, the same for the same draw (${say(rules)})`);
  assert.equal(rules.seen.length, 4, 'every Mark can be rolled');
  assert.deepEqual(rules.flier, ['rallying', 'stone'], 'a flier is never Warded or Kindled');

  // ---- Warded: every hero's shot from range is turned, with the glint; every hero's close blow lands
  for (const hero of HEROES) {
    const r = await E((hero) => {
      const { world: w } = window.__remnant, p = w.player;
      if (window.be(hero) !== hero) return { hero: p.hero };
      const lost = (dx, act, mark = 'warded', kind) => { window.fresh(); const e = window.dummy(mark, dx, kind); window.step(2); act(e); const glint = e.mark ? e.mark.glintAt > 0 : null; return { hp: 1e8 - e.hp, glint, aggro: e.aggro, near: e.x - p.x }; };
      const shot = hero === 'elior' ? () => window.tap('sub', 2, 60) : hero === 'barak' ? () => window.tap('heavy', 3, 60) : () => window.tap('attack', 16, 60);
      const strike = () => window.tap('attack', 2, 40);
      // Barak's chain needs a foe near him to begin from: the ward stands a leap further on.
      const chain = (mark) => { window.fresh(); const a = window.dummy(null, 60), b = window.dummy(mark, 134); window.step(2); shot(); return { first: 1e8 - a.hp, hp: 1e8 - b.hp, glint: b.mark ? b.mark.glintAt > 0 : null }; };
      const far = hero === 'barak' ? chain('warded') : lost(170, shot), plain = hero === 'barak' ? chain(null) : lost(170, shot, null);
      const near = lost(30, strike);
      const out = { hero: p.hero, far, plain, near };
      if (hero === 'uri') {
        // The orc's Geyser comes up under it, from any distance.
        p.flame.geyserCd = 0;
        const g0 = p.flame.tally.geysers;
        out.geyser = lost(170, (e) => { p.flame.toggleOrc(); p.flame.chantT = 1e9; window.step(60); e.stay(); w.controls.setTouchAxis(0, 1); window.step(2); window.tap('heavy', 2, 90); w.controls.setTouchAxis(0, 0); p.flame.chantT = 1; });
        out.cast = p.flame.tally.geysers - g0;
      }
      if (hero === 'elior') out.hook = lost(110, () => window.tap('chain', 2, 50));
      return out;
    }, hero);
    assert.equal(r.hero, hero);
    assert.ok(r.plain.hp > 0, `${hero}: the same shot wounds an unmarked foe (${say(r)})`);
    if (hero === 'barak') assert.ok(r.far.first > 0, `barak: the chain begins in the near foe (${say(r)})`);
    assert.ok(r.far.hp === 0 && r.far.glint, `${hero}: a shot from range is turned aside, with the glint (${say(r)})`);
    assert.ok(r.near.hp > 0 && !r.near.glint, `${hero}: a blow from close by lands (${say(r)})`);
    if (r.geyser) assert.ok(r.cast === 1 && r.geyser.hp > 0, `uri: the Geyser reaches it from range (${say(r)})`);
    if (r.hook) assert.ok(r.hook.hp > 0, `elior: the chains reach it (${say(r)})`);
  }

  console.log('warded: ok');

  // ---- Stone-skinned: a quick blow barely bites; each hero's heavy (or chain's last) cracks it, then quick blows bite
  for (const hero of HEROES) {
    const r = await E((hero) => {
      const { world: w } = window.__remnant, p = w.player, S = window.__remnant.marks.STONE;
      window.be(hero);
      // The first landed quick blow on a foe at `dx`: what it took, by the button.
      const far = hero === 'tirzah' || hero === 'uri', dx = far ? 150 : 30;
      const quick = (e) => { const h0 = e.hp; w.controls.setTouch('attack', true); window.step(hero === 'tirzah' ? 3 : 1); w.controls.setTouch('attack', false); for (let i = 0; i < 90 && e.hp === h0; i++) window.step(1); const d = h0 - e.hp; window.rest(); p.flame.clearRoom(); e.stay(); p.placeAt(400, window.home, 1); window.step(45); return d; };
      const mean = (e, n) => { let t = 0; for (let i = 0; i < n; i++) t += quick(e); return t / n; };
      window.fresh(); const plain = window.dummy(null, dx), open = mean(plain, 4);
      window.fresh(); const e = window.dummy('stone', dx), whole = mean(e, 4), held = !e.mark.cracked;
      // The heavy answer: Elior's and Barak's Heavy; Tirzah's shot held to the full; Uri's flame wave.
      e.stay(); p.placeAt(400, window.home, 1); window.step(4);
      window.tap('heavy', hero === 'tirzah' ? 80 : 3, 0);
      for (let i = 0; i < 90 && !e.mark.cracked; i++) window.step(1);
      const cracked = e.mark.cracked; window.rest(); p.flame.clearRoom(); e.stay(); p.placeAt(400, window.home, 1); window.step(45);
      const after = quick(e);
      // Left alone, it closes again.
      window.step(60 * (S.crack + 1.5) / 0.9 | 0);
      const closed = !e.mark.cracked;
      // The chain's last does it too: the string pressed out at arm's length (Uri's open hand is his heavy fire).
      window.fresh(); const c = window.dummy('stone', 26); let strung = 0;
      for (let i = 0; i < 160 && !c.mark.cracked; i++) { w.controls.setTouch('attack', i % 6 < 3); window.step(1); c.stay(); strung = i; }
      w.controls.setTouch('attack', false); const chain = c.mark.cracked; window.rest();
      return { open, whole, held, cracked, after, closed, chain, strung };
    }, hero);
    assert.ok(r.open > 0 && r.whole > 0 && r.whole / r.open < 0.4 && r.held, `${hero}: a quick blow barely bites whole stone (${say(r)})`);
    assert.ok(r.cracked && r.after / r.open > 0.75, `${hero}: the heavy cracks it, and quick blows bite (${say(r)})`);
    assert.ok(r.closed, `${hero}: it closes again (${say(r)})`);
    assert.ok(r.chain, `${hero}: the last of a chain cracks it (${say(r)})`);
  }

  console.log('stone: ok');

  // ---- Kindled: its own swing leaves the line; standing in it burns once, a jump and a roll clear it
  for (const hero of HEROES) {
    const r = await E((hero) => {
      const { world: w, marks: m } = window.__remnant, p = w.player;
      window.be(hero);
      // A real swing by a real foe, then it is held still and the fire is met three ways.
      const line = (meet) => {
        window.fresh();
        const e = m.spawn('kindled', 'husk', p.x + 24, p.feet), by = w.classic.spawnEnemy('knight', p.x - 60, p.feet);
        by.think = function () { this.body.vx = 0; }; e.hp = e.maxHp = by.hp = by.maxHp = 1e8; e.attackCd = 0;
        let swung = false, l = null;
        for (let i = 0; i < 400 && !l; i++) { p.hp = p.maxHp; window.step(1); swung ||= e.state === 'attack'; l = m.fireLines.find((o) => o.live && w.classic.ents.includes(o)) ?? null; }
        if (!l) return { swung, none: true };
        e.think = function () { this.body.vx = 0; }; e.strike = () => false;
        const n = l.n, lo = Math.min(l.xs[0], l.xs[n - 1]), hi = Math.max(l.xs[0], l.xs[n - 1]);
        // Stand clear until it burns, whole, at its far end.
        p.placeAt(lo - 40, window.home, 1); p.invuln = 0; p.hp = p.maxHp;
        while (l.t < m.LINE.tell + 0.05) window.step(1);
        p.invuln = 0; const hp = p.hp, foe = by.hp;
        const out = meet(l, lo, hi, p);
        return { swung, len: hi - lo, lost: hp - p.hp, foe: foe - by.hp, x: p.x, ...out };
      };
      const C = w.controls;
      const stand = line((l, lo) => { p.placeAt(lo + 20, window.home, 1); let hits = 0, last = p.hp; for (let i = 0; i < 70; i++) { p.invuln = 0; window.step(1); if (p.hp < last) hits++; last = p.hp; } return { hits }; });
      const jump = line((l, lo, hi) => { C.setTouchAxis(1, 0); while (p.x < lo - 20) window.step(1); C.setTouch('jump', true); window.step(24); C.setTouch('jump', false); let i = 0, was = l.live; while (!p.onGround && i++ < 80) window.step(1); C.setTouchAxis(0, 0); return { hi, was }; });
      const roll = line((l, lo) => { p.placeAt(lo - 18, window.home, 1); C.setTouchAxis(1, 0); C.setTouch('dodge', true); window.step(1); C.setTouch('dodge', false); const st = p.state; C.setTouchAxis(0, 0); let through = false; for (let i = 0; i < 40; i++) { window.step(1); through ||= p.x > lo; } return { st, through }; });
      window.rest(); window.step(140);
      return { stand, jump, roll, burnt: m.fireLines.every((o) => !w.classic.ents.includes(o)), pool: m.fireLines.length };
    }, hero);
    assert.ok(r.stand.swung && r.stand.len >= 40, `${hero}: its swing leaves a line of fire (${say(r)})`);
    assert.ok(r.stand.lost > 0 && r.stand.hits === 1, `${hero}: standing in it burns, once (${say(r)})`);
    assert.equal(r.stand.foe, 0, `the fire spares its own side (${say(r)})`);
    assert.ok(r.jump.lost === 0 && r.jump.was && r.jump.x > r.jump.hi, `${hero}: a jump clears it whole (${say(r)})`);
    assert.ok(r.roll.lost === 0 && r.roll.through, `${hero}: a roll goes through it (${say(r)})`);
    assert.ok(r.burnt && r.pool <= 5, `it burns out, and the lines are pooled (${say(r)})`);
  }

  console.log('kindled: ok');

  // ---- Rallying: the foes near it quicken, one far off does not; felled by each hero, they slow again and waver
  for (const hero of HEROES) {
    const r = await E((hero) => {
      const { world: w } = window.__remnant, p = w.player;
      window.be(hero); window.fresh();
      const e = window.dummy('rallying', 30), a = window.dummy(null, 200, 'knight'), far = window.dummy(null, 500, 'knight');
      a.poise = a.maxPoise = 200;
      window.step(40);
      const up = [a.tempo, far.tempo, e.tempo]; e.hp = 1;
      for (let i = 0; i < 120 && !e.dying; i++) { w.controls.setTouch('attack', i % 8 < 4); window.step(1); }
      w.controls.setTouch('attack', false);
      const out = { up, felled: e.dying, down: a.tempo, poise: a.poise, counts: [a.rallied, far.rallied] };
      window.rest();
      return out;
    }, hero);
    assert.deepEqual(r.up, [1.25, 1, 1], `the foes near it quicken (${say(r)})`);
    assert.ok(r.felled && Math.abs(r.down - 1) < 1e-9 && r.poise <= 170 && r.counts[0] === 0, `${hero} fells it: they slow again and waver (${say(r)})`);
  }

  // ---- marked foes keep to the attack tokens, and leave no more lines than swings
  const crowd = await E(() => {
    const { world: w, marks: m, foeTokens } = window.__remnant, p = w.player;
    window.be('elior'); window.fresh();
    p.placeAt(w.gw * 8, window.home, 1); window.step(6);
    const ids = ['kindled', 'kindled', 'kindled', 'stone', 'warded', 'rallying', 'kindled', 'kindled'], foes = ids.map((id, i) => { const f = m.spawn(id, 'husk', p.x + (i % 2 ? 1 : -1) * (34 + (i >> 1) * 22), p.feet); f.attackCd = 0.1 + i * 0.02; return f; });
    let most = 0, held = 0, swings = 0, lines = 0; const was = new Map(), live = new Set();
    for (let t = 0; t < 600; t++) {
      p.hp = p.maxHp; window.step(1);
      let n = 0, h = 0;
      for (const f of foes) { const on = f.state === 'attack'; if (on) n++; if (on && !was.get(f)) swings++; was.set(f, on); if (foeTokens.held.has(f)) h++; }
      for (const l of m.fireLines) { const on = l.live && w.classic.ents.includes(l); if (on && !live.has(l)) { live.add(l); lines++; } if (!on) live.delete(l); }
      most = Math.max(most, n); held = Math.max(held, h);
    }
    window.fresh();
    return { most, held, swings, lines };
  });
  assert.ok(crowd.most <= 3 && crowd.held <= 3 && crowd.swings >= 4, `marked foes keep to the tokens (${say(crowd)})`);
  assert.ok(crowd.lines >= 1 && crowd.lines <= crowd.swings, `one line at most a swing (${say(crowd)})`);

  // ---- named once: the first time each is met, one line; never again on this journey
  const named = await E(() => {
    const { world: w, marks: m, G } = window.__remnant, said = [];
    const toast = G.ui.toast; G.ui.toast = (t, k, c) => { said.push(t); return toast(t, k, c); };
    w.save.coached = {}; window.fresh();
    const met = (id) => { const e = window.dummy(id, 120); window.step(40); window.clearFoes(); return e; };
    for (const id of Object.keys(m.MARKS)) met(id);
    const first = said.length; for (const id of Object.keys(m.MARKS)) met(id);
    G.ui.toast = toast;
    return { said, first, kept: Object.keys(w.save.coached), names: Object.values(m.MARKS).map((d) => d.name), dom: [...document.querySelectorAll('.toast')].map((t) => t.textContent) };
  });
  assert.ok(named.first === 4 && named.said.length === 4, `each Mark is named once (${say(named)})`);
  named.names.forEach((n, i) => assert.ok(named.said[i].startsWith(n + ':'), `${n} is named`));
  assert.ok(named.kept.includes('mark_warded') && named.dom.length > 0, 'and the save remembers');

  // ---- the pips: five shapes (the cracked stone its own), no two alike with the colour taken away
  const pips = await E(() => {
    const { world: w, marks: m } = window.__remnant, p = w.player;
    const shapes = Object.values(m.MARKS).flatMap((d) => [d.pip, ...(d.broken ? [d.broken] : [])]).map((r) => r.map((row) => row.padEnd(11, '.').replace(/[^.]/g, '#')).join(''));
    let least = 999; for (let i = 0; i < shapes.length; i++) for (let j = 0; j < i; j++) { let d = 0; for (let k = 0; k < 121; k++) if (shapes[i][k] !== shapes[j][k]) d++; least = Math.min(least, d); }
    window.fresh(); p.placeAt(w.gw * 8, window.home, 1); window.step(20);
    [['warded', 'soldier', 60], ['stone', 'knight', 115], ['stone', 'sentinel', 170], ['kindled', 'husk', -60], ['rallying', 'priest', -115]].forEach(([id, k, dx], i) => { const e = window.dummy(id, dx, k); e.hp = e.maxHp = 1000; e.poise = e.maxPoise = 50; if (i === 2) e.takeHit({ dmg: 1, poise: 0, kx: 0, ky: 0, dir: 1, kind: 'melee', heavy: true }); });
    window.dummy(null, -170, 'archer'); window.step(48); window.show(true); window.step(2);
    return { least, n: shapes.length };
  });
  await page.screenshot({ path: 'qa/marks.png' });
  assert.ok(pips.n === 5 && pips.least >= 18, `the pips are told apart by shape (${say(pips)})`);

  // ================================================================ Extreme Survival, and AUTO
  const story = await browser.newPage({ viewport: { width: 956, height: 440 } });
  story.on('pageerror', (e) => errors.push(e.message));
  await story.goto(base + '?debug&autostart&fresh');
  await story.waitForFunction(() => window.__remnant?.world?.player, null, { timeout: 60000 });
  await story.evaluate(() => { const w = window.__remnant.world; Object.assign(w.save.flags, { intro_done: true, relic_taken: true, ch10_intro: true, ch1_done: true, ending_done: true }); w.save.level = 40; w.persist(); });
  await story.goto(base + '?debug&posts&autostart');
  await story.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.G.inCutscene, null, { timeout: 60000 });
  await story.evaluate(() => window.__remnant.G.ui.openMenu('modes'));
  await story.click('[data-k=mode_extreme]'); await story.click('[data-k=extreme_start]');
  await story.waitForFunction(() => { const w = window.__remnant.world, r = w.classic.story.ch3.rounds; return w.room.id === 'trial_arena' && r.active && r.extreme && r.round === 1 && w.canUseKit; }, null, { timeout: 60000 });
  const S = (fn, arg) => story.evaluate(fn, arg);
  const extreme = await S(() => {
    const { world: w, game } = window.__remnant, r = w.classic.story.ch3.rounds; game.loop.stop();
    let now = game.loop.time;
    game.scene.render = () => w.cameras.main.preRender(); w.classic.render = () => {};
    window.step = (n) => { for (let i = 0; i < n; i++) { w.player.hp = w.player.maxHp; if (r.awaitingBlessing) r.chooseBlessing(r.pendingBlessings[0]); game.step(now += 1000 / 60, 1000 / 60); } };
    const at = (n) => {
      const o = { elites: 0, marked: 0, most: 0, echoes: 0, kinds: {} };
      for (let g = 0; g < 14; g++) {
        for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
        r.foes.length = 0; r.round = n - 1; r.beginRound(); r.pack = false; r.champ = false;
        for (let i = 0; i < 12; i++) r.spawnOne();
        const el = r.foes.filter((f) => /^Elite /.test(f.name)), mk = r.foes.filter((f) => f.mark);
        o.elites += el.length; o.marked += mk.length; o.most = Math.max(o.most, mk.length);
        for (const f of mk) { o.kinds[f.mark.id] = (o.kinds[f.mark.id] ?? 0) + 1; if (f.purifiable || !el.includes(f)) o.echoes++; }
      }
      return o;
    };
    return { early: at(4), later: at(7) };
  });
  assert.ok(extreme.early.elites > 0 && extreme.early.marked === 0, `Extreme's first elites are plain (${say(extreme)})`);
  assert.ok(extreme.later.marked >= 8 && extreme.later.most === 2 && extreme.later.echoes === 0 && Object.keys(extreme.later.kinds).length >= 3, `from round 6 its elites are marked, two standing at most (${say(extreme)})`);
  // AUTO fells each Mark with each hero, by the same buttons a player presses.
  const times = {};
  for (const hero of HEROES) {
    times[hero] = await S((hero) => {
      const { world: w, marks: m } = window.__remnant, p = w.player, r = w.classic.story.ch3.rounds, out = {};
      w.auto.on = false; r.breakT = 1e6; r.spawned = r.total = 0;
      for (const id of Object.keys(m.MARKS)) {
        for (const e of w.classic.ents) if (e.isFoe || e.team === 'enemy') e.remove = true;
        for (let i = 0; i < 300 && (p.hero !== hero || p.state !== 'free'); i++) { window.step(1); if (p.state === 'free' && p.hero !== hero) { p.switchCd = 0; p.switchHero(hero); } }
        window.step(20);
        w.save.mantle = 0; w.save.rally = 0;
        const e = m.spawn(id, 'soldier', p.x < w.roomW() / 2 ? p.x + 260 : p.x - 260, p.feet);
        w.auto.on = true;
        let t = 0; while (!e.dying && !e.remove && t < 60 * 90) { window.step(1); t++; }
        w.auto.on = false;
        out[id] = e.dying || e.remove ? Math.round(t / 6) / 10 : null;
      }
      out.hero = p.hero;
      return out;
    }, hero);
    assert.equal(times[hero].hero, hero);
    for (const id of ['warded', 'stone', 'kindled', 'rallying']) assert.ok(times[hero][id] !== null, `AUTO with ${hero} fells a ${id} elite (${say(times)})`);
  }
  // A whole marked round of Extreme, AUTO alone, its health kept full: it ends, and the next begins. Each foe is an
  // elite by a draw of its own, so now and then a round holds none: it is played again, on other dice.
  const playRound = (seed) => S((seed) => {
    const { world: w } = window.__remnant, r = w.classic.story.ch3.rounds;
    for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
    r.foes.length = 0; r.round = r.completed = 5; r.breakT = 0.01; w.auto.on = true;
    const marked = new Set(), random = Math.random; let t = 0, a = seed;
    Math.random = () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    while (r.round < 7 && t < 60 * 420) { window.step(1); t++; if (r.round === 6) for (const f of r.foes) if (f.mark) marked.add(f); }
    Math.random = random;
    const out = { round: r.round, marked: marked.size, sec: Math.round(t / 60), left: r.left, kills: r.kills };
    w.auto.on = false;
    return out;
  }, seed);
  let round = await playRound(6);
  for (let n = 1; n < 5 && round.round === 7 && !round.marked; n++) { console.log(`Extreme: round 6 held no elite (${say(round)}); again`); round = await playRound(6 + n * 101); }
  // Only now: a stopped run is no longer Extreme.
  await S(() => window.__remnant.world.classic.story.ch3.rounds.stop(false));
  assert.ok(round.round === 7 && round.marked > 0, `AUTO, its health kept full, clears a round of Extreme with marked elites in it (${say(round)})`);

  // ================================================================ the Refiner's Fire: Elites Marked
  const fire = await browser.newPage({ viewport: { width: 956, height: 440 } });
  fire.on('pageerror', (e) => errors.push(e.message));
  await fire.goto(base + '?debug&autostart&fresh');
  await fire.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
  const calm = () => !document.querySelector('.dialogue') && !window.__remnant.G.inCutscene && !window.__remnant.world.transitioning;
  const drain = async (max = 40000) => { const end = Date.now() + max; while (Date.now() < end && !(await fire.evaluate(calm))) { await fire.keyboard.press('Enter'); await fire.waitForTimeout(150); } };
  await drain(); await fire.waitForTimeout(500); await drain();
  await fire.evaluate(() => {
    const w = window.__remnant.world, s = w.save;
    s.level = 60; (s.defeated ??= []).push('beast_monarch');
    Object.assign(s.flags, { ending_done: true, relic_taken: true, ch6_done: true, ch7_intro: true, ch7_done: true, ch7_boundary_open: true, defeated_beast_monarch: true });
    w.refreshStats();
  });
  const enter = async (marked) => {
    await fire.evaluate(() => window.__remnant.G.ui.openMenu('chapters'));
    await fire.click('[data-k=ch_7]'); await fire.click('[data-k=ch_replay]'); await fire.waitForSelector('[data-k=fire_go]');
    if (marked) {
      await fire.click('[data-k=fire_marked]');
      assert.match(await fire.textContent('[data-k=fire_sum]'), /Heat 1\. Refined I /, 'it is worth heat like the others');
      await fire.locator('[data-k=fire_marked]').scrollIntoViewIfNeeded();
      const box = await fire.locator('[data-k=fire_marked]').boundingBox();
      assert.ok(box.height >= 44, `a finger's height (${box.height})`);
      await fire.screenshot({ path: 'qa/marks-fire.png' });
    }
    await fire.click('[data-k=fire_go]');
    await fire.waitForFunction(() => window.__remnant.world.save.replay === 7 && !window.__remnant.world.transitioning);
    await drain();
    // Every room of the chapter: its foes, and which of them are marked.
    return fire.evaluate(() => {
      const { world: w } = window.__remnant, out = [];
      for (const id of ['thaw_outpost', 'riftwood_trail', 'fang_pits', 'moonlit_grove', 'claw_ridge', 'hunt_throne']) {
        w.loadRoom(id, 'start');
        const foes = w.classic.ents.filter((e) => e.isFoe && !e.isBoss && e.stats);
        out.push({ id, foes: foes.filter((f) => !f.elite).length, marked: foes.filter((f) => f.mark).length, story: foes.filter((f) => f.elite && f.mark).length, echo: foes.filter((f) => f.mark && f.purifiable).length });
      }
      return { rooms: out, replaying: w.save.replay === 7 };
    });
  };
  const plainRun = await enter(false);
  assert.ok(plainRun.replaying && plainRun.rooms.length >= 3 && plainRun.rooms.every((r) => r.marked === 0), `an ordinary replay marks nothing (${say(plainRun)})`);
  const hot = await enter(true);
  const peopled = hot.rooms.filter((r) => r.foes > 0);
  assert.ok(peopled.length >= 2 && peopled.every((r) => r.marked >= 1 && r.marked <= 3 && r.marked <= r.foes) && hot.rooms.every((r) => !r.story && !r.echo), `under Elites Marked every room with foes has its marked elites, never a commander (${say(hot)})`);

  assert.deepEqual(errors, []);
  console.log(`Marks: every hero turned from range and landing close, cracking stone, clearing the fire and felling the rally; ${crowd.swings} swings, at most ${crowd.most} at once, ${crowd.lines} lines`);
  console.log(`Extreme: ${extreme.later.marked}/${extreme.later.elites} elites marked in round 7, none in round 4; AUTO fells them in ${say(times)} s; round 6 with ${round.marked} marked in ${round.sec} s`);
  console.log(`Fire: ${peopled.map((r) => `${r.id} ${r.marked}/${r.foes}`).join(', ')}`);
  console.log('phaser marks: all checks passed');
} finally {
  await browser.close();
  close();
}
