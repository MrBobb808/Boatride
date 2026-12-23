// Reactions between elements on the journey (NEXT_PLAN "Steady upgrades"). Each element had one effect and none read the
// others; now a state a foe is already in answers the next blow, and every one of them a hero can set off alone:
//   Wet      a foe standing in water or under falling rain, or caught by holy water, is Wet a while. Barak's Chain
//            Lightning leaps once more from it (barak.ts), and frost holds it twice as long.
//   Shatter  a chilled foe struck by a heavy blow, a plunge or a chain's last blow bursts, and the chill is spent.
//   Steam    a fire blow on a Wet foe goes off in steam: it reels, and is dry.
//   Shock    a lightning blow on a Wet foe holds it a moment.
// `REACTIONS` is the whole table. Each waits its own cooldown on each foe, one blow sets off one of them, and a boss
// (or a guardian of the Wilderness) gives only poise, never its last of it: no damage, no hold, and no kneel but by the
// hero's own next blow. A blow a Mark undoes sets off nothing: a Warded foe turned it aside, stone skin shrugged it.
// World.heroHit is the one door: `land` before the weapon's own element is laid on, `settle` after. The words, marks and
// particles are pooled; a foe's state is made once, the first time it is wetted or struck. Phaser build only.
import Phaser from 'phaser';
import type { ClassicLayer } from '../classic/layer';
import type { FoeLike, WorldApi } from './types';
import type { Player } from './player';
import type { Entity } from '../../../remnant/src/game/entity';
import type { Element } from '../../../remnant/src/game/power';
import { Enemy } from '../../../remnant/src/game/enemies';
import { stoneWhole } from '../../../remnant/src/game/affixes';
import { inWater, waterRoom } from '../../../remnant/src/game/water';
import { TILE, isSolid } from '../../../remnant/src/game/tiles';
import { fx, PK } from '../../../remnant/src/render/fx';
import { calm } from '../../../remnant/src/core/fmt';
import { READ } from './hud/kit';
import { settings } from '../classic/shim/settings';
import { coldOpenOn } from './coldOpen';

export type ReactionId = 'wet' | 'shatter' | 'steam' | 'shock';
interface Row {
  /** The word over the foe, its colour, and the texture of its own mark. */
  word: string; color: string; icon: string;
  /** Seconds before it can go off on the same foe again, and on a boss. */
  cd: number; bossCd: number;
  /** A share of the hero's blow to the foe, and to up to `near` others within `r`. */
  dmg: number; nearDmg: number; near: number; r: number;
  /** Poise taken; and how long a foe that can flinch is held (an elite, half). */
  poise: number; hold: number;
  /** Said once a journey, the first time (SaveData.coached; Settings → Replay tutorials arms it again). */
  coach: string;
}
export const REACTIONS: Record<ReactionId, Row> = {
  wet: { word: 'WET', color: '#8fd0ff', icon: 'rx-wet', cd: 0, bossCd: 0, dmg: 0, nearDmg: 0, near: 0, r: 0, poise: 0, hold: 0,
    coach: 'Wet: lightning leaps further from a wet foe, frost holds it longer, and fire bursts it into steam.' },
  shatter: { word: 'SHATTER', color: '#d6f6ff', icon: 'rx-shatter', cd: 5, bossCd: 8, dmg: 0.6, nearDmg: 0.2, near: 3, r: 64, poise: 4, hold: 0,
    coach: 'Shatter: a chilled foe bursts under a heavy blow, a plunge or a chain’s last blow.' },
  steam: { word: 'STEAM', color: '#f2efe6', icon: 'rx-steam', cd: 8, bossCd: 10, dmg: 0, nearDmg: 0, near: 0, r: 0, poise: 40, hold: 0.55,
    coach: 'Steam: fire on a wet foe makes it reel, and dries it.' },
  shock: { word: 'SHOCK', color: '#c9b8ff', icon: 'rx-shock', cd: 6, bossCd: 8, dmg: 0, nearDmg: 0, near: 0, r: 0, poise: 10, hold: 0.6,
    coach: 'Shock: lightning on a wet foe holds it a moment.' },
};
/** How long a foe stays Wet, how long after Steam it cannot be wetted, and frost's hold on a Wet foe (×2 a frost blow's 2.2 s). */
export const WET_T = 6, DRY_T = 5, WET_CHILL = 4.4;
/** The slowness the Chariot's road gives (s); a frost blow's is always more. */
export const ROAD_CHILL = 1;
/** The most of a boss's poise one reaction may take. */
export const BOSS_POISE = 0.05;

