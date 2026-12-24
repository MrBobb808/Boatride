// Bosses that read a habit (src/game/counsel.ts): the Crimson Marshal (rolls chained), the Locust King (Balm drunk in
// his reach), the Weigher (one blow over and over), the Prince of the Storm (hanging in the air) and the Prince of
// Grecia (staying far off). For each, by real presses in his own arena: the habit is answered with his own move and one
// spoken line, never sooner than its cooldown; varied play draws no answer; the answer stops when the habit does; it can
// be dodged at a fresh hero's stats, in his first phase and his last. One press is one blow to the Weigher, for every
// hero's abilities, and what comes by itself (the shaman's chants, the Firestorm's falls) is none. Normal is rarer, the Prince of Tyrus reads for
// himself, the Rush's boss answers too, and the line fits a phone. Driven frame by frame at 60 fps.
// Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
/** Arena, the habit, the move that answers it, and its mark on the boss while it runs. */
const BOSSES = {
  marshal: { room: 'marshal_throne', habit: 'roll', atk: 'combo' },
  locust_king: { room: 'brood_chamber', habit: 'balm', atk: 'dive' },
  weigher: { room: 'hall_of_scales', habit: 'repeat', atk: 'count' },
  storm_prince: { room: 'storm_ziggurat', habit: 'air', atk: 'sweep' },
  grecia_prince: { room: 'grecia_throne', habit: 'range', atk: 'charge' },
};
/** The least seconds of play between two answers, by difficulty (SHARP in counsel.ts, restated: the promise under test). */
const EVERY = { normal: 30, hard: 13, merciless: 10 };

