// The ways between the journey and the other modes (src/scenes/World.ts, src/game/postScenes.ts): a run begun on the
// home screen is recorded and hands back what it lent however it is left; leaving one mode for another, or the page a
// row opened, never ends on the wrong screen; a mode asked for under a scene waits for it; whoever asks is where he is
// asked; and news, a held run and the Day's pay are neither lost nor told too soon. Run after `npm run build`.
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
const now = () => E(() => { const r = window.__remnant, w = r?.world; return JSON.stringify({ on: r?.game?.scene.getScenes(true).map((s) => s.scene.key), room: w?.room?.id, x: w?.player && Math.round(w.player.x / 16), cut: r?.G?.inCutscene, homeward: w?.homeward, says: document.querySelector('.dialogue')?.textContent, layers: [...document.querySelectorAll('.layer')].map((l) => l.className) }); });
const until = (fn, arg, timeout = 90000) => page.waitForFunction(fn, arg, { timeout }).catch(async (e) => { throw Error(`${e.message}\n${fn}\n${await now()}\n${errors.join('\n')}`); });
const frames = (n) => E((n) => new Promise((done) => { const g = window.__remnant.game, to = g.loop.frame + n, t = () => (g.loop.frame >= to ? done() : requestAnimationFrame(t)); t(); }), n);
const on = (key) => until((k) => window.__remnant?.game?.scene.isActive(k), key);
const room = (id) => until((r) => { const w = window.__remnant?.world; return window.__remnant.game.scene.isActive('world') && w?.ready && w.room?.id === r && !w.transitioning; }, id);
const stored = () => E(() => { const k = Object.keys(localStorage).find((k) => /^remnant-phaser\.save/.test(k) && !k.endsWith('.bak')); return JSON.parse(localStorage[k]); });
/** A journey far enough on that every post is open and met, as it is kept on the device, with `more` over it. */
let bare = '';
const home = async (more = {}) => {
  await page.goto(base + '?debug'); await on('title');
  await E(([bare, more]) => {
    const s = JSON.parse(bare), all = ['wall', 'board', 'field', 'proving', 'wilds', 'daily', 'rush', 'gauntlet', 'extreme'], met = Object.fromEntries(all.map((k) => [k, 1]));
    Object.assign(s, { room: 'remnant_rest', spawn: 'left', visited: ['sanctuary', 'ashen_road', 'remnant_rest', 'shinar_camp'], defeated: ['idol', 'gatekeeper', 'marshal', 'locust_king'], settlement: { seen: 4, told: true, quests: {}, titles: [] }, playtime: 9000, level: 20 }, more);
    s.flags = { intro_done: true, cold_open: true, menu_moved: true, hall_arrived: true, expedition: true, has_echo: true, met_mara: true, relic_taken: true, ch1_done: true, ending_done: true, tobiah_saved: true, ch2_intro: true, gate_open: true, ch2_done: true, ch3_intro: true, sundered_chains: true, ...more.flags };
    s.posts = { open: met, seen: met, told: { wall: 1, field: 1 }, shown: { morning: 1, field_told: 1, field_back: 1, proving_told: 1, wilds_told: 1, sign_poles: 9, sign_camp: 9, sign_lamps: 9, sign_ring: 9, sign_roses: 9 }, ...more.posts };
    localStorage.setItem(Object.keys(localStorage).find((k) => /^remnant-phaser\.save/.test(k) && !k.endsWith('.bak')), JSON.stringify(s));
  }, [bare, more]);
  await page.goto(base + '?debug'); await on('title');
};
/** A home row: the journey opened on a mode, as the home screen opens it. */
const loaded = (key) => until((k) => !!window.__remnant.game.scene.keys[k], key);
const row = async (mode) => { await loaded('world'); await E((mode) => { const g = window.__remnant.game.scene; g.getScene('title').scene.start('world', { fresh: false, mode }); }, mode); };
const arena = () => until(() => { const w = window.__remnant.world; return w?.ready && w.room?.id === 'trial_arena' && w.classic.story.ch3.rounds.active; });

