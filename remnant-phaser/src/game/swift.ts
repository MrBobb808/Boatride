/**
 * Swift (POLISH_PLAN §22 phase 1): the numbers behind a faster hero, for every hero and every mode.
 * Top speed and jump height are left alone (the Chapter I pilot's ledges are measured against them);
 * what changes is how soon he gets there, how freely he rolls, and how a blow can be answered.
 */
export const SWIFT = {
  /** Run acceleration on the ground and in the air (px/s²): full run in about a twentieth of a second. */
  groundAccel: 4500,
  airAccel: 2600,
  /** A roll can be rolled again this long after it began. */
  rollCd: 0.2,
  /**
   * The honest roll: a roll begun within `rollChain` s of the last one ending is a chained roll, safe only for its
   * first `rollSafe[1]` s, and a third in a row for `rollSafe[2]`, so mashing Dodge leaves frames a blow can land in.
   * The first roll keeps its whole window. Settings → Accessibility → Forgiving rolls keeps every roll whole.
   */
  rollSafe: [0.28, 0.12, 0.06] as readonly number[],
  rollChain: 0.6,
  /** A ledge top this close above the feet (px), met in the air, is stepped onto. A jump's apex falls short of a loft by 18. */
  vault: 13,
  /** The rally: health a blow took can be won back by striking. It holds, then drains. */
  rallyHold: 1,
  rallyDrain: 3,
  /** Each blow landed wins back the larger of this share of its damage and this share of the hero's health. */
  rallyShare: 0.3,
  rallyMin: 0.04,
};

/**
 * The Close Call: a roll (or a dash that stands for one) whose untouchable frames meet a foe's blow. A short slow-down
 * (none with Reduce motion or Screen shake off), the Rally band refilled, and the next blow within `window` seconds
 * lands `counter` times harder. One per `cd` seconds, so a blow that lingers over the roll counts once.
 */
export const CLOSE_CALL = { slow: 0.25, scale: 0.4, window: 0.8, counter: 1.5, cd: 0.6 };

/** How many rolls (or Flame Dashes, or Lightning Steps) in a row, and how safe the next one is. */
export class RollChain {
  /** 0 for a fresh roll, 1 for the second in a row, 2 for the third and on. */
  n = 0;
  /** Time since the last roll really ended (held at 0 while one lasts, so a roll cut short counts from its cut). */
  idle = 99;

  /** `rolling`: a roll, Flame Dash or Lightning Step is under way this frame (Player.rolling). */
  update(dt: number, rolling = false) { this.idle = rolling ? 0 : this.idle + dt; }

  /** A roll begins: how long it is untouchable, `full` when fresh (or forgiving). */
  begin(full: number, forgiving = false) {
    this.n = this.idle < SWIFT.rollChain ? Math.min(this.n + 1, SWIFT.rollSafe.length - 1) : 0;
    this.idle = 0;
    return forgiving || this.n === 0 ? full : Math.min(full, SWIFT.rollSafe[this.n]);
  }
}

/** Health a blow took that striking back can win again (the pale band on the health bar). */
export class Rally {
  pool = 0;
  /** The band as it stood before draining (what a Close Call refills it to). */
  private full = 0;
  private hold = 0;
  private rate = 0;

  wound(lost: number) {
    if (lost <= 0) return;
    this.pool += lost;
    this.full = this.pool;
    this.hold = SWIFT.rallyHold;
    this.rate = this.pool / SWIFT.rallyDrain;
  }

  update(dt: number) {
    if (this.pool <= 0) return;
    if (this.hold > 0) { this.hold -= dt; return; }
    this.pool = Math.max(0, this.pool - this.rate * dt);
    // Drained away entirely, it is gone: a later Close Call does not bring back an old wound.
    if (this.pool <= 0) this.full = 0;
  }

  /** A blow landed for `damage`: how much health comes back, at most `room`. `k` is the style rank's pay. */
  win(damage: number, maxHp: number, room: number, k = 1) {
    if (this.pool <= 0 || room <= 0) return 0;
    const g = Math.min(this.pool, room, Math.max(maxHp * SWIFT.rallyMin, damage * SWIFT.rallyShare) * k);
    this.pool -= g;
    this.full = Math.max(0, this.full - g);
    return g;
  }

  /** A Close Call: what has drained of the band still showing comes back, and it holds again. */
  refill() {
    if (this.full <= 0) return;
    this.pool = this.full;
    this.hold = SWIFT.rallyHold;
    this.rate = this.pool / SWIFT.rallyDrain;
  }

  clear() { this.pool = this.full = this.hold = this.rate = 0; }
}
