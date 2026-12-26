// The HUD and the touch controls, drawn over the world in device pixels (`px` is CSS to device; `k` that times the HUD's
// scale on a large window, so sizes below are CSS px × k). One reading order: Elior's status at the top left, a boss's
// lane beside it (under it, upright), then the row of who else can fight, then what to do; what does not matter now is
// not drawn. Toasts, banners, hints and captions are the shared DOM ones (remnant/src/ui/ui.ts); this scene tells the
// page where its lanes are. Buttons stand where hud/touchPlan.ts puts them, upright on a solid deck below the world.
import Phaser from 'phaser';
import { RANKS, type PlayableHero } from '../game/style';
import { buttonFace, controlName, heavyButtonFor, HERO_ICON } from '../game/moveInfo';
import { storyHost } from '../../../remnant/src/game/story';
import { xpToNext, type RoomDef } from '../shared';
import { SKILLS, SLOTS, isFormSkill, skillSlots } from '../game/abilities';
import { heroLevel, formLevel } from '../game/archer';
import { bakeAbilityIcons, abilityIconKey } from '../game/abilityIcons';
import { dpr } from '../game/screen';
import { measureSafe, safe } from '../game/safe';
import type { Action } from '../game/controls';
import type { World } from './World';
import { openMenu, closeMenu, isMenuOpen, setPageHook } from '../../../remnant/src/ui/menus';
import { settings, onSettingsChange } from '../classic/shim/settings';
import { controlSpot, addHostControl } from '../../../remnant/src/ui/touch';
import { hasChains } from '../game/chains';
import { still } from '../game/still';
import { touchEditorOpen } from '../../../remnant/src/ui/touchEditor';
import { drawIsland, islandSide } from '../../../remnant/src/ui/island';
import { topLayer } from '../../../remnant/src/ui/dom';
import { measureSafe as measureSharedSafe } from '../../../remnant/src/ui/safe';
import { haptic } from '../../../remnant/src/core/haptics';
import { guidePoint } from '../../../remnant/src/game/guide';
import { SUBS, type SubId } from '../../../remnant/src/game/subweapons';
import { showHint } from '../game/guideHint';
import { G } from '../classic/shim/ctx';
import { TELL } from '../game/tells';
import type { Entity } from '../../../remnant/src/game/entity';
import { input } from '../classic/shim/input';
import { wildVials, wildClock, wildHexed } from '../game/wilderness/run';
import { calm, int, num } from '../../../remnant/src/core/fmt';
import { heroFace } from '../game/heroFace';
import { EchoWheel, type WheelPage } from '../game/hud/wheel';
import { deckOf, planUnit, rowSpot } from '../game/hud/touchPlan';
import { CutIn } from '../game/inkBlows';
import { BLACK, BONE, DIM, EDGE, ENERGY, GOLD, GROUND, INK, LIFE, PRESS, RALLY, READ, SOFT, TITLE, WORSE, css, dropHudTextures, glyph, pausePlate, plate, type Plate } from '../game/hud/kit';

// The Chains button is this build's own, movable like the rest. Heavy (game/moveInfo.ts) is there in fights for all but
// Elior unless it is switched off, and for him when asked for; the layout editor has it unless it is switched off.
// (These places are the ones from before; hud/touchPlan.ts has the new.)
addHostControl({ id: 'chain', icon: 'chains', size: 50, dx: 228, dy: -26, label: 'Chains' });
addHostControl({ id: 'heavy', icon: 'heavy', size: 46, dx: 97, dy: 109, label: 'Heavy', when: () => settings.heavyButton !== false });

/** At most this many threat pips at once (Hud.drawThreatPips). */
const MAX_PIPS = 6;

/** This frame's HUD boxes in screen pixels, [x, y, w, h] (zero when absent), for layout checks. */
const column = [0, 0, 0, 0], pause = [0, 0, 0, 0], chip = [0, 0, 0, 0];
export const hudBoxes = { column, pause, top: [column, pause, chip], boss: [0, 0, 0, 0], row: [0, 0, 0, 0], chip, deck: 0 };
const box = (b: number[], x: number, y: number, w: number, h: number) => { b[0] = x; b[1] = y; b[2] = w; b[3] = h; };

interface Btn {
  a: Action; x: number; y: number; r: number;
  /** The plate, the picture, the word under it, a count at its shoulder, seconds in the picture's place. */
  g: Phaser.GameObjects.Image; i: Phaser.GameObjects.Image; t: Phaser.GameObjects.Text; n: Phaser.GameObjects.Text; c: Phaser.GameObjects.Text;
  down: boolean; live: boolean; fade: number; behind: boolean; kind: Plate; icon: string; word: string; scale: number;
}
/** One of the row's chips: a press on it that began on it runs it. */
interface Chip { name: string; key: string; g: Phaser.GameObjects.Image; i: Phaser.GameObjects.Image; n: Phaser.GameObjects.Text; shown: boolean; icon: string }

const LOOK: Partial<Record<Action, [Plate, string]>> = {
  attack: ['strike', 'attack'], jump: ['move', 'jump'], dodge: ['move', 'dodge'], parry: ['move', 'parry'], interact: ['small', 'interact'], heal: ['small', 'heal'], echo: ['small', 'echo'], switch: ['small', 'switch'],
  transform: ['small', 'mantle'], ultimate: ['small', 'rally'], sub: ['small', 'dagger'], chain: ['small', 'chains'], heavy: ['small', 'heavy'], skill1: ['square', ''], skill2: ['square', ''], skill3: ['square', ''],
};
/** On the keys and a pad: the buttons worth seeing, right to left along the bottom, and their names there. */
const BAR: [Action, string, string][] = [['skill3', 'R', 'R2'], ['skill2', 'E', 'L2'], ['skill1', 'Q', 'R1'], ['ultimate', '', ''], ['transform', '', ''], ['heal', '', ''], ['sub', '', '']];
const TEXT = { normal: 1, large: 1.1, xl: 1.2, xxl: 1.3 };
const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Somebody is speaking: the words have the screen. */
const talking = () => !!topLayer()?.el.classList.contains('talk');
/** Text over the game that is the page's own: the hint the world is giving, with the shared ones. */
class Hint { el: HTMLElement | null = null; text = ''; }

export class Hud extends Phaser.Scene {
  get paused() { return isMenuOpen(); }
  private px = 1;
  private k = 1;
  /** Settings, Text size, on the canvas. */
  private T = 1;
  private bars!: Phaser.GameObjects.Graphics;
  private barsKey = '';
  private levelText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private silverText!: Phaser.GameObjects.Text;
  /** What the health and silver lines say, so they are written only when a number moves. */
  private shownHp = NaN;
  private shownMax = NaN;
  private shownSilver = NaN;
  private roomText!: Phaser.GameObjects.Text;
  hintText = new Hint();
  private hpGhost = 1;
  private lastHpShown = -1; private lastMax = -1; private lastSilver = -1; private silverT = 0; private lastXp = -1; private xpT = 0; private lastLevel = -1;
  btns: Btn[] = [];
  private stick = { id: -1, ox: 0, oy: 0, base: null as Phaser.GameObjects.Arc | null, knob: null as Phaser.GameObjects.Arc | null };
  private touchUi!: Phaser.GameObjects.Container;
  private deckG!: Phaser.GameObjects.Graphics;
  private interactLabel: string | null = null;
  private menuBtn!: Phaser.GameObjects.Image;
  private pausePointer = -1;
  private chips: Record<'hero' | 'echo' | 'style' | 'auto', Chip> = {} as never;
  /** AUTO, in the survival modes only (game/autoBattle.ts). */
  autoBtn!: Phaser.GameObjects.Image;
  private styleRank!: Phaser.GameObjects.Text;
  private rankT = 0; private lastRank = 0;
  /** Gauges filling round the Super and the transformation, and a hold's ring round the Chains (one Graphics). */
  private gaugeG!: Phaser.GameObjects.Graphics;
  private gaugeKey = '';
  /** Light round a button that is being taught, or that a hook-ring answers to. */
  private ring!: Phaser.GameObjects.Arc;
  private bossName: string | null = null;
  private bossSub = '';
  private bossSubT = 0;
  private bossGhost = 1;
  private bossKey = '';
  private bossG!: Phaser.GameObjects.Graphics;
  private bossTitle!: Phaser.GameObjects.Text;
  private bossPct!: Phaser.GameObjects.Text;
  private bossSubText!: Phaser.GameObjects.Text;
  private coachAction: string | null = null;
  private islandTex?: Phaser.Textures.CanvasTexture;
  private islandImg?: Phaser.GameObjects.Image;
  /** The round of a survival mode and what is left of it, or the Wilderness's own count. */
  roundText!: Phaser.GameObjects.Text;
  /** Seconds a line said mid-fight still stands. A turn of the phone makes this scene again; the line goes on. */
  private sayT = 0; private sayAt = 0;
  /** The objective as a chip under the row: tap it (or O) for the guide's card. */
  private guideChip?: Phaser.GameObjects.Text;
  /** The arrow at the screen's edge when the objective is out of view. */
  private guideArrow?: Phaser.GameObjects.Graphics;
  /** Pips at the screen's edge toward foes winding up a shot out of view (drawn into one Graphics, no allocation). */
  private threatG?: Phaser.GameObjects.Graphics;
  /** The pips drawn this frame and where (screen px, x then y), for the checks. */
  pipCount = 0;
  readonly pipXY = new Float32Array(2 * MAX_PIPS);
  /** Where a point off screen meets the edge of the view, from its centre (toEdge). */
  private readonly edgeAt = { x: 0, y: 0, ang: 0 };
  /** The Echo command wheel: open while it is shown, and the world waits. */
  private wheel!: EchoWheel;
  private barsG!: Phaser.GameObjects.Graphics;
  /** The hero's eyes, struck across his side of the screen as a finisher begins (inkBlows.ts). */
  cutIn!: CutIn;
  private barsAmt = 0;
  private barsOn = false;
  private scene0 = false;
  private lanes = '';
  private device = '';
  private textSize = '';
  private plan = '';

