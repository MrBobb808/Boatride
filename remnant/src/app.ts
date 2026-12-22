// Application lifecycle: title → intro → game, loading saves, New Game+.

import { G } from './game/ctx';
import { newGame, derive, migrateSave, type SaveData } from './game/state';
import { saveSlot, loadSlot, requestPersistence } from './game/save';
import { music } from './audio/music';
import { input } from './core/input';
import { muffleWater } from './game/swim';
import { maybeRecap } from './game/recap';

export type Mode = 'boot' | 'title' | 'intro' | 'game';

type Hooks = { showTitle: () => void; hideTitle: () => void; startIntro: (done: () => void) => void };
let hooks: Hooks;

export const app = {
  mode: 'boot' as Mode,
};

export function setAppHooks(h: Hooks) {
  hooks = h;
}

function enterGame(s: SaveData, slot: number, room: string, spawn: string) {
  migrateSave(s);
  G.save = s;
  G.slot = slot;
  G.d = derive(s);
  G.inCutscene = false;
  G.paused = false;
  s.hp = s.hp > 0 ? Math.min(s.hp, G.d.maxHp) : G.d.maxHp;
  G.world.player.revive();
  G.world.player.styleKey = '';
  G.world.load(room, spawn);
  app.mode = 'game';
  hooks.hideTitle();
  input.flush();
  const merged = Number(s.flags.echo_merge_notice ?? 0);
  if (merged > 0) {
    delete s.flags.echo_merge_notice;
    G.ui.toast(`${merged} duplicate Echo${merged === 1 ? '' : 'es'} merged. Their evolution and combat experience strengthen your remaining Echoes.`, 'good');
  }
  saveSlot(slot, s);
  requestPersistence();
}

export function startNewGame(slot: number, skipIntro = false) {
  const s = newGame();
  saveSlot(slot, s);
  const go = () => {
    enterGame(s, slot, 'sanctuary', 'start');
  };
  if (skipIntro) go();
  else {
    hooks.hideTitle();
    app.mode = 'intro';
    hooks.startIntro(go);
  }
}

export function loadGameSlot(slot: number) {
  const s = loadSlot(slot);
  if (!s) return false;
  // Measured before entering, which saves (and so stamps the slot as fresh).
  const away = Date.now() - (s.updated ?? NaN);
  // Resume where the player last stood; fall back to the last altar.
  enterGame(s, slot, s.room || s.altar.room, s.spawn || s.altar.spawn);
  maybeRecap(away);
  return true;
}

export function returnToTitle() {
  app.mode = 'title';
  G.inCutscene = false;
  G.paused = false;
  G.ui.bossBar(null);
  G.ui.prompt(null);
  G.ui.hint(null);
  G.ui.caption(null);
  G.ui.cinematicBars(false);
  muffleWater(false);
  music.play('title');
  hooks.showTitle();
}

export function startNewGamePlus() {
  const old = G.save;
  const s = newGame(old.name);
  // carry power forward
  s.level = old.level;
  s.xp = old.xp;
  s.statPoints = old.statPoints;
  s.skillPoints = old.skillPoints;
  s.stats = { ...old.stats };
  s.skills = { ...old.skills };
  s.honed = { ...old.honed };
  // The Codex is learned for good.
  if (old.codex) s.codex = [...old.codex];
  if (old.codexRank) s.codexRank = { ...old.codexRank };
  s.abilities = [...old.abilities];
  s.equippedSkills = [...old.equippedSkills];
  s.equippedSuper = old.equippedSuper;
  s.echoImprints = { ...old.echoImprints };
  s.trialMilestones = [...(old.trialMilestones ?? [])];
  s.weaponMastery = { ...old.weaponMastery };
  s.contracts = { ...old.contracts };
  s.inventory = old.inventory;
  s.equipment = { ...old.equipment };
  s.materials = { ...old.materials };
  s.echoes = old.echoes;
  s.active = [...old.active];
  s.storySlots = old.storySlots;
  s.formations = old.formations;
  s.silver = old.silver;
  s.balmMax = old.balmMax;
  s.balm = old.balmMax;
  s.lore = [...old.lore];
  s.secrets = [];
  s.ng = old.ng + 1;
  s.playtime = old.playtime;
  s.kills = old.kills;
  s.deaths = old.deaths;
  // The covenant, the relics and the army stay awakened.
  s.keyItems = old.keyItems.filter((k) => k !== 'ledger');
  s.flags.relic_taken = true;
  s.flags.chamber_done = true;
  s.flags.has_echo = s.echoes.length > 0;
  if (s.keyItems.includes('eagle_wings')) s.flags.plume = true;
  if (s.keyItems.includes('ram_horn')) s.flags.horn = true;
  // The Shadow Mantle and your Trial record stay learned.
  for (const f of ['mantle_known', 'mantle_used', 'mantle_ready_seen', 'trial_best']) if (old.flags[f] !== undefined) s.flags[f] = old.flags[f];
  s.mantle = old.mantle;
  s.echoMode = old.echoMode;
  // Trophies, the daily record and lessons learned belong to the player, not the cycle;
  // the Rest is rebuilt, but titles and Ezra's one-time gift stay given.
  if (old.valor) s.valor = structuredClone(old.valor);
  if (old.daily) s.daily = { ...old.daily };
  if (old.coached) s.coached = { ...old.coached };
  if (old.settlement) s.settlement = { seen: -1, quests: {}, titles: [...old.settlement.titles], gift: old.settlement.gift };
  saveSlot(G.slot, s);
  G.ui.fade(1, 0.6).then(() => {
    enterGame(s, G.slot, 'sanctuary', 'start');
    G.ui.fade(0, 0.8);
    G.ui.banner(`NEW GAME+${s.ng > 1 ? ' ' + s.ng : ''}`, 'The Veil grows stronger. So do you.', 'chapter');
  });
}
