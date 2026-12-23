// The third forms and what a form brings (POLISH_PLAN §26). Tirzah's, Uri's and Barak's third awakens the first time their
// second runs out with a foe still standing, from the hero's own level 40, and not before; afterwards Transform again in
// the second form, or twice from a full gauge, takes it up. In either form the three ability buttons are the form's own,
// and Super alone plays the form's own film; the ways the stick is held keep the hero's. Elior has the same of the Mantle
// and the Unshorn. The Moves pages list it all. Run after `npm run build`; `node scripts/third-forms.mjs uri` for one hero.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const HEROES = {
  elior: { flag: 'unshorn', second: 'mantle', third: 'unshorn', supers: ['valley', 'pillars'], down: 'army', page: 'moves', name: 'The Unshorn' },
  tirzah: { flag: 'third_tirzah', second: 'wings', third: 'sun', supers: ['feathers', 'banners'], down: 'arrow', page: 'tz_moves', low: 'KeyE', name: 'Clear as the Sun', verse: '…clear as the sun, and terrible as an army with banners?' },
  uri: { flag: 'third_uri', second: 'fusion', third: 'flame', supers: ['pillar', 'bones'], down: 'chariot', page: 'ur_moves', low: 'KeyR', name: 'The Flaming Fire', verse: 'Who maketh his angels spirits; his ministers a flaming fire:' },
  barak: { flag: 'third_barak', second: 'beast', third: 'risen', supers: ['wolves', 'arise'], down: 'thunder', page: 'bk_moves', low: 'KeyR', name: 'The Risen Storm', verse: 'arise, Barak, and lead thy captivity captive, thou son of Abinoam.' },
};
const TITLES = { valley: 'The Valley of the Shadow', pillars: 'With All His Might', feathers: 'Feathers of Yellow Gold', banners: 'An Army With Banners', pillar: 'A Pillar of Fire', bones: 'Fire Shut Up in My Bones', wolves: 'Ravin as a Wolf', arise: 'Arise, Barak' };
const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 40000) => page.waitForFunction(fn, arg, { timeout }).catch((e) => { throw Error(e.message + '\n' + errors.join('\n')); });

/** On open ground with one foe a step away (none when `foe` is false), at this level, back in his own shape. */
const stage = async (page, hero, level = 60, foe = true) => {
  await E(page, ([hero, level, foe]) => {
    const w = window.__remnant.world, s = w.save;
    w.loadRoom('ashen_road', 'left'); s.flags.relic_taken = s.flags.hero_tirzah = true; s.level = level; s.playerHealth = undefined;
    const from = w.classic.ents.find((e) => e.kind === 'husk'), x = from.x - 210, y = from.y;
    for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
    const p = w.player; p.mantleT = p.formT = 0; for (const k of Object.keys(p.cds)) p.cds[k] = 0;
    if (p.hero !== hero) { p.switchCd = 0; p.switchHero(hero); }
    if (s.archer) s.archer.level = level; for (const k of ['uri', 'barak']) if (s.kits?.[k]) s.kits[k].level = level;
    w.refreshStats(); p.hp = p.maxHp; s.mantle = 0; s.rally = 0; s.ce = 200;
    window.foe = null;
    if (foe) { const f = w.classic.spawnEnemy('husk', x, y); f.hp = f.maxHp = 1e8; f.think = function () { this.body.vx = 0; }; f.executable = () => false; window.foe = f; }
    p.placeAt(x - 80, y, 1); p.grantInvuln(300); window.toasts = [];
    if (!w.heard) { w.heard = true; const t = w.toast.bind(w); w.toast = (m, ...a) => { window.toasts.push(m); return t(m, ...a); }; }
    window.read = []; window.odd ??= []; window.blows ??= 0;
    if (!p.heard) {
      // (A room makes a new player.) Each cast is one blow to a boss that reads habits, what no button called is none; and a blow Shatters if it cracks stone.
      p.heard = true; const note = p.noteStyle; p.noteStyle = function (m, air, pressed = true) { window.read.push([m, pressed]); return note.call(this, m, air, pressed); };
      const arts = p.arts, hit = arts.hit; arts.hit = function (f, mult, dir, o = {}) {
        let info = null; const own = Object.hasOwn(f, 'hit'), fh = f.hit, wh = w.heroHit;
        f.hit = function (...a) { info = a[4]; return fh.apply(this, a); };
        w.heroHit = (g, d, heavy, crit, rally = true, note) => { if (rally) { window.blows++; if (!!(info.guardBreak || info.cracks) !== !!(note?.breaks ?? heavy)) window.odd.push([Object.keys(arts.tally).at(-1), mult, info.cracks, note?.breaks ?? heavy]); } return wh.call(w, g, d, heavy, crit, rally, note); };
        try { return hit.call(this, f, mult, dir, o); } finally { if (own) f.hit = fh; else delete f.hit; w.heroHit = wh; }
      }; }
  }, [hero, level, foe]);
  await until(page, (h) => { const p = window.__remnant.world.player; return p.hero === h && p.state === 'free' && p.onGround; }, hero);
};
const free = (page) => until(page, () => window.__remnant.world.player.state === 'free' && !window.__remnant.G.inCutscene);
const look = (page) => E(page, () => { const w = window.__remnant.world, p = w.player; return { key: p.formKey, second: p.mantleT, third: p.formT, waking: w.classic.hero.waking, flags: { ...w.save.flags }, sheet: p.sprite.texture.key, cut: !!window.__remnant.G.inCutscene }; });

