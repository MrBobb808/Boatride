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
  /** A ledge top this close above the feet (px), met in the air, is stepped onto. A jump's apex falls short of a loft by 18. */
  vault: 13,
  /** The rally: health a blow took can be won back by striking. It holds, then drains. */
  rallyHold: 1,
  rallyDrain: 3,
  /** Each blow landed wins back the larger of this share of its damage and this share of the hero's health. */
  rallyShare: 0.3,
  rallyMin: 0.04,
};

/** Health a blow took that striking back can win again (the pale band on the health bar). */
export class Rally {
  pool = 0;
  private hold = 0;
  private rate = 0;

  wound(lost: number) {
    if (lost <= 0) return;
    this.pool += lost;
    this.hold = SWIFT.rallyHold;
    this.rate = this.pool / SWIFT.rallyDrain;
  }

  update(dt: number) {
    if (this.pool <= 0) return;
    if (this.hold > 0) { this.hold -= dt; return; }
    this.pool = Math.max(0, this.pool - this.rate * dt);
  }

  /** A blow landed for `damage`: how much health comes back, at most `room`. */
  win(damage: number, maxHp: number, room: number) {
    if (this.pool <= 0 || room <= 0) return 0;
    const g = Math.min(this.pool, room, Math.max(maxHp * SWIFT.rallyMin, damage * SWIFT.rallyShare));
    this.pool -= g;
    return g;
  }

  clear() { this.pool = this.hold = this.rate = 0; }
}
