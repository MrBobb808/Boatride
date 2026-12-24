// The Horde's auto-weapons: each hero's own (Elior's blade, Tirzah's bow) and the relics a level-up adds, every
// effect drawn from the shared VFX sheets. All of it is pooled; nothing is created during a stage.
import Phaser from 'phaser';
import { WEAPONS, type WeaponId } from './defs';
import { TRUMPET } from './gifts';
import { bakeWeaponArt, SEAL } from './looks';
import { settings } from '../../classic/shim/settings';
import type { Foe } from './foes';
import type { Horde } from '../../scenes/Horde';

/** Re-hit slots on Foe.hitBy for the weapons that touch the same foe over and over. */
const SLOT = { seraphs: 0, hallowed: 1, crescent: 2, fire: 3, storm: 4, blade: 5, ward: 6, crown: 7, spark: 8 };

/** The lightning's two strokes: a wide pale-blue glow, then a white core. */
const ZAP_PASSES: [number, number, number][] = [[4, 0x5fbfff, 0.55], [1.6, 0xf0ffff, 1]];
/** The foes one bolt has struck, reused from bolt to bolt. */
const STRUCK: Foe[] = [];
/** How far Barak reaches for the first foe of a bolt, and for a monarch that stands spent. */
const BOLT = 190;

interface Anim { img: Phaser.GameObjects.Image; t: number; dur: number; f0: number; n: number; follow: boolean; ox: number; oy: number; a0: number; vx: number; vy: number; raw: boolean }
/** A bolt from above: its flicker, and the damage it carries when it lands. */
interface Bolt { img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; t: number; life: number; sy: number }
interface Missile { img: Phaser.GameObjects.Image; kind: 'arrow' | 'crescent' | 'fireball'; x: number; y: number; vx: number; vy: number; t: number; life: number; pierce: number; dmg: number; hits: Foe[]; ox: number; oy: number; back: boolean; split: boolean; blast: number; dawn: boolean }
interface Fire { x: number; y: number; t: number; r: number; dmg: number; altar: boolean; img: Phaser.GameObjects.Image }

export class Arsenal {
  /** Weapon levels: 1 when gained, up to 6 (five upgrades). */
  readonly lv = new Map<WeaponId, number>();
  /** Weapons evolved (defs.ts EVOLUTIONS). */
  readonly evolved = new Set<WeaponId>();
  private t = new Map<WeaponId, number>();
  private anims: Anim[] = [];
  private missiles: Missile[] = [];
  private orbs: Phaser.GameObjects.Image[] = [];
  /** The Halo's: each orb's pale copy behind it. */
  private trails: Phaser.GameObjects.Image[] = [];
  /** The flat, slow ring an evolved weapon wears at the hero's feet (the Halo's sun, Holy Ground's seal). */
  private halo: Phaser.GameObjects.Image;
  private seal: Phaser.GameObjects.Image;
  /** The chains' links, laid along each leap. */
  private links: Phaser.GameObjects.Image[] = [];
  private linked = 0;
  /** Volleys of the heroes' own weapons, and how often the Trumpets have sounded. */
  volleys = 0;
  trumpets = 0;
  private orbA = 0;
  private ground: Phaser.GameObjects.Image;
  private chainG: Phaser.GameObjects.Graphics;
  private chainT = 0;
  /** Barak's lightning: its own layer, so a golden chain in the same moment does not wipe it. */
  private sparkG: Phaser.GameObjects.Graphics;
  private sparkT = 0;
  private fires: Fire[] = [];
  private pending: { t: number; fn: () => void }[] = [];
  private bladeFlip = 1;
  /** The Sword of the Spirit's rings so far. */
  private rings = 0;
  private bolts: Bolt[] = [];
  /** Elior's cuts since his last Phantom chain, and the chains so far (for the checks). */
  private swings = 0;
  phantoms = 0;
  /** The Crown of Flame's ring of fire at Uri's feet. */
  private crownFire: Phaser.GameObjects.Image;
  private crownTick = 0;

  constructor(private h: Horde) {
    bakeWeaponArt(h);
    for (let i = 0; i < 56; i++) this.anims.push({ img: h.wl(h.add.image(0, 0, 'vfx-impacts', 0).setVisible(false).setBlendMode(Phaser.BlendModes.ADD)), t: -1, dur: 0, f0: 0, n: 0, follow: false, ox: 0, oy: 0, a0: 1, vx: 0, vy: 0, raw: false });
    for (let i = 0; i < 70; i++) this.missiles.push({ img: h.wl(h.add.image(0, 0, 'arrows', 0).setVisible(false)), kind: 'arrow', x: 0, y: 0, vx: 0, vy: 0, t: -1, life: 0, pierce: 0, dmg: 0, hits: [], ox: 0, oy: 0, back: false, split: false, blast: 0, dawn: false });
    for (let i = 0; i < 8; i++) this.orbs.push(h.wl(h.add.image(0, 0, 'vfx-impacts', 19).setVisible(false).setBlendMode(Phaser.BlendModes.ADD).setScale(0.16)));
    for (let i = 0; i < 8; i++) this.trails.push(h.wl(h.add.image(0, 0, 'vfx-impacts', 19).setVisible(false).setBlendMode(Phaser.BlendModes.ADD)));
    for (let i = 0; i < 48; i++) this.links.push(h.wl(h.add.image(0, 0, 'hz-link').setVisible(false)));
    this.halo = h.wl(h.add.image(0, 0, 'arts-tirzah', 13).setVisible(false).setBlendMode(Phaser.BlendModes.ADD).setDepth(-29000));
    this.seal = h.wl(h.add.image(0, 0, 'hz-seal', 0).setVisible(false).setBlendMode(Phaser.BlendModes.ADD).setDepth(-29999));
    this.ground = h.wl(h.add.image(0, 0, 'hz-ring').setVisible(false).setTint(0xffd27a).setBlendMode(Phaser.BlendModes.ADD));
    this.chainG = h.wl(h.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(90000));
    this.sparkG = h.wl(h.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(90001));
    for (let i = 0; i < 10; i++) this.bolts.push({ img: h.wl(h.add.image(0, 0, 'hz-bolt-0').setOrigin(0.5, 1).setVisible(false).setBlendMode(Phaser.BlendModes.ADD)), glow: h.wl(h.add.image(0, 0, 'glow').setVisible(false).setBlendMode(Phaser.BlendModes.ADD)), t: -1, life: 0, sy: 1 });
    this.crownFire = h.wl(h.add.image(0, 0, 'vfx-status', 0).setVisible(false).setBlendMode(Phaser.BlendModes.ADD).setOrigin(0.5, 0.7));
    for (let i = 0; i < 14; i++) this.fires.push({ x: 0, y: 0, t: -1, r: 0, dmg: 0, altar: false, img: h.wl(h.add.image(0, 0, 'vfx-status', 0).setVisible(false).setBlendMode(Phaser.BlendModes.ADD).setOrigin(0.5, 0.75)) });
  }

  level(id: WeaponId) { return this.lv.get(id) ?? 0; }
  /** Gained or raised by a level-up. */
  raise(id: WeaponId) { this.lv.set(id, Math.min(6, this.level(id) + 1)); if (!this.t.has(id)) this.t.set(id, 0.3); }
  relics() { return [...this.lv.keys()].filter((id) => !WEAPONS[id].hero); }

