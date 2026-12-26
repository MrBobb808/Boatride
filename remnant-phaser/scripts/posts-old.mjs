// The posts and a journey begun before them (src/game/posts.ts, postScenes.ts), and leaving from the menu: an old save
// keeps every mode and is told nothing its road has not reached; what it reaches later is asked of it as of anyone. The
// day's marks for answering every call come once. Nobody is called out of a barred fight or a run, no door is taken
// under the fade, and the Watch, begun from the menu, gives him back to the ground he stood on and never past it. Run
// after `npm run build`.
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const page = await (await browser.newContext({ ...devices['iPhone 15 Pro landscape'] })).newPage();
page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
const E = (fn, arg) => page.evaluate(fn, arg);
const until = (fn, arg, timeout = 90000) => page.waitForFunction(fn, arg, { timeout }).catch(async (e) => { throw Error(`${e.message}\n${fn}\n${errors.join('\n')}\n${await E(() => JSON.stringify({ room: window.__remnant?.world?.room?.id, x: window.__remnant?.world?.player?.x, posts: window.__remnant?.world?.save?.posts, cut: window.__remnant?.G?.inCutscene, says: document.querySelector('.dialogue')?.textContent }))}`); });
/** Let the game run `n` of its frames, however slowly they come. */
const frames = (n) => E((n) => new Promise((done) => { const g = window.__remnant.game, to = g.loop.frame + n, t = () => (g.loop.frame >= to ? done() : requestAnimationFrame(t)); t(); }), n);
const free = (room) => until((r) => { const w = window.__remnant.world; return window.__remnant.game.scene.isActive('world') && w?.room?.id === r && !w.transitioning && !window.__remnant.G.inCutscene && !document.querySelector('.layer') && w.player.onGround; }, room);
const says = (re) => until((r) => new RegExp(r).test(document.querySelector('.dialogue')?.textContent ?? ''), re);
/** Into a room with nothing left in it to fight, long enough for someone to have come. */
const quiet = async (room, n = 0) => { await E((r) => { const w = window.__remnant.world; w.loadRoom(r, 'left'); w.player.invuln = 1e9; for (const e of w.classic.ents) if (e.isFoe) e.remove = true; }, room); await free(room); if (n) await frames(n); };
/** The next choice in the talk, reading on until it is asked. It looks and presses in one breath: between two calls the
 * choices could come up under the press, and the first be given for the one wanted. */
const answer = async (label) => {
  for (let i = 0; i < 60 && !await E((l) => {
    if ([...document.querySelectorAll('.choices button')].some((b) => b.textContent === l)) return true;
    for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'Enter', key: 'Enter', bubbles: true, cancelable: true }));
    return false;
  }, label); i++) await frames(2);
  await E((l) => [...document.querySelectorAll('.choices button')].find((b) => b.textContent === l).click(), label);
};

