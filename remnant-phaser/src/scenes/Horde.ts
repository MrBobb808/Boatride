// The Horde (POLISH_PLAN §13): a top-down survival mode in endless stages. The horde comes from every side; the
// hero's weapons strike on their own while the player moves, dashes, calls a skill, transforms and switches heroes.
// Each level-up offers one of three upgrades; each stage ends with a monarch; each stage after is harder. What a
// run earns (silver, XP, the monarchs' gear) goes back to the journey's save.
import '../../../remnant/src/ui/styles.css';
import '../../../remnant/src/ui/kit.css';
import Phaser from 'phaser';
import { installRecorded } from '../game/recorded';
import { loadSave, newSave, writeSave, gainXp, stats, type PhaserSave } from '../game/save';
import { settleDay } from '../game/day';
import { dayTold } from '../game/posts';
import { shareButton } from '../../../remnant/src/ui/share';
import { BOARD, MUTATORS, NIGHT_STAGES, NIGHT_BONUS, SALLY_TIMES, SALLY_STAGES, SALLY_BONUS, FOLK, hordeOf, rank, costOf, buy, boardBonus, activeMuts, mutsOpen, toggleMut, mutBonus, embersFor, MUT_OPEN, dayHorde, dayRunUsed, recordDayRun, DAY_EMBERS, DEEDS, tally, deedDone, startRelic, chooseStart, bankEvents, caravanEmbers, OPENS, RAISED, earlyGift, mutsHad, raiseStandards, roadsOn, standardsOf, startOpen, type MutId, type BoardId, type HordeMode } from '../game/horde/board';
import { archerStats, archerGainXp, archerDrop, newArcher, heroLevelOf } from '../game/archer';
import { makeItem, type Derived } from '../../../remnant/src/game/state';
import { ITEMS, type Rarity } from '../../../remnant/src/game/data';
import { rollGear } from '../../../remnant/src/game/loot';
import { rollPerk } from '../game/gearPerks';
import { legendary, LEGENDS, setLegendWearer } from '../../../remnant/src/game/legendary';
import { rankedName, teachLine } from '../../../remnant/src/game/legendRanks';
import type { Loot } from '../../../remnant/src/game/tiles';
import { dpr } from '../game/screen';
import { music } from '../classic/shim/music';
import { sfx } from '../../../remnant/src/audio/audio';
import { haptic } from '../../../remnant/src/core/haptics';
import { input } from '../../../remnant/src/core/input';
import { settings, shakeScale } from '../classic/shim/settings';
import { smoothShake, frameFreeFollow, impact, type Tier } from '../game/feel';
import { BIOMES, BOSS_HP, BOSS_NAMES, FOES, HEROES, WEAPONS, EVOLUTIONS, PASSIVES, RELICS, RELIC_SLOTS, stageTime, stageHp, stageDmg, type Biome, type HeroId, type BossId, type LandId, type PassiveId, type WeaponId } from '../game/horde/defs';
import { Terrain, hordeTextures } from '../game/horde/ground';
import { Swarm, rimSheets, type Foe } from '../game/horde/foes';
import { HordeHero } from '../game/horde/hero';
import { Arsenal } from '../game/horde/weapons';
import { Shaman } from '../game/horde/shaman';
import { uriOf, uriStats, uriGainXp } from '../game/horde/uri';
import { kitOf, kitStats, kitGainXp } from '../game/heroKit';
import type { HordeBoss } from '../game/horde/boss';
import { monarch } from '../game/horde/monarchs';
import { Hazards } from '../game/horde/hazards';
import { Elites } from '../game/horde/elites';
import { Fall } from '../game/horde/fall';
import { GIFTS, GIFTS_MOST, GIFT_IDS, GIFT_LEVELS, Gleaner, GLEAN_HEAL, LAMP, STILL, TWO, type GiftId } from '../game/horde/gifts';
import { Streak, STREAK } from '../game/horde/streak';
import { pennants, standardsSection, SAYS } from '../game/horde/standards';
import { CutIn, InkBlows, blowTint } from '../game/inkBlows';
import { cardTile, kindMark, type Kind } from '../game/horde/cards';
import { Waves, FIELD } from '../game/horde/waves';
import { FieldLight } from '../game/horde/light';
import { Dangers, FLOOD } from '../game/horde/dangers';
import { RestGate, OPENING_T, CALM_T } from '../game/horde/gate';
import { roads, BOONS, BOON, type Road } from '../game/horde/roads';
import { landPicture } from '../game/horde/lands';
import { ccProps } from '../game/ccProps';
import { StageEvents } from '../game/horde/events';
import { Pickups, type DropKind } from '../game/horde/pickups';
import { cardsDue, firstCards } from '../game/firstCards';
import { HordeUI, type Act } from '../game/horde/ui';
import { h } from '../../../remnant/src/ui/dom';
import { ic, cells, button, primary, fold } from '../../../remnant/src/ui/kit';
import { sheet, offer, tickRow, head, resultPage } from '../../../remnant/src/ui/runPage';
import { calm, int, pct, count } from '../../../remnant/src/core/fmt';
import { READ } from '../game/hud/kit';
import { startScene } from '../game/scenes';
import { lateArt, finishLateArt } from '../game/lateArt';
import { calmMotion, filmReady, filmsOff, FilmShow, warmFilms } from '../game/ultimateFilm';
import type { UltimateId } from '../game/superChoice';

/** How much of the world the shorter side of the screen shows. */
const VIEW = 440;
/** Each hero's part: their own weapon, their skill, and what their transformation gives (damage, cooldowns, speed). */
const KIT: Record<HeroId, { name: string; weapon: WeaponId; skillCd: number; skillSfx: string; form: [number, number, number]; formName: string; formSub: string; formSfx: string; arrive: string }> = {
  elior: { name: 'Elior', weapon: 'blade', skillCd: 11, skillSfx: 'swordWord', form: [1.7, 0.7, 1.15], formName: 'SHADOW MANTLE', formSub: 'Heavier, faster blows · the fallen burst in shadow', formSfx: 'transform', arrive: 'Elior · the Covenant Blade' },
  tirzah: { name: 'Tirzah', weapon: 'bow', skillCd: 9, skillSfx: 'quiverMight', form: [1.4, 1, 1.2], formName: 'WINGS OF DAWN', formSub: 'Two more arrows · they pierce deeper', formSfx: 'wingsForm', arrive: 'Tirzah · the Dawn Bow' },
  uri: { name: 'Uri', weapon: 'flame', skillCd: 12, skillSfx: 'pillarFire', form: [1.5, 0.85, 1.1], formName: 'FUSION OF FLAME', formSub: 'Uri and the shaman are one · meteors and a ring of fire', formSfx: 'transform', arrive: 'Uri · the Hand of Flame, and his shaman' },
  barak: { name: 'Barak', weapon: 'spark', skillCd: 10, skillSfx: 'thunder', form: [1.4, 0.75, 1.35], formName: 'TEMPEST BEAST', formSub: 'Lightning claws · swifter · every bolt leaps twice more', formSfx: 'transform', arrive: 'Barak · Chain Lightning' },
};
const FORM_TIME = 14;
/** What the first four levels ask, so the first card is seconds away; the formula takes over from the fifth. */
const FIRST_LEVELS = [6, 11, 18, 27];
/** Far more of them come than once did, so each is worth less: a run should not pay the journey much more than it used to. */
const GEM = 0.7, COIN = 0.04;
/** The ring that rises round the hero as a stage begins: how many (the first stage, the rest), how far off, and how far apart in time. */
const OPENING = { first: 12, later: 10, near: 135, far: 175, every: 0.04 };

/** The picture on each choice's card, and on each step of the board. */
const PICTURE: Record<WeaponId | PassiveId, string> = { blade: 'sword', bow: 'bow', flame: 'ember', spark: 'arc', seraphs: 'core', pillar: 'pillar', lion: 'lion', chains: 'chains', hallowed: 'cross', crescent: 'recall', frost: 'frost',
  might: 'aggressive', swift: 'boot', haste: 'rush', reach: 'reach', vigor: 'heart', renewal: 'heal', magnet: 'recall', fortune: 'star', precision: 'target', plenty: 'plus', armor: 'shield' };
const KEPT: Record<BoardId, string> = { might: 'sword', vigor: 'heart', haste: 'gauntlet', reach: 'reach', redraw: 'recall', banish: 'defensive', headstart: 'jump' };

/** The film a Trinity shows, by the hero in play. */
const TRINITY_FILM: Record<HeroId, UltimateId> = { elior: 'army', tirzah: 'stars', uri: 'chariot', barak: 'thunder' };
type Choice = { kind: 'weapon'; id: WeaponId } | { kind: 'passive'; id: PassiveId } | { kind: 'boon'; id: 'heal' | 'silver' } | { kind: 'gift'; id: GiftId };
/** A choice's name for banishing. */
const key = (c: Choice) => `${c.kind}:${c.id}`;

export class Horde extends Phaser.Scene {
  save!: PhaserSave;
  private worldLayer!: Phaser.GameObjects.Layer;
  private uiLayer!: Phaser.GameObjects.Layer;
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  terrain!: Terrain;
  swarm!: Swarm;
  arsenal!: Arsenal;
  /** Uri's orc shaman, at his side while he fights. */
  shaman!: Shaman;
  private prayed = false;
  /** Barak's verse, once a run. */
  private starred = false;
  /** Levels Uri gained when the run was banked, for the last card. */
  private uriLevels = 0;
  private barakLevels = 0;
  hero!: HordeHero;
  pickups!: Pickups;
  ui!: HordeUI;
  boss: HordeBoss | null = null;
  /** What the monarch has marked on the ground (game/horde/hazards.ts). */
  hazards!: Hazards;
  /** The stage's one event (game/horde/events.ts), and the embers its caravans have added to the run. */
  event!: StageEvents;
  /** The stage's own elites, by name and nature (game/horde/elites.ts), and a monarch's fall (game/horde/fall.ts). */
  elites!: Elites;
  fallen!: Fall;
  /** For the checks: a monarch is there at once, with no coming. */
  fastEntrance = false;
  /** How often each monarch has been met in this run: only the first coming is the long one. */
  private met: Partial<Record<BossId, number>> = {};
  /** How far the view has drawn in on a coming monarch (0 to 1). */
  private cine = 0;
  /** The formations that come between (game/horde/waves.ts). */
  waves!: Waves;
  /** The dark and the lamps (game/horde/light.ts), and what the land does of itself (game/horde/dangers.ts). */
  light!: FieldLight;
  dangers!: Dangers;
  /** The gate of the Rest, as a run begins and as one is held (game/horde/gate.ts). */
  gate!: RestGate;
  /** Where this run was begun from: Leave goes back there. */
  from: 'title' | 'world' = 'title';
  /** Seconds left before the first ring rises, while he stands at the gate. */
  private openT = 0;
  /** The lands crossed in this run, the one ahead when a road was chosen, and the people brought in so far. */
  crossed: LandId[] = [];
  nextLand: Biome | null = null;
  folk = 0;
  /** What a shard is worth on this land's ground. */
  private rich = 1;
  private giftRelic = false;
  /** Seconds the field has run (it holds with it), and how long the hero is still chilled. */
  clock = 0;
  private chillT = 0;
  private eventEmbers = 0;
  private deedNews: string[] = [];
  /** The next card is a gift, not a level: its title. */
  private giftName = '';
  /** The run's gifts (game/horde/gifts.ts), those still to be offered, and what two of them count: gems, and seconds stood still. */
  gifts = new Set<GiftId>();
  private giftsDue = 0;
  private gleaner = new Gleaner();
  gleaned = 0;
  private stillT = 0;
  private get stood() { return this.gifts.has('still') && this.stillT >= STILL.after; }
  private stillRing!: Phaser.GameObjects.Image;
  private get switchCd() { return 5 * (this.gifts.has('two') ? TWO.cd : 1); }
  /** The streak, and the eyes and the ink of a transformation. */
  readonly streak = new Streak(this);
  private cutIn!: CutIn;
  private ink!: InkBlows;
  /** The film a Trinity would show, being fetched or ready; whether one has been seen whole this run. */
  private filmFor: UltimateId | '' = '';
  private filmT = 0;
  private filmed = false;
  /** The least of his health this stage, as a fraction; and the standards this run has raised. */
  private least = 1;
  private raised: string[] = [];
  /** AUTO did the walking this frame. */
  steered = false;
  /** A card is open: the field holds still. */
  overlay: (() => void) | null = null;
  /** The device last used (the stick's resting ring shows only for touch). */
  touch = false;

