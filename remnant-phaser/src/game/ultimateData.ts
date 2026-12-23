// The ultimates' names, films, damage and what the menus say of them. Each film is anime drawings with a live camera over
// them (art/tools/ultimates: films/<id>.py asks for its drawings and edits them, film.py writes
// src/assets/ultimates/<id>.ult). The films are fetched when a gauge begins to fill, never with the app.
import { SUPER_MOVES } from '../../../remnant/src/game/data';
import { isUltimate, type SuperChoice, type UltimateId } from './superChoice';
import sun from '../assets/ultimates/sun.ult?url';
import army from '../assets/ultimates/army.ult?url';
import stone from '../assets/ultimates/stone.ult?url';
import waters from '../assets/ultimates/waters.ult?url';
import stars from '../assets/ultimates/stars.ult?url';
import arrow from '../assets/ultimates/arrow.ult?url';
import eagles from '../assets/ultimates/eagles.ult?url';
import moon from '../assets/ultimates/moon.ult?url';
import seven from '../assets/ultimates/seven.ult?url';
import chariot from '../assets/ultimates/chariot.ult?url';
import mountain from '../assets/ultimates/mountain.ult?url';
import coals from '../assets/ultimates/coals.ult?url';
import lightnings from '../assets/ultimates/lightnings.ult?url';
import thunder from '../assets/ultimates/thunder.ult?url';
import earth from '../assets/ultimates/earth.ult?url';
import lion from '../assets/ultimates/lion.ult?url';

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
  stone: def('stone', 'The Stone Cut Without Hands', stone, 'shield', '#e8c890', 12, 11, 420, 'He leaps, and a stone no hand has cut comes down behind his sword. Strikes every foe in sight.'),
  waters: def('waters', 'The Waters Returned', waters, 'water', '#4fc8d8', 17, 9, 240, 'He runs the dry road through the midst of the sea, cuts once, and the walls of water come back. Heavy on one foe, and on those beside it.'),
  stars: def('stars', 'The Stars in Their Courses', stars, 'star', '#ffd36a', 12, 11, 420, 'She leaps, looses one arrow into heaven, and the stars come down on every foe in sight.'),
  arrow: def('arrow', 'The Arrow of Deliverance', arrow, 'bow', '#7fe0c0', 20, 7, 150, 'She turns the wind itself into one arrow and lets it go. The heaviest shot on one foe.'),
  eagles: def('eagles', 'Wings as Eagles', eagles, 'eagle', '#ffe9a8', 12, 11, 420, 'Up on wings of light, and down again with every feather an arrow. Strikes every foe in sight.'),
  moon: def('moon', 'Fair as the Moon', moon, 'dagger', '#b9ccff', 17, 9, 240, 'Under a great moon she goes through her foe with her dagger, cut upon cut. Heavy on one foe, and on those beside it.'),
  seven: def('seven', 'Seven Times Heated', seven, 'ring', '#ff7a1e', 20, 7, 150, 'Seven rings of fire close on one foe, each hotter than the last. The heaviest blow on one.'),
  chariot: def('chariot', 'Chariot of Fire', chariot, 'ember', '#ffb02e', 12, 11, 420, 'Horses of fire, and the chariot behind them, straight through every foe in sight.'),
  mountain: def('mountain', 'The Mountain Burned', mountain, 'core', '#ff6a24', 12, 11, 420, 'He and the shaman wake the mountain, and it burns to the midst of heaven. Strikes every foe in sight.'),
  coals: def('coals', 'His Breath Kindleth Coals', coals, 'manna', '#ff8a2e', 17, 9, 240, 'Leviathan, drawn in fire, goes out from his hand with its mouth open. Heavy on one foe, and on those beside it.'),
  lightnings: def('lightnings', 'Run Like the Lightnings', lightnings, 'arc', '#4fd0ff', 20, 7, 150, 'He is the bolt: six blows from six sides, and the seventh through the middle. The heaviest blow on one.'),
  thunder: def('thunder', 'The Thunder of His Power', thunder, 'voice', '#8fb0f4', 12, 11, 420, 'Up through the clouds, and down again with all the storm in one fist. Strikes every foe in sight.'),
  earth: def('earth', 'The Earth Saw, and Trembled', earth, 'shards', '#a7b8ff', 12, 11, 420, 'He strikes the ground, and lightning stands up out of it like a forest. Strikes every foe in sight.'),
  lion: def('lion', 'The Lion Hath Roared', lion, 'lion', '#5fd8ff', 17, 9, 240, 'The storm runs beside him as a lion, and they land together. Heavy on one foe, and on those beside it.'),
};
/** A super as the menus list it. */
export const superRow = (id: SuperChoice) => (isUltimate(id) ? { id, name: ULTIMATE[id].name, icon: ULTIMATE[id].icon, desc: ULTIMATE[id].desc }
  : id === 'skybreaker' ? { id, name: 'Skybreaker', icon: 'arc', desc: 'The sky falls on every foe near him.' } : { id, name: SUPER_MOVES[id].name, icon: SUPER_MOVES[id].icon, desc: SUPER_MOVES[id].desc });