try {
  await page.goto(base + '?debug&autostart&fresh');
  await until(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning);
  // ---- a save written before the posts, in the middle of Chapter I with the relic taken
  await E(() => { const w = window.__remnant.world; w.persist(); const k = Object.keys(localStorage).find((k) => /^remnant-phaser\.save/.test(k) && !k.endsWith('.bak')), s = JSON.parse(localStorage[k]);
    delete s.posts; Object.assign(s.flags, { intro_done: true, cold_open: true, hall_arrived: true, expedition: true, has_echo: true, met_mara: true, relic_taken: true, menu_moved: true }); Object.assign(s, { playtime: 900, visited: ['sanctuary', 'ashen_road'], room: 'sanctuary', spawn: 'left' }); window.__old = [k, JSON.stringify(s)]; w.persist = () => {}; localStorage[k] = window.__old[1]; });
  await page.goto(base + '?debug&autostart');
  await until(() => window.__remnant?.world?.save?.posts && !window.__remnant.world.transitioning);
  await free('sanctuary');
  assert.deepEqual(await E(() => { const p = window.__remnant.world.save.posts; return [p.had, Object.keys(p.open).length, Object.keys(p.seen).length]; }), [true, 8, 0], 'every mode it could play is open, and no scene is counted as had');
  await quiet('temple_hall', 90);
  assert.ok(await E(() => !window.__remnant.world.classic.story.npc('mara') && !window.__remnant.G.inCutscene && !document.querySelector('.dialogue')), 'nobody comes with news of a gate that has not fallen');
  await E(() => window.__remnant.G.ui.openMenu('modes')); await until(() => document.querySelector('[data-k=mode_horde]'));
  assert.ok(await E(() => !/asking for you|Go to /.test(document.querySelector('.menu').textContent)), 'and the menu says nobody is asking');
  await page.click('[data-k=menu_resume]'); await until(() => !document.querySelector('.menu'));
  console.log('An old save in Chapter I: eight modes, and nobody ahead of the story');

  // ---- the Watch from the menu, and back to where he stood; from a ledge he has not climbed to, never
  await quiet('temple_hall');
  const door = await E(() => { const w = window.__remnant.world, s = w.save.spawn; w.player.body.reset(w.player.x - 6 * 16, w.player.rect.y); return s; }); await free('temple_hall');
  const stood = await E(() => { const w = window.__remnant.world; w.enterWatch(); return { x: w.player.x, spawn: w.save.spawn }; });
  await until(() => window.__remnant.game.scene.isActive('watch') && window.__remnant.watch?.w);
  assert.equal(await E(() => { const k = Object.keys(localStorage).find((k) => /^remnant-phaser\.save/.test(k) && !k.endsWith('.bak')); return JSON.parse(localStorage[k]).spawn; }), door, 'the save keeps the door he came in by');
  await E(() => window.__remnant.watch.leave()); await free('temple_hall');
  const back = await E(() => window.__remnant.world.player.x);
  assert.ok(Math.abs(back - stood.x) < 24, `back where he stood (${stood.x} then ${back})`);
  console.log(`The Watch from the menu: left at x ${Math.round(stood.x)}, back at ${Math.round(back)}, the save still at the door "${stood.spawn}"`);

  // ---- what it reaches later is asked of it as of anyone; but not out of a barred fight, nor through a door under the fade
  await E(() => { const w = window.__remnant.world; Object.assign(w.save.flags, { ending_done: true, ch1_done: true, gate_open: true, sundered_chains: true, tobiah_saved: true }); w.save.posts.seen = { wall: 1, board: 1 }; w.save.settlement = { seen: 2, told: true, quests: {}, titles: [] }; w.save.visited.push('remnant_rest'); });
  const barred = await E(async () => { const w = window.__remnant.world, said = [], toast = w.toast; w.toast = (t) => said.push(t); delete w.save.posts.had; w.gateClosed = true; w.startMode('horde'); await new Promise((r) => setTimeout(r, 900)); const at = w.room.id; w.gateClosed = false; w.classic.story.ch3.rounds.active = true; w.startMode('horde'); await new Promise((r) => setTimeout(r, 900)); w.classic.story.ch3.rounds.active = false; w.toast = toast; w.save.posts.had = true; return { said, at, now: w.room.id }; });
  assert.deepEqual(barred, { said: ['After this fight.', 'After this run.'], at: 'temple_hall', now: 'temple_hall' }, 'nobody is called out of a fight or a run');
  await quiet('temple_hall'); await until(() => window.__remnant.world.classic.story.npc('tobiah')); await says('Tobiah');
  await answer('Come now');
  // Under the fade the World takes no door.
  await until(() => window.__remnant.world.transitioning || window.__remnant.world.room.id === 'remnant_rest');
  await until(() => window.__remnant.world.room.id === 'remnant_rest' && window.__remnant.G.inCutscene && document.querySelector('.dialogue'));
  await answer('Not yet'); await free('remnant_rest');
  assert.ok(await E(() => { const { world: w, posts: P } = window.__remnant; return w.night < 0.9 && !w.save.posts.seen.field && P.postState(w.save, 'field') === 'kept'; }), 'put off, the field is open to an old save as it always was');
  console.log('Later in the same journey Tobiah does come; barred or in a run, nobody is called away');

  // ---- held sideways two answers stand side by side, and the keys reach both
  await E(() => { void window.__remnant.world.classic.story.say([{ who: 'mara', text: 'So?', choices: [{ label: 'One' }, { label: 'Two' }] }]); });
  await until(() => document.querySelectorAll('.choices button').length === 2);
  await page.keyboard.press('ArrowRight'); await frames(3); await page.keyboard.press('ArrowRight'); await frames(3);
  const beside = await E(() => { const [a, b] = [...document.querySelectorAll('.choices button')], r = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return { row: Math.abs(r.top - q.top) < 1 && q.left > r.right, on: document.activeElement?.textContent }; });
  assert.deepEqual(beside, { row: true, on: 'Two' }, 'side by side, and the second is reached');
  await E(() => document.querySelectorAll('.choices button')[1].click()); await free('remnant_rest');

  // ---- Enter pressed to read on, just as the choices come up, answers nothing; pressed again it does
  const early = await E(async () => {
    const st = window.__remnant.world.classic.story, enter = () => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'Enter', key: 'Enter', bubbles: true, cancelable: true })); }, up = () => document.querySelectorAll('.choices button').length, next = () => new Promise((r) => requestAnimationFrame(r));
    let got = null; void st.say([{ who: 'mara', text: 'Bread, wood, one less thing in the dark?', choices: [{ label: 'One' }, { label: 'Two' }] }]).then((n) => { got = n; });
    const end = performance.now() + 60000; while (!up() && performance.now() < end) await next();
    document.querySelector('.choices button').focus(); enter(); await next(); await next();
    const first = [up(), got]; await new Promise((r) => setTimeout(r, 1000)); await next();
    enter(); await next(); await next();
    return { first, then: [up(), got] };
  });
  assert.deepEqual(early, { first: [2, null], then: [0, 0] }, 'an early press picks nothing, a later one answers');
  await free('remnant_rest');

  // ---- with Reduce motion a scene's camera cuts to its place, and the picture is there
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const cut = await E(async () => { const { world: w, G } = window.__remnant, seen = []; let on = true; const t = () => { if (on) { const v = w.cameras.main; seen.push(Number.isFinite(v.scrollX) && Number.isFinite(v.scrollY)); requestAnimationFrame(t); } }; t(); const st = w.classic.story, say = st.say; let n = 0; st.say = async () => { n++; await new Promise((r) => setTimeout(r, 300)); return 1; }; w.save.posts.shown = {}; delete w.save.posts.told; await st.talk(st.npc('tobiah')); st.say = say; on = false; return { n, whole: seen.length > 5 && seen.every(Boolean), cut: G.inCutscene }; });
  assert.ok(cut.n >= 3 && cut.whole && !cut.cut, `the camera is always somewhere (${JSON.stringify(cut)})`);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // ---- a scene that loses its stage lets him go
  const freed = await E(async () => { const w = window.__remnant.world, st = w.classic.story, say = st.say; st.say = async () => { st.say = say; w.loadRoom('ashen_road', 'left'); return 0; }; const t = st.npc('tobiah'); await st.talk(t); await new Promise((r) => setTimeout(r, 400)); return { room: w.room.id, cut: window.__remnant.G.inCutscene, night: w.night, seen: !!w.save.posts.seen.field }; });
  assert.deepEqual(freed, { room: 'ashen_road', cut: false, night: 0, seen: false }, 'taken from the Rest in the middle of a scene, he can move, by daylight');

  // ---- the day's marks for answering every call are given once, whatever opens after
  const paid = await E(() => {
    const { day, world: w } = window.__remnant, s = structuredClone(w.save); s.posts = { open: { wall: 1, board: 1 }, seen: { wall: 1, board: 1 } }; s.flags = { ending_done: true }; s.defeated = ['idol']; delete s.day;
    const at = Date.UTC(2027, 0, 5, 12), rnd = () => 0.5; day.settleDay(s, at, rnd);
    const all = () => { for (const c of s.day.calls) { s.day.base[c.tally] = day.tallyNow(s, c.tally) - c.goal; } const m = s.silver; day.settleDay(s, at, rnd); return s.silver - m; };
    const first = all(), n = s.day.calls.length; s.flags.gate_open = true; window.__remnant.posts.latchPosts(s); day.addCallsFor(s, ['field']); const more = s.day.calls.length - n, second = all(), one = first / n;
    return { n, more, first, second, one, done: s.day.calls.every((c) => c.paid) };
  });
  assert.ok(paid.more === 1 && paid.done && paid.second > 0 && paid.second < paid.one, `a call that comes late pays for itself and not for all of them again (${JSON.stringify(paid)})`);
  console.log(`The day: ${paid.n} calls and the marks for all paid ${paid.first} silver, the one that came late ${paid.second}`);

  // ---- New Game+ and a replay: nobody is said to be asking, and a replay leaves the scene to come
  const later = await E(() => { const { posts: P, world: w } = window.__remnant, mk = (o) => ({ ...structuredClone(w.save), posts: { open: { field: 1 }, seen: {} }, ...o }); return [P.postState(mk({ ng: 0, replay: undefined }), 'field'), P.postState(mk({ ng: 1 }), 'field'), P.postState(mk({ replay: 2 }), 'field')]; });
  assert.deepEqual(later, ['asked', 'kept', 'kept']);

  // ---- the word on skipping never lies over a card's own button
  const over = await E(() => { const ui = document.getElementById('ui'), skip = document.createElement('div'); skip.className = 'skip-scene'; ui.append(skip); const see = (cls) => { const l = document.createElement('div'); l.className = 'layer dim'; l.innerHTML = `<div class="kcard ${cls}"></div>`; ui.append(l); const v = getComputedStyle(skip).visibility; l.remove(); return v; }; const r = [see('altar'), see('lore-card')]; skip.remove(); return r; });
  assert.deepEqual(over, ['hidden', 'visible'], 'hidden under Mara\'s board, shown over a verse');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('phaser posts-old: all checks passed');
} finally {
  await browser.close();
  close();
}
