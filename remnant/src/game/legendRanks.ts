// The ranks of a Legendary Power (game/legendary.ts). Learning a power is rank I; each further piece of it broken down
// deepens it, to rank III. The rank belongs to the Codex, so it reaches every piece carrying the power, worn now or
// later. Rank II is a number for all of them; rank III changes how the most-worn powers work and is a larger number
// for the rest. The numbers are read by the Phaser build's effects (remnant-phaser/src/game/legends.ts); the words are
// the menus' and the drop banner's. Kept out of legendary.ts so the first screen does not carry the words.
import { LEGENDS, codexRank, teaches } from './legendary';
import { pct } from '../core/fmt';
import type { ItemInst } from './data';
import type { SaveData } from './state';

export const ROMAN = ['', 'I', 'II', 'III'];

/** What a rank multiplies a power's damage by: rank III's larger number is for the powers it does not change. */
export const RANK_II = 1.15, RANK_III = 1.3;
/** The powers rank III changes, and how. They keep rank II's number. */
export const RANK_III_CHANGE: Record<string, string> = {
  chariot: 'The road also binds: foes who cross it move and strike at about half speed, bosses less.',
  thunder: 'Where the lightning can leap no further it bursts, staggering the foes beside it, though not a boss.',
  pillar: 'Two lesser pillars rise on either side of the first.',
  gideon: 'The swords also cut arrows and bolts out of the air.',
  brimstone: 'Each burst leaves the ground burning for a moment.',
  falling_star: 'Two lesser stars fall on either side of the blast.',
  coals: 'While Uri stands by his own coals, his Heat does not cool.',
  static_field: 'The field draws foes in to its middle.',
};
/** The powers whose ranks are not damage. */
const OWN: Record<string, [string, string]> = {
  kindled: ['His Heat cools at two fifths of its pace, not half.', 'His Heat cools at a third of its pace.'],
};
/** How fast Uri's Heat cools under the Kindled Heart, by rank. */
export const KINDLED_COOL = [0.5, 0.5, 0.4, 1 / 3];

export const rankMult = (id: string, rank: number) => (rank < 2 ? 1 : rank === 2 || RANK_III_CHANGE[id] ? RANK_II : RANK_III);

/** What a rank of a power adds to its first, in words ('' for rank I). */
export function rankText(id: string, rank: number) {
  if (rank < 2 || rank > 3) return '';
  if (OWN[id]) return OWN[id][rank - 2];
  if (rank === 3 && RANK_III_CHANGE[id]) return RANK_III_CHANGE[id];
  return `+${pct((rank === 2 ? RANK_II : RANK_III) - 1)} damage.`;
}
/** Everything the ranks held add (rank III keeps rank II's number where it changes the power). */
export function rankHeld(id: string, rank: number) {
  return rank === 3 && RANK_III_CHANGE[id] ? `${rankText(id, 2)} ${rankText(id, 3)}` : rankText(id, rank);
}
/** A power's name with its rank, once it is past the first. */
export const rankedName = (s: SaveData | null | undefined, id: string) => LEGENDS[id].name + (s && codexRank(s, id) > 1 ? ` ${ROMAN[codexRank(s, id)]}` : '');

/** What breaking this piece down would do for the Codex, in a line. */
export function teachLine(s: SaveData, it: Pick<ItemInst, 'legend' | 'taught'>) {
  const id = it.legend;
  if (!id || !LEGENDS[id]) return '';
  const to = teaches(s, it), now = codexRank(s, id);
  if (to === 1) return `Break it down to learn ${LEGENDS[id].name}.`;
  if (to) return `Break it down for rank ${ROMAN[to]}: ${rankText(id, to)}`;
  return now >= 3 ? `${LEGENDS[id].name} is at rank III, its deepest.` : 'This piece has taught the Codex all it can.';
}
