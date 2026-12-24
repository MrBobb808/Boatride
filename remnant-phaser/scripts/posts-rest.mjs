// The posts stand in the Rest (src/game/postScenes.ts, restArt.ts, restPosts.ts): someone comes on the road to ask, once,
// and never in a fight, a replay or a run; each open post can be walked to and begun, by key, touch and pad, and leaving puts the hero
// back at it; the altar gives back the road he was called from; the menu calls the page the Rest and shows only what is
// open; and what is won in the other ways to play is counted there and changes nothing else. Run after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 90000) => page.waitForFunction(fn, arg, { timeout }).catch(async (e) => { throw Error(`${e.message}\n${fn}\n${errors.join('\n')}\n${await E(page, () => JSON.stringify({ room: window.__remnant?.world?.room?.id, x: window.__remnant?.world?.player?.x, posts: window.__remnant?.world?.save?.posts, cut: window.__remnant?.G?.inCutscene, says: document.querySelector('.dialogue')?.textContent, layers: [...document.querySelectorAll('.layer')].map((l) => l.className) }))}`); });
/** Let the game run `n` of its frames, however slowly they come. */
const frames = (page, n) => E(page, (n) => new Promise((done) => { const g = window.__remnant.game, to = g.loop.frame + n, t = () => (g.loop.frame >= to ? done() : requestAnimationFrame(t)); t(); }), n);
const asks = (label) => [...document.querySelectorAll('.choices button')].some((b) => b.textContent === label);
const say = (page, label) => E(page, (l) => [...document.querySelectorAll('.choices button')].find((b) => b.textContent === l).click(), label);
/** Hold a finger on the scene to skip it until `fn` is true; a finger never answers a line that asks something. */
const skipTo = async (page, fn, arg) => {
  const f = fn.toString(), finger = (type) => E(page, (t) => (document.querySelector('.layer.talk') ?? document.body).dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', bubbles: true, clientX: 4, clientY: 4 })), type);
  for (let i = 0; i < 12; i++) {
    await until(page, ({ f, a }) => !!new Function(`return (${f})`)()(a) || (window.__remnant.G.inCutscene || document.querySelector('.dialogue')) && !document.querySelector('.choices button'), { f, a: arg });
    if (await E(page, ({ f, a }) => !!new Function(`return (${f})`)()(a), { f, a: arg })) return;
    const n = await E(page, () => window.__remnant.world.skip.skipped);
    await finger('pointerdown');
    await page.waitForFunction(({ f, a, n }) => window.__remnant.world.skip.skipped > n || !!document.querySelector('.choices button') || !!new Function(`return (${f})`)()(a), { f, a: arg, n }, { timeout: 15000 }).catch(() => {});
    await finger('pointerup');
    await page.waitForFunction(({ f, a }) => !!new Function(`return (${f})`)()(a), { f, a: arg }, { timeout: 8000 }).catch(() => {});
  }
  await until(page, fn, arg, 1000);
};
const free = (page, room) => until(page, (r) => { const w = window.__remnant.world; return w?.room?.id === r && !w.transitioning && !window.__remnant.G.inCutscene && !document.querySelector('.layer') && w.player.onGround; }, room);
const at = (page) => E(page, () => { const w = window.__remnant.world; return { room: w.room.id, spawn: w.save.spawn, x: +(w.player.x / 16).toFixed(1), prompt: w.classic.updateInteract(), ...w.save.posts }; });
/** Stand at `x` tiles of the room under foot and press Interact: with a key, a finger on its button, or the pad. */
const use = async (page, x, prompt, by = 'key') => {
  await E(page, (x) => { const w = window.__remnant.world; w.player.body.reset(x * 16, w.player.rect.y - 40); }, x);
  await until(page, (p) => !window.__remnant.G.inCutscene && window.__remnant.world.player.onGround && window.__remnant.world.classic.updateInteract() === p, prompt);
  if (by === 'touch') {
    // After the keys, the first finger on the screen brings the buttons back to where a thumb wants them.
    const spot = () => until(page, () => { const b = window.__remnant.world.hud.btns.find((b) => b.a === 'interact'), c = window.__remnant.game.canvas, k = c.width / c.clientWidth; return window.__remnant.world.hud.touchUi.visible && b?.g.visible && b.fade === 1 && { x: b.x / k, y: b.y / k }; }).then((h) => h.jsonValue());
    await page.touchscreen.tap(200, 60); await until(page, () => window.__remnant.world.controls.device === 'touch'); await frames(page, 3);
    const b = await spot(); await page.touchscreen.tap(b.x, b.y);
  } else if (by === 'pad') {
    const press = (on) => E(page, (on) => { window.__padOn = true; window.__pad.timestamp++; Object.assign(window.__pad.buttons[12], { pressed: on, touched: on, value: +on }); }, on);
    await press(false); await frames(page, 3); await press(true); await frames(page, 3); await press(false); await frames(page, 2); await E(page, () => { window.__padOn = false; });
  } else { await page.keyboard.down('KeyF'); await frames(page, 3); await page.keyboard.up('KeyF'); }
};

try {
  const page = await (await browser.newContext({ ...devices['iPhone 15 Pro landscape'] })).newPage();
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript(() => {
    window.__pad = { index: 0, id: 'DualSense Wireless Controller', mapping: 'standard', connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 })) };
    navigator.getGamepads = () => (window.__padOn ? [window.__pad] : []);
  });
  await page.goto(base + '?debug&autostart&fresh');
  await until(page, () => window.__remnant?.world?.player && !window.__remnant.world.transitioning);

  // ---- before the Rest is reached the menu has no page for what a new player has not met
  const tabs = () => E(page, () => { const t = [...document.querySelectorAll('.menu [data-k^=tab_]')].map((b) => b.textContent.trim()); return t; });
  await E(page, () => { const w = window.__remnant.world; Object.assign(w.save.flags, { intro_done: true, cold_open: true, menu_moved: true, relic_taken: true }); window.__remnant.G.ui.openMenu('quests'); });
  await until(page, () => document.querySelector('.menu'));
  const before = await tabs();
  assert.ok(!before.some((t) => /Rest|Modes/.test(t)), `a new journey is one game: no page of modes (${before})`);
  await page.click('[data-k=menu_resume]');
  await until(page, () => !document.querySelector('.menu'));

  // ---- someone comes: not to a replay or beside a foe, once to a quiet altar room, and either answer is an answer
  await E(page, () => {
    const w = window.__remnant.world, s = w.save;
    Object.assign(s.flags, { hall_arrived: true, expedition: true, has_echo: true, ch1_done: true, ending_done: true, met_mara: true, sundered_chains: true, ch2_intro: true, ch2_done: true, gate_open: true, tobiah_saved: true, ch3_intro: true });
    s.posts = { open: {}, seen: { wall: 1, board: 1 }, told: { wall: 1 }, shown: { morning: 1 } }; s.settlement = { seen: 2, told: true, quests: {}, titles: [] }; s.visited.push('remnant_rest', 'hive_mouth', 'sanctuary');
    s.replay = 3; window.__remnant.posts.latchPosts(s); w.loadRoom('hive_mouth', 'left');
  });
  await free(page, 'hive_mouth');
  await E(page, () => { const w = window.__remnant.world; for (const e of w.classic.ents) if (e.isFoe) e.remove = true; w.player.invuln = 1e9; });
  await frames(page, 70);
  assert.ok(await E(page, () => !window.__remnant.world.classic.story.npc('tobiah')), 'nobody comes into a replay');
  await E(page, () => { const w = window.__remnant.world; delete w.save.replay; w.loadRoom('hive_mouth', 'left'); });
  await free(page, 'hive_mouth');
  await E(page, () => { const w = window.__remnant.world; for (const e of w.classic.ents) if (e.isFoe) e.remove = true; });
  await until(page, () => !!window.__remnant.world.classic.story.npc('tobiah'));
  const came = await E(page, () => { const w = window.__remnant.world, n = w.classic.story.npc('tobiah'); return { cut: window.__remnant.G.inCutscene, far: Math.abs(n.x - w.player.x) / 16 }; });
  assert.ok(!came.cut && came.far > 4, `he walks in from a way off, and holds nothing still until he is there (${JSON.stringify(came)})`);
  await until(page, () => document.querySelector('.dialogue'));
  await skipTo(page, asks, 'I will come when I can');
  await page.screenshot({ path: 'qa/posts-messenger.png' });
  await say(page, 'I will come when I can');
  await free(page, 'hive_mouth');
  const no = await E(page, () => { const { posts: P, world: w } = window.__remnant; return { told: w.save.posts.told.field, state: P.postState(w.save, 'field'), room: w.room.id }; });
  assert.deepEqual(no, { told: 1, state: 'asked', room: 'hive_mouth' }, 'putting him off leaves the field open and asking');
  await until(page, () => !window.__remnant.world.classic.story.npc('tobiah'));
  await E(page, () => { const w = window.__remnant.world; w.loadRoom('hive_mouth', 'left'); });
  await free(page, 'hive_mouth'); await frames(page, 70);
  assert.ok(await E(page, () => !window.__remnant.world.classic.story.npc('tobiah')), 'he does not come twice');
  // The road's own objective keeps its card, with one quiet line under it.
  await page.keyboard.press('o'); await until(page, () => document.querySelector('[data-k=guide_card]'));
  assert.equal(await E(page, () => document.querySelector('[data-k=guide_rest]')?.textContent), 'Tobiah waits at the Rest.');
  await page.click('[data-k=guide_close]'); await until(page, () => !document.querySelector('[data-k=guide_card]'));
  console.log(`The messenger: from ${came.far.toFixed(0)} tiles off, once; put off, the field stays open and asking`);

  // ---- the menu's page is the Rest: who asks, what is open, one hint; "Go to Tobiah" keeps the road he left
  await E(page, () => window.__remnant.G.ui.openMenu('modes')); await until(page, () => document.querySelector('[data-k=mode_horde]'));
  const menu = await E(page, () => ({ tab: [...document.querySelectorAll('.menu [data-k^=tab_]')].some((t) => t.textContent.trim() === 'The Rest'), rows: [...document.querySelectorAll('.menu [data-k^=mode_]')].filter((r) => r.classList.contains('kr')).map((r) => r.dataset.k.slice(5)), horde: document.querySelector('[data-k=mode_horde] .sub').textContent.trim(), next: document.querySelectorAll('[data-k=mode_next]').length, locks: document.querySelectorAll('.menu .kr.off').length }));
  assert.deepEqual(menu, { tab: true, rows: ['watch', 'horde', 'trial'], horde: 'Tobiah is asking for you', next: 1, locks: 0 }, 'the menu shows the posts in their order, only the open ones, and one hint');
  await page.click('[data-k=mode_horde]'); await until(page, () => document.querySelector('[data-k=settings_horde]')?.textContent === 'Go to Tobiah');
  await page.screenshot({ path: 'qa/posts-menu.png' });
  await page.click('[data-k=settings_horde]');
  await until(page, () => window.__remnant.world.room.id === 'remnant_rest' && window.__remnant.G.inCutscene);
  await skipTo(page, asks, 'Not yet');
  const gate = await at(page);
  assert.ok(gate.x < 8 && gate.back?.room === 'hive_mouth', `at the field gate, the road kept (${JSON.stringify(gate)})`);
  await say(page, 'Not yet'); await free(page, 'remnant_rest');
  // The altar gives the road back, first of its lines.
  await E(page, () => window.__remnant.G.ui.openAltar('remnant_rest'));
  await until(page, () => document.querySelector('[data-k=altar_road]'));
  const lines = await E(page, () => [...document.querySelectorAll('[data-k=altar_card] .kr')].map((b) => `${b.dataset.k}:${b.querySelector('.nm').textContent}:${b.querySelector('.sub').textContent}`));
  assert.ok(lines[0].startsWith('altar_road:Return to the road:') && lines.includes('altar_modes:The Rest:Tobiah is asking for you'), `the altar's lines (${lines})`);
  await page.screenshot({ path: 'qa/posts-altar.png' });
  await page.click('[data-k=altar_road]'); await free(page, 'hive_mouth');
  const road = await at(page);
  assert.ok(road.spawn === 'left' && !road.back, `back in the room and at the door he left (${JSON.stringify(road)})`);
  console.log(`The menu: ${menu.rows.join(', ')}; "Go to Tobiah", not yet, and the altar gives back ${road.room} at ${road.spawn}`);

  // ---- each post is walked to and begun, by key, touch and pad, and leaving puts him back at it
  await E(page, () => { const w = window.__remnant.world; w.loadRoom('remnant_rest', 'left'); }); await free(page, 'remnant_rest');
  assert.ok(await E(page, () => { const n = window.__remnant.world.classic.story.npc('tobiah'); return Math.abs(n.x / 16 - 6.9) < 1.2; }), 'Tobiah waits by the gate he asks for');
  await use(page, 4.6, 'Go out to the field');
  await skipTo(page, asks, 'Go out to the field'); await say(page, 'Go out to the field');
  await until(page, () => window.__remnant.game.scene.isActive('horde'), null, 120000);
  // A run counted, with a caravan brought in, and back by the gate: Tobiah has a word, once.
  const saves = () => E(page, () => { const k = Object.keys(localStorage).find((k) => /^remnant-phaser\.save/.test(k) && !k.endsWith('.bak')); const s = JSON.parse(localStorage[k]); return { k, spawn: s.spawn, room: s.room, seen: s.posts.seen.field }; });
  const left = await saves();
  assert.deepEqual([left.room, left.spawn, left.seen], ['remnant_rest', 'field', 1], 'the journey waits at the field gate');
  await E(page, () => { const sc = window.__remnant.horde; sc.save.horde = { ...(sc.save.horde ?? { best: 0, runs: 0, kills: 0, bestKills: 0 }), best: 3, runs: 1, events: { caravan: 1 }, lands: { ashen: 3 }, folk: 6 }; const k = Object.keys(localStorage).find((k) => /^remnant-phaser\.save/.test(k) && !k.endsWith('.bak')); localStorage[k] = JSON.stringify(sc.save); sc.scene.start('world', { fresh: false }); });
  await until(page, () => window.__remnant.game.scene.isActive('world') && window.__remnant.world.room?.id === 'remnant_rest' && document.querySelector('.dialogue'));
  assert.match(await E(page, () => document.querySelector('.dialogue').textContent), /Tobiah/);
  await skipTo(page, () => !window.__remnant.G.inCutscene && !document.querySelector('.dialogue')); await free(page, 'remnant_rest');
  const home = await at(page);
  assert.ok(home.spawn === 'field' && home.x < 7 && home.shown.field_back === 1, `back at the field gate (${JSON.stringify(home)})`);

  // The ring: Azriel is at the stones; the Trial begins there, and is left for there.
  assert.ok(await E(page, () => Math.abs(window.__remnant.world.classic.story.npc('azriel').x / 16 - 67.8) < 1), 'Azriel is at the stones');
  await E(page, () => { window.__remnant.world.loadRoom('remnant_rest', 'proving'); }); await free(page, 'remnant_rest');
  await use(page, 65, 'Stand in the ring', 'touch');
  await skipTo(page, asks, 'Why?'); await say(page, 'Why?');
  await skipTo(page, asks, 'Stand in the ring'); await say(page, 'Stand in the ring');
  await until(page, () => window.__remnant.world.room.id === 'trial_arena' && !window.__remnant.world.transitioning);
  assert.equal(await E(page, () => window.__remnant.G.inCutscene), false, 'the scene takes its bars with it');
  await E(page, () => { void window.__remnant.world.classic.afterRun('leave'); });
  await free(page, 'remnant_rest');
  const ring = await at(page);
  assert.ok(ring.spawn === 'proving' && Math.abs(ring.x - 65.5) < 1.5 && ring.seen.proving, `left for the ring (${JSON.stringify(ring)})`);
  // Kept, it opens the page of its trials.
  await use(page, 65, 'Stand in the ring'); await until(page, () => document.querySelector('[data-k=mode_trial]')?.classList.contains('on') && document.querySelector('[data-k=tw_1]'));
  await page.click('[data-k=menu_resume]'); await free(page, 'remnant_rest');

  // The way through: Mara goes to it once her board is read, and the run's card opens where he stands.
  await E(page, () => { const w = window.__remnant.world; Object.assign(w.save.flags, { ch3_done: true, captives_freed: true }); window.__remnant.posts.latchPosts(w.save); w.loadRoom('remnant_rest', 'wilds'); }); await free(page, 'remnant_rest');
  // News of what has grown takes the camera only from one who stands at nothing: at a post it is told, and his press is his own.
  const news = async (x) => {
    await E(page, (x) => { const w = window.__remnant.world; delete w.save.posts.shown.sign_camp; w.loadRoom('remnant_rest', 'wilds'); w.player.body.reset(x * 16, w.player.rect.y); }, x);
    await until(page, () => window.__remnant.world.save.posts.shown.sign_camp);
    const taken = await E(page, () => window.__remnant.G.inCutscene); await free(page, 'remnant_rest'); return taken;
  };
  assert.deepEqual([await news(110), await news(118.6)], [true, false], 'a look at the new tents from the road, none while he stands at the waymark');
  await use(page, 118.6, 'Cross the Wilderness', 'pad');
  await skipTo(page, asks, 'I will find it'); await say(page, 'I will find it');
  await until(page, () => document.querySelector('[data-k=wild_start]'));
  await page.click('[data-k=wild_not_now]'); await free(page, 'remnant_rest');
  const east = await at(page);
  assert.ok(east.seen.wilds && east.spawn === 'wilds' && east.x > 115, `the Wilderness is crossed from its waymark (${JSON.stringify(east)})`);

  // One line and a verse for each of the ring's other trials, the first time only.
  const first = await E(page, () => new Promise((done) => { const w = window.__remnant.world, G = window.__remnant.G, st = w.classic.story, say = st.say, out = []; w.save.flags.trial_best = 20; w.save.flags.ch6_done = true; window.__remnant.posts.latchPosts(w.save);
    st.say = async (l) => { out.push(l.map((x) => x.text).join(' ')); return 0; }; const wait = (n) => (n ? setTimeout(() => wait(n - 1), 0) : (st.say = say, done(out)));
    for (const id of ['daily', 'rush', 'gauntlet', 'extreme', 'daily', 'rush']) w.toPost(id, () => out.push(id)); wait(20); void G; }));
  assert.ok(first.filter((x) => /KJV/.test(x)).length === 4 && first.filter((x) => x === 'daily').length === 2, `each trial has one line, once (${first})`);
  console.log(`The posts: the field and back at x ${home.x}, the ring at ${ring.x}, the waymark at ${east.x}; four first lines, once each`);

  // ---- what is won is counted there, once looked at, and changes nothing else
  const signs = await E(page, () => {
    const { posts: P, world: w, restSigns } = window.__remnant, f = (o) => restSigns({ flags: {}, ...o }); void P; void w;
    return { none: f({}), wall: [9, 10, 30, 60, 100, 400].map((b) => f({ watch: { bestEver: b, best: 1 } }).wall), lamps: [1, 12, 40].map((a) => f({ watch: { ascensions: a } }).lamps), lands: f({ horde: { best: 40, lands: { ashen: 7, pit: 5 } } }).poles, best: f({ horde: { best: 10 } }).poles.length,
      camp: [0, 1, 3, 6, 90].map((c) => { const s = f({ horde: { events: { caravan: c } } }); return `${s.camp}/${s.settlers}`; }), ring: [9, 10, 55, 200].map((b) => f({ flags: { trial_best: b } }).ring), roses: f({ flags: { wild_wins: 30 } }).roses, bad: f({ watch: 'x', horde: { events: 5, lands: 'y' }, flags: { trial_best: 'z' } }) };
  });
  const NONE = { wall: 0, lamps: 0, poles: [], camp: 0, settlers: 0, ring: 0, roses: 0, streak: false };
  assert.deepEqual(signs, { none: NONE, wall: [0, 1, 2, 3, 4, 4], lamps: [1, 12, 12], lands: [{ land: 'ashen', n: 3 }, { land: 'pit', n: 2 }], best: 3, camp: ['0/0', '1/1', '2/3', '3/6', '3/6'], ring: [0, 1, 5, 10], roses: 7, bad: NONE }, 'each sign is its count');
  const same = await E(page, async () => {
    const w = window.__remnant.world, s = w.save, S = window.__remnant.settlement, look = () => JSON.stringify([S.restTier(), S.restStock(), S.restNext()]), a = look();
    s.watch = { ...(s.watch ?? {}), bestEver: 120, best: 120, ascensions: 12 }; s.flags.wild_wins = 7; s.flags.trial_best = 100;
    return a === look();
  });
  assert.ok(same, 'tier, stock and prices are the same with them and without');
  await E(page, () => { const w = window.__remnant.world; Object.assign(w.save.posts.shown, { sign_wall: 3, sign_lamps: 12, sign_poles: 9, sign_camp: 3, sign_ring: 10, sign_roses: 7, sign_streak: 1 }); w.save.settlement.seen = 4; w.loadRoom('sanctuary', 'start'); w.loadRoom('remnant_rest', 'left'); });
  await until(page, () => window.__remnant.world.save.posts.shown.sign_wall === 4);
  await free(page, 'remnant_rest');
  await page.screenshot({ path: 'qa/posts-signs.png' });
  const lines12 = [];
  for (let i = 0; i < 4; i++) lines12.push(await E(page, () => new Promise((done) => { const st = window.__remnant.world.classic.story, say = st.say; st.say = async (l) => { st.say = say; done(l[0].text); return 0; }; void st.talk(st.npc('azriel')); })));
  assert.ok(/children/.test(lines12[0]) && /lit a lamp/.test(lines12[1]) && /Twelve lamps/.test(lines12[2]) && /sat down/.test(lines12[3]), `Azriel has a line for each, once (${lines12.map((t) => t.slice(0, 20))})`);
  console.log(`What is won: wall ${signs.wall}, lamps ${signs.lamps}, camp ${signs.camp.join(' ')}, ring ${signs.ring}; the tier and the stall are the same with them`);

  // ---- from home, a trial that is left goes home
  await E(page, () => window.__remnant.world.persist()); await page.goto(base + '?debug'); await until(page, () => document.querySelector('[data-k=title_proving]'));
  // Behind it, far off, more windows are lit the more came home, and a lamp stands on the wall for each Ascension.
  const night = await until(page, () => { const t = window.__remnant.game.scene.getScene('title'); return t.night && [...t.home.lights, t.night.windows.length]; }).then((h) => h.jsonValue());
  assert.ok(night[0] >= 0 && night[1] === 12 && night[2] === [3, 5, 8, 12, 16][night[0]] + 12, `the far lights are what the Rest is (${night})`);
  await page.click('[data-k=title_proving]'); await until(page, () => document.querySelector('[data-k=title_trial]')); await page.click('[data-k=title_trial]');
  await until(page, () => window.__remnant?.world?.room?.id === 'trial_arena' && !window.__remnant.world.transitioning, null, 120000);
  await E(page, () => { void window.__remnant.world.classic.afterRun('leave'); });
  await until(page, () => window.__remnant.game.scene.isActive('title') && document.querySelector('[data-k=title_proving]'));
  const spot = await saves();
  assert.equal(spot.room, 'remnant_rest', 'the journey stands where it stood');
  console.log('From home: the Trial, left, goes home, and the journey stands where it stood');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser posts-rest: all checks passed');
} finally {
  await browser.close();
  close();
}
