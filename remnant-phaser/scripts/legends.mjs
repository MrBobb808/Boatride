// Legendary Powers (shared game/legendary.ts, effects in src/game/legends.ts): a boss always leaves a legendary
// piece with its pillar of light and name card, elites often do; every power on worn gear fires from its hook and
// wounds foes (Elior's eight, Tirzah's six); only the fighting hero's gear counts; breaking a piece down writes its
// power into the Codex, and Dov imprints a learned power onto another piece. Every hero's build counts: a power on
// Barak's own gear acts for Barak, Uri's and Barak's own powers (Coals of Juniper, Kindled Heart, the Returning Bolt,
// the Field of Static) work from their real moves, drops and the Chronicle's pieces roll for the hero in play, the
// melee Psalms ride Uri's fire, Barak's lightning and Tirzah's dagger (src/game/psalmBlows.ts), and the Psalms page
// dims the ones that do nothing for the hero in play. Ranks (shared game/legendRanks.ts): a further piece of a learned
// power broken down takes it to rank II, then III; a sale bought back and a piece Dov imprinted teach nothing more; the
// rank reaches the piece already worn; each power's damage at each rank is measured on a row of six (rank III under half
// as much again as rank I); rank III's changes work (the Chariot's road slows a real foe, the swords cut an arrow down,
// the coals keep Uri's Heat, the field draws foes in); drops lean to the power that can still deepen; the item card, the
// Codex page and the drop's banner say the rank and what the next one gives. Run after `npm run build`.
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

  // ---- what each rank is worth: the same hook on the same six foes, the powers' own clock stepped for nine seconds
  const measure = (hero, id, act, rank) => E(page, ({ hero, id, act, rank }) => {
    const w = window.__remnant.world, s = w.save, p = w.player, L = w.legends;
    if (p.hero !== hero) { p.switchCd = 0; p.state = 'free'; p.switchHero(hero); }
    s.inventory = s.inventory.filter((i) => i.uid !== 'lg_rank');
    s.inventory.push({ uid: 'lg_rank', id: hero === 'tirzah' ? 'hood_wool' : 'iron_cap', rarity: 4, plus: 0, affixes: [], legend: id });
    (hero === 'elior' ? s.equipment : hero === 'tirzah' ? s.archer.equipment : s.kits[hero].equipment)[hero === 'tirzah' ? 'hood' : 'helm'] = 'lg_rank';
    s.codex = [id]; s.codexRank = rank > 1 ? { [id]: rank } : {};
    L.clear(); L.refresh();
    let total = 0, inward = 0, thrown = 0, seed = 7;
    const mid = p.x, random = Math.random, power = w.player.power;
    Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    // A round thousand of power, so no blow is lost to rounding.
    p.power = () => 1000;
    const foe = (dx) => { const x = p.x + dx; return { x, alive: true, removed: false, box: { left: x - 8, right: x + 8, top: p.feet - 40, bottom: p.feet, centerX: x, centerY: p.feet - 20, width: 16, height: 40 }, hit(d, dir, f, c, o) { total += d; if (o?.kx) { thrown++; if (o.kx * (mid - x) > 0) inward++; } return true; } }; };
    const foes = [-90, -54, -18, 18, 54, 90].map(foe), f = foes[3], blow = { crit: false, heavy: false, ender: false };
    const before = { ...L.tally }, rank0 = L.rank(id);
    w.foes = () => foes;
    L.thunderCd = L.pillarCd = 0; L.chainT = 0; L.arrows = 0; L.brimBudget = 4; L.swordA = 0; L.brimT = 0;
    if (act === 'crit') L.onHit(f, { ...blow, crit: true });
    if (act === 'heavy') L.onHit(f, { ...blow, heavy: true });
    if (act === 'ender') L.onHit(f, { ...blow, ender: true });
    if (act === 'chain') for (let i = 0; i < 8; i++) L.onHit(f, blow);
    if (act === 'kill') { f.alive = false; L.kill(f); }
    if (act === 'parry') L.onParry();
    if (act === 'dodge') L.onDodge();
    if (act === 'slam') L.onSlam(p.x, p.feet);
    if (act === 'charged') L.onArrow(f, { crit: false, charged: true, x: f.x, y: f.box.centerY, dir: 1 });
    if (act === 'arrowcrit') L.onArrow(f, { crit: true, charged: false, x: f.x, y: f.box.centerY, dir: 1 });
    if (act === 'six') for (let i = 0; i < 6; i++) L.onArrow(f, { crit: false, charged: false, x: f.x, y: f.box.centerY, dir: 1 });
    if (act === 'arrowkill') { f.alive = false; L.onArrow(f, { crit: false, charged: false, x: f.x, y: f.box.centerY, dir: 1 }); }
    if (act === 'combust') L.onCombust(f.x, p.feet);
    if (act === 'leap') L.onChain(foes[2], foes[5]);
    if (act === 'drop') L.onDrop(p.x, p.feet);
    for (let i = 0; i < 540; i++) L.update(1 / 60);
    Math.random = random; p.power = power; delete p.power; delete w.foes; L.clear();
    const extra = Object.keys(L.tally).filter((k) => k !== id && L.tally[k] !== (before[k] ?? 0));
    return { total, rank: rank0, extra, inward: thrown ? inward / thrown : 0 };
  }, { hero, id, act, rank });
  const POWERS = [...ELIOR.map(([id, act]) => ['elior', id, act]), ...TIRZAH.filter(([id]) => id !== 'brimstone').map(([id, act]) => ['tirzah', id, act]), ['uri', 'coals', 'combust'], ['barak', 'returning_arc', 'leap'], ['barak', 'static_field', 'drop']];
  const table = [];
  for (const [hero, id, act] of POWERS) {
    const [one, two, three] = [await measure(hero, id, act, 1), await measure(hero, id, act, 2), await measure(hero, id, act, 3)];
    const x2 = two.total / one.total, x3 = three.total / one.total;
    table.push([id, x2, x3, one, two, three]);
  }
  console.log(`Ranks, damage on a row of six beside rank I: ${table.map(([id, a, b]) => `${id} ×${a.toFixed(2)} ×${b.toFixed(2)}`).join(', ')}; at rank III ×${(table.reduce((n, r) => n + r[2], 0) / table.length).toFixed(2)} on average`);
  for (const [id, x2, x3, one, two, three] of table) {
    assert.deepEqual([one.rank, two.rank, three.rank], [1, 2, 3], `${id} is worn at each rank`);
    assert.ok(one.total > 0 && Math.abs(x2 - 1.15) < 0.02, `${id}: rank II is a modest number (×${x2.toFixed(3)})`);
    assert.ok(x3 >= x2 - 0.001 && x3 < 1.5, `${id}: rank III stays modest (×${x3.toFixed(3)})`);
    if (id === 'thunder' || id === 'pillar' || id === 'falling_star') assert.ok(three.extra.length === 1 && !two.extra.length, `${id}: rank III's own strikes, at rank III only (${two.extra} / ${three.extra})`);
    if (id === 'static_field') assert.ok(three.inward === 1 && two.inward === 0, `rank III draws every foe in to the field's middle; rank II pushes them out (${two.inward} / ${three.inward})`);
  }

  // The Kindled Heart cools slower by rank, and at rank III Uri's coals keep his Heat while he stands by them.
  const heat = async (id, rank, coals) => {
    await as('uri', id);
    return E(page, ({ id, rank, coals }) => {
      const w = window.__remnant.world, s = w.save, L = w.legends, p = w.player, k = p.flame;
      s.codex = [id]; s.codexRank = rank > 1 ? { [id]: rank } : {}; L.clear(); L.refresh();
      w.foes = () => [];
      if (coals) L.onCombust(p.x + coals[0], p.feet + coals[1]);
      k.heat = 90; k.heatRest = 10;
      for (let i = 0; i < 60; i++) k.update(1 / 60);
      delete w.foes; L.clear();
      return 90 - k.heat;
    }, { id, rank, coals });
  };
  const cools = [await heat('kindled', 1), await heat('kindled', 2), await heat('kindled', 3)];
  assert.ok(cools[0] > 0 && Math.abs(cools[1] / cools[0] - 0.8) < 0.02 && Math.abs(cools[2] / cools[0] - 2 / 3) < 0.02, `the Kindled Heart cools slower at each rank (${cools.map((v) => v.toFixed(2))} a second)`);
  // Beside them at II, beside them at III, none laid, laid a few steps off, laid on a ledge above.
  const keep = [await heat('coals', 2, [0, 0]), await heat('coals', 3, [0, 0]), await heat('coals', 3), await heat('coals', 3, [120, 0]), await heat('coals', 3, [0, -60])];
  assert.ok(keep[1] === 0 && keep.every((v, i) => i === 1 || (v > 0 && Math.abs(v - keep[0]) < 0.01)), `rank III's coals keep his Heat, only beside them (lost ${keep.map((v) => v.toFixed(2))})`);
  console.log(`Uri: the Kindled Heart cools ${cools.map((v) => v.toFixed(2)).join(' → ')} a second; his coals at rank III keep his Heat (${keep[0].toFixed(2)} lost at II, ${keep[1]} at III)`);

  // The Voice of Thunder's last burst at rank III staggers a foe; a boss alone, on whom every proc ends, takes the wound
  // and no poise from it.
  await E(page, () => { const w = window.__remnant.world; w.player.switchCd = 0; w.player.state = 'free'; w.player.switchHero('elior'); window.wasRoom = w.room.id; w.loadRoom('marshal_throne', 'start'); });
  await E(page, () => { const w = window.__remnant.world, t = w.triggers.find((t) => t.id.endsWith('_start')); w.player.placeAt(t.r.centerX, t.r.bottom, 1); });
  await until(page, () => ['idle', 'attack'].includes(window.__remnant.world.cboss?.state), null, 90000);
  const last = await E(page, () => {
    const w = window.__remnant.world, s = w.save, L = w.legends, b = w.cboss;
    s.inventory = s.inventory.filter((i) => i.uid !== 'lg_rank');
    s.inventory.push({ uid: 'lg_rank', id: 'iron_cap', rarity: 4, plus: 0, affixes: [], legend: 'thunder' }); s.equipment.helm = 'lg_rank';
    b.hp = b.maxHp = 1e7;
    const proc = (rank, e) => {
      s.codex = ['thunder']; s.codexRank = rank > 1 ? { thunder: rank } : {}; L.clear(); L.refresh(); L.thunderCd = 0;
      const f = w.foes().find((o) => (o.e ?? o) === e), was = { hp: e.hp, poise: e.poise, foes: w.foes };
      w.foes = () => [f];
      L.onHit(f, { crit: true, heavy: false, ender: false });
      delete w.foes;
      return { wound: was.hp - e.hp, poise: was.poise - e.poise };
    };
    const boss = [proc(1, b), proc(3, b)];
    const husk = w.classic.spawnEnemy('husk', w.player.x + 80, w.player.feet); husk.hp = husk.maxHp = 1e7; husk.poise = 100;
    return { boss, husk: proc(3, husk), state: b.state };
  });
  assert.ok(last.boss[0].wound === 0 && last.boss[1].wound > 0 && last.boss[1].poise === 0, `a lone boss is wounded by the last burst, and keeps its poise (${JSON.stringify(last)})`);
  assert.ok(last.husk.poise >= 30, `a foe is staggered by it (${JSON.stringify(last.husk)})`);
  console.log(`Rank III's last burst: ${last.husk.poise} poise off a husk, none off the Crimson Marshal`);

  // The Chariot's road, from a real dodge past real foes: at rank III who stands on it moves and strikes slower.
  const road = async (rank) => {
    await fresh();
    return E(page, async (rank) => {
      const w = window.__remnant.world, s = w.save, p = w.player, L = w.legends;
      if (p.hero !== 'elior') { p.switchCd = 0; p.state = 'free'; p.switchHero('elior'); }
      s.inventory = s.inventory.filter((i) => i.uid !== 'lg_rank');
      s.inventory.push({ uid: 'lg_rank', id: 'iron_cap', rarity: 4, plus: 0, affixes: [], legend: 'chariot' }); s.equipment.helm = 'lg_rank';
      s.codex = ['chariot']; s.codexRank = rank > 1 ? { chariot: rank } : {}; L.refresh();
      const es = w.classic.ents.filter((e) => e.isFoe && !e.dying).slice(0, 6);
      for (const e of es) { e.hp = e.maxHp = 1e7; e.x = p.x + p.face * 30; e.y = p.feet; e.vx = 0; }
      p.startDodge();
      let e;
      for (let i = 0; i < 40 && !(e = es.find((o) => o.hp < o.maxHp && o.chill > 0)); i++) await new Promise((r) => setTimeout(r, 50));
      const burned = es.some((o) => o.hp < o.maxHp);
      if (!e) return { burned, slowed: false };
      const st = e.st; e.update(0.01);
      return { burned, slowed: true, pace: (e.st - st) / 0.01 };
    }, rank);
  };
  const r2 = await road(2), r3 = await road(3);
  assert.ok(r2.burned && !r2.slowed, `rank II's road burns and does not slow (${JSON.stringify(r2)})`);
  assert.ok(r3.burned && r3.slowed && r3.pace > 0.4 && r3.pace < 0.7, `rank III's road slows who crosses it to about half pace (${JSON.stringify(r3)})`);

  // Gideon's swords cut an arrow out of the air at rank III.
  const cut = async (rank) => E(page, (rank) => {
    const w = window.__remnant.world, s = w.save, p = w.player, L = w.legends;
    s.inventory.find((i) => i.uid === 'lg_rank').legend = 'gideon'; s.codex = ['gideon']; s.codexRank = rank > 1 ? { gideon: rank } : {}; L.clear(); L.refresh();
    if (p.dead) return 'the hero is down';
    const f = w.foes()[0], shot = { x: p.x + 38, y: p.feet - 26, w: 8, h: 3, remove: false };
    w.enemyShots = () => [shot];
    L.onHit(f, { crit: false, heavy: false, ender: true });
    for (let i = 0; i < 90; i++) L.update(1 / 60);
    delete w.enemyShots; L.clear();
    return shot.remove;
  }, rank);
  assert.deepEqual([await cut(2), await cut(3)], [false, true], 'a sword cuts an arrow down at rank III, not at II');
  console.log(`Rank III: the Chariot's road slows a real foe to ${(r3.pace * 100).toFixed(0)}% pace; the swords cut an arrow down`);

  // With every power learned, drops lean toward the one that can still deepen.
  const lean = await E(page, () => {
    const w = window.__remnant.world, s = w.save, all = ['chariot', 'thunder', 'jericho', 'gideon', 'samson', 'pillar', 'whirlwind', 'brimstone'];
    s.codex = [...all]; s.codexRank = Object.fromEntries(all.filter((k) => k !== 'pillar').map((k) => [k, 3]));
    let n = 0, hit = 0;
    for (let i = 0; i < 4000; i++) { const l = w.gearDrop(true).legend; if (all.includes(l) && l !== 'brimstone') { n++; if (l === 'pillar') hit++; } }
    return hit / n;
  });
  assert.ok(lean > 0.6 && lean < 0.9, `most drops carry the one power left to deepen (${lean.toFixed(2)})`);
  console.log(`Drops lean to the power that can still deepen: ${(lean * 100).toFixed(0)}% of Elior's`);

  // ---- the Codex: breaking a piece down teaches its power; Dov imprints it onto another
  await E(page, () => {
    const w = window.__remnant.world, s = w.save;
    clearInterval(window.__god);
    s.playableHero = 'elior';
    w.loadRoom('groves_of_baal', 'start');
    s.codex = []; s.codexRank = {}; s.inventory = s.inventory.filter((i) => !i.legend); delete s.equipment.helm;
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
  await click(page, 'dis_go');
  await click(page, 'dis_go');
  assert.deepEqual(await E(page, () => window.__remnant.world.save.codex), ['thunder'], 'dismantling it wrote Voice of Thunder in the Codex');
  await click(page, 'shop_imprint');
  const cost = await E(page, () => { const s = window.__remnant.world.save; return { silver: s.silver, shards: s.materials.relic_dust }; });
  await click(page, 'imprint_piece');
  await click(page, 'onto_lg_new');
  await click(page, 'imp_lg_new');
  await click(page, 'imp_lg_new');
  const after = await E(page, () => { const s = window.__remnant.world.save; return { legend: s.inventory.find((i) => i.uid === 'lg_new')?.legend, silver: s.silver, shards: s.materials.relic_dust }; });
  assert.ok(after.legend === 'thunder' && after.silver < cost.silver && after.shards < cost.shards, `Dov imprinted it, for silver and shards (${JSON.stringify({ cost, after })})`);
  await page.screenshot({ path: 'qa/legend-imprint.png' });
  // ---- the ladder: the imprinted piece has nothing more to teach; each found one takes the power a rank deeper
  const codex = () => E(page, () => { const s = window.__remnant.world.save; return [s.codexRank?.thunder ?? 1, s.codex.filter((k) => k === 'thunder').length]; });
  const breakDown = async (uid) => { await click(page, `dis_${uid}`); await click(page, 'dis_go'); await click(page, 'dis_go'); };
  await E(page, () => { const w = window.__remnant.world, s = w.save; for (const [uid, id] of [['lg_2', 'iron_cap'], ['lg_3', 'chain_hauberk'], ['lg_4', 'chain_hauberk'], ['lg_worn2', 'iron_cap']]) s.inventory.push({ uid, id, rarity: 4, plus: 0, affixes: [], legend: 'thunder' }); s.equipment.helm = 'lg_worn2'; w.legends.refresh(); });
  const ranks = [await E(page, () => window.__remnant.world.legends.rank('thunder'))];
  await click(page, 'shop_dismantle');
  await click(page, 'dis_lg_2');
  assert.match(await E(page, () => document.querySelector('[data-k="teach_lg_2"]').textContent), /rank II: \+15% damage/, 'the piece says what breaking it down gives');
  await click(page, 'dis_lg_2');
  await breakDown('lg_new');
  assert.deepEqual(await codex(), [1, 1], 'the piece Dov imprinted taught nothing more');
  for (const uid of ['lg_2', 'lg_3']) { await breakDown(uid); ranks.push(await E(page, () => { const w = window.__remnant.world; w.legends.refresh(); return w.legends.rank('thunder'); })); }
  assert.deepEqual(ranks, [1, 2, 3], `each piece broken down deepened it, on the helm already worn (${ranks})`);
  await click(page, 'dis_lg_4');
  assert.match(await E(page, () => document.querySelector('[data-k="teach_lg_4"]').textContent), /at rank III, its deepest/);
  await click(page, 'dis_lg_4');
  await breakDown('lg_4');
  assert.deepEqual(await codex(), [3, 1], 'rank III is as deep as it goes');
  // Dov's Imprint tab shows the rank.
  await click(page, 'shop_imprint');
  assert.equal(await E(page, () => document.querySelector('[data-k="rank_thunder"]').dataset.rank), '3', 'the Imprint tab shows rank III');
  assert.match(await E(page, () => document.querySelector('[data-k="codex_thunder"]').textContent), /Voice of Thunder.*Rank III/);
  await page.screenshot({ path: 'qa/legend-rank-imprint.png' });
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  console.log(`Codex: dismantled → learned; imprinted onto greaves for ${cost.silver - after.silver} silver and ${cost.shards - after.shards} shards`);

  // ---- a sale bought back does not teach twice
  await E(page, () => { window.__remnant.world.save.inventory.push({ uid: 'lg_back', id: 'chain_hauberk', rarity: 4, plus: 0, affixes: [], legend: 'jericho' }); window.__remnant.G.ui.openShop('merchant'); });
  await click(page, 'shop_sell');
  for (const step of ['sell_lg_back', 'sell_go', 'sell_go', 'part_back', 'back_go', 'part_all', 'sell_lg_back', 'sell_go', 'sell_go']) await click(page, step);
  const back = await E(page, () => { const s = window.__remnant.world.save; return [s.codex.includes('jericho'), s.codexRank.jericho ?? 1, s.inventory.some((i) => i.uid === 'lg_back')]; });
  assert.deepEqual(back, [true, 1, false], `sold, bought back and sold again, it is still at rank I (${back})`);
  await page.getByRole('button', { name: 'Leave', exact: true }).click();

  // ---- the item card, the Codex page and the drop's banner say the rank and what the next gives
  const said = await E(page, async () => {
    const { world: w, G } = window.__remnant;
    G.ui.openMenu('equipment');
    // (A press in the same instant as the menu opens is the press that opened it, and is dropped.)
    await new Promise((r) => setTimeout(r, 250));
    document.querySelector('[data-k="slot_helm"]').click();
    document.querySelector('[data-k="gear_details"]').click();
    const card = document.querySelector('[data-k="legend_line"]').textContent;
    await new Promise((r) => setTimeout(r, 250));
    document.querySelector('[data-k="gear_card_close"]').click();
    G.ui.openMenu('codex');
    const count = document.querySelector('[data-k="codex_count"]').textContent, read = async (id) => { await new Promise((r) => setTimeout(r, 60)); document.querySelector(`[data-k="power_${id}"]`).click(); return document.querySelector(`[data-k="rank_${id}"]`).textContent; }, jericho = await read('jericho'), gideon = await read('gideon');
    await new Promise((r) => setTimeout(r, 200));
    return { card, count, jericho, gideon };
  });
  await page.screenshot({ path: 'qa/legend-codex.png' });
  assert.match(said.card, /rank III/); assert.match(said.card, /leap no further it bursts/);
  assert.match(said.count, /2 of 17 learned, 1 at rank III/);
  assert.match(said.jericho, /Rank I of III.*Rank II.*\+15% damage/); assert.match(said.gideon, /Not yet learned/);
  await page.keyboard.press('Escape');
  await until(page, () => !document.querySelector('#ui .menu'));
  const banner = await E(page, () => { const w = window.__remnant.world; w.legendDropped(w.player.x, w.player.feet - 20, { item: 'iron_cap', legend: 'jericho' }); return [...document.querySelectorAll('#ui .banner > *')].map((t) => t.textContent).join(' | '); });
  assert.match(banner, /^Trumpet of Jericho[^|]* \| .*rank II: \+15% damage/s, `the drop's banner says what breaking it down gives (${banner})`);
  console.log(`Ranks said: card "${said.card.slice(0, 60)}…", Codex "${said.count}", banner "${banner.split('\n').pop()}"`);

  // ---- the card names the power, and the save keeps it
  const kept = await E(page, () => { const w = window.__remnant.world; w.persist(); const raw = Object.keys(localStorage).map((k) => localStorage.getItem(k)).join(''); return raw.includes('"legend":"thunder"') && raw.includes('"codex"') && raw.includes('"codexRank":{"thunder":3'); });
  assert.ok(kept, 'the power, the Codex and its ranks are saved');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser legends: all checks passed');
} finally {
  await browser.close();
  close();
}
