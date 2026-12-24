// The Horde's power and what it is kept in: evolved weapons look it and the sixth and twelfth levels bring gifts (weapons.ts,
// gifts.ts, cards.ts); streaks pay and a Trinity shows its film when it is at hand (streak.ts); a monarch's fall raises its
// land's standards, which open more (board.ts, standards.ts). The scene is stepped by hand (horde-rig.mjs).
// Run after `npm run build`.
import assert from 'node:assert/strict';
import { E, errors, open, until, done } from './horde-rig.mjs';

try {
  // ---- power that can be seen: an evolved weapon has a look of its own, nothing crescent-shaped flies from a hero, the
  // evolution is a moment, and the cards say what a choice is
  {
    const p = await open({ width: 393, height: 852 });
    const evo = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, A = h.arsenal, out = { looks: {}, crescents: 0 };
      h.hurtHero = () => false;
      const field = (hero) => { F.empty(3); A.clear(); A.evolved.clear(); h.hero.hero = hero; h.shaman.show(false); for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 40 + (i * 17) % 130, f = h.spawnFoe(Math.cos(a) * r, Math.sin(a) * r, h.biome.foes[i % 3]); f.speed = 0; f.hp = f.maxHp = 1e9; } };
      // What is drawn, by sheet and row, over two seconds.
      const seen = () => { const s = new Set(); F.step(2, () => { for (const a of A.anims) if (a.t >= 0) s.add(`${a.img.texture.key}:${a.f0}`); for (const m of A.missiles) if (m.t >= 0) { s.add(`${m.img.texture.key}:fly`); if (m.kind === 'crescent') out.crescents++; } for (const f of A.fires) if (f.t >= 0) s.add(`${f.img.texture.key}:ground`); for (const [k, f0, n] of [['vfx-abilities-2', 40, 8], ['vfx-abilities-1', 24, 4]]) if (A.anims.filter((a) => a.t >= 0 && a.img.texture.key === k && a.f0 === f0).length >= n) s.add(`${k}:${f0} all round`); if (A.halo.visible) s.add('halo'); if (A.seal.visible) s.add('seal'); if (A.linked) s.add('links'); if (A.bolts.some((b) => b.t >= 0)) s.add('bolt'); }); return [...s]; };
      for (const [w, hero] of [['blade', 'elior'], ['bow', 'tirzah'], ['flame', 'uri'], ['spark', 'barak'], ['seraphs', 'elior'], ['pillar', 'elior'], ['lion', 'elior'], ['chains', 'elior'], ['hallowed', 'elior'], ['frost', 'elior']]) {
        field(hero); A.lv.set(w, 6); A.t.set(w, 0); const was = seen(); field(hero); A.lv.set(w, 6); A.t.set(w, 0); A.evolved.add(w); const now = seen();
        out.looks[w] = [was, now.filter((k) => !was.includes(k))];
      }
      // The moment: the horde thrown back, the world slowed, named a breath later.
      field('elior'); F.step(1 / 60); h.closeCard(); h.ui.bannerT = 0; h.passives.might = 1; A.evolved.clear(); A.lv.clear(); A.lv.set('blade', 6); const near = h.swarm.list.filter((f) => f.alive && Math.hypot(f.x, f.y) < 60), at = near.map((f) => Math.hypot(f.x, f.y)), hp = near.map((f) => f.hp);
      out.evolved = h.evolve(); out.slow = h.slow; F.step(0.2, null, false); out.unnamed = h.ui.bannerT <= 0; A.lv.clear(); F.step(0.9, null, false); out.named = h.ui.banner.text; out.thrown = near.every((f, i) => Math.hypot(f.x, f.y) > at[i] + 12 && f.hp <= hp[i]); out.back = h.slow;
      // Every weapon at once, evolved, in the thick of it: what a step costs, and no more shown at once than the pool holds.
      F.empty(3); h.hurtHero = () => false; for (let i = 0; i < 200; i++) { const a = i * 2.4, r = 50 + (i % 40) * 5, f = h.spawnFoe(Math.cos(a) * r, Math.sin(a) * r); f.hp = f.maxHp = 1e9; }
      for (const w of ['blade', 'seraphs', 'pillar', 'lion', 'chains', 'hallowed', 'frost']) { A.lv.set(w, 6); A.evolved.add(w); }
      const ms = []; let most = 0; for (let i = 0; i < 240; i++) { const t = performance.now(); F.step(1 / 60); ms.push(performance.now() - t); most = Math.max(most, A.anims.filter((a) => a.t >= 0).length); } ms.sort((a, b) => a - b); out.cost = [+ms[120].toFixed(1), +ms[216].toFixed(1), most]; A.evolved.clear(); A.lv.clear(); h.pendingLevels = 0;
      return out;
    });
    for (const [w, [was, now]] of Object.entries(evo.looks)) assert.ok(now.length > 0, `${w}: evolved, it is drawn as it was not before (${was} | ${now})`);
    assert.equal(evo.crescents, 0, 'nothing crescent-shaped flies from a hero');
    assert.ok(evo.evolved && evo.slow === 0.15 && evo.unnamed && evo.named === 'Sword of the Spirit' && evo.thrown && evo.back === 1, `an evolution slows the world, throws the horde back unhurt, and is then named (${JSON.stringify({ ...evo, looks: 0 })})`);
    assert.ok(evo.cost[0] < 5 && evo.cost[2] <= 56, `all of them evolved among two hundred foes cost under 5 ms a step at the middle (${evo.cost})`);

    // The card: three unlike choices, each with its picture, its kind by shape and colour, and what it still needs.
    const cards = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, A = h.arsenal, out = {}, real = h.choices, kinds = () => [...document.querySelectorAll('.hz-card')].map((c) => [c.querySelector('.hd b').textContent, c.querySelector('[data-kind]').dataset.kind, c.querySelector('.last')?.textContent ?? '', (() => { const v = c.querySelector('canvas'); if (!v) return 0; const d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; })()]);
      const show = (set) => { h.closeCard(); h.choices = () => set.map(([kind, id]) => ({ kind, id })); h.pendingLevels = 1; h.giftsDue = 0; h.openLevelUp(); h.choices = real; return kinds(); };
      F.empty(1); h.hero.hero = 'elior'; for (const k in h.passives) h.passives[k] = 0; A.lv.set('blade', 5); h.passives.reach = 1; A.lv.set('flame', 2);
      out.one = show([['weapon', 'blade'], ['weapon', 'flame'], ['passive', 'might']]); out.two = show([['weapon', 'pillar'], ['weapon', 'lion'], ['passive', 'swift']]); out.three = show([['weapon', 'seraphs'], ['weapon', 'chains'], ['weapon', 'hallowed']]); out.four = show([['weapon', 'frost'], ['weapon', 'spark'], ['weapon', 'bow']]);
      // What touches him as the card opens is thrown off as it closes, and none is hurt.
      h.closeCard(); F.empty(1); A.clear(); A.evolved.clear(); const f = h.spawnFoe(10, 0, 'knight'); f.hp = f.maxHp = 1e6; h.hurtHero = () => false; F.step(1 / 60); h.choices = () => ['swift', 'vigor', 'armor'].map((id) => ({ kind: 'passive', id })); h.pendingLevels = 1; F.step(1 / 60); const open = !!h.overlay; F.press('hz_card_0'); h.choices = real; F.step(0.15); out.off = [open, Math.hypot(f.x, f.y) > 20, f.hp === f.maxHp, f.maxHp - f.hp, [...A.lv].join()]; h.swarm.clear();
      // The partner a finished weapon waits for comes about three times as often.
      const share = () => { let n = 0; for (let i = 0; i < 1500; i++) if (h.choices().some((c) => c.id === 'might')) n++; return n / 1500; };
      A.lv.clear(); A.lv.set('blade', 5); for (const k in h.passives) h.passives[k] = 0; const before = share(); A.lv.set('blade', 6); out.share = [+before.toFixed(2), +share().toFixed(2)];
      let twice = 0; for (let i = 0; i < 400; i++) { const c = h.choices(); if (new Set(c.map((o) => o.kind + o.id)).size !== 3) twice++; } out.twice = twice;
      return out;
    });
    assert.deepEqual(cards.one.map((c) => c.slice(0, 3)), [['Covenant Blade', 'weapon', 'Needs Might to evolve'], ['Hand of Flame', 'weapon', 'Reach: you have it. Evolves at level 6'], ['Might', 'partner', 'Covenant Blade evolves with it at level 6']], 'a card says what it still needs, and a partner is shown as one');
    for (const c of [...cards.one, ...cards.two, ...cards.three, ...cards.four]) assert.ok(c[1] !== 'weapon' ? c[3] === 0 : c[3] > 300, `${c[0]}: a weapon's picture is cut from its own effect (${c})`);
    assert.ok(cards.two[2][1] === 'passive' && cards.off.slice(0, 3).every(Boolean) && cards.twice === 0 && cards.share[1] > cards.share[0] * 1.7, `the horde is thrown off as a card closes, a finished weapon's partner comes oftener, and no card offers one thing twice (${JSON.stringify(cards.share)}, ${cards.off})`);

    // ---- the gifts: at the sixth level and the twelfth, one of three, two a run, and each does what it says
    const gifts = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = {};
      F.again(); const A = h.arsenal; F.empty(1); const offers = []; h.level = 5; h.xp = 0;
      for (let n = 0; n < 9; n++) { const at = h.level; while (h.level === at) h.collect('gem', 3); while (h.pendingLevels && !h.overlay) { h.openLevelUp(); offers.push([document.querySelector('[data-k=hz_level] h2').textContent, document.querySelectorAll('.hz-card [data-kind=gift]').length, new Set(h.offer).size]); F.press('hz_card_0'); } }
      out.offers = offers; out.had = h.gifts.size; out.rows = h.stats().find(([k]) => k === 'Gifts')?.[1].split(', ').length;
      // A chest's card is never one, and with two had none is offered.
      h.giftsDue = 1; h.pendingLevels = 1; h.openLevelUp(); out.third = document.querySelectorAll('.hz-card [data-kind=gift]').length; h.closeCard(); h.giftsDue = 0; h.pendingLevels = 0;
      const only = (id, hero = 'elior') => { F.empty(1); A.clear(); h.hero.hero = hero; h.gifts.clear(); h.gifts.add(id); h.hurtHero = () => false; h.stillT = 0; for (const k in h.cds) h.cds[k] = 0; h.tagUntil = 0; for (const k in h.passives) h.passives[k] = 0; };
      only('trumpets'); A.lv.set('blade', 1); A.volleys = 0; A.trumpets = 0; const f = h.spawnFoe(40, 0); f.speed = 0; f.hp = f.maxHp = 1e9; f.mass = 1; F.step(20, () => { if (A.trumpets) return false; f.x = 40; f.y = 0; f.kx = f.ky = 0; }); out.trumpets = [A.volleys, f.kx > 100]; F.step(0.3); out.trumpets.push(f.x > 80);
      only('lamp'); h.hero.look(1); h.ui.pressed.add('dash'); F.step(0.3); out.lamp = [A.fires.filter((q) => q.t >= 0).length]; const g = h.spawnFoe(40, 0); g.speed = 0; g.hp = g.maxHp = 1e9; F.step(0.6); out.lamp.push(g.hp < g.maxHp); F.step(2.2); out.lamp.push(A.fires.filter((q) => q.t >= 0).length);
      const sw = () => { h.cds.switch = 0; h.tagUntil = 0; h.switchHero(); const c = h.cds.switch; h.tagWindow(); return [c, +(h.tagUntil - h.time.now / 1000).toFixed(1)]; };
      only('two'); const quick = sw(); h.gifts.clear(); out.two = [quick, sw()];
      const crit = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(h), 'crit'); Object.defineProperty(h, 'crit', { get: () => 0, configurable: true });
      only('firstfruits'); const q = h.spawnFoe(40, 0); q.hp = q.maxHp = 1e6; h.damage(q, 10, 0, 0, 0); const a = 1e6 - q.hp; h.damage(q, 10, 0, 0, 0); out.first = +(a / (1e6 - q.hp - a)).toFixed(2);
      only('still'); h.auto = false; F.stick = [0, 0]; const d0 = h.dmgMult, r0 = h.areaMult; F.step(0.45); const wait = h.dmgMult === d0; F.step(0.1); out.still = [wait, +(h.dmgMult / d0).toFixed(2), +(h.areaMult / r0).toFixed(2), h.stillRing.visible]; F.stick = [1, 0]; F.step(0.05); out.still.push(h.dmgMult === d0, h.stillRing.visible); F.stick = null;
      only('gleaning'); h.hp = h.maxHp * 0.5; h.xp = 0; for (let i = 0; i < 24; i++) h.collect('gem', 0); const none = h.hp; h.collect('gem', 0); out.glean = [+(none / h.maxHp).toFixed(2), +(h.hp / h.maxHp).toFixed(2)]; h.clock += 1; for (let i = 0; i < 24; i++) { h.clock += 0.2; h.collect('gem', 0); } h.collect('gem', 0); out.glean.push(+(h.hp / h.maxHp).toFixed(2));
      delete h.crit; h.gifts.clear(); h.pendingLevels = 0;
      return out;
    });
    assert.ok(gifts.offers.filter((o) => o[1] === 3).length === 2 && gifts.offers[0][0] === 'A gift' && gifts.offers[0][1] === 3 && gifts.offers.every((o) => o[2] === 3 && (o[1] === 3 || o[1] === 0)) && gifts.had === 2 && gifts.rows === 2 && gifts.third === 0, `gifts come at the sixth and the twelfth level, three to choose from, two a run (${JSON.stringify(gifts)})`);
    assert.ok(gifts.trumpets[0] === 10 && gifts.trumpets[1] && gifts.trumpets[2] && gifts.lamp[0] === 4 && gifts.lamp[1] && gifts.lamp[2] === 0, `the Trumpets sound at the tenth volley, and the dash leaves burning ground for a while (${JSON.stringify(gifts)})`);
    assert.deepEqual([gifts.two, gifts.first, gifts.still, gifts.glean], [[[2.5, 2.6], [5, 1.6]], 2, [true, 1.3, 1.3, true, true, false], [0.5, 0.54, 0.54]], 'and the other four do what they say');
    console.log(`Power: ten weapons look other when evolved; all at once among 200 foes ${evo.cost[0]} ms a step at the middle, ${evo.cost[1]} at the ninetieth, ${evo.cost[2]} effects at most; six gifts, each as it says; a waited-for partner ${cards.share.join(' to ')}`);
    await p.close();

    // The largest text on the smallest phone: a gift card and a weapon card, all three reached by keys and in the page.
    const se = await open({ width: 375, height: 667 }, '&nocamp&fresh', { reducedMotion: 'reduce' }, () => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ textSize: 'xxl', reduceFlashes: true, v: 5 })));
    for (const gift of [1, 0]) {
      await E(se, (gift) => { const h = window.__remnant.horde; window.F.empty(1); h.closeCard(); h.giftsDue = gift; h.pendingLevels = 1; h.openLevelUp(); }, gift); await se.waitForTimeout(700);
      const fit = []; for (let i = 0; i < 3; i++) { fit.push(await E(se, (i) => { const c = document.querySelector(`[data-k=hz_card_${i}]`); c.focus(); c.scrollIntoView({ block: 'nearest' }); const b = c.getBoundingClientRect(), n = document.querySelector('[data-k=hz_level] .in').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= n.top - 2 && b.bottom <= n.bottom + 2 && c.scrollWidth <= c.clientWidth + 1 && [...c.querySelectorAll('b, .does, .last')].every((e) => e.scrollWidth <= e.clientWidth + 1); }, i)); }
      assert.deepEqual(fit, [true, true, true], `each card fits an iPhone SE at the largest text (${gift ? 'gifts' : 'weapons'}: ${fit})`);
      await se.keyboard.press('Digit3'); assert.ok(await E(se, () => !window.__remnant.horde.overlay), 'and is taken by its number');
    }
    const calm = await E(se, () => { const h = window.__remnant.horde, F = window.F, A = h.arsenal; F.empty(1); A.evolved.clear(); A.lv.set('blade', 6); h.passives.might = 1; const zoom = h.cameras.main.zoom; h.evolve(); const o = [h.slow, h.cameras.main.zoom === zoom]; F.step(0.1); o.push(h.ui.banner.text, A.anims.some((a) => a.t >= 0 && a.img.texture.key === 'arts-tirzah')); return o; });
    assert.deepEqual(calm, [1, true, 'Sword of the Spirit', true], 'with Reduce motion an evolution is its light alone');
    await se.close();
  }

  // ---- the streak, the eyes at a transformation, and the Trinity's film when it is at hand
  {
    const p = await open({ width: 393, height: 852 });
    const run = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, S = h.streak, out = {}; h.hurtHero = () => false;
      const fell = (n) => { for (let i = 0; i < n; i++) { const f = h.spawnFoe(400, 400); f.hp = 1; h.damage(f, 1e6, 0, 0, 0); h.pickups.clear(); } };
      F.empty(3); S.reset(); fell(9); F.step(0.1); out.hid = h.ui.texts.streak.visible; fell(1); F.step(0.2); out.shown = [h.ui.texts.streak.visible, h.ui.texts.streak.text];
      // Held while a card is open and while a monarch comes; lost after two seconds and a half.
      h.pendingLevels = 1; h.openLevelUp(); const t = S.t; F.step(4, null, false); out.held = S.t === t; h.closeCard(); h.pendingLevels = 0; F.step(2.6); out.lost = S.n;
      fell(24); h.pickups.drop('gem', 240, 0, 1); h.pickups.drop('gem', 300, 0, 1); { const f = h.spawnFoe(400, 400); f.hp = 1; h.damage(f, 1e6, 0, 0, 0); } out.gems = [230, 290].map((x) => h.pickups.list.find((d) => d.alive && d.x >= x && d.x < x + 30)?.pull);
      fell(34); const near = h.spawnFoe(150, 0), far = h.spawnFoe(230, 0), hp = near.hp; h.swarm.rebuild(); { const f = h.spawnFoe(400, 400); f.hp = 1; h.damage(f, 1e6, 0, 0, 0); } out.stagger = [S.n, near.slowT > 0.9, far.slowT > 0, near.hp === hp];
      h.formUses = 0; fell(59); h.gauge = 0; fell(1); out.gauge = [S.n, +h.gauge.toFixed(2)];
      F.empty(3); for (let i = 0; i < 50; i++) { const f = h.spawnFoe(80 + (i % 5) * 8, (i % 10) * 6); f.hp = f.maxHp = 1e6; } F.step(1 / 60); S.t = 9; fell(130); out.strike = [S.n, S.gave.strike]; F.step(0.6); out.struck = h.swarm.list.filter((f) => f.alive && f.hp < f.maxHp).length; S.t = 9; fell(160); out.early = S.gave.strike; h.clock += 20; fell(1); out.again = S.gave.strike; out.best = S.best;
      // What a monarch's fall sweeps away does not count.
      const n = S.n; h.hush = true; h.hush = false; const f = h.spawnFoe(60, 0); h.sweep(f); out.swept = S.n === n; F.empty(1);
      // A transformation shows whose it is.
      h.cutIn.next = 0; h.gauge = 1; h.ui.pressed.add('form'); F.step(0.1); out.eyes = [h.cutIn.shown, h.cutIn.active, h.ink.drawn.burst, h.cutIn.img.displayList === h.uiLayer, h.ink.marks[0].img.displayList === h.worldLayer]; F.step(1); out.gone = h.cutIn.active; h.endForm();
      out.row = h.stats().find(([k]) => k === 'Longest streak')?.[1];
      return out;
    });
    assert.deepEqual([run.hid, run.shown, run.held, run.lost], [false, [true, '10 in a row'], true, 0], 'a streak is told from ten, holds its breath under a card, and ends two and a half seconds after the last');
    assert.deepEqual([run.gems, run.stagger, run.gauge], [[true, false], [60, true, false, true], [120, 0.27]], `twenty-five draw the near gems, sixty stagger the near foes unhurt, a hundred and twenty fill a quarter of the gauge (${JSON.stringify(run)})`);
    assert.ok(run.strike[0] === 250 && run.strike[1] === 1 && run.struck >= 5 && run.early === 1 && run.again === 2 && run.best === 411 && run.row === '411' && run.swept, `two hundred and fifty strike the thickest knots, and not again within twenty seconds (${JSON.stringify(run)})`);
    assert.deepEqual([run.eyes, run.gone], [[1, true, 1, true, true], false], 'the hero\'s eyes and his ink are shown on the Horde\'s own layers as he transforms');

    const trinity = async (page, warm) => {
      await E(page, () => { const h = window.__remnant.horde, F = window.F; F.empty(3); h.hurtHero = () => false; h.hero.hero = 'elior'; h.formT = 0; for (const k in h.gauges) h.gauges[k] = 0; h.arsenal.clear(); h.filmFor = ''; h.filmT = 0; h.gauges.elior = 1; h.gauges.uri = 1; h.gauges.barak = 0.4; F.step(1.2); window.cold = h.filmFor; h.gauges.barak = 0.6; });
      if (warm) { await E(page, () => window.F.step(1.2)); await page.waitForTimeout(700); }
      return E(page, () => { const h = window.__remnant.horde, F = window.F; for (let i = 0; i < 40; i++) { const a = i * 2.4, f = h.spawnFoe(Math.cos(a) * 60, Math.sin(a) * 60); f.hp = f.maxHp = 1e6; } F.step(1 / 60); const n = h.trinities, t = h.stageT; h.gauges.barak = 1; h.ui.pressed.add('form'); F.step(0.2, null, false); return { cold: window.cold, asked: h.filmFor, film: !!document.querySelector('[data-k=ult_film]'), held: !!h.overlay && h.time.paused, moved: +(h.stageT - t).toFixed(2), told: h.trinities - n, hit: h.swarm.list.filter((f) => f.alive && f.hp < f.maxHp).length, spent: Object.values(h.gauges).every((g) => g < 0.1) }; });
    };
    const plain = await trinity(p, false); await E(p, () => window.F.step(1.5));
    assert.ok(plain.cold === '' && !plain.film && plain.told === 1 && plain.spent && plain.moved > 0, `with no film at hand the Trinity falls at once, and none was fetched before it was near (${JSON.stringify(plain)})`);
    const shown = await trinity(p, true);
    assert.ok(shown.asked === 'army' && shown.film && shown.held && shown.moved < 0.05 && shown.told === 1 && shown.hit === 0, `with it ready the field is held and the film shown (${JSON.stringify(shown)})`);
    await p.waitForTimeout(500); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/s6-film-a.png` });
    // Held to skip, as on the journey; the three blows fall as it ends.
    await p.mouse.move(180, 400); await p.mouse.down(); await p.waitForFunction(() => !window.__remnant.horde.overlay, null, { timeout: 20000 }); await p.mouse.up();
    const after = await E(p, () => { const h = window.__remnant.horde, F = window.F; F.step(0.7); return { banner: h.ui.banner.text, hit: h.swarm.list.filter((f) => f.alive && f.hp < f.maxHp).length, running: !h.time.paused }; });
    assert.ok(after.banner === 'Trinity' && after.hit > 10 && after.running, `and as it ends all three blows fall (${JSON.stringify(after)})`);
    const gone = await E(p, () => { const h = window.__remnant.horde; const f = h.film('army', () => { window.late = true; }); return [f, !!h.overlay]; }); await E(p, () => window.F.again()); await p.waitForTimeout(400);
    assert.deepEqual([gone, await E(p, () => [!!window.late, !!document.querySelector('[data-k=ult_film]'), window.__remnant.horde.time.paused])], [[true, true], [false, false, false]], 'a run left under a film takes it along');
    console.log(`Streaks: told from ten, paid at 25, 60, 120 and 250, ${run.struck} foes struck; the eyes and the ink on their own layers; the Trinity falls at once without a film, and behind it with one`);
    await p.close();
  }

  // ---- the standards: raised by a monarch's fall and kept, what they open, and older records
  {
    const p = await open({ width: 375, height: 667 }, '&nocamp&fresh', {}, () => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ textSize: 'xxl', v: 5 })));
    const st = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = {}, rec = () => h.save.horde; h.hurtHero = () => false; h.fastEntrance = true;
      const fell = (stage, muts, low) => { F.empty(stage); h.muts = muts; h.least = 1; h.hp = h.maxHp; h.raiseBoss(); F.step(0.6); if (low) { h.hp = h.maxHp * 0.4; F.step(0.05); h.hp = h.maxHp; } for (let i = 0; i < 400 && h.boss; i++) { h.boss.hit(1e12); F.step(1 / 30, null, false); h.hp = h.maxHp; } h.raisedNow = [...h.raised]; };
      rec() && delete rec().lands; fell(1, [], true); out.one = { ...rec().lands }; F.step(3.2, () => { h.pendingLevels = 0; }, false); out.line = document.querySelector('[data-k=hz_raised]')?.textContent; out.roads = document.querySelectorAll('[data-k=hz_next],[data-k^=hz_road_]').length; out.wrote = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /save|slot/i.test(k) && localStorage.getItem(k).includes('"horde"')))).horde?.lands; h.closeCard();
      fell(1, ['iron'], false); out.two = { ...rec().lands }; F.step(3.2, () => { h.pendingLevels = 0; }, false); h.closeCard();
      fell(1, [], false); out.same = { ...rec().lands }; out.said = h.raised; F.step(3.2, () => { h.pendingLevels = 0; }, false); h.closeCard();
      // It fell, and then he did: the standard stands.
      h.muts = []; h.fall(); out.kept = { ...rec().lands };
      return out;
    });
    assert.deepEqual([st.one, st.two, st.same, st.kept], [{ ashen: 1 }, { ashen: 7 }, { ashen: 7 }, { ashen: 7 }], `a land's standards are raised one by one, and kept though the run falls (${JSON.stringify(st)})`);
    assert.ok(st.line.startsWith('A standard raised here') && st.roads === 2 && st.wrote.ashen === 1 && st.said.length === 3 && st.said[2].includes('Roar of the Lion'), `the card shows them, the save has them at once, and three open the Lion (${JSON.stringify(st)})`);
    await E(p, () => window.F.again());
    const camp = await E(p, () => {
      const h = window.__remnant.horde, F = window.F, out = {}, all = ['ashen', 'shinar', 'valley', 'hunt', 'plague', 'cinders', 'graves', 'mire', 'pit'], q = (k) => document.querySelector(`[data-k=${k}]`), open = (n, more = {}) => { h.closeCard(); const lands = {}; for (let i = 0; i < n; i++) { const id = all[Math.floor(i / 3)]; lands[id] = (lands[id] ?? 0) | (1 << (i % 3)); } h.save.horde = { best: 3, runs: 4, kills: 9, bestKills: 9, embers: 0, lands, ...more }; h.openCamp(); };
      open(2); out.two = [q('hz_start_lion').disabled, !!q('hz_mut_moonless'), q('hz_standards').querySelectorAll('svg').length, q('hz_next_standard').textContent]; const order = [...document.querySelectorAll('[data-k=hz_camp] .in [data-k]')].map((e) => e.dataset.k); out.order = ['hz_mode_sally', 'hz_standards', 'hz_board', 'hz_muts', 'hz_deeds'].map((k) => order.indexOf(k));
      const p = document.querySelector('[data-k=hz_camp] .fpage'), g = q('hz_begin').getBoundingClientRect(); out.fits = p.scrollWidth <= innerWidth + 1 && g.bottom <= innerHeight && [...p.querySelectorAll('[data-k=hz_standards] span')].every((e) => e.scrollWidth <= e.clientWidth + 1);
      open(3); F.press('hz_start_lion'); out.three = [q('hz_start_lion').getAttribute('aria-pressed'), h.save.horde.start]; F.press('hz_begin'); out.lion = h.arsenal.level('lion');
      open(11); out.eleven = [q('hz_start_chains').disabled, q('hz_start_frost').disabled, !!q('hz_mut_moonless')];
      open(18); F.press('hz_mut_moonless'); out.moon = [...h.save.horde.muts]; F.press('hz_begin'); out.veil = [h.light.veil, h.muts.join()]; F.empty(1); F.step(0.1); const N = h.light.night; F.step(2); const r = h.light.glows[0].scaleX; out.night = [N.visible && N.alpha > 0.6, N.displayList === h.worldLayer]; h.light.veil = 1; F.step(1 / 60); out.reach = +(r / h.light.glows[0].scaleX).toFixed(2); F.step(2); out.night.push(N.visible);
      // Eighteen: a gift at the third level too, and a third road (one alone in Today's Horde).
      h.level = 2; h.xp = 0; h.giftsDue = 0; while (h.level < 3) h.collect('gem', 3); out.gift = h.giftsDue; h.pendingLevels = 0; h.giftsDue = 0;
      h.openCleared({ silver: 1 }); out.roads = document.querySelectorAll('[data-k=hz_next],[data-k^=hz_road_]').length; h.closeCard(); h.daily = true; h.openCleared({ silver: 1 }); out.day = document.querySelectorAll('[data-k=hz_next],[data-k^=hz_road_]').length; h.closeCard(); h.daily = false;
      open(0, { best: 1, sallies: 1 }); out.sally = !!q('hz_mut_iron'); open(0, { best: 2 }); out.shut = !q('hz_mut_iron'); h.closeCard();
      return out;
    });
    assert.ok(camp.two[0] && !camp.two[1] && camp.two[2] === 9 && camp.two[3].startsWith('At 3') && camp.fits && camp.order.every((n, i, a) => n >= 0 && (!i || n > a[i - 1])), `the camp: the run, the standards, then what is kept, the hardships and the deeds, fitting an iPhone SE at the largest text (${JSON.stringify(camp)})`);
    assert.deepEqual([camp.three, camp.lion, camp.eleven, camp.moon, camp.veil, camp.reach], [['true', 'lion'], 1, [false, true, false], ['moonless'], [0.6, 'moonless'], 0.6], 'three open the Lion, nine the Chains, twelve Moonless, whose lantern reaches less far');
    assert.deepEqual(camp.night, [true, true, false], 'the dark lies over the foes too on a moonless field, and nowhere else');
    assert.deepEqual([camp.gift, camp.roads, camp.day, camp.sally, camp.shut], [1, 3, 1, true, true], 'eighteen a gift at the third level, six a third road, and a Sally held the hardships');
    // Older and damaged records, read as the game reads them.
    const reads = (horde) => E(p, (horde) => { const h = window.__remnant.horde; h.closeCard(); h.bank(); const k = 'remnant-phaser.save.v2', s = JSON.parse(localStorage.getItem(k)); s.horde = horde; localStorage.setItem(k, JSON.stringify(s)); window.F.again({}); return h.save.horde; }, horde);
    const old = await reads({ best: 4, runs: 7, kills: 900, bestKills: 300, embers: 55, board: { might: 2 }, muts: ['iron'], nights: 1, events: { shrine: 3 }, start: 'hallowed', mode: 'night', dayRun: '2026-12-01', dayBest: { key: '2026-12-01', stage: 3, kills: 80 } });
    assert.ok(old && old.lands.ashen === 1 && old.lands.shinar === 1 && old.lands.valley === 1 && Object.keys(old.lands).length === 3 && old.embers === 55 && old.board.might === 2 && old.nights === 1 && old.start === 'hallowed' && old.mode === 'night' && old.dayBest.stage === 3 && old.muts.join() === 'iron', `an older record is given the monarchs it shows were felled, and keeps the rest (${JSON.stringify(old)})`);
    const bad = await reads({ best: 9, runs: 1, kills: 0, bestKills: 0, bestStreak: -4, lands: { ashen: 15, nowhere: 7, mire: 'x', pit: 2.9 }, muts: ['moonless', 'none'], start: 'frost', mode: 'sally', sallies: 'many' });
    assert.ok(bad && JSON.stringify(bad.lands) === '{"ashen":7,"pit":2}' && bad.bestStreak === 0 && bad.muts.length === 0 && bad.start === undefined && bad.mode === 'sally' && bad.sallies === 0, `a damaged one is repaired, and given nothing it has not won (${JSON.stringify(bad)})`);
    await p.close();
    console.log('Standards: three to a land, raised by falls and kept at once; what 3, 6, 9, 12 and 18 open; older and damaged records read');
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('horde power: all checks passed');
} catch (e) {
  console.error(e);
  console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await done();
}
