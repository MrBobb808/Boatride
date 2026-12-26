// AUTO in the survival modes (game/autoBattle.ts): the chip shows only in the Trial's arena, P (or the chip) turns it
// on, and each hero then fights alone through the same buttons a player presses: foes fall with no key held. It stands
// down outside the arena. In the Horde it walks, fights and levels alone, and fells each monarch as each hero.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';
const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const p = await browser.newPage({ viewport: { width: 956, height: 440 } });
const errors = []; p.on('pageerror', e => errors.push(e.stack)); p.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
const until = (fn, arg, timeout = 20000) => p.waitForFunction(fn, arg, { timeout });
const E = (fn, arg) => p.evaluate(fn, arg);
try {
  await p.goto(base + '?debug&posts&autostart&fresh'); await until(() => window.__remnant?.world?.player);
  await E(() => { const w = window.__remnant.world; Object.assign(w.save.flags, { intro_done: true, relic_taken: true, ch10_intro: true, ch1_done: true, ending_done: true }); w.persist(); });
  await p.goto(base + '?debug&posts&autostart'); await until(() => window.__remnant?.world?.player && !window.__remnant.G.inCutscene);
  // Not outside the arena.
  assert.equal(await E(() => window.__remnant.world.autoAllowed), false, 'no AUTO on the journey');
  assert.equal(await E(() => window.__remnant.world.toggleAuto()), false);
  await E(() => window.__remnant.G.ui.openMenu('modes')); await p.click('[data-k="mode_trial"]'); await p.waitForSelector('[data-k="tw_1"]');
  await p.click('[data-k="tw_1"]');
  await until(() => window.__remnant.world.classic.story.ch3.rounds.active && window.__remnant.world.classic.story.ch3.rounds.round === 1, null, 30000);
  await until(() => window.__remnant.world.canUseKit);
  assert.ok(await E(() => window.__remnant.world.hud.autoBtn.visible), 'the AUTO chip shows in the Trial');
  // Kept standing for the test: each hero is measured by what falls, not by how long he lasts.
  await E(() => { const w = window.__remnant.world; window.__keep = setInterval(() => { w.player.hp = w.player.maxHp; }, 200); });
  await p.keyboard.press('KeyP');
  await until(() => window.__remnant.world.auto.on);
  await mkdir('qa', { recursive: true });
  const fallen = () => E(() => window.__remnant.world.classic.story.ch3.rounds.kills);
  const report = [];
  for (const hero of ['elior', 'barak', 'uri', 'tirzah']) {
    // The switch waits for the move under way: AUTO is held a moment for it.
    await E(() => { window.__remnant.world.auto.on = false; });
    await until((h) => { const w = window.__remnant.world, pl = w.player, r = w.classic.story.ch3.rounds; if (pl.hero === h) return true; if (r.awaitingBlessing) r.chooseBlessing(r.pendingBlessings[0]); if (pl.state !== 'free' || window.__remnant.G.inCutscene) return false; pl.switchCd = 0; pl.switchHero(h); return pl.hero === h; }, hero, 60000).catch(async (e) => { throw Error(e.message + ' ' + await E(() => { const w = window.__remnant.world, pl = w.player; return JSON.stringify({ cast: pl.flame.cast, t: pl.flame.t, q: pl.flame.queued, hero: pl.hero, st: pl.state, cd: pl.switchCd, cut: window.__remnant.G.inCutscene, paused: window.__remnant.G.paused, dead: pl.dead, layers: document.querySelectorAll('.layer').length }); })); });
    await E(() => { window.__remnant.world.auto.on = true; });
    const x0 = await E(() => window.__remnant.world.player.x);
    const before = await fallen();
    // Wait for foes to fall by his hand alone (no key is held), or for the next round to begin.
    await until((b) => window.__remnant.world.classic.story.ch3.rounds.kills >= b + 2, before, 90000)
      .catch(async (e) => { throw Error(`${hero} fought nothing: ${e.message} ${await E(() => { const w = window.__remnant.world, pl = w.player, r = w.classic.story.ch3.rounds; return JSON.stringify({ x: Math.round(pl.x), st: pl.state, face: pl.face, round: r.round, left: r.left, foes: w.foes().filter(f => f.alive).map(f => Math.round(f.x)), axis: w.auto.axis, presses: [...w.auto.presses] }); })}`); });
    const moved = Math.abs(await E(() => window.__remnant.world.player.x) - x0);
    report.push(`${hero} ${(await fallen()) - before} foes (moved ${Math.round(moved)})`);
    if (hero === 'barak') await p.screenshot({ path: 'qa/auto-battle.png' });
  }
  console.log('AUTO: ' + report.join(', '));
  // A press AUTO chose for one hero is never read for the next. Uri's Echo press (for his orc) once reached Tirzah
  // after a switch and opened the Echo wheel, which holds the world: a round with none left never ended. Forced both
  // ways: the hero switched in the very step the press was chosen, and AUTO held off for the switch and back on.
  const toHero = (h) => until((h) => { const w = window.__remnant.world, pl = w.player, r = w.classic.story.ch3.rounds; if (pl.hero === h) return true; if (r.awaitingBlessing) r.chooseBlessing(r.pendingBlessings[0]); if (pl.state !== 'free' || window.__remnant.G.inCutscene) return false; pl.switchCd = 0; pl.switchHero(h); return pl.hero === h; }, h, 60000);
  // Waits for AUTO to choose Uri's Echo press (sending the orc away until it does), then runs `then` in that step.
  const onOrcPress = (then) => until((then) => { const w = window.__remnant.world, pl = w.player; if (w.hud.wheelOpen || pl.hero !== 'uri' || !w.auto.presses.has('echo')) { if (pl.flame.out) pl.flame.toggleOrc(); w.save.flags.uri_orc = false; return false; } if (then === 'off') w.auto.on = false; pl.switchCd = 0; pl.switchHero('tirzah'); return true; }, then, 30000);
  for (const how of ['live', 'off']) {
    await E(() => { window.__remnant.world.auto.on = false; });
    await toHero('uri');
    await E(() => { window.__remnant.world.auto.on = true; });
    await onOrcPress(how);
    await toHero('tirzah');
    await E(() => { window.__remnant.world.auto.on = true; });
    const r0 = await E(() => window.__remnant.world.classic.story.ch3.rounds.time);
    // The world goes on (the rounds' clock runs only while it does) and no wheel opened.
    await until((t) => { const w = window.__remnant.world; return w.hud.wheelOpen || w.classic.story.ch3.rounds.time > t + 1.5; }, r0, 30000);
    assert.equal(await E(() => window.__remnant.world.hud.wheelOpen), false, `AUTO's press for Uri opened Tirzah's Echo wheel (${how})`);
    assert.equal(await E(() => window.__remnant.world.player.hero), 'tirzah');
  }
  // The round under way still ends and the next begins, with AUTO alone.
  const rd = await E(() => window.__remnant.world.classic.story.ch3.rounds.round);
  await until((n) => window.__remnant.world.classic.story.ch3.rounds.round > n, rd, 120000)
    .catch(async (e) => { throw Error(`the round stalled: ${e.message} ${await E(() => { const w = window.__remnant.world, r = w.classic.story.ch3.rounds; return JSON.stringify({ round: r.round, left: r.left, wheel: w.hud.wheelOpen, presses: [...w.auto.presses] }); })}`); });
  // P again hands the fight back (once no blessing or cutscene holds the keys).
  const keysFree = () => until(() => { const w = window.__remnant.world, r = w.classic.story.ch3.rounds; if (r.awaitingBlessing) r.chooseBlessing(r.pendingBlessings[0]); return w.canUseKit; }, null, 60000);
  await keysFree(); await p.keyboard.press('KeyP');
  await until(() => !window.__remnant.world.auto.on);
  await keysFree(); await p.keyboard.press('KeyP');
  await until(() => window.__remnant.world.auto.on);
  // Leaving the arena stands it down.
  await E(() => { clearInterval(window.__keep); window.__remnant.world.loadRoom('sanctuary', 'start'); });
  await until(() => window.__remnant.world.room.id === 'sanctuary' && !window.__remnant.world.transitioning);
  await until(() => !window.__remnant.world.auto.on);
  assert.equal(await E(() => window.__remnant.world.hud.autoBtn.visible), false, 'no chip outside the arena');
  // The Horde: P turns AUTO on; the hero walks alone (away from the crowd, to the gems) and takes the level-up card.
  const hp = await browser.newPage({ viewport: { width: 390, height: 844 } });
  hp.on('pageerror', e => errors.push(e.stack));
  await hp.goto(base + '?debug&horde&nocamp');
  await hp.waitForFunction(() => window.__remnant?.horde?.hero?.sprite, null, { timeout: 60000 });
  await hp.waitForTimeout(600);
  await hp.keyboard.press('KeyP');
  await hp.waitForFunction(() => window.__remnant.horde.auto);
  const h0 = await hp.evaluate(() => { const h = window.__remnant.horde; window.__hz = { x: h.hero.x, y: h.hero.y, walked: 0 }; let lx = h.hero.x, ly = h.hero.y; setInterval(() => { window.__hz.walked += Math.hypot(h.hero.x - lx, h.hero.y - ly); lx = h.hero.x; ly = h.hero.y; h.hp = h.maxHp; }, 100); return h.kills; });
  await hp.waitForFunction(() => window.__hz.walked > 120, null, { timeout: 45000 });
  await hp.waitForFunction((k) => window.__remnant.horde.kills >= k + 3, h0, { timeout: 60000 });
  // A level comes: the card opens, and AUTO chooses from it.
  await hp.evaluate(() => { window.__remnant.horde.pendingLevels++; });
  await hp.waitForFunction(() => !!window.__remnant.horde.overlay, null, { timeout: 20000 });
  await hp.waitForFunction(() => !window.__remnant.horde.overlay, null, { timeout: 20000 });
  await hp.screenshot({ path: 'qa/auto-horde.png' });
  const hz = await hp.evaluate(() => [Math.round(window.__hz.walked), window.__remnant.horde.kills]);
  await hp.keyboard.press('KeyP');
  await hp.waitForFunction(() => !window.__remnant.horde.auto);
  console.log(`Horde AUTO: walked ${hz[0]} px alone, ${hz[1]} kills, the level-up card chosen by itself`);
  await hp.close();
  // The Horde's monarchs under AUTO: each hero against each of the three, at the levels AUTO reaches them in a run
  // of its own (3, 11 and 17: the middle of 24 runs from the start), four fifths well, from the stage's last twelve
  // seconds so the horde is round them, on the check's own clock (sixty steps a second, seeded dice). It reads the
  // marks on the ground, so it stands and the monarch falls; and it is no perfect hand, so it is struck now and then.
  const mp = await browser.newPage({ viewport: { width: 390, height: 844 } });
  mp.on('pageerror', e => errors.push(e.stack));
  // The dice are the check's from the page's first line, and the game's own frames end with the field laid out: what a
  // machine's speed would change is gone, and the same fights are fought everywhere.
  await mp.addInitScript(() => {
    let seed = 1;
    Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let v = Math.imul(seed ^ (seed >>> 15), 1 | seed); v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v; return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
    window.__dice = (n) => { seed = n; };
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => raf((ts) => { if (window.__remnant?.horde?.hero?.sprite) return; window.__dice(1); fn(ts); window.__dice(1); });
  });
  await mp.goto(base + '?debug&horde&nocamp&fresh');
  await mp.waitForFunction(() => window.__remnant?.horde?.hero?.sprite, null, { timeout: 60000, polling: 50 });
  await mp.evaluate(() => {
    const h = window.__remnant.horde, later = window.setTimeout;
    window.__remnant.game.loop.stop();
    // AUTO's own card timers are real ones: the check takes the cards itself.
    window.setTimeout = (fn, ms, ...a) => (ms >= 1000 ? 0 : later(fn, ms, ...a));
    let t = 1e5;
    // A new card's buttons wait a moment for still hands, and the camera eases, by these: the check's clock too.
    performance.now = () => t; Date.now = () => 1.7e12 + t;
    h.event.seed = 'check';
    const hurt = h.hurtHero.bind(h); let lost = 0, hits = 0, down = false;
    h.hurtHero = (d) => { const hp = h.hp, landed = hurt(d); if (landed) { lost += (hp - h.hp) / h.maxHp; hits++; } return landed; };
    h.bossFell = () => { down = true; h.boss.destroy(); h.boss = null; h.hazards.clear(); };
    window.__fight = (hero, stage, dice) => {
      window.__dice(dice); h.boss?.destroy(); h.boss = null; h.hazards.clear(); h.swarm.clear(); h.pickups.clear();
      h.reset(); h.arsenal.lv.clear(); h.arsenal.evolved.clear(); for (const w of ['blade', 'bow', 'flame', 'spark']) h.arsenal.raise(w);
      h.hero.hero = hero; h.hero.form = false; h.hero.x = h.hero.y = 0; h.shaman.show(hero === 'uri'); h.auto = true; h.invuln = 0;
      h.startStage(stage); h.level = [3, 11, 17][stage - 1]; h.pendingLevels = h.level - 1; h.event.plan.at = 1e9; h.stageT = h.readout().stageTime - 12; h.hp = h.maxHp * 0.8; h.arsenal.pending.length = 0; h.slow = 1; h.slowT = h.lockT = 0; down = false;
      let sec = 0, steps = 0;
      while (!down && !h.dead && sec < 240 && ++steps < 60 * 600) {
        t += 1000 / 60; h.sys.step(t, 1000 / 60); h.cameras.main.preRender();
        if (h.overlay) document.querySelector('.hz-card')?.click(); else if (h.boss) { if (!sec) lost = hits = 0; sec += 1 / 60; }
      }
      return { hero, stage, dice, steps, down, dead: h.dead, sec: +sec.toFixed(1), lost: +lost.toFixed(2), hits };
    };
  });
  const fights = [];
  // Each is judged as it ends: the results of a lost one would open over the next, which could then never go on.
  for (const hero of ['elior', 'tirzah', 'uri', 'barak']) for (const stage of [1, 2, 3]) for (const dice of [1, 2]) {
    const f = await mp.evaluate(([hero, stage, dice]) => window.__fight(hero, stage, dice * 31 + stage), [hero, stage, dice]);
    assert.ok(f.down && !f.dead, `AUTO fells the monarch of stage ${stage} as ${hero} (${JSON.stringify(f)})`);
    fights.push(f);
  }
  // Blind to the marks (`react` past any fight's length), AUTO loses a third of its health in these same fights.
  const mean = fights.reduce((n, f) => n + f.lost, 0) / fights.length;
  assert.ok(mean < 0.27, `AUTO reads the monarchs' marks (${mean.toFixed(2)} of its health a fight; ${JSON.stringify(fights)})`);
  await mp.close();
  console.log(`Horde AUTO against the monarchs: ${fights.length} of ${fights.length} felled in ${Math.min(...fights.map(f => f.sec))} to ${Math.max(...fights.map(f => f.sec))} s, ${Math.round(mean * 100)}% of its health lost a fight`);
  assert.deepEqual(errors, []);
  console.log('auto battle: chip and P in the Trial only, all four heroes fight alone, a press for one hero never reaches the next (no stalled round), stands down outside the arena; the Horde walks, fights and levels alone');
} finally { await browser.close(); await close(); }
