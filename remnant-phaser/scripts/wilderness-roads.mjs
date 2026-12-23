// The Wilderness's forks, room kinds and guardians (POLISH_PLAN §22 phase 5). A land's first fight ends at two doors;
// each of the four heroes walks a whole room to each of them, and crosses the Passages, by the stick and a plain jump
// alone (scripts/wild-bot.mjs). An Elite Den holds elites (never purified) and a chest that waits for them to fall; a
// Cursed Altar's bargain is a choice, costs nothing left alone, and pays manna for a curse to the run's end, two at
// most; a Passage counts no kills and is graded by its time. A guardian has a boss's bar, its own attack and a second
// wind, and leaves the Pattern; its brood goes with it. The same seed and doors give the same rooms, manna and offers;
// a run kept behind a door comes back behind that door, one kept at the fork may still choose, and a run kept before
// there were doors comes back to a sensible room. Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';
import { installWalker, installRoute } from './wild-bot.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const HEROES = ['elior', 'tirzah', 'uri', 'barak'];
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
      window.enter = (id) => { w.goTo(id, 'left'); window.step(40); w.player.hp = w.player.maxHp; };
      window.begin = (seed, o) => { if (W.state()) { w.goTo('sanctuary', 'start'); window.step(60); } W.start(seed, o); window.step(60); return W.state(); };
      /** Fell what stands in the room, as a blow would; an Undying is struck again as it kneels. */
      window.fell = () => { for (const e of window.foes()) { e.invuln = 0; e.takeHit({ dmg: 1e9, poise: 0, kx: 0, ky: 0, dir: 0, kind: 'ability', noKnock: true }); if (!e.dying) { e.invuln = 0; e.takeHit({ dmg: 1e9, poise: 0, kx: 0, ky: 0, dir: 0, kind: 'ability', noKnock: true }); } } };
      /** Take up what lies on the floor, and close a grade card by its first Strand. */
      /** Press a card's button by script. A layer lets any press by for its first 150 ms (ui/dom.ts ghostClick). */
      window.tap = (sel) => { if (!document.querySelector(sel)) return false; const t = performance.now(); while (performance.now() - t < 160); document.querySelector(sel).click(); return true; };
      window.gather = () => { for (const d of w.classic.ents.filter((e) => e.loot && !e.remove)) { d.remove = true; w.collect(d.loot); } for (let k = 0; k < 8; k++) { window.step(8); window.tap('[data-k=wild_grade] button:not(:disabled)'); } };
      window.strands = () => { const s = W.state().strands; return s.zeal + s.wisdom + s.endurance; };
      window.use = (label) => { const i = w.interactables.find((i) => i.label === label); w.player.placeAt(i.x, i.y, 1); window.step(3); w.controls.setTouch('interact', true); window.step(2); w.controls.setTouch('interact', false); window.step(2); };
    });
  };
  await open(true);
  await E(() => { const w = window.__remnant.world; w.save.flags.relic_taken = true; w.save.level = 20; w.refreshStats(); w.player.hp = w.player.maxHp; });

  // ---- the plan: what each fork offers, over two hundred seeds
  const plans = await E(() => {
    const out = { forks: 0, same: 0, otherLand: 0, otherTier: 0, perRun: new Set(), changed: 0, unequal: 0, sides: { low: new Set(), high: new Set() } };
    for (let seed = 1; seed <= 200; seed++) {
      const plan = window.__remnant.wilds.plan, a = plan(seed, 'q_'), b = plan(seed, 'q_');
      if (JSON.stringify(a.all) !== JSON.stringify(b.all)) out.unequal++;
      const n = { den: 0, altar: 0, passage: 0 };
      for (const slot of [1, 5, 9]) {
        const [lo, hi] = a.forks[slot];
        out.forks++; n[lo.stop]++; n[hi.stop]++; out.sides.low.add(lo.stop); out.sides.high.add(hi.stop);
        if (lo.stop === hi.stop) out.same++;
        if (hi.land.id !== a.lands[slot + 1].id) out.otherLand++;
      }
      out.perRun.add(`${n.den}${n.altar}${n.passage}`);
    }
    return { ...out, perRun: [...out.perRun], sides: { low: out.sides.low.size, high: out.sides.high.size } };
  });
  assert.deepEqual([plans.same, plans.unequal, plans.otherLand, plans.perRun, plans.sides], [0, 0, 600, ['222'], { low: 3, high: 3 }], `two different kinds at every fork, each kind twice a run, the high door in another land, the same from the same seed (${JSON.stringify(plans)})`);
  console.log(`Plan: ${plans.forks} forks, never the same kind twice, each kind twice a run, the high road always another land`);

  // ---- every hero walks the whole room to each door, and crosses every Passage, by plain running and jumping
  const walks = { doors: 0, passages: 0, times: [], grades: [], hurts: 0 };
  for (const [n, hero] of HEROES.entries()) {
    const out = await E(({ hero, seed }) => {
      const r = window.__remnant, w = r.world, W = r.wilds, out = [];
      if (W.state()) { w.goTo('sanctuary', 'start'); window.step(60); }
      if (w.player.hero !== hero) { w.player.switchHero(hero); window.step(60); }
      // One jump only: no second jump from the Plume, no dash.
      w.save.keyItems = w.save.keyItems.filter((k) => k !== 'eagle_wings');
      const st = window.begin(seed);
      for (const slot of [1, 5, 9]) for (const side of [0, 1]) {
        const want = st.forks[slot][side];
        window.enter(st.ids[slot - 1]);
        for (const e of window.foes()) e.remove = true;
        const a = window.route(() => w.room.id === want.id, side);
        const o = { side, slot, stop: want.stop, ...a, room: w.room.id === want.id, door: W.state().doors[(slot - 1) / 4], walked: w.player.hero };
        window.step(30);
        if (o.room && want.stop === 'passage') {
          w.player.hp = w.player.maxHp;
          const kills = W.state().kills, rooms = w.save.flags.wild_rooms ?? 0, before = window.strands();
          const p = window.walk(() => W.state().cleared), s = W.state();
          window.gather();
          o.pass = { ...p, secs: +s.clock.toFixed(1), grade: s.grades.at(-1), kills: s.kills - kills, rooms: w.save.flags.wild_rooms - rooms, strands: window.strands() - before, manna: s.manna };
          // And on to the way out, on foot.
          o.out = window.walk(() => w.room.id === st.ids[slot + 1]).ok;
        }
        out.push(o);
      }
      return out;
    }, { hero, seed: 11 + n });
    for (const o of out) {
      assert.ok(o.ok && o.room && o.door === o.side && o.walked === hero, `${hero} walks to the ${o.side ? 'high' : 'low'} door (${JSON.stringify(o)})`);
      walks.doors++;
      if (!o.pass) continue;
      const p = o.pass;
      assert.ok(p.ok && p.kills === 0 && p.rooms === 1 && p.strands >= 1 && p.manna > 0 && o.out, `${hero} crosses the Passage: no kills, a room cleared, a Strand, manna on the way, and out (${JSON.stringify(o)})`);
      walks.passages++; walks.times.push(p.secs); walks.grades.push(p.grade); walks.hurts += p.hurts;
    }
  }
  assert.ok(walks.doors === 24 && walks.passages === 8 && walks.grades.every((g) => g >= 3), `a steady run with no roll earns A or better (${JSON.stringify(walks)})`);
  // Dawdling earns less: the same Passage, left waiting on the way.
  const slow = await E(() => {
    const r = window.__remnant, w = r.world, W = r.wilds, st = window.begin(11);
    const slot = [1, 5, 9].find((s) => st.forks[s].some((d) => d.stop === 'passage')), d = st.forks[slot].find((d) => d.stop === 'passage');
    window.enter(st.ids[slot - 1]); window.enter(d.id);
    const x = 12 * 16; window.walk(() => w.player.x > x);
    window.step(60 * 40);
    window.walk(() => W.state().cleared);
    const s = W.state(); window.gather();
    return { secs: s.clock, grade: s.grades.at(-1), strands: window.strands(), card: !!document.querySelector('[data-k=wild_grade]') };
  });
  assert.ok(slow.secs > 40 && slow.grade < 2 && slow.strands === 1 && !slow.card, `a slow crossing still gives the room's own Strand, and no choice (${JSON.stringify(slow)})`);
  console.log(`Roads: ${walks.doors} doors reached on foot by four heroes, ${walks.passages} Passages crossed in ${Math.min(...walks.times)}–${Math.max(...walks.times)} s (${walks.hurts} hurts), one jump each and no dash; ${slow.secs.toFixed(0)} s earns grade ${'DCBA'[slow.grade]}`);
  await E(() => { const p = window.__remnant.world.player; if (p.hero !== 'elior') p.switchHero('elior'); window.step(60); });

  // Jump is confirm and dodge is back: a card that opens under a running hero lets the taps he was making by, and only
  // a press after a rest chooses. By the keys, on a clock set by hand from the moment the card opens.
  const taps = await E(() => {
    const r = window.__remnant, w = r.world, W = r.wilds, st = window.begin(11), slot = [1, 5, 9].find((s) => st.forks[s].some((d) => d.stop === 'passage')), real = performance.now.bind(performance);
    window.enter(st.forks[slot].find((d) => d.stop === 'passage').id); window.walk(() => W.state().cleared);
    let now = real(); performance.now = () => now;
    const card = () => !!document.querySelector('[data-k=wild_grade]'), out = { grade: W.state().grades.at(-1) };
    for (let k = 0; k < 40 && !card(); k++) window.step(1);
    const tap = (code, after) => { now += after; for (const t of ['keydown', 'keyup']) (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(t, { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true })); window.step(2); };
    out.opened = card(); const had = window.strands();
    for (const [code, after] of [['Space', 180], ['Space', 300], ['Escape', 250], ['Space', 300], ['Space', 300], ['Space', 300]]) tap(code, after);
    out.tapped = { card: card(), strands: window.strands() - had };
    tap('Space', 450); out.meant = window.strands() - had;
    // The clock goes on from there: it never runs back.
    const ahead = Math.max(0, now - real()); performance.now = () => real() + ahead; window.gather();
    return out;
  });
  assert.ok(taps.grade >= 3 && taps.opened && taps.tapped.card && taps.tapped.strands === 0, `taps made while running choose nothing (${JSON.stringify(taps)})`);
  assert.equal(taps.meant, 1, `and a press after a rest does (${JSON.stringify(taps)})`);
  console.log('Grade card: six taps in the run let by, the one after a rest takes the Strand');

  // ---- an Elite Den: fewer foes, elites that are never purified, a chest that waits for them
  const seedWith = (slot, stop) => E(([slot, stop]) => { for (let s = 20; ; s++) if (window.__remnant.wilds.plan(s, 'q_').forks[slot].some((d) => d.stop === stop)) return s; }, [slot, stop]);
  const den = async (slot) => E(({ seed, slot }) => {
    const r = window.__remnant, w = r.world, st = window.begin(seed), d = st.forks[slot].find((d) => d.stop === 'den');
    window.enter(d.id);
    const foes = window.foes(), elites = foes.filter((e) => e.elite);
    const plain = foes.find((e) => !e.elite);
    const out = { foes: foes.length, elites: elites.length, names: elites.map((e) => e.name), pure: elites.some((e) => e.purifiable), ratio: plain && elites[0].maxHp / elites[0].stats.hp / (plain.maxHp / plain.stats.hp) };
    window.use('Open'); out.early = window.strands();
    window.fell(); out.kneeling = w.classic.ents.some((e) => e.awaitingPurify);
    window.gather();
    out.cleared = r.wilds.state().cleared; out.before = window.strands(); out.manna0 = r.wilds.state().manna; out.silver0 = w.save.silver;
    window.use('Open'); out.after = window.strands(); out.manna1 = r.wilds.state().manna; out.silver1 = w.save.silver;
    out.again = w.interactables.some((i) => i.label === 'Open'); out.opened = w.save.opened.some((x) => String(x).startsWith('wild_'));
    out.echoes = w.save.echoes.length;
    return out;
  }, { seed: await seedWith(slot, 'den'), slot });
  const d1 = await den(1), d3 = await den(9);
  for (const [d, n] of [[d1, 1], [d3, 2]]) {
    assert.ok(d.elites === n && d.foes >= n + 1 && d.foes <= 6 && !d.pure && !d.kneeling && d.echoes === 0 && d.names.every((x) => /^Elite /.test(x)), `a Den has ${n} elite(s) that cannot be purified (${JSON.stringify(d)})`);
    assert.ok(d.early === 0 && d.cleared && d.before >= 1 && d.after === d.before + 1 && d.manna1 > d.manna0 && d.silver1 > d.silver0 && !d.again && !d.opened, `its chest waits for them, then gives a Strand, manna and silver once, and leaves nothing in the save's chests (${JSON.stringify(d)})`);
  }
  console.log(`Den: ${d1.elites} elite of ${d1.foes} in the first land, ${d3.elites} of ${d3.foes} in the third; the chest gave a Strand, ${d1.manna1 - d1.manna0} manna and ${d1.silver1 - d1.silver0} silver`);

  // The order its foes fall in is the player's; what they leave is the seed's.
  const orders = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds, out = [];
    for (let s = 1; out.length < 6; s++) {
      const slot = [1, 5, 9].find((k) => W.plan(s, 'q_').forks[k].some((d) => d.stop === 'den')), pay = [];
      for (const first of [true, false]) {
        const st = window.begin(s); window.enter(st.forks[slot].find((d) => d.stop === 'den').id);
        // Struck from below, which no Mark turns aside.
        const all = window.foes().sort((a, b) => (Number(!!b.elite) - Number(!!a.elite)) * (first ? 1 : -1));
        for (const e of all) for (let k = 0; k < 6 && !e.dying; k++, window.step(1)) { e.invuln = 0; e.takeHit({ dmg: 1e9, poise: 0, kx: 0, ky: 0, dir: 0, kind: 'ability', tag: 'under', noKnock: true }); }
        pay.push(w.classic.ents.filter((e) => e.loot?.manna).reduce((n, e) => n + e.loot.manna, 0)); window.gather();
      }
      out.push(pay);
    }
    return out;
  });
  assert.ok(orders.every(([a, b]) => a === b && a > 5), `a Den pays the same manna whichever of its foes falls first (${JSON.stringify(orders)})`);

  // ---- a Cursed Altar: leaving it costs nothing; the bargain doubles manna and bites to the run's end; two at most
  const altarSeed = await E(() => { for (let s = 1; ; s++) { const p = window.__remnant.wilds.plan(s, 'q_'); if (p.forks[1].some((d) => d.stop === 'altar') && p.forks[5].some((d) => d.stop === 'altar')) return s; } });
  const bargain = await E((seed) => {
    const r = window.__remnant, w = r.world, W = r.wilds, st = window.begin(seed), out = {};
    const altar = (slot) => st.forks[slot].find((d) => d.stop === 'altar').id;
    const foe = (id) => { window.enter(id); const e = window.foes()[0]; return { hp: e.maxHp, dmg: e.dmg }; };
    out.plain = foe(st.ids[4]);
    window.enter(altar(1));
    const at = w.interactables.find((i) => i.label === 'Look on the altar');
    window.use('Look on the altar'); out.early = !!document.querySelector('[data-k=wild_altar]');
    window.fell(); window.gather();
    window.use('Look on the altar');
    out.offer = W.state().curseOffer; out.text = document.querySelector('[data-k=wild_altar]')?.textContent ?? '';
    out.focus = document.querySelector('[data-k=wild_altar] [data-autofocus]')?.dataset.k; out.tall = [...document.querySelectorAll('[data-k=wild_altar] button')].every((b) => b.getBoundingClientRect().height >= 44);
    const m0 = W.state().manna, s0 = window.strands();
    window.tap('[data-k=wild_curse_leave]'); window.step(4);
    out.left = { same: W.state().manna === m0 && window.strands() === s0 && !W.state().curses.length, mult: W.state().mannaMult, still: w.interactables.includes(at) };
    window.use('Look on the altar');
    window.tap('[data-k=wild_curse_take]'); window.step(4);
    out.taken = { curses: W.state().curses, mult: W.state().mannaMult, gone: !w.interactables.includes(at), saved: W.saved().curses };
    // The next foes' manna, against the same foes without the curse.
    window.enter(st.ids[4]); out.cursed = (() => { const e = window.foes()[0]; return { hp: e.maxHp, dmg: e.dmg }; })();
    const drops = () => { const a = W.state().manna; window.fell(); window.gather(); return W.state().manna - a; };
    out.manna = drops();
    window.enter(altar(5)); window.fell(); window.gather();
    out.second = W.state().curseOffer; window.use('Look on the altar'); window.tap('[data-k=wild_curse_take]'); window.step(4);
    out.two = { curses: W.state().curses, mult: W.state().mannaMult };
    // A third is never offered, even were another altar met.
    window.enter(altar(1)); out.third = W.state().curseOffer;
    const dry = W.state().curses.includes('cisterns');
    w.save.balm = 0; window.enter(st.ids[7]); window.step(60); out.balm = { dry, balm: w.save.balm, max: w.save.balmMax }; window.tap('[data-k=wild_go_on]');
    // The same room of the same seed without a curse.
    const again = window.begin(seed); window.enter(again.ids[4]); out.mannaPlain = drops();
    return out;
  }, altarSeed);
  assert.ok(!bargain.early && bargain.offer && /for the rest of the run/i.test(bargain.text) && /double manna/i.test(bargain.text) && /KJV/.test(bargain.text) && bargain.tall && bargain.focus === 'wild_curse_leave', `once the room is clear the altar's card names its curse and its price, and opens on Leave it (${JSON.stringify(bargain)})`);
  assert.ok(bargain.left.same && bargain.left.mult === 1 && bargain.left.still, `leaving it costs nothing, and it may be looked on again (${JSON.stringify(bargain.left)})`);
  assert.ok(bargain.taken.curses.length === 1 && bargain.taken.curses[0] === bargain.offer && bargain.taken.mult === 2 && bargain.taken.gone && bargain.taken.saved.length === 1, `taken, it is borne and kept, and the altar is spent (${JSON.stringify(bargain.taken)})`);
  assert.equal(bargain.manna, bargain.mannaPlain * 2, `the same foes leave double the manna (${bargain.manna} against ${bargain.mannaPlain})`);
  const [hp, dmg] = [bargain.cursed.hp / bargain.plain.hp, bargain.cursed.dmg / bargain.plain.dmg];
  assert.ok(Math.abs(hp - (bargain.offer === 'iron' ? 1.25 : 1)) < 0.02 && Math.abs(dmg - (bargain.offer === 'rod' ? 1.25 : 1)) < 0.02, `and the curse does what it says (${bargain.offer}: ×${hp.toFixed(2)} health, ×${dmg.toFixed(2)} blows)`);
  assert.ok(bargain.second && bargain.second !== bargain.offer && bargain.two.curses.length === 2 && bargain.two.mult === 3 && bargain.third === null, `a second altar offers another curse, and no third is offered (${JSON.stringify(bargain.two)})`);
  assert.equal(bargain.balm.balm, bargain.balm.dry ? 0 : bargain.balm.max, `Broken Cisterns dry the wells' Balm, and only they (${JSON.stringify(bargain.balm)})`);
  // Each curse by itself, whichever the seed offered above.
  const each = await E((seed) => {
    const w = window.__remnant.world, W = window.__remnant.wilds, out = {};
    for (const c of ['rod', 'iron', 'cisterns']) {
      for (let s = seed; ; s++) {
        const p = W.plan(s, 'q_'), slot = [1, 5].find((k) => p.forks[k].some((d) => d.stop === 'altar'));
        const st = window.begin(s), id = st.forks[slot].find((d) => d.stop === 'altar').id;
        window.enter(id); if (W.state().curseOffer !== c) continue;
        window.enter(st.ids[slot + 3]); const a = window.foes()[0], x = { hp: a.maxHp, dmg: a.dmg };
        window.enter(id); window.fell(); window.gather(); window.use('Look on the altar'); window.tap('[data-k=wild_curse_take]'); window.step(4);
        window.enter(st.ids[slot + 3]); const b = window.foes()[0];
        w.save.balm = 0; window.enter(st.ids[slot + 2]); window.step(60); window.tap('[data-k=wild_go_on]');
        out[c] = { hp: +(b.maxHp / x.hp).toFixed(2), dmg: +(b.dmg / x.dmg).toFixed(2), balm: w.save.balm > 0 };
        break;
      }
    }
    return out;
  }, altarSeed);
  assert.deepEqual(each, { rod: { hp: 1, dmg: 1.25, balm: true }, iron: { hp: 1.25, dmg: 1, balm: true }, cisterns: { hp: 1, dmg: 1, balm: false } }, 'each curse bites as its card says');
  console.log(`Altar: ${bargain.offer} for double manna (${bargain.mannaPlain} → ${bargain.manna}), then ${bargain.second}; left alone it costs nothing; never a third`);

  // ---- the guardians: each land's own, with a boss's bar, its own attack, a second wind and the Pattern
  const lands = await E(() => { const seen = {}; for (let s = 1; Object.keys(seen).length < 9; s++) { const p = window.__remnant.wilds.plan(s, 'q_'); for (const i of [2, 6, 10]) seen[p.lands[i].id] ??= [s, i]; } return seen; });
  const told = [];
  for (const [land, [seed, i]] of Object.entries(lands)) {
    const g = await E(({ seed, i }) => {
      const r = window.__remnant, w = r.world, W = r.wilds, out = {};
      w.save.wild.learned = [];
      const st = window.begin(seed);
      window.enter(st.ids[i]);
      const e = window.foes()[0], state = () => W.state().guardian, p = () => w.player;
      out.alone = window.foes().length === 1; out.barred = w.room.exits.length === 0; out.big = e.body.h; out.asleep = !state().woken && !w.classic.bossActive;
      const safe = () => { p().hp = p().maxHp; };
      p().placeAt(e.x - 150, 18 * 16, 1);
      for (let k = 0; k < 120 && !state().woken; k++) { safe(); window.step(1); }
      out.bar = !!w.bossView && w.bossView.maxHp === e.maxHp && w.bossView.phaseMarks.length === 1 && w.classic.bossActive;
      out.title = w.hud.bossName;
      // It makes its own attack in its own time, the hero standing off (health kept up, so the fight goes on).
      let hurt = 0;
      for (let k = 0; k < 60 * 60 && state().acts < 2; k++) { if (p().hp < p().maxHp) hurt++; safe(); if (k % 60 === 0 && Math.abs(p().x - e.x) > 260) p().placeAt(Math.max(60, Math.min(w.gw * 16 - 60, e.x - 120)), 18 * 16, 1); window.step(1); }
      out.acts = state().acts; out.hurt = hurt > 0; out.brood = window.foes().length - 1;
      // An execution bites deep but never ends it at once.
      const max = e.maxHp; e.hp = max; w.classic.execute(w.classic.playerView, e, 1); out.executed = e.hp / max;
      // Half its health gone, it quickens.
      e.invuln = 0; e.takeHit({ dmg: e.hp - max * 0.45, poise: 0, kx: 0, ky: 0, dir: 0, kind: 'ability', noKnock: true });
      const slow = e.tempo; e.hp = Math.min(e.hp, max * 0.45); window.step(30); out.raged = state().raged && e.tempo > slow;
      window.fell(); out.left = window.foes().length; out.pattern = w.classic.ents.filter((x) => x.loot?.pattern).length;
      out.kneel = w.classic.ents.some((x) => x.awaitingPurify);
      out.manna = w.classic.ents.filter((x) => x.loot?.manna).reduce((n, x) => n + x.loot.manna, 0);
      window.step(30); out.over = !w.classic.bossActive && !w.hud.bossName; window.gather();
      out.carried = W.state().carried.length; out.cleared = W.state().cleared; out.kills = W.state().kills;
      // The way is open again, and he walks out of it.
      out.out = window.walk(() => w.room.id === st.ids[i + 1]).ok;
      return out;
    }, { seed, i });
    assert.ok(g.alone && g.asleep && g.big >= 38 && g.bar && g.title, `${land}: one huge foe, its bar once it wakes (${JSON.stringify(g)})`);
    assert.ok(g.acts >= 2 && g.executed > 0.5 && g.raged, `${land}: its own attack, no execution ends it, a second wind at half (${JSON.stringify(g)})`);
    assert.ok(g.left === 0 && g.pattern === 1 && g.carried === 1 && g.cleared && g.over && !g.kneel && g.manna >= 5 && g.kills === 1 && g.barred && g.out, `${land}: it falls for good, its brood with it; a Pattern, manna, and one kill, and the way it barred is open (${JSON.stringify(g)})`);
    told.push(g.title);
  }
  console.log(`Guardians: ${told.join(', ')}`);

  // A ledge is a place to leap from, not to hide on: Uri, who strikes from where he stands, is reached on the upper one by
  // every guardian, the ones with no leap of their own too; and shots alone do not hold it down.
  const reached = await E((lands) => {
    const r = window.__remnant, w = r.world, W = r.wilds, out = {};
    if (w.player.hero !== 'uri') { w.player.switchHero('uri'); window.step(60); }
    for (const [land, [seed, i]] of Object.entries(lands)) {
      const st = window.begin(seed); window.enter(st.ids[i]);
      const e = window.foes()[0], p = w.player, X = 24 * 16 + 8, Y = 12 * 16; p.placeAt(X, Y, 1); e.maxHp = e.hp = 1e6;
      let t = 0, hurt = 0, leaps = 0, was = null;
      for (; t < 60 * 40 && (!hurt || !leaps); t++) {
        if (p.onGround && (p.feet !== Y || Math.abs(p.x - X) > 24)) p.placeAt(X, Y, 1);
        p.face = Math.sign(e.x - p.x) || 1; w.controls.setTouch('attack', t % 14 < 3);
        const h = p.hp, act = W.state().guardian.act; window.step(1); if (act === 'leap' && was !== 'leap') leaps++; was = act; if (p.hp < h) hurt = h - p.hp; p.hp = p.maxHp;
      }
      w.controls.setTouch('attack', false); out[land] = { secs: Math.round(t / 60), hurt: Math.round(hurt), leaps };
    }
    window.step(60); w.player.switchHero('elior'); window.step(60);
    return out;
  }, lands);
  assert.ok(Object.keys(reached).length === 9 && Object.values(reached).every((o) => o.hurt > 0 && o.leaps > 0), `no guardian leaves a hero on a ledge in peace (${JSON.stringify(reached)})`);
  console.log(`Ledges: each guardian leaps at a hero who stays up on one, and lands a blow within ${Math.max(...Object.values(reached).map((o) => o.secs))} s`);

  // ---- the Morning Gate: the foes its boss calls clear nothing; only its own fall ends the run
  const gate = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds, was = w.save.defeated; w.save.defeated = ['gatekeeper'];
    const st = window.begin(3); w.save.defeated = was; window.enter(st.ids[12]); window.step(120);
    const boss = w.classic.boss, rooms = w.save.flags.wild_rooms ?? 0, hp = boss.hp; w.player.styleMeter.peak = 6;
    const hound = w.classic.spawnEnemy('hound', boss.x - 60, 18 * 16); hound.invuln = 0;
    hound.takeHit({ dmg: 1e9, poise: 0, kx: 0, ky: 0, dir: 0, kind: 'ability', noKnock: true }); window.step(60);
    const s = W.state();
    return { key: st.bossKey, stands: boss.hp > 0 && boss.hp === hp, felled: hound.dying || hound.remove, cleared: s.cleared, grades: s.grades.length, rooms: (w.save.flags.wild_rooms ?? 0) - rooms, strands: w.classic.ents.filter((e) => e.loot?.strand).length, card: !!document.querySelector('[data-k=wild_grade]') };
  });
  assert.deepEqual(gate, { key: 'gatekeeper', stands: true, felled: true, cleared: false, grades: 0, rooms: 0, strands: 0, card: false }, 'a boss\'s hound felled at the gate clears no room, grades none and pays none');

  // ---- fairness: the same seed and the same doors give the same manna and offers
  const twice = await E(() => {
    const walk = () => {
      const w = window.__remnant.world, W = window.__remnant.wilds, st = window.begin(777), out = [];
      const doors = [st.forks[1][1].id, st.forks[5][0].id];
      for (const id of [st.ids[0], doors[0], st.ids[2], st.ids[4], doors[1], st.ids[6]]) {
        window.enter(id);
        out.push(W.state().offer.join('/'), String(W.state().curseOffer), window.foes().map((e) => `${e.kind}${e.elite ? '*' : ''}${Math.round(e.spawnX)}`).join(' '));
        if (window.foes().length) window.fell(); window.gather(); out.push(W.state().manna);
      }
      return out;
    };
    return [walk(), walk()];
  });
  assert.deepEqual(twice[0], twice[1], 'two runs of a seed by the same doors meet the same foes, manna, offers and curses');

  // ---- kept: behind a door, at the fork, and from before there were doors
  const card = async () => { await E(() => { window.__remnant.wilds.resume(); window.step(60); }); return E(() => { const w = window.__remnant.world, s = window.__remnant.wilds.state(); return { ...s, room: w.room.id, x: w.player.x, foesLeft: window.foes().length, exits: w.room.exits.map((e) => e.to) }; }); };
  const was = await E(() => {
    const w = window.__remnant.world, st = window.begin(31), hi = st.forks[1][1];
    window.fell(); window.gather();
    for (const e of window.foes()) e.remove = true;
    window.route(() => w.room.id === hi.id, 1);
    window.step(20); w.persist();
    return { hi: hi.id, lo: st.forks[1][0].id, saved: window.__remnant.wilds.saved(), guardian: st.ids[2] };
  });
  assert.ok(was.saved.i === 1 && was.saved.doors[0] === 1, `the door taken is kept (${JSON.stringify(was.saved)})`);
  await open(false);
  const back = await card();
  assert.ok(back.room === was.hi && back.ids[1] === was.hi && back.doors[0] === 1 && back.x < 80 && back.exits.length === 1 && back.exits[0] === was.guardian, `taken up again behind the same door, with one way on and none back (${JSON.stringify({ room: back.room, exits: back.exits, x: back.x })})`);
  // At the fork, cleared and not yet chosen: either door still.
  await E(() => { const st = window.begin(31); window.fell(); window.gather(); window.__remnant.world.persist(); return st; });
  await open(false);
  const fork = await card();
  assert.ok(fork.i === 0 && fork.doors[0] === null && fork.exits.length === 2 && fork.foesLeft === 0, `kept at the fork, the choice is still to make (${JSON.stringify({ i: fork.i, doors: fork.doors, exits: fork.exits })})`);
  // A Passage under way keeps its clock.
  const cross = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds;
    let s = 1, slot, d; for (; ; s++) { const p = W.plan(s, 'q_'); slot = 1; d = p.forks[1].findIndex((x) => x.stop === 'passage'); if (d >= 0) break; }
    const st = window.begin(s); window.enter(st.forks[slot][d].id);
    window.walk(() => w.player.x > 20 * 16); window.step(300); w.persist();
    return { clock: W.state().clock, saved: W.saved().clock };
  });
  await open(false);
  const crossing = await card();
  assert.ok(cross.saved > 4 && crossing.clock >= cross.saved && crossing.clock < cross.saved + 3, `closing the app does not turn a Passage's clock back (${JSON.stringify({ cross, now: crossing.clock })})`);
  // A run kept by the build before this one: no doors, no curses. At a fork's place not cleared: the room before it,
  // where the doors are. Cleared there: that room, its reward given. Further on: the same place in the run.
  const older = async (i, found, owed) => {
    await E(({ i, found, owed }) => {
      const w = window.__remnant.world; window.begin(4242); w.persist();
      const r = w.save.wild.run; delete r.doors; delete r.curses; delete r.clock; Object.assign(r, { i, found, grades: found.map(() => 1), manna: 7 }); if (owed) r.owed = { strand: true, pattern: null };
      window.oldRun = r;
      // What the older build would have written: the run is let go first, so this one does not write over it.
      const text = JSON.stringify(w.save); w.persist = () => {}; for (let k = 0; k < localStorage.length; k++) { const key = localStorage.key(k); if (key === 'remnant-phaser.save.v2') localStorage.setItem(key, text); }
    }, { i, found, owed });
    await open(false);
    return card();
  };
  const o1 = await older(1, [0], false), o2 = await older(1, [0, 1], true), o3 = await older(6, [0, 1, 2, 4], false), o4 = await older(3, [0, 1, 2], false), o5 = await older(12, [0, 1, 2, 4, 5, 6, 8, 9, 10], false);
  assert.ok(o1.i === 0 && o1.exits.length === 2 && o1.foesLeft === 0 && o1.manna === 7, `an older run at a fork's room comes back to the two doors (${JSON.stringify({ i: o1.i, exits: o1.exits })})`);
  assert.ok(o2.i === 1 && o2.foesLeft === 0 && o2.strands.zeal + o2.strands.wisdom + o2.strands.endurance === 1, `one that had cleared it stands there, its Strand given (${JSON.stringify({ i: o2.i, strands: o2.strands })})`);
  assert.ok(o3.i === 6 && o3.stop === 'guardian' && o3.foesLeft === 1 && o4.i === 3 && o4.stop === 'rest' && o5.i === 12 && o5.stop === 'boss', `further on, the same place in the run (${JSON.stringify([o3.stop, o4.stop, o5.stop])})`);
  console.log(`Kept: behind the high door (${was.hi}), at the fork, mid-Passage at ${crossing.clock.toFixed(0)} s; older runs at rooms 2, 2 cleared, 7, 4 and 13 come back to ${[o1, o2, o3, o4, o5].map((o) => o.i + 1).join(', ')}`);

  // ---- the guide leads through the run, and the pause menu's Map page is its card
  const lead = await E(() => {
    const w = window.__remnant.world, W = window.__remnant.wilds, st = window.begin(altar()), out = {};
    function altar() { for (let s = 1; ; s++) { const p = W.plan(s, 'q_'); if (p.forks[1][1].stop === 'altar') return s; } }
    const g = () => W.guide()?.target.label;
    out.fork = g(); out.at = W.guide().point.x < w.room.exits[0].x * 16;
    window.enter(st.forks[1][1].id); window.fell(); window.gather(); out.altar = g();
    window.use('Look on the altar'); window.tap('[data-k=wild_curse_take]'); window.step(4); out.on = g();
    window.G = window.__remnant.G; window.G.ui.openMenu('map'); 
    const card = document.querySelector('[data-k=run_card]');
    out.card = card?.textContent ?? ''; out.rooms = card?.querySelectorAll('[data-k=run_room],[data-k=run_here]').length;
    return out;
  });
  assert.deepEqual([lead.fork, lead.at, lead.altar, lead.on], ['two doors', true, 'the altar', 'the way on'], `the guide names each goal (${JSON.stringify(lead)})`);
  assert.ok(lead.rooms === 13 && /room 2 of 13/.test(lead.card) && /KJV/.test(lead.card) && /×2 from everything ahead/.test(lead.card) && /A choice/.test(lead.card), `the run card shows thirteen rooms, the curse and the manna (${lead.card.slice(0, 300)})`);
  await page.screenshot({ path: 'qa/wilderness-run-card.png' });
  assert.deepEqual(errors, []);
  console.log('Wilderness roads: two doors, three kinds of room, nine guardians, the same for everyone, and kept');
} finally {
  await browser.close();
  close();
}
