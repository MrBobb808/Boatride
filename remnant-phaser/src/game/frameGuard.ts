/**
 * One bad frame never freezes the game. Phaser asks for the next frame only once this one has come back, so a single
 * error thrown in a scene's update stopped the loop for good: the picture still, the music on, the journey lost to the
 * last save. Each scene's step is caught by itself, so the others go on and the frame is still drawn; a frame that
 * fails outside the scenes (the renderer) is caught whole, and so is the undrawn one the loop runs behind a menu
 * (still.ts). The error is still reported as an uncaught one, once for each different message, so nothing hides it from
 * the console or from the checks (scripts/frame-guard.mjs).
 */
import Phaser from 'phaser';

const told = new Set<string>();
/** Frames lost to an error since the game began (the checks read it). */
export const guard = { caught: 0 };

function report(e: unknown) {
  guard.caught++;
  const said = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e);
  if (told.has(said) || told.size > 50) return;
  told.add(said);
  // Thrown on its own, it reaches window's error event as it would have, and stops nothing.
  setTimeout(() => { throw e; }, 0);
}

export function guardFrames(game: Phaser.Game) {
  const sys = Phaser.Scenes.Systems.prototype, step = sys.step;
  sys.step = function (this: Phaser.Scenes.Systems, time: number, delta: number) {
    try { step.call(this, time, delta); } catch (e) { report(e); }
  };
  // The loop binds `step` when it starts, after the textures are ready: later than this. `headlessStep` is what still.ts
  // gives the loop in its place while a page or a card covers the scene.
  for (const k of ['step', 'headlessStep'] as const) {
    const frame = game[k].bind(game);
    game[k] = (time: number, delta: number) => { try { frame(time, delta); } catch (e) { report(e); } };
  }
}
