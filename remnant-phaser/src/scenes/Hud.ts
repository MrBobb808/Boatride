// The HUD and touch controls, drawn over the world in screen pixels (device
// pixels: `k` is CSS-to-device, so sizes below are written in CSS px × k).
// Top-left: level, health, experience, silver. Toasts under it, banners in the
// middle, the room name and hints top-right. On touch: a floating stick on the
// left half, attack / jump / dodge on the right, and a context button to talk,
// rest or open. Everything stays inside the iPhone's safe areas.

import { num } from '../../../remnant/src/core/fmt';
import { KIT_PAGES } from '../game/heroKitMenu';
import Phaser from 'phaser';
import { STYLE_NAMES, STYLE_HELP, RANKS, type PlayableHero } from '../game/style';
import { buttonFace } from '../game/moveInfo';
import { xpToNext, type RoomDef } from '../shared';
import { SKILLS, SLOTS, skillSlots, ARCHER, ARCHER_IDS } from '../game/abilities';
import { heroLevel, formLevel, archerLevel } from '../game/archer';
import { echoName } from '../../../remnant/src/game/state';
import { bakeAbilityIcons, abilityIconKey } from '../game/abilityIcons';
import { bakeActionIcons, actionIconKey } from '../game/actionIcons';
import { dpr } from '../game/screen';
import { measureSafe, safe } from '../game/safe';
import type { Action } from '../game/controls';
import type { World } from './World';
import { openMenu, closeMenu, isMenuOpen, menuTab } from '../../../remnant/src/ui/menus';
import { settings, onSettingsChange } from '../classic/shim/settings';
import { controlSpot, addHostControl } from '../../../remnant/src/ui/touch';
import { hasChains } from '../game/chains';
import { heavyButtonFor } from '../game/moveInfo';
// The CHAINS button is this build's own: along the bottom row past the first skill, and movable like the rest.
addHostControl({ id: 'chain', icon: 'chains', size: 50, dx: 228, dy: -26, label: 'Chains' });
// Heavy (game/moveInfo.ts: Uri's and Barak's in fights unless it is switched off, the others' when asked for): in the
// ring's one free place, between Parry, Dodge and Balm. The layout editor has it unless it is switched off.
addHostControl({ id: 'heavy', icon: 'greatsword', size: 46, dx: 97, dy: 109, label: 'Heavy', when: () => settings.heavyButton !== false });
import { drawIsland, islandSide } from '../../../remnant/src/ui/island';
import { measureSafe as measureSharedSafe } from '../../../remnant/src/ui/safe';
import { haptic } from '../../../remnant/src/core/haptics';
import { icon } from '../../../remnant/src/ui/icons';
import { guidePoint } from '../../../remnant/src/game/guide';
import { showHint } from '../game/guideHint';
import { G } from '../classic/shim/ctx';
import { TELL } from '../game/tells';
import type { Entity } from '../../../remnant/src/game/entity';
import { audio } from '../classic/shim/audio';
import { input } from '../classic/shim/input';
import { songs } from '../../../remnant/src/audio/songs';
import { wildVials, wildClock, wildHexed } from '../game/wilderness/run';

const GOLD = '#e2b85a', BONE = '#ddd4c6';
/** At most this many threat pips at once (Hud.drawThreatPips). */
const MAX_PIPS = 6;

/** This frame's HUD boxes in screen pixels, [x, y, w, h] (zero when absent), for layout checks. */
export const hudBoxes = { column: [0, 0, 0, 0], boss: [0, 0, 0, 0] };
const box = (b: number[], x: number, y: number, w: number, h: number) => { b[0] = x; b[1] = y; b[2] = w; b[3] = h; };

interface Btn { a: Action; x: number; y: number; r: number; label: string; i: Phaser.GameObjects.Image; g: Phaser.GameObjects.Arc; t: Phaser.GameObjects.Text; down: boolean; live: boolean; fade: number; behind: boolean }

const pre1 = (s: { summonPreset?: string }) => (s.summonPreset ?? 'all') === 'one';
/** Each hero's own character, equipment and skill pages (Elior's are the original's), and back to Elior's. */
/** What Heavy is for each hero: the great swing, the full draw, the flame, the leaping bolt. */
const HEAVY_ICON: Record<PlayableHero, string> = { elior: 'greatsword', tirzah: 'bow', uri: 'pillar', barak: 'arc' };
const HERO_PAGES: Record<string, Record<string, string>> = {
  tirzah: { character: 'tz_character', equipment: 'tz_equipment', skills: 'tz_skills', moves: 'tz_moves' },
  uri: KIT_PAGES.uri, barak: KIT_PAGES.barak,
};
const ELIOR_PAGE: Record<string, string> = Object.fromEntries(Object.values(HERO_PAGES).flatMap((m) => Object.entries(m).map(([a, b]) => [b, a])));

export class Hud extends Phaser.Scene {
  get paused() { return isMenuOpen(); }
  private k = 1;
  private bars!: Phaser.GameObjects.Graphics;
  private levelText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private silverText!: Phaser.GameObjects.Text;
  /** What the health and silver lines say, so they are written only when a number moves. */
  private shownHp = NaN;
  private shownMax = NaN;
  private shownSilver = NaN;
  private roomText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private bannerBox?: Phaser.GameObjects.Container;
  private toasts: Phaser.GameObjects.Text[] = [];
  private hpGhost = 1;
  btns: Btn[] = [];
  private stick = { id: -1, ox: 0, oy: 0, base: null as Phaser.GameObjects.Arc | null, knob: null as Phaser.GameObjects.Arc | null };
  private touchUi!: Phaser.GameObjects.Container;
  private interactLabel: string | null = null;
  private menuBtn!: Phaser.GameObjects.Text;
  private pausePointer = -1;
  private heroBtn!: Phaser.GameObjects.Text;
  private styleBtn!: Phaser.GameObjects.Text;
  /** AUTO, in the survival modes only (game/autoBattle.ts). */
  private autoBtn!: Phaser.GameObjects.Text;
  private styleRank!: Phaser.GameObjects.Text;
  /** The keyboard and pad skill bar along the bottom (touch has its buttons). */
  private skillBar!: Phaser.GameObjects.Container;
  private skillG!: Phaser.GameObjects.Graphics;
  private skillTexts: Phaser.GameObjects.Text[] = [];
  /** The skill bar's ability icons, and the recharge shade drawn over them. */
  private skillIcons: Phaser.GameObjects.Image[] = [];
  private skillCdG!: Phaser.GameObjects.Graphics;
  /** Cooldown shading over the touch buttons. */
  private cdG!: Phaser.GameObjects.Graphics;
  private balmText!: Phaser.GameObjects.Text;
  private bossName: string | null = null;
  private bossSub = '';
  private bossGhost = 1;
  private bossG!: Phaser.GameObjects.Graphics;
  private bossTitle!: Phaser.GameObjects.Text;
  private bossSubText!: Phaser.GameObjects.Text;
  /** A boss's spoken line, along the bottom, and the letterbox of its entrance. */
  private captionText!: Phaser.GameObjects.Text;
  /** The caption is a line said mid-fight, under the boss's bar. */
  private said = false;
  /** The menus' tips over the canvas (DOM), and the box they filled when their number last changed. */
  private tipBox: Element | null = null;
  private tipN = 0;
  private tipArea = { right: 0, top: 0, bottom: 0 };
  /** How many Echoes are out, under the silver. */
  private echoText!: Phaser.GameObjects.Text;
  private coachAction: string | null = null;
  private islandTex?: Phaser.Textures.CanvasTexture;
  private islandImg?: Phaser.GameObjects.Image;
  private guideText?: Phaser.GameObjects.Text;
  /** The objective as a chip under the column: tap it (or O) for the guide's card. */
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
  private powerText!: Phaser.GameObjects.Text;
  /** The Echo command wheel (the original's ui/ui.ts openWheel): open while it is shown, and the world waits. */
  wheelOpen = false;
  private wheelBox?: Phaser.GameObjects.Container;
  private wheelItems: { label: string; on?: boolean; page?: boolean; run: () => void; t: Phaser.GameObjects.Text }[] = [];
  private wheelSel = 0;
  /** Which eight Echoes the Choose page shows. */
  private choosePage = 0;
  private wheelNavT = 0;
  private barsG!: Phaser.GameObjects.Graphics;
  private barsAmt = 0;
  private barsOn = false;

  constructor() { super('hud'); }

  private get world() { return this.scene.get('world') as World; }

