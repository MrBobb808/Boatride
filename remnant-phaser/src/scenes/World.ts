// The world: builds a room from the shared room data (tiles, spawns, exits,
// entities), runs Elior and the foes, and moves between rooms through their
// doorways. The camera shows 300 world pixels of height, as the original does.

import '../../../remnant/src/ui/styles.css';
import '../../../remnant/src/ui/kit.css';
import '../game/roomPatches'; // first: it changes the shared rooms before anything here reads them
import { phys } from '../game/phys';
import { AutoPilot } from '../game/autoBattle';
import Phaser from 'phaser';
import { CHAPTERS } from '../../../remnant/src/game/chapters';
import { ROOMS, CHAR_TILE, T, TILE, isSolid, FALLEN_CHAPTERS, fallenObjective, chapterCurve, type RoomDef, type EntDef } from '../shared';
import { Controls } from '../game/controls';
import { Player } from '../game/player';
import { makeBoss, bossPorted, BOSS_CHAPTER, type Boss } from '../game/bosses';
import { biomeTileset, tileIndex, backdropTextures, TI } from '../game/tileset';
import { newSave, loadSave, writeSave, gainXp, stats, type PhaserSave } from '../game/save';
import { addCallsFor, settleDay, dayCount, dayBoss, dayBossFell } from '../game/day';
import { dayKey } from '../game/watch/daily';
import { absorbEcho, makeItem, itemMods, addMaterial, echoMaxHp, type Derived } from '../../../remnant/src/game/state';
import { ITEMS, ARCHER_SLOTS } from '../../../remnant/src/game/data';
import type { Rarity } from '../../../remnant/src/game/data';
import type { WorldApi, FoeLike, BossView } from '../game/types';
import { chapterOf } from '../../../remnant/src/game/rooms';
import { Shade } from '../game/shade';
import { barTiles, barProps } from '../game/pilot';
import { SECRETS, KEEPSAKES, secretByChest, findSecret, secretCount, secretsOf } from '../game/secrets';
import { keepsakeProps } from '../game/keepsakes';
import { Waymarks } from '../game/waymarks';
import { addWaymarks, WAYMARKS } from '../game/waymarkData';
import { fellBefore, grantForBoss, syncPsalms, wears, wear, takeOff, slots, used, psalmStats, psalmIdle, MAX_SLOTS } from '../game/psalms';
import { psalmTally } from '../game/psalmBlows';
const psalmApi = { wear, takeOff, slots, used, tally: psalmTally, idle: psalmIdle };
import { addPsalmsMenu } from '../game/psalmsMenu';
import { addHordeMode } from '../game/horde/entry';
import { addWatchMode, notNow } from '../game/watch/entry';
import { addMode, showMode } from '../../../remnant/src/ui/modes';
import { waveLootPower } from '../../../remnant/src/game/balance';
import { rollGear, reachedChapter, trialChapter, gearPower, gearRarityCap, type GearDepth } from '../../../remnant/src/game/loot';
import { PERKS } from '../../../remnant/src/game/perks';
import { rollPerk, perkCount, recountPerks } from '../game/gearPerks';
import { barakStrike } from '../game/barak';
import type { Loot, EnemyKind } from '../../../remnant/src/game/tiles';
import { haptic } from '../../../remnant/src/core/haptics';
import { LEGENDS, LEGEND_CHANCE, legendary, setLegendWearer } from '../../../remnant/src/game/legendary';
import { rankedName, teachLine } from '../../../remnant/src/game/legendRanks';
import { catchUpXp } from '../../../remnant/src/game/curve';
import { tickElixir, keepReason, storeChapter, priceScale, storeOffers } from '../../../remnant/src/game/economy';
import { FINISHERS } from '../../../remnant/src/game/finishers';
import { powerTier, SOVEREIGN_LV } from '../../../remnant/src/game/power';
import { FORM_LIGHT } from '../game/forms';
import { MANTLE_LV, announceMantle, mantleTier, mantlePerks } from '../../../remnant/src/game/mantle';
import { islandNotify, islandRipple } from '../../../remnant/src/ui/island';
import { RoomArt } from '../classic/art';
import { ClassicLayer } from '../classic/layer';
import { makeEnemy } from '../../../remnant/src/game/foes';
import { Enemy } from '../../../remnant/src/game/enemies';
import { fx, PK } from '../../../remnant/src/render/fx';
import { CLASSIC_BOSSES, isClassicBoss, type ClassicBoss, type ClassicBossKey } from '../classic/bosses';
import { G } from '../classic/shim/ctx';
import { xpToNext, ECHO_SPECIES } from '../shared';
import { hudBoxes, type Hud } from './Hud';
import { still } from '../game/still';
import { sheet, ask, tickRow } from '../../../remnant/src/ui/runPage';
import { button, primary } from '../../../remnant/src/ui/kit';
import { h } from '../../../remnant/src/ui/dom';
import { dec, int, num, pct } from '../../../remnant/src/core/fmt';
import { TITLE } from '../game/hud/kit';
import { deathNote } from '../../../remnant/src/ui/ui';
import { hooks, blockingUI } from '../../../remnant/src/ui/ui';
import { topLayer } from '../../../remnant/src/ui/dom';
import { maybeRecap } from '../../../remnant/src/game/recap';
import { tickCoach, LESSONS } from '../../../remnant/src/ui/coach';
import { lendWings } from '../game/wings';
import { OWNERS, flagOwner, nextCycle } from '../game/newGamePlus';
import { teachWings, tickWingsCard, wingsCardUp } from '../game/wingsFx';
import { valorTick, valorTrack } from '../../../remnant/src/game/valor';
import { runBlessings } from '../../../remnant/src/game/blessings';
import { Grid } from '../../../remnant/src/game/tiles';
import { trialArena, trialSector } from '../../../remnant/src/game/trialArena';
import { castAbility } from '../../../remnant/src/game/abilities';
import { Proj } from '../../../remnant/src/game/projectiles';
const SHOOTABLE = new Set(['arrow', 'orb', 'drop', 'flame', 'arcbolt', 'star', 'debris']);
import type { Player as OriginalPlayer } from '../../../remnant/src/game/player';
import { syncArcher, ARCHER, ARCHER_IDS, type SkillId } from '../game/abilities';
import { archerStats, archerLevel, heroLevel, heroLevelOf, archerGainXp, archerDrop, learnArcher, allocateArcher, trank, newArcher, ARCHER_KEEPSAKES } from '../game/archer';
import { kitOf, kitStats, kitGainXp, KIT_NAME, KIT_COLOR } from '../game/heroKit';
import { addHeroMenus } from '../game/heroMenus';
import { addCodexMenu } from '../game/codexMenu';
import { addRespec } from '../game/respecMenu';
import { Partner } from '../game/partner';
import { lighting } from '../classic/shim/lighting';
import { normalsFrom } from '../game/normalMaps';
import { audio, sfx } from '../classic/shim/audio';
import { music } from '../classic/shim/music';
import { songs } from '../../../remnant/src/audio/songs';
import { settings, shakeScale } from '../classic/shim/settings';
import { smoothShake, frameFreeFollow } from '../game/feel';
import { GAME_PACE } from '../game/pace';
import { GuideTrail } from '../game/guideTrail';
import { Legends } from '../game/legends';
import { Reactions, REACTIONS, type BlowNote } from '../game/reactions';
import { Counsel } from '../game/counsel';
import { weaponElement } from '../../../remnant/src/game/power';
import { Awakening } from '../game/awakening';
import { setMightLevel, setFire } from '../../../remnant/src/game/might';
import { MARKS, marksFor, rollMark, markFoe, markElite, markRoom, marksHost, fireLines, STONE, WARD_GAP, LINE, type MarkId } from '../../../remnant/src/game/affixes';
import { foeTokens, clearTokens } from '../../../remnant/src/game/foeTokens';
import { FIRES, FINAL_BOSS, TIER_NAME, firesOn, setFires, heatOf, fireMult, tierOf, sealOf, refine, type FireId } from '../game/fire';
import { pushLayer, popLayer } from '../../../remnant/src/ui/dom';
import { planRun } from '../game/wilderness/gen';
import * as wildPatterns from '../game/wilderness/patterns';
import { isWild, startWilds, leftWilds, enteredWild, wildFoeDied, wildSpoils, collectWild, wildDeath, wildBossDown, withStrands, wildState, wildRevive, wildsCard, stashWild, forgetWild, resumeWilds, abandonWilds, wildTick, wildGuide, wildBlow, wildStrike, wildWallFell } from '../game/wilderness/run';
import { runPage } from '../game/wilderness/card';
import { setHostMap } from '../../../remnant/src/ui/menus';
import { chapterReplay } from '../../../remnant/src/ui/chapters';
import { travelToChapter, modeHost, startTraining, startExtreme, startBossRush, rushCount, RUSH_MIN } from '../../../remnant/src/game/chapters';
import type { HomeMode } from '../game/home';
import * as posts from '../game/posts';
import { restSigns } from '../game/restPosts';
import { restTier, restStock, restNext } from '../../../remnant/src/game/settlement';
import { openBoard } from '../../../remnant/src/ui/settlement';
import { askAt, installPosts, postsEntered, restGuide, sceneNow, tickMessenger } from '../game/postScenes';
import { POST_OF, dayTold, hint, latchPosts, postOpen, postState, type PostId } from '../game/posts';
import { guidePoint, setHostGuide } from '../../../remnant/src/game/guide';
import { showHint } from '../game/guideHint';
import { offlineReady, updatePending, checkForUpdates } from '../game/update';
import { placeLamps, strikeLamps } from '../../../remnant/src/game/lamps';
import { blowTint } from '../game/inkBlows';
import { Visuals } from '../game/visuals';
import { StandOut, setStand } from '../game/standOut';
import { installRecorded, Soundscape } from '../game/recorded';
import { Feedback } from '../game/feedback';
import { ensureScene, startScene } from '../game/scenes';
import { lateArt, finishLateArt } from '../game/lateArt';
import { SkipScene } from '../game/skipScene';
import { installColdOpen, tickColdOpen, coldOpenOn } from '../game/coldOpen';
import { heroLessons } from '../game/lessons';
import { addEliorMoves } from '../game/movesMenu';

const VIEW_H = 300;

interface Interactable { x: number; y: number; label: string; use: () => void }

const FIXED_STEP = new URLSearchParams(location.search).has('fixedstep');
/** Arcade's steps a second of game time: at the game's pace (pace.ts, 0.8) that is 120 real steps, one a frame at 120 Hz and two at 60. */
const PHYS_FPS = 120 / GAME_PACE;

/** What taking heart changes (NEXT_PLAN E2). */
const HEART = { hp: 0.9, dmg: 0.85 };

/** Where he stood when he left for the Watch or the Horde from the menu: this visit only, never saved. */
let stood: { room: string; x: number; feet: number; face: number; clock: number } | null = null;

export class World extends Phaser.Scene implements WorldApi {
  controls!: Controls;
  save!: PhaserSave;
  /** Elior's stats as the original derives them (refreshed on load, level-up and gear change). The original's
   * modules read and replace them as G.d. */
  eliorD!: Derived;
  /** The fighting hero's stats: Elior's, or Tirzah's from her own level, gear and tree, worked out again whenever
   * his are replaced. */
  get d(): Derived { return withStrands(this.heroD()); }
  private heroD(): Derived {
    const base = this.eliorD;
    // Uri and Barak from their own kits: level, stats, gear and tree (game/heroKit.ts).
    const h = this.save?.playableHero;
    // Every hero wears the same Psalms: their stat Psalms go onto each hero's own numbers.
    if (h === 'uri' || h === 'barak') { if (this.uriFor !== base || this.kitHero !== h) { this.uriD = psalmStats(this.save, kitStats(this.save, h, base), false); this.uriFor = base; this.kitHero = h; } return this.uriD!; }
    if (this.save?.playableHero !== 'tirzah' || !this.save.archer) return base;
    if (this.herFor !== base) { this.herD = psalmStats(this.save, archerStats(this.save, base), false); this.herFor = base; }
    return this.herD!;
  }
  private uriD?: Derived;
  private uriFor?: Derived;
  private kitHero = '';
  /** The other hero fighting beside you, when called (game/partner.ts). */
  partner!: Partner;
  private herD: Derived | null = null;
  private herFor: Derived | null = null;
  room!: RoomDef;
  player!: Player;
  private grid = new Uint8Array(0);
  private gw = 0;
  private gh = 0;
  private foeList: FoeLike[] = [];
  /** The room's boss, while it stands. */
  boss: Boss | null = null;
  private triggers: { id: string; r: Phaser.Geom.Rectangle }[] = [];
  /** Arena gate cells (grid indices): open until a fight closes them. */
  private gates: number[] = [];
  gateClosed = false;
  /** The original game's bosses and foes, run on Phaser (src/classic). */
  classic!: ClassicLayer;
  art!: RoomArt;
  visuals!: Visuals;
  private standOut!: StandOut;
  /** The air of the room: its recorded bed and the far calls over it (game/recorded.ts). */
  readonly soundscape = new Soundscape();
  /** Hook-rings, warm vents and cracked walls (game/waymarks.ts). */
  waymarks!: Waymarks;
  /** The guide's trail of light toward the objective. */
  guideTrail!: GuideTrail;
  /** The Legendary Powers on the fighting hero's gear (game/legends.ts). */
  legends!: Legends;
  /** What a wet or chilled foe does under the next blow (game/reactions.ts). */
  reactions!: Reactions;
  /** What the hero in play keeps doing, for the bosses that read a habit (game/counsel.ts). */
  counsel!: Counsel;
  /** The Unshorn's awakening in the King of the North's fight (game/awakening.ts). */
  awakening!: Awakening;
  feedback!: Feedback;
  /** Hold to skip a scene (game/skipScene.ts). */
  skip!: SkipScene;
  /** The room's classic boss, while it stands. */
  cboss: ClassicBoss | null = null;
  private cbossKey: ClassicBossKey | null = null;
  /** The brood's waves before the Locust King hatches: which wave, and its foes. */
  private brood: { i: number; foes: { remove: boolean; dying: boolean }[] } | null = null;
  private allFoes: FoeLike[] = [];
  private shotList: Proj[] = [];
  /** Seconds the interact button has been held beside a kneeling elite. */
  private purifyHold = 0;
  private layer!: Phaser.Tilemaps.TilemapLayer;
  private map?: Phaser.Tilemaps.Tilemap;
  private roomObjs: Phaser.GameObjects.GameObject[] = [];
  private bg: { far?: Phaser.GameObjects.TileSprite; near?: Phaser.GameObjects.TileSprite; sky?: Phaser.GameObjects.Image } = {};
  private colliders: Phaser.Physics.Arcade.Collider[] = [];
  private interactables: Interactable[] = [];
  private hints: { x0: number; x1: number; text: string; id: string }[] = [];
  private entrySpawn = 'start';
  transitioning = false;
  private hitstopT = 0;
  private saveT = 0;
  private deadT = 0;
  private deathCounted = false;
  private fresh = false;
  private ready = false;
  /** A game mode picked on the home screen, started once the journey has loaded. */
  mode: HomeMode | null = null;