/** What a blow was, when the hero's kit knows better than its weapon. `breaks`: heavy enough to Shatter (default: heavy). */
export interface BlowNote { breaks?: boolean; el?: Element | null }

/** How long a line the coach says of a reaction has the screen to itself (s). */
const LINE_T = 5;

interface State { wet: number; dry: number; held: boolean; /** Its slowness is fire's, not frost's (the Chariot's road at rank III). */ road: boolean; at: Record<ReactionId, number> }
interface Label { icon: Phaser.GameObjects.Image; text: Phaser.GameObjects.Text; id: ReactionId; t: number; x: number; y: number; w: number }
const SAY_T = 0.95;
/** Settings → Text size, for words drawn in the world. */
const TEXT_K: Record<string, number> = { normal: 1, large: 1.125, xl: 1.3, xxl: 1.5 };
const debug = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug') && !new URLSearchParams(location.search).has('coach');

export class Reactions {
  /** Off only in the check that weighs a fight with and without them. */
  on = true;
  /** How often each went off, the further leaps, and the damage they added (for the checks). */
  readonly tally = { wet: 0, shatter: 0, steam: 0, shock: 0, leaps: 0, dealt: 0 };
  private t = 0;
  private scanT = 0;
  private taughtAt = -9;
  private states = new WeakMap<Entity, State>();
  private labels: Label[];
  private drops: Phaser.GameObjects.Image[];

  constructor(private w: WorldApi & { room: { weather?: string } }, private L: ClassicLayer, private hero: () => Player) {
    const sc = w.sc;
    drawIcons(sc);
    this.labels = Array.from({ length: 6 }, () => ({
      icon: sc.add.image(0, 0, 'rx-wet').setDepth(20).setVisible(false),
      text: sc.add.text(0, 0, '', { fontFamily: READ, fontSize: '9px', color: '#ffffff', stroke: '#07050a', strokeThickness: 2.5, fontStyle: 'bold' }).setOrigin(0, 0.5).setResolution(4).setDepth(20).setVisible(false),
      id: 'wet' as ReactionId, t: 0, x: 0, y: 0, w: 0,
    }));
    this.drops = Array.from({ length: 16 }, () => sc.add.image(0, 0, 'rx-wet').setDisplaySize(7, 7).setDepth(14).setVisible(false));
  }

  private state(e: Entity) {
    let s = this.states.get(e);
    if (!s) this.states.set(e, (s = { wet: 0, dry: 0, held: false, road: false, at: { wet: -99, shatter: -99, steam: -99, shock: -99 } }));
    return s;
  }
  /** A line about a reaction is on screen: the tips and the wings' card wait (World.update). */
  get speaking() { return this.t - this.taughtAt < LINE_T; }
  isWet(e: Entity | undefined) { return !!e && this.on && (this.states.get(e)?.wet ?? 0) > this.t; }
  /** A foe as the heroes' blows see it: is it Wet? */
  wetFoe(f: FoeLike) { return this.isWet(this.L.entityFor(f)); }

  /** Water on a foe. `say` for a splash (holy water); standing in it, the drop over its head says enough. */
  soak(e: Entity, say = false) {
    if (!this.on || !e.isFoe || e.dying || e.remove) return;
    const s = this.state(e);
    if (s.dry > this.t) return;
    const was = s.wet > this.t;
    s.wet = this.t + WET_T;
    if (was) return;
    this.tally.wet++;
    if (say) { this.say('wet', e); for (let i = 0; i < 7; i++) fx.spawn(PK.Drop, e.cx, e.cy - 6, (Math.random() - 0.5) * 150, -40 - Math.random() * 90, 0.5, 2, 0.6, '#9fd8ff', 520, 1); }
    // Out of sight it can wait: the lesson is for the first Wet foe the hero is near.
    if (Math.abs(e.x - this.hero().x) < 160) this.teach('wet');
  }