  create() {
    this.world.controls.flush();
    // Phaser reuses this scene after Continue and rotation, but destroys its objects.
    this.skillTexts = []; this.skillIcons = []; this.toasts = []; this.bannerBox = this.guideText = this.guideChip = this.guideArrow = this.threatG = this.wheelBox = undefined; this.pipCount = 0;
    this.wheelItems = []; this.wheelOpen = false; this.wheelSel = this.wheelNavT = 0;
    this.interactLabel = this.coachAction = null;
    this.hpGhost = this.bossGhost = 1; this.barsAmt = 0; this.pausePointer = -1;
    this.stick.id = -1; this.stick.base = this.stick.knob = null;
    // Device pixels, times the original's HUD scale for the screen size.
    const cw = this.scale.width / dpr(), ch = this.scale.height / dpr();
    this.k = dpr() * Phaser.Math.Clamp(Math.min(ch / 430, cw / 900), 0.85, 1.6);
    measureSafe(); measureSharedSafe();
    const coach = (event: Event) => { this.coachAction = (event as CustomEvent).detail; };
    document.addEventListener('remnant-coach', coach);
    this.events.once('shutdown', () => { document.removeEventListener('remnant-coach', coach); if (this.islandTex) this.textures.remove(this.islandTex.key); this.islandTex = undefined; this.islandImg = undefined; });
    const k = this.k;
    const font = (px: number, color = BONE, bold = false) => ({ fontFamily: 'Cinzel, Georgia, serif', fontSize: `${px * k}px`, color, fontStyle: bold ? 'bold' : '', stroke: '#07050a', strokeThickness: 3 * k });
    this.bars = this.add.graphics();
    this.levelText = this.add.text(0, 0, '', font(12, '#f6dea0', true)).setOrigin(0.5);
    this.hpText = this.add.text(0, 0, '', font(8.5)).setOrigin(1, 0.5);
    this.silverText = this.add.text(0, 0, '', font(8.5)).setOrigin(0, 0.5);
    this.shownHp = this.shownMax = this.shownSilver = NaN;
    this.roomText = this.add.text(0, 0, '', font(9, GOLD)).setOrigin(1, 0).setAlpha(0);
    this.hintText = this.add.text(0, 0, '', { ...font(10), fontFamily: 'Georgia, serif', fontStyle: 'italic', wordWrap: { width: 260 * k }, align: 'center' }).setOrigin(0.5, 0).setAlpha(0);
    this.menuBtn = this.add.text(0, 0, '❚❚', font(14, BONE)).setOrigin(1, 0).setInteractive({ useHandCursor: true }).setPadding(10 * k, 6 * k, 10 * k, 6 * k);
    // DOM Resume can close its overlay before Phaser processes the release.
    // Only a press that began on this canvas button may activate it.
    this.menuBtn.on('pointerdown', (p: Phaser.Input.Pointer) => { if (!this.paused) this.pausePointer = p.id; });
    this.menuBtn.on('pointerout', () => { this.pausePointer = -1; });
    this.menuBtn.on('pointerup', (p: Phaser.Input.Pointer) => {
      const pressedHere = this.pausePointer === p.id;
      this.pausePointer = -1;
      if (pressedHere) this.togglePause();
    });
    // Small chips under Elior's column: they stay reachable without covering the fight.
    this.heroBtn = this.add.text(0,0,'',font(8,'#a6efdc',true)).setOrigin(0,0.5).setPadding(7*k,5*k).setBackgroundColor('rgba(16,35,41,0.82)').setInteractive({useHandCursor:true}).setName('hero_swap');
    this.styleBtn = this.add.text(0,0,'',font(8,'#f6dea0',true)).setOrigin(0,0.5).setPadding(7*k,5*k).setBackgroundColor('rgba(39,32,48,0.82)').setInteractive({useHandCursor:true}).setName('style_cycle');
    this.autoBtn = this.add.text(0,0,'',font(8,'#ffe9a8',true)).setOrigin(0,0.5).setPadding(7*k,5*k).setBackgroundColor('rgba(48,36,12,0.82)').setInteractive({useHandCursor:true}).setName('auto_battle').setVisible(false);
    this.styleRank = this.add.text(0,0,'',font(16,'#e7c979',true)).setOrigin(1,0).setName('style_rank');
    // The objective chip: tap it for the guide's card (O on a keyboard).
    const chip = this.guideChip = this.add.text(0, 0, '', font(8.5, GOLD, true)).setOrigin(0, 0.5).setPadding(7 * k, 5 * k).setBackgroundColor('rgba(40,30,12,0.84)').setInteractive({ useHandCursor: true }).setName('guide_hint').setDepth(5);
    chip.on('pointerdown', (pt: Phaser.Input.Pointer) => { if (pt.wasTouch) input.setDevice('touch'); chip.setData('pid', pt.id); });
    chip.on('pointerout', () => chip.setData('pid', -1));
    chip.on('pointerup', (pt: Phaser.Input.Pointer) => { const ok = chip.getData('pid') === pt.id; chip.setData('pid', -1); if (ok && !G.inCutscene) showHint(); });
    this.guideArrow = this.add.graphics().setDepth(5);
    this.threatG = this.add.graphics().setDepth(5);
    for (const [button,run] of [[this.heroBtn,()=>{if(this.world.player.switchHero())this.world.persist();}], [this.styleBtn,()=>this.openWheel('heroes')], [this.autoBtn,()=>{this.world.toggleAuto();}]] as const) {
      button.on('pointerdown',(p:Phaser.Input.Pointer)=>{if(p.wasTouch)input.setDevice('touch');button.setData('pid',p.id);});
      button.on('pointerout',()=>button.setData('pid',-1));
      button.on('pointerup',(p:Phaser.Input.Pointer)=>{const ok=button.getData('pid')===p.id;button.setData('pid',-1);if(ok&&this.world.canUseKit)run();});
    }
    this.balmText = this.add.text(0, 0, '', font(8.5)).setOrigin(0, 0.5);
    this.echoText = this.add.text(0, 0, '', font(8, '#e2d6b8')).setOrigin(0, 0.5);
    this.bossG = this.add.graphics();
    this.bossTitle = this.add.text(0, 0, '', font(11, '#f6dea0', true)).setOrigin(0.5);
    this.bossSubText = this.add.text(0, 0, '', { ...font(9.5, '#9b92a6'), fontFamily: 'Georgia, serif', fontStyle: 'italic' }).setOrigin(0.5);
    this.barsG = this.add.graphics().setDepth(40);
    this.captionText = this.add.text(0, 0, '', { ...font(11), fontFamily: 'Georgia, serif', fontStyle: 'italic', align: 'center', wordWrap: { width: 520 * k } }).setOrigin(0.5, 1).setDepth(41).setAlpha(0);
    this.powerText = this.add.text(0, 0, '', font(8.5, '#b8bdff'));
    this.skillG = this.add.graphics();
    this.skillBar = this.add.container(0, 0, [this.skillG]);
    bakeAbilityIcons(this);
    bakeActionIcons(this);
    SLOTS.forEach(() => { const i = this.add.image(0, 0, abilityIconKey('sword_word')).setVisible(false); this.skillIcons.push(i); this.skillBar.add(i); });
    this.skillCdG = this.add.graphics();
    this.skillBar.add(this.skillCdG);
    SLOTS.forEach((id) => {
      const t = this.add.text(0, 0, '', { ...font(8, '#f6dea0'), align: 'center' }).setOrigin(0.5);
      this.skillTexts.push(t);
      this.skillBar.add(t);
    });
    this.buildTouch();
    this.layout();
    // A turn of the phone changes the scale: rebuild the HUD at the new size.
    const onResize = () => this.scene.restart();
    this.scale.once('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));
  }

  /** Re-place everything for the current screen and safe areas. */
  private layout() {
    measureSafe(); measureSharedSafe();
    const k = this.k, { width: W, height: H } = this.scale;
    this.cameras.main.setSize(W, H);
    const x0 = (12 + safe.left) * k, y0 = (10 + safe.top) * k;
    this.levelText.setPosition(x0 + 15 * k, y0 + 15 * k);
    this.roomText.setPosition(W - (12 + safe.right + 44) * k, y0 + 4 * k);
    this.menuBtn.setPosition(W - (6 + safe.right) * k, y0 - 6 * k);
    this.hintText.setPosition(W / 2, H * 0.16).setWordWrapWidth(Math.min(W * 0.5, 320 * k));
    this.captionText.setPosition(W / 2, H - (Math.max(safe.bottom, 6) + 46) * k).setWordWrapWidth(Math.min(W * 0.7, 520 * k));
    this.styleRank.setPosition(W-(14+safe.right)*k,(78+safe.top)*k);
    this.placeTouch();
  }

  // ---------------------------------------------------------------- per frame

  sync(w: World) {
    const k = this.k, s = w.save, p = w.player;
    const keys = w.controls.device === 'keyboard';
    const heroLabel = `${keys ? 'N  ' : ''}⇄ ${p.nextHero.toUpperCase()}`, styleLabel = `${keys ? 'B  ' : ''}${STYLE_NAMES[p.combatStyle].toUpperCase()}`;
    if (this.heroBtn.text !== heroLabel) this.heroBtn.setText(heroLabel);
    if (this.styleBtn.text !== styleLabel) this.styleBtn.setText(styleLabel);
    const kitOn = w.canUseKit && !p.dead;
    this.heroBtn.setVisible(kitOn); this.styleBtn.setVisible(kitOn);
    const autoLabel = `${keys ? 'P  ' : ''}AUTO ${w.auto.on ? 'ON' : 'OFF'}`;
    if (this.autoBtn.text !== autoLabel) this.autoBtn.setText(autoLabel).setColor(w.auto.on ? '#1a1206' : '#ffe9a8').setStroke(w.auto.on ? '#ffd66e' : '#07050a', w.auto.on ? 0 : 3 * k).setBackgroundColor(w.auto.on ? 'rgba(255,214,110,0.95)' : 'rgba(48,36,12,0.82)');
    this.autoBtn.setVisible(kitOn && w.autoAllowed);
    this.styleRank.setText(p.styleMeter.score > 1 ? `${RANKS[p.styleMeter.rank]}  ·  ${p.comboHits} HITS` : '').setVisible(!G.inCutscene && !this.paused);
    const px = dpr(), cw = this.scale.width / px, ch = this.scale.height / px;
    const side = islandSide();
    if (side) {
      if (!this.islandTex) { const key = 'island-' + Date.now(); this.islandTex = this.textures.createCanvas(key, 180, Math.ceil(ch))!; this.islandImg = this.add.image(0, 0, key).setOrigin(0).setDepth(40); }
      if (this.islandTex.height !== Math.ceil(ch)) this.islandTex.setSize(180, Math.ceil(ch));
      const x = side === 'left' ? 0 : cw - 180, c = this.islandTex.getContext(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 180, ch); c.save(); c.translate(-x, 0); drawIsland(c, cw, ch, Math.min(this.game.loop.delta / 1000, 1 / 30)); c.restore(); this.islandTex.refresh(); this.islandImg!.setPosition(x * px, 0).setScale(px).setVisible(true);
    } else this.islandImg?.setVisible(false);
    if (!this.guideText) this.guideText = this.add.text(0, 0, '', { fontFamily: 'Georgia,serif', fontSize: `${10 * k}px`, color: GOLD, stroke: '#07060a', strokeThickness: 2 }).setDepth(5);
    const guide = settings.guide && !G.inCutscene && !w.classic.bossActive ? guidePoint() : null;
    const rounds = w.classic.story.ch3.rounds;
    if (rounds.active) this.guideText.setText(`${rounds.daily ? 'WAVE' : 'ROUND'} ${rounds.round || 1} · ${rounds.left} remaining${rounds.breakT > 0 ? ' · ' + Math.ceil(rounds.breakT) + 's' : ''}`).setPosition(12 * k, this.scale.height * 0.36);
    else {
      // A Passage's clock, or the accursed chest's count: that one larger, red, and lower, clear of the toasts.
      const t = wildClock() ?? '';
      if (this.guideText.text !== t) { const hex = wildHexed(); this.guideText.setText(t).setFontSize((hex ? 13 : 10) * k).setColor(hex ? '#ff9a80' : GOLD).setPosition((12 + (hex ? safe.left : 0)) * k, this.scale.height * (hex ? 0.5 : 0.36)); }
    }
    const story = w.classic.storyEnabled && !rounds.active && !G.inCutscene && !this.paused;
    const chipText = guide ? `${guide.point.x > p.x + 8 ? '→' : guide.point.x < p.x - 8 ? '←' : guide.point.y < p.feet - 40 ? '↑' : '↓'} ${guide.target.label}` : 'What now?';
    this.guideChip!.setText(`${chipText}   ${w.controls.device === 'keyboard' ? '[O]' : 'ⓘ'}`).setVisible(story && settings.guide !== false && !w.classic.bossActive);
    this.drawGuideArrow(w, guide);
    this.drawThreatPips(w);
    const x0 = (12 + safe.left) * k, y0 = (10 + safe.top) * k;
    const g = this.bars.clear();
    // The level badge: a gold-edged diamond.
    const bx = x0 + 15 * k, by = y0 + 15 * k, d = 11 * k;
    const r = d * 1.35, her = p.hero === 'tirzah' && !!s.archer;
    // Each hero has her own level: Tirzah's badge is edged in her green.
    g.fillStyle(0x0c0910, 0.9).lineStyle(1.4 * k, her ? 0xa6efdc : 0xe2b85a, 1);
    g.beginPath().moveTo(bx, by - r).lineTo(bx + r, by).lineTo(bx, by + r).lineTo(bx - r, by).closePath();
    g.fillPath().strokePath();
    this.levelText.setText(String(her ? s.archer!.level : s.level));
    // Health, with a pale trail that catches up after a blow.
    const hx = x0 + 34 * k, hy = y0 + 6 * k, hw = 196 * k, hh = 10 * k;
    const f = Phaser.Math.Clamp(p.hp / p.maxHp, 0, 1);
    this.hpGhost = f > this.hpGhost ? f : Phaser.Math.Linear(this.hpGhost, f, 0.04);
    g.fillStyle(0x0a070c, 0.85).fillRect(hx - k, hy - k, hw + 2 * k, hh + 2 * k);
    g.fillStyle(0xf0d8c0, 0.5).fillRect(hx, hy, hw * this.hpGhost, hh);
    // Swift's rally: what striking back can still win, a warm band past the health.
    const rf = Phaser.Math.Clamp(p.rally.pool / p.maxHp, 0, 1 - f);
    if (rf > 0) g.fillStyle(0xf0a050, 0.85).fillRect(hx + hw * f, hy, hw * rf, hh);
    g.fillStyle(0xb02a36, 1).fillRect(hx, hy, hw * f, hh);
    g.fillStyle(0xe05060, 1).fillRect(hx, hy, hw * f, 2 * k);
    g.lineStyle(k, 0xe2b85a, 0.7).strokeRect(hx - k, hy - k, hw + 2 * k, hh + 2 * k);
    const hpNow = Math.ceil(p.hp); if (hpNow !== this.shownHp || p.maxHp !== this.shownMax) { this.shownHp = hpNow; this.shownMax = p.maxHp; this.hpText.setText(`${num(hpNow)} / ${num(p.maxHp)}`); }
    this.hpText.setPosition(hx + hw - 4 * k, hy + hh / 2);
    // Covenant Energy, then experience.
    let cy = hy + hh + 4 * k;
    const cf = Phaser.Math.Clamp(s.ce / p.maxCe, 0, 1);
    g.fillStyle(0x0a070c, 0.85).fillRect(hx - k, cy - k, hw * 0.82 + 2 * k, 6 * k + 2 * k);
    g.fillStyle(0xd8b45a, 1).fillRect(hx, cy, hw * 0.82 * cf, 6 * k);
    g.fillStyle(0xfff1c4, 0.8).fillRect(hx, cy, hw * 0.82 * cf, 1.5 * k);
    cy += 6 * k + 4 * k;
    const xf = Phaser.Math.Clamp(her ? s.archer!.xp / xpToNext(s.archer!.level) : s.xp / xpToNext(s.level), 0, 1);
    g.fillStyle(0xffffff, 0.08).fillRect(hx, cy, hw * 0.82, 2 * k);
    g.fillStyle(0x9fc4ff, 1).fillRect(hx, cy, hw * 0.82 * xf, 2 * k);
    cy += 2 * k + 8 * k;
    // Balm flasks: full ones red, spent ones dim.
    for (let i = 0; i < s.balmMax; i++) {
      const vx = hx + i * 12 * k;
      g.fillStyle(i < s.balm ? 0xd04a5a : 0x5a4a5a, i < s.balm ? 1 : 0.5);
      g.fillCircle(vx + 4 * k, cy + 2 * k, 4 * k).fillRect(vx + 2.5 * k, cy - 5 * k, 3 * k, 4 * k);
    }
    if (s.silver !== this.shownSilver) { this.shownSilver = s.silver; this.silverText.setText(`${num(s.silver)} silver`); }
    this.silverText.setPosition(hx + s.balmMax * 12 * k + 8 * k, cy + 1 * k);
    // The Echoes out, of the lineup (and the Switch's cooldown).
    const sq = w.classic.squad, total = s.echoes.length;
    if (total) {
      cy += 12 * k;
      const echo = `Echoes ${sq.echoes.length}/${Math.min(total, w.d.echoSlots)}${sq.switchCd > 0 ? ` · switch ${Math.ceil(sq.switchCd)}s` : ''}`;
      if (this.echoText.text !== echo) this.echoText.setText(echo);
      this.echoText.setPosition(hx, cy + 1 * k);
    }
    this.echoText.setVisible(total > 0);
    cy += 13 * k;
    const form = p.hero === 'tirzah' ? 'Wings' : p.hero === 'uri' ? 'Fusion' : p.hero === 'barak' ? 'Beast' : 'Mantle';
    const power = `Super ${Math.floor(s.rally)}%${formLevel(s) >= 25 ? p.mantleT > 0 ? ` · ${form} ${Math.ceil(p.mantleT)}s` : ` · ${form} ${Math.floor(s.mantle ?? 0)}%` : ''}${s.sub ? ` · ${s.sub.replace('_', ' ')} ${s.hearts ?? 0}♥` : ''}`;
    this.powerText.setText(power).setPosition(hx, cy);
    const touch = w.controls.device === 'touch';
    box(hudBoxes.column, x0, y0, hx + hw - x0, cy - y0 + 8 * k);
    const chipY = cy + 22 * k;
    this.heroBtn.setPosition(hx, chipY);
    this.styleBtn.setPosition(hx + this.heroBtn.displayWidth + 6 * k, chipY);
    this.autoBtn.setPosition(this.styleBtn.x + this.styleBtn.displayWidth + 6 * k, chipY);
    // The objective chip under them, then the toasts, never over the stats.
    const guideY = chipY + (this.heroBtn.visible ? 18 : 0) * k;
    this.guideChip?.setPosition(hx, guideY);
    const toastY = guideY + (this.guideChip?.visible ? 18 : 0) * k;
    this.toasts.forEach((t, i) => t.setPosition(hx - 20 * k, toastY + i * 30 * k));
    // A line said mid-fight steps down past a tip it would cross (his first charge brings both), and stays there.
    if (this.said && this.captionText.alpha > 0) {
      for (const t of this.toasts) this.stepPast(t.x + t.displayWidth, t.y, t.y + t.displayHeight);
      const n = this.tipBox?.childElementCount ?? 0, a = this.tipArea;
      if (n !== this.tipN) {
        this.tipN = n;
        const q = this.tipBox!.getBoundingClientRect(), z = this.scale.width / window.innerWidth;
        a.right = q.right * z; a.top = q.top * z; a.bottom = q.bottom * z;
      }
      if (n) this.stepPast(a.right, a.top, a.bottom);
    }
    this.drawBoss(w, touch, hx + hw);
    this.touchUi.setVisible(touch);
    // Hidden in story scenes, and until an ability is carried.
    this.skillBar.setVisible(!touch && !G.inCutscene && skillSlots(s).some(Boolean));
    for (const b of this.btns) if (b.a === 'attack' || b.a === 'heavy' || b.a === 'echo') b.t.setText(b.a === 'echo' && p.hero === 'uri' && p.flame.out ? 'ORC OUT' : buttonFace(b.a, p.hero)); else if (b.a === 'chain') b.t.setText(this.world.waymarks.ready ? 'HOOK' : 'CHAINS');
    if (touch) this.drawTouchCooldowns(w); else this.drawSkillBar(w);
    this.updateInteractBtn();
    for (const b of this.btns) {
      b.i.setVisible(b.g.visible).setAlpha(b.fade * (b.behind ? 0.45 : 1)); b.t.setVisible(b.g.visible && b.fade > 0.6 && settings.buttonLabels);
      // A hook-ring in the chain's reach rings the CHAINS button in light (its label may be off).
      const ring = b.a === 'chain' && w.waymarks.ready;
      b.g.setStrokeStyle((ring ? 3.5 : 1.5) * k, ring ? 0xfff1c8 : 0xe2b85a, ring ? 1 : 0.55);
    }
    const coached = this.btns.find(b => b.a === this.coachAction);
    if (coached && !G.paused && !G.inCutscene) coached.g.setStrokeStyle(3 * k, 0xffe6a8, 0.55 + Math.sin(this.time.now / 140) * 0.4);
  }

  /** Keyboard and pad: the three skills along the bottom, with their key, cost and cooldown. */
  private drawSkillBar(w: World) {
    const k = this.k, { width: W, height: H } = this.scale, p = w.player;
    const size = 40 * k, gap = 8 * k, total = SLOTS.length * size + (SLOTS.length - 1) * gap;
    // The bottom-right corner: Elior stands near the bottom middle of the view.
    const x0 = W - (16 + safe.right) * k - total, y0 = H - (14 + safe.bottom) * k - size;
    const keys = w.controls.device === 'gamepad' ? ['R1', 'L2', 'R2'] : ['Q', 'E', 'R'];
    const g = this.skillG.clear(), cdG = this.skillCdG.clear();
    skillSlots(w.save).forEach((id, i) => {
      const x = x0 + i * (size + gap), icon = this.skillIcons[i], t = this.skillTexts[i];
      if (!id) {
        g.fillStyle(0x0c0910, 0.82).fillRect(x, y0, size, size);
        icon.setVisible(false);
        t.setText(`EMPTY\n${keys[i]}`).setPosition(x + size / 2, y0 + size / 2).setAlpha(0.4);
        return;
      }
      const def = SKILLS[id];
      const ready = p.cds[id] <= 0 && w.save.ce >= def.cost;
      g.fillStyle(0x0c0910, 0.82).fillRect(x, y0, size, size);
      g.lineStyle(1.2 * k, ready ? def.color : 0x5a5060, ready ? 0.9 : 0.6).strokeRect(x, y0, size, size);
      // The ability's own picture above its key and cost; the recharge darkens it from the top.
      icon.setTexture(abilityIconKey(id)).setPosition(x + size / 2, y0 + size * 0.4).setDisplaySize(size * 0.68, size * 0.68).setAlpha(ready ? 1 : 0.55).setVisible(true);
      const cd = p.cds[id] / def.cd;
      if (cd > 0) cdG.fillStyle(0x000000, 0.55).fillRect(x, y0 + size * (1 - cd), size, size * cd);
      const label = `${keys[i]} · ${def.cost}`;
      if (t.text !== label) t.setText(label);
      t.setPosition(x + size / 2, y0 + size * 0.84).setAlpha(ready ? 1 : 0.5);
    });
  }

  /** Touch: each skill button darkens from the top while it recharges, and dims without the energy. */
  /** The hero the action icons were last drawn for. */
  private iconHero = '';
  private drawTouchCooldowns(w: World) {
    const g = this.cdG.clear(), p = w.player;
    // Strike and the transformation show the hero in play: his sword or her bow, the Mantle or the Wings.
    if (p.hero !== this.iconHero) {
      this.iconHero = p.hero;
      for (const b of this.btns) if (b.a === 'attack' || b.a === 'transform' || b.a === 'echo') { const key = actionIconKey(b.a, p.hero); if (key) b.i.setTexture(key); } else if (b.a === 'heavy') b.i.setTexture(this.iconKey(HEAVY_ICON[p.hero]));
    }
    for (const b of this.btns) {
      const slots = skillSlots(w.save);
      const slot = b.a === 'skill1' ? 0 : b.a === 'skill2' ? 1 : b.a === 'skill3' ? 2 : -1;
      const id = slot >= 0 ? slots[slot] : null;
      if (b.a === 'heal') {
        const balm = w.save.balm + wildVials();
        const label = `BALM ${balm}`;
        if (b.t.text !== label) b.t.setText(label);
        b.t.setAlpha(balm > 0 ? 0.85 : 0.35);
        continue;
      }
      if (b.a === 'ultimate' || b.a === 'transform') {
        const ready = b.a === 'ultimate' ? w.save.rally >= 100 : (w.save.mantle ?? 0) >= 100 && p.mantleT <= 0;
        b.t.setAlpha(ready ? 1 : 0.4); b.g.setStrokeStyle(1.5 * this.k, ready ? 0xb8bdff : 0xe2b85a, ready ? 1 : 0.4); continue;
      }
      if (b.a === 'sub') { b.t.setText(p.mantleT > 0 ? 'THROW' : 'SUB'); continue; }
      if (!id) { if (slot >= 0) b.t.setText('EMPTY').setAlpha(0.35); continue; }
      b.i.setTexture(abilityIconKey(id));
      const def = SKILLS[id], cd = p.cds[id] / def.cd;
      if (b.t.text !== def.short) b.t.setText(def.short);
      b.t.setAlpha(w.save.ce >= def.cost ? 0.9 : 0.4);
      if (cd > 0) g.fillStyle(0x000000, 0.5).slice(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cd, false).fillPath();
    }
  }

  /** Show (or with null, hide) the boss bar. */
  bossBar(name: string | null, sub = '') {
    this.bossName = name;
    this.bossSub = sub;
    if (name) this.bossGhost = 1;

  }

  /**
   * The boss bar. On a phone it takes its own lane along the top, between
   * Elior's column and the pause button, so the two health bars never cross
   * (as in the original's ui/hud.ts); on keyboard and pad it sits at the bottom.
   */
  /** The objective off screen: a pulsing gold arrow at the edge of the view, pointing the way (as the original's HUD). */
  private drawGuideArrow(w: World, guide: ReturnType<typeof guidePoint>) {
    const g = this.guideArrow!;
    g.clear();
    if (!guide || !settings.guide || G.inCutscene || w.classic.bossActive || this.paused) return;
    const cam = w.cameras.main, v = cam.worldView, k = this.k;
    if (!this.toEdge((guide.point.x - v.x) * cam.zoom, (guide.point.y - 30 - v.y) * cam.zoom, 30 * k)) return;
    const { x: ax, y: ay, ang } = this.edgeAt, pulse = 0.75 + Math.sin(this.time.now / 200) * 0.25;
    const c = Math.cos(ang), sn = Math.sin(ang), pt = (fx: number, fy: number) => [ax + (fx * c - fy * sn) * k, ay + (fx * sn + fy * c) * k] as const;
    g.fillStyle(0xffcf6b, 0.22 * pulse).fillCircle(ax, ay, 20 * k);
    const [x1, y1] = pt(13, 0), [x2, y2] = pt(-7, -9), [x3, y3] = pt(-2, 0), [x4, y4] = pt(-7, 9);
    g.fillStyle(0xffe6a8, 0.65 + pulse * 0.35).lineStyle(1.4 * k, 0x3a2806, 1);
    g.beginPath().moveTo(x1, y1).lineTo(x2, y2).lineTo(x3, y3).lineTo(x4, y4).closePath().fillPath().strokePath();
  }

  /** A point on screen (sx, sy) more than `m` outside the view's inner margin: where the way to it meets the edge (into edgeAt). */
  private toEdge(sx: number, sy: number, m: number) {
    const W = this.scale.width, H = this.scale.height, k = this.k;
    if (sx > m && sx < W - m && sy > m && sy < H - m) return false;
    const cx = W / 2, cy = H / 2, ang = Math.atan2(sy - cy, sx - cx);
    const hw = W / 2 - m - Math.max(safe.left, safe.right) * k, hh = H / 2 - m - Math.max(safe.top, safe.bottom) * k - 20 * k;
    const d = Math.min(hw / Math.max(0.001, Math.abs(Math.cos(ang))), hh / Math.max(0.001, Math.abs(Math.sin(ang))));
    this.edgeAt.x = cx + Math.cos(ang) * d; this.edgeAt.y = cy + Math.sin(ang) * d; this.edgeAt.ang = ang;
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
    const ents = w.classic.ents, cam = w.cameras.main, v = cam.worldView, k = this.k;
    const pulse = 0.7 + Math.sin(this.time.now / 90) * 0.3;
    for (let i = 0; i < ents.length && this.pipCount < MAX_PIPS; i++) {
      const e = ents[i] as Entity & { aiming?: () => boolean };
      if (!e.isFoe || e.dying || e.remove || !e.aiming?.()) continue;
      const sx = (e.x - v.x) * cam.zoom, sy = (e.y - e.body.h * 0.6 - v.y) * cam.zoom;
      if (sx > 0 && sx < this.scale.width && sy > 0 && sy < this.scale.height) continue;
      if (!this.toEdge(sx, sy, 22 * k)) continue;
      const { x, y, ang } = this.edgeAt, c = Math.cos(ang), sn = Math.sin(ang);
      // The wedge: its point toward the foe, 11 px out, 7 either side.
      const tx = x + c * 11 * k, ty = y + sn * 11 * k, lx = x - sn * 7 * k - c * 3 * k, ly = y + c * 7 * k - sn * 3 * k, rx = x + sn * 7 * k - c * 3 * k, ry = y - c * 7 * k - sn * 3 * k;
      g.fillStyle(TELL.dodge, 0.18 * pulse).fillCircle(x, y, 15 * k);
      g.fillStyle(TELL.dodge, 0.7 + 0.3 * pulse).lineStyle(1.6 * k, 0x16060a, 1);
      g.fillTriangle(tx, ty, lx, ly, rx, ry).strokeTriangle(tx, ty, lx, ly, rx, ry);
      g.lineStyle(2 * k, 0xfff1d0, 0.9).lineBetween(lx + c * 2 * k, ly + sn * 2 * k, rx + c * 2 * k, ry + sn * 2 * k);
      this.pipXY[this.pipCount * 2] = x; this.pipXY[this.pipCount * 2 + 1] = y;
      this.pipCount++;
    }
  }

  private drawBoss(w: World, touch: boolean, colRight: number) {
    this.drawBars();
    const g = this.bossG.clear(), b = w.bossView, k = this.k, { width: W, height: H } = this.scale;
    const show = !!(this.bossName && b && b.alive && b.state !== 'dormant' && b.state !== 'intro');
    this.bossTitle.setVisible(show);
    this.bossSubText.setVisible(show && !touch);
    box(hudBoxes.boss, 0, 0, 0, 0);
    if (!show || !b) return;
    let bw = Math.min(W * 0.46, 460 * k), bx = (W - bw) / 2, by = H - (Math.max(safe.bottom, 6) + 84) * k;
    {
      // Its own lane along the top, between Elior's column and the pause button, on every device.
      const left = colRight + 18 * k, right = W - (safe.right + 12 + 52) * k;
      bw = Math.min(right - left, 460 * k);
      bx = left + (right - left - bw) / 2;
      by = (10 + safe.top + 16) * k;
      // The room name steps aside while the fight is on.
      this.roomText.setAlpha(0);
    }
    const f = Phaser.Math.Clamp(b.hp / b.maxHp, 0, 1);
    this.bossGhost = Phaser.Math.Linear(this.bossGhost, f, 0.05);
    const bh = 8 * k;
    g.fillStyle(0x0a070c, 0.85).fillRect(bx - k, by - k, bw + 2 * k, bh + 2 * k);
    g.fillStyle(0xf0d8c0, 0.45).fillRect(bx, by, bw * this.bossGhost, bh);
    g.fillStyle(b.ward ? 0x8a7a6a : 0xd8902a, 1).fillRect(bx, by, bw * f, bh);
    g.fillStyle(0xffd27a, 1).fillRect(bx, by, bw * f, 2 * k);
    g.lineStyle(k, 0xe2b85a, 0.8).strokeRect(bx - k, by - k, bw + 2 * k, bh + 2 * k);
    for (const m of b.phaseMarks) g.fillStyle(0x000000, 0.7).fillRect(bx + bw * m - k, by - 2 * k, 2 * k, bh + 4 * k);
    // Poise: when it empties, the boss kneels.
    if (b.state !== 'kneel') {
      g.fillStyle(0xffffff, 0.08).fillRect(bx, by + bh + 2 * k, bw, 2 * k);
      g.fillStyle(0xe8d8a8, 1).fillRect(bx, by + bh + 2 * k, bw * Phaser.Math.Clamp(b.poise / b.maxPoise, 0, 1), 2 * k);
    }
    const title = this.bossName!.toUpperCase();
    if (this.bossTitle.text !== title) this.bossTitle.setText(title);
    this.bossTitle.setPosition(bx + bw / 2, by - 8 * k);
    if (this.bossSubText.text !== this.bossSub) this.bossSubText.setText(this.bossSub);
    this.bossSubText.setPosition(bx + bw / 2, by + bh + 14 * k);
    box(hudBoxes.boss, bx, by - 15 * k, bw, bh + 21 * k);
  }

  /** Put the spoken line under a tip at the left that it would cross. */
  private stepPast(right: number, top: number, bottom: number) {
    const c = this.captionText;
    if (c.x - c.displayWidth / 2 < right && c.y < bottom && c.y + c.displayHeight > top) c.y = bottom + 6 * this.k;
  }

  /** A boss speaks (null to clear). `secs`: a line said mid-fight, which goes by itself unless another has taken its
   * place, and stands under his bar, clear of the thumbs and the tips (the letterbox's own place is behind the touch buttons). */
  caption(text: string | null, secs = 0) {
    this.tweens.killTweensOf(this.captionText);
    if (text) { this.said = secs > 0; this.tipBox = document.querySelector('.toasts'); this.tipN = 0; }
    if (text) this.captionText.setOrigin(0.5, secs ? 0 : 1).setY(secs ? this.hintText.y : this.scale.height - (Math.max(safe.bottom, 6) + 46) * this.k);
    // Settings → Text size reaches the spoken line too.
    if (text) this.captionText.setFontSize((secs ? 13 : 11) * this.k * ({ normal: 1, large: 1.125, xl: 1.3, xxl: 1.5 }[settings.textSize ?? 'normal'] ?? 1)).setText(text).setAlpha(1);
    if (!text || secs) this.tweens.add({ targets: this.captionText, alpha: 0, delay: secs * 1000, duration: 300 });
  }

  /** The letterbox bars of a boss's entrance. */
  cinematicBars(on: boolean) { this.barsOn = on; }
  /** How far the letterbox has closed in (0–1); the screen effects grade and grain with it. */
  get letterbox() { return this.barsAmt; }

  private drawBars() {
    this.barsAmt = Phaser.Math.Clamp(this.barsAmt + (this.barsOn ? 0.08 : -0.08), 0, 1);
    const g = this.barsG.clear();
    if (this.barsAmt <= 0) return;
    const { width: W, height: H } = this.scale, h = H * 0.09 * this.barsAmt;
    g.fillStyle(0x000000, 1).fillRect(0, 0, W, h).fillRect(0, H - h, W, h);
  }

  roomEntered(r: RoomDef) {
    this.roomText.setText(r.name.toUpperCase()).setAlpha(1);
    this.tweens.killTweensOf(this.roomText);
    this.tweens.add({ targets: this.roomText, alpha: 0, delay: 4500, duration: 1200 });
  }

  setHint(text: string | null) {
    if ((this.hintText.getData('t') ?? null) === text) return;
    this.hintText.setData('t', text);
    this.tweens.killTweensOf(this.hintText);
    if (text) { this.hintText.setText(this.keyNames(text)); this.tweens.add({ targets: this.hintText, alpha: 0.9, duration: 300 }); }
    else this.tweens.add({ targets: this.hintText, alpha: 0, duration: 400 });
  }

  setInteract(label: string | null) { this.interactLabel = label; }

  /** Hints name actions as {attack}; show the button or key for the device in use. */
  private keyNames(text: string) {
    const dev = this.world.controls.device;
    const namesOfSkills = skillSlots(this.world.save).map((id) => id ? SKILLS[id].short : 'EMPTY');
    const names: Record<string, [string, string, string]> = {
      move: ['the left stick', 'A / D or the arrows', 'the left stick'],
      attack: ['STRIKE', 'J', '□ / X'], jump: ['JUMP', 'Space', '✕ / A'], dodge: ['DODGE', 'L', '○ / B'], interact: ['the context button', 'F', 'D-pad ↑'],
      heavy: [heavyButtonFor(this.world.player.hero) ? buttonFace('heavy', this.world.player.hero) : 'a held STRIKE', 'K', '△ / Y'], parry: ['PARRY', 'I', 'L1'], heal: ['BALM', 'H', 'D-pad ↓'],
      skill1: [namesOfSkills[0], 'Q', 'R1'], skill2: [namesOfSkills[1], 'E', 'L2'], skill3: [namesOfSkills[2], 'R', 'R2'],
      left: ['the stick', 'A / ←', 'the stick'], right: ['the stick', 'D / →', 'the stick'], chain: ['HOOK', 'Y', '↓ + △ / Y'], down: ['the stick down', 'S / ↓', 'down'], up: ['the stick up', 'W / ↑', 'up'],
    };
    const i = dev === 'touch' ? 0 : dev === 'keyboard' ? 1 : 2;
    return text.replace(/\{(\w+)\}/g, (_m, a: string) => names[a]?.[i] ?? a);
  }

  toast(text: string) {
    const k = this.k;
    const t = this.add.text(0, 0, text, { fontFamily: 'Georgia, serif', fontSize: `${12 * k}px`, color: BONE, backgroundColor: 'rgba(10,8,15,0.88)', padding: { x: 10 * k, y: 5 * k }, wordWrap: { width: Math.min(this.scale.width * 0.4, 360 * k) } });
    this.toasts.unshift(t);
    while (this.toasts.length > 3) this.toasts.pop()!.destroy();
    this.toasts.forEach((x, i) => x.setPosition((14 + safe.left) * k, (70 + safe.top) * k + i * 30 * k));
    this.tweens.add({ targets: t, alpha: 0, delay: 3200, duration: 500, onComplete: () => { t.destroy(); this.toasts = this.toasts.filter((x) => x !== t); } });
  }

  banner(title: string, sub: string) {
    const k = this.k, { width: W, height: H } = this.scale;
    this.bannerBox?.destroy();
    const a = this.add.text(0, 0, title, { fontFamily: 'Cinzel, Georgia, serif', fontSize: `${Math.min(46, W / k / 14) * k}px`, color: '#f6dea0', fontStyle: 'bold', stroke: '#07050a', strokeThickness: 4 * k }).setOrigin(0.5).setLetterSpacing(6 * k);
    // Never past the screen's sides: a long title is drawn smaller, a long line under it wraps (and grows downward).
    const room = W - (24 + safe.left + safe.right) * k;
    if (a.width > room) a.setScale(room / a.width);
    const b = this.add.text(0, 20 * k, sub, { align: 'center', wordWrap: { width: Math.min(room, 640 * k) }, fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: `${15 * k}px`, color: BONE, stroke: '#07050a', strokeThickness: 3 * k }).setOrigin(0.5, 0);
    const box = (this.bannerBox = this.add.container(W / 2, H * 0.32, [a, b]).setAlpha(0));
    this.tweens.add({ targets: box, alpha: 1, duration: 400, yoyo: true, hold: 2200, onComplete: () => box.destroy() });
  }

  /** The pause menu: the original's sectioned menu (src/ui/menu.ts) over a held world. */
  togglePause() {
    const w = this.world;
    if (this.paused) { closeMenu(); return; }
    w.persist();
    // The hero's own pages: while Tirzah, Uri or Barak fights, Elior's character, equipment and skills open as theirs,
    // and back.
    const t = menuTab(), own = HERO_PAGES[w.player.hero], mine = own ? own[ELIOR_PAGE[t] ?? t] ?? ELIOR_PAGE[t] ?? t : ELIOR_PAGE[t];
    openMenu(mine);
  }

  // ---------------------------------------------------------------- touch

  private iconKey(name: string) {
    const key = 'phaser-touch-' + name;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, icon(name, '#f6dea0', 64));
    return key;
  }
  private buildTouch() {
    const k = this.k;
    this.input.addPointer(4);
    this.touchUi = this.add.container(0, 0).setDepth(50);
    const mk = (a: Action, label: string, r: number): Btn => {
      const g = this.add.circle(0, 0, r * k, 0x1a1420, 0.35).setStrokeStyle(1.5 * k, 0xe2b85a, 0.55);
      const t = this.add.text(0, 0, label, { fontFamily: 'Cinzel, Georgia, serif', fontSize: `${(r > 30 ? 13 : r < 20 ? 8 : 10) * k}px`, color: '#f6dea0' }).setOrigin(0.5).setAlpha(0.85);
      const name = a === 'transform' ? 'mantle' : a === 'ultimate' ? 'rally' : a.startsWith('skill') ? 'arc' : a === 'chain' ? 'chains' : a === 'heavy' ? HEAVY_ICON[this.world.player?.hero ?? 'elior'] : a;
      // Each move's own pixel picture where there is one; the line icon otherwise.
      const i = this.add.image(0, 0, actionIconKey(a, this.world.player?.hero ?? 'elior') ?? this.iconKey(name));
      this.touchUi.add([g, i, t]);
      return { a, i, x: 0, y: 0, r: r * k, label, g, t, down: false, live: true, fade: 1, behind: false };
    };
    this.btns = [
      mk('attack', 'STRIKE', 36), mk('jump', 'JUMP', 28), mk('dodge', 'DODGE', 24), mk('parry', 'PARRY', 24), mk('interact', '', 22),
      mk('heal', 'BALM', 19), ...SLOTS.map((_, i) => mk(`skill${i + 1}` as Action, '', 19)),
      mk('echo', 'ECHOES', 18), mk('switch', 'SWITCH', 18),
      mk('transform', 'MANTLE', 18), mk('ultimate', 'SUPER', 18), mk('sub', 'SUB', 18), mk('chain', 'CHAINS', 22), mk('heavy', 'HEAVY', 20),
    ];
    this.cdG = this.add.graphics();
    this.touchUi.add(this.cdG);
    this.stick.base = this.add.circle(0, 0, 54 * k, 0x1a1420, 0.25).setStrokeStyle(1.5 * k, 0xe2b85a, 0.3).setVisible(false);
    this.stick.knob = this.add.circle(0, 0, 22 * k, 0xe2b85a, 0.35).setVisible(false);
    this.touchUi.add([this.stick.base, this.stick.knob]);
    onSettingsChange(() => { if (this.scene.isActive()) this.placeTouch(); });
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
  }

