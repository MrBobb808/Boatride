// High-level combat systems on the Phaser hero. Shared finishers, elements,
// sub-weapons and supers operate through PlayerView; Arcade owns the body.
import Phaser from 'phaser';
import { G } from './shim/ctx';
import { sfx } from './shim/audio';
import { settings } from './shim/settings';
import { runBlessings } from '../../../remnant/src/game/blessings';
import { senseWater } from '../../../remnant/src/game/swim';
import { Enemy } from '../../../remnant/src/game/enemies';
import type { Entity } from '../../../remnant/src/game/entity';
import type { Player as OriginalPlayer } from '../../../remnant/src/game/player';
import { beginFinisher, updateFinisher, killBlow, riseAsShadow, type FinState } from '../../../remnant/src/game/finishers';
import { powerTier, weaponElement, ELEMENTS, elementHit } from '../../../remnant/src/game/power';
import { mantleDuration, mantleTier, mantleGain } from '../../../remnant/src/game/mantle';
import { throwSub } from '../../../remnant/src/game/subweapons';
import { itemCrash, CRASH_COST } from '../game/itemCrash';
import { ChainBlade } from '../../../remnant/src/game/chain';
import { alternateSuper, superTarget } from '../../../remnant/src/game/supers';
import { SUPER_MOVES } from '../../../remnant/src/game/data';
import { clipsFor } from '../../../remnant/src/game/weapons';
import { haptic } from '../../../remnant/src/core/haptics';
import { fx, PK } from '../../../remnant/src/render/fx';
import type { ClassicLayer } from './layer';
import type { Player } from '../game/player';
/** How long a third form takes to break open the first time. */
const WAKE = 2.8;
/** What a frame gives to drawing the next form's sheets ahead, in ms. */
const WARM_MS = 2.5;
/** Each hero's form from the same gauge. */
const FORM_NAME = { elior: 'Shadow Mantle', tirzah: 'Wings of the Morning', uri: 'Fusion of Flame', barak: 'Tempest Beast' } as const;
import { formLevel, trank } from '../game/archer';
import { krank } from '../game/heroKit';
import { actionAtlas, risenAtlas, warmAtlas } from '../game/actionArt';
import { gaugePay } from '../game/style';
import { THIRD, THIRD_LEVEL, THIRD_KEY, FORM_LIGHT } from '../game/forms';
import { UltimateMove } from '../game/ultimates';
import { FORM_ULTIMATE, isUltimate, superWays, ULTIMATES_OF, type SuperWay } from '../game/superChoice';
import type { World } from '../scenes/World';

const ELEMENT_COLORS = Object.fromEntries(Object.entries(ELEMENTS).map(([id, e]) => [id, parseInt(e.c.slice(1), 16)]));