  stage = 1;
  stageT = 0;
  biome: Biome = BIOMES[0];
  hp = 100;
  maxHp = 100;
  level = 1;
  xp = 0;
  kills = 0;
  /** What the run has earned so far, banked when it ends. */
  silver = 0;
  gemXp = 0;
  loot: Loot[] = [];
  passives: Record<PassiveId, number> = { might: 0, swift: 0, haste: 0, reach: 0, vigor: 0, renewal: 0, magnet: 0, fortune: 0, precision: 0, plenty: 0, armor: 0 };
  /** Each hero's transformation gauge (their own kills fill it); all three full opens the Trinity. */
  gauges: Record<HeroId, number> = { elior: 0, tirzah: 0, uri: 0, barak: 0 };
  get gauge() { return this.gauges[this.heroId]; }
  set gauge(v: number) { this.gauges[this.heroId] = v; }
  /** Run aids for the level-up cards: redraws, and choices struck from the run. */
  rerolls = 3;
  banishes = 3;
  banned = new Set<string>();
  /** Until when (scene seconds) a switch lands as a tag combo; and the counts, for the checks. */
  private tagUntil = 0;
  tags = 0;
  trinities = 0;
  evolutions = 0;
  formT = 0;
  private formUses = 0;
  private cds: Record<Act, number> = { dash: 0, skill: 0, form: 0, switch: 0 };
  /** The arrival pose of a blink, and the seconds a Phantom chain holds the stick. */
  private dashT = 0;
  private lockT = 0;
  private impactCd = 0;
  private baseZoom = 1;
  private invuln = 0;
  private spawnT = 0;
  /** How many of the stage's first ring have risen. */
  private risen = 0;
  private eliteT = 30;
  private pendingLevels = 0;
  /** The stage's monarch has fallen: the field is quiet until the next stage begins. */
  private cleared = false;
  private dead = false;
  private banked = false;
  private dayNews: string[] = [];
  /** The board's gifts and the run's chosen hardships (game/horde/board.ts). */
  private bb = boardBonus(undefined);
  private muts: MutId[] = [];
  private night = false;
  private sally = false;
  private firstRun = false;
  private held = false;
  private embersWon = 0;
  /** Today's Horde: the date's hardship, one ranked run (board.ts dayHorde). */
  private daily = false;
  private dayFirst = false;
  private slow = 1;
  private slowT = 0;
  /** Foe speed scale (a frost relic or a monarch's death can hold them). */
  foeSpeed = 1;
  private heroD!: Record<HeroId, Derived>;
  /** Run-start strength (the strongest of the four, as the run's health is), which the stages' foes are measured against. */
  private runPower = 1;
  private nums: { t: Phaser.GameObjects.Text; life: number; vy: number }[] = [];
  private numT = 0;
  private hpBar!: Phaser.GameObjects.Graphics;

  constructor() { super('horde'); }

  // ---------------------------------------------------------------- the derived numbers

  get heroId(): HeroId { return this.hero.hero; }
  private get d() { return this.heroD[this.heroId]; }
  /** A hero's strength from the journey: its attack, compressed so a strong save is strong but never untouchable. */
  private power(id: HeroId) { return Math.pow(Math.max(1, this.heroD[id].atk / 10), 0.8); }
  get dmgMult() { return this.power(this.heroId) * (1 + 0.12 * this.passives.might) * this.bb.dmg * (this.formT > 0 ? KIT[this.heroId].form[0] : 1) * (this.stood ? STILL.more : 1); }
  get cdMult() { return (1 - 0.08 * this.passives.haste) * this.bb.cd * (this.formT > 0 ? KIT[this.heroId].form[1] : 1); }
  get areaMult() { return (1 + 0.12 * this.passives.reach) * (this.stood ? STILL.more : 1); }
  get plenty() { return this.passives.plenty; }
  private get speed() { return 96 * (this.chillT > 0 ? 0.55 : 1) * (this.dangers.wet(this.hero.x, this.hero.y) ? FLOOD.slow : 1) * (1 + 0.08 * this.passives.swift) * (this.formT > 0 ? KIT[this.heroId].form[2] : 1); }
  private get crit() { return Math.min(0.6, this.d.crit + 0.06 * this.passives.precision); }
  /** His own reduction counts for little here; the Ward line past his tree counts whole (state.ts HONE_IDS). */
  private get armor() { return 1 - (1 - Math.min(0.65, 0.08 * this.passives.armor + Math.min(0.3, this.d.dr * 0.5))) * this.d.ward; }
  private get reach() { return 42 * (1 + 0.4 * this.passives.magnet) * this.bb.reach; }
  private get fortune() { return 1 + 0.15 * this.passives.fortune; }
  private get xpNext() { return FIRST_LEVELS[this.level - 1] ?? 5 + this.level * 6 + Math.floor(Math.pow(this.level, 1.6)); }
  private baseMaxHp() { return Math.round((60 + Math.max(...HEROES.map((h) => this.heroD[h].maxHp)) * 0.4) * (1 + 0.2 * this.passives.vigor) * this.bb.hp * (this.muts.includes('frail') ? 0.7 : 1)); }

  /** Adds a game object to the world (seen by the zoomed camera) or the UI (seen by the screen camera). */
  wl<T extends Phaser.GameObjects.GameObject>(o: T): T { this.worldLayer.add(o); return o; }
  ul<T extends Phaser.GameObjects.GameObject>(o: T): T { this.uiLayer.add(o); return o; }

  // ---------------------------------------------------------------- setting up

  /** Phaser keeps the scene between runs, so where it was begun from is told afresh each time. */
  init(data?: { from?: 'title' | 'world' }) { this.from = data?.from ?? 'title'; }

  /** The sheets the home screen did not wait for, when this scene comes before they are in (NEXT_PLAN A3). */
  preload() { lateArt(this); ccProps(this); }

