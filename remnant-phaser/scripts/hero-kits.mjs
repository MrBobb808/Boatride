// Uri and Barak each keep their own kit (game/heroKit.ts, PhaserSave.kits): a level that starts at the journey's, stat
// and skill points, a tree of eighteen nodes and gear of their own, with Character, Equipment and Skill tree pages
// in the pause menu. Points raise only that hero, gear worn by one is never worn by another, the menu opens on the
// hero in play's pages, his tree reaches his moves (Barak's Long Leap: Chain Lightning finds one more foe), and it
// all survives a reload. Learn anew: at any altar each hero takes back his skill points (tree cleared, and for Elior the
// abilities the tree taught, their slots, Steadfast's Balm charge, the Second Banner's place and the Commander with it;
// an ability he had without the tree stays) and his stat points, on a second press. Past the tree: once it is full,
// points left over go into four lines of ten steps, +10% each and no further, for that hero alone.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 20000) => page.waitForFunction(fn, arg, { timeout }).catch((e) => { throw Error(`${e.message}\n${fn}\n${errors.join('\n')}`); });
const click = async (page, k) => { await page.click(`[data-k="${k}"]`); await page.waitForTimeout(60); };
/** Presses a skill's node, turning to the branch it is on first. */
const node = async (page, k) => {
  await until(page, () => !!document.querySelector('.br'));
  const there = () => E(page, (k) => !!document.querySelector(`[data-k="${k}"]`), k);
  for (const b of await E(page, () => [...document.querySelectorAll('.br')].map((x) => x.dataset.k))) { if (await there()) break; await click(page, b); }
  await click(page, k);
};

