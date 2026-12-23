// The ultimates, sixteen of the heroes' own and eight of their forms' (POLISH_PLAN §23, §25, §26): the full gauge, the dash, one blow, the hero's film with the foe he struck drawn
// into it, then the damage. Every film file is whole, says its verse word for word and asks only for sounds the game has.
// The forms' own are played in third-forms.mjs. Each hero plays all four, by the way the stick is held, on real foes; a wall keeps the gauge; the film can be held away, shortened, stilled or turned off;
// the choice is kept in the save and the older supers still work from it. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { serve } from './serve.mjs';

// ---- the files
const VERSES = {
  sun: ['Joshua 10:13', 'And the sun stood still, and the moon stayed'], army: ['Ezekiel 37:10', 'and stood up upon their feet, an exceeding great army'],
  stars: ['Judges 5:20', 'the stars in their courses fought against Sisera'], arrow: ['2 Kings 13:17', 'The arrow of the LORD’s deliverance'],
  seven: ['Daniel 3:19', 'heat the furnace one seven times more than it was wont to be heated'], chariot: ['2 Kings 2:11', 'there appeared a chariot of fire, and horses of fire'],
  stone: ['Daniel 2:34', 'a stone was cut out without hands, which smote the image'], waters: ['Exodus 14:28', 'And the waters returned, and covered the chariots'],
  eagles: ['Isaiah 40:31', 'they shall mount up with wings as eagles'], moon: ['Song of Solomon 6:10', 'fair as the moon, clear as the sun, and terrible as an army with banners'],
  mountain: ['Deuteronomy 4:11', 'and the mountain burned with fire unto the midst of heaven'], coals: ['Job 41:21', 'His breath kindleth coals, and a flame goeth out of his mouth'],
  earth: ['Psalm 97:4', 'His lightnings enlightened the world: the earth saw, and trembled'], lion: ['Amos 3:8', 'The lion hath roared, who will not fear?'],
  valley: ['Psalm 23:4', 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me'], pillars: ['Judges 16:30', 'And he bowed himself with all his might'],
  feathers: ['Psalm 68:13', 'yet shall ye be as the wings of a dove covered with silver, and her feathers with yellow gold'], banners: ['Song of Solomon 6:10', 'clear as the sun, and terrible as an army with banners?'],
  pillar: ['Exodus 13:21', 'and by night in a pillar of fire, to give them light'], bones: ['Jeremiah 20:9', 'But his word was in mine heart as a burning fire shut up in my bones, and I was weary with forbearing, and I could not stay'],
  wolves: ['Genesis 49:27', 'Benjamin shall ravin as a wolf: in the morning he shall devour the prey'], arise: ['Judges 5:12', 'arise, Barak, and lead thy captivity captive, thou son of Abinoam'],
  lightnings: ['Nahum 2:4', 'they shall run like the lightnings'], thunder: ['Job 26:14', 'but the thunder of his power who can understand?'],
};
const files = readdirSync('dist/assets').filter((f) => f.endsWith('.ult')), heads = {};
const said = new Set([...readFileSync('../remnant/src/audio/audio.ts', 'utf8').split('export const SFX')[1].matchAll(/^ {2}(\w+)[(:]/gm)].map((m) => m[1]));
for (const f of files) {
  const b = readFileSync(`dist/assets/${f}`), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)); heads[d.id] = d;
  assert.equal(b.subarray(0, 4).toString(), 'ULT1'); assert.equal(d.ends.at(-1), b.length - 8 - n, `${d.id}: every picture is in the file`);
  assert.equal(d.map.length, d.length); assert.equal(d.foe.length, d.length); assert.equal(d.cam.length, d.length); assert.equal(d.wash.length, d.length);
  // Drawings on threes, as anime is made: one for every three and a half frames at the least, each of them shown, none held past a third of a second.
  assert.ok(d.ends.length >= 36 && d.ends.length * 3.5 >= d.length, `${d.id}: ${d.ends.length} drawings over ${d.length} frames`); assert.equal(new Set(d.map).size, d.ends.length);
  let held = 0; d.map.forEach((p, i) => { held = p === d.map[i - 1] ? held + 1 : 1; assert.ok(held <= 8, `${d.id}: a drawing held at frame ${i}`); });
  assert.ok(d.cam.every((c) => c.length === 7 && c[0] >= 1) && d.cam.filter((c) => c[6]).length >= 4, `${d.id}: a camera on every frame, and cuts`);
  assert.ok(b.length < 6e6, `${d.id}: ${(b.length / 1e6).toFixed(1)} MB`);
  for (const [at, name] of d.cues) { assert.ok(said.has(name), `${d.id}: the sound ${name}`); assert.ok(at < d.length); }
  assert.ok(d.foe.some(Boolean), `${d.id}: the foe has a place in it`);
}
assert.deepEqual(Object.keys(heads).sort(), Object.keys(VERSES).sort(), 'twenty-four films');
const plain = (s) => s.replace(/[’']/g, "'").replace(/[.,;:]$/, '');
for (const [id, [ref, verse]] of Object.entries(VERSES)) { assert.equal(heads[id].ref, ref); assert.ok(plain(verse).toLowerCase().includes(plain(heads[id].verse).toLowerCase()) || plain(heads[id].verse).toLowerCase().includes(plain(verse).toLowerCase()), `${id}: “${heads[id].verse}”`); }
const sw = readFileSync('dist/sw.js', 'utf8'), act = sw.slice(sw.indexOf("addEventListener('activate'"), sw.indexOf("addEventListener('message'"));
assert.ok(act.includes('clients.claim') && !act.includes('REEL') && !act.includes('trimFilms') && sw.includes('waitUntil(trimFilms()'), 'an update leaves the films of a page still open');
assert.ok(!/const CORE = [^\n]*\.ult/.test(sw) && files.every((f) => sw.includes(f)), 'the films are kept when first fetched, never with the app');
console.log(`Films: twenty-four whole files, ${(files.reduce((n, f) => n + readFileSync(`dist/assets/${f}`).length, 0) / 1e6).toFixed(1)} MB together, each with its verse and sounds the game has`);

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const open = async (o = {}) => {
  const page = await browser.newPage({ viewport: { width: 956, height: 440 }, ...o });
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.goto(base + '?debug&nostory&autostart&fresh'); await page.waitForFunction(() => window.__remnant?.world?.player, null, { timeout: 60000 });
  return page;
};
const state = (page) => page.evaluate(() => { const w = window.__remnant.world, u = w.player.powers.ult; return { phase: u.phase, done: u.done, dealt: u.dealt, rally: w.save.rally, hero: w.player.state, film: { ...u.film }, near: window.near?.map((f) => f.maxHp - f.hp), seen: window.seen, at: [w.player.x, w.player.feet], named: window.named, cut: window.__remnant.G.inCutscene }; });
/** On open ground with a foe a dash away and another beside it. */
const stage = async (page, hero, supers) => {
  await page.evaluate(([hero, supers]) => {
    const w = window.__remnant.world; w.loadRoom('ashen_road', 'left'); w.save.flags.relic_taken = true; w.save.flags.hero_tirzah = true; w.save.level = 30; w.refreshStats();
    w.player.powers.ult.done = 0;
    const from = w.classic.ents.find((e) => e.kind === 'husk'), x = from.x - 210, y = from.y;
    for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
    if (w.player.hero !== hero) { w.player.switchCd = 0; w.player.switchHero(hero); }
    window.near = [0, 40].map((d) => { const f = w.classic.spawnEnemy('husk', x + d, y); f.hp = f.maxHp = 1e7; f.think = function () { this.body.vx = 0; }; f.executable = () => false; return f; });
    w.player.placeAt(x - 110, y, 1); w.player.grantInvuln(90); w.save.rally = 100; if (supers) w.save.supers = supers; else delete w.save.supers;
    window.seen = []; window.named = ''; clearInterval(window.watching);
    window.watching = setInterval(() => { const p = w.player.powers.ult.phase, n = document.querySelector('.ult-film.named .ult-name b'); if (p && window.seen.at(-1) !== p) window.seen.push(p); if (n) window.named = n.getAttribute('aria-label'); }, 8);
  }, [hero, supers]);
  await page.waitForFunction((hero) => { const p = window.__remnant.world.player; return p.hero === hero && p.state === 'free' && p.onGround; }, hero, { timeout: 20000 });
};
const over = (page) => page.waitForFunction(() => { const w = window.__remnant.world; return w.player.powers.ult.done > 0 && w.player.state === 'free'; }, null, { timeout: 45000 });

try {
  const page = await open();
  // ---- every hero, all four: Super alone, and with Down, Up or Forward held
  const HELD = [[null, 'Super'], ['KeyS', 'Down and Super'], ['KeyW', 'Up and Super'], ['KeyD', 'Forward and Super']], ONE = ['sun', 'arrow', 'seven', 'lightnings'], NEAR = ['waters', 'moon', 'coals', 'lion'];
  for (const [hero, ids] of Object.entries({ elior: ['sun', 'army', 'stone', 'waters'], tirzah: ['stars', 'arrow', 'eagles', 'moon'], uri: ['seven', 'chariot', 'mountain', 'coals'], barak: ['lightnings', 'thunder', 'earth', 'lion'] })) for (const [way, id] of ids.entries()) {
    const [key, said] = HELD[way];
    await stage(page, hero);
    if (key) await page.keyboard.down(key);
    // The stick is held until he has gone in: down and up again inside one slow frame, it was never seen held.
    await page.keyboard.press('KeyT'); await page.waitForFunction(() => window.__remnant.world.player.powers.ult.phase, null, { timeout: 20000 }); if (key) await page.keyboard.up(key);
    await page.waitForFunction(() => window.__remnant.world.player.powers.ult.film.playing, null, { timeout: 20000 });
    const mid = await state(page);
    assert.equal(mid.film.playing, id, `${hero}: ${said} plays ${id}`); assert.equal(mid.rally, 0, 'the gauge is spent');
    if (process.env.SHOTS) { await page.waitForFunction((f) => window.__remnant.world.player.powers.ult.film.frame >= f, heads[id].title[0] + 6, { timeout: 30000 }); await page.screenshot({ path: `${process.env.SHOTS}/end-${id}.png` }); }
    await over(page);
    const s = await state(page), d = heads[id];
    assert.deepEqual(s.seen.filter((x) => x !== 'dash' && x !== 'gather'), ['strike', 'film', 'after'], `${id}: the blow, the film, the weight of it (${s.seen})`);
    assert.equal(s.named, d.name, `${id}: its name stands at the end`); assert.equal(s.film.missed, 0, `${id}: no picture lost`);
    assert.ok(s.film.shown > d.length * 0.3 && s.film.foe > 5, `${id}: ${s.film.shown} of ${d.length} frames drawn, the foe in ${s.film.foe}`);
    assert.ok(s.near[0] > 0 && s.near[1] > 0, `${id}: both foes struck (${s.near})`);
    if (ONE.includes(id)) assert.ok(s.near[0] > s.near[1] * 1.8, `${id}: most of it on the one (${s.near})`);
    else if (NEAR.includes(id)) assert.ok(s.near[0] > s.near[1] * 1.3, `${id}: heavy on the one, and felt beside it (${s.near})`); else assert.ok(s.near[0] < s.near[1] * 1.6, `${id}: on the crowd alike (${s.near})`);
    assert.equal(s.cut, false); console.log(`${hero}, ${d.name}: ${s.film.shown} of ${d.length} frames, the foe in ${s.film.foe} of them, ${Math.round(s.near[0])} and ${Math.round(s.near[1])} damage`);
  }

  // ---- held away: Jump kept down ends it, and the blow still lands
  await stage(page, 'elior'); await page.keyboard.press('KeyT'); await page.waitForFunction(() => window.__remnant.world.player.powers.ult.film.frame > 4 && window.__remnant.world.player.powers.ult.film.playing, null, { timeout: 20000 });
  await page.keyboard.down('Space'); await page.waitForFunction(() => window.__remnant.world.player.powers.ult.film.skipped === 1, null, { timeout: 8000 }); await page.keyboard.up('Space'); await over(page);
  let s = await state(page); assert.ok(s.film.frame < heads.sun.length * 0.6 && s.near[0] > 0, `skipped at frame ${s.film.frame}, ${s.near[0]} damage all the same`);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.ult-film, .ult-hold').length), 0, 'nothing of it is left on the page');

  // ---- nobody in sight: the gauge is kept
  await stage(page, 'elior'); await page.evaluate(() => { for (const f of window.near) f.remove = true; }); await page.waitForTimeout(200); await page.keyboard.press('KeyT'); await page.waitForTimeout(400);
  s = await state(page); assert.equal(s.rally, 100); assert.equal(s.phase, ''); assert.equal(s.hero, 'free');

  // ---- an older super on the button: the same standing or running, and on Up when there is nobody to go in on
  const HEAL = { elior: 'renewal' }, healed = () => page.waitForFunction(() => { const p = window.__remnant.world.player; return p.powers.superId === 'renewal' && p.powers.superT > 0; }, null, { timeout: 8000 });
  for (const [key, foes] of [['KeyA', true], ['KeyW', false]]) {
    await stage(page, 'elior', HEAL); if (!foes) { await page.evaluate(() => { for (const f of window.near) f.remove = true; }); await page.waitForTimeout(200); }
    await page.evaluate(() => { window.__remnant.world.player.powers.superId = 'rally'; });
    await page.keyboard.down(key); await page.keyboard.press('KeyT'); await healed(); await page.keyboard.up(key);
    s = await state(page); assert.ok(s.rally === 0 && s.phase === '', `${key}: the older super, not an ultimate`);
    await page.waitForFunction(() => window.__remnant.world.player.state === 'free' && !window.__remnant.G.inCutscene, null, { timeout: 15000 });
  }
  // ---- AUTO on: a press by hand still goes by the stick
  await stage(page, 'elior'); await page.evaluate(() => { const a = window.__remnant.world.auto; window.wasOn = Object.getOwnPropertyDescriptor(a, 'on'); Object.defineProperty(a, 'on', { value: true, configurable: true, writable: true });
    // It stands down outside the arena: here it is let stay, and presses nothing itself.
    const w = window.__remnant.world; Object.defineProperty(w, 'autoAllowed', { get: () => true, configurable: true }); a.think = () => {}; });
  await page.keyboard.down('KeyS'); await page.keyboard.press('KeyT'); await page.waitForFunction(() => window.__remnant.world.player.powers.ult.phase, null, { timeout: 8000 }); await page.keyboard.up('KeyS');
  assert.equal(await page.evaluate(() => { const w = window.__remnant.world, a = w.auto, on = a.on; delete a.on; delete a.think; delete w.autoAllowed; if (window.wasOn) Object.defineProperty(a, 'on', window.wasOn); return [on, w.player.powers.ult.id].join(); }), 'true,army', 'Down and Super by hand, with AUTO on'); await over(page);
  console.log('Buttons: an older super standing, running and with nobody in sight; a press by hand with AUTO on');

  // ---- a montage: where the foe is cut from place to place he is never carried across the page
  await stage(page, 'elior'); await page.evaluate(() => { const l = window.__remnant.world.player.powers.ult.film, go = () => { if (l.playing && l.foe) (window.path ??= []).push([l.frame, l.x]); if (!window.stopPath) requestAnimationFrame(go); }; go(); });
  await page.keyboard.press('KeyT'); await over(page); const path = await page.evaluate(() => { window.stopPath = true; return window.path; }), leaps = heads.sun.foe.filter((a, i, all) => a && all[i + 1] && Math.hypot(all[i + 1][0] - a[0], all[i + 1][1] - a[1]) > 160).length;
  for (const [f, x] of path) { const a = heads.sun.foe[f]; if (a) assert.ok(Math.abs(x - a[0]) <= 160, `frame ${f}: the foe at ${Math.round(x)}, between two places`); }
  assert.ok(path.length > 30 && leaps >= 6, `${leaps} cuts in ${path.length} looks`); console.log(`Montage: ${leaps} cuts of place, and the foe never between two of them`);

  // ---- short, and off
  await page.evaluate(() => { window.__remnant.settings.films = 'short'; }); await stage(page, 'elior'); await page.keyboard.press('KeyT'); await page.waitForFunction(() => window.__remnant.world.player.powers.ult.film.shown > 0 && window.__remnant.world.player.powers.ult.film.playing, null, { timeout: 20000 });
  assert.ok((await state(page)).film.frame >= heads.sun.short, 'the short film begins near its end'); await over(page);
  await page.evaluate(() => { window.__remnant.settings.films = 'off'; }); await stage(page, 'elior'); await page.keyboard.press('KeyT'); await over(page);
  s = await state(page); assert.ok(!s.seen.includes('film') && s.near[0] > 0, `without films the blow lands by itself (${s.seen})`);
  await page.evaluate(() => { window.__remnant.settings.films = 'full'; });
  console.log('Films: held away, kept without a foe, short and off');

  // ---- on a boss: the room's own (a target of the Phaser build) and one of the original's, each drawn in as it stands
  for (const [room, own] of [['hunt_throne', true], ['princes_tents', false]]) {
    await page.evaluate((r) => window.__remnant.warp(r, 'left'), room); await page.waitForFunction((r) => window.__remnant.world.room.id === r && !window.__remnant.world.transitioning, room, { timeout: 30000 });
    await page.evaluate(() => { const w = window.__remnant.world, t = w.triggers.find((t) => t.id.endsWith('_start')); w.player.placeAt(t.r.centerX, t.r.bottom, 1); w.player.grantInvuln(300); });
    await page.waitForFunction((own) => { const w = window.__remnant.world, b = own ? w.boss : w.cboss; w.player.hp = w.player.maxHp; return b && ['idle', 'attack'].includes(b.state) && w.player.state === 'free'; }, own, { timeout: 60000 });
    const hp = await page.evaluate((own) => { const w = window.__remnant.world, b = own ? w.boss : w.cboss; w.player.powers.ult.done = 0; w.player.placeAt(b.x - 130, own ? b.floorY : b.y, 1); w.player.hp = w.player.maxHp; w.player.grantInvuln(300); delete w.save.supers; w.save.rally = 100; return b.hp; }, own);
    await page.waitForTimeout(150); await page.keyboard.press('KeyT'); await over(page);
    s = await state(page); const left = await page.evaluate((own) => { const w = window.__remnant.world; return (own ? w.boss : w.cboss).hp; }, own);
    assert.ok(s.film.foe > 20 && left < hp, `${room}: the boss is in the film (${s.film.foe} frames) and feels it (${hp} to ${left})`); console.log(`${room}: in ${s.film.foe} frames, ${Math.round(hp - left)} damage`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/boss-${own ? 'own' : 'old'}.png` });
  }
  await page.evaluate(() => { const w = window.__remnant.world; w.loadRoom('ashen_road', 'left'); }); await page.waitForTimeout(300);

  // ---- the choice, made on the Abilities page and kept
  await page.evaluate(() => { const w = window.__remnant.world; delete w.save.supers; window.__remnant.G.ui.openMenu('abilities'); });
  await page.click('[data-k=ls_super]'); const rows = await page.evaluate(() => [...document.querySelectorAll('[data-k^=super_]')].map((e) => e.dataset.k)); assert.deepEqual(rows.slice(0, 8), ['super_sun', 'super_army', 'super_stone', 'super_waters', 'super_rally', 'super_tempest', 'super_dawnfall', 'super_renewal']);
  await page.click('[data-k=super_army]'); await page.click('[data-k=super_put]');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/abilities.png` });
  const kept = await page.evaluate(() => ({ now: window.__remnant.world.save.supers, disk: JSON.parse(localStorage.getItem('remnant-phaser.save.v2')).supers })); assert.deepEqual(kept, { now: { elior: 'army' }, disk: { elior: 'army' } });
  await page.keyboard.press('Escape'); await page.close();
  console.log('Choice: four ultimates and the four older supers on the page; the choice is on disk');

  // ---- reduced motion: one picture, its name, and on
  const calm = await open({ reducedMotion: 'reduce' }); await calm.evaluate(() => { window.__remnant.settings.reduceFlashes = true; });
  await stage(calm, 'elior'); await calm.evaluate(() => { const l = window.__remnant.world.player.powers.ult.film; window.zooms = new Set(); window.eye = setInterval(() => { if (l.playing && l.frame >= 0) window.zooms.add(l.zoom); }, 8); });
  await calm.keyboard.press('KeyT'); await over(calm); s = await state(calm); assert.equal(await calm.evaluate(() => window.zooms.size), 1, 'and the camera stands');
  assert.ok(s.named === heads.sun.name && s.film.foe === 0 && s.near[0] > 0, 'one still picture with its name'); await calm.close();

  // ---- a phone held upright: the page covers its width and the skip is a finger's
  const phone = await open({ viewport: { width: 440, height: 956 }, isMobile: true, hasTouch: true }); await stage(phone, 'barak'); await phone.keyboard.press('KeyT');
  await phone.waitForFunction((f) => window.__remnant.world.player.powers.ult.film.frame >= f, heads.lightnings.title[0] + 6, { timeout: 40000 });
  const box = await phone.evaluate(() => { const c = document.querySelector('.ult-page').getBoundingClientRect(), n = document.querySelector('.ult-name').getBoundingClientRect(); return { w: c.width, h: c.height, left: n.left, right: n.right, bottom: n.bottom }; });
  if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/phone.png` });
  assert.ok(box.w >= 440 && box.left >= 0 && box.right <= 440 && box.bottom <= 956, JSON.stringify(box)); await over(phone); await phone.close();
  console.log('Reduced motion: one still picture; upright: the page fills the width and the name fits');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser ultimates: all checks passed');
} finally {
  await browser.close(); close();
}
