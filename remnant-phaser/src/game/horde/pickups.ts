// What the fallen leave: XP gems (blue, green, red by worth), silver, the odd heart, an elite's chest, and a caravan's. They wait
// on the ground until the hero comes near, then fly to them.
import Phaser from 'phaser';
import { settings } from '../../classic/shim/settings';
import type { Horde } from '../../scenes/Horde';

export type DropKind = 'gem' | 'coin' | 'heart' | 'chest' | 'cache';
interface Drop { img: Phaser.GameObjects.Image; kind: DropKind; x: number; y: number; v: number; t: number; pull: boolean; alive: boolean }

const MAX = 320;

export class Pickups {
  private list: Drop[] = [];
  private live = 0;
  /** The thin light that stands over a chest, so it is found among the gems. */
  private beams: Phaser.GameObjects.Image[] = [];

  constructor(private h: Horde) {
    if (!h.textures.exists('hz-beam')) {
      const t = h.textures.createCanvas('hz-beam', 16, 96)!, g = t.getContext();
      for (let x = 0; x < 16; x++) { const e = 1 - Math.abs(x - 7.5) / 8, f = g.createLinearGradient(0, 0, 0, 96); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(1, `rgba(255,255,255,${(e * e * 0.9).toFixed(2)})`); g.fillStyle = f; g.fillRect(x, 0, 1, 96); }
      t.refresh();
    }
    for (let i = 0; i < 4; i++) this.beams.push(h.wl(h.add.image(0, 0, 'hz-beam').setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffdc8a).setVisible(false)));
    for (let i = 0; i < MAX; i++) this.list.push({ img: h.wl(h.add.image(0, 0, 'hz-gem-0').setVisible(false)), kind: 'gem', x: 0, y: 0, v: 0, t: 0, pull: false, alive: false });
  }

  drop(kind: DropKind, x: number, y: number, v: number, home = false) {
    let d = this.list.find((o) => !o.alive);
    if (!d) {
      // Full: a new gem's worth joins the nearest gem already lying there; a chest takes the farthest gem's place, and
      // that gem's worth joins its own nearest.
      if (kind === 'gem') this.join(x, y, v);
      if (kind !== 'chest' && kind !== 'cache') return;
      let far = -1;
      for (const o of this.list) if (o.kind === 'gem') { const dd = (o.x - x) ** 2 + (o.y - y) ** 2; if (dd > far) { far = dd; d = o; } }
      if (!d) return;
      d.alive = false; this.live--;
      this.join(d.x, d.y, d.v);
    }
    d.kind = kind; d.x = x + (Math.random() - 0.5) * 6; d.y = y + (Math.random() - 0.5) * 6; d.v = v; d.t = 0; d.pull = home; d.alive = true;
    d.img.setVisible(true).setScale(1).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);
    this.look(d);
    this.live++;
  }

  /** A gem's worth joins the gem lying nearest (x, y). */
  private join(x: number, y: number, v: number) {
    let best: Drop | null = null, bd = Infinity;
    for (const o of this.list) if (o.alive && o.kind === 'gem') { const dd = (o.x - x) ** 2 + (o.y - y) ** 2; if (dd < bd) { bd = dd; best = o; } }
    if (best) { best.v += v; this.look(best); }
  }

  private look(d: Drop) {
    const tex = d.kind === 'gem' ? `hz-gem-${d.v >= 8 ? 2 : d.v >= 3 ? 1 : 0}` : d.kind === 'coin' ? 'hz-coin' : d.kind === 'heart' ? 'hz-heart' : d.kind === 'cache' ? 'hz-cache' : 'hz-chest';
    d.img.setTexture(tex).setOrigin(0.5, 1);
  }

  /** The nearest drop on the ground within `r` of (x, y) (AUTO walks to it), or null. Writes into `out`. */
  nearest(x: number, y: number, r: number, out: { x: number; y: number }) {
    let bd = r * r, found = false;
    for (const o of this.list) {
      if (!o.alive || o.pull) continue;
      const dd = (o.x - x) ** 2 + (o.y - y) ** 2;
      if (dd < bd) { bd = dd; out.x = o.x; out.y = o.y; found = true; }
    }
    return found;
  }

  /** Where a caravan's chest lies unopened (AUTO goes to it), if one does. Writes into `out`. */
  cache(out: { x: number; y: number }) {
    for (const d of this.list) if (d.alive && d.kind === 'cache') { out.x = d.x; out.y = d.y; return true; }
    return false;
  }

  /**
   * Every gem on the field flies home (a stage cleared), and a caravan's chest, which was earned already: fast
   * enough, from however far, to be opened before the stage's card.
   */
  gather() { for (const d of this.list) if (d.alive && d.kind !== 'chest') d.pull = true; }

  /** Every gem within `r` flies to him (a streak). */
  draw(x: number, y: number, r: number) { for (const d of this.list) if (d.alive && d.kind === 'gem' && (d.x - x) ** 2 + (d.y - y) ** 2 < r * r) d.pull = true; }

  clear() { for (const d of this.list) { d.alive = false; d.img.setVisible(false); } for (const b of this.beams) b.setVisible(false); this.live = 0; }

  update(dt: number, hx: number, hy: number, reach: number) {
    if (!this.live) return;
    const r2 = reach * reach; let c = 0;
    for (const d of this.list) {
      if (!d.alive) continue;
      d.t += dt;
      const dx = hx - d.x, dy = hy - 8 - d.y, dist2 = dx * dx + dy * dy;
      if (!d.pull && dist2 < (d.kind === 'chest' || d.kind === 'cache' ? 400 : r2)) d.pull = true;
      if (d.pull) {
        const dist = Math.sqrt(dist2) || 1, sp = Math.max(190 + 320 * Math.min(1, 50 / dist), d.kind === 'cache' ? dist * 4 : 0);
        d.x += (dx / dist) * sp * dt; d.y += (dy / dist) * sp * dt;
        if (dist < 10) { this.h.collect(d.kind, d.v); d.alive = false; d.img.setVisible(false); this.live--; continue; }
      }
      // Gems bob a little where they lie.
      const bob = d.kind === 'gem' && !d.pull ? Math.round(Math.sin(d.t * 4 + d.x) * 1.2) : 0;
      d.img.setPosition(Math.round(d.x), Math.round(d.y) + bob).setDepth(d.pull ? d.y + 50 : -35000 + d.y * 0.001);
      if ((d.kind === 'chest' || d.kind === 'cache') && !d.pull && c < this.beams.length) this.beams[c++].setVisible(true).setPosition(Math.round(d.x), Math.round(d.y) - 3).setScale(1, Math.min(1, d.t * 3)).setAlpha(settings.reduceFlashes ? 0.7 : 0.7 + 0.15 * Math.sin(d.t * 3)).setDepth(d.y - 1);
    }
    for (; c < this.beams.length; c++) if (this.beams[c].visible) this.beams[c].setVisible(false);
  }
}
