// Gifts: at the sixth and the twelfth level of a run the card offers three of these in place of the usual three. Each is had
// once, and changes how the run is played rather than how hard it hits. What each does is where it happens (scenes/Horde.ts
// and weapons.ts); this is the table, and the two that keep count.
export type GiftId = 'trumpets' | 'lamp' | 'two' | 'firstfruits' | 'gleaning' | 'still';
export const GIFTS: Record<GiftId, { name: string; icon: string; desc: string }> = {
  trumpets: { name: 'Trumpets', icon: 'horn', desc: 'Every tenth volley throws back all who stand near' },
  lamp: { name: 'A Lamp to the Feet', icon: 'lamp', desc: 'Your dash leaves burning ground' },
  two: { name: 'Two Are Better', icon: 'switch', desc: 'Switch heroes in half the time, and tag for longer' },
  firstfruits: { name: 'Firstfruits', icon: 'star', desc: 'The first blow on any foe is doubled' },
  gleaning: { name: 'Gleaning', icon: 'manna', desc: '25 gems within four seconds heal you' },
  still: { name: 'Stand Still', icon: 'shield', desc: 'Half a second unmoving: +30% damage and area until you move' },
};
export const GIFT_IDS = Object.keys(GIFTS) as GiftId[];
/** The levels that bring one, and how many a run can hold. */
export const GIFT_LEVELS = [6, 12], GIFTS_MOST = 2;
export const TRUMPET = { every: 10, r: 90, v: 420 }, LAMP = { sec: 2.5, r: 24, dmg: 6 }, TWO = { cd: 0.5, tag: 1 }, STILL = { after: 0.5, more: 1.3 };
const GLEAN = { gems: 25, sec: 4 };
export const GLEAN_HEAL = 0.04;

/** The last gems' times, so a gathering is known as it is done; no allocation. */
export class Gleaner {
  private at = new Float32Array(GLEAN.gems).fill(-99);
  private i = 0;
  /** A gem at `now`: true when it is the twenty-fifth within four seconds, which are then spent. */
  gem(now: number) {
    this.at[this.i] = now; this.i = (this.i + 1) % GLEAN.gems;
    if (now - this.at[this.i] > GLEAN.sec) return false;
    this.at.fill(-99); return true;
  }
  clear() { this.at.fill(-99); this.i = 0; }
}
