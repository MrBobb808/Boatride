// Hero lines: a rolled line on a piece of gear that only one hero's kit reads, beside its ordinary stat lines. The
// Phaser build rolls them on drops for Tirzah, Uri and Barak (remnant-phaser/src/game/gearPerks.ts) and its kits read
// them; the original edition never rolls one, and a line no table knows is simply not shown.
import type { ItemInst } from './data';

export type PerkHero = 'tirzah' | 'uri' | 'barak';
export interface GearPerk { hero: PerkHero; name: string; desc: string; color: string }

export const PERKS: Record<string, GearPerk> = {
  keen: { hero: 'tirzah', name: 'Keen', desc: 'Tirzah only: her piercing shots pass through one more foe for each such piece.', color: '#a6efdc' },
  banked: { hero: 'uri', name: 'Banked', desc: 'Uri only: his Heat cools a fifth slower for each such piece (two at most).', color: '#ff9a50' },
  forked: { hero: 'barak', name: 'Forked', desc: 'Barak only: Chain Lightning leaps to one more foe for each such piece (two at most).', color: '#8fdcff' },
};

export const perkOf = (it: ItemInst): GearPerk | undefined => (it.perk ? PERKS[it.perk] : undefined);
