// The film of an ultimate (art/tools/ultimates): drawings held for two or three of its 24 frames a second, over the held
// world. The camera, the shake, the washes of light and the foe he went in on are played live over them, at the screen's
// own rate; its sounds come on their frames, its name and verse at the end. One file a film, fetched before its first use
// and kept by the service worker as the songs are; a few drawings are decoded ahead and let go.
import { h, pushLayer, popLayer } from '../../../remnant/src/ui/dom';
import { input, type Action } from '../../../remnant/src/core/input';
import { releaseCanvas } from '../../../remnant/src/render/draw';
import { haptic } from '../../../remnant/src/core/haptics';
import { settings } from '../classic/shim/settings';
import { sfx } from '../classic/shim/audio';
import { controlName } from './moveInfo';
import { ULTIMATE } from './ultimateData';
import type { UltimateId } from './superChoice';
import './ultimates.css';

/** Feet x and y, height, tilt in degrees, 0 a dark shape or 1 struck white, the light round it. */
type Slot = [number, number, number, number, 0 | 1, string];
interface Header {
  id: UltimateId; name: string; ref: string; verse: string; fps: number; length: number; w: number; h: number;
  /** Where each picture ends in the file's body, and which picture each frame shows. */
  ends: number[]; map: number[];
  cues: [number, string, number][]; foe: (Slot | null)[];
  /** Each frame's camera: closeness, the point of the drawing in the middle (0..1), turn in degrees, shake in px, and 1 where a
   *  new shot begins (nothing is carried across a cut). */
  cam: [number, number, number, number, number, number, 0 | 1][];
  /** A colour laid over the frame, and how strongly. */
  wash: ([string, number] | null)[];
  /** Pictures that flash: with Reduce flashes on, the one before stays. */
  flash: number[];
  /** The frame the name comes in on and its side; where the short film begins; the one picture for reduced motion. */
  title: [number, 'left' | 'right']; short: number; still: number;
}
export interface Film { head: Header; body: Uint8Array }
/** The foe as two flat shapes, `feet` px from the top and `tall` px high. */
export interface Shape { ink: HTMLCanvasElement; lit: HTMLCanvasElement; feet: number; tall: number; size: number }

const reel = new Map<UltimateId, { film?: Film; wait: Promise<Film | null>; bad?: boolean }>();
export const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const filmsOff = () => settings.films === 'off';

export function readFilm(buf: ArrayBuffer): Film {
  const v = new DataView(buf);
  if (v.getUint32(0) !== 0x554c5431) throw Error('Not a film'); // "ULT1"
  const n = v.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))) as Header;
  if (head.ends[head.ends.length - 1] !== buf.byteLength - 8 - n) throw Error('The film is cut short');
  return { head, body: new Uint8Array(buf, 8 + n) };
}
/** Fetch these and let the others go: those the hero in play may use. A failed one is asked for again next time; one still
 *  on its way is let go only when it has come (the service worker keeps it), so a switch and back does not fetch it twice. */
export function warmFilms(ids: readonly UltimateId[]) {
  if (filmsOff()) return;
  for (const [id, r] of reel) if (!ids.includes(id) && (r.film || r.bad)) reel.delete(id);
  for (const id of ids) {
    if (reel.has(id) && !reel.get(id)!.bad) continue;
    const r: { film?: Film; wait: Promise<Film | null>; bad?: boolean } = { wait: Promise.resolve(null) };
    r.wait = fetch(ULTIMATE[id].url).then((x) => { if (!x.ok) throw Error(String(x.status)); return x.arrayBuffer(); }).then((b) => (r.film = readFilm(b))).catch(() => { r.bad = true; return null; });
    reel.set(id, r);
  }
}
export const filmReady = (id: UltimateId) => reel.get(id)?.film ?? null;
export const filmWaiting = (id: UltimateId) => !!reel.get(id) && !reel.get(id)!.film && !reel.get(id)!.bad;

/** The page is painted finer than the drawings, so a slow push of the camera does not crawl. */
const FINE = 1.25;
/** A foe that moves further than this in one frame, in the film's pixels, has been cut to, not carried. */
const LEAP = 160;
const AHEAD = 6, HOLD = 0.55, HOLDS: Action[] = ['confirm', 'attack', 'jump', 'interact'];

/** What the checks read. */
export const filmLog = { shown: 0, frame: -1, playing: '' as UltimateId | '', skipped: 0, missed: 0, foe: 0, x: 0, zoom: 0 };

/** A long name in two lines, broken nearest its middle: each is its own strip. */
function strips(name: string) {
  if (name.length < 19) return [name];
  let at = -1;
  for (let i = name.indexOf(' '); i >= 0; i = name.indexOf(' ', i + 1)) if (at < 0 || Math.abs(i - name.length / 2) < Math.abs(at - name.length / 2)) at = i;
  return [name.slice(0, at), name.slice(at + 1)];
}

