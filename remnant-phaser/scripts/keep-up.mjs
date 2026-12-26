/** The game keeps real time however slowly this machine draws. A drawn frame counts for a thirtieth of a second at most,
 * so where one takes a fifth the game runs at a sixth of its pace, and a fight of half a minute outlasts a check's
 * patience. The time a frame leaves out is played too, a sixtieth at a time and not drawn (half a second at most). */
export const keepUp = (page) => page.evaluate(() => {
  const { game } = window.__remnant, MS = 1000 / 60, draw = game.loop.callback;
  game.loop.callback = (time, delta) => {
    const n = Math.min(30, Math.round(delta / MS));
    for (let i = n - 1; i > 0; i--) game.scene.update(time - i * MS, MS);
    draw(time, n > 1 ? MS : delta);
  };
});
