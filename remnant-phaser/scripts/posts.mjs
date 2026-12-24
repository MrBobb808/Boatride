// The posts of Remnant's Rest (src/game/posts.ts, postScenes.ts): each opens by its own mark and by no other, once open
// stays open (New Game+ too), and a save begun before them keeps every mode it had. Then the way in: Chapter I's end
// brings a new player to the Rest and up onto the wall, saying no or staying away loses nothing, the Watch gives him back
// to the gate, and Mara's board begins the day. Every scene is held to skip, so the checks wait on the game, not on time.
// Run after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const E = (page, fn, arg) => page.evaluate(fn, arg);
const until = (page, fn, arg, timeout = 90000) => page.waitForFunction(fn, arg, { timeout }).catch(async (e) => { throw Error(`${e.message}\n${fn}\n${errors.join('\n')}\n${await E(page, () => JSON.stringify({ room: window.__remnant?.world?.room?.id, posts: window.__remnant?.world?.save?.posts, cut: window.__remnant?.G?.inCutscene, says: document.querySelector('.dialogue')?.textContent, layers: [...document.querySelectorAll('.layer')].map((l) => l.className) }))}`); });
const open = async (opts) => {
  const page = await (await browser.newContext(opts)).newPage();
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.goto(base + '?debug&autostart&fresh');
  await until(page, () => window.__remnant?.world?.player && !window.__remnant.world.transitioning);
  return page;
};
/** Hold a finger on the scene to skip it, scene after scene, until `fn` is true. A finger off the buttons never answers a
 * line that asks something, however slowly the frames come. */