export class HeroPowers {
  fin: FinState | null = null;
  mantleMax = 1;
  subCd = 0;
  weaponFlight: ChainBlade | null = null;
  private throwCd = 0;
  private pursuitCd = 0;
  private transformT = 0;
  private transformed = false;
  private superT = -1;
  /** The ultimate under way (game/ultimates.ts). */
  readonly ult = new UltimateMove(this);
  private superId = 'rally' as keyof typeof SUPER_MOVES;
  /** Which of the four AUTO uses next. */
  private autoTurn = 0;
  private superFoe: Entity | null = null;
  private shadeT = 0;
  clip = '';
  private clipTime = 0;
  private clipDuration = 1;
  private clipSpeed = 1;
  get transformProgress() { return this.waking ? (this.transformT < WAKE ? 0.62 * this.transformT / WAKE : 0.62 + 0.38 * (this.transformT - WAKE) / 0.9) : this.transformT / 1.15; }
  get clipProgress() { return this.clipTime / this.clipDuration; }
  playClip(id:string,speed=1) {
    this.clip=id;this.clipTime=0;this.clipSpeed=speed;
    this.clipDuration=clipsFor(this.L.host.d.family)[id]?.dur??.5;
  }
  ghosts: { x: number; y: number; face: number; a: number; pose?: unknown; rot?: number }[] = [];
  private ghostSprites: Phaser.GameObjects.Sprite[];
  private g: Phaser.GameObjects.Graphics;
  /** Power and the Mantle read as soft light behind the hero, never as an outline over him. */
  private aura: Phaser.GameObjects.Image;
  constructor(readonly L: ClassicLayer, readonly p: Player) {
    this.g = L.host.sc.add.graphics().setDepth(9);
    this.aura = L.host.sc.add.image(0, 0, 'glow').setDepth(9).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.ghostSprites = Array.from({ length: 16 }, () => L.host.sc.add.sprite(0, 0, 'elior', 0).setOrigin(0.5, 120 / 128).setScale(56 / 128).setDepth(8).setVisible(false));
  }
  private get actor() { return this.L.playerView as unknown as OriginalPlayer; }
  /** The Mantle's tier multiplier; the Unshorn hits a third harder again. */
  get multiplier() { const t = [1, 1.5, 1.7, 1.9, 2.2][mantleTier()]; return this.p.formT > 0 ? Math.max(1.5, t) * 1.3 : this.p.mantleT > 0 ? t : 1; }
  /** True while the transformation under way is the ascent into the third form. */
  ascending = false;
  /** The third form is awakening for the first time (Tirzah's, Uri's, Barak's; Elior's is awakening.ts). */
  waking = false;
  /** Transform pressed twice: the gauge goes straight into the third form. */
  private doubled = false;
  get frame() {
    if (!this.clip) return null;
    return /Leap|launch/.test(this.clip) ? 8 : /invoke|cast|charge/.test(this.clip) ? 15 : /dash/.test(this.clip) ? 12 : 11;
  }
  senseWater(dt: number) { senseWater(this.actor, dt); }
  gain(n: number) {
    if (this.L.storyEnabled && !this.L.host.save.flags.relic_taken) return;
    const s = this.L.host.save;
    s.rally = Math.min(100, s.rally + n * this.L.host.d.rallyMult);

  }
  /** The forms he can take from here are drawn ahead, a little each frame: at the press itself, or at the first throw,
   *  a whole sheet at once held the game still. */
  private warmForms() {
    const p = this.p, w = this.w, s = w.save, level = formLevel(s), formed = p.mantleT > 0;
    if (level < 25 || !formed && (s.mantle ?? 0) < 60 || p.dead) return;
    const third = !!s.flags[THIRD[p.hero].flag] || formed && p.hero !== 'elior' && level >= THIRD_LEVEL, want = `${p.hero}/${w.d.family}/${formed}/${third}`;
    if (want === this.warmed) return;
    const until = performance.now() + WARM_MS, sheet = (draw: () => string) => warmAtlas(w, until, draw) && w.visuals.lights.warm(draw(), until);
    if (p.hero !== 'barak' && !sheet(() => actionAtlas(w, p.hero as 'elior', w.d.family, true))) return;
    if (p.hero === 'elior' && !sheet(() => actionAtlas(w, 'elior', w.d.family, true, false))) return;
    if (p.hero === 'barak') for (const k of ['barak-shift', 'barak-beast-moves', 'barak-beast']) if (w.textures.exists(k) && !w.visuals.lights.warm(k, until)) return;
    if (third && !sheet(() => p.hero === 'elior' ? actionAtlas(w, 'elior', 'fists') : risenAtlas(w, p.hero as 'uri'))) return;
    this.warmed = want;
  }
  private warmed = '';
  private get w() { return this.L.host as unknown as World; }
  /** Called once before the hero's ordinary state machine. */
  update(dt: number) {
    const p = this.p, w = this.L.host, c = w.controls, s = w.save;
    this.warmForms();
    this.clipTime+=dt*this.clipSpeed;
    this.subCd = Math.max(0, this.subCd - dt); const recharge = dt * runBlessings.recharge * w.d.pursuitRecharge; this.throwCd = Math.max(0, this.throwCd - recharge); this.pursuitCd = Math.max(0, this.pursuitCd - recharge);
    if (formLevel(s) >= 25 && !s.flags.mantle_known) { s.flags.mantle_known = true; s.mantle = 100; w.toast(`${FORM_NAME[p.hero]} awakened · G / the Mantle button`); }
    if (p.mantleT > 0 && p.state !== 'transform' && !G.inCutscene) {
      p.mantleT = Math.max(0, p.mantleT - dt);
      this.shadeT -= dt;
      if (this.shadeT <= 0 && settings.quality !== 'low' && !settings.reduceFlashes && (Math.abs(p.body.velocity.x) > 20 || p.state === 'attack')) {
        this.shadeT = 0.06; this.ghosts.push({ x: p.x, y: p.feet, face: p.face, a: 0.5 });
      }
      // The second form runs out with a foe still standing: from the hero's level 40 it does not fade, it breaks open.
      if (!p.mantleT && this.canWake()) { if (p.state === 'free' || p.state === 'attack' || p.state === 'bow' || p.state === 'flame' || p.state === 'lightning') this.wake(); else p.mantleT = 0.02; }
      if (!p.mantleT) { sfx('mantleEnd'); if (p.hero === 'tirzah') fx.holyBurst(p.x, p.y - 20, 16, 1); else if (p.hero === 'uri') fx.embers(p.x, p.y - 20, 16); else fx.veilBurst(p.x, p.y, 18, 1); }
    }
    if (p.formT > 0 && p.state !== 'transform' && !G.inCutscene) {
      p.formT = Math.max(0, p.formT - dt);
      this.shadeT -= dt;
      if (this.shadeT <= 0 && settings.quality !== 'low' && !settings.reduceFlashes && (Math.abs(p.body.velocity.x) > 20 || p.state === 'attack')) {
        this.shadeT = 0.05; this.ghosts.push({ x: p.x, y: p.feet, face: p.face, a: 0.55 });
      }
      if (Math.random() < dt * 20) fx.spawn(PK.Ember, p.x + (Math.random() - 0.5) * 20, p.feet - Math.random() * 40, (Math.random() - 0.5) * 20, -40 - Math.random() * 50, 0.6, 1.8, 0.3, Math.random() < 0.5 ? THIRD[p.hero].color : p.hero === 'elior' ? '#ffd27a' : THIRD[p.hero].pale, -30, 1);
      if (!p.formT) { sfx('mantleEnd'); fx.embers(p.x, p.y - 20, 24, p.hero === 'elior' ? '#ff7a3a' : THIRD[p.hero].color, 20); w.toast(p.hero === 'elior' ? 'The Unshorn fades. Fill the gauge, take up the Mantle, and ascend again.' : `${THIRD[p.hero].name} fades. Fill the gauge and press Transform twice to take it up again.`); }
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) { this.ghosts[i].a -= dt * 1.8; if (this.ghosts[i].a <= 0 || settings.quality === 'low' || settings.reduceFlashes || p.dead) this.ghosts.splice(i, 1); }
    if (this.ghosts.length > 16) this.ghosts.splice(0, this.ghosts.length - 16);
    if (this.waking && p.state !== 'transform') this.endWake();
    if (p.dead) { this.fin = null; this.superT = -1; this.ult.stop(); this.render(); return false; }
    // Taken out of an execution (a door, a trade of places): what it hid of him comes back.
    if (this.fin && p.state !== 'execute') { this.fin = null; this.clip = ''; G.camera.zoomTarget = 1; }
    if (p.state === 'execute' && this.fin) {
      p.body.setGravityY(0);
      if (updateFinisher(this.actor, this.fin, dt)) { this.fin = null; this.clip = ''; G.camera.zoomTarget = 1; p.releaseState(); }
      this.render(); return true;
    }
    if (p.state === 'transform') {
      // Transform pressed again while the Mantle gathers: straight on into the third form, once it has awakened.
      if (c.pressed('transform') && !this.ascending && !this.transformed && s.flags[THIRD[p.hero].flag]) { this.ascending = true; this.doubled = true; sfx('mantleReady'); }
      // The awakening keeps its own time: the world is slowed around it, not the hero.
      const gather = this.waking ? WAKE : 0.72, was = this.transformT;
      this.transformT += this.waking ? dt / this.L.simulationScale : dt; p.body.setGravityY(0).setVelocity(0, this.transformT < gather ? -12 : 0);
      if (this.waking) this.stirring(was, this.transformT);
      // Uri's orc runs into him as the fire gathers (game/uriKit.ts).
      if (p.hero === 'uri' && !this.transformed && (!this.ascending || this.doubled)) p.flame.merge(Math.min(1, this.transformT / 0.72));
      if (this.transformT >= gather && !this.transformed && this.ascending) { this.transformed = true; this.ascend(this.waking ? 26 : 14 + (this.doubled ? mantleDuration() : p.mantleT) * 0.5); this.doubled = false; }
      else if (this.transformT >= gather && !this.transformed) {
        this.transformed = true; p.mantleT = this.mantleMax = mantleDuration() + (p.hero === 'tirzah' ? trank(this.L.host.save, 't_wings') * 1.5 : p.hero === 'uri' ? krank(this.L.host.save, 'uri', 'u_bond') * 3 : p.hero === 'barak' ? krank(this.L.host.save, 'barak', 'b_beast') * 1.5 : 0);
        // Tirzah takes the Wings of the Morning from the same gauge: dawn light instead of shadow.
        const dawn = p.hero === 'tirzah';
        if (dawn) { fx.holyBurst(p.x, p.y - 20, 35, 1.8); fx.column(p.x, p.feet, 44, 440, '#ffe6a8', 1); fx.ring(p.x, p.y, 6, 150, '#fff1c4', 0.7, 5); }
        // Uri's Fusion of Flame: the shaman steps into him in a pillar of fire.
        else if (p.hero === 'barak') { fx.ring(p.x, p.y, 8, 98, '#82deff', 0.45, 3); }
        else if (p.hero === 'uri') { fx.column(p.x, p.feet, 44, 440, '#ff8a3a', 1); fx.ring(p.x, p.y, 6, 150, '#ffd27a', 0.7, 5); }
        else { fx.veilBurst(p.x, p.y, 35, 1.8); fx.column(p.x, p.feet, 44, 440, '#a34bdf', 1); fx.ring(p.x, p.y, 6, 150, '#d5a1ff', 0.7, 5); }
        this.L.hitEnemies({ x: p.x - 140, y: p.feet - 100, w: 280, h: 120 }, { dmg: w.d.atk * 2.2 * this.multiplier, poise: 90, kx: p.face * 340, ky: -240, dir: p.face, kind: 'ability', src: this.actor, guardBreak: true }, new Set());
        w.shake(0.012, 400); this.L.slowmo(0.4, 0.4);
        if (p.hero === 'barak') w.banner('TEMPEST BEAST', 'Lightning claws · accelerated run and dash');
        else if (p.hero === 'uri') w.banner('FUSION OF FLAME', `${Math.round(p.mantleT)} seconds · Uri and the shaman are one fire: twin fireballs, the chant in his own hand, burning ground, a longer dash`);
        else if (!dawn) w.banner('SHADOW MANTLE', `${Math.round(p.mantleT)} seconds · pursuit, throw and free Phantom Steps`);
        else {
          w.banner('WINGS OF THE MORNING', `${Math.round(p.mantleT)} seconds · an arrow lands, then Dodge: Dawnstep behind it`);
          if (!s.flags.wings_seen) { s.flags.wings_seen = true; w.toast('"If I take the wings of the morning, and dwell in the uttermost parts of the sea;" — Psalm 139:9 (KJV)'); }
        }
      }
      if (this.transformT >= (this.waking ? WAKE + 0.9 : 1.15)) {
        if (this.waking) this.endWake();
        this.clip = ''; this.ascending = false; p.releaseState();
        // Barak goes straight out of the change into the bolt: the Thunder Descent on the foes near him.
        if (p.hero === 'barak' && (p.mantleT > 0 || p.formT > 0)) p.beastDescent();
      }
      this.render(); return true;
    }
    if (this.ult.update(dt)) { this.render(); return true; }
    if (this.superT >= 0) {
      const before = this.superT; this.superT += dt; p.body.setVelocityX(0);
      if (this.superId !== 'rally') alternateSuper(this.superId, before, this.superT, this.superFoe);
      else for (const at of [1.3, 2.1]) if (before < at && this.superT >= at) {
        const final = at > 2, d = w.d;
        for (const e of this.L.foes()) if (e.canBeTargeted() && p.lineOfSight(e.x, e.cy)) {
          e.takeHit({ dmg: d.atk * d.abil * d.echoDmg * (final ? 5 : 3), poise: final ? 150 : 40, kx: Math.sign(e.x - p.x) * 200, ky: -220, dir: p.face, kind: 'ability', src: this.actor, guardBreak: true });
          fx.column(e.x, e.y, 40, 260, '#ffe6a8', 0.8);
        }
        sfx(final ? 'execute' : 'hitHeavy'); w.shake(0.008, 200);
      }
      if (this.superT >= 2.7) { this.superT = -1; this.superFoe = null; this.clip = ''; G.inCutscene = false; w.hud.cinematicBars(false); p.releaseState(); }
      this.render(); return true;
    }
    if (!p.water.swimming && !G.inCutscene && !['hurt', 'heal', 'plunge', 'phantom', 'swim'].includes(p.state)) {
      if (c.pressed('transform') && this.tryTransform()) { this.render(); return true; }
      if (c.pressed('ultimate') && this.trySuper()) { this.render(); return true; }
      if (c.pressed('sub') || c.pressed('heavy') && c.down('up')) {
        // Down + Sub nocks Tirzah's next arrow type.
        if (p.hero === 'tirzah' && c.pressed('sub') && c.down('down')) p.bow.cycleArrows();
        // Up + Sub: the Item Crash, ten hearts at once (game/itemCrash.ts); without them, the ordinary throw.
        else if (c.pressed('sub') && c.down('up') && (G.save.hearts ?? 0) >= CRASH_COST && G.save.sub && itemCrash(w, p)) { this.actor.throwPose(); }
        else if (p.formed && p.hero !== 'tirzah') this.throwWeapon(); else throwSub(this.actor);
      }
    }
    this.render(); return false;
  }
  /** Whether the second form, running out now, breaks open into the third. */
  private canWake() {
    const p = this.p, s = this.L.host.save;
    return p.hero !== 'elior' && !s.flags[THIRD[p.hero].flag] && formLevel(s) >= THIRD_LEVEL && !p.dead && !p.water.swimming && !this.L.duel && !!(this.L.nearestEnemy(p.x, p.y, 420, 1) ?? this.L.nearestEnemy(p.x, p.y, 420, -1));
  }
  /** The first time: everything slows, the light goes in, the words are said, and it breaks open. */
  private wake() {
    const p = this.p, w = this.L.host, form = THIRD[p.hero];
    this.waking = this.ascending = true; this.doubled = this.transformed = false; this.transformT = 0;
    p.mantleT = 0.02; p.flame.cancel(); p.bow.cancel(); p.releaseState(); p.state = 'transform'; this.clip = 'charge';
    p.untouchable = Math.max(p.untouchable, 2.5);
    G.inCutscene = true; w.hud.cinematicBars(true);
    this.L.slowmo(WAKE, 0.22);
    G.camera.focus = { x: p.x, y: p.feet - 30 }; G.camera.zoomTarget = 1.3; G.camera.focusRate = 6;
    (w as unknown as World).hud.caption(`“${form.verse}” · ${form.ref} (KJV)`);
    sfx('heartbeat', { vol: 0.9 }); sfx('mantleEnd', { vol: 0.5 }); haptic('light');
  }
  /** While it gathers: light drawn in, faster and faster, and the heart beating. */
  private stirring(was: number, now: number) {
    const p = this.p, form = THIRD[p.hero], at = (t: number) => was < t && now >= t;
    if (now < WAKE && Math.random() < 0.35 + now * 0.2) { const a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 50; fx.spawn(PK.Ember, p.x + Math.cos(a) * r, p.feet - 24 + Math.sin(a) * r * 0.7, -Math.cos(a) * r * 1.5, -Math.sin(a) * r, 0.6, 2.2, 0.4, Math.random() < 0.5 ? form.color : form.pale, 0, 1); }
    for (const t of [0.9, 1.6, 2.1, 2.5]) if (at(t)) { fx.ring(p.x, p.feet - 24, 90, 8, form.color, 0.5, 3); sfx('heartbeat', { vol: 0.8 }); haptic('light'); }
    if (at(1.9)) sfx('mantleReady');
  }
  private endWake() {
    this.waking = this.ascending = false;
    G.inCutscene = false; this.L.host.hud.cinematicBars(false); (this.L.host as unknown as World).hud.caption(null);
    G.camera.focus = null; G.camera.zoomTarget = 1; G.camera.focusRate = 8;
  }
  /** Into the third form (POLISH_PLAN §16, §26). Elior: the hair of his head grows again, the Mantle burns off, the
   * fists remain. */
  ascend(seconds: number) {
    const p = this.p, w = this.L.host, form = THIRD[p.hero], el = p.hero === 'elior', mid = el ? '#ffd27a' : FORM_LIGHT[THIRD_KEY[p.hero]].room;
    p.formT = p.formMax = seconds;
    p.mantleT = 0;
    fx.flash(el ? '#ffb347' : form.pale, 0.45);
    if (el || p.hero === 'uri') { fx.column(p.x, p.feet, 60, 480, form.color, 1.2); fx.column(p.x, p.feet, 26, 520, form.pale, 0.9); } else p.arts.rise();
    fx.ring(p.x, p.y, 8, 190, mid, 0.8, 6);
    fx.ring(p.x, p.feet - 2, 10, 170, form.color, 0.9, 4, 0.3);
    if (p.hero === 'tirzah') fx.holyBurst(p.x, p.y - 20, 40, 2);
    else fx.embers(p.x, p.y - 20, 60, el ? '#ff7a3a' : form.color, 50);
    if (p.hero === 'barak') for (let i = -2; i <= 2; i++) p.zaps.zap(p.x + i * 46, p.feet - 220, p.x + i * 34, p.feet, { width: 4, life: 0.5, color: 0xdcecff, forks: 2 });
    this.L.hitEnemies({ x: p.x - 160, y: p.feet - 110, w: 320, h: 130 }, { dmg: w.d.atk * 3 * this.multiplier, poise: 140, kx: p.face * 420, ky: -280, dir: p.face, kind: 'ability', src: this.actor, guardBreak: true }, new Set());
    sfx(p.hero === 'tirzah' ? 'wingsForm' : p.hero === 'uri' ? 'pillarFire' : 'transform'); if (p.hero === 'barak') sfx('thunder'); sfx('bossSlam', { vol: 0.7 }); w.shake(0.016, 500); this.L.slowmo(0.5, 0.35);
    const s = w.save;
    if (!s.flags[form.flag]) {
      s.flags[form.flag] = true;
      // Kept at once, and how to come back to it said when the moment has passed.
      const world = w as unknown as World;
      world.time.delayedCall(2600, () => { world.toast(`${form.name}: Press Transform again in the ${FORM_NAME[p.hero]} to take it up, or twice from a full gauge.`); world.persist(); });
    }
    w.banner(form.name.toUpperCase(), `${Math.round(p.formT)} seconds · ${form.sub}`);
  }
  tryTransform() {
    const s = this.L.host.save, p = this.p, third = THIRD[p.hero];
    // In the second form, Transform again ascends into the third once it has been awakened.
    if (p.mantleT > 0) {
      if (!s.flags[third.flag]) { this.L.host.toast(third.hint); return false; }
      this.ascending = true; this.doubled = false; this.transformT = 0; this.transformed = false; this.clip = 'charge'; p.flame.cancel(); p.state = 'transform'; sfx('transform'); return true;
    }
    const form = FORM_NAME[p.hero];
    if (formLevel(s) < 25) { this.L.host.toast(`${form} awakens at level 25.`); return false; }
    if (p.formT > 0) return false;
    if ((s.mantle ?? 0) < 100) { this.L.host.toast(`Fill the transformation gauge through battle (${form}).`); return false; }
    s.mantle = 0; this.ascending = this.doubled = false; this.transformT = 0; this.transformed = false; this.clip = 'charge'; p.flame.cancel(); p.state = 'transform'; sfx(p.hero === 'tirzah' ? 'wingsForm' : p.hero === 'uri' ? 'pillarFire' : 'transform'); return true;
  }
  trySuper() {
    const s = this.L.host.save;
    if (!s.flags.relic_taken || s.rally < 100 || this.L.duel) { this.L.host.toast('Your super charges through battle after the relic awakens.'); return false; }
    const c = this.L.host.controls, auto = !!(this.L.host as unknown as World).auto?.on && !c.pressedByHand('ultimate'), ways = superWays(s, this.p.hero);
    let way: SuperWay = c.down('down') ? 'down' : c.down('up') ? 'up' : c.down('left') || c.down('right') ? 'side' : 'still';
    // AUTO's own press takes the hero's four in turn, unless the player has put an older super on the button.
    if (auto) way = 'still';
    // Up with nobody in sight: an older super on the button still answers, for it needs no foe.
    else if (way === 'up' && !isUltimate(ways.still) && !this.ult.target()) way = 'still';
    let id = ways[way];
    if (auto && isUltimate(id)) id = ULTIMATES_OF[this.p.hero][this.autoTurn % 4];
    // Transformed, Super alone is the form's own; with nobody in sight an older super on the button still answers.
    const form = this.p.formKey;
    if (form && way === 'still' && (isUltimate(id) || this.ult.target())) id = FORM_ULTIMATE[form];
    if (isUltimate(id)) { const went = this.ult.begin(id); if (went && auto) this.autoTurn++; return went; }
    if (id === 'skybreaker') {
      if (this.p.state !== 'free') return false;
      s.rally = 0; this.p.grantInvuln(0.92); this.p.startStorm('skybreaker');
      this.L.host.banner('SKYBREAKER', 'Three thunderbolts'); return true;
    }
    this.superId = id; this.superFoe = this.superId === 'tempest' ? superTarget() : null;
    if (this.superId === 'tempest' && !this.superFoe) { this.L.host.toast('Umbral Tempest needs a reachable foe.'); return false; }
    s.rally = 0; this.superT = 0; this.p.untouchable = 3; this.p.state = 'scripted'; this.playClip('invoke');
    G.inCutscene = true; this.L.host.hud.cinematicBars(true); this.L.host.banner(SUPER_MOVES[this.superId].name.toUpperCase(), ''); sfx('rally'); return true;
  }
  tryExecution() {
    if (!this.p.onGround) return false;
    const p = this.p, e = this.L.foes().find((e) => e.executable() && Math.abs(e.x - p.x) < (e.isBoss ? e.body.w / 2 + 60 : 36) && Math.abs(e.y - p.feet) < 60 && p.lineOfSight(e.x, e.cy));
    if (!e) return false;
    p.state = 'execute'; this.fin = beginFinisher(this.actor, e); this.L.host.finale(e.x, e.cy, 1.1); this.L.host.cutIn?.();
    // The partner joins the finisher on the same foe.
    this.L.host.partner?.joinFinisher(e); return true;
  }
  get guardAura() { return this.L.guardianAura(this.p.x, this.p.feet); }
  onParry() { this.gain(10); mantleGain(8); }
  onHit(e: Entity, damage: number, heavy: boolean, crit = false) {
    this.L.playerView.practiceHit(e, damage, heavy);
    // A higher style rank fills the gauge faster (style.ts, capped at SSS).
    const pay = gaugePay(this.p.styleMeter.rank);
    mantleGain((crit ? 1.7 : 1.1) * pay);
    // Her nocked arrow type carries its own element.
    const el = this.p.hero === 'tirzah' ? this.p.bow.element() : weaponElement();
    if (el) elementHit(e, el, damage, this.p.face, heavy, damage);
    // The forms add their own element: shadow under the Mantle, light under the Wings.
    const formEl = this.p.hero === 'tirzah' ? 'holy' : this.p.hero === 'uri' ? 'fire' : this.p.hero === 'barak' ? 'storm' : 'shadow';
    if (this.p.formed && el !== formEl) elementHit(e, formEl, damage * 0.6, this.p.face, heavy, damage);
    this.gain(1.4);
    if (heavy) this.L.echoAssist(e);
    if (e.dying) { killBlow(this.actor, e, -1.2, 0.8); mantleGain(4 * pay); if (this.p.mantleT > 0 && this.p.hero === 'elior' && Math.random() < 0.4) this.L.after(0.6, () => riseAsShadow(e)); }
  }
  onSwing(heavy: boolean, air: boolean) {
    if (this.p.water.swimming) return;
    const p = this.p;
    // The Mantle's pursuit, and the Unshorn's: a swing at a foe out of reach closes the distance in a blink.
    if ((p.formed || p.unshorn) && this.pursuitCd <= 0) {
      const t = this.L.nearestEnemy(p.x, p.y, 245, p.face);
      if (t && Math.abs(t.x - p.x) > t.body.w / 2 + 28 && this.L.playerView.blinkToFoe(t)) this.pursuitCd = 0.55;
    }
    // No light wave rides a plain strike any more (the owner's call, 5 November 2026): the Armor of Light and the
    // Psalm of the Swarm still send one, as their own choice.
  }
  throwWeapon() {
    if (this.throwCd > 0 || this.weaponFlight) return false;
    const t = this.L.nearestEnemy(this.p.x, this.p.y, 350, this.p.face);
    this.throwCd = 2.4; this.weaponFlight = this.L.add(new ChainBlade(this.actor, t)); sfx('swing'); return true;
  }
  weaponImpact(t: Entity) {
    this.weaponFlight = null;
    // He goes in after it, unless he is in the middle of an execution, a super or a change.
    if (!t.dying && this.p.formed && !['execute', 'scripted', 'transform'].includes(this.p.state) && this.L.playerView.blinkToFoe(t)) { this.p.flame.cancel(); this.p.grantInvuln(0.3); this.p.startTechnique(this.p.moves.combo[1]); }
  }
  private render() {
    const p = this.p, g = this.g.clear(), tier = powerTier(), el = weaponElement();
    const color = p.formKey ? FORM_LIGHT[p.formKey].ghost : el ? ELEMENT_COLORS[el] : 0xffd27a;
    void g;
    const shown = (tier >= 2 || p.mantleT > 0 || p.formT > 0 || p.state === 'transform') && !p.dead && p.sprite.visible;
    this.aura.setVisible(shown);
    if (shown) {
      // Stronger tiers glow a little wider and brighter; the Mantle's own light comes from Visuals.
      const a = (p.formT > 0 ? 0.16 : p.mantleT > 0 ? 0.1 : 0.05 + tier * 0.012) * (settings.reduceFlashes ? 0.6 : 1 + Math.sin(G.time * 2.2) * 0.12);
      this.aura.setTint(color).setPosition(p.x, p.feet - 20).setDisplaySize(40 + tier * 5, 58 + tier * 4).setAlpha(a);
    }
    for (let i = 0; i < this.ghostSprites.length; i++) {
      const s = this.ghostSprites[i], v = this.ghosts[i]; s.setVisible(!!v);
      if (v) s.setPosition(v.x, v.y).setTexture(p.sprite.texture.key,p.sprite.frame.name).setOrigin(p.sprite.originX,p.sprite.originY).setScale(p.sprite.scaleX,p.sprite.scaleY).setFlipX(v.face < 0).setAlpha(v.a * 0.55).setTint(color);
    }
    p.sprite.setVisible(!this.fin?.hidden && !p.staged);
  }
  destroy() { if (this.waking) this.endWake(); this.ult.stop(); this.g.destroy(); this.aura.destroy(); for (const s of this.ghostSprites) s.destroy(); }
}
