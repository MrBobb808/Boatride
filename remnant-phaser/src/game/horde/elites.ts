// The stage's own elites have a name and a nature: one runs, one is warded, one calls, one burns the ground it walks, one
// splits as it falls, one marks three lanes and shoots down them. The name stands over it with its health, and one light
// of its colour lies under it, so it is known at once and at a distance. What it lays on the ground is a mark like any
// other (hazards.ts), so AUTO reads it too.
import Phaser from 'phaser';
import { READ } from '../hud/kit';
import { GLOW_DEPTH } from './light';
import type { Foe } from './foes';
import type { Hazard } from './hazards';
import type { Horde } from '../../scenes/Horde';

export type Trait = 'swift' | 'warded' | 'caller' | 'burning' | 'splitting' | 'marksman';
export const TRAITS: Record<Trait, { name: string; colour: number }> = {
  swift: { name: 'The Swift', colour: 0x9fe6ff },
  warded: { name: 'The Warded', colour: 0xb9c8ff },
  caller: { name: 'The Caller', colour: 0xc79bff },
  burning: { name: 'The Burning', colour: 0xff9a50 },
  splitting: { name: 'The Splitting', colour: 0xb6e070 },
  marksman: { name: 'The Marksman', colour: 0xff8f86 },
};
/** The first land's have the two that are only met, not learned. */
export const traitsOf = (stage: number): Trait[] => (stage === 1 ? ['swift', 'warded'] : Object.keys(TRAITS) as Trait[]);
/** How much of its health is ward, and how much faster the Swift is. */
export const WARD = 0.25, SWIFT = 1.35;
/** How often each does what it does, in seconds, how many it calls, and how many fires it leaves at most. */
export const EVERY = { caller: 6, burning: 1.1, marksman: 4.5 }, CALLS = 5, FIRES = 4;

interface Tag { foe: Foe | null; text: Phaser.GameObjects.Text; light: Phaser.GameObjects.Image }
const HALF = 17;

export class Elites {
  private tags: Tag[] = [];
  private g: Phaser.GameObjects.Graphics;
  private fires: (Hazard | null)[] = [null, null, null, null];
  private last: Trait | '' = '';

  constructor(private h: Horde) {
    this.g = h.wl(h.add.graphics().setDepth(94000));
    for (let i = 0; i < 4; i++) this.tags.push({ foe: null,
      text: h.wl(h.add.text(0, 0, '', { fontFamily: READ, fontSize: '24px', fontStyle: '600', color: '#ffffff', stroke: '#07060a', strokeThickness: 5 }).setOrigin(0.5, 1).setScale(0.42).setDepth(94001).setVisible(false)),
      light: h.wl(h.add.image(0, 0, 'hz-light').setBlendMode(Phaser.BlendModes.ADD).setDepth(GLOW_DEPTH + 1).setVisible(false)) });
  }

  /** Give an elite its nature: never the one before it again while there is another. */
  name(f: Foe, trait?: Trait) {
    const all = traitsOf(this.h.stage).filter((t) => t !== this.last), t = trait ?? all[Math.floor(Math.random() * all.length)];
    this.last = t; f.trait = t; f.doT = 2;
    if (t === 'swift') f.speed *= SWIFT;
    else if (t === 'warded') f.ward = f.maxHp * WARD;
    const tag = this.tags.find((o) => !o.foe) ?? this.tags[0];
    tag.foe = f;
    tag.text.setText(TRAITS[t].name).setColor('#' + TRAITS[t].colour.toString(16).padStart(6, '0'));
    tag.light.setTint(TRAITS[t].colour);
    return TRAITS[t].name;
  }

  /** Its ward is struck through: it staggers. */
  broke(f: Foe) {
    f.ward = 0; f.slowT = 1; f.slowK = 0.05;
    this.h.arsenal.boom('vfx-impacts', 18, 6, f.x, f.y, 0.35, 0.8, 0xb9c8ff); this.h.sfx('shatter', 0.6);
  }