  private placeTouch() {
    const px = dpr(), W = this.scale.width / px, H = this.scale.height / px;
    measureSharedSafe();
    for (const b of this.btns) {
      const id = b.a === 'ultimate' ? 'rally' : b.a === 'transform' ? 'mantle' : b.a;
      const p = controlSpot(id, W, H, settings.touchScale, settings.touchLayout ?? {}, settings.leftHanded);
      b.x = p.cx * px; b.y = p.cy * px; b.r = p.r * px;
      b.g.setPosition(b.x, b.y).setRadius(b.r).setAlpha(settings.touchOpacity);
      b.i.setPosition(b.x, b.y).setDisplaySize(b.r * 1.15, b.r * 1.15);
      b.t.setPosition(b.x, b.y + b.r + 7 * px);
    }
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

  /** Which buttons show. With Smart buttons on (the default), each appears only when it applies and fades in and out
   * where it stands, so nothing moves under a thumb; strike, jump and dodge always stay. */
  private updateInteractBtn() {
    const w = this.world, s = w.save, p = w.player, dt = Math.min(0.05, this.game.loop.delta / 1000);
    if (p.hp < this.lastHp) this.hurtAt = this.time.now;
    this.lastHp = p.hp;
    this.fightT = this.fighting(w) ? 3 : Math.max(0, this.fightT - dt);
    const smart = settings.smartButtons !== false, fight = !smart || this.fightT > 0;
    const echoes = s.echoes.length > 0, form = formLevel(s) >= 25;
    const want = (a: Action): boolean => {
      switch (a) {
        case 'interact': return !!this.interactLabel;
        case 'echo': return echoes || p.hero === 'uri';
        case 'switch': return echoes && fight && p.hero !== 'uri';
        case 'heavy': return heavyButtonFor(p.hero) && (fight || this.coachAction === 'heavy');
        case 'parry': case 'skill1': case 'skill2': case 'skill3': return fight;
        case 'heal': return !smart || (s.balm + wildVials() > 0 && p.hp < p.maxHp);
        case 'transform': return form && (!smart || p.mantleT > 0 || (s.mantle ?? 0) >= 100);
        case 'ultimate': return !!s.flags.relic_taken && (!smart || s.rally >= 100);
        case 'sub': return (!!s.sub || p.mantleT > 0) && fight;
        case 'chain': return hasChains(s) && p.hero === 'elior' && p.formT <= 0 && (fight || w.waymarks.ready);
        default: return true;
      }
    };
    // Foes and the hero, in this scene's pixels, so a button they stand behind can turn see-through.
    const cam = w.cameras.main, v = cam.worldView, z = cam.zoom, under = this.under;
    under.length = 0;
    if (w.controls.device === 'touch') {
      under.push((p.x - v.x) * z, (p.feet - 24 - v.y) * z);
      for (const e of w.classic.ents) if (e.isFoe && !e.dying && !e.remove && e.x > v.x && e.x < v.right) under.push((e.x - v.x) * z, (e.y - e.body.h / 2 - v.y) * z);
    }
    for (const x of this.btns) {
      // A held button stays until it is let go.
      x.live = want(x.a) || x.down;
      x.fade = Phaser.Math.Clamp(x.fade + (x.live ? dt : -dt) * 7, 0, 1);
      x.behind = false;
      for (let i = 0; i < under.length && !x.behind; i += 2) x.behind = !x.down && Math.hypot(under[i] - x.x, under[i + 1] - x.y) < x.r * 1.3;
      x.g.setVisible(x.fade > 0.02).setAlpha(settings.touchOpacity * x.fade * (x.behind ? 0.4 : 1));
      if (x.a === 'interact') x.t.setVisible(x.live).setText((this.interactLabel ?? '').toUpperCase());
    }
  }

  // ---------------------------------------------------------------- the Echo wheel

  /** Open the Echo command wheel at a page; the world waits while it is up. */
  openWheel(page: 'main' | 'squad' | 'orders' | 'heroes' | 'archer' | 'choose' = 'main') {
    const w = this.world, s = w.save, sq = w.classic.squad;
    if (!s.echoes.length && page !== 'heroes' && page !== 'archer') page = 'heroes';
    this.closeWheel(false);
    this.wheelOpen = true;
    w.physics.pause();
    const cmd = (c: Parameters<typeof sq.echoCommand>[0]) => () => sq.echoCommand(c);
    type Item = { label: string; on?: boolean; page?: boolean; run: () => void };
    let title: string, sub: string, items: Item[];
    if (page === 'heroes') {
      title = 'Remnant fighters'; sub = 'Shared journey, health and equipment · N: tag · B: style';
      items = [
        {label:({tirzah:'Switch to Tirzah · bow',uri:'Switch to Uri · fire',barak:'Switch to Barak · lightning',elior:'Switch to Elior · blade'})[w.player.nextHero],run:()=>{if(w.player.switchHero())w.persist();}},
        {label:s.partnerOut?`Partner: ${w.partner.hero==='tirzah'?'Tirzah':'Elior'} (send back)`:`Partner: call ${w.partner.hero==='tirzah'?'Tirzah':'Elior'}`,on:!!s.partnerOut,run:()=>{w.partner.toggle();w.persist();}},
        ...(['vanguard','wraith','sentinel'] as const).map(style=>({label:STYLE_NAMES[style],on:w.player.combatStyle===style,run:()=>{if(!['free','swim'].includes(w.player.state)){this.toast('Change style after the current move.');return;}s.combatStyle=style;this.toast(STYLE_HELP[style]);w.persist();}})),

        {label:"Tirzah's abilities…",page:true,run:()=>this.openWheel('archer')},
        {label:`Arrows: ${(s.arrowType??'standard')[0].toUpperCase()+(s.arrowType??'standard').slice(1)}`,run:()=>{w.player.bow.cycleArrows();w.persist();}},
        {label:'Moves…',run:()=>openMenu(HERO_PAGES[w.player.hero]?.moves??'moves')},
        {label:'Close',run:()=>{}},
      ];
    } else if (page === 'archer') {
      // Her own three slots: tap an ability to equip it (into the first empty slot, else the third) or to take it off.
      const slots = (s.archerSkills ??= [null, null, null]), keys = ['Q', 'E', 'R'];
      title = "Tirzah's abilities"; sub = 'Her three skill buttons while she fights';
      items = [
        ...ARCHER_IDS.map((id) => {
          const def = ARCHER[id], at = slots.indexOf(id), open = archerLevel(s) >= def.level;
          return { label: `${def.short} · ${def.name}${open ? at >= 0 ? ` [${keys[at]}]` : '' : ` · Lv ${def.level}`}`, on: at >= 0, page: true, run: () => {
            if (!open) { this.toast(`${def.name} comes at level ${def.level}.`); return; }
            if (at >= 0) slots[at] = null;
            else { const free = slots.indexOf(null); slots[free >= 0 ? free : 2] = id; this.toast(`${def.name}: ${def.desc}${def.verse ? ' ' + def.verse : ''}`); }
            w.persist(); this.openWheel('archer');
          } };
        }),
        { label: 'Back', page: true, run: () => this.openWheel('heroes') },
      ];
    } else if (page === 'squad') {
      const pre = s.summonPreset ?? 'all';
      title = 'Summon'; sub = `${sq.echoes.length} of ${Math.min(s.echoes.length, w.d.echoSlots)} out`;
      items = [
        { label: 'Choose one…', page: true, run: () => { this.choosePage = 0; this.openWheel('choose'); } },
        { label: 'One', on: pre === 'one', run: () => sq.setSummon('one') },
        { label: 'Two', on: pre === 'two', run: () => sq.setSummon('two') },
        { label: 'Squad', on: pre === 'squad', run: () => sq.setSummon('squad') },
        { label: 'All', on: pre === 'all', run: () => sq.setSummon('all') },
        { label: sq.echoes.length ? 'Dismiss' : 'Summon', run: cmd('toggle') },
        { label: 'Back', page: true, run: () => this.openWheel('main') },
      ];
    } else if (page === 'choose') {
      // Every Echo you have, strongest first; the one tapped fights beside you alone, with the whole bond.
      const all = [...s.echoes].sort((a, b) => b.stage - a.stage || b.level - a.level), per = 8, from = this.choosePage * per;
      const lead = pre1(s) ? s.active[0] : null;
      title = 'Who fights beside you?'; sub = 'Alone, an Echo has the whole bond: +80% attack, +50% health';
      items = [
        ...all.slice(from, from + per).map((e) => ({ label: `${echoName(s, e.uid)} · Lv ${e.level}${e.stage ? ' ' + '★'.repeat(e.stage) : ''}${(e.downFor ?? 0) > 0 ? ' · resting' : ''}`, on: e.uid === lead, run: () => {
          if ((e.downFor ?? 0) > 0) { this.toast(`${echoName(s, e.uid)} is still recovering.`); return; }
          sq.choose(e.uid); w.persist();
        } })),
        ...(all.length > per ? [{ label: 'More…', page: true, run: () => { this.choosePage = (this.choosePage + 1) % Math.ceil(all.length / per); this.openWheel('choose'); } }] : []),
        { label: 'Back', page: true, run: () => this.openWheel('squad') },
      ];
    } else if (page === 'orders') {
      const all = sq.echoes.map((e) => e.order), same = all.length && all.every((o) => o === all[0]) ? all[0] ?? 'free' : null;
      const o = (order: Parameters<typeof sq.orderEchoes>[0], name: string) => () => { sq.orderEchoes(order); this.toast(`All Echoes: ${name}`); };
      title = 'Orders'; sub = 'for every Echo out';
      items = [
        { label: 'Guard', on: same === 'guard', run: o('guard', 'Guard Elior') },
        { label: 'Hunt', on: same === 'hunt', run: o('hunt', 'Hunt the nearest foe') },
        { label: 'Flank', on: same === 'flank', run: o('flank', 'Flank: strike from behind') },
        { label: 'Hold here', on: same === 'hold', run: o('hold', 'Hold this ground') },
        { label: 'Focus', on: same === 'focus', run: o('focus', 'Focus one foe') },
        { label: 'Free', on: same === 'free', run: o(undefined, 'free to follow the army\'s mode') },
        { label: 'Back', page: true, run: () => this.openWheel('main') },
      ];
    } else {
      title = 'Command the Remnant'; sub = `${sq.echoes.length} of ${s.echoes.length} present`;
      items = [
        { label: 'Heroes & styles…', page:true, run:()=>this.openWheel('heroes') },
        { label: s.partnerOut ? `Send ${w.partner.hero === 'tirzah' ? 'Tirzah' : 'Elior'} back` : `Call ${w.partner.hero === 'tirzah' ? 'Tirzah' : 'Elior'}`, on: !!s.partnerOut, run: () => { w.partner.toggle(); w.persist(); } },
        { label: 'Summon…', page: true, run: () => this.openWheel('squad') },
        { label: 'Orders…', page: true, run: () => this.openWheel('orders') },
        { label: 'Aggressive', on: s.echoMode === 'aggressive', run: cmd('aggressive') },
        { label: 'Defensive', on: s.echoMode === 'defensive', run: cmd('defensive') },
        { label: 'Follow', on: s.echoMode === 'follow', run: cmd('follow') },
        { label: 'Mark target', run: cmd('target') },
        { label: 'Recall', run: cmd('recall') },
        { label: sq.syncCd > 0 ? `Sync ${Math.ceil(sq.syncCd)}s` : 'Sync strike', run: cmd('sync') },
        { label: sq.switchCd > 0 ? `Switch ${Math.ceil(sq.switchCd)}s` : sq.benchReady() ? 'Switch in' : 'Swap', run: cmd('switch') },
      ];
    }
    const k = this.k, { width: W, height: H } = this.scale, cx = W / 2, cy = H / 2;
    const rad = Math.min(W, H) * 0.34;
    const shade = this.add.rectangle(0, 0, W, H, 0x07060a, 0.6).setOrigin(0).setInteractive();
    shade.on('pointerup', () => this.closeWheel());
    const head = this.add.text(cx, cy - 10 * k, title, { fontFamily: 'Cinzel, Georgia, serif', fontSize: `${16 * k}px`, color: '#f6dea0', fontStyle: 'bold' }).setOrigin(0.5);
    const foot = this.add.text(cx, cy + 12 * k, sub, { fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: `${11 * k}px`, color: '#9b92a6' }).setOrigin(0.5);
    const box = (this.wheelBox = this.add.container(0, 0, [shade, head, foot]).setDepth(90));
    this.wheelItems = items.map((it, i) => {
      const a = -Math.PI / 2 + (i / items.length) * Math.PI * 2;
      const t = this.add.text(cx + Math.cos(a) * rad * 1.25, cy + Math.sin(a) * rad, it.label, { fontFamily: 'Cinzel, Georgia, serif', fontSize: `${12 * k}px`, color: it.on ? '#ffe6a8' : '#ddd4c6', backgroundColor: it.on ? 'rgba(90,64,24,0.92)' : 'rgba(26,20,32,0.92)', padding: { x: 10 * k, y: 6 * k } })
        .setOrigin(0.5).setInteractive({ useHandCursor: true });
      t.setName(`wheel_${it.label}`);
      t.on('pointerup', () => this.pickWheel(i));
      box.add(t);
      return { ...it, t };
    });
    this.wheelSel = 0;
    this.markWheel();
  }

  private markWheel() {
    // The keyboard and pad selection: a gold plate; a setting in force: amber.
    this.wheelItems.forEach((it, i) => {
      const sel = i === this.wheelSel;
      it.t.setBackgroundColor(sel ? 'rgba(226,184,90,0.95)' : it.on ? 'rgba(90,64,24,0.92)' : 'rgba(26,20,32,0.92)').setColor(sel ? '#1a1420' : it.on ? '#ffe6a8' : '#ddd4c6');
    });
  }

  private pickWheel(i: number) {
    const it = this.wheelItems[i];
    if (!it) return;
    // Pages swap in place; commands close the wheel.
    if (it.page) { it.run(); return; }
    this.closeWheel();
    it.run();
  }

  closeWheel(resume = true) {
    this.wheelBox?.destroy();
    this.wheelBox = undefined;
    this.wheelItems = [];
    if (!this.wheelOpen) return;
    this.wheelOpen = false;
    if (resume) { this.world.physics.resume(); this.world.controls.flush(); }
  }

  /** Keyboard and pad: the stick or arrows turn the selection; strike, jump or interact choose; the Echo button or menu closes. */
  wheelInput(dt: number) {
    const c = this.world.controls;
    this.wheelNavT -= dt;
    const turn = c.axis > 0.5 || c.down('down') ? 1 : c.axis < -0.5 || c.down('up') ? -1 : 0;
    if (turn && this.wheelNavT <= 0) {
      this.wheelSel = (this.wheelSel + turn + this.wheelItems.length) % this.wheelItems.length;
      this.wheelNavT = 0.18;
      this.markWheel();
    } else if (!turn) this.wheelNavT = 0;
    if (c.pressed('attack') || c.pressed('jump') || c.pressed('interact')) this.pickWheel(this.wheelSel);
    else if (c.pressed('echo') || c.pressed('menu') || c.pressed('dodge')) this.closeWheel();
  }

  private btnAt(x: number, y: number) {
    for (const b of this.btns) {
      if (!b.live) continue;
      // A forgiving target: a little larger than the drawn circle.
      if (Phaser.Math.Distance.Between(x, y, b.x, b.y) < b.r * 1.25) return b;
    }
    return null;
  }

  private onDown(p: Phaser.Input.Pointer) {
    if (this.paused || (!p.wasTouch && !this.touchUi.visible)) return;
    if(this.heroBtn.getBounds().contains(p.x,p.y)||this.styleBtn.getBounds().contains(p.x,p.y)||(this.autoBtn.visible&&this.autoBtn.getBounds().contains(p.x,p.y)))return;
    const c = this.world.controls;
    const b = this.btnAt(p.x, p.y);
    if (b) {
      b.down = true;
      b.g.setFillStyle(0xe2b85a, 0.35);
      b.g.setData('pid', p.id);
      haptic('light'); c.setTouch(b.a, true);
      return;
    }
    // The stick follows the saved centre; a touch on its half can float it.
    const home = controlSpot("stick", this.scale.width / dpr(), this.scale.height / dpr(), settings.touchScale, settings.touchLayout ?? {}, settings.leftHanded);
    if ((settings.leftHanded ? p.x > this.scale.width * 0.5 : p.x < this.scale.width * 0.5) && this.stick.id < 0) {
      this.stick.id = p.id;
      this.stick.ox = settings.touchLayout?.stick ? home.cx * dpr() : p.x;
      this.stick.oy = settings.touchLayout?.stick ? home.cy * dpr() : p.y;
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
      this.stick.base!.setVisible(false);
      this.stick.knob!.setVisible(false);
      c.setTouchAxis(0);
      c.setTouch('down', false);
      c.setTouch('up', false);
    }
    for (const b of this.btns) if (b.down && b.g.getData('pid') === p.id) {
      b.down = false;
      b.g.setFillStyle(0x1a1420, 0.35);
      c.setTouch(b.a, false);
    }
  }
}
