// REMNANT: ASCENSION on Phaser. The canvas is sized in device pixels and shown
// at CSS size, so text and pixel art stay sharp on an iPhone's Retina screen;
// scenes read `dpr()` to size their UI.

import './game/migration';
import Phaser from 'phaser';
import '../../remnant/src/ui/styles.css';
import { measureSafe } from '../../remnant/src/ui/safe';
import { initHaptics } from '../../remnant/src/core/haptics';
measureSafe(); initHaptics();
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { patchChapterOne } from './game/pilot';
import { registerPsalms } from './game/psalms';
import { patchSecrets } from './game/secrets';
import { registerWings } from './game/wings';
// The Chapter I pilot reshapes the shared rooms for this build only (POLISH_PLAN §12c).
patchChapterOne();
// Chapters II, X and XIV hide three rooms each behind the waymarks (game/secrets.ts).
patchSecrets();
// Psalter Pages are key items, and two chests hold one (POLISH_PLAN §12d).
registerPsalms();
// The Bearing Wings, Chapter XIV's gift: a third jump (game/wings.ts).
registerWings();

import { dpr, appHeight, applyAppHeight } from './game/screen';
import { audio } from './classic/shim/audio';
import { music } from './classic/shim/music';
import { songs } from '../../remnant/src/audio/songs';
import { registerOffline, checkForUpdates } from './game/update';
import { settings, onSettingsChange } from './classic/shim/settings';
import { perfMeter } from './game/perfMeter';
import { guardFrames, guard } from './game/frameGuard';
import { installNav } from '../../remnant/src/ui/dom';
import { applyTextSize } from '../../remnant/src/ui/textSize';
import { applyColorVision } from '../../remnant/src/ui/colorVision';
import { installColorVision, colorVisionState } from './game/colorVision';
import * as backup from './game/backup';
import * as day from './game/day';
import { installShare } from './game/shareCard';
// Ask the browser to keep this site's storage, so space running short does not clear a journey (NEXT_PLAN.md A1).
backup.keepStorage();
installShare();

// The page's height is the screen's own on an installed iPhone app whose window comes up short (game/screen.ts).
const size = () => { applyAppHeight(); return { w: Math.round(innerWidth * dpr()), h: Math.round(appHeight() * dpr()) }; };

const s = size();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: s.w,
  height: s.h,
  backgroundColor: '#07060a',
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr() },
  // HTML dialogue and menu gestures belong to their DOM controls.
  // Watching those touches in Phaser can strand a pointer when the DOM cancels its release.
  input: { activePointers: 5, gamepad: true, windowEvents: false },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, fps: 120, debug: new URLSearchParams(location.search).has('boxes') } },
  // Real frame times: a target here clamps each step, and slow frames would play in slow motion.
  fps: { smoothStep: false, limit: settings.fps === '60' ? 60 : 0 },
  scene: [Boot, Title],
});

// An error in one frame is reported and the next one still comes (game/frameGuard.ts).
guardFrames(game);

// A controller (or the keys) moves through every menu from the first screen: the home screen and the Watch are
// layers of the shared navigation (POLISH_PLAN §19 phase 5).
installNav();
// Settings → Text size from the first screen (the original applies it at boot; this build only did on a change), for
// the menus and this build's own panels alike (their sizes follow --fs-k).
applyTextSize();
// Settings → Colour vision: the canvas through a camera filter on every scene, the menus (#ui) through an SVG filter.
applyColorVision(['ui']);
installColorVision(game);

// Settings → Show frame rate: the frame and the script's share of it, measured on the device (game/perfMeter.ts).
perfMeter(game, () => { const w = game.scene.getScene('world') as unknown as { visuals?: { tier: number } } | null; return game.scene.isActive('world') ? w?.visuals?.tier ?? null : null; });

// Apply the phone's frame-pacing preference without restarting its journey.
onSettingsChange(() => {
  applyColorVision();
  const limit = settings.fps === '60' ? 60 : 0;
  if (game.loop.fpsLimit !== limit) game.loop.setFPSLimit(limit);
});

// iOS must unlock the score and both reusable song decks inside a gesture.
const unlockAudio = () => { audio.unlock(); music.start(); };
for (const ev of ['pointerdown', 'touchend', 'keydown', 'mousedown']) window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
void songs;
void registerOffline();
window.addEventListener('remnant-update-ready', () => { if (game.scene.isActive('title')) void checkForUpdates(() => {}); });

// The debug API starts with the game itself (the world scene adds the rest), so the title can be driven too.
if (new URLSearchParams(location.search).has('debug')) (window as unknown as { __remnant: unknown }).__remnant = { game, audio, music, songs, backup, day, colorVision: colorVisionState, guard };

const fit = () => {
  const n = size();
  game.scale.resize(n.w, n.h);
  game.scale.setZoom(1 / dpr());
};
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 250));

// iOS: no pinch-zoom or double-tap zoom over the game.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

if (new URLSearchParams(location.search).has('debug')) (window as unknown as { __game: Phaser.Game }).__game = game;