const open = async (viewport, difficulty = 'hard', quality = 'low', extra = {}, story = false) => {
  const ctx = await browser.newContext({ viewport, ...extra });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript(([bossDifficulty, quality]) => localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ fps: 'auto', quality, bossDifficulty })), [difficulty, quality]);
  await page.goto(base + `?debug&posts${story ? '' : '&nostory'}&autostart&fresh&fixedstep`);
  await page.waitForFunction(() => window.__remnant?.world?.player?.onGround, null, { timeout: 60000 });
  if (story) {
    // The modes run on the story: a journey past its opening, with two of the five beaten.
    await page.evaluate(() => { const w = window.__remnant.world; Object.assign(w.save.flags, { intro_done: true, relic_taken: true, ch10_intro: true, ch1_done: true, ending_done: true }); w.save.defeated = ['marshal', 'locust_king']; w.persist(); });
    await page.goto(base + '?debug&posts&autostart&fixedstep');
    await page.waitForFunction(() => window.__remnant?.world?.player?.onGround && !window.__remnant.G.inCutscene, null, { timeout: 60000 });
  }
  await page.evaluate(() => {
    const { world: w, game } = window.__remnant; game.loop.stop();
    const draw = game.scene.render;
    window.drawn = (on) => { game.scene.render = on ? draw : () => {}; };
    window.drawn(false);
    // The same dice every time.
    let s = 7; window.seed = (n) => { s = n; };
    Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let now = game.loop.time;
    const c = w.controls, up = [];
    /** Press a button this frame and let it go on the next. */
    const press = (k) => { if (!up.includes(k)) { c.setTouch(k, true); up.push(k); } };
    window.log = [];
    /** Play `n` frames, `play(p, b, press)` choosing each one's presses. Blows land and throw him,
     * but take one health, so a fresh hero lives to the end; each is kept. */
    window.run = (n, play, stop) => {
      for (let i = 0; i < n; i++) {
        const p = w.player, b = w.cboss;
        if (stop?.(p, b)) return true;
        const let_go = up.splice(0);
        c.setTouchAxis(0, 0);
        play?.(p, b, press, c, i);
        for (const k of let_go) if (!up.includes(k)) c.setTouch(k, false);
        game.step(now += 1000 / 60, 1000 / 60);
        // The follow settles as the camera is drawn; undrawn frames still move it.
        if (game.scene.render !== draw) w.cameras.main.preRender();
      }
      for (const k of up.splice(0)) c.setTouch(k, false);
      c.setTouchAxis(0, 0);
      return !!stop?.(w.player, w.cboss);
    };
    /** Into the boss's own arena by its own trigger, until he fights. */
    window.fight = (room, phase = 1) => {
      for (const f of Object.keys(w.save.flags)) delete w.save.flags[f];
      Object.assign(w.save.flags, { ch10_boundary_open: true, brood_cleared: true, ...window.flags });
      w.save.defeated = [];
      w.loadRoom(room, 'start');
      window.run(20);
      const t = w.triggers.find((t) => t.id.endsWith('_start'));
      w.player.placeAt(t.r.centerX, t.r.bottom, 1);
      if (!window.run(1800, null, (_p, b) => b && ['idle', 'attack'].includes(b.state))) throw Error(`${room}: the fight never began (${w.cboss?.state})`);
      const b = w.cboss;
      b.phase = phase;
      b.hp = b.maxHp = 1e9; b.poise = b.maxPoise = 1e9;
      const take = w.classic.playerView.takeHit.bind(w.classic.playerView);
      window.log.length = 0;
      w.classic.playerView.takeHit = (h) => { const ok = take({ ...h, dmg: 1 }); if (ok) window.log.push({ t: w.counsel.t, atk: b.atk ?? b.acts?.[0].atk, own: h.src === b, step: b.step, mark: h.src?.numeral > 0 }); return ok; };
      return b.key;
    };
    const to = (p, b) => Math.sign(b.x - p.x) || 1;
    window.PLAYS = {
      // The five habits.
      roll: (p, b, press, c) => { const d = b.x - p.x; c.setTouchAxis(Math.abs(d) > 30 ? Math.sign(d) : p.face, 0); if (p.state === 'free') press('dodge'); },
      balm: (p, b, press, c) => { const d = Math.abs(b.x - p.x); if (d > 120 && p.state === 'free') c.setTouchAxis(to(p, b), 0); w.save.balm = 9; window.sip = (window.sip ?? 0) + 1; if (d < 200 && window.sip > 240 && p.state === 'free' && p.onGround) { window.sip = 0; p.hp = p.maxHp * 0.6; press('heal'); } },
      repeat: (p, b, press, c, i) => { if (Math.abs(b.x - p.x) > 40 && p.state === 'free') c.setTouchAxis(to(p, b), 0); if (i % 8 === 0) press('attack'); },
      air: (p, b, press, c, i) => { const d = b.x - p.x; if (Math.abs(d) > 70) c.setTouchAxis(Math.sign(d), 0); if (p.onGround && i % 4 === 0) press('jump'); },
      range: (p, b, press, c) => { const w_ = w.gw * 16, d = p.x - b.x; let dir = Math.sign(d) || 1; if (p.x < 90) dir = 1; if (p.x > w_ - 90) dir = -1; if (Math.abs(d) < 330) c.setTouchAxis(dir, 0); if (Math.abs(d) < 120 && p.state === 'free' && b.state === 'idle') press('dodge'); },
      // Play that mixes: he closes, strikes twice, a heavy blow, a leap with a cut in it, a throw, a step back, one roll.
      mixed: (p, b, press, c, i) => {
        const beat = Math.floor(i / 36) % 10, first = i % 36 === 0, d = b.x - p.x;
        if (beat !== 7 && Math.abs(d) > 40) c.setTouchAxis(Math.sign(d), 0);
        if (beat === 7) c.setTouchAxis(-Math.sign(d), 0);
        if (!first) { if (beat === 4 && i % 36 === 12) press('attack'); return; }
        if (beat === 0 || beat === 1 || beat === 6) press('attack');
        if (beat === 2 || beat === 8) press('heavy');
        if (beat === 4) press('jump');
        if (beat === 5) press('parry');
        if (beat === 9) press('dodge');
      },
      still: null,
    };
    // What a player who has read the answer does about it, a tenth of a second or so after its tell.
    window.DODGES = {
      // Let the held cut hang, and roll once when the blade glints.
      roll: (p, b, press, c) => { c.setTouchAxis(Math.sign(b.x - p.x), 0); const T = 0.74 / Math.min(b.spd, 1.15); if (p.state === 'free' && (b.step === 0 ? b.st > 0.48 / b.spd - 0.14 : b.st > T - 0.16)) press('dodge'); },
      // Off the mark on the floor as he drops on it.
      balm: (p, b, press, c) => { c.setTouchAxis(p.x < w.gw * 8 ? 1 : -1, 0); if (b.step === 2 && p.state === 'free') press('dodge'); },
      // Walk out along the count, one way.
      repeat: (p, b, press, c) => { window.way ??= p.x < w.gw * 8 ? 1 : -1; c.setTouchAxis(window.way, 0); },
      // Come down.
      air: () => {},
      // Through him each time he comes.
      range: (p, b, press, c) => { const d = b.x - p.x; c.setTouchAxis(Math.sign(d) || 1, 0); if (b.step === 1 && Math.abs(d) < 150 && p.state === 'free') press('dodge'); },
    };
    /** Keep the habit until he answers it, then `then` until the answer is over; which of its blows landed. */
    window.meet = (habit, then) => {
      const n = window.answers().length;
      if (!window.run(3000, window.PLAYS[habit], () => window.answers().length > n)) return null;
      window.log.length = 0; window.way = null;
      const b = w.cboss, act = () => (b.acts ? b.acts[0].atk : b.state === 'attack' ? b.atk : null), atk = act(), t0 = w.counsel.t;
      window.run(600, then, () => act() !== atk);
      const secs = w.counsel.t - t0;
      // The last numerals burst after his hand has fallen.
      if (habit === 'repeat') window.run(80, then);
      return { atk, secs: +secs.toFixed(2), hits: window.log.filter((h) => habit === 'repeat' ? h.mark : habit === 'roll' ? h.own && h.step === 1 : h.own).length };
    };
    window.answers = () => w.counsel.answered.map((a) => ({ ...a }));
  });
  return { page, E: (fn, arg) => page.evaluate(fn, arg), ctx };
};

