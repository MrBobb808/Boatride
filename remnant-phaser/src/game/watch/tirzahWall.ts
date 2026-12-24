// Tirzah on the tower (the fourth Ascension's gift, ascension.ts): a timber watch-tower stands at the wall's left, and
// from it she looses an arrow every 1.6 seconds at the foe furthest up the road, for a share of Elior's own strength.
// Built after uriWall.ts, and fed through the same host as the shadows. Her share is in offline.ts `fightDps` too.
import Phaser from 'phaser';
import { actionAtlas, actionFrame, ACTION_CELL, ACTION_FOOT } from '../actionArt';
import type { BandFoe, BandHost } from './shadows';
import { TIRZAH_EVERY, TIRZAH_SHARE } from './share';
import { sfx } from '../../../../remnant/src/audio/audio';

const FLIGHT = 0.3, DRAW = 0.45, HIGH = 46, W = 40, H = 66;

function towerTexture(sc: Phaser.Scene) {
  if (sc.textures.exists('wt-tower')) return;
  const t = sc.textures.createCanvas('wt-tower', W, H)!, c = t.getContext();
  const box = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const beam = (x: number, y: number, w: number, h: number) => { box(x, y, w, h, '#241710'); box(x, y, w > h ? w : w - 1, w > h ? h - 1 : h, '#5a3d27'); if (w > h) box(x, y, w, 1, '#8b6440'); else box(x, y, 1, h, '#7d5838'); };
  // Cross braces, then the posts, then the platform and its rail behind her.
  for (let i = 0; i < 24; i++) { box(8 + i, 22 + Math.round(i * 0.8), 2, 2, '#3c2819'); box(31 - i, 22 + Math.round(i * 0.8), 2, 2, '#4a3220'); box(8 + i, 44 + Math.round(i * 0.8), 2, 2, '#3c2819'); box(31 - i, 44 + Math.round(i * 0.8), 2, 2, '#4a3220'); }
  beam(6, 16, 4, H - 16); beam(30, 16, 4, H - 16);
  beam(5, 40, 30, 3);
  beam(1, 14, 38, 5); box(3, 19, 34, 1, '#170e09');
  for (let x = 6; x < 38; x += 7) box(x, 15, 1, 3, '#3c2819');
  beam(2, 2, 2, 13); beam(36, 2, 2, 13); beam(2, 4, 36, 2);
  // A lamp's worth of gold on its corner: the wall's colours.
  box(35, 0, 4, 2, '#f2c45c');
  t.refresh();
}
function arrowTexture(sc: Phaser.Scene) {
  if (sc.textures.exists('wt-arrow')) return;
  const t = sc.textures.createCanvas('wt-arrow', 16, 5)!, c = t.getContext();
  const box = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  box(0, 1, 4, 3, '#ffe2a0'); box(1, 2, 12, 1, '#fff6dc'); box(11, 1, 3, 3, '#ffd27a'); box(14, 2, 2, 1, '#ffffff');
  t.refresh();
}

export class TirzahWall {
  private tower: Phaser.GameObjects.Image;
  private sprite: Phaser.GameObjects.Sprite;
  private arrow: Phaser.GameObjects.Image;
  private key: string;
  private cd = 0.8;
  private loose = 0;
  private shot = false;
  private t = 0;
  private target: BandFoe | null = null;
  private x0 = 0; private y0 = 0; private dmg = 0;
  private loopT = 0;
  /** For tests: arrows loosed and landed. */
  readonly tally = { loosed: 0, landed: 0 };

  constructor(sc: Phaser.Scene, private host: BandHost, private ground: number) {
    towerTexture(sc); arrowTexture(sc);
    this.sc = sc;
    this.key = actionAtlas(sc, 'tirzah', 'blade');
    this.tower = sc.add.image(24, ground, 'wt-tower').setOrigin(0.5, 14 / H).setDepth(2.2);
    this.sprite = sc.add.sprite(24, ground, this.key, 'idle:0').setOrigin(0.5, ACTION_FOOT / ACTION_CELL).setScale(0.9).setDepth(2.3);
    this.arrow = sc.add.image(0, 0, 'wt-arrow').setDepth(8).setVisible(false);
  }
  private sc: Phaser.Scene;

  /** The view's left edge and top: the tower keeps inside them, and rises as high as they leave her room for. */
  place(left: number, top: number) {
    this.x = Math.max(24, left + 25); this.y = Math.round(this.ground - Phaser.Math.Clamp(this.ground - top - 52, 14, HIGH)); this.left = left;
    this.tower.setPosition(this.x, this.y); this.sprite.setPosition(this.x, this.y);
  }
  private x = 24; private y = 0; private left = 0;

  /** One step. `atk`: his blow; `live`: he stands. */
  tick(dt: number, atk: number, live: boolean) {
    this.loopT += dt; this.cd -= dt; this.loose = Math.max(0, this.loose - dt);
    const { x, y, left } = this;
    let far: BandFoe | null = null;
    for (const f of this.host.foesAlive()) if (f.x < left + 215 && (!far || f.x > far.x)) far = f;
    if (live && !this.shot && this.cd <= 0 && far) {
      this.cd = TIRZAH_EVERY; this.loose = 0.28; this.shot = true; this.t = 0; this.target = far;
      this.x0 = x + 14; this.y0 = y - 27; this.dmg = atk * TIRZAH_SHARE;
      this.arrow.setVisible(true); this.tally.loosed++;
      sfx('bowRelease', { vol: 0.22 });
    }
    const clip = this.loose > 0 ? 'bowRelease' : live && far && this.cd < DRAW ? 'bowDraw' : 'idle';
    const u = clip === 'bowRelease' ? 1 - this.loose / 0.28 : clip === 'bowDraw' ? 1 - Math.max(0, this.cd) / DRAW : (this.loopT / 3) % 1;
    this.sprite.setFrame(actionFrame(this.sc, this.key, clip, Math.min(0.999, u)));
    if (!this.shot) return;
    const f = this.target!, v = Math.min(1, (this.t += dt) / FLIGHT), tx = f.alive ? f.x : this.x0 + 110, ty = this.ground - 22;
    const ax = this.x0 + (tx - this.x0) * v, ay = this.y0 + (ty - this.y0) * v - Math.sin(v * Math.PI) * 12;
    this.arrow.setRotation(Math.atan2(ay - this.arrow.y, ax - this.arrow.x)).setPosition(ax, ay);
    if (v >= 1) {
      this.shot = false; this.arrow.setVisible(false).setPosition(this.x0, this.y0);
      if (f.alive) { this.tally.landed++; this.host.hit(f, this.dmg, false); this.host.flare(tx, ty, 0xffe2a0, 0.34); }
    }
  }

  /** Nothing in the air (the Ascension is played over the wall). */
  rest() { this.shot = false; this.loose = 0; this.target = null; this.arrow.setVisible(false); }

  destroy() { this.tower.destroy(); this.sprite.destroy(); this.arrow.destroy(); }
}
