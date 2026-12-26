// Phaser presentation only: no damage, movement or save-state effects.
import Phaser from 'phaser';
import { T, TILE } from '../shared';
import { G } from '../classic/shim/ctx';
import { InkBlows } from './inkBlows';
import { settings } from '../classic/shim/settings';
import { ELEMENTS, weaponElement, type Element } from '../../../remnant/src/game/power';
import { FrameBudget } from '../../../remnant/src/core/frameBudget';
import { blockingUI } from '../../../remnant/src/ui/ui';
import { topLayer } from '../../../remnant/src/ui/dom';
import { BossCamera } from './bossCamera';
import { Atmosphere } from './atmosphere';
import { ScreenFx, softwareGl } from './screenFx';
import { DynLights } from './dynLights';
import { FORM_LIGHT, SECOND } from './forms';
import type { World } from '../scenes/World';
import type { SkillId } from './abilities';

/** A projectile an ability spawned, as far as its art needs to know. */
interface Carrier { x: number; y: number; life: number; maxLife: number; remove: boolean }
/**
 * Each Covenant ability's row in the art drop (V03 → sheet 1, V04 → sheet 2), where it
 * plays and how long. `on` follows a projectile; `hold` loops the middle frames while a
 * state lasts. Chain Snare keeps its drawn chain: its generated row lashes the wrong way.
 */
const ABILITY_ART: Partial<Record<SkillId, { sheet: 1 | 2; row: number; dur: number; scale: number; at: 'body' | 'feet' | 'carrier'; hold?: 'shieldT'; alpha?: number }>> = {
  sword_word: { sheet: 1, row: 0, dur: 0.75, scale: 0.55, at: 'carrier' },
  trumpet: { sheet: 1, row: 1, dur: 0.5, scale: 1, at: 'body', alpha: 0.85 },
  shield_faith: { sheet: 1, row: 2, dur: 0.5, scale: 0.6, at: 'feet', hold: 'shieldT' },
  lion: { sheet: 1, row: 3, dur: 0.8, scale: 0.62, at: 'feet' },
  // Long or bright effects stay below full strength, so stacked casts don't blow out to white.
  still_waters: { sheet: 1, row: 4, dur: 6, scale: 0.85, at: 'carrier', alpha: 0.6 },
  pillar_fire: { sheet: 1, row: 5, dur: 1.6, scale: 1.2, at: 'carrier' },
  chains: { sheet: 2, row: 0, dur: 0.6, scale: 0.75, at: 'body' },
  armor_light: { sheet: 2, row: 1, dur: 0.85, scale: 0.6, at: 'feet', alpha: 0.75 },
  blink_strike: { sheet: 2, row: 3, dur: 0.45, scale: 0.6, at: 'body' },
  mending_light: { sheet: 2, row: 4, dur: 1.1, scale: 0.55, at: 'feet' },
  frost_ring: { sheet: 2, row: 5, dur: 0.7, scale: 1.25, at: 'feet', alpha: 0.85 },
};

const COLORS = Object.fromEntries(Object.entries(ELEMENTS).map(([id, e]) => [id, parseInt(e.c.slice(1), 16)])) as Record<Element, number>;
const MAP_SIZE = 64;
let nextId = 0;

