// A hidden chest's own look (this build only): a tall casket of dark olive wood under a rounded lid, banded in pale
// silver, a star where the common chest has a hasp, and a cold light with motes climbing from it. Read by its shape
// and its star as much as by its colour. Every chest the rooms mark `secret` wears it. One behind a cracked wall
// (game/waymarks.ts) is neither drawn, lit nor opened until the wall falls.
import { Chest } from '../../../remnant/src/game/props';
import type { Loot } from '../../../remnant/src/game/tiles';
import { glow, poly, type Ctx } from '../../../remnant/src/render/draw';
import { fx } from '../../../remnant/src/render/fx';
import { lighting } from './shim/lighting';
import { G } from './shim/ctx';

const SILVER = '#8e9ab0', WOOD = '#34331f', DARK = '#0a0806';
export class SecretChest extends Chest {
  constructor(x: number, y: number, id: string, loot: Loot[], private covered: () => boolean, private opened?: (id: string, x: number, y: number) => void) { super(x, y, id, loot, true); }
  prompt() { return this.covered() ? '' : super.prompt(); }
  interact() {
    if (this.open || this.covered()) return;
    super.interact();
    fx.holyBurst(this.x, this.y - 12, 16, 0.9);
    this.opened?.(this.idKey, this.x, this.y);
  }
  draw(ctx: Ctx) {
    if (this.covered()) return;
    const x = this.x, y = this.y, t = G.time;
    // The casket, on two feet.
    ctx.fillStyle = DARK; ctx.fillRect(x - 9, y - 2, 4, 2); ctx.fillRect(x + 5, y - 2, 4, 2);
    poly(ctx, [x - 10, y - 1, x - 10, y - 11, x + 10, y - 11, x + 10, y - 1], WOOD, DARK, 1);
    ctx.fillStyle = '#55523a'; ctx.fillRect(x - 9, y - 8, 18, 1); ctx.fillRect(x - 9, y - 4, 18, 1);
    ctx.fillStyle = SILVER; ctx.fillRect(x - 8, y - 11, 2, 10); ctx.fillRect(x + 6, y - 11, 2, 10);
    // The rounded lid swings back about its far corner.
    ctx.save(); ctx.translate(x - 10, y - 11); ctx.rotate(-this.openT * 1.8);
    poly(ctx, [0, 0, 20, 0, 19, -4, 15, -7, 5, -7, 1, -4], '#4a4830', DARK, 1);
    ctx.fillStyle = SILVER; ctx.fillRect(0, -1.5, 20, 1.5); ctx.fillRect(2, -5, 2, 4); ctx.fillRect(16, -5, 2, 4);
    ctx.restore();
    if (this.open) return;
    // The star, eight-pointed, breathing.
    const r = 4.2 + Math.sin(t * 2.6) * 0.5;
    ctx.fillStyle = '#0f1420'; ctx.fillRect(x - 5, y - 13, 10, 9);
    ctx.fillStyle = '#eef6ff';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * 0.36 : i % 4 ? r * 0.62 : r; ctx.lineTo(x + Math.cos(a) * q, y - 9 + Math.sin(a) * q); }
    ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y - 9, 16, '#9cc4ff', 0.16 + Math.sin(t * 2.6) * 0.05);
    ctx.fillStyle = '#dcecff';
    for (let i = 0; i < 4; i++) { const u = (t * 0.35 + i * 0.25) % 1; ctx.globalAlpha = 0.7 * Math.sin(u * Math.PI); ctx.fillRect(Math.round(x - 8 + i * 5 + Math.sin(t * 2 + i * 2) * 2), Math.round(y - 14 - u * 22), 1, 1); }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  lights() { if (!this.open && !this.covered()) lighting.add(this.x, this.y - 10, 46, '#bcd8ff', 0.5, 0.1); }
}