  constructor() { super('hud'); }

  private get world() { return this.scene.get('world') as World; }
  get wheelOpen() { return this.wheel?.open ?? false; }
  get wheelItems() { return this.wheel.items; }
  get skillTexts() { return this.btns.filter((b) => b.a.startsWith('skill')).map((b) => b.t); }
  get skillIcons() { return this.btns.filter((b) => b.a.startsWith('skill')).map((b) => b.i); }
  /** How far down the screen the world is drawn (device px): above the deck. */
  get worldH() { return this.scale.height - hudBoxes.deck; }

  create() {
    this.world.controls.flush();
    storyHost.fmt = (text) => this.keyNames(text);
    // A full page (the pause menu, a stall) covers everything, so neither scene is drawn behind it. The Hud is made
    // again when the phone is turned, so it takes the hook up as things stand.
    const shown = (page: boolean) => { for (const sc of [this.world, this]) sc.scene.setVisible(!page); };
    setPageHook(shown); shown(isMenuOpen() && !touchEditorOpen());
    // Phaser reuses this scene after Continue and rotation, but destroys its objects.
    this.guideChip = this.guideArrow = this.threatG = undefined; this.pipCount = 0;
    this.interactLabel = this.coachAction = null;
    this.hpGhost = this.bossGhost = 1; this.barsAmt = 0; this.pausePointer = -1;
    this.barsKey = this.bossKey = this.gaugeKey = this.lanes = this.device = ''; this.lastHpShown = this.lastMax = this.lastSilver = this.lastXp = this.lastLevel = -1; this.silverT = this.xpT = this.rankT = 0; this.scene0 = false;
    this.stick.id = -1; this.stick.base = this.stick.knob = null;
    const px = this.px = dpr(), cw = this.scale.width / px, ch = this.scale.height / px;
    // The sizes are for a phone in the hand; a large window draws them larger.
    this.k = px * Phaser.Math.Clamp(Math.min(ch / 560, cw / 1100), 1, 1.5);
    this.textSize = settings.textSize; this.T = TEXT[settings.textSize] ?? 1; this.plan = settings.touchPlan ?? 'new';
    measureSafe(); measureSharedSafe();
    dropHudTextures(this);
    const coach = (event: Event) => { this.coachAction = (event as CustomEvent).detail; };
    document.addEventListener('remnant-coach', coach);
    this.events.once('shutdown', () => { document.removeEventListener('remnant-coach', coach); this.hintText.el?.remove(); this.hintText = new Hint(); if (this.islandTex) this.textures.remove(this.islandTex.key); this.islandTex = undefined; this.islandImg = undefined; });
    const k = this.k, T = this.T;
    const font = (size: number, color = BONE, weight = '', family = READ) => ({ fontFamily: family, fontSize: `${size * T * k}px`, color: css(color), fontStyle: weight, stroke: BLACK, strokeThickness: 2 * k });
    this.deckG = this.add.graphics().setDepth(20);
    this.bars = this.add.graphics();
    this.levelText = this.add.text(0, 0, '', { ...font(14, BONE, '600'), strokeThickness: 0 }).setOrigin(0.5);
    this.hpText = this.add.text(0, 0, '', font(14)).setOrigin(0, 0);
    this.silverText = this.add.text(0, 0, '', font(14, GOLD, '600')).setOrigin(0, 0).setAlpha(0);
    this.roomText = this.add.text(0, 0, '', font(17, BONE, '', TITLE)).setOrigin(1, 0).setAlpha(0);
    this.menuBtn = this.add.image(0, 0, pausePlate(this, 24 * k)).setInteractive({ useHandCursor: true }).setName('menu').setDepth(6);
    // DOM Resume can close its overlay before Phaser processes the release.
    // Only a press that began on this canvas button may activate it.
    this.menuBtn.on('pointerdown', (p: Phaser.Input.Pointer) => { if (!this.paused) this.pausePointer = p.id; });
    this.menuBtn.on('pointerout', () => { this.pausePointer = -1; });
    this.menuBtn.on('pointerup', (p: Phaser.Input.Pointer) => {
      const pressedHere = this.pausePointer === p.id;
      this.pausePointer = -1;
      if (pressedHere) this.togglePause();
    });
    // The row: small, out of the fight's way, each a press away.
    const chip = (name: string, icon: string, key: string, run: () => void): Chip => {
      const g = this.add.image(0, 0, plate(this, 'small', 22 * k)).setInteractive({ useHandCursor: true }).setName(name).setDepth(21), i = this.add.image(0, 0, glyph(this, icon, css(BONE), 24 * k)).setDepth(21), n = this.badge().setDepth(21);
      g.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.wasTouch) input.setDevice('touch'); g.setData('pid', p.id); });
      g.on('pointerout', () => g.setData('pid', -1));
      g.on('pointerup', (p: Phaser.Input.Pointer) => { const ok = g.getData('pid') === p.id; g.setData('pid', -1); if (ok && this.world.canUseKit) run(); });
      return { name, key, g, i, n, shown: true, icon };
    };
    this.chips = {
      hero: chip('hero_swap', 'heroes', 'N', () => { if (this.world.player.switchHero()) this.world.persist(); }),
      echo: chip('echo_call', 'echo', 'C', () => { if (this.world.player.hero === 'uri') this.world.player.flame.toggleOrc(); else this.openWheel(); }),
      style: chip('style_cycle', 'defensive', 'B', () => this.openWheel('style')),
      auto: chip('auto_battle', 'play', 'P', () => { this.world.toggleAuto(); }),
    };
    this.autoBtn = this.chips.auto.g;
    this.styleRank = this.add.text(0, 0, '', { ...font(28, GOLD, '', TITLE), align: 'right' }).setOrigin(1, 0).setName('style_rank').setAlpha(0);
    const plain = { backgroundColor: 'rgba(16,15,22,0.86)', padding: { x: 12 * k, y: 7 * k } };
    // The objective chip: tap it for the guide's card (O on a keyboard).
    // A long name goes onto a second line rather than off the screen: upright the lane is the screen's, sideways the news'.
    const wide = this.scale.width - 2 * Math.max(12, safe.left + 10) * px, lane = this.scale.height > this.scale.width ? wide : wide * 0.42;
    const goal = this.guideChip = this.add.text(0, 0, '', { ...font(14), strokeThickness: 0, ...plain, wordWrap: { width: lane - 24 * k } }).setOrigin(0, 0).setInteractive({ useHandCursor: true }).setName('guide_hint').setDepth(5);
    goal.on('pointerdown', (pt: Phaser.Input.Pointer) => { if (pt.wasTouch) input.setDevice('touch'); goal.setData('pid', pt.id); });
    goal.on('pointerout', () => goal.setData('pid', -1));
    goal.on('pointerup', (pt: Phaser.Input.Pointer) => { const ok = goal.getData('pid') === pt.id; goal.setData('pid', -1); if (ok && !G.inCutscene) showHint(); });
    this.roundText = this.add.text(0, 0, '', { ...font(14, BONE, '600'), strokeThickness: 0, ...plain }).setOrigin(0, 0).setDepth(5);
    this.guideArrow = this.add.graphics().setDepth(5);
    this.threatG = this.add.graphics().setDepth(5);
    this.bossG = this.add.graphics();
    this.bossTitle = this.add.text(0, 0, '', font(14, BONE, '600')).setOrigin(0, 1);
    this.bossPct = this.add.text(0, 0, '', font(14)).setOrigin(1, 1);
    this.bossSubText = this.add.text(0, 0, '', font(12, SOFT)).setOrigin(0, 0);
    this.barsG = this.add.graphics().setDepth(40);
    this.cutIn = new CutIn(this, 18);
    bakeAbilityIcons(this);
    this.wheel = new EchoWheel(this, () => this.world, (t) => this.toast(t));
    this.wheel.reopen = (p) => this.openWheel(p);
    this.buildTouch();
    this.layout();
    // A turn of the phone changes the scale: rebuild the HUD at the new size.
    const onResize = () => this.scene.restart();
    this.scale.once('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));
  }

  private badge() {
    const k = this.k;
    return this.add.text(0, 0, '', { fontFamily: READ, fontSize: `${12 * Math.min(1.2, this.T) * k}px`, fontStyle: '600', color: css(BONE), backgroundColor: 'rgba(16,15,22,0.9)', padding: { x: 4 * k, y: 1 * k } }).setOrigin(0.5).setVisible(false);
  }

  /** Re-place everything for the current screen, device and safe areas. */
  private layout() {
    measureSafe(); measureSharedSafe();
    const { px, k } = this, { width: W, height: H } = this.scale, up = H > W;
    this.cameras.main.setSize(W, H);
    const touch = this.world.controls.device === 'touch', deck = deckOf(W / px, H / px, touch) * px;
    if (hudBoxes.deck !== deck) { hudBoxes.deck = deck; this.world.fitCamera(); }
    const g = this.deckG.clear();
    if (deck) g.fillStyle(GROUND, 1).fillRect(0, H - deck, W, deck).fillStyle(0x2c2937, 1).fillRect(0, H - deck, W, Math.max(1, px));
    this.menuBtn.setPosition(W - Math.max(safe.right, 12) * px - 24 * k, safe.top * px + (up ? 26 : 34) * k);
    box(hudBoxes.pause, this.menuBtn.x - 24 * k, this.menuBtn.y - 24 * k, 48 * k, 48 * k);
    this.styleRank.setPosition(W - Math.max(safe.right, 12) * px, this.menuBtn.y + 34 * k);
    this.placeTouch();
    this.barsKey = this.bossKey = this.gaugeKey = this.lanes = '';
  }

  // ---------------------------------------------------------------- per frame

  sync(w: World) {
    const { k, px } = this, s = w.save, p = w.player, W = this.scale.width, H = this.scale.height, up = H > W, dt = Math.min(0.05, this.game.loop.delta / 1000);
    // The device in the hand, or a setting that changes sizes: put everything in its place again.
    if (settings.textSize !== this.textSize || (settings.touchPlan ?? 'new') !== this.plan) { this.scene.restart(); return; }
    if (this.device !== w.controls.device) { this.device = w.controls.device; this.layout(); }
    // (Under a card the line is hidden, and waits.)
    if (this.sayT > 0) { const now = this.time.now; if (!topLayer() && (this.sayT -= Phaser.Math.Clamp(now - this.sayAt, 0, 250) / 1000) <= 0) this.caption(null); this.sayAt = now; }
    const touch = this.device === 'touch', keys = this.device === 'keyboard', inScene = this.barsAmt > 0.02 || G.inCutscene || talking();
    this.drawBars();
    this.cutIn.update(dt);
    if (inScene !== this.scene0) { this.scene0 = inScene; document.getElementById('ui')?.classList.toggle('in-scene', inScene); }
    this.drawIslandStatus();
    const rounds = w.classic.story.ch3.rounds;
    const guide = settings.guide && !G.inCutscene && !w.classic.bossActive ? guidePoint() : null;
    this.drawGuideArrow(w, guide);
    this.drawThreatPips(w);

    // ---- status
    const x0 = Math.max(12, safe.left + 8) * px, y0 = safe.top * px + (up ? 8 : 14) * k, bx = x0 + 46 * k, bw = Math.min((up ? 256 : 212) * k, W - bx - Math.max(safe.right, 12) * px - (up ? 72 : 0) * k);
    const lv = heroLevel(s), hp = Math.ceil(p.hp);
    if (this.lastLevel !== lv) { this.lastLevel = lv; this.levelText.setText(String(lv)).setPosition(x0 + 20 * k, y0 + 16 * k).setScale(Math.min(1, (26 * k) / Math.max(1, this.levelText.width))); }
    if (hp !== this.lastHpShown || p.maxHp !== this.lastMax) { this.lastHpShown = hp; this.lastMax = p.maxHp; this.hpText.setText(`${num(hp)} of ${num(p.maxHp)}`).setPosition(bx, y0 + 28 * k); }
    // Silver and experience, for a moment when they change.
    if (this.lastSilver !== s.silver) { if (this.lastSilver >= 0) this.silverT = 3; this.lastSilver = s.silver; this.silverText.setText(`${num(s.silver)} silver`).setPosition(bx, y0 + 28 * k + this.hpText.height); }
    if (this.lastXp !== this.xpNow(w)) { if (this.lastXp >= 0) this.xpT = 3; this.lastXp = this.xpNow(w); }
    this.silverT = Math.max(0, this.silverT - dt); this.xpT = Math.max(0, this.xpT - dt);
    const on = !inScene;
    for (const o of [this.levelText, this.hpText, this.bars, this.menuBtn]) if (o.visible !== on) o.setVisible(on);
    this.silverText.setVisible(on).setAlpha(Math.min(1, this.silverT * 3));
    const f = Phaser.Math.Clamp(p.hp / p.maxHp, 0, 1);
    this.hpGhost = f > this.hpGhost ? f : Phaser.Math.Linear(this.hpGhost, f, 0.04);
    const rf = Phaser.Math.Clamp(p.rally.pool / p.maxHp, 0, 1 - f), cf = Phaser.Math.Clamp(s.ce / p.maxCe, 0, 1), xf = this.xpT > 0 ? Phaser.Math.Clamp(this.lastXp, 0, 1) : -1;
    this.drawStatus(x0, y0, bx, bw, f, rf, cf, xf);
    const colBottom = y0 + 28 * k + this.hpText.height * (this.silverT > 0 ? 2 : 1);
    box(hudBoxes.column, x0, y0, bx + bw - x0, colBottom - y0);

    // ---- the boss's lane, and the lanes under it
    const bossOn = this.drawBoss(w, touch, bx + bw, up ? y0 + 46 * k + this.hpText.height : y0, inScene);
    const deck = hudBoxes.deck, rowOn = this.placeRow(w, keys, inScene, bossOn);
    // (While a lesson is up there it has the objective's place, so it ends above the hero.)
    // Upright the lanes go down the page: the status, the boss's (or the row, without a deck), what to do, then the news.
    let y = up ? (bossOn ? hudBoxes.boss[1] + hudBoxes.boss[3] + 12 * k : colBottom + 10 * k) : safe.top * px + (rowOn ? 150 : 96) * k;
    if (up && !deck && rowOn && !bossOn) y = Math.max(y, hudBoxes.row[1] + hudBoxes.row[3] + 10 * k);
    const lx = Math.max(12, safe.left + 10) * px;
    const story = w.classic.storyEnabled && !rounds.active && !inScene && !this.paused && this.fightT <= 0;
    // How a survival round stands, or in the Wilderness a Passage's clock or the accursed chest's count (that one in red).
    const clock = rounds.active ? null : wildClock(), count = rounds.active ? `${rounds.daily ? 'Wave' : 'Round'} ${rounds.round || 1}, ${rounds.left} left${rounds.breakT > 0 ? `, next in ${Math.ceil(rounds.breakT)}` : ''}` : clock;
    this.roundText.setVisible(!!count && !inScene);
    if (count) {
      if (this.roundText.text !== count) this.roundText.setText(count).setColor(css(clock && wildHexed() ? WORSE : BONE));
      this.roundText.setPosition(lx, y); y += this.roundText.height + 8 * k;
    }
    const goal = this.guideChip!;
    goal.setText(guide ? `${guide.point.x > p.x + 8 ? '→' : guide.point.x < p.x - 8 ? '←' : guide.point.y < p.feet - 40 ? '↑' : '↓'}  ${guide.target.label}` : 'What now?').setVisible(story && settings.guide !== false && !w.classic.bossActive && !(up && this.coachAction));
    if (goal.visible) {
      // It gives way, as the buttons do, when the hero stands behind it.
      const v = w.cameras.main.worldView, z = w.cameras.main.zoom, hx = (p.x - v.x) * z, hy = (p.feet - 24 - v.y) * z;
      const over = hx > lx - 14 * z && hx < lx + goal.width + 14 * z && hy > y - 30 * z && hy < y + goal.height + 30 * z;
      goal.setAlpha(Phaser.Math.Linear(goal.alpha, over ? 0.25 : 1, 0.18));
    }
    if (goal.visible) { goal.setPosition(lx, y); box(hudBoxes.chip, lx, y, goal.width, goal.height); y += goal.height + 8 * k; } else box(hudBoxes.chip, 0, 0, 0, 0);
    this.tellLanes(y / px, lx / px, bossOn, up, touch, (bx + bw) / px + 12, W / px - (this.menuBtn.x - 36 * k) / px, this.roomText.alpha > 0.05 && !bossOn && !inScene);
    if (this.roomText.alpha > 0) {
      // Sideways between the status and the pause button; upright at the foot of the world, over the row of keys if there is one.
      const right = up ? W - Math.max(safe.right, 12) * px : this.menuBtn.x - 36 * k, lane = right - (up ? Math.max(safe.left, 12) * px : bx + bw + 14 * k);
      this.roomText.setScale(Math.min(1, lane / Math.max(1, this.roomText.width)));
      this.roomText.setPosition(right, up ? H - deck - this.roomText.displayHeight - (deck || touch ? 12 * k : (safe.bottom + 14) * px + 154 * k) : (safe.top + 14) * px);
      if (bossOn || inScene) this.roomText.setAlpha(0);
    }

    // ---- how well it is going: the rank, for two seconds after it rises
    const r = p.styleMeter.score > 1 ? p.styleMeter.rank : 0;
    if (r > this.lastRank) { this.rankT = 2; this.styleRank.setText(RANKS[r]); }
    this.lastRank = r; this.rankT = Math.max(0, this.rankT - dt);
    this.styleRank.setAlpha(inScene || this.paused ? 0 : Math.min(1, this.rankT * 3));

    // ---- the buttons
    this.touchUi.setVisible(!inScene);
    this.deckG.setVisible(deck > 0);
    this.updateInteractBtn(touch);
    this.drawButtons(w, touch);
  }

  /** How far to the next level, for the hero in play. */
  private xpNow(w: World) {
    const s = w.save, h = w.player.hero, own = h === 'tirzah' ? s.archer : h === 'uri' || h === 'barak' ? s.kits?.[h] : null;
    return own ? own.xp / xpToNext(own.level) : s.xp / xpToNext(s.level);
  }

  private drawStatus(x0: number, y0: number, bx: number, bw: number, f: number, rf: number, cf: number, xf: number) {
    // In whole pixels: drawn again only when one of them moves.
    const q = (v: number) => Math.round(v * bw), key = `${q(f)},${q(this.hpGhost)},${q(rf)},${q(cf)},${xf < 0 ? -1 : q(xf)},${bw}`;
    if (key === this.barsKey) return;
    this.barsKey = key;
    const k = this.k, g = this.bars.clear(), cx = x0 + 20 * k, cy = y0 + 16 * k, r = 20 * k;
    g.fillStyle(GROUND, 0.9).lineStyle(1.5 * k, BONE, 0.85).beginPath().moveTo(cx, cy - r).lineTo(cx + r, cy).lineTo(cx, cy + r).lineTo(cx - r, cy).closePath().fillPath().strokePath();
    // Health with the pale trail that catches up after a blow, and the band that striking back can still win.
    g.fillStyle(0x07060a, 0.8).fillRect(bx - k, y0 - k, bw + 2 * k, 18 * k);
    g.fillStyle(BONE, 0.45).fillRect(bx, y0, q(this.hpGhost), 16 * k);
    if (rf > 0) g.fillStyle(RALLY, 1).fillRect(bx + q(f), y0, q(rf), 16 * k);
    g.fillStyle(LIFE, 1).fillRect(bx, y0, q(f), 16 * k);
    g.fillStyle(0x07060a, 0.8).fillRect(bx - k, y0 + 19 * k, bw + 2 * k, 6 * k);
    g.fillStyle(ENERGY, 1).fillRect(bx, y0 + 19 * k, q(cf), 6 * k);
    if (xf >= 0) g.fillStyle(0x07060a, 0.8).fillRect(bx - k, y0 + 26 * k, bw + 2 * k, 2 * k).fillStyle(GOLD, 1).fillRect(bx, y0 + 26 * k, q(xf), 2 * k);
  }

  /** The island's own status, on a phone that has one at its side. */
  private drawIslandStatus() {
    if (still.on) return;
    const side = islandSide();
    if (!side) { this.islandImg?.setVisible(false); return; }
    const px = this.px, cw = this.scale.width / px, ch = this.scale.height / px;
    if (!this.islandTex) { const key = 'island-' + Date.now(); this.islandTex = this.textures.createCanvas(key, 180, Math.ceil(ch))!; this.islandImg = this.add.image(0, 0, key).setOrigin(0).setDepth(40); }
    if (this.islandTex.height !== Math.ceil(ch)) this.islandTex.setSize(180, Math.ceil(ch));
    const x = side === 'left' ? 0 : cw - 180, c = this.islandTex.getContext();
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 180, ch); c.save(); c.translate(-x, 0); drawIsland(c, cw, ch, Math.min(this.game.loop.delta / 1000, 1 / 30)); c.restore(); this.islandTex.refresh(); this.islandImg!.setPosition(x * px, 0).setScale(px).setVisible(true);
  }

  private readonly rowAt = { cx: 0, cy: 0 };
  private rowKey = '';
  /** Who else can fight: the next hero's face, the Echoes out, the fight style (away in a boss fight: it is in the wheel
   * too) and AUTO where it may be used. Returns whether any of it shows. */
  private placeRow(w: World, keys: boolean, inScene: boolean, bossOn: boolean) {
    const { px, k } = this, W = this.scale.width / px, H = this.scale.height / px, p = w.player, s = w.save, touch = this.device === 'touch', deck = hudBoxes.deck > 0, m = touch ? 1 : k / px;
    const show = w.canUseKit && !p.dead && !inScene, auto = w.autoAllowed, uri = p.hero === 'uri', sq = w.classic.squad;
    // The Echo's place is its touch button's when that stands in the row.
    const echoes = uri || s.echoes.length > 0, own = touch && settings.touchPlan === 'classic';
    const count = uri ? 0 : sq.echoes.length, key = `${show}${auto}${w.auto.on}${p.nextHero}${uri}${uri && p.flame.out}${count}${echoes}${bossOn}${keys}${own}${touch}${W}${H}${settings.leftHanded}`;
    if (key === this.rowKey && this.lanes) return show;
    this.rowKey = key;
    const set = (c: Chip, on: boolean, slot: number, badge: string) => {
      c.shown = on; c.g.setVisible(on); c.i.setVisible(on);
      const at = rowSpot(slot, W, H, touch, this.rowAt, m), x = at.cx * px, y = at.cy * px;
      c.g.setPosition(x, y); c.i.setPosition(x, y);
      c.n.setText(keys ? c.key : badge).setVisible(on && !!(keys ? c.key : badge)).setPosition(x + 16 * k, y - 17 * k);
      if (on) { hudBoxes.row[2] = Math.max(hudBoxes.row[2], x + 22 * k - hudBoxes.row[0]); }
    };
    const first = rowSpot(0, W, H, touch, this.rowAt, m);
    box(hudBoxes.row, first.cx * px - 22 * k, first.cy * px - 22 * k, 0, 44 * k);
    const hero = this.chips.hero, face = 'hud-face-' + p.nextHero;
    if (!this.textures.exists(face)) { const c = heroFace(this, p.nextHero); if (c) this.textures.addCanvas(face, c); }
    if (this.textures.exists(face)) hero.i.setTexture(face).setDisplaySize(32 * k, 32 * k); else hero.i.setDisplaySize(24 * k, 24 * k);
    set(hero, show, 0, '⇄');
    let slot = 1;
    const echo = this.chips.echo; echo.i.setTexture(glyph(this, uri ? 'sentinel_echo' : 'echo', css(uri && p.flame.out ? GOLD : BONE), 24 * k)).setDisplaySize(24 * k, 24 * k);
    set(echo, show && echoes && !touch, slot, count ? String(count) : '');
    // On touch the Echo button itself stands here (it is held and moved like the other buttons), unless it kept its old place.
    if (echoes && !own) slot++;
    // Upright on the deck there is room for one more: AUTO where it may be used, the style elsewhere.
    set(this.chips.style, show && !bossOn && !(deck && auto), slot, '');
    if (this.chips.style.shown) slot++;
    const a = this.chips.auto; a.g.setTexture(plate(this, w.auto.on ? 'full' : 'small', (w.auto.on ? 19 : 22) * k)); a.i.setTexture(glyph(this, 'play', w.auto.on ? INK : css(BONE), 24 * k)).setDisplaySize(22 * k, 22 * k);
    set(a, show && auto, slot, w.auto.on ? 'On' : 'Auto');
    this.chips.style.i.setDisplaySize(24 * k, 24 * k);
    return show;
  }

  /** Where the page's own lines may stand (styles.css: toasts, banners, hints, captions), told only when it changes. */
  private tellLanes(top: number, left: number, boss: boolean, up: boolean, touch: boolean, hintL: number, hintR: number, named: boolean) {
    const px = this.px, W = this.scale.width / px, H = this.scale.height / px, deck = hudBoxes.deck / px, key = `${Math.round(top)},${Math.round(left)},${boss},${up},${touch},${W},${H},${deck},${settings.leftHanded},${Math.round(hintL)},${named}`;
    if (key === this.lanes) return;
    this.lanes = key;
    const ui = document.getElementById('ui');
    if (!ui) return;
    const set = (n: string, v: number) => ui.style.setProperty(n, Math.round(v) + 'px');
    set('--lane-t', top); set('--lane-l', left); set('--deck', deck); // A lesson stands between the status and the pause button, under the place's name while that is told.
    set('--hint-t', safe.top + (boss ? 74 : named ? 44 : 12)); set('--hint-l', hintL); set('--hint-r', hintR);
    // A boss's words stand left of the buttons sideways, over the deck upright.
    set('--say-r', touch && !up ? W - safe.right - (894 - 496) * planUnit(W, H) : W);
    // A banner stands between the news and the buttons.
    set('--ban-r', touch ? W - safe.right - (894 - 672) * planUnit(W, H) : W - left - (W >= 1200 ? 330 : Math.min(256, W * 0.31)) - 10);
    // Sideways a lesson stops short of the Super (and the pause button over it).
    const top0 = this.btns.find((b) => b.a === 'ultimate')!;
    set('--act-w', touch ? Phaser.Math.Clamp((settings.leftHanded ? (top0.x + top0.r) / px - safe.left : W - safe.right - (top0.x - top0.r) / px) + 8, 62, 160) : 62);
    ui.classList.toggle('up', up); ui.classList.toggle('lh', settings.leftHanded && touch && !up); ui.classList.toggle('laned', true);
  }

  /** The objective off screen: a gold arrow at the edge of the view, pointing the way (as the original's HUD). */
  private drawGuideArrow(w: World, guide: ReturnType<typeof guidePoint>) {
    const g = this.guideArrow!;
    g.clear();
    if (!guide || !settings.guide || G.inCutscene || w.classic.bossActive || this.paused) return;
    const cam = w.cameras.main, v = cam.worldView, k = this.k;
    if (!this.toEdge((guide.point.x - v.x) * cam.zoom, (guide.point.y - 30 - v.y) * cam.zoom, 30 * k)) return;
    const { x, y, ang } = this.edgeAt, pulse = 0.75 + Math.sin(this.time.now / 200) * 0.25, c = Math.cos(ang) * k, s = Math.sin(ang) * k;
    g.fillStyle(GOLD, 0.2 * pulse).fillCircle(x, y, 20 * k);
    g.fillStyle(GOLD, 0.65 + pulse * 0.35).lineStyle(1.5 * k, 0x1a1408, 1);
    g.beginPath().moveTo(x + 13 * c, y + 13 * s).lineTo(x - 7 * c + 9 * s, y - 7 * s - 9 * c).lineTo(x - 2 * c, y - 2 * s).lineTo(x - 7 * c - 9 * s, y - 7 * s + 9 * c).closePath().fillPath().strokePath();
  }

  /** A point on screen (sx, sy) more than `m` outside the view's inner margin: where the way to it meets the edge (into edgeAt). */
  private toEdge(sx: number, sy: number, m: number) {
    const W = this.scale.width, H = this.worldH, k = this.k, px = this.px;
    if (sx > m && sx < W - m && sy > m && sy < H - m) return false;
    const cx = W / 2, cy = H / 2, ang = Math.atan2(sy - cy, sx - cx);
    const hw = W / 2 - m - Math.max(safe.left, safe.right) * px, hh = H / 2 - m - Math.max(safe.top, hudBoxes.deck ? 0 : safe.bottom) * px - 20 * k;
    const d = Math.min(hw / Math.max(0.001, Math.abs(Math.cos(ang))), hh / Math.max(0.001, Math.abs(Math.sin(ang))));
    const x = cx + Math.cos(ang) * d;
    let y = cy + Math.sin(ang) * d;
    // Never under a button: it goes up the edge until it is clear of them all.
    if (this.device === 'touch' && !hudBoxes.deck) for (let n = 0, hit = true; hit && n < 5; n++) {
      hit = false;
      for (const b of this.btns) { const r = b.r + 18 * k, dx = x - b.x; if (b.g.visible && Math.hypot(dx, y - b.y) < r - 1) { y = b.y - Math.sqrt(r * r - dx * dx); hit = true; } }
    }
    this.edgeAt.x = x; this.edgeAt.y = y; this.edgeAt.ang = ang;
    return true;
  }

  /**
   * A foe out of view winding up a shot (an archer's draw, a Sapper's pot, a Fire-Priest's cast, a Scribe's line, a
   * Carrier's swell, a Wisp's orb): a pip at the screen's edge pointing at it. A shape, not only a colour, so it reads
   * under the colour-vision filters: a dark-edged wedge toward the foe with a bar of light across its back.
   */
  private drawThreatPips(w: World) {
    const g = this.threatG!;
    g.clear();
    this.pipCount = 0;
    if (G.inCutscene || this.paused || w.player.dead) return;
    const ents = w.classic.ents;
    const pulse = 0.7 + Math.sin(this.time.now / 90) * 0.3;
    for (let i = 0; i < ents.length && this.pipCount < MAX_PIPS; i++) {
      const e = ents[i] as Entity & { aiming?: () => boolean };
      if (!e.isFoe || e.dying || e.remove || !e.aiming?.()) continue;
      this.pip(g, e.x, e.y - e.body.h * 0.6, TELL.dodge, pulse);
    }
    // The boss itself out of view (a phone held upright shows little to either side): a steady pip, red as it strikes.
    const b = w.boss ?? w.cboss ?? w.classic.boss;
    if (b && w.bossView && b.state !== 'dormant' && b.state !== 'intro' && !(b as { dying?: boolean }).dying) this.pip(g, b.x, w.player.feet - 40, b.state === 'attack' ? TELL.dodge : BONE, b.state === 'attack' ? pulse : 0.6);
  }
  private pip(g: Phaser.GameObjects.Graphics, wx: number, wy: number, color: number, pulse: number) {
    const cam = this.world.cameras.main, v = cam.worldView, k = this.k;
    {
      const sx = (wx - v.x) * cam.zoom, sy = (wy - v.y) * cam.zoom;
      if (sx > 0 && sx < this.scale.width && sy > 0 && sy < this.worldH) return;
      if (!this.toEdge(sx, sy, 22 * k)) return;
      const { x, y, ang } = this.edgeAt, c = Math.cos(ang), sn = Math.sin(ang);
      // The wedge: its point toward the foe, 11 px out, 7 either side.
      const tx = x + c * 11 * k, ty = y + sn * 11 * k, lx = x - sn * 7 * k - c * 3 * k, ly = y + c * 7 * k - sn * 3 * k, rx = x + sn * 7 * k - c * 3 * k, ry = y - c * 7 * k - sn * 3 * k;
      g.fillStyle(color, 0.18 * pulse).fillCircle(x, y, 15 * k);
      g.fillStyle(color, 0.7 + 0.3 * pulse).lineStyle(1.6 * k, 0x16060a, 1);
      g.fillTriangle(tx, ty, lx, ly, rx, ry).strokeTriangle(tx, ty, lx, ly, rx, ry);
      g.lineStyle(2 * k, 0xfff1d0, 0.9).lineBetween(lx + c * 2 * k, ly + sn * 2 * k, rx + c * 2 * k, ry + sn * 2 * k);
      this.pipXY[this.pipCount * 2] = x; this.pipXY[this.pipCount * 2 + 1] = y;
      this.pipCount++;
    }
  }

  /**
   * The boss's lane, in bone so it is never taken for the hero's own life: beside the status to the pause button, or
   * upright a row of its own under it. Returns whether it shows.
   */
  private drawBoss(w: World, touch: boolean, colRight: number, top: number, inScene: boolean) {
    const g = this.bossG, b = w.bossView, k = this.k, px = this.px, W = this.scale.width, up = this.scale.height > W;
    const show = !!(this.bossName && b && b.alive && b.state !== 'dormant' && b.state !== 'intro') && !inScene;
    this.bossTitle.setVisible(show); this.bossPct.setVisible(show);
    this.bossSubT = show ? Math.max(0, this.bossSubT - this.game.loop.delta / 1000) : this.bossSubT;
    this.bossSubText.setVisible(show && !touch && !!this.bossSub && this.bossSubT > 0);
    // Hidden, not only left undrawn: its key is put back by whoever wants it drawn afresh.
    g.setVisible(show);
    if (!show || !b) { box(hudBoxes.boss, 0, 0, 0, 0); return false; }
    const edge = Math.max(safe.right, 12) * px, x0 = up ? 16 * px : colRight + 36 * k, x1 = up ? W - 16 * px : W - edge - 64 * k, bw = Math.min(x1 - x0, 560 * k), bx = up ? x0 : x1 - bw, by = top + this.bossTitle.height + (up ? 2 : 0) * k;
    const f = Phaser.Math.Clamp(b.hp / b.maxHp, 0, 1);
    this.bossGhost = Phaser.Math.Linear(this.bossGhost, f, 0.05);
    const pf = b.state !== 'kneel' ? Phaser.Math.Clamp(b.poise / b.maxPoise, 0, 1) : -1, q = (v: number) => Math.round(v * bw), pct = Math.ceil(f * 100), bh = 12 * k;
    const key = `${q(f)},${q(this.bossGhost)},${pf < 0 ? -1 : q(pf)},${b.ward},${bx},${by},${bw},${b.phaseMarks.length}${this.bossName}`;
    if (key !== this.bossKey) {
      this.bossKey = key;
      g.clear();
      g.fillStyle(0x07060a, 0.8).fillRect(bx - k, by - k, bw + 2 * k, bh + 2 * k);
      g.fillStyle(BONE, 0.4).fillRect(bx, by, q(this.bossGhost), bh);
      g.fillStyle(b.ward ? DIM : BONE, 1).fillRect(bx, by, q(f), bh);
      for (const m of b.phaseMarks) g.fillStyle(0x07060a, 1).fillRect(bx + bw * m - k, by - 2 * k, 2 * k, bh + 4 * k);
      // Poise: when it empties, the boss kneels.
      if (pf >= 0) g.fillStyle(0x07060a, 0.8).fillRect(bx - k, by + bh + 2 * k, bw + 2 * k, 4 * k).fillStyle(DIM, 1).fillRect(bx, by + bh + 2 * k, q(pf), 3 * k);
      this.bossTitle.setText(calm(this.bossName!)).setScale(1);
      if (this.bossTitle.width > bw - 52 * k) this.bossTitle.setScale((bw - 52 * k) / this.bossTitle.width);
      this.bossTitle.setPosition(bx, by - 2 * k);
      this.bossPct.setText(b.ward ? `Warded ${pct}%` : `${pct}%`).setPosition(bx + bw, by - 2 * k);
      this.bossSubText.setText(this.bossSub).setPosition(bx, by + bh + 8 * k);
    }
    box(hudBoxes.boss, bx, by - this.bossTitle.displayHeight, bw, bh + this.bossTitle.displayHeight + 7 * k);
    return true;
  }

  /** Show (or with null, hide) the boss bar. */
  bossBar(name: string | null, sub = '') {
    if (name && name !== this.bossName) this.bossSubT = 6;
    this.bossName = name; this.bossSub = sub; this.bossKey = '';
    if (name) this.bossGhost = 1;
  }

  /** A boss speaks (null to clear). `secs`: a line said mid-fight, which goes by itself unless another has taken its place. */
  caption(text: string | null, secs = 0) {
    const m = text ? /^([^]*?)[\n·]\s*([1-3]? ?[A-Z][a-z]+ [\d:,-]+ \(KJV\))$/.exec(text.trim()) : null;
    // Upright the two would stand on the same ground: the room's name makes way.
    if (text && this.scale.height > this.scale.width) { this.tweens.killTweensOf(this.roomText); this.roomText.setAlpha(0); }
    this.sayT = text ? secs : 0; this.sayAt = this.time.now;
    G.ui?.caption(m ? m[1].trim() : text, m?.[2]);
  }

  /** The letterbox bars of a boss's entrance. */
  cinematicBars(on: boolean) { this.barsOn = on; }
  /** How far the letterbox has closed in (0–1); the screen effects grade and grain with it. */
  get letterbox() { return this.barsAmt; }

  private drawBars() {
    const was = this.barsAmt;
    this.barsAmt = Phaser.Math.Clamp(this.barsAmt + (this.barsOn ? 0.08 : -0.08), 0, 1);
    if (this.barsAmt === was && (was === 0 || was === 1)) return;
    const g = this.barsG.clear();
    if (this.barsAmt <= 0) return;
    const W = this.scale.width, H = this.worldH, h = H * 0.09 * this.barsAmt;
    g.fillStyle(0x000000, 1).fillRect(0, 0, W, h).fillRect(0, H - h, W, h);
  }

  roomEntered(r: RoomDef) {
    this.roomText.setText(r.name).setAlpha(1);
    this.tweens.killTweensOf(this.roomText);
    this.tweens.add({ targets: this.roomText, alpha: 0, delay: 3000, duration: 800 });
  }

  /** What the world is hinting at, in the page's hint lane. */
  setHint(text: string | null) {
    const said = text ? this.keyNames(text) : '';
    if (said === this.hintText.text) return;
    this.hintText.text = said; this.hintText.el?.remove(); this.hintText.el = null;
    if (!said) return;
    const e = this.hintText.el = document.createElement('div'); e.className = 'hint'; e.textContent = said;
    document.querySelector('#ui > .toasts')?.prepend(e);
  }

  setInteract(label: string | null) { this.interactLabel = label; }

  /** Hints name actions as {attack}; show the button or key for the device in use. */
  private keyNames(text: string) {
    const dev = this.world.controls.device;
    const namesOfSkills = skillSlots(this.world.save).map((id) => id ? calm(SKILLS[id].short) : 'an empty skill'), face = (a: Action) => buttonFace(a, this.world.player.hero);
    const names: Record<string, [string, string, string]> = {
      move: ['the left stick', 'A / D or the arrows', 'the left stick'],
      attack: [face('attack'), 'J', '□ / X'], jump: [face('jump'), 'Space', '✕ / A'], dodge: [face('dodge'), 'L', '○ / B'], interact: ['the context button', 'F', 'D-pad ↑'],
      heavy: [heavyButtonFor(this.world.player.hero) ? face('heavy') : `a held ${face('attack')}`, 'K', '△ / Y'], parry: [face('parry'), 'I', 'L1'], heal: [face('heal'), 'H', 'D-pad ↓'],
      skill1: [namesOfSkills[0], 'Q', 'R1'], skill2: [namesOfSkills[1], 'E', 'L2'], skill3: [namesOfSkills[2], 'R', 'R2'],
      left: ['the stick', 'A / ←', 'the stick'], right: ['the stick', 'D / →', 'the stick'], chain: ['Hook', 'Y', '↓ + △ / Y'], down: ['the stick down', 'S / ↓', 'down'], up: ['the stick up', 'W / ↑', 'up'],
    };
    const i = dev === 'touch' ? 0 : dev === 'keyboard' ? 1 : 2;
    return text.replace(/\{(\w+)\}/g, (_m, a: string) => names[a]?.[i] ?? controlName(a as Action, this.world.player.hero));
  }

  toast(text: string) { G.ui?.toast(text); }
  banner(title: string, sub: string) { G.ui?.banner(title, sub); }

  /** The pause menu: the original's sectioned menu (src/ui/menu.ts) over a held world. */
  togglePause() {
    const w = this.world;
    if (this.paused) { closeMenu(); return; }
    w.persist();
    // It opens on the hero in play, on the kind of page last open.
    openMenu();
  }

  // ---------------------------------------------------------------- the buttons

  private buildTouch() {
    const { k, T } = this;
    this.input.addPointer(4);
    this.touchUi = this.add.container(0, 0).setDepth(50);
    this.gaugeG = this.add.graphics();
    this.ring = this.add.circle(0, 0, 30, 0, 0).setVisible(false);
    const mk = (a: Action): Btn => {
      const [kind, icon] = LOOK[a]!, g = this.add.image(0, 0, plate(this, kind, 24 * k)), i = this.add.image(0, 0, glyph(this, icon || 'abilities', css(BONE), 24 * k));
      const t = this.add.text(0, 0, '', { fontFamily: READ, fontSize: `${12 * Math.min(1.2, T) * k}px`, fontStyle: '600', color: css(BONE), stroke: BLACK, strokeThickness: 3 * k }).setOrigin(0.5, 0);
      const c = this.add.text(0, 0, '', { fontFamily: READ, fontSize: `${18 * Math.min(1.2, T) * k}px`, fontStyle: '600', color: css(SOFT) }).setOrigin(0.5).setVisible(false), n = this.badge();
      return { a, g, i, t, n, c, x: 0, y: 0, r: 24 * k, down: false, live: true, fade: 1, behind: false, kind, icon: '', word: '', scale: 1 };
    };
    this.btns = (['attack', 'jump', 'dodge', 'parry', 'interact', 'heal', ...SLOTS.map((_, i) => `skill${i + 1}`), 'echo', 'switch', 'transform', 'ultimate', 'sub', 'chain', 'heavy'] as Action[]).map(mk);
    this.stick.base = this.add.circle(0, 0, 54 * k, GROUND, 0.25).setStrokeStyle(1.5 * k, EDGE, 0.9).setVisible(false);
    this.stick.knob = this.add.circle(0, 0, 26 * k, PRESS, 0.95).setVisible(false);
    this.touchUi.add([this.stick.base, this.stick.knob, ...this.btns.map((b) => b.g), this.gaugeG, ...this.btns.flatMap((b) => [b.i, b.c]), this.ring, ...this.btns.flatMap((b) => [b.t, b.n])]);
    onSettingsChange(() => { if (this.scene.isActive()) this.placeTouch(); });
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
  }

  private placeTouch() {
    const { px, k } = this, W = this.scale.width / px, H = this.scale.height / px, touch = this.world.controls.device === 'touch';
    measureSharedSafe();
    let x = W * px - Math.max(safe.right, 16) * px - 23 * k;
    for (const b of this.btns) {
      if (touch) {
        const p = controlSpot(b.a === 'ultimate' ? 'rally' : b.a === 'transform' ? 'mantle' : b.a, W, H, settings.touchScale, settings.touchLayout ?? {}, settings.leftHanded);
        b.x = p.cx * px; b.y = p.cy * px; b.r = p.r * px;
      } else if (b.a === 'interact') { b.x = (W * px) / 2; b.y = H * px - (safe.bottom + 14) * px - (H > W ? 122 : 44) * k; b.r = 22 * k; }
      b.icon = '';
    }
    // The keys and a pad need no buttons to press, only what is ready and on what key: one row at the corner, closer set
    // where the screen is narrow (upright, what can be done here stands over it).
    const step = Math.min(56 * k, (x - Math.max(safe.left, 16) * px - 23 * k) / (BAR.length - 1));
    if (!touch) for (const [a] of BAR) { const b = this.btns.find((q) => q.a === a)!; b.r = 23 * k; b.x = x; b.y = H * px - (safe.bottom + 14) * px - 44 * k; x -= step; }
    this.stickHome();
    this.gaugeKey = this.lanes = '';
  }
  /** On the deck the stick rests in view; elsewhere it comes up under the thumb. */
  private stickHome() {
    const px = this.px, s = this.stick, deck = hudBoxes.deck > 0, at = controlSpot('stick', this.scale.width / px, this.scale.height / px, settings.touchScale, settings.touchLayout ?? {}, settings.leftHanded);
    const x = at.cx * px, y = at.cy * px, r = at.r * px;
    s.base!.setRadius(r).setPosition(x, y).setVisible(deck); s.knob!.setRadius(r * 0.42).setPosition(x, y).setVisible(deck);
  }

  /** Seconds the fight lingers after the last foe nearby, so buttons do not flicker away mid-fight. */
  private fightT = 0;
  /** A fight is on: a boss, or a foe within most of a screen, or a blow taken lately. */
  private fighting(w: World) {
    const p = w.player, v = w.cameras.main.worldView;
    if (w.classic.bossActive || w.boss) return true;
    for (const e of w.classic.ents) if (e.isFoe && !e.dying && !e.remove && Math.abs(e.x - p.x) < v.width * 0.75 && Math.abs(e.y - p.feet) < 180) return true;
    return p.hp < p.maxHp && this.time.now - (this.hurtAt ?? -1e9) < 3000;
  }
  private hurtAt?: number;
  /** Screen points of the actors this frame (x, y pairs), reused. */
  private under: number[] = [];
  private lastHp = 0;

  /** Whether a button applies now. */
  private want(a: Action, touch: boolean, smart: boolean, fight: boolean): boolean {
    const w = this.world, s = w.save, p = w.player, echoes = s.echoes.length > 0;
    switch (a) {
      case 'interact': return !!this.interactLabel;
      case 'echo': return touch && (echoes || p.hero === 'uri');
      case 'switch': return touch && echoes && fight && p.hero !== 'uri';
      case 'heavy': return touch && heavyButtonFor(p.hero) && (fight || this.coachAction === 'heavy');
      case 'parry': return touch && fight;
      case 'skill1': case 'skill2': case 'skill3': {
        if (!fight) return false;
        const slots = skillSlots(s);
        if (slots[Number(a[5]) - 1]) return true;
        // An empty one only where it can be filled (its press says where), or with Smart buttons off.
        return touch && (!smart || (!!s.flags.relic_taken && s.abilities.length > (slots[0] ? 1 : 0) + (slots[1] ? 1 : 0) + (slots[2] ? 1 : 0)));
      }
      case 'heal': return !smart || (s.balm + wildVials() > 0 && p.hp < p.maxHp);
      // A gauge shows while it fills in a fight, and whenever it is full.
      case 'transform': return formLevel(s) >= 25 && (!smart || p.mantleT > 0 || p.formT > 0 || (s.mantle ?? 0) >= 100 || (fight && (s.mantle ?? 0) > 0));
      case 'ultimate': return !!s.flags.relic_taken && (!smart || s.rally >= 100 || (fight && s.rally > 0));
      case 'sub': return (!!s.sub || p.formed) && fight;
      case 'chain': return touch && hasChains(s) && p.hero === 'elior' && !p.unshorn && (fight || w.waymarks.ready);
      default: return touch;
    }
  }

  /** Which buttons show. With Smart buttons on (the default), each appears only when it applies and fades in and out
   * where it stands, so nothing moves under a thumb; strike, jump and dodge always stay. */
  private updateInteractBtn(touch = this.device === 'touch') {
    const w = this.world, p = w.player, dt = Math.min(0.05, this.game.loop.delta / 1000);
    if (p.hp < this.lastHp) this.hurtAt = this.time.now;
    this.lastHp = p.hp;
    this.fightT = this.fighting(w) ? 3 : Math.max(0, this.fightT - dt);
    const smart = settings.smartButtons !== false, fight = !smart || this.fightT > 0;
    // Foes and the hero, in this scene's pixels, so a button they stand behind can turn see-through.
    const cam = w.cameras.main, v = cam.worldView, z = cam.zoom, under = this.under;
    under.length = 0;
    if (touch && !hudBoxes.deck) {
      under.push((p.x - v.x) * z, (p.feet - 24 - v.y) * z);
      for (const e of w.classic.ents) if (e.isFoe && !e.dying && !e.remove && e.x > v.x && e.x < v.right) under.push((e.x - v.x) * z, (e.y - e.body.h / 2 - v.y) * z);
    }
    for (const x of this.btns) {
      // A held button stays until it is let go.
      x.live = this.want(x.a, touch, smart, fight) || x.down;
      x.fade = Phaser.Math.Clamp(x.fade + (x.live ? dt : -dt) * 7, 0, 1);
      x.behind = false;
      for (let i = 0; i < under.length && !x.behind; i += 2) x.behind = !x.down && Math.hypot(under[i] - x.x, under[i + 1] - x.y) < x.r * 1.3;
    }
  }

  /** What each button looks like this frame. The one place that decides it. */
  private drawButtons(w: World, touch: boolean) {
    const { k, px } = this, s = w.save, p = w.player, slots = skillSlots(s), pad = this.device === 'gamepad', op = settings.touchOpacity / 0.55;
    let gk = '';
    for (const b of this.btns) {
      const on = b.fade > 0.02;
      if (b.g.visible !== on) { b.g.setVisible(on); if (!on) { b.i.setVisible(false); b.t.setVisible(false); b.n.setVisible(false); b.c.setVisible(false); } }
      if (!on) continue;
      let icon = HERO_ICON[b.a]?.[p.hero] ?? LOOK[b.a]![1], kind = LOOK[b.a]![0], count = '', secs = 0, able = true, art = '';
      const slot = b.a.startsWith('skill') ? Number(b.a[5]) - 1 : -1;
      if (slot >= 0) {
        const id = slots[slot];
        if (id) { art = abilityIconKey(id, p.formT > 0 && isFormSkill(id)); secs = p.cds[id]; able = s.ce >= SKILLS[id].cost; } else able = false;
      } else if (b.a === 'heal') { const n = s.balm + wildVials(); count = String(n); able = n > 0; }
      else if (b.a === 'sub') { if (p.formed && p.hero !== 'tirzah') icon = 'reach'; else { icon = s.sub === 'holy_water' ? 'water' : SUBS[s.sub as SubId]?.icon ?? 'dagger'; count = String(s.hearts ?? 0); able = (s.hearts ?? 0) > 0; } }
      else if (b.a === 'echo') { const n = p.hero === 'uri' ? 0 : w.classic.squad.echoes.length; if (n) count = String(n); if (p.hero === 'uri' && p.flame.out) count = 'On'; }
      else if (b.a === 'switch') { secs = w.classic.squad.switchCd; }
      else if (b.a === 'ultimate' || b.a === 'transform') {
        const form = b.a === 'transform' && !!p.formKey, v = form ? 100 : Math.min(100, Math.floor(b.a === 'ultimate' ? s.rally : s.mantle ?? 0));
        if (form) secs = p.formT || p.mantleT; else if (v >= 100) kind = 'full';
        if (kind !== 'full') gk += `${b.a}${v}${Math.round(b.fade * 20)}${b.behind};`;
      }
      // Its plate, picture and place change only when what it shows does.
      const look = `${kind}${art || icon}${b.down}`;
      if (look !== b.icon) {
        if (kind === 'full' && b.kind !== 'full' && b.icon && !calmMotion()) { b.scale = 0.92; this.tweens.add({ targets: b, scale: 1, duration: 160, ease: 'Quad.out' }); }
        b.icon = look; b.kind = kind;
        b.g.setTexture(plate(this, kind, b.r, b.down)).setPosition(b.x, b.y);
        const size = b.r * (art ? 1.3 : kind === 'strike' ? 1.12 : 1.05);
        b.i.setTexture(art || glyph(this, icon, kind === 'strike' || kind === 'full' ? INK : css(BONE), size)).setPosition(b.x, b.y).setDisplaySize(size, size);
        b.c.setPosition(b.x, b.y); b.n.setPosition(b.x + b.r * 0.78, b.y - b.r * 0.78); b.t.setPosition(b.x, b.y + b.r + 3 * k);
      }
      const press = (b.down ? 0.94 : 1) * b.scale; b.g.setScale(press);
      const dim = b.behind ? 0.45 : 1, plateA = touch ? Math.min(1, op) : 1, a = b.fade * dim * (able ? 1 : 0.5);
      b.g.setAlpha(plateA * b.fade * (b.behind ? 0.28 : 1) * (able ? 1 : 0.7)); b.i.setAlpha(a * Math.max(0.6, plateA)).setVisible(secs <= 0);
      b.c.setVisible(secs > 0).setAlpha(b.fade * dim); if (secs > 0) { const t = String(Math.ceil(secs)); if (b.c.text !== t) b.c.setText(t); }
      const badge = count && (b.a !== 'echo' || touch); b.n.setVisible(!!badge).setAlpha(b.fade * dim); if (badge && b.n.text !== count) b.n.setText(count);
      // The word under it: its key or pad button off a touch screen, its name on one when names are asked for.
      let word = '';
      if (b.a === 'interact') { const l = this.interactLabel ?? b.t.text; word = touch ? l : `${pad ? 'D-pad ↑' : 'F'}  ${this.interactLabel ?? ''}`; }
      else if (!touch) { const row = BAR.find((q) => q[0] === b.a); word = row?.[1] ? row[pad ? 2 : 1] : input.label(b.a); if (slot >= 0 && slots[slot]) word += ` · ${SKILLS[slots[slot]!].cost}`; }
      else if (b.a === 'chain') word = w.waymarks.ready ? 'Hook' : 'Chains';
      else if (slot >= 0) word = slots[slot] ? SKILLS[slots[slot]!].short : 'Empty';
      else word = b.a === 'echo' && p.hero === 'uri' && p.flame.out ? 'Orc out' : b.a === 'sub' && p.formed && p.hero !== 'tirzah' ? 'Throw' : buttonFace(b.a, p.hero);
      if (word !== b.word) { b.word = word; b.t.setText(calm(word)); }
      b.t.setVisible(b.a === 'interact' ? b.live : (!touch || settings.buttonLabels) && b.fade > 0.6).setAlpha(b.fade * dim);
    }
    if (gk !== this.gaugeKey) {
      this.gaugeKey = gk;
      const g = this.gaugeG.clear();
      for (const b of this.btns) if ((b.a === 'ultimate' || b.a === 'transform') && b.fade > 0.02 && b.kind !== 'full') {
        const v = b.a === 'transform' && p.formKey ? 1 : Math.min(1, (b.a === 'ultimate' ? s.rally : s.mantle ?? 0) / 100), r = b.r + 1.5 * px, a = b.fade * (b.behind ? 0.45 : 1);
        g.lineStyle(4 * k, 0x07060a, 0.7 * a).strokeCircle(b.x, b.y, r).lineStyle(3 * k, p.formKey && b.a === 'transform' ? GOLD : SOFT, a).beginPath().arc(b.x, b.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * v, false).strokePath();
      }
    }
    // A hook-ring in the chain's reach rings the Chains button in light; a lesson rings the button it teaches.
    const taught = this.coachAction && !G.paused && !G.inCutscene ? this.btns.find((b) => b.a === this.coachAction) : null, hook = w.waymarks.ready ? this.btns.find((b) => b.a === 'chain') : null, lit = taught ?? hook;
    this.ring.setVisible(!!lit && lit.fade > 0.02);
    if (lit) this.ring.setPosition(lit.x, lit.y).setRadius(lit.r + 5 * k).setStrokeStyle(3.5 * k, taught ? GOLD : BONE, taught && !calmMotion() ? 0.7 + Math.sin(this.time.now / 140) * 0.3 : 1);
  }

  // ---------------------------------------------------------------- the Echo wheel

  /** Open the Echo command wheel at a page; the world waits while it is up. */
  openWheel(page: WheelPage = 'main') { this.wheel.show(page, this.k, this.T); }
  closeWheel(resume = true) { this.wheel?.close(resume); }
  pickWheel(i: number) { this.wheel.pick(i); }
  wheelInput(dt: number) { this.wheel.input(dt); }

  // ---------------------------------------------------------------- fingers

  private btnAt(x: number, y: number) {
    // The nearest within a forgiving ring, a little larger than the drawn plate.
    let best: Btn | null = null, near = 1.25;
    for (const b of this.btns) {
      if (!b.live) continue;
      const d = Math.hypot(x - b.x, y - b.y) / Math.max(b.r, 1);
      if (d < near) { near = d; best = b; }
    }
    return best;
  }

  private onDown(p: Phaser.Input.Pointer) {
    if (this.paused || this.wheelOpen || (!p.wasTouch && this.device !== 'touch')) return;
    for (const c of Object.values(this.chips)) if (c.shown && Math.hypot(p.x - c.g.x, p.y - c.g.y) < 24 * this.k) return;
    if (this.menuBtn.visible && this.menuBtn.getBounds().contains(p.x, p.y)) return;
    const c = this.world.controls;
    const b = this.touchUi.visible ? this.btnAt(p.x, p.y) : null;
    if (b) {
      b.down = true;
      b.g.setData('pid', p.id);
      haptic('light'); c.setTouch(b.a, true);
      return;
    }
    // The stick follows the saved centre; a touch on its half can float it.
    const home = controlSpot('stick', this.scale.width / this.px, this.scale.height / this.px, settings.touchScale, settings.touchLayout ?? {}, settings.leftHanded);
    if ((settings.leftHanded ? p.x > this.scale.width * 0.5 : p.x < this.scale.width * 0.5) && this.stick.id < 0) {
      this.stick.id = p.id;
      this.stick.ox = settings.touchLayout?.stick ? home.cx * this.px : p.x;
      this.stick.oy = settings.touchLayout?.stick ? home.cy * this.px : p.y;
      this.stick.base!.setPosition(this.stick.ox, this.stick.oy).setVisible(true);
      this.stick.knob!.setPosition(this.stick.ox, this.stick.oy).setVisible(true);
      c.setTouchAxis(0);
    }
  }

  private onMove(p: Phaser.Input.Pointer) {
    if (p.id !== this.stick.id) return;
    const k = this.k, c = this.world.controls;
    const dx = p.x - this.stick.ox, dy = p.y - this.stick.oy;
    const max = 46 * k, len = Math.hypot(dx, dy), m = Math.min(1, max / Math.max(1, len));
    this.stick.knob!.setPosition(this.stick.ox + dx * m, this.stick.oy + dy * m);
    // A small dead zone, then full speed quickly: thumbs are imprecise.
    const ax = Math.abs(dx) < 8 * k ? 0 : Phaser.Math.Clamp(dx / (max * 0.7), -1, 1);
    c.setTouchAxis(ax, Math.abs(dy) < 8 * k ? 0 : Phaser.Math.Clamp(dy / (max * 0.7), -1, 1));
    c.setTouch('down', dy > max * 0.6);
    c.setTouch('up', dy < -max * 0.6);
  }

  private onUp(p: Phaser.Input.Pointer) {
    const c = this.world.controls;
    if (p.id === this.stick.id) {
      this.stick.id = -1;
      this.stickHome();
      c.setTouchAxis(0);
      c.setTouch('down', false);
      c.setTouch('up', false);
    }
    for (const b of this.btns) if (b.down && b.g.getData('pid') === p.id) {
      b.down = false;
      c.setTouch(b.a, false);
    }
  }
}