export class Visuals {
  readonly bossCamera: BossCamera;
  readonly atmosphere: Atmosphere;
  readonly screen: ScreenFx;
  readonly gpu: boolean;
  /** The dynamic lights (game/dynLights.ts). */
  readonly lights: DynLights;
  /** Heat haze this map (Uri's fire, the room's braziers, torches and forges) and shockwaves spreading from big blasts. */
  private hazes = Array.from({ length: 24 }, () => ({ x: 0, y: 0, r: 0, k: 0 }));
  private hazeN = 0;
  /** Software WebGL (headless tests, a GPU-less device): no haze or shockwaves, which would turn the full-screen
   * displacement pass on in nearly every room. */
  private softGl = false;
  private fires: { x: number; y: number }[] = [];
  private shocks = Array.from({ length: 4 }, () => ({ x: 0, y: 0, r: 0, t: 0, d: 1 }));
  private readonly addHaze = (x: number, y: number, r: number, k: number) => {
    if (this.hazeN >= this.hazes.length) return;
    const h = this.hazes[this.hazeN++]; h.x = x; h.y = y; h.r = r; h.k = k;
  };
  readonly budget = new FrameBudget();
  element: Element | null = null;
  distortion: 'none' | 'water' | 'heat' | 'haze' | 'shock' = 'none';
  tier = 2;
  private map?: Phaser.Textures.CanvasTexture;
  private pixels?: ImageData;
  private displacement?: Phaser.Filters.Displacement;
  private heroGlow?: Phaser.Filters.Glow;
  private bladeGlow?: Phaser.Filters.Glow;
  private light: Phaser.GameObjects.Image;
  private weaponLight: Phaser.GameObjects.Image;
  private weather: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private wisps: Phaser.GameObjects.Particles.ParticleEmitter;
  private smoke: Phaser.GameObjects.Particles.ParticleEmitter;
  private smokeFront: Phaser.GameObjects.Particles.ParticleEmitter;
  private crown: Phaser.GameObjects.Graphics;
  /**
   * The Unshorn's impact frames: for the instant a fist lands, the room drops to near-black behind stark speed lines
   * (the foe a dark silhouette, Elior drawn above it still lit) and a white-gold star blooms at the point of contact.
   * Held for the blow's hit-stop, then gone; timed on the wall clock, since the hit-stop freezes the fight.
   */
  private impactBack?: Phaser.GameObjects.Graphics;
  private impactFront?: Phaser.GameObjects.Graphics;
  private impactAt = -1;
  private impactHold = 0;
  /** The stars and lines of ordinary blows, in ink. */
  readonly ink: InkBlows;
  /** Impact bursts (V02 sheet), pooled and stepped here so they freeze with the fight. */
  private bursts: { img: Phaser.GameObjects.Image; t: number; row: number }[];
  /** Ability effects in flight (V03/V04 sheets). */
  /** The transformation forming (V06): the Mantle's shadow, or the Wings' dawn. */
  private forming: Phaser.GameObjects.Image;
  private formT = -1;
  private casts: { img: Phaser.GameObjects.Image; t: number; id: SkillId; carrier: Carrier | null; face: number; end: number }[];
  private mantled = false;
  private bubbles: Phaser.GameObjects.Particles.ParticleEmitter;
  private appliedTier = -1;
  private flashes = false;
  private tick = 0;
  private mapT = 0;
  private paused = false;
  private hot = false;
  private wet = false;
  private key = `vfx-distortion-${nextId++}`;

  constructor(private w: World) {
    this.gpu = w.game.renderer.type === Phaser.WEBGL;
    this.bossCamera = new BossCamera(w);
    this.textures();
    this.atmosphere = new Atmosphere(w);
    this.light = w.add.image(0, 0, 'glow').setDepth(8).setTint(0xa04bf5).setDisplaySize(96, 116).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.weaponLight = w.add.image(0, 0, 'glow').setDepth(11).setDisplaySize(25, 38).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.sparks = w.add.particles(0, 0, 'vfx-spark', { emitting: false, maxParticles: 80, lifespan: { min: 180, max: 420 }, speedX: { min: -95, max: 95 }, speedY: { min: -110, max: 30 }, gravityY: 190, scale: { start: 0.65, end: 0 }, alpha: { start: 0.85, end: 0 }, blendMode: 'ADD' }).setDepth(16);
    this.wisps = w.add.particles(0, 0, 'glow', { emitting: false, maxParticles: 36, lifespan: 800, speedX: { min: -14, max: 14 }, speedY: { min: -42, max: -18 }, scale: { start: 0.1, end: 0 }, alpha: { start: 0.42, end: 0 }, tint: [0xa64dff, 0xe2b5ff], blendMode: 'ADD' }).setDepth(9);
    this.smoke = w.add.particles(0,0,'vfx-smoke',{emitting:false,maxParticles:48,lifespan:1100,speedX:{min:-18,max:18},speedY:{min:-38,max:-16},scale:{start:0.2,end:0.7},alpha:{start:0.65,end:0},rotate:{min:-80,max:80},tint:[0x281035,0x4d156d,0x8134a8]}).setDepth(9);
    this.smokeFront = w.add.particles(0,0,'vfx-smoke',{emitting:false,maxParticles:24,lifespan:850,speedX:{min:-12,max:12},speedY:{min:-32,max:-14},scale:{start:0.14,end:0.48},alpha:{start:0.27,end:0},tint:[0x9346c5,0xbf6ee8]}).setDepth(10.5);
    this.crown = w.add.graphics().setDepth(9.5).setBlendMode(Phaser.BlendModes.ADD);
    this.forming = w.add.image(0, 0, 'vfx-transform', 0).setDepth(15.2).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.casts = Array.from({ length: 4 }, () => ({ img: w.add.image(0, 0, 'vfx-abilities-1', 0).setDepth(15.4).setBlendMode(Phaser.BlendModes.ADD).setVisible(false), t: -1, id: 'trumpet' as SkillId, carrier: null, face: 1, end: -1 }));
    this.ink = new InkBlows(w, 15.45, 14);
    this.bursts = Array.from({ length: 8 }, () => ({ img: w.add.image(0, 0, 'vfx-impacts', 0).setDepth(15.5).setBlendMode(Phaser.BlendModes.ADD).setVisible(false), t: -1, row: 0 }));
    this.bubbles = w.add.particles(0, 0, 'vfx-bubble', { emitting: false, maxParticles: 20, lifespan: 650, speedX: { min: -7, max: 7 }, speedY: { min: -42, max: -25 }, scale: { start: 0.5, end: 0.2 }, alpha: { start: 0.45, end: 0 } }).setDepth(17);
    if (this.gpu) {
      this.map = w.textures.createCanvas(this.key, MAP_SIZE, MAP_SIZE)!;
      this.map.setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.pixels = this.map.getContext().createImageData(MAP_SIZE, MAP_SIZE);
      this.displacement = w.cameras.main.filters.internal.addDisplacement(this.key, 0, 0);
      this.displacement.active = false;
    }
    this.screen = new ScreenFx(w, this.gpu);
    this.softGl = this.gpu && softwareGl(w);
    this.lights = new DynLights(w, this.gpu);
    this.lights.surface(w.art.backImage); this.lights.surface(w.classic.image);
    w.events.on(Phaser.Scenes.Events.POST_UPDATE, this.update, this);
    w.scale.on('resize', this.resized, this);
  }

