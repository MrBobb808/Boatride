// The Watch (POLISH_PLAN §18): the idle game inside the game. Elior keeps the broken gate of a ruined city; foes walk
// in from the right and he strikes on his own; every kill pays coins, and coins buy his upgrades below. Ten foes to a
// stage, a gate's boss every tenth stage on a timer; levels open his skills, his shadows and the Shadow Mantle; the
// Ascension trades a run for Seals. Away, the wall keeps paying (half rate, eight hours at most). Its numbers are in
// game/watch/defs.ts, its panel in game/watch/ui.ts; its progress is the save's optional `watch`.
import '../../../remnant/src/ui/styles.css';
import { installRecorded } from '../game/recorded';
import { READ } from '../game/hud/kit';
import { int } from '../../../remnant/src/core/fmt';
import Phaser from 'phaser';
import { loadSave, newSave, writeSave, type PhaserSave } from '../game/save';
import { settleDay } from '../game/day';
import { dayTold } from '../game/posts';
import { actionAtlas, actionFrame, freeAtlas, settleFrame, warmAtlas, LINK_T, RUN_PHASES, ACTION_FOOT, ACTION_CELL } from '../game/actionArt';
import { FOES, type BossId, type FoeKind } from '../game/horde/defs';
import { sceneOf, LAYER_KEYS, WATCH_BOSSES, type Layer } from '../game/watch/scenes';
import propsUrl from '../assets/cc0/props.png';
import propsJson from '../assets/cc0/props.json?url';
import demonUrl from '../assets/cc0/watch-demon.png';
import bladesUrl from '../assets/cc0/blades.png';
import { bossScale } from '../game/bosses';
import { music } from '../classic/shim/music';
import { settings } from '../classic/shim/settings';
import { sfx } from '../../../remnant/src/audio/audio';
import { haptic } from '../../../remnant/src/core/haptics';
import { input } from '../../../remnant/src/core/input';
import { safe, measureSafe } from '../../../remnant/src/ui/safe';
import * as D from '../game/watch/defs';
import { WatchUI } from '../game/watch/ui';
import { plural } from '../game/watch/ascendTab';
import { simulateAway, applyAway, closeGap } from '../game/watch/offline';
import { pace } from '../game/watch/balance';
import * as A from '../game/watch/ascension';
import { tally, rollDays, claim, type ChestPrize } from '../game/watch/daily';
import { openChest } from '../game/watch/chests';
import { climb, runDungeon, migrateTower, type Climb, type DungeonId, type DungeonRun } from '../game/watch/tower';
import { smoothShake, impact, type Tier } from '../game/feel';
import { UriWall } from '../game/watch/uriWall';
import { WallFront, WALL_SEEN } from '../game/watch/wall';
import { CAPE_STEPS } from '../game/watch/capes';
import { CoinArcs, Strings } from '../game/watch/wallFx';
import { Holder } from '../game/watch/holder';
import { TELL } from '../game/tells';
import { TirzahWall } from '../game/watch/tirzahWall';
import { GiftFx } from '../game/watch/giftFx';
import { AscendShow } from '../game/watch/ascendShow';
import { paintSky } from '../game/watch/dawn';
import { type BandHost, ShadowBand, pickFoe, SHADOW_ORDER, ESSENCE_OF, BOSS_ESSENCE, UNLOCK_COST, SHADOW_MAX, levelCost, owned, shadowName, type ShadowId } from '../game/watch/shadows';
import type { EchoRole } from '../../../remnant/src/game/data';
import { startScene } from '../game/scenes';
import { cardsDue, firstCards } from '../game/firstCards';
import { lateArt, finishLateArt } from '../game/lateArt';

/** The wall's world: 300 units across, the ground at 146; Elior stands at 82 and reaches 30 ahead. */
const SW = 300, GROUND = 146, HOME = 82, REACH = 30;
/** What the camera shows of it: this many units across an upright phone, or its half of one held sideways, so the
 * fighters stand large; and the least of its height. How far it leads him, and how far the place is painted past the
 * view on every side, so that a shake never shows an edge. */
