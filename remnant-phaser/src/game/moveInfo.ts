// How a move is written down: its name, the controls that make it, and what it does. Each kit keeps these beside its own
// moves (BARAK_MOVES, URI_MOVES, BOW_MOVES), so a move is added with the way to make it; the Moves pages (movesMenu.ts)
// and the first-time lessons (lessons.ts) read them. Controls are written as {action} and shown as the key, pad button
// or touch button in use, the player's own bindings included.
import { input, type Action } from '../../../remnant/src/core/input';
import { settings } from '../classic/shim/settings';
import type { PlayableHero } from './style';

export interface MoveInfo { name: string; how: string; says: string }

/** The word on a touch button, which follows the hero in play (Hud.ts writes the same under it). */
const FACE: Partial<Record<Action, string>> = {
  attack: 'Strike', heavy: 'Heavy', jump: 'Jump', dodge: 'Dodge', parry: 'Parry', heal: 'Balm', echo: 'Echoes', switch: 'Switch', transform: 'Mantle', ultimate: 'Super', sub: 'Sub', chain: 'Chains',
};
const HERO_FACE: Record<PlayableHero, Partial<Record<Action, string>>> = {
  elior: {}, tirzah: { attack: 'Shoot', heavy: 'Draw' }, uri: { attack: 'Fire', heavy: 'Wave', echo: 'Orc' }, barak: { attack: 'Jab', heavy: 'Arc' },
};
export const buttonFace = (a: Action, hero: PlayableHero) => HERO_FACE[hero][a] ?? FACE[a] ?? '';
/** What a button's picture is for each hero, where it is not the same for all (the HUD's, and the lessons'). */
export const HERO_ICON: Partial<Record<Action, Partial<Record<PlayableHero, string>>>> = {
  attack: { tirzah: 'bow', uri: 'pillar', barak: 'arc' }, transform: { tirzah: 'feather', uri: 'core', barak: 'beast' }, heavy: { tirzah: 'reach', uri: 'water', barak: 'arc' }, echo: { uri: 'sentinel_echo' },
};
const STICK: Partial<Record<Action, string>> = { up: 'stick up', down: 'stick down', left: 'stick left', right: 'stick right', interact: 'the action button', skill1: 'skill 1', skill2: 'skill 2', skill3: 'skill 3', menu: '❚❚' };

/** The control for an action on the device in the hand. */
export const controlName = (a: Action, hero: PlayableHero = 'elior') => (input.lastDevice === 'touch' ? buttonFace(a, hero) || STICK[a] : input.label(a)) || a;
/** `text` with its {action} marks as controls. */
export const withControls = (text: string, hero: PlayableHero = 'elior') => text.replace(/\{(\w+)\}/g, (_m, a: string) => controlName(a as Action, hero));
/** Does this hero have the HEAVY touch button? As the player has set it; until he does, all but Elior, whose Heavy
 * moves a held Strike and the Chains button make too. Tirzah's Recall (Down + Heavy), Uri's and Barak's have no other way. */
export const heavyButtonFor = (hero: PlayableHero) => settings.heavyButton ?? hero !== 'elior';
/** Can the player press Heavy as this hero? Always, but for a touch screen without its button. */
export const heavyInReach = (hero: PlayableHero) => input.lastDevice !== 'touch' || heavyButtonFor(hero);