try {
  await mkdir('qa', { recursive: true });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await until(page, () => window.__remnant?.world?.ready);
  await E(page, () => { const w = window.__remnant.world; Object.assign(w.save.flags, { intro_done: true, ending_done: true, relic_taken: true }); w.save.level = 12; w.persist(); });
  await page.goto(base + '?debug&nostory&autostart');
  await until(page, () => window.__remnant?.world?.ready && window.__remnant.world.canUseKit);

  // ---- Barak's kit begins at the journey's level, apart from Elior's
  const start = await E(page, () => { const w = window.__remnant.world, p = w.player; p.switchCd = 0; p.switchHero('barak'); const k = w.save.kits.barak; return [p.hero, k.level, w.save.level, Object.keys(k.equipment).length > 0 || Object.keys(w.save.equipment).length === 0]; });
  assert.deepEqual(start.slice(0, 3), ['barak', 12, 12], `Barak's kit starts at Elior's level (${start})`);
  // XP while he fights is his: Elior's level stays where it was.
  const xp = await E(page, () => { const w = window.__remnant.world, k = w.save.kits.barak; w.giveXp(5000); return [k.level, w.save.level]; });
  assert.ok(xp[0] > 12 && xp[1] >= 12, `Barak levels from his own fights (${xp})`);

  // ---- the menu opens on his section; a stat point, gear and a node are his alone
  await E(page, () => { const w = window.__remnant.world, k = w.save.kits.barak; k.statPoints = 3; k.skillPoints = 6; w.save.inventory.push({ uid: 'bk_ring', id: 'ring_of_vigil', rarity: 2, plus: 0, affixes: [], isNew: true }); });
  await page.keyboard.press('Escape');
  await until(page, () => document.querySelector('.tab.on')?.dataset.k === 'tab_bk_character');
  const str0 = await E(page, () => [window.__remnant.world.save.kits.barak.stats.str, window.__remnant.world.save.stats.str]);
  const atk0 = await E(page, () => window.__remnant.world.d.atk);
  await click(page, 'bk_st_str');
  const str1 = await E(page, () => [window.__remnant.world.save.kits.barak.stats.str, window.__remnant.world.save.stats.str]);
  assert.deepEqual(str1, [str0[0] + 1, str0[1]], `a point raised Barak's Strength and not Elior's (${str0} → ${str1})`);
  assert.ok(await E(page, (a) => window.__remnant.world.d.atk > a, atk0), 'and his attack grew');
  await page.screenshot({ path: 'qa/kit-barak-character.png' });
  await click(page, 'tab_bk_equipment');
  const slot = 'ring';
  await click(page, `bk_slot_${slot}`);
  await click(page, 'bk_it_bk_ring');
  await click(page, 'bk_equip');
  assert.equal(await E(page, (sl) => window.__remnant.world.save.kits.barak.equipment[sl], slot), 'bk_ring', 'the ring is his');
  assert.ok(await E(page, () => !Object.values(window.__remnant.world.save.equipment).includes('bk_ring')), "it never lands in Elior's slots");
  await page.screenshot({ path: 'qa/kit-barak-equipment.png' });
  await click(page, 'tab_bk_skills');
  for (const id of ['b_spark', 'b_leap']) { await node(page, `bk_sk_${id}`); await click(page, 'bk_learn'); }
  assert.deepEqual(await E(page, () => [window.__remnant.world.save.kits.barak.skills.b_spark, window.__remnant.world.save.kits.barak.skills.b_leap]), [1, 1], 'Charged Hands and Long Leap learned');
  await page.screenshot({ path: 'qa/kit-barak-skills.png' });
  await page.keyboard.press('Escape');
  await until(page, () => !document.querySelector('#ui .menu'));

  // ---- Long Leap reaches his lightning: Chain Lightning finds a fourth foe
  await until(page, () => window.__remnant.world.player.state === 'free' && window.__remnant.world.player.onGround);
  await E(page, () => {
    const w = window.__remnant.world, p = w.player;
    p.face = 1; window.kitHits = [];
    const foe = (dx) => { const x = p.x + dx; return { x, box: { centerX: x, centerY: p.feet - 25, left: x - 2, right: x + 2, top: p.feet - 28, bottom: p.feet, width: 4, height: 28 }, alive: true, removed: false, hit() { window.kitHits.push(dx); return true; } }; };
    const foes = [28, 96, 164, 232].map(foe);
    w.foes = () => foes; w.heroHit = () => {};
  });
  await page.keyboard.press('KeyK');
  await until(page, () => window.kitHits.length > 0);
  await until(page, () => window.__remnant.world.player.state === 'free');
  const leaps = await E(page, () => window.kitHits.slice());
  assert.deepEqual(leaps, [28, 96, 164, 232], `Long Leap: Chain Lightning leaps to four (${leaps})`);
  await E(page, () => { const w = window.__remnant.world; delete w.foes; delete w.heroHit; });

  // ---- Uri's section is his own, and its tree too
  await E(page, () => { const w = window.__remnant.world, p = w.player; p.switchCd = 0; p.switchHero('uri'); const k = w.save.kits.uri; k.skillPoints = 2; });
  await page.keyboard.press('Escape');
  // The menu keeps the kind of page last open: Barak's Skill tree opens Uri's.
  await until(page, () => document.querySelector('.tab.on')?.dataset.k === 'tab_ur_skills');
  await node(page, 'ur_sk_u_flame'); await click(page, 'ur_learn');
  assert.equal(await E(page, () => window.__remnant.world.save.kits.uri.skills.u_flame), 1, "Uri's Kindled Hand learned");
  assert.equal(await E(page, () => window.__remnant.world.save.kits.barak.skills.u_flame), undefined, "it is not Barak's");
  await page.screenshot({ path: 'qa/kit-uri-skills.png' });
  await page.keyboard.press('Escape');
  await until(page, () => !document.querySelector('#ui .menu'));

  // ---- all of it is kept
  await E(page, () => window.__remnant.world.persist());
  await page.reload();
  await until(page, () => window.__remnant?.world?.ready);
  const kept = await E(page, () => { const k = window.__remnant.world.save.kits; return [k.barak.skills.b_leap, k.uri.skills.u_flame, Object.values(k.barak.equipment).includes('bk_ring'), k.barak.level > 12]; });
  assert.deepEqual(kept, [1, 1, true, true], `the kits survive a reload (${kept})`);

  // ---- Learn anew at an altar: Barak's points come back on the second press, and his tree and stats are clear
  const anew = async () => { await E(page, () => window.__remnant.G.ui.openAltar('sanctuary')); await click(page, 'altar_anew'); };
  const leave = async () => { await click(page, 'altar_back'); await click(page, 'altar_continue'); await until(page, () => !document.querySelector('#ui .altar')); };
  const kit = () => E(page, () => { const k = window.__remnant.world.save.kits.barak; return { pts: k.skillPoints, stat: k.statPoints, skills: { ...k.skills }, stats: Object.values(k.stats).reduce((a, b) => a + b, 0) }; });
  await until(page, () => window.__remnant.world.canUseKit !== false && !window.__remnant.world.transitioning);
  const k0 = await kit();
  await anew();
  await click(page, 'anew_barak_skills');
  assert.deepEqual(await kit(), k0, 'the first press only asks');
  assert.match(await E(page, () => document.querySelector('[data-k="anew_barak_skills"]').textContent), /Press again: take 2 back/i);
  await page.screenshot({ path: 'qa/learn-anew.png' });
  await click(page, 'anew_barak_skills');
  await click(page, 'anew_barak_stats'); await click(page, 'anew_barak_stats');
  const k1 = await kit();
  assert.deepEqual([k1.skills, k1.pts, k1.stats, k1.stat], [{}, k0.pts + 2, 30, k0.stat + k0.stats - 30], `every point back, the tree and stats clear (${JSON.stringify({ k0, k1 })})`);
  assert.ok(await E(page, () => document.querySelector('[data-k="anew_barak_skills"]').disabled), 'nothing left to take back');
  await leave();
  console.log(`Learn anew: Barak took back 2 skill and ${k1.stat - k0.stat} stat points`);

  // ---- Elior's tree and all that hangs on it (this save began with the Shield of Faith, so the tree cannot take it)
  await E(page, () => { const w = window.__remnant.world, s = w.save, p = w.player; p.switchCd = 0; p.state = 'free'; p.switchHero('elior'); s.skillPoints = 30; s.balm = s.balmMax; for (const sp of ['sentinel', 'archer']) s.echoes.push({ uid: 'hk_' + sp, species: sp, level: 5, xp: 0, stage: 0, hp: 99, absorptions: 1 }); w.refreshStats(); });
  const his = () => E(page, () => { const w = window.__remnant.world, s = w.save; return { pts: s.skillPoints, skills: Object.keys(s.skills).length, abilities: [...s.abilities].sort(), slots: [...s.equippedSkills], balm: s.balmMax, echoSlots: w.eliorD.echoSlots, commander: s.echoes.some((e) => e.commander), mult: w.eliorD.meleeMult }; });
  const h0 = await his();
  assert.ok(h0.abilities.includes('shield_faith') && !h0.abilities.includes('lion'), `he starts with the Shield and without the Lion (${h0.abilities})`);
  await E(page, () => { window.__remnant.world.save.equippedSkills[2] = null; window.__remnant.G.ui.openMenu('skills'); });
  for (const id of ['w_edge', 'w_relentless', 'w_lion', 'g_skin', 'g_timing', 'g_balm', 'g_shield', 'c_kin', 'c_glory', 'c_recall', 'c_banner', 'c_sync', 'c_warden']) { await node(page, `sk_${id}`); await click(page, 'learn'); }
  await click(page, 'sec_echoes');
  await click(page, 'ec_more'); await click(page, 'ec_cmd'); await click(page, 'ec_more_card_close');
  const h1 = await his();
  assert.ok(h1.skills === 13 && h1.pts === 30 - 18 && h1.abilities.includes('lion') && h1.slots[2] === 'lion' && h1.balm === h0.balm + 1 && h1.echoSlots === h0.echoSlots + 1 && h1.commander && h1.mult > h0.mult, `thirteen nodes, their abilities, charge, place and Commander (${JSON.stringify(h1)})`);
  await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('#ui .menu'));
  await anew();
  await click(page, 'anew_elior_skills');
  assert.match(await E(page, () => document.querySelector('[data-k="anew_asks"]').textContent), /Lion's Courage\.$/, 'the page names the abilities that go, and not the Shield');
  await click(page, 'anew_elior_skills');
  const h2 = await his();
  assert.deepEqual(h2, { ...h0, slots: [h0.slots[0], h0.slots[1], null] }, `all of it undone, and the points back (${JSON.stringify(h2)})`);
  await leave();
  await E(page, () => window.__remnant.G.ui.openMenu('skills'));
  for (const id of ['w_edge', 'w_relentless', 'w_lion']) { await node(page, `sk_${id}`); await click(page, 'learn'); }
  assert.ok((await his()).slots[2] === 'lion', 'learned again, the Lion is back in the empty slot');
  await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('#ui .menu'));

  // ---- Tirzah's too
  const her = () => E(page, () => { const a = window.__remnant.world.save.archer; return { pts: a.skillPoints, skills: { ...a.skills } }; });
  await E(page, () => { window.__remnant.world.save.archer.skillPoints = 5; window.__remnant.G.ui.openMenu('tz_skills'); });
  for (const id of ['t_draw', 't_keen']) { await node(page, `tz_sk_${id}`); await click(page, 'tz_learn'); }
  assert.deepEqual(await her(), { pts: 3, skills: { t_draw: 1, t_keen: 1 } });
  await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('#ui .menu'));
  await anew(); await click(page, 'anew_tirzah_skills'); await click(page, 'anew_tirzah_skills'); await leave();
  assert.deepEqual(await her(), { pts: 5, skills: {} }, "Tirzah's points came back");
  console.log(`Learn anew: Elior's 13 nodes gave back 18 points, and the Lion, the Balm charge, the Banner's place and the Commander with them; Tirzah's 2`);

  // ---- past the tree: only a full one opens the lines; ten steps each, +10% and no more, for Barak alone
  await E(page, () => { const w = window.__remnant.world, p = w.player; p.switchCd = 0; p.state = 'free'; p.switchHero('barak'); w.save.kits.barak.skillPoints = 170; window.__remnant.G.ui.openMenu('bk_skills'); });
  await click(page, 'points_50');
  const TREE = ['b_spark', 'b_leap', 'b_keen', 'b_head', 'b_burst', 'b_fork', 'b_storm', 'b_reach', 'b_more', 'b_beast', 'b_sky', 'b_eye', 'b_vigor', 'b_hide', 'b_swift', 'b_focus', 'b_deep'];
  for (const id of TREE) { await node(page, `bk_sk_${id}`); await click(page, 'bk_learn'); }
  await click(page, 'bk_br_hone');
  assert.ok(await E(page, () => !!document.querySelector('[data-k="hone_barak"]') && !document.querySelector('[data-k="hone_barak_edge"]')), 'one node short, the lines are closed');
  await node(page, 'bk_sk_b_palm'); await click(page, 'bk_learn');
  const nums = () => E(page, () => { const w = window.__remnant.world, d = w.d, e = w.eliorD; return { blow: d.meleeMult, abil: d.abil, hp: d.maxHp, taken: 1 - d.dr, his: [e.meleeMult, e.abil, e.maxHp, e.dr], pts: w.save.kits.barak.skillPoints }; });
  const n0 = await nums();
  await click(page, 'bk_br_hone');
  for (const id of ['edge', 'lamp', 'body', 'ward']) await click(page, `hone_barak_${id}`);
  const n1 = await nums();
  assert.equal(n0.pts - n1.pts, 40, 'forty points, ten a line');
  assert.ok(await E(page, () => ['edge', 'lamp', 'body', 'ward'].every((k) => document.querySelector(`[data-k="hone_barak_${k}"]`).disabled)), 'and no more can go in');
  const near = (a, b) => Math.abs(a - b) < 0.005;
  assert.ok(near(n1.blow / n0.blow, 1.1) && near(n1.abil / n0.abil, 1.1) && near(n1.hp / n0.hp, 1.1) && near(n1.taken / n0.taken, 0.904), `in all +10% blows, abilities and health, and a tenth less damage taken (${JSON.stringify({ n0, n1 })})`);
  assert.deepEqual(n1.his, n0.his, "Elior's own numbers did not move");
  await E(page, () => document.querySelector('[data-k="hone_barak"]').scrollIntoView());
  await page.screenshot({ path: 'qa/past-the-tree.png' });
  await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('#ui .menu'));
  await E(page, () => window.__remnant.world.persist());
  await page.reload();
  await until(page, () => window.__remnant?.world?.ready);
  assert.deepEqual(await E(page, () => window.__remnant.world.save.kits.barak.honed), { edge: 10, lamp: 10, body: 10, ward: 10 }, 'the lines survive a reload');
  await anew(); await click(page, 'anew_barak_skills'); await click(page, 'anew_barak_skills'); await leave();
  assert.deepEqual(await E(page, () => { const k = window.__remnant.world.save.kits.barak; return [k.skillPoints, k.honed ?? null, k.skills]; }), [170, null, {}], 'a reset gives the lines back with the tree');
  console.log(`Past the tree: +${((n1.blow / n0.blow - 1) * 100).toFixed(0)}% blows, +${((n1.abil / n0.abil - 1) * 100).toFixed(0)}% abilities, +${((n1.hp / n0.hp - 1) * 100).toFixed(0)}% health, ×${(n1.taken / n0.taken).toFixed(3)} damage taken for 40 points, then no more`);

  // ---- Ward for a hero already at the most that armor, Endurance and Iron Skin can turn aside: Elior with his whole tree
  await E(page, () => {
    const w = window.__remnant.world, s = w.save, p = w.player; p.switchCd = 0; p.state = 'free'; p.switchHero('elior');
    s.level = 231; s.skillPoints = 270; s.skills = {}; s.equipment = {}; for (const k of Object.keys(s.stats)) s.stats[k] = 120; w.refreshStats();
    window.__remnant.G.ui.openMenu('skills');
  });
  await click(page, 'points_50');
  await E(page, () => { for (let n = 0; n < 12; n++) for (const br of ['warrior', 'guardian', 'commander', 'lightbearer']) { document.querySelector(`[data-k="br_${br}"]`).click(); for (const k of [...document.querySelectorAll('[data-k^="sk_"]')].map((x) => x.dataset.k)) { document.querySelector(`[data-k="${k}"]`).click(); const b = document.querySelector('[data-k="learn"]'); if (b && !b.disabled) b.click(); } } });
  await click(page, 'br_hone');
  const his2 = () => E(page, () => { const w = window.__remnant.world; return { taken: 1 - w.eliorD.dr, pts: w.save.skillPoints }; });
  const w0 = await his2();
  await click(page, 'hone_elior_ward');
  const w1 = await his2();
  assert.ok(near(w0.taken, 0.1) && w0.pts === 40 && w1.pts === 30 && near(w1.taken / w0.taken, 0.904), `230 points in the tree, a tenth taken, and ten steps of Ward still take their tenth off it (${JSON.stringify([w0, w1])})`);
  await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('#ui .menu'));
  console.log(`Ward at the cap: Elior at level 231 takes ${(w0.taken * 100).toFixed(1)}% of a blow, then ${(w1.taken * 100).toFixed(2)}%`);

  // ---- the Shield of Faith the first Phaser saves were given is not the tree's to take back, in whatever order the
  // journey learned the rest; one the tree taught is
  const shield = async (edit) => {
    await E(page, (edit) => {
      const w = window.__remnant.world; w.persist();
      const s = JSON.parse(localStorage.getItem('remnant-phaser.save.v2'));
      w.persist = () => {};
      Object.assign(s, { skills: {}, skillPoints: 9, equippedSkills: ['trumpet', 'shield_faith', null], room: 'sanctuary', spawn: 'start' }); delete s.honed; delete s.flags.shield_given;
      new Function('s', edit)(s);
      for (const k of ['remnant-phaser.save.v2', 'remnant-phaser.save.v2.bak']) localStorage.setItem(k, JSON.stringify(s));
    }, edit);
    await page.goto(base + '?debug&nostory&autostart');
    await until(page, () => window.__remnant?.world?.ready && !window.__remnant.world.transitioning);
    const order = await E(page, () => window.__remnant.world.save.abilities.join());
    await E(page, () => window.__remnant.G.ui.openMenu('skills'));
    await click(page, 'br_guardian');
    for (const id of ['g_skin', 'g_timing', 'g_shield']) { await click(page, `sk_${id}`); await click(page, 'learn'); }
    assert.equal(await E(page, () => window.__remnant.world.save.skills.g_shield), 1);
    await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('#ui .menu'));
    await anew(); await click(page, 'anew_elior_skills'); await click(page, 'anew_elior_skills'); await leave();
    return { order, ...(await E(page, () => { const s = window.__remnant.world.save; return { has: s.abilities.includes('shield_faith'), slot: s.equippedSkills.includes('shield_faith'), tree: Object.keys(s.skills).length }; })) };
  };
  // An early save as it was written, one an earlier build has already put in order, and a story journey.
  const given = [await shield(`delete s.flags.phaser_loadout_v1; s.abilities = [];`), await shield(`delete s.flags.phaser_loadout_v1; s.abilities = ['sword_word'];`), await shield(`s.flags.phaser_loadout_v1 = true; s.abilities = ['chain_snare', 'mending_light', 'blink_strike', 'sword_word', 'trumpet', 'shield_faith'];`)];
  assert.ok(given.every((g) => g.has && g.slot && g.tree === 0) && given[0].order.startsWith('chain_snare'), `the given Shield stays, and on its button (${JSON.stringify(given)})`);
  const taught = await shield(`s.flags.phaser_loadout_v1 = true; s.abilities = ['sword_word', 'chain_snare', 'mending_light', 'trumpet']; s.equippedSkills = ['trumpet', null, null];`);
  assert.ok(!taught.has && !taught.slot && taught.tree === 0, `the tree's own Shield goes with it (${JSON.stringify(taught)})`);
  console.log('Learn anew: a Shield given by the first Phaser saves stays, however they learned the rest; one the tree taught goes');
  assert.deepEqual(errors, []);
  console.log(`hero kits: Barak from level 12 to ${xp[0]} on his own, a point, a ring and Long Leap (Chain Lightning ×4); Uri's tree his own; saved`);
} finally { await browser.close(); await close(); }
