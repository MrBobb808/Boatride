// The Horde (POLISH_PLAN §13): held upright, the stick walks the hero, the buttons dash, cast, transform and switch
// (Elior, Tirzah, then Uri with his orc shaman);
// the weapons strike on their own; a level-up offers three cards, and can be rerolled or a card banished; a switch
// after a big move is a tag combo, three full gauges the Trinity, and a chest evolves a maxed weapon (§13d); the
// monarch arrives, falls, and the stage is cleared; each monarch's own fight, upright and sideways (every move marked
// before it strikes and walked clear of at the plain walk, a varied order, three phases, an opening after each move);
// each stage's one event (an altar to hold, a caravan to guard, a cursed brazier to light): its reward, its failure, its
// arrow, and AUTO's part in it;
// sideways, the controls reflow on screen; a fall banks the run into the save; the journey and the title
// both lead in.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const until = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout });
const E = (page, fn, arg) => page.evaluate(fn, arg);
const H = (page, fn) => page.evaluate(`(${fn})(window.__remnant.horde)`);
/** Take every level-up card that has come up, so a timed check is not waiting on a paused field. */
/** Wait for `fn`, taking any level-up card that opens meanwhile (a card pauses the field). */
async function settled(page, fn, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    await drain(page);
    if (await page.evaluate(fn)) return;
    await page.waitForTimeout(150);
  }
  throw Error(`timed out: ${fn} ${await page.evaluate(() => { const h = window.__remnant.horde; return JSON.stringify({ key: h.hero.sprite.texture.key, form: h.hero.form, formT: h.formT, overlay: !!h.overlay, cards: document.querySelectorAll('.hz-card').length }); })}`);
}

async function drain(page) {
  for (let i = 0; i < 150; i++) {
    if (!await page.evaluate(() => document.querySelectorAll('.hz-card').length)) return;
    await page.locator('.hz-card').first().click();
    await page.waitForTimeout(120);
  }
}

