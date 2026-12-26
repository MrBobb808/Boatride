// Four authored keyframes: ready, stride, anticipation and impact.
const anticipation = new Set(['draw', 'windup', 'crouch', 'tilt', 'write', 'hold', 'chant']);
const release = new Set(['release', 'loose', 'throw', 'pounce', 'dive', 'swoop', 'pour']);
const attacks = new Set(['attack', 'slash', 'smash', 'sweep', 'jab', 'shove', 'bash', 'slam', 'lunge', 'claw', 'bite', 'cast', 'floor', 'ward', 'blink', 'leap']);

/** Where in its move a foe's blow lands, as a share of the progress it is drawn by: the strike picture comes with it. */
const LANDS: Record<string, Record<string, number>> = {
  hound: { bite: 0.31 }, husk: { attack: 0.5 }, knight: { lunge: 0.45 }, sentinel: { bash: 0.4 }, lion: { leap: 0 }, bulwark: { shove: 0.4 },
};
export function strikeAt(kind: string, state: string, clawT = 1): number {
  if (kind === 'lion' && state === 'claw') return (0.5 * clawT) / 0.7;
  return LANDS[kind]?.[state] ?? (state === 'smash' ? 0.64 : state === 'slam' ? 0.7 : state === 'jab' ? 0.52 : 0.55);
}
/** The picture of a blow (not a held wind-up): it has a moment it lands. */
export const isBlow = (state: string) => attacks.has(state);
export const isRelease = (state: string) => release.has(state);

/** `steps`: how many strides so far (a clock, or the ground covered). */
export function spriteFrame(state: string, progress: number, speed: number, steps: number, hitAt = 0.55): number {
  if (anticipation.has(state)) return 2;
  if (release.has(state)) return 3;
  if (attacks.has(state)) return progress < hitAt ? 2 : progress < 0.88 ? 3 : 0;
  if (state === 'hurt' || state === 'stagger' || state === 'death' || state === 'dead') return 0;
  if (Math.abs(speed) > 12 || state === 'hover' || state === 'rush') return Math.floor(steps) % 2;
  return 0;
}

export const isSpriteWindup = (state: string, frame: number) => frame === 2 && (anticipation.has(state) || attacks.has(state));