try {
  await page.goto(base + '?debug&autostart&fresh&nostory');
  await until(() => window.__remnant?.world?.ready);
  await E(() => { window.__remnant.world.persist(); }); bare = JSON.stringify(await stored());

  // ---- a run begun at home and left by the road: recorded, what it lent handed back, and home again
  await home(); await row('extreme'); await arena();
  await E(() => { const w = window.__remnant.world, R = w.classic.story.ch3.rounds; R.round = 9; w.loadRoom('shinar_camp', 'start'); });
  await on('title');
  const ex = await stored();
  assert.ok(ex.flags.extreme_best === 9 && ex.room === 'shinar_camp' && await E(() => /"round":9|"wave":9|:9[,}]/.test(localStorage['remnant.extreme-board.v1'] ?? '')), `Extreme left at round 9 is on its board (${ex.flags.extreme_best}, ${ex.room})`);
  await home({ hp: 40, balm: 1 }); await row('rush'); await arena();
  const lent = await E(() => { const w = window.__remnant.world, s = w.save, was = [s.balm, w.player.hp]; w.player.hp = 7; s.balm = 0; w.loadRoom('shinar_camp', 'start'); return was; });
  await on('title');
  const rush = await stored();
  assert.ok(lent[1] > 40 && rush.hp === 40 && rush.balm === 1, `the Rush hands back what it lent (${lent} lent; ${rush.hp} health, ${rush.balm} Balm after)`);
  console.log('Left by the road, a run begun at home is recorded, and the loan of the Rush handed back');

  // ---- the page a row opened, and somewhere else chosen on it: he stays there
  await home(); await row('daily'); await until(() => document.querySelector('.menu'));
  await E(() => { const w = window.__remnant.world; document.querySelector('[data-k=menu_resume]').click(); w.loadRoom('shinar_camp', 'start'); });
  await room('shinar_camp'); await page.waitForTimeout(1500); await frames(20);
  assert.ok(await E(() => window.__remnant.game.scene.isActive('world')), `travelling from the page is not leaving the journey (${await now()})`);

  // ---- from a Wilderness begun at home to the wall and back: the journey, whole, and the run still waiting
  await home(); await row('wilds'); await until(() => document.querySelector('[data-k=wild_begin]')); await page.click('[data-k=wild_begin]');
  await until(() => /^wild_/.test(window.__remnant.world.room?.id ?? '') && !window.__remnant.world.transitioning);
  await E(() => window.__remnant.world.enterWatch()); await on('watch'); await until(() => window.__remnant.watch?.w); await E(() => window.__remnant.watch.leave());
  await room('remnant_rest'); await page.waitForTimeout(1200); await frames(20);
  assert.deepEqual([await E(() => window.__remnant.game.scene.getScenes(true).map((s) => s.scene.key).sort()), !!(await stored()).wild?.run], [['hud', 'world'], true], 'back from the wall to the journey, and the run is kept');

  // ---- the Trial from inside the Wilderness comes out where the journey stands
  await E(() => window.__remnant.world.startMode('wilds')); await until(() => document.querySelector('[data-k=wild_resume]')); await page.click('[data-k=wild_resume]');
  await until(() => /^wild_/.test(window.__remnant.world.room?.id ?? '') && !window.__remnant.world.transitioning);
  await E(() => { window.__remnant.world.homeward = 0; window.__remnant.world.ring(); }); await arena();
  assert.match(await E(() => String(window.__remnant.world.save.flags.trial_return)), /^remnant_rest\|/, 'the way back is a room that will still be there');
  // A way back that is gone already (a save from before this) is the Sanctuary, not the dark.
  await E(() => { const w = window.__remnant.world; w.save.flags.trial_return = 'wild_gone_0|left'; void w.classic.afterRun('leave'); }); await room('sanctuary');

  // ---- closed in the arena, and another mode asked for at home: out of the arena first
  await home({ room: 'trial_arena', spawn: 'start', flags: { trial_return: 'shinar_camp|start', trial_mode: 'survival', trial_from: 1 } }); await row('wilds');
  await until(() => document.querySelector('[data-k=wild_begin]'));
  assert.deepEqual(await E(() => { const w = window.__remnant.world; return [w.room.id, !!w.classic.story.ch3.rounds.active, w.save.flags.trial_return ?? null]; }), ['shinar_camp', false, null], 'the Wilderness is asked for where he went into the arena, with no Trial begun');
  console.log('Between modes: home, the wall, the Wilderness and the arena each give him back to the right place');

  // ---- a mode asked for while the Rest has something to say waits for it, however long it is read
  await home({ posts: { shown: { field_back: 1 } } }); await row('trial');
  await until(() => window.__remnant.G?.inCutscene && document.querySelector('.dialogue'));
  await page.waitForTimeout(8000); await frames(30);
  assert.ok(await E(() => window.__remnant.world.room.id === 'remnant_rest' && !!document.querySelector('.dialogue')), `the morning is not cut off under its own words (${await now()})`);
  for (let i = 0; i < 40 && await E(() => window.__remnant.world.room.id === 'remnant_rest'); i++) { await page.keyboard.press('Enter'); await frames(4); }
  await arena(); await until(() => !window.__remnant.G.inCutscene && !document.querySelector('.dialogue') && window.__remnant.world.player.onGround);
  const x = await E(() => window.__remnant.world.player.x); await page.keyboard.down('ArrowRight'); await frames(25); await page.keyboard.up('ArrowRight');
  assert.ok(Math.abs(await E(() => window.__remnant.world.player.x) - x) > 8, 'and his hands are his own when it begins');

  // ---- whoever asks is where he is asked, though he has another thing to ask elsewhere
  await home({ posts: { seen: { board: 1, field: 1 }, told: {}, shown: { morning: 1, sign_ring: 9, sign_camp: 9 } } }); await row(); await room('remnant_rest');
  await until(() => !window.__remnant.G.inCutscene && window.__remnant.world.player.onGround);
  await E(() => { const w = window.__remnant.world; w.player.body.reset(65.5 * 16, w.player.rect.y - 40); w.toPost('proving', () => {}); });
  await until(() => document.querySelector('.dialogue'));
  const met = await E(() => { const w = window.__remnant.world; return [w.player.x, w.classic.story.npc('azriel').x].map((v) => Math.round(v / 16)); });
  assert.ok(met.every((v) => v >= 60 && v <= 72), `the ring is asked for at the ring (${met})`);

  // ---- news keeps until it has been told; the Day pays before Mara's board and speaks of it after
  await home({ flags: { sundered_chains: false } }); await row(); await room('remnant_rest');
  assert.deepEqual(await E(() => { const w = window.__remnant.world, f = w.save.flags; window.__said = []; const b = w.banner; w.banner = (t, u) => { window.__said.push(t); b.call(w, t, u); }; const o = [f.sundered_chains, f.chains_news]; w.enterWatch(); return o; }), [true, 'won']);
  await on('watch'); await until(() => window.__remnant.watch?.w); assert.deepEqual(await E(() => window.__said), []);
  await E(() => window.__remnant.watch.leave()); await room('remnant_rest'); await until(() => window.__said.length);
  assert.deepEqual([await E(() => window.__said), (await stored()).flags.chains_news ?? null], [['THE SUNDERED CHAINS'], null], 'the chains are told of when he comes back, once');
  const paid = await E(() => { const w = window.__remnant.world, s = w.save, P = window.__remnant.posts, out = []; for (const seen of [{ wall: 1 }, { wall: 1, board: 1 }]) { s.posts.seen = seen; out.push(P.dayTold(s)); } return out; });
  assert.deepEqual(paid, [false, true], 'the Day speaks once the board has been shown');

  // ---- a held run put away in its dawn is a run kept
  await page.goto(base + '?debug&posts'); await on('title'); await loaded('horde'); await E(() => window.__remnant.game.scene.getScene('title').scene.start('horde', { from: 'title' }));
  await until(() => window.__remnant.horde?.save && window.__remnant.game.scene.isActive('horde')); const was = (await stored()).horde?.sallies ?? 0;
  await E(() => { const h = window.__remnant.horde; if (h.overlay) h.closeCard(); h.sally = true; h.night = false; h.stage = 3; h.folk = 11; h.openCleared({ silver: 5 }); });
  assert.equal(await E(() => window.__remnant.horde.held), true);
  await E(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
  const kept = (await stored()).horde;
  assert.ok(kept.sallies === was + 1 && kept.folk >= 11 && await E(() => !!document.querySelector('[data-k=hz_results]')), `the field held is written down as the app is put away (${JSON.stringify(kept)})`);
  console.log('Scenes, news and a held run: waited for, told once, and kept');

  assert.deepEqual(errors, []);
  console.log('phaser posts-ways: all checks passed');
} finally { await browser.close(); close(); }