try {
  await mkdir('qa', { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); if (process.env.STACKS) console.log(e.stack); });
  await page.goto(base + '?debug&horde');
  await until(page, () => window.__remnant?.horde?.hero?.sprite, null, 60000);
  await page.waitForTimeout(800);

  // Every frame drawn from here on: how far the ground stops short of the view just drawn, shaken as far as it is
  // (world px; below nought it reaches past every edge). A quick dash once showed the void along the leading edge.
  await H(page, (h) => {
    const g = (window.__ground = { short: -Infinity, frames: 0 });
    h.game.events.on('postrender', () => {
      if (!h.scene.isActive() || !h.cameras.main) return;
      const cam = h.cameras.main, v = cam.worldView, t = h.terrain.tile, sx = Math.abs(cam.trauma.ox), sy = Math.abs(cam.trauma.oy);
      if (!h.terrain.decor.length || !v.width) return;
      g.short = Math.max(g.short, t.x - v.x + sx, t.y - v.y + sy, v.right + sx - t.x - t.width, v.bottom + sy - t.y - t.height); g.frames++;
    });
  });

  // ---- held upright: the stick walks the hero; the dash button dashes
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const x0 = await H(page, (h) => h.hero.x);
  await touch('touchStart', [[110, 640]]);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', [[110 + i * 12, 640]]); await page.waitForTimeout(40); }
  await page.waitForTimeout(700);
  const walked = (await H(page, (h) => h.hero.x)) - x0;
  const spots = await H(page, (h) => h.ui.spots);
  const x1 = await H(page, (h) => h.hero.x);
  await touch('touchMove', [[182, 640], [spots.dash.x, spots.dash.y]]);
  await page.waitForTimeout(120);
  const dashed = await H(page, (h) => h.cds.dash > 0);
  const blinked = (await H(page, (h) => h.hero.x)) - x1;
  await touch('touchEnd', []);
  assert.ok(walked > 25, `the stick walks the hero right (${walked.toFixed(1)} px)`);
  assert.ok(dashed && blinked > 60, `the dash button blinks the hero ahead while the stick is held (${blinked.toFixed(0)} px)`);
  for (const [k, s] of Object.entries(spots)) assert.ok(s.x - s.r >= 0 && s.x + s.r <= 390 && s.y - s.r >= 0 && s.y + s.r <= 844, `${k} is on screen upright`);
  console.log(`Upright: the stick walked ${walked.toFixed(0)} px; DASH blinked ${blinked.toFixed(0)} px with the stick held; every button on screen`);

  // ---- the weapons strike on their own
  await until(page, () => window.__remnant.horde.kills >= 2, null, 45000);
  console.log(`Auto-weapons: ${await H(page, (h) => h.kills)} foes fell with no attack pressed`);

  // ---- Elior's cuts turn into a Phantom chain: he blinks foe to foe, and the last cut is an impact frame
  await H(page, (h) => { for (let i = 0; i < 6; i++) h.spawnFoe(h.hero.x + 40 + i * 22, h.hero.y + (i % 2 ? 18 : -18), 'bulwark'); });
  await until(page, () => window.__remnant.horde.arsenal.phantoms > 0, null, 30000);
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'qa/horde-phantom.png' });
  console.log('Phantom chain: Elior blinked from foe to foe within his fourth cut');

  // ---- a level-up offers three cards; a tap takes one
  await drain(page);
  await H(page, (h) => h.collect('gem', h.xpNext - h.xp + 0.5));
  await until(page, () => document.querySelectorAll('.hz-card').length === 3);
  const offer = await H(page, (h) => h.offer);
  assert.equal(new Set(offer).size, 3, 'three different upgrades');
  await page.screenshot({ path: 'qa/horde-levelup.png' });
  const before = await H(page, (h) => [...h.arsenal.lv.values()].reduce((a, b) => a + b, 0) + Object.values(h.passives).reduce((a, b) => a + b, 0));
  await page.locator('.hz-card').first().tap();
  await until(page, () => !window.__remnant.horde.overlay);
  const after = await H(page, (h) => [...h.arsenal.lv.values()].reduce((a, b) => a + b, 0) + Object.values(h.passives).reduce((a, b) => a + b, 0));
  assert.ok(after === before + 1 || offer[0] === 'Rest' || offer[0] === 'Silver', 'the chosen upgrade is taken');
  console.log(`Level-up: ${offer.join(' · ')}; tapped "${offer[0]}"`);

  // ---- a level-up can be redrawn, and a choice banished from the run (the offer is drawn again without it)
  await drain(page);
  await H(page, (h) => h.collect('gem', h.xpNext - h.xp + 0.5));
  await until(page, () => document.querySelectorAll('.hz-card').length === 3);
  await page.locator('[data-k=hz_reroll]').tap();
  assert.equal(await H(page, (h) => h.rerolls), 2, 'a reroll is spent');
  await page.locator('[data-k=hz_banish]').tap();
  assert.ok(await E(page, () => document.querySelectorAll('.hz-card.hz-banish').length > 0), 'Banish marks the cards');
  await page.screenshot({ path: 'qa/horde-banish.png' });
  const banished = (await H(page, (h) => h.offer))[0];
  await page.locator('.hz-card').first().tap();
  assert.deepEqual(await H(page, (h) => [h.banishes, h.banned.size]), [2, 1], 'a banish is spent and the choice struck');
  assert.ok(!(await H(page, (h) => h.offer)).includes(banished), 'the banished choice is gone from the new offer');
  await page.locator('.hz-card').first().tap();
  console.log(`Rerolled once and banished "${banished}"`);

  // ---- the skill, the transformation, the switch (buttons)
  // A button tap clears any level-up card first, or the tap would land on the card.
  // A card can still open between the drain and the tap (kills keep coming): then the tap is tried again.
  const tap = async (k, done) => {
    for (let i = 0; i < 4; i++) {
      await drain(page); const s = (await H(page, (h) => h.ui.spots))[k]; await page.touchscreen.tap(s.x, s.y); await page.waitForTimeout(150);
      if (!done || await H(page, done)) return;
    }
  };
  await tap('skill', (h) => h.cds.skill > 0);
  assert.ok(await H(page, (h) => h.cds.skill > 0), 'STORM casts');
  await H(page, (h) => { h.gauge = 1; });
  await tap('form', (h) => h.formT > 0);
  assert.ok(await H(page, (h) => h.formT > 0 && h.hero.key.endsWith('-mantle')), 'MANTLE transforms Elior');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'qa/horde-mantle.png' });
  await tap('switch', (h) => h.heroId === 'tirzah');
  assert.equal(await H(page, (h) => [h.heroId, h.formT > 0]).then((v) => v.join()), 'tirzah,false', 'the switch brings Tirzah in (and ends the form)');
  await drain(page);
  // The field may be cleared by now (upright, new foes enter well beyond bow range): one stands close.
  await H(page, (h) => { h.spawnFoe(h.hero.x + 90, h.hero.y, 'bulwark'); });
  await until(page, () => window.__remnant.horde.arsenal.missiles.some((m) => m.t >= 0), null, 15000);
  console.log('Buttons: STORM cast, MANTLE transformed Elior, the switch brought Tirzah, and her bow looses on its own');

  // ---- Uri: the third press of the switch; his shaman at his side; his prayer; the Crown merges the two
  await drain(page);
  await H(page, (h) => { h.cds.switch = 0; });
  await tap('switch', (h) => h.heroId === 'uri');
  assert.deepEqual(await H(page, (h) => [h.heroId, h.shaman.active, h.hero.key]), ['uri', true, 'action-uri'], 'the switch brings Uri, and his shaman with him');
  await drain(page);
  await H(page, (h) => { h.spawnFoe(h.hero.x + 90, h.hero.y, 'bulwark'); });
  await until(page, () => window.__remnant.horde.arsenal.missiles.some((m) => m.t >= 0 && m.kind === 'fireball'), null, 15000);
  await drain(page);
  await tap('skill', (h) => h.cds.skill > 0);
  assert.ok(await H(page, (h) => h.cds.skill > 0), 'FIRE prays down fire from heaven');
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'qa/horde-uri.png' });
  await drain(page);
  await H(page, (h) => { h.gauge = 1; });
  await tap('form', (h) => h.formT > 0);
  assert.deepEqual(await H(page, (h) => [h.formT > 0, h.hero.key, h.shaman.active]), [true, 'action-uri-crown', false], 'the Crown of Flame merges Uri and the shaman');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'qa/horde-crown.png' });
  await H(page, (h) => { h.formT = 0.01; });
  await drain(page);
  await until(page, () => window.__remnant.horde.shaman.active && !window.__remnant.horde.hero.form);
  console.log('Uri: his fireballs fly on their own, the shaman stands at his side, FIRE prays fire down, and the Crown of Flame makes the two one until it fades');

  // ---- Barak: the fourth press; his Chain Lightning leaps on its own; STARS calls lightning down; the Tempest Beast
  await drain(page);
  await H(page, (h) => { h.cds.switch = 0; });
  await tap('switch', (h) => h.heroId === 'barak');
  assert.deepEqual(await H(page, (h) => [h.heroId, h.shaman.active, h.hero.key]), ['barak', false, 'barak'], 'the switch brings Barak, drawn from his own sheet, and the shaman steps back');
  await drain(page);
  await H(page, (h) => { for (let i = 0; i < 4; i++) h.spawnFoe(h.hero.x + 60 + i * 30, h.hero.y + (i % 2 ? 14 : -14), 'bulwark'); window.__sparkKills = h.kills; window.__sparkHp = h.swarm.list.filter((f) => f.alive).reduce((n, f) => n + f.hp, 0); });
  // The bolt leaps: more than one foe is struck by a single volley.
  await until(page, () => window.__remnant.horde.swarm.list.filter((f) => f.alive && f.hp < f.maxHp).length >= 2, null, 15000);
  assert.ok(await H(page, (h) => h.arsenal.level('spark') >= 1 && h.hero.sprite.texture.key.startsWith('barak')), 'Chain Lightning is his own weapon');
  await drain(page);
  await tap('skill', (h) => h.cds.skill > 0);
  assert.ok(await H(page, (h) => h.cds.skill > 0), 'STARS calls lightning down');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'qa/horde-barak.png' });
  await drain(page);
  await H(page, (h) => { h.gauge = 1; });
  await tap('form', (h) => h.formT > 0);
  assert.deepEqual(await H(page, (h) => [h.formT > 0, h.hero.form]), [true, true], 'the Tempest Beast takes Barak');
  // A level-up card that opens mid-shift holds the field (and the sprite on the shift's frame): take it while waiting.
  await settled(page, () => window.__remnant.horde.hero.sprite.texture.key.startsWith('barak-beast'), 20000);
  await H(page, (h) => { h.formT = 0.01; });
  await settled(page, () => !window.__remnant.horde.hero.form, 20000);
  console.log('Barak: Chain Lightning leaps from foe to foe on its own, STARS calls lightning down, and he shifts into the Tempest Beast and back');

  // ---- a switch in the moment after a big move is a tag combo; three full gauges are the Trinity; a chest evolves
  await drain(page);
  const tags = await H(page, (h) => h.tags);
  await H(page, (h) => { h.cds.switch = 0; h.tagWindow(5); });
  await tap('switch', (h) => h.heroId === 'elior');
  assert.deepEqual(await H(page, (h) => [h.heroId, h.tags]), ['elior', tags + 1], 'a switch inside the window lands as a tag combo (Elior returns in a Phantom chain)');
  await drain(page);
  await H(page, (h) => { h.gauges = { elior: 1, tirzah: 1, uri: 1, barak: 0 }; });
  await tap('form', (h) => h.trinities > 0);
  assert.deepEqual(await H(page, (h) => [h.trinities, h.formT > 0, Object.values(h.gauges).every((v) => v < 0.5)]), [1, false, true], 'three full gauges make the form button the Trinity, and it spends them all');
  // Any three of the four: the hero in play's gauge and two others; a fourth full gauge is kept.
  await drain(page);
  assert.equal(await H(page, (h) => { h.gauges = { elior: 1, tirzah: 0.5, uri: 0.9, barak: 1 }; return h.trinityReady; }), false, 'two full gauges are not a Trinity');
  assert.deepEqual(await H(page, (h) => { h.gauges = { elior: 1, tirzah: 1, uri: 1, barak: 1 }; h.trinity(); return [h.trinities, h.gauges.elior, h.gauges.tirzah, h.gauges.uri, h.gauges.barak]; }), [2, 0, 0, 0, 1], 'the Trinity spends the hero in play and the next two full gauges, and keeps the fourth');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'qa/horde-trinity.png' });
  await drain(page);
  await H(page, (h) => { h.arsenal.lv.set('blade', 6); h.passives.might = Math.max(1, h.passives.might); h.collect('chest'); });
  assert.deepEqual(await H(page, (h) => [h.arsenal.evolved.has('blade'), h.evolutions]), [true, 1], 'a chest evolves the maxed Blade with Might into the Sword of the Spirit');
  console.log(`Depth: a tag combo on the switch, the Trinity, and the Blade evolved (${tags} earlier tag${tags === 1 ? '' : 's'} from play)`);

  // ---- the monarch: it comes at the stage's end, falls, and the stage is cleared
  // The monarch's fight and the stage after it are about the stage's flow, not the hero's health: no blow lands until the fall below.
  await H(page, (h) => { h.stageT = 9999; h.hp = h.maxHp; h.hurtHero = () => {}; });
  await until(page, () => window.__remnant.horde.boss);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'qa/horde-boss.png' });
  const boss = await H(page, (h) => h.boss.name);
  await H(page, (h) => { h.boss.hp = 1; h.boss.x = h.hero.x + 30; h.boss.y = h.hero.y; });
  // Headless frames are slow, and the gems the fall gathers can bring a run of level-ups first.
  for (let i = 0; i < 80; i++) {
    if (await E(page, () => !!document.querySelector('[data-k=hz_next]'))) break;
    // Keep it at the hero's side until it falls: on a slow headless run a charge or its walk can carry it out of the
    // auto-weapons' reach before a blow lands (the stage's flow is under test here, not the chase).
    await H(page, (h) => { if (h.boss?.alive) { h.boss.hp = Math.min(h.boss.hp, 1); h.boss.x = h.hero.x + 30; h.boss.y = h.hero.y; } });
    if (await E(page, () => document.querySelectorAll('.hz-card').length)) await page.locator('.hz-card').first().tap();
    await page.waitForTimeout(400);
  }
  if (!await E(page, () => !!document.querySelector('[data-k=hz_next]'))) console.log('Boss state:', await H(page, (h) => JSON.stringify({ boss: h.boss && { hp: h.boss.hp, dx: h.boss.x - h.hero.x, dy: h.boss.y - h.hero.y }, cleared: h.cleared, overlay: !!h.overlay, offer: h.offer, pending: h.pendingLevels, dead: h.dead, hero: h.heroId, stageT: h.stageT })));
  assert.ok(await E(page, () => !!document.querySelector('[data-k=hz_next]')), `${boss} falls and the stage is cleared`);
  assert.ok(await H(page, (h) => !h.boss && h.loot.length === 1), 'the monarch leaves gear');
  await page.locator('[data-k=hz_next]').tap();
  await until(page, () => window.__remnant.horde.stage === 2);
  // The gems the monarch's fall gathered may bring level-ups: take them.
  for (let i = 0; i < 20 && await H(page, (h) => !!h.overlay); i++) { await drain(page); await page.waitForTimeout(300); }
  // With the Blade evolved, stage 2's horde can keep a level-up card coming; any other card means the stage is stuck.
  assert.ok(await H(page, (h) => !h.dead && (!h.overlay || document.querySelectorAll('.hz-card').length === 3)), `stage 2 plays (${await H(page, (h) => JSON.stringify({ dead: h.dead, cards: document.querySelectorAll('.hz-card').length, keys: [...document.querySelectorAll('[data-horde] [data-k]')].map((b) => b.dataset.k) }))})`);
  console.log(`${boss}: arrived when the stage ran out, fell, left gear; onward to stage 2 (${await H(page, (h) => h.biome.name)})`);

  // ---- sideways: everything reflows onto the screen
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(600);
  const side = await H(page, (h) => h.ui.spots);
  for (const [k, s] of Object.entries(side)) assert.ok(s.x - s.r >= 0 && s.x + s.r <= 844 && s.y - s.r >= 0 && s.y + s.r <= 390, `${k} is on screen sideways`);
  // One more dash this way up, and the ground has reached past every edge in every frame of the run, the turn with it.
  await drain(page);
  await H(page, (h) => { h.cds.dash = 0; h.ui.pressed.add('dash'); });
  await page.waitForTimeout(400);
  const ground = await E(page, () => window.__ground);
  assert.ok(ground.frames > 200 && ground.short <= 0, `the ground covers the view in every frame drawn (${JSON.stringify(ground)})`);
  await page.screenshot({ path: 'qa/horde-landscape.png' });
  console.log('Sideways: the buttons reflow inside the screen');

  // ---- a fall banks the run: silver, XP, gear and the record go into the save
  const saved = await H(page, (h) => ({ silver: h.save.silver, inv: h.save.inventory.length, level: h.save.level, xp: h.save.xp, run: h.silver, uri: { ...(h.save.kits?.uri ?? { level: 1, xp: 0 }) } }));
  // No blow lands while a level-up card is up, and one may open between the last card taken and the blow.
  let fell = false;
  for (let i = 0; i < 10 && !fell; i++) { await drain(page); fell = await H(page, (h) => { delete h.hurtHero; h.invuln = 0; return h.hurtHero(1e9); }); }
  assert.ok(fell, 'the last blow lands');
  await until(page, () => document.querySelector('[data-k=hz_return]'));
  // The run's silver as banked (coins still flying in after the snapshot above count too).
  const banked = await H(page, (h) => ({ silver: h.save.silver, inv: h.save.inventory.length, level: h.save.level, xp: h.save.xp, rec: h.save.horde, uri: h.save.kits?.uri, run: h.silver }));
  assert.equal(banked.silver, saved.silver + banked.run, 'the run\'s silver is banked');
  assert.equal(banked.inv, saved.inv + 1, 'the monarch\'s gear is in the pack');
  assert.ok(banked.level > saved.level || banked.xp > saved.xp, 'the journey earns XP');
  assert.equal(banked.rec.best, 2, 'the deepest stage is recorded');
  assert.ok(banked.uri.level > saved.uri.level || banked.uri.xp > saved.uri.xp, 'Uri earns XP of his own');
  await page.screenshot({ path: 'qa/horde-end.png' });
  // Begun from the home screen, it goes back there (horde-field.mjs has the way back to the journey); the journey goes on from it.
  await page.locator('[data-k=hz_return]').click();
  await until(page, () => window.__remnant.game.scene.isActive('title') && document.querySelector('[data-k=title_first]'));
  await page.locator('[data-k=title_first]').click();
  await until(page, () => window.__remnant?.world?.player);
  assert.equal(await E(page, () => window.__remnant.world.save.horde.best), 2, 'the journey loads with the record');
  console.log(`Fall: ${banked.run} silver, the gear and the XP banked (Uri level ${banked.uri.level}); best stage 2 recorded; back at the home screen, and on with the journey`);

  // ---- the ways in: the pause menu's Game modes and the title
  await E(page, () => window.__remnant.world.enterHorde());
  await until(page, () => window.__remnant?.horde?.hero?.sprite && window.__remnant.game.scene.isActive('horde'));
  const t2 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t2.on('pageerror', (e) => errors.push(e.message));
  await t2.goto(base + '?debug&posts');
  await t2.waitForFunction(() => window.__remnant?.game?.scene?.isActive('title'), null, { timeout: 60000 });
  const label = await t2.evaluate(() => document.querySelector('[data-k=title_horde]')?.textContent);
  assert.ok(label?.startsWith('The Horde'), `the home offers the Horde (${label})`);
  console.log(`Ways in: the journey enters the Horde; the title offers "${label}"`);

  // ---- the monarchs' own fights (src/game/horde/monarchs.ts, hazards.ts), on a clock of the check's own: the loop is
  // stopped and the scene stepped at 60 a second, with the field empty and the dice seeded, so every run is the same.
  for (const [vw, vh, how] of [[390, 844, 'upright'], [844, 390, 'sideways']]) {
    const m = await browser.newPage({ viewport: { width: vw, height: vh } });
    m.on('pageerror', (e) => errors.push(e.message));
    await m.goto(base + '?debug&horde&nocamp&fresh');
    await until(m, () => window.__remnant?.horde?.hero?.sprite, null, 60000);
    await E(m, () => {
      const h = window.__remnant.horde, game = window.__remnant.game, D = window.__duel = { hits: 0, first: 0, clock: 0 };
      game.loop.stop();
      let seed = 1, t = 1e5;
      Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let v = Math.imul(seed ^ (seed >>> 15), 1 | seed); v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v; return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
      h.spawning = () => {}; h.spawnFoe = () => null; h.arsenal.lv.clear(); h.openCleared = () => {};
      const hurt = h.hurtHero.bind(h);
      h.hurtHero = (d) => { h.hp = h.maxHp; const landed = hurt(d); if (landed) { D.hits++; D.first ||= D.clock; } return landed; };
      D.step = (n = 1, draw = false) => { for (let i = 0; i < n; i++) { t += 1000 / 60; D.clock += 1 / 60; if (draw) game.step(t, 1000 / 60); else { h.sys.step(t, 1000 / 60); h.cameras.main.preRender(); } } };
      /** A monarch (by its stage) in a phase, `d` px from the hero at bearing `a`; nothing else on the field. */
      D.face = (stage, phase, d, a, dice) => {
        seed = dice; h.startStage(stage); h.boss?.destroy(); h.boss = null; h.hazards.clear(); h.swarm.clearShots(0, 0, 1e9); h.swarm.clear(); h.pickups.clear();
        h.hero.x = h.hero.y = 0; h.hero.vx = h.hero.vy = 0; h.invuln = 0; h.dead = false; h.hp = h.maxHp; h.auto = false; h.autoMx = h.autoMy = 0; h.fastEntrance = true; h.raiseBoss();
        const b = h.boss; b.x = Math.cos(a) * d; b.y = Math.sin(a) * d; b.phase = phase; b.hp = b.maxHp * [0.9, 0.4, 0.15][phase - 1];
        D.hits = 0; D.first = 0; D.clock = 0;
        return b;
      };
      /** One move to its end, and every mark it left. `walk`: the hero steps clear at the plain walk (AUTO's way among the
       * marks, no dash, a quarter second to see each); else he stands where he is. */
      D.move = (id, stage, phase, d, a, dice, walk) => {
        const b = D.face(stage, phase, d, a, dice);
        h.hazards.react = 0.25; h.hazards.lapse = 0; h.auto = walk;
        b.start(id);
        while ((b.state === 'act' || h.hazards.live) && D.clock < 14) { h.cds.dash = 9; if (b.state !== 'act') { b.state = 'open'; b.st = 0; } D.step(); }
        return { hits: D.hits, first: D.first, sec: D.clock };
      };
    });
    const MOVES = { 1: { pounce: 1, rake: 1, cross: 1, chase: 3 }, 2: { ring: 1, quake: 1, furrow: 1, crown: 3 }, 3: { spores: 1, volley: 1, trail: 1, marsh: 3 } };
    const speed = await E(m, () => window.__remnant.horde.speed);
    assert.equal(speed, 96, 'measured at the plain walk, no Swift Feet');
    const read = await E(m, (MOVES) => {
      const out = [];
      for (const stage of [1, 2, 3]) for (const [id, from] of Object.entries(MOVES[stage])) for (let ph = from; ph <= 3; ph++) {
        const at = id === 'rake' ? [45, 75] : [60, 130, 200, 250], row = { id, ph, walked: 0, struckWalking: 0, struckStanding: 0, soonest: 99 };
        for (const d of at) {
          for (let i = 0; i < 3; i++) { row.walked++; row.struckWalking += window.__duel.move(id, stage, ph, d, i * 2.1 + d, 100 + i * 37 + d, true).hits; }
          const still = window.__duel.move(id, stage, ph, d, d, 500 + d, false);
          row.struckStanding += still.hits; if (still.hits) row.soonest = Math.min(row.soonest, still.first);
        }
        out.push(row);
      }
      return out;
    }, MOVES);
    for (const r of read) {
      assert.equal(r.struckWalking, 0, `${r.id} (phase ${r.ph}, ${how}) can be walked clear of at the plain walk (${JSON.stringify(r)})`);
      assert.ok(r.struckStanding > 0, `${r.id} (phase ${r.ph}, ${how}) strikes a hero who stands still`);
      assert.ok(r.soonest >= 0.75, `${r.id} (phase ${r.ph}, ${how}) is marked before it strikes (${r.soonest.toFixed(2)} s)`);
    }
    console.log(`Monarchs, ${how}: ${read.length} moves by phase; ${read.reduce((n, r) => n + r.walked, 0)} walked clear of at 96 px/s with no dash, none struck; standing still is struck by every one, never sooner than ${Math.min(...read.map((r) => r.soonest)).toFixed(2)} s after it is marked`);

    // ---- a lane harms only within the box that is drawn: a hero who runs straight away from him, past its end, is clear
    const lanes = await E(m, () => {
      const h = window.__remnant.horde, D = window.__duel, out = [];
      const lane = h.hazards.lanePath.bind(h.hazards), boxes = new Map(); let runs = 0, past = 0;
      h.hazards.lanePath = (g, z, k) => { if (k === 1) { const c = []; lane({ beginPath() {}, moveTo: (x, y) => c.push([x, y]), lineTo: (x, y) => c.push([x, y]), closePath() {} }, z, 1); boxes.set(z, c); } lane(g, z, k); };
      const inside = (c, x, y) => { let s = 0; for (let i = 0; i < 4; i++) { const [ax, ay] = c[i], [bx, by] = c[(i + 1) % 4], q = Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax)); if (q) { if (s && q !== s) return false; s = q; } } return true; };
      for (const [id, ph] of [['cross', 1], ['cross', 2], ['chase', 3], ['pounce', 1]]) for (const d of [80, 120, 200]) for (const a of [0.4, 2.5]) {
        const b = D.face(1, ph, d, a, 60 + d), dx = -Math.cos(a), dy = -Math.sin(a); b.start(id); runs++;
        while (b.state === 'act' && D.clock < 8) {
          if (D.clock > 0.25) { h.hero.x += dx * 1.6; h.hero.y += dy * 1.6; }
          h.invuln = 0; const was = new Map(h.hazards.list.map((z) => [z, z.hit])); D.step();
          for (const [z, c] of boxes) { if (z.kind !== 'lane' || !z.alive) continue; if (z.hit && !was.get(z) && !inside(c, h.hero.x, h.hero.y)) out.push([id, ph, d]); if (!z.hit && z.t > z.tell && Math.hypot(h.hero.x - z.x, h.hero.y - z.y) > z.len) past++; }
        }
      }
      delete h.hazards.lanePath; return { out, runs, past };
    });
    assert.deepEqual(lanes.out, [], `a lane never strikes outside what is drawn, ${how}`);
    assert.ok(lanes.past > 0, `and he did run past a lane's end while it struck (${JSON.stringify(lanes)})`);

    // ---- a monarch that stands spent draws every hero's own weapon, with foes nearer on the other side
    const drawn = await E(m, () => {
      const h = window.__remnant.horde, D = window.__duel, out = {};
      for (const id of ['elior', 'tirzah', 'uri', 'barak']) {
        const b = D.face(1, 1, 70, 0, 9); b.x = 70; b.y = 0; h.hero.hero = id; h.arsenal.lv.clear(); h.arsenal.raise({ elior: 'blade', tirzah: 'bow', uri: 'flame', barak: 'spark' }[id]);
        for (let i = 0; i < 4; i++) { const f = h.swarm.spawn('husk', -45 - i * 45, 0, 1e6, 0, false); f.hp = f.maxHp = f.mass = 1e9; f.speed = 0; }
        b.state = 'open'; b.openFor = 1e9; b.st = 0; const hp = b.hp = b.maxHp = 1e9;
        D.step(600); out[id] = Math.round((hp - b.hp) / h.dmgMult);
      }
      h.arsenal.lv.clear(); h.hero.hero = 'elior'; h.swarm.clear();
      return out;
    });
    for (const [id, n] of Object.entries(drawn)) assert.ok(n > 20, `${id}'s own weapon goes for a spent monarch past nearer foes (${JSON.stringify(drawn)})`);
    console.log(`Lanes, ${how}: ${lanes.runs} runs straight away, struck only inside what is drawn; ten seconds by a spent monarch, in each hero's own damage: ${JSON.stringify(drawn)}`);

    // ---- the moves are chosen, not recited: never the same twice running, and another order with other dice
    const orders = await E(m, () => [1, 2, 3].map((stage) => [1, 2, 3].map((ph) => [7, 8].map((dice) => {
      const h = window.__remnant.horde, b = window.__duel.face(stage, ph, 90, 1, dice), seen = [], start = b.start.bind(b);
      b.start = (id, d) => { seen.push(id); start(id, d); };
      h.hazards.react = 0.3; h.auto = true;
      while (seen.length < 10 && window.__duel.clock < 120) { h.cds.dash = 9; window.__duel.step(); }
      return seen;
    }))));
    orders.forEach((byPhase, k) => byPhase.forEach(([one, two], ph) => {
      const who = `${['Varkhos', 'Azkar', 'Morvane'][k]}, phase ${ph + 1}`;
      for (const o of [one, two]) {
        assert.equal(o.length, 10, `${who} keeps fighting`);
        assert.ok(o.every((id, i) => id !== o[i - 1]), `${who} never makes the same move twice running (${o})`);
        assert.ok(new Set(o).size >= 3, `${who} has several moves (${o})`);
      }
      assert.notDeepEqual(one, two, `${who} has no fixed order (${one})`);
      if (ph === 2) assert.ok(['chase', 'crown', 'marsh'].includes(one[0]) && one.filter((id) => id === one[0]).length >= 3, `${who} opens with its last move and comes back to it (${one})`);
      else assert.ok(![...one, ...two].some((id) => ['chase', 'crown', 'marsh'].includes(id)), `${who} keeps its last move back`);
    }));
    console.log(`Orders, ${how}: ${orders.map((o) => o[1][0].slice(0, 5).join('-')).join(' | ')}`);

    // ---- its phases and its openings
    const phases = await E(m, () => {
      const h = window.__remnant.horde, D = window.__duel;
      return [1, 2, 3].map((stage) => {
        const b = D.face(stage, 1, 200, 2, 3), out = {};
        b.hp = b.maxHp; for (let i = 0; i < 4; i++) b.hit(b.maxHp * 0.7); out.floor2 = b.hp / b.maxHp; D.step(); out.phase2 = [b.phase, b.state];
        D.step(60); for (let i = 0; i < 4; i++) b.hit(b.maxHp * 0.9); out.floor3 = b.hp / b.maxHp; D.step(); out.phase3 = b.phase;
        while (b.state !== 'act' && D.clock < 9) D.step();
        out.last = b.move; out.said = h.ui.banner.text;
        while (b.state === 'act' && D.clock < 25) D.step();
        out.open = b.open; const hp = b.hp; out.dealt = b.hit(b.maxHp * 0.01) / (b.maxHp * 0.01); out.took = (hp - b.hp) / (b.maxHp * 0.01);
        // Spent, its touch harms no one; walking again, it does.
        h.hazards.clear(); h.swarm.clearShots(0, 0, 1e9); h.hero.x = b.x; h.hero.y = b.y; h.invuln = 0; D.hits = 0; D.step(20); out.touchOpen = D.hits;
        while (b.state === 'open') D.step(); h.invuln = 0; h.hero.x = b.x; h.hero.y = b.y; D.step(2); out.touchWalk = D.hits;
        b.hit(b.maxHp); out.fell = !b.alive; h.hazards.blast(0, 0, 40, 5, 1); D.step(); out.cleared = !h.boss && h.hazards.live === 0;
        return out;
      });
    });
    phases.forEach((o, k) => {
      const [last, said] = [['chase', 'The Last Chase'], ['crown', 'The Crown of Embers'], ['marsh', 'The Closing Marsh']][k];
      assert.ok(o.floor2 === 0.5 && o.phase2[0] === 2 && o.phase2[1] === 'roar' && o.floor3 === 0.2 && o.phase3 === 3, `no blow skips a phase, however many land in one step; each turn is marked with a roar (${JSON.stringify(o)})`);
      assert.deepEqual([o.last, o.said], [last, said], 'the third phase opens with the last move, named on screen');
      assert.ok(o.open && Math.abs(o.dealt - 1.25) < 0.01 && Math.abs(o.took - 1.25) < 0.01, `spent after a move, it takes a quarter more (${JSON.stringify(o)})`);
      assert.ok(o.touchOpen === 0 && o.touchWalk > 0, `its touch harms only while it is up (${JSON.stringify(o)})`);
      assert.ok(o.fell && o.cleared, 'it falls, and its marks go with it');
    });
    console.log(`Phases, ${how}: turns at half and a fifth of health that no blow skips; ${phases.map((o) => o.said).join(', ')}; openings take 1.25 and touch no one`);

    // ---- what they look like
    for (const [stage, ph, id, sec, d] of [[1, 2, 'pounce', 0.8, 150], [1, 3, 'chase', 1.9, 150], [2, 2, 'ring', 2, 150], [2, 3, 'crown', 3.1, 150], [3, 2, 'spores', 2.4, 150], [3, 3, 'marsh', 2.4, 150]]) {
      await E(m, ([stage, ph, id, sec, d]) => { const b = window.__duel.face(stage, ph, d, innerWidth > innerHeight ? 3.4 : 4.2, 11); window.__remnant.horde.auto = id !== 'marsh'; window.__remnant.horde.ui.bannerT = 0; b.start(id); window.__remnant.horde.cds.dash = 9; window.__duel.step(Math.round(sec * 60), true); }, [stage, ph, id, sec, d]);
      await m.screenshot({ path: `qa/horde-${id}-${how}.png` });
    }
    // ---- a run begun again with a monarch on the field starts without it (it once stopped the game)
    const again = await E(m, () => { const h = window.__remnant.horde; window.__duel.face(1, 1, 200, 1, 1); h.scene.restart(); window.__duel.step(30, true); return { boss: !!h.boss, marks: h.hazards.live, t: h.stageT }; });
    assert.ok(!again.boss && again.marks === 0 && again.t > 0.2, `Fight again begins afresh (${JSON.stringify(again)})`);
    await m.close();
  }

  // ---- the stage's event (src/game/horde/events.ts), on a clock of the check's own again, with seeded dice
  const caravans = [];
  for (const [vw, vh, how] of [[390, 844, 'upright'], [844, 390, 'sideways']]) {
    const v = await browser.newPage({ viewport: { width: vw, height: vh } });
    v.on('pageerror', (e) => errors.push(e.message));
    await v.goto(base + '?debug&horde&nocamp&fresh');
    await until(v, () => window.__remnant?.horde?.hero?.sprite, null, 60000);
    await E(v, () => {
      const h = window.__remnant.horde, game = window.__remnant.game, later = window.setTimeout, D = window.__ev = {};
      game.loop.stop();
      // AUTO's own card timers are real ones: the check takes the cards itself.
      window.setTimeout = (fn, ms, ...a) => (ms >= 1000 ? 0 : later(fn, ms, ...a));
      let seed = 1, t = 1e5;
      Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let k = Math.imul(seed ^ (seed >>> 15), 1 | seed); k = (k + Math.imul(k ^ (k >>> 7), 61 | k)) ^ k; return ((k ^ (k >>> 14)) >>> 0) / 4294967296; };
      /** Steps, holding any level-up of the horde's own back (`cards` lets the altar's through). */
      D.step = (sec, each, cards = false) => { for (let i = 0; i < Math.round(sec * 60); i++) { t += 1000 / 60; if (!cards) { h.pendingLevels = 0; if (h.overlay) h.closeCard(); } h.sys.step(t, 1000 / 60); h.cameras.main.preRender(); if (each?.() === false) return; } };
      D.draw = () => { t += 1000 / 60; game.step(t, 1000 / 60); };
      /** A stage whose event is `id`, just arrived. `blows` false: the heroes' weapons rest. */
      D.begin = (id, stage, turn, blows = true) => {
        seed = 11; if (h.overlay) h.closeCard(); h.boss?.destroy(); h.boss = null; h.hazards.clear(); h.pickups.clear(); h.reset(); h.arsenal.lv.clear();
        if (blows) for (const w of ['blade', 'bow', 'flame', 'spark']) h.arsenal.raise(w);
        h.slow = 1; h.slowT = 0; h.lockT = 0; h.arsenal.pending.length = 0; h.hero.hero = 'elior'; h.hero.x = h.hero.y = 0; h.auto = false; h.startStage(stage); h.swarm.clear(); h.hp = h.maxHp = 1e9;
        h.event.plan = { id, at: 12, turn }; h.event.won[id] = 0; h.stageT = 11.99; D.step(0.05);
        return h.event;
      };
      D.onEvent = (dx = 0, dy = 0) => { h.hero.x = h.event.x + dx; h.hero.y = h.event.y + dy; };
      D.xp = () => h.pickups.list.reduce((n, d) => n + (d.alive && d.kind === 'gem' ? d.v : 0), 0);
    });

    // ---- one a stage, dealt so that three stages hold all three; announced; over before the monarch
    const deal = await E(v, () => {
      const h = window.__remnant.horde, D = window.__ev, e = h.event, seen = [];
      // Two seeds by name: two dealt by dice are the same twelve stages once in 140 runs.
      e.seed = 'one';
      for (let n = 1; n <= 12; n++) { e.stage(n); seen.push([e.plan.id, e.plan.at]); }
      e.seed = 'another'; const other = []; for (let n = 1; n <= 12; n++) { e.stage(n); other.push(e.plan.id); }
      h.startStage(1); h.swarm.clear(); h.hp = h.maxHp = 1e9; const at = e.plan.at; let began = 0, from = 0, said = '', was = 'wait', monarch = 0;
      D.step(90, () => { if (e.state !== was) { if (e.state === 'on') { began++; from = h.stageT; said = h.ui.banner.text; } was = e.state; } if (h.boss) { monarch = h.stageT; return false; } });
      return { seen, other, at, began, from, said, live: e.live, monarch };
    });
    for (let b = 0; b < 12; b += 3) assert.equal(new Set(deal.seen.slice(b, b + 3).map((x) => x[0])).size, 3, `three stages hold all three (${deal.seen})`);
    assert.ok(deal.seen.every(([id, at], i) => id !== deal.seen[i - 1]?.[0] && at >= 12 && at <= 18), 'never the same twice running, and early in the stage');
    assert.notDeepEqual(deal.other, deal.seen.map((x) => x[0]), 'another run, another order');
    assert.ok(deal.began === 1 && Math.abs(deal.from - deal.at) < 0.1 && /altar|caravan|brazier/i.test(deal.said) && deal.monarch > 70 && !deal.live, `one event a stage, announced, over before the monarch (${JSON.stringify(deal)})`);

    // ---- its arrow: at the edge of the screen while it is out of view, gone when it is in view
    const arrow = await E(v, () => {
      const h = window.__remnant.horde, D = window.__ev, out = {};
      for (const id of ['shrine', 'caravan', 'brazier']) {
        // The bearing that is out of view this way up: to the side upright, above it sideways.
        const e = D.begin(id, 1, id === 'caravan' ? 0.51 : innerWidth < innerHeight ? 0.01 : 0.76); h.hero.x -= 260; h.hero.y += innerWidth < innerHeight ? 0 : 200; D.step(0.5); D.draw();
        const b = e.arrow.commandBuffer, away = b.length, k = h.ui.px, view = h.cameras.main.worldView;
        const sx = ((e.x - view.x) / view.width) * h.scale.width;
        out[id] = { away, off: sx > h.scale.width || e.y < view.y, line: h.ui.texts.event.text, box: h.ui.edge.r - h.ui.edge.l > 200 * k && h.ui.edge.b - h.ui.edge.t > 60 * k };
        D.onEvent(0, 40); D.step(0.2); out[id].near = e.arrow.commandBuffer.length;
      }
      return out;
    });
    // All the way round, it stands on the screen and off the buttons.
    const round = await E(v, () => {
      const h = window.__remnant.horde, D = window.__ev, e = D.begin('shrine', 1, 0.3), k = h.ui.px, bad = [], c = e.arrow.fillCircle.bind(e.arrow); let at = null, seen = 0;
      e.arrow.fillCircle = (x, y, r) => { at = [x / k, y / k, r / k]; return c(x, y, r); };
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2; h.swarm.clear(); h.hero.x = e.x - Math.cos(a) * 700; h.hero.y = e.y - Math.sin(a) * 700; at = null; D.step(0.3);
        if (!at) { bad.push([i, 'none']); continue; }
        seen++; const [x, y, r] = at;
        if (x - r < 0 || x + r > innerWidth || y - r < 84 || y + r > innerHeight || Object.values(h.ui.spots).some((s) => Math.hypot(s.x - x, s.y - y) < s.r + r)) bad.push([i, Math.round(x), Math.round(y)]);
      }
      delete e.arrow.fillCircle; return { seen, bad };
    });
    assert.deepEqual(round, { seen: 24, bad: [] }, `the arrow keeps on the screen and clear of the buttons, ${how} (${JSON.stringify(round.bad)})`);
    await E(v, () => { const h = window.__remnant.horde, D = window.__ev, side = innerWidth > innerHeight, e = D.begin('shrine', 1, side ? 0.24 : 0.01); if (side) h.hero.y -= 160; else h.hero.x -= 120; D.step(0.6); D.draw(); void e; });
    await v.screenshot({ path: `qa/horde-event-arrow-${how}.png` });
    for (const [id, a] of Object.entries(arrow)) assert.ok(a.off && a.away > 0 && a.near === 0 && a.line.length > 3 && a.box, `${id}: an arrow at the edge while it is out of view, none in view (${JSON.stringify(a)})`);

    // ---- the altar: held for eight seconds, a card for nothing; leaving drains it; left alone, it goes dark
    const altar = await E(v, () => {
      const h = window.__remnant.horde, D = window.__ev, out = {};
      let e = D.begin('shrine', 1, 0.3, false);
      D.step(3); out.untouched = e.fill;
      let came = 0; const enter = h.enter.bind(h); h.enter = (...a) => { came++; return enter(...a); };
      D.onEvent(6, 16); D.step(4); out.half = e.fill; out.came = came; D.draw();
      D.onEvent(140, 0); D.step(2); out.left = e.fill; D.step(3); out.drained = e.fill; delete h.enter;
      // Held from first to last with Elior's own blade at work: his Phantom chains bring him back to the ring.
      e = D.begin('shrine', 1, 0.3); const chains = h.arsenal.phantoms;
      D.onEvent(6, 16); const level = h.level, from = e.t;
      D.step(12, () => { h.xp = 0; return !h.overlay; }, true);
      out.sec = e.t - from; out.title = document.querySelector('[data-k=hz_level] h2')?.textContent; out.cards = document.querySelectorAll('.hz-card').length; out.levels = h.level - level; out.won = e.won.shrine; out.chains = h.arsenal.phantoms - chains;
      document.querySelector('.hz-card').click(); out.pending = h.pendingLevels;
      const n = D.begin('shrine', 1, 0.3, false); D.step(39); out.waits = n.state; D.step(1.5); out.dark = n.state; out.lostWon = n.won.shrine; out.gift = h.pendingLevels;
      return out;
    });
    assert.ok(altar.untouched === 0 && Math.abs(altar.half - 0.5) < 0.02 && altar.left < altar.half - 0.2 && altar.drained === 0, `holding the ring fills it and leaving drains it (${JSON.stringify(altar)})`);
    assert.ok(altar.came >= 4, `the horde presses in while it is held (${altar.came})`);
    assert.ok(Math.abs(altar.sec - 8) < 0.2 && altar.title === 'A Gift of the Altar' && altar.cards === 3 && altar.levels === 0 && altar.won === 1 && altar.pending === 0 && altar.chains > 0, `held for eight seconds it gives one card and no level (${JSON.stringify(altar)})`);
    assert.ok(altar.waits === 'on' && altar.dark === 'lost' && altar.lostWon === 0 && altar.gift === 0, `left alone it goes dark, and costs nothing (${JSON.stringify(altar)})`);

    // ---- the caravan: with no one near it falls; guarded, it crosses and leaves a chest of embers and gear
    const cart = await E(v, () => {
      const h = window.__remnant.horde, D = window.__ev, out = {};
      let e = D.begin('caravan', 2, 0.1, false); D.step(30, () => { h.hero.x = e.x; h.hero.y = e.y + 330; return e.live; });
      out.alone = [e.state, e.life, +e.t.toFixed(1)]; out.none = h.pickups.list.some((d) => d.alive && d.kind === 'cache'); out.aloneWon = e.won.caravan; out.prey = h.swarm.prey; D.draw();
      e = D.begin('caravan', 2, 0.1); h.arsenal.lv.set('blade', 4); const x0 = e.x;
      // Guarded: the hero keeps beside the cart, his blade doing the work.
      D.step(12, () => { h.hero.x = e.x; h.hero.y = e.y + 22; }); D.draw(); out.mid = [e.state, +e.life.toFixed(2)];
      return Object.assign(out, { x0 });
    });
    await v.screenshot({ path: `qa/horde-event-caravan-${how}.png` });
    Object.assign(cart, await E(v, (x0) => {
      const h = window.__remnant.horde, D = window.__ev, e = h.event, out = {};
      // His last steps are off to one side, so the chest is seen lying there before it is taken.
      D.step(20, () => { h.hero.x = e.x; h.hero.y = e.y + (e.t > 23.5 ? 60 : 22); return e.live; });
      out.guarded = [e.state, +e.life.toFixed(2)]; out.crossed = Math.abs(e.x - x0); out.won = e.won.caravan; out.sec = e.t;
      const c = h.pickups.list.find((d) => d.alive && d.kind === 'cache'); out.chest = !!c;
      h.hero.x = c.x; h.hero.y = c.y; const loot = h.loot.length; D.step(0.5);
      out.embers = h.eventEmbers; out.gear = h.loot.length - loot; out.item = h.loot.at(-1)?.item; out.toast = h.ui.toastText.text;
      return out;
    }, cart.x0));
    assert.ok(cart.alone[0] === 'lost' && cart.alone[1] === 0 && cart.alone[2] > 6 && !cart.none && cart.aloneWon === 0 && cart.prey === null, `with no one near, the caravan is scattered and leaves nothing (${JSON.stringify(cart)})`);
    assert.ok(cart.guarded[0] === 'won' && cart.guarded[1] > 0 && Math.abs(cart.crossed - 460) < 12 && Math.abs(cart.sec - 24) < 0.1 && cart.won === 1, `guarded, it crosses in 24 seconds (${JSON.stringify(cart)})`);
    assert.ok(cart.chest && cart.embers === 10 && cart.gear === 1 && cart.item && /10 embers/.test(cart.toast), `its chest holds embers and a piece of gear (${JSON.stringify(cart)})`);

    // With the field full of gems the chest is still left, and no gem's worth is lost to make room for it; and unopened
    // when the monarch falls, it flies home with the gems before the stage's card.
    const full = await E(v, () => {
      const h = window.__remnant.horde, D = window.__ev, out = {}, cache = () => h.pickups.list.find((d) => d.alive && d.kind === 'cache');
      const e = D.begin('caravan', 2, 0.1, false); h.pickups.clear();
      for (let i = 0; i < 400; i++) h.pickups.drop('gem', e.x + 700 + (i % 20) * 9, e.y + 700 + i, 2);
      e.t = 23.99; e.life = 1; h.hero.x = e.x - 700; h.hero.y = e.y; const worth = D.xp(); D.step(0.05);
      out.won = e.won.caravan; out.live = h.pickups.list.filter((d) => d.alive).length; out.worth = [worth, D.xp()]; const c = cache(); out.chest = !!c && Math.hypot(c.x - e.x, c.y - e.y) < 20;
      const loot = h.loot.length, n = h.pickups.live, card = h.openCleared; let shown = null; h.openCleared = () => { shown = h.loot.length - loot; };
      h.fastEntrance = true; h.stageT = 200; D.step(0.1); h.boss.hit(1e12); D.step(0.05); h.boss?.hit(1e12); D.step(0.05); h.boss?.hit(1e12); D.step(4, () => shown === null); h.openCleared = card;
      out.live2 = n; out.shown = shown; out.left = !!cache();
      return out;
    });
    assert.ok(full.won === 1 && full.chest && full.live === 320 && full.worth[0] === 800 && full.worth[1] === 800 && full.live2 === 320, `a full field still gets the caravan's chest (${JSON.stringify(full)})`);
    assert.ok(full.shown === 2 && !full.left, `unopened, it comes home before the stage's card, beside the monarch's spoil (${JSON.stringify(full)})`);

    // ---- the brazier: passed by, nothing; lit, double gems and three cursed elites until it burns out
    const fire = await E(v, () => {
      const h = window.__remnant.horde, D = window.__ev, out = {};
      // His blade rests: a Phantom chain could carry him back onto it.
      let e = D.begin('brazier', 1, 0.3, false); D.onEvent(4, 6); D.step(0.7); out.half = +e.fill.toFixed(2); D.onEvent(90, 0); D.step(1); out.back = [e.state, e.fill];
      D.step(30); out.passed = [e.state === 'lost' || e.state === 'done', e.won.brazier, h.swarm.list.some((f) => f.alive && f.cursed)];
      e = D.begin('brazier', 1, 0.3, false);
      const worth = () => { h.pickups.clear(); h.hero.x = e.x + 600; const f = h.spawnFoe(e.x, e.y, 'husk'); h.kill(f, true); const n = D.xp(); h.pickups.clear(); return n; };
      out.before = worth();
      D.onEvent(4, 6); D.step(1.25); out.lit = [e.state, h.ui.banner.text]; out.during = worth();
      const cursed = new Set(); let chest = false, elite = 0;
      D.onEvent(4, 6); D.step(6); D.draw();
      D.step(16, () => { for (const f of h.swarm.list) if (f.alive && f.cursed) { cursed.add(f); if (cursed.size === 3 && !elite) { h.pickups.clear(); elite = f.kind.xp; h.kill(f, true); out.elite = D.xp() / elite; chest = h.pickups.list.some((d) => d.alive && d.kind === 'chest'); } } });
      out.sent = e.sent; out.chest = chest; out.end = [e.state === 'won' || e.state === 'done', e.won.brazier]; out.after = worth();
      return out;
    });
    assert.ok(fire.half > 0.4 && fire.half < 0.7 && fire.back[0] === 'on' && fire.back[1] === 0 && fire.passed.join() === 'true,0,false', `a step across it lights nothing, and passed by it sinks away (${JSON.stringify(fire)})`);
    assert.deepEqual([fire.lit, fire.before, fire.during, fire.after], [['lit', 'The Brazier Burns'], 1, 2, 1], 'lit, every gem is worth double until it burns out');
    assert.ok(fire.sent === 3 && fire.elite === 40 && !fire.chest && fire.end.join() === 'true,1', `three cursed elites come, worth double in gems and no chest (${JSON.stringify(fire)})`);

    // ---- AUTO: to the altar while it is well, not while it is hurt; never at the brazier; a thumb on the stick may
    const auto = await E(v, () => {
      const h = window.__remnant.horde, D = window.__ev, out = {};
      let e = D.begin('shrine', 1, 0.3); h.auto = true; D.step(30, () => e.live); out.held = [e.state, +e.t.toFixed(1)];
      e = D.begin('shrine', 1, 0.3); h.auto = true; let near = 1e9; D.step(20, () => { h.hp = h.maxHp * 0.3; near = Math.min(near, Math.hypot(h.hero.x - e.x, h.hero.y - e.y)); return e.live; }); out.hurt = [e.state, e.fill, near > 60];
      // It guards a caravan through and opens the chest it leaves, gems lying all about, before the monarch comes
      // (usually within a second; a crowd in the way has kept it up to eight).
      // About one caravan in ten is lost with AUTO beside it (43 of 448, in three builds): sixteen each way up, counted
      // together below, so that three in four is a bar only a worse AUTO misses.
      out.chests = [0, 0];
      for (let i = 0; i < 16; i++) { const turn = (0.1 + i / 16) % 1;
        e = D.begin('caravan', 1, turn); h.maxHp = h.hp = 400; h.auto = true; const n = h.eventEmbers;
        D.step(90, () => { h.hp = Math.max(h.hp, h.maxHp * 0.75); return h.eventEmbers === n && !h.boss; });
        out.chests[0] += e.won.caravan; if (h.eventEmbers > n) out.chests[1]++;
      }
      h.maxHp = h.hp = 1e9;
      e = D.begin('brazier', 1, 0.3); D.onEvent(3, 3); h.auto = true; let fill = 0; D.step(29, () => { fill = Math.max(fill, e.fill); return e.live; }); out.brazier = [e.state, fill, Math.hypot(h.hero.x - e.x, h.hero.y - e.y) > 25];
      e = D.begin('brazier', 1, 0.3, false); h.auto = true; D.onEvent(3, 3); D.step(0.4); D.onEvent(3, 3); const steer = h.autoSteer; h.autoSteer = () => { h.autoMx = h.autoMy = 0; }; D.step(4); out.stood = [e.state, e.fill]; h.autoSteer = steer;
      return out;
    });
    assert.ok(auto.held[0] === 'won', `AUTO holds the altar (${JSON.stringify(auto)})`);
    caravans.push(auto.chests[0]);
    assert.ok(auto.chests[1] === auto.chests[0], `AUTO opens every chest a caravan leaves it (${JSON.stringify(auto)})`);
    assert.ok(auto.hurt[0] === 'on' && auto.hurt[1] === 0, `hurt, it stays away (${JSON.stringify(auto)})`);
    assert.ok(auto.brazier[0] !== 'lit' && auto.brazier[1] === 0 && auto.brazier[2] && auto.stood.join() === 'on,0', `AUTO never lights the brazier, even standing on it (${JSON.stringify(auto)})`);

    // ---- what they look like
    for (const [id, sec, dx, dy] of [['shrine', 5, 6, 18], ['brazier', 7, 26, 18]]) {
      await E(v, ([id, sec, dx, dy]) => { const D = window.__ev; D.begin(id, 3, 0.3); window.__remnant.horde.ui.bannerT = 0; D.onEvent(id === 'brazier' ? 4 : dx, id === 'brazier' ? 6 : dy); D.step(1.4); D.onEvent(dx, dy); D.step(sec - 1.4); D.draw(); }, [id, sec, dx, dy]);
      await v.screenshot({ path: `qa/horde-event-${id}-${how}.png` });
    }
    // ---- a fall in the middle of one ends it unwon
    const fall = await E(v, () => { const h = window.__remnant.horde, D = window.__ev, e = D.begin('caravan', 1, 0.1); D.step(3); h.invuln = 0; h.hurtHero(1e12); D.step(0.2); return [h.dead, e.live, e.won.caravan, h.swarm.prey]; });
    assert.deepEqual(fall, [true, false, 0, null], 'a fall ends the event, unwon');
    console.log(`Events, ${how}: ${deal.seen.slice(0, 6).map((x) => x[0]).join(' ')}; the altar held in ${altar.sec.toFixed(1)} s for a card; the caravan scattered alone in ${cart.alone[2]} s, guarded through at ${Math.round(cart.guarded[1] * 100)}% for ${cart.embers} embers and ${cart.item}; the brazier doubled gems for 20 s and sent ${fire.sent}; AUTO held the altar in ${auto.held[1]} s and lit nothing`);
    await v.close();
  }
  assert.ok(caravans.length === 2 && caravans[0] + caravans[1] >= 24, `AUTO brings three caravans in four home (${caravans} of 16 each)`);

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser horde: all checks passed');
} catch (e) {
  console.error(e);
  console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  await close();
}
