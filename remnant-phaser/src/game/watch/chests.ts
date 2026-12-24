// Opening one of the Watch's chests (their odds and pity are in daily.ts). Apart from the days because it needs the wall's
// numbers, which load with the Watch and not with the home screen.
import * as D from './defs';
import { CHEST, ODDS, PITY_EPIC, PITY_RARE, type ChestPrize, type Rarity } from './daily';
import type { ShadowId } from './shadows';

/** Open one chest. `rnd` is 0–1 (Math.random in play; fixed in tests). The species of essence comes from `pickShadow`. */
export function openChest(w: D.WatchSave, rnd: number, pickShadow: (r: number) => ShadowId): ChestPrize | null {
  const d = w.daily;
  if (!d || d.chests <= 0) return null;
  d.chests--;
  let acc = 0, rarity: Rarity = 'common';
  for (const [r, p] of ODDS) { acc += p; if (rnd < acc) { rarity = r; break; } }
  // The pity: the opens since the last rare (epic) or better guarantee one when they reach the count.
  if (d.sinceEpic + 1 >= PITY_EPIC && (rarity === 'common' || rarity === 'rare')) rarity = 'epic';
  else if (d.sinceRare + 1 >= PITY_RARE && rarity === 'common') rarity = 'rare';
  d.sinceRare = rarity === 'common' ? d.sinceRare + 1 : 0;
  d.sinceEpic = rarity === 'common' || rarity === 'rare' ? d.sinceEpic + 1 : 0;
  const pay = CHEST[rarity], st = D.watchStats(w);
  const coins = Math.floor(D.foeCoins(Math.max(1, w.best)) * D.KILLS_PER_STAGE * pay.stages * st.coinMult);
  const essence: [ShadowId, number] | null = pay.essence ? [pickShadow((rnd * 7.31) % 1), pay.essence] : null;
  w.coins += coins;
  if (essence) (w.essence ??= {})[essence[0]] = (w.essence[essence[0]] ?? 0) + essence[1];
  w.seals += pay.seals;
  return { rarity, coins, essence, seals: pay.seals };
}