  /** A hero's blow has landed, its weapon's element not yet laid on. Returns what went off, if anything did. */
  land(f: FoeLike, e: Entity, breaks: boolean, el: Element | null): ReactionId | null {
    if (!this.on || (f as { shade?: unknown }).shade || (e instanceof Enemy && stoneWhole(e))) return null;
    if (breaks && this.frosted(e) && this.ready('shatter', e)) { this.shatter(e); return 'shatter'; }
    if (e.dying || !this.isWet(e)) return null;
    if (el === 'fire' && this.ready('steam', e)) { this.steam(e); return 'steam'; }
    if (el === 'storm' && this.ready('shock', e)) { this.shock(e); return 'shock'; }
    return null;
  }
  /** The weapon's element is on the foe now: a chill just spent stays spent, and frost bites a Wet foe deeper. */
  settle(e: Entity, went: ReactionId | null) {
    if (went === 'shatter') e.chill = 0;
    this.freeze(e);
  }
  /** The Chariot's road slows with the frost's own `chill` (legends.ts), and it is fire: nothing there to Shatter, and no
   * frost for the wet to hold. The mark goes when the slowness does, or when true frost bites deeper than the road's second. */
  roadSlow(e: Entity) { this.state(e).road = true; }
  private frosted(e: Entity) { return e.chill > 0 && !(this.states.get(e)?.road && e.chill <= ROAD_CHILL); }
  private freeze(e: Entity) {
    const s = this.states.get(e);
    if (!s) return;
    if (e.chill <= 0 || e.chill > ROAD_CHILL) s.road = false;
    if (e.chill <= 0) s.held = false;
    else if (!s.held && !s.road && !e.isBoss && this.isWet(e)) { s.held = true; e.chill = Math.max(e.chill, WET_CHILL); }
  }

  /** Is it due on this foe? Asking spends it. */
  private ready(id: ReactionId, e: Entity) {
    const at = this.state(e).at, row = REACTIONS[id];
    if (this.t - at[id] < (e.isBoss ? row.bossCd : row.cd)) return false;
    at[id] = this.t;
    this.tally[id]++;
    this.say(id, e);
    this.teach(id);
    return true;
  }

  private shatter(e: Entity) {
    const row = REACTIONS.shatter, x = e.cx, y = e.cy, p = this.hero(), calm = settings.reduceFlashes, power = p.power();
    e.chill = 0;
    // Ice thrown off it, and no ring of light: the blow has its own, and the next foe's wind-up must be read through it.
    fx.shards(x, y, calm ? 7 : 14, '#bdeeff', 0.9);
    fx.shards(x, y, calm ? 3 : 6, '#f2fdff', 0.6);
    this.w.flashLight?.(x, y, 60, '#8fd0ff', 0.15);
    this.w.playEffect('elemFrost', { x, vol: 0.9, pitch: 1.5 });
    this.w.hitstop(0.04);
    if (e.isBoss) this.press(e, row.poise);
    else if (!e.dying) this.hurt(e, power * row.dmg, row.poise, p);
    let n = 0;
    for (const o of this.L.ents) {
      if (n >= row.near) break;
      if (o === e || !o.isFoe || o.isBoss || o.dying || o.remove || !o.canBeTargeted() || Math.abs(o.cx - x) > row.r + o.body.w / 2 || Math.abs(o.cy - y) > row.r) continue;
      n++;
      fx.streak(x, y, o.cx, o.cy, '#bdeeff', 0.2, 2);
      this.hurt(o, power * row.nearDmg, 0, p);
      // The foe that was struck is the blow's own to count; one the burst felled is this one's (Brimstone).
      if (o.dying || o.hp <= 0) this.w.legends?.fell(o.cx, o.cy);
    }
  }
  private hurt(e: Entity, dmg: number, poise: number, p: Player) {
    const dir = Math.sign(e.x - p.x) || p.face, hp = e.hp;
    // No push of its own: it would take the place of the blow's, and keep in reach a foe the blow had thrown out of it.
    // Nor is it a cast from afar, however long the blade that set it off: a ward does not turn it (`under`).
    e.takeHit({ dmg: Math.max(1, Math.round(dmg)), poise, kx: 0, ky: 0, dir, kind: 'ability', noKnock: true, tag: 'under', src: this.L.playerView as unknown as Entity });
    this.tally.dealt += Math.max(0, hp - e.hp);
  }

  private steam(e: Entity) {
    const s = this.state(e), x = e.cx, row = REACTIONS.steam;
    s.wet = 0; s.dry = this.t + DRY_T;
    // White billows off the whole body, rising and swelling.
    for (let i = 0; i < 12; i++) fx.spawn(PK.Dust, x + (Math.random() - 0.5) * (e.body.w + 14), e.y - Math.random() * e.body.h, (Math.random() - 0.5) * 70, -35 - Math.random() * 60, 0.7 + Math.random() * 0.5, 5, 15, i % 3 ? '#e9eef2' : '#c3ced8', -40, 1.6);
    this.w.playEffect('splash', { x, vol: 0.7, pitch: 1.6 });
    this.w.playEffect('elemFire', { x, vol: 0.4, pitch: 0.6 });
    this.press(e, row.poise, row.hold);
  }

