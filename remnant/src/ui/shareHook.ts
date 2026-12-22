// The hook a host build sets to share a run's result (the button is share.ts), apart so the first screen can set it
// without loading the menus' parts.
export interface ShareResult {
  /** The mode's name, e.g. "The Trial of the Remnant". */
  mode: string;
  /** The big number and what it counts, e.g. "31" and "ROUNDS". */
  big: string; unit: string;
  /** Smaller facts: [label, value]. */
  lines: [string, string][];
  /** The rules of a seeded run (the daily's modifiers), if any. */
  rules?: string;
}
export const shareHook: { share: ((r: ShareResult) => Promise<string>) | null } = { share: null };