/** Shows the film over the held world. `end` runs once, as its last picture begins to clear. */
export class FilmShow {
  private root: HTMLElement; private hold: HTMLElement; private ring!: HTMLElement;
  private c: CanvasRenderingContext2D;
  private ahead = new Map<number, ImageBitmap | 'wait' | 'bad'>();
  private now: ImageBitmap | null = null; private nowPic = -1;
  private raf = 0; private last = 0; private t: number; private frame = -1; private from: number; private to: number;
  private finger = -1; private held = 0; private stale = HOLDS.map(() => true);
  private over = false; private on = false; private foeAt = -1; private cue = 0; private late = 0;
  private readonly seq: number[];

  constructor(private film: Film, private shape: Shape | null, mode: 'full' | 'short' | 'still', private end: () => void) {
    const { head } = film, calm = settings.reduceFlashes;
    this.seq = head.map.slice();
    if (mode === 'still') this.seq.fill(head.map[head.still]);
    else if (calm) for (let f = 1; f < this.seq.length; f++) if (head.flash.includes(this.seq[f])) this.seq[f] = this.seq[f - 1];
    this.from = mode === 'full' ? 0 : mode === 'short' ? head.short : head.title[0];
    this.to = mode === 'still' ? Math.min(head.length, head.title[0] + 40) : head.length;
    this.t = this.from / head.fps;
    while (this.cue < head.cues.length && head.cues[this.cue][0] < this.from) this.cue++;
    const canvas = h('canvas', { class: 'ult-page' }) as HTMLCanvasElement;
    canvas.width = Math.round(head.w * FINE); canvas.height = Math.round(head.h * FINE);
    this.c = canvas.getContext('2d', { alpha: false })!;
    this.root = h('div', { class: `ult-film${mode === 'still' ? ' still' : ''}`, 'data-k': 'ult_film', style: `--ult:${ULTIMATE[head.id].color}` }, canvas,
      h('div', { class: `ult-name ${head.title[1]}` }, h('b', { 'aria-label': head.name }, strips(head.name).map((x) => h('i', null, x))), h('p', null, `“${head.verse}”`), h('span', null, `${head.ref} (KJV)`)));
    // The layer that holds the world still and hears the keys; the picture stands beside it.
    this.hold = h('div', { class: 'layer full ult-hold' }, h('div', { class: 'ult-skip' }, h('span', null, input.lastDevice === 'touch' ? 'Hold to skip' : `Hold ${controlName('jump')} to skip`), this.ring = h('i')));
    const ui = document.getElementById('ui')!;
    ui.append(this.root, this.hold);
    pushLayer({ el: this.hold, onBack: () => this.skip(), onAction: (a) => a !== 'back' });
    this.hold.addEventListener('pointerdown', this.press); window.addEventListener('pointerup', this.lift, true); window.addEventListener('pointercancel', this.lift, true);
    filmLog.playing = head.id; filmLog.shown = 0; filmLog.foe = 0; filmLog.frame = -1;
    this.want(this.from); this.last = performance.now(); this.raf = requestAnimationFrame(this.step);
  }
  private press = (e: PointerEvent) => { this.finger = e.pointerId; };
  private lift = (e: PointerEvent) => { if (e.pointerId === this.finger) this.finger = -1; };

  /** Decode the next few pictures; those behind are let go. */
  private want(f: number) {
    const { head, body } = this.film;
    let n = 0, was = -1;
    for (let i = f; i < this.to && n < AHEAD; i++) {
      const p = this.seq[i];
      if (p === was) continue;
      was = p; n++;
      if (p === this.nowPic || this.ahead.has(p)) continue;
      this.ahead.set(p, 'wait');
      const part = body.subarray(p ? head.ends[p - 1] : 0, head.ends[p]);
      createImageBitmap(new Blob([part as BlobPart], { type: 'image/webp' })).then((b) => { if (this.over || !this.ahead.has(p)) b.close(); else this.ahead.set(p, b); }, () => { this.ahead.set(p, 'bad'); });
    }
  }