  create() {
    finishLateArt(this);
    installRecorded();
    this.save = (loadSave() as PhaserSave | null) ?? (newSave(false) as PhaserSave);
    if (!this.save.archer) this.save.archer = newArcher(this.save);
    // A monarch's legendary spoil carries the powers of the hero fighting (Uri's or Barak's in Elior's kinds of gear).
    setLegendWearer(() => this.hero?.hero ?? 'elior');
    const eliorD = stats(this.save);
    this.heroD = { elior: eliorD, tirzah: archerStats(this.save, eliorD), uri: uriStats(this.save, eliorD), barak: kitStats(this.save, 'barak', eliorD) };
    this.runPower = Math.max(...HEROES.map((h) => this.power(h)));
    const hs = hordeOf(this.save);
    this.bb = boardBonus(hs); this.muts = activeMuts(hs); this.night = this.sally = false; this.daily = false; this.held = false; this.embersWon = 0; this.firstRun = hs.runs === 0;
    this.reset();
    // A run left while the field was held (under a film) must not leave the next one's clock stopped.
    this.time.paused = false; this.tweens.resumeAll();
    hordeTextures(this);
    this.worldLayer = this.add.layer();
    this.uiLayer = this.add.layer().setDepth(10);
    this.cameras.main.setBackgroundColor('#07060a');
    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.cameras.main.ignore(this.uiLayer);
    this.uiCam.ignore(this.worldLayer);
    this.terrain = new Terrain(this, this.worldLayer);
    this.swarm = new Swarm(this);
    this.pickups = new Pickups(this);
    this.hazards = new Hazards(this);
    this.event = new StageEvents(this);
    this.waves = new Waves(this);
    this.light = new FieldLight(this);
    this.light.veil = this.muts.includes('moonless') ? 0.6 : 1;
    this.dangers = new Dangers(this);
    this.gate = new RestGate(this);
    this.elites = new Elites(this);
    this.stillRing = this.wl(this.add.image(0, 0, 'hz-ring').setVisible(false).setTint(0xfff0b8).setBlendMode(Phaser.BlendModes.ADD).setDepth(-28500));
    this.fallen = new Fall(this);
    this.cutIn = new CutIn(this, 4, (o) => this.ul(o)); this.ink = new InkBlows(this, -28200, 2, (o) => this.wl(o));
    this.event.seed = `run:${Math.random()}`;
    // The scene object outlives a run left mid-fight.
    this.boss = null;
    this.hero = new HordeHero(this, (o) => this.wl(o), eliorD.family);
    const start = this.save.playableHero;
    this.hero.hero = start === 'tirzah' || start === 'uri' || start === 'barak' ? start : 'elior';
    this.arsenal = new Arsenal(this);
    this.shaman = new Shaman(this);
    this.hpBar = this.wl(this.add.graphics());
    // The scene object outlives a run: the last visit's numbers were destroyed with it.
    this.nums = [];
    for (let i = 0; i < 28; i++) this.nums.push({ t: this.wl(this.add.text(0, 0, '', { fontFamily: READ, fontSize: '22px', color: '#ffffff', stroke: '#07060a', strokeThickness: 4 }).setOrigin(0.5).setScale(0.36).setVisible(false)), life: 0, vy: 0 });
    this.ui = new HordeUI(this);
    this.cameras.main.startFollow(this.hero.sprite, true, 0.18, 0.18, 0, 12);
    // Told once the camera has moved for this frame and before anything is drawn.
    this.cameras.main.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, (cam: Phaser.Cameras.Scene2D.Camera) => this.terrain.lay(cam.worldView));
    // The same follow at 60 and 120 Hz, and a shake that rolls and settles (game/feel.ts).
    frameFreeFollow(this, 0.18, 0.18);
    smoothShake(this);
    this.fit();
    this.scale.on('resize', this.fit, this);
    this.input.on('pointerdown', () => { this.touch = true; });
    this.input.keyboard?.on('keydown', () => { this.touch = false; });
    const onHide = () => { if (document.hidden && !this.overlay && !this.dead) this.openPause(); };
    document.addEventListener('visibilitychange', onHide);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.fit, this);
      document.removeEventListener('visibilitychange', onHide);
      this.ui.destroy();
      this.overlay?.();
      this.overlay = null;
    });
    this.arsenal.raise('blade'); this.arsenal.raise('bow'); this.arsenal.raise('flame'); this.arsenal.raise('spark');
    // A run begun as Uri brings his shaman from the start.
    this.shaman.show(this.heroId === 'uri');
    this.startStage(1);
    // The first run is a Sally, begun at once. From the second on, the board, the hardships and the kind of run are
    // chosen at the camp before the first foe. (?nocamp: straight into the endless stages, for the checks.)
    const open = () => {
      if (new URLSearchParams(location.search).has('nocamp')) this.pendingLevels += this.bb.levels;
      else if (hs.runs > 0) this.openCamp();
      else { hs.mode = 'sally'; this.setOut('sally'); }
    };
    // The first time: what to do, what grows and what ends it (game/firstCards.ts), before the first foe.
    if (cardsDue(this.save, 'horde')) {
      this.pauseField(true);
      this.overlay = firstCards(this.save, 'horde', () => { this.overlay = null; this.pauseField(false); open(); });
      writeSave(this.save);
    } else open();
    if (new URLSearchParams(location.search).has('debug')) (window as unknown as { __remnant: Record<string, unknown> }).__remnant = { ...((window as unknown as { __remnant?: Record<string, unknown> }).__remnant ?? {}), game: this.game, horde: this };
  }

  private reset() {
    this.stage = 1; this.stageT = 0; this.level = 1; this.xp = 0; this.kills = 0; this.silver = 0; this.gemXp = 0; this.loot = [];
    for (const k of Object.keys(this.passives) as PassiveId[]) this.passives[k] = 0;
    this.gauges = { elior: 0, tirzah: 0, uri: 0, barak: 0 }; this.rerolls = 3 + this.bb.redraws; this.banishes = 3 + this.bb.banishes; this.banned = new Set(); this.tagUntil = 0; this.tags = this.trinities = this.evolutions = 0; this.formT = 0; this.formUses = 0; this.prayed = false; this.starred = false; this.uriLevels = 0; this.barakLevels = 0; this.dead = false; this.banked = false; this.pendingLevels = 0; this.eventEmbers = 0; this.deedNews = []; this.giftName = ''; this.giftRelic = false; this.crossed = []; this.nextLand = null; this.folk = 0; this.rich = 1; this.openT = 0; this.met = {}; this.cine = 0;
    this.streak.reset(); this.filmFor = ''; this.filmT = 0; this.filmed = false; this.least = 1; this.raised = [];
    this.gifts.clear(); this.giftsDue = 0; this.gleaner.clear(); this.gleaned = 0; this.stillT = 0;
    this.maxHp = this.hp = this.baseMaxHp();
    this.cds = { dash: 0, skill: 0, form: 0, switch: 0 };
  }

  private fit() {
    const W = this.scale.width, H = this.scale.height;
    this.baseZoom = Math.min(W, H) / VIEW;
    this.cameras.main.setSize(W, H).setZoom(this.baseZoom);
    this.span.w = W / this.baseZoom; this.span.h = H / this.baseZoom;
    this.uiCam.setSize(W, H);
    this.ui?.layout();
  }

  // ---------------------------------------------------------------- stages

  /** A stage's length: a Sally's are shorter than the rest. */
  get stageEnd() { return this.sally ? SALLY_TIMES[Math.min(this.stage, SALLY_STAGES) - 1] : stageTime(this.stage); }

  /** The run sets out: the kind it is, then the gate at his back and the horn before the first of them rise. */
  private setOut(mode: HordeMode) {
    this.sally = mode === 'sally'; this.night = mode === 'night'; this.daily = mode === 'day';
    if (this.firstRun) this.event.stage(1, 'caravan');
    this.openT = matchMedia('(prefers-reduced-motion: reduce)').matches ? CALM_T : OPENING_T;
    this.gate.open(this.hero.x, this.hero.y);
    if (this.night) this.ui.banners('The Long Night', 'Hold until the fifth monarch falls', 2.6, 'gate');
    else if (this.daily) this.ui.banners('Today\'s Horde', `${dayHorde().mut.name}, ${this.dayFirst ? 'your ranked run' : 'practice'}`, 2.6, 'gate');
    else this.ui.banners('The Field', 'Hold until the road is clear', 2.6, 'gate');
  }

  private startStage(n: number, land: Biome = this.nextLand ?? BIOMES[(n - 1) % BIOMES.length]) {
    this.stage = n; this.stageT = 0; this.spawnT = 0; this.risen = 0; this.eliteT = n === 1 ? 24 : 28; this.cleared = false;
    this.biome = land; this.nextLand = null; this.rich = 1; this.openT = 0;
    if (n === 1) this.crossed = [];
    this.crossed.push(land.id); this.least = 1;
    this.gate.hide(); this.fallen.clear(); this.elites.clear(); this.swarm.hold = null; this.cine = 0;
    this.terrain.set(this.biome); rimSheets(this, this.biome.foes); this.light.set(this.biome); this.chillT = 0;
    this.event.stage(n);
    this.waves.stage(); this.dangers.stage();
    music.play(this.biome.music);
    this.ui.banners(`STAGE ${n}`, this.biome.name);
    sfx('horn', { vol: 0.5 });
  }

  /** Foes for this stage: health and harm by stage, measured against the run's starting strength. */
  private get foeHp() { return stageHp(this.stage) * Math.pow(this.runPower, 0.6) * (this.muts.includes('iron') ? 1.35 : 1); }
  /** The first land's foes strike a little softer, and so do the rest of a first Sally's: it is where the game is learned. */
  get foeDmg() { return stageDmg(this.stage) * (this.stage === 1 || (this.sally && this.firstRun) ? 0.8 : 1); }

  /** What the view spans in world px, whatever a punch of the camera does to it for a moment. */
  readonly span = { w: 0, h: 0 };
  /** Where the horde comes in: just past an edge of the view, more often one of the nearer pair. */
  private edge() {
    const s = this.span, v = this.cameras.main.worldView, x = v.width ? v.centerX : this.hero.x, y = v.width ? v.centerY : this.hero.y;
    const sides = Math.random() < 0.7 === s.h > s.w, k = Math.random() < 0.5 ? -1 : 1, u = Math.random() - 0.5;
    return sides ? { x: x + k * (s.w / 2 + 26), y: y + u * s.h } : { x: x + u * s.w, y: y + k * (s.h / 2 + 26) };
  }
  /** A foe that climbs out of the ground at (x, y). */
  rise(id: string, x: number, y: number) {
    const f = this.spawnFoe(x, y, id);
    if (f) { this.swarm.raise(f); f.face = x < this.hero.x ? 1 : -1; this.arsenal.boom('vfx-impacts', 12, 6, x, y + 3, 0.4, 0.26, 0xb08a68); }
    return f;
  }
  /** Where a monarch comes from: just past the view's corners, all round. */
  private ring(extra = 24) {
    const v = this.cameras.main.worldView, a = Math.random() * Math.PI * 2, r = Math.hypot(v.width, v.height) / 2 + extra;
    return { x: this.hero.x + Math.cos(a) * r, y: this.hero.y + Math.sin(a) * r };
  }
  private pickFoe() {
    // The place's first foes are its common ones; the last, its rare heavies.
    const list = this.biome.foes, w = [5, 4, 3, 2, 1].slice(0, list.length), total = w.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
    return list[0];
  }
  spawnFoe(x?: number, y?: number, id = this.pickFoe(), elite = false) {
    if (this.swarm.count >= FIELD) return null;
    const p = x === undefined || y === undefined ? this.edge() : { x, y };
    return this.swarm.spawn(id, p.x, p.y, this.foeHp, this.foeDmg, elite);
  }

  /**
   * In from just past the nearer pair of edges, close to (x, y) or the hero: what an event sends arrives while it still
   * matters (upright, the far ring is a quarter minute's walk away).
   */
  enter(x = this.hero.x, y = this.hero.y, elite = false) {
    const v = this.cameras.main.worldView, side = Math.random() < 0.5 ? -1 : 1, off = (Math.random() - 0.5) * 220;
    const wide = v.width > v.height, px = wide ? x + off : this.hero.x + side * (v.width / 2 + 24), py = wide ? this.hero.y + side * (v.height / 2 + 34) : y + off;
    const list = this.biome.foes;
    return this.spawnFoe(px, py, elite ? list[2 + Math.floor(Math.random() * (list.length - 2))] : undefined, elite);
  }
  /** A Phantom chain has him. */
  get carried() { return this.lockT > 0; }
  /** A monarch is coming, or has just fallen: for that moment nothing on the field harms or is harmed. */
  get hush() { return !!this.boss?.entering || this.fallen.live; }
  get standing() { return !this.dead; }
  /** A level-up card with no level (the altar's). */
  gift(name: string) { this.pendingLevels++; this.giftName = name; }
  /** People brought in at the gate. */
  welcome(n: number) { this.folk += n; this.ui.count(n); }

  private spawning(dt: number) {
    if (this.cleared || this.openT > 0 || this.boss?.entering) return;
    const n = this.stage, t = this.stageT;
    this.event.due(t);
    const cap = Math.min(FIELD, 34 + n * 16 + t * 1.1) * (this.boss ? 0.45 : 1);
    // The stage's first ring climbs out of the ground round him, one after another: there is something to fight at once.
    const ring = n === 1 ? OPENING.first : OPENING.later;
    if (this.risen < ring) {
      if (t > 2) this.risen = ring;
      else while (this.risen < ring && t >= this.risen * OPENING.every) {
        const a = (this.risen * 0.382 + 0.1) * Math.PI * 2, r = OPENING.near + ((this.risen * 0.618) % 1) * (OPENING.far - OPENING.near);
        this.rise(this.biome.foes[0], this.hero.x + Math.cos(a) * r, this.hero.y + Math.sin(a) * r); this.risen++;
      }
    }
    this.spawnT -= dt * (2.6 + n * 0.45 + t / 28) * (this.boss ? 0.5 : 1) * (this.muts.includes('legion') ? 1.4 : 1);
    while (this.spawnT <= 0) { this.spawnT += 1; if (this.swarm.count < cap) this.spawnFoe(); }
    this.waves.update(dt, this.stageEnd);
    this.dangers.due(dt, this.stageEnd);
    this.eliteT -= dt;
    if (this.eliteT <= 0 && !this.boss) {
      this.eliteT = 34;
      const id = this.biome.foes[2 + Math.floor(Math.random() * (this.biome.foes.length - 2))];
      const f = this.spawnFoe(undefined, undefined, id, true);
      if (f) this.ui.toast(`${this.elites.name(f)} approaches · it carries a chest`);
    }
    if (!this.boss && t >= this.stageEnd) this.raiseBoss();
  }

  private raiseBoss() {
    this.event.close();
    const p = this.ring(-30), id = this.biome.boss, times = (this.met[id] = (this.met[id] ?? 0) + 1), wide = this.span.w > this.span.h;
    // It comes over him; sideways, where the view is low, at his side.
    if (!this.fastEntrance) { p.x = this.hero.x + (wide ? this.hero.face * 150 : 0); p.y = this.hero.y - (wide ? 24 : 150); }
    const b = this.boss = monarch(this, id, p.x, p.y, BOSS_HP[id] * this.foeHp * (1 + this.stage * 0.08), 13 * this.foeDmg);
    if (this.fastEntrance) { this.named(b); return; }
    b.come(calmMotion() ? 'calm' : times > 1 ? 'again' : 'first');
    this.swarm.hold = { x: p.x, y: p.y, r: 220 }; this.swarm.clearShots(p.x, p.y, 1e5); this.hazards.lift();
    music.stop(0.4); sfx('rumble', { vol: 0.6 }); haptic('phase');
  }
  /** The monarch roars, and is named. */
  named(b: HordeBoss) {
    this.ui.banners(b.name, `${b.title}, stage ${this.stage}`, 3, 'foe');
    music.play(b.id);
    sfx('monarchRoar'); this.shake(0.01, 400); haptic('phase');
  }
  /** While one comes the dark closes in, the view leans toward it and two bars frame it; then they go. */
  private stageLight(raw: number) {
    this.terrain.shows = this.boss;
    const b = this.boss?.entering ? this.boss : null;
    if (!b && !this.cine) return;
    this.cine = b && b.known <= 0 ? Math.min(1, this.cine + raw / 0.35) : Math.max(0, this.cine - raw / 0.6);
    const u = this.cine * this.cine * (3 - 2 * this.cine), cam = this.cameras.main, still = calmMotion();
    if (!this.held) this.light.depth = 1 + (0.85 / this.biome.deep - 1) * u;
    this.ui.letterbox(still ? 0 : u);
    if (!still) { cam.setZoom(this.baseZoom * (1 + 0.06 * u)); if (b) { this.lean.x = b.x - this.hero.x; this.lean.y = b.y - this.hero.y; } cam.setFollowOffset(-this.lean.x * 0.28 * u, 12 - this.lean.y * 0.28 * u); }
  }
  private readonly lean = { x: 0, y: 0 };

  private bossFell() {
    const b = this.boss!;
    this.cleared = true;
    this.arsenal.boom('vfx-transform', 8, 8, b.x, b.y - 30, 0.9, 1.4);
    this.land('huge'); sfx('finisher');
    this.slowMo(0.12, 0.5);
    this.elites.clear();
    this.swarm.clearShots(b.x, b.y, 1e5); this.hazards.clear(); this.hazards.update(0); this.dangers.clear();
    this.pickups.gather();
    const tier = Math.min(4, 1 + Math.floor(this.stage / 2));
    // A monarch's spoil always carries a Legendary Power (game/legendary.ts), banked with the run.
    // Its Power follows the hero in play's level and the stage, as a chapter (stage 1 is Chapter II's depth).
    const at = { level: heroLevelOf(this.save, this.heroId), chapter: Math.min(14, this.stage + 1) };
    const spoil = rollPerk(legendary(this.save, Math.random() < (this.heroId === 'tirzah' ? 0.6 : 0.35) ? archerDrop(this.save, at.chapter, 'boss') : rollGear(tier, at)), this.heroId);
    this.loot.push(spoil);
    this.silver += Math.round(40 * this.stage * this.fortune);
    // A broken crown evolves a ready weapon too, and grants a redraw and a banish.
    const grew = this.evolve(true);
    this.rerolls++; this.banishes++;
    this.welcome(FOLK.monarch);
    this.standard();
    this.ui.banners(`${b.name[0]}${b.name.slice(1).toLowerCase()} falls`, 'Its crown is broken', 2.2, 'foe');
    if (!grew && spoil.legend && LEGENDS[spoil.legend]) { const id = spoil.legend; this.time.delayedCall(1300, () => { sfx('lootRare'); this.ui.banners(`${rankedName(this.save, id).toUpperCase()}`, `${ITEMS[spoil.item!].name} · a Legendary Power, banked with the run. ${teachLine(this.save, spoil)}`, 2.4, 'foe'); }); }
    this.boss = null;
    music.play('victory');
    // Every foe on the field falls with it, swept away from where it stood, and every gem flies home.
    this.fallen.begin(b, () => this.openCleared(spoil));
  }
  /** What this fall raises in the land's standards, kept whatever becomes of the run; and what they open. */
  private standard() {
    const rec = hordeOf(this.save), was = standardsOf(rec), fresh = raiseStandards(rec, this.biome.id, RAISED.felled | (this.muts.length ? RAISED.hard : 0) | (this.least >= 0.5 ? RAISED.whole : 0)), now = standardsOf(rec);
    this.newStandards = fresh;
    if (!fresh) return;
    this.raised.push(`${this.biome.name.replace(/^The /, '')}: ${SAYS.filter((_, i) => fresh & (1 << i)).join(', ')}`);
    for (const o of OPENS) if (was < o.at && now >= o.at) this.raised.push(`${o.at} standards open: ${o.says}`);
  }
  private newStandards = 0;
  /** One of the horde swept away by its monarch's fall: its gem goes straight to him. */
  sweep(f: Foe) { const x = f.x, y = f.y, v = f.xp; this.swarm.burn(f); this.pickups.drop('gem', x, y, v, true); }

  // ---------------------------------------------------------------- the step

  update(_t: number, delta: number) {
    // What is only shown keeps to the real clock, however few frames there are.
    const raw = Math.min(delta / 1000, 1 / 20), real = Math.min(delta / 1000, 0.25);
    if (this.overlay) { input.poll(); this.terrain.update(0, this.cameras.main.worldView, this.hero.x, this.hero.y); this.light.update(0, 0, this.terrain, this.cameras.main.worldView); this.ui.update(0, this.readout(), true); return; }
    if (this.slowT > 0) { this.slowT -= raw; if (this.slowT <= 0) this.slow = 1; }
    const dt = raw * this.slow;
    if (this.openT > 0) this.openT -= dt; else this.stageT += dt;
    this.clock += dt; this.chillT = Math.max(0, this.chillT - dt);
    if (this.ui.pressed.size) this.acts();
    for (const k of Object.keys(this.cds) as Act[]) this.cds[k] = Math.max(0, this.cds[k] - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.formT > 0) { this.formT -= dt; if (this.formT <= 0) this.endForm(); }
    let mx = 0, my = 0;
    this.steered = false;
    if (!this.dead) {
      // Moving, except for a moment after a blink and while a Phantom chain carries the hero.
      mx = this.ui.mx; my = this.ui.my;
      // AUTO steers while the stick rests (a thumb on it takes over at once).
      if (this.auto && !this.held && !mx && !my && !this.boss?.entering) { this.steered = true; this.autoSteer(dt); mx = this.autoMx; my = this.autoMy; }
      this.dashT = Math.max(0, this.dashT - dt); this.lockT = Math.max(0, this.lockT - dt); this.impactCd = Math.max(0, this.impactCd - raw);
      if (this.dashT > 0 || this.lockT > 0) mx = my = 0;
      this.hero.vx = mx * this.speed; this.hero.vy = my * this.speed;
      this.hero.x += this.hero.vx * dt; this.hero.y += this.hero.vy * dt;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.005 * this.passives.renewal * dt);
      this.spawning(dt);
      // Stand Still: half a second without a step.
      const was = this.stood; this.stillT = mx || my || this.dashT > 0 ? 0 : this.stillT + dt;
      if (!was && this.stood) { this.arsenal.wave(this.hero.x, this.hero.y, 0.7, 0xfff0b8); sfx('shieldFaith', { vol: 0.3 }); }
      this.arsenal.update(dt, raw);
    }
    if (!this.hush && this.openT <= 0) this.streak.update(dt);
    if (this.hp > 0) this.least = Math.min(this.least, this.hp / this.maxHp); else this.least = 0;
    this.cutIn.update(real); this.ink.update(raw); this.readyFilm(raw);
    this.stillRing.setVisible(this.stood && !this.dead);
    if (this.stood) this.stillRing.setPosition(this.hero.x, this.hero.y).setScale(0.72, 0.58).setAlpha(0.55);
    this.hero.update(dt, mx, my, this.dashT > 0, this.invuln > 0);
    const view = this.cameras.main.worldView;
    this.stageLight(real);
    this.swarm.update(dt, this.hero.x, this.hero.y, view);
    this.waves.draw(); this.elites.update(dt);
    if (!this.dead) this.touchDamage();
    this.shaman.update(dt);
    this.boss?.update(this.boss.entering ? real : dt); this.fallen.update(real);
    this.hazards.update(dt); this.dangers.update(dt);
    this.event.update(dt); this.gate.update(dt);
    if (this.boss && !this.boss.alive) this.bossFell();
    this.pickups.update(dt, this.hero.x, this.hero.y, this.reach);
    this.terrain.update(dt, view, this.hero.x, this.hero.y);
    this.light.update(dt, raw, this.terrain, view);
    this.numbers(raw);
    this.hpBar.clear();
    if (this.hp < this.maxHp && !this.dead) {
      const w = 26, x = this.hero.x - w / 2, y = this.hero.y + 5;
      this.hpBar.fillStyle(0x07060a, 0.7).fillRect(x, y, w, 3).fillStyle(0xd8384a, 1).fillRect(x, y, w * (this.hp / this.maxHp), 3).setDepth(this.hero.y + 1);
    }
    this.ui.update(raw, this.readout());
    if (this.held && this.gate.risen && !this.overlay) this.openResults(true);
    else if (this.pendingLevels > 0 && !this.overlay && !this.dead && !this.held && this.openT <= 0 && !this.hush) this.openLevelUp();
  }

  private readout() {
    const other = this.nextHero;
    return {
      hp: this.hp, maxHp: this.maxHp, xp: this.xp, xpNext: this.xpNext, level: this.level,
      stage: this.stage, time: Math.max(0, this.stageEnd - this.stageT), stageTime: this.stageEnd, folk: this.folk, kills: this.kills, silver: this.silver,
      hero: KIT[this.heroId].name, heroId: this.heroId, other: KIT[other].name,
      cd: { dash: this.cds.dash / (1.8 * this.cdMult), skill: this.cds.skill / this.skillCd(), form: 0, switch: this.cds.switch / this.switchCd },
      gauge: this.gauge, form: this.formT / FORM_TIME, gauges: HEROES.map((id) => this.gauges[id]), trinity: this.trinityReady && this.formT <= 0, tag: this.tagOpen,
      boss: this.boss && this.boss.known > 0 ? { name: this.boss.name, title: this.boss.title, hp: this.boss.hp * this.boss.known, max: this.boss.maxHp } : null,
      event: this.event.line, streak: this.streak.n, streakLeft: this.streak.t / STREAK.window,
    };
  }

  // ---------------------------------------------------------------- the player's acts

  private skillCd() { return KIT[this.heroId].skillCd * this.cdMult; }
  private get nextHero() { return HEROES[(HEROES.indexOf(this.heroId) + 1) % HEROES.length]; }

  /** AUTO: the hero walks and casts alone; the weapons already fire by themselves. Toggled by P or the AUTO chip. */
  auto = false;
  private autoMx = 0;
  private autoMy = 0;
  private autoT = 0;
  private readonly autoDrop = { x: 0, y: 0 };
  private readonly autoWay = { x: 0, y: 0 };
  private readonly autoGoal = { x: 0, y: 0 };
  /** AUTO has gone to the stage's event: it leaves again only when it is hurt. */
  private autoHeld = false;
  toggleAuto() {
    this.auto = !this.auto; this.autoMx = this.autoMy = 0;
    this.ui.toast(this.auto ? 'AUTO on · the hero fights alone' : 'AUTO off');
    sfx(this.auto ? 'uiConfirm' : 'uiBack');
  }

  /**
   * Away from what crowds in (each foe pushes by the inverse square of its distance, the monarch harder), toward the
   * nearest gem, coin, heart or chest when the way is clear, and toward the fight when nothing is near, so the weapons
   * have work. Abilities, the dash and the form are spent as a player would spend them.
   */
  private autoSteer(dt: number) {
    const hx = this.hero.x, hy = this.hero.y;
    let px = 0, py = 0, near = 0, close = 0, fx = 0, fy = 0, fd = Infinity;
    // Sound of limb and with no monarch about, it stands its ground against what is not yet on top of it, so the blade
    // has work; the more it is hurt, the wider the berth it gives them.
    const sound = this.hp / this.maxHp, berth = this.boss ? 1 : sound > 0.6 ? 0.04 : sound > 0.4 ? 0.3 : 1;
    for (const f of this.swarm.list) {
      if (!f.alive) continue;
      const dx = hx - f.x, dy = hy - f.y, d2 = dx * dx + dy * dy;
      if (d2 < fd) { fd = d2; fx = f.x; fy = f.y; }
      if (d2 > 150 * 150) continue;
      near++;
      if (d2 < 40 * 40) close++;
      const w = (900 / Math.max(64, d2)) * (d2 < 34 * 34 ? 1 : berth);
      px += dx * w; py += dy * w;
    }
    if (this.boss?.alive) {
      const dx = hx - this.boss.x, dy = hy - this.boss.y, d2 = dx * dx + dy * dy;
      // The longer it has stood, the more the crowd round it is worth braving: a fight on AUTO always ends.
      // Elior, whose blade is short, braves it sooner.
      const bold = 1 + this.boss.age / (this.heroId === 'elior' ? 8 : 20);
      px /= bold; py /= bold;
      if (this.boss.open) {
        // Spent, it cannot harm: in, to where every hero's weapon reaches.
        const d = Math.sqrt(d2) || 1, k = d > 66 ? 5 * bold : d < 48 ? -1 : 0;
        px -= (dx / d) * k; py -= (dy / d) * k;
      } else if (d2 < 130 * 130) { const w = 4200 / Math.max(64, d2); px += dx * w; py += dy * w; }
      // Not so far off that an opening is over before it is reached.
      else if (d2 > 170 * 170) { const d = Math.sqrt(d2); px -= (dx / d) * 0.9 * bold; py -= (dy / d) * 0.9 * bold; }
    }
    const crowd = Math.hypot(px, py);
    // The stage's event: into the altar's ring (or beside the caravan) while it has the health for it, and there it
    // gives ground only inside the ring. The chest a caravan leaves it goes and opens, even somewhat hurt: that takes
    // a moment, not a stand. An unlit brazier it walks round.
    const event = this.boss ? 0 : this.event.goal(this.autoGoal), chest = !this.boss && !event && this.pickups.cache(this.autoGoal);
    const hold = chest ? 16 : event, well = this.hp / this.maxHp;
    this.autoHeld = hold > 0 && well > (chest ? 0.3 : this.autoHeld ? 0.5 : 0.7);
    if (this.event.shun) { const dx = hx - this.event.x, dy = hy - this.event.y, d2 = dx * dx + dy * dy; if (d2 < 70 * 70) { const w = 2400 / Math.max(64, d2); px += dx * w; py += dy * w; } }
    if (this.autoHeld) {
      const dx = this.autoGoal.x - hx, dy = this.autoGoal.y - hy, d = Math.hypot(dx, dy) || 1, u = d / hold;
      const pull = u > 1.6 ? 1.2 + crowd * ((chest ? 0.7 : 0.4) + 0.65 * well) : Math.max(1.2, crowd * 1.2) * u * u;
      px += (dx / d) * pull; py += (dy / d) * pull;
    } else if (this.pickups.nearest(hx, hy, 280, this.autoDrop)) {
      const dx = this.autoDrop.x - hx, dy = this.autoDrop.y - hy, d = Math.hypot(dx, dy) || 1;
      const pull = crowd > 3 ? 0.4 : 1.2;
      px += (dx / d) * pull; py += (dy / d) * pull;
    } else if (fd < Infinity && (!near || (berth < 1 && fd > 55 * 55))) {
      const dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy) || 1;
      px += dx / d; py += dy / d;
    }
    const n = Math.hypot(px, py);
    // Eased, so the walk turns rather than twitches.
    let tx = n > 0.05 ? px / n : 0, ty = n > 0.05 ? py / n : 0, k = Math.min(1, dt * 8), caught = 0;
    // Marks on the ground: off the lanes, out of the clouds, through the rings' gaps (hazards.ts), turning quicker.
    if (this.boss?.alive || this.hazards.live) {
      caught = this.hazards.steer(hx, hy, tx, ty, this.speed, this.autoWay);
      tx = this.autoWay.x; ty = this.autoWay.y;
      if (this.hazards.live) k = Math.min(1, dt * 22);
      // No way on foot: the dash passes through.
      if (caught > 0 && this.cds.dash <= 0 && this.invuln <= 0) { this.autoMx = tx; this.autoMy = ty; this.ui.pressed.add('dash'); }
    }
    this.autoMx += (tx - this.autoMx) * k; this.autoMy += (ty - this.autoMy) * k;
    // The buttons, a few times a second.
    if ((this.autoT -= dt) > 0) return;
    this.autoT = 0.25;
    if (close >= 2 && this.cds.dash <= 0 && !(this.autoHeld && well > 0.7)) this.ui.pressed.add('dash');
    else if (near >= 6 && this.cds.skill <= 0) this.ui.pressed.add('skill');
    if (this.formT <= 0 && (this.trinityReady || this.gauge >= 1) && (near >= 10 || this.boss?.alive)) this.ui.pressed.add('form');
  }

  private acts() {
    for (const a of this.ui.pressed) {
      if (a === 'pause') { if (!this.dead) this.openPause(); continue; }
      if (this.dead) continue;
      // Nothing is spent on a monarch that cannot be struck yet; the dash passes its coming by.
      if (this.hush && (a !== 'dash' || this.boss?.skip())) continue;
      if (a === 'dash' && this.cds.dash <= 0) {
        this.blink();
      } else if (a === 'skill' && this.cds.skill <= 0) {
        this.cds.skill = this.skillCd();
        if (this.heroId === 'elior') this.arsenal.storm(2.4);
        else if (this.heroId === 'tirzah') this.arsenal.rain();
        else if (this.heroId === 'barak') {
          this.arsenal.starfall();
          if (!this.starred) { this.starred = true; this.ui.banners('THE STARS FOUGHT', '“the stars in their courses fought” · Judges 5:20 (KJV)', 2.6); }
        } else {
          this.arsenal.heaven();
          // The prayer's verse, the first time each run.
          if (!this.prayed) { this.prayed = true; this.ui.banners('FIRE FROM HEAVEN', '“Then the fire of the LORD fell” · 1 Kings 18:38 (KJV)', 2.6); }
        }
        sfx(KIT[this.heroId].skillSfx, { vol: 0.6 }); haptic('heavy');
        this.tagWindow();
      } else if (a === 'form') {
        if (this.formT <= 0 && this.trinityReady) this.trinity();
        else if (this.formT <= 0 && this.gauge >= 1) this.beginForm();
      } else if (a === 'switch' && this.cds.switch <= 0) this.switchHero();
    }
    this.ui.pressed.clear();
  }

  /**
   * The dash is a blink for every hero: Elior's Phantom Step cuts through what it passes, Tirzah's Dawnstep looses a
   * fan of arrows where she lands (stepping away from the horde when the stick is still), and Uri's Ember Step bursts
   * into fire at both ends.
   */
  private blink() {
    let dx = this.ui.mx, dy = this.ui.my;
    // AUTO's dash goes the way it was walking.
    if (this.auto && !dx && !dy) { dx = this.autoMx; dy = this.autoMy; }
    if (Math.hypot(dx, dy) < 0.2) {
      const f = this.heroId === 'tirzah' ? this.swarm.nearest(this.hero.x, this.hero.y, 200) : null;
      if (f) { dx = this.hero.x - f.x; dy = this.hero.y - f.y; } else { dx = this.hero.face; dy = 0; }
    }
    const n = Math.hypot(dx, dy) || 1, dist = this.heroId === 'elior' ? 84 : this.heroId === 'barak' ? 96 : 72, x0 = this.hero.x, y0 = this.hero.y;
    const x1 = x0 + (dx / n) * dist, y1 = y0 + (dy / n) * dist;
    // Afterimages along the way, then the hero is simply there.
    for (let i = 0; i < 3; i++) this.hero.ghost(x0 + (x1 - x0) * (i / 3), y0 + (y1 - y0) * (i / 3), 0.18 + i * 0.06);
    this.hero.x = x1; this.hero.y = y1;
    if (Math.abs(dx) > 0.1) this.hero.face = dx > 0 ? 1 : -1;
    // A Lamp to the Feet: the way he went burns.
    if (this.gifts.has('lamp')) for (let i = 0; i < 4; i++) this.arsenal.burn(x0 + (x1 - x0) * (i / 3), y0 + (y1 - y0) * (i / 3), LAMP.r * this.areaMult, LAMP.dmg, LAMP.sec);
    this.dashT = 0.1; this.invuln = Math.max(this.invuln, 0.35); this.cds.dash = 1.8 * this.cdMult;
    this.swarm.clearShots(x0, y0 - 10, 30); this.swarm.clearShots(x1, y1 - 10, 30);
    if (this.heroId === 'elior') this.arsenal.phantomStep(x0, y0, x1, y1);
    else if (this.heroId === 'tirzah') this.arsenal.dawnstep(x0, y0, x1, y1);
    else if (this.heroId === 'barak') this.arsenal.flashStep(x0, y0, x1, y1);
    else this.arsenal.emberStep(x0, y0, x1, y1);
    sfx('teleport', { vol: 0.5 }); sfx('dash', { vol: 0.4 }); haptic('light');
  }

  /** A Phantom chain carries the hero: the stick waits, and no blow lands, until it ends. */
  lockHero(sec: number) { this.lockT = Math.max(this.lockT, sec); this.invuln = Math.max(this.invuln, sec + 0.1); }

  /**
   * An impact frame for the big blows (a chain's last cut, an elite felled, fire from heaven): the world almost
   * stops for a breath, the camera punches in, light rings out, and the screen shakes. At most one a half second.
   */
  impact(x: number, y: number, power = 1) {
    if (this.impactCd > 0) return;
    this.impactCd = 0.5;
    this.slowMo(0.06, 0.06 + 0.05 * power);
    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    cam.setZoom(this.baseZoom * (1 + 0.07 * power));
    this.tweens.add({ targets: cam, zoom: this.baseZoom, duration: 280, ease: 'Cubic.easeOut' });
    this.arsenal.boom('vfx-impacts', 18, 6, x, y + 10, 0.3, 0.5 * power); this.light.flash(x, y + 14, 110 + 50 * power, 0xffe0b0, 0.35, 0.8);
    this.shake(0.006 * power, 160);
    sfx('hitHeavy', { vol: 0.6 }); haptic('heavy');
  }

  private beginForm() {
    this.gauge = 0; this.formT = FORM_TIME; this.formUses++;
    this.hero.form = true;
    this.arsenal.forming(this.heroId);
    this.invuln = Math.max(this.invuln, 0.8);
    const kit = KIT[this.heroId];
    this.ui.banners(kit.formName, kit.formSub, 1.8);
    // The shaman steps into Uri: the two are one for the Crown's length. Barak shifts into the Beast (C23).
    if (this.heroId === 'uri') this.shaman.show(false);
    if (this.heroId === 'barak') this.hero.play('shift', 0.6);
    // His eyes across the screen, and his ink under his feet.
    this.cutIn.show(this.heroId, this.hero.face, this.touch, this.scale.height > this.scale.width ? this.scale.height * 0.72 : undefined);
    this.ink.put('burst', this.hero.x, this.hero.y, 150, 0, this.hero.face < 0, blowTint(null, this.heroId), 0.5);
    sfx(kit.formSfx); this.shake(0.008, 300); haptic('phase');
    this.slowMo(0.4, 0.5);
    this.tagWindow(2);
  }
  private endForm() { this.formT = 0; this.hero.form = false; sfx('mantleEnd', { vol: 0.5 }); if (this.heroId === 'uri') this.shaman.show(true); }

  private switchHero() {
    if (this.formT > 0) this.endForm();
    const next = this.nextHero;
    this.hero.hero = next;
    // The hero in play carries back to the journey, Uri too now that he fights there.
    this.save.playableHero = next;
    this.shaman.show(next === 'uri');
    this.cds.switch = this.switchCd; this.cds.skill = Math.min(this.cds.skill, 2);
    this.invuln = Math.max(this.invuln, 0.5);
    this.arsenal.landing();
    sfx('teleport', { vol: 0.6 }); haptic('select');
    // Switched while the last hero's big move still rings out: the one arriving finishes it.
    if (this.time.now / 1000 < this.tagUntil) { this.tagCombo(next); return; }
    this.ui.toast(next === 'uri' ? `${KIT.uri.arrive} · level ${uriOf(this.save).level}` : KIT[next].arrive);
  }

  /** A switch lands as a tag combo for the next moment or two after a skill, a transformation or a Phantom chain. */
  tagWindow(sec = 1.6) { this.tagUntil = this.time.now / 1000 + sec + (this.gifts.has('two') ? TWO.tag : 0); }
  get tagOpen() { return this.time.now / 1000 < this.tagUntil; }

  /**
   * The tag combos: Tirzah arrives with a volley on the thickest of the horde and a ring of arrows; Uri arrives in a
   * pillar of fire with three more around him; Elior arrives in a Phantom chain (or, with no chain to make, a storm).
   */
  private tagCombo(next: HeroId) {
    this.tagUntil = 0; this.tags++;
    const x = this.hero.x, y = this.hero.y;
    let name: string;
    if (next === 'tirzah') {
      name = 'DAWN VOLLEY';
      this.arsenal.rain();
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; this.arsenal.launch('arrow', x, y - 14, Math.cos(a), Math.sin(a), 440, 12, 3, 0.6); }
    } else if (next === 'barak') {
      name = 'THUNDER ENTRY';
      for (let i = 0; i < 3; i++) this.arsenal.lightning(x, y - 20, 5, 20, true, 120, i > 0);
      this.arsenal.strike(x, y, 60 * this.areaMult, 26, 'storm', true);
    } else if (next === 'uri') {
      name = 'EMBER CRASH';
      this.arsenal.strike(x, y, 64 * this.areaMult, 34, 'fire', true);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; this.arsenal.strike(x + Math.cos(a) * 70, y + Math.sin(a) * 56, 36, 20, 'fire'); }
    } else {
      name = 'PHANTOM ENTRY';
      if (!this.arsenal.phantomNow()) this.arsenal.storm(1.2);
    }
    // A good tag feeds the one arriving, and the switch comes back sooner.
    this.gauges[next] = Math.min(1, this.gauges[next] + 0.15);
    this.cds.switch = Math.min(3, this.switchCd);
    this.ui.banners('TAG COMBO', name, 1.2);
    this.impact(x, y - 16, 1);
  }

  /** The three a Trinity would bring: the hero in play, full, and the first two others whose gauges are full. */
  private get trinityThree(): HeroId[] | null {
    if (this.gauges[this.heroId] < 1) return null;
    const others = HEROES.filter((id) => id !== this.heroId && this.gauges[id] >= 1).slice(0, 2);
    return others.length === 2 ? [this.heroId, ...others] : null;
  }
  get trinityReady() { return !!this.trinityThree; }

  /**
   * The Trinity: three full gauges spent at once, the hero in play's and two others'. Those two stand at either
   * shoulder, and each of the three brings their own: Elior's echo cuts through the nearest foes, Tirzah's volley
   * falls on the thickest knot, Uri's fire comes down from heaven, and Barak's lightning falls from the stars.
   */
  private trinity() {
    const three = this.trinityThree!;
    for (const id of three) this.gauges[id] = 0;
    this.trinities++;
    this.invuln = Math.max(this.invuln, 2);
    this.hero.trinity(three.slice(1), 3);
    // With his film ready it is shown, and the three blows fall as it ends; without it, never waited for, they fall now.
    if (!this.film(TRINITY_FILM[three[0]], () => this.trinityBlows(three, true))) this.trinityBlows(three, false);
  }

  /** Shows an ultimate's film over the held field; false if it is not at hand. */
  private film(id: UltimateId, then: () => void) {
    const film = filmsOff() ? null : filmReady(id);
    if (!film || this.overlay) return false;
    this.pauseField(true);
    try {
      const mode = calmMotion() ? 'still' : this.filmed || this.auto || settings.films === 'short' ? 'short' : 'full';
      const show = new FilmShow(film, null, mode, () => { this.overlay = null; input.flush(); this.pauseField(false); then(); });
      this.overlay = () => show.destroy();
      this.filmed ||= mode === 'full';
      return true;
    } catch { this.overlay = null; this.pauseField(false); return false; }
  }
  /** Fetched only when a Trinity is near: two gauges full and a third past half. */
  private readyFilm(dt: number) {
    if ((this.filmT -= dt) > 0) return;
    this.filmT = 1;
    const id = TRINITY_FILM[this.heroId];
    if (this.filmFor === id || filmsOff()) return;
    let full = 0, half = 0; for (const h of HEROES) { if (this.gauges[h] >= 1) full++; else if (this.gauges[h] > 0.5) half++; }
    if (full >= 3 || (full === 2 && half)) { this.filmFor = id; warmFilms([id]); }
  }

  private trinityBlows(three: HeroId[], shown: boolean) {
    three.forEach((id, i) => this.time.delayedCall(shown ? 1 : i * 250, () => {
      if (id === 'elior') this.arsenal.echoCuts(8, 26);
      else if (id === 'tirzah') this.arsenal.rain();
      else if (id === 'uri') this.arsenal.heaven();
      else this.arsenal.starfall();
    }));
    const names = three.map((id) => KIT[id].name);
    this.ui.banners('TRINITY', `${names[0]}, ${names[1]} and ${names[2]} as one`, 2.2);
    if (!shown) { sfx('transform'); sfx('wingsForm', { vol: 0.6 }); }
    haptic('phase'); this.invuln = Math.max(this.invuln, 1.2);
    if (shown) this.impactCd = 0;
    this.impact(this.hero.x, this.hero.y - 16, 1.5);
    this.slowMo(0.35, 0.6);
  }

  /** Healing by a fraction of the hero's health (the evolved Lion and Holy Ground). */
  heal(frac: number) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * frac); }

  // ---------------------------------------------------------------- blows

  /** A weapon's blow on a foe: the hero's strength, the run's Might, a chance to strike true. True if it fell. */
  damage(f: Foe, base: number, dx: number, dy: number, knock: number) {
    if (!f.alive || this.hush) return false;
    const crit = Math.random() < this.crit, dmg = base * this.dmgMult * (crit ? 1.6 + this.d.critDmg * 0.5 : 1) * (this.gifts.has('firstfruits') && f.hp >= f.maxHp ? 2 : 1);
    f.hp -= dmg; f.flashT = 0.06;
    // A ward holds its bearer where it stands, until it is struck through.
    if (f.ward > 0) { f.slowT = 0; if ((f.ward -= dmg) <= 0) this.elites.broke(f); }
    else { const k = knock / Math.max(1, f.mass * 0.6); f.kx += dx * k; f.ky += dy * k; }
    if (crit || dmg > f.maxHp * 0.5 || this.numT <= 0) this.number(f.x, f.y - 20 * f.kind.scale, dmg, crit);
    if (crit) this.arsenal.impact(f.x, f.y - 12, true);
    if (f.hp <= 0) { this.kill(f, true); return true; }
    return false;
  }

  /** A blow on the monarch, if it reaches; true if it did. */
  bossHit(x: number, y: number, r: number, base: number, single = false) {
    const b = this.boss;
    if (!b || !b.alive || b.entering || (b.x - x) ** 2 + (b.y - 30 - y) ** 2 > (r + b.r) ** 2) return false;
    const crit = Math.random() < this.crit, dmg = base * this.dmgMult * (crit ? 1.6 : 1);
    const dealt = b.hit(dmg);
    this.gauge = Math.min(1, this.gauge + dmg / (b.maxHp * 4));
    if (single || this.numT <= 0) this.number(b.x + (Math.random() - 0.5) * 30, b.y - 60, dealt, crit);
    return true;
  }

  /** A land's danger strikes a foe: a share of what a common one here can bear. */
  scald(f: Foe, share: number) {
    if (this.hush) return;
    f.hp -= FOES[this.biome.foes[0]].hp * this.foeHp * share; f.flashT = 0.06;
    if (f.hp <= 0) this.kill(f, true);
  }
  /** The cold slows him. */
  chill(sec: number) { this.chillT = sec; }

  private kill(f: Foe, reward: boolean) {
    const x = f.x, y = f.y, xp = f.xp * (f.cursed ? 2 : this.event.gems), more = f.more;
    this.swarm.kill(f); if (f.trait) this.elites.fell(f);
    this.arsenal.death(x, y);
    if (!reward) { this.pickups.drop('gem', x, y, f.xp); return; }
    this.kills++; if (!this.hush) this.streak.add();
    sfx('enemyDie', { vol: 0.25, gap: 60 });
    if (this.formT <= 0) this.gauge = Math.min(1, this.gauge + 1 / (60 + this.formUses * 15));
    if (this.formT > 0 && this.heroId === 'elior') this.arsenal.formBurst(x, y);
    this.pickups.drop('gem', x, y, xp);
    for (let i = 0; i < more; i++) this.pickups.drop('gem', x + 10, y + 4, xp);
    this.waves.fell(f);
    if (f.elite) { if (!f.cursed) this.pickups.drop('chest', x, y, 1); haptic('kill'); this.impact(x, y - 16, 1); this.fallen.shatter(x, y, 4, 34); }
    else if (Math.random() < COIN) this.pickups.drop('coin', x + 6, y, Math.ceil((1 + this.stage * 0.5) * this.fortune));
    else if (Math.random() < 0.012) this.pickups.drop('heart', x - 6, y, 1);
  }

  /** The horde's touch hurts. */
  private touchDamage() {
    if (this.invuln > 0 || this.hush) return;
    // The first half minute of a run is for finding one's feet: a touch then costs a fifth less.
    const k = this.stage === 1 && this.stageT < 30 ? 0.8 : 1;
    this.swarm.near(this.hero.x, this.hero.y - 6, 12, (f) => { this.hurtHero(f.dmg * k); return true; });
  }

  /** A blow on the hero: true if it landed. */
  hurtHero(dmg: number) {
    if (this.invuln > 0 || this.dead || this.held || this.overlay || this.hush) return false;
    this.hp -= dmg * (1 - this.armor);
    this.invuln = 0.55; this.hero.hurtT = 0.2;
    sfx('hurt', { vol: 0.5 }); haptic('hurt'); this.land('small');
    if (this.hp <= 0) this.fall();
    return true;
  }

  private fall() {
    this.hp = 0; this.dead = true;
    this.hero.play('death', 1.2);
    sfx('death'); this.slowMo(0.3, 1.5); haptic('heavy');
    this.time.delayedCall(1700, () => this.openResults(false));
  }

  collect(kind: DropKind, v: number) {
    if (kind === 'gem') {
      const xp = v * this.fortune * GEM * this.rich;
      this.xp += xp; this.gemXp += xp;
      sfx('pickup', { vol: 0.15, gap: 40, pitch: 1 + Math.min(0.5, v * 0.05) });
      while (this.xp >= this.xpNext) { this.xp -= this.xpNext; this.level++; this.pendingLevels++; if (GIFT_LEVELS.includes(this.level) || (this.level === 3 && earlyGift(hordeOf(this.save)))) this.giftsDue++; }
      if (this.gifts.has('gleaning') && this.gleaner.gem(this.clock)) { this.gleaned++; this.heal(GLEAN_HEAL); this.arsenal.wave(this.hero.x, this.hero.y, 0.6, 0x9cf0b4); sfx('heal', { vol: 0.35 }); }
    } else if (kind === 'coin') { this.silver += v; sfx('loot', { vol: 0.25, gap: 50 }); }
    else if (kind === 'heart') { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.2); sfx('heal', { vol: 0.5 }); }
    else if (kind === 'cache') this.openCache();
    else if (kind === 'chest') {
      // An elite's chest: silver, healing, and an evolution if one is ready (else an upgrade).
      this.silver += Math.round(25 * this.stage * this.fortune);
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.25);
      if (!this.evolve()) { this.pendingLevels++; sfx('chest'); this.ui.toast('A chest · silver, healing and a gift'); }
    }
  }

  /** A caravan's chest: embers for the camp, and a piece of gear at the run's depth. */
  private openCache() {
    const at = { level: heroLevelOf(this.save, this.heroId), chapter: Math.min(14, this.stage + 1) }, n = caravanEmbers(this.stage);
    const piece = rollPerk(Math.random() < (this.heroId === 'tirzah' ? 0.6 : 0.35) ? archerDrop(this.save, at.chapter, 'elite') : rollGear(1, at), this.heroId);
    this.eventEmbers += n; this.loot.push(piece);
    this.ui.toast(`The caravan's chest · ${int(n)} embers · ${this.lootName(piece)}`);
    sfx('chest'); sfx('lootRare', { vol: 0.5 }); haptic('kill');
  }

  /** A weapon ready to evolve (its last level, with its partner passive), the hero in play's own first. */
  private evolvable(): WeaponId | null {
    const order = [KIT[this.heroId].weapon, ...(Object.keys(EVOLUTIONS) as WeaponId[])];
    return order.find((id) => this.arsenal.level(id) >= 6 && !this.arsenal.evolved.has(id) && this.passives[EVOLUTIONS[id].with] > 0) ?? null;
  }

  /** Evolve the first ready weapon: its banner, its verse (if it has one), an impact frame. False if none was ready. */
  /** `fell`: a monarch's fall brings it, which is already slow. */
  evolve(fell = false) {
    const id = this.evolvable();
    if (!id) return false;
    this.arsenal.evolved.add(id); this.evolutions++;
    const e = EVOLUTIONS[id];
    const still = calmMotion(), x = this.hero.x, y = this.hero.y;
    // The world waits a second while a sun opens behind him and the horde is thrown back; then it is named.
    this.arsenal.dawning(x, y, still); this.arsenal.shove(x, y, 120, 340); this.arsenal.wave(x, y, 1.6, 0xffe0a0, true);
    sfx('levelup'); sfx('transform', { vol: 0.5 }); haptic('phase');
    this.invuln = Math.max(this.invuln, 0.6);
    this.time.delayedCall(still ? 1 : fell ? 1300 : 450, () => { this.ui.banners(e.name.toUpperCase(), e.verse ?? e.desc, 2.6, 'foe'); this.ui.toast(`${WEAPONS[id].name} evolved · ${e.desc}`); });
    if (!fell && !still) { this.impactCd = 0; this.impact(x, y - 16, 1); this.slowMo(0.15, 0.7); }
    return true;
  }

  // ---------------------------------------------------------------- level-ups

  /** Three to choose from; `relics` alone where one was promised, while the run has room for one or one can still grow. */
  private choices(relics = false): Choice[] {
    const three = this.deal(relics);
    return relics && three.every((c) => c.kind === 'boon') ? this.deal(false) : three;
  }
  /** The weapon carried whose partner this passive is, not yet evolved. */
  private pairOf(id: PassiveId) { return (Object.keys(EVOLUTIONS) as WeaponId[]).find((w) => EVOLUTIONS[w].with === id && this.arsenal.level(w) > 0 && !this.arsenal.evolved.has(w)); }
  /** Is a weapon at its last level waiting for this passive? */
  private waits(id: PassiveId) { return (Object.keys(EVOLUTIONS) as WeaponId[]).some((w) => EVOLUTIONS[w].with === id && this.arsenal.level(w) >= 6 && !this.arsenal.evolved.has(w)); }
  /** Three gifts not yet had (nor banished); fewer than three left and the usual card comes instead. */
  private giftDeal(): Choice[] {
    const left = this.gifts.size >= GIFTS_MOST + (earlyGift(hordeOf(this.save)) ? 1 : 0) ? [] : GIFT_IDS.filter((id) => !this.gifts.has(id) && !this.banned.has(key({ kind: 'gift', id }))), out: Choice[] = [];
    if (left.length < 3) return [];
    while (out.length < 3) out.push({ kind: 'gift', id: left.splice(Math.floor(Math.random() * left.length), 1)[0] });
    return out;
  }
  private deal(only: boolean): Choice[] {
    const a = this.arsenal, own = KIT[this.heroId].weapon, all: { c: Choice; w: number }[] = [];
    const pool = { push: (o: { c: Choice; w: number }) => { if (!this.banned.has(key(o.c))) all.push(o); } };
    if (!only && a.level(own) < 6) pool.push({ c: { kind: 'weapon', id: own }, w: 4 });
    const relics = a.relics();
    for (const id of RELICS) {
      const lv = a.level(id);
      if (lv > 0 && lv < 6) pool.push({ c: { kind: 'weapon', id }, w: 3 });
      else if (!lv && relics.length < RELIC_SLOTS) pool.push({ c: { kind: 'weapon', id }, w: 2 });
    }
    // The partner a finished weapon still waits for comes three times as often.
    if (!only) for (const id of Object.keys(PASSIVES) as PassiveId[]) if (this.passives[id] < PASSIVES[id].max) pool.push({ c: { kind: 'passive', id }, w: 2 * (!this.passives[id] && this.waits(id) ? 3 : 1) });
    const out: Choice[] = [];
    while (out.length < 3 && all.length) {
      let r = Math.random() * all.reduce((s, p) => s + p.w, 0), i = 0;
      for (; i < all.length - 1; i++) { r -= all[i].w; if (r <= 0) break; }
      out.push(all.splice(i, 1)[0].c);
    }
    if (out.length < 3) out.push({ kind: 'boon', id: 'heal' });
    if (out.length < 3) out.push({ kind: 'boon', id: 'silver' });
    return out;
  }

  /** A choice as its card says it: its name and picture, how far it has come, what this step does, what it can become. */
  private describe(c: Choice): { name: string; icon: string; kind: Kind; tag: string; have: number; max: number; does: string; last: string } {
    if (c.kind === 'weapon') {
      const def = WEAPONS[c.id], lv = this.arsenal.level(c.id), e = EVOLUTIONS[c.id], max = def.levels.length + 1, has = this.passives[e.with] > 0, partner = PASSIVES[e.with].name;
      return { name: def.name, icon: PICTURE[c.id], kind: 'weapon', tag: lv ? `Level ${lv + 1} of ${max}` : 'New', have: lv, max, does: lv ? def.levels[lv - 1] : def.desc, last: has ? `${partner}: you have it. ${lv + 1 >= max ? 'The next chest evolves it' : `Evolves at level ${max}`}` : `Needs ${partner} to evolve` };
    }
    if (c.kind === 'passive') {
      const p = PASSIVES[c.id], lv = this.passives[c.id], pair = this.pairOf(c.id), at = pair ? this.arsenal.level(pair) : 0;
      // A passive that will evolve a weapon already carried says so.
      return { name: p.name, icon: PICTURE[c.id], kind: pair ? 'partner' : 'passive', tag: lv ? `Level ${lv + 1} of ${p.max}` : 'New', have: lv, max: p.max, does: p.desc, last: pair ? (at >= 6 ? `${WEAPONS[pair].name} waits only for this` : `${WEAPONS[pair].name} evolves with it at level 6`) : '' };
    }
    if (c.kind === 'gift') { const g = GIFTS[c.id]; return { name: g.name, icon: g.icon, kind: 'gift', tag: 'Gift', have: 0, max: 0, does: g.desc, last: '' }; }
    return c.id === 'heal' ? { name: 'Rest', icon: 'heart', kind: 'boon', tag: 'Boon', have: 0, max: 0, does: 'Recover half your health', last: '' } : { name: 'Silver', icon: 'store', kind: 'boon', tag: 'Boon', have: 0, max: 0, does: `+${int(30 * this.stage)} silver`, last: '' };
  }

  take(c: Choice) {
    if (c.kind === 'weapon') this.arsenal.raise(c.id);
    else if (c.kind === 'passive') {
      this.passives[c.id]++;
      if (c.id === 'vigor') { const before = this.maxHp; this.maxHp = this.baseMaxHp(); this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - before) + this.maxHp * 0.2); }
    } else if (c.kind === 'gift') this.gifts.add(c.id);
    else if (c.id === 'heal') this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.5);
    else this.silver += 30 * this.stage;
  }

  private openLevelUp() {
    this.pendingLevels--;
    const title0 = calm(this.giftName), title = title0 || `Level ${this.level - this.pendingLevels}`; this.giftName = '';
    const relic = this.giftRelic; this.giftRelic = false;
    // The sixth level and the twelfth bring a gift (a chest's or an altar's card never does).
    const gifted = !relic && this.giftsDue > 0 && !title0 && this.giftDeal().length > 0;
    if (gifted) this.giftsDue--;
    const offers = () => { const g = gifted ? this.giftDeal() : []; return g.length ? g : this.choices(relic); };
    let opts = offers(), banishing = false;
    sfx('levelup', { vol: 0.6 }); haptic('select');
    this.pauseField(true);
    const pick = (c: Choice) => {
      if (!banishing) { this.chose(c); return; }
      // A banished choice never comes again this run; the offer is drawn afresh.
      this.banned.add(key(c)); this.banishes--; banishing = false;
      opts = offers(); sfx('uiBack'); draw('hz_card_0');
    };
    const reroll = () => { if (this.rerolls <= 0) return; this.rerolls--; banishing = false; opts = offers(); sfx('uiConfirm'); draw(); };
    const banish = () => { if (this.banishes <= 0 && !banishing) return; banishing = !banishing; draw(); };
    // At the largest text there is room for the three, or for the word and the steps beside them, not both.
    const big = settings.textSize === 'xl' || settings.textSize === 'xxl';
    const left = (word: string, n: number) => [word, h('small', null, big ? `${n}` : `${n} left`)];
    const parts = () => ({ k: 'hz_level', sudden: true, title: opts[0].kind === 'gift' ? 'A gift' : title, sub: banishing ? 'Choose one to banish from this run' : opts[0].kind === 'gift' ? 'One of three' : 'Choose one', body: [h('div', { class: 'three' }, opts.map((c, i) => {
      const d = this.describe(c);
      return h('button', { type: 'button', class: 'way hz-card' + (banishing ? ' hz-banish' : ''), 'data-nav': '', 'data-k': `hz_card_${i}`, 'data-autofocus': i === 0 ? '' : undefined, onclick: () => pick(c) },
        h('span', { class: 'hd' }, cardTile(this, d.kind, d.icon, c.kind === 'weapon' ? c.id : undefined), h('span', null, h('b', null, d.name), h('span', null, kindMark(d.kind), d.tag))), d.max && !big ? cells(d.max, d.have) : null, h('span', { class: 'does' }, d.does), d.last ? h('span', { class: 'last' }, d.last) : null);
    }))], foot: [button(left('Reroll', this.rerolls), reroll, { k: 'hz_reroll' }), button(banishing ? 'Cancel banish' : left('Banish', this.banishes), banish, { k: 'hz_banish' })] });
    const card = sheet(false, parts(), undefined, 'bare');
    const draw = (focus?: string) => {
      card.draw(parts(), focus);
      for (const [k, off] of [['hz_reroll', this.rerolls <= 0], ['hz_banish', this.banishes <= 0 && !banishing]] as const) (card.el.querySelector(`[data-k=${k}]`) as HTMLButtonElement).disabled = off;
    };
    draw();
    this.overlay = card.close;
    // AUTO chooses too, after a breath to read the offer: a weapon or a passive before a boon.
    // (A real timer: the card holds the scene's own clock.)
    if (this.auto) { const card = this.overlay; window.setTimeout(() => { if (this.overlay === card && this.auto && !banishing && this.scene.isActive()) pick(opts.find((c) => c.kind !== 'boon') ?? opts[0]); }, 1100); }
    const keys = (e: KeyboardEvent) => {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (i >= 0 && opts[i]) { e.preventDefault(); pick(opts[i]); }
      // R is the transformation's key too: a press of the fight's spends nothing here.
      else if (e.code === 'KeyR') { if (!card.stray()) reroll(); }
      else if (e.code === 'KeyB') banish();
    };
    window.addEventListener('keydown', keys);
    this.closeKeys = () => window.removeEventListener('keydown', keys);
  }
  private closeKeys: (() => void) | null = null;
  /** For the tests: the offer on the open card. */
  get offer() { return Array.from(document.querySelectorAll('.hz-card .hd b')).map((b) => b.textContent); }

  private chose(c: Choice) {
    this.take(c);
    this.closeCard();
    // The card never gives him back to a foe already on him.
    this.arsenal.shove(this.hero.x, this.hero.y, 80, 220); this.arsenal.wave(this.hero.x, this.hero.y, 1, 0xe8dcc0); this.invuln = Math.max(this.invuln, 0.3);
  }

  private closeCard() {
    this.overlay?.(); this.overlay = null;
    this.closeKeys?.(); this.closeKeys = null;
    // The press that closed the card is not also a dash or a cast.
    input.flush();
    this.pauseField(false);
  }

  private pauseField(on: boolean) {
    this.ui.release();
    if (on) this.tweens.pauseAll(); else this.tweens.resumeAll();
    if (on) this.time.paused = true; else this.time.paused = false;
  }

  // ---------------------------------------------------------------- cards: pause, a cleared stage, the end

  /** Between runs: spend embers on the board, choose hardships (from a best stage of 3) and the kind of run. */
  private openCamp() {
    this.pauseField(true);
    const hs = hordeOf(this.save), td = dayHorde(), keep = () => { writeSave(this.save); page.draw(parts()); };
    const begin = () => {
      this.closeCard();
      this.bb = boardBonus(hs); this.muts = activeMuts(hs);
      const mode = hs.mode ?? 'endless';
      if (mode === 'day') { this.muts = [dayHorde().mut.id]; this.dayFirst = !dayRunUsed(hs); }
      this.rerolls = 3 + this.bb.redraws; this.banishes = 3 + this.bb.banishes; this.pendingLevels += this.bb.levels;
      this.light.veil = this.muts.includes('moonless') ? 0.6 : 1;
      const relic = startRelic(hs);
      if (relic) this.arsenal.raise(relic);
      // Today's stages hold the same events, in the same places, for everyone.
      if (mode === 'day') { this.event.seed = `day:${dayHorde().key}`; this.event.stage(this.stage); }
      this.setOut(mode);
      // From the camp, a hardship's own ×1.x already counts; today's run adds its own on top.
      this.maxHp = this.hp = this.baseMaxHp();
    };
    const parts = () => {
      const mode = hs.mode ?? 'endless', used = dayRunUsed(hs), embers = hs.embers ?? 0, relic = startRelic(hs), done = DEEDS.filter((d) => deedDone(hs, d)).length, chosen = activeMuts(hs).length, ready = BOARD.filter((b) => { const r = rank(hs, b.id); return r < b.max && embers >= costOf(b.id, r); }).length;
      const way = (id: HordeMode, name: string, says: string) => { const r = offer({ k: `hz_mode_${id}`, name, says, on: mode === id, go: () => { hs.mode = id; keep(); } }); if (mode === id) r.classList.add('primary'); return r; };
      const muts = mode === 'day' ? [td.mut] : mutsHad(hs).filter((m) => (hs.muts ?? []).includes(m.id)), gain = mutBonus(muts.map((m) => m.id)) * (mode === 'day' ? DAY_EMBERS : mode === 'night' ? NIGHT_BONUS : mode === 'sally' ? SALLY_BONUS : 1);
      return { k: 'hz_camp', title: 'The camp', sub: `Best stage ${hs.best}${hs.nights ? `, ${count(hs.nights, 'Night')} held` : ''}${hs.folk ? `, ${int(hs.folk)} brought in` : ''}`, purse: [ic('ember'), h('b', { 'data-k': 'hz_camp_embers' }, int(embers)), 'embers'],
        body: [h('div', { class: 'cols2' }, h('section', null, head('This run'),
          way('sally', 'The Sally', `Three lands, then dawn, embers ×${SALLY_BONUS}`), way('night', 'The Long Night', `Ends with its fifth monarch, embers ×${NIGHT_BONUS}`), way('day', 'Today\'s Horde', `${td.mut.name}, embers ×${DAY_EMBERS}. ${used ? 'Practice: today\'s run is spent' : 'Ranked: one run'}`), way('endless', 'Endless', 'Lands without end'),
          standardsSection(hs)),
        h('section', null, fold('hz_board', `Kept for every run${ready ? `, ${ready} within reach` : ''}`, ready > 0, BOARD.map((b) => {
          const r = rank(hs, b.id), c = costOf(b.id, r), full = r >= b.max;
          const row = offer({ k: `hz_board_${b.id}`, name: b.name, says: b.per, icon: KEPT[b.id], shut: full, off: !full && embers < c ? `needs ${int(c - embers)}` : null, price: full ? 'full' : h('span', { class: 'price' }, ic('ember'), int(c)), go: () => { if (buy(hs, b.id)) { sfx('chest'); keep(); } } });
          row.setAttribute('aria-label', `${b.name}, ${b.per}, rank ${r} of ${b.max}${full ? ', full' : `, ${c} embers`}`);
          const bar = cells(b.max, r); bar.style.width = `${b.max * 18}px`; row.querySelector('.r')!.before(bar);
          return row;
        })),
        mutsOpen(hs) ? fold('hz_muts', `Hardships, ${chosen ? `${chosen} chosen` : 'more embers'}`, chosen > 0, mutsHad(hs).map((m) => tickRow({ k: `hz_mut_${m.id}`, name: m.name, says: m.says, side: `+${Math.round(m.embers * 100)}%`, on: (hs.muts ?? []).includes(m.id), go: () => { toggleMut(hs, m.id); keep(); } }))) : head('Hardships', `from stage ${MUT_OPEN}, or a Sally held`),
        fold('hz_deeds', `Deeds, ${done} of ${DEEDS.length} done`, done > 0, h('p', null, 'Each opens a relic a run can begin with, one at a time.'), DEEDS.map((d) => {
          const open = deedDone(hs, d), on = relic === d.relic, n = tally(hs, d.id);
          return offer({ k: `hz_deed_${d.id}`, name: open ? `Begin with ${d.name}` : d.name, says: open ? WEAPONS[d.relic].desc : d.says, on, icon: on ? 'check' : PICTURE[d.relic], shut: !open, price: open ? (on ? 'Chosen' : undefined) : `${n} of ${d.goal}`, go: () => { chooseStart(hs, d.relic); keep(); } });
        }), OPENS.map((o) => {
          if (!o.start) return null;
          const id = o.start, open = startOpen(hs, id), on = relic === id;
          return offer({ k: `hz_start_${id}`, name: open ? `Begin with the ${o.name}` : o.name!, says: open ? WEAPONS[id].desc : 'Raise the lands\' standards', on, icon: on ? 'check' : PICTURE[id], shut: !open, price: open ? (on ? 'Chosen' : undefined) : `${standardsOf(hs)} of ${o.at}`, go: () => { chooseStart(hs, id); keep(); } });
        }))))],
        note: `${mode === 'day' ? 'Today\'s Horde' : mode === 'night' ? 'The Long Night' : mode === 'sally' ? 'The Sally' : 'Endless'}${muts.length ? ` with ${muts.map((m) => m.name).join(', ')}` : ''}${gain > 1 ? `, embers +${pct(gain - 1)}` : ''}`,
        foot: [button('Leave', () => { this.closeCard(); this.leave(); }, { k: 'hz_camp_leave' }), primary('Begin', begin, { k: 'hz_begin', auto: true })] };
    };
    const page = sheet(true, parts(), undefined, 'camp');
    this.overlay = page.close;
  }

  private openPause() {
    if (this.overlay) return;
    // The run is won and only the dawn is left: put away now it is counted and kept, not left waiting under a card.
    if (this.held) { this.openResults(true); return; }
    this.pauseField(true);
    const resume = () => this.closeCard();
    this.overlay = sheet(false, { k: 'hz_paused', toggles: true, title: 'Paused', sub: `Stage ${this.stage}, ${this.biome.name}`, body: [this.statRows()], foot: [button('Leave with the spoils', () => { this.closeCard(); this.openResults(true); }, { k: 'hz_leave' }), primary('Resume', resume, { k: 'hz_resume', auto: true })] }, resume).close;
  }

  private openCleared(spoil: Loot) {
    if (this.newStandards) { this.newStandards = 0; this.stood3 = this.biome.id; writeSave(this.save); }
    if (this.dead) return;
    if (this.overlay) { this.time.delayedCall(300, () => this.openCleared(spoil)); return; }
    // A run with an end is held here: its last monarch has fallen, and the dark lifts.
    if ((this.night && this.stage >= NIGHT_STAGES) || (this.sally && this.stage >= SALLY_STAGES)) {
      this.held = true;
      this.gate.dawn(this.hero.x, this.hero.y);
      this.ui.banners('Dawn', 'The road is clear', 2.4, 'gate'); sfx('gatesOpen', { vol: 0.6 }); haptic('phase');
      return;
    }
    this.pauseField(true);
    const on = roads(this.event.seed, this.crossed, this.sally).slice(0, this.daily ? 1 : roadsOn(hordeOf(this.save)));
    const take = (r: Road) => {
      this.closeCard();
      this.heal(r.boon === 'well' ? BOON.well : BOON.rest);
      this.nextLand = r.land; this.startStage(this.stage + 1);
      if (r.boon === 'family') this.welcome(BOON.family);
      else if (r.boon === 'relic') { this.gift('A relic by the road'); this.giftRelic = true; }
      else if (r.boon === 'rich') this.rich = BOON.rich;
      else if (r.boon === 'store') { this.rerolls++; this.banishes++; }
      this.ui.toast(BOONS[r.boon].name);
    };
    const row = (r: Road, i: number) => offer({ k: i ? `hz_road_${i}` : 'hz_next', auto: !i, name: r.land.name, pic: landPicture(this, r.land), go: () => take(r),
      says: [`${calm(BOSS_NAMES[r.land.boss][0])} waits there, and ${r.land.says}. `, h('b', { class: 'gold', style: 'display:block;font-weight:600' }, `${BOONS[r.boon].name}: ${BOONS[r.boon].says}`)] });
    this.overlay = sheet(false, { k: 'hz_cleared', sudden: true, title: `Stage ${this.stage} cleared`, sub: `Spoils: ${this.lootName(spoil)}`, body: [head(on.length > 2 ? 'Three roads on' : on.length > 1 ? 'Two roads on' : 'The road on', this.sally ? `land ${this.stage + 1} of ${SALLY_STAGES}` : this.night ? `land ${this.stage + 1} of ${NIGHT_STAGES}` : undefined), ...on.map(row), this.standardLine(), head('The run so far'), this.statRows()],
      foot: [button('Leave with the spoils', () => { this.closeCard(); this.openResults(true); }, { k: 'hz_leave' })] }).close;
    const card = this.overlay;
    // The likelier road's ground is painted while the card is read, so taking it does not hitch.
    window.setTimeout(() => { if (this.overlay === card && this.scene.isActive()) this.terrain.bake(on[0].land); }, 250);
    // AUTO takes the first road once the spoils have been seen.
    if (this.auto) window.setTimeout(() => { if (this.overlay === card && this.auto && this.scene.isActive()) (document.querySelector('[data-k=hz_next]') as HTMLButtonElement | null)?.click(); }, 2600);
  }

  /** The land's three pennants as they stand now, under the roads. */
  private standardLine() {
    const land = this.biome, bits = hordeOf(this.save).lands?.[land.id] ?? 0, won = this.stood3 === land.id; this.stood3 = '';
    return h('div', { class: 'kv2', 'data-k': 'hz_raised' }, h('span', null, won ? 'A standard raised here' : 'The standards here'), pennants(bits, 1.15));
  }
  private stood3 = '';

  /** Back to where this run was begun from. */
  private leave() { void (this.from === 'world' ? startScene(this, 'world', { fresh: false }) : startScene(this, 'title')); }

  private openResults(left: boolean) {
    if (this.overlay) return;
    const reached = this.stage, best = this.bank();
    this.pauseField(true);
    const mode = this.daily ? 'Today\'s Horde' : this.night ? 'The Long Night' : this.sally ? 'The Sally' : 'The Horde', name = KIT[this.heroId].name, bonus = [this.muts.length ? `+${pct(mutBonus(this.muts) - 1)} for the hardships` : '', this.held ? (this.night ? '+50% for the Night held' : '+20% for the field held') : '', this.eventEmbers ? `${int(this.eventEmbers)} of them the caravans'` : ''].filter(Boolean);
    const rec = hordeOf(this.save), held = this.night ? `${count(rec.nights ?? 0, 'Night')} held.` : `${rec.sallies === 1 ? 'One Sally' : `${int(rec.sallies ?? 0)} Sallies`} held.`;
    const said = (k: string, line: string) => h('p', { class: 'dim', 'data-k': k }, line);
    const page = resultPage({ k: 'hz_results', sudden: !left || this.held, over: `${mode}, as ${name}`, title: this.held ? (this.night ? 'The Night is held' : 'The field is held') : left ? 'Back within the gate' : 'Carried back to the gate',
      figure: int(this.held ? this.folk : reached), unit: this.held ? 'came in at the gate' : reached === 1 ? 'stage reached' : 'stages reached', best: this.held ? held : best ? h('span', { class: 'new-best' }, 'A new best') : `Your best is ${this.save.horde?.best ?? reached}.`,
      takings: this.stats(true), more: [h('div', { class: 'kv2', 'data-k': 'hz_embers' }, h('span', null, 'Embers'), h('b', { class: 'gold' }, `+${int(this.embersWon)}`, h('small', null, `${int(hordeOf(this.save).embers ?? 0)} to spend`))), ...this.raised.map((l) => h('p', { 'data-k': 'hz_standard' }, l)), bonus.length ? said('hz_bonus', bonus.join(', ')) : null,
        left ? null : said('hz_kept', 'What you gathered is kept. The gate held.'), this.firstRun ? said('hz_open', 'The camp is open: spend embers there before the next.') : null,
        this.daily ? said('hz_day_said', this.dayFirst ? `Today's Horde: stage ${reached}, ${int(this.kills)} foes. That is today's ranked run.` : 'Today\'s Horde: practice. Your ranked run for today is already spent.') : null, ...this.deedNews.map((l) => said('hz_deed_done', l)), ...this.dayNews.map((l) => said('hz_day', l))],
      verse: left && !this.held ? undefined : this.held && this.sally ? '“I will not be afraid of ten thousands of people, that have set themselves against me round about.” — Psalm 3:6 (KJV)' : this.held ? '“weeping may endure for a night, but joy cometh in the morning.” — Psalm 30:5 (KJV)' : '“Rejoice not against me, O mine enemy: when I fall, I shall arise” — Micah 7:8 (KJV)',
      main: { text: 'Fight again', k: 'hz_again', go: () => { this.closeCard(); this.scene.restart({ from: this.from }); } },
      others: [shareButton({ mode: this.daily ? `Today's Horde · ${dayHorde().key}` : mode, big: `${reached}`, unit: this.held ? (this.night ? 'THE NIGHT HELD' : 'THE FIELD HELD') : 'STAGE REACHED', lines: [['Foes', int(this.kills)], ['Embers', int(this.embersWon)]], rules: this.muts.length ? MUTATORS.filter((m) => this.muts.includes(m.id)).map((m) => m.name).join(' · ') : undefined }),
        button('Leave', () => { this.closeCard(); this.leave(); }, { k: 'hz_return' })] });
    this.overlay = page.close;
  }

  /** What the run has brought, as rows. */
  private stats(spoils = false): [string, string][] {
    const out: [string, string][] = [['Foes felled', int(this.kills)], ...(this.held ? [] : [['Level', int(this.level)] as [string, string]]), ['Silver', int(this.silver)], ['Journey XP', int(this.bankXp())]], row = (k: string, v: string) => { out.push([k, v]); };
    const ev = this.event.won, held = ([['altars', ev.shrine], ['caravans', ev.caravan], ['braziers', ev.brazier]] as [string, number][]).filter(([, n]) => n > 0);
    if (held.length) row('Events', held.map(([k, n]) => `${k} ${n}`).join(', '));
    if (this.folk && !this.held) row('Brought in', `${int(this.folk)} people`);
    if (this.uriLevels || this.barakLevels) row('Uri and Barak', `level ${uriOf(this.save).level}${this.uriLevels ? ` (+${this.uriLevels})` : ''} and ${kitOf(this.save, 'barak').level}${this.barakLevels ? ` (+${this.barakLevels})` : ''}`);
    if (this.loot.length) row('Gear', this.loot.length > (spoils ? 1 : 3) ? `${this.loot.length} pieces${this.loot.some((l) => l.legend) ? `, ${count(this.loot.filter((l) => l.legend).length, 'power')}` : ''}` : this.loot.map((l) => this.lootName(l)).join(', '));
    if (!spoils) { const weapons = [...this.arsenal.lv.entries()].filter(([id]) => !WEAPONS[id].hero || this.arsenal.evolved.has(id)).map(([id, lv]) => this.arsenal.evolved.has(id) ? EVOLUTIONS[id].name : `${WEAPONS[id].name} ${lv}`); if (weapons.length) row('Relics', weapons.join(', ')); }
    if (this.streak.best >= STREAK.shown) row('Longest streak', int(this.streak.best));
    if (this.gifts.size) row(this.gifts.size > 1 ? 'Gifts' : 'Gift', [...this.gifts].map((id) => GIFTS[id].name).join(', '));
    return out;
  }
  private statRows() { return h('div', { class: 'cols2 even stats' }, this.stats().map(([k, v]) => h('div', { class: 'kv2' }, h('span', null, k), h('b', null, v)))); }

  private lootName(l: Loot) { return l.item && ITEMS[l.item] ? ITEMS[l.item].name + (l.legend && LEGENDS[l.legend] ? `, ${rankedName(this.save, l.legend)}` : '') : l.silver ? `${int(l.silver)} silver` : 'a keepsake'; }
  /** The run's gems are worth more to the journey the deeper it went. */
  private bankXp() { return Math.round(this.gemXp * (1.7 + this.stage * 0.22)); }

  /** The run's earnings into the save, once. True when this stage is a new best. */
  private bank() {
    if (this.banked) return false;
    this.banked = true;
    const s = this.save, xp = this.bankXp();
    s.silver += this.silver;
    gainXp(s, xp);
    archerGainXp(s, xp);
    this.uriLevels = uriGainXp(s, xp);
    this.barakLevels = kitGainXp(s, 'barak', xp);
    for (const l of this.loot) {
      if (!l.item || !ITEMS[l.item]) { if (l.silver) s.silver += l.silver; continue; }
      const it = makeItem(l.item, (l.rarity ?? ITEMS[l.item].rarity) as Rarity);
      it.isNew = true;
      if (l.power) it.lootPower = l.power;
      if (l.legend) it.legend = l.legend;
      if (l.perk) it.perk = l.perk;
      s.inventory.push(it);
    }
    const rec = hordeOf(s), fresh = this.stage > rec.best;
    this.embersWon = Math.round(embersFor(this.kills, this.stage, this.muts, this.held && this.night) * (this.daily ? DAY_EMBERS : 1) * (this.held && this.sally ? SALLY_BONUS : 1)) + this.eventEmbers;
    this.deedNews = bankEvents(rec, this.event.won).map((d) => `A deed is done: ${d.name} can begin a run, at the camp`);
    if (this.daily && this.dayFirst) { recordDayRun(rec, this.stage, this.kills); (s.flags as Record<string, number>).day_horde_runs = Number(s.flags.day_horde_runs ?? 0) + 1; }
    rec.embers = (rec.embers ?? 0) + this.embersWon;
    if (this.held && this.night) rec.nights = (rec.nights ?? 0) + 1;
    if (this.held && this.sally) rec.sallies = (rec.sallies ?? 0) + 1;
    rec.folk = Math.min(1e7, (rec.folk ?? 0) + this.folk);
    rec.runs++; rec.kills += this.kills; rec.best = Math.max(rec.best, this.stage); rec.bestKills = Math.max(rec.bestKills, this.kills); rec.bestStreak = Math.max(rec.bestStreak ?? 0, this.streak.best);
    s.kills += this.kills;
    // The Day's calls for the Horde are answered as the run banks.
    this.dayNews = settleDay(s).filter((n) => n.kind !== 'day' && dayTold(s)).map((n) => n.text);
    writeSave(s);
    return fresh;
  }

  // ---------------------------------------------------------------- feel

  private number(x: number, y: number, v: number, crit: boolean) {
    const n = this.nums.find((o) => o.life <= 0);
    if (!n) return;
    this.numT = 0.06;
    n.life = 0.6; n.vy = -40;
    n.t.setText(String(Math.round(v))).setPosition(x, y).setColor(crit ? '#ffd27a' : '#ffffff').setScale(crit ? 0.5 : 0.36).setVisible(true).setAlpha(1).setDepth(95000);
  }
  private numbers(dt: number) {
    this.numT -= dt;
    for (const n of this.nums) {
      if (n.life <= 0) continue;
      n.life -= dt; n.t.y += n.vy * dt; n.vy *= 0.92;
      n.t.setAlpha(Math.min(1, n.life * 3));
      if (n.life <= 0) n.t.setVisible(false);
    }
  }

  shake(intensity: number, ms: number) { const k = shakeScale(); if (k > 0) this.cameras.main.shake(ms, intensity * k); }
  /** A blow of a shared weight (game/feel.ts TIERS); the Horde has no hit-stop, so only the shake and the vibration. */
  land(tier: Tier) { impact(this.cameras.main, tier); }
  slowMo(scale: number, sec: number) { this.slow = scale; this.slowT = sec; }
  sfx(name: string, vol = 1) { sfx(name, { vol }); }
}