  private resized() { this.appliedTier = -1; }

  private textures() {
    if (this.w.textures.exists('vfx-spark')) return;
    const make = (key: string, width: number, height: number) => this.w.textures.createCanvas(key, width, height)!;
    const spark = make('vfx-spark', 8, 8), s = spark.getContext();
    s.fillStyle = '#fff8dc'; s.fillRect(3, 0, 2, 8); s.fillRect(0, 3, 8, 2); spark.refresh();
    const drop = make('vfx-rain', 3, 24), d = drop.getContext();
    const grad = d.createLinearGradient(0, 0, 0, 24); grad.addColorStop(0, '#c5e7ff00'); grad.addColorStop(1, '#c5e7ff'); d.fillStyle = grad; d.fillRect(1, 0, 1, 24); drop.refresh();
    const bubble = make('vfx-bubble', 8, 8), c = bubble.getContext();
    c.strokeStyle = '#bdeeff'; c.lineWidth = 1; c.beginPath(); c.arc(4, 4, 2.5, 0, Math.PI * 2); c.stroke(); bubble.refresh();
    // Bake a soft uneven puff once; no blur or per-frame canvas uploads.
    const smoke=make('vfx-smoke',64,64),p=smoke.getContext();
    for(let i=0;i<5;i++) {
      const x=32+Math.sin(i*2.4)*11,y=32+Math.cos(i*2.4)*9,r=16+i%3*3;
      const g=p.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ffffffbb');g.addColorStop(0.45,'#ffffff66');g.addColorStop(1,'#ffffff00');p.fillStyle=g;p.fillRect(x-r,y-r,r*2,r*2);
    }
    smoke.refresh();
  }

  clear() {
    const p = this.w.player;
    if (this.heroGlow && p?.sprite.active) p.sprite.filters?.internal.remove(this.heroGlow);
    if (this.bladeGlow && p?.slash.active) p.slash.filters?.internal.remove(this.bladeGlow);
    for (const e of this.weather) e.destroy(); this.weather.length = 0;
    this.atmosphere.clear();
    for (const e of [this.sparks, this.wisps, this.smoke, this.smokeFront, this.bubbles]) { e.killAll(); e.resume(); }
    this.crown.clear();this.mantled=false;
    for (const b of this.bursts) { b.t = -1; b.img.setVisible(false); }
    this.ink.clear();
    for (const c of this.casts) { c.t = -1; c.carrier = null; c.img.setVisible(false); }
    this.formT = -1; this.forming.setVisible(false);
    this.paused = false;
    this.light.setVisible(false); this.weaponLight.setVisible(false);
    if (this.displacement) this.displacement.active = false;
    this.heroGlow = this.bladeGlow = undefined;
    this.element = null; this.distortion = 'none';
    this.bossCamera.reset(); this.budget.reset(); this.appliedTier = -1; this.mapT = this.tick = 0;
  }

