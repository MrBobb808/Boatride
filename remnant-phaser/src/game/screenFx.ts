// Screen effects (POLISH_PLAN §11d), Phaser 4 camera filters, presentation only: bloom on light, fire and the
// forms; a colour grade for each place (the cold of the snow, the heat of the foundry, the teal of the storm
// coast); an underwater cast; and, while the letterbox is in (a boss's entrance, a Super), a harder grade, a
// deeper vignette and film grain. WebGL only, apart from the grain. The grade, the water and the cinema are one
// colour-matrix pass; bloom (a full-screen blur) runs only in the moments that call for it, at the top tier.
import Phaser from 'phaser';
import { settings } from '../classic/shim/settings';
import type { World } from '../scenes/World';
import { nationOf } from '../../../remnant/src/render/envNations';
import { LensController, registerLens } from './lensFx';

/** Each form's tint in the lens (red, green, blue multipliers). */
const FORM_TINT: Record<string, readonly [number, number, number]> = {
  mantle: [0.96, 0.9, 1.08], unshorn: [1.1, 0.97, 0.86], wings: [1.07, 1.02, 0.88], fusion: [1.1, 0.95, 0.84], beast: [0.88, 0.98, 1.12],
  sun: [1.1, 1.05, 0.88], flame: [1.12, 0.94, 0.9], risen: [0.94, 1, 1.08],
};

/** Saturation and contrast offsets (0 = unchanged) and a red/green/blue tint for each biome. */
interface Grade { sat: number; con: number; tint: readonly [number, number, number] }
const GRADES: Record<string, Grade> = {
  village: { sat: -0.12, con: 0.04, tint: [1.04, 0.98, 0.92] },
  sanctuary: { sat: 0.04, con: 0.04, tint: [1.05, 1, 0.9] },
  temple: { sat: 0.04, con: 0.05, tint: [1.05, 1, 0.9] },
  sanctum: { sat: 0.06, con: 0.06, tint: [1.06, 0.99, 0.88] },
  crypt: { sat: -0.16, con: 0.04, tint: [0.93, 0.98, 1.06] },
  hive: { sat: -0.1, con: 0.05, tint: [1.02, 1, 0.9] },
  plain: { sat: 0, con: 0.03, tint: [1.05, 1, 0.9] },
  tower: { sat: 0, con: 0.04, tint: [1.03, 1, 0.94] },
  valley: { sat: -0.22, con: 0.04, tint: [1.03, 1, 0.93] },
  trial: { sat: 0, con: 0.03, tint: [1, 1, 1] },
  dura: { sat: 0.02, con: 0.04, tint: [1.06, 1, 0.88] },
  babylon: { sat: 0.04, con: 0.05, tint: [1.05, 0.99, 0.9] },
  furnace: { sat: 0.08, con: 0.08, tint: [1.1, 0.96, 0.85] },
  riverbed: { sat: -0.04, con: 0.04, tint: [0.98, 0.99, 1.05] },
  gardens: { sat: 0.06, con: 0.04, tint: [0.98, 1.02, 1.04] },
  palace: { sat: 0.04, con: 0.05, tint: [1.04, 0.99, 0.94] },
  hiddekel: { sat: 0, con: 0.03, tint: [0.99, 1, 1.03] },
  shushan: { sat: 0.02, con: 0.04, tint: [1.03, 1, 0.95] },
  highplaces: { sat: -0.06, con: 0.06, tint: [0.97, 0.98, 1.05] },
  hunt: { sat: -0.18, con: 0.05, tint: [0.9, 0.98, 1.1] },
  plague: { sat: -0.1, con: 0.05, tint: [0.97, 1.05, 0.9] },
  cinders: { sat: 0.08, con: 0.08, tint: [1.1, 0.96, 0.85] },
  grecia: { sat: -0.12, con: 0.08, tint: [0.92, 1, 1.06] },
  // Chapters XI to XIII stand on the same coast under skies of their own (render/envNations.ts).
  grecia11: { sat: -0.14, con: 0.06, tint: [1.04, 0.99, 0.95] },
  grecia12: { sat: -0.14, con: 0.07, tint: [0.97, 0.98, 1.05] },
  grecia13: { sat: 0.04, con: 0.05, tint: [1.05, 0.99, 0.97] },
  unwalled: { sat: 0.04, con: 0.03, tint: [1.04, 1.01, 0.95] },
  host: { sat: -0.06, con: 0.07, tint: [1.06, 0.98, 0.9] },
  shaking: { sat: 0.06, con: 0.09, tint: [1.1, 0.95, 0.86] },
  river: { sat: 0.06, con: 0.03, tint: [0.98, 1.03, 1.03] },
  rest: { sat: 0.04, con: 0.03, tint: [1.04, 1, 0.95] },
};
const NONE: Grade = { sat: 0, con: 0, tint: [1, 1, 1] };

