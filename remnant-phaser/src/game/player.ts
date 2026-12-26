// Elior in Phaser: an Arcade body (12×34, feet at its bottom) with his PNG
// sheet drawn over it. Movement numbers come from the original game
// (remnant/src/game/player.ts): run 142, jump 430, gravity 1500, max fall 560,
// coyote 0.1 s, jump buffer 0.16 s, shorter hops when jump is let go.
// Combat follows the shared weapon definitions: ground and air routes,
// Phantom Step, charged blows, parries, buffs, Balm and the selected skills.

import { stepName } from './recorded';
import { trank, heroLevel } from './archer';
import Phaser from 'phaser';
import { sceneSkip } from '../../../remnant/src/game/sceneSkip';
import { stormHit, type StormMove, barakFrame, barakStrike, BARAK_MOVES, THUNDERHEAD_T, struck, type BarakMoveId } from './barak';
import { barakFit } from './barakArt';
import { krank } from './heroKit';
import { LightningFx } from './lightningFx';
import { Bow } from './bow';
import { UriKit } from './uriKit';
import { StyleMeter, STYLE_NAMES, RANKS, rallyPay, type CombatStyle, type PlayableHero } from './style';
import { FormArts } from './formArts';
import { THIRD, THIRD_KEY, SECOND, FORM_LIGHT, type FormKey } from './forms';
import { actionAtlas, risenAtlas, risenClip, actionFrame, settleFrame, ACTION_CELL, ACTION_FOOT, LINK_T, LINK_FROM_U, RUN_PHASES } from './actionArt';
import { ACTION_RATE } from './pace';
import { InkImage, blowTint, inkFrame, strokeOf } from './inkBlows';
import { weaponElement } from '../../../remnant/src/game/power';
import { settings, shakeScale } from '../classic/shim/settings';
import { T, TILE, isSolid } from '../shared';
import { sovereignDamage } from '../../../remnant/src/game/balance';
import { MOVESETS, FISTS, extraFor, type AttackDef } from '../../../remnant/src/game/weapons';
import { dayCount } from './day';
import { CHAINS, ChainFx, hasChains, isChainMove, HOOK_RANGE, HOOK_MIN, HOOK_CD, HOOK_SPEED, PULL_SPEED, HOOK_DMG, chainBurn, hookRange } from './chains';
import { fx } from '../../../remnant/src/render/fx';
import { skillRank } from '../../../remnant/src/game/state';
import { isStormSkill, SKILLS, skillSlots, castSkill, isArcherSkill, isFormSkill, inForm, FORM_SKILLS, FORM_SKILLS_OF, archerUnlocked, ARCHER, type AnySkillId } from './abilities';
import type { WorldApi, Blow, FoeLike } from './types';
import type { Ring } from './waymarks';
import { makeSwim, DASH_T, DASH_V } from '../../../remnant/src/game/swim';
import { SWIM_SPEED, SWIM_ACCEL, FLOAT_DEPTH } from '../../../remnant/src/game/water';
import { input } from '../../../remnant/src/core/input';
import { G } from '../classic/shim/ctx';
import { haptic } from '../../../remnant/src/core/haptics';
import { valorTrack } from '../../../remnant/src/game/valor';
import { runBlessings } from '../../../remnant/src/game/blessings';
import type { HeroPowers } from '../classic/hero';
import { Dawn, STAB_T } from './dawn';
import { wears } from './psalms';
import { SWIFT, Rally, RollChain, CLOSE_CALL } from './swift';
import { wildVials, useWildVial } from './wilderness/run';
import { hasWings } from './wings';
import { WingBeat } from './wingsFx';

export const GRAV = 1500;
const MAX_FALL = 560;
const RUN = 142;
/**
 * Caps on how fast levels, gear and the forms can make him (the owner's call: past level 400 the fights blurred).
 * The weapon's own tempo (a greatsword's weight, a blade's quickness) still applies on top of the attack cap.
 */
const MAX_RUN = 1.35, MAX_ASPD = 1.5;
/** How long the planted foot of a turn at speed shows. */
const SKID_T = 0.14;
const JUMP_V = 430;
/** The Bearing Wings' leap, as a share of the first (the Plume's is 0.9). */
const WING_JUMP = 1;
const COYOTE = 0.1;
const BUFFER = 0.16;
const DODGE_V = 300;
const DODGE_T = 0.32;
/** Reduce motion (the system's setting) or Screen shake off: no slow-down for a Close Call. */
let motionQuery: MediaQueryList | null | undefined;
function stillMotion() {
  if (motionQuery === undefined) motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  return !!motionQuery?.matches || shakeScale() === 0;
}
/** Covenant Energy: the original's regeneration, gain per landed blow and per perfect parry. */
const CE_REGEN = 2.6, CE_HIT = 2.4, CE_PARRY = 5;

type Swing = AttackDef & { t: number; force: number; reach: number; heavy: boolean };
const swing = (a: AttackDef, speed = 1): Swing => ({ ...a, t: a.dur / speed, force: a.poise / 14, reach: a.box.w, heavy: !!a.finisher || a.id === 'heavy' });
/** Charge levels: the hold needed, and the original's damage and poise scales. */
// Hit-stop by weight, shortest first: light, combo ender, heavy, crit, parry.
// Hit-stop by weight. A light blow holds about one 60 Hz frame (12 ms was under one, so it never showed); the
// heavier tiers climb from there to the parry's tenth of a second.
const STOP = { light: 0.022, ender: 0.04, heavy: 0.06, crit: 0.075, parry: 0.1,
  /** A blow turned on the guard, a blow taken, and one that takes a seventh of his health or more. */
  guard: 0.03, hurt: 0.045, struck: 0.08 };
const CHARGE_AT = [0, 0.35, 0.85, 1.4];
const CHARGE_MULT = [1, 1.35, 1.8, 2.5];

/** Sheet frames (4×4, 128 px): idle 0–3, run 4–7, rise 8, fall 9, wind-up 10, strike 11, dodge 12–13, hurt 14, cast 15. */
const FRAME = 128, FOOT = 120, DRAW = 56;
/** Seconds Barak stays on each foe of a teleport chain before the next (hero time; the Storm Chain slows the world). */
// The Thunder Descent (his arrival as the Tempest Beast) is the slowest: each blow is meant to be seen.
const BOLT_HOP = { step: 0.12, rush: 0.1, storm: 0.13, pursuit: 0.14, descent: 0.17 } as const;
type BoltKind = keyof typeof BOLT_HOP;

type State = 'free' | 'attack' | 'hook' | 'charge' | 'parry' | 'block' | 'heal' | 'cast' | 'dodge' | 'airdash' | 'phantom' | 'plunge' | 'execute' | 'transform' | 'scripted' | 'swim' | 'bow' | 'flame' | 'storm' | 'lightning' | 'bolt' | 'hurt' | 'dead';

/** How long before a blow lands its smear shows, as a part of the move. */
const LEAD = 0.07;

