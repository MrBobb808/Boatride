// How far Remnant's Rest has grown, from a save's flags and the chapters finished: numbers and names only, so a host
// build's home screen can say it without loading the settlement (game/settlement.ts, which takes them from here).

/** People brought home, weighted by how many came with them. */
const SURVIVORS: [flag: string, people: number][] = [
  ['tobiah_saved', 1], ['captives_freed', 3], ['ch5_writing', 1], ['ch6_storm_done', 1],
  ['ch7_rescued', 2], ['ch8_rescued', 2], ['ch9_rescued', 2], ['ch10_rescued', 1], ['ch11_rescued', 1], ['ch12_rescued', 1], ['ch13_rescued', 3],
];
/** Score needed for each tier: roughly Ch I, II, IV, VI and VIII with their rescues. */
export const TIER_AT = [0, 3, 8, 12, 18];
export const TIER_NAME = ['A Camp of Tents', 'A Hamlet', 'A Village', 'A Town of the Remnant', 'A Town at Festival'];

export function scoreOf(flags: Record<string, unknown>, chaptersDone: number) {
  let n = chaptersDone;
  for (const [f, people] of SURVIVORS) if (flags[f]) n += people;
  return n;
}
export function tierAt(score: number) {
  let t = 0;
  for (let i = 0; i < TIER_AT.length; i++) if (score >= TIER_AT[i]) t = i;
  return t;
}
