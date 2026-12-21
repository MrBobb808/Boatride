/**
 * Patterns (POLISH_PLAN §22 phase 3): what the Wilderness's runs unlock for the runs after them. A Pattern is a Psalm
 * the wells do not offer yet, or a gift a run can begin with. It is found as a scroll at the end of each land and at
 * the Morning Gate, carried, and learned at a well for manna; a scroll not learned is lost with the run. Learned
 * Patterns, and the lasting steps the wells sell (a spare Balm vial, a Strand to begin with, a second draw of
 * Psalms), are kept in `PhaserSave.wild` (optional; wildSave.ts settles it).
 */
import type { PhaserSave } from '../save';
import { PSALMS, type PsalmId } from '../psalms';
import type { WildSave } from './wildSave';

export type GiftId = 'rock' | 'quail' | 'serpent' | 'rod' | 'cloud';
export interface Gift { name: string; line: string; verse: string }
/** The gifts a run can begin with, each from Israel's wilderness (KJV, word for word). */
export const GIFTS: Record<GiftId, Gift> = {
  rock: { name: 'Water from the Rock', line: 'Each room cleared restores 15% of your health.', verse: '"thou shalt smite the rock, and there shall come water out of it" (Exodus 17:6, KJV)' },
  quail: { name: 'Quails at Even', line: 'Every foe leaves one more manna.', verse: '"at even the quails came up, and covered the camp" (Exodus 16:13, KJV)' },
  serpent: { name: 'The Serpent of Brass', line: 'The run\'s first fall is turned back: you rise with half your health.', verse: '"when he beheld the serpent of brass, he lived" (Numbers 21:9, KJV)' },
  rod: { name: 'The Rod That Budded', line: 'Strands at the wells cost a third less.', verse: '"brought forth buds, and bloomed blossoms, and yielded almonds" (Numbers 17:8, KJV)' },
  cloud: { name: 'The Pillar of a Cloud', line: 'Foes\' blows land 10% lighter.', verse: '"in a pillar of a cloud, to lead them the way" (Exodus 13:21, KJV)' },
};
export const GIFT_IDS = Object.keys(GIFTS) as GiftId[];

/** The Psalms every well offers from the first run; the rest are Patterns to find. The Watch's Psalm is the Watch's. */
export const BASE_PSALMS: PsalmId[] = ['broken_idol', 'open_gate', 'banner', 'swarm', 'furnace', 'balance'];
const PSALM_PATTERNS = PSALMS.map((p) => p.id).filter((id) => id !== 'watch' && !BASE_PSALMS.includes(id));

/** A Pattern's id: `psalm:<id>` or `gift:<id>`. */
export const PATTERNS: string[] = [...PSALM_PATTERNS.map((id) => `psalm:${id}`), ...GIFT_IDS.map((id) => `gift:${id}`)];

export function patternName(id: string) {
  const [kind, key] = id.split(':');
  if (kind === 'gift') return GIFTS[key as GiftId]?.name ?? id;
  return PSALMS.find((p) => p.id === key)?.name ?? id;
}
export function patternLine(id: string) {
  const [kind, key] = id.split(':');
  if (kind === 'gift') return `A gift to begin a run with. ${GIFTS[key as GiftId]?.line ?? ''}`;
  return `The wells offer it. ${PSALMS.find((p) => p.id === key)?.desc ?? ''}`;
}

/** The lasting steps a well sells: each its own manna price per rank, and how many ranks there are. */
export type StepId = 'vial' | 'strand' | 'reroll';
export const STEPS: Record<StepId, { name: string; line: string; prices: number[] }> = {
  vial: { name: 'A Second Jar', line: 'Every run carries a spare Balm vial.', prices: [30] },
  strand: { name: 'A Cord Begun', line: 'Every run begins with a Strand (one more each rank).', prices: [25, 40, 55] },
  reroll: { name: 'Another Lot', line: 'Each well may draw its Psalms a second time.', prices: [30] },
};
export const STEP_IDS = Object.keys(STEPS) as StepId[];

/** Learning a Pattern at a well costs this much manna. */
export const LEARN_PRICE = 12;

export function wildSave(s: PhaserSave): WildSave {
  return (s.wild ??= { learned: [], vial: 0, strand: 0, reroll: 0 });
}
export const knows = (s: PhaserSave, id: string) => !!s.wild?.learned.includes(id);
export const giftsKnown = (s: PhaserSave) => GIFT_IDS.filter((g) => knows(s, `gift:${g}`));
/** The Psalms a well can offer this hero. */
export const psalmPool = (s: PhaserSave) => PSALMS.filter((p) => p.id !== 'watch' && (BASE_PSALMS.includes(p.id) || knows(s, `psalm:${p.id}`)));
/** The Patterns still to find, leaving out any the run already carries. */
export const unknownPatterns = (s: PhaserSave, carried: readonly string[] = []) => PATTERNS.filter((id) => !knows(s, id) && !carried.includes(id));
export const stepRank = (s: PhaserSave, k: StepId) => s.wild?.[k] ?? 0;
/** The price of a step's next rank, or null once it is full. */
export const stepPrice = (s: PhaserSave, k: StepId) => STEPS[k].prices[stepRank(s, k)] ?? null;
