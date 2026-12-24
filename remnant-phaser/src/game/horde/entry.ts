// The way into the Horde from a journey: its line in the pause menu's Journey, Modes (the shared list's host hook).
import { addMode } from '../../../../remnant/src/ui/modes';
import { int } from '../../../../remnant/src/core/fmt';
import { notNow } from '../watch/entry';
import { hint, postOpen } from '../posts';
import type { PhaserSave } from '../save';

/** `enter` leaves the journey (saved) for the Horde. */
export function addHordeMode(save: () => PhaserSave, enter: () => void) {
  addMode({ id: 'horde', name: 'The Horde', icon: 'horde', shut: () => (postOpen(save(), 'field') ? null : hint('field').slice(0, -1)),
    best: () => { const best = save().horde?.best; return best ? `Stage ${int(best)}` : 'Not yet faced'; },
    says: () => 'The field outside the gate. Three lands to hold before dawn, or as far as you can go.',
    start: { text: () => 'Enter the Horde', k: 'settings_horde', go: enter, off: notNow } });
}
