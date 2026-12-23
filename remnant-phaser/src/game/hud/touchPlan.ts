// Where the touch buttons stand by default in this build, and the control deck: held upright, the bottom of the screen
// is a solid deck for the thumbs and the world is drawn above it, so nothing covers the fighters. A player who had moved
// buttons before this keeps the places from before (`settings.touchPlan` 'classic'), with no deck.
import { setTouchPlan } from '../../../../remnant/src/ui/touch';
import { settings } from '../../classic/shim/settings';
import { safe } from '../safe';

/** CSS px at 956x440 (62 px of inset either side, 20 below) and at 440x956 (62 above, 34 below): centre x, y, radius. */
type Spot = [x: number, y: number, r: number];
const SIDE: Record<string, Spot> = {
  attack: [838, 336, 42], jump: [748, 374, 33], parry: [752, 290, 29], dodge: [840, 244, 29], mantle: [770, 212, 26], rally: [846, 170, 27], heal: [698, 238, 24], chain: [692, 316, 24],
  skill1: [684, 392, 24], skill2: [630, 392, 24], skill3: [576, 392, 24], sub: [521, 392, 22], switch: [636, 328, 22], heavy: [704, 180, 24], interact: [636, 268, 27], echo: [148, 118, 22], stick: [172, 320, 62],
};
const UP: Record<string, Spot> = {
  attack: [382, 848, 46], jump: [282, 872, 36], parry: [300, 784, 30], dodge: [388, 744, 31], mantle: [332, 656, 26], rally: [394, 660, 27], heal: [274, 662, 23], chain: [326, 718, 22],
  skill1: [214, 824, 23], skill2: [214, 770, 23], skill3: [214, 716, 23], sub: [220, 662, 22], switch: [272, 722, 22], heavy: [214, 884, 24], interact: [152, 716, 26], echo: [94, 664, 22], stick: [90, 810, 62],
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** The screen's own scale: 1 on the phones the places were drawn for. */
export const planUnit = (W: number, H: number) => clamp((W > H ? H : W) / 440, 0.85, 1.25);
export const newPlan = () => settings.touchPlan !== 'classic';

/** The deck's height in CSS px, or 0: only for thumbs, upright, with the places above. */
export const deckOf = (W: number, H: number, touch: boolean) => (touch && H > W && newPlan() ? Math.round(296 * planUnit(W, H) + safe.bottom) : 0);

/** The row at the top left (the next hero, the Echoes, the fight style, AUTO): its places by position, CSS px, into
 * `out`. Upright it opens the deck, on the stick's side. `m`: the HUD's own scale, where no thumb has to reach it. */
export function rowSpot(i: number, W: number, H: number, touch: boolean, out: { cx: number; cy: number }, m = 1) {
  const u = planUnit(W, H);
  if (deckOf(W, H, touch)) { const x = safe.left + 40 * u + i * 54 * u; out.cx = settings.leftHanded ? W - x : x; out.cy = H - safe.bottom - 258 * u; }
  else { out.cx = safe.left + (32 + i * 54) * m; out.cy = safe.top + (W > H ? 118 : 96) * m; }
  return out;
}

setTouchPlan((id, W, H, scale, out) => {
  if (!newPlan()) return false;
  const side = W > H, s = (side ? SIDE : UP)[id], plan = planUnit(W, H);
  if (!s) return false;
  if (id === 'echo') { rowSpot(1, W, H, true, out); out.r = 22; return true; }
  // Smaller buttons stop closing up where they would touch (none is under 44 px); upright the deck is full as it is, so
  // larger ones only grow into the room between them.
  const u = clamp(plan * scale, 0.84, side ? 2 : plan), size = side ? plan * scale : Math.min(plan * scale, plan * 1.1);
  // From the corner the thumb comes from: the safe area's bottom right, and for the stick its bottom left.
  out.cx = id === 'stick' ? safe.left + (s[0] - (side ? 62 : 0)) * u : W - safe.right - ((side ? 894 : 440) - s[0]) * u;
  out.cy = H - safe.bottom - ((side ? 420 : 922) - s[1]) * u;
  out.r = Math.max(22, s[2] * size);
  return true;
});
