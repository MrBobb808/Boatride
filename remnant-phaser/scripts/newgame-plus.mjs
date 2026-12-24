// New Game+ (src/game/newGamePlus.ts and the shared remnant/src/game/newGamePlus.ts): Chapter I begins again and
// everything the player has won stays his. The old function named what to carry and dropped the rest: Tirzah, Uri's and
// Barak's kits, the Psalms, the Watch, the Horde, the Day, every field added since.
//   1. Every mark either source tree writes into `flags` is known to a rule, the player's or the cycle's; a new one that
//      no rule knows fails here (a new field of the save fails the build itself).
//   2. A save with every field filled goes through the game's own button: what is written is, field by field, what it
//      was, or what a new journey begins with. Nothing is lost, doubled or paid again, then or after a reload.
//   3. Begun from the altar by each of the four heroes in play, with the story on: the opening plays to its end, he can
//      fight and move, and neither the first fight, a lesson nor a gift comes back.
//   4. Begun in the middle of a Wilderness run and of the Trial, both end and leave nothing of themselves behind.
//   5. A journey the old function stripped has back what its trophies prove.
// Run after `npm run build`.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { serve } from './serve.mjs';

const { base, close } = await serve();
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
const errors = [];
const KEY = 'remnant-phaser.save.v2';
const E = (page, fn, arg) => page.evaluate(fn, arg);
const world = (page) => page.waitForFunction(() => window.__remnant?.world?.player && !window.__remnant.world.transitioning, null, { timeout: 60000 });
/** Wait for `fn`; should it never come, say where the game stood and what the page had thrown: a bare timeout hides both. */
const until = (page, fn, arg = null, timeout = 60000) => page.waitForFunction(fn, arg, { timeout }).catch(async (e) => {
  const at = await page.evaluate(() => { const w = window.__remnant?.world, G = window.__remnant?.G; return w && { ng: w.save.ng, room: w.room.id, moving: w.transitioning, scene: G.inCutscene, paused: G.paused || w.hud.paused, x: Math.round(w.player.x), state: w.player.state, dayT: w.dayT, frame: w.game.loop.frame, kept: JSON.parse(localStorage.getItem('remnant-phaser.save.v1') ?? '{}').ng, layers: [...document.querySelectorAll('.layer,.menu,.dialogue')].map((x) => x.className + ': ' + x.textContent.slice(0, 60)) }; }).catch((x) => String(x));
  throw new Error(`${e.message.split('\n')[0]} for ${String(fn).slice(0, 160)}\n${JSON.stringify(at)}\n${errors.join('\n')}`);
});
const open = async (q, save) => {
  const page = await (await browser.newContext({ viewport: { width: 1180, height: 545 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript(([key, save]) => {
    localStorage.setItem('remnant-phaser.settings.v1', JSON.stringify({ quality: 'low', v: 5 }));
    if (save && !localStorage.getItem(key)) localStorage.setItem(key, save);
    // The first save of a new cycle, as it is written.
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === key && window.watchNg !== undefined && !window.firstNg && JSON.parse(v).ng === window.watchNg) window.firstNg = v; return set.call(this, k, v); };
  }, [KEY, save ? JSON.stringify(save) : null]);
  await page.goto(base + q); await world(page);
  return page;
};
const begun = (page, ng) => page.waitForFunction((ng) => { const w = window.__remnant.world; return w.save.ng === ng && w.room.id === 'sanctuary' && !w.transitioning && w.player?.onGround; }, ng, { timeout: 60000 });

/** Settings, Save: Begin New Game+, which asks again, a moment after the menu opens (it lets a tap that opened it go by). */
const press = async (page) => {
  await E(page, () => window.__remnant.G.ui.openMenu('system')); await page.waitForSelector('[data-k=ngp]'); await page.waitForTimeout(500);
  return JSON.parse(await E(page, () => { const b = document.querySelector('[data-k=ngp]'), ng = window.__remnant.world.save.ng; b.click(); if (window.__remnant.world.save.ng !== ng || !/^Press again: begin$/.test(b.textContent)) throw new Error('one press must only ask: ' + b.textContent); const s = JSON.stringify(window.__remnant.world.save); b.click(); return s; }));
};

// ---------------------------------------------------------------- 1: every mark in the source has an owner

/** Marks written under a name worked out as the game runs: what stands for them (the literals they come from are read too). */
const WORKED_OUT = {
  key: ['ch6_storm_rewarded', 'broken:crypt', 'trial_best', 'boss_trial_best', 'extreme_best'], id: [], lg: ['lg_spoils_idol'], flag: ['tz_spoils_idol'],
  f: [], 'f.flag': [], 'o.flag': [], 'b.flag': [], 'x.flag': [], 'form.flag': ['third_tirzah', 'third_uri', 'third_barak'], 'crackFlag(d)': ['wm_hid_names'], name: [], n: [],
};
function marks() {
  const found = new Map(), unknown = [], add = (n, where) => { const k = n.replace(/^!/, ''); if (!found.has(k)) found.set(k, where); };
  /** A name in quotes, a template or a joined string becomes one name; anything else must be in WORKED_OUT. */
  const take = (expr, where) => {
    const x = expr.trim(), lit = x.match(/^(['"])([^'"]*)\1$/), join = x.match(/^(['"])([^'"]*)\1 ?\+/);
    if (lit) add(lit[2], where);
    else if (x.startsWith('`')) add(x.slice(1, -1).replace(/\$\{[^}]*\}/g, (_m, at) => (x.slice(1, 1 + at).endsWith('ch') ? '7' : '1')), where);
    else if (join) add(join[2] + '1', where);
    else if (x in WORKED_OUT) for (const n of WORKED_OUT[x]) add(n, where);
    else unknown.push(`${where}: ${x}`);
  };
  const walk = (dir) => { for (const f of readdirSync(new URL(dir, import.meta.url), { withFileTypes: true })) if (f.isDirectory()) walk(`${dir}${f.name}/`); else if (f.name.endsWith('.ts')) scan(readFileSync(new URL(dir + f.name, import.meta.url), 'utf8'), dir.replace(/^(\.\.\/)+/, '') + f.name); };
  const scan = (text, where) => {
    const writes = (t, of) => {
      for (const m of t.matchAll(new RegExp(`\\b${of}[?!]?\\.([a-z]\\w*)\\s*(?:=[^=>]|\\?\\?=|\\|\\|=|\\+=|\\+\\+)`, 'g'))) add(m[1], where);
      for (const m of t.matchAll(new RegExp(`\\b${of}\\[((?:[^\\[\\]]|\\[[^\\]]*\\])+)\\]\\s*(?:=[^=>]|\\?\\?=|\\+=)`, 'g'))) take(m[1], where);
    };
    writes(text, 'flags');
    // `const f = s.flags`: to the end of its function the short name is the flags too.
    for (const m of text.matchAll(/\bconst (\w+) = \(?[\w.!]*\b(?:save|s)\.flags\b(?!\.|\[)/g)) writes(text.slice(m.index).split(/\n {0,2}\}/)[0], m[1]);
    for (const m of text.matchAll(/\bsetFlag\(\s*((?:`[^`]*`|[^,()`]|\([^)]*\))+)/g)) if (!/^name\b/.test(m[1])) take(m[1], where);
    for (const m of text.matchAll(/\bdayCount\([^,()]+, (['"`][^,)]+)/g)) take(m[1], where);
    // Asked for by name, or by a door, a hint, a chest or a person of a room.
    for (const m of text.matchAll(/\bflag\(\s*(['"`][^'"`]+['"`])\s*\)/g)) take(m[1], where);
    for (const m of text.matchAll(/\b(?:cond|ncond|flag): *(['"`])((?:(?!\1).)+)\1/g)) take(m[1] + m[2] + m[1], where);
    for (const m of text.matchAll(/\bflags: \[([^\]]*)\]/g)) for (const n of m[1].matchAll(/'([^']+)'/g)) add(n[1], where);
  };
  walk('../src/'); walk('../../remnant/src/');
  return { found, unknown };
}

// ---------------------------------------------------------------- 2: a save with everything in it

/** Fills the journey in play with a value of its own in every field. Runs in the page. */
const fill = () => {
  const R = window.__remnant, w = R.world, s = w.save, now = s.day, piece = (id, uid, o = {}) => { const it = R.gear.makeItem(id, undefined, 0, false); Object.assign(it, { uid }, o); return it; };
  const stats = (n) => ({ vit: n, str: n + 1, agi: n + 2, end: n + 3, res: n + 4, wis: n + 5 });
  Object.assign(s, {
    name: 'Elior', created: 1111, playtime: 222333, level: 700, xp: 12.5, statPoints: 7, skillPoints: 9, stats: { ...stats(31), vit: 131 }, skills: { w_edge: 3, g_balm: 1 },
    abilities: ['sword_word', 'trumpet', 'shield_faith', 'pillar_fire', 'chain_snare', 'mending_light', 'blink_strike', 'frost_ring'], equippedSkills: ['trumpet', null, 'sword_word'], ce: 13, rally: 77, balmMax: 5, balm: 1, silver: 987654,
    inventory: [piece('militia_sword', 'u_sword', { plus: 9, legend: 'pillar', taught: true, lootPower: 321 }), piece('covenant_signet', 'u_ring'), piece('watch_hood', 'u_uri'), piece('leather_wraps', 'u_barak'), piece('hunters_bow', 'u_bow'), piece('padded_tunic', 'u_spare', { rarity: 4 })],
    equipment: { weapon: 'u_sword', ring: 'u_ring' }, materials: { iron_scrap: 41, relic_dust: 42, covenant_fragment: 43, radiant_core: 44 },
    echoes: [{ uid: 'e_knight', species: 'knight', stage: 2, level: 44, xp: 5, hp: 900, bond: 3, absorptions: 6 }, { uid: 'e_lion', species: 'lion', stage: 1, level: 33, xp: 4, hp: 800, bond: 2, absorptions: 4 }], active: ['e_lion', 'e_knight'],
    storySlots: 3, formations: [{ name: 'Vanguard', uids: ['e_knight'] }], echoMode: 'defensive', summonPreset: 'squad', squadPick: ['e_knight'], echoImprints: { knight: 4 },
    room: 'village_square', spawn: 'left', altar: { room: 'gog_hub', spawn: 'altar' }, altarsLit: ['sanctuary', 'gog_hub'], visited: ['sanctuary', 'gog_hub', 'hid_names'], opened: ['cistern_chest', 'hid_names_cache'], defeated: ['idol', 'gog_prince'],
    quests: { m_expedition: { stage: 3, done: true } }, choices: { tobiah: 'stay' }, affinity: { mara: 3, azriel: 2, tobiah: 1 }, secrets: ['cistern_chest'],
    lore: ['eph612', 'deu3211', 'ezk382'], coached: { combo: 2, parry: 1, tirzah: 2, uri: 2, barak: 2, horde: 1, watch: 1, rx_wet: 2, mark_warded: 1, wings: 2 },
    codex: ['pillar', 'gideon', 'coals'], codexRank: { pillar: 3, coals: 2 }, honed: { edge: 4, ward: 7 }, mantle: 64, hearts: 23, sub: 'sling', bestiary: { husk: 412, knight: 31 },
    ng: 3, kills: 54321, deaths: 65, keyItems: ['relic_shard', 'eagle_wings', 'ram_horn', 'ledger', 'bearing_wings', 'psalter_1', 'psalter_3', 'keep_mould'], bestCombo: 188, equippedSuper: 'renewal',
    trialMilestones: [10, 20, 30, 40, 50], settlement: { seen: 4, told: true, quests: { rq_locket: { stage: 2, done: true } }, titles: ['Restorer'], gift: true }, locked: ['u_ring', 'u_sword'],
    store: { day: '2026-12-20', bought: ['curio_1'], capes: ['tyrian', 'dawn'], junk: 2, tomes: ['strength_3', 'wisdom_14'] }, pack: { balm_vial: 2, elixir_might: 3, tome_strength: 1 },
    weaponMastery: { blade: 1234, spear: 321, greatsword: 111 }, contracts: { vigil: 3, rift: 1, legion: 0 }, valor: { got: { defeat_idol: 5, defeat_north_king: 6, defeat_tyrus_prince: 7, flawless_idol: 8, ng_plus: 9, ...Object.fromEntries(['parry_25', 'fin_10', 'fin_50', 'combo_30', 'kills_1000', 'level_50', 'level_100', 'stage3', 'trial_10', 'trial_30', 'trial_50', 'contract_1'].map((t) => [t, 10])) }, n: { parry: 77, finisher: 66 }, lamps: { crypt: [3, 4], sanctuary: [5, 3] }, c1: -1, c9: 2, title: 'ng_plus', cape: 'tyrian' },
    daily: { reward: '2026-12-21', cleared: 17 }, elixir: { id: 'might', until: 222333 + 200 },
    archer: { level: 177, xp: 8, statPoints: 3, skillPoints: 4, stats: stats(21), skills: { t_heads: 1 }, equipment: { bow: 'u_bow' }, honed: { lamp: 2 } },
    // This build's own.
    supers: { elior: 'army', uri: 'chariot', barak: 'skybreaker' }, playableHero: 'elior', combatStyle: 'wraith', bestStyle: 6, archerSkills: ['rain', null, 'mark'], archerKnown: ['rain', 'mark'], quiver: ['standard', 'fire', 'holy'], arrowType: 'holy', partnerOut: true, replay: 5,
    uri: { level: 99, xp: 3, statPoints: 0, skillPoints: 0, stats: stats(5), skills: {}, equipment: {} },
    kits: { uri: { level: 144, xp: 2, statPoints: 5, skillPoints: 6, stats: stats(17), skills: { u_hide: 2 }, equipment: { helm: 'u_uri' }, honed: { edge: 1 } }, barak: { level: 133, xp: 1, statPoints: 1, skillPoints: 2, stats: stats(19), skills: { b_leap: 1 }, equipment: { gauntlets: 'u_barak' }, honed: { body: 3 } } },
    psalms: { owned: ['four_winds', 'swarm', 'balance', 'broken_idol', 'firmament', 'fetters'], worn: ['swarm'] },
    watch: { v: 1, stage: 73, best: 80, bestEver: 91, coins: 5e6, level: 61, xp: 4, up: {}, seals: 12, ascensions: 2, auto: true, last: 1, rate: 7, gauge: 20, paid: [1, 2, 3], skills: { strike: 3 }, loadout: ['strike'], shadows: { knight: { lv: 9 } }, team: ['knight'], essence: { knight: 5 }, tally: { stages: 900 } },
    shades: [{ room: 'crypt', x: 300, y: 300, silver: 1000 }, { room: 'market', x: 200, y: 200, silver: 234 }], restAt: { room: 'gog_hub', x: 100, y: 100 }, secretsFound: ['hid_names', 'hid_press'],
    horde: { best: 19, runs: 44, kills: 9000, bestKills: 2100, embers: 777, board: { might: 5, vigor: 3 }, muts: ['iron'], mode: 'night', nights: 2, sallies: 3, folk: 412, bestStreak: 96, events: { caravan: 4 }, lands: { ashen: 7, shinar: 3, valley: 3, hunt: 1, plague: 1, cinders: 1, graves: 1, mire: 1, pit: 1 }, dayRun: '2026-12-21', dayBest: { key: '2026-12-20', stage: 7, kills: 900 } },
    posts: { open: { wall: 1, board: 1, field: 1, proving: 1, wilds: 1, daily: 1, rush: 1, gauntlet: 1, extreme: 1 }, seen: { wall: 1, board: 1, field: 1, proving: 1, wilds: 1, daily: 1, rush: 1, gauntlet: 1, extreme: 1 }, told: { field: 1 }, shown: { wall: 30 } },
    fire: { on: ['tough'], seals: { 1: 5, 9: 3 } }, wild: { learned: ['psalm:refiner', 'gift:rock'], vial: 1, strand: 2, reroll: 1, heat: 4, run: null },
    day: { ...now, streak: 26, bestStreak: 31, spare: 12, owed: ['ashen'], chron: { month: now.chron.month, marks: 37, step: 0 } },
  });
  // A run waits in the save, as the game keeps one.
  s.wild.run = { seed: 7, i: 2, manna: 9, strands: { zeal: 1, wisdom: 0, endurance: 0 }, psalms: [], gift: null, carried: ['psalm:swarm'], vials: 1, revived: false, took: [], redrawn: [], found: [0], drawn: [], heat: 0, daily: false, ranked: false, day: now.day, kills: 12, t0: 1, elapsed: 60, ret: { room: 'gog_hub', spawn: 'altar' }, boss: 'gog_prince', doors: [0, null, null] };
  const mine = {
    relic_taken: true, chamber_done: true, has_echo: true, plume: true, horn: true, phantom: true, mantle_known: true, mantle_used: true, mantle_ready_seen: true, trial_best: 57, boss_trial_best: 21, extreme_best: 8, trial_rounds: 640,
    first_sub: true, hint_move: true, bought_ember_brand: true, sundered_chains: true, chains_kindled: true, unshorn: true, shield_given: true, menu_moved: true, phaser_loadout_v1: true, cold_open: true, lessons_v1: true, wings_seen: true, wild_fork: true, seen_horde: true, seen_watch: true,
    boss_falls: 321, chain_hooks: 99, parries: 456, fire_clears: 14, day_boss_falls: 6, day_boss_medals: 2, day_boss_done: '2026-12-21', day_boss_medal: '2026-12-21', day_boss_run: '2026-12-21', day_horde_runs: 5, wild_runs: 33, wild_best: 13, wild_wins: 4, wild_rooms: 150, wild_day_run: '2026-12-21', wild_day_runs: 9, wild_day_best: 11,
  };
  const story = { ch1_done: true, ending_done: true, intro_done: true, ch9_rescued: true, ch14_gog_done: true, ch12_boundary_open: true, idol_defeated: true, crown_taken: true, tobiah_saved: true, met_mara: true, ledger_given: true, humble: 3, pride: 1, gate_open: true, marshal_raised: true, king_hatched: true, captives_freed: true, vessels_returned: true,
    hunt_fang_warden: true, tyre_fetters_a: true, 'broken:crypt': '3,4', wm_hid_names: true, crypt_bar: true, rest_t2: true, rest_npc_dov: true, army_out: true, uri_orc: true, defeated_idol: true, lg_spoils_idol: true, tz_spoils_idol: true, falls_idol: 3, heart_idol: 'yes', chest_a: true, altar_crypt: true, trial_from: 10, trial_mode: 'boss', trial_return: 'crypt|start', trial_contract: 'vigil', trial_daily: 'practice', echo_trial_species: 'knight' };
  s.flags = { ...mine, ...story, a_mark_nobody_named: 5 };
  // The day has been counting all along: nothing of it is due.
  const f = s.flags, base = { foes: s.kills - s.horde.kills, bosses: f.boss_falls, trialRounds: f.trial_rounds, dailyRuns: s.daily.cleared, hordeKills: s.horde.kills, hordeRuns: s.horde.runs, watchStages: 900, hooks: f.chain_hooks, parries: f.parries, dayBoss: f.day_boss_falls, refined: f.fire_clears, dayHorde: f.day_horde_runs, wildRooms: f.wild_rooms, wildDay: f.wild_day_runs, wildGates: f.wild_wins };
  s.day.base = { ...base }; s.day.weekBase = { ...base }; for (const c of [...s.day.calls, ...s.day.weekly]) delete c.paid;
  // The Watch's own day is drawn as the Day is settled: once now, so what play draws later is no difference.
  w.dayNews();
  // A field another edition wrote.
  s.fieldNobodyNamed = { kept: true };
  w.refreshStats();
  return { mine, story };
};
/** What a new journey begins with. */
const FRESH = { room: 'sanctuary', spawn: 'start', altar: { room: 'sanctuary', spawn: 'altar' }, altarsLit: ['sanctuary'], visited: [], opened: [], defeated: [], secrets: [], quests: {}, choices: {}, affinity: { mara: 0, azriel: 0, tobiah: 0 }, hp: 1e9 };

try {
  const page = await open('?debug&nostory&autostart&fresh');
  const { found, unknown } = marks(), names = [...found.keys()];
  const owners = await E(page, (names) => names.map((n) => window.__remnant.cycle.flagOwner(n)), names);
  const lost = names.filter((_n, i) => !owners[i]).map((n) => `${n} (${found.get(n)})`);
  assert.deepEqual(lost, [], 'every mark is ruled the player\'s or the cycle\'s (PLAYER_FLAGS or CYCLE_FLAGS in newGamePlus.ts)');
  assert.deepEqual(unknown, [], 'a mark written under a name worked out as the game runs is listed in WORKED_OUT with what it can be');
  assert.ok(names.length > 170 && ['ch5_hand', 'crypt_bar', 'day_boss_run', 'wild_wins', 'unshorn', 'hint_1', 'bought_1'].every((n) => names.includes(n)), `the reading of the source finds them (${names.length})`);
  console.log(`Marks: ${names.length} written or asked for in both source trees, ${owners.filter((o) => o === 'player').length} the player's and ${owners.filter((o) => o === 'cycle').length} the cycle's`);

  await until(page, () => window.__remnant.world.save.day, null, 60000);
  // ---- through the button in Settings, Save
  const { mine, story } = await E(page, fill);
  const OWN = await E(page, () => window.__remnant.cycle.OWNERS);
  await E(page, () => { window.watchNg = 4; });
  const before = await press(page);
  const after = JSON.parse(await E(page, () => window.firstNg));
  assert.deepEqual(Object.keys(OWN).filter((k) => before[k] === undefined), [], 'every field of the save was filled');
  // Those that have a rule of their own.
  const RULED = { ng: 4, balm: before.balmMax, updated: after.updated, silver: before.silver + 1234, keyItems: before.keyItems.filter((k) => k !== 'ledger'), settlement: { ...before.settlement, seen: -1, quests: {} }, wild: { ...before.wild, run: undefined }, flags: { ...mine, a_mark_nobody_named: 5 } };
  delete RULED.wild.run;
  const kept = [], reset = [];
  for (const [k, whose] of Object.entries(OWN)) {
    assert.deepEqual(after[k], k in RULED ? RULED[k] : whose === 'player' ? before[k] : FRESH[k], `${k} is the ${whose}'s`);
    (whose === 'player' ? kept : reset).push(k);
  }
  assert.deepEqual(after.fieldNobodyNamed, { kept: true }, 'a field no table knows is kept');
  assert.deepEqual(Object.keys(story).filter((f) => f in after.flags), [], 'none of the story\'s marks');
  console.log(`Settings, Save, Begin New Game+: ${kept.length} fields the player's, each as it was; ${reset.length} the cycle's, each as on the first morning (${reset.join(', ')})`);

  // ---- the Day asks for nothing the new cycle has locked: the day's boss and the Fire need a finished chapter
  const day = await E(page, () => {
    const { world: w, cycle } = window.__remnant, s = structuredClone(w.save), call = (tally, mode, text) => ({ id: 'x:' + tally, tally, goal: 1, text, mins: 10, mode });
    Object.assign(s.flags, { ending_done: true, relic_taken: true });
    s.day.calls = [call('dayBoss', 'dayboss', 'Fell the day\'s boss'), ...s.day.calls.filter((c) => c.tally !== 'dayBoss').slice(0, 4)];
    s.day.weekly = [...s.day.weekly.filter((c) => c.tally !== 'refined').slice(0, 2), call('refined', 'chapters', 'Finish a chapter')];
    const n = cycle.nextCycle(s), again = cycle.nextCycle(s).day, paid = structuredClone(s), done = structuredClone(s);
    paid.day.calls[0].paid = true; done.day.base.dayBoss = s.flags.day_boss_falls - 1;
    return { was: s.day, now: n.day, again, paid: cycle.nextCycle(paid).day.calls[0], done: cycle.nextCycle(done).day.calls[0] };
  });
  assert.ok(![...day.now.calls, ...day.now.weekly].some((c) => c.mode === 'dayboss' || c.mode === 'chapters'), `no call for a mode that is locked (${JSON.stringify(day.now.calls.map((c) => c.text))})`);
  assert.deepEqual([day.now.calls.length, new Set(day.now.calls.map((c) => c.tally)).size, day.now.weekly.length, new Set(day.now.weekly.map((c) => c.tally)).size], [day.was.calls.length, day.was.calls.length, 3, 3], 'another stands in its place, none twice');
  assert.deepEqual([day.now.calls.slice(1), day.now.weekly.slice(0, 2), day.now.base], [day.was.calls.slice(1), day.was.weekly.slice(0, 2), day.was.base], 'the others are as they were');
  assert.deepEqual(day.again, day.now, 'the same day gives the same calls');
  assert.deepEqual([day.paid.tally, day.paid.paid, day.done.tally], ['dayBoss', true, 'dayBoss'], 'an answered call stays, paid or about to be');
  console.log(`The Day: "${day.was.calls[0].text}" gives its place to "${day.now.calls[0].text}", and the week's Fire to "${day.now.weekly[2].text}"`);
  // Ilan's tomes are one a chapter for good: the closed line promises only a copy that will come.
  const tomes = await E(page, () => {
    const { world: w, gear } = window.__remnant, s = structuredClone(w.save); s.room = 'sanctuary'; for (let n = 1; n <= 14; n++) delete s.flags[`ch${n}_done`];
    return [[], [1], [1, 2, 3], Array.from({ length: 14 }, (_v, i) => i + 1)].map((had) => { s.store = { tomes: had.map((n) => 'insight_' + n) }; return gear.storeOffers(s).find((o) => o.key === 'tome_insight').closed ?? null; });
  });
  assert.deepEqual(tomes, [null, 'You have had this chapter\'s copy. Another turns up next chapter.', 'You have had this chapter\'s copy. Another turns up in a later chapter.', 'You have had this chapter\'s copy. Ilan has no more of them.'], 'a tome bought in an earlier cycle');

  // ---- in the world, and after a reload: the same, nothing doubled, nothing paid
  await begun(page, 4);
  /** What play itself moves on, second by second. */
  const LIVE = new Set(['updated', 'playtime', 'hp', 'ce', 'room', 'spawn', 'visited', 'hearts', 'rally', 'mantle']);
  const same = async (when) => {
    // Once the Day has been settled in play (World.dayNews, every three seconds of the game).
    await until(page, () => { const t = window.__remnant.world.dayT, was = window.dayWas ?? t; window.dayWas = t; return t < was; }, null, 60000);
    const now = JSON.parse(await E(page, () => JSON.stringify(window.__remnant.world.save)));
    for (const [k, whose] of Object.entries(OWN)) if (whose === 'player' && !LIVE.has(k)) assert.deepEqual(now[k], after[k], `${when}: ${k}`);
    assert.equal(new Set(now.inventory.map((i) => i.uid)).size, before.inventory.length, `${when}: each piece once`);
    assert.deepEqual([now.day.chron, now.silver], [before.day.chron, before.silver + 1234], `${when}: the Day pays nothing again`);
  };
  await same('in the new cycle');
  const start = await E(page, () => { const w = window.__remnant.world, p = w.player; return { hp: p.hp / p.maxHp, max: p.maxHp, d: w.d.maxHp, partner: !!w.partner.unit, echoes: w.classic.echoes.length, orc: p.flame.out, dov: window.__remnant.psalms.wears(w.save, 'swarm') }; });
  assert.ok(start.max > 9999, `a hero of level 700 has more health than a new journey's (${start.max})`);
  assert.deepEqual([start.hp, start.partner, start.echoes, start.orc, start.dov], [1, false, 0, false, true], `he begins whole and alone, his Psalms on him (${JSON.stringify(start)})`);
  // A hidden room found again pays its silver as any chest; the keepsake it kept is his already, and is not told as new.
  const mould = await E(page, () => { const w = window.__remnant.world, said = [], banner = w.banner; w.banner = (...a) => said.push(a.join(' · ')); w.secretOpened('hid_names_cache', w.player.x, w.player.feet); w.banner = banner; return { said, n: w.save.keyItems.filter((k) => k === 'keep_mould').length, found: w.save.secretsFound }; });
  assert.deepEqual(mould, { said: ['A HIDDEN ROOM · Hidden room 1 of 3 in this chapter. What it kept is yours already.'], n: 1, found: ['hid_names'] }, 'a keepsake is kept once');
  await E(page, () => window.__remnant.world.persist());
  await page.goto(base + '?debug&nostory&autostart'); await world(page);
  await same('after a reload');
  // The next cycle keeps them as well.
  await E(page, () => { const s = window.__remnant.world.save; s.flags.ch1_done = true; window.watchNg = 5; });
  await press(page);
  const fifth = JSON.parse(await E(page, () => window.firstNg));
  for (const k of ['kits', 'archer', 'psalms', 'watch', 'horde', 'fire', 'bestiary', 'locked', 'store', 'pack', 'silver', 'inventory']) assert.deepEqual(fifth[k], after[k], `a cycle later: ${k}`);
  await page.context().close();
  console.log('In the new cycle, after a reload and one cycle later: the same, each piece once, nothing paid a second time');

  // ---------------------------------------------------------------- 3: each hero, from the altar, with the story on
  for (const hero of ['elior', 'tirzah', 'uri', 'barak']) {
    const p = await open('?debug&coach&autostart&fixedstep', { ...before, wild: { ...before.wild, run: undefined }, playableHero: hero, replay: undefined, partnerOut: false, flags: { ...mine, ch1_done: true, ending_done: true, intro_done: true, hall_arrived: true, expedition: true, uri_orc: hero === 'uri' } });
    await E(p, () => window.__remnant.warp('village_square', 'left'));
    await until(p, () => { const w = window.__remnant.world; return w.room.id === 'village_square' && !w.transitioning && !window.__remnant.G.inCutscene; }, null, 60000);
    void E(p, () => { void window.__remnant.G.ui.openAltar('sanctuary'); });
    await p.waitForSelector('[data-k=altar_ngp]');
    // A scripted press within 150 ms of a card's opening is dropped, as a pad's would be (ui/dom.ts ghostClick).
    await p.waitForTimeout(500);
    const asked = await E(p, () => { const b = document.querySelector('[data-k=altar_ngp]'); b.click(); const t = b.textContent, ng = window.__remnant.world.save.ng; b.click(); return [t, ng]; });
    assert.deepEqual(asked, ['Press again: begin', 3], `${hero}: the first press asks, the second begins`);
    await until(p, () => { const w = window.__remnant.world; return w.save.ng === 4 && w.room.id === 'sanctuary' && !w.transitioning; }, null, 60000);
    // The opening talk, read to its end; what else came up on the way is written down.
    await E(p, () => {
      const seen = (window.seen = new Set()), w = window.__remnant.world; window.husks = 0;
      window.reader = setInterval(() => {
        for (const c of document.querySelectorAll('.coach')) seen.add(c.dataset.k);
        for (const b of document.querySelectorAll('.banner')) seen.add(b.textContent.slice(0, 40));
        window.husks = Math.max(window.husks, w.foes().filter((f) => f.alive).length);
        const box = document.querySelector('.dialogue'); if (!box) return;
        const pick = box.querySelectorAll('.choices button'); if (pick.length) { pick[0].click(); return; }
        for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'Enter', bubbles: true }));
      }, 60);
    });
    await until(p, () => window.__remnant.world.save.flags.intro_done && !window.__remnant.G.inCutscene && !document.querySelector('.dialogue'), null, 120000);
    const at = await E(p, () => { const w = window.__remnant.world, a = w.player; return { hero: a.hero, quest: w.save.quests.m_expedition?.stage, husks: window.husks, hp: a.hp / a.maxHp, seen: [...window.seen], coached: w.save.coached[a.hero] ?? 0 }; });
    assert.ok(at.hero === hero && at.quest === 0 && at.husks === 0 && at.hp === 1, `${hero}: the talk is had by him, with no first fight (${JSON.stringify(at)})`);
    assert.ok(!at.seen.some((k) => /coach_(tirzah|uri|barak|combo|wings)|gift|CHAINS|UNSHORN/i.test(k)), `${hero}: no lesson and no gift comes twice (${at.seen})`);
    // He fights and walks: a foe before him falls to his Strike, and the hall's door lets him out.
    await E(p, () => { clearInterval(window.reader); const w = window.__remnant.world, f = (window.foe = w.classic.spawnEnemy('husk', w.player.x + 40 * w.player.face, w.player.feet)); f.hp = f.maxHp = 1; });
    await until(p, () => { const c = window.__remnant.world.controls; window.n = (window.n ?? 0) + 1; c.setTouch('attack', window.n % 8 < 3); return window.foe.dying || window.foe.remove; }, null, 60000);
    const x0 = await E(p, () => { const w = window.__remnant.world; w.controls.setTouch('attack', false); w.controls.setTouchAxis(1, 0); return w.player.x; });
    await until(p, (x) => Math.abs(window.__remnant.world.player.x - x) > 60, x0, 60000);
    await p.context().close();
    console.log(`${hero}: from the altar into the new cycle, the opening to its end, a foe felled and away`);
  }

  // ---------------------------------------------------------------- 4: from the middle of a run, and of the Trial
  const mid = await open('?debug&nostory&autostart', { ...before, wild: { ...before.wild, run: undefined }, replay: undefined });
  await E(mid, () => window.__remnant.wilds.start(11));
  await until(mid, () => { const w = window.__remnant.world; return w.room.id.startsWith('wild_') && !w.transitioning; }, null, 60000);
  const run = await E(mid, () => { const w = window.__remnant.world; w.persist(); return !!w.save.wild.run; });
  await press(mid);
  await begun(mid, 4);
  const past = await E(mid, () => { const w = window.__remnant.world; w.persist(); return { state: window.__remnant.wilds.state()?.over ?? null, run: w.save.wild.run ?? null, saved: JSON.parse(localStorage.getItem('remnant-phaser.save.v2')).wild, rooms: Object.keys(window.__remnant.rooms).filter((r) => r.startsWith('wild_')).length }; });
  assert.ok(run && past.run === null && !past.saved.run && past.rooms === 0 && past.saved.heat === 4 && past.saved.learned.length === 2, `the run is over, its Patterns stay (${JSON.stringify(past)})`);
  await E(mid, () => { window.__remnant.world.save.flags.ch1_done = true; window.__remnant.warp('trial_arena', 'start'); });
  await until(mid, () => { const w = window.__remnant.world; return w.room.id === 'trial_arena' && !w.transitioning; }, null, 60000);
  await press(mid);
  await begun(mid, 5);
  assert.deepEqual(await E(mid, () => { const s = window.__remnant.world.save; return [s.flags.trial_mode ?? null, s.flags.trial_return ?? null, s.flags.trial_best]; }), [null, null, 57], 'nor does the Trial follow him');
  await mid.context().close();
  console.log('Begun in the middle of a Wilderness run and from the Trial: both are over, their records kept');

  // ---------------------------------------------------------------- 5: a journey the old function stripped
  const bare = JSON.parse(JSON.stringify(before));
  for (const k of ['psalms', 'kits', 'archer', 'wild', 'horde', 'watch', 'day', 'fire', 'replay', 'shades', 'secretsFound', 'uri']) delete bare[k];
  Object.assign(bare, { ng: 3, room: 'village_square', spawn: 'left', defeated: [], keyItems: ['eagle_wings', 'ram_horn'], playableHero: undefined, flags: { relic_taken: true, chamber_done: true, has_echo: true, trial_best: 57 } });
  const old = await open('?debug&nostory&autostart', bare);
  await until(old, () => window.__remnant.world.save.flags.unshorn, null, 30000);
  await E(old, () => window.__remnant.warp('ashen_road', 'left')); await old.waitForFunction(() => window.__remnant.world.room.id === 'ashen_road' && !window.__remnant.world.transitioning);
  const back = await E(old, () => { const s = window.__remnant.world.save; return { flags: [s.flags.sundered_chains, s.flags.chains_kindled, s.flags.unshorn], psalms: s.psalms.owned.length }; });
  assert.deepEqual([back.flags, back.psalms], [[true, true, true], 3], `the chains, their fire, the Unshorn and the Psalms of the bosses in his trophies are his again (${JSON.stringify(back)})`);
  await old.context().close();
  console.log('A journey the old New Game+ stripped: the chains, the Unshorn and three Psalms return by its trophies');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('New Game+: all checks passed');
} finally {
  await browser.close();
  close();
}