/** The three of the form he is in: each costs its energy, waits its time, and does what it is for. */
const abilities = async (page, hero, tier) => {
  const ids = [];
  for (const [i, key] of ['KeyQ', 'KeyE', 'KeyR'].entries()) {
    const was = await E(page, () => { const w = window.__remnant.world, p = w.player; w.save.ce = 200; p.mantleT &&= 40; p.formT &&= 40; const f = window.foe; f.body.vx = 0; p.placeAt(f.x - 60, f.y, 1); p.face = 1; for (const k of Object.keys(p.cds)) p.cds[k] = 0; window.hp0 = f.hp; window.read.length = 0; return { ...p.arts.tally }; });
    await until(page, () => window.__remnant.world.player.state === 'free' && window.__remnant.world.player.onGround);
    await page.keyboard.press(key);
    await until(page, (was) => Object.entries(window.__remnant.world.player.arts.tally).some(([k, n]) => k.startsWith('form_') && n > (was[k] ?? 0)), was, 8000);
    const id = await E(page, (was) => Object.entries(window.__remnant.world.player.arts.tally).find(([k, n]) => k.startsWith('form_') && n > (was[k] ?? 0))[0], was);
    if (process.env.SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: `${process.env.SHOTS}/${hero}-${tier}-${i}.png` }); }
    await until(page, () => window.foe.hp < window.hp0, null, 8000);
    const s = await E(page, (id) => ({ ce: window.__remnant.world.save.ce, cd: window.__remnant.world.player.cds[id] }), id);
    assert.ok(s.ce < 200 && s.cd > 2, `${hero}, ${id}: energy spent and a wait begun (${JSON.stringify(s)})`);
    // It runs its whole course: one press, one blow, and no tick of it Shatters what it cannot crack.
    await until(page, () => { const a = window.__remnant.world.player.arts; return !a.due.length && a.wingsT <= 0 && a.furnace.t <= 0 && a.cage.t <= 0 && a.darts.every((d) => d.life <= 0); });
    const read = await E(page, (id) => ({ all: window.read.filter((r) => r[0] === id).length, pressed: window.read.filter((r) => r[0] === id && r[1]).length, odd: window.odd, blows: window.blows }), id);
    assert.ok(read.pressed === 1 && read.blows > 0 && !read.odd.length, `${hero}, ${id}: one press is one blow, and what cracks stone is what Shatters (${JSON.stringify(read)})`);
    ids.push(id);
  }
  assert.equal(new Set(ids).size, 3, `${hero}: three abilities on three buttons (${ids})`);
  return ids;
};
/** Super with the gauge full plays this film, and it lands. */
const superPlays = async (page, hero, id, films, held) => {
  await free(page);
  await E(page, (films) => { const w = window.__remnant.world, p = w.player, f = window.foe; window.__remnant.settings.films = films; w.save.rally = 100; p.mantleT &&= 60; p.formT &&= 60; f.body.vx = 0; p.placeAt(f.x - 90, f.y, 1); p.powers.ult.done = 0; window.hp0 = f.hp; }, films);
  await until(page, () => window.__remnant.world.player.onGround);
  if (held) await page.keyboard.down(held);
  // The stick is held until he has gone in: down and up again inside one slow frame, it was never seen held.
  await page.keyboard.press('KeyT'); await until(page, () => window.__remnant.world.player.powers.ult.phase, null, 20000); if (held) await page.keyboard.up(held);
  await until(page, () => window.__remnant.world.player.powers.ult.film.playing, null, 20000);
  assert.equal(await E(page, () => window.__remnant.world.player.powers.ult.film.playing), id, `${hero}: ${held ? 'Down and Super' : 'Super'} plays ${id}`);
  await until(page, () => window.__remnant.world.player.powers.ult.done > 0 && window.__remnant.world.player.state === 'free', null, 45000);
  const s = await E(page, () => ({ dealt: window.hp0 - window.foe.hp, missed: window.__remnant.world.player.powers.ult.film.missed, rally: window.__remnant.world.save.rally, key: window.__remnant.world.player.formKey }));
  assert.ok(s.dealt > 0 && s.missed === 0 && s.key, `${id}: it lands, no picture lost, and the form goes on (${JSON.stringify(s)})`);
  return Math.round(s.dealt);
};

