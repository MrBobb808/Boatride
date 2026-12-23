// The transformations as data (POLISH_PLAN §16, §26). Every hero has a second form, from the full gauge, and a third,
// from the second: Elior's awakens in the King of the North's fight (awakening.ts), the others' the first time their
// second form runs out with a foe still standing (classic/hero.ts wake). Data only.
import type { PlayableHero } from './style';

export type FormKey = 'mantle' | 'wings' | 'fusion' | 'beast' | 'unshorn' | 'sun' | 'flame' | 'risen';
export const SECOND: Record<PlayableHero, FormKey> = { elior: 'mantle', tirzah: 'wings', uri: 'fusion', barak: 'beast' };
export const THIRD_KEY: Record<PlayableHero, FormKey> = { elior: 'unshorn', tirzah: 'sun', uri: 'flame', barak: 'risen' };
/** The hero's own level from which the third form can awaken. */
export const THIRD_LEVEL = 40;

export interface ThirdForm {
  name: string;
  /** Kept in the save's flags once it has awakened. */
  flag: string;
  /** Under the name as it is taken up, after the seconds. */
  sub: string;
  desc: string;
  /** How to come by it, said to a player who presses Transform in the second form before then. */
  hint: string;
  /** The awakening's words, King James Version. */
  verse: string; ref: string;
  color: string; pale: string;
}
const waits = (name: string, second: string) => `A third form waits for ${name}: fight on until ${second} (level ${THIRD_LEVEL}).`;
export const THIRD: Record<PlayableHero, ThirdForm> = {
  elior: { name: 'The Unshorn', flag: 'unshorn', sub: 'bare hands: every blow lands with its full weight', desc: 'Bare hands, and every blow lands with its full weight.',
    hint: "A third form waits for Elior: it awakens in the King of the North's fight (Chapter XII).", verse: '', ref: '', color: '#ff5a2a', pale: '#fff1c4' },
  tirzah: { name: 'Clear as the Sun', flag: 'third_tirzah', sub: 'two darts of sunlight follow every arrow she looses', desc: 'All the Wings do, and two darts of sunlight follow every arrow to foes near her.',
    hint: waits('Tirzah', 'the Wings run out on their own'), verse: '…clear as the sun, and terrible as an army with banners?', ref: 'Song of Solomon 6:10', color: '#ffc83a', pale: '#fff7d8' },
  uri: { name: 'The Flaming Fire', flag: 'third_uri', sub: 'his Heat rises by itself, three fireballs a strike, and his dash bursts at both ends', desc: 'All the Fusion does. His Heat rises by itself, each strike is three fireballs, and his dash bursts where it begins and ends.',
    hint: waits('Uri', 'the Fusion burns out on its own'), verse: 'Who maketh his angels spirits; his ministers a flaming fire:', ref: 'Psalm 104:4', color: '#ff5a5a', pale: '#fff0dc' },
  barak: { name: 'The Risen Storm', flag: 'third_barak', sub: 'every blow calls a bolt out of the sky', desc: 'All the Beast does, faster still, and his blows call bolts out of the sky onto the foe they strike.',
    hint: waits('Barak', 'the Beast runs out on its own'), verse: 'arise, Barak, and lead thy captivity captive, thou son of Abinoam.', ref: 'Judges 5:12', color: '#cfe0f2', pale: '#ffffff' },
};
/** Each form's light: on the room, behind the hero, along his outline. */
export const FORM_LIGHT: Record<FormKey, { room: string; light: number; glow: number; ghost: number }> = {
  mantle: { room: '#b98cff', light: 0xa04bf5, glow: 0xa34bdf, ghost: 0xb45cff },
  wings: { room: '#ffe6a8', light: 0xffc96a, glow: 0xffd27a, ghost: 0xffe6a8 },
  fusion: { room: '#ff9a50', light: 0xff7a2a, glow: 0xff8a3a, ghost: 0xff8a3a },
  beast: { room: '#8fd8ff', light: 0x5fc8ff, glow: 0x6fd8ff, ghost: 0x6fd8ff },
  unshorn: { room: '#ffb066', light: 0xff6a2a, glow: 0xff6a2a, ghost: 0xff6a2a },
  sun: { room: '#fff0b8', light: 0xffd24a, glow: 0xffe07a, ghost: 0xffd76a },
  flame: { room: '#ffc0a0', light: 0xff5a4a, glow: 0xff9a7a, ghost: 0xff6a5a },
  risen: { room: '#a4b6cc', light: 0x6f86a6, glow: 0xb4c8e0, ghost: 0x9fb0c8 },
};
