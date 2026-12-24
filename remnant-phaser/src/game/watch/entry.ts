// The way into the Watch from a journey: its line in the pause menu's Journey, Modes (the shared list's host hook).
import { addMode } from '../../../../remnant/src/ui/modes';
import { G } from '../../classic/shim/ctx';
import { int } from '../../../../remnant/src/core/fmt';
import { hint, postOpen } from '../posts';
import type { PhaserSave } from '../save';

export const notNow = () => (G.world?.bossActive || G.world?.transitioning ? 'After this fight' : null);
/** `enter` leaves the journey (saved) for the wall. */
export function addWatchMode(save: () => PhaserSave, enter: () => void) {
  addMode({ id: 'watch', name: 'The Watch', icon: 'watch', shut: () => (postOpen(save(), 'wall') ? null : hint('wall').slice(0, -1)),
    best: () => { const w = save().watch; return w ? `Level ${int(w.level)}, stage ${int(w.stage)}` : 'Not yet kept'; },
    says: () => 'Elior keeps the wall of the Rest by night and strikes on his own. You spend the coins, and it climbs on while you are away.',
    start: { text: () => 'Keep the Watch', k: 'settings_watch', go: enter, off: notNow } });
}