  /** A sheet animation: frames f0..f0+n over `dur` seconds, here or following the hero. */
  private anim(tex: string, f0: number, n: number, x: number, y: number, dur: number, scale: number, o: { rot?: number; tint?: number; follow?: boolean; originY?: number; alpha?: number; depth?: number; flipY?: boolean; flipX?: boolean; flat?: number; vx?: number; vy?: number; ink?: boolean; raw?: boolean } = {}) {
    // The pool full, the one nearest its end gives way.
    let a = this.anims[0];
    for (const e of this.anims) { if (e.t < 0) { a = e; break; } if (e.t / e.dur > a.t / a.dur) a = e; }
    a.vx = o.vx ?? 0; a.vy = o.vy ?? 0; a.raw = !!o.raw;
    a.t = 0; a.dur = dur; a.f0 = f0; a.n = n; a.follow = !!o.follow; a.ox = x - this.h.hero.x; a.oy = y - this.h.hero.y; a.a0 = o.alpha ?? 1;
    a.img.setTexture(tex, f0).setPosition(x, y).setScale(scale, scale * (o.flat ?? 1)).setBlendMode(o.ink ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD).setRotation(o.rot ?? 0).setOrigin(0.5, o.originY ?? 0.5).setFlipY(!!o.flipY).setFlipX(!!o.flipX).setAlpha(o.alpha ?? 1).setVisible(true).setDepth(o.depth ?? y + 30);
    // Light upon light turns white: a large effect is fainter the more of them share the view, and with Reduce flashes from
    // the first, so the hero and the horde are always seen through his own power.
    if (!o.ink && scale * a.img.frame.realWidth > 90) { let big = 0; for (const e of this.anims) if (e !== a && e.t >= 0 && e.a0 > 0 && e.img.displayWidth > 90) big++; a.a0 *= Math.max(0.34, 1 - big * 0.085) * (settings.reduceFlashes ? 0.6 : 1); a.img.setAlpha(a.a0); }
    if (o.tint) a.img.setTint(o.tint); else a.img.clearTint();
  }
  private later(t: number, fn: () => void) { this.pending.push({ t, fn }); }

  /** Seconds between uses, shortened by Haste and the forms. */
  private cd(base: number) { return base * this.h.cdMult; }

  /** `raw` is the real clock's step, for what is shown while the world is slowed. */
  update(dt: number, raw = dt) {
    const h = this.h, hero = h.hero;
    for (let i = this.pending.length - 1; i >= 0; i--) { const p = this.pending[i]; p.t -= dt; if (p.t <= 0) { this.pending.splice(i, 1); p.fn(); } }
    // A monarch comes, or has fallen: the weapons rest.
    if (!h.hush) for (const [id, lv] of this.lv) {
      if (lv <= 0) continue;
      const def = WEAPONS[id];
      // Each hero's own weapon fights only while that hero does.
      if (def.hero && def.hero !== hero.hero) continue;
      const t = (this.t.get(id) ?? 0) - dt;
      this.t.set(id, t);
      if (t > 0 && id !== 'seraphs' && id !== 'hallowed') continue;
      this.fire(id, lv, dt);
      // The Trumpets: every tenth volley of the hero's own weapon.
      if (def.hero && this.t.get(id)! > 0.1 && ++this.volleys % TRUMPET.every === 0 && h.gifts.has('trumpets')) this.blast();
    }
    this.orbsStep(dt);
    this.groundStep(dt);
    this.missileStep(dt);
    this.fireStep(dt);
    this.crownStep(dt);
    this.boltStep(dt);
    for (const a of this.anims) {
      if (a.t < 0) continue;
      const step = a.raw ? raw : dt;
      a.t += step;
      if (a.t >= a.dur) { a.t = -1; a.img.setVisible(false); continue; }
      a.img.setFrame(a.f0 + Math.min(a.n - 1, Math.floor((a.t / a.dur) * a.n)));
      // Every effect fades through its last quarter instead of vanishing on its last frame.
      a.img.setAlpha(a.a0 * Math.min(1, (1 - a.t / a.dur) * 4));
      if (a.vx || a.vy) { a.ox += a.vx * step; a.oy += a.vy * step; if (!a.follow) a.img.setPosition(a.img.x + a.vx * step, a.img.y + a.vy * step); }
      if (a.follow) a.img.setPosition(hero.x + a.ox, hero.y + a.oy).setDepth(hero.y + 30);
    }
    this.chainT -= dt;
    if (this.chainT <= 0) { this.chainG.clear(); for (; this.linked > 0; this.linked--) this.links[this.linked - 1].setVisible(false); }
    else { const k = Math.min(1, this.chainT / 0.15); this.chainG.setAlpha(k); for (let i = 0; i < this.linked; i++) this.links[i].setAlpha(k); }
    this.sparkT -= dt;
    if (this.sparkT <= 0) this.sparkG.clear();
    else this.sparkG.setAlpha(Math.min(1, this.sparkT / 0.12) * (0.7 + 0.3 * Math.abs(Math.sin(this.sparkT * 60))));
  }

