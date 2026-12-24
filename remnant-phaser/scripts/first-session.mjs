// The first session. The time from Begin to the first landed blow, before and after three husks open the journey; the
// opening talk as it always was behind them; a held button that skips a scene and gives everything the scene gives; a
// lesson for each hero taken for the first time, cleared by real input; the Moves pages naming the control in use; the
// optional HEAVY touch button; and the first cards of the Horde and the Watch, once each. At the largest text on an
// iPhone SE the lessons leave their buttons free and the cards fit whole; the Moves pages and the Codex scroll by keys;
// another journey loaded over the first fight is not caught in it. Run after `npm run build`.
// `node scripts/first-session.mjs lessons` runs the parts named (time, load, skip, lessons, moves, heavy, cards, old).
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const parts = process.argv.slice(2), part = (p) => !parts.length || parts.includes(p);
const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout }).catch((e) => { throw Error(`${e.message}\n${fn}\n${errors.join('\n')}`); });
const PC = { viewport: { width: 844, height: 390 } };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const newPage = async (options, settings) => {
  const page = await (await browser.newContext(options)).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript((st) => { if (!localStorage.getItem('remnant-phaser.settings.v1')) localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify(st)); }, { quality: 'low', fps: 'auto', v: 5, master: 0, ...settings });
  return page;
};
const world = (page) => until(page, () => window.__remnant?.world?.player && window.__remnant.world.ready && !window.__remnant.world.transitioning);
const home = async (page, flags = '') => { await page.goto(base + '?debug&fixedstep' + flags); await page.waitForSelector('[data-k=title_first]'); await E(page, () => document.querySelector('[data-k=title_first]').click()); await world(page); };
/** A journey past its opening, in the hall, with the tips on. */
const begun = async (page, flags = '&coach') => {
  await page.goto(base + '?debug&autostart&fresh&fixedstep'); await world(page);
  await E(page, () => { const w = window.__remnant.world, s = w.save; Object.assign(s.flags, { intro_done: true, relic_taken: true, ending_done: true }); s.coached = { combo: 2, dodge: 2, parry: 2, sub: 2, echo: 2, mantle: 2 }; w.persist(); });
  await page.goto(base + '?debug&autostart&fixedstep' + flags); await world(page);
  await until(page, () => window.__remnant.world.player.onGround);
};

/** Keys on the game's own frames (as in combat-moves.mjs): each step waits for its condition on the player `a`, then sends
 * its keys; `press` lets go a frame later, `down` and `up` hold. The runner delivers keys up to a second late. */
const keys = async (page, steps) => {
  await E(page, (steps) => {
    const w = window.__remnant.world, send = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
    const queue = steps.map((s) => ({ ...s, when: new Function('a', `return ${s.when ?? 'true'}`) })), lift = [];
    let frame = 0;
    window.route = { at: 0, done: false };
    const tick = () => {
      if (++frame > 900) { window.route.lost = true; w.events.off('postupdate', tick); return; }
      while (lift.length && lift[0].at <= frame) send(lift.shift().code, false);
      const s = queue[window.route.at];
      if (!s) { if (!lift.length) { window.route.done = true; w.events.off('postupdate', tick); } return; }
      if (!s.when(w.player) || s.press?.some((c) => lift.some((l) => l.code === c))) return;
      for (const c of s.down ?? []) send(c, true);
      for (const c of s.press ?? []) { send(c, true); lift.push({ code: c, at: frame + 1 }); }
      for (const c of s.up ?? []) send(c, false);
      window.route.at++;
    };
    w.events.on('postupdate', tick);
  }, steps);
  await until(page, () => window.route.done || window.route.lost, null, 180000);
  const at = await E(page, () => (window.route.lost ? window.route.at : -1));
  assert.equal(at, -1, `the keys stopped at step ${at + 1} of ${steps.length}: ${JSON.stringify(steps[at])}`);
};

/**
 * The first session's clock, in the page, on the game's own frames: play counts a sixtieth a frame (?fixedstep), a
 * scene's scripted waits and a doorway's fade count what they take, and a line of talk counts as long as it takes to
 * read at 200 words a minute (never less than it takes to type out) and a third of a second to press on. The player
 * goes straight on: right, a jump at what stops him, a strike at a foe in reach. `first` is the clock at his first blow.
 */
const play = (page) => E(page, () => {
  const w = window.__remnant.world, G = window.__remnant.G;
  const m = window.meter = { play: 0, talk: 0, scene: 0, lines: [], first: 0, room: '', felled: 0, least: 1, hint: '', hints: [] };
  const say = G.ui.hint.bind(G.ui);
  G.ui.hint = (t) => { if (t) m.hints.push(t); return say(t); };
  const send = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  const held = new Set(), hold = (code, on) => { if (on !== held.has(code)) { send(code, on); on ? held.add(code) : held.delete(code); } };
  const hit = w.heroHit.bind(w);
  w.heroHit = (...a) => { if (!m.first) { m.first = m.play + m.talk + m.scene; m.room = w.room.id; } return hit(...a); };
  let last = performance.now(), line = '', n = 0, still = 0, at = 0;
  const kills = w.save.kills;
  const tick = () => {
    const now = performance.now(), dt = (now - last) / 1000; last = now; n++;
    m.felled = w.save.kills - kills; m.least = Math.min(m.least, w.player.hp / w.player.maxHp);
    m.hint ||= document.querySelector('.hint')?.textContent ?? '';
    if (window.stopPlay) { for (const c of [...held]) hold(c, false); w.events.off('postupdate', tick); return; }
    const box = document.querySelector('.dialogue');
    if (box || G.inCutscene || w.transitioning) for (const c of [...held]) hold(c, false);
    if (box) {
      const choices = [...box.querySelectorAll('.choices button')], ready = choices.length || box.querySelector('.next').style.display !== 'none', text = box.querySelector('.text').textContent;
      if (!ready || text === line) return;
      line = text; m.lines.push(text);
      const words = (text + ' ' + choices.map((c) => c.textContent).join(' ')).trim().split(/\s+/).length;
      m.talk += Math.max((text.length / 2) * 0.022, words / (200 / 60)) + 1 / 3;
      if (choices.length) choices[0].click(); else setTimeout(() => { send('Enter', true); send('Enter', false); }, 170);
      return;
    }
    if (G.inCutscene || w.transitioning) { m.scene += dt; return; }
    m.play += 1 / 60;
    const p = w.player, foe = w.foes().filter((f) => f.alive).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    const d = foe ? foe.x - p.x : 1e9, near = foe && Math.abs(d) < 34, way = foe && Math.abs(d) < 260 ? Math.sign(d) : 1;
    // In the hall, with nothing in sight yet, he waits; on the road he walks on.
    const go = foe || w.save.flags.intro_done;
    const turn = near && Math.sign(d) !== p.face && p.state === 'free';
    hold('ArrowRight', !!go && way > 0 && (!near || turn)); hold('ArrowLeft', !!go && way < 0 && (!near || turn));
    still = go && !near && Math.abs(p.x - at) < 0.5 ? still + 1 : 0; at = p.x;
    hold('Space', (still > 6 && p.onGround && !held.has('Space')) || (held.has('Space') && !p.onGround && p.body.velocity.y < 0));
    hold('KeyJ', !!near && !turn && n % 6 < 3);
  };
  w.events.on('postupdate', tick);
});
const meter = (page) => E(page, () => window.meter);

