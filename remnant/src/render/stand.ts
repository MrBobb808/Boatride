// How figures stand out of their room (the gamedev playbook: the eye must find the player, the danger and the pickup
// first, in grey as well as in colour). At 0, as the original edition leaves it, nothing is drawn. `light` is a light from
// behind, one world pixel along a figure's top and sides, as strong as the host sets it for the room; `rim` is the same
// while the world itself is being drawn and 0 the rest of the time, so a figure painted for a page, or kept as a picture,
// is not lit for the room it was made in. `shadow` is the dark a standing body throws on what it stands on.
export const stand = { light: 0, rim: 0, shadow: 0 };

/** Two pixels of dark where a body meets the ground, the lower one shorter. */
export function footShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const h = Math.round(w * 0.62), a = ctx.globalAlpha;
  ctx.globalAlpha = a * stand.shadow;
  ctx.fillStyle = '#000';
  ctx.fillRect(Math.round(x) - h, Math.round(y), h * 2, 1);
  ctx.fillRect(Math.round(x) - h + 2, Math.round(y) + 1, h * 2 - 4, 1);
  ctx.globalAlpha = a;
}

type Figure = { x: number; y: number; draw(ctx: CanvasRenderingContext2D): void };
/** The part of the world round a figure's feet its light is made from: a standard and its cloth fit. */
const REACH = 64, OVER = 100, UNDER = 14, EVERY = 3;
const flats = new WeakMap<Figure, { c: HTMLCanvasElement; x: number; y: number; age: number }>();

/**
 * The light behind a figure drawn from its joints (a foe with no sheet, the people of the story): its shape in one flat
 * light a pixel to either side and above, drawn before the figure itself. The shape is made again every third frame.
 */
export function lightBehind(ctx: CanvasRenderingContext2D, e: Figure) {
  let f = flats.get(e);
  if (!f) {
    const c = document.createElement('canvas');
    c.width = REACH * 2; c.height = OVER + UNDER;
    flats.set(e, f = { c, x: 0, y: 0, age: EVERY });
  }
  if (++f.age > EVERY) {
    const g = f.c.getContext('2d')!;
    f.age = 1; f.x = Math.round(e.x); f.y = Math.round(e.y);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, f.c.width, f.c.height);
    g.save(); g.translate(REACH - f.x, OVER - f.y); e.draw(g); g.restore();
    // Only the solid body: a glow a quarter as strong as the body keeps next to nothing.
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in';
    g.drawImage(f.c, 0, 0); g.drawImage(f.c, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff6e5'; g.fillRect(0, 0, f.c.width, f.c.height);
  }
  const x = Math.round(e.x) - REACH, y = Math.round(e.y) - OVER, a = ctx.globalAlpha;
  ctx.globalAlpha = a * stand.rim;
  ctx.drawImage(f.c, x - 1, y); ctx.drawImage(f.c, x + 1, y); ctx.drawImage(f.c, x, y - 1);
  ctx.globalAlpha = a;
}