  private fire(id: WeaponId, lv: number, dt: number) {
    const h = this.h, x = h.hero.x, y = h.hero.y - 12, area = h.areaMult;
    const set = (s: number) => this.t.set(id, this.cd(s));
    if (id === 'blade') {
      const R = 48 * area * (lv >= 3 ? 1.25 : 1);
      const f = this.spent(x, y, R + 30) ?? h.swarm.nearest(x, y, R + 34);
      if (!f) { this.t.set(id, 0.05); return; }
      set(0.9);
      // Every fourth cut (third from the fifth upgrade, every other in the Mantle) is a Phantom chain instead.
      const evo = this.evolved.has('blade');
      if (++this.swings >= (h.hero.form || evo ? 2 : lv >= 5 ? 3 : 4) && this.phantom(lv)) { this.swings = 0; return; }
      const a = Math.atan2(f.y - 10 - y, f.x - x);
      this.bladeFlip = -this.bladeFlip;
      h.hero.look(f.x - x);
      h.hero.play(this.bladeFlip > 0 ? 'b1' : 'b2', 0.3);
      const dmg = 12 * (lv >= 2 ? 1.25 : 1) * (lv >= 4 ? 1.25 : 1);
      const cut = (ang: number, delay: number, weight = 1) => this.later(delay, () => {
        this.arc(h.hero.x, h.hero.y - 12, ang, R, lv >= 3 ? 1.9 : 1.5, dmg * weight);
        this.anim('vfx-slashes', h.hero.form ? 6 : 0, 6, h.hero.x + Math.cos(ang) * R * 0.45, h.hero.y - 12 + Math.sin(ang) * R * 0.45, 0.2, R / 46, { rot: ang, tint: h.hero.form ? 0xc59bff : undefined, follow: true, flipY: this.bladeFlip < 0 });
        h.sfx('swing', 0.5);
      });
      cut(a, 0.06);
      if (lv >= 5) cut(a + Math.PI, 0.2);
      // Nothing flies from the blade (the owner's call): the last upgrade is a third, heavier cut, and the Sword of the
      // Spirit a heavy cut behind him as well.
      if (lv >= 6) cut(a, 0.32, evo ? 1.8 : 1.4);
      if (evo) {
        cut(a + Math.PI, 0.4, 1.6);
        // The Sword of the Spirit closes a ring of ink about his feet, in place; gold at every third.
        const gold = ++this.rings % 3 === 0;
        this.later(0.06, () => { for (const ink of [true, false]) this.anim('ink-blows', ink ? 49 : 55, 2, h.hero.x, h.hero.y - 4, 0.28, (R * 2.5) / 192, { ink, follow: true, tint: ink ? undefined : gold ? 0xffc23c : 0xfff0d0, alpha: ink ? 0.85 : 0.95, depth: h.hero.y - 2, flat: 1.25 }); });
      }
    } else if (id === 'bow') {
      const evo = this.evolved.has('bow'), n = 1 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0) + h.plenty + (h.hero.form ? 2 : 0) + (evo ? 2 : 0);
      const targets: { x: number; y: number }[] = [], king = this.spent(x, y, 300);
      h.swarm.near(x, y, 320, (f) => { targets.push(f); return targets.length >= 24; });
      targets.sort((a, b) => (a.x - x) ** 2 + (a.y - y) ** 2 - ((b.x - x) ** 2 + (b.y - y) ** 2));
      if (king) targets.unshift(king);
      if (!targets.length) { this.t.set(id, 0.05); return; }
      set(0.78);
      h.hero.look(targets[0].x - x);
      h.hero.play('bowRelease', 0.26);
      const dmg = 9 * (lv >= 4 ? 1.25 : 1), pierce = evo ? 99 : 1 + (lv >= 3 ? 1 : 0) + (h.hero.form ? 2 : 0);
      for (let i = 0; i < n; i++) {
        const f = targets[i % targets.length];
        let a = Math.atan2(f.y - 12 - y, f.x - x);
        if (i >= targets.length) a += ((i - targets.length + 1) % 2 ? 1 : -1) * 0.18 * Math.ceil((i - targets.length + 1) / 2);
        this.later(i * 0.035, () => this.launch('arrow', h.hero.x, h.hero.y - 14, Math.cos(a), Math.sin(a), 440, dmg, pierce, 0.75, lv >= 6, 1, 0, evo));
      }
      h.sfx('bowRelease', 0.4);
    } else if (id === 'flame') {
      const crown = h.hero.form, evo = this.evolved.has('flame'), n = 1 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0) + h.plenty + (crown ? 2 : 0) + (evo ? 1 : 0);
      const targets: { x: number; y: number }[] = this.targets(300, n), king = this.spent(x, y, 240);
      if (king) targets.unshift(king);
      if (!targets.length) { this.t.set(id, 0.05); return; }
      set(1.0);
      h.hero.look(targets[0].x - x);
      h.hero.play('cast', 0.3);
      const dmg = 14 * (lv >= 3 ? 1.25 : 1), blast = 26 * area * (lv >= 4 ? 1.3 : 1) * (crown ? 1.6 : 1) * (evo ? 1.3 : 1);
      for (let i = 0; i < n; i++) {
        const t = targets[i % targets.length], a = Math.atan2(t.y - 12 - y, t.x - x) + (i >= targets.length ? (i % 2 ? 0.25 : -0.25) : 0);
        this.later(i * 0.06, () => this.launch('fireball', h.hero.x + h.hero.face * 6, h.hero.y - 18, Math.cos(a), Math.sin(a), crown ? 300 : 260, dmg, 0, 0.95, lv >= 6 || evo, crown ? 1.6 : 1, blast));
      }
      h.sfx('fireball', 0.35);
    } else if (id === 'pillar') {
      const evo = this.evolved.has('pillar');
      set(evo ? 1 : lv >= 6 ? 1.3 : 2.6);
      const n = evo ? 4 : 1 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0), r = 30 * area * (lv >= 3 ? 1.3 : 1), dmg = 24 * (lv >= 4 ? 1.3 : 1);
      for (let i = 0; i < n; i++) {
        const p = this.target(230);
        if (!p) break;
        this.strike(p.x, p.y, r, dmg, 'holy', false, evo);
      }
    } else if (id === 'lion') {
      const evo = this.evolved.has('lion');
      set((lv >= 4 ? 3.8 : 5) * (evo ? 0.5 : 1));
      // The Pride of the Lion heals with each roar.
      if (evo) h.heal(0.03);
      const r = 72 * area * (lv >= 2 ? 1.2 : 1), dmg = 18 * (lv >= 3 ? 1.3 : 1) * (lv >= 6 ? 1.4 : 1);
      this.anim('vfx-abilities-1', 24, 8, x, y + 8, 0.6, (r / 44) * (evo ? 0.62 : 1), { originY: 0.75, follow: true, alpha: 0.85 });
      // The Pride: four more go out from him, each its own way.
      if (evo) for (let i = 0; i < 4; i++) { const cx = i % 2 ? 1 : -1, cy = i < 2 ? -0.75 : 0.75; this.anim('vfx-abilities-1', 24, 8, x + cx * 62, y + 14 + cy * 74, 0.65, r / 108, { originY: 0.7, vx: cx * 110, vy: cy * 110, flipX: cx < 0, alpha: 0.9 }); }
      this.burst(x, y, r, dmg, 300);
      if (lv >= 5) this.burn(x, h.hero.y, r * 0.7, dmg * 0.25);
      h.sfx('lion', 0.6); h.shake(0.004, 120);
    } else if (id === 'spark') {
      // Barak's Chain Lightning: a bolt to the nearest foe that leaps on to the next, weaker with each leap.
      const evo = this.evolved.has('spark'), form = h.hero.form;
      const first = this.spent(x, y, BOLT) ?? h.swarm.nearest(x, y, BOLT);
      if (!first) { this.t.set(id, 0.05); return; }
      set(evo ? 0.55 : 1.05);
      const leaps = 2 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 2 : 0) + h.plenty + (form ? 2 : 0) + (evo ? 2 : 0);
      const bolts = evo ? 3 : lv >= 4 ? 2 : 1, dmg = 13 * (lv >= 3 ? 1.25 : 1), stun = lv >= 6 || evo;
      h.hero.look(first.x - x);
      h.hero.play('arc', 0.32);
      for (let c = 0; c < bolts; c++) this.later(0.05 + c * 0.08, () => this.lightning(h.hero.x + h.hero.face * 10, h.hero.y - 20, leaps, dmg, stun, evo ? 130 : 100, c > 0));
      // The Tempest Beast rides his own lightning: once the bolt has leapt, he is where it ended.
      // The Lightning of the LORD stands for a moment on the last foe it struck.
      if (evo) this.later(0.07 + (bolts - 1) * 0.08, () => { if (this.boltEnd.ok) { const e = this.boltEnd; this.anim('arts-barak', 12, 6, e.x, e.y + 4, 0.34, 0.62, { originY: 0.93 }); h.light.flash(e.x, e.y, 90, 0x9fe6ff, 0.25, 0.6); } });
      if (form) this.later(0.12 + (bolts - 1) * 0.08, () => this.ride());
      h.sfx('thunder', 0.28);
    } else if (id === 'chains') {
      const evo = this.evolved.has('chains');
      set(evo ? 1.1 : 2.2);
      const links = evo ? 9 : 3 + (lv >= 2 ? 2 : 0) + (lv >= 4 ? 2 : 0), dmg = 11 * (lv >= 3 ? 1.25 : 1);
      this.chainG.clear().lineStyle(3, 0xffb84a, 0.35); this.linked = 0;
      for (let c = 0; c < (lv >= 6 || evo ? 2 : 1); c++) {
        let px = x, py = y, f = h.swarm.nearest(x, y, 180, (o) => c > 0 && o.hitBy[SLOT.storm] > h.time.now / 1000);
        let left = links;
        while (f && left-- > 0) {
          const hit: Foe = f;
          hit.hitBy[SLOT.storm] = h.time.now / 1000 + 0.2;
          this.link(px, py, hit.x, hit.y - 12);
          this.anim('vfx-abilities-2', 0, 8, hit.x, hit.y - 12, 0.3, 0.2);
          h.damage(hit, dmg, 0, 0, 40);
          if ((lv >= 5 || evo) && hit.alive) { hit.slowT = 1.5; hit.slowK = evo ? 0.2 : 0.6; }
          px = hit.x; py = hit.y - 12;
          f = h.swarm.nearest(px, py, 95, (o) => o.hitBy[SLOT.storm] > h.time.now / 1000);
          // Judgment Unbound winds itself round the last.
          if (evo && (!f || left <= 0)) this.anim('vfx-abilities-2', 16, 8, px, py + 2, 0.5, 0.55);
        }
      }
      // With no foe in reach the chain finds the monarch.
      if (h.boss && h.bossHit(x, y, 170, dmg * 1.5, true)) this.link(x, y, h.boss.x, h.boss.y - 30);
      this.chainT = 0.32;
      h.sfx('chains', 0.4);
    } else if (id === 'crescent') {
      set(2.4);
      const evo = this.evolved.has('crescent'), n = 1 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0) + h.plenty + (evo ? 2 : 0), dmg = 12 * (lv >= 3 ? 1.25 : 1) * (lv >= 6 ? 1.3 : 1);
      const f = h.swarm.nearest(x, y, 300);
      const a0 = f ? Math.atan2(f.y - y, f.x - x) : (h.hero.face > 0 ? 0 : Math.PI);
      for (let i = 0; i < n; i++) {
        const a = a0 + (i - (n - 1) / 2) * 0.5;
        this.launch('crescent', x, y, Math.cos(a), Math.sin(a), 230 * (lv >= 6 ? 1.3 : 1) * (evo ? 1.25 : 1), dmg, 999, 1.5, false, (lv >= 4 ? 1.4 : 1) * (evo ? 1.3 : 1) * area);
      }
      h.sfx('waveWhoosh', 0.35);
    } else if (id === 'frost') {
      const evo = this.evolved.has('frost');
      set(evo ? 5 : lv >= 5 ? 2.6 : 3.5);
      // The Crown of Winter freezes the whole field.
      const r = (evo ? 280 : 62 * area * (lv >= 2 ? 1.25 : 1)), dmg = 8 * (lv >= 3 ? 1.3 : 1) * (lv >= 6 ? 1.4 : 1);
      this.anim('vfx-abilities-2', 40, 8, x, y + 6, 0.55, evo ? 2.2 : r / 40, { originY: 0.7, follow: true });
      // The Crown of Winter stands round the whole view.
      if (evo) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; this.anim('vfx-abilities-2', 40, 8, h.hero.x + Math.cos(a) * h.span.w * 0.36, h.hero.y + Math.sin(a) * h.span.h * 0.34, 0.75, 0.8, { originY: 0.7 }); }
      h.swarm.near(x, y, r, (f) => { h.damage(f, dmg, 0, 0, 0); if (f.alive) { f.slowT = evo ? 1.5 : lv >= 4 ? 1 : 2; f.slowK = lv >= 4 || evo ? 0.05 : 0.5; } });
      h.sfx('shatter', 0.35);
    }
  }

  /** Links along one leap of a chain, lying and standing by turns, as far as the pool goes. */
  private link(x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy), n = Math.min(14, Math.max(1, Math.round(d / 7))), a = Math.atan2(dy, dx);
    this.chainG.lineBetween(x0, y0, x1, y1);
    for (let i = 0; i < n && this.linked < this.links.length; i++) { const u = (i + 0.5) / n; this.links[this.linked++].setVisible(true).setPosition(x0 + dx * u, y0 + dy * u).setRotation(a).setScale(1, i % 2 ? 0.55 : 1).setDepth(Math.max(y0, y1) + 45); }
  }

  /** Everything within `r` is thrown back, unhurt. */
  shove(x: number, y: number, r: number, v: number) {
    this.h.swarm.near(x, y, r, (f) => { if (f.ward > 0) return; const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy) || 1, k = v / Math.max(1, f.mass * 0.4); f.kx += (dx / d) * k; f.ky += (dy / d) * k; });
  }
  /** The Trumpets. */
  private blast() {
    const h = this.h, x = h.hero.x, y = h.hero.y;
    this.trumpets++; this.shove(x, y, TRUMPET.r, TRUMPET.v);
    this.wave(x, y, TRUMPET.r / 62, 0xffe2a0); h.sfx('horn', 0.5);
  }
  /** A ring of light that goes out along the ground: what throws the horde back without hurting it. */
  wave(x: number, y: number, scale: number, tint: number, raw = false) { this.anim('vfx-impacts', 18, 6, x, y, 0.36, scale, { tint, flat: 0.8, alpha: 0.8, raw, depth: -28000 }); }
  /** A weapon becomes what it was meant to be: a sun opens behind the hero while the world waits. */
  dawning(x: number, y: number, still: boolean) { this.anim('arts-tirzah', 12, 6, x, y - 14, still ? 0.6 : 1, still ? 0.8 : 1.6, { raw: true, depth: y - 3 }); this.h.light.flash(x, y, 240, 0xffe0a0, 1, 0.9); }

  /** Ground left burning. */
  burn(x: number, y: number, r: number, dmg: number, sec = 2.5, altar = false) {
    const f = this.fires.find((o) => o.t < 0);
    if (!f) return;
    f.x = x; f.y = y; f.t = 2.5 - sec; f.r = r; f.dmg = dmg; f.altar = altar;
    f.img.setTexture(altar ? 'hz-altar' : 'vfx-status', 0).setOrigin(0.5, altar ? 0.95 : 0.75);
  }

  /**
   * One bolt of Barak's lightning from (x, y): to the nearest foe, then leaping to the nearest not yet struck by this
   * bolt, each leap a fifth weaker. A later bolt of the same volley prefers foes the first passed by. A monarch that
   * stands spent is struck first, and the bolt leaps on from it.
   */
  lightning(x: number, y: number, leaps: number, dmg: number, stun: boolean, reach = 100, other = false) {
    const h = this.h, now = h.time.now / 1000;
    STRUCK.length = 0;
    const b = h.boss, king = this.spent(x, y, BOLT);
    let px = x, py = y, left = leaps + 1, power = dmg;
    if (king && b && h.bossHit(b.x, b.y - 30, 1, power * 1.4, true)) { this.zap(px, py, b.x, b.y - 30); px = b.x; py = b.y - 30; left--; power *= 0.8; }
    const from = king ? reach : BOLT;
    let f = h.swarm.nearest(px, py, from, (o) => other && o.hitBy[SLOT.spark] > now);
    if (!f && other) f = h.swarm.nearest(px, py, from);
    while (f && left-- > 0) {
      const hit: Foe = f;
      hit.hitBy[SLOT.spark] = now + 0.3;
      STRUCK.push(hit);
      this.zap(px, py, hit.x, hit.y - 12);
      this.anim('vfx-impacts', 0, 6, hit.x, hit.y - 12, 0.2, 0.24, { tint: 0x9fe6ff });
      h.damage(hit, power, (hit.x - px) / (Math.hypot(hit.x - px, hit.y - py) || 1), 0, 50);
      if (stun && hit.alive) { hit.slowT = Math.max(hit.slowT, 0.7); hit.slowK = 0.05; }
      px = hit.x; py = hit.y - 12; power *= 0.8;
      f = h.swarm.nearest(px, py, reach, (o) => STRUCK.includes(o));
    }
    // The Beast does not ride away from an opening.
    if (king) return;
    if (STRUCK.length) { const end = STRUCK[STRUCK.length - 1]; this.boltEnd.x = end.x; this.boltEnd.y = end.y; this.boltEnd.ok = true; }
    // The monarch draws the bolt's last leap.
    if (b && b.alive && (b.x - px) ** 2 + (b.y - 30 - py) ** 2 < (reach + 60) ** 2 && h.bossHit(b.x, b.y - 30, 1, power * 1.4, true)) this.zap(px, py, b.x, b.y - 30);
  }

  /** Where the last bolt's last leap struck, for the Beast to ride to. */
  private boltEnd = { x: 0, y: 0, ok: false };
  /** The Tempest Beast becomes the lightning: afterimages along a trail, and he stands beside the last foe struck. */
  private ride() {
    const h = this.h, e = this.boltEnd;
    if (!e.ok) return;
    e.ok = false;
    // He stays in an altar's ring he is holding.
    if (h.event.holding) return;
    const x0 = h.hero.x, y0 = h.hero.y, side = e.x >= x0 ? -1 : 1, x1 = e.x + side * 16, y1 = e.y;
    if (Math.hypot(x1 - x0, y1 - y0) < 24) return;
    for (let i = 0; i < 4; i++) h.hero.ghost(x0 + (x1 - x0) * (i / 4), y0 + (y1 - y0) * (i / 4), 0.2 + i * 0.05);
    this.zap(x0, y0 - 14, x1, y1 - 14);
    h.hero.x = x1; h.hero.y = y1; h.hero.look(-side);
    h.hero.play('rush', 0.22);
    h.lockHero(0.1);
    this.anim('vfx-impacts', 18, 6, x1, y1 - 12, 0.22, 0.4, { tint: 0x9fe6ff });
  }

  /** A jagged bolt between two points on the lightning layer (no allocation: the kinks are worked out as it draws). */
  private zap(x0: number, y0: number, x1: number, y1: number) {
    const g = this.sparkG, n = 6, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    for (const [w, c, a] of ZAP_PASSES) {
      g.lineStyle(w, c, a).beginPath().moveTo(x0, y0);
      for (let i = 1; i < n; i++) { const j = (Math.random() - 0.5) * Math.min(18, l * 0.22); g.lineTo(x0 + dx * (i / n) + nx * j, y0 + dy * (i / n) + ny * j); }
      g.lineTo(x1, y1).strokePath();
    }
    this.sparkT = 0.2;
  }

  /** A cut: every foe within R and within `half` radians of `ang`. */
  arc(x: number, y: number, ang: number, R: number, half: number, dmg: number) {
    const h = this.h, ca = Math.cos(ang), sa = Math.sin(ang);
    h.swarm.near(x, y, R, (f) => {
      const dx = f.x - x, dy = f.y - 10 - y, d = Math.hypot(dx, dy) || 1;
      if ((dx * ca + dy * sa) / d < Math.cos(half) && d > f.r) return;
      h.damage(f, dmg, ca, sa, 140);
    });
    h.bossHit(x + ca * R * 0.6, y + sa * R * 0.6, R * 0.7, dmg);
  }

  /** Lightning's landing holds what it strikes still for a moment. */
  private burstStun(x: number, y: number, r: number) {
    this.h.swarm.near(x, y, r, (f) => { if (f.alive) { f.slowT = Math.max(f.slowT, 0.6); f.slowK = 0.05; } });
  }

  /** Damage around a point, throwing foes outward by `knock`. */
  burst(x: number, y: number, r: number, dmg: number, knock: number) {
    const h = this.h;
    h.swarm.near(x, y, r, (f) => { const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy) || 1; h.damage(f, dmg, dx / d, dy / d, knock); });
    h.bossHit(x, y, r, dmg);
  }

  /** Where a falling strike lands: a foe near the hero, or the monarch now and then. */
  private target(r: number): { x: number; y: number } | null {
    const h = this.h, b = h.boss, pick: Foe[] = [];
    if (b && (b.x - h.hero.x) ** 2 + (b.y - h.hero.y) ** 2 < r * r && Math.random() < 0.45) return b;
    h.swarm.near(h.hero.x, h.hero.y, r, (f) => { pick.push(f); return pick.length >= 30; });
    return pick.length ? pick[Math.floor(Math.random() * pick.length)] : b;
  }

  launch(kind: Missile['kind'], x: number, y: number, dx: number, dy: number, speed: number, dmg: number, pierce: number, life: number, split = false, size = 1, blast = 0, dawn = false) {
    const m = this.missiles.find((o) => o.t < 0);
    if (!m) return;
    m.kind = kind; m.x = x; m.y = y; m.ox = x; m.oy = y; m.vx = dx * speed; m.vy = dy * speed; m.t = 0; m.life = life; m.pierce = pierce; m.dmg = dmg; m.hits.length = 0; m.back = false; m.split = split; m.blast = blast; m.dawn = dawn;
    if (dawn) m.img.setTexture('arts-tirzah', 1).setOrigin(0.7, 0.5).setScale(0.34).setBlendMode(Phaser.BlendModes.ADD);
    else if (kind === 'arrow') m.img.setTexture('arrows', this.h.hero.form ? 7 : 0).setOrigin(0.93, 61 / 128).setScale(0.24).setBlendMode(Phaser.BlendModes.NORMAL);
    else if (kind === 'fireball') m.img.setTexture('vfx-status', 4).setOrigin(0.5, 0.6).setScale(0.13 * size).setBlendMode(Phaser.BlendModes.ADD);
    else m.img.setTexture('vfx-abilities-1', 3).setOrigin(0.5).setScale(0.32 * size).setBlendMode(Phaser.BlendModes.ADD);
    m.img.setVisible(true).setPosition(x, y).setRotation(Math.atan2(dy, dx));
  }

  private missileStep(dt: number) {
    const h = this.h;
    for (const m of this.missiles) {
      if (m.t < 0) continue;
      m.t += dt;
      if (m.kind === 'crescent' && !m.back && m.t > m.life * 0.45) {
        // Out, then home back to the hero.
        m.back = true; m.hits.length = 0;
      }
      if (m.back) {
        const dx = h.hero.x - m.x, dy = h.hero.y - 12 - m.y, d = Math.hypot(dx, dy) || 1, sp = Math.hypot(m.vx, m.vy);
        m.vx = (dx / d) * sp; m.vy = (dy / d) * sp;
        if (d < 14) m.t = m.life;
      }
      m.x += m.vx * dt; m.y += m.vy * dt;
      m.img.setPosition(m.x, m.y).setDepth(m.y + 40);
      if (m.kind === 'crescent') m.img.setRotation(m.img.rotation + dt * 14);
      if (m.dawn) m.img.setFrame(1 + (Math.floor(m.t * 14) % 3));
      if (m.kind === 'fireball') {
        // A fireball flickers as it flies and bursts on the first foe it meets, or where its flight ends.
        m.img.setFrame(Math.floor(m.t * 14) % 8).setRotation(Math.atan2(m.vy, m.vx) + Math.PI / 2);
        let hit = m.t >= m.life;
        if (!hit) h.swarm.near(m.x, m.y + 10, 9, () => { hit = true; return true; });
        if (!hit && h.boss && (h.boss.x - m.x) ** 2 + (h.boss.y - 30 - m.y) ** 2 < (h.boss.r + 10) ** 2) hit = true;
        if (hit) { this.explode(m.x, m.y + 8, m.blast || 26, m.dmg, m.split, this.evolved.has('flame')); m.t = -1; m.img.setVisible(false); }
        continue;
      }
      if (m.t >= m.life) { m.t = -1; m.img.setVisible(false); continue; }
      const r = m.kind === 'arrow' ? 8 : 16 * (m.img.scaleX / 0.32);
      h.swarm.near(m.x, m.y + 10, r, (f) => {
        if (m.t < 0) return true;
        if (m.kind === 'crescent') { if (f.hitBy[SLOT.crescent] > h.time.now / 1000) return; f.hitBy[SLOT.crescent] = h.time.now / 1000 + 0.35; }
        else if (m.hits.includes(f)) return;
        else m.hits.push(f);
        const n = Math.hypot(m.vx, m.vy) || 1;
        const killed = h.damage(f, m.dmg, m.vx / n, m.vy / n, m.kind === 'arrow' ? 80 : 60);
        if (m.kind === 'arrow' && killed && m.split) {
          const a = Math.atan2(m.vy, m.vx);
          for (const s of [-0.5, 0.5]) this.launch('arrow', f.x, f.y - 12, Math.cos(a + s), Math.sin(a + s), 400, m.dmg * 0.6, 0, 0.4, false, 1, 0, m.dawn);
        }
        if (m.kind === 'arrow' && --m.pierce < 0) { m.t = -1; m.img.setVisible(false); return true; }
      });
      if (m.t >= 0 && h.bossHit(m.x, m.y, r, m.dmg, true) && m.kind === 'arrow') { m.t = -1; m.img.setVisible(false); }
    }
  }

  private orbsStep(dt: number) {
    const h = this.h, lv = this.level('seraphs');
    // The Halo of Seraphs: eight orbs, the outer four turning the other way, at double strength.
    const evo = this.evolved.has('seraphs');
    const n = !lv ? 0 : evo ? 8 : 2 + (lv >= 2 ? 1 : 0) + (lv >= 4 ? 1 : 0) + (lv >= 6 ? 1 : 0) + h.plenty;
    this.orbA += dt * (lv >= 5 ? 3.8 : 2.7);
    const R = 46 * h.areaMult, dmg = 7 * (lv >= 3 ? 1.25 : 1) * (evo ? 2 : 1), now = h.time.now / 1000;
    const rich = evo && !h.light.low;
    this.halo.setVisible(rich);
    if (rich) this.halo.setPosition(h.hero.x, h.hero.y - 4).setScale((R * 3.1) / 192, (R * 2.5) / 192).setAlpha(0.42 + 0.08 * Math.sin(this.orbA * 0.6));
    this.orbs.forEach((o, i) => {
      if (!rich || i >= n) this.trails[i].setVisible(false);
      if (i >= n) { o.setVisible(false); return; }
      const outer = evo && i >= 4, k = evo ? 4 : n, ring = outer ? R * 1.55 : R;
      const a = (outer ? -this.orbA * 0.8 : this.orbA) + ((i % k) / k) * Math.PI * 2, x = h.hero.x + Math.cos(a) * ring, y = h.hero.y - 12 + Math.sin(a) * ring * 0.8;
      o.setVisible(true).setPosition(x, y).setDepth(y + 20).setRotation(a * 2).setScale(evo ? 0.24 : 0.16);
      if (rich) { const b = a - (outer ? -0.3 : 0.3); this.trails[i].setVisible(true).setPosition(h.hero.x + Math.cos(b) * ring, h.hero.y - 12 + Math.sin(b) * ring * 0.8).setScale(0.14).setAlpha(0.45).setTint(0xffc860).setDepth(y + 19); }
      h.swarm.near(x, y + 8, 12, (f) => {
        if (f.hitBy[SLOT.seraphs] > now) return;
        f.hitBy[SLOT.seraphs] = now + 0.45;
        h.damage(f, dmg, Math.cos(a), Math.sin(a), 90);
      });
      h.bossHit(x, y, 12, dmg * dt * 4);
    });
  }

  private groundStep(dt: number) {
    const h = this.h, lv = this.level('hallowed');
    const evo = this.evolved.has('hallowed');
    this.ground.setVisible(lv > 0); this.seal.setVisible(evo && lv > 0);
    if (!lv) return;
    const r = 42 * h.areaMult * (lv >= 2 ? 1.25 : 1) * (lv >= 5 ? 1.25 : 1) * (evo ? 1.5 : 1), dmg = 4 * (lv >= 3 ? 1.3 : 1) * (lv >= 6 ? 1.4 : 1) * (evo ? 2 : 1), now = h.time.now / 1000;
    let inside = false;
    this.ground.setPosition(h.hero.x, h.hero.y).setScale(r / 32, (r / 32) * 0.8).setDepth(-30000).setAlpha(0.25 + Math.sin(now * 4) * 0.08).setTint(evo ? 0xfff1c4 : 0xffd27a);
    if (evo) this.seal.setPosition(h.hero.x, h.hero.y).setScale((r * 2) / SEAL.w).setAlpha(0.8).setFrame(Math.floor(h.clock * 5) % SEAL.frames);
    h.swarm.near(h.hero.x, h.hero.y, r, (f) => {
      if (lv >= 4) { f.slowT = Math.max(f.slowT, 0.2); f.slowK = Math.min(f.slowK, 0.7); }
      inside = true;
      if (f.hitBy[SLOT.hallowed] > now) return;
      f.hitBy[SLOT.hallowed] = now + 0.5;
      h.damage(f, dmg, 0, 0, 0);
    });
    // Holy Ground heals while the horde stands in it.
    if (evo && inside) h.heal(0.01 * dt);
    h.bossHit(h.hero.x, h.hero.y, r, dmg * dt * 2);
  }

  private fireStep(dt: number) {
    const h = this.h, now = h.time.now / 1000;
    for (const f of this.fires) {
      if (f.t < 0) continue;
      f.t += dt;
      if (f.t > 2.5) { f.t = -1; f.img.setVisible(false); continue; }
      f.img.setVisible(true).setPosition(f.x, f.y).setFrame(f.altar ? Math.floor(f.t * 11) % 5 : Math.floor(f.t * 12) % 8).setScale(f.altar ? (f.r / 26) * 0.35 : f.r / 40).setAlpha(Math.min(1, (2.5 - f.t) * 2) * 0.8).setDepth(f.y);
      h.swarm.near(f.x, f.y, f.r, (e) => { if (e.hitBy[SLOT.fire] > now) return; e.hitBy[SLOT.fire] = now + 0.4; h.damage(e, f.dmg, 0, 0, 0); });
    }
  }

  /**
   * The monarch while it stands spent within `r` of (x, y) (or, with no foe about, whatever it is doing): the heroes'
   * own weapons go for it then, so an opening is worth walking into. Its chest, as an aim.
   */
  private spent(x: number, y: number, r: number): { x: number; y: number } | null {
    const h = this.h, b = h.boss;
    if (!b?.alive || (b.x - x) ** 2 + (b.y - 24 - y) ** 2 > r * r || !(b.open || !h.swarm.nearest(x, y, r))) return null;
    this.king.x = b.x; this.king.y = b.y - 16;
    return this.king;
  }
  private readonly king = { x: 0, y: 0 };

  /** Up to `n` foes nearest the hero within `r`, nearest first. */
  targets(r: number, n: number): Foe[] {
    const h = this.h, x = h.hero.x, y = h.hero.y, out: Foe[] = [];
    h.swarm.near(x, y, r, (f) => { out.push(f); return out.length >= 24; });
    out.sort((a, b) => (a.x - x) ** 2 + (a.y - y) ** 2 - ((b.x - x) ** 2 + (b.y - y) ** 2));
    out.length = Math.min(out.length, n);
    return out;
  }

  /** A fireball's burst: flame where it lands, and (at its last upgrade) burning ground left behind. */
  private explode(x: number, y: number, r: number, dmg: number, burn: boolean, altar = false) {
    if (altar) this.anim('arts-uri', 10, 2, x, y - 4, 0.24, r / 56);
    this.anim('vfx-status', 0, 8, x, y + 4, 0.35, r / 34, { originY: 0.75 });
    this.burst(x, y, r, dmg, 70);
    if (burn) this.burn(x, y, r * 0.8, dmg * 0.2, 2, altar);
    this.h.light.flash(x, y, r * 1.6 + 26, 0xff9040, 0.28, 0.55);
    this.h.sfx('fireBurst', 0.25);
  }

  /** Fire falling from above on one spot (the shaman's hail, Uri's prayer). */
  firefall(x: number, y: number, r: number, dmg: number, big = false) { this.strike(x, y, r, dmg, 'fire', big); }

  /**
   * A strike from above: a bolt that flickers down and fades (holy gold, or fire), then, as it lands, the blow, a
   * ring of light, flames or sparks on the ground, and a bloom.
   */
  strike(x: number, y: number, r: number, dmg: number, kind: 'holy' | 'fire' | 'storm', big = false, column = false) {
    const h = this.h, b = column ? undefined : this.bolts.find((o) => o.t < 0);
    if (column) this.anim('hz-column', 0, 6, x, y + 10, 0.5, Math.min(1.05, r / 56), { originY: 0.94, alpha: 0.85 });
    const tint = kind === 'fire' ? 0xffa050 : kind === 'storm' ? 0x9fe6ff : 0xffe6a0;
    if (b) {
      b.t = 0; b.life = big ? 0.42 : 0.3; b.sy = (big ? 1.3 : 1) * (0.85 + Math.random() * 0.3);
      b.img.setTexture(`hz-bolt-${Math.floor(Math.random() * 3)}`).setPosition(x, y + 2).setTint(tint).setFlipX(Math.random() < 0.5)
        .setScale((r / 40) * (big ? 1.3 : 1), b.sy * 0.7).setAlpha(1).setVisible(true).setDepth(y + 40);
      b.glow.setPosition(x, y).setTint(tint).setScale(r / 18).setAlpha(0.9).setVisible(true).setDepth(y + 39);
    }
    this.later(0.04, () => {
      this.burst(x, y, r, dmg, big ? 200 : 60); h.light.flash(x, y, r * 2 + 50, tint, big ? 0.5 : 0.35, 0.7);
      this.anim('vfx-impacts', 18, 6, x, y - 4, 0.32, (r / 40) * (big ? 1.3 : 1), { tint, alpha: 0.9 });
      if (kind === 'fire') this.anim('vfx-status', 0, 8, x, y + 4, 0.5, r / 36, { originY: 0.75, alpha: 0.85 });
      else this.anim('vfx-impacts', 0, 6, x, y - 6, 0.26, r / 50);
      if (kind === 'storm') { this.burstStun(x, y, r); }
      h.sfx(kind === 'fire' ? 'pillarFire' : 'thunder', big ? 0.55 : 0.25);
      if (big) h.shake(0.005, 120);
    });
  }

  private boltStep(dt: number) {
    for (const b of this.bolts) {
      if (b.t < 0) continue;
      b.t += dt;
      if (b.t >= b.life) { b.t = -1; b.img.setVisible(false); b.glow.setVisible(false); continue; }
      const u = b.t / b.life;
      // It shoots down in a few hundredths of a second, flickers twice, and dims away.
      b.img.setScale(b.img.scaleX, b.sy * Math.min(1, 0.7 + b.t * 12)).setAlpha((1 - u) * (0.65 + 0.35 * Math.abs(Math.sin(b.t * 70))));
      b.glow.setAlpha(Math.max(0, 0.9 * (1 - u * 1.4)));
    }
  }

  /**
   * Elior's Phantom chain: he blinks from foe to foe, cutting each as he arrives, and the last cut lands as an impact
   * frame. False when there are not two foes close enough to chain.
   */
  private phantom(lv: number) {
    const h = this.h, hops = 3 + (lv >= 4 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (h.hero.form ? 2 : 0), seq: { f: Foe | null; x: number; y: number }[] = [];
    let px = h.hero.x, py = h.hero.y;
    const taken: Foe[] = [];
    for (let i = 0; i < hops; i++) {
      const f = h.swarm.nearest(px, py, i ? 140 : 180, (o) => taken.includes(o));
      if (!f) break;
      taken.push(f); seq.push({ f, x: f.x, y: f.y }); px = f.x; py = f.y;
    }
    // The monarch, if near, takes the last cut.
    const boss = h.boss;
    if (boss && (boss.x - px) ** 2 + (boss.y - py) ** 2 < 200 * 200) seq.push({ f: null, x: boss.x, y: boss.y });
    if (seq.length < 2) return false;
    this.phantoms++;
    const dmg = 12 * (lv >= 2 ? 1.25 : 1) * (lv >= 4 ? 1.25 : 1), step = 0.1, tint = h.hero.form ? 0xc59bff : undefined;
    h.lockHero(step * seq.length + 0.12);
    seq.forEach((s, i) => this.later(i * step, () => {
      const last = i === seq.length - 1, tx = s.f?.alive ? s.f.x : s.x, ty = s.f?.alive ? s.f.y : s.y;
      // Arrive on the near side of the foe, facing it.
      const side = tx >= h.hero.x ? -1 : 1;
      h.hero.ghost();
      this.anim('vfx-abilities-2', 24, 8, h.hero.x, h.hero.y - 14, 0.22, 0.32, { alpha: 0.8 });
      h.hero.x = tx + side * (s.f ? 16 : 34); h.hero.y = ty;
      h.hero.look(-side);
      h.hero.play(last ? 'b3' : i % 2 ? 'b2' : 'b1', last ? 0.3 : 0.16);
      const ang = Math.atan2(-6, -side) + (Math.random() - 0.5) * 0.8;
      this.anim('vfx-slashes', last ? 6 : 0, 6, tx, ty - 14, last ? 0.28 : 0.18, last ? 1.6 : 1.05, { rot: ang, tint });
      if (s.f) this.burst(tx, ty - 6, last ? 56 : 38, dmg * (last ? 2.4 : 1.4), last ? 260 : 120);
      else h.bossHit(tx, ty - 30, 60, dmg * (last ? 3 : 1.6), true);
      h.sfx('teleport', 0.25); h.sfx(last ? 'swingHeavy' : 'swing', 0.45);
      if (last) { h.impact(tx, ty - 14, 1.2); h.tagWindow(); }
    }));
    // Holding the altar's ring, he comes back to where he stood: his own blade never takes him out of it.
    if (h.event.holding) { const x0 = h.hero.x, y0 = h.hero.y; this.later(step * seq.length, () => { h.hero.ghost(); h.hero.x = x0; h.hero.y = y0; }); }
    return true;
  }

  /** A Phantom chain right now, whatever the cut count (a tag combo, the Trinity). False with fewer than two foes. */
  phantomNow() { return this.phantom(Math.max(3, this.level('blade'))); }

  /**
   * Elior as an echo (the Trinity, while another hero fights): cuts at the nearest foes one after another, his
   * afterimage at each, without moving the hero in play.
   */
  echoCuts(n: number, dmg: number) {
    const h = this.h;
    this.targets(260, n).forEach((f, i) => this.later(0.05 + i * 0.07, () => {
      const x = f.x, y = f.y;
      h.hero.ghost(x - 14, y, 0.35, 'elior');
      this.anim('vfx-slashes', 6, 6, x, y - 14, 0.22, 1.2, { rot: Math.random() * Math.PI * 2, tint: 0xc59bff });
      this.burst(x, y - 6, 40, dmg, 160);
      if (i % 2 === 0) h.sfx('swing', 0.35);
    }));
    if (h.boss) h.bossHit(h.boss.x, h.boss.y - 30, 1, dmg * 3, true);
  }

  /** Elior's Phantom Step (his dash): a blink that cuts everything along the way. */
  phantomStep(x0: number, y0: number, x1: number, y1: number) {
    const h = this.h, ang = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
    this.anim('vfx-abilities-2', 24, 8, x0, y0 - 14, 0.3, 0.38, { alpha: 0.85 });
    this.anim('vfx-slashes', 0, 6, (x0 + x1) / 2, (y0 + y1) / 2 - 14, 0.2, len / 70, { rot: ang, tint: h.hero.form ? 0xc59bff : undefined });
    let felled = false;
    this.along(x0, y0, x1, y1, 20, (f) => { if (h.damage(f, 14, Math.cos(ang), Math.sin(ang), 120)) felled = true; });
    h.bossHit((x0 + x1) / 2, (y0 + y1) / 2 - 20, len / 2, 14);
    if (felled) h.impact(x1, y1 - 14, 0.6);
  }

  /** Barak's Flash Step (his dash): lightning along the way, striking and stunning what it passes. */
  flashStep(x0: number, y0: number, x1: number, y1: number) {
    const h = this.h, ang = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
    this.zap(x0, y0 - 14, x1, y1 - 14);
    this.anim('vfx-impacts', 18, 6, x1, y1 - 12, 0.25, 0.5, { tint: 0x9fe6ff });
    this.along(x0, y0, x1, y1, 22, (f) => { h.damage(f, 15, Math.cos(ang), Math.sin(ang), 90); if (f.alive) { f.slowT = Math.max(f.slowT, 0.5); f.slowK = 0.05; } });
    h.bossHit((x0 + x1) / 2, (y0 + y1) / 2 - 20, len / 2, 15);
    h.hero.play('roll', 0.2);
  }

  /** Tirzah's Dawnstep (her dash): feathers where she was and where she lands, and a fan of arrows from there. */
  dawnstep(x0: number, y0: number, x1: number, y1: number) {
    const h = this.h;
    this.anim('vfx-archer', 0, 8, x0, y0 - 14, 0.4, 0.42);
    this.anim('vfx-archer', 8, 8, x1, y1 - 14, 0.4, 0.42);
    const f = h.swarm.nearest(x1, y1, 260), a0 = f ? Math.atan2(f.y - 12 - y1, f.x - x1) : Math.atan2(y0 - y1, x0 - x1);
    for (let i = -2; i <= 2; i++) this.launch('arrow', x1, y1 - 14, Math.cos(a0 + i * 0.16), Math.sin(a0 + i * 0.16), 440, 9, 1, 0.6);
    h.hero.look(Math.cos(a0)); h.hero.play('bowRelease', 0.24);
  }

  /** Uri's Ember Step (his dash): fire bursts where he leaves and where he arrives. */
  emberStep(x0: number, y0: number, x1: number, y1: number) {
    this.explode(x0, y0, 34 * this.h.areaMult, 10, false);
    this.later(0.05, () => this.explode(x1, y1, 34 * this.h.areaMult, 10, false));
  }

  /** Every foe within `w` of the line from (x0, y0) to (x1, y1), once each. */
  private along(x0: number, y0: number, x1: number, y1: number, w: number, fn: (f: Foe) => void) {
    const seen: Foe[] = [], dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
    this.h.swarm.near((x0 + x1) / 2, (y0 + y1) / 2, Math.sqrt(l2) / 2 + w, (f) => {
      const t = Math.max(0, Math.min(1, ((f.x - x0) * dx + (f.y - y0) * dy) / l2));
      if ((f.x - (x0 + dx * t)) ** 2 + (f.y - (y0 + dy * t)) ** 2 > w * w || seen.includes(f)) return;
      seen.push(f); fn(f);
    });
  }

  /** A burning ring around a point: the shaman's ward. */
  ring(x: number, y: number, r: number, dmg: number) {
    const h = this.h, now = h.time.now / 1000;
    this.anim('vfx-status', 0, 8, x, y + 6, 0.4, r / 30, { originY: 0.7, follow: true, alpha: 0.75 });
    h.swarm.near(x, y, r, (f) => { if (f.hitBy[SLOT.ward] > now) return; f.hitBy[SLOT.ward] = now + 0.35; h.damage(f, dmg, 0, 0, 30); });
    h.bossHit(x, y, r, dmg * 0.5);
  }

  /** The Crown of Flame: Uri walks in a ring of fire. */
  private crownStep(dt: number) {
    const h = this.h, on = h.hero.hero === 'uri' && h.hero.form;
    this.crownFire.setVisible(on);
    if (!on) return;
    const r = 56 * h.areaMult, now = h.time.now / 1000;
    this.crownFire.setPosition(h.hero.x, h.hero.y + 6).setFrame(Math.floor(now * 12) % 8).setScale(r / 30, (r / 30) * 0.8).setAlpha(0.7).setDepth(h.hero.y - 2);
    this.crownTick -= dt;
    if (this.crownTick > 0) return;
    this.crownTick = 0.4;
    h.swarm.near(h.hero.x, h.hero.y, r, (f) => { if (f.hitBy[SLOT.crown] > now) return; f.hitBy[SLOT.crown] = now + 0.38; h.damage(f, 7, 0, 0, 40); });
    h.bossHit(h.hero.x, h.hero.y, r, 7);
  }

  /** Uri's prayer, Fire from Heaven: fire falls on the five thickest knots of the horde. */
  heaven() {
    const h = this.h, cands = this.targets(300, 24), spots: { x: number; y: number }[] = [];
    // The densest foes first, each spot clear of the last.
    const scored = cands.map((c) => { let n = 0; h.swarm.near(c.x, c.y, 50, () => { n++; }); return { c, n }; }).sort((a, b) => b.n - a.n);
    for (const { c } of scored) { if (spots.length >= 5) break; if (spots.every((p) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2 > 60 * 60)) spots.push({ x: c.x, y: c.y }); }
    if (h.boss) spots.unshift({ x: h.boss.x, y: h.boss.y });
    while (spots.length < 5) { const a = Math.random() * Math.PI * 2; spots.push({ x: h.hero.x + Math.cos(a) * 90, y: h.hero.y + Math.sin(a) * 70 }); }
    h.hero.play('invoke', 0.7);
    spots.slice(0, 5).forEach((p, i) => this.later(0.2 + i * 0.15, () => { this.firefall(p.x, p.y, 62 * h.areaMult, 30, true); if (!i) h.impact(p.x, p.y - 20, 0.8); }));
  }

  // ---------------------------------------------------------------- the heroes' skills

  /** Barak's skill, the Stars in their Courses: lightning falls on seven of the nearest foes, one after another. */
  starfall() {
    const h = this.h, spots: { x: number; y: number }[] = this.targets(300, 7).map((f) => ({ x: f.x, y: f.y }));
    if (h.boss) spots.unshift({ x: h.boss.x, y: h.boss.y });
    while (spots.length < 7) { const a = Math.random() * Math.PI * 2; spots.push({ x: h.hero.x + Math.cos(a) * 80, y: h.hero.y + Math.sin(a) * 64 }); }
    h.hero.play('sky', 0.6);
    spots.slice(0, 7).forEach((p, i) => this.later(0.1 + i * 0.09, () => { this.strike(p.x, p.y, 46 * h.areaMult, 24, 'storm', i === 0); if (!i) h.impact(p.x, p.y - 20, 0.7); }));
  }

  /** Elior's Covenant Storm: blades whirl around him for a few seconds. */
  storm(dur: number) {
    const h = this.h, ticks = Math.round(dur / 0.15);
    for (let i = 0; i < ticks; i++) this.later(i * 0.15, () => {
      const r = 64 * h.areaMult;
      this.anim('vfx-slashes', 18, 6, h.hero.x, h.hero.y - 10, 0.16, r / 34, { follow: true, tint: h.hero.form ? 0xc59bff : undefined });
      this.burst(h.hero.x, h.hero.y - 8, r, 9, 120);
      if (i % 3 === 0) h.sfx('swing', 0.4);
    });
    h.hero.play('storm', dur);
  }

  /** A long streak: a blow from above on each of the five thickest knots about him. */
  knots(kind: 'holy' | 'fire' | 'storm') {
    const h = this.h, spots: { x: number; y: number }[] = [];
    for (let i = 0; i < 5; i++) {
      let best: Foe | null = null, most = 0, looked = 0;
      h.swarm.near(h.hero.x, h.hero.y, 220, (f) => {
        if (spots.some((s) => (s.x - f.x) ** 2 + (s.y - f.y) ** 2 < 70 * 70)) return;
        let n = 0; h.swarm.near(f.x, f.y, 44, () => { n++; });
        if (n > most) { most = n; best = f; }
        return ++looked >= 24;
      });
      if (!best) break;
      const at = best as Foe; spots.push({ x: at.x, y: at.y });
    }
    spots.forEach((s, i) => this.later(i * 0.09, () => this.strike(s.x, s.y, 46 * h.areaMult, 34, kind)));
  }

  /** Tirzah's Rain of Dawn: volleys falling on the thickest knot of foes. */
  rain() {
    const h = this.h, cands: Foe[] = [];
    h.swarm.near(h.hero.x, h.hero.y, 280, (f) => { cands.push(f); return cands.length >= 20; });
    let best = cands[0], most = -1;
    for (const c of cands) { let n = 0; h.swarm.near(c.x, c.y, 50, () => { n++; }); if (n > most) { most = n; best = c; } }
    const cx = best ? best.x : h.hero.x + h.hero.face * 90, cy = best ? best.y : h.hero.y;
    h.hero.play('bowDraw', 0.3);
    for (let i = 0; i < 8; i++) this.later(0.1 + i * 0.14, () => {
      const x = cx + (Math.random() - 0.5) * 60, y = cy + (Math.random() - 0.5) * 50;
      this.anim('vfx-archer', 32, 8, x, y, 0.45, 0.5, { originY: 0.8 });
      this.later(0.16, () => { this.burst(x, y - 6, 46 * h.areaMult, 11, 40); });
      if (i % 2 === 0) h.sfx('arrowRain', 0.4);
    });
  }

  /** The switch: the hero arriving lands with a ring of light. */
  landing() {
    const h = this.h;
    this.anim('vfx-impacts', 18, 6, h.hero.x, h.hero.y - 12, 0.4, 1.1); h.light.flash(h.hero.x, h.hero.y, 130, 0xffe6c0, 0.4, 0.6);
    this.burst(h.hero.x, h.hero.y - 8, 74 * h.areaMult, 16, 260);
  }

  /** The Mantle's kills burst in violet; the forms' arrival flares. */
  formBurst(x: number, y: number) {
    this.anim('vfx-abilities-2', 24, 8, x, y - 10, 0.4, 0.4); this.h.light.flash(x, y, 70, 0x9060ff, 0.3, 0.5);
    this.burst(x, y, 36, 6, 60);
  }
  forming(hero: 'elior' | 'tirzah' | 'uri' | 'barak') {
    const h = this.h;
    h.light.flash(h.hero.x, h.hero.y, 210, { elior: 0xa070ff, tirzah: 0xffe6a0, uri: 0xff8a3a, barak: 0x9fe6ff }[hero], 0.9, 0.9);
    if (hero === 'barak') { this.anim('vfx-transform', 8, 8, h.hero.x, h.hero.y - 24, 0.7, 0.8, { follow: true, tint: 0x9fe6ff }); this.lightning(h.hero.x, h.hero.y - 20, 6, 18, true, 120); return; }
    if (hero === 'uri') { this.anim('vfx-transform', 16, 8, h.hero.x, h.hero.y - 24, 0.7, 0.9, { follow: true, tint: 0xff8a3a }); this.anim('vfx-status', 0, 8, h.hero.x, h.hero.y + 6, 0.7, 2, { follow: true, originY: 0.7 }); return; }
    this.anim('vfx-transform', hero === 'tirzah' ? 24 : 8, 8, h.hero.x, h.hero.y - 24, 0.7, 0.8, { follow: true });
  }

  /** Dust and sparks where a blow lands, or a foe falls. */
  impact(x: number, y: number, crit: boolean) { this.anim('vfx-impacts', crit ? 6 : 0, 6, x, y, 0.22, crit ? 0.34 : 0.22); }
  death(x: number, y: number) { this.anim('vfx-impacts', 12, 6, x, y - 8, 0.3, 0.26, { alpha: 0.8 }); }
  /** A telegraph or a strike drawn for the boss. */
  boom(tex: string, f0: number, n: number, x: number, y: number, dur: number, scale: number, tint?: number) { this.anim(tex, f0, n, x, y, dur, scale, { tint, originY: 0.8 }); }

  clear() {
    for (const a of this.anims) { a.t = -1; a.img.setVisible(false); }
    for (const m of this.missiles) { m.t = -1; m.img.setVisible(false); }
    for (const f of this.fires) { f.t = -1; f.img.setVisible(false); }
    this.crownFire.setVisible(false);
    for (const b of this.bolts) { b.t = -1; b.img.setVisible(false); b.glow.setVisible(false); }
    this.pending.length = 0; this.chainT = 0; this.linked = 0; for (const l of this.links) l.setVisible(false);
    this.chainG.clear();
    this.sparkG.clear(); this.sparkT = 0;
  }
}
