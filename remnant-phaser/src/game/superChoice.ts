// Which super each hero spends the full gauge on: four ultimates of his own (game/ultimates.ts), one for each way the
// stick is held, and the older ones, kept for whoever prefers them. Super is the one chosen. Data only: the save imports this.
import type { PlayableHero } from './style';
import type { PhaserSave } from './save';
import type { FormKey } from './forms';

export const ULTIMATE_IDS = ['sun', 'army', 'stone', 'waters', 'stars', 'arrow', 'eagles', 'moon', 'seven', 'chariot', 'mountain', 'coals', 'lightnings', 'thunder', 'earth', 'lion',
  'valley', 'pillars', 'feathers', 'banners', 'pillar', 'bones', 'wolves', 'arise'] as const;
export type UltimateId = (typeof ULTIMATE_IDS)[number];
export type SuperChoice = UltimateId | 'rally' | 'tempest' | 'dawnfall' | 'renewal' | 'skybreaker';

/** How the stick is held as Super is pressed. */
export type SuperWay = 'still' | 'down' | 'up' | 'side';
const WAYS: readonly SuperWay[] = ['still', 'down', 'up', 'side'];
/** Each hero's four, in the order of WAYS. */
export const ULTIMATES_OF: Record<PlayableHero, readonly [UltimateId, UltimateId, UltimateId, UltimateId]> = {
  elior: ['sun', 'army', 'stone', 'waters'], tirzah: ['stars', 'arrow', 'eagles', 'moon'],
  uri: ['seven', 'chariot', 'mountain', 'coals'], barak: ['lightnings', 'thunder', 'earth', 'lion'],
};
/** Transformed, Super alone is the form's own, whatever is on the button; the ways the stick is held keep the hero's. */
export const FORM_ULTIMATE: Record<FormKey, UltimateId> = {
  mantle: 'valley', unshorn: 'pillars', wings: 'feathers', sun: 'banners', fusion: 'pillar', flame: 'bones', beast: 'wolves', risen: 'arise',
};
const SHARED = ['rally', 'tempest', 'dawnfall', 'renewal'] as const;
/** Everything a hero can put on the button. */
export const supersOf = (hero: PlayableHero): readonly SuperChoice[] => [...ULTIMATES_OF[hero], ...(hero === 'barak' ? ['skybreaker'] as const : SHARED)];
export const isUltimate = (id: string): id is UltimateId => (ULTIMATE_IDS as readonly string[]).includes(id);

export function superOf(s: PhaserSave, hero: PlayableHero): SuperChoice {
  const id = s.supers?.[hero];
  return id && supersOf(hero).includes(id) ? id : ULTIMATES_OF[hero][0];
}
/** What each way of holding the stick gives. An ultimate moved onto the button trades places with the one that was there;
 *  an older super takes the button, standing or running, and the ultimate it displaced goes to Down. */
export function superWays(s: PhaserSave, hero: PlayableHero): Record<SuperWay, SuperChoice> {
  const all = ULTIMATES_OF[hero], on = superOf(s, hero), at = (all as readonly SuperChoice[]).indexOf(on);
  const give = (way: SuperWay, i: number): SuperChoice => (way === 'still' || (at < 0 && way === 'side') ? on : i === at || (at < 0 && way === 'down') ? all[0] : all[i]);
  return Object.fromEntries(WAYS.map((w, i) => [w, give(w, i)])) as Record<SuperWay, SuperChoice>;
}
/** The way that gives this one, if any does. */
export const wayOf = (s: PhaserSave, hero: PlayableHero, id: SuperChoice): SuperWay | null => { const w = superWays(s, hero); return WAYS.find((k) => w[k] === id) ?? null; };

export function settleSupers(s: PhaserSave) {
  const v = s.supers as unknown;
  if (v === undefined) return;
  if (!v || typeof v !== 'object' || Array.isArray(v)) { delete s.supers; return; }
  const all = v as Record<string, SuperChoice>;
  for (const k of Object.keys(all)) if (!(k in ULTIMATES_OF) || !supersOf(k as PlayableHero).includes(all[k])) delete all[k];
}
