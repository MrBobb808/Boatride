// The first minute. A new journey used to open on nine lines of talk and a walk: about a minute before the first blow
// (scripts/first-session.mjs measures it). Now three husks come down through the roof of the sanctuary as it begins;
// when the last is down the opening talk goes on, word for word as it was. Once a journey (`flags.cold_open`, set as it
// begins, so one left half way opens on the talk), never on one already under way nor on New Game+. The husks are light
// and Elior cannot fall to them: this is where the hands learn Strike.
import Phaser from 'phaser';
import { G } from '../classic/shim/ctx';
import { storyHost } from '../../../remnant/src/game/story';
import { fx } from '../../../remnant/src/render/fx';
import { sfx } from '../classic/shim/audio';
import { music } from '../classic/shim/music';
import type { Enemy } from '../../../remnant/src/game/enemies';
import { TILE } from '../shared';
import { withControls } from './moveInfo';
import type { World } from '../scenes/World';

/** When each comes down (s) and where (tiles from the hero, the way he faces; the last behind him). */
const HUSKS = [{ at: 0.8, dx: 4 }, { at: 1.9, dx: 7 }, { at: 3.1, dx: -5 }] as const;
/** Three strikes fell one, and their blows are taps. */
const HUSK = { strikes: 2.6, dmg: 0.5, drop: 6 };
/** The hall's open floor: clear of the altar's step to the west and the low rock over the door to the east. */
const HALL = { x0: 18 * TILE, x1: 48 * TILE, floor: 17 * TILE } as const;
/** He is never taken below this share of his health here. */
const FLOOR = 0.3;

interface Fight { p: World['player']; t: number; next: number; foes: Enemy[]; quiet: number; said: number; done: (go: boolean) => void }
let fight: Fight | null = null;
/** The three husks are in the hall: its door waits. */
export const coldOpenOn = () => !!fight;

export function installColdOpen(w: World) {
  fight = null;
  storyHost.beforeOpening = () => {
    const s = w.save;
    // Another journey was loaded over one still in the fight.
    if (fight) end(false);
    if (s.flags.cold_open || s.ng > 0 || w.mode) return null;
    s.flags.cold_open = true;
    music.play('sanctuary');
    return new Promise<boolean>((done) => { fight = { p: w.player, t: 0, next: 0, foes: [], quiet: 0, said: -1, done }; });
  };
  w.events.once('shutdown', () => { fight = null; });
}

const say = (n: number) => {
  const f = fight!;
  if (f.said === n) return;
  f.said = n;
  G.ui.hint(n === 0 ? withControls('Husks in the hall! Cut them down with {attack}.') : n === 1 ? withControls('Again as each blow lands: {attack} {attack} {attack}.') : null);
  document.dispatchEvent(new CustomEvent('remnant-coach', { detail: n < 2 ? 'attack' : null }));
};

/** Each frame of play, from the World. */
export function tickColdOpen(w: World, dt: number) {
  const f = fight;
  if (!f) return;
  const p = w.player;
  // Every room load makes the hero anew and empties the hall: taken elsewhere, or the hall loaded again (a slot from the
  // menu, a restored journey), this fight is over, and the opening waits for the next time its journey stands here.
  if (p !== f.p) { end(false); return; }
  f.t += dt;
  p.hp = Math.max(p.hp, Math.ceil(p.maxHp * FLOOR));
  while (f.next < HUSKS.length && f.t >= HUSKS[f.next].at) {
    const h = HUSKS[f.next++], by = h.dx * TILE * p.face;
    // Against a wall there is no room on that side: it comes down on the other.
    const x = p.x + by > HALL.x0 && p.x + by < HALL.x1 ? p.x + by : Phaser.Math.Clamp(p.x - by, HALL.x0, HALL.x1);
    const e = w.classic.spawnEnemy('husk', x, HALL.floor - HUSK.drop * TILE) as Enemy;
    e.hp = e.maxHp = Math.max(1, Math.round(p.power() * HUSK.strikes));
    e.dmg *= HUSK.dmg;
    e.face = -Math.sign(x - p.x) || 1;
    f.foes.push(e);
    fx.shards(x, e.y - 30, 8, '#6a5a48', 1.3); fx.dust(x, HALL.floor, 6, 1);
    sfx('wallBreak', { vol: 0.5 });
  }
  if (f.said < 0) say(0);
  if (f.said === 0 && p.comboHits > 0) say(1);
  // Three in a row: the Combos tip has nothing left to teach.
  if (f.said === 1 && p.comboHits >= 3) { say(2); (w.save.coached ??= {}).combo = 2; }
  if (f.next < HUSKS.length) return;
  let left = 0;
  // However far he runs, they come after him: the talk waits for the last.
  for (const e of f.foes) if (!e.dying && !e.remove) { left++; e.aggro = true; }
  if (left) return;
  // The last is down: a breath, then the captain has something to say.
  say(2);
  f.quiet += dt;
  if (f.quiet > 0.9) { p.hp = p.maxHp; end(true); }
}

function end(go: boolean) {
  const f = fight!;
  if (f.said < 2) say(2);
  fight = null;
  f.done(go);
}
