// Legendary Powers (shared game/legendary.ts, effects in src/game/legends.ts): a boss always leaves a legendary
// piece with its pillar of light and name card, elites often do; every power on worn gear fires from its hook and
// wounds foes (Elior's eight, Tirzah's six); only the fighting hero's gear counts; breaking a piece down writes its
// power into the Codex, and Dov imprints a learned power onto another piece. Every hero's build counts: a power on
// Barak's own gear acts for Barak, Uri's and Barak's own powers (Coals of Juniper, Kindled Heart, the Returning Bolt,
// the Field of Static) work from their real moves, drops and the Chronicle's pieces roll for the hero in play, the
// melee Psalms ride Uri's fire, Barak's lightning and Tirzah's dagger (src/game/psalmBlows.ts), and the Psalms page
// dims the ones that do nothing for the hero in play. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 20000) => page.waitForFunction(fn, arg, { timeout }).catch((e) => { throw Error(e.message + '\n' + errors.join('\n')); });
const click = async (page, k) => { await page.click(`[data-k="${k}"]`); await page.waitForTimeout(40); };

try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.goto(base + '?debug&nostory&autostart&fresh');
  await until(page, () => window.__remnant?.world?.player && !window.__remnant.world.transitioning);

  // ---- drops: a boss always, elites often, ordinary foes rarely
  const drops = await E(page, () => {
    const w = window.__remnant.world, s = w.save;
    const before = s.inventory.length;
    w.bossSpoils('legend_test');
    const boss = s.inventory.slice(before).find((i) => i.legend);
    let elite = 0, foe = 0;
    for (let i = 0; i < 600; i++) { if (w.gearDrop(true).legend) elite++; if (w.gearDrop(false).legend) foe++; }
    return { boss: boss && { legend: boss.legend, rarity: boss.rarity }, elite: elite / 600, foe: foe / 600 };
  });
  assert.ok(drops.boss && drops.boss.rarity >= 4, `a boss leaves a Legendary piece with a power (${JSON.stringify(drops.boss)})`);
  assert.ok(drops.elite > 0.22 && drops.elite < 0.5, `elites often leave one (${drops.elite})`);
  assert.ok(drops.foe < 0.06, `ordinary foes rarely do (${drops.foe})`);
  // The drop moment: its name card and the slow beat.
  await page.waitForTimeout(3700);
  await page.screenshot({ path: 'qa/legend-drop.png' });
  console.log(`Drops: a boss always (${drops.boss.legend}), elites ${(drops.elite * 100).toFixed(0)}%, foes ${(drops.foe * 100).toFixed(1)}% of gear drops`);

  // ---- every power fires and wounds: a room of foes, a strong Elior, each power worn in turn
  await E(page, () => {
    const w = window.__remnant.world, s = w.save;
    s.level = 58; w.refreshStats();
    window.__god = setInterval(() => { const p = w.player; if (p && !p.dead) p.hp = p.maxHp; }, 30);
    w.loadRoom('groves_of_baal', 'start');
  });
  await until(page, () => window.__remnant.world.room.id === 'groves_of_baal' && !window.__remnant.world.transitioning);
  const fire = async (hero, id, act) => E(page, async ({ hero, id, act }) => {
    const w = window.__remnant.world, s = w.save, p = w.player, L = w.legends;
    // Wear only this power, on a helm (his) or a hood (hers).
    s.inventory = s.inventory.filter((i) => i.uid !== 'lg_worn');
    s.inventory.push({ uid: 'lg_worn', id: hero === 'tirzah' ? 'hood_wool' : 'iron_cap', rarity: 4, plus: 0, affixes: [], legend: id });
    if (hero === 'tirzah') { s.archer.equipment.hood = 'lg_worn'; s.playableHero = 'tirzah'; } else { s.equipment.helm = 'lg_worn'; s.playableHero = 'elior'; }
    L.refresh();
    // Gather the room's foes around the hero.
    const foes = w.foes().filter((f) => f.alive).slice(0, 6);
    w.classic.ents.filter((e) => e.isFoe && !e.dying).slice(0, 6).forEach((e, i) => { e.x = p.x + (i % 2 ? 1 : -1) * (26 + Math.floor(i / 2) * 22); e.y = p.feet; e.vx = 0; e.vy = 0; });
    const near = foes.find((f) => !['knight', 'undying', 'bulwark'].includes(f.kind)) ?? foes[0], t0 = L.tally[id] ?? 0;
    // What the power did to the others (the slain foe's own fall does not count).
    const others = act === 'kill' || act === 'arrowkill' ? foes.filter((f) => f !== near) : foes;
    const hp0 = others.reduce((n, f) => n + (f.hp ?? 0), 0);
    const on = L.has(id);
    if (act === 'crit') L.onHit(near, { crit: true, heavy: false, ender: false });
    if (act === 'heavy') L.onHit(near, { crit: false, heavy: true, ender: false });
    if (act === 'ender') L.onHit(near, { crit: false, heavy: false, ender: true });
    if (act === 'chain') for (let i = 0; i < 8; i++) L.onHit(near, { crit: false, heavy: false, ender: false });
    // A killing blow (through any guard).
    const fell = (kind) => { if (near.e) near.e.hp = 1; near.hit(99999, Math.sign(near.x - p.x) || 1, 1, false, { kind, dot: true }); };
    if (act === 'kill') { fell('melee'); L.onHit(near, { crit: false, heavy: false, ender: false }); }
    if (act === 'parry') { p.parryT = 0.2; p.state = 'parry'; p.hurt({ dmg: 10, dir: -p.face, src: null }); }
    if (act === 'dodge') p.startDodge();
    if (act === 'slam') p.landPlunge();
    if (act === 'charged') L.onArrow(near, { crit: false, charged: true, x: near.x, y: near.box.centerY, dir: 1 });
    if (act === 'arrowcrit') L.onArrow(near, { crit: true, charged: false, x: near.x - 20, y: near.box.centerY, dir: 1 });
    if (act === 'six') for (let i = 0; i < 6; i++) L.onArrow(near, { crit: false, charged: false, x: near.x, y: near.box.centerY, dir: 1 });
    if (act === 'arrowkill') { fell('proj'); L.onArrow(near, { crit: false, charged: false, x: near.x, y: near.box.centerY, dir: 1 }); }
    await new Promise((r) => setTimeout(r, 1800));
    const hp1 = others.reduce((n, f) => n + (f.alive ? f.hp ?? 0 : 0), 0);
    return { on, fired: (L.tally[id] ?? 0) - t0, hurt: Math.round(hp0 - hp1), active: [...L.on] };
  }, { hero, id, act });

  const ELIOR = [['thunder', 'crit'], ['pillar', 'heavy'], ['gideon', 'ender'], ['whirlwind', 'chain'], ['brimstone', 'kill'], ['jericho', 'parry'], ['chariot', 'dodge'], ['samson', 'slam']];
  for (const [id, act] of ELIOR) {
    // Fresh foes for each power.
    await E(page, () => { const w = window.__remnant.world; w.loadRoom('groves_of_baal', 'start'); });
    await until(page, () => !window.__remnant.world.transitioning && window.__remnant.world.foes().filter((f) => f.alive).length >= 6);
    await page.waitForTimeout(600);
    const r = await fire('elior', id, act);
    assert.ok(r.on && r.fired > 0 && r.hurt > 0, `Elior's ${id} fires on ${act} and wounds foes (${JSON.stringify(r)})`);
    if (id === 'gideon' || id === 'samson') await page.screenshot({ path: `qa/legend-${id}.png` });
  }
  console.log(`Elior: ${ELIOR.map(([id]) => id).join(', ')} each fire and wound foes`);

  // Only the fighting hero's gear counts: Elior's helm power does nothing while Tirzah fights.
  const swap = await E(page, () => { const w = window.__remnant.world, s = w.save; s.equipment.helm = 'lg_worn'; s.playableHero = 'tirzah'; w.legends.refresh(); return w.legends.has('samson') || w.legends.has('chariot'); });
  assert.equal(swap, false, 'his powers sleep while she fights');

  const TIRZAH = [['falling_star', 'charged'], ['hawk_spirit', 'arrowcrit'], ['arrow_rain', 'six'], ['hawk_split', 'arrowkill'], ['wind_volley', 'dodge'], ['brimstone', 'arrowkill']];
  for (const [id, act] of TIRZAH) {
    await E(page, () => { const w = window.__remnant.world; w.loadRoom('groves_of_baal', 'start'); });
    await until(page, () => !window.__remnant.world.transitioning && window.__remnant.world.foes().filter((f) => f.alive).length >= 6);
    await page.waitForTimeout(600);
    const r = await fire('tirzah', id, act);
    assert.ok(r.on && r.fired > 0 && r.hurt > 0, `Tirzah's ${id} fires on ${act} and wounds foes (${JSON.stringify(r)})`);
  }
  console.log(`Tirzah: ${TIRZAH.map(([id]) => id).join(', ')} each fire and wound foes`);

  // ---- every hero's build counts: Uri and Barak read their own kits' gear
  const fresh = async () => {
    await E(page, () => { const w = window.__remnant.world; w.loadRoom('groves_of_baal', 'start'); });
    await until(page, () => !window.__remnant.world.transitioning && window.__remnant.world.foes().filter((f) => f.alive).length >= 6);
    await page.waitForTimeout(600);
  };
  // As the hero, wearing `id` on his own helm (or none); the room's foes gathered `gap` apart on his right.
  const as = (hero, id, gap = 26) => E(page, ({ hero, id, gap }) => {
    const w = window.__remnant.world, s = w.save, p = w.player;
    p.switchCd = 0; p.state = 'free'; p.switchHero(hero);
    const k = s.kits[hero];
    s.inventory = s.inventory.filter((i) => i.uid !== 'lg_kit');
    if (id) { s.inventory.push({ uid: 'lg_kit', id: 'iron_cap', rarity: 4, plus: 0, affixes: [], legend: id }); k.equipment.helm = 'lg_kit'; } else delete k.equipment.helm;
    w.legends.refresh();
    p.face = 1;
    w.classic.ents.filter((e) => e.isFoe && !e.dying).slice(0, 6).forEach((e, i) => { e.x = p.x + 30 + i * gap; e.y = p.feet; e.vx = 0; e.vy = 0; });
    return { hero: p.hero, on: [...w.legends.on] };
  }, { hero, id, gap });
  const hpOf = () => E(page, () => window.__remnant.world.foes().filter((f) => f.alive).slice(0, 6).reduce((n, f) => n + (f.hp ?? 0), 0));
  const tally = (id) => E(page, (id) => window.__remnant.world.legends.tally[id] ?? 0, id);

  // A power of Elior's kind on Barak's own helm acts for Barak; Elior's own helm sleeps while Barak fights.
  await fresh();
  await E(page, () => { const s = window.__remnant.world.save; s.inventory.push({ uid: 'lg_his', id: 'iron_cap', rarity: 4, plus: 0, affixes: [], legend: 'samson' }); s.equipment.helm = 'lg_his'; });
  const worn = await as('barak', 'pillar');
  assert.ok(worn.hero === 'barak' && worn.on.includes('pillar') && !worn.on.includes('samson'), `Barak's own gear's power acts, Elior's sleeps (${JSON.stringify(worn)})`);
  const p0 = await tally('pillar'), h0 = await hpOf();
  await E(page, () => window.__remnant.world.player.startBarak('burst'));
  await page.waitForTimeout(1200);
  const p1 = await tally('pillar'), h1 = await hpOf();
  assert.ok(p1 > p0 && h1 < h0, `the Pillar of Fire on Barak's helm rises from his Arc Burst (${p0} → ${p1}, foes ${h0} → ${h1})`);
  console.log("Barak: a power on his own gear acts for him (the Pillar from his Arc Burst); Elior's helm sleeps");

  // Barak's own: the Returning Bolt from a real Chain Lightning, the Field of Static from a real Thunder Drop.
  await fresh();
  const arc = await as('barak', 'returning_arc', 40);
  assert.ok(arc.on.includes('returning_arc'), `the Returning Bolt is worn (${JSON.stringify(arc)})`);
  const r0 = await tally('returning_arc');
  await E(page, () => window.__remnant.world.player.startBarak('chain'));
  await page.waitForTimeout(700);
  assert.ok((await tally('returning_arc')) > r0, 'Chain Lightning leapt back to its first foe');
  await fresh();
  await as('barak', 'static_field', 14);
  const s0 = await tally('static_field');
  await E(page, () => window.__remnant.world.player.startBarak('drop'));
  await page.waitForTimeout(300);
  const fieldHp = await hpOf();
  await page.waitForTimeout(1800);
  const fieldHp2 = await hpOf();
  assert.ok((await tally('static_field')) > s0 && fieldHp2 < fieldHp, `the Thunder Drop left a field of static that kept shocking (${fieldHp} → ${fieldHp2})`);
  console.log(`Barak's own: the Returning Bolt, the Field of Static (${Math.round(fieldHp - fieldHp2)} after the drop)`);

  // Uri's own: Coals of Juniper from a real Combust, and the Kindled Heart's slower cooling with a floor at Warm.
  await fresh();
  await as('uri', 'coals', 18);
  const c0 = await tally('coals');
  await E(page, () => { const w = window.__remnant.world, f = w.foes().find((o) => o.alive); w.player.flame.combust(f); });
  assert.ok((await tally('coals')) > c0, "Uri's Combust left the Coals of Juniper");
  await fresh();
  await as('uri', 'coals', 18);
  const coalHp = await hpOf();
  await E(page, () => { const w = window.__remnant.world, f = w.foes().find((o) => o.alive); w.legends.onCombust(f.x, f.box.bottom); });
  await page.waitForTimeout(1500);
  assert.ok((await hpOf()) < coalHp, 'the coals burn the foes standing in them');
  // Cooling from 42 with no foe near: plain, it falls through Warm; kindled, it cools and then holds at Warm.
  const cool = async (id) => {
    await as('uri', id);
    return E(page, async () => {
      const w = window.__remnant.world, k = w.player.flame;
      w.classic.ents.filter((e) => e.isFoe).forEach((e) => { e.x = 4000; });
      k.heat = 42; k.heatRest = 10;
      for (let i = 0; i < 80 && k.heat >= 30; i++) await new Promise((r) => setTimeout(r, 100));
      return k.heat;
    });
  };
  const plain = await cool(null), kindled = await cool('kindled');
  assert.ok(plain < 35 && kindled >= 35 && kindled < 42, `Kindled Heart: Heat cools to Warm (${kindled.toFixed(1)}) and holds where it would have fallen through (${plain.toFixed(1)})`);
  console.log(`Uri's own: Coals of Juniper from his Combust; Kindled Heart keeps him Warm (${plain.toFixed(0)} → ${kindled.toFixed(0)})`);

  // Drops roll for the hero in play: Elior's kinds of gear carry Barak's powers (or Brimstone) while he fights; the
  // Chronicle's legendary piece rolls for a hero the player uses.
  const rolls = await E(page, () => {
    const w = window.__remnant.world, s = w.save, p = w.player;
    p.switchCd = 0; p.state = 'free'; p.switchHero('barak');
    const seen = new Set();
    for (let i = 0; i < 1500; i++) { const l = w.gearDrop(true); if (l.legend) seen.add(l.legend); }
    const day = new Set(), inv = s.inventory.length;
    for (let i = 0; i < 60; i++) window.__remnant.day.giveLegend(s, Math.random);
    for (const it of s.inventory.splice(inv)) day.add(it.legend);
    return { seen: [...seen], day: [...day] };
  });
  const barakSet = ['returning_arc', 'static_field', 'brimstone'];
  assert.ok(rolls.seen.some((k) => k === 'returning_arc' || k === 'static_field'), `Barak's powers drop while he fights (${rolls.seen})`);
  // (Her share of the drops is her own gear, with her powers.)
  assert.ok(rolls.seen.every((k) => barakSet.includes(k) || ['hawk_split', 'falling_star', 'arrow_rain', 'hawk_spirit', 'wind_volley'].includes(k)), `none of Elior's or Uri's drop for him (${rolls.seen})`);
  assert.ok(rolls.day.some((k) => k === 'returning_arc' || k === 'static_field'), `the Chronicle's legendary can be Barak's (${rolls.day})`);
  console.log(`Drops for Barak: ${rolls.seen.join(', ')}; the Chronicle's: ${rolls.day.join(', ')}`);

  // ---- the melee Psalms ride every hero's blows
  await fresh();
  const ps = await E(page, async () => {
    const w = window.__remnant.world, s = w.save, P = window.__remnant.psalms, p = w.player, T = P.tally;
    for (const n of [1, 2, 3, 4]) if (!s.keyItems.includes(`psalter_${n}`)) s.keyItems.push(`psalter_${n}`);
    for (const b of ['idol', 'locust_king', 'weigher', 'beast_monarch']) P.grantForBoss(s, b);
    s.psalms.worn = [];
    for (const id of ['broken_idol', 'swarm', 'balance']) P.wear(s, id);
    w.refreshStats();
    const t0 = { ...T };
    // Uri: a heavy blow of his fire breaks guards faster; a marked foe takes the Hunt's share; a readied crit is spent.
    p.switchCd = 0; p.state = 'free'; p.switchHero('uri');
    const foes = w.foes().filter((f) => f.alive);
    const f = foes.find((o) => !['knight', 'undying', 'bulwark'].includes(o.kind)) ?? foes[0];
    (f.e ?? f).psalmMarkT = p.clock + 4;
    p.psalmCrits = 2;
    const ce0 = s.ce = 0;
    p.flame.strike(f, 1, 1, 1, true);
    const uri = { idol: T.idol - t0.idol, hunt: T.hunt - t0.hunt, refiner: T.refiner - t0.refiner, balance: T.balance - t0.balance, crits: p.psalmCrits, ce: s.ce - ce0 };
    // Barak: the Arc Burst, the Spark String's third blow, strikes twice under the Swarm.
    p.switchCd = 0; p.state = 'free'; p.switchHero('barak');
    p.face = 1;
    w.classic.ents.filter((e) => e.isFoe && !e.dying).slice(0, 4).forEach((e, i) => { e.x = p.x + 24 + i * 10; e.y = p.feet; e.vx = 0; });
    const t1 = { ...T };
    p.startBarak('burst');
    for (let i = 0; i < 30 && T.swarm === t1.swarm; i++) await new Promise((r) => setTimeout(r, 100));
    const barak = { swarm: T.swarm - t1.swarm, idol: T.idol - t1.idol };
    // Tirzah: her dagger's kick is the third of her string.
    p.switchCd = 0; p.state = 'free'; p.switchHero('tirzah');
    w.classic.ents.filter((e) => e.isFoe && !e.dying).slice(0, 4).forEach((e, i) => { e.x = p.x + 16 + i * 6; e.y = p.feet; e.vx = 0; });
    const t2 = { ...T };
    p.bow.dagger = 3; p.bow.daggerStrike({ mul: 1, stagger: 1, kx: 60, ky: -40, poise: 20 });
    const tirzah = { swarm: T.swarm - t2.swarm, idol: T.idol - t2.idol };
    p.switchCd = 0; p.state = 'free'; p.switchHero('elior');
    return { uri, barak, tirzah };
  });
  assert.ok(ps.uri.idol > 0 && ps.uri.hunt > 0 && ps.uri.refiner > 0 && ps.uri.crits === 1 && ps.uri.balance > 0 && ps.uri.ce >= 6, `the Broken Idol, the Hunt, the Refiner and the Balance ride Uri's fire (${JSON.stringify(ps.uri)})`);
  assert.ok(ps.barak.swarm > 0 && ps.barak.idol > 0, `the Swarm strikes Barak's Arc Burst twice, and the Broken Idol rides it (${JSON.stringify(ps.barak)})`);
  assert.ok(ps.tirzah.swarm > 0 && ps.tirzah.idol > 0, `the Swarm and the Broken Idol ride Tirzah's kick (${JSON.stringify(ps.tirzah)})`);
  console.log(`Psalms: on Uri's fire ${JSON.stringify(ps.uri)}, Barak's Arc Burst ${JSON.stringify(ps.barak)}, Tirzah's kick ${JSON.stringify(ps.tirzah)}`);

  // The stat Psalms are every hero's: the Bucklers raise Barak's health as they raise Elior's.
  const buck = await E(page, () => {
    const w = window.__remnant.world, s = w.save, P = window.__remnant.psalms, p = w.player;
    p.switchCd = 0; p.state = 'free'; p.switchHero('barak');
    s.psalms.worn = []; w.refreshStats();
    const before = w.d.maxHp;
    P.grantForBoss(s, 'meshech_tubal'); P.wear(s, 'bucklers'); w.refreshStats();
    const after = w.d.maxHp;
    P.takeOff(s, 'bucklers'); w.refreshStats();
    return { before, after };
  });
  assert.ok(buck.after > buck.before * 1.1, `the Psalm of the Bucklers raises Barak's health too (${JSON.stringify(buck)})`);

  // The Psalms page dims what does nothing for the hero in play: the Echoes' Psalms for Uri, nothing for Barak.
  const dim = async (hero) => {
    await E(page, (hero) => { const w = window.__remnant.world, p = w.player; p.switchCd = 0; p.state = 'free'; p.switchHero(hero); window.__remnant.G.ui.openMenu('psalms'); }, hero);
    await until(page, () => !!document.querySelector('[data-k="psalm_banner"]'));
    const r = await E(page, () => Object.fromEntries([...document.querySelectorAll('[data-k^="psalm_"]')].map((el) => [el.dataset.k.slice(6), el.dataset.idle === '1'])));
    await page.screenshot({ path: `qa/legend-psalms-${hero}.png` });
    await page.keyboard.press('Escape');
    await until(page, () => !document.querySelector('#ui .menu'));
    return r;
  };
  const uriDim = await dim('uri'), barakDim = await dim('barak');
  assert.ok(uriDim.banner && uriDim.cleansing && uriDim.watch && !uriDim.broken_idol && !uriDim.open_gate, `Uri's page dims the Echoes' Psalms and the partner's, not the others (${JSON.stringify(uriDim)})`);
  assert.ok(Object.values(barakDim).every((v) => !v), `nothing is dimmed for Barak (${JSON.stringify(barakDim)})`);
  console.log('Psalms page: dims the Banner, the Cleansing and the Watch for Uri; nothing for Barak');
  await E(page, () => { const w = window.__remnant.world, p = w.player; p.switchCd = 0; p.state = 'free'; p.switchHero('elior'); });

  // ---- the Codex: breaking a piece down teaches its power; Dov imprints it onto another
  await E(page, () => {
    const w = window.__remnant.world, s = w.save;
    clearInterval(window.__god);
    s.playableHero = 'elior';
    w.loadRoom('groves_of_baal', 'start');
    s.codex = [];
    Object.assign(s, { silver: 50000 }); s.materials.relic_dust = 20;
    s.inventory.push({ uid: 'lg_old', id: 'chain_hauberk', rarity: 4, plus: 0, affixes: [], legend: 'thunder' });
    s.inventory.push({ uid: 'lg_new', id: 'greaves', rarity: 2, plus: 0, affixes: [] });
  });
  await until(page, () => !window.__remnant.world.transitioning);
  await E(page, () => window.__remnant.G.ui.openShop('smith'));
  await click(page, 'shop_imprint');
  assert.ok(await E(page, () => !!document.querySelector('[data-k="codex_empty"]')), 'the Codex starts empty');
  await click(page, 'shop_dismantle');
  await click(page, 'dis_lg_old');
  await click(page, 'dis_lg_old');
  assert.deepEqual(await E(page, () => window.__remnant.world.save.codex), ['thunder'], 'dismantling it wrote Voice of Thunder in the Codex');
  await click(page, 'shop_imprint');
  const cost = await E(page, () => { const s = window.__remnant.world.save; return { silver: s.silver, shards: s.materials.relic_dust }; });
  await click(page, 'imp_lg_new');
  await click(page, 'imp_lg_new');
  const after = await E(page, () => { const s = window.__remnant.world.save; return { legend: s.inventory.find((i) => i.uid === 'lg_new')?.legend, silver: s.silver, shards: s.materials.relic_dust }; });
  assert.ok(after.legend === 'thunder' && after.silver < cost.silver && after.shards < cost.shards, `Dov imprinted it, for silver and shards (${JSON.stringify({ cost, after })})`);
  await page.screenshot({ path: 'qa/legend-imprint.png' });
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  console.log(`Codex: dismantled → learned; imprinted onto greaves for ${cost.silver - after.silver} silver and ${cost.shards - after.shards} shards`);

  // ---- the card names the power, and the save keeps it
  const kept = await E(page, () => { const w = window.__remnant.world; w.persist(); const raw = Object.keys(localStorage).map((k) => localStorage.getItem(k)).join(''); return raw.includes('"legend":"thunder"') && raw.includes('"codex"'); });
  assert.ok(kept, 'the power and the Codex are saved');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser legends: all checks passed');
} finally {
  await browser.close();
  close();
}
