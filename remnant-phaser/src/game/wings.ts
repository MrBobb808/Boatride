// The Bearing Wings (this build only): a third jump for every hero, lent at the door of Chapter XIV and kept.
//
// One more leap in the air after the Eagle Plume's, with a look and a sound of its own (wingsFx.ts). It is given on
// entering any room of the chapter, and to any journey that has already been there, in this cycle or an earlier one;
// New Game+ carries it with the key items. A hero without the Plume has the wings' leap in its place, so nobody comes to
// the chapter with one jump. The rooms never ask for it: ch14-walls.mjs walks them on a plain jump.
// Kept light: main.ts reads it before the first screen.
import { ITEMS, LORE } from '../../../remnant/src/game/data';
import { CH14_ROOM_IDS } from '../../../remnant/src/game/rooms14';
import type { PhaserSave } from './save';

export const WINGS = 'bearing_wings';
/** Its scripture's card in the Journal; the save remembers by it (New Game+ keeps the lore) that the gift was shown. */
export const WINGS_LORE = 'deu3211';
const VERSE = 'As an eagle stirreth up her nest, fluttereth over her young, spreadeth abroad her wings, taketh them, beareth them on her wings';
const REF = 'Deuteronomy 32:11 (KJV)';

export function registerWings() {
  ITEMS[WINGS] = { id: WINGS, name: 'Bearing Wings', slot: 'key', rarity: 4, icon: 'eagle', value: 0, desc: 'One more jump in mid-air, after the Eagle Plume\'s. Every hero has it.', lore: `"${VERSE}" (Deuteronomy 32:11)` } as (typeof ITEMS)[string];
  LORE[WINGS_LORE] = { id: WINGS_LORE, title: 'The Bearing Wings', ref: REF, text: VERSE, note: 'Given to all four in the hills of the unwalled villages, before the host came up like a cloud.' } as (typeof LORE)[string];
}

export const hasWings = (s: PhaserSave) => s.keyItems.includes(WINGS);

/** Has this journey been to Chapter XIV, in this cycle or before it? Its opening's scripture outlasts New Game+. */
export const beenToXIV = (s: PhaserSave) => !!s.flags.ch14_intro || !!s.flags.ch14_done || s.lore.includes('ezk382') || !!s.visited?.some((id) => CH14_ROOM_IDS.has(id));

/** Lend them as a room opens, if it is time. True when they were given now. */
export function lendWings(s: PhaserSave, room: string) {
  if (hasWings(s) || !(CH14_ROOM_IDS.has(room) || beenToXIV(s))) return false;
  s.keyItems.push(WINGS);
  return true;
}
