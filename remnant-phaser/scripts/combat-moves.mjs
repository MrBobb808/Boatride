// Real input through the new combat routes, every Covenant skill, the loadout
// and its persistence. Targets keep their normal hit handling but stand still.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
await mkdir('qa', { recursive: true });
const errors = [];
const E = (p, fn, arg) => p.evaluate(fn, arg);
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 10000 });
const start = async (options = {}) => {
  const p = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options })).newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await p.goto(base + '?debug&nostory&autostart&fresh&fixedstep');
  await until(p, () => window.__remnant?.world?.player);
  return p;
};
const setup = async (p, opts = {}) => {
  await E(p, (o) => {
    const w = window.__remnant.world;
    w.loadRoom('ashen_road', 'left');
    const open = (x, y) => w.tileAt(Math.floor(x / 16), Math.floor(y / 16)) === 0;
    const f = w.classic.ents.find((e) => e.kind === 'husk' && open(e.x - 22, e.y - 2) && open(e.x - 22, e.y - 24) && !open(e.x - 22, e.y + 2));
    for (const e of w.classic.ents) if (e !== f) e.remove = true;
    f.hp = f.maxHp = 1e7;
    f.executable = () => false; // Combo routes are tested apart from executions.
    f.think = function () { this.body.vx = 0; };
    f.setState('idle', 'idle');
    const s = w.save;
    s.skills.w_relentless = o.relentless ? 1 : 0;
    s.flags.phantom = !!o.phantom;
    s.abilities = ['sword_word', 'trumpet', 'shield_faith', 'lion', 'still_waters', 'pillar_fire', 'chains', 'armor_light', 'chain_snare', 'blink_strike', 'mending_light', 'frost_ring'];
    s.equippedSkills = [o.skill ?? 'sword_word', 'trumpet', 'shield_faith'];
    w.refreshStats();
    const p = w.player;
    p.placeAt(f.x - 22, f.y, 1);
    p.hp = o.hurt ? p.maxHp * 0.35 : p.maxHp;
    s.ce = p.maxCe;
  }, opts);
  await until(p, () => window.__remnant.world.player.onGround && window.__remnant.world.player.state === 'free');
};
const attack = async (p) => { await p.keyboard.press('KeyJ'); };
/** Keys pressed on the game's own frames: each step waits for its condition (`a` is the player), then sends its key
 * events in order (a press is let go on the next frame). A busy runner delivers keys sent from here up to a second late,
 * long after a jump has landed. Ten seconds of
 * play (600 frames), not of the clock, is the limit. Resolves once every step has gone; `note` keeps a value from that frame. */
const keys = async (p, steps) => {
  await E(p, (steps) => {
    const w = window.__remnant.world, a = w.player;
    const send = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
    const queue = steps.map((s) => ({ ...s, when: new Function('a', `return ${s.when}`), read: s.note && new Function('a', `return ${s.note}`) }));
    const lift = []; let frame = 0;
    window.route = { at: 0, done: false, notes: [] };
    const tick = () => {
      if (++frame > 600) { window.route.lost = true; w.events.off('postupdate', tick); return; }
      while (lift.length && lift[0].at <= frame) send(lift.shift().code, false);
      const s = queue[window.route.at];
      if (!s) { if (!lift.length) { window.route.done = true; w.events.off('postupdate', tick); } return; }
      // A key still held must come up before it can be pressed again.
      if (!s.when(a) || s.press?.some((c) => lift.some((l) => l.code === c))) return;
      if (s.read) window.route.notes.push(s.read(a));
      for (const c of s.down ?? []) send(c, true);
      for (const c of s.press ?? []) { send(c, true); lift.push({ code: c, at: frame + 1 }); }
      for (const c of s.up ?? []) send(c, false);
      window.route.at++;
    };
    w.events.on('postupdate', tick);
  }, steps);
  await p.waitForFunction(() => window.route.done || window.route.lost, null, { timeout: 120000 });
  const at = await E(p, () => window.route.lost ? window.route.at : -1);
  assert.equal(at, -1, `the route stopped at step ${at + 1} of ${steps.length}: ${JSON.stringify(steps[at])}`);
  return E(p, () => window.route.notes);
};
const move = (p) => E(p, () => { const a = window.__remnant.world.player; return { state: a.state, id: a.atk.id, combo: a.comboHits, x: a.x, y: a.feet, n: a.phantomN }; });