  load() {
    const p = this.w.player;
    this.hot = ['cinders', 'furnace'].includes(this.w.room.biome);
    this.wet = this.w.classic.grid.t.includes(T.Water);
    // Open flames in the room shimmer the air above them.
    this.fires = (this.w.room.ents as { t: string; k?: string; x: number; y: number }[])
      .filter((e) => e.t === 'light' && (e.k === 'brazier' || e.k === 'torch' || e.k === 'forge')).map((e) => ({ x: e.x * TILE, y: e.y * TILE - 22 }));
    for (const s of this.shocks) s.t = 0;
    if (this.gpu) {
      p.sprite.enableFilters(); p.slash.enableFilters();
      this.heroGlow = p.sprite.filters!.internal.addGlow(0xa34bdf, 2, 0, 1, false, 0.08, 6);
      this.bladeGlow = p.slash.filters!.internal.addGlow(0xffffff, 2, 0, 1, false, 0.08, 5);
      this.heroGlow.setPaddingOverride(null); this.bladeGlow.setPaddingOverride(null);
      this.heroGlow.active = this.bladeGlow.active = false;
    }
    this.applyQuality();
    this.screen.room(this.w.room.biome, this.w.room.seed);
  }

  private applyQuality() {
    const quality = settings.quality;
    this.tier = quality === 'low' ? 0 : quality === 'medium' ? 1 : quality === 'auto' ? Math.max(0, 2 - FrameBudget.effects(this.budget.level)) : 2;
    if (this.appliedTier === this.tier && this.flashes === settings.reduceFlashes) return;
    this.appliedTier = this.tier; this.flashes = settings.reduceFlashes;
    if (this.tier === 0 || settings.reduceFlashes) { if (this.displacement) this.displacement.active = false; this.distortion = 'none'; }
    for (const e of this.weather) e.destroy(); this.weather.length = 0;
    this.atmosphere.build(this.tier);
    const weather = this.w.room.weather;
    if (!weather) return;
    const rain = weather === 'rain' || weather === 'drips', ember = weather === 'embers';
    const width = Math.max(400, this.w.scale.width / this.w.baseZoom);
    const layers = this.tier === 0 || weather === 'drips' ? 1 : 2;
    for (let i = 0; i < layers; i++) {
      const near = i === 1, factor = this.tier === 0 ? 3 : this.tier === 1 ? 1.6 : 1;
      const e = this.w.add.particles(0, 0, rain ? 'vfx-rain' : 'glow', {
        x: { min: -width * 0.65, max: width * 0.65 }, y: rain ? -30 : { min: -10, max: 260 },
        lifespan: rain ? 1400 : 3200, frequency: (rain ? near ? 45 : 28 : near ? 180 : 140) * factor,
        maxParticles: this.tier === 0 ? 24 : near ? 48 : 80,
        speedY: rain ? near ? 400 : 270 : ember ? { min: -30, max: -10 } : { min: -5, max: 15 },
        speedX: rain ? -45 : { min: -15, max: 8 }, angle: rain ? 8 : 0,
        scale: rain ? near ? 0.65 : 0.4 : { start: near ? 0.045 : 0.025, end: 0 },
        alpha: { start: rain ? near ? 0.34 : 0.19 : ember ? 0.55 : 0.25, end: 0 },
        tint: rain ? 0xa9d5ff : ember ? [0xff7a37, 0xffc178, 0xdd5f39] : weather === 'ash' ? [0xbec4d0, 0x8c94a5] : 0xb8c59f,
        blendMode: ember ? 'ADD' : 'NORMAL',
      }).setDepth(near ? 17 : 4);
      if (this.paused) e.pause();
      this.weather.push(e);
    }
  }

  /** A blow lands: its star, in the hero's or the weapon's colour, and over a foe it fells the line of the cut. */
  impact(x: number, y: number, heavy: boolean, crit: boolean, tint = 0xffe2a8, felled = false, face = 1) {
    if (this.paused) return;
    // The Unshorn's punches throw their own bursts (Player.punchImpact).
    if (!this.w.player.unshorn) {
      this.burst(x, y, crit ? 1 : 0, heavy, undefined, tint);
      if (felled) {
        this.ink.put('fell', x, y, heavy || crit ? 138 : 96, Math.random() * 44 - 16, face < 0, tint, 0.36);
        // The room goes dark for a few frames on a heavy or critical blow that kills: not in a run of them, nor with Reduce flashes.
        if ((heavy || crit) && !settings.reduceFlashes && this.tier > 0 && performance.now() - this.felledAt > 1600) { this.felledAt = performance.now(); this.impactFrame(x, y, false); }
      }
    }
    this.sparks.setParticleTint(this.element ? COLORS[this.element] : 0xffd27a);
    this.sparks.emitParticleAt(x, y, this.tier === 0 ? 2 : heavy || crit ? 12 : 5);
  }

