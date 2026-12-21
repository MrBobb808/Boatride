// The Horde (POLISH_PLAN §13): held upright, the stick walks the hero, the buttons dash, cast, transform and switch
// (Elior, Tirzah, then Uri with his orc shaman);
// the weapons strike on their own; a level-up offers three cards, and can be rerolled or a card banished; a switch
// after a big move is a tag combo, three full gauges the Trinity, and a chest evolves a maxed weapon (§13d); the
// monarch arrives, falls, and the stage is cleared; each monarch's own fight, upright and sideways (every move marked
// before it strikes and walked clear of at the plain walk, a varied order, three phases, an opening after each move);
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
  await page.screenshot({ path: 'qa/horde-landscape.png' });
  console.log('Sideways: the buttons reflow inside the screen');

  // ---- a fall banks the run: silver, XP, gear and the record go into the save
  const saved = await H(page, (h) => ({ silver: h.save.silver, inv: h.save.inventory.length, level: h.save.level, xp: h.save.xp, run: h.silver, uri: { ...(h.save.kits?.uri ?? { level: 1, xp: 0 }) } }));
  for (let i = 0; i < 10 && await E(page, () => document.querySelectorAll('.hz-card').length); i++) { await page.locator('.hz-card').first().click(); await page.waitForTimeout(250); }
  await H(page, (h) => { delete h.hurtHero; h.invuln = 0; h.hurtHero(1e9); });
  await until(page, () => document.querySelector('[data-k=hz_return]'));
  // The run's silver as banked (coins still flying in after the snapshot above count too).
  const banked = await H(page, (h) => ({ silver: h.save.silver, inv: h.save.inventory.length, level: h.save.level, xp: h.save.xp, rec: h.save.horde, uri: h.save.kits?.uri, run: h.silver }));
  assert.equal(banked.silver, saved.silver + banked.run, 'the run\'s silver is banked');
  assert.equal(banked.inv, saved.inv + 1, 'the monarch\'s gear is in the pack');
  assert.ok(banked.level > saved.level || banked.xp > saved.xp, 'the journey earns XP');
  assert.equal(banked.rec.best, 2, 'the deepest stage is recorded');
  assert.ok(banked.uri.level > saved.uri.level || banked.uri.xp > saved.uri.xp, 'Uri earns XP of his own');
  await page.screenshot({ path: 'qa/horde-end.png' });
  await page.locator('[data-k=hz_return]').click();
  await until(page, () => window.__remnant?.world?.player);
  assert.equal(await E(page, () => window.__remnant.world.save.horde.best), 2, 'the journey loads with the record');
  console.log(`Fall: ${banked.run} silver, the gear and the XP banked (Uri level ${banked.uri.level}); best stage 2 recorded; back on the journey`);

  // ---- the ways in: the pause menu's Game modes and the title
  await E(page, () => window.__remnant.world.enterHorde());
  await until(page, () => window.__remnant?.horde?.hero?.sprite && window.__remnant.game.scene.isActive('horde'));
  const t2 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t2.on('pageerror', (e) => errors.push(e.message));
  await t2.goto(base + '?debug');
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
        h.hero.x = h.hero.y = 0; h.hero.vx = h.hero.vy = 0; h.invuln = 0; h.dead = false; h.hp = h.maxHp; h.auto = false; h.autoMx = h.autoMy = 0; h.raiseBoss();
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
        b.hp = b.maxHp; b.hit(b.maxHp * 0.7); out.floor2 = b.hp / b.maxHp; D.step(); out.phase2 = [b.phase, b.state];
        D.step(60); b.hit(b.maxHp * 0.9); out.floor3 = b.hp / b.maxHp; D.step(); out.phase3 = b.phase;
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
      const [last, said] = [['chase', 'THE LAST CHASE'], ['crown', 'THE CROWN OF EMBERS'], ['marsh', 'THE CLOSING MARSH']][k];
      assert.ok(o.floor2 === 0.5 && o.phase2[0] === 2 && o.phase2[1] === 'roar' && o.floor3 === 0.2 && o.phase3 === 3, `no blow skips a phase; each turn is marked with a roar (${JSON.stringify(o)})`);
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
