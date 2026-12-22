// The way into the Horde from a journey: its line in the pause menu's Journey, Modes (the shared list's host hook).
import { addMode } from '../../../../remnant/src/ui/modes';
import { int } from '../../../../remnant/src/core/fmt';
import { notNow } from '../watch/entry';
import type { PhaserSave } from '../save';

/** `enter` leaves the journey (saved) for the Horde. */
export function addHordeMode(save: () => PhaserSave, enter: () => void) {
  addMode({ id: 'horde', name: 'The Horde', icon: 'horde',
    best: () => { const best = save().horde?.best; return best ? `Stage ${int(best)}` : 'Not yet faced'; },
    says: () => 'Seen from above: the horde comes from every side, your weapons strike on their own, and a monarch ends each stage.',
    start: { text: () => 'Enter the Horde', k: 'settings_horde', go: enter, off: notNow } });
}