/** A 4×5 colour matrix, rows red, green, blue, alpha; offsets in 0–255, as Phaser's ColorMatrix keeps them. */
type Mat = Float32Array;
const mat = (r = 1, g = 1, b = 1, o: readonly number[] = [0, 0, 0]): Mat => Float32Array.from([r, 0, 0, 0, o[0], 0, g, 0, 0, o[1], 0, 0, b, 0, o[2], 0, 0, 0, 1, 0]);
const sat = (v: number): Mat => { const x = 1 + v * 2 / 3, y = (x - 1) * -0.5; return Float32Array.from([x, y, y, 0, 0, y, x, y, 0, 0, y, y, x, 0, 0, 0, 0, 0, 1, 0]); };
/** Contrast about the middle grey. */
const con = (c: number): Mat => mat(1 + c, 1 + c, 1 + c, [-128 * c, -128 * c, -128 * c]);
/** `first`, then `then`. */
function then(first: Mat, next: Mat): Mat {
  const m = new Float32Array(20);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) { let v = 0; for (let k = 0; k < 4; k++) v += next[i * 5 + k] * first[k * 5 + j]; m[i * 5 + j] = v; }
    let o = next[i * 5 + 4]; for (let k = 0; k < 4; k++) o += next[i * 5 + k] * first[k * 5 + 4]; m[i * 5 + 4] = o;
  }
  return m;
}
const chain = (...ms: Mat[]) => ms.reduce(then);