const PHONE = { width: 956, height: 440 };
const only = process.env.ONLY?.split(',');
/** Run jobs a few at a time: each is a page of its own. */
const pool = async (jobs, width = 3) => { const left = [...jobs]; await Promise.all(Array.from({ length: width }, async () => { while (left.length) await left.shift()(); })); };

try {
  await pool(Object.entries(BOSSES).filter(([k]) => !only || only.includes(k)).map(([key, def]) => async () => {
    const { page, E, ctx } = await open(PHONE);
    // ---- varied play draws no answer; the habit does, his own move each time, his line once, never too soon; and it
    // stops with the habit
    const r = await E((def) => {
      const w = window.__remnant.world, K = w.counsel, out = {};
      window.seed(11); window.fight(def.room);
      let t0 = K.t; window.run(1700, window.PLAYS.mixed);
      out.mixed = { secs: K.t - t0, n: window.answers().length };
      window.seed(12); window.fight(def.room);
      const moves = [], lines = [];
      t0 = K.t;
      window.run(2700, (p, b, ...rest) => {
        const a = window.answers();
        if (a.length > moves.length) { moves.push(b.acts?.[0].atk ?? b.atk); lines.push(document.querySelector('#ui > .caption')?.textContent ?? ''); }
        window.PLAYS[def.habit](p, b, ...rest);
      });
      const list = window.answers();
      out.habit = { secs: K.t - t0, at: list.map((a) => a.t - t0), habits: list.map((a) => a.habit), spoke: list.map((a) => a.spoke), moves, lines, name: w.cboss.name };
      // Two and a half seconds to let go of it, then longer than his cooldown.
      window.run(190, window.PLAYS.mixed); const n = window.answers().length, t1 = K.t;
      window.run(1200, window.PLAYS.mixed); out.after = { secs: K.t - t1, n: window.answers().length - n };
      return out;
    }, def);
    const at = r.habit.at.map((t) => +t.toFixed(1));
    assert.ok(r.mixed.secs > 20 && r.mixed.n === 0, `${key}: ${r.mixed.secs.toFixed(0)} s of varied play and he answers nothing (${r.mixed.n})`);
    assert.ok(at.length >= 2, `${key}: the habit is answered, and answered again (${at})`);
    assert.ok(at.every((t, i) => !i || t - at[i - 1] >= EVERY.hard - 0.05), `${key}: never within ${EVERY.hard} s of the last (${at})`);
    assert.ok(r.habit.habits.every((h) => h === def.habit) && r.habit.moves.every((m) => m === def.atk), `${key}: he answers ${def.habit} with his ${def.atk} (${r.habit.moves})`);
    assert.deepEqual(r.habit.spoke, at.map((_, i) => i === 0), `${key}: he speaks the first time only`);
    assert.ok(r.habit.lines[0].startsWith(`${r.habit.name}: “`) && r.habit.lines[0].length < 110 && r.habit.lines.slice(1).every((l) => l === ''), `${key}: one short line, once (${JSON.stringify(r.habit.lines)})`);
    assert.ok(r.after.secs > EVERY.hard && r.after.n === 0, `${key}: the habit stops and so does he (${r.after.n} in ${r.after.secs.toFixed(0)} s)`);

    // ---- it can be dodged by a fresh hero, first phase and last; keeping the habit through it is what costs
    const d = await E((def) => {
      const out = {};
      for (const phase of [1, 3]) {
        window.seed(5); window.fight(def.room, phase);
        out[phase] = { dodged: [window.meet(def.habit, window.DODGES[def.habit]), window.meet(def.habit, window.DODGES[def.habit])], kept: [] };
        if (phase === 1) for (let i = 0; i < 3; i++) out[phase].kept.push(window.meet(def.habit, window.PLAYS[def.habit]));
      }
      return out;
    }, def);
    for (const phase of [1, 3]) for (const m of d[phase].dodged) assert.ok(m && m.atk === def.atk && m.hits === 0, `${key}: phase ${phase}: told and dodged (${JSON.stringify(d[phase].dodged)})`);
    const kept = d[1].kept.map((m) => m?.hits ?? 0);
    assert.ok(kept.some((n) => n > 0), `${key}: carrying the habit through it is struck (${kept})`);
    console.log(`${key}: ${def.habit} answered by ${def.atk} at ${at.join(', ')} s; varied play ${r.mixed.secs.toFixed(0)} s, none; stopped, none in ${r.after.secs.toFixed(0)} s; dodged 4 of 4; habit kept, struck in ${kept.filter(Boolean).length} of 3; ${r.habit.lines[0]}`);
    await ctx.close();
  }));

  if (!only || only.includes('wings')) {
    // ---- with the Bearing Wings an ordinary leap hangs longer: five of them in twelve seconds, each of three jumps, are
    // no more hanging in the air than five of two were; one who hardly comes down is still answered
    const { E, ctx } = await open(PHONE);
    const three = await E((room) => {
      const w = window.__remnant.world, K = w.counsel, out = {}, held = () => { let up = 0; return { see: (p) => { if (!p.onGround) up++; }, get n() { return up; } }; };
      /** A leap every `beat` frames, each jump he has held to the top of its rise; between leaps he closes and strikes. */
      const leaps = (beat) => (p, b, press, c, i) => {
        const at = i % beat, d = b.x - p.x, n = Math.floor(at / 18), jumps = p.airJumpCount() + 1; if (Math.abs(d) > 40) c.setTouchAxis(Math.sign(d), 0);
        c.setTouch('jump', n < jumps && at % 18 < 16);
        if (n >= jumps && p.onGround && i % 12 === 0) press(i % 24 ? 'heavy' : 'attack');
      };
      for (const [name, keys, beat] of [['two', ['eagle_wings'], 144], ['three', ['eagle_wings', 'bearing_wings'], 144], ['hangs', ['eagle_wings', 'bearing_wings'], 96]]) {
        window.seed(3); window.fight(room); w.save.keyItems = [...keys]; w.save.lore.push('deu3211');
        const up = held(), play = leaps(beat), t0 = K.t, frames = name === 'hangs' ? 2700 : 1700; let most = 0;
        window.run(frames, (p, ...r) => { up.see(p); most = Math.max(most, K.air.share); play(p, ...r); });
        out[name] = { secs: K.t - t0, up: up.n / frames, most, n: window.answers().length, jumps: w.player.airJumpCount() };
      }
      return out;
    }, BOSSES.storm_prince.room);
    assert.ok(three.two.jumps === 1 && three.three.jumps === 2 && three.three.up > three.two.up * 1.2, `the third jump keeps him longer in the air (${JSON.stringify(three)})`);
    assert.ok(three.two.n === 0 && three.three.n === 0 && three.three.most > 0.55, `ordinary leaping is not read as hanging, though it fills more of the seconds than a two-jump hero may (${JSON.stringify(three)})`);
    assert.ok(three.hangs.n >= 1, `one who hardly lands is answered with three jumps as with two (${JSON.stringify(three.hangs)})`);
    await ctx.close();
    console.log(`Three jumps: ${(three.three.up * 100).toFixed(0)}% of the time in the air at five leaps in twelve seconds (${(three.two.up * 100).toFixed(0)}% with two), never answered; ${(three.hangs.up * 100).toFixed(0)}%, answered`);
  }

  if (!only || only.includes('once')) {
    // ---- one press is one blow to the Weigher, however long it goes on; what comes by itself is none of the hero's
    const { E, ctx } = await open(PHONE);
    const once = await E((room) => {
      const { world: w, G } = window.__remnant, K = w.counsel, s = w.save, out = {};
      let fell = 0;
      window.seed(9); window.fight(room);
      const as = (hero) => { const p = w.player; p.switchCd = 0; p.state = 'free'; if (p.hero !== hero) p.switchHero(hero); };
      /** `frames` of standing a few steps from him after `act`, once: the longest run of one blow, and his answers. */
      const watch = (frames, act) => {
        K.forget(); let most = 0, hits = 0; const n = window.answers().length, land = K.blow.bind(K);
        K.blow = (m) => { hits++; land(m); most = Math.max(most, K.run); };
        w.save.ce = 999;
        window.run(frames, (p, b, press, c, i) => { p.hp = p.maxHp; if (Math.abs(p.x - b.x) > 150) p.placeAt(Math.max(60, Math.min(w.gw * 16 - 60, b.x + (b.x > w.gw * 8 ? -70 : 70))), w.player.feet, Math.sign(b.x - p.x) || 1); act(p, b, press, c, i); });
        delete K.blow;
        return { most, hits, answers: window.answers().length - n };
      };
      const cast = (k) => (p, _b, press, _c, i) => { if (i === 5) { p.state = 'free'; press(k); } };
      s.level = 60; s.uri = { level: 60, xp: 0 }; for (const k of Object.values(s.kits ?? {})) k.level = 60;
      s.abilities = ['sword_word', 'trumpet', 'chain_snare', 'blink_strike', 'frost_ring', 'pillar_fire']; Object.assign(s.flags, { relic_taken: true });
      for (const hero of ['elior', 'tirzah', 'uri', 'barak']) {
        as(hero); w.refreshStats();
        if (hero === 'tirzah') { s.archerSkills = ['deliverance', 'jonathan', 'rain']; s.archer.level = 60; }
        if (hero === 'elior') s.equippedSkills = ['sword_word', 'frost_ring', 'pillar_fire'];
        for (const k of ['skill1', 'skill2', 'skill3']) { const h0 = w.player.flame.tally.hits; out[`${hero} ${k}`] = watch(300, cast(k)); if (hero === 'uri' && k === 'skill3') fell = w.player.flame.tally.hits - h0; }
      }
      // The Firestorm's falls did land; then the shaman chants while Uri only stands there.
      out.storms = w.player.flame.tally.storms; out.fell = fell;
      as('uri');
      if (!w.player.flame.out) w.player.flame.toggleOrc();
      const ch = w.player.flame.tally.chants;
      out.chant = watch(1300, () => {}); out.chants = w.player.flame.tally.chants - ch;
      // And a real repeater is still read, with the shaman at his side.
      out.repeat = watch(1500, (p, _b, press, _c, i) => { if (i % 8 === 0) press('attack'); });
      return out;
    }, BOSSES.weigher.room);
    const { storms, fell, chants, repeat, ...casts } = once;
    assert.ok(storms === 1 && fell >= 8 && chants >= 8, `the Firestorm fell on him and the shaman chanted (${storms}, ${fell}, ${chants})`);
    for (const [k, v] of Object.entries(casts)) assert.ok(v.most <= 1 && v.answers === 0, `${k}: one press is one blow at most (${JSON.stringify(v)})`);
    assert.ok(repeat.answers >= 1, `Uri throwing one fireball after another is read (${JSON.stringify(repeat)})`);
    console.log(`One press, one blow: ${Object.entries(casts).map(([k, v]) => `${k} ${v.hits}→${v.most}`).join(', ')}; Uri's fireballs read ${repeat.answers} times in 25 s`);
    await ctx.close();
  }

  if (!only || only.includes('rest')) {
    // ---- how sharp follows Settings → Boss difficulty, read as it stands
    const { E, ctx } = await open(PHONE);
    const sharp = await E((def) => {
      const { world: w, settings } = window.__remnant, out = {};
      for (const d of ['normal', 'merciless']) { settings.bossDifficulty = d; window.seed(3); window.fight(def.room); const t0 = w.counsel.t; window.run(2700, window.PLAYS.repeat); out[d] = window.answers().map((a) => a.t - t0); }
      settings.bossDifficulty = 'hard';
      return out;
    }, BOSSES.weigher);
    assert.ok(sharp.normal.length <= 1, `on Normal he answers rarely (${sharp.normal.length} in 36 s)`);
    assert.ok(sharp.merciless.length >= 2 && sharp.merciless.every((t, i) => !i || t - sharp.merciless[i - 1] >= EVERY.merciless - 0.05), `on Merciless oftener, still never within ${EVERY.merciless} s (${sharp.merciless})`);

    // ---- the Prince of Tyrus is left to his own reading
    const tyrus = await E(() => {
      const w = window.__remnant.world; window.seed(4); const room = 'seat_in_the_seas';
      window.flags = { ch13_boundary_open: true }; window.fight(room);
      window.run(1500, window.PLAYS.repeat);
      window.flags = {};
      return { key: w.cboss.key, n: window.answers().length, run: w.counsel.run };
    });
    assert.ok(tyrus.key === 'tyrus_prince' && tyrus.n === 0, `the Prince of Tyrus asks nobody: his own reading is his (tyrus.mjs) (${JSON.stringify(tyrus)})`);

    // ---- the Boss Rush: the same boss, the same reading
    const tale = await open(PHONE, 'hard', 'low', {}, true);
    await tale.E(() => window.__remnant.world.startMode('rush'));
    // Its scenes are awaited, so the frames go in short runs with the page's own turns between them.
    let up = false;
    for (let i = 0; i < 120 && !up; i++) up = await tale.E(() => { const R = window.__remnant.world.classic.story.ch3.rounds; window.run(30); return !!R.rush && ['idle', 'attack'].includes(R.boss?.state); });
    const rush = await tale.E(() => {
      const w = window.__remnant.world, R = w.classic.story.ch3.rounds, b = R.boss;
      if (!b) return { active: R.active, room: w.room.id };
      b.hp = b.maxHp = 1e9; b.poise = b.maxPoise = 1e9;
      const take = w.classic.playerView.takeHit.bind(w.classic.playerView); w.classic.playerView.takeHit = (h) => take({ ...h, dmg: 1 });
      window.run(1500, (p, _b, ...rest) => window.PLAYS.roll(p, b, ...rest));
      return { key: b.key, rush: R.rush, answers: window.answers().map((a) => a.habit) };
    });
    await tale.ctx.close();
    assert.ok(rush.key === 'marshal' && rush.rush && rush.answers.length >= 1 && rush.answers[0] === 'roll', `the Rush's Marshal reads the roller too (${JSON.stringify(rush)})`);
    console.log(`Normal ${sharp.normal.length} in 36 s, Merciless ${sharp.merciless.length}; the Prince of Tyrus keeps his own reading; the Rush's Marshal answered ${rush.answers.length}`);
    await ctx.close();

    // ---- the original edition sets no host: nothing there may say yes
    const src = new URL('../../remnant/src/', import.meta.url);
    const callers = [];
    for (const f of await readdir(src, { recursive: true })) if (f.endsWith('.ts') && !f.endsWith('game/counsel.ts') && (await readFile(new URL(f, src), 'utf8')).includes('setCounsel')) callers.push(f);
    assert.deepEqual(callers, [], 'the original edition never turns the reading on');
  }

  // ---- the line and the tells on a phone, both ways up, and at the largest text
  if (!only || only.includes('looks')) {
    for (const [name, viewport, textSize] of [['wide', PHONE, 'normal'], ['tall', { width: 440, height: 956 }, 'normal'], ['tall-xxl', { width: 440, height: 956 }, 'xxl']]) {
      const { page, E, ctx } = await open(viewport, 'hard', 'high', { deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      for (const [key, def] of Object.entries(BOSSES)) {
        if (textSize !== 'normal' && key !== 'storm_prince') continue;
        const line = await E(([def, textSize]) => {
          const { world: w, settings } = window.__remnant, h = w.hud;
          // With the optional Heavy button up, the fullest the thumbs' corner gets.
          settings.textSize = textSize; settings.heavyButton = true;
          window.seed(12); window.fight(def.room);
          window.run(3000, window.PLAYS[def.habit], () => window.answers().length > 0);
          const b = w.cboss;
          // Into the tell: the held blade's glint, the dive's mark, the third numeral, the line over the stones, the lane.
          const told = { roll: () => b.step === 1 && b.st > 0.5, balm: () => b.step === 1 && b.st > 0.2, repeat: () => b.acts[0].st > 0.62, air: () => b.st > 0.55, range: () => b.st > 0.5 }[def.habit];
          window.run(200, null, told);
          window.drawn(true); window.run(3); window.drawn(false);
          const said = document.querySelector('#ui > .caption'), z = w.scale.width / innerWidth, R = said?.getBoundingClientRect() ?? new DOMRect(), q = { x: R.left * z, y: R.top * z, right: R.right * z, bottom: R.bottom * z };
          // What it must stand clear of: the thumbs' buttons, the tips, his bar and the hero's column.
          const apart = (x0, y0, x1, y1) => q.right <= x0 || q.x >= x1 || q.bottom <= y0 || q.y >= y1;
          const { column: a, boss: d } = window.__remnant.hud;
          const buttons = h.btns.filter((n) => n.g.visible), under = buttons.filter((n) => !apart(n.x - n.r, n.y - n.r, n.x + n.r, n.y + n.r)).length;
          // The tips over the canvas go by the page's own clock, which stands still in here: every one of this fight still shows.
          const tips = [...document.querySelectorAll('.toast')].map((n) => n.getBoundingClientRect()), crossed = tips.filter((n) => !apart(n.left * z, n.top * z, n.right * z, n.bottom * z)).length;
          return { heavy: buttons.some((n) => n.a === 'heavy'), buttons: buttons.length, under, tips: tips.length, crossed, clear: [a, d].every((o) => apart(o[0], o[1], o[0] + o[2], o[1] + o[3])), text: said?.textContent, shown: said && getComputedStyle(said).visibility === 'visible' ? 1 : 0, x: q.x, y: q.y, r: q.right, b: q.bottom, W: w.scale.width, H: w.scale.height };
        }, [def, textSize]);
        await page.screenshot({ path: `qa/counsel-${key}-${name}.png` });
        assert.ok(line.shown > 0 && line.heavy && line.buttons > 4 && !line.under && !line.crossed && line.clear && line.x >= 0 && line.r <= line.W && line.y >= 0 && line.b <= line.H, `${key} ${name}: his line stands whole on the screen, clear of the buttons, the tips and the bars (${JSON.stringify(line)})`);
      }
      await ctx.close();
    }
    console.log('His line fits a phone both ways up, and at the largest text');
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser counsel: all checks passed');
} finally {
  await browser.close();
  close();
}
