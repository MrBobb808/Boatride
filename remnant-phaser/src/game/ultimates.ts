// An ultimate (POLISH_PLAN §23): the full gauge, a dash in, one blow, the hero's film (ultimateFilm.ts) with the foe he
// struck drawn into it, and then the weight of it all lands in the world at once. Each hero has four: Super
// alone, and with Down, Up or Forward held (superChoice.ts); transformed, Super alone is the form's own (POLISH_PLAN §26). Without a foe in sight nothing is spent; without its film (still on its way, or films
// off in Settings) the blow lands by itself.
import { G } from '../classic/shim/ctx';
import { sfx } from '../classic/shim/audio';
import { settings } from '../classic/shim/settings';
import { fx } from '../../../remnant/src/render/fx';
import { haptic } from '../../../remnant/src/core/haptics';
import type { Entity } from '../../../remnant/src/game/entity';
import type { Player as OriginalPlayer } from '../../../remnant/src/game/player';
import type { HeroPowers } from '../classic/hero';
import type { World } from '../scenes/World';
import { ULTIMATE } from './ultimateData';
import { SECOND, THIRD, THIRD_KEY } from './forms';
import { FORM_ULTIMATE, isUltimate, superWays, type UltimateId } from './superChoice';
import { FilmShow, calmMotion, filmLog, filmReady, filmWaiting, filmsOff, warmFilms } from './ultimateFilm';

/** How far he will go in, and how long the dash takes from there. */
export const ULT_RANGE = 300;
const GATHER = 0.16, DASH_MIN = 0.09, DASH_SPEED = 1500, AFTER = 0.75;
/** He holds the gathered stance this long at most for a film still on its way. */
const WAIT = 1.6;
/** The blow he goes in with, by hero (the clips every atlas has). */
const BLOW = { elior: 'b3', tirzah: 'dagger2', uri: 'cast', barak: 'b1' } as const;

export class UltimateMove {
  phase: '' | 'gather' | 'dash' | 'strike' | 'film' | 'after' = '';
  id: UltimateId = 'sun';
  /** Ultimates finished, and the damage the last one dealt (for the checks). */
  done = 0;
  dealt = 0;
  readonly film = filmLog;
  private t = 0;
  private T = 0;
  private foe: Entity | null = null;
  private x0 = 0; private y0 = 0; private x1 = 0; private y1 = 0;
  private show: FilmShow | null = null;
  private warmT = 0;

  constructor(private readonly pow: HeroPowers) {}
  private get L() { return this.pow.L; }
  private get p() { return this.pow.p; }
  private get w() { return this.L.host as unknown as World; }

  /** The nearest foe ahead, else behind; one he can stand beside before one he cannot. */
  target(): Entity | null {
    const p = this.p, L = this.L;
    return L.nearestEnemy(p.x, p.feet - 20, ULT_RANGE, p.face) ?? L.nearestEnemy(p.x, p.feet - 20, ULT_RANGE, 0);
  }

  /** The films worth having now: the button's as the gauge starts to fill, the other ways of holding the stick later. */
  private reel(rally: number): UltimateId[] {
    const s = this.L.host.save, p = this.p, w = superWays(s, p.hero), form = p.formKey;
    // The form he is in, or the one he is about to take up; in the second, the third's as well once it is his.
    const next = !form && (s.mantle ?? 0) >= 85 ? SECOND[p.hero] : p.mantleT > 0 && s.flags[THIRD[p.hero].flag] ? THIRD_KEY[p.hero] : null;
    return [...(form ? [FORM_ULTIMATE[form]] : [w.still]), ...(next ? [FORM_ULTIMATE[next]] : []), w.side, ...(rally >= 60 ? [w.down, w.up] : [])].filter(isUltimate);
  }

  begin(id: UltimateId): boolean {
    const p = this.p, foe = this.target(), def = ULTIMATE[id];
    if (!foe) { if (!this.w.auto?.on) this.L.host.toast(`${def.name} needs a foe in sight.`); return false; }
    this.id = id; this.foe = foe; this.phase = 'gather'; this.t = 0;
    this.L.host.save.rally = 0;
    if (!filmReady(id)) warmFilms([id, ...this.reel(100).filter((x) => x !== id)]);
    p.releaseState();
    p.state = 'scripted'; p.untouchable = 6; p.body.setVelocity(0, 0);
    p.face = Math.sign(foe.x - p.x) || p.face;
    G.inCutscene = true; this.L.host.hud.cinematicBars(true);
    this.pow.playClip('charge', 1.6);
    G.camera.zoomTarget = 1.12; G.camera.focus = { x: (p.x + foe.x) / 2, y: p.feet - 30 };
    fx.ring(p.x, p.feet - 20, 40, 6, def.color, GATHER, 3);
    sfx('charge', { vol: 0.8 }); haptic('light');
    return true;
  }

