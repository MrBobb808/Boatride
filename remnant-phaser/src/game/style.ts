// Variety earns style; repetition, idling and taking damage lose momentum.
export type CombatStyle = 'vanguard' | 'wraith' | 'sentinel';
export type PlayableHero = 'elior' | 'tirzah' | 'uri' | 'barak';
/** Heroes, and the figures drawn from the same rig (Uri's orc shaman). */
export type RigHero = Exclude<PlayableHero, 'barak'> | 'shaman';
export const STYLE_NAMES = { vanguard: 'Vanguard', wraith: 'Wraith', sentinel: 'Sentinel' } as const;
export const STYLE_HELP = { vanguard: 'Jump-cancel a confirmed hit to extend an aerial combo.', wraith: 'Quicker evasive slides with the same travel and cooldown.', sentinel: 'Stronger guard and a longer perfect-parry riposte window.' };
export const RANKS = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'] as const;
const THRESHOLDS = [0, 15, 40, 75, 120, 180, 250];
/**
 * What a rank pays (POLISH_PLAN §22, "style that pays"): each rank above D wins back this much more of the Rally per
 * blow landed and fills the form's gauge this much faster. Small, and capped at SSS (×1.6 and ×1.36).
 */
export const STYLE_PAY = { rally: 0.1, gauge: 0.06 };
export const rallyPay = (rank: number) => 1 + STYLE_PAY.rally * Math.max(0, Math.min(6, rank));
export const gaugePay = (rank: number) => 1 + STYLE_PAY.gauge * Math.max(0, Math.min(6, rank));
export class StyleMeter {
  score = 0;
  /** The best rank since it was last set (the Wilderness grades each room by it). */
  peak = 0;
  private quiet = 0;
  private recent: string[] = [];
  get rank() { let n = 0; while (n < 6 && this.score >= THRESHOLDS[n + 1]) n++; return n; }
  hit(move: string, air = false) {
    let repeats = 0;
    for (const old of this.recent) if (old === move) repeats++;
    this.score = Math.min(310, this.score + (air ? 16 : 12) / (1 + repeats * 2));
    this.recent.push(move); if (this.recent.length > 6) this.recent.shift();
    this.quiet = 0;
    this.peak = Math.max(this.peak, this.rank);
  }
  update(dt: number) { this.quiet += dt; if (this.quiet > 2) this.score = Math.max(0, this.score - dt * 14); if (!this.score) this.recent.length = 0; }
  hurt() { this.score *= 0.5; this.quiet = 0; }
}
