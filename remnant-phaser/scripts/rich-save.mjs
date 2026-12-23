// A late journey for the menu checks: level 700 in New Game+ 3, all four heroes levelled with points to spend, every
// kind of gear in the pack with Power, pluses, Legendary Powers and long names, Echoes, every chapter done, and the quests,
// inscriptions, foes, materials and lamps of a whole journey. Built on the save in play.
export const enrich = (page) => page.evaluate(() => {
  const R = window.__remnant, w = R.world, s = w.save, ITEMS = R.gear.ITEMS;
  Object.assign(s, { level: 700, ng: 3, xp: 812345, statPoints: 23, skillPoints: 214, silver: 998120, playtime: 26112, bestCombo: 412, balmMax: 7, balm: 6 });
  s.stats = { vit: 512, str: 589, agi: 344, end: 300, res: 180, wis: 190 };
  Object.assign(s.flags, { relic_taken: true, sundered_chains: true, menu_moved: true });
  const legends = { weapon: 'brimstone', helm: 'jericho', bow: 'falling_star' };
  let n = 0;
  const bases = Object.values(ITEMS).filter((i) => !['material', 'key', 'consumable'].includes(i.slot));
  for (const b of bases) s.inventory.push({ uid: 'r_' + b.id, id: b.id, rarity: Math.max(b.rarity, n % 6), plus: n % 11, affixes: [{ key: 'str', v: 15.2121970778013 }], lootPower: 2000 + ((n * 977) % 4600), isNew: n % 9 === 0, legend: n % 3 === 0 ? legends[b.slot] : undefined, trialTier: n++ % 5 === 0 ? 7 : undefined });
  const wear = (eq, skip) => { for (const b of bases) if (b.slot in eq || eq === s.equipment || skip) if (!Object.values(eq).includes('r_' + b.id) && (eq !== s.archer?.equipment || ['bow', 'quiver', 'dagger', 'hood', 'garb', 'amulet', 'charm'].includes(b.slot))) eq[b.slot] ??= 'r_' + b.id; };
  wear(s.equipment);
  for (const slot of ['bow', 'quiver', 'dagger', 'hood', 'garb', 'amulet', 'charm']) { delete s.equipment[slot]; const b = bases.find((x) => x.slot === slot); if (b) s.archer.equipment[slot] = 'r_' + b.id; }
  Object.assign(s.archer, { level: 641, xp: 51234, statPoints: 7, skillPoints: 90 });
  w.player.switchCd = 0;
  for (const [hero, level] of [['uri', 580], ['barak', 533]]) { const k = R.kitOf(s, hero); Object.assign(k, { level, xp: 45123.75, statPoints: 31, skillPoints: 49 }); k.stats = { ...s.stats }; }
  for (const sp of ['sentinel', 'archer', 'knight']) { const i = { uid: 'e_' + sp, species: sp, level: 60, xp: 0, stage: 1, hp: 999, absorptions: 2 }; s.echoes.push(i); if (s.active.length < 3) s.active.push(i.uid); }
  for (let c = 1; c <= 14; c++) s.flags[`ch${c}_intro`] = s.flags[`ch${c}_done`] = true;
  Object.assign(s.flags, { ending_done: true, trial_best: 63, boss_trial_best: 21, extreme_best: 14 });
  s.quests = Object.fromEntries('m_gog s_dov s_valley_words s_den s_persia_words s_villagers m_expedition m_dark m_return s_mara s_ledger s_tobiah s_secrets m_tower m_valley m_dura m_feast m_persia'.split(' ').map((q, i) => [q, { stage: 1, done: i > 5 }]));
  s.lore = ['jer295', 'eph610', 'gods_testament', 'tyre_testament', 'grecia_testament', 'north_testament', 'cinder_testament', 'eph612'];
  s.bestiary = Object.fromEntries('husk hound archer sentinel wisp brute bulwark knight drone soldier lion vessel scribe undying gale priest stalker carrier golem rider standard sapper eel'.split(' ').map((k, i) => [k, 14000 - i * 577]));
  s.defeated = 'idol gatekeeper marshal locust_king golden_image weigher storm_prince persia_prince grecia_prince nation_gods north_king tyrus_prince meshech_tubal gog_prince'.split(' ');
  s.materials = { iron_scrap: 12840, veil_shard: 963, covenant_fragment: 412, radiant_core: 37, sentinel_steel: 588, relic_dust: 241 };
  s.pack = { elixir_might: 3, elixir_warding: 2, balm_vial: 1, tome_insight: 2, satchel: 4 };
  s.codex = ['chariot', 'thunder', 'jericho', 'gideon', 'samson', 'pillar', 'whirlwind', 'brimstone', 'falling_star', 'coals', 'kindled']; s.codexRank = { chariot: 3, thunder: 2 };
  s.echoImprints = { knight: 2 };
  const rooms = Object.values(R.rooms).filter((r) => r.id !== 'trial_arena' && !r.secret);
  s.visited = rooms.map((r) => r.id); s.altarsLit = rooms.flatMap((r) => r.ents.filter((e) => e.t === 'altar').map((e) => e.id));
  w.refreshStats(); w.persist();
});