  impactFrame(x: number, y: number, big: boolean) {
    if (this.paused) return;
    const w = this.w, v = w.cameras.main.worldView, calm = settings.reduceFlashes;
    const back = (this.impactBack ??= w.add.graphics().setDepth(9.5)), front = (this.impactFront ??= w.add.graphics().setDepth(15.6).setBlendMode(Phaser.BlendModes.ADD));
    back.clear(); front.clear();
    // The room and the foe go dark (over the classic layer at 7, under Elior at 10); lines rush in toward the fist.
    back.fillStyle(0x07040a, calm ? 0.25 : big ? 0.78 : 0.62).fillRect(v.x - 40, v.y - 40, v.width + 80, v.height + 80);
    const n = this.tier === 0 ? 10 : big ? 22 : 14, far = Math.hypot(v.width, v.height);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.22, r0 = (big ? 46 : 36) + Math.random() * 60, c = Math.cos(a), s = Math.sin(a);
      back.lineStyle(0.6 + Math.random() * (big ? 1.4 : 0.9), i % 3 ? 0xfff1c4 : 0xff9a50, calm ? 0.2 : 0.35 + Math.random() * 0.3);
      back.lineBetween(x + c * r0, y + s * r0, x + c * far, y + s * far);
    }
    // The point of contact: a hard white star over a hot core.
    const r = big ? 11 : 7;
    front.fillStyle(0xff9a50, 0.7).fillCircle(x, y, r * 0.6);
    front.fillStyle(0xffffff, 1);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + (big ? 0.2 : 0.6), c = Math.cos(a), s = Math.sin(a);
      front.fillTriangle(x + c * r * 1.9, y + s * r * 1.9, x - s * r * 0.18, y + c * r * 0.18, x + s * r * 0.18, y - c * r * 0.18);
      front.fillTriangle(x - c * r * 1.9, y - s * r * 1.9, x - s * r * 0.18, y + c * r * 0.18, x + s * r * 0.18, y - c * r * 0.18);
    }
    front.fillCircle(x, y, r * 0.38);
    back.setAlpha(1).setVisible(true); front.setAlpha(1).setVisible(true);
    this.impactAt = performance.now(); this.impactHold = big ? 110 : 60;
  }

  private felledAt = -1e9;

  private stepImpact() {
    if (this.impactAt < 0) return;
    const e = performance.now() - this.impactAt - this.impactHold, a = e <= 0 ? 1 : Math.max(0, 1 - e / 70);
    this.impactBack!.setAlpha(a); this.impactFront!.setAlpha(a);
    if (a <= 0) { this.impactAt = -1; this.impactBack!.setVisible(false); this.impactFront!.setVisible(false); }
  }

  /**
   * One burst: 0 hit, 1 crit (both in ink: inkBlows.ts), 2 guard break, 3 parry. Light hits are smaller; low quality keeps only the big ones.
   * `sheet` 'vfx-unshorn' (V09) is the Unshorn's: 0 a punch, 1 a heavy blow, 2 dust kicked up, 3 rising flame.
   */
  burst(x: number, y: number, row: number, heavy = false, sheet: 'vfx-impacts' | 'vfx-unshorn' = 'vfx-impacts', tint = 0xffe2a8) {
    if (this.tier === 0 && row === 0 && !heavy) return;
    if (sheet === 'vfx-impacts' && row < 2) {
      const big = row === 1 || heavy;
      this.ink.put(big ? 'burst' : 'hit', x, y, row === 1 ? 70 : heavy ? 58 : 46, Math.random() * 360, false, tint, big ? 0.3 : 0.22);
      return;
    }
    const b = this.bursts.find((o) => o.t < 0) ?? this.bursts.reduce((a, o) => (o.t > a.t ? o : a));
    const fists = sheet === 'vfx-unshorn', upright = fists ? row >= 2 : row === 3;
    const size = fists ? (row === 0 ? (heavy ? 0.4 : 0.3) : row === 1 ? 0.46 : 0.5) : row === 3 ? 0.5 : 0.46;
    b.t = 0; b.row = row;
    b.img.setTexture(sheet, row * 6).setOrigin(0.5, upright && fists ? 0.85 : 0.5).setPosition(x, y).setScale(size).setAngle(upright ? 0 : Math.random() * 360).setAlpha(settings.reduceFlashes ? 0.55 : 1)
      .setTint(0xffffff).setVisible(true);
  }

  /** Play an ability's art: at Elior, at his feet, or riding the projectile it made. */
  ability(id: SkillId, carrier: Carrier | null) {
    const a = ABILITY_ART[id];
    if (!a || (a.at === 'carrier' && !carrier)) return;
    const c = this.casts.find((o) => o.t < 0) ?? this.casts.reduce((x, o) => (o.t > x.t ? o : x));
    c.t = 0; c.id = id; c.end = -1; c.face = this.w.player.face;
    c.carrier = a.at === 'carrier' ? carrier : null;
    c.img.setTexture('vfx-abilities-' + a.sheet, a.row * 8).setScale(a.scale).setAlpha((a.alpha ?? 1) * (settings.reduceFlashes ? 0.6 : 1))
      .setOrigin(0.5, a.at === 'body' ? 0.5 : 0.82).setFlipX(c.face < 0).setVisible(true);
    this.placeCast(c);
  }

  private placeCast(c: Visuals['casts'][number]) {
    const p = this.w.player, a = ABILITY_ART[c.id]!;
    if (c.carrier) c.img.setPosition(c.carrier.x, a.row === 0 ? c.carrier.y : c.carrier.y + 4);
    else c.img.setPosition(p.x, a.at === 'body' ? p.feet - 26 : p.feet + 4);
  }

  /** Frames follow the carrier's life, or the effect's own length; Shield of Faith shimmers while it holds, then breaks. */
  private stepCasts(dt: number) {
    const shield = this.w.player.shieldT > 0;
    for (const c of this.casts) {
      if (c.t < 0) continue;
      const a = ABILITY_ART[c.id]!;
      c.t += dt;
      let u = c.carrier ? 1 - c.carrier.life / Math.max(0.01, c.carrier.maxLife) : c.t / a.dur;
      if (a.hold) {
        if (c.t < 0.18) u = (c.t / 0.18) * 0.375;
        else if (shield && c.end < 0) u = 0.375 + (Math.floor(c.t * 10) % 2) * 0.125;
        else { if (c.end < 0) c.end = c.t; u = 0.625 + ((c.t - c.end) / 0.22) * 0.375; }
      }
      if (u >= 1 || c.carrier?.remove) { c.t = -1; c.carrier = null; c.img.setVisible(false); continue; }
      c.img.setFrame(a.row * 8 + Math.min(7, Math.floor(u * 8)));
      this.placeCast(c);
    }
  }

  /** Sixteen frames of the form gathering across the transformation (1.15 s), Mantle or Wings. */
  /** `fire`: Uri's Crown forms in the dawn frames, tinted to flame. */
  private stepForming(dt: number, dawn: boolean, fire = false) {
    const w = this.w, p = w.player;
    // Barak's shift into the Beast is its own four frames (C23); nothing is laid over it.
    if (p.state !== 'transform' || p.dead || p.hero === 'barak' || (w.classic.hero?.ascending && p.hero !== 'elior')) { if (this.formT >= 0) { this.formT = -1; this.forming.setVisible(false); } return; }
    this.formT = Math.max(0, this.formT) + dt;
    const f = Math.min(15, Math.floor((this.formT / 1.15) * 16));
    this.forming.setFrame((dawn ? 16 : 0) + f).setTint(fire ? 0xff9a50 : 0xffffff).setPosition(p.x, p.feet - 30).setScale(0.62).setAlpha(settings.reduceFlashes ? 0.55 : 1).setVisible(true);
  }

  private stepBursts(dt: number) {
    this.ink.update(dt);
    for (const b of this.bursts) {
      if (b.t < 0) continue;
      b.t += dt;
      const f = Math.floor(b.t / 0.045);
      if (f >= 6) { b.t = -1; b.img.setVisible(false); } else b.img.setFrame(b.row * 6 + f);
    }
  }

  private update(_time: number, delta: number) {
    const w = this.w, p = w.player;
    if (!p?.sprite.active || !w.room) return;
    this.applyQuality();
    const held = w.hud.paused || G.paused || w.hud.wheelOpen || blockingUI() || !!topLayer();
    if (held !== this.paused) {
      this.paused = held;
      for (const e of [this.sparks, this.wisps, this.smoke, this.smokeFront, this.bubbles, ...this.weather]) held ? e.pause() : e.resume();
      this.atmosphere.pause(held);
    }
    // The dark frame clears by the clock even under a card the same blow opened (a round's last foe).
    this.stepImpact();
    if (held) { this.budget.reset(); return; }
    const dt = Math.min(delta / 1000, 0.05);
    this.stepBursts(dt);
    this.stepCasts(dt);
    if (delta > 200) this.budget.reset();
    else if (settings.quality === 'auto' && !G.inCutscene) this.budget.sample(delta / 1000, 0, settings.fps === '60');
    this.applyQuality();
    const v = w.cameras.main.worldView;
    for (const e of this.weather) e.setPosition(v.centerX, v.y);
    this.atmosphere.step(dt, v);
    this.screen.step(dt, v, this.tier, { letterbox: w.hud.letterbox ?? 0, intro: this.bossCamera.mode === 'intro', submerged: !!p.water?.submerged, form: !p.dead && (p.mantleT > 0 || p.formT > 0 || p.state === 'transform'), formKind: p.formT > 0 ? p.formKey! : p.hero === 'tirzah' ? 'wings' : p.hero === 'uri' ? 'fusion' : p.hero === 'barak' ? 'beast' : 'mantle', hp: p.hp, maxHp: p.maxHp, dead: p.dead });
    this.element = weaponElement();
    const mantle = !p.dead && (p.formed || p.state === 'transform'), lit = FORM_LIGHT[p.formKey ?? SECOND[p.hero]];
    // Tirzah's Wings of the Morning, Uri's Crown of Flame and Barak's Tempest Beast share the Mantle's timer, in their
    // own light: no shadow smoke, no violet crown (the Crown of Flame paints its own; the Beast's sheets are its look).
    const dawn = p.hero === 'tirzah', fire = p.hero === 'uri', storm = p.hero === 'barak';
    const visible=mantle&&p.sprite.visible&&!dawn&&!fire&&!storm;
    this.smoke.setVisible(visible);this.smokeFront.setVisible(visible);
    this.stepForming(dt, dawn || fire, fire);
    if(mantle&&!this.mantled&&!dawn&&!fire&&!storm) {this.smoke.emitParticleAt(p.x,p.feet-12,this.tier===0||settings.reduceFlashes?3:12);this.tick=0;}
    else if(!mantle&&this.mantled) {this.smoke.killAll();this.smokeFront.killAll();this.wisps.killAll();}
    this.mantled=mantle;
    const crown=this.crown.clear();
    if(visible) {
      const y=p.feet-54;crown.lineStyle(1,0xcd8bff,settings.reduceFlashes?0.35:0.6).strokeEllipse(p.x,y,23,7);
      for(let i=-1;i<=1;i++)crown.lineBetween(p.x+i*7,y-3,p.x+i*8,y-7-(i===0?3:0));
    }
    const color = this.element ? COLORS[this.element] : 0xffffff;
    const pulse = settings.reduceFlashes ? 0.2 : 0.26 + Math.sin(G.time * 3) * 0.035;
    this.light.setVisible(mantle && p.sprite.visible).setPosition(p.x, p.y).setAlpha(pulse).setTint(lit.light);
    this.weaponLight.setVisible(!!this.element && !p.dead && p.sprite.visible).setTint(color).setPosition(p.x + p.face * 12, p.feet - 24).setAlpha(settings.reduceFlashes ? 0.12 : 0.2);
    if (this.heroGlow) { this.heroGlow.active = mantle && this.tier > 0; this.heroGlow.color = lit.glow; this.heroGlow.outerStrength = settings.reduceFlashes ? 1 : 1.8 + Math.sin(G.time * 3) * 0.25; }
    if (this.bladeGlow) { this.bladeGlow.active = !!this.element && p.slash.visible && this.tier > 0; this.bladeGlow.color = color; }
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick = this.tier === 0 ? 0.25 : 0.09;
      if(visible) {
        const x=p.x+Math.sin(G.time*4)*10;this.smoke.emitParticleAt(x,p.feet-8,this.tier===0?1:2);
        if(this.tier>0&&!settings.reduceFlashes)this.smokeFront.emitParticleAt(2*p.x-x,p.feet-12,1);
        this.wisps.emitParticleAt(x,p.feet-18,this.tier===0?1:2);
      }
      if (p.water.submerged) this.bubbles.emitParticleAt(p.x + p.face * 4, p.feet - 32, 1);
    }
    for (const s of this.shocks) if (s.t > 0) s.t = Math.max(0, s.t - dt);
    this.mapT -= dt;
    if (this.mapT <= 0) { this.mapT = this.tier === 2 ? 1 / 20 : 1 / 12; this.updateDistortion(); }
  }

  /** A shockwave: a ring of bent air spreading to `r` over `d` seconds from a big blast. */
  shock(x: number, y: number, r: number, d = 0.6) {
    if (settings.reduceFlashes || this.softGl) return;
    const s = this.shocks.find((o) => o.t <= 0) ?? this.shocks[0];
    s.x = x; s.y = y; s.r = r; s.t = d; s.d = d;
    this.mapT = 0;
  }

  private updateDistortion() {
    const f = this.displacement, map = this.map, image = this.pixels;
    this.distortion = 'none';
    if (!f || !map || !image) return;
    f.active = false;
    if (this.tier === 0 || settings.reduceFlashes) return;
    const w = this.w, v = w.cameras.main.worldView, data = image.data;
    // This map's haze: Uri's fire, and at High the room's open flames in view (a lamp in nearly every room would keep
    // the full-screen pass on everywhere, so Medium keeps it for the fire that moves).
    this.hazeN = 0;
    if (!this.softGl) {
      w.player.flame.hazeSources(this.addHaze);
      if (this.tier === 2) for (const f of this.fires) if (f.x > v.x - 40 && f.x < v.right + 40 && f.y > v.y - 40 && f.y < v.bottom + 40) this.addHaze(f.x, f.y, 26, 0.7);
      if (this.tier === 2) w.waymarks.hazeSources(this.addHaze);
    }
    const shocking = this.shocks.some((s) => s.t > 0);
    if (!this.hot && !this.wet && !this.hazeN && !shocking) return;
    let water = false, heat = false, live = false;
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      const wx = v.x + x / (MAP_SIZE - 1) * v.width, wy = v.y + y / (MAP_SIZE - 1) * v.height;
      const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE), tile = w.tileAt(tx, ty);
      const wet = this.wet && tile === T.Water;
      let hot = false;
      if (this.hot && tile === T.Empty) for (let n = 1; n <= 5; n++) if (w.tileAt(tx, ty + n) === T.Veil) { hot = true; break; }
      const at = (y * MAP_SIZE + x) * 4;
      const wave = wet ? Math.sin(wy * 0.1 + G.time * 2.6) * 0.65 + Math.sin(wx * 0.065 - G.time * 1.7) * 0.3 : hot ? Math.sin(wy * 0.16 - G.time * 5 + Math.sin(wx * 0.04)) * 0.72 : 0;
      let dx = wave * 95, dy = wet ? Math.cos(wx * 0.08 + G.time * 2) * 34 : 0;
      // Heat haze: the air wavers upward over each flame, most at its heart.
      for (let i = 0; i < this.hazeN; i++) {
        const h = this.hazes[i], ex = wx - h.x, ey = wy - h.y, f = 1 - (ex * ex + ey * ey) / (h.r * h.r);
        if (f <= 0) continue;
        const k = f * h.k; dx += Math.sin(wy * 0.32 - G.time * 9 + wx * 0.06) * 70 * k; dy += Math.cos(wx * 0.21 + G.time * 7) * 40 * k; live = true;
      }
      // Shockwaves: a ring of air thrown outward, thinning as it spreads.
      for (const s of this.shocks) {
        if (s.t <= 0) continue;
        const u = 1 - s.t / s.d, R = s.r * (0.15 + 0.85 * u), ex = wx - s.x, ey = wy - s.y, d = Math.hypot(ex, ey) || 1, band = 1 - Math.abs(d - R) / 22;
        if (band <= 0) continue;
        const k = band * (1 - u) * 120; dx += (ex / d) * k; dy += (ey / d) * k; live = true;
      }
      data[at] = 128 + Math.max(-127, Math.min(127, Math.round(dx))); data[at + 1] = 128 + Math.max(-127, Math.min(127, Math.round(dy))); data[at + 2] = 128; data[at + 3] = 255;
      water ||= wet; heat ||= hot;
    }
    if (!water && !heat && !live) return;
    map.getContext().putImageData(image, 0, 0); map.refresh(); f.setTexture(this.key);
    f.x = (this.tier === 2 ? 0.005 : 0.003); f.y = water || live ? 0.004 : 0;
    f.active = true; this.distortion = shocking ? 'shock' : water ? 'water' : heat ? 'heat' : 'haze';
  }

  destroy() {
    this.lights.destroy();
    this.w.events.off(Phaser.Scenes.Events.POST_UPDATE, this.update, this);
    this.w.scale.off('resize', this.resized, this);
    for (const e of this.weather) e.destroy(); this.weather.length = 0;
    this.atmosphere.destroy();
    this.screen.destroy();
    // Phaser may already have disposed the camera before this shutdown hook.
    const cam = this.w.cameras.main;
    if (this.displacement && cam) cam.filters.internal.remove(this.displacement);
    for (const o of [this.light, this.weaponLight, this.sparks, this.wisps, this.smoke, this.smokeFront, this.crown, this.bubbles]) o.destroy();
    for (const b of this.bursts) b.img.destroy();
    this.ink.destroy();
    this.impactBack?.destroy(); this.impactFront?.destroy();
    for (const c of this.casts) c.img.destroy();
    this.forming.destroy();
    if (this.map) this.w.textures.remove(this.key);
  }
}