  /** Called every frame before the hero's own states; true while it has him. */
  update(dt: number): boolean {
    if (!this.phase) {
      if ((this.warmT -= dt) <= 0) { this.warmT = 1; const s = this.L.host.save; if (s.flags.relic_taken && s.rally >= 25 && !filmsOff()) warmFilms(this.reel(s.rally)); }
      return false;
    }
    const p = this.p, foe = this.foe!, def = ULTIMATE[this.id];
    this.t += dt; p.untouchable = Math.max(p.untouchable, 1);
    if (this.phase === 'gather') {
      p.body.setVelocity(0, 0).setGravityY(0);
      if (this.t < GATHER || (this.t < WAIT && filmWaiting(this.id))) return true;
      // He fell to something else first: nothing was struck, and the gauge comes back.
      if (foe.dying || foe.remove) { this.L.host.save.rally = 100; this.done--; this.release(); return true; }
      const spot = this.L.playerView.blinkSpot(foe);
      this.x0 = p.x; this.y0 = p.feet; this.x1 = spot?.x ?? p.x; this.y1 = spot?.y ?? p.feet;
      // In front of the foe, not behind it: the film begins face to face.
      const near = p.blinkSpotAt(foe.x, foe.y, foe.body.w / 2, Math.sign(p.x - foe.x) || -p.face);
      if (near) { this.x1 = near.x; this.y1 = near.y; }
      this.T = Math.max(DASH_MIN, Math.hypot(this.x1 - this.x0, this.y1 - this.y0) / DASH_SPEED);
      this.phase = 'dash'; this.t = 0; this.pow.playClip('airdash', 0.5 / this.T);
      sfx('dash', { pitch: 0.85 }); sfx('whoosh', { vol: 0.7 });
    }
    if (this.phase === 'dash') {
      const u = Math.min(1, this.t / this.T), k = u * u * (3 - 2 * u), x = this.x0 + (this.x1 - this.x0) * k, y = this.y0 + (this.y1 - this.y0) * k, bx = p.x, by = p.feet;
      p.placeAt(x, y, Math.sign(foe.x - x) || p.face); p.state = 'scripted';
      if (!settings.reduceFlashes && Math.hypot(x - bx, y - by) > 4) this.pow.ghosts.push({ x: bx, y: by, face: p.face, a: 0.8 });
      if (u < 1) return true;
      if (this.x1 !== this.x0) fx.streak(this.x0, this.y0 - 22, this.x1, this.y1 - 22, def.color, 0.35, 5);
      this.phase = 'strike'; this.t = 0; this.pow.playClip(p.unshorn ? 'uheavy' : BLOW[p.hero], 2);
      this.w.visuals.impactFrame(foe.x, foe.cy, true);
      fx.ring(foe.x, foe.cy, 6, 90, def.color, 0.3, 4);
      sfx('hitHeavy'); haptic('heavy'); this.w.hitstop(settings.reduceFlashes ? 0.08 : 0.14);
      return true;
    }
    if (this.phase === 'strike') { this.roll(); return true; }
    // The film would not start (no memory for its page, say): the blow lands without it, or he would stand there for good.
    if (this.phase === 'film' && !this.show) { this.land(); return true; }
    if (this.phase === 'after' && this.t >= AFTER) this.release();
    return true;
  }

  /** The film, or straight to the blow without it. */
  private roll() {
    const film = filmsOff() ? null : filmReady(this.id);
    if (!film) { this.land(); return; }
    this.phase = 'film';
    const rim = film.head.foe.find((s) => s)?.[5] ?? ULTIMATE[this.id].color;
    // AUTO fights on its own for minutes: it takes the short film.
    const mode = calmMotion() ? 'still' : settings.films === 'short' || this.w.auto?.on ? 'short' : 'full';
    this.show = new FilmShow(film, this.L.shapeOf(this.foe!, rim), mode, () => { this.show = null; this.land(); });
  }

  /** Everything the film showed falls on the foe, and what stands near it. */
  private land() {
    const p = this.p, w = this.w, d = w.d, def = ULTIMATE[this.id], foe = this.foe!, src = this.L.playerView as unknown as OriginalPlayer;
    this.phase = 'after'; this.t = 0; this.dealt = 0; this.pow.playClip('idle');
    const hit = (e: Entity, mult: number, main: boolean) => {
      if (e.dying || e.remove || !e.canBeTargeted()) return;
      const dir = Math.sign(e.x - p.x) || p.face, hp = e.hp;
      e.takeHit({ dmg: d.atk * d.abil * mult, poise: main ? 200 : 110, kx: dir * (main ? 320 : 240), ky: main ? -260 : -200, dir, kind: 'ability', src, guardBreak: true });
      this.dealt += Math.max(0, hp - e.hp);
      fx.column(e.x, e.y, main ? 64 : 38, 340, def.color, main ? 0.9 : 0.6);
    };
    const x = foe.x, y = foe.y, cy = foe.cy;
    fx.ring(x, y - 2, 10, 210, def.color, 0.8, 6, 0.3); fx.ring(x, cy, 8, 150, '#ffffff', 0.45, 4);
    w.shockwave(x, cy, 190, 0.7); w.flashLight(x, cy, 260, def.color, 0.7);
    w.finale(x, cy, 1.4); w.shake(0.016, 500);
    sfx('execute'); sfx('bossSlam', { vol: 0.9 }); haptic('kill');
    hit(foe, def.main, true);
    // The rest a moment later, outward from it.
    for (const e of this.L.foes()) {
      if (e === foe) continue;
      const r = Math.hypot(e.x - x, (e.y - y) * 0.8);
      if (r < def.reach) this.L.after(0.05 + r / 1600, () => { if (p.lineOfSight(e.x, e.cy)) hit(e, def.spread, false); });
    }
  }

  private release() {
    const p = this.p;
    this.phase = ''; this.foe = null; this.done++; this.pow.clip = '';
    G.inCutscene = false; this.L.host.hud.cinematicBars(false); G.camera.zoomTarget = 1; G.camera.focus = null;
    p.untouchable = 0; p.releaseState(); p.grantInvuln(0.7);
  }
  /** He fell, or the scene went away. */
  stop() {
    if (!this.phase) return;
    this.show?.destroy(); this.show = null; this.phase = ''; this.foe = null;
    G.inCutscene = false; G.camera.zoomTarget = 1; G.camera.focus = null; this.p.untouchable = 0;
  }
}