  constructor() { super('world'); }

  get sc(): Phaser.Scene { return this; }

  init(data: { fresh?: boolean; mode?: HomeMode }) {
    this.fresh = !!data?.fresh;
    this.mode = data?.mode ?? null;
    // The scene is one object, used again: what the last journey was on its way to, or had still to tell, went with it.
    this.homeward = 0; this.newsDue = false;
  }

  get hud() { return this.scene.get('hud') as Hud; }
  get canUseKit() { return this.ready && !this.transitioning && !this.hud.paused && !this.hud.wheelOpen && !G.paused && !G.inCutscene && !blockingUI() && !topLayer(); }

  /** The sheets the home screen did not wait for, when this scene comes before they are in (NEXT_PLAN A3). */
  preload() { lateArt(this); }

  create() {
    // The physics core (WebAssembly): the classic world's grid in play is the one it moves the shared bodies through,
    // and after each Arcade step it takes the hero's and the native bosses' steps through the World's grid.
    phys.activeGrid = () => this.classic?.grid ?? null;
    // The world itself is gone by the time the scene's own shutdown handlers run: let go of the one this listened to.
    const pw = this.physics.world;
    pw.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.stepPhys, this);
    this.events.once('shutdown', () => pw.off(Phaser.Physics.Arcade.Events.WORLD_STEP, this.stepPhys, this));
    void phys.ready.then((ok) => { if (ok && this.layer && !phys.stepping && this.sys.isActive()) this.adoptPhys(); });
    finishLateArt(this);
    this.save = (!this.fresh && loadSave()) || newSave(!new URLSearchParams(location.search).has("nostory"));
    const away = Date.now() - this.save.updated;
    // Bosses beaten before Psalms existed leave theirs now.
    const late = syncPsalms(this.save);
    this.refreshStats();
    // The posts of the Rest say which of the other ways to play are open (game/posts.ts); one that opened since is written down.
    latchPosts(this.save);
    // (The ring's contracts are taken once Azriel has been met there.)
    modeHost.open = (id) => (POST_OF[id] ? postOpen(this.save, POST_OF[id]) && !(id === 'contracts' && postState(this.save, 'proving') === 'asked') : null);
    modeHost.hint = (id) => (POST_OF[id] ? hint(POST_OF[id]) : '');
    addHeroMenus(this); addPsalmsMenu(this); addCodexMenu(); addRespec(this); addEliorMoves(this);
    addMode({ id: 'wilds', name: 'The Wilderness', icon: 'wilds', shut: () => (postOpen(this.save, 'wilds') ? null : hint('wilds').slice(0, -1)),
      best: () => { const w = this.save.wild, f = this.save.flags; return w?.run ? 'A run waits' : w?.heat ? `Heat ${w.heat} passed` : f.wild_wins ? 'The gate passed' : f.wild_best ? `Room ${f.wild_best}` : 'Not yet entered'; },
      says: () => 'A run through rooms made new each time: gather manna and Strands, rest at the wells, and stand before a boss at the Morning Gate.',
      start: { text: () => 'Enter the Wilderness', k: 'settings_wilds', go: () => wildsCard(this), off: () => notNow() ?? (isWild(this.room.id) || this.room.id === 'trial_arena' ? 'After this run' : null) } });
    // In the Wilderness the guide leads through its rooms, and the Map page shows the run's road.
    setHostGuide(() => wildGuide() ?? restGuide(this)); setHostMap(runPage);
    addHordeMode(() => this.save, () => this.toPost('field', () => this.enterHorde()));
    addWatchMode(() => this.save, () => this.toPost('wall', () => this.enterWatch()));
    if (late.length) this.time.delayedCall(2500, () => this.toast(`${late.length === 1 ? 'A Psalm' : `${late.length} Psalms`} from bosses you have beaten`));
    this.controls = new Controls(this);
    this.controls.bot = this.auto;
    // The follow below (0.14, 0.12) blends the same at 60 and 120 Hz, and a shake rolls and settles instead of
    // jittering; the steady camera's rules in shake() are unchanged (game/feel.ts).
    frameFreeFollow(this, 0.14, 0.12);
    smoothShake(this);
    this.classic = new ClassicLayer(this);
    // Attack tokens (the shared game/foeTokens.ts): none while a boss, native or classic, is fought.
    foeTokens.exempt = () => !!(this.boss?.fighting || (this.cboss && this.cboss.state !== 'dormant') || this.classic.bossActive);
    // Extreme Survival marks its elites here (the original edition leaves them plain).
    marksHost.extreme = true;
    this.waymarks = new Waymarks(this);
    this.art = new RoomArt(this);
    this.visuals = new Visuals(this);
    this.standOut = new StandOut(this, 10);
    installRecorded();
    this.events.once('shutdown', () => this.soundscape.hush());
    this.guideTrail = new GuideTrail(this);
    this.legends = new Legends(this, () => this.player);
    this.reactions = new Reactions(this, this.classic, () => this.player);
    this.counsel = new Counsel(this, this.classic, () => this.player);
    // A legendary drop of Elior's kinds of gear carries Uri's or Barak's powers while he fights.
    setLegendWearer(() => this.player?.hero ?? 'elior');
    this.awakening = new Awakening(this);
    // Foes answer the hero in play (game/might.ts): Tirzah's level while she fights.
    setMightLevel(() => heroLevel(this.save));
    // Chapters → Replay: a finished chapter's bosses and commanders stand again; rewards already won stay won.
    chapterReplay.start = (c) => this.chooseFire(c.n, c.roman, c.title, (on) => {
      setFires(this.save, on);
      this.save.replay = c.n;
      travelToChapter(c);
      const heat = heatOf(on);
      this.time.delayedCall(1200, () => this.toast(heat ? `Chapter ${c.roman} under the Refiner's Fire · heat ${heat}: ${FIRES.filter((f) => on.includes(f.id)).map((f) => f.name).join(', ')}. Fell its last boss to seal it.` : `Replaying Chapter ${c.roman}: its bosses and commanders stand again, matched to your strength. Rewards already won are not given twice.`));
      this.persist();
    });
    chapterReplay.seal = (c) => { const t = tierOf(sealOf(this.save, c.n)); return t ? `Refined ${TIER_NAME[t]}` : null; };
    chapterReplay.hidden = (c) => { const n = secretsOf(c.n).length; return n ? [secretCount(this.save, c.n), n] : null; };
    // ?fixedstep (tests only): the physics too advances exactly 1/60 s a frame, so jumps and dashes measure as on a
    // 60 fps phone however slow the frames are.
    // The bodies step on a fixed clock slowed to the game's pace. At 120 steps a second that was 96 real steps: one
    // frame in five of a 120 Hz phone moved nothing, and a 60 Hz one moved one step, then two. PHYS_FPS makes it a
    // whole number of steps a frame at both, and a frame within a hair of that is counted as exactly that many, so
    // the timer's jitter never drops a step.
    {
      const pw = this.physics.world, step = pw.update.bind(pw);
      pw.setFPS(PHYS_FPS);
      // The plugin took its own reference to `update` when the scene started: let go of it, then hand it this one.
      this.physics.disableUpdate();
      pw.update = (time: number, delta: number) => {
        if (FIXED_STEP) return step(time, 1000 / 60);
        const ms = (1000 / PHYS_FPS) * pw.timeScale, k = Math.round(delta / ms);
        step(time, k >= 1 && Math.abs(delta - k * ms) < ms * 0.06 ? k * ms + 1e-6 : delta);
      };
      this.physics.enableUpdate();
    }
    this.feedback = new Feedback(this);
    this.partner = new Partner(this);
    this.skip = new SkipScene();
    this.events.once('shutdown', () => this.skip.destroy());
    installColdOpen(this);
    installPosts(this);
    heroLessons(this);
    // A Wilderness run outlives no World: kept in the save (persist ran on the way out), let go from memory, so the
    // next World's first room does not end it and its card offers to take it up again.
    this.events.once('shutdown', () => { stashWild(this.save); forgetWild(); });
    // What was being said goes with the world that said it: on the page it would stand over the home screen.
    this.events.once('shutdown', () => G.ui?.caption(null));
    this.events.once('shutdown', () => { this.feedback.destroy(); this.visuals.destroy(); this.art.destroy(); this.classic.destroy(); this.partner.destroy(); this.legends.destroy(); this.reactions.destroy(); this.counsel.destroy(); this.waymarks.destroy(); });
    // The HUD scene starts on the next step; the first room waits for it.
    this.ready = false;
    this.scene.launch('hud');
    this.scene.get('hud').events.once('create', () => {
      if (this.mode) this.outOfArena();
      this.loadRoom(ROOMS[this.save.room] ? this.save.room : 'sanctuary', this.save.spawn);
      if (stood && !this.fresh && !this.mode) this.standAgain(stood);
      stood = null;
      this.cameras.main.fadeIn(400, 7, 6, 10);
      this.ready = true;
      if (this.mode) this.startMode(this.mode);
      else if (!this.fresh && this.classic.storyEnabled) maybeRecap(away);
    });
    this.scale.on('resize', this.fitCamera, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.fitCamera, this));
    const kitKey = (e:KeyboardEvent) => {
      if(e.repeat||!this.canUseKit)return;
      if(e.code==='KeyN'){e.preventDefault();if(this.player.switchHero())this.persist();}
      if(e.code==='KeyB'){e.preventDefault();if(this.player.cycleStyle())this.persist();}
      if(e.code==='KeyP'&&this.autoAllowed){e.preventDefault();this.toggleAuto();}
      // O: what now? The guide's card for the objective and the steps to the boss.
      if(e.code==='KeyO'&&this.classic.storyEnabled){e.preventDefault();showHint();}
    };
    window.addEventListener('keydown',kitKey);
    this.events.once('shutdown',()=>window.removeEventListener('keydown',kitKey));
    let hiddenAt = 0;
    const onHide = () => { if (document.hidden) { hiddenAt = Date.now(); this.persist(); } else if (hiddenAt) { if (this.classic.storyEnabled) maybeRecap(Date.now() - hiddenAt); hiddenAt = 0; } };
    document.addEventListener('visibilitychange', onHide);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', onHide));
    if (new URLSearchParams(location.search).has('debug')) {
      (window as unknown as { __remnant: unknown }).__remnant = {
        // What the boot set (the audio graph, the backup module) stays reachable beside the world's own.
        ...((window as unknown as { __remnant?: Record<string, unknown> }).__remnant ?? {}),
        game: this.game, world: this, controls: this.controls, rooms: ROOMS, G,
        warp: (id: string, spawn = 'start') => this.goTo(id, spawn),
        give: (xp: number) => this.onFoeDied(xp, 0, this.player.x, this.player.y),
        hud: hudBoxes, audio, music, songs, settings, offlineReady, Proj,
        archer: { archerStats, archerDrop, archerGainXp, learnArcher, allocateArcher, trank, newArcher, keepReason },
        psalms: { grantForBoss, syncPsalms, wears, ...psalmApi },
        normalsFrom, phys, foeTokens, REACTIONS, waymarkData: { WAYMARKS, addWaymarks }, secrets: SECRETS, chapterOf, lessons: LESSONS, num, int, dec, pct, cycle: { OWNERS, flagOwner, nextCycle }, posts, restSigns, settlement: { restTier, restStock, restNext },
        // Marks (the shared game/affixes.ts): marks.spawn('warded', 'soldier') sets a marked elite before the hero.
        marks: { MARKS, marksFor, rollMark, markFoe, markElite, markRoom, fireLines, STONE, WARD_GAP, LINE, spawn: (id?: MarkId, kind: EnemyKind = 'soldier', x = this.player.x + this.player.face * 110, y = this.player.feet) => { const e = this.classic.spawnEnemy(kind, x, y); markElite(e, id ?? rollMark(Math.random, kind)); return e; } },
        wilds: { start: (seed?: number, o?: { heat?: number; daily?: boolean }) => startWilds(this, seed, o), card: () => wildsCard(this), state: wildState, guide: wildGuide, resume: () => resumeWilds(this), abandon: () => abandonWilds(this), saved: () => this.save.wild?.run ?? null, plan: planRun, patterns: wildPatterns },
        kitOf, gear: { ITEMS, rollGear, gearPower, gearRarityCap, reachedChapter, trialChapter, rollPerk, perkCount, recountPerks, PERKS, itemMods, makeItem, barakStrike, storeChapter, priceScale, storeOffers },
      };
    }
  }

  // ---------------------------------------------------------------- the room

  tileAt(tx: number, ty: number) {
    if (tx < 0 || tx >= this.gw) return T.Stone;
    if (ty < 0) return T.Empty;
    if (ty >= this.gh) return T.Stone;
    return this.grid[ty * this.gw + tx];
  }

  setTile(x: number, y: number, t: T) {
    if (x < 0 || y < 0 || x >= this.gw || y >= this.gh) return;
    this.grid[y * this.gw + x] = t === T.Gate && !this.gateClosed ? T.Empty : t;
    if (!this.layer?.active) return;
    const idx = tileIndex(t, !isSolid(this.tileAt(x, y - 1) as T));
    if (idx < 0 || t === T.Empty) this.layer.removeTileAt(x, y);
    else { const tile = this.layer.putTileAt(idx, x, y); if (t === T.OneWay) tile?.setCollision(false, false, true, false); else if (isSolid(t)) tile?.setCollision(true, true, true, true); }
    this.layer.calculateFacesWithin(Math.max(0, x - 1), Math.max(0, y - 1), 3, 3);
  }

  /** A scene's nightfall, 0 to 1: how far the room has gone dark (classic/art.ts; game/postScenes.ts). */
  night = 0;
  private sector = -1;
  configureTrial(wave: number) {
    if (this.room.id !== 'trial_arena' || this.sector === trialSector(wave)) return false;
    this.sector = trialSector(wave); this.room = trialArena(ROOMS.trial_arena, wave);
    const next = new Grid(this.room.rows);
    for (let y = 0; y < next.h; y++) for (let x = 0; x < next.w; x++) this.classic.grid.set(x, y, next.get(x, y));
    this.art.load(); this.visuals.clear(); this.feedback.clear(); this.visuals.load(); this.hud.roomEntered(this.room); return true;
  }

  private flag(c?: string) { return !c || (c.startsWith('!') ? !this.save.flags[c.slice(1)] : !!this.save.flags[c]); }

  private clearRoom() {
    this.visuals.clear();
    // The last room's foes give back their attack tokens (doors are instant).
    clearTokens();
    // Uri's fire in flight and on the ground stays in the room it was cast in.
    this.player?.flame.clearRoom();
    this.waymarks.clear();
    this.legends.clear();
    this.reactions.clear();
    this.counsel.clear();
    this.feedback.clear();
    for (const c of this.colliders) c.destroy();
    this.colliders = [];
    for (const f of this.foeList) if (!f.removed) f.remove();
    this.foeList = [];
    for (const o of this.roomObjs) o.destroy();
    this.roomObjs = [];
    this.map?.destroy();
    this.map = undefined;
    this.layer = undefined as unknown as Phaser.Tilemaps.TilemapLayer;
    this.interactables = [];
    this.hints = [];
    this.triggers = [];
    this.gates = [];
    this.gateClosed = false;
    this.boss = null;
    this.cboss = null;
    this.cbossKey = null;
    this.brood = null;
    this.classic?.clear();
    this.hud?.bossBar?.(null);
    this.hud?.cinematicBars?.(false);
    this.hud?.closeWheel?.();
    this.hud?.caption?.(null);
    this.player?.destroy();
    this.deadT = 0;
    this.deathCounted = false;
    this.sector = -1;
  }

  /** The Sundered Chains (game/chains.ts) are won with Chapter I: Dov forges the captives' broken chains into twin
   * blades. A journey already past it has them from its next door, one in a later cycle among them (New Game+ once
   * dropped them: game/newGamePlus.ts). A flag, so the save needs no new field. */
  private grantChains() {
    const s = this.save;
    // The fetters of Tyrus, broken, kindle them (Chapter XIII).
    if (s.flags.sundered_chains && (s.flags.ch13_done || fellBefore(s, 'tyrus_prince')) && !s.flags.chains_kindled) {
      s.flags.chains_kindled = true; s.flags.chains_news = 'kindled';
    }
    if (!s.flags.sundered_chains && (CHAPTERS[0].done() || s.ng > 0)) { s.flags.sundered_chains = true; s.flags.chains_news = 'won'; }
    // The news is kept until it has been told: he may go up on the wall, or close the game, before it is.
    if (!s.flags.chains_news || this.newsDue) return;
    this.newsDue = true;
    this.outOfScene(() => {
      const won = s.flags.chains_news === 'won';
      this.newsDue = false; delete s.flags.chains_news; this.persist();
      if (won) { this.banner('THE SUNDERED CHAINS', 'The chains that held the captives, forged into twin blades'); this.toast('Chains. Press the Chains button, or hold Down and press Heavy. A far foe is hooked.'); }
      else { this.banner('THE CHAINS ARE KINDLED', 'The fetters of Tyrus burn in them now'); this.toast('The Sundered Chains burn deeper and hook from further off.'); }
    });
  }
  private newsDue = false;

  /** News that keeps: told a moment after the room opens, or some while after the scene that opens with it, whose own last
   * word comes first. */
  private outOfScene(fn: () => void, after = 1400) { this.time.delayedCall(after, () => { if (G.inCutscene) this.outOfScene(fn, 5000); else fn(); }); }

  loadRoom(id: string, spawnName: string) {
    const away = (r?: string) => r === 'trial_arena' || isWild(r ?? '');
    if (this.homeward && !away(id) && away(this.room?.id)) {
      // A run in the arena is recorded, and what it lent handed back, as it is when he walks out of it.
      if (this.room.id === 'trial_arena') this.classic.story.ch3.leftTrial();
      leftWilds(this, id);
      this.save.room = id; this.save.spawn = spawnName;
      this.quitToTitle();
      return;
    }
    // Off to somewhere else from the page a home row opened: he is on his journey now.
    if (this.homeward && !away(id)) this.homeward = 0;
    this.clearRoom();
    this.refreshStats();
    this.grantChains();
    // A Wilderness run ends when the hero goes anywhere else; its rooms keep the save's room where the run began.
    leftWilds(this, id);
    const wild = isWild(id);
    const r = (this.room = ROOMS[id]);
    // A replay lasts while the hero is in its chapter (the Trial and the Rest belong to no chapter's story).
    if (this.save.replay !== undefined && id !== 'trial_arena' && id !== 'remnant_rest' && !wild && chapterOf(id) !== this.save.replay) delete this.save.replay;
    // The Refiner's Fire burns only in the chapter being replayed; set before the room's foes are made.
    const r0 = ROOMS[id];
    const burning = this.save.replay !== undefined && !wild && chapterOf(id) === this.save.replay ? fireMult(firesOn(this.save)) : null;
    // Take heart: a boss that has felled the hero three times, if the offer was taken, is a little lighter.
    const hearted = r0.ents.some((e) => e.t === 'boss' && this.save.flags[`heart_${e.k}`] === 'yes' && !this.save.defeated?.includes(e.k));
    setFire((burning?.hp ?? 1) * (hearted ? HEART.hp : 1), (burning?.dmg ?? 1) * (hearted ? HEART.dmg : 1));
    this.tweens.killTweensOf(this); this.night = 0; // (nightfall's own tween, still on its way in the room left)
    if (r.music) music.play(r.music);
    this.soundscape.place(r.biome, r.weather === 'rain', !!r.interior);
    // Fallen walls and the rooms behind them stand open in the rows; the rest is whole (game/waymarks.ts).
    this.waymarks.sync();
    this.entrySpawn = r.spawns[spawnName] ? spawnName : r.spawns.start ? 'start' : Object.keys(r.spawns)[0];
    if (!wild) { this.save.room = id; this.save.spawn = this.entrySpawn; }
    this.gw = r.w;
    this.gh = r.h;
    this.grid = new Uint8Array(r.w * r.h);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) this.grid[y * r.w + x] = CHAR_TILE[r.rows[y][x]] ?? T.Empty;
    // The arena gate stands open until a fight closes it.
    for (let i = 0; i < this.grid.length; i++) if (this.grid[i] === T.Gate) { this.grid[i] = T.Empty; this.gates.push(i); }

    this.classic.load();
    this.raiseGates();
    barTiles(this);
    this.waymarks.load();
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) this.grid[y * r.w + x] = this.classic.grid.get(x, y) === T.Gate ? T.Empty : this.classic.grid.get(x, y);
    // The World's grid lives in the physics core's memory, where the hero steps (game/phys.ts).
    this.grid = phys.bindHero(this.grid, r.w, r.h);
    this.buildBackdrop(r);
    this.buildTiles(r);
    this.layer.setVisible(false);
    this.art.load();
    this.physics.world.setBounds(0, 0, r.w * TILE, r.h * TILE + 64);
    const sp = r.spawns[this.entrySpawn];
    this.player = new Player(this, sp.x * TILE + 8, sp.y * TILE, sp.face ?? 1);
    this.classic.attachPlayer();
    // Arcade's tile collider only while the physics core has not loaded (game/phys.ts steps the bodies otherwise).
    if (!phys.stepping) this.colliders.push(this.physics.add.collider(this.player.rect, this.layer, undefined, (_o, t) => this.passable(t as Phaser.Tilemaps.Tile, this.player.dropT > 0), this));
    for (const e of r.ents) this.spawnEnt(e);
    // The Fire's Elites Marked: a few of the room's own foes, made elite and given a Mark.
    if (burning && firesOn(this.save).includes('marked')) markRoom(this.classic.ents, Math.random);
    barProps(this, (o) => this.roomObjs.push(o), (i) => this.interactables.push(i), (label) => { this.interactables = this.interactables.filter((i) => i.label !== label); });
    keepsakeProps(this, (o) => this.roomObjs.push(o), (i) => this.interactables.push(i));
    if (this.classic.storyEnabled && id === 'covenant_chamber' && !this.save.flags.relic_taken) this.classic.addRelic();
    this.raiseShades(id);
    if (!wild) {
      // Lamps stand where the eye sees floor: none in a room a cracked wall still hides (nor counted for the trophy).
      const g = this.classic.grid; this.classic.grid = this.waymarks.artGrid(g);
      placeLamps(r);
      this.classic.grid = g;
    }
    // The Echoes come along through every door, unless they were dismissed.
    // Echoes come along only once called (and until dismissed); they never appear on their own.
    if (this.save.echoes.length && this.save.flags.army_out === true) this.classic.summonEchoes(true);
    this.fitCamera();
    this.visuals.load();
    this.cameras.main.startFollow(this.player.rect, true, 0.14, 0.12, 0, 24);
    this.cameras.main.setDeadzone(24, 40);
    // Arrive already leading the way the hero faces, not sweeping to it.
    this.leadFace = this.player.face; this.lead = 0; this.leadCamera(2);
    this.hud.roomEntered?.(r);
    const first = !wild && !this.save.visited.includes(id); if (first) this.save.visited.push(id);
    // Chapter XIV's gift, and at once for a journey that has been there before (game/wings.ts).
    if (!wild) lendWings(this.save, id);
    teachWings(this);
    postsEntered(this);
    this.classic.enter(first);
    if (wild) enteredWild(this, id);
    this.persist();
  }

  /** One-way platforms only catch from above, and let go while dropping through. */
  /** After each Arcade step: the hero's and the native bosses' steps through the grid (game/phys.ts). */
  private stepPhys() {
    if (!phys.stepping || !this.player?.body) return;
    phys.stepBody(this.player.body, this.player.dropT > 0);
    for (const f of this.foeList) {
      const b = f.rect?.body as Phaser.Physics.Arcade.Body | undefined;
      if (b && !f.removed) phys.stepBody(b, false);
    }
  }

  /** The core loaded after this room did: hand it the room's grid and retire Arcade's tile colliders. */
  private adoptPhys() {
    this.grid = phys.bindHero(this.grid, this.gw, this.gh);
    if (!phys.stepping) return;
    for (const c of this.colliders) c.destroy();
    this.colliders = [];
  }

  private passable(tile: Phaser.Tilemaps.Tile, dropping: boolean) {
    return !(tile.index === TI.oneway && dropping);
  }

  private buildBackdrop(r: RoomDef) {
    const { sky, far, near, pal } = backdropTextures(this, r.biome, r.interior);
    const cam = this.cameras.main;
    cam.setBackgroundColor(pal.sky[1]);
    const s = this.add.image(0, 0, sky).setOrigin(0).setScrollFactor(0).setDepth(-30);
    const f = this.add.tileSprite(0, 0, 10, 10, far).setOrigin(0, 1).setScrollFactor(0).setDepth(-20);
    const n = this.add.tileSprite(0, 0, 10, 10, near).setOrigin(0, 1).setScrollFactor(0).setDepth(-10);
    this.bg = { sky: s, far: f, near: n };
    this.roomObjs.push(s, f, n);
  }

  private buildTiles(r: RoomDef) {
    const key = biomeTileset(this, r.biome);
    const map = (this.map = this.make.tilemap({ tileWidth: TILE, tileHeight: TILE, width: r.w, height: r.h }));
    const ts = map.addTilesetImage(key, key, TILE, TILE, 1, 2)!;
    this.layer = map.createBlankLayer('ground', ts)!.setDepth(0);
    const fluid = map.createBlankLayer('fluid', ts)!.setDepth(14).setAlpha(0.9);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      const t = this.tileAt(x, y) as T;
      if (t === T.Empty) continue;
      const idx = tileIndex(t, !isSolid(this.tileAt(x, y - 1) as T));
      if (idx < 0) continue;
      if (t === T.Water || t === T.Veil) { fluid.putTileAt(idx, x, y); continue; }
      const tile = this.layer.putTileAt(idx, x, y);
      if (t === T.OneWay) tile?.setCollision(false, false, true, false);
      else if (isSolid(t)) tile?.setCollision(true, true, true, true);
    }
    // Only exposed faces collide, so bodies slide along floors without snagging on seams.
    this.layer.calculateFacesWithin(0, 0, r.w, r.h);
    fluid.setVisible(false);
    this.roomObjs.push(this.layer, fluid);
  }

  /** For what a mode sets in a room (game/wilderness/props.ts): gone with the room. */
  keep(o: Phaser.GameObjects.GameObject) { this.roomObjs.push(o); }
  addInteract(i: Interactable) { this.interactables.push(i); }
  dropInteract(label: string) { this.interactables = this.interactables.filter((i) => i.label !== label); }

  private spawnEnt(e: EntDef) {
    if ('cond' in e && !this.flag(e.cond)) return;
    if ('ncond' in e && e.ncond && this.flag(e.ncond)) return;
    if (this.classic.storyEnabled && this.classic.spawnProp(e)) return;
    const x = ('x' in e ? e.x : 0) * TILE, y = ('y' in e ? (e as { y: number }).y : 0) * TILE;
    switch (e.t) {
      case 'enemy': {
        // The original's foe, with its own moves and art. An elite once purified, or an
        // objective commander once fallen, stays gone.
        const obj = e.elite ? fallenObjective(e.elite) : undefined;
        if (e.elite && !this.replaying && (this.save.defeated?.includes(e.elite) || (obj && this.save.flags[obj.flag]))) return;
        const en = makeEnemy(e.k, x, y, e.elite ?? null);
        if (e.face) en.face = e.face;
        this.classic.add(en);
        return;
      }
      case 'boss': {
        if (isClassicBoss(e.k)) { this.spawnClassicBoss(e.k, e.x * TILE, e.y * TILE); return; }
        // A broken crown stays broken: the story keeps its wins in `defeated`, the story-less checks in the flag.
        if (!bossPorted(e.k) || (!this.replaying && (this.save.flags[`defeated_${e.k}`] || this.save.defeated?.includes(e.k)))) return;
        this.boss = makeBoss(this, e.k, x + 8, y);
        this.addFoe(this.boss);
        return;
      }
      case 'trigger': {
        // A story's line across a room stands to the ceiling, or to the ledge over it: drawn for two jumps, it would let a
        // third carry him past the scene that opens the way.
        let top = e.y;
        const open = (ty: number) => { for (let tx = e.x; tx < e.x + e.w; tx++) { const t = this.tileAt(tx, ty) as T; if (isSolid(t) || t === T.OneWay) return false; } return true; };
        if (e.h >= 7) while (top > 0 && open(top - 1)) top--;
        this.triggers.push({ id: e.id, r: new Phaser.Geom.Rectangle(e.x * TILE, top * TILE, e.w * TILE, (e.y + e.h - top) * TILE) });
        return;
      }
      case 'shrine': {
        const o = fallenObjective(e.grants);
        if (!o || this.save.flags[o.flag]) return;
        const col = e.grants.startsWith('cinder_') ? 0xffd090 : e.grants.startsWith('grecia_') ? 0xffb060 : e.grants.startsWith('gods_') ? 0xff8a5a : e.grants.startsWith('north_') ? 0xff5a5a : e.grants.startsWith('tyre_') ? 0xc88ae0 : 0xbadc8b;
        const glow = this.add.image(x, y - 24, 'glow').setTint(col).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2).setDepth(-2);
        const mark = this.add.graphics().setDepth(2);
        mark.lineStyle(2, col, 1).strokeCircle(x, y - 24, 9).lineBetween(x - 9, y - 24, x + 9, y - 24).lineBetween(x, y - 33, x, y - 15);
        this.tweens.add({ targets: [glow], alpha: 0.5, yoyo: true, repeat: -1, duration: 700 });
        this.roomObjs.push(glow, mark);
        const label = e.grants.startsWith('cinder_') ? 'Release' : e.grants.startsWith('grecia_') ? 'Relight' : e.grants.startsWith('gods_') ? 'Cast down' : e.grants.startsWith('north_') ? 'Overturn' : e.grants.startsWith('tyre_') ? 'Break' : 'Cleanse';
        const it: Interactable = {
          x, y, label, use: () => {
            // The original's rule: clear the guards near it first.
            if (this.foes().some((f) => f.alive && !(f as Shade).shade && Math.abs(f.x - x) < 190 && f !== this.boss)) { this.hud.toast('Clear the nearby guards first.'); return; }
            this.objective(o.id);
            this.spark(x, y - 24, col, 16);
            glow.destroy(); mark.destroy();
            this.interactables = this.interactables.filter((i) => i !== it);
          },
        };
        this.interactables.push(it);
        return;
      }
      case 'light': {
        const col = Phaser.Display.Color.HexStringToColor(e.c ?? (e.k === 'window' ? '#9fc4ff' : '#ffb35a')).color;
        const g = this.add.image(x + 8, y - (e.k === 'brazier' || e.k === 'forge' ? 10 : 14), 'glow').setTint(col).setBlendMode(Phaser.BlendModes.ADD).setDepth(-5);
        const rr = (e.r ?? (e.k === 'window' ? 90 : 60)) / 32;
        g.setScale(rr).setAlpha(0.55);
        this.tweens.add({ targets: g, alpha: 0.38, scale: rr * 0.92, yoyo: true, repeat: -1, duration: 160 + Math.random() * 240, ease: 'Sine.inOut' });
        if (e.k === 'torch' || e.k === 'brazier' || e.k === 'candles') {
          const flame = this.add.image(x + 8, y - 14, 'glow').setTint(0xffd27a).setScale(0.18, 0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(-4);
          this.tweens.add({ targets: flame, scaleY: 0.22, yoyo: true, repeat: -1, duration: 90 + Math.random() * 80 });
          this.roomObjs.push(flame);
        }
        this.roomObjs.push(g);
        return;
      }
      case 'altar': {
        const g = this.add.graphics().setDepth(1);
        g.fillStyle(0x3a3238, 1).fillRect(x - 2, y - 14, 20, 14).fillStyle(0x5a4e56, 1).fillRect(x - 4, y - 16, 24, 3);
        g.fillStyle(0xe2b85a, 1).fillRect(x + 6, y - 12, 4, 8);
        const glow = this.add.image(x + 8, y - 20, 'glow').setTint(0xffd27a).setBlendMode(Phaser.BlendModes.ADD).setScale(1.1).setAlpha(0.5).setDepth(-3);
        this.roomObjs.push(g, glow);
        this.interactables.push({ x: x + 8, y, label: 'Rest', use: () => { this.markRest(); this.rest(e.id); } });
        return;
      }
      case 'chest': {
        if (this.save.opened.includes(e.id) || this.save.flags[`chest_${e.id}`]) return;
        const g = this.add.graphics().setDepth(1);
        g.fillStyle(0x5a3a22, 1).fillRect(x, y - 10, 16, 10).fillStyle(0x7a5232, 1).fillRect(x, y - 12, 16, 4).fillStyle(0xe2b85a, 1).fillRect(x + 7, y - 8, 2, 3);
        this.roomObjs.push(g);
        const it: Interactable = {
          x: x + 8, y, label: 'Open', use: () => {
            this.save.opened.push(e.id);
            for (const l of e.loot) this.collect(l);
            // Sometimes a chest holds a legendary piece as well.
            if (Math.random() < LEGEND_CHANCE.chest) { const l = legendary(this.save, this.gearDrop(true)); this.legendDropped(x + 8, y - 12, l); this.collect(l); }
            g.destroy();
            this.interactables = this.interactables.filter((i) => i !== it);
            this.persist();
          },
        };
        this.interactables.push(it);
        return;
      }
      case 'npc': {
        // A cloaked stand-in until the NPC art and dialogue are ported.
        const g = this.add.graphics().setDepth(5);
        g.fillStyle(0x2a2230, 1).fillTriangle(x + 8, y - 34, x - 1, y, x + 17, y).fillStyle(0xd8b890, 1).fillCircle(x + 8, y - 30, 4);
        const name = e.k.charAt(0).toUpperCase() + e.k.slice(1).replace(/_/g, ' ');
        const t = this.add.text(x + 8, y - 44, name, { fontFamily: TITLE, fontSize: '9px', color: '#F2ECDF' }).setOrigin(0.5).setResolution(4).setDepth(5);
        this.roomObjs.push(g, t);
        this.interactables.push({ x: x + 8, y, label: 'Talk', use: () => this.hud.toast(`${name} · dialogue arrives with the story port`) });
        return;
      }
      case 'hint':
        this.hints.push({ x0: e.x * TILE, x1: (e.x + e.w) * TILE, text: e.text, id: e.id });
        return;
      default:
        // Lore, pickups, decor, water currents and the older bosses come in later parts.
        return;
    }
  }

  // ---------------------------------------------------------------- camera

  baseZoom = 1;
  /** Look-ahead (after Hollow Knight): the camera leads the way the hero faces, once he has kept to it a moment, so
   * what is coming stays in view and out from under the thumbs. A boss's framing or a story shot takes over. */
  private lead = 0;
  private leadFace = 1;
  private leadHold = 0;
  private leadCamera(dt: number) {
    const cam = this.cameras.main, p = this.player;
    if (p.face !== this.leadFace) { this.leadHold += dt; if (this.leadHold > 0.22) { this.leadFace = p.face; this.leadHold = 0; } } else this.leadHold = 0;
    const want = settings.lookAhead !== false && !G.inCutscene && !G.camera.focus ? this.leadFace * Math.min(72, cam.worldView.width * 0.16) : 0;
    this.lead += (want - this.lead) * (1 - Math.exp(-dt * 2.4));
    cam.followOffset.x = -this.lead;
  }

  fitCamera() {
    if (!this.room) return;
    const cam = this.cameras.main;
    // Upright, the thumbs have a deck of their own and the world is drawn above it (hud/touchPlan.ts).
    const { width: W } = this.scale, deck = hudBoxes.deck, H = this.scale.height - deck;
    cam.setSize(W, H);
    const r = this.room;
    // 300 world px tall, but never wider than the room (small rooms fill the screen).
    // On a phone the normal distance sits a little closer: the heroes read larger on a small screen.
    const phone = this.controls?.device === 'touch';
    const height = VIEW_H * (settings.zoom === 'close' ? 0.82 : settings.zoom === 'wide' ? 1.2 : phone ? 0.9 : 1);
    let zoom = H / height;
    zoom = Math.max(zoom, W / (r.w * TILE), H / (r.h * TILE));
    this.baseZoom = zoom;
    cam.setZoom(zoom);
    cam.setBounds(0, 0, r.w * TILE, r.h * TILE);
    const { sky, far, near } = this.bg;
    sky?.setDisplaySize(W / zoom, H / zoom).setPosition(0, 0);
    // Scroll-factor-0 objects are still zoomed about the camera's centre; place them in view space.
    const vw = W / zoom, vh = H / zoom, ox = (W - vw) / 2, oy = (H - vh) / 2;
    sky?.setPosition(ox, oy);
    far?.setPosition(ox, oy + vh).setSize(vw, 140);
    near?.setPosition(ox, oy + vh).setSize(vw, 110);
  }

  /** The far and near bands slide slower than the room and stand on its floor line. */
  private parallax() {
    const cam = this.cameras.main, { far, near } = this.bg;
    if (!far || !near) return;
    const zoom = cam.zoom, vh = cam.height / zoom, oy = (cam.height - vh) / 2;
    const floor = (this.room.h - 3) * TILE - cam.worldView.y;
    far.tilePositionX = cam.scrollX * 0.2;
    near.tilePositionX = cam.scrollX * 0.45;
    // Further away rides higher, as a horizon does.
    far.y = oy + Math.min(vh, floor - 20 + (cam.worldView.y - (this.room.h * TILE - vh)) * 0.2);
    near.y = oy + Math.min(vh, floor + (cam.worldView.y - (this.room.h * TILE - vh)) * 0.45);
  }

  // ---------------------------------------------------------------- the loop

  update(_t: number, delta: number) {
    if (!this.ready) return;
    if (FIXED_STEP) delta = 1000 / 60;
    const rawDt = Math.min(delta / 1000, 1 / 30);
    this.skip.update(rawDt);
    const dt = rawDt * this.classic.simulationScale;
    this.physics.world.timeScale = 1 / this.classic.simulationScale;
    // Behind a page or a card nothing is drawn (game/still.ts); the page still needs its keys, below.
    if (!still.on) { this.parallax(); this.art.render(); }
    // Hit-stop freezes the moment; input waits (latched) so a press made in it still lands after.
    if (this.hitstopT > 0) {
      this.hitstopT -= rawDt;
      if (this.hitstopT <= 0) this.physics.resume();
      return;
    }
    this.controls.locked = false;
    this.controls.poll();
    this.auto.sync(this.player.hero);
    if (this.transitioning) return;
    // One thing taught at a time: the first fight, a tip or a hero's lesson, the wings' card, a reaction's line.
    if (!coldOpenOn() && !this.reactions.speaking) {
      if (this.classic.storyEnabled && !wingsCardUp()) tickCoach(rawDt);
      tickWingsCard(this, rawDt);
    }
    // The Echo wheel holds the world while it is up.
    if (this.hud.wheelOpen) { this.hud.wheelInput(dt); return; }
    // AUTO takes the blessing between waves too (a breath after it is offered, so it can be read): the first that
    // asks no price in blood.
    { const r = this.classic.story.ch3.rounds; if (this.auto.on && r.awaitingBlessing && this.auto.bless(rawDt)) r.chooseBlessing(r.pendingBlessings.find((id) => id !== 'bloodprice') ?? r.pendingBlessings[0]); }
    // The pause menu holds the world and takes the keys and pad.
    if (this.hud.paused || G.paused || blockingUI() || topLayer()) { this.physics.pause(); this.hud.sync(this); return; }
    this.feedback.update(dt);
    if (this.physics.world.isPaused) this.physics.resume();
    if (this.controls.pressed('map') && !G.inCutscene) { G.ui.openMenu('map'); return; }
    if (this.controls.pressed('menu') && !G.inCutscene) { this.hud.togglePause(); return; }
    // Uri has no Echoes or shadows: the Echo button calls his orc, and sends him away.
    if (this.player.hero === 'uri') { if (this.controls.pressed('echo') && !G.inCutscene && !this.player.dead) this.player.flame.toggleOrc(); }
    // Only a player opens the wheel: it holds the world (a round with none left would never end) and AUTO never shuts it.
    else if (this.controls.pressedByHand('echo') && !G.inCutscene && !this.player.dead) { this.hud.openWheel(); return; }
    if (this.controls.pressed('switch') && !G.inCutscene && !this.player.dead && this.player.hero !== 'uri' && this.player.state !== 'transform') this.classic.squad.switchSupport();
    this.controls.locked = G.inCutscene;
    // AUTO fights only in the survival arena; anywhere else it stands down.
    if (this.auto.on && !this.autoAllowed) { this.auto.toggle(); this.toast('AUTO off'); }
    if (this.auto.on && !G.inCutscene) this.auto.think(dt, this.player, this.save, this.foes());
    this.player.update(dt);
    tickColdOpen(this, dt);
    wildTick(this, rawDt);
    tickMessenger(this, rawDt);
    if (this.homeward) this.homeAgain(rawDt);
    this.waymarks.update(dt);
    this.legends.update(dt);
    this.reactions.update(dt);
    this.counsel.update(dt);
    this.awakening.update(rawDt);
    this.leadCamera(rawDt);
    for (const f of this.foeList) if (!f.removed) f.update(dt * this.classic.nativeScale(f));
    this.foeList = this.foeList.filter((f) => !f.removed);
    this.classic.update(rawDt);
    this.partner.update(dt, this.room.id);
    this.classic.render();
    // The frame's lights are all gathered and the heroes posed: the dynamic lights follow them.
    setStand(this.room.dark + (0.6 - this.room.dark) * this.night);
    this.standOut.follow(this.player.sprite, this.player.onGround && !this.player.water.swimming, this.player.feet);
    this.soundscape.step(this.game.loop.delta / 1000);
    this.visuals.lights.step(); this.visuals.lights.figure(this.player.sprite); this.visuals.lights.figure(this.player.flame.shamanSprite);
    if (this.boss?.fighting) {
      if (music.name !== this.boss.key) music.play(this.boss.key, 0.6);
      music.bossPhase(Math.max(0, this.boss.phase - 1));
    }
    music.setIntensity(this.boss?.fighting || this.classic.bossActive ? 1 : this.foes().some((f) => f.alive && !(f as Shade).shade && Math.abs(f.x - this.player.x) < 200) ? 0.7 : 0);
    if (this.cboss?.remove) this.cboss = null;
    this.updateBrood();

    // Interact with the nearest thing in reach; beside a kneeling elite, hold to purify it.
    const kneeling = this.updatePurify(dt);
    const near = kneeling ? null : this.nearest();
    const original = this.classic.storyEnabled ? this.classic.updateInteract() : null;
    this.hud.setInteract(kneeling ? 'Hold to purify' : original ?? near?.label ?? null);
    if (!this.player.dead && !G.inCutscene && this.controls.pressed('interact')) { if (original) this.classic.tryInteract(); else near?.use(); }
    // Hints show while Elior walks through their stretch of the room.
    const hint = this.hints.find((h) => this.player.x >= h.x0 && this.player.x <= h.x1);
    this.hud.setHint(this.waymarks.hint ?? hint?.text ?? null);

    if (this.classic.storyEnabled) valorTick(dt);
    if (this.player.dead) {
      this.deadT += dt;
      if (!this.deathCounted) { this.deathCounted = true; this.save.deaths++; this.dropShade(); this.fellToBoss(); }
      const R = this.classic.story.ch3.rounds;
      if (isWild(this.room.id) && !this.classic.deathHandled) { this.classic.deathHandled = true; wildDeath(this); }
      if (this.room.id === 'trial_arena' && R.active && !this.classic.deathHandled) { this.classic.deathHandled = true; this.classic.after(1.8, async () => this.classic.afterRun(await R.onDeath())); }
      if (this.deadT > 1.4 && !this.classic.deathHandled) {
        if (this.classic.storyEnabled) { this.classic.deathHandled = true; void G.ui.death().then(() => this.respawn()); }
        else this.respawn();
      }
    } else {
      this.checkTriggers();
      this.checkExits();
    }
    // Below the room: back to the doorway.
    if (this.player.feet > this.gh * TILE + 40 && !this.player.dead) { this.player.hurt({ dmg: 15, dir: 0, hazard: true }); this.respawn(true); }

    // Autosave and time played measure real active time, independent of pacing.
    this.saveT += rawDt;
    // The Day: calls are paid the moment they are done, wherever the hero is.
    if ((this.dayT += rawDt) >= 3) { this.dayT = 0; this.dayNews(); }
    this.save.playtime += rawDt;
    tickElixir();
    if (this.saveT > 30) this.persist();
    this.updateGuide(dt);
    this.hud.sync(this);
  }

  /** The trail of light: only in the story, with the objective marker on, and not in a fight or a scene. */
  private updateGuide(dt: number) {
    const on = this.classic.storyEnabled && settings.guide && !G.inCutscene && !this.classic.bossActive && !this.player.dead && !this.classic.story.ch3.rounds.active;
    const g = on ? guidePoint() : null;
    if (!g) { if (this.guideTrail.active) this.guideTrail.hide(); return; }
    this.guideGoal.x = g.point.x; this.guideGoal.y = g.point.y - 22;
    this.guideTrail.update(dt, this.player.x, this.player.feet - 26, this.guideGoal);
  }
  private guideGoal = { x: 0, y: 0 };

  private nearest() {
    let best: Interactable | null = null, bd = 30;
    for (const i of this.interactables) {
      const d = Math.abs(i.x - this.player.x);
      if (d < bd && Math.abs(i.y - this.player.feet) < 28) { bd = d; best = i; }
    }
    return best;
  }

  /** Step into a boss's trigger: it wakes and the gate shuts behind Elior. A sealed boundary says what is left. */
  private checkTriggers() {
    const p = this.player;
    for (const t of this.triggers) {
      if (!t.r.contains(p.x, p.feet - 4)) continue;
      // A replay wakes the boss itself: the story has already told this fight and would let it sleep.
      if (this.replaying && !G.inCutscene) {
        if (this.boss && t.id === `${this.boss.key}_start` && this.boss.state === 'dormant') { this.boss.awaken(); this.closeGate(true); continue; }
        if (this.cboss && this.cbossKey && t.id === CLASSIC_BOSSES[this.cbossKey].trigger && this.cboss.state === 'dormant' && !this.brood) { this.wakeClassic(); continue; }
      }
      if (this.classic.storyEnabled) { if (!G.inCutscene) this.classic.trigger(t.id); continue; }
      if (this.boss && t.id === `${this.boss.key}_start` && this.boss.state === 'dormant') { this.boss.awaken(); this.closeGate(true); }
      if (this.cboss && this.cbossKey && t.id === CLASSIC_BOSSES[this.cbossKey].trigger && this.cboss.state === 'dormant' && !this.brood) this.wakeClassic();
      const gate = /^ch(\d+)_gate$/.exec(t.id);
      if (gate && !this.save.flags[`ch${gate[1]}_boundary_open`] && !this.save.flags[`toast_${t.id}`]) {
        const c = FALLEN_CHAPTERS.find((c) => c.n === Number(gate[1]));
        const left = c?.objectives.filter((o) => !this.save.flags[o.flag]).map((o) => `the ${o.name} in ${ROOMS[o.room]?.name ?? o.room}`) ?? [];
        this.toast(`The boundary is still sealed. Still to do: ${left.join(' and ')}.`);
        this.save.flags[`toast_${t.id}`] = true;
        this.time.delayedCall(6000, () => { delete this.save.flags[`toast_${t.id}`]; });
      }
    }
  }

  /** A gate stands to the ceiling, or to the stone over it: drawn for two jumps, it would let a third carry him over it
   * and out of the fight. */
  private raiseGates() {
    const g = this.classic.grid;
    for (const i of [...this.gates]) {
      const x = i % this.gw;
      for (let y = Math.floor(i / this.gw) - 1; y >= 0 && g.get(x, y) === T.Empty; y--) { g.set(x, y, T.Gate); this.gates.push(y * this.gw + x); }
    }
  }

  /** The arena gate: solid while a boss fight is on. */
  closeGate(on: boolean) {
    if (this.gateClosed === on || !this.gates.length) return;
    this.gateClosed = on;
    for (const i of this.gates) {
      const x = i % this.gw, y = Math.floor(i / this.gw);
      this.grid[i] = on ? T.Gate : T.Empty;
      if (on) this.layer.putTileAt(TI.gate, x, y)?.setCollision(true, true, true, true);
      else this.layer.removeTileAt(x, y);
    }
    this.layer.calculateFacesWithin(0, 0, this.gw, this.gh);
  }

  /** A Fallen Crown objective done (a commander felled, a wheel released, a heart cleansed). */
  private objective(id: string) {
    const o = fallenObjective(id);
    if (!o || this.save.flags[o.flag]) return;
    this.save.flags[o.flag] = true;
    const c = FALLEN_CHAPTERS.find((c) => c.objectives.some((x) => x.id === id));
    if (!c) return;
    const done = c.objectives.filter((x) => this.save.flags[x.flag]).length;
    const open = done === c.objectives.length;
    if (open) this.save.flags[`ch${c.n}_boundary_open`] = true;
    this.banner(o.name.toUpperCase(), open ? 'The boundary is broken · the throne road is open' : `${done}/${c.objectives.length} objectives complete`);
    this.persist();
  }

  private checkExits() {
    // Three husks are in the hall, and people behind him: its door waits (game/coldOpen.ts).
    if (coldOpenOn()) return;
    // No door lets him out of a fight, whatever carried him to it (nor in the original).
    if (this.gateClosed) return;
    const b = this.player.body;
    for (const ex of this.room.exits) {
      if (!this.flag(ex.cond)) continue;
      const r = new Phaser.Geom.Rectangle(ex.x * TILE, ex.y * TILE, ex.w * TILE, ex.h * TILE);
      if (Phaser.Geom.Rectangle.Overlaps(r, new Phaser.Geom.Rectangle(b.left, b.top, b.width, b.height))) {
        if (!ROOMS[ex.to]) continue;
        this.goTo(ex.to, ex.spawn);
        return;
      }
    }
  }

  goTo(id: string, spawn: string) {
    if (this.transitioning || !ROOMS[id]) return;
    this.transitioning = true;
    // A ring lets go at a door: he is not carried on through the fade.
    this.player.dropRing();
    this.save.hp = this.player.hp;
    this.controls.flush();
    const cam = this.cameras.main;
    cam.fadeOut(170, 7, 6, 10);
    cam.once('camerafadeoutcomplete', () => {
      this.loadRoom(id, spawn);
      cam.fadeIn(220, 7, 6, 10);
      this.transitioning = false;
      if (updatePending() && !G.inCutscene && !this.classic.story.ch3.rounds.active) void checkForUpdates(() => this.persist());
    });
  }

  /** Fallen: rise again at the doorway of this room, whole. */
  // ---------------------------------------------------------------- the shade and the altar (POLISH_PLAN §12b)

  /** Resting marks the altar: a fall in this chapter rises here. */
  markRest() {
    const p = this.player;
    (this.save as PhaserSave).restAt = { room: this.room.id, x: Math.round(p.x), y: Math.round(p.feet) };
  }
  /** A fall leaves the silver where it happened, with a shade to hold it (each fall its own). Not in the Trial. */
  private dropShade() {
    const s = this.save as PhaserSave, p = this.player;
    if (this.room.id === 'trial_arena' || isWild(this.room.id) || s.silver <= 0) return;
    // Over a pit or spikes, the shade waits a little above where the hero fell.
    const sh = { room: this.room.id, x: Math.round(p.x), y: Math.round(Math.min(p.feet, this.gh * TILE - 20)), silver: s.silver };
    (s.shades ??= []).push(sh);
    s.silver = 0;
    deathNote.say = () => { deathNote.say = null; return `${int(sh.silver)} silver lies where you fell, in ${this.room.name}. Strike your shade to win it back.`; };
    this.hud.toast(`${int(sh.silver)} silver · it lies where you fell`);
  }
  private raiseShades(room: string) {
    const here = ((this.save as PhaserSave).shades ?? []).filter((sh) => sh.room === room);
    for (const sh of here) this.foeList.push(new Shade(this, sh));
    if (here.length) this.time.delayedCall(900, () => this.room.id === room && this.hud.toast(here.length > 1 ? `${here.length} of your shades linger here.` : 'Your shade lingers here.'));
  }
  recoverShade(sh: Shade) {
    const s = this.save as PhaserSave;
    s.shades = (s.shades ?? []).filter((x) => x !== sh.save);
    s.silver += sh.save.silver;
    this.floatText(sh.save.x, sh.save.y - 50, `+${int(sh.save.silver)}`, '#d8c8ff');
    this.hud.toast(`${int(sh.save.silver)} silver recovered`);
    this.persist();
  }
  /** Where a fall rises: the last altar rested at, in this chapter; otherwise this room's doorway. */
  private risePoint() {
    const r = (this.save as PhaserSave).restAt;
    if (!r || !ROOMS[r.room] || this.room.id === 'trial_arena' || isWild(this.room.id) || chapterOf(r.room) !== chapterOf(this.room.id)) return null;
    return r;
  }

  private respawn(keepHp = false) {
    this.deadT = 0;
    const rise = keepHp ? null : this.risePoint();
    // Rising after a fall is a rest, as in the original: the Balm comes back too.
    if (!keepHp) this.save.balm = this.save.balmMax;
    const hp = this.player.hp;
    this.save.hp = keepHp ? Math.max(1, hp) : -1;
    this.transitioning = true;
    const cam = this.cameras.main;
    cam.fadeOut(260, 7, 6, 10);
    cam.once('camerafadeoutcomplete', () => {
      if (rise) {
        // The room's own altar spawn where it has one (a known-safe spot); otherwise where the hero rested.
        const spawn = ROOMS[rise.room].spawns.altar;
        this.loadRoom(rise.room, spawn ? 'altar' : 'start');
        if (!spawn) this.player.placeAt(rise.x, rise.y, 1);
        cam.centerOn(this.player.x, this.player.feet - 24);
      } else this.loadRoom(this.room.id, this.entrySpawn);
      cam.fadeIn(300, 7, 6, 10);
      this.transitioning = false;
    });
  }

  rest(id = 'sanctuary') {
    this.player.heal();
    this.player.hp = this.d.maxHp; this.save.ce = this.save.flags.relic_taken ? this.d.maxCe : 0;
    for (const e of this.save.echoes) { e.hp = echoMaxHp(this.save, e, this.d); e.downFor = 0; }
    for (const e of this.classic.echoes) { e.hp = e.maxHp; e.inst.hp = e.hp; }
    this.save.balm = this.save.balmMax;
    this.save.hp = this.player.hp;
    this.save.flags[`altar_${id}`] = true;
    this.persist();
    this.spark(this.player.x, this.player.feet - 20, 0xffd27a, 14);
    this.hud.toast('Rested · health and Balm restored, saved');
  }

  private dayT = 0;
  private dayNews() {
    const opened = latchPosts(this.save);
    if (opened.length) { addCallsFor(this.save, opened); this.persist(); }
    const news = settleDay(this.save), told = dayTold(this.save);
    news.forEach((n, i) => { if (told && n.kind !== 'day') this.time.delayedCall(i * 1600, () => this.toast(n.text)); });
    if (news.length) this.persist();
  }

  persist() {
    if (!this.player) return;
    this.save.hp = this.player.dead ? -1 : this.player.hp;
    // A Wilderness run under way is kept with the journey, so a closed app can take it up again.
    stashWild(this.save);
    writeSave(this.save);
    this.saveT = 0;
  }

  // ---------------------------------------------------------------- WorldApi

  /** Everything Elior can strike: the Phaser foes and bosses, and the classic ones. */
  /** Hostile projectiles an arrow can shoot down: arrows, orbs, drops, flames, bolts and falling debris. */
  enemyShots() {
    const out = this.shotList;
    out.length = 0;
    for (const e of this.classic.ents) if (e instanceof Proj && e.team !== 'player' && !e.remove && SHOOTABLE.has(e.kind)) out.push(e);
    return out;
  }

  foes() {
    if (!this.classic.ents.length) return this.foeList;
    const all = this.allFoes;
    all.length = 0;
    for (const f of this.foeList) all.push(f);
    for (const f of this.classic.playerFoes()) all.push(f);
    return all;
  }

  addFoe(f: FoeLike) {
    this.foeList.push(f);
    this.classic.addNative(f);
    if (f.rect && !phys.stepping) this.colliders.push(this.physics.add.collider(f.rect, this.layer));
  }

  roomW() { return this.gw * TILE; }
  castCovenant(id: SkillId) {
    const before = this.classic.ents.length;
    castAbility(this.classic.playerView as unknown as OriginalPlayer, id);
    // A projectile the ability just made (Word, Pillar, Waters) carries its art.
    this.visuals.ability(id, this.classic.ents.length > before ? this.classic.ents[this.classic.ents.length - 1] as unknown as { x: number; y: number; life: number; maxLife: number; remove: boolean } : null);
  }

  lightWave() {
    const p = this.player;
    this.classic.add(new Proj('lightwave', p.x + p.face * 14, p.feet - 14, 'player', p.skillPower() * 0.8, { vx: p.face * 380, life: 0.55, w: 18, h: 30, poise: 10 }));
  }
  playEffect(name: string, o: { x?: number; vol?: number; pitch?: number } = {}) { sfx(name, { pan: o.x === undefined ? 0 : this.classic.pan(o.x), vol: o.vol, pitch: o.pitch }); }
  heroHit(f: FoeLike, damage: number, heavy: boolean, crit = false, rally = true, note?: BlowNote) {
    if (rally) this.player?.rallyHit(damage);
    const e = this.classic.entityFor(f);
    if (e) {
      // The foe as the blow found it answers first (Shatter, Steam, Shock); then the weapon's own element is laid on.
      const went = rally ? this.reactions.land(f, e, note?.breaks ?? heavy, note?.el ?? this.blowElement()) : null;
      this.classic.hero?.onHit(e, damage, heavy, crit);
      this.reactions.settle(e, went);
    }
    // A boss between its phases cannot be struck, so it is not `alive` here; only one that is falling was felled.
    const felled = f.removed || !!e?.dying || (f.hp !== undefined ? f.hp <= 0 : !f.alive);
    this.visuals.impact(f.x, f.box.centerY, heavy, crit, blowTint(note?.el ?? this.blowElement(), this.player.hero), felled, this.player.face); if (crit || heavy) this.flashLight(f.x, f.box.centerY, crit ? 120 : 80, '#ffe6a8', 0.2);
  }
  /** What the hero in play strikes with: Uri fire, Barak lightning, the others what they carry. */
  private blowElement() { const p = this.player; return p.hero === 'uri' ? 'fire' as const : p.hero === 'barak' ? 'storm' as const : p.hero === 'tirzah' ? p.bow.element() : weaponElement(); }

  // ---------------------------------------------------------------- light (POLISH_PLAN §11b)

  /** Short-lived lights: a crit, a cast, a finisher. Pooled; each fades over its time. */
  private flashes = Array.from({ length: 12 }, () => ({ x: 0, y: 0, r: 0, c: '', t: 0, d: 1 }));
  flashLight(x: number, y: number, r: number, c: string, d = 0.25) {
    const f = this.flashes.find((o) => o.t <= 0) ?? this.flashes.reduce((a, o) => (o.t < a.t ? o : a));
    f.x = x; f.y = y; f.r = r; f.c = c; f.t = d; f.d = d;
    if (r >= 160) this.visuals.screen.swell(0.3);
  }
  /** Lights beyond the room's own and Elior's (classic layer): each hero's colour, the forms, arrows in flight, the
   * partner and the Echoes, and the flashes. Called once a frame between lighting.begin and render. */
  gatherLights(dt: number) {
    const p = this.player, her = p.hero === 'tirzah';
    if (her) lighting.add(p.x, p.feet - 22, 100, '#c8f0e4', 0.75, 0.15);
    if (p.formKey) lighting.add(p.x, p.feet - 30, p.formT > 0 ? 210 : 180, FORM_LIGHT[p.formKey].room, 0.95, 0.7);
    const el = p.bow.element(), arrow = el === 'fire' ? '#ff9a4a' : el === 'frost' ? '#9fd8ff' : el === 'storm' ? '#c9b8ff' : el === 'holy' ? '#fff1c4' : '#ffe6a8';
    if (p.hero === 'uri') p.flame.lights(lighting);
    for (const a of p.bow.arrows) if (a.life > 0) lighting.add(a.x, a.y, a.perfect || a.dawn || a.scale ? 72 : 44, a.dawn ? '#fff6dc' : a.perfect ? '#ffd27a' : arrow, 0.8, 0.5);
    for (const e of this.classic.squad.echoes) if (!e.remove && e.despawn <= 0) lighting.add(e.x, e.y - 24, e === this.partner?.unit ? 90 : 56, e === this.partner?.unit ? (her ? '#ffd9a0' : '#c8f0e4') : '#ffe6a8', 0.6, 0.15);
    // Foes keep a faint, dull glow: dark rooms stay dramatic but every threat can still be read.
    for (const e of this.classic.ents) if (e.isFoe && !e.dying && !e.remove) lighting.add(e.x, e.y - e.body.h / 2, Math.max(34, e.body.w * 0.9), '#c86a5a', e.isBoss ? 0.55 : 0.4, 0);
    this.visuals.atmosphere.lights();
    this.waymarks.lights(lighting);
    // A shade carries its own violet light, so it can be found in the dark.
    for (const f of this.foeList) if ((f as Shade).shade && f.alive) lighting.add(f.x, f.box.centerY, 80, '#a47cff', 0.8, 0.45);
    for (const f of this.flashes) if (f.t > 0) { f.t -= dt; if (f.t > 0) lighting.add(f.x, f.y, f.r, f.c, 0.95 * (f.t / f.d), 0.9); }
  }
  strikeLamps(box: { x: number; y: number; w: number; h: number }) { strikeLamps(box); wildStrike(this, box); this.waymarks.strike(box); }
  /** Uri's fire on a wall: it breaks no lamps, but a cracked wall of the Wilderness falls to it as to any hero's blow. */
  strikeWall(box: { x: number; y: number; w: number; h: number }) { wildStrike(this, box); }
  /** A cracked wall fell (the classic layer's breakWalls). True in the Wilderness, whose rooms leave nothing in the save. */
  wallFell() { if (!isWild(this.room.id)) return false; wildWallFell(this); return true; }
  /** The HUD's column of health and gauges, its pause button and its objective chip, [x, y, w, h] each in screen px (for modules that must
   * not import the Hud, or it is no longer a chunk of its own). */
  get hudTop(): readonly (readonly number[])[] { return hudBoxes.top; }
  foeSpoils(e: Enemy) { return isWild(this.room.id) ? wildSpoils(e) : 'all' as const; }
  foeBlow(dmg: number) { return wildBlow(dmg, this.player.hp, this.player.maxHp, this.d.ward); }
  private wallBox = { x: 0, y: 0, w: 0, h: 0 };
  strikeWalls(x: number, y: number, r: number) { const b = this.wallBox; b.x = x - r; b.y = y - r; b.w = b.h = r * 2; this.waymarks.strike(b); }
  shockwave(x: number, y: number, r: number, d = 0.6) { this.visuals.shock(x, y, r, d); }
  banner(title: string, sub: string) { this.hud.banner(title, sub); }
  toast(text: string) { this.hud.toast(text); }
  wildBossFell() { if (!isWild(this.room.id)) return false; wildBossDown(this); return true; }

  /** Another mode is asked for on the home screen by one whose journey was closed in the arena: he is let out of it first,
   * where he went in, or a run would begin there under the mode he chose. */
  private outOfArena() {
    const s = this.save;
    if (s.room !== 'trial_arena') return;
    const [room, spawn] = String(s.flags.trial_return ?? '').split('|');
    delete s.flags.trial_return;
    if (ROOMS[room] && !isWild(room) && room !== 'trial_arena') { s.room = room; s.spawn = spawn; }
    else { s.room = s.visited.includes('remnant_rest') ? 'remnant_rest' : 'sanctuary'; s.spawn = 'start'; }
  }

  /** A mode card on the home screen: once the room has settled, enter it (or open the page that holds it). */
  private startMode(mode: HomeMode) {
    this.mode = null;
    const tryStart = (left: number) => {
      if (!this.scene.isActive()) return;
      // A scene is waited out, however long it talks: a room changed under one leaves him held when it ends.
      const scene = G.inCutscene || sceneNow.coming;
      if (scene || ((this.transitioning || !G.world) && left > 0)) { this.time.delayedCall(150, () => tryStart(scene ? left : left - 1)); return; }
      const page = () => { showMode(mode); G.ui?.openMenu?.('modes'); };
      const post = POST_OF[mode];
      if (post && !postOpen(this.save, post)) { this.toast(hint(post)); return; }
      const start = () => { switch (mode) {
        case 'watch': this.enterWatch(); break;
        case 'horde': this.enterHorde(); break;
        case 'board': openBoard(); break;
        case 'chapters': G.ui?.openMenu?.('chapters'); break;
        case 'daily': page(); break;
        case 'trial': startTraining(1); break;
        case 'gauntlet': startTraining(1, true); break;
        case 'extreme': startExtreme(); break;
        case 'rush': if (rushCount() >= RUSH_MIN) startBossRush(); else page(); break;
        case 'wilds': wildsCard(this); break;
        case 'dayboss': {
          // The day's boss: its chapter replayed under the day's condition, straight to its door.
          const b = dayBoss(this.save), arena = b && Object.values(ROOMS).find((r) => r.ents.some((e) => e.t === 'boss' && e.k === b.key));
          if (!b || !arena) { page(); break; }
          setFires(this.save, [b.cond]);
          this.save.replay = b.chapter;
          this.save.flags.day_boss_run = dayKey(Date.now());
          this.loadRoom(arena.id, arena.spawns.left ? 'left' : 'start');
          this.toast(`The day's boss: ${b.name}, under ${b.condName}. Fell it for a legendary piece.`);
          this.persist();
          break;
        }
      } };
      // From here every exit goes home, once whoever asked for it has been met.
      // (The ring's other trials are begun where he is, a line said first: they go home too.)
      const home = !!post && (posts.RING.includes(post) || (post === 'proving' || post === 'wilds') && postState(this.save, post) === 'kept');
      if (post) this.toPost(post, start); else start();
      if (home) this.homeward = 1;
    };
    this.time.delayedCall(450, () => tryStart(40));
  }

  /** To a post of the Rest: a kept one starts at once, one still asking has its scene first (game/postScenes.ts). */
  toPost(id: PostId, start: () => void) { if (postState(this.save, id) === 'asked') void askAt(this, id, start); else start(); }
  /** Leave the journey (saved where it stands, or at `spawn` of this room) for the Watch or the Horde; both come back to it. */
  enterWatch(spawn?: string) { this.leaveFor('watch', spawn); }
  enterHorde(spawn?: string) { this.leaveFor('horde', spawn); }
  /** The first round of the Trial, from its scene at the ring. */
  ring() { startTraining(1); }
  private leaveFor(mode: 'watch' | 'horde', spawn?: string) {
    this.homeward = 0;
    // Back at this post, or on the ground he stood on when the menu was opened.
    if (spawn && this.room.spawns[spawn]) { this.save.spawn = spawn; stood = null; }
    else stood = !this.gateClosed && this.player.onGround && !this.player.dead ? { room: this.room.id, x: this.player.x, feet: this.player.feet, face: this.player.face, clock: this.save.playtime } : null;
    this.persist();
    // The HUD stays until the mode is in: this World goes on drawing it while the chunk loads.
    void ensureScene(this.game, mode).then(() => {
      if (!this.scene.isActive()) return;
      // A scene that ends by going there takes its bars with it.
      if (G.inCutscene) { G.inCutscene = false; G.ui.cinematicBars(false); }
      this.scene.stop('hud');
      void startScene(this, mode, { from: 'world' });
    }).catch(() => { G.inCutscene = false; G.ui.cinematicBars(false); this.tweens.killTweensOf(this); this.night = 0; this.toast('That could not be loaded. Try again when you are connected.'); });
  }

  /** Back from the Watch or the Horde where he stood, if that ground is still there and clear; else he is at the door. */
  private standAgain(at: NonNullable<typeof stood>) {
    const g = this.classic, row = Math.round(at.feet / TILE), y = row * TILE;
    // (Its clock tells this journey from another slot's: it stands still while he is away.)
    if (at.room !== this.room.id || at.clock !== this.save.playtime || Math.abs(y - at.feet) > 3 || !(g.solidAt(at.x, y + 4) || this.tileAt(Math.floor(at.x / TILE), row) === T.OneWay) || g.solidAt(at.x, y - 8) || g.solidAt(at.x, y - 24)) return;
    this.player.placeAt(at.x, y, at.face); this.player.grantInvuln(1.5);
    this.cameras.main.centerOn(this.player.x, this.player.feet - 24);
  }

  /** A run begun on the home screen goes back there when it is left, or if the card it opened is put away. */
  private homeward = 0;
  private homeAgain(dt: number) {
    if (this.room.id === 'trial_arena' || isWild(this.room.id) || this.transitioning || G.inCutscene) { this.homeward = 1; return; }
    this.homeward -= dt;
    if (this.homeward <= 0) this.quitToTitle();
  }

  quitToTitle() {
    this.homeward = 0;
    this.persist();
    this.scene.stop('hud');
    this.scene.start('title');
  }
  bossBar(name: string | null, sub = '') { this.hud.bossBar(name, sub); }

  // ---------------------------------------------------------------- stats and loot

  /** Elior's stats from the save, as the original derives them (level, stat points, skills, gear). */
  refreshStats() {
    for (const t of syncArcher(this.save)) if (t !== 'standard') this.hud?.toast(`New arrows for Tirzah: ${t[0].toUpperCase() + t.slice(1)} (Down + Sub to nock them)`);
    this.herFor = null;
    const d = stats(this.save);
    // The Psalms that are numbers (the Banner and the Cleansing strengthen the Echoes; the other heroes copy those).
    psalmStats(this.save, d);
    this.setEliorStats(d);
    this.legends?.refresh();
  }
  /** New stats for Elior (G.d's setter); the player takes the fighting hero's limits. */
  setEliorStats(d: Derived) {
    this.eliorD = d;
    const cur = this.d;
    if (this.player) { this.player.maxHp = cur.maxHp; this.player.maxCe = cur.maxCe; this.player.hp = Math.min(this.player.hp, cur.maxHp); }
  }

  /** A chest's loot, as the original's world.collect gives it. */
  collect(l: Loot) {
    const s = this.save;
    if (collectWild(this, l)) return;
    if (l.silver) {
      s.silver += l.silver;
      this.floatText(this.player.x + 10, this.player.feet - 40, `+${num(l.silver)}`, '#e8e2d0');
    } else if (l.mat) {
      addMaterial(s, l.mat, l.n ?? 1);
      this.toast(`${ITEMS[l.mat]?.name ?? l.mat}${(l.n ?? 1) > 1 ? ' ×' + l.n : ''}`);
    } else if (l.item && ITEMS[l.item]) {
      const base = ITEMS[l.item];
      if (base.slot === 'key') {
        const spare = l.item.startsWith('psalter_') && !s.keyItems.includes(l.item) && slots(s) >= MAX_SLOTS;
        if (!s.keyItems.includes(l.item)) s.keyItems.push(l.item);
        this.toast(base.name);
        if (spare) this.pieceUnder(this.player.x, this.player.feet - 12, 2600);
        return;
      }
      const it = makeItem(l.item, (l.rarity ?? base.rarity) as Rarity);
      it.isNew = true;
      if (l.power) it.lootPower = l.power;
      if (l.legend && LEGENDS[l.legend]) it.legend = l.legend;
      if (l.perk && PERKS[l.perk]) it.perk = l.perk;
      s.inventory.push(it);
      this.legends?.refresh();
      const hers = (ARCHER_SLOTS as string[]).includes(base.slot);
      this.toast(`${base.name}${hers ? ' for Tirzah' : ''}, in your pack`);
    }
  }

  // ---------------------------------------------------------------- purification

  /** A beaten elite kneels in the Veil's grip; holding interact beside it cleanses it (the original's world.ts). */
  private updatePurify(dt: number): Enemy | null {
    const p = this.player;
    let target: Enemy | null = null;
    if (!p.dead && !G.inCutscene) {
      for (const e of this.classic.ents) {
        if (e instanceof Enemy && e.awaitingPurify && !e.remove && Math.abs(e.x - p.x) < 70 && Math.abs(e.y - p.feet) < 50) target = e;
      }
    }
    if (!target) { this.purifyHold = 0; return null; }
    if (this.controls.down('interact') || this.controls.down('up')) {
      this.purifyHold += dt;
      if (Math.random() < dt * 40) fx.spawn(PK.Mote, target.cx + Phaser.Math.FloatBetween(-14, 14), target.cy + Phaser.Math.FloatBetween(-14, 14), (p.x - target.x) * 0.8, -20, 0.5, 6, 1, '#ffe6a8');
      if (this.purifyHold >= 1.1) { this.purifyHold = 0; this.purify(target); }
    } else this.purifyHold = Math.max(0, this.purifyHold - dt * 2);
    return target;
  }

  /** The Veil burns away: the elite's battle-imprint is cleansed into an Echo (raised when the Echo port lands). */
  private purify(e: Enemy) {
    if (this.classic.storyEnabled) { void this.classic.story.purify(e); return; }
    const s = this.save;
    const species = ({ archer: 'archer', brute: 'brute', bulwark: 'bulwark', knight: 'knight', lion: 'lion' } as Record<string, string>)[e.kind] ?? 'sentinel';
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 160, () => { fx.veilBurst(e.cx, e.cy, 10, 1.2); fx.holyBurst(e.cx, e.cy, 8, 0.8); });
    this.time.delayedCall(1000, () => {
      fx.column(e.x, e.y, 70, 320, '#fff3c4', 2.0);
      fx.flash('#ffffff', 0.7);
      fx.ring(e.x, e.y - 2, 8, 120, '#ffe6a8', 0.8, 4, 0.3);
      this.shake(0.008, 300);
      e.remove = true;
    });
    if (e.elite) (s.defeated ??= []).includes(e.elite) || s.defeated.push(e.elite);
    const echo = absorbEcho(s, species, this.d);
    // The first purification, in the Covenant Chamber, is what opens the way on.
    if (e.elite === 'chamber_sentinel') { s.flags.chamber_done = true; s.flags.has_echo = true; }
    const sp = ECHO_SPECIES[species];
    this.time.delayedCall(1100, () => {
      const title = echo?.evolved ? 'ECHO EVOLVED' : echo?.created ? 'ECHO PURIFIED' : 'ECHO REINFORCED';
      this.banner(title, sp && echo ? `${sp.stages[echo.echo.stage].name} · ${sp.cls}` : 'An Echo stands with you');
      this.toast('Not a soul: a memory of its courage, cleansed of the Veil. Lead it from Echoes, in the menu.');
      this.giveXp(60, e.x, e.y - 30);
    });
    this.persist();
  }

  // ---------------------------------------------------------------- classic bosses

  /** Playing a finished chapter again (Chapters → Replay), in one of its rooms. */
  /** A fall in a boss's fight: after the third to the same boss, help is offered once (NEXT_PLAN E2). Bosses stay as
   * hard as the player chose unless they take it. */
  private fellToBoss() {
    const key = (this.boss as { key?: string } | null)?.key ?? (this.room.ents.find((e) => e.t === 'boss') as { k?: string } | undefined)?.k;
    if (!key || !(this.boss?.fighting || this.classic.bossActive) || this.room.id === 'trial_arena' || isWild(this.room.id)) return;
    const f = this.save.flags, n = Number(f[`falls_${key}`] ?? 0) + 1;
    f[`falls_${key}`] = n;
    if (n >= 3 && f[`heart_${key}`] === undefined) this.time.delayedCall(2600, () => this.offerHeart(key));
  }
  private offerHeart(key: string) {
    if (this.save.flags[`heart_${key}`] !== undefined || document.querySelector('[data-k=heart]')) return;
    const done = (v: 'yes' | 'no') => { this.save.flags[`heart_${key}`] = v; this.persist(); if (v === 'yes') this.toast('Take heart: it is lighter from your next rising.'); };
    ask('heart', 'Take heart', [`Three falls to the same foe. If you wish, it will strike ${Math.round((1 - HEART.dmg) * 100)}% lighter and have ${Math.round((1 - HEART.hp) * 100)}% less health until it falls.`, h('p', { class: 'dim' }, 'Only this boss. Nothing else changes, and no reward is lessened.')],
      [{ text: 'No, as it is', k: 'heart_no', go: () => done('no') }, { text: 'Take heart', k: 'heart_yes', gold: true, go: () => done('yes') }], () => done('no'), true);
  }

  /** Balm is sealed while a replay burns under Fasting. */
  get fasting() { return this.replaying && firesOn(this.save).includes('fasting'); }

  /** Before a replay: choose the Fire's conditions (none is an ordinary replay). */
  private chooseFire(n: number, roman: string, title: string, go: (on: FireId[]) => void) {
    const on = new Set<FireId>(firesOn(this.save)), best = sealOf(this.save, n);
    const parts = () => {
      const heat = heatOf([...on]), tier = tierOf(heat);
      const sum = h('span', { 'data-k': 'fire_sum' }, heat ? `Heat ${heat}. Refined ${TIER_NAME[tier]} if you finish it${tier > tierOf(best) ? ', a new seal: it pays' : ''}.` : 'No fire: an ordinary replay.');
      return { k: 'fire', title: 'The Refiner\'s Fire', sub: `Chapter ${roman}, ${title}. ${best ? `Sealed at heat ${best}, Refined ${TIER_NAME[tierOf(best)]}` : 'Not yet refined'}`,
        body: [h('p', null, 'Choose what the chapter is tried by. Fell its last boss to seal it; each seal pays once.'), h('div', { style: 'margin-top:8px' }, FIRES.map((f) => tickRow({ k: `fire_${f.id}`, name: f.name, says: f.says, side: `+${f.heat}`, on: on.has(f.id), go: () => { if (!on.delete(f.id)) on.add(f.id); page.draw(parts()); } })))],
        note: sum, foot: [button('Back', () => page.close(), { k: 'fire_back' }), primary(heat ? 'Enter the Fire' : 'Replay', () => { page.close(); go([...on]); }, { k: 'fire_go', auto: true })] };
    };
    const page = sheet(false, parts(), () => page.close(), 'fire');
  }

  get replaying() { return this.save.replay !== undefined && this.save.replay === chapterOf(this.room.id); }

  /** A classic boss on its mark, with the original's own health on Hard. */
  private spawnClassicBoss(k: ClassicBossKey, x: number, y: number) {
    const finishing = this.classic.storyEnabled && ({ golden_image: 'ch4_image_done', weigher: 'ch5_weigher_done', storm_prince: 'ch6_storm_done', persia_prince: 'ch6_prince_done' } as Record<string, string>)[k];
    if (!this.replaying && this.save.defeated?.includes(k) && (!finishing || this.save.flags[finishing])) return;
    const def = CLASSIC_BOSSES[k], b = def.make(x, y);
    this.classic.add(b);
    this.classic.boss = b;
    this.cboss = b;
    this.cbossKey = k;
  }

  /** Into the arena: the gate shuts and the boss rises (the Locust King's brood first). */
  private wakeClassic() {
    const k = this.cbossKey!, def = CLASSIC_BOSSES[k];
    if (def.boundary && !this.save.flags[`ch${def.chapter}_boundary_open`]) return;
    this.classic.bossActive = true;
    this.closeGate(true);
    this.player.body.setVelocityX(0);
    if (def.waves && !this.save.flags.brood_cleared) {
      this.brood = { i: -1, foes: [] };
      this.banner('THE BROOD AWAKENS', 'Hold until the cocoon opens');
      return;
    }
    this.raiseClassic();
  }

  private raiseClassic() {
    const b = this.cboss;
    if (!b || b.state !== 'dormant') return;
    if (this.cbossKey === 'locust_king') this.save.flags.king_hatched = true;
    // The boss's own intro runs as a short cutscene; its first blow ends it.
    G.inCutscene = true;
    this.hud.cinematicBars(true);
    b.awaken();
  }

  /** The brood's waves, one after another, then the cocoon opens. */
  private updateBrood() {
    const br = this.brood, k = this.cbossKey;
    if (!br || !k) return;
    if (br.foes.some((f) => !f.remove && !f.dying)) return;
    const waves = CLASSIC_BOSSES[k].waves!;
    if (++br.i < waves.length) {
      const y = this.cboss!.y;
      br.foes = waves[br.i].map(([kind, tx]) => this.classic.spawnEnemy(kind, tx * TILE, y));
      return;
    }
    this.brood = null;
    this.save.flags.brood_cleared = true;
    this.shake(0.012, 600);
    // A fast doorway/respawn must not let this room’s hatch awaken a new boss.
    const boss = this.cboss;
    this.time.delayedCall(600, () => { if (this.cboss === boss) this.raiseClassic(); });
  }

  /** What the boss bar shows: the Crown, or the classic boss. */
  get bossView(): BossView | null {
    if (this.boss) return this.boss;
    const b = this.cboss ?? this.classic.boss as ClassicBoss | null;
    if (!b) return null;
    const v = this.cbView;
    v.alive = !b.dying && !b.remove;
    v.state = b.state;
    v.hp = b.hp;
    v.maxHp = b.maxHp;
    v.ward = b.invuln > 0;
    v.phaseMarks = b.phaseMarks ?? [];
    v.poise = b.poise;
    v.maxPoise = b.maxPoise;
    return v;
  }
  private cbView: BossView = { alive: false, state: '', hp: 0, maxHp: 1, ward: false, phaseMarks: [], poise: 0, maxPoise: 1 };

  /** A classic boss down: the flags its story scene would set, the gate, and its experience. */
  onClassicBossDefeated(key: string) {
    const k = key as ClassicBossKey, def = CLASSIC_BOSSES[k];
    (this.save.defeated ??= []).includes(k) || this.save.defeated.push(k);
    this.save.flags[`defeated_${k}`] = true;
    for (const f of def?.flags ?? []) this.save.flags[f] = true;
    G.inCutscene = false;
    this.hud.cinematicBars(false);
    this.hud.bossBar(null);
    this.closeGate(false);
    this.banner('VICTORY', 'The way ahead is open');
    const lv = chapterCurve(def?.chapter ?? 1).level;
    this.time.delayedCall(1800, () => this.onFoeDied(Math.round(xpToNext(lv) * 0.6), (def?.chapter ?? 1) * 150, this.player.x, this.player.y));
    this.persist();
  }

  /** A Crown broken: the chapter is done, the gate opens, and its experience is Elior's. */
  onBossDefeated(key: string) {
    this.refined(key);
    if (this.classic.storyEnabled && this.boss) { this.save.flags[`defeated_${key}`] = true; const e = this.classic.entityFor(this.boss); if (e) this.classic.onBossDefeated(e as any); this.boss = null; return; }
    music.play('victory');
    const n = BOSS_CHAPTER[key as keyof typeof BOSS_CHAPTER];
    this.save.flags[`defeated_${key}`] = true;
    if (n) this.save.flags[`ch${n}_done`] = true;
    this.closeGate(false);
    this.boss = null;
    this.bossSpoils(key);
    const name = key === 'beast_monarch' ? 'Varkhos' : key === 'plague_monarch' ? 'Morvane' : 'Azkar';
    this.banner('THE CROWN IS BROKEN', `${name} has fallen · the road belongs to the living again`);
    const xp = n ? chapterCurve(n).clearXp ?? 10000 : 10000;
    this.time.delayedCall(2200, () => this.onFoeDied(xp, (n ?? 7) * 300, this.player.x, this.player.y));
    this.persist();
  }

  hitstop(sec: number) {
    // A heavier blow landing inside a light freeze extends it; a lighter one never shortens it.
    if (sec <= this.hitstopT) return;
    this.hitstopT = sec;
    this.physics.pause();
  }

  private nextShakeAt = 0;
  /**
   * The big moments only (a Phantom chain's Judgment Cross, a finishing blow,
   * an execution, Tirzah's finishing arrow): a real shake, a slow-motion beat
   * and a push in on the blow. Ordinary hits stay steady (shake() below).
   */
  finale(x: number, y: number, power = 1) {
    this.visuals?.screen.punch(power);
    this.flashLight(x, y, 200, '#fff1c4', 0.5);
    if (this.time.now < this.nextFinaleAt) return;
    this.nextFinaleAt = this.time.now + 700;
    const amount = 0.005 * power * shakeScale();
    if (amount) this.cameras.main.shake(200 + power * 60, amount);
    this.classic.slowmo(0.4 + power * 0.1, 0.3);
    const focus = { x, y };
    G.camera.zoomTarget = 1 + 0.22 * power; G.camera.focus = focus; G.camera.focusRate = 14;
    this.classic.after(0.5, () => { if (G.camera.focus === focus) { G.camera.focus = null; G.camera.focusRate = 8; } G.camera.zoomTarget = 1; });
  }
  private nextFinaleAt = 0;
  /** AUTO (game/autoBattle.ts): the hero fights on his or her own in the survival modes. */
  readonly auto = new AutoPilot();
  /** The survival modes (the Trial, Extreme, the Gauntlet, the Rush, the Daily Challenge) all run in the Trial's arena. */
  get autoAllowed() { return this.room?.id === 'trial_arena' && !this.player?.dead; }
  toggleAuto() {
    if (!this.auto.on && !this.autoAllowed) return false;
    const on = this.auto.toggle();
    this.toast(on ? 'AUTO on · the hero fights alone (P or the AUTO chip to take back)' : 'AUTO off');
    return true;
  }
  slowTime(sec: number, scale: number) { this.classic.slowmo(sec, scale); }
  cinematic(on: boolean) {
    // A boss's own entrance keeps its bars; the combo only lends them.
    if (G.inCutscene) return;
    this.hud.cinematicBars(on);
    G.camera.zoomTarget = on ? 1.14 : 1;
  }
  echoesFocus(f: FoeLike) { const e = this.classic.entityFor(f); if (e) for (const u of this.classic.squad.echoes) u.takeOver(e); }

  shake(intensity: number, ms: number) {
    // Ordinary impacts stay steady. Even major impacts cannot chain into
    // continuous shaking or move the camera by a large fraction of the phone.
    if (intensity < 0.007 || this.time.now < this.nextShakeAt) return;
    const amount = Math.min(0.002, intensity * 0.2) * shakeScale();
    if (!amount) return;
    this.nextShakeAt = this.time.now + 900;
    this.cameras.main.shake(Math.min(ms, 160), amount);
  }

  floatText(x: number, y: number, text: string, color: string, crit = false) {
    this.feedback.number(x, y, text, color, crit);
  }

  burst(x: number, y: number, kind: number, heavy = false, sheet?: 'vfx-impacts' | 'vfx-unshorn') { this.visuals.burst(x, y, kind, heavy, sheet); }
  cutIn() { if (settings.films !== 'off' && !G.inCutscene) this.hud.cutIn.show(this.player.hero, this.player.face, this.controls.device === 'touch', this.hud.worldH); }
  impactFrame(x: number, y: number, big: boolean) { this.visuals.impactFrame(x, y, big); }
  spark(x: number, y: number, color: number, n = 6) {
    this.feedback.spark(x, y, color, n);
  }

  /** Tirzah's share: her own levels, points and the abilities and arrows they open. */
  private archerXp(xp: number) {
    const s = this.save, before = archerLevel(s), levels = archerGainXp(s, xp);
    if (!levels) return;
    const a = s.archer!, her = this.player.hero === 'tirzah';
    this.refreshStats();
    if (her) {
      s.hp = this.player.hp = this.d.maxHp;
      G.ui.levelUp(levels);
      islandNotify(`TIRZAH ${a.level}`, '#a6efdc', 'stats', 2.8);
      islandRipple('#a6efdc');
    } else this.toast(`Tirzah reached level ${a.level} · her points wait in Menu → Tirzah`);
    for (const id of ARCHER_IDS) if (ARCHER[id].level > before && ARCHER[id].level <= a.level) this.classic.after(2.4, () => G.ui.toast(`Tirzah learned ${ARCHER[id].name}`, 'good'));
    if (before < MANTLE_LV && a.level >= MANTLE_LV) this.classic.after(3.2, () => G.ui.toast('Tirzah can take the Wings of the Morning (G / the Mantle button).', 'good'));
  }

  /** Where a drop is found: the hero in play's level, and the room's chapter. The Trial's arena counts by its round
   * and the Wilderness by the journey; neither is ever shallower than the furthest chapter reached. */
  gearDepth(): GearDepth {
    const id = this.room.id, reached = reachedChapter(this.save.flags);
    const arena = id === 'trial_arena', round = arena ? this.classic.story.ch3.rounds.round : 0, level = heroLevelOf(this.save, this.player?.hero);
    const chapter = arena ? Math.max(reached, trialChapter(round)) : isWild(id) ? reached : chapterOf(id);
    // The arena's foes grow by the round alone (might is 1 there), so its drops keep to the round's Power.
    return arena ? { level, chapter, cap: waveLootPower(level, Math.max(1, round)) } : { level, chapter };
  }

  gearDrop(elite: boolean): Loot {
    // Her share leans toward whoever is fighting.
    const share = this.player.hero === 'tirzah' ? 0.55 : 0.3, at = this.gearDepth();
    const l = rollPerk(Math.random() < share ? archerDrop(this.save, at.chapter, elite ? 'elite' : 'foe') : rollGear(elite ? 2 : 0, at), this.player.hero);
    // Elites often leave a legendary piece; an ordinary foe's piece rarely is one.
    return Math.random() < (elite ? LEGEND_CHANCE.elite : LEGEND_CHANCE.foe) ? legendary(this.save, l) : l;
  }

  /** A legendary piece falls: a pillar of light where it lies, a chime, a slow beat and its name. */
  legendDropped(x: number, y: number, l: Loot) {
    const lg = l.legend ? LEGENDS[l.legend] : undefined;
    if (!lg || !l.item || !ITEMS[l.item]) return;
    const feet = y + 20;
    fx.column(x, feet, 60, 280, lg.color, 2.4);
    fx.column(x, feet, 24, 320, '#ffffff', 1.8);
    fx.ring(x, feet, 6, 110, lg.color, 0.9, 3, 0.3);
    fx.holyBurst(x, y, 26, 1.5);
    this.flashLight(x, feet - 60, 280, lg.color, 1.6);
    this.playEffect('lootRare', { x });
    this.classic.after(0.3, () => this.playEffect('perfectChime', { x, pitch: 0.75 }));
    this.slowTime(0.9, 0.3);
    haptic('heavy');
    islandRipple(lg.color);
    // Its rank in the Codex, and what breaking this one down would do for it.
    this.banner(`${rankedName(this.save, l.legend!).toUpperCase()}`, `${ITEMS[l.item].name}. ${lg.desc}\n${teachLine(this.save, l)}`);
  }

  /** A hidden room's cache opened (game/secrets.ts): what it kept goes straight to the pack, once in a cycle. A keepsake
   * or a Page already his from the one before is not told as new: the room's silver and materials are its pay then. */
  secretOpened(chest: string, x: number, y: number) {
    const s = secretByChest(chest);
    if (!s || !findSecret(this.save, s.id)) return;
    const n = secretCount(this.save, s.ch), of = secretsOf(s.ch).length, count = `Hidden room ${n} of ${of} in this chapter`;
    const spare = slots(this.save) >= MAX_SLOTS;
    if (s.item && this.save.keyItems.includes(s.item)) this.banner('A HIDDEN ROOM', `${count}. What it kept is yours already.`);
    else if (s.item) {
      this.collect({ item: s.item });
      const k = KEEPSAKES.find((q) => q.id === s.item);
      if (k) this.banner(k.name.toUpperCase(), `${count}. It has a place in Remnant's Rest.`);
      else this.banner('A PSALTER PAGE', spare ? count : `${count}. One more Psalm can be worn.`);
    }
    if (s.gift === 'legend') { this.banner('A HIDDEN ROOM', count); this.pieceUnder(x, y - 12, 2600); }
    this.persist();
  }
  /** A legendary piece for the hero in play, shown after `delay` ms: a hidden room's cache, and whatever Psalter Page is
   * found with every Psalm slot open already, which would change nothing by itself. */
  private pieceUnder(x: number, y: number, delay: number) {
    const at = this.gearDepth(), hers = this.player.hero === 'tirzah';
    const l = rollPerk(legendary(this.save, hers ? archerDrop(this.save, at.chapter, 'boss') : rollGear(3, at)), this.player.hero);
    this.collect(l);
    this.time.delayedCall(delay, () => { if (this.player) this.legendDropped(x, y, l); });
  }

  /** The chapter's last boss, fallen under the Fire: the chapter is refined. (A Crown's fall reaches here by its own
   * name from onBossDefeated, and an older boss's from its spoils; once per fall.) */
  private refinedAt = -1;
  /** The last seal's outcome (tests read whether it paid). */
  lastRefined: ReturnType<typeof refine> = null;
  private refined(key: string) {
    if (!this.replaying || FINAL_BOSS[this.save.replay!] !== key || this.time.now - this.refinedAt < 4000) return;
    this.refinedAt = this.time.now;
    if (dayBossFell(this.save, key, Date.now(), valorTrack.state.clean)) {
      const medal = this.save.flags.day_boss_medal === dayKey(Date.now());
      this.time.delayedCall(4200, () => this.toast(medal ? 'The day\'s boss has fallen, and you were not touched: the day\'s medal is yours.' : 'The day\'s boss has fallen.'));
    }
    const r = refine(this.save, this.save.replay!);
    this.lastRefined = r;
    if (r) dayCount(this.save, 'fire_clears');
    if (r) this.time.delayedCall(2600, () => { this.banner(`REFINED ${TIER_NAME[r.tier]}`, `Heat ${r.heat} · ${r.first ? r.gifts.join(' · ') : 'this seal was already yours'}`); });
  }

  bossSpoils(key = this.room.id) {
    dayCount(this.save, 'boss_falls');
    this.refined(key);
    // Every boss always leaves a legendary piece, for whoever is fighting (now and then the other hero's): once a
    // boss on the journey, every time in the Trial's arena. The boss rush leaves no loot.
    const lg = `lg_spoils_${key}`, trial = this.room.id === 'trial_arena';
    if (!this.classic.rushing && (trial || !this.save.flags[lg])) {
      if (!trial) this.save.flags[lg] = true;
      const hers = this.player.hero === 'tirzah' ? Math.random() < 0.7 : Math.random() < 0.3;
      const at = this.gearDepth();
      const l = rollPerk(legendary(this.save, hers ? archerDrop(this.save, at.chapter, 'boss') : rollGear(3, at)), this.player.hero);
      this.collect(l);
      this.time.delayedCall(3400, () => { if (this.player) this.legendDropped(this.player.x, this.player.feet - 20, l); });
    }
    // Once a boss, like its other rewards.
    const flag = `tz_spoils_${key}`;
    if (this.save.flags[flag]) return;
    this.save.flags[flag] = true;
    this.collect(rollPerk(archerDrop(this.save, this.gearDepth().chapter, 'boss'), 'tirzah'));
    // Each boss leaves its Psalm; two also leave a Psalter Page.
    const full = slots(this.save) >= MAX_SLOTS, g = grantForBoss(this.save, key);
    if (g.psalm) this.time.delayedCall(1200, () => this.hud.banner(g.psalm!.name.toUpperCase(), `${g.psalm!.desc} · Menu → Psalms`));
    if (g.page) {
      this.toast(full ? 'A Psalter Page · every Psalm slot is open already, and a legendary piece lay under it' : 'A Psalter Page · one more Psalm can be worn');
      // After the boss's own piece and the Psalm have had their banners.
      if (full) this.pieceUnder(this.player.x, this.player.feet - 20, 6800);
    }
    // Two of her keepsakes are won, once, from particular foes.
    const keep = key && ARCHER_KEEPSAKES[key];
    if (keep && !this.save.inventory.some((i) => i.id === keep)) this.collect({ item: keep });
  }

  /** The partner pulls the player up once a room (WorldApi). */
  partnerRevive() { return (this.partner?.revive() ?? false) || wildRevive(this); }
  turnFall() { return wildRevive(this); }

  onFoeDied(xp: number, silver: number, x: number, y: number, eliteId?: string, foe?: Enemy) {
    this.partner?.onKill();
    if (eliteId) this.objective(eliteId);
    this.save.kills++;
    this.save.silver += silver;
    this.giveXp(xp, x, y);
    wildFoeDied(this, x, y, !!eliteId, foe);
  }

  giveXp(xp: number, x = this.player.x, y = this.player.y) {
    const s = this.save;
    const lvBefore = s.level;
    // The hero fighting earns it all; the one waiting earns half. Story XP catches each up to the chapter's
    // arrival level by their own level; the Trial pays by its own rules.
    const her = this.player.hero === 'tirzah', catchUp = (lv: number) => this.room.id !== 'trial_arena' ? catchUpXp(lv, chapterOf(this.room.id)) : 1;
    // Uri and Barak, fighting, earn their own share too (three times over while behind Elior).
    const kh = this.player.hero;
    if (kh === 'uri' || kh === 'barak') {
      const ups = kitGainXp(s, kh, xp);
      if (ups) { const k = kitOf(s, kh); this.refreshStats(); this.player.hp = s.hp = Math.min(this.d.maxHp, s.hp); this.toast(`${KIT_NAME[kh]} reached level ${k.level} · his points wait in the menu`); islandNotify(`${KIT_NAME[kh].toUpperCase()} ${k.level}`, KIT_COLOR[kh], 'stats', 2.8); }
    }
    const hisXp = Math.round(xp * catchUp(s.level) * (her ? 0.5 : 1)), herXp = Math.round(xp * catchUp(archerLevel(s)) * (her ? 1 : 0.5));
    this.archerXp(herXp);
    xp = hisXp;
    const levels = gainXp(s, xp);
    fx.number(this.player.x, this.player.y - 56, `+${num(her ? herXp : xp)} XP`, false, '#cfe6ff');
    if (levels > 0) {
      const slotsBefore = G.d.echoSlots;
      this.refreshStats();
      this.classic.playerView.styleKey = '';
      if (her) this.toast(`Elior reached level ${s.level} · his points wait in Menu → Elior`);
      else {
        s.hp = G.d.maxHp;
        G.ui.levelUp(levels);
        islandNotify(`LEVEL ${s.level}`, '#f6dea0', 'stats', 2.8);
        islandRipple('#ffd27a');
      }
      for (const ec of this.classic.echoes) ec.refreshStats();
      // New finishers and power tiers announce themselves.
      const fins = FINISHERS.filter((f) => f.level > lvBefore && f.level <= s.level && f.level > 1);
      fins.forEach((f, i) => this.classic.after(2.2 + i * 1.2, () => G.ui.toast(`New finisher: ${f.name} — ${f.desc}`, 'good')));
      if (lvBefore < SOVEREIGN_LV && s.level >= SOVEREIGN_LV) {
        this.classic.after(3.4, () => {
          G.ui.banner('SOVEREIGN OF THE REMNANT', 'Phantom Step costs nothing · ordinary blows cannot stagger you · the fallen rise to serve', 'ability');
          sfx('arise');
          fx.column(this.player.x, this.player.y, 60, 420, '#9a6aff', 2);
          fx.flash('#c9a8ff', 0.5);
        });
      } else if (powerTier(s.level) > powerTier(lvBefore)) {
        this.classic.after(2.6, () => G.ui.toast('Your strikes grow heavier and brighter.', 'good'));
      }
      // The Shadow Mantle wakes at 25 and deepens at 50, 75 and 100.
      if (lvBefore < MANTLE_LV && s.level >= MANTLE_LV) announceMantle(3.6);
      else if (lvBefore >= MANTLE_LV && mantleTier(s.level) > mantleTier(lvBefore)) {
        this.classic.after(3, () => G.ui.toast(`Your Shadow Mantle deepens: ${mantlePerks()}.`, 'good'));
      }
      if (G.d.echoSlots > slotsBefore) {
        // A wider covenant: bring benched Echoes into the line automatically.
        for (const e of s.echoes) {
          if (s.active.length >= G.d.echoSlots) break;
          if (!s.active.includes(e.uid)) s.active.push(e.uid);
        }
        this.classic.after(1.4, () => {
          G.ui.toast(`Your covenant widens: ${G.d.echoSlots} Echoes may now fight beside you.`, 'good');
          if (s.flags.army_out === true) this.classic.summonEchoes();
        });
      }
    }
  }
}
