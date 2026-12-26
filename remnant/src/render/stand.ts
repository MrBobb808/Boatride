// How figures stand out of their room (the gamedev playbook: the eye must find the player, the danger and the pickup
// first, in grey as well as in colour). A host sets it for each room; at 0, as the original edition leaves it, nothing
// is drawn. `rim` is a light from behind, one world pixel along a figure's top and sides, from the silhouettes the
// sheets already keep for their flash; `shadow` the dark a standing body throws on what it stands on.
export const stand = { rim: 0, shadow: 0 };

/** Two pixels of dark where a body meets the ground, the lower one shorter. */
export function footShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const h = Math.round(w * 0.62), a = ctx.globalAlpha;
  ctx.globalAlpha = a * stand.shadow;
  ctx.fillStyle = '#000';
  ctx.fillRect(Math.round(x) - h, Math.round(y), h * 2, 1);
  ctx.fillRect(Math.round(x) - h + 2, Math.round(y) + 1, h * 2 - 4, 1);
  ctx.globalAlpha = a;
}
