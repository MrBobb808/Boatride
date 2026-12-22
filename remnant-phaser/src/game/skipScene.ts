// Hold to skip a scene (Phaser build). While a story scene plays, holding a finger on the screen, or any button that
// moves the talk on, fills a ring; full, the scene runs to its own end at once (remnant/src/game/sceneSkip.ts), so every
// flag, item and quest step it gives is given. A line that asks something is still asked. A tap reads on as before.
import { G } from '../classic/shim/ctx';
import { sceneSkip } from '../../../remnant/src/game/sceneSkip';
import { cinema } from '../../../remnant/src/game/cinema';
import { input, type Action } from '../../../remnant/src/core/input';
import { h, topLayer } from '../../../remnant/src/ui/dom';
import { sfx } from '../classic/shim/audio';
import { controlName } from './moveInfo';

/** Held this long it skips; the ring shows from SHOW, so a tap to read on never flashes it. */
export const SKIP_HOLD = 0.9;
const SHOW = 0.14;
/** A scene's gaps between two of its steps are shorter than this. */
const GAP = 0.3;
const HOLDS: Action[] = ['confirm', 'attack', 'jump', 'interact', 'back'];
const R = 15, LEN = 2 * Math.PI * R;

export class SkipScene {
  /** Seconds held, and scenes skipped (for the checks). */
  t = 0;
  skipped = 0;
  private gone = GAP;
  private finger = -1;
  /** Buttons already down when the scene began: they count from their next press. */
  private stale: boolean[] = HOLDS.map(() => true);
  private el: HTMLElement | null = null;
  private ring!: SVGCircleElement;
  private word!: HTMLElement;
  private device = '';

  constructor() {
    window.addEventListener('pointerdown', this.press, true);
    window.addEventListener('pointerup', this.lift, true);
    window.addEventListener('pointercancel', this.lift, true);
  }
  destroy() {
    window.removeEventListener('pointerdown', this.press, true);
    window.removeEventListener('pointerup', this.lift, true);
    window.removeEventListener('pointercancel', this.lift, true);
    this.hide(); sceneSkip.end();
  }

  /** A story scene is under way: its talk is up, or its script is waiting or moving the camera with the player held. */
  private get playing() { return !!sceneSkip.talk || (G.inCutscene && (sceneSkip.waits.size > 0 || cinema.active || G.world?.player?.scriptX != null)); }

  private press = (e: PointerEvent) => { if (this.gone < GAP && !(e.target as HTMLElement | null)?.closest?.('button')) this.finger = e.pointerId; };
  private lift = (e: PointerEvent) => { if (e.pointerId === this.finger) this.finger = -1; };

  /** Every frame, held worlds included. */
  update(dt: number) {
    if (this.playing) this.gone = 0; else this.gone += dt;
    if (sceneSkip.on) {
      // To the end of the scene: the player is let go and nobody is talking.
      if (!G.inCutscene && !sceneSkip.talk && this.gone > 0.05) { sceneSkip.end(); this.hide(); }
      return;
    }
    if (this.gone >= GAP) { if (this.el) this.hide(); this.t = 0; this.finger = -1; for (let i = 0; i < HOLDS.length; i++) this.stale[i] = true; return; }
    let held = this.finger >= 0;
    for (let i = 0; i < HOLDS.length; i++) {
      const down = input.rawDown(HOLDS[i]);
      if (!down) this.stale[i] = false; else if (!this.stale[i]) held = true;
    }
    this.t = held ? this.t + dt : 0;
    this.draw();
    if (this.t < SKIP_HOLD) return;
    this.skipped++; this.t = 0; this.finger = -1;
    this.word.textContent = 'Skipping';
    sfx('uiConfirm');
    sceneSkip.begin();
    // A scripture card is up: it is in the Inscriptions once read, so it is put away as Continue would.
    const top = topLayer();
    if (top?.el.querySelector('.lore-card')) top.onBack?.();
  }

  private draw() {
    if (!this.el) {
      this.el = h('div', { class: 'skip-scene', 'data-k': 'skip_scene', role: 'status',
        style: 'position:absolute;z-index:8;pointer-events:none;top:calc(max(8px,var(--sat)) + 2px);right:calc(max(12px,var(--sar)) + 2px);display:flex;align-items:center;gap:8px;padding:4px 6px 4px 12px;border-radius:999px;background:rgba(8,6,12,0.72);color:var(--bone);font-family:var(--font-display);font-size:calc(12px*var(--fs-k,1));letter-spacing:0.05em' });
      this.word = h('span', null, '');
      this.el.appendChild(this.word);
      this.el.insertAdjacentHTML('beforeend', `<svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${R}" fill="none" stroke="rgba(226,184,90,0.3)" stroke-width="3"/><circle class="skip-fill" cx="18" cy="18" r="${R}" fill="none" stroke="#f6dea0" stroke-width="4" stroke-linecap="round" stroke-dasharray="${LEN}" stroke-dashoffset="${LEN}" transform="rotate(-90 18 18)"/><path d="M12.5 12l5 6-5 6zM19 12l5 6-5 6z" fill="#f6dea0"/></svg>`);
      this.ring = this.el.querySelector('.skip-fill') as SVGCircleElement;
      document.getElementById('ui')!.appendChild(this.el);
      this.device = '';
    }
    if (this.device !== input.lastDevice) { this.device = input.lastDevice; this.word.textContent = this.device === 'touch' ? 'Hold to skip' : `Hold ${controlName('jump')} to skip`; }
    const u = this.t <= SHOW ? 0 : Math.min(1, (this.t - SHOW) / (SKIP_HOLD - SHOW));
    const off = (LEN * (1 - u)).toFixed(1);
    if (this.ring.getAttribute('stroke-dashoffset') !== off) this.ring.setAttribute('stroke-dashoffset', off);
  }
  private hide() { this.el?.remove(); this.el = null; }
}
