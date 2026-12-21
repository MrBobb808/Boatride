/**
 * The Wilderness's lasting record (`PhaserSave.wild`, optional): the Patterns learned and the ranks of the wells'
 * lasting steps (game/wilderness/patterns.ts). Kept apart from the Patterns' tables so the save's loader, which the
 * home screen needs, stays light.
 */
import type { PhaserSave } from '../save';

export interface WildSave {
  learned: string[]; vial: number; strand: number; reroll: number;
  /** The best heat the Morning Gate has fallen under (heat.ts). */
  heat?: number;
}
/** Each lasting step's ranks (patterns.ts gives one price per rank). */
export const STEP_MAX = { vial: 1, strand: 3, reroll: 1 } as const;

/** Repair, never refuse: anything that is not a Pattern's id is dropped and ranks are kept within their steps. */
export function settleWild(s: PhaserSave) {
  const w = s.wild as Partial<WildSave> | undefined | null;
  if (w === undefined) return;
  if (!w || typeof w !== 'object') { delete s.wild; return; }
  w.learned = Array.isArray(w.learned) ? [...new Set(w.learned.filter((id) => typeof id === 'string' && /^(psalm|gift):[a-z_]+$/.test(id)))] : [];
  for (const k of Object.keys(STEP_MAX) as (keyof typeof STEP_MAX)[]) {
    const v = Number(w[k]);
    w[k] = Number.isFinite(v) ? Math.max(0, Math.min(STEP_MAX[k], Math.floor(v))) : 0;
  }
  if (w.heat !== undefined) { const h = Math.floor(Number(w.heat)); if (Number.isFinite(h) && h > 0) w.heat = Math.min(5, h); else delete w.heat; }
}