try {
  if (part('time')) {
    // ---- after: Begin on a new journey
    const page = await newPage(PC);
    await home(page);
    await play(page);
    await until(page, () => window.__remnant.world.classic.ents.some((e) => e.kind === 'husk' && e.body.onGround), null, 120000);
    await page.screenshot({ path: 'qa/first-husks.png' });
    assert.equal(await E(page, () => window.__remnant.G.inCutscene), false, 'the player has the controls while the husks are in the hall');
    await until(page, () => window.meter.first && window.__remnant.world.save.flags.intro_done && !window.__remnant.G.inCutscene, null, 240000);
    await E(page, () => { window.stopPlay = true; });
    const after = await meter(page);
    assert.equal(after.room, 'sanctuary');
    assert.equal(after.felled, 3, 'the three husks fell before the talk');
    assert.match(after.hint, /Cut them down with J/, `the fight names the control in use (${after.hint})`);
    // Said once each: written again every frame, the words never faded in.
    // (The first may have come before the meter was in.)
    assert.ok(after.hints.length <= 2 && new Set(after.hints).size === after.hints.length && /Again as each blow lands/.test(after.hints.at(-1)), `the fight's hints, once each (${after.hints.length}: ${[...new Set(after.hints)]})`);
    const gave = await E(page, () => { const s = window.__remnant.world.save; return { expedition: !!s.flags.expedition, quest: s.quests.m_expedition, affinity: s.affinity.azriel, hp: window.__remnant.world.player.hp / window.__remnant.world.player.maxHp, combo: s.coached.combo }; });
    assert.ok(gave.expedition && gave.quest?.stage === 0 && gave.affinity === 1 && gave.hp === 1, `the opening gives what it gave, and he goes on whole (${JSON.stringify(gave)})`);

    // ---- before: a journey left during the fight goes on from the talk, as every journey used to begin
    await E(page, () => { const w = window.__remnant.world, s = w.save; delete s.flags.intro_done; delete s.flags.expedition; s.quests = {}; s.room = 'sanctuary'; s.spawn = 'start'; s.updated = Date.now(); w.persist(); });
    const again = await page.context().newPage();
    await page.close();
    await again.goto(base + '?debug&fixedstep'); await again.waitForSelector('[data-k=title_first]');
    assert.equal(await E(again, () => document.querySelector('[data-k=title_first]').textContent), 'Continue');
    await E(again, () => document.querySelector('[data-k=title_first]').click()); await world(again);
    await play(again);
    await until(again, () => window.meter.first, null, 240000);
    const before = await meter(again);
    await again.close();
    assert.equal(before.room, 'ashen_road', 'straight to the talk: the fight is not met twice');
    assert.deepEqual(after.lines, before.lines, 'the opening talk is word for word the same behind the fight');
    assert.ok(before.lines.length === 9 && before.lines[0].startsWith('Elior. You\'re on the expedition'), `nine lines (${before.lines.length})`);
    console.log(`First landed blow: ${before.first.toFixed(1)} s from Begin before, ${after.first.toFixed(1)} s now (the talk is ${before.talk.toFixed(1)} s of reading, ${after.lines.length} lines, word for word the same)`);
    assert.ok(before.first > 40 && after.first < 8, `the first blow comes within eight seconds (${after.first.toFixed(1)} s; it was ${before.first.toFixed(1)} s)`);
  }

  if (part('load')) {
    // ---- another journey loaded from the menu over the fight: it is its own, the hall's door opens, nothing is retold,
    // and a hero it has long played (a save from before the lessons) is not taught again
    const page = await newPage(PC);
    await begun(page);
    const other = await E(page, () => {
      const w = window.__remnant.world, s = JSON.parse(JSON.stringify(w.save));
      Object.assign(s, { room: 'sanctuary', spawn: 'start', level: 22, playtime: 5000, playableHero: 'uri', uri: { level: 22, xp: 40 }, coached: { combo: 2, dodge: 2, parry: 2, sub: 2, echo: 2, mantle: 2 } });
      delete s.flags.lessons_v1; delete s.flags.cold_open;
      return JSON.stringify(s);
    });
    for (const [when, ready] of [['before a husk has dropped', () => window.__remnant?.world?.player && window.__remnant.world.ready], ['with the husks in the hall', () => window.__remnant?.world?.classic?.ents.filter((e) => e.kind === 'husk').length === 3]]) {
      await E(page, (raw) => { window.__remnant.world.persist = () => {}; localStorage.setItem('remnant-phaser.active-slot', '0'); localStorage.setItem('remnant-phaser.save.slot1', raw); }, other);
      await page.goto(base + '?debug&autostart&fresh&fixedstep&coach');
      // In the page's own frame: the menu holds the world from the moment it is up.
      await until(page, (ready) => { if (!new Function(`return (${ready})()`)()) return false; window.__remnant.G.ui.openMenu('system'); return true; }, ready.toString(), 120000);
      const at = await E(page, () => ({ intro: !!window.__remnant.world.save.flags.intro_done, husks: window.__remnant.world.classic.ents.filter((e) => e.kind === 'husk').length }));
      assert.deepEqual(at, { intro: false, husks: when.startsWith('before') ? 0 : 3 }, `a new journey, ${when}`);
      await page.click('[data-k=ld1]');
      await until(page, () => window.__remnant.world.save.level === 22 && !window.__remnant.world.transitioning && !document.querySelector('.menu'));
      const was = await E(page, () => { const w = window.__remnant.world; window.saw = { husks: 0, talk: 0, card: '' }; let n = 0; const t = () => { window.saw.husks = Math.max(window.saw.husks, w.classic.ents.filter((e) => e.kind === 'husk').length); if (document.querySelector('.dialogue') || window.__remnant.G.inCutscene) window.saw.talk++; window.saw.card ||= document.querySelector('.coach')?.dataset.k ?? ''; if (++n > 270) { window.saw.done = true; w.events.off('postupdate', t); } }; w.events.on('postupdate', t); return { affinity: w.save.affinity.azriel, seen: w.save.coached.uri }; });
      await until(page, () => window.saw.done, null, 120000);
      const saw = await E(page, () => ({ ...window.saw, room: window.__remnant.world.room.id, affinity: window.__remnant.world.save.affinity.azriel }));
      assert.ok(saw.room === 'sanctuary' && saw.husks === 0 && saw.talk === 0 && saw.affinity === was.affinity, `${when}: the loaded journey has no husks and no opening (${JSON.stringify(saw)})`);
      assert.ok(was.seen === 1 && saw.card !== 'coach_uri', `${when}: Uri, played before the lessons were made, is not taught (${JSON.stringify([was, saw])})`);
      // Out by the door.
      await E(page, () => { const w = window.__remnant.world, x = w.room.exits.find((e) => e.to === 'ashen_road'); w.player.placeAt(x.x * 16 - 24, (x.y + x.h) * 16, 1); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true })); });
      await until(page, () => window.__remnant.world.room.id === 'ashen_road');
      await E(page, () => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight', bubbles: true })));
    }
    await page.close();
    console.log('Another journey loaded over the first fight: no husks, no opening, no lesson for a hero already known, and the door opens');
  }

  if (part('skip')) {
    // ---- every scene gives the same skipped as read
    const page = await newPage(PC);
    await page.goto(base + '?debug&nostory&autostart&fresh&fixedstep'); await world(page);
    await E(page, () => { const w = window.__remnant.world; Object.assign(w.save.flags, { intro_done: true, ending_done: true }); w.persist(); });
    await page.goto(base + '?debug&autostart&fixedstep'); await world(page);
    // The Sundered Chains' news waits in the save until it has been told (scripts/posts-ways.mjs): told before any scene
    // begins, so that how long one lasts does not decide which side of its end the news falls on.
    await until(page, () => window.__remnant.world.save.flags.sundered_chains && !window.__remnant.world.save.flags.chains_news);
    const blank = await E(page, () => JSON.stringify(window.__remnant.world.save));
    /** Play a scene to its end, from the same save: read line by line, or with Space held. What it leaves in the save and the room. */
    const run = async (scene, skip) => {
      const t0 = Date.now();
      await E(page, ({ blank, scene, skip }) => {
        const w = window.__remnant.world, G = window.__remnant.G, s = JSON.parse(blank);
        for (const k of Object.keys(w.save)) delete w.save[k];
        Object.assign(w.save, s, { hp: 9999 }, scene.save); Object.assign(w.save.flags, scene.flags);
        w.loadRoom(scene.room, scene.spawn ?? 'start');
        if (scene.at) w.player.placeAt(scene.at[0], scene.at[1], 1);
        window.ran = { done: false, asked: 0, lines: 0, begun: performance.now() };
        const send = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
        const n0 = w.skip.skipped; let f = 0, down = false, line = '', pressed = 0;
        // A press the loaded runner lost is pressed again, as a reader would whose line still stands two seconds on.
        const tick = () => {
          f++;
          const box = document.querySelector('.dialogue'), choices = box ? [...box.querySelectorAll('.choices button')] : [], lore = document.querySelector('.lore-card button');
          if (w.save.flags[scene.sets] && !box && !G.inCutscene) { if (down) send('Space', false); window.ran.done = true; window.ran.skips = w.skip.skipped - n0; window.ran.frames = f - (window.ran.from ?? 0); window.ran.secs = (performance.now() - window.ran.begun) / 1000; w.events.off('postupdate', tick); return; }
          if (choices.length) { if (!choices[0].asked) { choices[0].asked = true; window.ran.asked++; if (down) { send('Space', false); down = false; } /* past the 150 ms a new layer lets presses by (ui/dom.ts) */ setTimeout(() => choices[scene.pick ?? 0].click(), 220); } return; }
          // Held: one press, from the scene's first moments until it skips.
          if (skip) { if (!down && f > 3 && w.skip.skipped === n0) { send('Space', true); down = true; } else if (down && w.skip.skipped > n0) { send('Space', false); down = false; window.ran.from = f; } return; }
          if (lore) lore.click();
          else if (box && box.querySelector('.next').style.display !== 'none') { const t = box.querySelector('.text').textContent, news = t !== line; if (news) window.ran.lines++; if (news || f - pressed > 120) { line = t; pressed = f; setTimeout(() => { send('Enter', true); send('Enter', false); }, 170); } }
        };
        w.events.on('postupdate', tick);
      }, { blank, scene, skip });
      await until(page, () => window.ran.done, null, 180000);
      // What a scene does a moment after it ends (a caption put away, a door) happens too.
      await page.waitForTimeout(300);
      await until(page, () => !document.querySelector('.skip-scene'), null, 20000);
      return E(page, () => {
        const w = window.__remnant.world, s = w.save;
        return { ran: window.ran, left: { flags: s.flags, quests: s.quests, keyItems: s.keyItems, abilities: s.abilities, lore: s.lore, affinity: s.affinity, choices: s.choices, materials: s.materials, items: s.inventory.map((i) => i.id).sort(), echoes: s.echoes.map((e) => e.species), silver: s.silver, statPoints: s.statPoints, level: s.level, room: w.room.id, gate: w.gateClosed, x: Math.round(w.player.x / 16),
          foes: w.classic.ents.filter((e) => e.isFoe).map((e) => `${e.kind}:${e.elite ?? ''}`).sort(), people: w.classic.ents.filter((e) => e.prompt && e.kind).map((e) => e.kind).sort() } };
      });
    };
    // Each begins by itself, as in play (the opening on arrival, the rest where their triggers stand); `sets` is its mark.
    const scenes = [
      { name: 'The opening', room: 'sanctuary', sets: 'intro_done', flags: { intro_done: false, cold_open: true } },
      { name: 'The temple steps', trigger: 'steps_cutscene', sets: 'collapsed' },
      { name: 'The relic', trigger: 'relic', sets: 'relic_taken' },
      { name: 'Tobiah', trigger: 'tobiah', sets: 'tobiah_resolved', pick: 1, flags: { relic_taken: true } },
      { name: 'The Regent', trigger: 'regent', sets: 'regent_met', flags: { relic_taken: true } },
    ];
    const triggers = await E(page, () => Object.fromEntries(Object.values(window.__remnant.rooms).flatMap((r) => r.ents.filter((e) => e.t === 'trigger').map((e) => [e.id, { room: r.id, at: [(e.x + 0.5) * 16, (e.y + e.h) * 16] }]))));
    for (const s of scenes) {
      if (s.trigger) Object.assign(s, triggers[s.trigger]);
      const read = await run(s, false), held = await run(s, true);
      assert.deepEqual(held.left, read.left, `${s.name}: skipped, it leaves the save and the room as reading it does`);
      assert.equal(held.ran.asked, read.ran.asked, `${s.name}: its question is still asked`);
      assert.ok(held.ran.skips === 1 && held.ran.secs < read.ran.secs, `${s.name}: one hold skipped it (${JSON.stringify(held.ran)} against ${JSON.stringify(read.ran)})`);
      assert.ok(held.ran.frames < 150, `${s.name}: over within moments of the skip (${held.ran.frames} frames)`);
      console.log(`${s.name}: ${read.ran.lines} lines read in ${read.ran.secs.toFixed(0)} s, skipped it is over ${held.ran.frames} frames later${read.ran.asked ? ' with its question asked' : ''}; flags, quests, items, abilities and room the same`);
    }
    await page.close();

    // ---- by touch: a tap reads on, a hold fills the ring and skips; the choice still waits to be made
    const phone = await newPage(PHONE);
    await phone.goto(base + '?debug&autostart&fresh&fixedstep'); await world(phone);
    await E(phone, () => { const w = window.__remnant.world; w.persist(); });
    await phone.goto(base + '?debug&autostart&fixedstep'); await world(phone);
    await phone.waitForSelector('.dialogue');
    const finger = (type) => E(phone, (type) => document.querySelector('.dialogue .text').dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', bubbles: true, clientX: 420, clientY: 330 })), type);
    await until(phone, () => document.querySelector('.dialogue .next').style.display !== 'none');
    const one = await E(phone, () => document.querySelector('.dialogue .text').textContent);
    await finger('pointerdown'); await finger('pointerup');
    await until(phone, (t) => !document.querySelector('.dialogue .text').textContent.startsWith(t.slice(0, 12)), one);
    assert.equal(await E(phone, () => window.__remnant.world.skip.skipped), 0, 'a tap reads on, it does not skip');
    assert.match(await E(phone, () => document.querySelector('.skip-scene').textContent), /^Hold to skip/);
    await finger('pointerdown');
    await until(phone, () => window.__remnant.world.skip.t > 0.45);
    const ring = await E(phone, () => { const c = document.querySelector('.skip-fill'), r = document.querySelector('.skip-scene').getBoundingClientRect(), d = document.querySelector('.dialogue').getBoundingClientRect(); return { u: 1 - c.getAttribute('stroke-dashoffset') / c.getAttribute('stroke-dasharray'), clear: r.bottom < d.top && r.right <= innerWidth && r.top >= 0 }; });
    assert.ok(ring.u > 0.2 && ring.u < 1 && ring.clear, `the ring fills as it is held, clear of the talk (${JSON.stringify(ring)})`);
    await phone.screenshot({ path: 'qa/first-skip-ring.png' });
    await until(phone, () => window.__remnant.world.skip.skipped === 1 && document.querySelectorAll('.dialogue .choices button').length === 2);
    await finger('pointerup');
    assert.equal(await E(phone, () => !!window.__remnant.world.save.flags.intro_done), false, 'the captain still waits for his answer');
    await E(phone, () => document.querySelectorAll('.dialogue .choices button')[1].click());
    await until(phone, () => window.__remnant.world.save.flags.intro_done && !window.__remnant.G.inCutscene && !document.querySelector('.skip-scene'));
    assert.equal(await E(phone, () => window.__remnant.world.save.quests.m_expedition.stage), 0);
    console.log('By touch: a tap reads on; a hold fills the ring and skips to the question, and past it once answered');
    await phone.close();
  }

  if (part('lessons')) {
    const page = await newPage(PC);
    await begun(page);
    await E(page, () => { for (const e of window.__remnant.world.classic.ents) if (e.isFoe) e.remove = true; });
    const card = () => E(page, () => { const c = document.querySelector('.coach'); return c && { k: c.dataset.k, text: c.querySelector('p').textContent, key: c.querySelector('.coach-key').textContent, steps: [...c.querySelectorAll('.coach-steps li')].map((l) => l.textContent) }; });
    const cleared = (n) => until(page, (n) => document.querySelectorAll('.coach-steps .ok').length >= n, n);
    const coached = (h) => E(page, (h) => window.__remnant.world.save.coached[h] ?? 0, h);
    /** Take a hero with the key a player uses, and wait for the lesson. */
    const take = async (h) => {
      // Every toast said from here on, for later news may push it out of the two that stand.
      await E(page, () => { window.__news = []; window.__watch ??= new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.classList?.contains('toast')) window.__news.push(n.textContent); }); window.__watch.observe(document.querySelector('.toasts'), { childList: true }); });
      await keys(page, [{ when: "a.state === 'free' && a.onGround && !(a.switchCd > 0)", press: ['KeyN'] }]);
      await until(page, (h) => window.__remnant.world.player.hero === h, h);
      // Another tip may stand beside it (the Chains', a moment after a finished Chapter I is entered): his own is the one read.
      await until(page, (h) => window.__news.some((t) => t.toLowerCase().startsWith(h)), h);
      const toast = await E(page, (h) => window.__news.filter((t) => t.toLowerCase().startsWith(h)), h);
      assert.ok(toast.length === 1 && toast[0].length < 40, `the toast only names who came (${toast})`);
      await page.waitForSelector(`[data-k=coach_${h}]`);
    };
    const FREE = "a.state === 'free' && a.onGround";

    await take('tirzah');
    let c = await card();
    assert.ok(c.key === 'J' && /Press J/.test(c.text) && c.steps.length === 3, `the first prompt names the key (${JSON.stringify(c)})`);
    await page.screenshot({ path: 'qa/lesson-tirzah.png' });
    await keys(page, [{ when: FREE, press: ['KeyJ'] }]); await cleared(1);
    assert.match((await card()).text, /Hold J/);
    await keys(page, [{ when: FREE, down: ['KeyJ'] }, { when: 'a.bow.charge > 0.66', up: ['KeyJ'] }]); await cleared(2);
    await keys(page, [{ when: FREE, press: ['KeyL'] }, { when: "a.state === 'dodge' && a.st > 0.05", press: ['KeyJ'] }]); await cleared(3);
    await until(page, () => !document.querySelector('.coach')); assert.equal(await coached('tirzah'), 2, 'Tirzah: tried, and never again');
    console.log(`Tirzah: ${c.steps.join(' ')} · each cleared by the keys`);

    // Passing Uri on the way to Barak teaches nothing, and forgets nothing.
    await E(page, () => { const p = window.__remnant.world.player; p.switchCd = 0; });
    await take('uri');
    c = await card();
    assert.equal(c.steps.length, 4, `Uri: four prompts (${c.steps})`);
    await keys(page, [{ when: "a.state === 'free' && !(a.switchCd > 0)", press: ['KeyN'] }]);
    await until(page, () => window.__remnant.world.player.hero === 'barak' && document.querySelector('[data-k=coach_barak]'));
    assert.equal(await coached('uri'), 0, 'left before anything was tried, Uri\'s lesson waits for next time');
    c = await card();
    await page.screenshot({ path: 'qa/lesson-barak.png' });
    await keys(page, [{ when: FREE, press: ['KeyJ'] }, { when: "a.barakDoing === 'jab1'", press: ['KeyJ'] }, { when: "a.barakDoing === 'jab2'", press: ['KeyJ'] }]); await cleared(1);
    await keys(page, [{ when: FREE, down: ['ArrowUp'] }, { press: ['KeyJ'] }, { when: "a.barakDoing === 'volt'", up: ['ArrowUp'] }]); await cleared(2);
    await keys(page, [{ when: FREE, press: ['KeyL'] }, { when: "a.state === 'dodge' && a.st > 0.1", press: ['KeyJ'] }]); await cleared(3);
    await keys(page, [{ when: FREE, press: ['KeyK'] }]); await cleared(4);
    await until(page, () => !document.querySelector('.coach')); assert.equal(await coached('barak'), 2);
    console.log(`Barak: ${c.steps.join(' ')} · each cleared by the keys`);

    // Round to Uri again: his lesson is still there.
    await E(page, () => { window.__remnant.world.player.switchCd = 0; window.__remnant.world.player.switchHero('uri'); });
    await page.waitForSelector('[data-k=coach_uri]');
    c = await card();
    await keys(page, [{ when: FREE, press: ['KeyJ'] }]); await cleared(1);
    await keys(page, [{ when: `${FREE}`, press: ['KeyL'] }, { when: "a.flame.cast === 'dash'", press: ['KeyJ'] }]); await cleared(2);
    await keys(page, [{ when: FREE, down: ['KeyK'] }, { when: 'a.flame.charge > 0.5', up: ['KeyK'] }]); await cleared(3);
    assert.match((await card()).text, /Press C: his shaman/);
    await keys(page, [{ when: FREE, press: ['KeyC'] }]); await cleared(4);
    await until(page, () => !document.querySelector('.coach')); assert.equal(await coached('uri'), 2);
    console.log(`Uri: ${c.steps.join(' ')} · each cleared by the keys`);

    // Learned once: back to each, no card. Replay tutorials: they come again, and holding Interact skips one.
    for (const h of ['barak', 'tirzah', 'uri']) await E(page, (h) => { const p = window.__remnant.world.player; p.switchCd = 0; p.switchHero(h); }, h);
    await E(page, () => new Promise((r) => { let n = 0; const w = window.__remnant.world, t = () => { if (++n > 90) { w.events.off('postupdate', t); r(); } }; w.events.on('postupdate', t); }));
    assert.equal(await card(), null, 'no lesson comes twice');
    await E(page, () => window.__remnant.G.ui.openMenu('set_game')); await page.waitForSelector('[data-k=coach_replay]');
    // (A press in the same instant as the menu opens is the press that opened it, and is dropped.)
    await page.waitForTimeout(250);
    await E(page, () => { document.querySelector('[data-k=coach_replay]').click(); document.querySelector('[data-k=menu_resume]').click(); });
    await page.waitForSelector('[data-k=coach_uri]');
    // Beside the captain, F is his; clear of people and things it skips, and the card says so.
    const clear = await E(page, () => { const w = window.__remnant.world, xs = w.classic.ents.filter((e) => e.prompt).map((e) => e.x); for (let x = 300; x < 800; x += 8) if (xs.every((q) => Math.abs(q - x) > 44)) return x; });
    await E(page, (x) => { const p = window.__remnant.world.player; p.placeAt(x, p.feet, 1); }, clear);
    await until(page, () => /hold F/.test(document.querySelector('[data-k=coach_skip]').textContent));
    await keys(page, [{ when: FREE, down: ['KeyF'] }]);
    await until(page, () => !document.querySelector('.coach')); await keys(page, [{ up: ['KeyF'] }]);
    assert.equal(await coached('uri'), 1, 'skipped is seen');
    console.log('Lessons come once, wait if the hero is left at once, replay from Settings, and skip with a held button');
    await page.close();

    // ---- by touch: Barak's lesson asks for Heavy, whose button is his by default and is lit for it; and with that
    // button switched off nothing is asked for that the screen has not got
    const his = await newPage(PHONE);
    await begun(his);
    await E(his, () => { for (const e of window.__remnant.world.classic.ents) if (e.isFoe) e.remove = true; window.__remnant.world.player.switchHero('barak'); });
    await his.waitForSelector('[data-k=coach_barak]');
    assert.ok(await E(his, () => [...document.querySelectorAll('.coach-steps li')].some((l) => /Chain Lightning/.test(l.textContent))), 'with his button there, Heavy is in the lesson');
    await E(his, () => document.dispatchEvent(new CustomEvent('remnant-coach', { detail: 'heavy' })));
    await until(his, () => window.__remnant.world.hud.btns.find((b) => b.a === 'heavy').fade === 1);
    await his.close();
    const phone = await newPage(PHONE, { heavyButton: false });
    await begun(phone);
    await E(phone, () => { window.__remnant.world.player.switchHero('barak'); });
    await phone.waitForSelector('[data-k=coach_barak]');
    const steps = await E(phone, () => [...document.querySelectorAll('.coach-steps li')].map((l) => l.textContent));
    assert.ok(steps.length === 4 && !steps.some((s) => /Chain Lightning/.test(s)) && steps.some((s) => /Thunder Drop/.test(s)), `no Heavy on this screen, no Heavy in the lesson (${steps})`);
    assert.match(await E(phone, () => document.querySelector('.coach p').textContent), /Press Jab three times/);
    const fit = await E(phone, () => { const c = document.querySelector('.coach').getBoundingClientRect(), s = document.querySelector('[data-k=coach_skip]').getBoundingClientRect(), k = devicePixelRatio, h = window.__remnant.world.hud; return { on: c.left >= 0 && c.right <= innerWidth && c.top >= 0, skip: Math.min(s.width, s.height), over: h.btns.filter((b) => ['attack', 'jump', 'dodge'].includes(b.a) && b.x / k + b.r / k > c.left && b.x / k - b.r / k < c.right && b.y / k - b.r / k < c.bottom).map((b) => b.a) }; });
    assert.ok(fit.on && fit.skip >= 44 && !fit.over.length, `the card fits, its Skip is a thumb's size, and the buttons it names are clear of it (${JSON.stringify(fit)})`);
    await phone.screenshot({ path: 'qa/lesson-touch.png' });
    const cdp = await phone.context().newCDPSession(phone);
    const at = await E(phone, () => { const b = window.__remnant.world.hud.btns.find((x) => x.a === 'attack'), k = devicePixelRatio; return { x: b.x / k, y: b.y / k }; });
    for (let i = 0; i < 40 && !(await E(phone, () => document.querySelectorAll('.coach-steps .ok').length)); i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await phone.waitForTimeout(40);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await phone.waitForTimeout(40);
    }
    assert.ok(await E(phone, () => document.querySelectorAll('.coach-steps .ok').length >= 1), 'thumbs on the real button clear the first prompt');
    await phone.locator('[data-k=coach_skip]').tap();
    await until(phone, () => !document.querySelector('.coach'));
    assert.equal(await E(phone, () => window.__remnant.world.save.coached.barak), 1);
    console.log('By touch: the lesson names the buttons on the screen, clears by the real JAB button, and Skip puts it away');
    await phone.close();

    // ---- the smallest phone at the largest text, upright: the card stays above every button a lesson asks for
    const small = await newPage({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, { textSize: 'xxl' });
    await begun(small);
    // On his own, so no one's talk is offered.
    await E(small, () => { const w = window.__remnant.world; for (const e of w.classic.ents) if (e.isFoe) e.remove = true; });
    const thumb = await small.context().newCDPSession(small);
    for (const [hero, asks] of [['tirzah', ['attack', 'dodge']], ['uri', ['attack', 'dodge', 'echo', 'heavy']], ['barak', ['attack', 'dodge', 'jump', 'heavy']]]) {
      await E(small, (h) => { const p = window.__remnant.world.player; p.switchCd = 0; p.switchHero(h); }, hero);
      await small.waitForSelector(`[data-k=coach_${hero}]`);
      const over = await E(small, (asks) => { const c = document.querySelector('.coach').getBoundingClientRect(), k = devicePixelRatio, hud = window.__remnant.world.hud, p = document.querySelector('.coach p'); return { bottom: c.bottom, skip: Math.min(...['width', 'height'].map((d) => document.querySelector('[data-k=coach_skip]').getBoundingClientRect()[d])), cut: p.scrollWidth > p.clientWidth + 1, found: asks.filter((a) => hud.btns.some((b) => b.a === a && (b.live || a === 'heavy'))), under: hud.btns.filter((b) => asks.includes(b.a) && (b.y - b.r) / k < c.bottom).map((b) => b.a) }; }, asks);
      assert.ok(!over.under.length && !over.cut && over.skip >= 44 && over.found.length === asks.length, `${hero} at Largest on an iPhone SE: ${asks} are all below the card (${JSON.stringify(over)})`);
      await small.screenshot({ path: `qa/lesson-se-largest-${hero}.png` });
    }
    const jab = await E(small, () => { const b = window.__remnant.world.hud.btns.find((x) => x.a === 'attack'), k = devicePixelRatio; return { x: b.x / k, y: b.y / k }; });
    for (let i = 0; i < 40 && !(await E(small, () => document.querySelectorAll('.coach-steps .ok').length)); i++) {
      await thumb.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [jab] }); await small.waitForTimeout(40);
      await thumb.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await small.waitForTimeout(40);
    }
    assert.ok(await E(small, () => document.querySelectorAll('.coach-steps .ok').length >= 1), 'and thumbs on JAB clear the first prompt there too');
    await small.close();
    console.log('On an iPhone SE at the largest text each lesson stands above the buttons it asks for');
  }

  if (part('moves')) {
    const page = await newPage(PC);
    await begun(page, '');
    for (const [hero, tab, least] of [['tirzah', 'tz_moves', 9], ['uri', 'ur_moves', 14], ['barak', 'bk_moves', 12]]) {
      await E(page, (t) => window.__remnant.G.ui.openMenu(t), tab);
      const got = await E(page, (h) => { const p = document.querySelector(`[data-k=moves_${h}]`); return { rows: p.querySelectorAll('[data-k=mv_row]').length, skills: p.querySelectorAll('[data-k=mv_skill]').length, keys: [...new Set([...p.querySelectorAll('.mv-key')].map((k) => k.textContent))], text: p.textContent, wide: p.scrollWidth <= p.clientWidth + 1 }; }, hero);
      assert.ok(got.rows >= least && got.skills >= 3 && got.wide, `${hero}: every move and ability has a row (${got.rows}, ${got.skills})`);
      assert.ok(!/[{}]|undefined/.test(got.text) && got.keys.includes('J') && got.keys.includes('G') && got.keys.includes('L-Shift'), `${hero}: the controls are this player's keys (${got.keys})`);
      await page.screenshot({ path: `qa/moves-${hero}.png` });
      await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('.menu'));
    }
    // The jump the Bearing Wings lend is on every list once he has it, and on none before.
    const third = () => E(page, async () => { const out = []; for (const t of ['moves', 'tz_moves', 'ur_moves', 'bk_moves']) { window.__remnant.G.ui.openMenu(t); await new Promise((r) => setTimeout(r, 60)); const row = [...document.querySelectorAll('.menu-body .mv')].find((x) => /Bearing Wings/.test(x.textContent)); out.push(row?.querySelector('.nm').textContent ?? null); } return out; });
    assert.deepEqual(await third(), [null, null, null, null], 'no third jump before it is given');
    await E(page, () => { window.__remnant.world.save.keyItems.push('eagle_wings', 'bearing_wings'); });
    assert.deepEqual(await third(), Array(4).fill('Third Jump'), 'and then on every hero\'s page');
    await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('.menu'));
    // A key the player has moved, then a pad.
    await E(page, () => { window.__remnant.settings.keys.heavy = ['KeyO']; window.__remnant.G.ui.openMenu('bk_moves'); });
    const keysNow = () => E(page, () => { const r = [...document.querySelectorAll('[data-k=mv_row]')].find((x) => x.textContent.startsWith('Chain Lightning')); return r.querySelector('.mv-key').textContent; });
    assert.equal(await keysNow(), 'O', 'a moved key is the one shown');
    await page.keyboard.press('Escape');
    // The menu opens on the hero in play's own Moves, and Elior's list has the chains.
    await E(page, () => { const w = window.__remnant.world; w.save.playableHero = 'uri'; w.refreshStats(); window.__remnant.G.ui.openMenu('moves'); });
    assert.ok(await E(page, () => /The Sundered Chains/.test(document.querySelector('.menu-body').textContent) && /Item Crash/.test(document.querySelector('.menu-body').textContent)), "Elior's Move list has this build's own moves");
    await page.keyboard.press('Escape'); await until(page, () => !document.querySelector('.menu'));
    await E(page, () => window.__remnant.world.hud.togglePause());
    assert.ok(await E(page, () => !!document.querySelector('[data-k=moves_uri]')), 'the menu opens on the hero in play\'s own Moves');
    await page.keyboard.press('Escape');
    // Rows that only say something are stops too, or the keys and the pad could never scroll these pages. At the
    // largest text on an iPhone SE a card can be taller than the page's view: nothing of it is passed over
    // (twelve pixels is the gap between two cards).
    const small = await newPage({ viewport: { width: 667, height: 375 } }, { textSize: 'xxl' });
    await begun(small, '');
    for (const [pg, tabs] of [[page, ['moves', 'tz_moves', 'ur_moves', 'bk_moves', 'codex']], [small, ['bk_moves', 'codex']]]) for (const tab of tabs) {
      await E(pg, (t) => window.__remnant.G.ui.openMenu(t), tab);
      await pg.waitForTimeout(80);
      const at = () => E(pg, () => { const s = [...document.querySelectorAll('.menu-body .scroll, .menu-body .rows')].find((x) => x.scrollHeight > x.clientHeight + 40); return { in: s.contains(document.activeElement), top: s.scrollTop, end: s.scrollHeight - s.clientHeight, view: s.clientHeight, k: document.activeElement?.textContent.slice(0, 24) }; });
      // From the rail to the tabs above the page, and down into it.
      for (let i = 0; i < 6 && !(await at()).in; i++) await pg.keyboard.press(i % 2 ? 'ArrowDown' : 'ArrowRight');
      let a = await at(), most = a.top;
      assert.ok(a.in, `${tab}: Right, then Down, goes from the sections into the page (${JSON.stringify(a)})`);
      const end = a.end;
      for (let i = 0; i < 140 && a.in && a.top < end - 24; i++) { const was = a.top; await pg.keyboard.press('ArrowDown'); a = await at(); most = Math.max(most, a.top - was); }
      assert.ok(a.in && a.top >= end - 24 && most <= a.view + 12, `${tab}: Down reads the page to its end and passes nothing over (${JSON.stringify({ ...a, most })})`);
      await pg.keyboard.press('Escape'); await until(pg, () => !document.querySelector('.menu'));
    }
    await small.close();
    await page.close();
    console.log('Moves: a page for each hero from the kits\' own rows, naming the keys in use, moved ones too; the keys scroll each, and the Codex, to the end');
  }

  if (part('heavy')) {
    // iPhone SE, and an iPhone 18 Pro with its island, sideways
    for (const [name, w, h, q] of [['iPhone SE', 667, 375, ''], ['iPhone 18 Pro', 874, 402, '&island=left']]) {
      const page = await newPage({ ...PHONE, viewport: { width: w, height: h } });
      await begun(page, q);
      const btn = (a) => E(page, (a) => { const b = window.__remnant.world.hud.btns.find((x) => x.a === a), k = devicePixelRatio; return { x: b.x / k, y: b.y / k, r: b.r / k, live: b.live, on: b.g.visible }; }, a);
      const foe = () => E(page, () => { const w = window.__remnant.world; for (const e of w.classic.ents) if (e.isFoe) e.remove = true; const f = w.classic.spawnEnemy('husk', w.player.x + 60, w.player.feet); f.hp = f.maxHp = 1e7; f.think = function () { this.body.vx = 0; }; });
      await foe();
      await until(page, () => window.__remnant.world.hud.btns.find((b) => b.a === 'parry').fade === 1);
      assert.equal((await btn('heavy')).live, false, `${name}: Elior has no Heavy button until it is asked for`);
      // Tirzah's Recall and Uri's and Barak's Heavy have no other way: it is there in their fights by default, clear of every other control,
      // and gone again with them; a player who has switched it off keeps it off.
      const live = (h) => E(page, (h) => new Promise((done) => { const w = window.__remnant.world, p = w.player; p.switchCd = 0; if (p.hero !== h) p.switchHero(h); let n = 0; const t = () => { if (++n < 40) return; w.events.off('postupdate', t); const hud = w.hud, b = hud.btns.find((x) => x.a === 'heavy'), up = hud.btns.filter((x) => x.live); done({ hero: w.player.hero, live: b.live, face: b.t.text, over: b.live ? up.filter((x) => x !== b && Math.hypot(x.x - b.x, x.y - b.y) < x.r + b.r).map((x) => x.a) : [], size: (b.r * 2 * 1.25) / devicePixelRatio }); }; w.events.on('postupdate', t); }), h);
      const by = {}; for (const h of ['tirzah', 'uri', 'barak', 'elior']) by[h] = await live(h);
      assert.deepEqual(['tirzah', 'uri', 'barak', 'elior'].map((h) => [by[h].hero, by[h].live]), [['tirzah', true], ['uri', true], ['barak', true], ['elior', false]], `${name}: Heavy is there for all but Elior by default (${JSON.stringify(by)})`);
      assert.ok(!by.tirzah.over.length && !by.uri.over.length && !by.barak.over.length && by.uri.size >= 44, `${name}: it covers nothing (${JSON.stringify(by)})`);
      await E(page, () => { window.__remnant.settings.heavyButton = false; });
      assert.ok(!(await live('tirzah')).live && !(await live('uri')).live && !(await live('barak')).live, `${name}: switched off, it stays off`);
      await page.screenshot({ path: `qa/heavy-off-${w}.png` });
      // Off, her Moves page says what Recall needs and gives it back.
      const recall = () => E(page, () => { window.__remnant.G.ui.openMenu('tz_moves'); const r = [...document.querySelectorAll('[data-k=mv_row]')].find((x) => x.textContent.startsWith('Recall')); return { needs: /needs the Heavy button/i.test(r.textContent), offer: !!document.querySelector('[data-k=moves_heavy_on]') }; });
      assert.deepEqual(await recall(), { needs: true, offer: true }, `${name}: without the button Recall cannot be made, and the page offers it`);
      // (A menu lets the tap that opened it go by.)
      await page.waitForTimeout(500); await E(page, () => document.querySelector('[data-k=moves_heavy_on]').click());
      assert.deepEqual(await recall(), { needs: false, offer: false }, `${name}: and there it is`);
      await E(page, () => document.querySelector('[data-k=menu_resume]').click());
      await E(page, () => { delete window.__remnant.settings.heavyButton; }); assert.ok((await live('barak')).live, `${name}: and Auto brings it back`); await page.screenshot({ path: `qa/heavy-barak-${w}.png` }); await live('elior');
      await E(page, () => window.__remnant.G.ui.openMenu('set_controls')); await page.waitForSelector('[data-k=heavy_btnon]');
      const picked = await E(page, () => [...document.querySelectorAll('[data-k^=heavy_btn]')].map((b) => [b.textContent, b.getAttribute('aria-pressed'), Math.min(b.offsetWidth, b.offsetHeight) >= 44]));
      assert.deepEqual(picked, [['Auto', 'true', true], ['On', 'false', true], ['Off', 'false', true]], `${name}: Settings has the three choices, a thumb's size, on Auto until he chooses`);
      await page.waitForTimeout(250);
      await E(page, () => { document.querySelector('[data-k=heavy_btnon]').click(); document.querySelector('[data-k=menu_resume]').click(); });
      await until(page, () => window.__remnant.world.hud.btns.find((b) => b.a === 'heavy').fade === 1);
      // Clear of every other control, at every button size and in either hand.
      for (const set of [{ touchScale: 1 }, { touchScale: 0.8 }, { touchScale: 1.3 }, { touchScale: 1, leftHanded: true }]) {
        const near = await E(page, (set) => {
          Object.assign(window.__remnant.settings, set); const hud = window.__remnant.world.hud; hud.placeTouch();
          const k = devicePixelRatio, b = hud.btns.find((x) => x.a === 'heavy'), o = hud.btns.filter((x) => x !== b && Math.hypot(x.x - b.x, x.y - b.y) < x.r + b.r).map((x) => x.a);
          return { o, reach: (b.r * 2 * 1.25) / k, inside: b.x - b.r > 0 && b.x + b.r < hud.scale.width && b.y - b.r > 0 && b.y + b.r < hud.scale.height };
        }, set);
        assert.ok(!near.o.length && near.inside && (near.reach >= 44 || set.touchScale < 1), `${name} ${JSON.stringify(set)}: Heavy covers nothing and is a thumb's size (${JSON.stringify(near)})`);
      }
      await E(page, () => { Object.assign(window.__remnant.settings, { touchScale: 1, leftHanded: false }); window.__remnant.world.hud.placeTouch(); });
      await page.screenshot({ path: `qa/heavy-${w}.png` });
      // A thumb in the middle of each button gets that button.
      const wrong = await E(page, () => { const hud = window.__remnant.world.hud; for (const b of hud.btns) b.live = true; return hud.btns.filter((b) => hud.btnAt(b.x, b.y) !== b).map((b) => b.a); });
      assert.deepEqual(wrong, [], `${name}: each button answers its own middle`);
      // Uri's wave, by a real touch on it.
      await E(page, () => { const w = window.__remnant.world; w.player.switchCd = 0; w.player.switchHero('uri'); });
      const cdp = await page.context().newCDPSession(page), at = await btn('heavy');
      await until(page, () => window.__remnant.world.player.state === 'free');
      for (let i = 0; i < 20 && !(await E(page, () => window.__remnant.world.player.flame.tally.waves + window.__remnant.world.player.flame.tally.greats)); i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] }); await page.waitForTimeout(60);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(200);
      }
      assert.ok(await E(page, () => window.__remnant.world.player.flame.tally.waves + window.__remnant.world.player.flame.tally.greats > 0), `${name}: a thumb on it is Uri's Heavy`);
      // Out of the fight it goes; with Smart buttons off it stays.
      await E(page, () => { const w = window.__remnant.world; w.player.hp = w.player.maxHp; for (const e of w.classic.ents) if (e.isFoe) e.remove = true; });
      await until(page, () => { const b = window.__remnant.world.hud.btns.find((x) => x.a === 'heavy'); return !b.live && b.fade === 0; });
      await E(page, () => { window.__remnant.settings.smartButtons = false; });
      await until(page, () => window.__remnant.world.hud.btns.find((x) => x.a === 'heavy').live);
      // The editor has it, and keeps where it is put.
      await E(page, () => { window.__remnant.settings.smartButtons = true; window.__remnant.G.ui.openMenu('set_controls'); }); await page.waitForSelector('[data-k=tc_edit]'); await page.waitForTimeout(250);
      await E(page, () => document.querySelector('[data-k=tc_edit]').click()); await page.waitForSelector('[data-ctl=heavy]'); await page.waitForTimeout(250);
      await E(page, () => {
        const c = document.querySelector('[data-ctl=heavy]'), r = c.getBoundingClientRect(), st = document.querySelector('.tce-stage'), x = r.left + r.width / 2, y = r.top + r.height / 2;
        st.setPointerCapture = () => {};
        const ev = (t, el, dx, dy) => el.dispatchEvent(new PointerEvent(t, { pointerId: 3, pointerType: 'touch', bubbles: true, clientX: x + dx, clientY: y + dy }));
        ev('pointerdown', c, 0, 0); ev('pointermove', st, -120, -60); ev('pointerup', st, -120, -60);
        document.querySelector('[data-k=ed_done]').click();
      });
      assert.ok(await E(page, () => !document.querySelector('.tc-editor')), `${name}: Done closes the editor`);
      const moved = await btn('heavy');
      assert.ok(Math.abs(moved.x - (at.x - 120)) < 2 && Math.abs(moved.y - (at.y - 60)) < 2, `${name}: it goes where it was dragged (${JSON.stringify([at, moved])})`);
      await page.close();
      console.log(`HEAVY on an ${name}: by default for all but Elior, his when asked for, off when switched off, only in fights, clear of every control at each size and hand, Uri's by a thumb, placed in the editor`);
    }
  }

  if (part('cards')) {
    const words = (page, k) => E(page, (k) => { const l = document.querySelector(`[data-k=first_${k}]`); return l && { text: l.textContent, card: l.querySelector('[data-card]').dataset.card, ...(() => { const b = l.querySelector('.panel').getBoundingClientRect(), p = l.querySelector('.panel p'), f = l.querySelector('.fc-foot').getBoundingClientRect(); return { fits: b.top >= 0 && b.bottom <= innerHeight && l.scrollWidth <= innerWidth && p.scrollHeight <= p.clientHeight + 1 && f.bottom <= b.bottom, at: [p.scrollHeight, p.clientHeight, f.bottom, b.bottom] }; })() }; }, k);
    for (const [mode, opts] of [['horde', { viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['watch', PC]]) {
      const page = await newPage(opts), sc = mode === 'horde' ? 'horde' : 'watch';
      const enter = async () => { await page.goto(base + '?debug&posts&coach'); await page.waitForSelector(`[data-k=title_${mode}]`); await E(page, (m) => document.querySelector(`[data-k=title_${m}]`).click(), mode); await until(page, (m) => window.__remnant?.[m]?.ui, sc); };
      await enter();
      await page.waitForSelector(`[data-k=first_${mode}]`);
      const clock = () => E(page, (m) => { const s = window.__remnant[m]; return m === 'horde' ? { t: s.stageT, foes: s.swarm.count } : { t: s.foes.filter((f) => f.alive).length, foes: s.w.kills ?? 0 }; }, sc);
      const seen = [];
      for (let i = 0; i < 3; i++) {
        const c = await words(page, mode); seen.push(c.text);
        assert.ok(c.card === String(i) && c.fits, `${mode}: card ${i + 1} (${JSON.stringify(c)})`);
        await page.screenshot({ path: `qa/first-${mode}-${i + 1}.png` });
        await page.waitForTimeout(250);
        // A tap on the phone; a key, then a click, then Escape on a computer.
        if (mode === 'horde') await page.locator(`[data-k=first_${mode}]`).tap(); else if (i === 0) await page.keyboard.press('KeyZ'); else if (i === 1) await page.mouse.click(300, 200); else await page.keyboard.press('Escape');
        if (i < 2) await until(page, ({ m, n }) => document.querySelector(`[data-k=first_${m}] [data-card]`)?.dataset.card === String(n), { m: mode, n: i + 1 });
        if (i === 1) assert.deepEqual(await clock(), { t: 0, foes: 0 }, `${mode}: nothing has begun behind the cards`);
      }
      assert.match(seen[0], mode === 'horde' ? /your left thumb.*Tap for the next/ : /Click the wall.*Press any button/, 'in the words of the device');
      assert.ok(/What you do/.test(seen[0]) && /What grows/.test(seen[1]) && (mode === 'horde' ? /What ends it/ : /What comes round/).test(seen[2]), 'what you do, what grows, what ends it or comes round');
      await until(page, (m) => !document.querySelector(`[data-k=first_${m}]`), mode);
      await until(page, (m) => { const s = window.__remnant[m]; return m === 'horde' ? s.stageT > 0.2 && !s.overlay : s.foes.some((f) => f.alive); }, sc);
      await page.screenshot({ path: `qa/first-${mode}-after.png` });
      // Once: the next visit goes straight in.
      await enter();
      await until(page, (m) => { const s = window.__remnant[m]; return m === 'horde' ? s.stageT > 0.2 : s.foes.some((f) => f.alive); }, sc);
      assert.equal(await words(page, mode), null, `${mode}: the cards come once`);
      await page.close();
      console.log(`${mode === 'horde' ? 'The Horde' : 'The Watch'}: three cards, one press each, before anything begins; the second visit has none`);
    }
    // On a pad, sideways: one press, one card, and the press goes no further.
    const page = await newPage({ viewport: { width: 667, height: 375 } });
    await page.addInitScript(() => { const pad = { index: 0, id: 'DualSense Wireless Controller', mapping: 'standard', connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 })) }; window.__pad = pad; navigator.getGamepads = () => [pad]; });
    await page.goto(base + '?debug&posts&coach'); await page.waitForSelector('[data-k=title_horde]'); await E(page, () => document.querySelector('[data-k=title_horde]').click());
    await page.waitForSelector('[data-k=first_horde]');
    for (const [i, b] of [0, 2, 12].entries()) {
      await page.waitForTimeout(250);
      // A pad is read only by the page in front (core/input.ts).
      await page.bringToFront(); await E(page, () => window.dispatchEvent(new Event('focus')));
      const c = await words(page, 'horde');
      assert.ok(c.fits, `sideways on an iPhone SE the card fits, its words and its last line whole (${JSON.stringify(c)})`);
      if (i === 1) await page.screenshot({ path: 'qa/first-horde-sideways.png' });
      await E(page, (b) => { window.__pad.buttons[b] = { pressed: true, touched: true, value: 1 }; }, b);
      await until(page, (n) => (document.querySelector('[data-k=first_horde] [data-card]')?.dataset.card ?? '3') === String(n), i + 1);
      await E(page, (b) => { window.__pad.buttons[b] = { pressed: false, touched: false, value: 0 }; }, b);
    }
    await page.close();
    console.log('On a pad: one button, one card');
    // At the largest text, on the smallest screens sideways, every word and the line that says how to go on still show.
    for (const [w, h] of [[568, 320], [667, 375]]) for (const mode of ['horde', 'watch']) {
      const p = await newPage({ viewport: { width: w, height: h } }, { textSize: 'xxl' });
      await p.goto(base + '?debug&posts&coach'); await p.waitForSelector(`[data-k=title_${mode}]`); await E(p, (m) => document.querySelector(`[data-k=title_${m}]`).click(), mode);
      await p.waitForSelector(`[data-k=first_${mode}]`);
      for (let i = 0; i < 3; i++) {
        const c = await words(p, mode);
        assert.ok(c.card === String(i) && c.fits, `${mode} ${w}×${h} at Largest: card ${i + 1} fits (${JSON.stringify(c)})`);
        if (i === 2 && w === 568) await p.screenshot({ path: `qa/first-${mode}-largest.png` });
        await p.waitForTimeout(250); await p.keyboard.press('KeyZ');
        await until(p, ({ m, n }) => (document.querySelector(`[data-k=first_${m}] [data-card]`)?.dataset.card ?? '3') === String(n), { m: mode, n: i + 1 });
      }
      await p.close();
    }
    console.log('Sideways at the largest text every card shows whole');
  }

  if (part('old')) {
    // ---- a journey from before: nothing it has already played is taught again
    const page = await newPage(PC);
    await page.goto(base + '?debug&nostory&autostart&fresh'); await world(page);
    await E(page, () => {
      const w = window.__remnant.world, s = w.save;
      w.player.switchHero('uri'); w.player.switchCd = 0;
      Object.assign(s, { playtime: 5000, level: 12, archer: { ...s.archer, xp: 40 }, horde: { best: 2, runs: 3, kills: 90, bestKills: 40 } });
      delete s.flags.lessons_v1; delete s.flags.cold_open; delete s.coached; delete s.flags.intro_done;
      w.persist();
    });
    await page.goto(base + '?debug&autostart&coach'); await world(page);
    const s = await E(page, () => { const s = window.__remnant.world.save; return { cold: s.flags.cold_open, coached: s.coached, level: s.level, hero: s.playableHero, husks: window.__remnant.world.classic.ents.filter((e) => e.isFoe).length }; });
    assert.ok(s.cold && s.husks === 0 && s.level === 12, `no new fight on an old journey (${JSON.stringify(s)})`);
    assert.ok(s.coached.tirzah === 1 && s.coached.uri === 1 && s.coached.horde === 1 && !s.coached.barak && !s.coached.watch, `what it has played counts as seen, what it has not is still to come (${JSON.stringify(s.coached)})`);
    await page.close();
    console.log('A journey from before: no fight, no lesson for a hero already played, no Horde cards; Barak and the Watch still to come');
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser first session: all checks passed');
} finally {
  await browser.close();
  close();
}