  private shock(e: Entity) {
    const row = REACTIONS.shock, b = e.hurtbox(), z = this.hero().zaps;
    // Lightning running over the wet of it, head to foot.
    z.zap(b.x, b.y + 4, b.x + b.w, b.y + b.h * 0.45, { width: 1.8, life: 0.4, color: 0xc9b8ff });
    z.zap(b.x + b.w, b.y + b.h * 0.45, b.x, b.y + b.h - 2, { width: 1.8, life: 0.4, color: 0xc9b8ff });
    fx.hitSparks(e.cx, e.cy, 1, '#e6dcff', 5, 0.7);
    this.w.playEffect('elemStorm', { x: e.x, vol: 0.7, pitch: 1.2 });
    this.press(e, row.poise, row.hold);
  }

  /** Poise off a foe, and a hold on one that can flinch. A boss loses a small share at most, and never its last. */
  private press(e: Entity, poise: number, hold = 0) {
    if (e.isBoss) {
      const b = ((e as { native?: unknown }).native ?? e) as { poise?: number; maxPoise?: number; state?: string; fighting?: boolean; ward?: boolean; invuln?: number };
      if (b.poise === undefined || b.fighting === false || b.ward || b.state === 'kneel' || e.staggered > 0 || (b.invuln ?? 0) > 0) return;
      b.poise = Math.max(Math.min(1, b.poise), b.poise - Math.min(poise, (b.maxPoise ?? 0) * BOSS_POISE));
      return;
    }
    if (!(e instanceof Enemy) || e.dying || e.staggered > 0) return;
    e.poise -= poise; e.poiseDelay = 1.2;
    if (e.poise <= 0) e.stagger();
    // The blow itself flinched it (one in armour did not): the hold only lengthens that.
    else if (hold && e.hurtT > 0) e.hurtT = Math.max(e.hurtT, e.elite ? hold / 2 : hold);
  }

  /** The word and its mark over the foe. One blow through a crowd says it once and marks the others. */
  private say(id: ReactionId, e: Entity) {
    let l = this.labels[0];
    for (const o of this.labels) if (o.t < l.t) l = o;
    const row = REACTIONS[id], k = TEXT_K[settings.textSize ?? 'normal'] ?? 1;
    let said = false;
    for (const o of this.labels) if (o !== l && o.id === id && o.t > SAY_T - 0.25) said = true;
    l.t = SAY_T; l.id = id;
    l.icon.setTexture(row.icon).setDisplaySize(13 * k, 13 * k).setVisible(true);
    l.text.setText(said ? '' : calm(row.word)).setColor(row.color).setScale(k).setVisible(true);
    l.w = 13 * k + (said ? 0 : 2 + l.text.width * k); l.x = e.x - l.w / 2; l.y = e.y - e.body.h - 26;
    // Two foes side by side: one word above the other.
    for (const o of this.labels) if (o !== l && o.t > 0.4 && Math.abs(o.x - l.x) < 50 && Math.abs(o.y - l.y) < 11) l.y = o.y - 12 * k;
    this.place(l, k);
  }
  /** Kept whole inside the view: a foe at an upright phone's edge is still named (one past the edge is not). */
  private place(l: Label, k: number) {
    const v = this.w.sc.cameras.main.worldView, x = l.x > v.right || l.x + l.w < v.x ? l.x : Math.max(v.x + 4, Math.min(v.right - 4 - l.w, l.x));
    l.icon.setPosition(x + 6.5 * k, l.y); l.text.setPosition(x + 13 * k + 2, l.y);
  }

  private teach(id: ReactionId) {
    const s = this.w.save;
    if (debug || settings.coach === false || this.speaking || s.coached?.['rx_' + id]) return;
    // Nor over a tip, a hero's lesson or the wings' card (all of them `.coach`), nor in the first fight: it comes again.
    if (coldOpenOn() || document.querySelector('.coach')) return;
    this.taughtAt = this.t;
    (s.coached ??= {})['rx_' + id] = 2;
    this.w.toast(REACTIONS[id].coach);
  }

  /** Is the rain falling on it? Under open sky in a room where it rains. */
  private rained(e: Entity) {
    if (this.w.room.weather !== 'rain') return false;
    const g = this.L.grid, tx = Math.floor(e.x / TILE);
    for (let ty = Math.floor((e.y - e.body.h) / TILE); ty >= 0; ty--) if (isSolid(g.get(tx, ty))) return false;
    return true;
  }