  /** As one falls. */
  fell(f: Foe) {
    for (const t of this.tags) if (t.foe === f) this.drop(t);
    if (f.trait === 'splitting') for (const s of [-1, 1]) { const o = this.h.rise(this.h.biome.foes[0], f.x + s * 16, f.y + 2); if (o) { o.kx = s * 60; o.face = s; } }
  }
  private drop(t: Tag) { t.foe = null; t.text.setVisible(false); t.light.setVisible(false); }

  update(dt: number) {
    const h = this.h, g = this.g.clear(), low = h.light.low, on = !h.hush;
    for (const t of this.tags) {
      const f = t.foe;
      if (!f) continue;
      if (!f.alive || !f.trait) { this.drop(t); continue; }
      const top = f.y - 74 * f.img.scaleY - 4, colour = TRAITS[f.trait].colour;
      t.text.setVisible(true).setPosition(Math.round(f.x), Math.round(top - 5));
      t.light.setVisible(!low).setPosition(f.x, f.y).setScale(1.5, 1.2).setAlpha(0.5);
      const w = HALF * 2, k = Math.max(0, f.hp / f.maxHp);
      g.fillStyle(0x07060a, 0.85).fillRect(f.x - HALF - 1, top - 3, w + 2, 5).fillStyle(colour, 1).fillRect(f.x - HALF, top - 2, w * k, 3);
      if (f.ward > 0) {
        // The ward: a rim of pale plates round it, fewer as it is struck.
        const left = f.ward / (f.maxHp * WARD), r = f.r * 1.9 + 6, n = 8, up = 26 * f.img.scaleY;
        g.fillStyle(0xffffff, 1).fillRect(f.x - HALF + w * (1 - WARD), top - 2, w * WARD * left, 3);
        for (let i = 0; i < n; i++) {
          if (i >= Math.ceil(left * n)) break;
          const a = h.clock * 0.9 + (i / n) * Math.PI * 2;
          g.lineStyle(3.5, 0x07060a, 0.5).beginPath().arc(f.x, f.y - up, r, a, a + 0.56).strokePath().lineStyle(2, colour, 0.95).beginPath().arc(f.x, f.y - up, r, a, a + 0.56).strokePath();
        }
      }
      if (on && (f.doT -= dt) <= 0) this.act(f);
    }
  }

  private act(f: Foe) {
    const h = this.h, dx = h.hero.x - f.x, dy = h.hero.y - 6 - f.y, d = Math.hypot(dx, dy) || 1;
    if (f.trait === 'caller') {
      f.doT = EVERY.caller;
      if (d > 420) return;
      h.arsenal.boom('vfx-status', 40, 8, f.x, f.y + 6, 0.5, 0.9); h.sfx('summon', 0.4);
      for (let i = 0; i < CALLS; i++) { const a = (i / CALLS) * Math.PI * 2 + 0.4; h.rise(h.biome.foes[0], f.x + Math.cos(a) * 34, f.y + Math.sin(a) * 26); }
    } else if (f.trait === 'burning') {
      f.doT = EVERY.burning;
      let i = this.fires.findIndex((z) => !z?.alive || z.look !== 'embers');
      if (i < 0) { i = 0; for (let k = 1; k < FIRES; k++) if (this.fires[k]!.t > this.fires[i]!.t) i = k; this.fires[i]!.alive = false; }
      const z = h.hazards.cloud(f.x, f.y, 20, 0.5, EVERY.burning * FIRES - 0.3, f.dmg * 0.7); z.look = 'embers'; z.fire = true; this.fires[i] = z;
    } else if (f.trait === 'marksman') {
      f.doT = EVERY.marksman;
      if (d > 300) { f.doT = 1; return; }
      const a = Math.atan2(dy, dx);
      for (let i = -1; i <= 1; i++) h.hazards.lane(f.x, f.y, Math.cos(a + i * 0.42), Math.sin(a + i * 0.42), Math.min(330, d + 130), 10, 1.05, 0.4, f.dmg);
      f.slowT = 1.2; f.slowK = 0.05; h.sfx('charge', 0.3);
    } else f.doT = 9;
  }

  /** How many fires burn now (for the checks). */
  get burning() { return this.fires.filter((z) => z?.alive && z.look === 'embers').length; }
  clear() { for (const t of this.tags) this.drop(t); this.g.clear(); this.fires.fill(null); }
}
