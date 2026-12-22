// What a Wilderness run hides, curses and lends (POLISH_PLAN §22 phase 5). Every Den's elites carry a Mark rolled from
// the seed, and some fights from the second land on hold one more. A cracked wall falls to any hero's own blow and hides
// manna, a vial or a Strand. A well's side door stands open for the first minutes of the run's clock, which stands still
// under a card and while the run waits in the save; whoever is inside is not shut in. The accursed chest gives a
// legendary piece, and until eight foes have fallen each foe's blow bites a third of a whole health deeper, never the
// last of a full one. The second well lends one Legendary Power of three that act for the hero in play, which follows a
// switch of heroes and is on no gear and in no Codex. None of it is paid twice by a run taken up again. Run after
// `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';
import { installWalker, installRoute } from './wild-bot.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [], HEROES = ['elior', 'tirzah', 'uri', 'barak'];
try {
  const context = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript(() => { if (!localStorage.getItem('remnant-phaser.settings.v1')) localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ quality: 'low', coach: false })); });
  const E = (fn, arg) => page.evaluate(fn, arg);
  /** Load the game and take its clock: from here every frame is stepped by hand, a sixtieth of a second each. */
  const open = async (fresh) => {
    await page.goto(base + `?debug&nostory&autostart&fixedstep${fresh ? '&fresh' : ''}`);
    await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && !window.__remnant.world.transitioning, null, { timeout: 60000 });
    await E(installWalker);
    await installRoute(page);
    await E(() => {
      const r = window.__remnant, w = r.world, W = r.wilds;
      window.foes = () => w.classic.ents.filter((e) => e.isFoe && e.kind && !e.remove && !e.dying);
      window.alone = () => { for (const e of window.foes()) e.remove = true; };
      window.enter = (id) => { w.goTo(id, 'left'); window.step(40); w.player.hp = w.player.maxHp; };
      window.begin = (seed, o) => { if (W.state()) { w.goTo('sanctuary', 'start'); window.step(60); } W.start(seed, o); window.step(60); return W.state(); };
      window.seed = (ok, from = 1) => { for (let s = from; ; s++) { const p = W.plan(s, 'q_'); if (ok(p, s)) return s; } };
      window.fell = (n = 99) => { for (const e of window.foes().slice(0, n)) for (let k = 0; k < 2 && !e.dying; k++) { e.invuln = 0; e.takeHit({ dmg: 1e9, poise: 0, kx: 0, ky: 0, dir: 0, kind: 'ability', noKnock: true }); } };
      /** Press a card's button by script. A layer lets any press by for its first 150 ms (ui/dom.ts ghostClick). */
      window.tap = (sel) => { if (!document.querySelector(sel)) return false; const t = performance.now(); while (performance.now() - t < 160); document.querySelector(sel).click(); return true; };
      window.gather = () => { for (const d of w.classic.ents.filter((e) => e.loot && !e.remove)) { d.remove = true; w.collect(d.loot); } for (let k = 0; k < 8; k++) { window.step(8); window.tap('[data-k=wild_grade] button:not(:disabled)'); } };
      window.strands = () => { const s = W.state().strands; return s.zeal + s.wisdom + s.endurance; };
      window.press = (b, n = 2) => { w.controls.setTouch(b, true); window.step(n); w.controls.setTouch(b, false); window.step(2); };
      window.hero = (h) => { window.step(60); if (w.player.hero !== h) w.player.switchHero(h); window.step(60); return w.player.hero; };
      window.click = (k) => { const b = window.tap(`[data-k=${k}]`); window.step(4); return b; };
    });
  };
  /** Close the app and take the run up again from the save. */
  const again = async () => { await E(() => window.__remnant.world.persist()); await open(false); await E(() => { window.__remnant.wilds.resume(); window.step(60); }); return E(() => window.__remnant.wilds.state()); };
  await open(true);
  await E(() => { const w = window.__remnant.world; w.save.flags.relic_taken = true; w.save.level = 20; w.refreshStats(); w.player.hp = w.player.maxHp; });

  // ---- Marks: every Den's elites, and an elite more in some fights from the second land; the same for the same seed
  const marks = await E(() => {
    const W = window.__remnant.wilds, dens = [], fights = { first: 0, later: 0, marked: 0 }, pairs = [];
    for (let s = 1; s <= 8; s++) {
      const st = window.begin(s);
      for (const slot of [1, 9]) { const d = st.forks[slot].find((d) => d.stop === 'den'); if (!d) continue; window.enter(d.id); dens.push({ elites: window.foes().filter((e) => e.elite).length, marks: W.state().marks }); if (slot === 9) pairs.push(W.state().marks); }
      fights.first += (window.enter(st.ids[0]), W.state().marks.length);
      for (const i of [4, 8]) { window.enter(st.ids[i]); fights.later++; fights.marked += W.state().marks.length; if (W.state().marks.length > 1) fights.marked += 100; }
    }
    const twice = [1, 2].map(() => { const st = window.begin(5), out = []; for (const id of [st.forks[1][0].id, st.ids[4], st.forks[5][1].id, st.ids[8]]) { window.enter(id); out.push(window.foes().map((e) => `${e.kind}:${e.mark?.id ?? ''}`).join()); } return out.join('|'); });
    return { dens, fights, pairs, same: twice[0] === twice[1] };
  });
  assert.ok(marks.dens.length >= 6 && marks.dens.every((d) => d.elites > 0 && d.marks.length === d.elites) && marks.pairs.every((p) => p[0] !== p[1]), `every elite of a Den carries a Mark, two there never the same (${JSON.stringify(marks.dens)})`);
  assert.ok(marks.fights.first === 0 && marks.fights.marked >= 3 && marks.fights.marked <= 13 && marks.same, `from the second land some fights hold one marked elite, the same for the same seed (${JSON.stringify(marks.fights)})`);
  console.log(`Marks: ${marks.dens.length} Dens all marked; ${marks.fights.marked} of ${marks.fights.later} later fights hold a marked elite, no fight of the first land`);

  // ---- a cracked wall: each hero breaks it with his own Strike; one foe's room hides a thing of each kind
  const walls = [];
  for (const [n, hero] of HEROES.entries()) {
    const kind = ['manna', 'vial', 'strand', 'manna'][n];
    walls.push(await E(({ hero, kind, n }) => {
      const r = window.__remnant, w = r.world, W = r.wilds, seed = window.seed((p) => p.secrets[p.ids[0]]?.kind === kind, 1 + n * 40), out = { kind, played: window.hero(hero) };
      const st = window.begin(seed), d = st.secret; window.alone();
      const s = () => W.state(), solid = (x) => w.tileAt(x, d.y + 1) !== 0;
      out.whole = solid(d.x) && solid(d.x + 1);
      // A blow struck short of it does nothing.
      w.player.placeAt((d.x - 14) * 16, d.feet * 16, -1); window.step(20); for (let k = 0; k < 3; k++) { window.press('attack'); window.step(20); } out.far = solid(d.x);
      w.player.placeAt(d.x * 16 - 12, d.feet * 16, 1); window.step(20);
      const m0 = s().manna, v0 = s().vials, z0 = window.strands();
      for (out.blows = 0; out.blows < 8 && solid(d.x); out.blows++) { window.press('attack'); window.step(40); }
      out.open = !solid(d.x) && !solid(d.x + 1) && solid(d.x + d.w + 1); out.before = s().got.length;
      out.walked = window.walk(() => s().got.length > 0, { max: 600 }).ok;
      out.manna = s().manna - m0; out.vials = s().vials - v0; out.strands = window.strands() - z0; out.got = s().got;
      out.flags = Object.keys(w.save.flags).filter((k) => k.startsWith('broken:wild')).length;
      return out;
    }, { hero, kind, n }));
    const o = walls.at(-1);
    assert.ok(o.played === hero && o.whole && o.far && o.open && o.blows <= 3 && o.before === 0 && o.walked && o.got[0] === 'niche:0' && o.flags === 0, `${hero} breaks the cracked wall with a Strike or two and walks in (${JSON.stringify(o)})`);
    assert.ok(kind === 'manna' ? o.manna >= 8 && !o.vials && !o.strands : kind === 'vial' ? o.vials === 1 && !o.strands : o.strands === 1 && !o.vials, `and finds the ${kind} (${JSON.stringify(o)})`);
  }
  // Taken up again at the same door, its foes stand again but the hollow is open and empty, and its manna still in hand.
  const kept = await again();
  const niche = await E(() => { const w = window.__remnant.world, d = window.__remnant.wilds.state().secret, m = window.__remnant.wilds.state().manna; window.alone(); w.player.placeAt((d.at) * 16, d.feet * 16, 1); window.step(60); return { m, after: window.__remnant.wilds.state().manna, open: w.tileAt(d.x, d.y + 1) === 0, foes: window.__remnant.wilds.state().i }; });
  assert.ok(kept.got.includes('niche:0') && niche.open && niche.m === walls[3].manna && niche.after === niche.m, `a run taken up again finds the hollow open and empty, and keeps what it held (${JSON.stringify({ kept: kept.got, niche })})`);
  console.log(`Walls: broken by ${walls.map((o, i) => `${HEROES[i]} in ${o.blows}`).join(', ')}; behind them ${walls[0].manna} manna, a vial, a Strand; never paid twice`);
  await E(() => window.hero('elior'));

  // ---- the side door: open while the run is young, its chest reached on foot; the clock stands still under a card
  const doors = [];
  for (const slot of [3, 7]) doors.push(await E((slot) => {
    const w = window.__remnant.world, W = window.__remnant.wilds, s = () => W.state(), st = window.begin(window.seed((p) => p.side.slot === slot)), d = st.side, out = { slot, shut: d.shut };
    const chest = { x: d.at, y: d.feet - 1, w: 1, h: 1 }, solid = () => w.tileAt(d.x, d.feet - 1) !== 0, there = () => Math.abs(w.player.x - (d.at * 16 + 8)) < 12 && w.player.feet === d.feet * 16;
    window.enter(st.ids[slot]); window.step(60);
    // The well's card is up: ten seconds of frames, and the run's clock does not move.
    out.card = !!document.querySelector('[data-k=wild_well]'); const t0 = s().secs; window.step(600); out.stood = s().secs - t0; window.click('wild_go_on');
    window.step(120); out.runs = s().secs - t0;
    out.open = !solid();
    out.walk = window.route(there, chest).ok;
    const m0 = s().manna, z0 = window.strands(), v0 = w.save.silver;
    window.press('interact'); out.paid = { manna: s().manna - m0, strands: window.strands() - z0, silver: w.save.silver - v0, got: [...s().got] };
    window.press('interact'); out.once = window.strands() - z0;
    // The well may be drawn from again, with what the chest held.
    const well = w.interactables.find((i) => i.label === 'Draw from the well'); w.player.placeAt(well.x, well.y, 1); window.step(4); window.press('interact');
    out.well = document.querySelector('[data-k=wild_strand_zeal]')?.disabled === false; window.click('wild_go_on');
    return out;
  }, slot));
  for (const o of doors) assert.ok(o.card && o.stood < 0.1 && o.runs > 1.5 && o.open && o.walk && o.paid.manna >= 10 && o.paid.strands === 1 && o.paid.silver > 0 && o.once === 1 && o.paid.got.includes(`side:${o.slot}`) && o.well, `in time, the side door is open: its chest pays a Strand, silver and manna once, and the well takes the manna (${JSON.stringify(o)})`);
  const late = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds, s = () => W.state(), seed = window.seed((p) => p.side.slot === 3), st = window.begin(seed), d = st.side, out = {};
    const solid = () => w.tileAt(d.x, d.feet - 1) !== 0, inside = { x: d.x + 3, y: d.feet - 1, w: 1, h: 1 };
    window.enter(st.ids[3]); window.step(60); window.click('wild_go_on');
    // Inside as the minute strikes: it waits for him to come out, then shuts behind him.
    window.route(() => w.player.x > (d.x + 3) * 16, inside); w.save.playtime += d.shut - s().secs + 1; window.step(30); out.waits = !solid();
    w.controls.setTouchAxis(-1, 0); for (let k = 0; k < 240 && w.player.feet <= d.feet * 16 + 8; k++) window.step(1); w.controls.setTouchAxis(0, 0); window.step(10); out.shut = solid();
    // And from outside it does not let him in.
    out.barred = !window.route(() => w.player.x > (d.x + 2) * 16 && w.player.feet <= d.feet * 16 + 4, inside, 600).ok;
    // A run that comes late finds it shut already.
    const b = window.begin(seed); w.save.playtime += 300; window.enter(b.ids[3]); window.step(10); out.late = solid(); out.secs = Math.round(s().secs); w.persist();
    return out;
  });
  assert.ok(late.waits && late.shut && late.barred && late.late, `the door shuts on its minute, but never on a hero inside (${JSON.stringify(late)})`);
  const waited = await again();
  assert.ok(Math.abs(waited.secs - late.secs) <= 3 && await E(() => { const d = window.__remnant.wilds.state().side; return window.__remnant.world.tileAt(d.x, d.feet - 1) !== 0; }), `the clock waits with the run and turns back for no one (${waited.secs} against ${late.secs})`);
  await E(() => window.click('wild_go_on'));
  console.log(`Side door: open until ${doors.map((o) => `${Math.floor(o.shut / 60)}:${o.shut % 60 || '00'} at well ${(o.slot + 1) / 4}`).join(' or ')}; reached on foot for ${doors[0].paid.manna} manna, a Strand and ${doors[0].paid.silver} silver; shut to whoever is late`);

  // ---- the accursed chest: a legendary piece, and eight foes' worth of deeper blows
  const seedH = await E(() => window.seed((p) => p.hoard.slot === 4));
  const chest = await E((seed) => {
    const w = window.__remnant.world, W = window.__remnant.wilds, s = () => W.state(), p = w.player, out = {};
    const blow = (dmg, hp = p.maxHp, more = {}) => { const q = w.player; q.hp = hp; q.invuln = 0; q.state = 'free'; const h = q.hp; q.hurt({ dmg, dir: 1, unblockable: true, ...more }); const lost = h - q.hp; q.hp = q.maxHp; return lost; };
    const st = window.begin(seed); window.enter(st.ids[4]); window.alone();
    const max = w.player.maxHp, inv = w.save.inventory.length, codex = JSON.stringify(w.save.codex ?? []);
    out.plain = blow(max * 0.1); window.step(60);
    window.route(() => Math.abs(w.player.x - (st.hoard.x * 16 + 8)) < 10, { x: st.hoard.x, y: 17, w: 1, h: 1 });
    window.press('interact'); out.text = document.querySelector('[data-k=wild_hoard]')?.textContent; out.focus = document.querySelector('[data-k=wild_hoard] [data-autofocus]')?.dataset.k; out.tall = [...document.querySelectorAll('[data-k=wild_hoard] button')].every((b) => b.getBoundingClientRect().height >= 44);
    window.click('wild_hoard_leave'); out.left = s().hex === 0 && w.save.inventory.length === inv;
    window.press('interact'); window.click('wild_hoard_open');
    const it = w.save.inventory.at(-1); out.piece = { n: w.save.inventory.length - inv, id: it.id, legend: it.legend, rarity: it.rarity, codex: JSON.stringify(w.save.codex ?? []) === codex }; out.hex = s().hex;
    window.step(60); out.hud = w.hud.roundText?.text; out.again = w.interactables.some((i) => i.label === 'Look on the chest');
    out.bitten = blow(max * 0.1); window.step(60); out.spikes = blow(max * 0.1, max, { hazard: true }); window.step(60);
    // The Ward line past a full tree takes its share off the bite as off all else.
    w.save.honed = { ward: 10 }; w.refreshStats(); out.warded = blow(max * 0.1); out.ward = w.d.ward; delete w.save.honed; w.refreshStats(); window.step(60);
    out.full = blow(max * 5); out.alive = !w.player.dead; out.max = max; window.step(60);
    return out;
  }, seedH);
  assert.ok(/35%/.test(chest.text) && /8 foes/.test(chest.text) && /KJV/.test(chest.text) && chest.focus === 'wild_hoard_leave' && chest.tall && chest.left, `its card says what it costs, opens on Leave it, and leaving costs nothing (${JSON.stringify(chest)})`);
  assert.ok(chest.piece.n === 1 && chest.piece.legend && chest.piece.rarity >= 4 && chest.piece.codex && chest.hex === 8 && !chest.again && /Accursed, 8 foes/.test(chest.hud), `opened, it gives one legendary piece, and the count stands on the screen (${JSON.stringify(chest)})`);
  assert.ok(Math.abs(chest.bitten - chest.plain - chest.max * 0.35) <= 2 && chest.spikes < chest.plain * 1.5 && chest.alive && chest.full === chest.max - 1, `each foe's blow bites 35% of a whole health deeper, not a trap's, and from full health it never kills (${JSON.stringify(chest)})`);
  assert.ok(chest.ward < 0.91 && Math.abs(chest.warded - chest.bitten * chest.ward) <= 3, `Ward takes a tenth off the bite too (${JSON.stringify(chest)})`);
  // Closed and taken up again: the piece is not given twice, and the whole count is borne again with the foes.
  const pieces = await E(() => window.__remnant.world.save.inventory.length);
  const h1 = await again();
  const lifted = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds, s = () => W.state(), out = { had: w.interactables.some((i) => i.label === 'Look on the chest'), inv: w.save.inventory.length, foes: window.foes().length };
    window.fell(3); window.step(4); out.three = s().hex; w.persist(); out.saved = W.saved().hex;
    window.fell(); window.gather(); out.room = s().hex; w.persist(); out.savedWon = W.saved().hex ?? 0;
    for (const id of [s().forks[5].find((d) => d.stop !== 'passage').id, s().ids[8]]) { window.enter(id); window.fell(); window.gather(); }
    out.end = s().hex; const p = w.player, max = p.maxHp; p.hp = max; p.invuln = 0; p.state = 'free'; p.hurt({ dmg: max * 0.1, dir: 1, unblockable: true }); out.after = max - p.hp; out.max = max;
    return out;
  });
  assert.ok(h1.hex === 8 && !lifted.had && lifted.inv === pieces && lifted.foes > 0 && lifted.three === 5 && lifted.saved === 8 && lifted.savedWon === lifted.room && lifted.end === 0 && lifted.after < lifted.max * 0.15, `taken up again it is not paid twice; the count falls with each foe, is kept with the room won, and lifts (${JSON.stringify({ hex: h1.hex, ...lifted, pieces })})`);
  const same = await E((seed) => [1, 2].map(() => { const w = window.__remnant.world, st = window.begin(seed); window.enter(st.ids[4]); window.alone(); w.interactables.find((i) => i.label === 'Look on the chest').use(); window.click('wild_hoard_open'); const it = w.save.inventory.at(-1); return `${it.id} ${it.legend} ${it.rarity}`; }), seedH);
  assert.equal(same[0], same[1], 'the same seed gives the same piece');
  console.log(`Accursed chest: ${chest.piece.id} with ${chest.piece.legend}; a blow of ${chest.plain} took ${chest.bitten} of ${chest.max}, one of ${Math.round(chest.max * 5)} left 1; eight foes lifted it`);

  // A Passage has no foes to lift the curse by, and its fire is not a foe's blow: the vents take what they always took.
  const vent = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds, s = () => W.state(), p = () => w.player, seed = window.seed((q) => q.hoard.slot === 4 && q.forks[5].some((d) => d.stop === 'passage' && q.passages[d.id].vents.length));
    const burn = (cursed) => {
      const st = window.begin(seed); window.enter(st.ids[4]); window.alone();
      if (cursed) { w.interactables.find((i) => i.label === 'Look on the chest').use(); window.click('wild_hoard_open'); }
      window.enter(st.forks[5].find((d) => d.stop === 'passage').id);
      const v = w.classic.ents.find((e) => e.fire && !e.isFoe), hex = s().hex; p().hp = p().maxHp;
      let lost = 0; for (let k = 0; k < 600 && !lost; k++) { if (Math.abs(p().x - v.x) > 2 || p().feet !== v.y) p().placeAt(v.x, v.y, 1); const h = p().hp; window.step(1); lost = h - p().hp; }
      return { lost, hex, after: s().hex, share: lost / p().maxHp };
    };
    return [burn(false), burn(true)];
  });
  assert.ok(vent[0].lost > 0 && vent[1].hex === 8 && vent[1].after === 8 && Math.abs(vent[1].lost - vent[0].lost) <= 1 && vent[1].share < 0.2, `a Passage's fire is no deeper under the curse (${JSON.stringify(vent)})`);
  console.log(`Passage under the curse: a vent takes ${vent[1].lost}, as it does without it`);

  // ---- what outlasts the run is not paid twice, nor by a guardian's brood. One draw for every chance: 0.5 leaves only
  // what is certain (an elite's), 0.1 brings an ordinary foe's materials.
  const kill = (which, draw) => E(([which, draw]) => {
    const w = window.__remnant.world, s = w.save, e = window.foes().find(new Function('e', `return ${which}`)), was = new Set(w.classic.ents), silver = s.silver, seen = s.bestiary?.[e.kind] ?? 0, random = Math.random, story = w.classic.storyEnabled;
    // The story's rules are what drop gear and materials.
    w.classic.storyEnabled = true; Math.random = () => draw;
    for (let k = 0; k < 2 && !e.dying; k++) { e.invuln = 0; e.takeHit({ dmg: 1e9, poise: 0, kx: 0, ky: 0, dir: 0, kind: 'ability', tag: 'under', noKnock: true }); }
    Math.random = random; w.classic.storyEnabled = story;
    const loot = w.classic.ents.filter((x) => x.loot && !was.has(x)).map((x) => x.loot);
    return { kind: e.kind, silver: s.silver - silver, tally: (s.bestiary?.[e.kind] ?? 0) - seen, mats: loot.filter((l) => l.mat).map((l) => l.mat), gear: loot.filter((l) => l.item).length };
  }, [which, draw]);
  await E(() => { const st = window.begin(window.seed((p) => p.forks[1].some((d) => d.stop === 'den'))); window.enter(st.forks[1].find((d) => d.stop === 'den').id); });
  const e1 = await kill('e.elite', 0.5);
  const e2State = await again();
  const e2 = await kill('e.elite', 0.5);
  assert.ok(e1.gear === 1 && e1.mats.join() === 'covenant_fragment' && !e2State.cleared && e2State.stop === 'den', `a Den's elite leaves its piece and fragment (${JSON.stringify(e1)})`);
  assert.ok(e2.kind === e1.kind && e2.gear === 0 && e2.mats.length === 0 && e2.silver > 0 && e2.silver < e1.silver, `standing again after a resume, it leaves only what an ordinary foe does (${JSON.stringify(e2)})`);
  const called = await E(() => {
    const w = window.__remnant.world, st = window.begin(window.seed((p) => p.lands[2].id === 'shur')); window.enter(st.ids[2]);
    const lord = window.foes()[0]; w.player.placeAt(lord.x - 150, 18 * 16, 1); lord.maxHp = lord.hp = 1e6;
    for (let k = 0; k < 60 * 60 && window.foes().length < 2; k++) { w.player.hp = w.player.maxHp; window.step(1); }
    window.lord = lord; return window.foes().length - 1;
  });
  const b1 = await kill('e !== window.lord', 0.1);
  await E(() => { const st = window.begin(window.seed((p) => p.lands[0].id === 'shur')); window.enter(st.ids[0]); });
  const b2 = await kill('!e.mark', 0.1);
  assert.ok(called >= 1 && b1.silver === 0 && b1.tally === 0 && b1.mats.length === 0 && b1.gear === 0, `a guardian's brood leaves nothing and counts for nothing (${JSON.stringify({ called, b1 })})`);
  assert.ok(b2.silver > 0 && b2.tally === 1 && b2.mats.length === 2, `where an ordinary foe under the same draw does (${JSON.stringify(b2)})`);
  console.log(`Spoils: an elite's ${e1.silver} silver, piece and fragment once, then ${e2.silver} silver; a brood nothing`);

  // ---- the second well lends a Legendary Power: three that act for the hero, and it follows a switch
  const lent = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds, s = () => W.state(), out = { offers: {} }, buttons = () => [...document.querySelectorAll('[data-k^=wild_power_]')].map((b) => b.dataset.k.slice(11));
    // No worn power of his own in the way.
    const seen = { inv: w.save.inventory.length, codex: JSON.stringify(w.save.codex ?? []) };
    const at = (seed, i = 7) => { const st = window.begin(seed); window.enter(st.ids[i]); window.step(60); return buttons(); };
    out.first = at(1, 3).length; window.click('wild_go_on');
    for (const h of ['elior', 'tirzah', 'uri', 'barak']) { window.hero(h); out.offers[h] = [at(1), at(1)]; window.click('wild_go_on'); }
    window.hero('elior');
    // A seed that offers Elior the Pillar of Fire, which is not Tirzah's.
    let seed = 1, list; for (; !(list = at(seed)).includes('pillar'); seed++) window.click('wild_go_on');
    out.slot = list.indexOf('pillar'); out.before = w.legends.has('pillar');
    // Known to the Codex at rank II: the well says so, and it strikes at that rank.
    w.save.codex = ['pillar']; w.save.codexRank = { pillar: 2 }; seen.codex = JSON.stringify(w.save.codex);
    list = at(seed); out.ranked = [...['.nm', '.sub'].map((x) => document.querySelector('[data-k=wild_power_pillar] ' + x).textContent), w.legends.rank('pillar')];
    window.click('wild_power_pillar'); out.none = buttons().length; out.line = document.querySelector('[data-k=wild_well]').textContent; out.told = [...document.querySelectorAll('[data-k=wild_well] .offer.on')].map((o) => ['.nm', '.sub'].map((x) => o.querySelector(x)?.textContent)); window.click('wild_go_on');
    out.on = w.legends.has('pillar'); out.rank = [w.legends.rank('pillar'), w.legends.mults.pillar]; out.kept = { inv: w.save.inventory.length === seen.inv, codex: JSON.stringify(w.save.codex ?? []) === seen.codex };
    // It works: his heavy blow raises it.
    const st = s(); window.enter(st.ids[8]);
    const f = window.foes().find((e) => !e.mark && w.player.canPlace(e.x - 26, e.y)) ?? window.foes()[0]; f.maxHp = f.hp = 1e6; const n0 = w.legends.tally.pillar ?? 0;
    for (let k = 0; k < 10 && (w.legends.tally.pillar ?? 0) === n0; k++) { w.player.hp = w.player.maxHp; w.player.placeAt(f.x - 24, f.y, 1); window.press('heavy'); window.step(40); }
    out.fired = (w.legends.tally.pillar ?? 0) - n0; window.alone();
    for (const h of ['uri', 'tirzah', 'barak', 'elior']) { w.player.hp = w.player.maxHp; out[h] = window.hero(h) === h ? s().power.by[h] : 'no switch'; out[h + 'On'] = w.legends.has(out[h]); }
    out.others = ['pillar'].filter((id) => out.tirzah === id);
    w.persist(); out.saved = W.saved().power;
    window.__remnant.G.ui.openMenu('map'); const card = document.querySelector('[data-k=run_card]'); out.card = card.textContent; document.documentElement.classList.add('text-xxl'); out.fits = card.scrollWidth <= card.clientWidth + 1; document.documentElement.classList.remove('text-xxl');
    return out;
  });
  const HIS = { elior: /chariot|thunder|jericho|gideon|samson|pillar|whirlwind|brimstone/, tirzah: /hawk_split|falling_star|arrow_rain|hawk_spirit|wind_volley|brimstone/, uri: /coals|kindled|chariot|thunder|jericho|gideon|pillar|whirlwind|brimstone/, barak: /returning_arc|static_field|chariot|thunder|jericho|gideon|pillar|whirlwind|brimstone/ };
  assert.equal(lent.first, 0, 'the first well lends none');
  for (const h of HEROES) assert.ok(lent.offers[h][0].length === 3 && lent.offers[h][0].every((id) => HIS[h].test(id)) && lent.offers[h][0].join() === lent.offers[h][1].join(), `${h} is offered three that act for him, the same for the same seed (${lent.offers[h][0]})`);
  assert.ok(!lent.before && lent.on && lent.none === 0 && /Pillar of Fire/.test(lent.line) && lent.kept.inv && lent.kept.codex && lent.fired > 0, `the Pillar taken works at once, on no gear and in no Codex (${JSON.stringify(lent)})`);
  assert.ok(lent.ranked[0] === 'Pillar of Fire II' && /\+15% damage\.$/.test(lent.ranked[1]) && lent.ranked[2] === 0 && lent.rank[0] === 2 && Math.abs(lent.rank[1] - 1.15) < 1e-6 && lent.told.some((o) => o[0] === 'Pillar of Fire II' && /\+15% damage\.$/.test(o[1])) && /Pillar of Fire II/.test(lent.card), `it is offered, told and struck at its rank in the Codex (${JSON.stringify({ ranked: lent.ranked, rank: lent.rank, told: lent.told, card: lent.card })})`);
  assert.ok(lent.uri === 'pillar' && lent.barak === 'pillar' && lent.elior === 'pillar' && HIS.tirzah.test(lent.tirzah) && lent.tirzah !== 'pillar' && HEROES.every((h) => lent[h + 'On']), `it stays with whoever can wield it, and Tirzah's own takes its part for her (${JSON.stringify({ uri: lent.uri, tirzah: lent.tirzah, barak: lent.barak })})`);
  assert.ok(/Pillar of Fire/.test(lent.card) && lent.fits, 'the run card names it, and fits at the largest text');
  await page.screenshot({ path: 'qa/wilderness-depth-card.png' });
  const l1 = await again();
  const after = await E(() => { const w = window.__remnant.world, out = { on: w.legends.has('pillar') }; window.__remnant.world.goTo('sanctuary', 'start'); window.step(60); out.off = !w.legends.has('pillar') && !window.__remnant.wilds.state(); return out; });
  assert.ok(l1.power.by.elior === 'pillar' && l1.power.by.tirzah === lent.tirzah && after.on && after.off, `kept with the run, and gone when it ends (${JSON.stringify({ power: l1.power, after })})`);
  console.log(`Lent: the Pillar of Fire, for Uri and Barak too, ${lent.tirzah} for Tirzah; it fired, was kept with the run and ended with it`);

  // ---- a broken save loses only what will not read
  const odd = await E(() => {
    const w = window.__remnant.world; window.begin(9); w.persist();
    Object.assign(w.save.wild.run, { got: ['niche:0', 'gold:1', 7, 'side:3'], hex: 'x', power: { slot: 9, by: { elior: 'no_such_power', uri: 5, goliath: 'pillar' } } });
    const text = JSON.stringify(w.save); w.persist = () => {}; localStorage.setItem('remnant-phaser.save.v2', text);
  }).then(() => open(false)).then(() => E(() => { window.__remnant.wilds.resume(); window.step(60); const s = window.__remnant.wilds.state(); return { got: s.got, hex: s.hex, power: s.power, room: window.__remnant.world.room.id }; }));
  assert.deepEqual([odd.got, odd.hex, odd.power], [['niche:0', 'side:3'], 0, null], `what will not read is let go, and the run goes on (${JSON.stringify(odd)})`);

  assert.deepEqual(errors, []);
  console.log('Wilderness depth: Marks, cracked walls, a door that shuts, an accursed chest and a lent power, the same for the same seed and never paid twice');
} finally {
  await browser.close();
  close();
}
