import { selectSlot } from '../../game/save';
import { G } from './ctx';
import type { SaveData } from '../../../../remnant/src/game/state';
import { nextCycle } from '../../game/newGamePlus';
import { endWilds } from '../../game/wilderness/run';
import { saveSlot, loadSlot } from './save';
export const app = { mode: 'game' };
export const returnToTitle = () => G.world.host.quitToTitle();
function enterGame(s: SaveData, slot: number, room: string, spawn: string) { G.slot = slot; selectSlot(slot); G.world.host.save = s; G.save = s; G.world.host.refreshStats(); G.world.load(room, spawn); }
export function loadGameSlot(slot: number) { const s = loadSlot(slot); if (s) enterGame(s, slot, s.room, s.spawn); return !!s; }
export function startNewGamePlus() {
  // A Wilderness run under way ends as a fall would end it; what it won for good is in the save by then.
  endWilds(G.world.host);
  const s = nextCycle(G.save);
  saveSlot(G.slot, s);
  G.ui.fade(1, 0.6).then(() => {
    enterGame(s, G.slot, 'sanctuary', 'start');
    G.ui.fade(0, 0.8);
    G.ui.banner(`NEW GAME+${s.ng > 1 ? ' ' + s.ng : ''}`, 'The Veil grows stronger. So do you.', 'chapter');
  });
}