try {
  const p = await start();
  await setup(p, { relentless: true });
  const chain = [];
  await attack(p);
  for (const id of ['b1', 'b2', 'b3', 'b4']) {
    await until(p, (id) => window.__remnant.world.player.atk.id === id && window.__remnant.world.player.state === 'attack', id);
    chain.push((await move(p)).id);
    if (id !== 'b4') await attack(p);
  }
  assert.deepEqual(chain, ['b1', 'b2', 'b3', 'b4']);
  console.log('Relentless: four real J presses reached Rising Verdict');

  // A real pause after the second strike takes the flurry branch.
  await setup(p);
  const [hits] = await keys(p, [
    { when: 'a.onGround', press: ['KeyJ'] },
    { when: "a.atk.id === 'b1' && a.state === 'attack'", press: ['KeyJ'] },
    { when: "a.state === 'free' && a.linger === 'b2' && a.lingerT < 0.43", press: ['KeyJ'] },
    { when: "a.atk.id === 'flurry'" },
    { when: "a.atk.id === 'flurryEnd'", note: 'a.comboHits' },
  ]);
  assert.ok(hits >= 3, `the flurry hits repeatedly (${hits})`);
  console.log('Seventy Times Seven: the delayed input opened the multi-hit flurry and its final lunge');

  await setup(p);
  await attack(p); await attack(p);
  await until(p, () => window.__remnant.world.player.atk.id === 'b2');
  await attack(p);
  await until(p, () => window.__remnant.world.player.atk.id === 'b3');
  await p.keyboard.press('KeyK');
  await until(p, () => window.__remnant.world.player.atk.id === 'storm');
  console.log('Storm of Edges: Heavy during strike three opened the spin');

  await setup(p);
  const [rise] = await keys(p, [
    { when: 'a.onGround', press: ['KeyL'] },
    { when: "a.state === 'dodge' && a.st > 0.08", press: ['KeyJ'] },
    { when: "a.atk.id === 'dash' && a.state === 'attack'", press: ['KeyJ'] },
    { when: "a.atk.id === 'comet'", note: 'a.body.velocity.y' },
  ]);
  assert.ok(rise < 0, `Rising Comet carries Elior up (${rise})`);

  await setup(p);
  await keys(p, [
    { when: 'a.onGround', down: ['Space'] },
    // Near the top of the jump, where a player strikes: struck off the ground at once, three swings barely fit.
    { when: '!a.onGround && a.body.velocity.y > -140', press: ['KeyJ'] },
    { when: "a.atk.id === 'air1'", press: ['KeyJ'] },
    { when: "a.atk.id === 'air2'", press: ['KeyJ'] },
    { when: "a.atk.id === 'air3'", press: ['KeyK'], up: ['Space'] },
    { when: "a.atk.id === 'rend'" },
    { when: "a.atk.id === 'slam'" },
  ]);

  await setup(p);
  const [turned] = await keys(p, [
    { when: 'a.onGround', down: ['Space'] },
    { when: '!a.onGround', press: ['KeyL'] },
    { when: "a.state === 'airdash'", note: 'a.hurt({ dmg: 50, dir: 1 })', up: ['Space'] },
  ]);
  assert.equal(turned, false, 'the air dash turns a blow aside');
  console.log('Aerial routes: dash → Rising Comet, three air strikes → Rend → landing impact, and an invulnerable air dash');

  // An air strike whose follow-up is due only after he has landed: the press opens the ground string, never the air's
  // next blow stood on the floor. A low drop out of anything's reach (a blow that lands holds him up), in every hand.
  for (const [who, air, ground] of [['blade', 'air1', 'b1'], ['spear', 'air1', 's1'], ['greatsword', 'air1', 'g1'], ['unshorn', 'uair1', 'u1'], ['barak', 'palm', 'jab1']]) {
    await setup(p);
    await E(p, (who) => {
      const w = window.__remnant.world, a = w.player, id = { spear: 'watchman_spear', greatsword: 'judgment_greatsword' }[who];
      for (const e of w.classic.ents) if (e.isFoe) e.remove = true;
      window.oldWeapon = w.save.equipment.weapon;
      if (id) { w.save.inventory.push({ uid: 'land_' + id, id, rarity: 2, plus: 0, affixes: [] }); w.save.equipment.weapon = 'land_' + id; }
      if (who === 'barak') w.save.playableHero = 'barak';
      if (who === 'unshorn') a.formT = 60;
      w.refreshStats();
    }, who);
    const now = (id) => (who === 'barak' ? `a.state === 'lightning' && a.barakMove === '${id}'` : `a.state === 'attack' && a.atk.id === '${id}'`);
    const [landed] = await keys(p, [
      { when: 'a.onGround', note: '(window.landY = a.feet, a.placeAt(a.x, a.feet - 14, 1), null)' },
      { when: '!a.onGround && a.body.velocity.y > 0 && a.feet > window.landY - 6', press: ['KeyJ'] },
      { when: `!a.onGround && ${now(air)}`, press: ['KeyJ'] },
      { when: `!(${now(air)})`, note: "[a.state, a.hero === 'barak' ? a.barakMove : a.atk.id, a.onGround]" },
    ]).then((notes) => notes.slice(1));
    assert.deepEqual(landed, [who === 'barak' ? 'lightning' : 'attack', ground, true], `${who}: landed with a strike waiting, the ground string opens`);
    await E(p, () => { const w = window.__remnant.world; w.save.equipment.weapon = window.oldWeapon; w.save.playableHero = 'elior'; w.player.formT = 0; w.refreshStats(); });
  }
  // Heavy waiting on the third air strike, and landed: the ground's heavy, not the dive.
  await setup(p);
  await E(p, () => { for (const e of window.__remnant.world.classic.ents) if (e.isFoe) e.remove = true; });
  const [dropped] = await keys(p, [
    { when: 'a.onGround', note: '(window.landY = a.feet, a.placeAt(a.x, a.feet - 14, 1), a.airAttacks = 2, null)' },
    { when: '!a.onGround && a.body.velocity.y > 0 && a.feet > window.landY - 6', press: ['KeyJ'] },
    { when: "!a.onGround && a.state === 'attack' && a.atk.id === 'air3'", press: ['KeyK'] },
    { when: "a.atk.id !== 'air3' && a.state === 'attack'", note: 'a.atk.id' },
  ]).then((notes) => notes.slice(1));
  assert.equal(dropped, 'heavy', 'landed with Heavy waiting, the charged blow comes, not Rend stood on the floor');
  console.log('Landing: a strike still waiting opens the ground string (blade, spear, greatsword, the Unshorn, Barak\'s palm), and a heavy the ground\'s heavy');

  // After Hollow Knight: a plunge that strikes a foe springs back up with the air dash restored.
  await setup(p);
  // Spend the air dash first, and note the frame the plunge turns into a rise, so a slow runner can't land before the check.
  await E(p, () => {
    const w = window.__remnant.world, a = w.player, f = w.classic.ents.find((e) => e.isFoe && !e.remove);
    a.placeAt(f.x, f.y - 70, 1); a.body.setVelocity(0, 0); a.airDash = 0; window.pogoHp = f.hp; window.pogo = null;
    let plunged = false;
    const watch = () => {
      if (a.state === 'plunge') plunged = true;
      if (plunged && a.state !== 'plunge') { window.pogo = { state: a.state, airDash: a.airDash, onGround: a.onGround, vy: a.body.velocity.y, struck: f.hp < window.pogoHp }; return; }
      requestAnimationFrame(watch);
    };
    watch();
    const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
    window.pogoUp = false; key('KeyS', true); key('KeyJ', true); setTimeout(() => { key('KeyJ', false); key('KeyS', false); window.pogoUp = true; }, 400);
  });
  // Both keys up again too: on a fast machine the bounce comes first, and the next J, still held, would be no press at all.
  await until(p, () => window.pogo && window.pogoUp);
  const pogo = await E(p, () => window.pogo);
  // Rising is the proof: a plunge that lands slams instead. (On a slow runner the bounce and the floor can share a physics frame.)
  assert.ok(pogo.struck && pogo.state === 'free' && pogo.airDash === 1 && pogo.vy < -150, `a plunge onto a foe bounces back up (${JSON.stringify(pogo)})`);
  console.log('Pogo: a plunge onto a foe strikes it and springs Elior back up with his air dash');

  // Phantom Steps alternate safe sides, retain their chain, and spend Energy.
  await setup(p, { phantom: true });
  const [crossed] = await keys(p, [
    { when: 'a.onGround', press: ['KeyJ'] },
    { when: 'a.recentHit > 0', press: ['KeyL'] },
    ...[1, 2, 3].flatMap((n) => [
      { when: `a.phantomN === ${n} && a.atk.id === 'pstrike' && a.state === 'attack'` },
      { when: 'a.recentHit > 0', press: [n < 3 ? 'KeyL' : 'KeyJ'] },
    ]),
    { when: "a.atk.id === 'cross'", note: 'a.phantomN' },
  ]);
  assert.equal(crossed, 0, 'Judgment Cross consumes the three-step chain');
  console.log('Phantom Step: three Dodge presses blinked into strikes; J completed Judgment Cross');

  // All twelve effects are fired by the selected slot, with their normal costs.
  const ids = ['sword_word', 'trumpet', 'shield_faith', 'lion', 'still_waters', 'pillar_fire', 'chains', 'armor_light', 'chain_snare', 'blink_strike', 'mending_light', 'frost_ring'];
  for (const id of ids) {
    console.log(`Casting ${id}`);
    await setup(p, { skill: id, hurt: ['mending_light', 'still_waters'].includes(id) });
    const before = await E(p, () => { const w = window.__remnant.world; w.player.veiled = 3; return { ce: w.save.ce, hp: w.player.hp, enemy: w.classic.ents.find((e) => e.kind === 'husk').hp, x: w.player.x }; });
    await p.keyboard.press('KeyQ');
    await until(p, (id) => window.__remnant.world.player.cds[id] > 0, id);
    if (['shield_faith', 'lion', 'armor_light', 'chains', 'mending_light'].includes(id)) {
      const field = { shield_faith: 'shieldT', lion: 'lion', armor_light: 'armorLight', chains: 'untouchable', mending_light: 'mendT' }[id];
      await until(p, (f) => window.__remnant.world.player[f] > 0, field);
    } else if (id === 'still_waters') await until(p, (hp) => window.__remnant.world.player.hp > hp, before.hp);
    else await until(p, (hp) => window.__remnant.world.classic.ents.find((e) => e.kind === 'husk').hp < hp, before.enemy);
    const after = await E(p, () => { const w = window.__remnant.world; return { ce: w.save.ce, hp: w.player.hp, x: w.player.x, chill: w.classic.ents.find((e) => e.kind === 'husk').chill, veil: w.player.veiled }; });
    assert.ok(after.ce < before.ce - 10, `${id} paid its Energy cost`);
    if (id === 'blink_strike') assert.ok(Math.abs(after.x - before.x) > 20, 'Rift Assault moved Elior');
    if (id === 'frost_ring') assert.ok(after.chill > 0, 'Winter Halo chilled its target');
    if (id === 'chains') assert.equal(after.veil, 0, 'Chains Broken cleared the Veil');
  }
  console.log('Covenant skills: all twelve cast from Q, paid Energy, and produced their expected effects');

  await setup(p, { skill: 'blink_strike' });
  await E(p, () => { const w = window.__remnant.world, f = w.classic.ents.find((e) => e.kind === 'husk'); w.player.placeAt(f.x + 24, f.y, 1); });
  await until(p, () => window.__remnant.world.player.onGround);
  const energy = await E(p, () => window.__remnant.world.save.ce);
  await p.keyboard.press('KeyQ');
  await p.waitForTimeout(180);
  assert.equal(await E(p, () => window.__remnant.world.player.cds.blink_strike), 0, 'a foe behind Elior does not consume a targeted cast');
  assert.ok(await E(p, () => window.__remnant.world.save.ce) >= energy);

  // Flying effects wait with the world, rather than running through the menu.
  await setup(p, { skill: 'pillar_fire' });
  await p.keyboard.press('KeyQ');
  await until(p, () => window.__remnant.world.classic.ents.some((e) => e.kind === 'pillar'));
  await p.keyboard.press('Escape');
  await until(p, () => window.__remnant.game.scene.getScene('hud').paused);
  const time = await E(p, () => window.__remnant.world.classic.ents.find((e) => e.kind === 'pillar').life);
  await p.waitForTimeout(350);
  assert.equal(await E(p, () => window.__remnant.world.classic.ents.find((e) => e.kind === 'pillar').life), time, 'a paused spell keeps its time');

  // The menu swaps an occupied skill, clears a slot, and persists both.
  await p.click('[data-k="sec_elior"]');
  await p.click('[data-k="tab_abilities"]');
  await p.click('[data-k="ls_1"]');
  await p.click('[data-k="ab_pillar_fire"]');
  await p.click('[data-k="ability_put"]');
  assert.deepEqual(await E(p, () => window.__remnant.world.save.equippedSkills), ['trumpet', 'pillar_fire', 'shield_faith']);
  await p.click('[data-k="ls_2"]');
  await p.click('[data-k="ability_clear"]');
  await p.click('[data-k="menu_resume"]');
  await p.goto(base + '?debug&nostory&autostart');
  await until(p, () => window.__remnant?.world?.player);
  assert.deepEqual(await E(p, () => window.__remnant.world.save.equippedSkills), ['trumpet', 'pillar_fire', null]);
  console.log('Loadout: an occupied ability swapped, clearing persisted through reload, and spells waited during pause');

  // The phone changes and casts the equipped skill with a real tap.
  const phone = await start({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await setup(phone, { skill: 'mending_light', hurt: true });
  await phone.waitForTimeout(100);
  const pos = await E(phone, () => { const b = window.__remnant.game.scene.getScene('hud').btns.find((b) => b.a === 'skill1'); return { x: b.x / 2, y: b.y / 2, text: b.t.text }; });
  assert.equal(pos.text, 'Mend');
  await phone.touchscreen.tap(pos.x, pos.y);
  await until(phone, () => window.__remnant.world.player.mendT > 0);
  await phone.screenshot({ path: 'qa/combat-moves-phone.png' });
  assert.deepEqual(errors, [], 'no runtime errors, including shared spells and Echo effects');
  console.log('Phone: the first skill showed MEND and a thumb tap cast it');

  for (const [weapon, first] of [['watchman_spear', 's1'], ['judgment_greatsword', 'g1']]) {
    await setup(p);
    await E(p, (id) => { const w = window.__remnant.world; const old = w.save.equipment.weapon; w.save.inventory.push({ uid: 'test_' + id, id, rarity: 2, plus: 0, affixes: [] }); w.save.equipment.weapon = 'test_' + id; w.refreshStats(); w.save.flags.test_weapon_old = old; }, weapon);
    await attack(p);
    await until(p, (id) => window.__remnant.world.player.atk.id === id, first);
    await E(p, () => { const w = window.__remnant.world; w.save.equipment.weapon = w.save.flags.test_weapon_old; w.refreshStats(); });
  }
  console.log('Weapons: equipping a spear or greatsword changes the real attack route');
  console.log('phaser combat moves: all checks passed');
} finally { await browser.close(); close(); }
