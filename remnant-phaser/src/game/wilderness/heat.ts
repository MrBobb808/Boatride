/**
 * The Refiner's Fire in the Wilderness (POLISH_PLAN §22 phase 4): five heats, each adding its condition to the ones
 * below it. A heat opens once the one below it has been passed (the Morning Gate fallen under it); the first pass at
 * each pays silver, and heats 1, 3 and 5 a cape. The best heat passed is `PhaserSave.wild.heat`.
 */
import { int } from '../../../../remnant/src/core/fmt';
import type { PhaserSave } from '../save';
import { wildSave } from './patterns';
import { CAPES } from '../../../../remnant/src/game/valor';

export interface Heat { name: string; line: string; hp: number; dmg: number }
export const HEATS: Heat[] = [
  { name: 'Tried Metal', line: 'Foes have 40% more health.', hp: 1.4, dmg: 1 },
  { name: 'Hotter Coals', line: 'Their blows land 30% harder.', hp: 1, dmg: 1.3 },
  { name: 'Fasting', line: 'The wells restore no Balm, and the spare vial is sealed.', hp: 1, dmg: 1 },
  { name: 'Seven Times Hotter', line: 'A further 30% health and 20% harder blows.', hp: 1.3, dmg: 1.2 },
  { name: 'The Furnace', line: 'The wells heal only half, and the gate\'s boss stands a quarter stronger.', hp: 1, dmg: 1 },
];
export const MAX_WILD_HEAT = HEATS.length;
/** The capes the first passes pay (valor.ts CAPES). */
export const HEAT_CAPES: Record<number, string> = { 1: 'wild_sand', 3: 'wild_pillar', 5: 'wild_refined' };

/** Foes' health and blows under a heat: every condition up to it, multiplied. */
export function heatMult(h: number) {
  let hp = 1, dmg = 1;
  for (let i = 0; i < Math.min(h, MAX_WILD_HEAT); i++) { hp *= HEATS[i].hp; dmg *= HEATS[i].dmg; }
  return { hp, dmg };
}
export const fasting = (h: number) => h >= 3;
export const furnace = (h: number) => h >= 5;
export const sealedHeat = (s: PhaserSave) => Math.max(0, Math.min(MAX_WILD_HEAT, Math.floor(Number(s.wild?.heat) || 0)));
/** The highest heat a run may be begun under. */
export const openHeat = (s: PhaserSave) => Math.min(MAX_WILD_HEAT, sealedHeat(s) + 1);

/** The gate fell under heat `h`: keep it, and pay each heat passed for the first time. Returns what was paid. */
export function sealHeat(s: PhaserSave, h: number): string[] {
  const before = sealedHeat(s), gifts: string[] = [];
  if (h <= before) return gifts;
  wildSave(s).heat = h;
  for (let t = before + 1; t <= h; t++) {
    const silver = 300 * t;
    s.silver += silver;
    gifts.push(`${int(silver)} silver`);
    const cape = HEAT_CAPES[t];
    if (cape) { const st = (s.store ??= {}); if (!(st.capes ??= []).includes(cape)) st.capes.push(cape); gifts.push(`the cape ${CAPES[cape]?.name ?? cape} (worn from Valor)`); }
  }
  return gifts;
}
