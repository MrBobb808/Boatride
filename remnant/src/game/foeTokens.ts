// Attack tokens: only a few foes wind up or strike at the hero at once, and the rest hold their swing and keep a
// short distance, so a room of nine reads as a duel with pressure behind it. A foe takes a token when it is ready
// to attack (its attackCd has run out) and gives it back when its swing is over (the cooldown starts again), when
// it is staggered or falls, or when it has not begun a swing a moment after taking it. A foe that finds the tokens
// gone waits (its cooldown is held a little longer); a nearer one can take a token from a farther one that has not
// begun. Ranged foes count. Bosses and their adds are exempt (no tokens while a boss fight is on), and so is a foe
// set on an Echo rather than the hero. The game/enemies.ts base runs it; this module only keeps the pool.

import { G } from './ctx';
import { settings } from '../core/settings';

/** What the pool needs to know of a foe (game/enemies.ts Enemy). */
export interface TokenFoe {
  x: number;
  y: number;
  attackCd: number;
  dying: boolean;
  remove: boolean;
  waiting: boolean;
  /** When it last updated (G.time): a foe left behind in another room is purged. */
  tokenSeen: number;
  /** How long it has held its token, and whether it has begun its swing since taking it. */
  tokenT: number;
  tokenBegun: boolean;
}

export const foeTokens = {
  held: new Set<TokenFoe>(),
  /** Set by a host build whose bosses the shared world does not know (the Phaser build's native bosses). */
  exempt: (): boolean => !!G.world?.bossActive,
  /** The most tokens ever held at once, and how many times a foe was made to wait (for the checks). */
  peak: 0,
  waits: 0,
};

/** Three foes at once; two on Normal. */
export function tokenCap() {
  return settings.bossDifficulty === 'normal' ? 2 : 3;
}

/** A foe ready to attack asks for a token: true when it may begin its swing. */
export function askToken(f: TokenFoe): boolean {
  const pool = foeTokens.held;
  if (pool.has(f)) return true;
  for (const o of pool) if (o.dying || o.remove || G.time - o.tokenSeen > 0.5) pool.delete(o);
  if (pool.size >= tokenCap()) {
    // A nearer foe takes the token of a farther one still walking up.
    const p = G.world.player, d = Math.abs(f.x - p.x);
    let far: TokenFoe | null = null, fd = d + 40;
    for (const o of pool) if (!o.tokenBegun) { const od = Math.abs(o.x - p.x); if (od > fd) { fd = od; far = o; } }
    if (!far) { wait(f); return false; }
    giveBack(far);
    wait(far);
  }
  pool.add(f);
  f.tokenT = 0;
  f.tokenBegun = false;
  f.waiting = false;
  if (pool.size > foeTokens.peak) foeTokens.peak = pool.size;
  return true;
}

/** Hold its swing a little longer. */
function wait(f: TokenFoe) {
  f.attackCd = Math.max(f.attackCd, 0.2 + Math.random() * 0.25);
  f.waiting = true;
  foeTokens.waits++;
}

export function giveBack(f: TokenFoe) {
  foeTokens.held.delete(f);
}

/** Everyone gives theirs back (a room is left, a boss fight begins). */
export function clearTokens() {
  foeTokens.held.clear();
}
