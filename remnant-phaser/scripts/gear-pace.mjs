// Gear that keeps pace (shared game/loot.ts, src/game/gearPerks.ts): a drop's Power follows the hero in play's level
// and the chapter (the Trial's round, the furthest chapter reached in the Wilderness), the pool widens and rarity rises
// with depth, so a drop at level 80 in Chapter XIV is far stronger than one at level 5 in Chapter I; the original's
// roll (no depth) is unchanged; Uri's and Barak's levels set the Power of what falls for them; Ilan's store keeps
// scaling through XIV; and the hero lines (Forked, Banked, Keen) roll only on that hero's drops and change his kit.
// Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout }).catch((e) => { throw Error(e.message + '\n' + errors.join('\n')); });
const EARLY = ['iron_cap', 'chain_hauberk', 'bronze_gauntlets', 'greaves', 'copper_ring', 'ember_lamp', 'ring_of_vigil', 'bell_shard', 'rusted_greatsword', 'archer_bracers', 'watchman_spear', 'pilgrim_boots'];

try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await until(page, () => window.__remnant?.world?.player && !window.__remnant.world.transitioning);

  // ---- the roll itself
  const roll = await E(page, (EARLY) => {
    const g = window.__remnant.gear;
    const sample = (minBoost, at) => Array.from({ length: 600 }, () => g.rollGear(minBoost, at));
    const plain = sample(0), first = sample(3, { level: 5, chapter: 1 }), gog = sample(3, { level: 80, chapter: 14 });
    return {
      power: [g.gearPower(5, 1), g.gearPower(80, 14)],
      plainPower: plain.some((l) => l.power), plainIds: plain.every((l) => EARLY.includes(l.item)), plainCap: Math.max(...plain.map((l) => l.rarity)),
      firstIds: first.every((l) => EARLY.includes(l.item)), firstCap: Math.max(...first.map((l) => l.rarity)), firstPower: [...new Set(first.map((l) => l.power))],
      gogIds: [...new Set(gog.map((l) => l.item))].filter((id) => !EARLY.includes(id)).length, gogCap: Math.max(...gog.map((l) => l.rarity)), gogPower: [...new Set(gog.map((l) => l.power))],
      caps: [1, 6, 7, 14].map((c) => g.gearRarityCap(c)), trial: [0, 5, 40, 200].map((r) => g.trialChapter(r)),
    };
  }, EARLY);
  assert.ok(roll.power[1] > roll.power[0] * 10, `Power at level 80 in XIV far above level 5 in I (${roll.power})`);
  assert.ok(!roll.plainPower && roll.plainIds && roll.plainCap <= 4, `the original's roll is unchanged: the early pool, no Power, Legendary at most (${JSON.stringify(roll)})`);
  assert.ok(roll.firstIds && roll.firstCap === 4 && roll.firstPower.length === 1 && roll.firstPower[0] === roll.power[0], `Chapter I keeps the early pool and Legendary cap (${JSON.stringify(roll)})`);
  assert.ok(roll.gogIds >= 5 && roll.gogCap === 5 && roll.gogPower[0] === roll.power[1], `Chapter XIV widens the pool and reaches Covenant (${JSON.stringify(roll)})`);
  assert.deepEqual(roll.caps, [4, 4, 5, 5], 'Covenant drops from the Fallen Crowns on');
  assert.deepEqual(roll.trial, [1, 2, 9, 14], 'the Trial\'s rounds count as chapters, five to a chapter');

  // ---- through the world: the hero in play's level and the room's chapter
  const settle = () => page.waitForTimeout(500);
  const drops = () => E(page, () => {
    // Elior's kinds only (Tirzah's share carries her own level's Power).
    const w = window.__remnant.world, { ITEMS } = window.__remnant.gear, out = [];
    for (let i = 0; i < 300; i++) { const l = w.gearDrop(true); if (l.item && !['bow', 'quiver', 'dagger', 'hood', 'garb', 'amulet', 'charm'].includes(ITEMS[l.item].slot)) out.push(l); }
    return { depth: w.gearDepth(), powers: [...new Set(out.map((l) => l.power))] };
  });
  await E(page, () => { const s = window.__remnant.world.save; s.level = 5; window.__remnant.world.refreshStats(); });
  const early = await drops();
  assert.deepEqual(early.depth, { level: 5, chapter: 1 }, `the start is Chapter I at level 5 (${JSON.stringify(early.depth)})`);
  await E(page, () => { const w = window.__remnant.world, s = w.save; s.level = 80; for (let n = 1; n <= 13; n++) s.flags[`ch${n}_done`] = true; w.refreshStats(); w.loadRoom('gog_hub', 'start'); });
  await settle();
  const late = await drops();
  assert.deepEqual(late.depth, { level: 80, chapter: 14 }, `the Day of Gog at level 80 (${JSON.stringify(late.depth)})`);
  assert.ok(early.powers.join() === String(roll.power[0]) && late.powers.join() === String(roll.power[1]), `drops carry the depth's Power (${JSON.stringify([early.powers, late.powers])})`);
  assert.ok(Math.min(...late.powers) > Math.max(...early.powers), `every drop at level 80 in XIV outweighs every one at level 5 in I (${JSON.stringify([early.powers, late.powers])})`);
  // The same Legendary piece, found in each: the one from Gog hits far harder.
  const pieces = await E(page, (power) => {
    const g = window.__remnant.gear, make = (p) => { const it = g.makeItem('judgment_greatsword', 4, 0, false); it.lootPower = p; return g.itemMods(it).atk; };
    return [make(power[0]), make(power[1])];
  }, roll.power);
  assert.ok(pieces[1] > pieces[0] * 4, `a legendary from Gog beats one from Chapter I (${pieces})`);

  // ---- the Trial counts by its round, the Wilderness by the journey; Uri and Barak by their own levels
  const modes = await E(page, () => {
    const w = window.__remnant.world, s = w.save, room = w.room, R = w.classic.story.ch3.rounds, was = R.round, hero = s.playableHero;
    for (let n = 1; n <= 13; n++) delete s.flags[`ch${n}_done`];
    w.room = { ...room, id: 'trial_arena' }; R.round = 40; const trial = w.gearDepth();
    s.flags.ch3_done = true; w.room = { ...room, id: 'wild_test_1' }; const wild = w.gearDepth();
    w.room = room; R.round = was;
    s.kits = { ...(s.kits ?? {}), barak: { level: 60, xp: 0, statPoints: 0, skillPoints: 0, stats: { ...s.stats }, skills: {}, equipment: {} } };
    // The hero in play is the save's (read synchronously: no frame runs as Barak).
    s.playableHero = 'barak'; const barak = w.gearDepth(); s.playableHero = hero;
    return { trial, wild, barak };
  });
  // Its foes grow by the round alone, so a drop's Power keeps to the round's (waveLootPower: 20 + 0.75·80 + 400 + 1.2·40^1.35).
  assert.deepEqual(modes.trial, { level: 80, chapter: 9, cap: 654 }, `round 40 of the Trial drops as Chapter IX, at most the round's Power (${JSON.stringify(modes.trial)})`);
  assert.equal(modes.wild.chapter, 4, 'the Wilderness drops at the furthest chapter reached');
  assert.equal(modes.barak.level, 60, 'Barak\'s drops follow his own level');

  // ---- hero lines: only on that hero's drops
  const lines = await E(page, () => {
    const g = window.__remnant.gear, n = 2000, count = (l, hero) => { let k = 0; const got = new Set(); for (let i = 0; i < n; i++) { const p = g.rollPerk(l, hero).perk; if (p) { k++; got.add(p); } } return { rate: k / n, got: [...got] }; };
    return {
      barak: count({ item: 'judgment_greatsword', rarity: 4 }, 'barak'), uri: count({ item: 'iron_cap', rarity: 3 }, 'uri'), elior: count({ item: 'judgment_greatsword', rarity: 4 }, 'elior'),
      hers: count({ item: 'rimebough', rarity: 4 }, 'elior'), herBowForBarak: count({ item: 'rimebough', rarity: 4 }, 'barak'), rare: count({ item: 'judgment_greatsword', rarity: 2 }, 'barak'),
    };
  });
  assert.ok(lines.barak.rate > 0.28 && lines.barak.rate < 0.42 && lines.barak.got.join() === 'forked', `Barak's drops now and then carry Forked (${JSON.stringify(lines.barak)})`);
  assert.ok(lines.uri.got.join() === 'banked', `Uri's carry Banked (${JSON.stringify(lines.uri)})`);
  assert.equal(lines.elior.rate, 0, 'Elior\'s drops carry none');
  assert.ok(lines.hers.got.join() === 'keen' && lines.herBowForBarak.got.join() === 'keen', `Tirzah's gear carries Keen whoever finds it (${JSON.stringify([lines.hers, lines.herBowForBarak])})`);
  assert.equal(lines.rare.rate, 0, 'only Epic and better pieces carry a line');

  // ---- and the kits read them: Forked adds a leap, Banked slows the cooling, Keen pierces one more
  await E(page, () => {
    const w = window.__remnant.world, p = w.player;
    p.face = 1;
    window.gearHits = [];
    const foe = (dx) => { const x = p.x + dx; return { x, box: { centerX: x, centerY: p.feet - 25, left: x - 2, right: x + 2, top: p.feet - 28, bottom: p.feet, width: 4, height: 28 }, alive: true, removed: false, hit() { window.gearHits.push(dx); return true; } }; };
    const foes = [28, 96, 164, 232, 300].map(foe);
    w.foes = () => foes; w.heroHit = () => {};
  });
  const kits = await E(page, () => {
    const w = window.__remnant.world, s = w.save, p = w.player, g = window.__remnant.gear;
    const wear = (it, put) => { s.inventory.push(it); put(it.uid); g.recountPerks(); return it; };
    const piece = (id, perk) => { const it = g.makeItem(id, 4, 0, false); it.perk = perk; return it; };
    const strike = () => { window.gearHits = []; g.barakStrike(w, p, 'chain', false); return window.gearHits.length; };
    const before = strike();
    wear(piece('judgment_greatsword', 'forked'), (u) => { s.kits.barak.equipment.weapon = u; });
    const forked = strike();
    wear(piece('iron_cap', 'forked'), (u) => { s.kits.barak.equipment.helm = u; });
    wear(piece('greaves', 'forked'), (u) => { s.kits.barak.equipment.boots = u; });
    const capped = strike();
    // Uri's Heat, cooling for a quarter of a second, without and with a Banked piece.
    const k = p.flame, cool = () => { k.heat = 60; k.heatRest = 1e6; k.update(0.25); return 60 - k.heat; };
    s.kits.uri = { level: 60, xp: 0, statPoints: 0, skillPoints: 0, stats: { ...s.stats }, skills: {}, equipment: {} };
    g.recountPerks();
    const plain = cool();
    wear(piece('chain_hauberk', 'banked'), (u) => { s.kits.uri.equipment.armor = u; });
    const banked = cool();
    k.heat = 0;
    // Tirzah's piercing shot, without and with a Keen bow.
    if (!s.archer) s.archer = window.__remnant.archer.newArcher(s);
    s.ce = 100;
    const shot = () => { for (const a of p.bow.arrows) a.life = 0; p.bow.fire('pierce'); return Math.max(...p.bow.arrows.filter((a) => a.life > 0).map((a) => a.pierce)); };
    const sharp = shot();
    wear(piece('rimebough', 'keen'), (u) => { s.archer.equipment.bow = u; });
    const keen = shot();
    for (const a of p.bow.arrows) a.life = 0;
    return { before, forked, capped, plain, banked, sharp, keen, counts: [g.perkCount(s, 'barak', 'forked'), g.perkCount(s, 'uri', 'banked'), g.perkCount(s, 'tirzah', 'keen'), g.perkCount(s, 'uri', 'forked')] };
  });
  assert.deepEqual(kits.counts, [3, 1, 1, 0], `each hero counts only his own worn lines (${kits.counts})`);
  assert.equal(kits.before, 3, 'Chain Lightning finds three foes');
  assert.equal(kits.forked, 4, 'a Forked piece adds a leap');
  assert.equal(kits.capped, 5, 'two leaps at most, however many Forked pieces');
  assert.ok(kits.plain > 0 && Math.abs(kits.banked / kits.plain - 0.8) < 0.02, `Banked: Uri's Heat cools a fifth slower (${kits.plain.toFixed(2)} → ${kits.banked.toFixed(2)})`);
  assert.equal(kits.keen, kits.sharp + 1, `Keen: a piercing shot passes through one more foe (${kits.sharp} → ${kits.keen})`);

  // ---- Ilan keeps pace past Chapter X
  const store = await E(page, () => {
    const w = window.__remnant.world, s = w.save, g = window.__remnant.gear, at = (done) => {
      for (let n = 1; n <= 14; n++) delete s.flags[`ch${n}_done`];
      for (let n = 1; n <= done; n++) s.flags[`ch${n}_done`] = true;
      const curio = g.storeOffers(s).find((o) => o.kind === 'featured');
      return { ch: g.storeChapter(s), price: g.priceScale(s), power: curio?.item?.lootPower };
    };
    // Stocked from Chapter I's sanctuary, so only the chapters finished count.
    const room = s.room; s.room = 'sanctuary';
    const out = [at(9), at(10), at(13)];
    s.room = room;
    return out;
  });
  assert.deepEqual(store.map((r) => r.ch), [10, 11, 14], `the store stocks for the furthest chapter, to XIV (${JSON.stringify(store)})`);
  assert.ok(store[0].power < store[1].power && store[1].power < store[2].power, `featured curios keep growing past X (${JSON.stringify(store)})`);
  assert.ok(store[1].price >= store[0].price && store[2].price === store[1].price, `prices never fall past X (${JSON.stringify(store)})`);

  assert.deepEqual(errors, [], 'no page errors');
  console.log(`Power: level 5 in I ${roll.power[0]}, level 80 in XIV ${roll.power[1]}; the same legendary hits ${pieces[0]} → ${pieces[1]}; Trial round 40 is Chapter IX; Forked ${kits.before} → ${kits.forked} (cap ${kits.capped}), Banked cooling ×${(kits.banked / kits.plain).toFixed(2)}, Keen pierce ${kits.sharp} → ${kits.keen}; curio Power ${store.map((r) => r.power).join(' → ')}`);
  console.log('gear-pace: ok');
} finally {
  await browser.close();
  close();
}