/** Software WebGL (SwiftShader, llvmpipe) cannot afford full-screen passes; `?fx` keeps them on for the tests. */
export function softwareGl(w: World) {
  const gl = (w.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
  if (!gl || new URLSearchParams(location.search).has('fx')) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|softpipe|software/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

export class ScreenFx {
  /** The current amounts, for the debug API and tests. */
  cine = 0;
  under = 0;
  glow = 0;
  biome = '';
  /** False on a software renderer: the frame keeps none of the passes, nor the grain. */
  readonly on: boolean;
  private color?: Phaser.Filters.ColorMatrix;
  private vignette?: Phaser.Filters.Vignette;
  private bloom?: { parallelFilters: Phaser.Filters.ParallelFilters; threshold: Phaser.Filters.Threshold; blur: Phaser.Filters.Blur };
  private grain: Phaser.GameObjects.TileSprite;
  private glowT = 0;
  /** The lens (lensFx.ts), last of the passes; absent without WebGL. */
  lens?: LensController;
  /** A finisher's punch and a hard blow's flash, each easing out. */
  private punchT = 0;
  private hitT = 0;
  private lastHp = -1;
  private beat = 0;
  /** The lens's tint, eased toward the form's. */
  private tintNow: [number, number, number, number] = [1, 1, 1, 0];
  /** The place's grade alone, under the cinema, and under water; blended into `out` without allocating. */
  private base: Mat = mat();
  private cineM: Mat = mat();
  private waterM: Mat = mat();
  private out = new Float32Array(20);
  private shown = [-1, -1];

  constructor(private w: World, gpu: boolean) {
    if (!w.textures.exists('fx-grain')) {
      const t = w.textures.createCanvas('fx-grain', 128, 128)!, c = t.getContext(), img = c.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.round(Math.random() * 110); }
      c.putImageData(img, 0, 0); t.refresh();
    }
    this.grain = w.add.tileSprite(0, 0, 8, 8, 'fx-grain').setOrigin(0).setDepth(19.6).setVisible(false);
    this.on = !gpu || !softwareGl(w);
    if (!gpu || !this.on) return;
    const f = w.cameras.main.filters.external;
    this.color = f.addColorMatrix();
    this.vignette = f.addVignette(0.5, 0.5, 0.82, 0);
    this.vignette.active = false;
    this.bloom = Phaser.Actions.AddEffectBloom(w.cameras.main, { threshold: 0.62, blurRadius: 2, blurSteps: 3, blurQuality: 0, blendAmount: 0 })[0];
    this.bloom.parallelFilters.active = false;
    if (registerLens(w.game)) { this.lens = f.add(new LensController(w.cameras.main)) as LensController; this.lens.active = false; }
  }

  /** The place's grade, worked out once as the room loads. */
  room(biome: string, seed = 0) {
    this.biome = biome;
    const n = biome === 'grecia' ? nationOf(seed) : 10, g = GRADES[n === 10 ? biome : biome + n] ?? NONE;
    this.base = chain(sat(g.sat), con(g.con), mat(g.tint[0], g.tint[1], g.tint[2]));
    this.cineM = chain(this.base, sat(-0.22), con(0.14), mat(0.97, 0.97, 0.97));
    this.waterM = chain(this.base, sat(-0.15), mat(0.78, 0.98, 1.12, [0, 6, 14]));
    this.shown[0] = this.shown[1] = -1;
  }

  /** Bloom swells briefly on big light (a strike of lightning, a finisher). */
  swell(t = 0.5) { this.glowT = Math.max(this.glowT, t); }

  /** A finisher, a Super, a great blow: the lens punches in and the colours part for a moment. */
  punch(power = 1) { this.punchT = Math.max(this.punchT, Math.min(1, 0.55 + power * 0.3)); }

  step(dt: number, v: Phaser.Geom.Rectangle, tier: number, o: { letterbox: number; intro: boolean; submerged: boolean; form: boolean; formKind?: string; hp?: number; maxHp?: number; dead?: boolean }) {
    const ease = 1 - Math.exp(-dt * 5);
    this.cine += ((o.intro ? Math.max(1, o.letterbox) : o.letterbox) - this.cine) * ease;
    this.under += ((o.submerged ? 1 : 0) - this.under) * ease;
    this.glowT = Math.max(0, this.glowT - dt);
    const calm = settings.reduceFlashes;
    // Bloom only while something bright is happening: a form or a flash. Scripted scenes keep the frame light.
    const glow = tier === 2 ? (o.form ? 0.5 : 0) + (calm ? 0 : this.glowT * 0.9) : 0;
    this.glow += (glow * (calm ? 0.6 : 1) - this.glow) * (1 - Math.exp(-dt * 8));
    if (this.color) {
      const c = this.cine, u = this.under * 0.85;
      this.color.active = tier > 0 || c > 0.01 || u > 0.01;
      if (Math.abs(c - this.shown[0]) > 0.003 || Math.abs(u - this.shown[1]) > 0.003) {
        this.shown[0] = c; this.shown[1] = u;
        const b = this.base, cm = this.cineM, wm = this.waterM, out = this.out;
        for (let i = 0; i < 20; i++) out[i] = b[i] + (cm[i] - b[i]) * c + (wm[i] - b[i]) * u;
        this.color.colorMatrix.set(out);
      }
      // The vignette closes in for the cinema and the water only; at rest the frame keeps one pass.
      const vg = this.vignette!, close = Math.max(c, this.under);
      vg.active = close > 0.01;
      vg.radius = 0.82 - c * 0.16 - this.under * 0.12; vg.strength = close * 0.3 + c * 0.25 + this.under * 0.2;
    }
    if (this.bloom) {
      const on = this.glow > 0.02;
      this.bloom.parallelFilters.active = on;
      if (on) this.bloom.parallelFilters.blend.amount = this.glow;
    }
    this.stepLens(dt, tier, o);
    const grain = this.on && this.cine > 0.02 && tier > 0;
    this.grain.setVisible(grain);
    if (grain) {
      if (this.grain.width !== Math.ceil(v.width) + 2 || this.grain.height !== Math.ceil(v.height) + 2) this.grain.setSize(Math.ceil(v.width) + 2, Math.ceil(v.height) + 2);
      this.grain.setPosition(v.x - 1, v.y - 1).setAlpha(this.cine * (calm ? 0.05 : 0.11));
      this.grain.tilePositionX = (Math.random() * 128) | 0; this.grain.tilePositionY = (Math.random() * 128) | 0;
    }
  }

  /**
   * Settings → Post-processing: Off; Moments (the lens only for a blow, a wound or a form); Cinematic (and, at the top
   * quality tier, always: the curve, the sharpening, the lens's edge and its vignette).
   */
  private stepLens(dt: number, tier: number, o: { form: boolean; formKind?: string; hp?: number; maxHp?: number; dead?: boolean }) {
    const L = this.lens;
    if (!L) return;
    const mode = settings.postFx ?? 'cinematic', calm = settings.reduceFlashes;
    this.punchT = Math.max(0, this.punchT - dt * 2.6);
    this.hitT = Math.max(0, this.hitT - dt * 2.2);
    // A hard blow (a tenth of his health or more at once) flashes the wound.
    const hp = o.hp ?? 1, max = Math.max(1, o.maxHp ?? 1);
    if (this.lastHp >= 0 && this.lastHp - hp >= max * 0.1 && !o.dead) this.hitT = 1;
    this.lastHp = hp;
    const low = o.dead ? 0 : Math.max(0, Math.min(1, (0.35 - hp / max) / 0.3));
    this.beat += dt * (5 + low * 3);
    const pulse = calm ? 0.75 : 0.6 + 0.4 * Math.abs(Math.sin(this.beat));
    const want = o.form ? FORM_TINT[o.formKind ?? 'mantle'] ?? FORM_TINT.mantle : null, k = 1 - Math.exp(-dt * 4), t = this.tintNow;
    if (want) for (let i = 0; i < 3; i++) t[i] += (want[i] - t[i]) * k;
    t[3] += ((want ? 0.55 : 0) - t[3]) * k;
    const always = mode === 'cinematic' && tier === 2, events = this.punchT > 0.01 || this.hitT > 0.01 || low > 0.01 || t[3] > 0.01;
    L.active = this.on && mode !== 'off' && tier > 0 && (always || events);
    if (!L.active) return;
    const pk = this.punchT * this.punchT;
    L.exposure = 1.02 + pk * (calm ? 0.04 : 0.12);
    L.curve = always ? 0.32 : 0.18;
    L.sharpen = always ? 0.05 : 0;
    L.aberration = (always ? 0.003 : 0) + pk * (calm ? 0.006 : 0.02);
    L.punch = calm ? pk * 0.4 : pk;
    L.vignette = always ? 0.16 : 0.06;
    L.wound = Math.min(0.85, low * pulse * 0.75 + this.hitT * 0.55);
    L.tint[0] = t[0]; L.tint[1] = t[1]; L.tint[2] = t[2]; L.tint[3] = t[3];
  }

  destroy() {
    this.grain.destroy();
    const cam = this.w.cameras.main;
    if (!cam) return;
    const f = cam.filters.external;
    for (const x of [this.color, this.vignette, this.bloom?.parallelFilters, this.lens]) if (x) f.remove(x);
  }
}
