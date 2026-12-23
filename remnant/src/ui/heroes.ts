// The heroes the menus know: Elior from this shared code, others from a host build (the Phaser build's Tirzah, Uri and
// Barak). One set of hero pages (heroPages.ts) draws them all, and the pack, the stalls and the gear lists ask here who
// wears what.
import type { ItemInst, Slot } from '../game/data';
import { ITEMS } from '../game/data';
import { ELIOR } from './eliorHero';
import type { HeroDef } from './heroPages';

export const HEROES: HeroDef[] = [ELIOR];
/** A host build adds a hero: one Character, Equipment, Skills, Abilities and Moves page draws them all. */
export function addHero(def: HeroDef) { if (!HEROES.some((x) => x.id === def.id)) HEROES.push(def); }
let inPlay: () => string = () => 'elior';
/** Who is being played (the Phaser build's four): the menu opens on that hero. */
export function setHeroInPlay(fn: () => string) { inPlay = fn; }
export const heroInPlay = (): HeroDef => HEROES.find((x) => x.id === inPlay()) ?? ELIOR;
/** Something waits for a hero: a stat point, or a skill that can be learned. */
export const waits = (H: HeroDef) => H.self().statPoints >= 1 || H.nodes.some((n) => H.can(n.id));
/** The hero who wears a piece. */
export const wearerOf = (uid: string) => HEROES.find((H) => Object.values(H.worn()).includes(uid)) ?? null;
/** The hero in play, if a piece is of his kind, or else the first whose kind it is: whose numbers to set it against. */
export function fitsOn(it: Pick<ItemInst, 'id'>) {
  const slot = ITEMS[it.id].slot as Slot, now = heroInPlay();
  return now.slots.includes(slot) ? now : HEROES.find((H) => H.slots.includes(slot)) ?? null;
}
