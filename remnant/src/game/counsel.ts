// Bosses that read a habit. A boss asks, when he is free to act, whether the hero has fallen into the one habit he
// watches for; on a yes he answers it with a move of his own. Who watches the hero, how sharp the reading is and what
// the boss says are the host build's (the Phaser build's game/counsel.ts). The original edition sets no host: every
// ask is a no, and its bosses fight as they always have.
import type { BossBase } from './bosses2';

export type Habit = 'roll' | 'range' | 'balm' | 'air' | 'repeat';

type Ask = (b: BossBase, h: Habit) => boolean;
let ask: Ask | null = null;
/** A host build that watches the hero answers here (null: nobody does). */
export function setCounsel(f: Ask | null) { ask = f; }
/** Should this boss answer that habit now? A yes spends his cooldown, so he must act on it. */
export const answers: Ask = (b, h) => ask !== null && ask(b, h);
