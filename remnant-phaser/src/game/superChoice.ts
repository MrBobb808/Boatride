// Which super each hero spends the full gauge on: two ultimates of his own (game/ultimates.ts) and the older ones, kept
// for whoever prefers them. Super is the one chosen, Down + Super the other ultimate. Data only: the save imports this.
import type { PlayableHero } from './style';
import type { PhaserSave } from './save';

export const ULTIMATE_IDS = ['sun', 'army', 'stars', 'arrow', 'seven', 'chariot', 'lightnings', 'thunder'] as const;
export type UltimateId = (typeof ULTIMATE_IDS)[number];
export type SuperChoice = UltimateId | 'rally' | 'tempest' | 'dawnfall' | 'renewal' | 'skybreaker';

export const ULTIMATES_OF: Record<PlayableHero, readonly [UltimateId, UltimateId]> = {
  elior: ['sun', 'army'], tirzah: ['stars', 'arrow'], uri: ['seven', 'chariot'], barak: ['lightnings', 'thunder'],
};
const SHARED = ['rally', 'tempest', 'dawnfall', 'renewal'] as const;
/** Everything a hero can put on the button. */
export const supersOf = (hero: PlayableHero): readonly SuperChoice[] => [...ULTIMATES_OF[hero], ...(hero === 'barak' ? ['skybreaker'] as const : SHARED)];
export const isUltimate = (id: string): id is UltimateId => (ULTIMATE_IDS as readonly string[]).includes(id);

export function superOf(s: PhaserSave, hero: PlayableHero): SuperChoice {
  const id = s.supers?.[hero];
  return id && supersOf(hero).includes(id) ? id : ULTIMATES_OF[hero][0];
}
/** Down + Super: his first ultimate that is not on the button. */
export const otherSuper = (s: PhaserSave, hero: PlayableHero): UltimateId => ULTIMATES_OF[hero].find((id) => id !== superOf(s, hero))!;

export function settleSupers(s: PhaserSave) {
  const v = s.supers as unknown;
  if (v === undefined) return;
  if (!v || typeof v !== 'object' || Array.isArray(v)) { delete s.supers; return; }
  const all = v as Record<string, SuperChoice>;
  for (const k of Object.keys(all)) if (!(k in ULTIMATES_OF) || !supersOf(k as PlayableHero).includes(all[k])) delete all[k];
}
