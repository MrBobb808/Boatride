// The lens: the game's own post-processing pass, one Phaser 4 camera filter (a Controller and its shader render node),
// run last, after the grade, the vignette and the bloom of screenFx.ts. In one pass it gives:
// - a filmic S-curve (deeper shadows, brighter lights, mid-grey kept where it was) and an exposure;
// - a light sharpening of the scaled pixel art;
// - chromatic aberration (a hair at the edges, as a real lens; a burst on a great blow) and a lens punch (the frame
//   bulges for a moment on a finisher);
// - a tint while a hero is in their form (the Mantle's violet, the Unshorn's embers, the Wings' dawn, Uri's fire,
//   Barak's storm);
// - the wound: low health drains the colour, reddens the edges and beats like a heart; a hard blow flashes it.
// WebGL only. Each effect costs nothing when it is at rest, and the pass itself is switched off when none is needed.
import Phaser from 'phaser';

export const LENS_NODE = 'FilterRemnantLens';

const FRAG = `
#pragma phaserTemplate(shaderName)
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 resolution;
uniform float exposure;
uniform float curve;
uniform float sharpen;
uniform float aberration;
uniform float punch;
uniform float vignette;
uniform float wound;
uniform vec4 tint;
varying vec2 outTexCoord;
#pragma phaserTemplate(fragmentHeader)
void main()
{
    vec2 d = outTexCoord - 0.5;
    float r2 = dot(d, d);
    // The punch: the middle of the frame swells a little, as a lens pushed in.
    vec2 uv = 0.5 + d * (1.0 - punch * 0.06 * (1.0 - r2 * 2.0));
    vec4 base = boundedSampler(uMainSampler, uv);
    vec3 c = base.rgb;
    if (aberration > 0.00001)
    {
        // Nothing at the middle, where the hero is; it grows toward the frame's edges.
        vec2 off = d * aberration * r2 * r2 * 16.0;
        c.r = boundedSampler(uMainSampler, uv + off).r;
        c.b = boundedSampler(uMainSampler, uv - off).b;
    }
    if (sharpen > 0.001)
    {
        vec2 px = 1.0 / resolution;
        vec3 n = boundedSampler(uMainSampler, uv + vec2(px.x, 0.0)).rgb + boundedSampler(uMainSampler, uv - vec2(px.x, 0.0)).rgb
               + boundedSampler(uMainSampler, uv + vec2(0.0, px.y)).rgb + boundedSampler(uMainSampler, uv - vec2(0.0, px.y)).rgb;
        c += (c * 4.0 - n) * sharpen * 0.25;
    }
    c = clamp(c * exposure, 0.0, 1.0);
    // An S-curve through mid-grey: 0, 0.5 and 1 stay where they are.
    c = mix(c, c * c * (3.0 - 2.0 * c), curve);
    c = mix(c, c * tint.rgb, tint.a);
    if (wound > 0.001)
    {
        float g = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(c, vec3(g), wound * 0.35);
        float edge = smoothstep(0.14, 0.42, r2);
        c = mix(c, vec3(0.45, 0.02, 0.04), edge * wound * 0.5);
    }
    c *= 1.0 - vignette * smoothstep(0.1, 0.45, r2);
    gl_FragColor = vec4(c, base.a);
}
`;

/** The lens's settings, read by its render node each frame it draws. */
export class LensController extends Phaser.Filters.Controller {
  exposure = 1;
  curve = 0;
  sharpen = 0;
  aberration = 0;
  punch = 0;
  vignette = 0;
  wound = 0;
  /** Red, green, blue multipliers and how much of them. */
  tint: [number, number, number, number] = [1, 1, 1, 0];
  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    super(camera, LENS_NODE);
  }
}

type Ctx = { width: number; height: number };
type ProgramManager = { setUniform(name: string, value: number | number[]): void };

class FilterRemnantLens extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super(LENS_NODE, manager, undefined as unknown as string, FRAG);
  }
  setupUniforms(controller: LensController, ctx: Ctx) {
    const pm = (this as unknown as { programManager: ProgramManager }).programManager;
    pm.setUniform('resolution', [ctx.width, ctx.height]);
    pm.setUniform('exposure', controller.exposure);
    pm.setUniform('curve', controller.curve);
    pm.setUniform('sharpen', controller.sharpen);
    pm.setUniform('aberration', controller.aberration);
    pm.setUniform('punch', controller.punch);
    pm.setUniform('vignette', controller.vignette);
    pm.setUniform('wound', controller.wound);
    pm.setUniform('tint', controller.tint);
  }
}

/** Register the lens's render node with this game's renderer, once; false where there is no WebGL. */
export function registerLens(game: Phaser.Game) {
  const r = game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  const nodes = (r as unknown as { renderNodes?: { _nodeConstructors: Record<string, unknown>; addNodeConstructor(n: string, c: unknown): void } }).renderNodes;
  if (!nodes) return false;
  if (!nodes._nodeConstructors[LENS_NODE]) nodes.addNodeConstructor(LENS_NODE, FilterRemnantLens);
  return true;
}
