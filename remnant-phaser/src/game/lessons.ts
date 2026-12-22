// The first time a hero is taken, how they fight is taught by doing it: three or four prompts on the coaching card
// (remnant/src/ui/coach.ts), each cleared by the move itself. Once each for a journey (`SaveData.coached`); Settings →
// Replay tutorials brings them back, and the Moves pages keep the whole list.
import { G } from '../classic/shim/ctx';
import { addLesson, type CoachPrompt } from '../../../remnant/src/ui/coach';
import type { Action } from '../../../remnant/src/core/input';
import { heavyInReach, withControls, type MoveInfo } from './moveInfo';
import { actionIconKey } from './actionIcons';
import { BARAK_MOVES } from './barak';
import { URI_MOVES } from './uriKit';
import { BOW_MOVES } from './bow';
import type { PlayableHero } from './style';
import type { World } from '../scenes/World';

type Taught = Exclude<PlayableHero, 'elior'>;
/** On a hero this long before the lesson comes, so passing through one on the way to another teaches nothing. */
const SETTLE = 0.7;

let world: World | null = null;
let hero = '', since = 0;
const on = (h: Taught) => {
  const p = world?.player;
  if (!p || p.dead) return false;
  if (p.hero !== hero) { hero = p.hero; since = G.time; }
  return hero === h;
};
/** A count that has gone up since the prompt came (a new room starts the kit's counts again). */
const more = (count: () => number) => { let from = -1; return () => { const n = count(); if (from < 0 || n < from) from = n; return n > from; }; };
/** The picture on the touch button itself, where it has one of its own (`icon` is the line icon otherwise). */
const picture = (h: Taught, act: Action) => { const key = actionIconKey(act, h); return (key && world!.textures.exists(key) && world!.textures.getBase64(key)) || ''; };
const prompt = (h: Taught, act: Action, icon: string, m: MoveInfo, text: string, did: () => boolean): CoachPrompt => ({ act, icon: picture(h, act) || icon, step: m.name, text: () => withControls(text, h), did });

const PROMPTS: Record<Taught, () => CoachPrompt[]> = {
  tirzah: () => {
    const t = () => world!.player.bow.tally, M = BOW_MOVES;
    return [
      prompt('tirzah', 'attack', 'bow', M.bow_quick, 'Press {attack}: an arrow at the nearest foe ahead.', more(() => t().shots)),
      prompt('tirzah', 'attack', 'bow', M.bow_pierce, 'Hold {attack} and let go at the gold glint: a shot through the whole line.', more(() => t().held)),
      prompt('tirzah', 'dodge', 'dodge', M.bow_backflip, 'Press {dodge}, then {attack}: she springs away and shoots as she goes.', more(() => t().flips)),
    ];
  },
  uri: () => {
    const k = () => world!.player.flame, t = () => k().tally, M = URI_MOVES;
    return [
      prompt('uri', 'attack', 'attack', M.ball, 'Press {attack}: fire that finds the nearest foe by itself.', more(() => t().balls + t().bolts + t().palms)),
      prompt('uri', 'dodge', 'dodge', M.comet, 'Press {dodge}, then {attack} in the dash: three fireballs at once.', more(() => t().comets)),
      ...(heavyInReach('uri') ? [prompt('uri', 'heavy', 'pillar', M.great, 'Hold {heavy} while the fire gathers, then let it go.', more(() => t().greats))] : []),
      ...(k().out ? [] : [prompt('uri', 'echo', 'echo', { name: 'His shaman', how: '', says: '' }, 'Press {echo}: his shaman comes to fight beside him.', () => k().out)]),
    ];
  },
  barak: () => {
    const doing = (id: string) => () => world!.player.barakDoing === id, M = BARAK_MOVES;
    return [
      prompt('barak', 'attack', 'attack', { ...M.burst, name: 'Spark String' }, 'Press {attack} three times: jab, jab, and a burst that throws them back.', doing('burst')),
      prompt('barak', 'attack', 'attack', M.volt, 'Hold {up} and press {attack}: a foe goes up into the air.', doing('volt')),
      prompt('barak', 'dodge', 'dodge', M.flashjab, 'Press {dodge}, then {attack}: a lunge through the foe ahead.', doing('flashjab')),
      heavyInReach('barak') ? prompt('barak', 'heavy', 'arc', M.chain, 'Press {heavy}: lightning that leaps from foe to foe.', () => doing('chain')() || doing('thunderhead')())
        : prompt('barak', 'jump', 'jump', M.drop, 'Press {jump}, then hold {down} and press {attack}: thunder where he lands.', doing('drop')),
    ];
  },
};
const TITLE: Record<Taught, string> = { tirzah: 'Tirzah, the bow', uri: 'Uri, the flame-caller', barak: 'Barak, the lightning' };

/** Register the three lessons once; each World hands itself over as it starts. */
export function heroLessons(w: World) {
  world = w; hero = '';
  for (const h of ['tirzah', 'uri', 'barak'] as Taught[]) addLesson({
    id: h, title: TITLE[h], text: '', act: 'attack', touch: '', icon: 'attack', steps: [], progress: () => 0, now: true,
    ready: () => on(h) && G.time - since > SETTLE && !world!.auto.on,
    still: () => on(h), prompts: PROMPTS[h],
  });
}
