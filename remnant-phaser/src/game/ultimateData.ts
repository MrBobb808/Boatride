// The eight ultimates, two for each hero: what each is called, what it does to whom, and its film (art/tools/ultimates
// plays it in Blender, inks and paints it; `pack.py` writes src/assets/ultimates/<id>.ult). The films are fetched when a
// fight nears the first use, never with the app.
import { SUPER_MOVES } from '../../../remnant/src/game/data';
import { isUltimate, type SuperChoice, type UltimateId } from './superChoice';
import sun from '../assets/ultimates/sun.ult?url';
import army from '../assets/ultimates/army.ult?url';
import stars from '../assets/ultimates/stars.ult?url';
import arrow from '../assets/ultimates/arrow.ult?url';
import seven from '../assets/ultimates/seven.ult?url';
import chariot from '../assets/ultimates/chariot.ult?url';
import lightnings from '../assets/ultimates/lightnings.ult?url';
import thunder from '../assets/ultimates/thunder.ult?url';

export interface UltimateDef {
  id: UltimateId; name: string; url: string; icon: string; color: string;
  /** Damage to the foe he went in on, and to every other within `reach` of it, in blows of his own attack. */
  main: number; spread: number; reach: number;
  desc: string;
}
const def = (id: UltimateId, name: string, url: string, icon: string, color: string, main: number, spread: number, reach: number, desc: string): UltimateDef => ({ id, name, url, icon, color, main, spread, reach, desc });
export const ULTIMATE: Record<UltimateId, UltimateDef> = {
  sun: def('sun', 'The Sun Stood Still', sun, 'sword', '#ffc24a', 20, 7, 150, 'He goes in on one foe. The sun stays in the sky, and he cuts from every side before it moves. The heaviest blow on one.'),
  army: def('army', 'An Exceeding Great Army', army, 'rally', '#58c4f0', 12, 11, 420, 'He drives his sword into the valley floor, and the host that stands up charges with him. Strikes every foe in sight.'),
  stars: def('stars', 'The Stars in Their Courses', stars, 'star', '#ffd36a', 12, 11, 420, 'She leaps, looses one arrow into heaven, and the stars come down on every foe in sight.'),
  arrow: def('arrow', 'The Arrow of Deliverance', arrow, 'bow', '#7fe0c0', 20, 7, 150, 'She turns the wind itself into one arrow and lets it go. The heaviest shot on one foe.'),
  seven: def('seven', 'Seven Times Heated', seven, 'ring', '#ff7a1e', 20, 7, 150, 'Seven rings of fire close on one foe, each hotter than the last. The heaviest blow on one.'),
  chariot: def('chariot', 'Chariot of Fire', chariot, 'ember', '#ffb02e', 12, 11, 420, 'Horses of fire, and the chariot behind them, straight through every foe in sight.'),
  lightnings: def('lightnings', 'Run Like the Lightnings', lightnings, 'arc', '#4fd0ff', 20, 7, 150, 'He is the bolt: six blows from six sides, and the seventh through the middle. The heaviest blow on one.'),
  thunder: def('thunder', 'The Thunder of His Power', thunder, 'voice', '#8fb0f4', 12, 11, 420, 'Up through the clouds, and down again with all the storm in one fist. Strikes every foe in sight.'),
};
/** A super as the menus list it. */
export const superRow = (id: SuperChoice) => (isUltimate(id) ? { id, name: ULTIMATE[id].name, icon: ULTIMATE[id].icon, desc: ULTIMATE[id].desc }
  : id === 'skybreaker' ? { id, name: 'Skybreaker', icon: 'arc', desc: 'The sky falls on every foe near him.' } : { id, name: SUPER_MOVES[id].name, icon: SUPER_MOVES[id].icon, desc: SUPER_MOVES[id].desc });
