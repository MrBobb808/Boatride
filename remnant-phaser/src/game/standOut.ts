// The hero stands out of every room (the shared render/stand.ts does the same for the foes): the figure's own frame, in
// one flat light, a world pixel to the left, the right and above, under the figure itself, and two pixels of dark where
// the feet meet the ground. The darker the room, the stronger the light. No art, no texture: three more quads.
import Phaser from 'phaser';
import { lightingLevel } from '../../../remnant/src/render/lighting';
import { stand } from '../../../remnant/src/render/stand';
import { settings } from '../classic/shim/settings';

const LIGHT = 0xfff0d8, AT = [[-1, 0], [1, 0], [0, -1]] as const;

/** Set for a room by how dark it is drawn (0 full day, 1 black): shared with every foe's sheet. */
export function setStand(dark: number) {
  const how = settings.backlight ?? 'soft';
  stand.light = how === 'off' ? 0 : Math.min(1, (0.14 + 0.42 * Math.min(1, lightingLevel(dark) * 1.25)) * (how === 'strong' ? 1.7 : 1));
  stand.shadow = 0.38;
}

/** The hero's art is brighter than the foes': less light behind it reads as well, and keeps a blade thin. */
const HERO = 0.6;

/** The light behind one figure. */
export class StandOut {
  private back: Phaser.GameObjects.Image[];
  private foot: Phaser.GameObjects.Image;

  constructor(private sc: Phaser.Scene, depth: number) {
    if (!sc.textures.exists('foot-shadow')) {
      const t = sc.textures.createCanvas('foot-shadow', 24, 2)!, c = t.context;
      c.fillStyle = '#000'; c.fillRect(0, 0, 24, 1); c.fillRect(3, 1, 18, 1); t.refresh();
      t.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.back = AT.map(() => sc.add.image(0, 0, '__WHITE').setDepth(depth - 0.05).setTint(LIGHT).setTintMode(Phaser.TintModes.FILL).setVisible(false));
    this.foot = sc.add.image(0, 0, 'foot-shadow').setOrigin(0.5, 0).setDepth(depth - 0.06).setVisible(false);
  }

  /** After the figure has been posed. `ground`: it stands on it. */
  follow(s: Phaser.GameObjects.Sprite, ground: boolean, feet: number) {
    const on = s.visible && stand.light > 0;
    for (let i = 0; i < 3; i++) {
      const b = this.back[i];
      b.setVisible(on);
      if (!on) continue;
      if (b.texture !== s.texture || b.frame !== s.frame) b.setTexture(s.texture.key, s.frame.name);
      b.setOrigin(s.originX, s.originY).setPosition(s.x + AT[i][0], s.y + AT[i][1]).setScale(s.scaleX, s.scaleY).setFlipX(s.flipX).setAngle(s.angle).setAlpha(s.alpha * stand.light * HERO);
    }
    this.foot.setVisible(s.visible && ground && stand.shadow > 0);
    if (this.foot.visible) this.foot.setPosition(Math.round(s.x), Math.round(feet)).setAlpha(stand.shadow * s.alpha);
  }

  hide() { for (const b of this.back) b.setVisible(false); this.foot.setVisible(false); }
}
