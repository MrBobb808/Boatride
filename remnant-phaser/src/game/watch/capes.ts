// The capes his Ascensions give him on the wall (ascension.ts `riseLook`), dyed onto his own as the Valor capes are
// (fighterRig.ts). They are the Watch's alone: kept apart from the journey's CAPES, so nothing on the journey offers or
// counts them.
import type { CapeLook } from '../../../../remnant/src/game/valor';

export const WATCH_CAPES: Record<string, CapeLook> = {
  'wt-linen': { name: 'Linen and gold', c: '#d8cba8', trim: '#e8b64a' },
  'wt-blue': { name: 'Deep blue and gold', c: '#24429c', trim: '#f2c862' },
  'wt-white': { name: 'White and gold', c: '#eef1fb', trim: '#ffcc52' },
  'wt-dawn': { name: 'Dawn gold', c: '#f0a638', trim: '#fff3cf' },
};
/** In the order they are earned, his own crimson first, and the Ascension that brings each. */
export const CAPE_STEPS: { at: number; cape: string | null; name: string; dye: string }[] = [
  { at: 0, cape: null, name: 'His own crimson', dye: '#a3202c' },
  ...([[1, 'wt-linen'], [3, 'wt-blue'], [5, 'wt-white'], [8, 'wt-dawn']] as const).map(([at, cape]) => ({ at, cape, name: WATCH_CAPES[cape].name, dye: WATCH_CAPES[cape].c })),
];
