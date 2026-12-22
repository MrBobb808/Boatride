import type Phaser from 'phaser';

/** A soft round glow (for lamps, impacts and the objective light), made once. */
export function glowTexture(scene: Phaser.Scene): string {
  const key = 'glow';
  if (scene.textures.exists(key)) return key;
  const s = 64;
  const tex = scene.textures.createCanvas(key, s, s)!;
  const c = tex.getContext();
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, s, s);
  tex.refresh();
  return key;
}