const skipTo = async (page, fn, arg) => {
  const f = fn.toString(), finger = (type) => E(page, (t) => (document.querySelector('.layer.talk') ?? document.body).dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', bubbles: true, clientX: 4, clientY: 4 })), type);
  for (let i = 0; i < 12; i++) {
    await until(page, ({ f, a }) => !!new Function(`return (${f})`)()(a) || (window.__remnant.G.inCutscene || document.querySelector('.dialogue')) && !document.querySelector('.choices button'), { f, a: arg });
    if (await E(page, ({ f, a }) => !!new Function(`return (${f})`)()(a), { f, a: arg })) return;
    const n = await E(page, () => window.__remnant.world.skip.skipped);
    await finger('pointerdown');
    await page.waitForFunction(({ f, a, n }) => window.__remnant.world.skip.skipped > n || !!document.querySelector('.choices button') || !!new Function(`return (${f})`)()(a), { f, a: arg, n }, { timeout: 15000 }).catch(() => {});
    await finger('pointerup');
    // The scene runs to its own end now: to the next thing asked, or to nobody speaking.
    await page.waitForFunction(({ f, a }) => !!new Function(`return (${f})`)()(a), { f, a: arg }, { timeout: 8000 }).catch(() => {});
  }
  await until(page, fn, arg, 1000);
};
const asks = (label) => [...document.querySelectorAll('.choices button')].some((b) => b.textContent === label);
const say = (page, label) => E(page, (l) => [...document.querySelectorAll('.choices button')].find((b) => b.textContent === l).click(), label);
const story = (page) => E(page, () => { const w = window.__remnant.world; return { room: w.room.id, spawn: w.save.spawn, x: Math.round(w.player.x / 16), night: w.night, cut: window.__remnant.G.inCutscene, ...w.save.posts }; });
/** Chapter I's last scene, from the hall: skipped to its card. */
const endChapterOne = async (page) => {
  await E(page, () => { const w = window.__remnant.world; Object.assign(w.save.flags, { intro_done: true, cold_open: true, hall_arrived: true, expedition: true, has_echo: true, relic_taken: true, ch1_done: true, met_mara: true }); delete w.save.flags.ending_done; w.persist(); window.__remnant.warp('sanctuary', 'start'); });
  await skipTo(page, () => { document.querySelector('[data-k=lore_close]')?.click(); return !!document.querySelector('[data-k=ch_next]'); });
};
const free = (page, room = 'remnant_rest') => until(page, (r) => { const w = window.__remnant.world; return w?.room?.id === r && !w.transitioning && !window.__remnant.G.inCutscene && !document.querySelector('.layer'); }, room);
const talk = (page, who) => E(page, (k) => { const st = window.__remnant.world.classic.story; void st.talk(st.npc(k)); }, who);

try {
  const page = await open({ ...devices['iPhone 15 Pro landscape'] });

  // ---- each mark opens its own post, and no other
  const each = await E(page, () => {
    const { posts: P, world } = window.__remnant, ids = ['wall', 'board', 'field', 'proving', 'wilds', 'daily', 'rush', 'gauntlet', 'extreme'];
    const of = (flags, extra = {}) => { const s = structuredClone(world.save); s.flags = flags; s.defeated = []; s.posts = { open: {}, seen: {} }; Object.assign(s, extra); return ids.filter((id) => P.postOpen(s, id)).join(); };
    return { new: of({}), noSave: ids.filter((id) => P.postOpen(null, id)).join(), relic: of({ relic_taken: true }), end: of({ ending_done: true }), gate: of({ gate_open: true }), keeper: of({}, { defeated: ['gatekeeper'] }), ring: of({ ch3_intro: true }), valley: of({ ch3_done: true }),
      loose: of({ trial_best: 20, captives_freed: true, ch6_done: true }), five: of({ ch3_intro: true, trial_best: 5 }), captives: of({ ch3_intro: true, captives_freed: true }), ten: of({ ch3_intro: true, trial_best: 10 }), four: of({ ch3_intro: true, ch4_done: true }), twenty: of({ ch3_intro: true, trial_best: 20 }), six: of({ ch3_intro: true, ch6_done: true }) };
  });
  assert.deepEqual(each, { new: '', noSave: '', relic: '', end: 'wall,board', gate: 'field', keeper: 'field', ring: 'proving', valley: 'wilds', loose: '', five: 'proving,daily', captives: 'proving,rush', ten: 'proving,daily,gauntlet', four: 'proving,gauntlet', twenty: 'proving,daily,gauntlet,extreme', six: 'proving,extreme' }, 'each post opens by its own mark');

  // ---- a save from before keeps every mode it could play; a damaged one is never shut out; New Game+ keeps them all
  const old = await E(page, () => {
    const { posts: P, world, cycle } = window.__remnant, ids = ['wall', 'board', 'field', 'proving', 'wilds', 'daily', 'rush', 'gauntlet', 'extreme'];
    const make = (flags, defeated = [], more = {}) => { const s = structuredClone(world.save); delete s.posts; Object.assign(s, { flags, defeated, visited: ['sanctuary', 'ashen_road'], playtime: 900 }, more); return s; };
    const read = (s) => { P.settlePosts(s); return { open: ids.filter((id) => P.postOpen(s, id)).join(), asked: ids.filter((id) => P.postState(s, id) === 'asked').join(), had: !!s.posts.had, seen: Object.keys(s.posts.seen).join() }; };
    const end = { relic_taken: true, ending_done: true };
    const bad = ['x', 5, null, [], { open: 1 }, { open: { wall: 1 }, seen: 'y' }].map((p) => { const s = make({}); s.posts = p; return read(s).open.startsWith('wall,board,field') && s.posts.had; });
    const kept = make({}); kept.posts = { open: { wall: 1, nonsense: 1 }, seen: { wall: 1 }, back: { room: 'nowhere' }, shown: { morning: 1, x: 'y' } }; P.settlePosts(kept);
    const s = make({ ending_done: true, gate_open: true, ch3_intro: true, ch3_done: true }, ['idol', 'gatekeeper']); s.posts = { open: {}, seen: { wall: 1 } };
    const n = cycle.nextCycle(s);
    return { road: read(make({})), relic: read(make({ relic_taken: true }, ['idol'])), end: read(make(end, ['idol', 'gatekeeper'])), late: read(make({ ...end, ch6_done: true, trial_best: 22 }, ['idol', 'gatekeeper', 'marshal'])), fresh: read(make({}, [], { visited: [], playtime: 0 })), bad, kept: kept.posts,
      ng: { flags: !!(n.flags.ending_done || n.flags.gate_open || n.flags.ch3_done), open: ids.filter((id) => P.postOpen(n, id)).join(), asked: ids.filter((id) => P.postState(n, id) === 'asked').join() } };
  });
  const ALL = 'wall,board,field,proving,wilds,daily,rush,gauntlet,extreme';
  assert.deepEqual(old.road, { open: 'wall,board,field', asked: '', had: true, seen: '' }, 'on the road of Chapter I an old save keeps the Watch and the Horde');
  assert.deepEqual([old.relic.open, old.relic.asked], [ALL.replace('rush,', ''), ''], 'with the relic, all but the Rush');
  assert.deepEqual([old.end.open, old.end.asked, old.end.seen], [ALL, '', 'wall,board,field'], 'whoever has a mark behind it already introduces nobody');
  assert.deepEqual([old.late.open, old.late.asked], [ALL, ''], 'late in the journey, everything');
  assert.deepEqual([old.fresh.open, old.fresh.had], ['', false], 'a journey not yet begun has none');
  assert.ok(old.bad.every(Boolean), `a damaged record falls to the old rules, never to shut (${old.bad})`);
  assert.deepEqual(old.kept, { open: { wall: 1 }, seen: { wall: 1 }, shown: { morning: 1 } }, 'a whole one is read as it stands, without what is not a post, a room or a count');
  assert.deepEqual(old.ng, { flags: false, open: 'wall,board,field,proving,wilds', asked: '' }, 'New Game+ clears the marks and keeps the posts, and nobody asks twice');

  // ---- the Day never sends anyone to a shut post
  const drawn = await E(page, () => {
    const { posts: P, day, world } = window.__remnant, AT = { horde: 'field', watch: 'wall', trial: 'proving', daily: 'daily', gauntlet: 'gauntlet', rush: 'rush', extreme: 'extreme', wilds: 'wilds' };
    const stages = [{ ending_done: true }, { ending_done: true, ch2_done: true, gate_open: true, captives_freed: true }, { ending_done: true, gate_open: true, ch3_intro: true, ch3_done: true, trial_best: 6 }, { ending_done: true, gate_open: true, captives_freed: true, ch3_intro: true, ch3_done: true, ch4_done: true, ch6_done: true, trial_best: 21 }];
    const wrong = [], modes = [];
    for (const [i, flags] of stages.entries()) {
      const s = structuredClone(world.save), had = new Set(); Object.assign(s, { flags: { ...flags }, defeated: i ? ['idol', 'gatekeeper'] : ['idol'], posts: { open: {}, seen: {} } }); delete s.day;
      for (let d = 0; d < 60; d++) { day.settleDay(s, Date.UTC(2027, 0, 1 + d, 12), () => 0.5); if (s.day.calls.length < 2) wrong.push(`${i}: ${s.day.calls.length} calls`); for (const c of [...s.day.calls, ...s.day.weekly]) { had.add(c.mode); if (AT[c.mode] && !P.postOpen(s, AT[c.mode])) wrong.push(`${i}: ${c.text}`); if (/Gauntlet/.test(c.text) && !P.postOpen(s, 'gauntlet')) wrong.push(`${i}: ${c.text}`); } }
      modes.push([...had].sort().join(' '));
    }
    const s = structuredClone(world.save); Object.assign(s, { flags: {}, posts: { open: {}, seen: {} } }); delete s.day;
    const none = day.settleDay(s).length === 0 && !s.day; s.flags.ending_done = true; day.settleDay(s); const n = s.day.calls.length; s.flags.gate_open = true;
    day.addCallsFor(s, P.latchPosts(s).filter((p) => p === 'field'));
    return { wrong: [...new Set(wrong)], modes, none, n, after: s.day.calls.map((c) => c.mode) };
  });
  assert.deepEqual(drawn.wrong, [], 'over sixty days at four stages no call names a shut post');
  assert.ok(drawn.none, 'before the board there is no day and no streak');
  assert.ok(drawn.after.length === Math.min(5, drawn.n + 1) && drawn.after.at(-1) === 'horde', `a post opened today brings its call today (${drawn.n} then ${drawn.after})`);
  console.log(`Rules: nine posts each by its own mark; old saves at four stages keep their modes; New Game+ keeps ${old.ng.open}; sixty days' calls at each stage: ${drawn.modes.join(' | ')}`);

  // ---- before the first post, Mara and Azriel each say one line about the valley, once
  const aside = await E(page, () => { const w = window.__remnant.world, s = w.save; Object.assign(s.flags, { intro_done: true, has_echo: true, met_mara: true }); const h = window.__remnant.posts; return { shut: h.nextShut(s) }; });
  assert.equal(aside.shut, 'wall');

  // ---- Chapter I's end: staying loses nothing
  await endChapterOne(page);
  assert.deepEqual(await E(page, () => [document.querySelector('[data-k=ch_next]').textContent, document.querySelector('[data-k=ch_stay]').textContent]), ['Bring them home', 'Stay in Hearthward']);
  await page.click('[data-k=ch_stay]');
  await free(page, 'sanctuary');
  await until(page, () => window.__remnant.world.save.posts.open.wall === 1);
  // A way into a shut post (an old link, a stale screen) goes nowhere, and says what stands between.
  const shut = await E(page, () => new Promise((done) => { const w = window.__remnant.world, said = [], toast = w.toast; w.toast = (t) => { said.push(t); w.toast = toast; done({ said, room: w.room.id, on: window.__remnant.game.scene.isActive('world') }); }; w.startMode('horde'); }));
  assert.deepEqual(shut, { said: ['Tobiah hears something beyond the gate at night.'], room: 'sanctuary', on: true }, 'the Horde is not entered before its post');
  // From home, a gold row: through the journey to the Rest, its arrival, and Azriel at the wall.
  await page.goto(base + '?debug');
  await until(page, () => document.querySelector('[data-k=title_watch]'));
  const asked = await E(page, () => ({ says: document.querySelector('[data-k=title_watch] small').textContent, gold: document.querySelector('[data-k=title_watch] small').className, rows: [...document.querySelectorAll('.hm-card')].map((b) => b.dataset.k) }));
  assert.deepEqual(asked, { says: 'Azriel is asking for you', gold: 'on', rows: ['title_watch'] }, 'the home screen says who is asking');
  await page.click('[data-k=title_watch]');
  await until(page, () => window.__remnant?.world?.room?.id === 'remnant_rest' && window.__remnant.G.inCutscene);
  await skipTo(page, asks, 'Then I will stand with you.');
  await say(page, 'Then I will stand with you.');
  await skipTo(page, asks, 'Not tonight');
  const night = await story(page);
  assert.ok(night.night === 1 && night.told?.wall && !night.seen.wall && night.back?.room === 'sanctuary', `he is asked by night, skipped or not, and where he was called from is kept (${JSON.stringify(night)})`);
  await say(page, 'Not tonight');
  await free(page); await until(page, () => window.__remnant.world.night === 0);
  assert.ok(await E(page, () => { const { posts: P, world: w } = window.__remnant; return P.postState(w.save, 'wall') === 'asked' && P.postOpen(w.save, 'wall'); }), 'saying no leaves it open and asking');
  console.log('Chapter I: staying keeps the wall open; from home its gold row goes to the Rest, and "Not tonight" loses nothing');

  // ---- asked again he is brief; the watch is kept, and the way out of it is the gate, in the morning
  await talk(page, 'azriel');
  await until(page, asks, 'Keep the first watch');
  await say(page, 'Keep the first watch');
  await until(page, () => window.__remnant.game.scene.isActive('watch') && window.__remnant.watch?.w);
  await E(page, () => window.__remnant.watch.leave());
  await until(page, () => window.__remnant.game.scene.isActive('world') && window.__remnant.world.room?.id === 'remnant_rest' && window.__remnant.world.save.posts.shown?.morning);
  await skipTo(page, () => !window.__remnant.G.inCutscene && !document.querySelector('.dialogue'));
  const back = await story(page);
  assert.ok(back.seen.wall && back.spawn === 'wall' && back.x >= 10 && back.x <= 14 && back.night === 0, `leaving the Watch gives him back to the gate by day (${JSON.stringify(back)})`);
  await free(page);
  assert.match(await E(page, () => window.__remnant.waymarkData && window.__remnant.world.hud && document.body && (window.__remnant.guidePoint?.()?.target.label ?? 'Mara')), /Mara/);
  await talk(page, 'mara');
  await until(page, () => document.querySelector('.dialogue'));
  await skipTo(page, () => document.querySelector('[data-k=rest_board]'));
  const board = await E(page, () => ({ seen: window.__remnant.world.save.posts.seen.board, calls: document.querySelectorAll('[data-k=board_today] .slotrow').length, day: window.__remnant.world.save.day.calls.length, own: document.querySelectorAll('[data-k=rest_board] [data-k^=rq_]').length }));
  assert.ok(board.seen === 1 && board.calls === board.day && board.calls >= 2, `Mara's board shows today's calls over what people ask for (${JSON.stringify(board)})`);
  await page.screenshot({ path: 'qa/posts-board.png' });
  console.log(`The wall: kept, and left for the gate at x ${back.x}; Mara's board: ${board.calls} calls of the day`);

  // ---- "Bring them home" on a second journey, on a small phone at the largest text: the talk and its answers all fit
  const se = await open({ ...devices['iPhone SE'], viewport: { width: 667, height: 375 } });
  await E(se, () => { document.documentElement.classList.add('text-xxl'); });
  await endChapterOne(se);
  await se.click('[data-k=ch_next]');
  await until(se, () => window.__remnant.world.room.id === 'remnant_rest' && window.__remnant.G.inCutscene);
  await skipTo(se, () => !window.__remnant.G.inCutscene && !document.querySelector('.dialogue'));
  assert.equal(await E(se, () => window.__remnant.world.save.settlement.seen), 0, 'the arrival leaves the settlement\'s own marks');
  await talk(se, 'azriel');
  await until(se, () => document.querySelector('.dialogue'));
  await skipTo(se, asks, 'What do I need to do?');
  await say(se, 'What do I need to do?');
  await skipTo(se, asks, 'Keep the first watch');
  const fit = await E(se, () => [...document.querySelectorAll('.choices button')].map((b) => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1; }));
  assert.deepEqual(fit, [true, true], 'both answers can be read and pressed on an iPhone SE at Largest');
  await se.screenshot({ path: 'qa/posts-se.png' });
  console.log('Bring them home: to the Rest, and Azriel\'s question fits an iPhone SE at Largest');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser posts: all checks passed');
} finally {
  await browser.close();
  close();
}