  private step = (ms: number) => {
    if (this.over) return;
    this.raf = requestAnimationFrame(this.step);
    // Closed from outside (a page put over it): the blow still lands, and the hero is let go.
    if (!this.hold.isConnected) { this.finish(); return; }
    // A long gap (the app put away, a stall) is not played through.
    const dt = Math.min(0.1, Math.max(0, (ms - this.last) / 1000)); this.last = ms;
    let down = this.finger >= 0;
    for (let i = 0; i < HOLDS.length; i++) { const d = input.rawDown(HOLDS[i]); if (!d) this.stale[i] = false; else if (!this.stale[i]) down = true; }
    this.held = down ? this.held + dt : 0;
    this.ring.style.transform = `scaleX(${Math.min(1, this.held / HOLD)})`;
    if (this.held >= HOLD) { this.skip(); return; }
    const { head } = this.film;
    let f = Math.floor((this.t + dt) * head.fps + 1e-6);
    if (f >= this.to) { this.finish(); return; }
    if (f !== this.frame) {
      const p = this.seq[f];
      if (p !== this.nowPic) {
        const b = this.ahead.get(p);
        // Not decoded yet: the film waits for it rather than losing the picture, but never for long.
        if (b === undefined || b === 'wait') { this.want(f); this.late += dt; if (this.late > 1.5) this.finish(); return; }
        if (b !== 'bad') { this.now?.close(); this.now = b; this.nowPic = p; } else filmLog.missed++;
        this.ahead.delete(p);
        for (const [k, v] of this.ahead) if (k < p) { if (typeof v !== 'string') v.close(); this.ahead.delete(k); }
      }
      this.late = 0; this.frame = f; filmLog.frame = f; filmLog.shown++;
      this.want(f + 1);
      while (this.cue < head.cues.length && head.cues[this.cue][0] <= f) { const [, name, vol] = head.cues[this.cue++]; sfx(name, { vol }); if (vol >= 0.9) haptic(vol >= 1 ? 'kill' : 'heavy'); }
      if (f >= head.title[0]) this.root.classList.add('named');
    }
    this.t += dt;
    this.draw(f, Math.min(1, Math.max(0, this.t * head.fps - f)));
  };

  /** Frame f, k of the way to the next: the camera and the foe between the two, unless a new shot begins there or the foe
   *  stands somewhere else in it (the cuts of a montage). The still picture's camera stands too. */
  private draw(f: number, k: number) {
    const c = this.c, { head } = this.film, p = this.shape, still = this.root.classList.contains('still'), a = head.cam[still ? head.still : f], n = Math.min(f + 1, this.to - 1), next = head.cam[n], s = head.foe[f], to = head.foe[n];
    if (!this.now) return;
    const cut = !!next[6] || (!!s && !!to && Math.hypot(to[0] - s[0], to[1] - s[1]) > LEAP);
    const b = cut || still ? a : next, mix = (i: number) => a[i] + (b[i] - a[i]) * k, W = head.w, H = head.h;
    // Never past the drawing's edge, whatever the shake.
    const calm = settings.reduceFlashes ? 0 : 1, turn = mix(3) * Math.PI / 180, sx = mix(4) * calm, sy = mix(5) * calm, lean = Math.abs(Math.sin(turn));
    const z = Math.max(mix(0), 1 + lean * (W / H) + 2 * Math.max(Math.abs(sx) / W, Math.abs(sy) / H));
    const mx = (0.5 + lean * H / W / 2) / z + Math.abs(sx) / W / z, my = (0.5 + lean * W / H / 2) / z + Math.abs(sy) / H / z;
    const x = Math.min(Math.max(mix(1), Math.min(0.5, mx)), Math.max(0.5, 1 - mx)), y = Math.min(Math.max(mix(2), Math.min(0.5, my)), Math.max(0.5, 1 - my));
    c.setTransform(FINE, 0, 0, FINE, 0, 0); c.translate(W / 2 + sx, H / 2 + sy); c.rotate(turn); c.scale(z, z); c.translate(-W * x, -H * y);
    c.drawImage(this.now, 0, 0, W, H); filmLog.zoom = z;
    if (!this.on) { this.on = true; this.root.classList.add('on'); }
    if (s && p && !still) {
      const e = !cut && to || s, g = (i: 0 | 1 | 2 | 3) => s[i] + (e[i] - s[i]) * k, size = g(2) * p.size / p.tall, img = s[4] && calm ? p.lit : p.ink;
      filmLog.x = g(0); c.translate(g(0), g(1)); c.rotate(g(3) * Math.PI / 180); c.scale(size, size); c.drawImage(img, -img.width / 2, -p.feet);
      if (f !== this.foeAt) { this.foeAt = f; filmLog.foe++; }
    }
    const w = head.wash[f];
    if (w && calm) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = w[1]; c.fillStyle = w[0]; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.globalAlpha = 1; }
  }

  private skip() { if (this.over || this.frame < 0) return; filmLog.skipped++; sfx('uiConfirm'); this.finish(); }
  private finish(gone = false) {
    if (this.over) return;
    this.over = true; cancelAnimationFrame(this.raf); filmLog.playing = '';
    this.hold.removeEventListener('pointerdown', this.press); window.removeEventListener('pointerup', this.lift, true); window.removeEventListener('pointercancel', this.lift, true);
    this.root.classList.add('out');
    setTimeout(() => { this.root.remove(); this.now?.close(); this.now = null; releaseCanvas(this.c.canvas); releaseCanvas(this.shape?.ink); releaseCanvas(this.shape?.lit); for (const v of this.ahead.values()) if (typeof v !== 'string') v.close(); this.ahead.clear(); }, gone ? 0 : 420);
    popLayer(this.hold);
    if (!gone) this.end();
  }
  /** The scene goes away under it. */
  destroy() { this.finish(true); }
}