const VIEW_W = 200, VIEW_SIDE = 222, VIEW_H = 170, LEAD = 43, OVER = 16;
/** From the floor to the top of his health bar. */
const HEAD = 68;
/** How large the fighters are drawn: he at his art's own pixels, the rest in proportion. */
const HERO = 1, FOE = 1.22, PROP = 1.15;
/** On a rush he runs this fast (world units a second) and stands this far up the road. */
const RUN = 74, RUSH_X = 108;
/** A staged combo's step, in seconds; the world runs at CINE_SLOW of its pace while one plays. */
const STEP = 0.42, CINE_SLOW = 0.25;
/** How long a foe the Comet throws hangs before it comes down (the launch's hit to the fall's). */
const LIFT = 0.42;
/** How long a felled foe takes to go, and an elite's execution before it does; a holder's fall, and one at a gate won before. */
const DYING = 0.35, EXEC = 0.22, FALL = 2.6, FALL_AGAIN = 1;
/** Not Weary: how long he kneels. The Sundered Chains: the throw, and the haul. */
const KNEEL = 0.8, HOOK = 0.24, HAUL = 0.25;
/** Reduce motion, as the phone asks for it. */
const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The glow of each ability's name as it is called. */
const CALL_GLOW: Record<D.AbilityId, string> = { strike: '#e2b85a', pillar: '#ff8a3a', phantom: '#b48cff', storm: '#9fd8ff', comet: '#fff1c4', balm: '#7ae0a0', judgment: '#ffd27a' };
/** The scenes' painted floor sits a little below the fighters' feet; under it, the ground band. */
const FLOOR = GROUND + 4;
/** The CC0 scene layers (src/assets/cc0/scenes), by key. */
const LAYER_URLS = Object.fromEntries(Object.entries(import.meta.glob('../assets/cc0/scenes/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
  .map(([path, url]) => [path.replace(/^.*\/(.*)\.png$/, '$1'), url]));
/** The bosses' atlases (game/bosses.ts cuts their frames) and how many frames each has. */
const BOSS_TEX: Record<BossId, [string, number]> = { beast_monarch: ['varkhos', 8], plague_monarch: ['morvane', 8], cinder_monarch: ['azkar', 4] };

interface WFoe {
  img: Phaser.GameObjects.Image; kind: FoeKind; id: string;
  x: number; hp: number; max: number; dmg: number; speed: number;
  alive: boolean; dying: number; atkT: number; animT: number; flash: number; strikeT: number;
  /** The gate's holder (a key of WATCH_BOSSES), or none. */
  boss: string | null;
  /** A major foe (gold, tougher, leaves essence), and a mage's chill on its blows. */
  elite: boolean;
  chill: number;
  /** Thrown up by the Comet: how long until it comes down. */
  liftT: number;
  /** Its last blow was a Rush (a gate's holder). */
  rush?: boolean;
  /** How it goes when it falls: its light fades; a closing cut throws it; a critical one splits it; an elite takes the
   * execution (`exec`: it stands until the blow lands). */
  end: '' | 'thrown' | 'split' | 'exec';
}
/** One swing: its clip and timing, what it hits (a foe, every foe within `aoe` ahead, or the one before him), and
 * what follows it (the Comet's fall). */
interface Shot { clip: string; t: number; dur: number; hitAt: number; hit: boolean; mult: number; target?: WFoe | null; aoe?: number; /** The last cut of a string. */ close?: boolean; then?: Shot; heal?: number;
  /** The ability's light where it lands. */
  fx?: 'strike' | 'launch' | 'comet' | 'storm' }
/** A staged combo: he steps through the dark from mark to mark, a cut on each, while the world all but stops. */
interface Cine { name: string; steps: { foe: WFoe; x: number; face: 1 | -1; clip: string; mult: number }[]; i: number; t: number; home: number }

export class Watch extends Phaser.Scene {
  save!: PhaserSave;
  w!: D.WatchSave;
  ui!: WatchUI;
  kills = 0;
  /** Foes to fell on this stage (four on the Known Road, else ten). */
  need = D.KILLS_PER_STAGE;
  bossTimeLeft = 0;
  /** The holder's whole clock this fight (the tree's Oath lengthens it). */
  bossTimeMax: number = D.BOSS_TIME;
  /** Relics won while away, for the welcome card. */
  awayRelics: A.RelicDrop[] = [];
  mantleT = 0;
  private from: 'title' | 'world' = 'title';
  /** The first visit's cards are up: the way to take them down. */
  private cards: (() => void) | null = null;
  private hero!: Phaser.GameObjects.Sprite;
  private keys = { base: '', mantle: '' };
  private hp = 100;
  /** His health now (the panel shows it). */
  get heroHp() { return this.hp; }
  private fallen = 0;
  private swingCd = 0;
  private shot: Shot | null = null;
  private loopT = 0;
  private flip = false;
  private foes: WFoe[] = [];
  /** The shadows fighting beside him (game/watch/shadows.ts), and this stage's spawn count (the sixth is a major foe). */
  band!: ShadowBand;
  /** What those who fight beside him ask of the wall. */
  private host!: BandHost;
  /** Uri beside him on the wall, from Watch level 35. */
  uri!: UriWall;
  private spawned = 0;
  /** Tirzah on her tower, from the fourth Ascension; and what the gifts look like. */
  tirzah: TirzahWall | null = null;
  private gift!: GiftFx;
  /** Not Weary: the gate it was last used at, how long he still kneels, and how long nothing touches him after. */
  private wearyGate = 0;
  private kneelT = 0;
  private safeT = 0;
  /** The Sundered Chains: the wait for the next, and the foe on the hook. */
  private chainCd = 2;
  private haul: { f: WFoe; t: number; from: number } | null = null;
  /** Tobiah's Count: the time to his next purchase. */
  private countT = 0;
  private winged = false;
  /** Each ability's wait, in seconds. */
  abilT: Partial<Record<D.AbilityId, number>> = {};
  /** Where he stands (he steps up to meet a foe, and runs on rush stages), which way he faces, and whether he runs. */
  hx = HOME;
  private face: 1 | -1 = 1;
  running = false;
  /** On a rush, a foe that took his running cut and stood: he stops to finish it. */
  private engaged: WFoe | null = null;
  /** A staged combo (Phantom Step, Last Watch) under way. */
  cine: Cine | null = null;
  private strings = new Strings();
  /** The clip he was last in, how long since a swing ended, and his guard or stagger as a blow reaches him. */
  private clipNow = 'idle';
  private fromClip = '';
  private cutClip = '';
  private cutT = 9;
  private settleT = 9;
  private settleQ = 0;
  private reactT = 0;
  private react = 'block';
  /** Seconds until an elite may be executed again, and the lower halves of foes cut in two. */
  private execCd = 0;
  private halves: { img: Phaser.GameObjects.Image; t: number }[] = [];
  private arcs!: CoinArcs;
  /** The gate's holder (game/watch/holder.ts), its break at half health, and its fall being played. */
  holder!: Holder;
  private breakT = 0;
  fall: { f: WFoe; t: number; dur: number; gate: number; prize: string; blade: number; spark: number; told: boolean; news: string } | null = null;
  private prize: { img: Phaser.GameObjects.Image; t: Phaser.GameObjects.Text } | null = null;
  private ghosts: { img: Phaser.GameObjects.Image; life: number }[] = [];
  private cuts: { img: Phaser.GameObjects.Image; t: number; base: number }[] = [];
  private dim!: Phaser.GameObjects.Rectangle;
  /** The view: its size on the canvas, the zoom it rests at, how much sky stands over the floor (in units), and where the
   * camera is now: it eases after him, and draws in for a staged combo. */
  private view = { w: 1, h: 1, zoom: 1, sky: 0, x: SW / 2, z: 1, hud: 0 };
  /** The Ascension being played out (game/watch/ascendShow.ts): the wall waits while it is. */
  rising: AscendShow | null = null;
  /** The dawn his Ascensions have brought, over each place's furthest layer. */
  private dawn: Phaser.GameObjects.GameObject[] = [];
  /** What is seen now, in units: the left and right edges, and just under the bar. */
  private seen = { l: 0, r: SW, t: 0 };
  /** The front of the wall, with its lamps. */
  wall!: WallFront;
  private shades: Phaser.GameObjects.Image[] = [];
  /** Balm's softening, in seconds left. */
  private balmT = 0;
  private tapCd = 0;
  private nums: { t: Phaser.GameObjects.Text; life: number; vy: number; /** The foe a blow's number stands over, its sum, and its age. */ f: WFoe | null; v: number; age: number }[] = [];
  private bursts: { img: Phaser.GameObjects.Image; t: number; base: number; n: number; dur: number }[] = [];
  private pillar!: Phaser.GameObjects.Image;
  /** The abilities' effects: rows of the effects sheets played once as light, some moving or spinning. */
  private fxs: { img: Phaser.GameObjects.Image; t: number; wait: number; base: number; n: number; fd: number; a0: number; spin: number; grow: number; sx: number; sy: number; vx: number; vy: number }[] = [];
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  /** A blow's pause: the world holds for a few hundredths of a second as a heavy ability lands. */
  private stopT = 0;
  private pillarT = -1;
  private aura!: Phaser.GameObjects.Image;
  private hpBar!: Phaser.GameObjects.Graphics;
  private gate = 0;
  /** The scene's painted layers and set pieces (rebuilt at each gate), and the walk on to the next stage. */
  private layers: { ts: Phaser.GameObjects.TileSprite; l: Layer }[] = [];
  private props: Phaser.GameObjects.Image[] = [];
  private walkT = 0;
  private earned = 0;
  private rateT = 0;
  private saveT = 0;
  private uiT = 0;
  private bossName: [string, string] | null = null;
  /** His numbers, worked out once a frame at most (`stats`), and the foes on the wall in order, in one array kept. */
  private st: ReturnType<typeof D.watchStats> | null = null;
  private inFrame = false;
  private pace = 1;
  private order: WFoe[] = [];
  /** The light that stands on the wall while the next Ascension waits, and whether this watch has been told of it. */
  private riseLight!: Phaser.GameObjects.Image;
  private riseTold = false;

  constructor() { super('watch'); }

  init(data: { from?: 'title' | 'world' }) { this.from = data?.from ?? 'title'; }

  /** The places' art (CC0, art/incoming/cc0/CREDITS.md), loaded the first time the Watch opens. */
  preload() {
    lateArt(this);
    for (const key of LAYER_KEYS) if (!this.textures.exists('cc0-' + key)) this.load.image('cc0-' + key, LAYER_URLS[key]);
    if (!this.textures.exists('cc0-church-column')) this.load.image('cc0-church-column', LAYER_URLS['church-column']);
    if (!this.textures.exists('watch-props')) this.load.atlas('watch-props', propsUrl, propsJson);
    if (!this.textures.exists('watch-demon')) this.load.spritesheet('watch-demon', demonUrl, { frameWidth: 192, frameHeight: 176 });
    if (!this.textures.exists('watch-blades')) this.load.image('watch-blades', bladesUrl);
  }

  create() {
    finishLateArt(this);
    installRecorded();
    this.save = (loadSave() as PhaserSave | null) ?? (newSave(false) as PhaserSave);
    this.w = D.migrateWatch(this.save.watch ??= D.newWatch());
    migrateTower(this.w);
    this.cameras.main.setBackgroundColor('#07060a');
    smoothShake(this);
    this.wall = new WallFront(this, FLOOR);
    this.wall.light(A.lampsLit(this.w));
    this.worn = null; this.arm();
    // (Nothing of the fight he left is carried in: its foes are gone.)
    this.hx = HOME; this.cine = null; this.engaged = null; this.shot = null; this.fallen = 0; this.awayRelics = []; this.running = false; this.abilT = {};
    this.hero = this.add.sprite(HOME, GROUND, this.keys.base, 'idle:0').setOrigin(0.5, ACTION_FOOT / ACTION_CELL).setScale(HERO).setDepth(5);
    this.aura = this.add.image(HOME, GROUND - 22, 'glow').setTint(0xb48cff).setBlendMode(Phaser.BlendModes.ADD).setScale(1.4).setAlpha(0).setDepth(4);
    this.hpBar = this.add.graphics().setDepth(8);
    this.riseLight = this.add.image(40, GROUND + 4, 'glow').setOrigin(0.5, 0.92).setTint(0xffd98a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.85, 4.2).setAlpha(0).setDepth(1);
    this.riseTold = false; this.rising = null; this.dawn = [];
    this.foes = [];
    for (let i = 0; i < 6; i++) this.foes.push({ img: this.add.image(0, GROUND, 'foes-ashen', 0).setVisible(false).setDepth(4), kind: FOES.husk, id: 'husk', x: 0, hp: 0, max: 1, dmg: 0, speed: 0, alive: false, dying: 0, atkT: 0, animT: 0, flash: 0, strikeT: 0, boss: null, elite: false, chill: 0, liftT: 0, end: '' as const });
    // The shade each stands in: his, then one a foe.
    this.shades = [];
    for (let i = 0; i < 7; i++) this.shades.push(this.add.image(0, GROUND + 1, 'glow').setTint(0x000000).setAlpha(0.55).setDepth(2.5).setVisible(false));
    // (Asked every step: each host is answered in one array of its own, kept.)
    const host = this, ours: WFoe[] = [], theirs: WFoe[] = [];
    this.band = new ShadowBand(this, {
      get hx() { return host.hx; },
      foesAlive: () => this.standing(ours),
      hit: (f, dmg, big) => this.damage(f as WFoe, dmg, big, true),
      heal: (frac) => { const max = this.stats().maxHp; this.hp = Math.min(max, this.hp + max * frac); },
      flare: (x, y, tint, scale) => this.burst(x, y, 0, scale, tint),
    }, GROUND);
    this.band.rebuild(this.w);
    this.events.once('shutdown', () => this.band.destroy());
    // Uri on the wall from Watch level 35 (game/watch/uriWall.ts), fed through the shadows' host.
    this.host = {
      get hx() { return host.hx; },
      foesAlive: () => this.standing(theirs),
      hit: (f, dmg, big) => this.damage(f as WFoe, dmg, big, true),
      heal: () => {},
      flare: (x, y, tint, scale) => this.burst(x, y, 0, scale, tint),
    };
    this.uri = new UriWall(this, this.host, GROUND);
    this.gift = new GiftFx(this); this.tirzah = null; this.haul = null; this.wearyGate = 0; this.kneelT = 0; this.safeT = 0; this.chainCd = 2;
    this.events.once('shutdown', () => { this.rising?.destroy(); this.rising = null; this.tirzah?.destroy(); this.tirzah = null; this.uri.destroy(); this.wall.destroy(); });
    this.nums = [];
    for (let i = 0; i < 20; i++) this.nums.push({ t: this.add.text(0, 0, '', { fontFamily: READ, fontStyle: '700', fontSize: '22px', color: '#ffffff', stroke: '#0e0d27', strokeThickness: 5 }).setOrigin(0.5).setScale(0.4).setDepth(20).setVisible(false), life: 0, vy: 0, f: null, v: 0, age: 0 });
    this.arcs = new CoinArcs(this, GROUND + 3);
    this.halves = [];
    for (let i = 0; i < 3; i++) this.halves.push({ img: this.add.image(0, 0, 'wt-coin').setDepth(4).setVisible(false), t: -1 });
    this.holder = new Holder(this); this.breakT = 0; this.fall = null; this.prize = null; this.execCd = 0; this.reactT = 0; this.clipNow = 'idle'; this.fromClip = ''; this.cutT = 9; this.settleT = 9;
    this.bursts = [];
    for (let i = 0; i < 8; i++) this.bursts.push({ img: this.add.image(0, 0, 'vfx-impacts', 0).setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setDepth(9), t: -1, base: 0, n: 6, dur: 0.27 });
    // Afterimages left where he stepped from, and the cuts on the foes.
    this.ghosts = [];
    for (let i = 0; i < 10; i++) this.ghosts.push({ img: this.add.image(0, GROUND, this.keys.base, 'idle:0').setOrigin(0.5, ACTION_FOOT / ACTION_CELL).setScale(HERO).setTint(0xb48cff).setTintMode(Phaser.TintModes.FILL).setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setDepth(4.5), life: 0 });
    this.cuts = [];
    for (let i = 0; i < 6; i++) this.cuts.push({ img: this.add.image(0, 0, 'vfx-slashes', 0).setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setDepth(9), t: -1, base: 0 });
    this.dim = this.add.rectangle(SW / 2, FLOOR, 1200, 1600, 0x05040a, 1).setAlpha(0).setDepth(3.5);
    this.fxs = [];
    for (let i = 0; i < 18; i++) this.fxs.push({ img: this.add.image(0, 0, 'vfx-impacts', 0).setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setDepth(9), t: -1, wait: 0, base: 0, n: 1, fd: 0.05, a0: 1, spin: 0, grow: 0, sx: 1, sy: 1, vx: 0, vy: 0 });
    if (!this.textures.exists('wt-spark')) { const g = this.make.graphics({}, false); g.fillStyle(0xffffff, 1).fillRect(1, 0, 1, 3).fillRect(0, 1, 3, 1); g.generateTexture('wt-spark', 3, 3); g.destroy(); }
    this.sparks = this.add.particles(0, 0, 'wt-spark', { emitting: false, lifespan: { min: 280, max: 620 }, speed: { min: 40, max: 150 }, angle: { min: 200, max: 340 },
      gravityY: 220, scale: { start: 1.3, end: 0.3 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD' }).setDepth(9.5);
    this.stopT = 0;
    this.pillar = this.add.image(0, GROUND, 'vfx-abilities-1', 40).setOrigin(0.5, 0.82).setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setDepth(9);
    this.ui = new WatchUI(this);
    // Away: the wall went on at half speed (game/watch/offline.ts). It is applied now, before the stage is set, and
    // saved at once, so the card only reports what is already his.
    const awaySecs = (Date.now() - this.w.last) / 1000;
    const away = awaySecs >= 60 ? simulateAway(this.w, awaySecs) : null;
    if (away) {
      applyAway(this.w, away); for (const g of away.gates) { this.payGate(g); const r = A.rollRelic(this.w, g, Math.random()); if (r) this.awayRelics.push(r); }
      // What the wall did away counts toward the days' quests too.
      tally(this.w, 'kills', away.kills); tally(this.w, 'stages', Math.floor(away.kills / D.KILLS_PER_STAGE)); tally(this.w, 'gates', away.gates.length);
    }
    this.dayTurned(rollDays(this.w), true);
    this.w.last = Date.now();
    if (away) this.persist();
    this.hp = D.watchStats(this.w).maxHp;
    this.kills = 0;
    this.gate = 0;
    this.fit();
    this.startStage(this.w.stage);
    this.scale.on('resize', this.fit, this);
    // Tapping the wall strikes once more: being there is worth something idling is not.
    this.input.on('pointerdown', () => this.tap());
    const onHide = () => { if (document.hidden) this.persist(); };
    document.addEventListener('visibilitychange', onHide);
    this.events.once('shutdown', () => {
      this.persist();
      this.scale.off('resize', this.fit, this);
      document.removeEventListener('visibilitychange', onHide);
      this.ui.destroy();
    });
    music.play(sceneOf(D.gateOf(this.w.stage)).music);
    if (away && (away.coins > 0 || away.to !== away.from)) this.ui.welcome(away, awaySecs);
    // The first time: what to do, what grows and what ends it (game/firstCards.ts). The wall waits behind them.
    else if (cardsDue(this.save, 'watch')) { this.cards = firstCards(this.save, 'watch', () => { this.cards = null; }); this.persist(); }
    this.events.once('shutdown', () => { this.cards?.(); this.cards = null; });
    // A watch that ascended before the wall kept count hears once that it did.
    if (this.w.ascensions > 0 && this.w.risesSeen === undefined) {
      this.w.risesSeen = 0;
      const n = A.lampsLit(this.w);
      this.time.delayedCall(2200, () => this.ui.tell(`The wall has kept count: ${n} ${n === 1 ? 'lamp' : 'lamps'} lit.`));
    }
    if (new URLSearchParams(location.search).has('debug')) (window as unknown as { __remnant: Record<string, unknown> }).__remnant = { ...((window as unknown as { __remnant?: Record<string, unknown> }).__remnant ?? {}), game: this.game, watch: this, watchPace: pace, watchPick: pickFoe, watchStats: D.watchStats, watchMigrate: D.migrateWatch, watchAscension: A, watchDefs: D, settings };
  }

  /** The wall fills the top half of an upright phone, the bar over its sky and the panel below; sideways, the left half,
   * top to foot. */
  private fit() {
    measureSafe();
    const W = this.scale.width, H = this.scale.height, side = W > H * 1.1, k = W / window.innerWidth, v = this.view;
    // Sideways the panel keeps the width its tabs need.
    v.w = side ? Math.round(Math.min(W * 0.52, W - (safe.right + 334) * k)) : W;
    v.hud = this.ui.placeHud(Math.max(safe.top, 6), side, v.w / k) * k;
    // Upright: half the screen and a little more, leaving the panel its 300 px, and never so little that the bar
    // crowds the fight (large text on a small phone).
    v.h = side ? H : Math.round(Math.max(v.hud + 170 * k, Math.min(H * 0.52, H - 300 * k)));
    // As near as the width asks, unless that cuts the sky too low or lifts his head behind the bar; never wider than the
    // place is.
    v.zoom = Math.max(Math.min(v.w / (side ? VIEW_SIDE : VIEW_W), v.h / VIEW_H, (v.h - v.hud) / (WALL_SEEN + HEAD)), v.w / SW);
    const sky = v.h / v.zoom - WALL_SEEN;
    if (Math.abs(sky - v.sky) > 0.5) { v.sky = sky; if (this.gate) this.buildScene(); }
    this.cameras.main.setViewport(0, 0, v.w, v.h);
    this.stepCam(0);
    this.rising?.refit();
    this.ui.layout(v.h / k, (v.h - WALL_SEEN * v.zoom) / k, side, v.w / k);
  }
  /** The camera eases after him: a little ahead, further back when he does not stand alone, between him and a gate's
   * holder in its fight, and in close through a staged combo. The floor keeps its height on the screen throughout.
   * `dt` 0 puts it where it is going at once. */
  private stepCam(dt: number) {
    const v = this.view, half = v.w / v.zoom / 2, boss = this.bossOn(), beside = Math.max(this.band.size, this.uri.shown ? 3 : 0);
    const lead = Phaser.Math.Clamp(half - 22 - 16 * beside, 0, LEAD), z = v.zoom * (this.cine ? 1.14 : 1);
    const at = this.cine ? this.hx : boss ? (this.hx + Math.min(boss.x, SW)) / 2 : this.hx + lead;
    const ease = dt ? 1 - Math.exp(-dt * (this.cine ? 14 : 6)) : 1;
    v.z += (z - v.z) * ease;
    const now = v.w / v.z / 2;
    v.x += (Phaser.Math.Clamp(at, now, SW - now) - v.x) * ease;
    const x = Phaser.Math.Clamp(v.x, now, SW - now), foot = FLOOR + (WALL_SEEN * v.zoom) / v.z, tall = v.h / v.z;
    this.cameras.main.setZoom(v.z).centerOn(x, foot - tall / 2);
    this.seen.l = x - now; this.seen.r = x + now; this.seen.t = foot - tall + v.hud / v.z;
    this.tirzah?.place(this.seen.l, this.seen.t);
  }
  private bossOn(): WFoe | null { for (const f of this.foes) if (f.alive && f.boss) return f; return null; }
  /** Fit again (the bar over the wall changed height). */
  refit() { this.fit(); }

  // ---------------------------------------------------------------- stages

  private startStage(n: number) {
    this.w.stage = n;
    this.need = D.killsFor(this.w, n); this.dropHaul();
    this.fall = null; this.breakT = 0; this.holder.begin(); this.hidePrize();
    if (music.phase) music.bossPhase(0);
    this.kills = 0; this.spawned = 0;
    // (The last foe of a stage goes in its own time; a new place clears the wall.)
    const gate = D.gateOf(n), clear = gate !== this.gate;
    for (const f of this.foes) { if (f.alive || clear) { f.dying = 0; f.img.setVisible(false); } f.alive = false; }
    if (clear) for (const h of this.halves) { h.t = -1; h.img.setVisible(false); }
    if (gate !== this.gate) {
      const first = this.gate === 0;
      this.gate = gate; this.buildScene();
      if (!first) { this.ui.toast(`Gate ${gate} · ${sceneOf(gate).name}`, 2.6); music.play(sceneOf(gate).music); }
    }
    this.bossName = null;
    if (D.isBoss(n)) {
      const id = sceneOf(gate).boss;
      this.bossName = WATCH_BOSSES[id].name;
      this.bossTimeLeft = this.bossTimeMax = D.watchStats(this.w).bossTime;
      this.spawn(SW + 30, id);
      this.ui.toast(`${this.bossName[0]} · ${this.bossName[1]} holds Gate ${gate}`);
      sfx('horn', { vol: 0.5 });
    }
  }

  /** A gate's place (game/watch/scenes.ts): its painted layers scaled to stand on the floor and fill the sky seen over
   * it, its set pieces, and the wall's front below them in the place's colours. Built once a gate (and when the view
   * changes its height); the layers then only scroll. */
  private buildScene() {
    const sc = sceneOf(this.gate), sky = this.view.sky + OVER, k = sky / sc.h;
    for (const { ts } of this.layers) ts.destroy();
    for (const p of this.props) p.destroy();
    this.layers = []; this.props = [];
    sc.layers.forEach((l, i) => {
      const tex = this.textures.get('cc0-' + l.key).getSourceImage() as HTMLImageElement;
      // A little short of its own height, so its top row never wraps round to its foot.
      const s = l.full ? Math.max(k, sky / (tex.height - 1)) : k;
      const ts = this.add.tileSprite(-OVER, FLOOR, SW + OVER * 2, Math.floor((tex.height - (l.full ? 1 : 0)) * s), 'cc0-' + l.key).setOrigin(0, 1).setTileScale(s, s).setDepth(-9 + i * 0.1);
      if (l.full) ts.tilePositionY = 1;
      this.layers.push({ ts, l });
    });
    const atlas = this.textures.get('watch-props');
    for (const p of sc.props) {
      const img = atlas.has(p.frame) ? this.add.image(p.x, FLOOR, 'watch-props', p.frame) : this.add.image(p.x, FLOOR, 'cc0-' + p.frame);
      this.props.push(img.setOrigin(0.5, 1).setScale(p.s * PROP).setDepth(p.front ? 6 : 2));
    }
    this.cameras.main.setBackgroundColor(sc.back ?? 0x07060a);
    const look = A.riseLook(this.w.ascensions);
    this.wall.build(sc.ground, look.course, CAPE_STEPS[A.capeOf(this.w)].dye);
    // The dawn, thin over the furthest layer: a rose edge at first, gold by the eighth, and the sun behind it.
    for (const o of this.dawn) o.destroy();
    this.dawn = [];
    if (look.sky > 0) {
      const key = paintSky(this, 'wt-dawn', 4, 64, look.sky), sun = 0.1 + 0.24 * look.sky;
      this.dawn.push(this.add.image(SW / 2, FLOOR, key).setOrigin(0.5, 1).setDisplaySize(SW + OVER * 2, sky).setAlpha(0.1 + 0.25 * look.sky).setDepth(-8.95),
        this.add.image(212, FLOOR - 24 - 34 * look.sky, 'glow').setTint(0xffd890).setBlendMode(Phaser.BlendModes.ADD).setScale(3.4, 2.6).setAlpha(sun).setDepth(-8.94));
    }
  }

  /** Him as he stands now: the blade he wields from the armoury and the cape his Ascensions gave him, baked into his
   * atlas (the Mantle's is its own cape). The sheet of a cape taken off is let go. */
  arm() {
    const b = D.bladeOf(this.w), old = this.keys.base, was = this.worn;
    this.worn = CAPE_STEPS[A.capeOf(this.w)].cape;
    this.keys.base = actionAtlas(this, 'elior', 'blade', false, true, this.worn, b);
    this.keys.mantle = actionAtlas(this, 'elior', 'blade', true, true, null, b);
    if (!was || was === this.worn) return;
    this.hero?.setTexture(this.keys.base, 'idle:0');
    for (const g of this.ghosts) { g.life = 0; g.img.setTexture(this.keys.base, 'idle:0').setVisible(false); }
    freeAtlas(this, old, was);
  }
  private worn: string | null = null;
  /** Wear a cape he has earned (a step of CAPE_STEPS); the newest follows the Ascensions on. */
  wearCape(step: number) {
    const top = A.riseLook(this.w.ascensions).cape;
    if (step > top) return;
    if (step === top) delete this.w.look; else this.w.look = step;
    this.arm(); this.buildScene();
    this.persist();
  }

  /** The sheet he is drawn from now (the Hero tab's picture reads it too). */
  lookNow() { return this.mantleT > 0 ? this.keys.mantle : this.keys.base; }

  /** A relic fell from a gate's holder: a moment, and a toast. */
  private relicWon(r: A.RelicDrop) {
    // (Not over an Ascension: it is told on the new wall.)
    if (this.rising) { this.time.delayedCall(1200, () => this.relicWon(r)); return; }
    sfx('lootRare', { vol: 0.7 }); this.land('medium');
    this.flash(180, 255, 215, 140);
    this.changed();
    this.ui.toast(r.first ? `A relic · ${r.relic.name} · ${r.relic.per}${r.wornNow ? ' · worn' : ' · Hero → relics'}` : `${r.relic.name} rises to rank ${r.rank}`, 3.4);
    this.ui.refresh();
  }

  /** The Ascension tree: a rank bought with Seals, or the whole tree cleared (every Seal back). */
  buyNode(id: A.NodeId) {
    const was = D.watchStats(this.w).maxHp;
    if (!A.buyNode(this.w, id)) return false;
    this.changed();
    this.hp = Math.min(D.watchStats(this.w).maxHp, this.hp + D.watchStats(this.w).maxHp - was);
    this.persist();
    return true;
  }
  resetTree() {
    const n = A.resetTree(this.w);
    this.changed();
    this.hp = Math.min(this.hp, D.watchStats(this.w).maxHp);
    this.persist();
    return n;
  }
  /** Put a relic on or take it off. */
  wearRelic(id: A.RelicId) {
    if (!A.toggleRelic(this.w, id)) return false;
    this.changed();
    this.hp = Math.min(this.hp, D.watchStats(this.w).maxHp);
    this.persist();
    return true;
  }

  /** Wield a blade won at a gate (or -1, his own sword). */
  wield(i: number) {
    if (i >= 0 && !D.bladesWon(this.w)[i]) return;
    this.w.blade = i;
    this.changed();
    this.arm();
    this.ui.toast(i >= 0 ? `${D.BLADES[i].name} in hand · blows ×${D.BLADES[i].atk}` : 'His own sword in hand');
    this.persist();
  }

  private spawn(x: number, boss: string | null = null) {
    const f = this.foes.find((o) => !o.alive && o.dying <= 0);
    if (!f) return;
    const sc = sceneOf(this.gate), s = this.w.stage;
    if (boss) {
      const b = WATCH_BOSSES[boss];
      if (b.kind === 'crown') f.img.setTexture(BOSS_TEX[b.id][0], `${b.id}-0`).setOrigin(0.5, 1).setScale(bossScale(this, b.id) * 0.62 * FOE);
      else if (b.kind === 'demon') f.img.setTexture('watch-demon', 0).setOrigin(0.5, 1).setScale(0.82 * FOE);
      else { f.kind = FOES[b.foe]; f.id = b.foe; f.img.setTexture(f.kind.sheet, f.kind.row * 4).setOrigin(f.kind.ox / (f.kind.cell ?? 96), f.kind.oy / (f.kind.cell ?? 96)).setScale(f.kind.scale * b.scale * FOE); }
      f.speed = 30;
    } else {
      // The place's common foes first, its heavies rarely.
      const r = Math.random(), id = sc.foes[r < 0.35 ? 0 : r < 0.6 ? 1 : r < 0.8 ? 2 : r < 0.93 ? 3 : 4];
      f.id = id; f.kind = FOES[id];
      f.speed = 26 + f.kind.speed * 0.5;
    }
    // From stage 3, the sixth foe of every stage is a major one: gold, larger, tougher, and it leaves essence.
    f.elite = !boss && s >= 3 && this.spawned === Math.min(5, this.need - 1);
    this.spawned++;
    if (!boss) f.img.setTexture(f.kind.sheet, f.kind.row * 4).setOrigin(f.kind.ox / (f.kind.cell ?? 96), f.kind.oy / (f.kind.cell ?? 96)).setScale(f.kind.scale * (f.elite ? 1.3 : 0.95) * FOE);
    f.boss = boss;
    f.x = x; f.max = f.hp = D.foeHp(s) * (f.elite ? 5 : 1); f.dmg = D.foeDmg(s) * (f.elite ? 1.6 : 1);
    f.alive = true; f.dying = 0; f.atkT = D.FOE_RATE * 0.6; f.animT = Math.random(); f.flash = 0; f.strikeT = 0; f.chill = 0; f.liftT = 0; f.end = ''; f.rush = false;
    f.img.setCrop().setAngle(0).setPosition(x, GROUND).setVisible(true).setAlpha(1).clearTint().setFlipX(true);
    if (f.elite) f.img.setTint(0xffd27a);
  }

  /** How tall a kind of foe stands in its frame, in the art's pixels: read once a kind, for the bar over its head. */
  private tall(f: WFoe) {
    const known = this.heights[f.id];
    if (known) return known;
    const fr = this.textures.getFrame(f.kind.sheet, f.kind.row * 4), c = document.createElement('canvas'), foot = Math.round(f.kind.oy);
    c.width = fr.cutWidth; c.height = fr.cutHeight;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let i = 3;
    while (i < d.length && d[i] < 60) i += 4;
    return (this.heights[f.id] = Math.max(20, foot - Math.floor(i / 4 / c.width)));
  }
  private heights: Record<string, number> = {};

  private front(): WFoe | null {
    let best: WFoe | null = null;
    for (const f of this.foes) if (f.alive && (!best || f.x < best.x)) best = f;
    return best;
  }

  // ---------------------------------------------------------------- the fight

  /** ×2 and ×3 run the wall two or three steps a frame; a staged combo always plays at its own, slowed pace. */
  update(_t: number, delta: number) {
    // A controller's buttons drive the panel (the shared menu navigation; game/watch/ui.ts).
    input.poll(); input.flush();
    if (this.cards) return;
    if (this.rising) {
      const dt = Math.min(delta / 1000, 0.05);
      if (this.stopT > 0) this.stopT -= dt; else this.tick(dt);
      this.wall.tick(dt, calmMotion());
      return;
    }
    // His next look is drawn a little at a time while the Ascend tab is open, so the Ascension need not stop for it.
    if (this.ui.ascendOpen) this.warmNext();
    const dt = Math.min(delta / 1000, 0.05), n = this.cine ? 1 : this.w.speed ?? 1;
    // A heavy ability's blow holds the world a moment (its light plays on).
    if (this.stopT > 0) { this.stopT -= dt; this.stepFx(dt); this.stepCam(dt); return; }
    // The steps of one frame share his numbers, and the panel and the save keep the player's time, not the wall's.
    this.inFrame = true; this.pace = n; this.st = null;
    for (let i = 0; i < n; i++) this.tick(dt);
    this.inFrame = false; this.pace = 1;
    this.stepCam(dt);
    this.wall.tick(dt, calmMotion());
  }

  /** The foes still standing, in the array given. */
  private standing(out: WFoe[]) { out.length = 0; for (const f of this.foes) if (f.alive) out.push(f); return out; }

  /** His numbers now. Worked out again each frame, and at once by whatever changes them (`changed`). */
  private stats() { return (this.st ??= D.watchStats(this.w)); }
  /** Something his numbers are made of changed. */
  private changed() { this.st = null; }

  /** One step of the wall (tests call it directly to fast-forward). */
  tick(dt: number) {
    if (this.rising) { this.stepFx(dt); this.rising.tick(dt); return; }
    if (!this.inFrame) this.st = null;
    if (this.fall) { this.stepFall(dt); return; }
    const w = this.w, st = this.stats();
    const mantle = this.mantleT > 0;
    // Foes to fight: three on the road at most, ten to a stage; a boss stage holds only the boss.
    let alive = 0, dying = 0;
    for (const f of this.foes) { if (f.alive) alive++; if (f.dying > 0) dying++; }
    if (!D.isBoss(w.stage)) {
      if (alive < 3 && this.kills + alive < this.need) this.spawn(SW + 20 + alive * 26);
    } else if (!alive && this.bossTimeLeft > 0 && !dying) this.spawn(SW + 30, sceneOf(this.gate).boss);
    // A staged combo slows the world to a crawl; he moves at full pace through it.
    const wdt = this.cine ? dt * CINE_SLOW : dt;
    if (this.engaged && !this.engaged.alive) this.engaged = null;
    // The foes from the nearest: one array, kept from step to step.
    const order = this.order;
    order.length = 0;
    for (const f of this.foes) if (f.alive) { let i = order.length; while (i > 0 && order[i - 1].x > f.x) { order[i] = order[i - 1]; i--; } order[i] = f; }
    const first = order[0] ?? null;
    // On a rush stage he runs at them and cuts through; elsewhere he holds and steps up to meet the first.
    this.running = D.isRush(w.stage) && !this.cine && this.fallen <= 0 && !this.engaged;
    this.walkT = Math.max(0, this.walkT - dt);
    const scroll = this.running ? RUN : this.walkT > 0 ? 50 * Math.sin((this.walkT / 0.8) * Math.PI) : 0;
    if (!this.cine) {
      const want = this.running ? RUSH_X : first && this.fallen <= 0 ? Phaser.Math.Clamp(first.x - REACH + 2, HOME, HOME + 34) : HOME;
      this.hx += Phaser.Math.Clamp(want - this.hx, -70 * dt, 70 * dt);
      this.face = 1;
    }
    // The foes come on: each stops a body's length behind the one ahead, the first at his reach.
    let limit = this.hx + REACH - 4;
    for (const f of order) {
      const stop = limit + (f.boss ? 18 : 0);
      if (f.x > stop) f.x = Math.max(stop, f.x - (f.speed + scroll) * wdt);
      limit = f.x + (f.boss ? 40 : 22);
      f.animT += wdt;
      // At his reach, they strike on their own clock (a runner is past them before they can).
      if (this.fallen <= 0 && !this.running && !this.cine && f === first && f.x <= this.hx + REACH + (f.boss ? 18 : 0)) {
        f.chill = Math.max(0, f.chill - wdt);
        const step = wdt * (f.chill > 0 ? 0.6 : 1);
        if (f.boss) {
          if (this.breakT <= 0) this.holderStep(f, step, st);
        } else if ((f.atkT -= step) <= 0) {
          f.atkT = D.FOE_RATE;
          f.strikeT = 0.25;
          if (this.safeT <= 0) this.hurt(f.dmg * (1 - st.dr) * (this.balmT > 0 ? 0.7 : 1));
        }
      }
    }
    if (first?.boss) this.holder.draw(first.x + 4, GROUND - 34, this.hx, GROUND + 2, calmMotion());
    for (const f of this.foes) this.drawFoe(f, wdt);
    // The place passes by as he runs (or walks on between stages): the near layers and the set pieces faster.
    for (const { ts, l } of this.layers) ts.tilePositionX += (((l.drift ?? 0) + scroll * l.par) * wdt) / ts.tileScaleX;
    for (const p of this.props) { p.x -= scroll * 0.6 * wdt; if (p.x < -60) p.x += SW + 120; }
    // The boss's timer (it waits while a combo plays).
    if (this.breakT > 0) this.breakT -= dt;
    else if (D.isBoss(w.stage) && this.fallen <= 0 && !this.cine) {
      this.bossTimeLeft -= dt;
      if (this.bossTimeLeft <= 0) this.bossFled();
    }
    // Elior: fallen, in a combo, or fighting.
    this.balmT = Math.max(0, this.balmT - wdt);
    if (this.fallen > 0) {
      this.fallen -= dt;
      if (this.kneelT > 0) { this.kneelT -= dt; if (this.kneelT <= 0) this.riseAgain(); }
      else if (this.fallen <= 0) { this.hp = st.maxHp; this.startStage(Math.max(1, w.stage - 1)); }
    } else if (this.cine) this.stepCine(dt);
    else {
      this.hp = Math.min(st.maxHp, this.hp + st.maxHp * st.regen * dt);
      const f = this.front(), inReach = !!f && f.x <= this.hx + REACH + (f.boss ? 22 : 4);
      this.swingCd -= dt;
      if (this.running && f && f.x <= this.hx + REACH + 10 && !this.shot) {
        // A cut on the run: if it does not fell the foe he stops and finishes it.
        this.flip = !this.flip;
        this.shot = { clip: this.flip ? 'dash' : 'b4', t: 0, dur: 0.26, hitAt: 0.35, hit: false, mult: 1.5, target: f };
        sfx('dash', { vol: 0.35 });
      } else if (!this.running && inReach && this.swingCd <= 0 && !this.shot) {
        // The next cut of its string, in the swing's own time (game/watch/wallFx.ts).
        const interval = 1 / (st.aspd * (mantle ? D.MANTLE.speed : 1)), c = this.strings.next();
        this.swingCd = interval;
        this.shot = { clip: c.clip, t: 0, dur: Math.min(0.42, interval * 0.9), hitAt: 0.4, hit: false, mult: c.mult, close: c.close };
      }
      else if (!this.running && !this.shot && first && !first.boss && !first.elite && A.hasGift(w, 'chains')) this.throwChain(first, dt);
      // His abilities, on their own clocks: by themselves, or when tapped.
      for (const id of w.loadout ?? []) {
        this.abilT[id] = Math.max(0, (this.abilT[id] ?? 2) - dt);
        if (w.autoSkills && this.abilT[id] === 0 && !this.shot && !this.cine) this.cast(id, false);
      }
    }
    this.safeT = Math.max(0, this.safeT - dt);
    if (this.haul) this.stepHaul(dt);
    if (this.shot) this.stepShot(dt);
    this.tapCd -= dt;
    // The shadows fight beside him, each in its role (and run with him).
    this.band.tick(wdt, st.atk * st.shadow * (mantle ? D.MANTLE.dmg : 1), scroll > 0, this.fallen <= 0 && !this.cine, REACH);
    this.uri.tick(wdt, w.level >= D.URI_WALL, st.atk * (mantle ? D.MANTLE.dmg : 1), scroll > 0, this.fallen <= 0 && !this.cine, mantle);
    if (A.hasGift(w, 'tirzah')) {
      if (!this.tirzah) { this.tirzah = new TirzahWall(this, this.host, GROUND); this.tirzah.place(this.seen.l, this.seen.t); }
      this.tirzah.tick(wdt, st.atk * (mantle ? D.MANTLE.dmg : 1), this.fallen <= 0 && !this.cine);
    }
    // Tobiah buys what is cheapest, once a second of the player's time.
    if (w.autoBuy && (this.countT -= dt / this.pace) <= 0) { this.countT = 1; const c = D.cheapest(w); if (c && c.price <= w.coins) this.buy(c.id, 1); }
    // The Shadow Mantle.
    if (this.mantleT > 0) { this.mantleT -= dt; if (this.mantleT <= 0) this.ui.toast('The Mantle falls away'); }
    else if (w.level >= D.MANTLE.level && w.gauge >= 100 && w.auto) this.transformNow();
    this.drawHero(dt);
    this.tail(dt);
  }

  /** The end of every step: the lights, the pay counted, the save, the panel. */
  private tail(dt: number) {
    const w = this.w;
    this.stepFx(dt);
    // Coins a second (for the welcome-back pay), the save, the panel.
    this.rateT += dt;
    if (this.rateT >= 10) { w.rate = w.rate * 0.6 + (this.earned / this.rateT) * 0.4; this.earned = 0; this.rateT = 0; }
    this.saveT += dt / this.pace;
    if (this.saveT >= 10) {
      this.saveT = 0;
      // The Day's calls for the Watch are answered as the wall is kept.
      for (const n of settleDay(this.save)) if (n.kind !== 'day' && dayTold(this.save)) this.ui.toast(n.text, 3);
      this.persist();
    }
    this.uiT -= dt / this.pace;
    if (this.uiT <= 0) { this.uiT = 0.2; this.ui.refresh(); this.callRise(); }
    this.ui.tick(dt / this.pace);
  }

  private strike(f: WFoe, mult: number, close = false) {
    const st = this.stats(), crit = Math.random() < st.crit;
    const dmg = st.atk * mult * (crit ? st.critDmg : 1) * (this.mantleT > 0 ? D.MANTLE.dmg : 1);
    this.how = f.elite && this.execCd <= 0 && !this.cine ? 'exec' : crit ? 'split' : close || mult > 1.4 ? 'thrown' : '';
    this.damage(f, dmg, crit || mult > 1, false, mult >= 2);
    this.how = '';
    sfx(mult > 1 || crit ? 'hitHeavy' : 'hit', { vol: 0.5, pitch: 0.95 + Math.random() * 0.1 });
    if (close) { this.land('medium'); if (f.alive && !f.boss && !f.elite) f.x += 10; } else if (mult > 1) this.land('small');
  }

  /** How the foe under his blow goes if it falls to it. */
  private how: WFoe['end'] = '';

  /** A tap on the wall (or the pad's own buttons): it answers a holder's great blow in time, sends its fall on, or is one
   * more quick blow. True when there was something to answer. */
  tap(): boolean {
    if (this.cards || this.rising) return false;
    if (this.fall) { if (this.fall.t > 0.3) this.fall.t = this.fall.dur; return true; }
    if (this.fallen <= 0 && !this.cine && this.answer()) return true;
    // (A moment early or late for a great blow is still an answer to it.)
    const close = this.holder.near;
    if (this.tapCd > 0 || this.fallen > 0) return close;
    const f = this.front();
    if (!f || f.x > this.hx + REACH + 30) return close;
    this.tapCd = 0.15;
    const st = this.stats();
    this.damage(f, st.atk * 0.5 * (this.mantleT > 0 ? D.MANTLE.dmg : 1), false, false);
    sfx('hit', { vol: 0.35, pitch: 1.2 });
    return close;
  }

  private damage(f: WFoe, dmg: number, big: boolean, shadow: boolean, huge = false) {
    if (!f.alive) return;
    if (f.boss) dmg *= this.stats().holder;
    f.hp -= dmg; f.flash = settings.reduceFlashes ? 0 : 0.08;
    this.number(f.x - 4, GROUND - (f.boss ? 70 : 40) - f.liftT * 50, dmg, big, undefined, '', huge, f);
    this.burst(f.x - 6, GROUND - (f.boss ? 40 : 22), big ? 6 : 0, big ? 0.42 : 0.28, shadow ? 0xb48cff : 0xffffff);
    if (f.hp <= 0) this.kill(f);
    else if (f.boss && this.holder.breaks(f.hp / f.max)) this.breakHolder(f);
  }

  private kill(f: WFoe) {
    const w = this.w, st = this.stats();
    f.alive = false; f.dying = DYING; f.end = this.how; this.depart(f);
    // (On the Known Road each foe pays for two and a half; the elite's own gift is its own.)
    const pays = f.boss ? 1 : D.KILLS_PER_STAGE / this.need, coins = D.foeCoins(w.stage) * st.coinMult * (pays + (f.elite ? 4 : 0));
    w.coins += coins; this.earned += coins;
    this.coinText(f.x, GROUND - 30, coins);
    if (!calmMotion()) this.arcs.spill(f.x, f.boss ? 20 : f.elite ? 8 : 3);
    this.gainXp(D.foeXp(w.stage) * pays);
    if (w.level >= D.MANTLE.level && this.mantleT <= 0) w.gauge = Math.min(100, w.gauge + D.MANTLE.perKill);
    // Major foes leave essence of a shadow: an elite one of its own kind, a gate's holder three and one of the Marshal's.
    if (f.elite) this.gainEssence(ESSENCE_OF[f.id] ?? 'sentinel', 1, f.x);
    // The days' quests count what the wall does (game/watch/daily.ts).
    tally(w, 'kills'); if (f.elite) tally(w, 'elites');
    if (f.boss) { this.gainEssence(BOSS_ESSENCE[f.boss] ?? 'knight', 3, f.x); this.gainEssence('marshal', 1, f.x); this.bossDown(f); return; }
    this.kills++;
    if (this.kills >= this.need) {
      tally(w, 'stages'); if (this.need < D.KILLS_PER_STAGE) tally(w, 'kills', D.KILLS_PER_STAGE - this.need);
      // Cleared: on to the next stage, or (holding back after a lost fight) once more here, to grow.
      if (w.auto) this.next(); else this.startStage(w.stage);
    }
  }

  private next() {
    const w = this.w;
    this.walkT = 0.8;
    const n = w.stage + 1;
    w.best = Math.max(w.best, n); w.bestEver = Math.max(w.bestEver, n);
    this.startStage(n);
  }

  /** A gate's holder falls. All it brings is his, and saved, before its fall is played. */
  private bossDown(f: WFoe) {
    const w = this.w, gate = D.gateOf(w.stage);
    this.land('large');
    tally(w, 'gates'); tally(w, 'stages');
    sfx('bossSlam', { vol: 0.5 }); sfx('lootRare', { vol: 0.6 });
    const first = !w.paid.includes(gate);
    const news = this.payGate(gate);
    // The gate's own news (silver, a cape, a blade) is told when its fall has been seen, and a relic waits for that.
    const relic = A.rollRelic(w, gate, Math.random());
    if (relic) this.time.delayedCall(first ? 5600 : 1000, () => this.relicWon(relic));
    this.bossName = null;
    const n = w.stage + 1;
    w.best = Math.max(w.best, n); w.bestEver = Math.max(w.bestEver, n); w.stage = n;
    this.persist();
    this.dropHaul(); this.holder.begin(); this.breakT = 0;
    const blade = first && D.BLADES[gate - 1] ? gate - 1 : -1;
    this.fall = { f, t: 0, dur: first ? FALL : FALL_AGAIN, gate, blade, prize: !first ? '' : blade >= 0 ? D.BLADES[blade].name : `${int(D.silverFor(gate))} silver`, spark: 0, told: false, news };
    this.closingFx(f, false);
  }

  /** The fall: light breaks out of the holder, it goes to ash, and what its gate gives rises where it stood. */
  private stepFall(dt: number) {
    const x = this.fall!, f = x.f, full = x.dur > 1.5, calm = calmMotion(), w = this.w;
    x.t += dt;
    const u = x.t / x.dur;
    if (this.shot) this.stepShot(dt);
    x.spark -= dt;
    if (u < 0.45 && x.spark <= 0) {
      x.spark = 0.13;
      const dx = Math.sin(x.t * 31) * 16, dy = 22 + Math.cos(x.t * 17) * 18;
      this.play('vfx-impacts', 0, 6, f.x + dx, GROUND - dy, { s: 0.34, fd: 0.04, tint: 0xffe2a0 });
      this.sparks.setParticleTint(0xffe2a0).explode(calm ? 2 : 6, f.x + dx, GROUND - dy);
    }
    if (!x.told && u >= (full ? 0.42 : 0.2)) {
      x.told = true;
      this.sparks.setParticleTint(0x9a90a8).explode(calm ? 6 : 26, f.x, GROUND - 24);
      this.play('vfx-impacts', 18, 6, f.x, GROUND - 1, { sx: 1.7, sy: 0.4, fd: 0.07, grow: 1.6, tint: 0xffe2a0 });
      sfx('bell', { vol: 0.6 }); this.wall.ripple();
      // (When the Ascension is ready too, that is the news over the wall; the toast after says the gate holds.)
      if (w.best < D.readyAt(w) || this.riseTold && w.best > D.readyAt(w)) this.ui.callout(`GATE ${x.gate} HOLDS`, '#ffd76b');
      if (x.prize) this.showPrize(x.blade, x.prize);
    }
    if (this.prize && x.prize) {
      const p = Math.max(0, (u - 0.42) / 0.58), a = Math.min(1, p * 5) * Math.min(1, (1 - p) * 6), px = Math.min(f.x, this.seen.r - 40), y = GROUND - 26 - (calm ? 20 : Math.min(1, p * 2.4) ** 0.5 * 26);
      this.prize.img.setPosition(px, y).setAlpha(a); this.prize.t.setPosition(px, y + 32).setAlpha(a);
    }
    const st = this.stats(), up = this.w.level >= D.URI_WALL;
    this.hp = Math.min(st.maxHp, this.hp + st.maxHp * st.regen * dt);
    this.band.tick(dt, 0, false, false, REACH);
    this.uri.tick(dt, up, 0, false, false, this.mantleT > 0);
    this.tirzah?.tick(dt, 0, false);
    this.drawFoe(f, dt);
    this.drawHero(dt);
    if (x.t >= x.dur) { f.dying = 0; f.img.setVisible(false); this.walkT = 0.8; this.startStage(w.stage); if (x.news) this.ui.toast(x.news, 3.6); }
    this.tail(dt);
  }
  private hidePrize() { this.prize?.img.setVisible(false); this.prize?.t.setVisible(false); }
  private showPrize(blade: number, name: string) {
    if (!this.prize) {
      const tex = this.textures.get('watch-blades');
      for (let i = 0; i < 8; i++) if (!tex.has(`b${i}`)) tex.add(`b${i}`, 0, i * 32, 0, 32, 64);
      this.prize = { img: this.add.image(0, 0, 'watch-blades', 'b0').setDepth(9.6), t: this.add.text(0, 0, '', { fontFamily: READ, fontStyle: '700', fontSize: '22px', color: '#ffe9b0', stroke: '#0e0d27', strokeThickness: 5 }).setOrigin(0.5).setScale(0.42).setDepth(20) };
    }
    const { img, t } = this.prize;
    if (blade >= 0) img.setTexture('watch-blades', `b${blade}`).setScale(0.8); else img.setTexture('wt-coin').setScale(4);
    img.setVisible(true).setAlpha(0); t.setText(name).setVisible(true).setAlpha(0);
  }

  // ---------------------------------------------------------------- a gate's holder

  /** Its round goes on while he stands at its reach (game/watch/holder.ts). */
  private holderStep(f: WFoe, dt: number, st: D.WatchStats) {
    const h = this.holder, was = h.next;
    h.pace = this.pace;
    const hit = h.step(dt);
    // The first great blow anyone sees: how it is answered.
    if (!this.w.holderTold && h.next !== 'blow' && h.wind > 0) { this.w.holderTold = true; this.ui.toast('Gold: tap to turn it. Red: tap to slip it.', 4.5); }
    if (!hit) return;
    f.strikeT = was === 'blow' ? 0.25 : 0.34; f.rush = was === 'rush';
    if (hit.parts && this.safeT <= 0) this.hurt(f.dmg * hit.parts * (1 - st.dr) * (this.balmT > 0 ? 0.7 : 1));
    if (hit.parts && was !== 'blow') this.land('medium');
  }
  /** A tap in the last moment of a great blow: the gold one is turned and paid back, the red one slipped. */
  private answer() {
    const what = this.holder.answer(), f = what && this.front();
    if (!what || !f) return false;
    const x = this.hx + 16, y = GROUND - 28;
    if (what === 'heavy') {
      this.shot = { clip: 'parry', t: 0, dur: 0.18, hitAt: 9, hit: true, mult: 0, then: { clip: 'counter', t: 0, dur: 0.38, hitAt: 0.4, hit: false, mult: 1.5, target: f, close: true } };
      this.play('vfx-impacts', 0, 6, x, y, { s: 0.62, fd: 0.045, tint: TELL.parry }); this.sparks.setParticleTint(TELL.parry).explode(16, x, y);
      this.ui.callout('TURNED', '#ffcf6b'); sfx('parryPerfect', { vol: 0.7 }); this.land('large');
    } else {
      this.shot = { clip: 'roll', t: 0, dur: 0.42, hitAt: 9, hit: true, mult: 0 };
      if (!calmMotion()) this.ghost();
      this.ui.callout('SLIPPED', '#ff9a86'); sfx('dash', { vol: 0.6 }); haptic('hit');
    }
    return true;
  }
  /** Half its health gone: it staggers a moment, its clock held with it, and comes on harder to read. */
  private breakHolder(f: WFoe) {
    this.breakT = 1;
    music.bossPhase(2);
    this.play('vfx-impacts', 12, 6, f.x - 4, GROUND - 34, { s: 0.9, fd: 0.055 });
    this.sparks.setParticleTint(0xff9a6a).explode(18, f.x - 6, GROUND - 34);
    this.flash(110, 255, 210, 170); sfx('bossSlam', { vol: 0.4 }); this.land('large');
  }

  /** How a foe leaves, begun: the half that slides away, the execution's leap. */
  private depart(f: WFoe) {
    if (f.boss || !f.end) return;
    if (f.end === 'exec') {
      this.execCd = 8; f.dying = EXEC + DYING;
      this.shot = { clip: 'executeLeap', t: 0, dur: EXEC, hitAt: 9, hit: true, mult: 0, then: { clip: 'executeStrike', t: 0, dur: 0.28, hitAt: 9, hit: true, mult: 0 } };
      return;
    }
    if (f.end === 'split') this.split(f);
  }
  private split(f: WFoe) {
    const h = this.halves.find((o) => o.t < 0), i = f.img, fr = i.frame, at = Math.round(fr.realHeight * 0.62);
    this.sparks.setParticleTint(0xfff1c4).explode(6, f.x, GROUND - 22);
    if (!h || calmMotion()) { f.end = ''; return; }
    h.t = 0;
    h.img.setTexture(i.texture.key, fr.name).setOrigin(i.originX, i.originY).setScale(i.scaleX, i.scaleY).setFlipX(i.flipX).setCrop(0, at, fr.realWidth, fr.realHeight - at).setPosition(i.x, i.y).setTint(0xfff1c4).setAlpha(1).setVisible(true);
    i.setCrop(0, 0, fr.realWidth, at);
  }

  /** The next Ascension is ready: told once a watch (a bell, its name over the wall), and a light stands on the wall for as
   * long as it waits. */
  private callRise() {
    const ready = this.w.best >= D.readyAt(this.w);
    if (!ready) return;
    if (this.riseTold || this.ui.covered) return;
    this.riseTold = true;
    sfx('bell', { vol: 0.7 }); haptic('heavy');
    this.ui.callout('THE WATCH IS RELIEVED', '#ffd76b');
    // It rises, then breathes slowly; with Reduce motion it stands still.
    if (calmMotion()) this.riseLight.setAlpha(0.45);
    else this.tweens.add({ targets: this.riseLight, alpha: { from: 0, to: 0.55 }, duration: 900, onComplete: () => this.tweens.add({ targets: this.riseLight, alpha: 0.34, duration: 1900, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 }) });
    this.sparks.setParticleTint(0xffd98a).explode(16, 40, GROUND - 30);
  }

  /** The main game's share, once a gate: silver, two capes, and the first eight gates' blades. `quiet` while away. */
  private payGate(gate: number) {
    const w = this.w;
    if (w.paid.includes(gate)) return '';
    w.paid.push(gate);
    const silver = D.silverFor(gate);
    this.save.silver += silver;
    const cape = D.CAPE_AT[gate];
    if (cape) { const st = (this.save.store ??= {}); (st.capes ??= []).includes(cape) || st.capes.push(cape); }
    const blade = D.BLADES[gate - 1];
    return `Gate ${gate} holds · +${int(silver)} silver for the journey${cape ? ' · and a cape' : ''}${blade ? ` · a new blade: ${blade.name} (Hero → armoury)` : ''}`;
  }

  /** A new day (or the first): the streak's news, as a toast. `quiet` on opening (the welcome card speaks first). */
  private dayTurned(r: ReturnType<typeof rollDays>, quiet = false) {
    // A new watch hears of its streak once the Daily tab is there to see it in.
    if (!r.newDay || !this.ui.dailyOpen) return;
    const msg = r.forgiven ? `Day ${r.streak} of your streak · a missed day forgiven (once a week)` : r.reset ? 'A new streak begins · Daily' : `Day ${r.streak} of your streak · Daily`;
    if (!quiet) this.ui.toast(msg, 3); else this.time.delayedCall(1200, () => this.ui.tell(msg));
    this.ui.refresh();
  }

  /** Midnight passed while the wall ran: draw the new day. */
  checkDay() { if (this.ui) this.dayTurned(rollDays(this.w)); }

  /** Take a quest's, the streak's or the all-three chests (the Daily tab). */
  claimDaily(what: Parameters<typeof claim>[1]) {
    const n = claim(this.w, what);
    if (n) { sfx('lootRare', { vol: 0.5 }); this.ui.toast(`+${n} chest${n > 1 ? 's' : ''}`, 1.6); this.persist(); }
    return n;
  }

  /** Try the tower's next floor (game/watch/tower.ts). */
  climbTower(): Climb | null {
    const r = climb(this.w);
    if (!r) return null;
    if (r.ok) { sfx(r.seals ? 'lootRare' : 'chest', { vol: 0.6 }); if (r.seals) this.land('medium'); this.persist(); } else sfx('uiBack', { vol: 0.5 });
    return r;
  }
  /** Spend a dungeon key. */
  dungeon(id: DungeonId, rnd = Math.random()): DungeonRun | null {
    const owned = SHADOW_ORDER.filter((s) => (this.w.shadows?.[s]?.lv ?? 0) > 0), pool = owned.length ? owned : SHADOW_ORDER;
    const r = runDungeon(this.w, id, () => pool[Math.floor(rnd * pool.length) % pool.length], rnd);
    if (r) { sfx(r.relic ? 'lootRare' : 'pickup', { vol: 0.6 }); this.persist(); }
    return r;
  }

  /** Open a chest: Watch rewards only (game/watch/daily.ts ODDS, with its pity). */
  openChest(rnd = Math.random()): ChestPrize | null {
    const owned = SHADOW_ORDER.filter((id) => (this.w.shadows?.[id]?.lv ?? 0) > 0), pool = owned.length ? owned : SHADOW_ORDER;
    const prize = openChest(this.w, rnd, (r) => pool[Math.floor(r * pool.length) % pool.length]);
    if (!prize) return null;
    sfx(prize.rarity === 'common' ? 'pickup' : 'lootRare', { vol: 0.6 });
    if (prize.seals) this.land('medium');
    this.persist();
    return prize;
  }

  /** What `secs` away would bring now (tests set it beside the live wall). */
  awayReport(secs: number) { return simulateAway(this.w, secs); }

  private bossFled() {
    const w = this.w;
    let left = 1;
    for (const f of this.foes) if (f.boss) { left = Math.min(left, f.hp / f.max); f.alive = false; f.dying = DYING; f.end = ''; }
    w.auto = false;
    const close = closeGap(w, left);
    this.ui.toast(`Gate ${D.gateOf(w.stage)} is not taken yet. ${Math.max(1, Math.round(left * 100))}% was left.${close.length ? ` ${close.map((c) => `${D.TRACK[c.id].name} +${c.n}`).join(' or ')} would close it.` : ''}`, 5);
    this.startStage(Math.max(1, w.stage - 1));
  }

  challenge() { this.w.auto = true; this.ui.refresh(); }

  private hurt(dmg: number) {
    // The guardians take their share (Aegis).
    const took = dmg * (1 - this.band.aegis());
    this.hp -= took;
    // An ordinary blow is taken on the blade; only a heavy one staggers him and shows red.
    const light = took < this.stats().maxHp * 0.06;
    this.react = light ? 'block' : 'hurt'; this.reactT = light ? 0.16 : 0.22;
    if (!light) { this.hero.setTint(0xff7a7a); this.time.delayedCall(90, () => this.hero.clearTint()); }
    if (this.hp <= 0 && A.hasGift(this.w, 'weary') && this.wearyGate !== this.gate) {
      // Not Weary: once at each gate he goes down on one knee, and rises.
      this.hp = 0; this.wearyGate = this.gate; this.fallen = this.kneelT = KNEEL; this.shot = null; this.dropHaul();
      sfx('hurt', { vol: 0.5 }); sfx('wingsForm', { vol: 0.5 });
      return;
    }
    if (this.hp <= 0) {
      this.hp = 0; this.dropHaul(); this.fallen = 2; this.shot = null; this.mantleT = 0;
      this.w.auto = false;
      this.ui.toast('Elior falls back to the stage before. Grow stronger, then Challenge again.', 3.2);
      sfx('hurt', { vol: 0.6 });
    }
  }

  /** Up off his knee: half his health, a moment nothing touches, and the foes at him thrown back. */
  private riseAgain() {
    this.fallen = 0; this.kneelT = 0; this.safeT = 1.5;
    this.hp = this.stats().maxHp / 2;
    for (const f of this.foes) if (f.alive && f.x < this.hx + REACH + 40) f.x += 40;
    this.ui.callout('NOT WEARY', '#ffe2a0');
    this.play('vfx-impacts', 18, 6, this.hx, GROUND - 1, { sx: 1.5, sy: 0.36, fd: 0.06, grow: 1.8, tint: 0xffe2a0 });
    this.sparks.setParticleTint(0xffe2a0).explode(18, this.hx, GROUND - 26);
    this.flash(140, 255, 236, 190); sfx('wingBeat', { vol: 0.6 }); this.land('large');
  }

  /** The Sundered Chains: a foe still far off is hooked, hauled to him, and struck. */
  private throwChain(f: WFoe, dt: number) {
    this.chainCd -= dt;
    if (this.chainCd > 0 || f.x - this.hx < 70 || f.x > this.seen.r - 12) return;
    this.chainCd = 5;
    this.haul = { f, t: 0, from: f.x };
    this.shot = { clip: 'chhook', t: 0, dur: HOOK, hitAt: 9, hit: true, mult: 0, then: { clip: 'chhaul', t: 0, dur: HAUL, hitAt: 9, hit: true, mult: 0, then: { clip: 'charrive', t: 0, dur: 0.3, hitAt: 0.3, hit: false, mult: 1.2, target: f } } };
    sfx('chainThrow', { vol: 0.4 });
  }
  private stepHaul(dt: number) {
    const h = this.haul!, f = h.f, before = h.t;
    h.t += dt;
    if (!f.alive || h.t >= HOOK + HAUL) { this.dropHaul(); return; }
    const out = Math.min(1, h.t / (HOOK * 0.7)), hx = this.hx + 13, hy = GROUND - 29;
    if (h.t < HOOK) { const u = out * out * (3 - 2 * out); f.x = h.from; this.gift.chain(hx, hy, hx + (f.x - 6 - hx) * u, hy + 5 * u, 1 - u * 0.8); if (before < HOOK * 0.7 && h.t >= HOOK * 0.7) { sfx('chainBite', { vol: 0.4 }); this.burst(f.x - 6, GROUND - 24, 0, 0.3, 0xffb35a); } return; }
    const u = (h.t - HOOK) / HAUL;
    f.x = Math.max(this.hx + REACH - 4, h.from + (this.hx + REACH - 4 - h.from) * u * u);
    this.gift.chain(hx, hy, f.x - 6, hy + 5, 0);
  }
  private dropHaul() { this.haul = null; this.gift?.hideChain(); }

  private gainXp(n: number) {
    const w = this.w;
    w.xp += n;
    while (w.xp >= D.watchXpNext(w.level)) {
      w.xp -= D.watchXpNext(w.level); w.level++;
      this.changed();
      this.hp = this.stats().maxHp;
      const opens = D.UNLOCKS.find(([lv]) => lv === w.level);
      this.ui.toast(opens ? `Level ${w.level} · ${opens[1]}` : `Elior reaches Watch level ${w.level}`, opens ? 3.6 : 1.8);
      sfx('levelup', { vol: 0.5 });
    }
  }

  transformNow() {
    const w = this.w;
    if (w.level < D.MANTLE.level || w.gauge < 100 || this.mantleT > 0 || this.fallen > 0) return;
    w.gauge = 0; this.mantleT = D.MANTLE.time;
    sfx('transform', { vol: 0.6 }); this.land('medium');
    this.flash(180, 120, 70, 200);
    this.play('vfx-abilities-1', 24, 8, this.hx, GROUND - 24, { s: 0.75, fd: 0.06, tint: 0xc59bff });
    this.ui.callout('THE SHADOW MANTLE', '#b48cff');
    this.ui.toast('THE SHADOW MANTLE · heavier, faster blows');
  }

  private castPillar(mult: number) {
    let far: WFoe | null = null;
    // The furthest foe in sight (one still coming on beyond the edge would burn unseen).
    for (const f of this.foes) if (f.alive && f.x < this.seen.r - 10 && (!far || f.x > far.x)) far = f;
    far ??= this.front();
    if (!far) return;
    this.pillar.setPosition(far.x, GROUND + 4).setScale(0.62, 0.85).setVisible(true).setFrame(40);
    this.pillarT = 0;
    // The ground breaks under it, embers fly, and the wall lights orange.
    this.play('vfx-impacts', 12, 6, far.x, GROUND - 6, { s: 0.7, fd: 0.05, tint: 0xffb070 });
    this.play('vfx-impacts', 18, 6, far.x, GROUND - 1, { sx: 1.1, sy: 0.3, fd: 0.06, grow: 1.4, tint: 0xffb070 });
    this.sparks.setParticleTint(0xffa040).explode(22, far.x, GROUND - 20);
    this.flash(120, 255, 150, 60); this.land('medium');
    const st = this.stats(), x = far.x;
    // The fire takes the furthest foe, and any standing within a stride of it.
    for (const f of this.foes) if (f.alive && Math.abs(f.x - x) <= 26) this.damage(f, st.atk * mult * (f === far ? 1 : 0.5) * (this.mantleT > 0 ? D.MANTLE.dmg : 1), true, false, f === far);
    sfx('pillarFire', { vol: 0.5 });
  }

  // ---------------------------------------------------------------- swings, abilities and the staged combos

  /** A swing plays out; at its moment it lands on its foe, on every foe in its reach, or on the one before him. */
  private stepShot(dt: number) {
    const sh = this.shot!;
    if (sh.t === 0) this.fromClip = this.cutT < LINK_T ? this.cutClip : '';
    sh.t += dt;
    if (!sh.hit && sh.t >= sh.dur * sh.hitAt) {
      sh.hit = true;
      if (sh.heal) {
        const st = this.stats(); this.hp = Math.min(st.maxHp, this.hp + st.maxHp * sh.heal); this.balmT = 6; sfx('heal', { vol: 0.5 });
        this.play('vfx-abilities-2', 32, 8, this.hx, GROUND - 26, { s: 0.62, fd: 0.07 });
        this.play('vfx-abilities-1', 32, 8, this.hx, GROUND - 6, { sx: 0.8, sy: 0.55, fd: 0.07, tint: 0xb8ffd0 });
        this.number(this.hx, GROUND - 62, st.maxHp * sh.heal, true, '#9effc0', '+');
      }
      else if (sh.aoe) {
        if (sh.fx) this.landFx(sh.fx, null);
        for (const f of this.foes) if (f.alive && f.x <= this.hx + sh.aoe) { this.strike(f, sh.mult); this.cut(f); this.sparks.setParticleTint(0xfff1c4).explode(5, f.x - 4, GROUND - 20); }
      }
      else {
        const f = sh.target && sh.target.alive ? sh.target : sh.target === undefined ? this.front() : null;
        if (f) {
          if (sh.fx) this.landFx(sh.fx, f);
          this.strike(f, sh.mult, sh.close);
          if (sh.mult > 1.2 || sh.close) this.cut(f);
          // A running cut that leaves the foe standing: he stops and finishes it.
          if (this.running && f.alive) this.engaged = f;
        }
      }
    }
    // (An elite's execution begins with the blow that fells it.)
    if (this.shot === sh && sh.t >= sh.dur) { this.cutClip = sh.clip; this.cutT = 0; this.shot = sh.then ?? null; }
  }

  /** Use an ability now if it is ready and has something to strike; `manual` from the skill bar asks less. */
  cast(id: D.AbilityId, manual: boolean): boolean {
    const w = this.w, lv = D.skillLvl(w, id);
    if (lv <= 0 || (this.abilT[id] ?? 0) > 0 || this.cine || this.fall || this.rising || this.fallen > 0) return false;
    const m = D.abilityMult(id, lv), st = this.stats();
    const f = this.front(), alive = this.foes.filter((o) => o.alive);
    const near = alive.filter((o) => o.x <= this.hx + REACH + 44).length, inReach = !!f && f.x <= this.hx + REACH + (f.boss ? 22 : 8);
    switch (id) {
      case 'strike':
        if (!inReach) return false;
        this.shot = { clip: 'heavy', t: 0, dur: 0.5, hitAt: 0.55, hit: false, mult: m, target: f, fx: 'strike' }; sfx('swingHeavy', { vol: 0.5 });
        this.play('vfx-abilities-1', 24, 8, this.hx, GROUND - 22, { s: 0.5, fd: 0.045 });
        break;
      case 'pillar': if (!f) return false; this.castPillar(m); break;
      case 'phantom': {
        // Only the foes already on the wall: he never steps out of sight.
        const seen = alive.filter((o) => o.x < this.seen.r - 14);
        if (!seen.length || (!manual && seen.length < 2 && !f?.boss)) return false;
        this.startCine('PHANTOM STEP', seen.slice(0, 6), m, false); break;
      }
      case 'storm':
        if (!near || (!manual && near < 2 && !f?.boss)) return false;
        this.shot = { clip: 'storm', t: 0, dur: 0.6, hitAt: 0.5, hit: false, mult: m, aoe: REACH + 44, fx: 'storm' }; sfx('stormGust', { vol: 0.45 });
        // The wind gathers round him before the sweep.
        this.play('vfx-abilities-1', 8, 8, this.hx + 8, GROUND - 20, { sx: 1.2, sy: 0.5, fd: 0.06, spin: 240, tint: 0xd8f0ff });
        break;
      case 'comet':
        if (!inReach) return false;
        this.shot = { clip: 'launch', t: 0, dur: 0.32, hitAt: 0.5, hit: false, mult: m * 0.25, target: f, fx: 'launch', then: { clip: 'plunge', t: 0, dur: 0.4, hitAt: 0.6, hit: false, mult: m, target: f, fx: 'comet' } };
        sfx('whoosh', { vol: 0.5 });
        break;
      case 'balm': if (!manual && this.hp > st.maxHp * 0.55) return false; this.shot = { clip: 'heal', t: 0, dur: 0.5, hitAt: 0.5, hit: false, mult: 0, heal: m }; break;
      case 'judgment': if (!f || (!manual && !f.boss && alive.length < 3)) return false; this.startCine('LAST WATCH', [f], m, true); break;
    }
    this.abilT[id] = D.abilityCd(id, lv) * st.cdMult;
    tally(w, 'casts');
    if (!manual) this.ui.flashSkill(id);
    this.ui.callout(D.ABILITY[id].name.toUpperCase(), CALL_GLOW[id]);
    return true;
  }

  /** Stage a combo: Phantom Step cuts through every foe in turn; the Last Watch circles one with seven cuts and a
   * closing blow. The world slows and darkens and the view draws in, so each blow can be seen. */
  private startCine(name: string, targets: WFoe[], mult: number, flurry: boolean) {
    const steps: Cine['steps'] = [];
    if (flurry) {
      const t = targets[0];
      for (let i = 0; i < 7; i++) { const side = i % 2 ? -1 : 1; steps.push({ foe: t, x: t.x - side * (REACH - 6), face: side as 1 | -1, clip: ['b1', 'b2', 'b4', 'dash'][i % 4], mult }); }
      steps.push({ foe: t, x: t.x - REACH + 6, face: 1, clip: 'heavy', mult: mult * 3 });
    } else {
      const sorted = [...targets].sort((a, b) => a.x - b.x);
      sorted.forEach((t, i) => steps.push({ foe: t, x: Math.min(SW - 28, t.x + REACH - 8), face: -1, clip: ['b1', 'b2', 'b4', 'dash'][i % 4], mult }));
      // The last cut is the heaviest, from behind the line.
      const last = sorted[sorted.length - 1];
      steps.push({ foe: last, x: Math.min(SW - 28, last.x + REACH - 8), face: -1, clip: 'heavy', mult: mult * 1.6 });
    }
    this.cine = { name, steps, i: -1, t: STEP, home: this.hx };
    this.shot = null;
    this.tweens.add({ targets: this.dim, alpha: 0.5, duration: 180 });
    sfx('teleport', { vol: 0.5 });
  }

  private stepCine(dt: number) {
    const c = this.cine!;
    c.t += dt;
    if (c.t < STEP) return;
    c.t -= STEP;
    c.i++;
    this.ghost();
    const s = c.steps[c.i], phantom = c.name === 'PHANTOM STEP';
    if (phantom) this.play('vfx-abilities-2', 24, 8, this.hx, GROUND - 22, { s: 0.4, fd: 0.04 });
    if (!s) {
      // Back to his place, and the world resumes.
      this.hx = c.home; this.face = 1; this.cine = null; this.shot = null;
      this.tweens.add({ targets: this.dim, alpha: 0, duration: 260 });
      sfx('finisher', { vol: 0.5 });
      return;
    }
    this.hx = s.x; this.face = s.face;
    if (phantom) { this.play('vfx-abilities-2', 24, 8, s.x, GROUND - 22, { s: 0.48, fd: 0.035, flip: true }); this.sparks.setParticleTint(0xc59bff).explode(6, s.x, GROUND - 24); }
    else if (s.foe.alive) this.play('vfx-impacts', 0, 6, s.foe.x - 4, GROUND - 22, { s: 0.36, fd: 0.04, tint: 0xfff1c4, angle: c.i * 47 });
    if (s.clip === 'heavy') this.closingFx(s.foe, phantom);
    this.shot = { clip: s.clip, t: 0, dur: STEP * 0.95, hitAt: 0.42, hit: false, mult: s.mult, target: s.foe.alive ? s.foe : null };
    sfx(s.clip === 'heavy' ? 'execute' : 'slice', { vol: 0.45, pitch: 0.9 + c.i * 0.04 });
    if (s.clip === 'heavy') this.land('medium');
  }

  /** An afterimage where he stood. */
  private ghost() {
    const g = this.ghosts.find((o) => o.life <= 0) ?? this.ghosts[0];
    g.life = 0.4;
    g.img.setTexture(this.hero.texture.key, this.hero.frame.name).setPosition(this.hx, GROUND).setFlipX(this.hero.flipX).setAlpha(0.6).setVisible(true);
  }

  /** A slash's arc across a foe. */
  private cut(f: WFoe) {
    const c = this.cuts.find((o) => o.t < 0) ?? this.cuts[0];
    c.t = 0; c.base = (Math.floor(Math.random() * 4)) * 6;
    c.img.setFrame(c.base).setPosition(f.x - 2, GROUND - (f.boss ? 36 : 20)).setScale((f.boss ? 0.6 : 0.42) * (this.cine ? 1.35 : 1)).setFlipX(Math.random() < 0.5).setAngle((Math.random() - 0.5) * 40).setVisible(true).setTint(this.mantleT > 0 ? 0xc59bff : 0xffffff);
  }

  /** Play a row of an effects sheet once at (x, y), as light: scaled, tinted, spinning, growing or moving. */
  private play(key: string, base: number, n: number, x: number, y: number,
    o: { s?: number; sx?: number; sy?: number; tint?: number; fd?: number; angle?: number; spin?: number; grow?: number; alpha?: number; flip?: boolean; vx?: number; vy?: number; wait?: number } = {}) {
    const e = this.fxs.find((f) => f.t < 0) ?? this.fxs[0];
    e.t = 0; e.wait = o.wait ?? 0; e.base = base; e.n = n; e.fd = o.fd ?? 0.05; e.spin = o.spin ?? 0; e.grow = o.grow ?? 0;
    e.sx = o.sx ?? o.s ?? 0.5; e.sy = o.sy ?? o.s ?? 0.5; e.a0 = o.alpha ?? 1; e.vx = o.vx ?? 0; e.vy = o.vy ?? 0;
    e.img.setTexture(key, base).setPosition(x, y).setScale(e.sx, e.sy).setAngle(o.angle ?? 0).setFlipX(!!o.flip).setAlpha(e.a0).setVisible(e.wait <= 0);
    if (o.tint !== undefined) e.img.setTint(o.tint); else e.img.clearTint();
  }

  /** A flash of the wall, unless flashes are turned down in Settings. */
  private flash(ms: number, r: number, g: number, b: number) { if (!settings.reduceFlashes) this.cameras.main.flash(ms, r, g, b); }

  /** Where an ability's blow lands: its own light, sparks, a flash, the shake and a moment's pause. */
  private landFx(kind: NonNullable<Shot['fx']>, f: WFoe | null) {
    const x = f ? f.x - 4 : this.hx + 20, y = GROUND - (f?.boss ? 34 : 20);
    switch (kind) {
      case 'strike':
        this.play('vfx-impacts', 12, 6, x, y, { s: f?.boss ? 0.95 : 0.75, fd: 0.05 });
        this.play('vfx-impacts', 18, 6, x, GROUND - 1, { sx: 1.2, sy: 0.32, fd: 0.05, grow: 1.6, tint: 0xffe2a0 });
        this.sparks.setParticleTint(0xffd27a).explode(18, x, y);
        this.flash(90, 255, 225, 160); this.land('large');
        break;
      case 'launch':
        // Up it goes; the comet falls on it as it comes down.
        if (f) { f.liftT = LIFT; this.play('vfx-abilities-1', 0, 8, f.x, GROUND - 150, { s: 0.75, angle: 90, fd: 0.04, vy: 360, wait: 0.12, tint: 0xfff1c4 }); }
        this.play('vfx-slashes', 6, 6, x, y - 6, { s: 0.55, angle: -70, fd: 0.04 });
        break;
      case 'comet':
        this.play('vfx-impacts', 12, 6, x, GROUND - 10, { s: f?.boss ? 1.1 : 0.9, fd: 0.055 });
        this.play('vfx-impacts', 18, 6, x, GROUND - 1, { sx: 1.5, sy: 0.38, fd: 0.06, grow: 1.8 });
        this.play('vfx-impacts', 0, 6, x, GROUND - 20, { s: 0.8, fd: 0.05, tint: 0xfff1c4 });
        this.sparks.setParticleTint(0xfff1c4).explode(26, x, GROUND - 8);
        this.flash(140, 255, 245, 210); this.land('huge');
        break;
      case 'storm':
        // Three arcs round him as the sweep goes out.
        for (let i = 0; i < 3; i++) this.play('vfx-slashes', (i % 4) * 6, 6, this.hx + 16 + i * 12, GROUND - 20, { s: 0.6, angle: i * 120, fd: 0.04, spin: 360, tint: 0xd8f0ff });
        this.play('vfx-impacts', 18, 6, this.hx + 24, GROUND - 2, { sx: 1.6, sy: 0.3, fd: 0.05, grow: 1.2, tint: 0xd8f0ff });
        this.land('medium');
        break;
    }
  }

  /** The closing blow of a staged combo: a rift tearing open (Phantom Step) or the chains of light breaking (the Last Watch). */
  private closingFx(f: WFoe, phantom: boolean) {
    const x = Math.min(f.x - 4, SW - 50), y = GROUND - (f.boss ? 34 : 22);
    if (phantom) this.play('vfx-abilities-2', 24, 8, x, y, { s: 0.85, fd: 0.05 });
    else this.play('vfx-abilities-2', 0, 8, x, y, { s: 0.8, fd: 0.055 });
    this.play('vfx-impacts', 18, 6, x, y, { s: 0.9, fd: 0.05, grow: 1, tint: phantom ? 0xc59bff : 0xfff1c4 });
    this.sparks.setParticleTint(phantom ? 0xc59bff : 0xffd27a).explode(24, x, y);
    if (phantom) this.flash(150, 150, 90, 230); else this.flash(150, 255, 235, 180);
    this.stopT = 0.12;
  }

  /** Buy an ability, or its next level; a newly bought one goes into a free slot. */
  buySkill(id: D.AbilityId) {
    const w = this.w, lv = D.skillLvl(w, id), cost = D.abilityCost(id, lv);
    if (w.level < D.ABILITY[id].level || lv >= D.ABILITY_MAX || w.coins < cost) return false;
    w.coins -= cost;
    (w.skills ??= {})[id] = lv + 1;
    const lo = (w.loadout ??= []);
    if (lv === 0 && !lo.includes(id) && lo.length < D.slotsAt(w.level)) lo.push(id);
    this.persist();
    return true;
  }

  /** Take an ability into the fight, or leave it out. */
  toggleSkill(id: D.AbilityId) {
    const w = this.w, lo = (w.loadout ??= []);
    if (lo.includes(id)) lo.splice(lo.indexOf(id), 1);
    else if (D.skillLvl(w, id) > 0) {
      if (lo.length >= D.slotsAt(w.level)) { this.ui.toast(`All ${D.slotsAt(w.level)} slots are taken: leave one out first`); return; }
      lo.push(id);
    }
    this.persist();
  }

  // ---------------------------------------------------------------- shadows (the Shadows tab)

  /** Essence of a shadow, with a mark where it fell. */
  gainEssence(id: ShadowId, n: number, x = this.hx + 40) {
    const w = this.w;
    (w.essence ??= {})[id] = (w.essence[id] ?? 0) + n;
    const t = this.nums.find((o) => o.life <= 0);
    if (t) { t.life = 1.1; t.vy = -18; t.f = null; t.t.setText(`+${n} essence`).setPosition(x, GROUND - 52).setColor('#c9a8ff').setScale(0.34).setVisible(true).setAlpha(1); }
    this.burst(x, GROUND - 30, 0, 0.4, 0xb48cff);
    // Enough to raise one he has not: say so once.
    const now = w.essence[id] ?? 0;
    if (!owned(w, id) && now >= UNLOCK_COST[id] && now - n < UNLOCK_COST[id]) this.ui.toast(`Enough essence to raise ${shadowName(id, 1)} · Skills → Shadows`, 3);
  }

  /** Raise a shadow with its essence, or take it a level further. */
  raiseShadow(id: ShadowId) {
    const w = this.w, have = w.essence?.[id] ?? 0, cur = w.shadows?.[id]?.lv ?? 0;
    const cost = cur ? levelCost(cur) : UNLOCK_COST[id];
    if (cur >= SHADOW_MAX || have < cost) return false;
    (w.essence ??= {})[id] = have - cost;
    (w.shadows ??= {})[id] = { ...(w.shadows[id] ?? {}), lv: cur + 1 };
    // A new shadow takes a free slot.
    const team = (w.team ??= []);
    if (!cur && team.length < D.shadowsAt(w.level)) team.push(id);
    this.band.rebuild(w);
    this.persist();
    return true;
  }

  /** Set a raised shadow beside him, or stand it down. */
  toggleTeam(id: ShadowId) {
    const w = this.w, team = (w.team ??= []);
    if (team.includes(id)) team.splice(team.indexOf(id), 1);
    else if (owned(w, id)) {
      const slots = D.shadowsAt(w.level);
      if (team.length >= slots) { this.ui.toast(slots ? `All ${slots} shadow slots are taken: stand one down first` : `The first shadow slot opens at Watch level ${D.SHADOW_LEVELS[0]}`); return; }
      team.push(id);
    }
    this.band.rebuild(w);
    this.persist();
  }

  /** Give a shadow another of the main game's roles. */
  setShadowRole(id: ShadowId, role: EchoRole) {
    const s = this.w.shadows?.[id];
    if (!s) return;
    s.role = role;
    this.band.rebuild(this.w);
    this.persist();
  }

  /** ×1, ×2, or ×3 once he reaches its level. */
  setSpeed(x: 1 | 2 | 3) {
    if (this.w.level < D.SPEEDS[x]) { this.ui.toast(`×${x} opens at Watch level ${D.SPEEDS[x]}`); return; }
    this.w.speed = x;
    this.persist();
  }

  /** Tobiah's Count, on or off. */
  setAutoBuy(on: boolean) { this.w.autoBuy = on && A.hasGift(this.w, 'count'); this.countT = 0; this.persist(); }

  buy(id: D.TrackId, amount: 1 | 10 | 0) {
    const w = this.w, t = D.TRACK[id], lv = D.lvlOf(w, id);
    if (!D.isOpen(w, t) || (t.max !== undefined && lv >= t.max)) return false;
    let n = amount === 0 ? D.affordable(id, lv, w.coins) : amount;
    if (t.max !== undefined) n = Math.min(n, t.max - lv);
    if (n <= 0) return false;
    const price = D.costN(id, lv, n);
    if (price > w.coins) return false;
    w.coins -= price;
    w.up[id] = lv + n;
    this.changed();
    tally(w, 'buys', n);
    if (id === 'health') this.hp = Math.min(D.watchStats(w).maxHp, this.hp + 20 * n);
    return true;
  }

  /** The Ascension itself: the run given up, the Seals and what they bring his at once, and saved. `staged`: the show
   * sets the new wall in place in its own time (`settle`). */
  ascend(staged = false) {
    const w = this.w, seals = D.sealsNow(w), cape = A.riseLook(w.ascensions).cape;
    if (seals <= 0) return;
    w.seals += seals; w.ascensions++;
    // A cape just earned is worn; one chosen before it can be put on again from Hero.
    if (A.riseLook(w.ascensions).cape > cape) delete w.look;
    // The Forced March (the Ascension tree) begins the new watch further on; the road up to here is known now.
    const start = A.ascendBonus(w).start;
    w.lastBest = w.best;
    w.stage = start; w.best = start; w.coins = 0; w.up = {}; w.auto = true;
    this.changed();
    this.persist();
    if (!staged) this.settle();
  }

  /** The new watch on the wall: his look, its stone and lamps, its first stage. */
  private settle() {
    const w = this.w;
    this.arm(); this.wall.light(A.lampsLit(w));
    this.hp = D.watchStats(w).maxHp; this.mantleT = 0; this.fallen = 0; this.shot = null; this.engaged = null; this.hx = HOME; this.face = 1;
    this.gate = 0; this.riseTold = false; this.tweens.killTweensOf(this.riseLight); this.riseLight.setAlpha(0);
    this.startStage(w.stage);
    music.play(sceneOf(this.gate).music);
  }

  /** The Ascend tab's second tap: he ascends (done and saved before anything moves), and it is played out on the wall. */
  beginAscension() {
    const v = D.ascendView(this.w);
    if (!v.ready || this.rising) return;
    const w = this.w, seen = w.risesSeen ?? 0, n = w.ascensions + 1, full = seen < 3 || (!!v.gift && (v.gift.id !== 'lamp' || n === A.LAMPS_MAX));
    w.risesSeen = seen + 1;
    this.ascend(true);
    // The fight stops where it stands.
    this.cine = null; this.shot = null; this.stopT = 0; this.mantleT = 0; this.tweens.killTweensOf(this.dim); this.dim.setAlpha(0);
    this.fall = null; this.holder.begin(); this.arcs.clear(); this.hidePrize(); this.tirzah?.rest();
    this.dropHaul(); this.gift.hideWings(); this.kneelT = this.safeT = 0; this.wearyGate = 0;
    this.band.rest(); this.uri.tick(0, false, 0, false, false); this.hpBar.clear(); this.aura.setAlpha(0);
    for (const s of this.shades) s.setVisible(false);
    this.ui.hush(true);
    const watch = this;
    this.rising = new AscendShow({
      sc: this, hero: this.hero, shade: this.shades[0], ground: GROUND, floor: FLOOR, get hx() { return watch.hx; },
      key: () => this.lookNow(), foes: this.foes, front: () => this.props.filter((p) => p.depth > 5), wall: this.wall, sparks: this.sparks,
      rest: () => { const c = this.view; return { w: c.w, h: c.h, zoom: c.zoom, x: c.x, floor: c.h - WALL_SEEN * c.zoom, sky: c.sky }; },
      settle: () => this.settle(), flash: (ms, r, g, b) => this.flash(ms, r, g, b), land: () => this.land('huge'),
      done: () => {
        this.rising = null; this.fit(); this.ui.hush(false);
// The full one has said it on its card.
        if (!full) this.ui.toast(`The ${A.nth(n + 1)} watch · +${plural(v.seals, 'Seal')}${v.gift ? ` · ${v.gift.name}` : ''}`, 3.4);
      },
    }, v, n, full);
  }

  /** Draw the look the next Ascension brings, some of it each frame. */
  private warmNext() {
    const w = this.w;
    const next = A.riseLook(w.ascensions + 1).cape;
    if (w.best < D.readyAt(w) || (w.look !== undefined && next === A.riseLook(w.ascensions).cape)) return;
    const cape = CAPE_STEPS[next].cape;
    if (cape !== this.worn) warmAtlas(this, performance.now() + 3, () => actionAtlas(this, 'elior', 'blade', false, true, cape, D.bladeOf(w)));
  }

  leave() {
    this.persist();
    void startScene(this, this.from === 'world' ? 'world' : 'title', this.from === 'world' ? { fresh: false } : undefined);
  }

  persist() {
    this.w.last = Date.now();
    writeSave(this.save);
  }

  // ---------------------------------------------------------------- drawing

  private drawHero(dt: number) {
    this.loopT += dt;
    const key = this.lookNow();
    let clip = 'idle', u = (this.loopT % 1.6) / 1.6;
    // Running on a rush, walking on between stages, or stepping up to meet a foe: the run cycle.
    const stepping = !this.cine && Math.abs(this.hero.x - this.hx) > 0.05;
    const knee = this.kneelT > 0;
    if (knee) { clip = 'death'; u = 0.33 * Math.min(1, (KNEEL - this.kneelT) / 0.25); }
    else if (this.fallen > 0) { clip = 'hurt'; u = 0.6; }
    else if (this.reactT > 0 && (!this.shot || (this.shot.hit && !this.shot.then))) { clip = this.react; u = 1 - this.reactT / 0.22; }
    else if (this.shot) { clip = this.shot.clip; u = this.shot.t / this.shot.dur; }
    else if (this.running || this.walkT > 0 || stepping) { clip = 'run'; u = (this.loopT * 1.7) % 1; }
    // Out of one cut into the next, into the first stride, and out of the last one: the sheet's link frames, not a snap.
    this.reactT = Math.max(0, this.reactT - dt); this.cutT += dt; this.settleT += dt;
    if (clip !== this.clipNow) { if (clip === 'idle' && this.clipNow === 'run') { this.settleT = 0; this.settleQ = Math.floor(((this.loopT * 1.7) % 1) * RUN_PHASES); } this.clipNow = clip; }
    const frame = (clip === 'idle' && settleFrame(this, key, this.settleQ, this.settleT)) || actionFrame(this, key, clip, u, this.shot ? this.fromClip : '');
    this.hero.setTexture(key, frame).setAlpha(this.fallen > 0 && !knee ? 0.5 : 1).setPosition(this.hx, GROUND).setFlipX(this.face < 0);
    // The wings of light behind him as he rises from his knee, fading while nothing can touch him.
    if (knee || this.safeT > 0) { const calm = calmMotion(), u2 = calm ? 0.8 : knee ? 1 - this.kneelT / KNEEL : 1; this.gift.wing(this.hx + (knee ? 3 : -1), GROUND - (knee ? 24 : 31), u2, knee ? Math.min(0.9, u2 * 1.4) : Math.min(0.9, this.safeT)); this.winged = true; }
    else if (this.winged) { this.winged = false; this.gift.hideWings(); }
    this.aura.setAlpha(this.mantleT > 0 ? 0.35 + Math.sin(this.loopT * 6) * 0.1 : 0).setX(this.hx);
    this.shades[0].setPosition(this.hx, GROUND + 1).setScale(0.62, 0.12).setVisible(true);
    // His health over his head, and a holder's under the bar.
    const st = this.stats(), g = this.hpBar.clear();
    const y = GROUND - 62;
    g.fillStyle(0x05040a, 0.7).fillRect(this.hx - 17, y - 1, 34, 5);
    g.fillStyle(this.hp < st.maxHp * 0.35 ? 0xff7a6a : 0x6ad16a, 1).fillRect(this.hx - 16, y, 32 * Math.max(0, this.hp / st.maxHp), 3);
    if (this.w.level >= D.MANTLE.level) { g.fillStyle(0x05040a, 0.7).fillRect(this.hx - 17, y + 4, 34, 3); g.fillStyle(0xb48cff, 1).fillRect(this.hx - 16, y + 4, 32 * (this.mantleT > 0 ? this.mantleT / D.MANTLE.time : this.w.gauge / 100), 2); }
    for (let i = 0; i < this.foes.length; i++) {
      const f = this.foes[i], shade = this.shades[i + 1];
      shade.setVisible(f.alive);
      if (!f.alive) continue;
      shade.setPosition(f.boss ? f.x + 12 : f.x, GROUND + 1).setScale(f.boss ? 1.3 : 0.62, f.boss ? 0.16 : 0.12);
      if (f.boss) {
        const l = this.seen.l + 7, wide = (this.seen.r - this.seen.l - 14) * (this.ui.riseStands ? 0.44 : 1), t = this.seen.t + 5;
        g.fillStyle(0x05040a, 0.75).fillRect(l - 1, t - 1, wide + 2, 6); g.fillStyle(0xff5a3a, 1).fillRect(l, t, wide * Math.max(0, f.hp / f.max), 4);
      } else if (f.hp < f.max) { const h = GROUND - 5 - this.tall(f) * f.img.scaleY; g.fillStyle(0x05040a, 0.7).fillRect(f.x - 11, h - 1, 22, 4); g.fillStyle(0xff6a5a, 1).fillRect(f.x - 10, h, 20 * Math.max(0, f.hp / f.max), 2); }
    }
  }

  private drawFoe(f: WFoe, dt: number) {
    if (!f.alive && f.dying <= 0) return;
    if (this.fall?.f === f) { this.drawFall(f); return; }
    if (f.dying > DYING && f.end === 'exec') {
      // It stands, already his, until the execution lands.
      f.dying -= dt;
      f.img.setTint(0xffd27a);
      if (f.dying <= DYING) { this.play('vfx-impacts', 12, 6, f.x - 2, GROUND - 22, { s: 0.7, fd: 0.05, tint: 0xffe2a0 }); this.cut(f); sfx('execute', { vol: 0.45 }); this.land('large'); this.split(f); if (f.end === 'exec') f.end = 'split'; }
      return;
    }
    if (f.dying > 0) {
      f.dying -= dt;
      const u = 1 - Math.max(0, f.dying) / DYING, far = f.end === 'thrown' ? 60 : f.end === 'split' ? 12 : 10;
      f.img.setAlpha(Math.min(1, (1 - u) * 1.6)).setTint(0xfff1c4).setPosition(f.x + far * u * (2 - u), GROUND - (f.end === 'thrown' ? Math.sin(u * Math.PI) * 20 : f.end === 'split' ? u * 10 : 0)).setAngle(f.end === 'thrown' ? u * 38 : f.end === 'split' ? u * 14 : 0);
      if (f.dying <= 0) f.img.setVisible(false).setCrop().setAngle(0);
      return;
    }
    f.strikeT = Math.max(0, f.strikeT - dt); f.flash = Math.max(0, f.flash - dt);
    const b = f.boss ? WATCH_BOSSES[f.boss] : null, h = this.holder, near = f.x <= this.hx + REACH + (b ? 20 : 2);
    if (b) {
      const reel = this.breakT > 0 || h.dazed > 0, wind = near && !reel ? h.wind : 0;
      this.holderPose(f, reel ? 'spent' : f.strikeT > 0 ? 'strike' : wind > 0 ? 'wind' : near ? 'stand' : 'walk', wind);
      if (b.kind === 'foe') f.img.setAngle(reel ? 7 : 0);
    }
    // At his reach it draws back a quarter of a second before it strikes.
    else f.img.setFrame(f.kind.row * 4 + (f.strikeT > 0 ? 3 : near ? (f.atkT < 0.25 && !this.running ? 2 : 0) : 1 + (Math.floor(f.animT * 6) % 2)));
    // Thrown up by the Comet, it hangs and then comes down with the blow. A gate's holder is broad: it stands off a little.
    f.liftT = Math.max(0, f.liftT - dt);
    // (A Rush carries the holder a stride into him and back.)
    const lunge = f.rush && f.strikeT > 0 && !calmMotion() ? Math.sin((f.strikeT / 0.34) * Math.PI) * 20 : 0;
    f.img.setPosition(Math.round(f.x - lunge) + (b ? (b.kind === 'foe' ? 18 : 8) : 0), GROUND - Math.round(Math.sin(Math.min(1, f.liftT / LIFT) * Math.PI) * 26)).setFlipX(true);
    if (f.flash > 0) f.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); else if (f.elite) f.img.setTint(0xffd27a).setTintMode(Phaser.TintModes.MULTIPLY); else f.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }

  /** A holder's pose, from its own sheet. */
  private holderPose(f: WFoe, pose: 'stand' | 'walk' | 'wind' | 'strike' | 'spent', u: number) {
    const b = WATCH_BOSSES[f.boss!], swing = f.strikeT / (f.rush ? 0.34 : 0.25);
    if (b.kind === 'crown') {
      const [tex, n] = BOSS_TEX[b.id], i = pose === 'spent' ? (n > 6 ? 6 : 3) : pose === 'strike' ? 2 : pose === 'wind' ? 1 : pose === 'walk' ? Math.floor(f.animT * 4) % 2 : 0;
      f.img.setTexture(tex, `${b.id}-${i}`);
      // (The kneeling Morvane's cell holds the tip of the next pose's wing: cut away.)
      if (b.id === 'plague_monarch' && i === 6) f.img.setCrop(f.img.frame.width * 0.17, 0, f.img.frame.width, f.img.frame.height); else f.img.setCrop();
    } else if (b.kind === 'demon') f.img.setFrame(pose === 'strike' ? 9 + Math.min(4, Math.floor((1 - swing) * 5)) : pose === 'wind' ? 6 + Math.min(2, Math.floor(u * 3)) : pose === 'spent' ? 0 : Math.floor(f.animT * 8) % 6);
    else f.img.setFrame(f.kind.row * 4 + (pose === 'strike' ? 3 : pose === 'wind' ? 2 : pose === 'walk' ? 1 + (Math.floor(f.animT * 6) % 2) : 0));
  }
  /** The holder as it falls: on its knees, light breaking through it, then ash. */
  private drawFall(f: WFoe) {
    const x = this.fall!, u = x.t / x.dur, gone = Math.max(0, Math.min(1, (u - 0.42) / 0.26)), calm = calmMotion(), b = WATCH_BOSSES[f.boss!];
    f.strikeT = 0;
    this.holderPose(f, 'spent', 0);
    f.img.setPosition(f.x + (b.kind === 'foe' ? 18 : 8) + (calm || gone ? 0 : Math.round(Math.sin(x.t * 70))), GROUND + gone * 6).setAlpha(1 - gone);
    if (gone || settings.reduceFlashes || Math.floor(x.t * 5) % 2) f.img.setTint(gone ? 0xb8a8c8 : 0xffd9a0).setTintMode(Phaser.TintModes.MULTIPLY); else f.img.setTint(0xfff1c4).setTintMode(Phaser.TintModes.FILL);
    if (gone >= 1) f.img.setVisible(false);
  }

  private number(x: number, y: number, v: number, big: boolean, color?: string, prefix = '', huge = false, f: WFoe | null = null) {
    let n = null, shown = 0, old = null;
    for (const o of this.nums) {
      if (o.life <= 0) { n ??= o; continue; }
      if (!o.f) continue;
      // Blows on one foe within a moment are one number, their sum.
      if (f && o.f === f && o.age < 0.15) { o.v += v; o.t.setText(D.fmt(o.v)); if (big) o.t.setColor(huge ? '#ffb347' : '#ffd27a').setScale(huge ? 0.72 : Math.max(0.55, o.t.scaleX)); return; }
      shown++; if (!old || o.age > old.age) old = o;
    }
    // Eight at once and no more: the oldest makes way.
    if (f && shown >= 8 && old) n = old;
    if (!n) return;
    n.f = f; n.v = v; n.age = 0;
    n.life = huge ? 0.9 : 0.7; n.vy = huge ? -26 : -34;
    // Kept inside the wall, and lifted over any number still fresh where it would land.
    x = Phaser.Math.Clamp(x + (Math.random() - 0.5) * 10, this.seen.l + 18, this.seen.r - 18);
    for (const o of this.nums) if (o !== n && o.life > 0.35 && Math.abs(o.t.x - x) < 26 && Math.abs(o.t.y - y) < 9) y = o.t.y - 9;
    n.t.setText(prefix + D.fmt(v)).setPosition(x, Math.max(this.seen.t + 12, y)).setColor(color ?? (huge ? '#ffb347' : big ? '#ffd27a' : '#ffffff')).setScale(huge ? 0.72 : big ? 0.55 : 0.4).setVisible(true).setAlpha(1);
  }
  private coinText(x: number, y: number, v: number) {
    const n = this.nums.find((o) => o.life <= 0);
    if (!n) return;
    n.life = 0.9; n.vy = -22; n.f = null;
    n.t.setText('+' + D.fmt(v)).setPosition(Phaser.Math.Clamp(x, this.seen.l + 18, this.seen.r - 18), y).setColor('#f6dea0').setScale(0.36).setVisible(true).setAlpha(1);
  }
  private burst(x: number, y: number, base: number, scale: number, tint: number) {
    if (settings.reduceFlashes && base === 0) return;
    const b = this.bursts.find((o) => o.t < 0) ?? this.bursts[0];
    b.t = 0; b.base = base;
    b.img.setFrame(base).setPosition(x, y).setScale(scale).setAngle(Math.random() * 360).setTint(tint).setVisible(true);
  }
  private stepFx(dt: number) {
    this.execCd = Math.max(0, this.execCd - dt);
    this.arcs.tick(dt, this.seen.l + 16, this.seen.t - 4);
    for (const h of this.halves) { if (h.t < 0) continue; h.t += dt; const u = h.t / DYING; if (u >= 1) { h.t = -1; h.img.setVisible(false); } else h.img.setAlpha(1 - u).setX(h.img.x - dt * 22).setAngle(-u * 9); }
    for (const e of this.fxs) {
      if (e.t < 0) continue;
      if (e.wait > 0) { e.wait -= dt; if (e.wait <= 0) e.img.setVisible(true); continue; }
      e.t += dt;
      const fr = Math.floor(e.t / e.fd);
      if (fr >= e.n) { e.t = -1; e.img.setVisible(false); continue; }
      const k = 1 + e.grow * e.t, left = e.n - e.t / e.fd;
      e.img.setFrame(e.base + fr).setScale(e.sx * k, e.sy * k).setAlpha(e.a0 * Math.min(1, left / (e.n * 0.35)));
      if (e.spin) e.img.angle += e.spin * dt;
      if (e.vx || e.vy) e.img.setPosition(e.img.x + e.vx * dt, e.img.y + e.vy * dt);
    }
    for (const n of this.nums) { if (n.life <= 0) continue; n.life -= dt; n.age += dt; n.t.y += n.vy * dt; n.vy *= 0.92; n.t.setAlpha(Math.min(1, n.life * 3)); if (n.life <= 0) n.t.setVisible(false); }
    for (const b of this.bursts) { if (b.t < 0) continue; b.t += dt; const f = Math.floor(b.t / 0.045); if (f >= b.n) { b.t = -1; b.img.setVisible(false); } else b.img.setFrame(b.base + f); }
    if (this.pillarT >= 0) { this.pillarT += dt; const f = Math.floor(this.pillarT / 0.08); if (f >= 8) { this.pillarT = -1; this.pillar.setVisible(false); } else this.pillar.setFrame(40 + f); }
    for (const g of this.ghosts) { if (g.life <= 0) continue; g.life -= dt; g.img.setAlpha(Math.max(0, g.life * 1.5)); if (g.life <= 0) g.img.setVisible(false); }
    for (const c of this.cuts) { if (c.t < 0) continue; c.t += dt; const f = Math.floor(c.t / 0.04); if (f >= 6) { c.t = -1; c.img.setVisible(false); } else c.img.setFrame(c.base + f); }
  }
  /** A blow of this weight (game/feel.ts TIERS): the shake, the pause on the blow, the vibration. */
  private land(tier: Tier) { impact(this.cameras.main, tier, (s) => { this.stopT = Math.max(this.stopT, s / (this.w.speed ?? 1)); }); }
}
