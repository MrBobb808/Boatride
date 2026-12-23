// The first time a hero is taken, how they fight is taught by doing it: three or four prompts on the coaching card
// (remnant/src/ui/coach.ts), each cleared by the move itself. Once each for a journey (`SaveData.coached`); Settings →
// Replay tutorials brings them back, and the Moves pages keep the whole list.
import { G } from '../classic/shim/ctx';
import { addLesson, foeNear, type CoachPrompt } from '../../../remnant/src/ui/coach';
import type { Action } from '../../../remnant/src/core/input';
import { HERO_ICON, heavyInReach, withControls, type MoveInfo } from './moveInfo';
import { BARAK_MOVES } from './barak';
import { URI_MOVES } from './uriKit';
import { BOW_MOVES } from './bow';
import { isUltimate, superOf } from './superChoice';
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
const prompt = (h: Taught, act: Action, icon: string, m: MoveInfo, text: string, did: () => boolean): CoachPrompt => ({ act, icon: HERO_ICON[act]?.[h] ?? icon, step: m.name, text: () => withControls(text, h), did });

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

/** The ultimates, the first time the gauge stands full with a foe near (game/ultimates.ts). */
let finals = 0;
const ends = () => world?.player?.powers?.ult.done ?? 0;

/** A form's abilities, the first time one is worn with a foe near (game/formArts.ts). */
let formed = 0;
const arts = () => Object.values(world?.player?.arts.tally ?? {}).reduce((a, n) => a + n, 0);

/** Register the lessons once; each World hands itself over as it starts. */
export function heroLessons(w: World) {
  world = w; hero = '';
  for (const h of ['tirzah', 'uri', 'barak'] as Taught[]) addLesson({
    id: h, title: TITLE[h], text: '', act: 'attack', touch: '', icon: 'attack', steps: [], progress: () => 0, now: true,
    ready: () => on(h) && G.time - since > SETTLE && !world!.auto.on,
    still: () => on(h), prompts: PROMPTS[h],
  });
  addLesson({
    id: 'ultimates', title: 'Ultimates', text: 'Each hero has four. With the gauge full and a foe in sight, press Super; hold Up, Down or Forward with it for the other three. Heroes, Abilities sets which is on the button.', act: 'ultimate', touch: 'Super', icon: 'rally',
    steps: ['Use one on a foe'],
    ready: () => { finals = ends(); const s = world!.save; return !!s.flags.relic_taken && s.rally >= 100 && !world!.auto.on && isUltimate(superOf(s, world!.player.hero)); },
    progress: () => (ends() > finals ? 1 : 0),
  });
  addLesson({
    id: 'forms', title: 'While transformed', text: 'The three ability buttons are the form’s own until it fades, and so is Super alone. The Moves page lists them.', act: 'skill1', touch: 'an ability', icon: 'mantle',
    steps: ['Use one of its abilities'],
    ready: () => { const p = world?.player; formed = arts(); return !!p && (p.mantleT > 6 || p.formT > 6) && p.state === 'free' && !world!.auto.on && foeNear(); },
    still: () => !!world?.player && (world.player.mantleT > 0 || world.player.formT > 0), progress: () => (arts() > formed ? 1 : 0),
  });
}
