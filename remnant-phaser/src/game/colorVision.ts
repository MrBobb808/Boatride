// Settings → Accessibility → Colour vision on the canvas (the shared ui/colorVision.ts does the menus and works out the
// matrix). Every camera of every running scene (the journey, its HUD, the home screen, the Horde, the Watch) gets one
// ColorMatrix camera filter, the last of its passes so the grade and the lens are corrected too. WebGL only; while the
// setting is off the filter is inactive and costs nothing. A few times a second it looks for cameras that are new
// (a scene has started) or whose last pass is no longer this one (a scene added its own after), and for a changed
// setting; nothing is allocated between those checks.
import Phaser from 'phaser';
import { colorVisionMatrix } from '../../../remnant/src/ui/colorVision';
import { settings } from '../classic/shim/settings';

/** Each camera's filter and the setting it shows (a scene asleep through a change catches up when it wakes). */
const placed = new WeakMap<Phaser.Cameras.Scene2D.Camera, { f: Phaser.Filters.ColorMatrix; kind: string | undefined }>();
const values = new Float32Array(20);
let shown: string | undefined = 'unset';
let on = false;
let frame = 0;

function matrixFor(kind: string | undefined) {
  const m = colorVisionMatrix(kind as never);
  on = !!m;
  values.fill(0);
  values[18] = 1;
  if (m) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) values[r * 5 + c] = m[r * 3 + c];
}

function fit(cam: Phaser.Cameras.Scene2D.Camera) {
  const list = cam.filters?.external?.list as Phaser.Filters.Controller[] | undefined;
  if (!list) return;
  let p = placed.get(cam);
  if (!p) {
    if (!on) return;
    p = { f: cam.filters.external.addColorMatrix(), kind: 'unset' };
    placed.set(cam, p);
  } else if (list[list.length - 1] !== p.f) {
    // Kept last, after a scene's own passes (the grade, the lens): the correction sees the finished frame.
    const i = list.indexOf(p.f);
    if (i < 0) { placed.delete(cam); fit(cam); return; }
    list.splice(i, 1);
    list.push(p.f);
  }
  if (p.kind !== shown) { p.f.colorMatrix.set(values); p.kind = shown; }
  p.f.active = on;
}

/** Keep the canvas's correction in step with the setting; call once with the game. */
export function installColorVision(game: Phaser.Game) {
  // The renderer exists once the game has booted (at once for a module script, else at READY).
  if (!game.renderer) { game.events.once(Phaser.Core.Events.READY, () => installColorVision(game)); return; }
  if (game.renderer.type !== Phaser.WEBGL) return;
  game.events.on(Phaser.Core.Events.PRE_RENDER, () => {
    const changed = settings.colorVision !== shown;
    if (!changed && (++frame & 15) !== 0) return;
    if (changed) { shown = settings.colorVision; matrixFor(shown); }
    const scenes = game.scene.scenes;
    for (let s = 0; s < scenes.length; s++) {
      const sc = scenes[s];
      if (!sc.sys.isActive() && !sc.sys.isVisible()) continue;
      const cams = sc.cameras?.cameras;
      if (cams) for (let c = 0; c < cams.length; c++) fit(cams[c]);
    }
  });
}

/** For the tests: whether the correction is on and the matrix it uses. */
export const colorVisionState = () => ({ on, kind: shown, values: Array.from(values) });