export class Player {
  rect: Phaser.GameObjects.Rectangle;
  body: Phaser.Physics.Arcade.Body;
  sprite: Phaser.GameObjects.Sprite;
  /** The arc of the weapon in hand, in ink and light (inkBlows.ts). */
  slash: InkImage;
  /** A flat stretch of the body behind each blow as it lands: the drawn animator's smear. */
  smear: Phaser.GameObjects.Sprite;
  private smearing = false;
  aura: Phaser.GameObjects.Graphics;
  /** The charge, guard, buff and mote glows, drawn from the impact art (V02) instead of circles. */
  private glow: Record<'charge' | 'guard' | 'buff' | 'mote', Phaser.GameObjects.Image>;
  readonly styleMeter = new StyleMeter();
  readonly bow: Bow;
  readonly dawn: Dawn;
  private switchCd = 0;
  private stormMove: StormMove = 'thunderclap';
  private stormPulse = 0;
  private stormHits = new Set<FoeLike>();
  /** Barak's move in play (game/barak.ts BARAK_MOVES), whether it has struck, how long Heavy has been held into the
   * Thunderhead, and whether the Thunder Drop has landed. */
  private barakMove: BarakMoveId = 'jab1';
  private arcReleased = false;
  private barakCharge = 0;
  private dropLanded = false;
  private palms = 0;
  /** Strike pressed during a jab: the next link of the string, as soon as the jab has struck. */
  private barakQueued: '' | 'next' | 'drop' = '';
  /** Strike presses kept beyond the one queued (mashed faster than the links run), carried into the next link. */
  private barakMore = 0;
  /** Barak's lightning, arcing foe to foe and trailing his teleports (game/lightningFx.ts). */
  readonly zaps: LightningFx;
  /** A teleport chain in play: who he strikes, in order, how far along, and which (game/player.ts startBolt). */
  private boltTargets: FoeLike[] = [];
  private boltI = 0;
  private boltKind: BoltKind = 'step';
  /** The Descent lent the letterbox; whatever ends it gives it back. */
  private cineOn = false;
  private boltHits = 0;
  /** The foe the Rising Volt threw up, for the Sky Pursuit. */
  private voltFoe: FoeLike | null = null;
  private trail: { sprite:Phaser.GameObjects.Sprite; life:number }[] = [];
  private trailT = 0;
  state: State = 'free';
  face = 1;
  powers?: HeroPowers;
  mantleT = 0;
  /** The Unshorn, the third transformation (classic/hero.ts ascend): seconds left, and its length. */
  formT = 0;
  formMax = 0;
  /** Elior in his third form: bare hands, his own moves. */
  get unshorn() { return this.formT > 0 && this.hero === 'elior'; }
  /** One of the others in the third form, which does all their second does and more. */
  get risen() { return this.formT > 0 && this.hero !== 'elior'; }
  /** What the second form gives is his: the second, or the others' third. */
  get formed() { return this.mantleT > 0 || this.risen; }
  /** The form he is in, if any (forms.ts). */
  get formKey(): FormKey | null { return this.formT > 0 ? THIRD_KEY[this.hero] : this.mantleT > 0 ? SECOND[this.hero] : null; }
  /** Set by a scripted beat-down: blows still land, but cannot take the last of his health. */
  deathless = false;
  /** A cutscene draws him itself (the Unshorn's awakening): the sprite steps aside. */
  staged = false;
  scriptX: number | null = null;
  scriptSpeed = 70;
  water = makeSwim();
  get hp() { return this.w.save.hp; }
  set hp(v: number) { this.w.save.hp = v; }
  maxHp: number;
  maxCe: number;
  /** Shield of Faith: while positive, every blow is blocked. */
  shieldT = 0;
  /** After a perfect parry, the next blow is a counter: certain to be critical, and harder. */
  counterT = 0;
  /** Skill cooldowns, seconds left. */
  cds: Record<AnySkillId, number> = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, 0])) as Record<AnySkillId, number>;
  lion = 0;
  armorLight = 0;
  mendT = 0;
  veiled = 0;
  untouchable = 0;
  /** Blows the Psalm of the Refiner has made certain to crit. */
  psalmCrits = 0;
  /** Seconds this hero has lived, for timed marks. */
  clock = 0;
  /** Air dashes and air jumps a landing restores: the Psalms of the Open Gate and the Four Winds add one each, and the
   * Bearing Wings (game/wings.ts) a jump of their own after the Eagle Plume's (or in its place, for one without it). */
  private airDashes() { return wears(this.w.save, 'open_gate') ? 2 : 1; }
  airJumpCount() { const s = this.w.save, n = (this.plume ? 1 : 0) + (hasWings(s) ? 1 : 0); return n && wears(s, 'four_winds') ? n + 1 : n; }
  private get plume() { return this.w.save.keyItems.includes('eagle_wings'); }
  /** The Bearing Wings' look, and the leaps they have borne (the coach's lesson and the checks read it). */
  private wingBeat: WingBeat;
  wingLeaps = 0;
  /** A jump in the air: the Plume's, then the wings' (a little higher), then the Four Winds'. */
  private airJump() {
    const nth = this.airJumpCount() - this.airJumps;
    this.airJumps--; this.jumpBuf = 0;
    const borne = hasWings(this.w.save) && nth === (this.plume ? 1 : 0);
    this.body.setVelocityY(-JUMP_V * (borne ? WING_JUMP : 0.9));
    if (borne) { this.wingLeaps++; this.wingBeat.beat(this.x, this.feet); this.sqV += 3.2; }
  }
  /** After a pogo or a hook the wings may bear him again, though his jumps were spent: back to their place in the order
   * (`airJump`), after the Plume's and before the Four Winds'. */
  private wingsAgain() { if (hasWings(this.w.save)) this.airJumps = Math.max(this.airJumps, this.airJumpCount() - (this.plume ? 1 : 0)); }
  sinceHurt = 0;
  private vigilParryCd = 0;
  private airAttacks = 0;
  private airDash = 1;
  private airJumps = 0;
  sinceDodge = 99;
  private recentHit = 0;
  private linger = '';
  private lingerT = 0;
  private heavyQueued = false;
  /** The Sundered Chains (game/chains.ts): a chain press waiting on the swing in progress, the hook's cooldown, the
   * one wheel of fire a leap allows, and the hook in flight. */
  private chainQueued = false;
  hookCd = 0;
  private airChain = false;
  private chainFx: ChainFx;
  private hook: { f: FoeLike | null; phase: 'throw' | 'yank' | 'fly' | 'reel' | 'set'; cx: number; cy: number; T: number } = { f: null, phase: 'throw', cx: 0, cy: 0, T: 0.1 };
  /** The hook-ring in the chain's grip (game/waymarks.ts), if any: it carries him to the footing it is set over. */
  private ring: Ring | null = null;
  /** Only while he hangs by it: whatever else takes him over (a transformation, the super, a scene) has let it go. */
  get onRing() { return this.state === 'hook' ? this.ring : null; }
  private hitSeg = -1;
  private swung = false;
  phantomN = 0;
  private phantomT = 0;
  private phantomLast: FoeLike | null = null;
  private phantomStruck = new Set<FoeLike>();
  private phantomTarget: FoeLike | null = null;
  private phantomTo: { x: number; y: number } | null = null;
  comboHits = 0;
  private comboT = 0;
  chargeLvl = 0;
  private st = 0;
  private coyote = 0;
  private jumpBuf = 0;
  private combo = 0;
  private queued = false;
  private hitDone = new Set<object>();
  private invuln = 0;
  private dodgeCd = 0;
  /** Swift: health a blow took that striking back wins again, and ledges vaulted (for the checks). */
  readonly rally = new Rally();
  /** The honest roll (swift.ts): rolls in a row, and how long the roll under way is untouchable. */
  readonly rolls = new RollChain();
  rollSafeT = DODGE_T - 0.04;
  vaults = 0;
  /** The Unshorn's Cloud Step: its cooldown and the two clones it leaves striking. */
  private cloudCd = 0;
  /** When the last impact frame flashed (the playtime clock). */
  private impactFrameAt = -1;
  private clones: { sprite: Phaser.GameObjects.Sprite; t: number; foe: FoeLike | null; struck: boolean }[] = [];
  private parryT = 0;
  private counterFlashUntil = 0;
  private parryCd = 0;
  private healDone = false;
  private castId: AnySkillId | null = null;
  /** Arriving from a swap with an Echo: the next blow within this time lands half again harder. */
  swapStrikeT = 0;
  /** A Close Call's counter: while positive, the next blow lands harder (CLOSE_CALL.counter); and how many there were. */
  closeCallT = 0;
  closeCalls = 0;
  private closeCallCd = 0;
  /** While positive, one-way platforms let Elior drop through. */
  dropT = 0;
  private stride = 0;
  private visualClip = '';
  private visualTime = 0;
  /** The clip the one showing was entered out of (actionArt's link frames), its progress then, and the stride's phase at a stop. */
  private linkFrom = '';
  private visualU = 0;
  private settleQ = 0;
  private skidT = 0;
  private wasGrounded = true;
  private lastVy = 0;
  private landT = 0;
  private stillT = 1;
  private visualX = NaN;
  /** Squash and stretch on a spring (`sq` > 0 stretches tall), and a lean into speed, in degrees. */
  private sq = 0;
  private sqV = 0;
  private leanA = 0;
  private atk: Swing = swing(MOVESETS.blade.combo[0]);
  private atkMult = 1;
  /** Which button the charge is held on (released to swing). */
  private chargeKey: 'attack' | 'heavy' = 'attack';

  constructor(private w: WorldApi, x: number, feet: number, face = 1) {
    const sc = w.sc;
    this.rect = sc.add.rectangle(x, feet - 17, 12, 34, 0xffffff, 0);
    sc.physics.add.existing(this.rect);
    this.body = this.rect.body as Phaser.Physics.Arcade.Body;
    this.body.setGravityY(GRAV).setMaxVelocityY(MAX_FALL);
    this.body.setCollideWorldBounds(true);
    this.sprite = sc.add.sprite(x, feet, 'elior', 0).setOrigin(0.5, FOOT / FRAME).setScale(DRAW / FRAME).setDepth(10);
    this.slash = new InkImage(sc, 11);
    this.smear = sc.add.sprite(x, feet, 'elior', 0).setDepth(9.9).setTintMode(Phaser.TintModes.FILL).setVisible(false);
    this.aura = sc.add.graphics().setDepth(12).setBlendMode(Phaser.BlendModes.ADD);
    const glow = () => sc.add.image(x, feet, 'vfx-impacts', 0).setDepth(12).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.glow = { charge: glow(), guard: glow(), buff: glow(), mote: glow() };
    this.maxHp = w.d.maxHp;
    this.maxCe = w.d.maxCe;
    this.hp = w.save.hp > 0 ? Math.min(w.save.hp, this.maxHp) : this.maxHp;
    this.face = face;
    this.chainFx = new ChainFx(sc);
    this.wingBeat = new WingBeat(w);
    this.zaps = new LightningFx(sc);
    this.bow = new Bow(w, this);
    this.flame = new UriKit(w, this);
    this.dawn = new Dawn(w, this, this.bow);
    this.arts = new FormArts(w, this);
    this.bow.dawn = this.dawn;
    this.trail = Array.from({length:4},()=>({sprite:sc.add.sprite(x,feet,'elior',0).setDepth(9).setVisible(false).setTint(0xa99ad7),life:0}));
  }

  get hero(): PlayableHero { const h = this.w.save.playableHero; return h === 'tirzah' || h === 'uri' || h === 'barak' ? h : 'elior'; }
  /** What he can do transformed (game/formArts.ts). */
  arts: FormArts;
  /** Uri's fire on the journey (game/uriKit.ts). */
  flame: UriKit;
  get combatStyle(): CombatStyle { const s = this.w.save.combatStyle; return s === 'wraith' || s === 'sentinel' ? s : 'vanguard'; }
  get nextHero(): PlayableHero {
    if (this.hero === 'elior') return 'tirzah';
    if (this.hero === 'tirzah') return 'uri';
    if (this.hero === 'uri') return 'barak';
    return 'elior';
  }
  /** To the next hero, or to `to` when it is given. */
  switchHero(to?: PlayableHero) {
    // On a ring he lets go first: the next hero falls free of it.
    if (this.onRing && this.switchCd <= 0 && !G.paused && !G.inCutscene) this.dropRing();
    if (this.switchCd > 0 || G.paused || G.inCutscene || this.dead || !['free', 'swim'].includes(this.state)) { this.w.toast('Switch after the current move.'); return false; }
    // Each hero has her own maximum; the health left carries over (capped), so a switch never heals.
    const next = to ?? this.nextHero;
    if (next !== this.hero && (next === 'barak' || this.hero === 'barak')) this.mantleT = this.formT = 0;
    // A third form goes over only to one whose own has awakened; to the others it is their second.
    else if (next !== this.hero && this.formT > 0 && !this.w.save.flags[THIRD[next].flag]) { this.mantleT = this.formT; this.formT = 0; }
    this.arts.clear();
    this.w.save.playableHero = next;
    this.w.refreshStats();
    this.switchCd = 0.8; this.bow.cancel(); this.flame.cancel(); this.w.controls.flush();
    // Uri fights with his shaman alone: the Echoes step back while he plays and come again for the others.
    const L = this.powers?.L, s = this.w.save;
    if (L) { const out = s.flags.army_out; if (this.hero === 'uri') { L.dismissEchoes(); s.flags.army_out = out; } else if (out === true) L.summonEchoes(true); }
    this.w.spark(this.x,this.y,this.hero === 'barak' ? 0x88dfff : this.hero === 'tirzah' ? 0xa6efdc : this.hero === 'uri' ? 0xff8a3a : 0xffd27a,12);
    // How each fights is taught by doing it (lessons.ts) and kept on the Moves page: a toast only names who came.
    this.w.toast(this.hero === 'tirzah' ? 'Tirzah · the bow' : this.hero === 'uri' ? 'Uri and his shaman · fire' : this.hero === 'barak' ? 'Barak · lightning' : 'Elior · ' + STYLE_NAMES[this.combatStyle]);
    return true;
  }
  /** A move landed. `pressed` false: it came by itself (a chant, a storm's falls), and a boss that reads habits does not. */
  noteStyle(move:string,air=!this.onGround,pressed=true) {
    const rank=this.styleMeter.rank;this.styleMeter.hit(move,air);if(pressed)this.w.counsel?.blow(move);this.comboT=1.7;
    this.w.save.bestStyle=Math.max(this.w.save.bestStyle??0,this.styleMeter.rank);
    // (The rank itself is told at the edge of the screen, Hud: over the hero it stood among the blows' own numbers.)
  }
  cycleStyle() {
    if (G.paused || G.inCutscene || this.dead || !['free', 'swim'].includes(this.state)) return false;
    const styles: CombatStyle[] = ['vanguard','wraith','sentinel'];
    this.w.save.combatStyle = styles[(styles.indexOf(this.combatStyle)+1)%3];
    this.w.toast(STYLE_NAMES[this.combatStyle]); return true;
  }

  die() { if (this.dead) return; if (this.w.partnerRevive?.()) return; this.hp = 0; this.state = 'dead'; this.st = 0; this.body.setVelocity(0, -120); }

  get x() { return this.body.center.x; }
  get feet() { return this.body.bottom; }
  get y() { return this.body.center.y; }
  get dead() { return this.state === 'dead'; }
  get onGround() { return this.body.blocked.down || this.body.touching.down; }
  get vulnerable() { return !(this.water.swimming && this.water.dashT > 0.06 && this.water.dashT < 0.28) && this.invuln <= 0 && this.untouchable <= 0 && !['dead', 'phantom', 'execute', 'transform'].includes(this.state) && !(this.state === 'attack' && ['pstrike', 'cross'].includes(this.atk.id) && this.st < 0.12) && !(this.state === 'dodge' && this.st < this.rollSafeT) && !(this.state === 'airdash' && this.st < 0.15); }
  get ce() { return this.w.save.ce; }
  get moves() { return this.unshorn ? FISTS : MOVESETS[this.w.d.family]; }
  /** A blow's base: the original's attack from stats and gear, its melee multiplier and the level's power tier. */
  power() { const d = this.w.d; return d.atk * d.meleeMult * sovereignDamage(heroLevel(this.w.save)) * (this.lion > 0 ? 1.35 : 1) * (this.powers?.multiplier ?? 1); }
  /** A Close Call's counter: applied where a hero's own blow lands (strike, the bolt, the hook, and psalmEdge for the
   * kits), and spent by the first blow landed (rallyHit), so a volley or a chain computed ahead carries it once. */
  get counterMult() { return this.closeCallT > 0 ? CLOSE_CALL.counter : 1; }
  /** In a roll's untouchable frames, or a dash that stands for one: the air dash, Uri's Flame Dash, the Lightning Step. */
  get evading() {
    // A chained roll's frames are shorter (the honest roll, RollChain): only those count.
    return (this.state === 'dodge' && this.st < this.rollSafeT) || (this.state === 'airdash' && this.st < 0.15)
      || (this.state === 'flame' && this.flame.cast === 'dash') || (this.state === 'bolt' && this.boltKind === 'step');
  }
  /**
   * A foe's blow met the untouchable frames of a roll: the Close Call (swift.ts). A short slow-down, the Rally band
   * refilled and a counter readied. Returns whether it counted.
   */
  evaded() {
    if (!this.evading || this.closeCallCd > 0 || this.dead) return false;
    this.closeCallCd = CLOSE_CALL.cd;
    this.closeCalls++;
    this.closeCallT = CLOSE_CALL.window;
    this.rally.refill();
    if (!stillMotion()) this.w.slowTime(CLOSE_CALL.slow, CLOSE_CALL.scale);
    this.w.floatText(this.x, this.body.top - 16, 'CLOSE CALL', '#bfe8ff');
    this.w.spark(this.x, this.y - 4, 0xbfe8ff, 8);
    this.noteStyle('close_call');
    haptic('parry');
    return true;
  }
  /** A Covenant skill's base: attack times the original's ability power. */
  skillPower() { const d = this.w.d; return d.atk * d.abil * sovereignDamage(heroLevel(this.w.save)); }

  /** A moment untouchable (an Echo exchange). */
  grantInvuln(t: number) { this.invuln = Math.max(this.invuln, t); }
  /** A roll, Flame Dash or Lightning Step of `len` s begins: how long it is untouchable (`full` unless chained). */
  beginRoll(full: number) { const safe = this.rolls.begin(full, settings.forgivingRolls === true); this.w.counsel?.rolled(this.rolls.n); return safe; }
  /** A roll, or a dash that stands for one, is under way (the honest roll counts from when it really ends). */
  get rolling() { return this.state === 'dodge' || (this.state === 'flame' && this.flame.cast === 'dash') || (this.state === 'bolt' && this.boltKind === 'step'); }

  placeAt(x: number, feet: number, face = this.face) {
    this.dropRing();
    this.body.reset(x, feet - 17);
    this.face = face;
    this.state = this.water.swimming ? 'swim' : 'free';
    this.st = 0;
    this.body.setVelocity(0, 0);
    this.queued = this.heavyQueued = false;
    this.linger = '';
    this.visualClip = ''; this.visualTime = this.stride = this.landT = 0;
    this.wasGrounded = true; this.lastVy = 0; this.sq = this.sqV = this.leanA = 0;
    this.visualX=x;
    this.slash.setVisible(false);
  }

  destroy() {
    this.chainFx.destroy();
    this.wingBeat.destroy();
    this.zaps.destroy();
    this.bow.destroy();
    this.dawn.destroy();
    this.arts.destroy();
    for(const g of this.trail)g.sprite.destroy();
    this.sprite.destroy();
    this.smear.destroy();
    this.slash.destroy();
    this.aura.destroy();
    for (const g of Object.values(this.glow)) g.destroy();
    this.rect.destroy();
  }

  /** A scene walks him to `scriptX` (faster when it is being skipped), hopping a step in the way: the scene waits up to
   * ten seconds for him to arrive, and the relic's dais is one tile up. */
  private scriptWalk() {
    const b = this.body, dx = this.scriptX! - this.x;
    if (Math.abs(dx) < 3) { this.scriptX = null; b.setVelocityX(0); return; }
    this.face = Math.sign(dx);
    b.setVelocityX(this.face * (sceneSkip.on ? Math.min(320, Math.abs(dx) * 30) : this.scriptSpeed));
    const wall = (up: number) => isSolid(this.w.tileAt(Math.floor((this.x + this.face * 9) / TILE), Math.floor((this.feet - up) / TILE)) as T);
    if (this.onGround && wall(4) && !wall(20) && !wall(36)) b.setVelocityY(-JUMP_V * 0.66);
  }

  /** Spikes and the Veil: a tile hazard under or inside the body. */
  private hazard() {
    const b = this.body;
    const tx0 = Math.floor((b.left + 2) / TILE), tx1 = Math.floor((b.right - 2) / TILE);
    for (let ty = Math.floor(b.top / TILE); ty <= Math.floor((b.bottom - 1) / TILE); ty++)
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = this.w.tileAt(tx, ty);
        if (t === T.Spikes || t === T.Veil) return t;
      }
    return 0;
  }

  update(dt: number) {
    const c = this.w.controls, b = this.body, s = this.w.save;
    const actionDt = dt * ((this.state==='attack'||this.state==='charge'||this.state==='cast'||this.state==='phantom'||this.state==='bow') ? ACTION_RATE : this.state === 'dodge' && this.combatStyle === 'wraith' ? 1.2 : 1);
    this.st += actionDt;
    // The original's heals fill to Elior's limits; each hero keeps her own.
    if (s.hp > this.maxHp) s.hp = this.maxHp;
    this.switchCd = Math.max(0,this.switchCd-dt);
    this.styleMeter.update(dt);
    inForm.tier = this.dead || this.state === 'transform' ? 0 : this.formT > 0 ? 3 : this.mantleT > 0 ? 2 : 0;
    this.bow.update(dt);
    this.flame.update(dt);
    this.dawn.update(dt);
    this.arts.update(dt);
    this.vigilParryCd = Math.max(0, this.vigilParryCd - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.rally.update(dt);
    this.rolls.update(dt, this.rolling);
    this.hookCd = Math.max(0, this.hookCd - dt);
    this.cloudCd = Math.max(0, this.cloudCd - dt);
    this.stepClones(dt);
    this.parryT = Math.max(0, this.parryT - dt);
    this.parryCd = Math.max(0, this.parryCd - dt);
    this.swapStrikeT = Math.max(0, this.swapStrikeT - dt);
    this.closeCallT = Math.max(0, this.closeCallT - dt);
    this.closeCallCd = Math.max(0, this.closeCallCd - dt);
    this.shieldT = Math.max(0, this.shieldT - dt);
    this.counterT = Math.max(0, this.counterT - dt);
    this.dropT = Math.max(0, this.dropT - dt);
    for (const k of Object.keys(SKILLS) as AnySkillId[]) this.cds[k] = Math.max(0, this.cds[k] - dt * this.w.d.skillRecharge * runBlessings.recharge);
    this.lion = Math.max(0, this.lion - dt);
    this.armorLight = Math.max(0, this.armorLight - dt);
    this.veiled = Math.max(0, this.veiled - dt);
    this.untouchable = Math.max(0, this.untouchable - dt);
    this.clock += dt;
    this.sinceHurt += dt;
    if (!this.dead) {
      const mend = Math.min(dt, this.mendT);
      this.mendT = Math.max(0, this.mendT - dt);
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * (mend * 0.03 + (this.sinceHurt >= 4 ? this.w.d.hpRegen * dt : 0)));
    }
    this.sinceDodge += dt;
    this.recentHit = Math.max(0, this.recentHit - dt);
    this.lingerT = Math.max(0, this.lingerT - dt);
    if (!this.lingerT) this.linger = '';
    this.phantomT = Math.max(0, this.phantomT - dt);
    if (!this.phantomT && this.state !== 'phantom') { this.phantomN = 0; this.phantomStruck.clear(); }
    this.comboT = Math.max(0, this.comboT - dt);
    if (!this.comboT) this.comboHits = 0;
    if (this.cineOn && this.state !== 'bolt') { this.cineOn = false; this.w.cinematic?.(false); }
    if (this.onGround) { this.airAttacks = 0; this.palms = 0; this.airChain = false; this.airDash = this.airDashes(); this.airJumps = this.airJumpCount(); }
    if (this.state !== 'dead' && (s.flags.relic_taken || !this.powers?.L.storyEnabled)) s.ce = Math.min(this.maxCe, s.ce + CE_REGEN * this.w.d.ceRegen * dt);
    this.coyote = this.onGround ? COYOTE : Math.max(0, this.coyote - dt);
    this.jumpBuf = c.pressed('jump') ? BUFFER : Math.max(0, this.jumpBuf - dt);

    if (this.state === 'dead') { b.setVelocityX(b.velocity.x * 0.9); this.draw(dt); return; }
    this.powers?.senseWater(dt);
    if (this.powers?.update(dt)) { this.draw(dt); return; }

    if (this.scriptX !== null) { this.scriptWalk(); this.draw(dt); return; }
    if (G.inCutscene && this.state === 'free') { b.setVelocityX(0); this.draw(dt); return; }
    if (!G.inCutscene && this.powers) this.powers.clip = '';
    // Dawnstep: Dodge while an arrow's mark is fresh blinks her behind that foe.
    if (this.hero === 'tirzah' && !G.inCutscene && (this.state === 'free' || this.state === 'bow') && c.pressed('dodge') && this.dawn.ready()) {
      this.bow.cancel(); if (this.state === 'bow') this.releaseState();
      this.dawn.step(); this.w.legends?.onDodge(); this.draw(dt); return;
    }
    if (this.hero === 'uri' && !G.inCutscene && this.flame.control(dt * ACTION_RATE)) {
      if ((c.pressed('dodge') || c.pressed('parry')) && this.flame.cast !== 'dash' && this.flame.cast !== 'meteor') { this.flame.cancel(); this.defence(); }
      b.setGravityY(this.water.swimming ? 0 : this.glide() ? GRAV * 0.12 : GRAV);
      const hz=this.hazard();if(hz&&this.vulnerable)this.hurt({dmg:hz===T.Spikes?18:10,dir:0,hazard:true});
      this.draw(dt); return;
    }
    if (this.hero === 'tirzah' && !G.inCutscene && this.bow.control(dt * ACTION_RATE)) {
      if (c.pressed('dodge') || c.pressed('parry')) { this.bow.cancel(); this.releaseState(); this.defence(); }
      // Holding a draw in the air slows her fall.
      const aloftDraw = this.state === 'bow' && this.bow.drawing && !this.onGround;
      if (aloftDraw && b.velocity.y > 110) b.setVelocityY(110);
      b.setGravityY(this.water.swimming ? 0 : this.glide() ? GRAV * 0.12 : aloftDraw ? GRAV * 0.3 : GRAV);
      const hz=this.hazard();if(hz&&this.vulnerable)this.hurt({dmg:hz===T.Spikes?18:10,dir:0,hazard:true});
      this.draw(dt); return;
    }
    if (this.state === 'swim') { this.swim(dt); this.draw(dt); return; }
    // Short hops: letting go of jump on the way up pulls Elior down sooner.
    const airSwing = (this.state === 'attack' || this.state === 'charge') && !this.onGround;
    b.setGravityY(this.water.swimming ? 0 : this.glide() ? GRAV * 0.12 : this.state === 'phantom' || this.state === 'airdash' || this.state === 'hook' ? 0 : airSwing && this.atk.id !== 'rend' ? GRAV * 0.35 : b.velocity.y < 0 && !c.down('jump') ? GRAV * 1.9 : GRAV);

    switch (this.state) {
      case 'free': {
        const ax = c.axis;
        const beastSpeed = this.hero === 'barak' && this.formed ? (this.risen ? 1.9 : 1.75) : 1;
        const accel = this.onGround ? SWIFT.groundAccel : SWIFT.airAccel;
        // Swift turns are near instant, so the planted foot is read from the speed before the turn.
        if (this.onGround && this.hero !== 'barak' && Math.abs(ax) > 0.2 && ax * b.velocity.x < 0 && Math.abs(b.velocity.x) > 45) this.skidT = SKID_T;
        b.setVelocityX(Phaser.Math.Linear(b.velocity.x, ax * RUN * beastSpeed * Math.min(MAX_RUN, this.w.d.speed * (this.hero === 'barak' ? 1.22 : 1) * (this.formT > 0 ? 1.3 : this.mantleT > 0 ? 1.25 : 1)), Math.min(1, (accel * dt) / RUN)));
        if (Math.abs(ax) > 0.2) this.face = Math.sign(ax);
        if (!this.onGround && Math.abs(ax) > 0.2 && b.velocity.y > -200 && (ax > 0 ? b.blocked.right : b.blocked.left) && this.vault(Math.sign(ax))) break;
        if (this.jumpBuf > 0 && c.down('down') && this.onGround && this.standingOnOneWay()) {
          this.dropT = 0.25;
          this.jumpBuf = 0;
        } else if (this.jumpBuf > 0 && this.coyote > 0) {
          b.setVelocityY(-JUMP_V);
          this.jumpBuf = 0;
          this.coyote = 0;
        } else if (this.jumpBuf > 0 && this.airJumps > 0) {
          this.airJump();
        }
        if (this.defence()) break;
        if (this.hero === 'barak' && c.pressed('heavy') && !c.down('up')) this.startBarak(this.onGround ? 'chain' : 'drop');
        else if (this.chainPressed()) this.chooseChain(this.linger);
        else if (c.pressed('heavy') && !c.down('up')) {
          if (this.onGround && [this.moves.combo[2].id, this.moves.extra.id].includes(this.linger)) this.startMove(this.moves.storm);
          else if (!this.onGround) this.startPlunge();
          else this.startCharge('heavy');
        }
        else if (c.pressed('attack')) this.chooseAttack();
        else if (c.pressed('heal')) this.startHeal();
        else this.trySkill();
        break;
      }
      case 'storm': {
        const move = this.stormMove;
        if (move === 'piercing_current') {
          const rushing = this.st >= 0.12 && this.st < 0.36;
          b.setVelocityX(rushing ? this.face * (this.formed ? 650 : 470) : 0);
          if (rushing) stormHit(this.w, this, move, this.stormHits);
        } else {
          b.setVelocityX(0);
          const ultimate = move === 'skybreaker';
          if (this.stormPulse < (ultimate ? 3 : 1) && this.st >= 0.14 + this.stormPulse * 0.23) {
            this.stormPulse++;
            this.stormHits.clear();
            stormHit(this.w, this, move, this.stormHits);
          }
        }
        if (this.st >= (move === 'skybreaker' ? 0.92 : 0.44)) this.toFree();
        break;
      }
      case 'lightning': this.updateBarak(dt); break;
      case 'bolt': this.updateBolt(); break;
      case 'attack': this.updateAttack(actionDt); break;
      case 'hook': if (this.onRing) this.updateRing(dt); else this.updateHook(); break;
      case 'charge': {
        b.setVelocityX(b.velocity.x * 0.8);
        if (Math.abs(c.axis) > 0.3) this.face = Math.sign(c.axis);
        const charge = this.st * (skillRank(s, 'w_mastery') ? 1.35 : 1);
        const lvl = charge >= CHARGE_AT[3] && skillRank(s, 'w_mastery') ? 3 : charge >= CHARGE_AT[2] ? 2 : charge >= CHARGE_AT[1] ? 1 : 0;
        if (lvl > this.chargeLvl) {
          this.chargeLvl = lvl;
          this.w.spark(this.x + this.face * 4, this.body.top - 4, lvl >= 2 ? 0xfff1c4 : 0xe8c27a, 6 + lvl * 4);
        }
        if (this.defence()) break;
        if (!c.down(this.chargeKey)) this.release();
        break;
      }
      case 'parry':
        b.setVelocityX(b.velocity.x * 0.7);
        // A perfect parry opens straight into the riposte.
        if (this.counterT > 0 && c.pressed('attack')) { this.chooseAttack(); break; }
        if (this.counterT > 0 && c.pressed('heavy')) { if (this.hero === 'barak') this.startBarak('chain'); else this.startCharge('heavy'); break; }
        // Held past the window, the guard stays up as a block.
        if (this.st >= 0.3) this.state = c.down('parry') ? 'block' : 'free';
        break;
      case 'block':
        b.setVelocityX(b.velocity.x * 0.7);
        if (!c.down('parry')) this.toFree();
        break;
      case 'heal':
        b.setVelocityX(Phaser.Math.Linear(b.velocity.x, c.axis * 30, 0.2));
        if (!this.healDone && this.st >= 0.5) {
          this.healDone = true;
          const amt = Math.round(this.maxHp * 0.42 * (skillRank(s, 'g_balm') ? 1.15 : 1));
          this.hp = Math.min(this.maxHp, this.hp + amt);
          this.w.floatText(this.x, this.body.top - 10, `+${amt}`, '#9fe39a');
          this.w.spark(this.x, this.y, 0x9fe39a, 12);
        }
        if (this.st >= 0.9) this.toFree();
        else if (this.healDone && c.pressed('dodge')) { if (this.hero === 'uri') this.defence(); else this.startDodge(); }
        break;
      case 'cast':
        b.setVelocityX(b.velocity.x * 0.7);
        if (this.castId && this.st >= 0.12) {
          if (isFormSkill(this.castId)) this.arts.cast(this.castId);
          else if (isArcherSkill(this.castId)) this.bow.kit.cast(this.castId); else castSkill(this.w, this.castId as Parameters<typeof castSkill>[1]);
          this.castId = null;
        }
        // Once the skill is loosed, another can follow straight on.
        if (!this.castId && this.st >= 0.2 && this.trySkill()) break;
        if (this.st >= 0.3) this.toFree();
        break;
      case 'dodge':
        if (this.hero === 'barak') stormHit(this.w, this, 'dash', this.stormHits);
        b.setVelocityX(this.face * DODGE_V * (this.hero === 'barak' ? (this.formed ? 1.9 : 1.22) : 1) * (this.combatStyle === 'wraith' ? 1.2 : 1) * (1 - (this.st / DODGE_T) * 0.5));
        if (c.pressed('attack') && this.st > 0.08) { if (this.hero === 'barak') this.startBarak('flashjab'); else this.startMove(this.moves.dash); }
        // Swift: a roll rolls on into another.
        else if (c.pressed('dodge') && this.st >= SWIFT.rollCd && this.onGround) this.startDodge();
        else if (this.st >= DODGE_T) { this.sinceDodge = 0; this.toFree(); }
        break;
      case 'airdash':
        b.setVelocity(this.face * 360, 0);
        if (c.pressed('attack')) this.chooseAttack();
        // The Psalm of the Wind carries the dash 40% further.
        else if (this.st >= (wears(this.w.save, 'wind') ? 0.28 : 0.2)) this.toFree();
        break;
      case 'phantom':
        b.setVelocity(0, 0);
        if (this.st >= 0.075) this.finishPhantom();
        break;
      case 'plunge':
        b.setVelocityX(b.velocity.x * 0.9);
        b.setVelocityY(Math.max(520, b.velocity.y));
        if (this.strike() || this.spikesBelow()) this.pogo();
        else if (this.onGround && this.st > 0.05) this.landPlunge();
        else if (this.st > 1.8) this.toFree();
        break;
      case 'hurt':
        b.setVelocityX(b.velocity.x * 0.88);
        if (this.st >= 0.3) this.toFree();
        break;
    }

    const hz = this.hazard();
    if (hz && this.vulnerable) {
      this.hurt({ dmg: hz === T.Spikes ? 18 : 10, dir: 0, hazard: true });
      if (hz === T.Spikes) b.setVelocityY(-260);
    }
    this.draw(dt);
  }

  /** Dodge or parry, from free or from the tail of a swing. */
  private defence() {
    const c = this.w.controls;
    // Uri's dodge is the Flame Dash, on the ground or once in the air (uriKit.ts).
    if (this.hero === 'uri' && c.pressed('dodge') && this.flame.dodge()) return true;
    if (c.pressed('dodge') && this.hero !== 'uri') {
      if (this.unshorn && this.cloudStep()) return true;
      if (this.canPhantom()) { this.startPhantom(); return true; }
      // The Tempest Beast's dodge is the Lightning Step: he becomes the bolt and strikes the foe ahead.
      if (this.hero === 'barak' && this.formed && this.gatherBolt(1, 220, 0, true)) { this.startBolt('step'); return true; }
      if (!this.onGround && this.airDash > 0) { this.airDash--; this.state = 'airdash'; this.st = 0; return true; }
      if (this.onGround && this.dodgeCd <= 0) { this.startDodge(); return true; }
    }
    if (c.pressed('parry') && this.parryCd <= 0 && this.onGround) { this.startParry(); return true; }
    return false;
  }

  private trySkill() {
    const c = this.w.controls, s = this.w.save;
    if (this.powers?.L.storyEnabled && !s.flags.relic_taken) return false;
    // Transformed, the form's three are on the buttons, whoever he is.
    if (inForm.tier) { const n = c.pressed('skill1') ? 0 : c.pressed('skill2') ? 1 : c.pressed('skill3') ? 2 : -1; return n >= 0 && this.castForm(n); }
    // Uri's three abilities are his own, cast by his kit (uriKit.ts).
    if (this.hero === 'uri') return false;
    const n = c.pressed('skill1') ? 0 : c.pressed('skill2') ? 1 : c.pressed('skill3') ? 2 : -1;
    if (n < 0) return false;
    const id = skillSlots(s)[n];
    if (isStormSkill(id)) {
      const def = SKILLS[id];
      if (this.cds[id] > 0) return false;
      if (s.ce < def.cost) { this.w.toast('Not enough Covenant Energy'); return false; }
      s.ce -= def.cost;
      this.cds[id] = def.cd;
      this.startStorm(id);
      return true;
    }
    if (isArcherSkill(id)) { if (!archerUnlocked(s, id)) { this.w.toast(`${ARCHER[id].name} comes at level ${ARCHER[id].level}.`); return false; } }
    else if (!id || !s.abilities.includes(id as (typeof s.abilities)[number])) { this.w.toast(this.hero === 'tirzah' ? "Choose Tirzah's abilities in the Echo wheel → Heroes." : 'Choose an ability in Menu → Elior → Abilities.'); return false; }
    const def = SKILLS[id];
    if (this.cds[id] > 0) return false;
    if (isArcherSkill(id) && !this.bow.kit.canCast(id)) return false;
    if (id === 'blink_strike' || id === 'chain_snare') {
      const t = this.target(260, true);
      if (!t || !this.blinkSpot(t)) { this.w.toast('No reachable enemy ahead.'); return false; }
    }
    // Covenant Archer: her abilities cost a quarter less.
    const cost = isArcherSkill(id) && trank(s, 't_covenant') ? Math.round(def.cost * 0.75) : def.cost;
    if (s.ce < cost) { this.w.floatText(this.x, this.body.top - 8, 'Not enough Covenant Energy', '#9fc4ff'); return false; }
    s.ce -= cost;
    this.cds[id] = def.cd;
    this.castId = id;
    this.w.flashLight?.(this.x, this.feet - 30, 160, '#' + SKILLS[id].color.toString(16).padStart(6, '0'), 0.45);
    this.state = 'cast';
    this.st = 0;
    this.slash.setVisible(false);
    return true;
  }

  /** One of the three abilities of the form he is in. */
  castForm(n: number) {
    const s = this.w.save, id = FORM_SKILLS_OF[this.hero][n], def = FORM_SKILLS[id];
    // The nodes that lighten his own abilities lighten the form's.
    const cost = (this.hero === 'uri' && krank(s, 'uri', 'u_bond')) || (this.hero === 'tirzah' && trank(s, 't_covenant')) ? Math.round(def.cost * 0.75) : def.cost;
    if (this.cds[id] > 0) return false;
    if (s.ce < cost) { this.w.floatText(this.x, this.body.top - 8, 'Not enough Covenant Energy', '#9fc4ff'); return false; }
    if (!this.arts.ready(id)) return false;
    // With the stick at rest and nobody ahead, he turns to the foe behind him.
    if (!this.w.controls.down('left') && !this.w.controls.down('right') && !this.target(220, true)) { const t = this.target(220, false); if (t) this.face = Math.sign(t.x - this.x) || this.face; }
    s.ce -= cost; this.cds[id] = def.cd; this.castId = id;
    this.w.flashLight?.(this.x, this.feet - 30, 160, FORM_LIGHT[this.formKey ?? 'mantle'].room, 0.45);
    this.state = 'cast'; this.st = 0; this.slash.setVisible(false);
    return true;
  }

  /** A foot set down: what it stands on is what is heard. */
  private tread(vol: number) {
    const t = this.w.tileAt(Math.floor(this.x / TILE), Math.floor((this.body.bottom + 1) / TILE));
    this.w.playEffect(stepName(t === T.Wood || t === T.OneWay, G.world.room.biome), { vol, pitch: 0.94 + Math.random() * 0.12 });
  }

  private standingOnOneWay() {
    const ty = Math.floor((this.body.bottom + 1) / TILE);
    return this.w.tileAt(Math.floor(this.x / TILE), ty) === T.OneWay;
  }

  private toFree() {
    this.state = this.water.swimming ? 'swim' : 'free';
    this.st = 0; this.ring = null;
    this.slash.setVisible(false);
  }

  private startAttack(n: number) {
    this.startMove(this.onGround ? this.moves.combo[n] : this.moves.air[Math.min(n, 2)]);
  }

  private startMove(a: AttackDef) {
    const speed = Math.min(MAX_ASPD, this.w.d.aspd * (this.lion > 0 ? 1.1 : 1) * (this.formT > 0 ? 1.25 : this.mantleT > 0 ? 1.2 : 1)) * (isChainMove(a.id) ? 1 : this.moves.speed);
    this.atk = swing(a, speed);
    this.atkMult = 1;
    this.combo = this.moves.combo.findIndex((v) => v.id === a.id);
    this.hitSeg = -1;
    this.swung = false;
    this.linger = '';
    // Each swing turns with the stick, or toward a foe behind when none is ahead (Phantom strikes keep the side they chose).
    if (a.id !== 'pstrike' && a.id !== 'cross') this.face = this.swingFacing();
    this.powers?.onSwing(!!a.finisher, !!a.air);
    this.begin();
    this.w.playEffect(a.sfx);
    if (a.rise && (this.w.controls.down('up') || a.forceRise)) this.body.setVelocityY(a.rise);
    if (a.air && this.body.velocity.y > 0) this.body.setVelocityY(this.body.velocity.y * 0.2);
  }

  /** Where the next swing or shot points: the held direction, else the nearest foe behind if nothing is ahead. */
  swingFacing() {
    const ax = this.w.controls.axis;
    if (Math.abs(ax) > 0.2) return Math.sign(ax);
    let ahead = false, behind = 0, best = 90;
    for (const f of this.w.foes()) {
      if (!f.alive || Math.abs(f.box.centerY - this.y) > 50) continue;
      const dx = f.x - this.x;
      if (Math.sign(dx) === this.face || Math.abs(dx) < 6) { if (Math.abs(dx) < 110) ahead = true; }
      else if (Math.abs(dx) < best) { best = Math.abs(dx); behind = Math.sign(dx); }
    }
    return !ahead && behind ? behind : this.face;
  }

  startStorm(move: StormMove) {
    this.stormMove = move;
    this.stormHits.clear();
    this.stormPulse = 0;
    this.st = 0;
    this.face = this.swingFacing();
    this.state = 'storm';
    this.body.setVelocityX(0);
  }

  /** Begin one of Barak's moves (game/barak.ts): a lunge to start, the strike at its impact. */
  private startBarak(id: BarakMoveId) {
    const m = BARAK_MOVES[id];
    this.barakMove = id;
    this.arcReleased = false;
    this.barakQueued = '';
    this.barakMore = 0;
    this.barakCharge = 0;
    this.dropLanded = false;
    this.linger = '';
    this.st = 0;
    this.face = this.swingFacing();
    this.state = 'lightning';
    // A lunge closes the gap, never past a foe already at arm's length.
    if (m.lunge && !this.foeAtHand(26)) this.body.setVelocityX(this.face * m.lunge * (this.formed ? 1.2 : 1));
    if (id === 'drop') { this.body.setVelocityY(Math.max(520, this.body.velocity.y)); this.w.playEffect('dash'); }
    if (id === 'palm') { this.palms++; this.body.setVelocityY(Math.min(this.body.velocity.y, -60)); }
  }

  /** The move of Barak's under way, or nothing (the Thunder Drop from where it lands). */
  /** Free, or in a plain blow another may take over. A vial, an ability, a super, a dash or a fire still gathering is
   *  paid for, and is never cut off. */
  get takesOver() {
    const s = this.state, k = this.barakMove, f = this.flame.cast;
    return s === 'free' || s === 'attack' || (s === 'lightning' && k !== 'chain' && k !== 'thunderhead' && k !== 'drop')
      || (s === 'flame' && (f === 'ball' || f === 'bolt' || f === 'ground' || f === 'palm' || f === 'wave' || f === 'comet'));
  }
  get barakDoing(): BarakMoveId | '' { return this.state !== 'lightning' || (this.barakMove === 'drop' && !this.dropLanded) ? '' : this.barakMove; }

  /** A rank in Barak's own tree (game/heroKit.ts). */
  private brank(id: string) { return krank(this.w.save, 'barak', id); }
  private get palmMax() { return this.brank('b_palm') ? 4 : 3; }
  private get thunderheadT() { return THUNDERHEAD_T * (this.brank('b_head') ? 0.6 : 1); }

  /**
   * The Thunder Descent: becoming the Tempest Beast, Barak goes into the bolt and arrives on the foes near him one by
   * one, the world slowed nearly to stillness, a blow and a claw back on each, and the sky's bolt on the last. With
   * Eye of the Storm it runs through every foe in sight. False when no foe is near (he simply stands in the storm).
   */
  beastDescent() {
    if (this.hero !== 'barak' || this.dead) return false;
    const eye = this.brank('b_eye') > 0;
    if (!this.gatherBolt(eye ? 12 : 5 + this.brank('b_more') * 2, eye ? 360 : 280, eye ? 240 : 180)) return false;
    this.startBolt('descent');
    return true;
  }

  private foeAtHand(reach: number) {
    for (const f of this.w.foes()) {
      if (!f.alive || f.removed || Math.abs(f.box.centerY - this.y) > 40) continue;
      const d = this.face > 0 ? f.box.left - this.x : this.x - f.box.right;
      if (d > -8 && d < reach) return true;
    }
    return false;
  }

  /**
   * Gather a teleport chain into `boltTargets`: `first` if given, else the nearest foe within `firstRange` (ahead only
   * when `ahead`), then from each the nearest not yet taken within `hopRange`, up to `max`. Only foes he can stand
   * beside (`blinkSpot`). Returns how many.
   */
  private gatherBolt(max: number, firstRange: number, hopRange: number, ahead = false, first?: FoeLike) {
    const out = this.boltTargets;
    if (this.hero === 'barak' && this.brank('b_reach')) { firstRange *= 1.2; hopRange *= 1.2; }
    out.length = 0;
    const ok = (f: FoeLike) => { const ph = f as FoeLike & { fighting?: boolean; ward?: boolean }; return f.alive && !f.removed && ph.fighting !== false && !ph.ward && !out.includes(f) && !!this.blinkSpot(f); };
    if (first) { if (ok(first)) out.push(first); }
    else {
      let best: FoeLike | null = null, dist = firstRange;
      for (const f of this.w.foes()) {
        if (ahead && Math.sign(f.x - this.x) !== this.face) continue;
        const d = Math.hypot(f.x - this.x, (f.box.centerY - this.y) * 0.7);
        if (d < dist && ok(f)) { dist = d; best = f; }
      }
      if (best) out.push(best);
    }
    while (out.length && out.length < max) {
      const last = out[out.length - 1];
      let best: FoeLike | null = null, dist = hopRange;
      for (const f of this.w.foes()) { const d = Math.hypot(f.x - last.x, f.box.centerY - last.box.centerY); if (d < dist && ok(f)) { dist = d; best = f; } }
      if (!best) break;
      out.push(best);
    }
    return out.length;
  }

  /**
   * Barak becomes the bolt: from foe to foe in `boltTargets`, a trail of lightning behind him, a blow on each.
   * The Lightning Step (the Beast's dodge) strikes one; the Chain Rush (Strike after the Arc Burst) three; the Storm
   * Chain (the Beast's third strike) every foe near, the world slowed about him, and ends in a bolt from the sky; the
   * Sky Pursuit follows the Rising Volt's foe up and drives it down in a Thunder Drop.
   */
  private startBolt(kind: BoltKind) {
    const n = this.boltTargets.length;
    this.boltKind = kind; this.boltI = 0; this.boltHits = 0;
    this.state = 'bolt'; this.st = 1; this.linger = ''; this.barakQueued = '';
    this.body.setVelocity(0, 0);
    // The Lightning Step is the Beast's dodge, and chained it is as honest as a roll (swift.ts).
    this.grantInvuln(kind === 'step' ? this.beginRoll(BOLT_HOP.step * n + 0.35) : BOLT_HOP[kind] * n + 0.35);
    this.w.playEffect('dash', { vol: 0.6 });
    if (kind === 'storm') {
      this.w.slowTime(BOLT_HOP.storm * n + 0.4, 0.3);
      this.w.floatText(this.x, this.body.top - 18, 'STORM CHAIN', '#bff0ff', true);
      this.w.flashLight?.(this.x, this.y, 160, '#9fe6ff', 0.4);
    }
    if (kind === 'descent') {
      // The world all but stops, the letterbox closes in, and he is gone into the bolt.
      this.w.slowTime(BOLT_HOP.descent * n + 0.9, 0.18);
      this.w.cinematic?.(true); this.cineOn = true;
      this.w.floatText(this.x, this.body.top - 18, 'THUNDER DESCENT', '#dff7ff', true);
      this.w.flashLight?.(this.x, this.y, 220, '#bff0ff', 0.6);
      this.w.shockwave?.(this.x, this.y - 10, 110, 0.5);
    }
  }

  private updateBolt() {
    const b = this.body;
    b.setVelocity(0, 0);
    // The finish: the sky answers the Storm Chain; the others let him go.
    if (this.boltI < 0) {
      if (this.st >= (this.boltKind === 'descent' ? 0.55 : this.boltKind === 'storm' ? 0.4 : 0.16)) { if (this.boltKind === 'descent') { this.w.cinematic?.(false); this.cineOn = false; } this.toFree(); }
      return;
    }
    if (this.st < BOLT_HOP[this.boltKind]) return;
    if (this.boltI >= this.boltTargets.length) { this.finishBolt(); return; }
    const f = this.boltTargets[this.boltI++];
    if (!f.alive) return;
    const spot = this.blinkSpot(f);
    if (!spot) return;
    const x0 = this.x, y0 = this.y - 6;
    this.afterimage();
    this.placeAt(spot.x, spot.y, Math.sign(f.x - spot.x) || this.face);
    this.state = 'bolt'; this.st = 0;
    // The trail: a bolt where he passed, a thinner one beside it.
    this.zaps.zap(x0, y0, this.x, this.y - 6, { width: 4, life: 0.32, forks: 2 });
    this.zaps.zap(x0, y0 + 8, this.x, this.y + 2, { width: 1.4, life: 0.22, forks: 0, color: 0xc8f2ff });
    this.w.spark(x0, y0, 0x9fe6ff, settings.reduceFlashes ? 3 : 10);
    const mult = (this.boltKind === 'descent' ? 1.7 : this.boltKind === 'storm' ? 1.45 : this.boltKind === 'rush' ? 1.15 : this.boltKind === 'step' ? 1.25 : 1)
      * (this.boltKind === 'storm' || this.boltKind === 'rush' || this.boltKind === 'descent' ? 1 + 0.1 * this.brank('b_storm') : 1);
    const dir = Math.sign(f.x - this.x) || this.face, dmg = Math.max(1, Math.round(this.power() * this.counterMult * mult * (this.formed ? 1.3 : 1))), before = f.hp;
    if (f.hit(dmg, dir, 0.9, false, { poise: 34, cracks: true, ...(this.boltKind === 'pursuit' ? { ky: 380 } : {}) })) {
      this.boltHits++; this.comboHits++;
      if (this.risen) this.arts.skyBolt(f);
      this.w.save.bestCombo = Math.max(this.w.save.bestCombo ?? 0, this.comboHits);
      this.zaps.zap(this.x, this.y - 6, f.box.centerX, f.box.centerY, { width: 2.4, life: 0.2, forks: 1 });
      this.w.heroHit(f, before !== undefined && f.hp !== undefined ? Math.max(0, before - f.hp) : dmg, true);
      this.w.burst(f.box.centerX, f.box.centerY, 1, true);
      this.w.hitstop(this.boltKind === 'descent' ? 0.07 : 0.035);
      this.w.playEffect('thunder', { vol: this.boltKind === 'descent' ? 0.5 : 0.35 });
      // The Descent strikes each foe twice: the arrival, then a claw back across it as he turns.
      if (this.boltKind === 'descent' && f.alive) {
        this.face = -this.face; this.sprite.setFlipX(this.face < 0);
        const again = Math.max(1, Math.round(dmg * 0.6)), b2 = f.hp;
        if (f.hit(again, -dir, 0.6, false, { poise: 30, ky: -160, cracks: true })) this.w.heroHit(f, b2 !== undefined && f.hp !== undefined ? Math.max(0, b2 - f.hp) : again, true);
        this.zaps.zap(f.box.left, f.box.top + 4, f.box.right, f.box.bottom - 4, { width: 2, life: 0.18, forks: 1, color: 0xdff7ff });
        this.comboHits++;
      }
      this.noteStyle(this.boltKind === 'storm' || this.boltKind === 'descent' ? 'storm-chain' : this.boltKind === 'rush' ? 'chain-rush' : this.boltKind === 'pursuit' ? 'sky-pursuit' : 'lightning-step');
      this.recentHit = 1.2;
    }
  }

  private finishBolt() {
    const last = this.boltTargets[this.boltTargets.length - 1];
    if (this.boltKind === 'pursuit') { this.startBarak('drop'); return; }
    this.boltI = -1; this.st = 0;
    if ((this.boltKind !== 'storm' && this.boltKind !== 'descent') || !last) return;
    const sky = (this.brank('b_sky') ? 1.5 : 1) * (this.boltKind === 'descent' ? 1.3 : 1), reach = 96 * (this.brank('b_sky') ? 1.3 : 1);
    // The Storm Chain's end: a bolt from the sky on the last foe, and a ring of thunder about it.
    const x = last.box.centerX, y = last.box.bottom;
    for (const dx of [0, -14, 16]) this.zaps.zap(x + dx * 2, y - 190, x + dx * 0.3, y - 4, { width: dx ? 2 : 6, life: 0.42, forks: dx ? 1 : 3 });
    fx.ring(x, y - 6, 8, reach, '#bff0ff', 0.4, settings.reduceFlashes ? 1 : 4);
    for (const f of this.w.foes()) {
      if (!f.alive || f.removed || Math.hypot(f.box.centerX - x, f.box.centerY - (y - 20)) > reach) continue;
      const dmg = Math.max(1, Math.round(this.power() * 2.4 * sky * (this.formed ? 1.3 : 1))), before = f.hp;
      if (f.hit(dmg, Math.sign(f.x - x) || this.face, 2, true, { poise: 90, guardBreak: true, ky: -300, launch: true })) this.w.heroHit(f, before !== undefined && f.hp !== undefined ? Math.max(0, before - f.hp) : dmg, true, true);
    }
    this.w.shockwave?.(x, y - 20, 140, 0.6);
    this.w.finale(x, y - 20, 1.2);
    this.w.floatText(x, y - 70, `${this.boltKind === 'descent' ? 'THUNDER DESCENT' : 'STORM CHAIN'} ×${this.boltHits}`, '#bff0ff', true);
  }

  /** A fading copy of Barak where he stood, in lightning blue. */
  private afterimage() {
    const g = this.trail.find((t) => t.life <= 0);
    if (!g || settings.reduceFlashes) return;
    g.life = 0.3;
    g.sprite.setTexture(this.sprite.texture.key, this.sprite.frame.name).setPosition(this.sprite.x, this.sprite.y).setOrigin(this.sprite.originX, this.sprite.originY)
      .setScale(this.sprite.scaleX, this.sprite.scaleY).setFlipX(this.sprite.flipX).setAngle(this.sprite.angle).setTint(0x8fdcff);
  }

  /** Barak's Strike: the Spark String on the ground (jab, jab, Arc Burst), the Rising Volt with Up, the Flash Jab out
   * of a dash, the Static Palm in the air (three before he must land) and the Thunder Drop with Down. */
  private chooseBarak() {
    const c = this.w.controls;
    if (this.state === 'free' && this.counterT <= 0 && this.powers?.tryExecution()) return;
    // A perfect parry opens into the Arc Burst, once.
    if (this.counterT > 0) { this.counterT = 0; this.startBarak('burst'); return; }
    // Strike after the Rising Volt: the Sky Pursuit, up after the foe it threw.
    if (this.linger === 'volt' && this.voltFoe?.alive && this.gatherBolt(1, 260, 0, false, this.voltFoe)) { this.startBolt('pursuit'); return; }
    if (!this.onGround && !this.water.swimming) { this.startBarak(c.down('down') || this.palms >= this.palmMax ? 'drop' : 'palm'); return; }
    if (this.linger === 'jab1') this.startBarak('jab2');
    // The Beast's third strike is the Storm Chain, through every foe near; otherwise the Arc Burst, and Strike after
    // it the Chain Rush.
    else if (this.linger === 'jab2' && this.formed && this.gatherBolt(6 + this.brank('b_more') * 2, 200, 170) >= 2) this.startBolt('storm');
    else if (this.linger === 'jab2') this.startBarak('burst');
    else if (this.linger === 'burst' && this.gatherBolt(3, 200, 150)) this.startBolt('rush');
    else if (c.down('up')) this.startBarak('volt');
    else if (this.sinceDodge < 0.18) this.startBarak('flashjab');
    // In the Beast a Strike with nothing at hand goes as the bolt to the foe ahead, and the string begins there.
    else if (this.formed && !this.foeAtHand(50) && this.gatherBolt(1, 220, 0, true)) this.startBolt('step');
    else this.startBarak('jab1');
  }

  private updateBarak(dt: number) {
    const b = this.body, c = this.w.controls, s = this.w.save, m = BARAK_MOVES[this.barakMove], beast = this.formed;
    const strike = () => {
      this.arcReleased = true;
      const landed = barakStrike(this.w, this, this.barakMove, beast);
      if (this.barakMove === 'volt') { b.setVelocityY(-330); this.voltFoe = struck[0] ?? null; }
      if (!landed) return;
      this.comboHits += landed;
      s.bestCombo = Math.max(s.bestCombo ?? 0, this.comboHits);
      this.noteStyle(BARAK_MOVES[this.barakMove].style);
      this.recentHit = 1.2;
      if (s.flags.relic_taken) s.ce = Math.min(this.maxCe, s.ce + CE_HIT * Math.min(2, landed));
    };
    if (this.barakMove === 'drop') {
      // Down he goes; where he lands, the ground rings with thunder.
      if (!this.dropLanded) {
        b.setVelocityX(b.velocity.x * 0.9);
        b.setVelocityY(Math.max(560, b.velocity.y));
        if (this.onGround && this.st > 0.03) {
          this.dropLanded = true; this.st = 0; b.setVelocityX(0); strike(); this.w.shake(0.006, 140);
          this.w.legends?.onDrop(this.x, this.feet);
          // Hovering Palm: the drop mends him a little for each foe it rang through.
          if (this.brank('b_palm') && struck.length) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.02 * struck.length);
        }
        else if (this.st > 1.8) this.toFree();
        return;
      }
      if (this.st >= m.end) this.toFree();
      return;
    }
    // Swift: his blows roll away from their first frame, as Elior's do.
    if (c.pressed('dodge') && this.defence()) return;
    b.setVelocityX(b.velocity.x * (this.barakMove === 'flashjab' ? 0.9 : 0.82));
    if (this.barakMove === 'palm' && b.velocity.y > 40) b.setVelocityY(40);
    // Chain Lightning held: it gathers at his hands until Heavy is let go; long enough, and it is the Thunderhead.
    if (this.barakMove === 'chain' && !this.arcReleased && this.st >= m.impact && c.down('heavy') && this.onGround && this.barakCharge < this.thunderheadT + 0.3) {
      this.st = m.impact - 1e-3;
      this.barakCharge += dt;
      if (this.barakCharge >= this.thunderheadT && this.barakCharge - dt < this.thunderheadT) { this.w.spark(this.x + this.face * 12, this.y - 4, 0xbff0ff, 12); this.w.playEffect('mantleReady', { vol: 0.4 }); }
      return;
    }
    if (this.barakMove === 'chain' && !this.arcReleased && this.barakCharge >= this.thunderheadT) { this.barakMove = 'thunderhead'; this.st = 0; }
    const now = BARAK_MOVES[this.barakMove];
    if (!this.arcReleased && this.st >= now.impact) strike();
    // The string goes on: Strike during a jab is kept, and the next link starts once the jab has struck.
    // In the air a palm goes on to the next, or, with Down (or Heavy), into the Thunder Drop.
    const linked = this.barakMove === 'jab1' || this.barakMove === 'jab2' || this.barakMove === 'palm' || this.barakMove === 'burst' || this.barakMove === 'volt';
    if (linked && this.barakMove === 'palm' && (c.pressed('heavy') || (c.pressed('attack') && c.down('down')))) this.barakQueued = 'drop';
    else if (linked && c.pressed('attack')) { if (!this.barakQueued) this.barakQueued = 'next'; else this.barakMore = Math.min(1, this.barakMore + 1); }
    if (linked && this.barakQueued && this.arcReleased && this.st >= now.impact + 0.04) {
      // A palm's press that comes due on the ground opens the ground string (chooseBarak), as Elior's air strikes do.
      if (this.barakQueued === 'drop') { if (!this.onGround) this.startBarak('drop'); else this.toFree(); return; }
      // The burst goes on into the Chain Rush and the volt into the Sky Pursuit; with nothing to reach, the press is spent.
      if (this.barakMove === 'burst') { if (this.gatherBolt(3, 200, 150)) this.startBolt('rush'); else this.barakQueued = ''; return; }
      if (this.barakMove === 'volt') { if (this.voltFoe?.alive && this.gatherBolt(1, 260, 0, false, this.voltFoe)) this.startBolt('pursuit'); else this.barakQueued = ''; return; }
      const more = this.barakMore;
      this.barakMore = 0;
      this.linger = this.barakMove; this.chooseBarak();
      if (more && this.state === 'lightning') this.barakQueued = 'next';
      return;
    }
    if (this.st >= now.end) {
      const was = this.barakMove;
      this.toFree();
      if (was === 'jab1' || was === 'jab2' || was === 'burst' || was === 'volt') { this.linger = was; this.lingerT = was === 'volt' ? 0.6 : 0.45; }
    }
  }

  /** The same routes for every weapon family, including deliberate pauses. */
  private chooseAttack() {
    if (this.hero === 'barak') { this.chooseBarak(); return; }
    const m = this.moves, c = this.w.controls;
    if (this.phantomN >= 3 && this.phantomT > 0 && this.ce >= 10) { this.startCross(); return; }
    if (this.counterT > 0) { this.startMove({ ...m.counter, dmg: m.counter.dmg * (skillRank(this.w.save, 'g_counter') ? 1.7 : 1) }); return; }
    if (this.state === 'free' && this.powers?.tryExecution()) return;
    if (!this.onGround) {
      if (c.down('down')) this.startPlunge();
      else if (this.linger === m.air[2].id || this.airAttacks >= 3) this.startMove(m.rend);
      else { this.startMove(m.air[this.airAttacks]); this.airAttacks++; }
    } else if (this.linger === m.combo[0].id) this.startMove(m.combo[1]);
    else if (this.linger === m.combo[1].id) this.startMove(0.62 - this.lingerT < 0.12 ? m.combo[2] : m.flurry);
    else if (this.linger === m.combo[2].id && skillRank(this.w.save, 'w_relentless')) this.startMove(extraFor(this.w.d.family));
    else if (this.linger === m.dash.id) this.startMove(m.comet);
    else if (c.down('up')) this.startMove(m.launch);
    else if (this.sinceDodge < 0.18) this.startMove(m.dash);
    else this.startAttack(0);
  }

  private updateAttack(dt: number) {
    const a = this.atk, c = this.w.controls, b = this.body, m = this.moves, u = this.st / a.t;
    if (this.water.swimming) {
      b.setVelocityX(b.velocity.x * Math.exp(-3 * dt));
      if (u >= a.hit[0] && (this.st - dt) / a.t <= a.hit[1]) this.strike();
      if (c.pressed('dodge')) { this.swimDash(); return; }
      if (u >= 1) this.toFree();
      return;
    }
    if (c.pressed('attack')) this.queued = true;
    if (this.chainPressed()) this.chainQueued = true;
    else if (c.pressed('heavy')) this.heavyQueued = true;
    if (a.dive && u >= a.hit[0]) b.setVelocity(this.face * 230, Math.max(470, b.velocity.y));
    else if (a.lunge && a.lungeT && u >= a.lungeT[0] && u <= a.lungeT[1] && (this.onGround || a.id === 'dash' || a.id === 'flurry')) {
      const near = this.w.foes().some((f) => f.alive && Math.abs(f.x - this.x) < 24 && Math.abs(f.box.centerY - this.y) < 40);
      b.setVelocityX(this.face * a.lunge * ACTION_RATE * (near ? 0.25 : 1));
    } else b.setVelocityX(Phaser.Math.Linear(b.velocity.x, a.air ? c.axis * 70 : 0, Math.min(1, dt * 14)));
    // Intersect the window, rather than requiring a frame inside it at high attack speed.
    if (u >= a.hit[0] && (this.st - dt) / a.t <= a.hit[1]) {
      const last = Math.min((a.multi ?? 1) - 1, Math.floor(Math.max(0, Math.min(0.9999, (u - a.hit[0]) / (a.hit[1] - a.hit[0]))) * (a.multi ?? 1)));
      if (last !== this.hitSeg) {
        for (let seg = this.hitSeg + 1; seg <= last; seg++) {
          this.hitDone.clear();
          this.strike();
        }
        this.hitSeg = last;
      } else this.strike();
      this.swung = true;
      if (a.pull) for (const f of this.w.foes()) if (f.alive && Math.abs(f.x - this.x) < a.pull) {
        const e = (f as FoeLike & { e?: { isBoss: boolean; body: { vx: number } } }).e;
        if (e && !e.isBoss) e.body.vx = Math.sign(this.x - f.x) * 90;
      }
    }
    if (a.dive && this.onGround && this.st > 0.08) { this.landPlunge(); return; }
    if (this.combatStyle === 'vanguard' && this.recentHit > 0 && this.jumpBuf > 0 && !this.water.swimming) {
      this.jumpBuf = 0; this.recentHit = 0; this.airAttacks = 0; this.airDash = this.airDashes();
      this.toFree(); this.body.setVelocityY(-JUMP_V * 0.78); this.noteStyle('jump_cancel',true); return;
    }
    if (c.pressed('dodge') && this.unshorn && this.cloudStep()) return;
    if (c.pressed('dodge') && this.recentHit > 0 && this.canPhantom()) { this.startPhantom(); return; }
    // Swift: any swing rolls away from its first frame; the parry still waits for the cancel point.
    if (c.pressed('dodge') && this.defence()) return;
    if (u >= a.cancel && this.defence()) return;
    if (u >= a.cancel) {
      // The chains answer out of any swing: sword into chains, and chains into each other.
      if (this.chainQueued) { this.chainQueued = false; if (this.chooseChain(a.id)) return; }
      if (this.heavyQueued && this.onGround && [m.combo[2].id, m.extra.id].includes(a.id)) { this.startMove(m.storm); return; }
      if (this.heavyQueued && a.air && this.onGround) { this.startCharge('heavy'); return; }
      if (this.heavyQueued && a.air && a.id === m.air[2].id) { this.startMove(m.rend); return; }
      if (a.id === m.combo[2].id && c.down('attack') && !this.queued && this.onGround) { this.startMove(m.storm); return; }
      if (this.queued) {
        if (a.id === 'pstrike' && this.phantomN >= 3 && this.ce >= 10) { this.startCross(); return; }
        if (a.id === m.dash.id) { this.startMove(m.comet); return; }
        // Landed before it came out, the press opens the ground string: an air strike is for the air.
        if (a.air && !this.onGround) {
          if (this.airAttacks < 3) { this.startMove(m.air[this.airAttacks++]); return; }
          if (a.id === m.air[2].id) { this.startMove(m.rend); return; }
        } else if (this.onGround) {
          const n = m.combo.findIndex((v) => v.id === a.id) + 1;
          if (n > 0 && n < m.combo.length) { this.startMove(m.combo[n]); return; }
          if (n === m.combo.length && skillRank(this.w.save, 'w_relentless')) { this.startMove(extraFor(this.w.d.family)); return; }
          this.startMove(m.combo[0]); return;
        }
        this.queued = false;
      }
      if (!this.heavyQueued && this.onGround && !a.air && Math.abs(c.axis) > 0.5) { this.toFree(); return; }
    }
    if (u >= 1) {
      if (a.auto) { const next = m[a.auto as keyof typeof m]; if (typeof next === 'object' && !Array.isArray(next)) { this.startMove(next); return; } }
      if (a.id === m.combo[0].id && c.down('attack') && this.onGround) { this.startCharge('attack'); return; }
      this.linger = a.id;
      this.lingerT = a.id === m.combo[1].id ? 0.62 : 0.34;
      this.toFree();
    }
  }

  private begin() {
    this.state = 'attack';
    this.st = 0;
    this.queued = false;
    this.heavyQueued = false;
    this.chainQueued = false;
    this.hitDone.clear();
    const ax = this.w.controls.axis;
    if (Math.abs(ax) > 0.2) this.face = Math.sign(ax);
  }
  /** Shared cinematic systems return to ordinary Arcade movement here. */
  releaseState() { this.toFree(); this.body.setGravityY(GRAV); }
  startTechnique(a: AttackDef) { this.startMove(a); }
  castPose() { this.state = 'cast'; this.st = 0; this.castId = null; }

  private startCharge(key: 'attack' | 'heavy') {
    this.state = 'charge';
    this.st = 0;
    this.chargeLvl = 0;
    this.chargeKey = key;
    this.slash.setVisible(false);
  }

  /** Let go of a charge: the heavy blow, stronger for every level reached. */
  private release() {
    this.startMove({ ...this.moves.heavy, guardBreak: this.chargeLvl >= 2 || this.moves.heavy.guardBreak });
    this.atkMult = CHARGE_MULT[this.chargeLvl];
    if (this.chargeLvl >= 2) this.w.shake(0.006, 120);
  }

  private startParry() {
    this.state = 'parry';
    this.st = 0;
    this.parryT = this.w.d.parryWin;
    this.parryCd = 0.32;
    this.slash.setVisible(false);
  }

  private startHeal() {
    const s = this.w.save;
    if (!this.onGround) return;
    if (this.w.fasting) { this.w.toast('Balm is sealed by the Fire: rest at an altar.'); return; }
    if (this.powers?.L.story.ch3.rounds.balmSealed) { this.w.toast('Balm is sealed by this run’s rules.'); return; }
    // A Wilderness run's spare vial (A Second Jar) is drunk once the journey's own are gone.
    const spare = s.balm <= 0 && wildVials() > 0;
    if (s.balm <= 0 && !spare) { this.w.floatText(this.x, this.body.top - 8, 'No Balm left: rest at an altar', '#ff9a9a'); return; }
    if (this.hp >= this.maxHp) return;
    if (spare) useWildVial(); else s.balm--;
    this.state = 'heal';
    this.st = 0;
    this.healDone = false;
  }

  private startDodge() {
    this.stormHits.clear();
    this.w.playEffect('dash');
    this.w.legends?.onDodge();
    this.state = 'dodge';
    this.st = 0;
    this.dodgeCd = SWIFT.rollCd;
    this.rollSafeT = this.beginRoll(DODGE_T - 0.04);
    const ax = this.w.controls.axis;
    if (Math.abs(ax) > 0.2) this.face = Math.sign(ax);
    this.slash.setVisible(false);
  }

  private startPlunge() { this.startMove(this.moves.plunge); this.state = 'plunge'; this.body.setVelocityY(260); }
  /** Spikes just under a falling plunge: struck, not landed on. */
  private spikesBelow() {
    const b = this.body, ty = Math.floor((b.bottom + 10) / TILE);
    for (let tx = Math.floor((b.left + 2) / TILE); tx <= Math.floor((b.right - 2) / TILE); tx++) if (this.w.tileAt(tx, ty) === T.Spikes) return true;
    return false;
  }
  /** After Hollow Knight: a plunge that strikes a foe or spikes springs back up with the air attacks and air dash restored. */
  private pogo() {
    this.toFree();
    this.body.setVelocityY(-JUMP_V * 0.8);
    this.airAttacks = 0; this.airDash = this.airDashes(); this.wingsAgain();
    this.grantInvuln(0.12);
    this.w.burst(this.x, this.feet + 6, 0);
    this.noteStyle('pogo', true);
    haptic('hit');
  }
  private landPlunge() {
    this.w.shake(0.008, 170);
    this.w.spark(this.x, this.feet - 2, 0xffd27a, 20);
    this.startMove({ ...this.moves.plunge, id: 'slam', dur: 0.3, hit: [0, 0.35], box: { x: -40, y: -28, w: 80, h: 32 }, dmg: 1.6, finisher: true });
    this.strike();
    this.w.legends?.onSlam(this.x, this.feet);
  }

  /** Safe destinations and a clear line prevent every blink from crossing walls. */
  canPlace(x: number, feet: number) {
    if (x < 7 || x > this.w.roomW() - 7 || feet < 34) return false;
    for (let ty = Math.floor((feet - 33) / TILE); ty <= Math.floor((feet - 1) / TILE); ty++)
      for (let tx = Math.floor((x - 5) / TILE); tx <= Math.floor((x + 5) / TILE); tx++) {
        const t = this.w.tileAt(tx, ty);
        if (isSolid(t) || t === T.Spikes || t === T.Veil) return false;
      }
    const floor = this.w.tileAt(Math.floor(x / TILE), Math.floor(feet / TILE));
    return floor !== T.Spikes && floor !== T.Veil;
  }
  /** Under the Wings, holding Jump while falling glides (and she can draw while she does). */
  private glide() {
    const on = this.dawn.active && !this.onGround && this.w.controls.down('jump') && this.body.velocity.y > 0;
    if (on) this.body.setVelocityY(Math.min(this.body.velocity.y, 70));
    return on;
  }
  lineOfSight(x: number, y: number, fromX = this.x, fromY = this.y) {
    const dx = x - fromX, dy = y - fromY, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
    for (let i = 1; i <= n; i++) if (isSolid(this.w.tileAt(Math.floor((fromX + dx * i / n) / TILE), Math.floor((fromY + dy * i / n) / TILE)))) return false;
    return true;
  }
  /**
   * The Unshorn's Cloud Step: he is gone in a puff of golden cloud and lands behind the nearest foe (within 280 px,
   * the way he faces first), turned to strike, while two fire-gold clones of him, left where he passed, throw a
   * punch of their own. Then the next blow is already on its way.
   */
  cloudStep() {
    if (this.cloudCd > 0) return false;
    const f = this.target(280, true) ?? this.target(280);
    const spot = f ? this.blinkSpotAt(f.x, f.box.bottom, f.box.width / 2) : null;
    if (!f || !spot) return false;
    const x0 = this.x, y0 = this.feet;
    this.cloud(x0, y0);
    this.placeAt(spot.x, spot.y, Math.sign(f.x - spot.x) || this.face);
    this.cloud(this.x, this.feet);
    fx.streak(x0, y0 - 24, this.x, this.feet - 24, '#ffd27a', 0.22, 3);
    // The honest roll holds for the Cloud Step too: stepped again and again, its safe frames shorten.
    this.grantInvuln(this.beginRoll(0.35));
    this.cloudCd = 0.45;
    this.w.playEffect('dash', { x: this.x, pitch: 1.35 }); this.w.playEffect('whoosh', { x: this.x, pitch: 0.8, vol: 0.7 });
    // Two clones: one where he stood, one on the foe's near side.
    for (const [cx, face] of [[x0, Math.sign(f.x - x0) || 1], [f.x - (this.x - f.x), Math.sign(this.x - f.x) || -1]] as const) this.clone(cx, this.feet, face, f);
    this.releaseState();
    this.startMove(this.moves.combo[1]);
    return true;
  }
  /** A puff of the cloud he rides: gold-white smoke and sparks at his feet. */
  private cloud(x: number, feet: number) {
    fx.dust(x, feet, 12, 2);
    fx.embers(x, feet - 12, 10, '#ffe6a8', 30);
    this.w.burst(x, feet, 2, true, 'vfx-unshorn');
  }
  private clone(x: number, feet: number, face: number, foe: FoeLike) {
    let c = this.clones.find((o) => o.t < 0);
    if (!c) { c = { sprite: this.sprite.scene.add.sprite(0, 0, this.sprite.texture.key).setBlendMode(Phaser.BlendModes.ADD).setDepth(9.5), t: -1, foe: null, struck: false }; this.clones.push(c); }
    c.t = 0; c.foe = foe; c.struck = false;
    c.sprite.setTexture(this.sprite.texture.key, this.sprite.frame.name).setOrigin(this.sprite.originX, this.sprite.originY)
      .setPosition(x, feet).setFlipX(face < 0).setTint(0xffa040).setAlpha(0.8).setVisible(true);
  }
  /** The clones lunge, strike once (a third of a blow each) and burn away. */
  private stepClones(dt: number) {
    for (const c of this.clones) {
      if (c.t < 0) continue;
      c.t += dt;
      const f = c.foe;
      if (f && !c.struck && c.t >= 0.12) {
        c.struck = true;
        const dir = c.sprite.flipX ? -1 : 1;
        if (f.alive && !f.removed) {
          f.hit(Math.round(this.power() * 0.35), dir, 90, false, { poise: 12, kx: dir * 60, ky: -40 });
          this.w.burst(f.x - dir * 6, f.box.centerY, 0, false, 'vfx-unshorn');
          this.w.playEffect('punch', { x: f.x, pitch: 1.15, vol: 0.55 });
        }
        c.sprite.x += dir * 10;
      }
      c.sprite.setAlpha(Math.max(0, 0.8 - c.t * 2));
      if (c.t >= 0.4) { c.t = -1; c.foe = null; c.sprite.setVisible(false); }
    }
  }
  blinkSpotAt(x: number, feet: number, halfWidth: number, side = Math.sign(x - this.x) || this.face) {
    if (!this.lineOfSight(x, feet - 20)) return null;
    for (const sign of [side, -side]) for (const lift of [0, -16, -32]) {
      const tx = x + sign * (halfWidth + 20), ty = feet + lift;
      if (this.canPlace(tx, ty) && this.lineOfSight(tx, ty - 20)) return { x: tx, y: ty };
    }
    return null;
  }
  private blinkSpot(f: FoeLike) { return f.alive ? this.blinkSpotAt(f.x, f.box.bottom, f.box.width / 2) : null; }
  private target(range: number, ahead = false) {
    let best: FoeLike | null = null, dist = range;
    for (const f of this.w.foes()) {
      const phase = f as FoeLike & { fighting?: boolean; ward?: boolean };
      if (!f.alive || f.removed || phase.fighting === false || phase.ward || !this.lineOfSight(f.x, f.box.centerY)) continue;
      if (ahead && Math.sign(f.x - this.x) !== this.face && Math.abs(f.x - this.x) > 20) continue;
      const d = Math.hypot(f.x - this.x, (f.box.centerY - this.y) * 0.7);
      if (d < dist) { dist = d; best = f; }
    }
    return best;
  }
  canPhantom() {
    if (this.hero === 'barak') return false;
    if (!this.formed && (!this.w.save.flags.phantom || (this.recentHit <= 0 && this.phantomT <= 0) || (this.ce < 5 && this.w.save.level < 100))) return false;
    const f = this.phantomTargetForStep();
    return !!f && !!this.blinkSpot(f);
  }
  private phantomTargetForStep() {
    let best: FoeLike | null = null, score = Infinity;
    for (const f of this.w.foes()) {
      const phase = f as FoeLike & { fighting?: boolean; ward?: boolean };
      if (!f.alive || f.removed || phase.fighting === false || phase.ward || Math.abs(f.x - this.x) > 150 || Math.abs(f.box.bottom - this.feet) > 100 || !this.blinkSpot(f)) continue;
      const d = Math.abs(f.x - this.x) + (this.phantomStruck.has(f) ? 250 : 0) + (f === this.phantomLast ? 100 : 0);
      if (d < score) { score = d; best = f; }
    }
    return best;
  }
  startPhantom() {
    const f = this.phantomTargetForStep();
    const spot = f && this.blinkSpot(f);
    if (!f || !spot) return;
    if (this.w.save.level < 100 && !this.formed) this.w.save.ce -= 5;
    this.phantomTarget = f; this.phantomTo = spot; this.phantomLast = f;
    this.phantomN++; this.phantomT = 1; this.phantomStruck.add(f);
    this.state = 'phantom'; this.st = 0; this.body.setVelocity(0, 0);
    this.slash.setVisible(false);
    this.w.spark(this.x, this.y, 0xad9aff, 14);
  }
  private finishPhantom() {
    const f = this.phantomTarget, spot = this.phantomTo;
    if (!f || !f.alive || !spot || !this.canPlace(spot.x, spot.y)) { this.toFree(); return; }
    this.placeAt(spot.x, spot.y, Math.sign(f.x - spot.x) || this.face);
    this.w.spark(this.x, this.y, 0xffe6a8, 16);
    this.startMove({ ...this.moves.pstrike, dmg: this.moves.pstrike.dmg * (1 + Math.min(5, this.phantomN - 1) * 0.15) });
    if (this.phantomN === 3) this.w.toast('Judgment Cross ready · Strike');
  }
  private startCross() {
    this.w.save.ce -= 10;
    this.phantomN = 0; this.phantomT = 0; this.phantomStruck.clear();
    this.startMove(this.moves.cross);
    this.body.setVelocityY(-120);
    this.w.shake(0.01, 200);
  }

  /** The blade's reach this frame, in front of Elior. */
  private swimDash() {
    const w = this.water, dx = input.axisX, dy = input.axisY, len = Math.hypot(dx, dy);
    if (w.dashCd > 0) return;
    w.dirX = len < 0.2 ? this.face : dx / len; w.dirY = len < 0.2 ? 0 : dy / len;
    w.dashT = DASH_T; w.dashCd = 0.5; this.state = 'swim'; this.w.playEffect('dash');
  }
  private swim(dt: number) {
    const w = this.water, b = this.body, c = this.w.controls;
    b.setGravityY(0); let mx = input.axisX, my = input.axisY, len = Math.hypot(mx, my);
    if (len < 0.2) mx = my = 0; else if (len > 1) { mx /= len; my /= len; }
    if (mx) this.face = Math.sign(mx);
    if (w.dashT > 0) { w.dashT = Math.max(0, w.dashT - dt); const k = 0.45 + 0.55 * w.dashT / DASH_T; b.setVelocity(w.dirX * DASH_V * k + w.flowX, w.dirY * DASH_V * k + w.flowY); }
    else { const speed = SWIM_SPEED * Math.min(MAX_RUN, this.w.d.speed), rest = w.surface + FLOAT_DEPTH;
      const vy = (Math.abs(my) > 0.25 ? my * speed : w.air ? Phaser.Math.Clamp((rest - this.feet) * 3, -26, 80) : -26) + w.flowY;
      const approach = (n: number, target: number) => n + Phaser.Math.Clamp(target - n, -SWIM_ACCEL * dt, SWIM_ACCEL * dt);
      b.setVelocity(approach(b.velocity.x, mx * speed + w.flowX), approach(b.velocity.y, w.air && vy < 0 ? Math.max(vy, (rest - this.feet) * 4) : vy)); }
    if (my > 0.5) this.dropT = 0.1;
    if (c.pressed('jump')) { if (w.air && this.feet - (w.surface + FLOAT_DEPTH) < 12) { w.breachT = 0.4; w.swimming = false; this.state = 'free'; this.jumpBuf = 0; b.setVelocityY(-440); b.setGravityY(GRAV); this.airJumps = this.airJumpCount(); this.airDash = this.airDashes(); this.w.playEffect('splash'); }
      else if (w.strokeCd <= 0) { b.setVelocityY(-210); w.strokeCd = 0.28; this.w.playEffect('swimStroke'); } }
    if (c.pressed('dodge')) this.swimDash();
    else if (c.pressed('parry')) this.startParry();
    else if (this.hero === 'barak' && c.pressed('attack')) this.startBarak('jab1');
    else if (c.pressed('attack')) this.startMove({ ...this.moves.combo[0], dur: this.moves.combo[0].dur / 0.72, lunge: 0, ky: 0, launch: false });
    else if (['heavy', 'sub', 'heal', 'ultimate', 'transform', 'skill1', 'skill2', 'skill3'].some(a => c.pressed(a as import('./controls').Action)) && w.deniedT <= 0) { w.deniedT = 1.2; this.w.toast('Not under water. Swim, thrust, parry or dash-stroke.'); }
  }

  // ---------------------------------------------------------------- the Sundered Chains (game/chains.ts)

  /** The Chain button, or Down + Heavy on any device. Elior's alone, and not in the Unshorn's bare hands. */
  private chainPressed() {
    const c = this.w.controls;
    return (c.pressed('chain') || (c.pressed('heavy') && c.down('down'))) && this.canChain;
  }
  /** Are the chains in his hands? */
  get canChain() { return this.hero === 'elior' && !this.unshorn && !this.water.swimming && !this.dead && hasChains(this.w.save); }
  /** Whether a chain press would take a hook-ring now: no foe asks for it, or Up is held to say so. */
  chainFree() { return this.hookCd <= 0 && (this.w.controls.down('up') || !(this.foeInLash() || this.hookTarget(this.onGround ? HOOK_MIN : 60))); }
  /** Whether the lash already reaches a foe ahead (then there is nothing to hook). */
  private foeInLash() {
    for (const f of this.w.foes()) {
      if (!f.alive) continue;
      const dx = (f.x - this.x) * this.face;
      if (dx > -14 && dx < 122 && Math.abs(f.box.centerY - this.y) < 62) return true;
    }
    return false;
  }
  /** The foe a thrown blade would take: ahead, in the hook's reach, in a clear line. Holding Up prefers one above. */
  private hookTarget(min = HOOK_MIN) {
    const far = hookRange(this.w.save);
    let best: FoeLike | null = null, score = far + 1;
    const up = this.w.controls.down('up');
    for (const f of this.w.foes()) {
      const phase = f as FoeLike & { fighting?: boolean; ward?: boolean };
      if (!f.alive || f.removed || phase.fighting === false || phase.ward) continue;
      const dx = f.x - this.x, dy = f.box.centerY - this.y, d = Math.hypot(dx, dy);
      if (dx * this.face < 8 || d < min || d > far || !this.lineOfSight(f.x, f.box.centerY)) continue;
      const sc = d - (up && dy < -30 ? 140 : 0);
      if (sc < score) { score = sc; best = f; }
    }
    return best;
  }
  /** What a chain press does now (`from`: the swing or the lingering blow it follows). False if nothing started. */
  private chooseChain(from: string) {
    const L = CHAINS.lash, m = this.moves;
    if (Math.abs(this.w.controls.axis) <= 0.2) this.face = this.swingFacing();
    else this.face = Math.sign(this.w.controls.axis);
    // A ring in reach, and no foe to throw at (or Up held): the chain takes the ring.
    const ring = this.chainFree() ? this.w.waymarks?.aim() : null;
    if (ring) { this.startRing(ring); return true; }
    if (!this.onGround) {
      // Aloft: the hook if a foe is in its reach, else one wheel of fire a leap.
      const t = this.hookCd <= 0 ? this.hookTarget(60) : null;
      if (t) { this.startHook(t); return true; }
      if (this.airChain) return false;
      this.airChain = true; this.startMove(CHAINS.air);
      return true;
    }
    // A foe past the lash and inside the hook's reach: throw.
    if (this.hookCd <= 0 && !this.foeInLash()) { const t = this.hookTarget(); if (t) { this.startHook(t); return true; } }
    if (from === L[0].id) this.startMove(L[1]);
    else if (from === L[1].id) this.startMove(L[2]);
    else if (from === L[2].id || from === m.combo[2].id || from === m.extra.id) this.startMove(CHAINS.cyclone);
    else this.startMove(L[0]);
    return true;
  }
  /** A chain's blow sets its foe burning. */
  private kindle(f: FoeLike) {
    const e = (f as FoeLike & { e?: { burn: number; burnDps: number } }).e;
    const k = chainBurn(this.w.save);
    if (e) { e.burn = Math.max(e.burn, k.secs); e.burnDps = Math.max(e.burnDps, this.power() * k.share); }
    this.w.spark(f.x, f.box.centerY, 0xff8a3a, 4);
  }
  private startHook(f: FoeLike) {
    const h = this.hook, b = this.body;
    this.state = 'hook'; this.st = 0; this.hookCd = HOOK_CD;
    this.face = Math.sign(f.x - this.x) || this.face;
    this.ring = null;
    h.f = f; h.phase = 'throw'; h.cx = this.x + this.face * 9; h.cy = this.feet - 31;
    h.T = Phaser.Math.Clamp(Math.hypot(f.x - this.x, f.box.centerY - this.y) / HOOK_SPEED, 0.07, 0.28);
    this.queued = this.heavyQueued = this.chainQueued = false;
    this.linger = '';
    this.slash.setVisible(false);
    b.setVelocity(b.velocity.x * 0.3, Math.min(0, b.velocity.y * 0.3));
    this.w.playEffect('chainThrow');
    this.noteStyle('hook');
  }
  /** The blade flies, bites, and then a light foe comes to him or the chain carries him to a heavy one. */
  private updateHook() {
    const h = this.hook, f = h.f, b = this.body;
    if (!f || !f.alive || f.removed) { this.endHook(false); return; }
    const tx = f.x, ty = f.box.centerY;
    if (h.phase === 'throw') {
      b.setVelocity(b.velocity.x * 0.8, 0);
      const u = Math.min(1, this.st / h.T), hx = this.x + this.face * 9, hy = this.feet - 31;
      h.cx = hx + (tx - hx) * u; h.cy = hy + (ty - hy) * u;
      if (u >= 1) this.hookBite(f);
      return;
    }
    h.cx = tx; h.cy = ty;
    if (h.phase === 'yank') {
      b.setVelocity(b.velocity.x * 0.8, 0);
      const e = (f as FoeLike & { e?: { x: number; body: { vx: number } } }).e, want = this.x + this.face * 34;
      if (!e || this.st >= 0.3 || Math.abs(f.x - want) < 12) { if (e) e.body.vx *= 0.15; this.endHook(true); return; }
      e.body.vx = Math.sign(want - e.x) * 640;
      return;
    }
    // Carried in: straight along the chain to just short of the foe, then the strike.
    const gx = tx - this.face * 30, dx = gx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    if (d < 30 || this.st > 0.6 || (this.st > 0.08 && (b.blocked.left || b.blocked.right || b.blocked.up))) {
      b.setVelocity(this.face * 110, -130);
      h.f = null;
      this.airDash = this.airDashes(); this.wingsAgain();
      this.startMove(this.onGround ? CHAINS.arrive : CHAINS.arriveAir);
      return;
    }
    b.setVelocity((dx / d) * PULL_SPEED, (dy / d) * PULL_SPEED);
  }
  private hookBite(f: FoeLike) {
    const h = this.hook, dmg = Math.round(this.power() * this.counterMult * HOOK_DMG * Phaser.Math.FloatBetween(0.95, 1.05)), before = f.hp;
    if (!f.hit(dmg, this.face, 0.3, false, { poise: 40, stun: 0.6, noKnock: true, tag: 'chain', cracks: true })) { this.endHook(false); return; }
    this.kindle(f);
    dayCount(this.w.save, 'chain_hooks');
    haptic('hit');
    this.w.heroHit(f, before !== undefined && f.hp !== undefined ? Math.max(0, before - f.hp) : dmg, true, false, true, { el: 'fire' });
    this.w.hitstop(STOP.heavy);
    this.w.burst(h.cx, h.cy, 2);
    this.w.flashLight?.(h.cx, h.cy, 120, '#ff9a3c', 0.35);
    this.w.playEffect('chainBite', { x: h.cx });
    this.recentHit = 0.65; this.comboHits++; this.comboT = 1.7;
    if (!f.alive) { this.endHook(false); return; }
    // Light foes come to him. Bosses, elites and the heavy carry him to them; so does holding Up.
    const e = (f as FoeLike & { e?: { isBoss: boolean; heavyBody: boolean; elite?: string | null; body: { vy: number } } }).e;
    const carry = !e || e.isBoss || e.heavyBody || !!e.elite || this.w.controls.down('up');
    this.st = 0;
    if (carry) { h.phase = 'fly'; this.untouchable = Math.max(this.untouchable, 0.3); }
    else { h.phase = 'yank'; e.body.vy = Math.min(e.body.vy, -110); }
  }
  /** `won`: the foe is at his feet, and the next blow lands half again harder (the swap's own reward). */
  private endHook(won: boolean) {
    this.hook.f = null;
    if (won) this.swapStrikeT = Math.max(this.swapStrikeT, 0.9);
    this.toFree();
  }

  // ---------------------------------------------------------------- the hook-ring (game/waymarks.ts)

  private startRing(r: Ring) {
    const h = this.hook, b = this.body;
    this.state = 'hook'; this.st = 0; this.hookCd = HOOK_CD;
    this.face = Math.sign(r.x - this.x) || this.face;
    this.ring = r;
    h.f = null; h.phase = 'throw'; h.cx = this.x + this.face * 9; h.cy = this.feet - 31;
    h.T = Phaser.Math.Clamp(Math.hypot(r.x - this.x, r.y - this.y) / HOOK_SPEED, 0.07, 0.28);
    this.queued = this.heavyQueued = this.chainQueued = false;
    this.jumpBuf = 0; this.linger = '';
    this.slash.setVisible(false);
    b.setVelocity(b.velocity.x * 0.3, Math.min(0, b.velocity.y * 0.3));
    this.w.playEffect('chainThrow');
  }
  /**
   * The blade flies to the ring and bites; the chain reels him up under it, then he swings over the footing and is let
   * down onto it. He moves by his body's own velocity, so walls and floors stop him as ever; anything in the way too
   * long, a blow, a door, a switch, or Jump or Dodge lets go, and he falls free with his air dash and jump whole.
   */
  private updateRing(dt: number) {
    const r = this.ring!, h = this.hook, b = this.body, c = this.w.controls;
    if (!this.canChain) { this.dropRing(); return; }
    if (h.phase === 'throw') {
      b.setVelocity(b.velocity.x * 0.8, 0);
      const u = Math.min(1, this.st / h.T), hx = this.x + this.face * 9, hy = this.feet - 31;
      h.cx = hx + (r.x - hx) * u; h.cy = hy + (r.y - hy) * u;
      if (u < 1) return;
      h.phase = 'reel'; this.st = 0;
      this.w.playEffect('chainBite', { x: r.x });
      this.w.spark(r.x, r.y, 0xffd27a, 8);
      this.w.flashLight?.(r.x, r.y, 110, '#ffc65a', 0.35);
      haptic('hit');
      return;
    }
    h.cx = r.x; h.cy = r.y;
    if (c.pressed('jump')) { this.dropRing(); this.jumpBuf = 0; b.setVelocity(this.face * 90, -JUMP_V * 0.6); return; }
    if (c.pressed('dodge')) { this.dropRing(); this.defence(); return; }
    if (h.phase === 'reel') {
      const dx = r.x - this.x, dy = r.hang - this.feet, d = Math.hypot(dx, dy);
      if (d < 9) { h.phase = 'set'; this.st = 0; return; }
      if (this.st > 0.9) { this.dropRing(); return; }
      // Fast along the chain, easing in at the end of it; never past the ring in one frame.
      const v = Math.min(PULL_SPEED, 90 + d * 13, d / Math.max(dt, 1 / 120));
      b.setVelocity((dx / d) * v, (dy / d) * v);
      return;
    }
    // Over the footing: across at the height the ring holds him, then let down.
    const dx = r.landX - this.x;
    if (Math.abs(dx) > 5) this.face = Math.sign(dx);
    if (Math.abs(dx) < 5 || this.st > 0.7) {
      const there = Math.abs(dx) < 5;
      this.dropRing();
      b.setVelocity(there ? 0 : b.velocity.x * 0.3, 60);
      if (there) { this.w.waymarks!.tally.rings++; this.w.waymarks!.tally.let--; }
      return;
    }
    b.setVelocity(Math.sign(dx) * Math.min(330, 60 + Math.abs(dx) * 12), Phaser.Math.Clamp((r.hang - this.feet) * 12, -200, 200));
  }
  /** Let go of the ring, wherever he is on it. */
  dropRing() {
    if (!this.ring) return;
    this.ring = null;
    this.w.waymarks!.tally.let++;
    this.hookCd = 0.35;
    this.airDash = this.airDashes(); this.airJumps = this.airJumpCount();
    if (this.state === 'hook') this.toFree();
  }

  private blade() {
    // A chain's reach is its own: the sword's family does not stretch it.
    const a = this.atk, reach = isChainMove(a.id) ? a.box.w : a.box.w * (this.w.d.family === 'spear' ? 1 : this.moves.reach) + (a.heavy ? 30 : 0);
    const x = this.face > 0 ? this.x + a.box.x : this.x - a.box.x - reach;
    return new Phaser.Geom.Rectangle(x, this.feet + a.box.y, reach, a.box.h);
  }

  /** Returns whether any blow landed. */
  private strike() {
    let landed = false, waved = false;
    const box = this.blade();
    this.w.strikeLamps({ x: box.x, y: box.y, w: box.width, h: box.height });
    for (const f of this.w.foes()) {
      if (!f.alive || this.hitDone.has(f) || !Phaser.Geom.Rectangle.Overlaps(box, f.box)) continue;
      this.hitDone.add(f);
      const counter = this.counterT > 0;
      const ps = this.w.save, d = this.w.d, crit = counter || this.psalmCrits > 0 || Math.random() < d.crit;
      let dmg = this.power() * this.counterMult * this.atk.dmg * this.atkMult * (this.atk.heavy ? d.heavyMult : 1) * Phaser.Math.FloatBetween(0.92, 1.08);
      if (crit) dmg *= d.critDmg;
      // The Psalm of the Hunt: a parried foe takes half again as much for a while.
      const marked = (f as { e?: { psalmMarkT?: number } }).e ?? (f as { psalmMarkT?: number });
      if ((marked.psalmMarkT ?? 0) > this.clock) dmg *= 1.5;
      // The Armor of Light sears into what the blade touches, rather than sending a wave down the room.
      if (this.armorLight > 0) dmg *= 1.4;
      // Arriving from a swap: the first blow carries the momentum.
      const swap = this.swapStrikeT > 0 ? 1.5 : 1;
      const force = this.atk.force * this.atkMult * (counter ? 1.5 : 1) * swap;
      // What weighs as a heavy blow on stone skin (`cracks`) and on a chilled foe (`breaks`): a heavy one, one that breaks
      // a guard, a combo's last, a plunge and its slam.
      const id = this.atk.id, ender = this.atk.finisher || this.combo === 2 || id === 'storm' || id === 'comet';
      const weighty = ender || !!this.atk.heavy || !!this.atk.guardBreak || this.state === 'plunge' || id === 'cross';
      const beforeHp = f.hp;
      if (f.hit(Math.round(dmg * swap), this.face, force, crit, { poise: this.atk.poise * this.atkMult * this.w.d.heavyPoiseMult * (this.atk.heavy && wears(ps, 'broken_idol') ? 1.4 : 1), kx: this.atk.kx * this.face, ky: this.atk.ky, launch: this.atk.launch, heavy: this.atk.heavy, guardBreak: this.atk.guardBreak, cracks: weighty, tag: isChainMove(this.atk.id) ? 'chain' : undefined })) {
        haptic('hit');
        landed = true;
        const dealt = beforeHp !== undefined && f.hp !== undefined ? Math.max(0, beforeHp - f.hp) : Math.round(dmg * swap);
        // The chains are fire, on a wet foe as on any.
        this.w.heroHit(f, dealt, !!this.atk.heavy, crit, true, { breaks: weighty, el: isChainMove(id) ? 'fire' : undefined });
        if (this.armorLight > 0) this.w.spark(f.x, f.box.centerY, 0xffe6a8, 6);
        this.counterT = 0;
        this.swapStrikeT = 0;
        if (crit && this.psalmCrits > 0) this.psalmCrits--;
        if (crit && wears(ps, 'balance')) this.w.save.ce = Math.min(this.maxCe, this.w.save.ce + 6);
        // The Psalm of the Swarm: a combo's third blow strikes the same foe twice, the light following the blade in.
        if (this.combo === 2 && !waved && wears(ps, 'swarm')) {
          waved = true;
          if (f.alive && !f.removed) { f.hit(Math.round(dmg * 0.8), this.face, 0, false, { poise: 10 }); this.w.burst(f.x, f.box.centerY, 1); }
        }
        this.recentHit = 0.65;
        this.noteStyle(this.atk.id);
        this.comboHits++; this.comboT = 1.7;
        this.w.save.bestCombo = Math.max(this.w.save.bestCombo ?? 0, this.comboHits);
        if (this.w.save.flags.relic_taken || !this.powers?.L.storyEnabled) this.w.save.ce = Math.min(this.maxCe, this.w.save.ce + CE_HIT * (1 + skillRank(this.w.save, 'l_radiance') * 0.3));
        if (this.atk.hang && !this.onGround) this.body.setVelocityY(Math.min(this.body.velocity.y, this.atk.hang));
        if (this.w.d.lifesteal) this.hp = Math.min(this.maxHp, this.hp + dmg * swap * this.w.d.lifesteal);
        this.w.hitstop(crit ? STOP.crit : this.atk.heavy ? STOP.heavy : this.combo === 2 ? STOP.ender : STOP.light);
        // The chain's last blow lands with weight: Judgment Cross and the third Phantom strike always,
        // a combo finisher when it fells its foe. Ordinary hits stay steady.
        if (id === 'cross' || (id === 'pstrike' && this.phantomN >= 3) || (ender && !f.alive)) this.w.finale(f.x, f.box.centerY, id === 'cross' ? 1.4 : id === 'pstrike' ? 0.8 : 1);
        this.w.legends?.onHit(f, { crit, heavy: !!this.atk.heavy, ender });
        if (this.unshorn) this.punchImpact(f, crit, ender || !!this.atk.heavy);
        if (isChainMove(id)) this.kindle(f);
      }
    }
    return landed;
  }

  /** The smear stands for the instant the blow lands; the body goes long and low into it. `u` is how far through the attack. */
  private drawSmear(u: number) {
    const at = this.state === 'attack' ? u - this.atk.hit[0] : this.state === 'bow' && this.bow.dagger ? this.bow.daggerU - 0.42 : this.state === 'lightning' && this.arcReleased ? this.st - BARAK_MOVES[this.barakMove].impact : -1;
    const on = at >= -0.06 && at <= 0.14 && !this.dead && this.sprite.visible;
    if (on && !this.smearing) this.sqV -= this.state === 'attack' && this.atk.heavy ? 2.4 : 1.4;
    this.smearing = on;
    const s = this.sprite, m = this.smear, show = on && settings.quality !== 'low' && !settings.reduceFlashes;
    if (m.visible !== show) m.setVisible(show);
    if (!show) return;
    m.setTexture(s.texture.key, s.frame.name).setOrigin(s.originX, s.originY).setFlipX(s.flipX).setAngle(s.angle)
      .setPosition(s.x - this.face * 7, s.y).setScale(s.scaleX * 1.22, s.scaleY * 0.98).setTint(blowTint(this.state === 'attack' ? weaponElement() : null, this.hero)).setAlpha(0.3 * (1 - Math.max(0, at) / 0.2));
  }

  /**
   * Every one of the Unshorn's blows lands with its weight: a longer hold, the burst where the fist meets, dust off the
   * foe's feet and a deep thump; the heavier blows shake the frame and boom. No ring or wave rides a punch.
   */
  private punchImpact(f: FoeLike, crit: boolean, big: boolean) {
    const x = this.face > 0 ? f.box.left + 2 : f.box.right - 2, y = f.box.centerY - 4;
    this.w.hitstop(big ? 0.11 : crit ? 0.08 : 0.055);
    // The impact frame: every heavy blow, crit and combo ender; quick jabs at most one in 0.18 s, so a chain never strobes.
    if (big || crit || this.clock - this.impactFrameAt >= 0.18) { this.impactFrameAt = this.clock; this.w.impactFrame(x, y, big || crit); }
    this.w.burst(x, y, big || crit ? 1 : 0, big, 'vfx-unshorn');
    if (big) this.w.burst(f.x, f.box.bottom, 2, true, 'vfx-unshorn');
    if (this.atk.id === 'urise' || this.atk.id === 'ucomet') this.w.burst(x, f.box.bottom, 3, true, 'vfx-unshorn');
    fx.dust(f.x, f.box.bottom, big ? 10 : 4, big ? 2 : 1);
    this.w.flashLight?.(x, y, big ? 130 : 70, '#ffb347', big ? 0.25 : 0.12);
    // The weight is in the sound: a deep thump on every fist, lower and doubled for the heavy blows.
    this.w.playEffect('punch', { x, pitch: big ? 0.72 : 0.9 + Math.random() * 0.12, vol: big ? 1 : 0.9 });
    if (big) { this.w.playEffect('punch', { x, pitch: 0.55, vol: 0.8 }); this.w.playEffect('bossSlam', { x, vol: 0.35, pitch: 1.2 }); this.w.shake(0.01, 140); input.rumble(0.9, 0.7, 120); }
    else input.rumble(0.45, 0.3, 50);
  }

  /**
   * Take a blow. A perfect parry turns it aside and staggers a melee attacker;
   * a raised guard (or the Shield of Faith) blocks most of it. Returns whether
   * any of it landed.
   */
  hurt(h: Blow) {
    if (this.state === 'dead') return false;
    if (!h.hazard && !this.vulnerable && this.shieldT <= 0) { this.evaded(); return false; }
    const facing = h.dir === 0 || Math.sign(h.dir) !== this.face;
    if (!h.hazard && this.shieldT > 0) {
      h.src?.parried();
      this.w.spark(this.x + this.face * 10, this.y, 0x9fd8ff, 8);
      return false;
    }
    if (!h.hazard && !h.unblockable && this.parryT > 0 && facing) {
      this.parryT = 0;
      this.counterT = this.combatStyle === 'sentinel' ? 1.05 : 0.75;
      this.noteStyle('perfect_parry');
      if (this.hero === 'barak') {
        this.counterFlashUntil = this.clock + 0.16;
        stormHit(this.w, this, 'guard', new Set());
      }
      this.w.save.ce = Math.min(this.maxCe, this.w.save.ce + (skillRank(this.w.save, 'g_timing') ? 12 : CE_PARRY));
      h.src?.parried();
      this.w.spark(this.x + this.face * 10, this.y - 6, 0xfff6dc, 16);
      this.w.burst(this.x + this.face * 10, this.y - 6, 3);
      this.w.floatText(this.x, this.body.top - 10, 'PARRY', '#fff1c4');
      this.powers?.onParry();
      this.w.legends?.onParry();
      if (this.w.d.parryHeal) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.w.d.parryHeal);
      // Psalms: the Furnace heals, the Hunt marks the attacker, the Refiner readies three critical blows.
      const ps = this.w.save;
      if (wears(ps, 'furnace')) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.08);
      if (wears(ps, 'hunt') && h.src) ((h.src.ent ?? h.src) as { psalmMarkT?: number }).psalmMarkT = this.clock + 4;
      if (wears(ps, 'refiner')) this.psalmCrits = 3;
      if (this.w.d.sets.vigil >= 3 && this.vigilParryCd <= 0) { this.vigilParryCd = 3; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.05); this.w.save.ce = Math.min(this.maxCe, this.w.save.ce + 8); }
      valorTrack.parry(); dayCount(this.w.save, 'parries'); haptic('parry'); input.rumble(0.7, 0.5, 150);
      this.w.playEffect('parryPerfect');
      this.w.hitstop(STOP.parry);
      return false;
    }
    // The original's armour: damage reduction from Endurance and gear (half of it against hazards).
    const dr = this.w.d.dr * (h.hazard ? 0.5 : 1);
    const protection = h.hazard ? 1 : (this.armorLight > 0 ? 0.6 : 1) * (this.formT > 0 ? 0.45 : this.mantleT > 0 ? 0.5 : 1) * (this.powers?.guardAura ?? 1);
    const dmgBeforeGuard = h.dmg * runBlessings.incoming * (1 - dr) * protection;
    let dmg = dmgBeforeGuard;
    if (!h.hazard && !h.unblockable && (this.state === 'block' || this.state === 'parry') && facing) {
      dmg = Math.max(1, Math.round(dmg * (this.combatStyle === 'sentinel' ? 0.2 : 0.25)));
      this.hp = Math.max(this.deathless ? 1 : 0, this.hp - dmg); this.sinceHurt = 0; if (this.hp <= 0) this.die();
      this.w.floatText(this.x, this.body.top - 6, String(dmg), '#e8c8a0');
      this.w.spark(this.x + this.face * 8, this.y - 4, 0xffe6a8, 6);
      this.w.playEffect('block', { x: this.x }); haptic('hit'); input.rumble(0.25, 0.1, 60);
      this.w.hitstop(STOP.guard);
      this.body.setVelocityX(-this.face * 80);
      return true;
    }
    dmg = Math.max(1, Math.round(dmg));
    if (!h.hazard) dmg = this.w.foeBlow?.(dmg) ?? dmg;
    valorTrack.hurt(); haptic('hurt'); input.rumble(0.5, 0.2, 120);
    this.styleMeter.hurt();
    this.bow.cancel(); this.flame.cancel(); this.dropRing();
    // The world stops on the blow: the chain he hung by must not stay drawn through it.
    this.chainFx.hide();
    this.w.playEffect('hurt');
    const before = this.hp;
    this.hp = Math.max(this.deathless ? 1 : 0, this.hp - dmg);
    // Swift: a foe's blow (not a hazard's, not one turned by the guard) can be won back by striking.
    if (!h.hazard) this.rally.wound(before - this.hp);
    this.sinceHurt = 0;
    this.w.floatText(this.x, this.body.top - 6, String(dmg), '#ff6a6a');
    if (!h.hazard) {
      // The blow is felt: the world catches on it for a moment, and he reddens where the foe's steel met him.
      const from = -(h.dir || -this.face);
      this.w.hitstop(dmg >= this.maxHp * 0.15 ? STOP.struck : STOP.hurt);
      this.w.spark(this.x + from * 8, this.y - 4, 0xff9a8a, 8);
      this.struckT = 0.1;
    }
    this.invuln = 0.9;
    this.slash.setVisible(false);
    const dir = h.dir || -this.face;
    if (this.hp <= 0 && this.w.turnFall?.()) return true;
    if (this.hp <= 0) {
      this.rally.clear();
      this.w.playEffect('death');
      this.state = 'dead';
      this.st = 0;
      this.body.setVelocity(dir * 120, -200);
      return true;
    }
    if (this.lion > 0 || this.mantleT > 0 || this.formT > 0) return true;
    this.state = 'hurt';
    this.st = 0;
    this.hurtDir = dir;
    this.body.setVelocity(dir * 170, -170);
    return true;
  }

  heal() {
    this.maxHp = this.w.d.maxHp;
    this.maxCe = this.w.d.maxCe;
    this.hp = this.maxHp;
    this.rally.clear();
  }

  /** Swift: a blow landed for `damage` wins back some of the health a foe took (World.heroHit). */
  rallyHit(damage: number) {
    if (this.dead) return;
    // The first blow landed spends a Close Call's counter. A higher style rank wins back more (style.ts).
    this.closeCallT = 0;
    const g = this.rally.win(damage, this.maxHp, this.maxHp - this.hp, rallyPay(this.styleMeter.rank));
    if (g > 0) this.hp = Math.min(this.maxHp, this.hp + g);
  }

  /** Swift: in the air against a wall whose top is just above the feet, step up onto it. */
  private vault(dir: number) {
    const b = this.body, feet = this.feet;
    const tx = Math.floor((dir > 0 ? b.right + 2 : b.left - 2) / TILE);
    for (let r = Math.floor((feet - SWIFT.vault) / TILE); r <= Math.floor((feet - 1) / TILE); r++) {
      const top = r * TILE;
      if (top >= feet || feet - top > SWIFT.vault) continue;
      if (!isSolid(this.w.tileAt(tx, r)) || isSolid(this.w.tileAt(tx, r - 1))) continue;
      const x = dir > 0 ? tx * TILE + 8 : (tx + 1) * TILE - 8;
      if (!this.canPlace(x, top)) continue;
      this.placeAt(x, top, dir);
      this.body.setVelocityX(dir * RUN * 0.8);
      this.vaults++;
      return true;
    }
    return false;
  }

  /** His move as a clip of the skeleton's and how far through it he is, for the third form. */
  private barakClip(clip: string): [string, number?] {
    if (this.dead) return [clip];
    if (this.state === 'bolt') return this.boltI < 0 ? ['invoke', Math.min(0.9, this.st / 0.5)] : [['rush', 'jab', 'b2', 'spear'][this.boltI % 4], this.st < 0.06 ? 0.45 : 0.62];
    if (this.state === 'lightning') {
      const m = BARAK_MOVES[this.barakMove], u = this.st < m.impact ? 0.42 * this.st / Math.max(1e-3, m.impact) : 0.42 + 0.58 * (this.st - m.impact) / Math.max(1e-3, m.end - m.impact);
      if (this.barakMove === 'drop') return this.dropLanded ? ['clap', 0.5 + this.st] : ['plunge', 0.5];
      const c = ({ jab1: 'jab', jab2: 'b2', burst: 'rush', volt: 'sky', flashjab: 'spear', palm: 'jab', chain: 'cast', thunderhead: 'cast' } as Record<string, string>)[this.barakMove] ?? 'jab';
      return [c, u];
    }
    if (this.state === 'storm') return [{ piercing_current: 'rush', thunderclap: 'clap', forked_spear: 'spear', skybreaker: 'sky' }[this.stormMove], Math.min(0.99, this.st / (this.stormMove === 'skybreaker' ? 0.92 : 0.5))];
    return [clip];
  }

  /** Seconds he still shows red from a blow. */
  private struckT = 0;
  /** Which way the last blow threw the hero. */
  private hurtDir = 0;
  private barakPose(clip: string, progress: number) {
    // The Risen Storm is drawn on the skeleton (fighterRig.ts), on its fist clips.
    if (this.risen) { const key = risenAtlas(this.w.sc, 'barak'), c: [string, number?] = this.state === 'transform' ? ['invoke', this.powers?.transformProgress] : this.barakClip(clip); return { key, frame: actionFrame(this.w.sc, key, risenClip(c[0]), Math.min(0.999, Math.max(0, c[1] ?? progress))) }; }
    const base = this.mantleT > 0 ? 'barak-beast' : 'barak';
    const phase = (u: number) => Math.floor(Phaser.Math.Clamp(u, 0, 0.999) * 4);
    const action = (row: number, frame: number) => ({ key: base + '-moves', frame: row * 4 + frame });
    if (!this.dead) {
      switch (this.state) {
        case 'transform':
          // From the Beast into the third form he gathers as the Beast; from his own shape, the shift.
          if (this.powers?.ascending && this.mantleT > 0) return action(7, Math.min(2, phase(this.powers.transformProgress * 1.5)));
          return { key: 'barak-shift', frame: phase(this.powers?.transformProgress ?? progress) };
        case 'bolt': {
          // On each foe: the rush, the jab, the chain and the spear in turn, struck then recovering; at the Storm
          // Chain's end, the Skybreaker's call.
          if (this.boltI < 0) return this.boltKind === 'storm' || this.boltKind === 'descent' ? action(7, this.st < 0.16 ? 2 : 3) : action(5, this.st < 0.08 ? 2 : 3);
          return action([4, 0, 1, 6][this.boltI % 4], this.st < 0.06 ? 2 : 3);
        }
        case 'lightning': {
          const m = BARAK_MOVES[this.barakMove];
          // The Thunder Drop: the dash pose diving, the Thunderclap's ring where he lands.
          if (this.barakMove === 'drop') return this.dropLanded ? action(5, this.st < 0.1 ? 2 : 3) : action(3, 2);
          // Gathering the Thunderhead: hands drawn back, flickering as it builds.
          if (this.barakMove === 'chain' && !this.arcReleased && this.barakCharge > 0) return action(1, this.barakCharge >= this.thunderheadT && Math.floor(this.clock * 20) % 2 ? 2 : 1);
          // Wind-up (frames 0–1) to the impact, then the strike and the recovery (2–3); the second jab starts mid-swing.
          const start = this.barakMove === 'jab2' ? 0.25 : 0;
          const u = this.st < m.impact ? start + (0.5 - start) * this.st / Math.max(1e-3, m.impact) : 0.5 + (this.st - m.impact) / Math.max(1e-3, m.end - m.impact) / 2;
          return action(m.row, phase(u));
        }
        case 'hurt': return action(0, 1);
        case 'block':
        case 'parry':
          if (this.clock < this.counterFlashUntil) return action(2, this.counterFlashUntil - this.clock > 0.08 ? 2 : 3);
          return action(2, this.state === 'block' || this.st >= 0.06 ? 1 : 0);
        case 'airdash':
        case 'dodge':
          return action(3, phase(progress));
        case 'storm': {
          const row = { piercing_current: 4, thunderclap: 5, forked_spear: 6, skybreaker: 7 }[this.stormMove];
          if (this.stormMove === 'skybreaker') {
            if (this.st >= 0.74) return action(row, 3);
            if (this.st >= 0.14) return action(row, (this.st - 0.14) % 0.23 < 0.12 ? 2 : 1);
          }
          const impact = this.stormMove === 'piercing_current' ? 0.12 : 0.14;
          return action(row, this.st < impact ? phase(this.st / impact / 2) : this.st < 0.34 ? 2 : 3);
        }
      }
    }
    return { key: base, frame: barakFrame(clip, progress) };
  }

  /** Pick the sheet frame and place the sprite, blade arc and auras on the body. */
  private draw(dt = 0) {
    this.wingBeat.update(dt, this.x, this.feet);
    const b = this.body;
    const vx = Math.abs(b.velocity.x);
    const ground=this.onGround;
    // Coasting out of a lunge is not a stride: run only on real speed or a held direction.
    // A frame the bodies did not step on (or a hit-stop) is not a halt: only standing still a moment ends the stride.
    const travel=Math.abs(this.x-this.visualX);
    // A jump past what the speed could cover in this frame's steps is a placement, not a stride. The bodies step the
    // whole of a slow frame while dt is capped at 1/30 s, so a long frame at full speed is still a stride.
    const pw=this.w.sc.physics?.world,stepped=pw?pw.stepsLastFrame/pw.fps:0;
    if(travel>.02&&travel<Math.max(24,vx*Math.max(dt,stepped)*2))this.stillT=0;else this.stillT+=dt;
    const moving=this.stillT<.04&&(vx>18||Math.abs(this.w.controls.axis)>.2);
    this.visualX=this.x;
    if(ground&&!this.wasGrounded&&this.lastVy>80&&!this.water.swimming){this.landT=.14;this.sqV-=Math.min(5,this.lastVy/110);const v=Math.min(1,this.lastVy/420);this.w.playEffect('land',{vol:.35+v*.5,pitch:1.1-v*.25});this.tread(.4+v*.4);}
    else this.landT=Math.max(0,this.landT-dt);
    // Leaving the ground stretches; a dodge or dash stretches long and low.
    if(!ground&&this.wasGrounded&&b.velocity.y<-120)this.sqV+=3.2;
    if((this.state==='dodge'||this.state==='airdash')&&this.st<dt*1.5)this.sqV-=2.4;
    this.wasGrounded=ground;this.lastVy=b.velocity.y;
    if(ground&&moving&&this.state==='free'){const was=this.stride;this.stride=(this.stride+travel/64)%1;
      // The feet come down a quarter and three quarters through the cycle, as they are drawn.
      if(!this.water.swimming&&Math.floor(was*2+.5)%2!==Math.floor(this.stride*2+.5)%2)this.tread(.5);}
    const form = !this.dead && this.unshorn, risen = !this.dead && this.risen;
    const mantle = !this.dead && !form && !risen && (this.mantleT > 0 || this.state === 'transform');
    let clip='idle',uArt=0;
    if(this.dead){clip='death';uArt=this.st/1.2;}
    else if(this.state==='hurt'){clip='hurt';uArt=this.st/.3;}
    else if(this.hero==='tirzah'&&this.bow.stabT>0){clip='dagger2';uArt=.3+(1-this.bow.stabT/STAB_T)*.7;}
    else if(this.state==='storm') clip=this.stormMove === 'piercing_current' ? (this.st < .12 ? 'parry' : 'jab') : 'arc';
    else if(this.state==='lightning') clip=BARAK_MOVES[this.barakMove].kind === 'chain' ? 'arc' : 'jab';
    else if(this.state==='flame'){clip=this.flame.clip;uArt=this.flame.u;}
    else if(this.state==='bow'&&this.bow.dagger){clip=`dagger${this.bow.dagger}`;uArt=this.bow.daggerU;}
    else if(this.state==='bow'){clip=this.bow.drawing?'bowDraw':'bowRelease';uArt=this.bow.drawing?this.bow.charge/.55:1-this.bow.recovery/.28;}
    else if(this.state==='hook'){const ph=this.hook.phase;clip=ph==='throw'?'chhook':ph==='yank'?'chhaul':'chfly';uArt=ph==='throw'?this.st/this.hook.T:this.st/.3;}
    else if(this.state==='attack'||this.state==='plunge'){clip=this.hero==='tirzah'?'cast':this.atk.clip;uArt=this.st/this.atk.t;}
    else if(this.state==='dodge'){clip='roll';uArt=this.st/DODGE_T;}
    else if(this.state==='airdash'||this.state==='phantom'){clip='airdash';uArt=this.st/.2;}
    else if(this.state==='charge'){clip='charge';uArt=Math.min(1,this.st/.22);}
    else if(this.state==='parry'||this.state==='block'){clip=this.state;uArt=this.state==='block'?1:this.st/.3;}
    else if(this.state==='heal'||this.state==='cast'){clip=this.state;uArt=this.st/(clip==='heal'?.9:.3);}
    else if(this.state==='transform'||this.state==='execute'||this.state==='scripted')clip=this.state==='transform'?'invoke':this.powers?.clip||'invoke';
    else if(this.water.swimming)clip=vx>20||Math.abs(b.velocity.y)>20?'swim':'idle';
    else if(!ground||b.velocity.y<0)clip=b.velocity.y<0?'jump':'fall';
    else if(this.landT>0){clip='land';uArt=1-this.landT/.14;}
    else if(moving){
      // Reversing at speed is a planted foot, not a stride run backwards.
      const ax=this.w.controls.axis;
      // The turn is over in a few frames of speed, so the pose is held a moment longer: long enough to read.
      if(this.state==='free'&&ground&&this.hero!=='barak'&&Math.abs(ax)>.2&&ax*b.velocity.x<0&&vx>45)this.skidT=SKID_T;
      else if(Math.abs(ax)<=.2||ax*this.face<0||!ground||this.state!=='free')this.skidT=0;
      if(this.skidT>0){clip='skid';uArt=1-this.skidT/SKID_T;this.skidT-=dt;}
      else{clip='run';if(this.visualClip==='idle')this.stride=0;uArt=this.stride;}
    }
    if(clip!==this.visualClip){
      // What it grew out of: a swing left before it recovered, the gathered charge, the stance (for the first stride).
      const was=this.visualClip;
      this.linkFrom=was==='charge'||was==='idle'||this.visualU<LINK_FROM_U?was:'';
      if(was==='run')this.settleQ=Math.floor(this.stride*RUN_PHASES)%RUN_PHASES;
      this.visualClip=clip;this.visualTime=0;
    }
    else{this.visualTime+=dt;if(this.visualTime>LINK_T)this.linkFrom='';}
    if(clip==='idle')uArt=(this.visualTime/3)%1;
    else if(clip==='swim')uArt=(this.visualTime/1.1)%1;
    else if(clip==='jump'||clip==='fall')uArt=this.visualTime/(clip==='jump'?.25:.35);
    else if(this.state==='transform'||this.state==='execute'||this.state==='scripted')uArt=this.state==='transform'?this.powers?.transformProgress??0:this.powers?.clipProgress??0;
    this.visualU=uArt;
    const hero = this.hero;
    const pose = hero === 'barak' ? this.barakPose(clip, uArt) : undefined;
    const key=hero === 'barak' ? pose!.key : risen && hero !== 'elior' ? risenAtlas(this.w.sc, hero) : actionAtlas(this.w.sc,hero,form?'fists':this.w.d.family,mantle,this.hero==='tirzah'||!this.powers?.weaponFlight,this.hero==='elior'?this.w.save.valor?.cape??null:null);
    const frame=pose?.frame ?? (clip==='idle'&&this.linkFrom==='run'?settleFrame(this.w.sc,key,this.settleQ,this.visualTime):null) ?? actionFrame(this.w.sc,key,clip,Phaser.Math.Clamp(uArt,0,.999),this.linkFrom);
    // The spring settles the squash; the lean follows ground speed, and a rise or fall tips her a little.
    if(dt>0){this.sqV+=(-420*this.sq-20*this.sqV)*dt;this.sq=Phaser.Math.Clamp(this.sq+this.sqV*dt,-.16,.16);}
    const run=ground&&(clip==='run'||clip==='land')?Phaser.Math.Clamp(b.velocity.x/200,-1,1)*4.5:0,air=!ground&&!this.water.swimming?Phaser.Math.Clamp(b.velocity.y/600,-1,1)*-2*this.face:0;
    // Barak has no struck pose of his own: the blow leans him away and he comes upright again.
    const reel=hero==='barak'&&!risen&&this.state==='hurt'?this.hurtDir*12*Math.max(0,1-this.st/.3):0;
    if(reel)this.leanA=reel;else this.leanA+=(run+air-this.leanA)*Math.min(1,dt*12);
    this.sprite.setTexture(key,frame).setOrigin(.5,ACTION_FOOT/ACTION_CELL).setScale(1-this.sq*.55,1+this.sq);
    // Barak's sheet holds one standing pose: he breathes by a hair of height (his feet stay where they are).
    if(hero==='barak'&&clip==='idle'&&!this.dead)this.sprite.scaleY*=1+Math.sin(this.visualTime*2.1)*.012;
    if(hero==='barak'){const fit=barakFit(key);if(fit!==1)this.sprite.setScale(this.sprite.scaleX*fit,this.sprite.scaleY*fit);}
    this.sprite.setFlipX(this.face < 0);
    this.sprite.setPosition(Math.round(b.center.x), Math.round(b.bottom));
    if (this.hero === 'uri') this.flame.dress(this.sprite, clip, uArt);
    // Blink while invulnerable after a blow.
    this.sprite.setAlpha(this.invuln > 0 && this.state !== 'dead' && Math.floor(this.invuln * 20) % 2 === 0 ? 0.35 : 1);
    if(this.struckT>0){this.struckT-=dt;this.sprite.setAlpha(1);if(this.struckT>0)this.sprite.setTint(settings.reduceFlashes?0xffc4b8:0xff7a68);else this.sprite.clearTint();}
    this.sprite.setAngle(!this.dead&&this.water.swimming&&vx>25?this.face*Math.min(65,vx*.45):this.dead?0:this.leanA);
    this.trailT-=dt;
    const streak=!settings.reduceFlashes&&settings.quality!=='low'&&((this.hero==='barak'&&(clip==='roll'||clip==='airdash'))||(this.hero==='elior'&&((this.state==='attack'&&(this.atk.air||this.atk.heavy))||(this.state==='dodge'&&this.combatStyle==='wraith')))||(this.hero==='uri'&&this.state==='flame'&&(this.flame.cast==='dash'||this.flame.cast==='meteor')));
    for(const ghost of this.trail){ghost.life=this.dead||settings.reduceFlashes?0:Math.max(0,ghost.life-dt);ghost.sprite.setVisible(ghost.life>0).setAlpha(ghost.life*1.6);}
    if(streak&&this.trailT<=0){const ghost=this.trail.find(g=>g.life<=0);if(ghost){ghost.life=0.18;ghost.sprite.setTexture(this.sprite.texture.key,this.sprite.frame.name).setPosition(this.sprite.x,this.sprite.y).setOrigin(this.sprite.originX,this.sprite.originY).setScale(this.sprite.scaleX,this.sprite.scaleY).setFlipX(this.sprite.flipX).setAngle(this.sprite.angle).setTint(this.risen?FORM_LIGHT[this.formKey!].ghost:this.hero==='barak'?0x8fdcff:0xa99ad7);}this.trailT=0.055;}
    // The blade's arc: its smear just before it lands, the whole stroke as it does (the frame a blow's pause holds), then breaking up.
    const u = this.state === 'attack' ? this.st / this.atk.t : 0;
    // Bare fists draw no blade arcs: the impact is the effect.
    const chain = this.state === 'attack' && isChainMove(this.atk.id);
    const show = !form && !chain && this.state === 'attack' && u >= this.atk.hit[0] - LEAD && u <= this.atk.hit[1] + 0.15;
    // The chains themselves, drawn live from his hand (the arriving strike is a blade in the fist: no chain out).
    this.zaps.step(dt);
    if (chain && this.atk.id !== CHAINS.arrive.id) this.chainFx.sweep(this.atk.id, u, b.center.x, b.bottom, this.face, dt);
    else if (this.state === 'hook' && (this.hook.f || this.ring)) this.chainFx.line(b.center.x, b.bottom, this.face, this.hook.cx, this.hook.cy, dt);
    else this.chainFx.hide();
    this.slash.setVisible(show);
    if (show) {
      const k = Math.max(0, u - this.atk.hit[0]) / (this.atk.hit[1] + 0.15 - this.atk.hit[0]), lead = u < this.atk.hit[0];
      // The stroke in ink (inkBlows.ts): a move of many blows is drawn again for each, a cross as two cuts the other way.
      const a = this.atk, sw = strokeOf(a.id, !!a.heavy), n = k * sw.beats, turn = Math.floor(n) % 2 === 1, tint = blowTint(weaponElement(), this.hero);
      const size = sw.size * (a.heavy ? 1 + Math.max(0, this.atkMult - 1) * 0.08 : 1), thrust = sw.row === 'thrust';
      const row = turn && a.id === 'cross' ? 'back' : sw.row, y = thrust && !turn ? sw.dy - 3 : sw.dy;
      this.slash.draw(row, lead ? 0 : Math.max(1, inkFrame(k >= 1 ? 0.999 : n % 1)), b.center.x + this.face * (thrust ? size * 0.42 : row === 'spin' ? 0 : 16), b.bottom + y, size, sw.angle, this.face < 0, tint);
    }
    this.drawSmear(u);
    // Charge glow, the parry flash, the shield bubble.
    const g = this.aura.clear();
    if (this.water.showT > 0) { const f = this.water.breath / 20; g.lineStyle(1.8, f < 0.3 ? 0xff6a6a : 0x8fdcff, this.water.showT).beginPath().arc(this.x + this.face * 16, this.feet - 43, 6, -Math.PI / 2, -Math.PI / 2 + Math.max(0.001, f) * Math.PI * 2).strokePath(); }
    // Rows of the impact sheet: 0 a gold star burst, 3 a ring of light. The Shield of Faith's own art holds while it lasts.
    const { charge, guard, buff, mote } = this.glow, shown = this.sprite.visible, pulse = Math.sin(this.st * 30);
    charge.setVisible(shown && this.state === 'charge');
    if (charge.visible) {
      const r = 10 + this.chargeLvl * 6 + pulse * 1.5;
      charge.setFrame(19 + Math.min(1, this.chargeLvl)).setPosition(b.center.x, b.center.y).setScale(r / 40).setRotation(this.st * 2)
        .setTint(this.chargeLvl >= 2 ? 0xfff1c4 : 0xe8c27a).setAlpha(0.75);
    }
    guard.setVisible(shown && (this.parryT > 0 || this.state === 'block'));
    if (guard.visible) {
      const parry = this.parryT > 0;
      guard.setFrame(parry ? 2 : 19).setPosition(b.center.x + this.face * 8, b.center.y - 2).setScale(parry ? 0.24 : 0.2).setRotation(parry ? this.st * 6 : 0)
        .setTint(parry ? 0xffffff : 0xffe6a8).setAlpha(parry ? 0.95 : 0.5);
    }
    buff.setVisible(shown && (this.armorLight > 0 || this.lion > 0));
    if (buff.visible) {
      const armor = this.armorLight > 0;
      buff.setFrame(armor ? 21 : 3 + (Math.floor(this.st * 10) % 3)).setPosition(b.center.x, b.center.y).setScale(armor ? 0.5 : 0.42)
        .setTint(armor ? 0xffe6a8 : 0xffb347).setAlpha(armor ? 0.45 : 0.4);
    }
    mote.setVisible(shown && (this.mendT > 0 || this.counterT > 0));
    if (mote.visible) {
      if (this.mendT > 0) mote.setFrame(23).setPosition(b.center.x + Math.sin(this.st * 5) * 13, b.center.y + Math.cos(this.st * 5) * 20).setScale(0.2).setTint(0x9de6bb).setAlpha(0.8);
      else mote.setFrame(0).setPosition(b.center.x + this.face * 10, b.top - 2).setScale(0.12).setTint(0xfff1c4).setAlpha(0.8);
    }
  }
}