  update(dt: number) {
    this.t += dt;
    const scan = (this.scanT -= dt) <= 0, weather = waterRoom.any || this.w.room.weather === 'rain';
    if (scan) this.scanT = 0.2;
    let n = 0;
    if (this.on) for (const e of this.L.ents) {
      if (!e.isFoe || e.dying || e.remove) continue;
      if (scan) {
        if (weather && ((waterRoom.any && inWater(this.L.grid, e.x, e.y - 2)) || this.rained(e))) this.soak(e);
        this.freeze(e);
      }
      const s = this.states.get(e);
      if (!s || s.wet <= this.t || n >= this.drops.length) continue;
      // A drop beside its health bar for as long as it is Wet, blinking as it dries.
      const left = s.wet - this.t;
      this.drops[n++].setPosition(Math.round(e.x - Math.max(18, e.body.w * 1.6) / 2 - 6), Math.round(e.y - e.body.h - 9)).setAlpha(left < 1.5 && left % 0.4 < 0.2 ? 0.35 : 0.95).setVisible(true);
    }
    for (let i = n; i < this.drops.length; i++) if (this.drops[i].visible) this.drops[i].setVisible(false);
    for (const l of this.labels) {
      if (l.t <= 0) continue;
      l.t -= dt;
      if (l.t <= 0) { l.icon.setVisible(false); l.text.setVisible(false); continue; }
      l.y -= dt * 12;
      const a = Math.min(1, l.t / 0.3);
      l.icon.setAlpha(a); l.text.setAlpha(a);
      this.place(l, l.text.scaleX);
    }
  }

  /** A new room: nothing said or marked in the last one stays. */
  clear() {
    for (const l of this.labels) { l.t = 0; l.icon.setVisible(false); l.text.setVisible(false); }
    for (const d of this.drops) d.setVisible(false);
    this.scanT = 0;
  }
  destroy() { for (const l of this.labels) { l.icon.destroy(); l.text.destroy(); } for (const d of this.drops) d.destroy(); }
}

/** The four marks, drawn once: a drop, a broken flake, three risers of steam, a bolt. Dark edges, so they read on any sky. */
function drawIcons(sc: Phaser.Scene) {
  if (sc.textures.exists('rx-wet')) return;
  const S = 48, make = (key: string, fill: string, draw: (c: CanvasRenderingContext2D) => void, stroked = 0) => {
    const t = sc.textures.createCanvas(key, S, S)!, c = t.getContext();
    c.lineJoin = c.lineCap = 'round';
    c.beginPath(); draw(c);
    c.strokeStyle = '#07050a'; c.lineWidth = stroked ? stroked + 7 : 7; c.stroke();
    if (stroked) { c.strokeStyle = fill; c.lineWidth = stroked; c.stroke(); } else { c.fillStyle = fill; c.fill(); }
    t.setFilter(Phaser.Textures.FilterMode.LINEAR); t.refresh();
  };
  make('rx-wet', '#6fc0ff', (c) => { c.moveTo(24, 5); c.bezierCurveTo(32, 18, 38, 24, 38, 31); c.arc(24, 31, 14, 0, Math.PI); c.bezierCurveTo(10, 24, 16, 18, 24, 5); c.closePath(); });
  // Six arms, each broken off from the heart of it.
  make('rx-shatter', '#d6f6ff', (c) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 - Math.PI / 2, x = Math.cos(a), y = Math.sin(a), r = i % 2 ? 17 : 20; c.moveTo(24 + x * 8, 24 + y * 8); c.lineTo(24 + x * r, 24 + y * r); c.moveTo(24 + x * 13 - y * 5, 24 + y * 13 + x * 5); c.lineTo(24 + x * 13 + y * 5, 24 + y * 13 - x * 5); } }, 4);
  make('rx-steam', '#f2efe6', (c) => { for (const x of [12, 24, 36]) { c.moveTo(x, 41); c.bezierCurveTo(x - 8, 32, x + 8, 24, x, 16); c.quadraticCurveTo(x - 3, 11, x, 7); } }, 5);
  make('rx-shock', '#d8c8ff', (c) => { c.moveTo(29, 4); c.lineTo(11, 27); c.lineTo(22, 27); c.lineTo(18, 44); c.lineTo(38, 19); c.lineTo(26, 19); c.closePath(); });
}