try {
  const only = process.argv[2];
  const one = async (hero, H) => {
    const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
    await page.goto(base + '?debug&nostory&autostart&fresh'); await until(page, () => window.__remnant?.world?.player, null, 60000);

    if (H.verse) {
      // ---- not before level 40, and not with nobody left to fight
      for (const [level, foe, why] of [[39, true, 'level 39'], [60, false, 'no foe']]) {
        await stage(page, hero, level, foe);
        await E(page, () => { window.__remnant.world.player.mantleT = 0.1; });
        await until(page, () => window.__remnant.world.player.mantleT === 0); await page.waitForTimeout(150);
        const s = await look(page); assert.ok(!s.waking && !s.third && !s.flags[H.flag], `${hero}, ${why}: the second form only fades`);
      }
      // ---- asked for too soon, he is told how it comes
      await stage(page, hero); await E(page, () => { window.__remnant.world.player.mantleT = 20; }); await page.keyboard.press('KeyG'); await page.waitForTimeout(200);
      let s = await look(page); assert.ok(s.second > 0 && !s.third, `${hero}: it stays the second form`);
      assert.ok(await E(page, () => window.toasts.some((t) => /third form waits/i.test(t))), `${hero}: and says what to do`);
      // ---- the awakening
      await E(page, () => { window.__remnant.world.player.mantleT = 0.1; });
      await until(page, () => window.__remnant.world.classic.hero.waking);
      assert.ok((await E(page, () => document.body.innerText)).includes(H.verse), `${hero}: the verse is on the page, word for word`);
      await until(page, () => window.__remnant.world.player.formT > 0); await free(page);
      s = await look(page);
      assert.ok(s.key === H.third && s.third > 15 && s.flags[H.flag] && !s.cut && !s.waking, `${hero}: ${H.name}, and he has control again (${JSON.stringify({ ...s, flags: 0 })})`);
      assert.match(s.sheet, /action-risen/, `${hero}: in his own third body`);
      await page.waitForTimeout(500); await page.screenshot({ path: `qa/third-${hero}.png` });
      console.log(`${hero}: ${H.name} awakens as the second form runs out, for ${Math.round(s.third)} s`);
    } else await E(page, (f) => { window.__remnant.world.save.flags[f] = true; }, H.flag);

    // ---- ever after: again in the second form, or twice from a full gauge
    await stage(page, hero); await E(page, () => { window.__remnant.world.player.mantleT = 20; }); await page.keyboard.press('KeyG');
    await until(page, (k) => window.__remnant.world.player.formKey === k && window.__remnant.world.player.formT > 0, H.third);
    // He is still rising: every picture on the screen is there (the buttons change with the form).
    assert.deepEqual(await E(page, () => { const out = [], look = (o) => { if (o.visible === false) return; if (o.texture?.key === '__MISSING') out.push(o.name || o.type); (o.list ?? []).forEach(look); }; for (const s of window.__remnant.world.scene.manager.getScenes(true)) s.children.list.forEach(look); return [window.__remnant.world.player.state, ...out]; }), ['transform'], `${hero}: no picture is missing as he rises`);
    await free(page); await stage(page, hero); await E(page, () => { window.__remnant.world.save.mantle = 100; });
    await page.keyboard.press('KeyG'); await until(page, () => window.__remnant.world.player.state === 'transform'); await page.waitForTimeout(80); await page.keyboard.press('KeyG');
    await until(page, () => window.__remnant.world.player.formT > 0); await free(page);
    assert.ok((await look(page)).second === 0, `${hero}: twice from a full gauge goes straight to the third`);
    if (hero !== 'elior') {
      // ---- all the second does: the thrown weapon, or her free Phantom Step (she has no energy to pay with)
      await stage(page, hero); await E(page, () => { const w = window.__remnant.world, p = w.player; p.formT = 40; w.save.flags.phantom = true; w.save.level = 60; w.save.ce = 0; });
      if (hero === 'tirzah') { await page.keyboard.press('KeyL'); await until(page, () => window.__remnant.world.player.state === 'phantom', null, 6000);  }
      else { await E(page, () => { window.hp0 = window.foe.hp; }); await page.keyboard.press('KeyU'); await until(page, () => window.foe.hp < window.hp0, null, 6000); }
      await free(page);
      // ---- what leaves with a shot by itself is no press of its own: her darts of sunlight, his other fireballs (the Dawn Jab a crit of hers may bring waits)
      if (hero !== 'barak') {
        await stage(page, hero); await E(page, () => { const w = window.__remnant.world; w.player.formT = 40; w.player.dawn.autoCd = 99; window.read.length = 0; });
        await page.keyboard.press('KeyJ'); await until(page, (n) => window.read.length >= n, hero === 'uri' ? 3 : 2, 8000); await page.waitForTimeout(300);
        const read = await E(page, () => window.read), own = read.filter((r) => r[1]);
        assert.ok(own.length === 1 && own[0][0] !== 'sun_dart' && read.length > 1, `${hero}: one shot is one blow (${JSON.stringify(read)})`);
      }
      // ---- what stands on the ground is laid there though it is called from the air
      if (H.low) {
        await stage(page, hero);
        await E(page, () => { const p = window.__remnant.world.player, f = window.foe; p.formT = 40; p.placeAt(f.x - 50, f.y - 64, 1); p.face = 1; window.hp0 = f.hp; });
        await page.keyboard.press(H.low); await until(page, () => window.foe.hp < window.hp0, null, 5000);
      }
    }
    // ---- the third form's abilities and super
    const three = await abilities(page, hero, 3), big = await superPlays(page, hero, H.supers[1], 'full');
    // ---- and the second's: the same abilities, its own super; with the stick down, his own as ever
    await stage(page, hero); await E(page, () => { window.__remnant.world.player.mantleT = 60; }); await until(page, (k) => window.__remnant.world.player.formKey === k, H.second);
    assert.deepEqual(await abilities(page, hero, 2), three, `${hero}: the same three in both forms`);
    const small = await superPlays(page, hero, H.supers[0], 'short'); await superPlays(page, hero, H.down, 'short', 'KeyS');
    // ---- back in his own shape the buttons are his own again
    await E(page, () => { window.__remnant.world.player.mantleT = 0; }); await page.waitForTimeout(100);
    const cast = await E(page, () => ({ ...window.__remnant.world.player.arts.tally })); await page.keyboard.press('KeyQ'); await page.waitForTimeout(400);
    assert.deepEqual(await E(page, () => Object.fromEntries(Object.entries(window.__remnant.world.player.arts.tally).filter(([k]) => k.startsWith('form_')))), Object.fromEntries(Object.entries(cast).filter(([k]) => k.startsWith('form_'))), `${hero}: no form's ability out of the form`);
    // ---- the Moves page
    await free(page); await E(page, (p) => window.__remnant.G.ui.openMenu(p), H.page); await page.waitForSelector('.menu-body .mv');
    const text = await E(page, () => document.querySelector('.menu-body').textContent), names = await E(page, () => [...document.querySelectorAll('.menu-body .mv .nm')].map((n) => n.textContent));
    assert.ok(text.includes(H.name) && !/[{}]|undefined/.test(text), `${hero}: the third form is on the Moves page`); for (const id of H.supers) assert.ok(names.includes(TITLES[id]), `${hero}: ${TITLES[id]} is listed (${names.slice(-10)})`);
    await E(page, () => { const n = [...document.querySelectorAll('.menu-body .mv .nm')].at(-1); n?.scrollIntoView(); }); await page.screenshot({ path: `qa/third-moves-${hero}.png` });
    console.log(`${hero}: ${three.join(', ')} in both forms; ${H.supers[0]} ${small} and ${H.supers[1]} ${big} damage`);
    await page.close();
  };
  // Two heroes at a time, each on a page of its own.
  const list = Object.entries(HEROES).filter(([h]) => !only || only === h), hand = async () => { for (let next; (next = list.shift());) await one(...next); };
  await Promise.all([hand(), hand()]);

  // ---- kept, and carried by a switch only to one whose own has awakened
  if (!only || only === 'elior') {
    const page = await browser.newPage({ viewport: { width: 956, height: 440 } }); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '?debug&nostory&autostart&fresh'); await until(page, () => window.__remnant?.world?.player, null, 60000); await stage(page, 'tirzah');
    const over = await E(page, () => { const w = window.__remnant.world, p = w.player; w.save.flags.third_tirzah = w.save.flags.third_uri = true; const out = []; for (const to of ['uri', 'elior']) { p.mantleT = 0; p.formT = 20; p.switchCd = 0; p.switchHero(to); out.push(p.formKey); p.switchCd = 0; p.mantleT = p.formT = 0; p.switchHero('tirzah'); } w.persist(); return out; });
    assert.deepEqual(over, ['flame', 'mantle'], 'the third goes over only where it has awakened; else the second');
    assert.ok(await E(page, () => Object.values(localStorage).some((v) => /third_uri\\?":true/.test(v))), 'an awakened form is in the save');
    console.log('A switch carries the third form only to a hero who has his own');
    await page.close();
  }
  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser third forms: all checks passed');
} finally { await browser.close(); close(); }
