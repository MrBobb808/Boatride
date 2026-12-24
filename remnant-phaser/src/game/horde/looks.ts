// Textures the auto-weapons draw with that no sheet has, painted once in code: a chain's link, and the seal of Holy Ground
// (two circles and twelve stones). Two rows of the ultimates' sheets have their cut edges softened here too. The seal lies flat, so its turning is drawn as frames: twelve stones look the same
// every thirty degrees, and ten frames of three carry it round.
import type Phaser from 'phaser';

export const SEAL = { w: 128, h: 104, frames: 10 };

/** One row of an ultimate's sheet (six cells of 192), its cut edges faded out so it can stand on open ground. */
function feather(sc: Phaser.Scene, key: string, tex: string, row: number, e: { top: number; foot: number; side: number }) {
  if (sc.textures.exists(key) || !sc.textures.exists(tex)) return;
  const C = 192, t = sc.textures.createCanvas(key, C * 6, C)!, g = t.getContext(), one = document.createElement('canvas'); one.width = one.height = C;
  const o = one.getContext('2d')!, fade = (x0: number, y0: number, x1: number, y1: number, from: number, to: number) => {
    const l = o.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, `rgba(0,0,0,${from ? 0 : 1})`);
    if (from) l.addColorStop(from, 'rgba(0,0,0,1)'); if (to) l.addColorStop(1 - to, 'rgba(0,0,0,1)'); l.addColorStop(1, `rgba(0,0,0,${to ? 0 : 1})`);
    o.fillStyle = l; o.fillRect(0, 0, C, C);
  };
  for (let i = 0; i < 6; i++) {
    const f = sc.textures.getFrame(tex, row * 6 + i);
    o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, C, C); o.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, C, C);
    o.globalCompositeOperation = 'destination-in'; fade(0, 0, 0, C, e.top, e.foot); fade(0, 0, C, 0, e.side, e.side);
    g.drawImage(one, i * C, 0); t.add(i, 0, i * C, 0, C, C);
  }
  t.refresh();
}

export function bakeWeaponArt(sc: Phaser.Scene) {
  feather(sc, 'hz-column', 'arts-tirzah', 1, { top: 0.55, foot: 0.2, side: 0 });
  feather(sc, 'hz-altar', 'arts-uri', 2, { top: 0.06, foot: 0.12, side: 0.2 });
  if (!sc.textures.exists('hz-link')) {
    const t = sc.textures.createCanvas('hz-link', 9, 5)!, g = t.getContext();
    const px = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    px('#4a2c08', 1, 0, 7, 1); px('#4a2c08', 1, 4, 7, 1); px('#4a2c08', 0, 1, 1, 3); px('#4a2c08', 8, 1, 1, 3);
    px('#ffe9a8', 1, 1, 7, 1); px('#e0a02e', 1, 3, 7, 1); px('#ffd166', 1, 2, 1, 1); px('#e0a02e', 7, 2, 1, 1);
    t.refresh();
  }
  // The card's picture of them: three links on a slant.
  if (!sc.textures.exists('hz-links')) {
    const t = sc.textures.createCanvas('hz-links', 26, 26)!, g = t.getContext(), one = sc.textures.get('hz-link').getSourceImage() as HTMLCanvasElement;
    g.imageSmoothingEnabled = false;
    for (let i = 0; i < 3; i++) { g.save(); g.translate(5 + i * 8, 21 - i * 8); g.rotate(-Math.PI / 4); if (i === 1) g.scale(1, 0.6); g.drawImage(one, -6, -3.5, 12, 7); g.restore(); }
    t.refresh();
  }
  if (!sc.textures.exists('hz-seal')) {
    const { w, h, frames } = SEAL, t = sc.textures.createCanvas('hz-seal', w * frames, h)!, g = t.getContext();
    for (let n = 0; n < frames; n++) {
      g.save(); g.translate(w * n + w / 2, h / 2); g.scale(1, h / w);
      for (const [r, lw, c] of [[61, 2.5, 'rgba(255,222,150,1)'], [45, 1.5, 'rgba(255,214,130,.8)']] as const) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
      for (let i = 0; i < 12; i++) {
        g.save(); g.rotate(((i + n / frames) / 12) * Math.PI * 2);
        g.fillStyle = 'rgba(110,72,20,.9)'; g.fillRect(48, -5, 11, 10); g.fillStyle = i % 3 ? '#ffdf96' : '#fff6dc'; g.fillRect(49.5, -3.5, 8, 7);
        g.strokeStyle = 'rgba(255,214,130,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(14, 0); g.lineTo(43, 0); g.stroke();
        g.restore();
      }
      g.restore();
      t.add(n, 0, w * n, 0, w, h);
    }
    t.refresh();
  }
}
