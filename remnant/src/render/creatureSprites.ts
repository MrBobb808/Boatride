// Original raster atlases, embedded by Vite so installed/offline games need no asset requests.
import ashen from '../assets/foes-ashen.png';
import shinar from '../assets/foes-shinar.png';
import beasts from '../assets/foes-beasts.png';
import veil from '../assets/foes-veil.png';
import vanguard from '../assets/echo-vanguard.png';
import sovereign from '../assets/echo-sovereign.png';
import manifest from '../assets/sprite-manifest.json';
import type { Enemy } from '../game/enemies';
import type { EchoUnit } from '../game/echoes';
import { G } from '../game/ctx';
import { spriteFrame, isSpriteWindup, isBlow, isRelease, strikeAt } from './spriteMotion';
import { clamp } from '../core/math';
import type { Ctx } from './draw';
import { stand } from './stand';

interface Sprite {
  art: HTMLImageElement;
  flash: HTMLCanvasElement;
  row: number;
  originX: number;
  /** Where the feet stand in the strike picture, when it was drawn further along its cell. */
  strikeX?: number;
  originY: number;
  height: number;
  /** The light edges made so far, by size (edgeOf). */
  edges?: Map<number, HTMLCanvasElement | null>;
}
const foes: Record<string, Sprite> = {};
const echoes: Record<string, Sprite> = {};
const urls: Record<string, string> = { 'foes-ashen': ashen, 'foes-shinar': shinar, 'foes-beasts': beasts, 'foes-veil': veil, 'echo-vanguard': vanguard, 'echo-sovereign': sovereign };
const CELL = manifest.cell;
const classic = new URLSearchParams(location.search).has('classicArt');
const ready: Promise<void>[] = [];
for (const [name, rows] of Object.entries(manifest.sheets)) {
  const art = new Image();
  const flash = document.createElement('canvas');
  ready.push(new Promise<void>((resolve) => {
    art.onload = () => {
      flash.width = art.naturalWidth; flash.height = art.naturalHeight;
      const c = flash.getContext('2d')!;
      c.drawImage(art, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#fff6e5'; c.fillRect(0, 0, flash.width, flash.height);
      resolve();
    };
    art.onerror = () => resolve(); // Pixel-rendered procedural bodies remain a safe fallback.
  }));
  art.src = urls[name];
  const bank = name.startsWith('echo-') ? echoes : foes;
  for (const row of rows) {
    if (name === 'foes-veil' && (row.id === 'marshal' || row.id === 'warden')) continue;
    bank[row.id] = { art, flash, ...row };
  }
}

export const loadCreatureSprites = () => Promise.all(ready);
export function creatureArtStatus() {
  const loaded = (s: Sprite) => s.art.complete && s.art.naturalWidth === CELL * 4;
  return { enemies: Object.keys(foes).filter(k => loaded(foes[k])), echoes: Object.keys(echoes).filter(k => loaded(echoes[k])) };
}

function available(s: Sprite | undefined): s is Sprite {
  return !classic && !!s && s.art.complete && s.art.naturalWidth === CELL * 4 && s.art.naturalHeight === CELL * 4;
}

/**
 * The light edge round a picture at the size it is drawn: its outer shape only. The sheets' dark inner lines are gaps
 * in the art, so the shape is closed first, or the light would show through the body. Made once per picture and size.
 */
function edgeOf(s: Sprite, size: number): HTMLCanvasElement | null {
  const edges = s.edges ??= new Map<number, HTMLCanvasElement | null>(), kept = edges.get(size);
  if (kept !== undefined) return kept;
  // Out of canvas memory: tried once, and the foe goes without its light.
  edges.set(size, null);
  try { edges.set(size, makeEdges(s, size)); } catch { /* it stays null */ }
  return edges.get(size)!;
}
/** A foe's four pictures side by side, made together as it is first seen, so nothing is painted while it moves. */
function makeEdges(s: Sprite, size: number): HTMLCanvasElement {
  const w = size + 2, c = document.createElement('canvas'), n = w * w;
  c.width = w * 4; c.height = w;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  const spread = (from: Uint8Array, want: number) => {
    const to = from.slice();
    for (let y = 1; y < w - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (from[i] !== want && (from[i - 1] === want || from[i + 1] === want || from[i - w] === want || from[i + w] === want)) to[i] = want;
    }
    return to;
  };
  for (let f = 0; f < 4; f++) {
    g.drawImage(s.flash, f * CELL, s.row * CELL, CELL, CELL, f * w + 1, 1, size, size);
    const img = g.getImageData(f * w, 0, w, w), px = img.data;
    let on = new Uint8Array(n);
    for (let i = 0; i < n; i++) on[i] = px[i * 4 + 3] > 70 ? 1 : 0;
    on = spread(spread(spread(spread(on, 1), 1), 0), 0);
    for (let i = 0; i < n; i++) {
      const x = i % w; // Where the art stops at its cell's side there is no edge to light.
      const lit = x > 2 && x < w - 4 && !on[i] && (on[i - 1] || on[i + 1] || on[i + w]);
      px[i * 4] = 255; px[i * 4 + 1] = 246; px[i * 4 + 2] = 229; px[i * 4 + 3] = lit ? 255 : 0;
    }
    g.putImageData(img, f * w, 0);
  }
  return c;
}

function paint(ctx: Ctx, s: Sprite, frame: number, height: number, flash: number) {
  const scale = height / s.height;
  const x = Math.round(-((frame === 3 && s.strikeX) || s.originX) * scale), y = Math.round(-s.originY * scale);
  const size = Math.round(CELL * scale);
  ctx.imageSmoothingEnabled = false;
  if (stand.rim > 0 && s.flash.width) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * stand.rim * 0.8;
    const edge = edgeOf(s, size), w = size + 2;
    if (edge) ctx.drawImage(edge, frame * w, 0, w, w, x - 1, y - 1, w, w);
    ctx.globalAlpha = alpha;
  }
  ctx.drawImage(s.art, frame * CELL, s.row * CELL, CELL, CELL, x, y, size, size);
  if (flash > 0 && s.flash.width) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha *= Math.min(0.9, flash * 9);
    ctx.drawImage(s.flash, frame * CELL, s.row * CELL, CELL, CELL, x, y, size, size);
    ctx.globalAlpha = alpha;
  }
}

const FLIERS = new Set(['drone', 'wisp', 'vessel', 'gale']);

/** World-space replacement; health bars, spells, hitboxes and sliced-death clipping stay in World. */
export function drawFoeSprite(ctx: Ctx, e: Enemy): boolean {
  const sprite = foes[e.kind];
  if (!available(sprite)) return false;
  const time = G.time + e.id, flier = FLIERS.has(e.kind), beast = e.body.w > e.body.h && !flier;
  // A brute's bull rush begins with a gathering of its own.
  const state = e.kind === 'brute' && e.state === 'rush' && e.st < 0.55 ? 'crouch' : e.state;
  const u = e.anim?.u ?? Math.min(1, e.st / 0.7);
  const hitAt = strikeAt(e.kind, state, (e as { clawT?: number }).clawT);
  // Wings beat by the clock; feet by the ground they cover (Enemy.walkPhase).
  const frame = spriteFrame(state, u, e.body.vx, flier ? time * 9 : e.walkPhase, hitAt);
  e.shown = frame;
  const height = e.body.h * (e.kind === 'drone' ? 1.7 : e.kind === 'vessel' ? 1.5 : 1.08);
  const alive = !e.dying && !e.awaitingPurify, windup = alive && isSpriteWindup(state, frame);
  // How far through its wind-up: to the moment the blow lands, or a short gathering that is then held.
  const hold = e.kind === 'hound' || e.kind === 'lion' ? 0.42 : 0, blow = isBlow(state);
  const p = !windup ? 0 : blow ? clamp(u / Math.max(0.05, hitAt), 0, 1) : clamp(e.st / (hold || 0.35), 0, 1);
  // Seconds left before it lands, where that is known: the same warning from a quick claw and a slow smash.
  const left = !windup ? 9 : blow ? (hitAt - u) * (e.st / Math.max(0.01, u)) : hold ? hold - e.st : 9;
  ctx.save();
  ctx.translate(Math.round(e.x), Math.round(e.y));
  ctx.scale(e.face, 1);
  if (e.flash > 0 && !e.dying) {
    const impact = Math.min(1, e.flash / 0.12) * e.impactForce;
    if (!e.heavyBody) ctx.translate(e.impactDir * e.face * impact * 3, 0);
    ctx.scale(1 - impact * 0.045, 1 + impact * 0.025);
  }
  if (e.state === 'vanish') ctx.globalAlpha *= 0.25;
  // Which way the last blow pushes, in the foe's own facing: 1 onto its face, -1 onto its back.
  const way = (e.impactDir || -e.face) * e.face;
  if (e.dying && !e.awaitingPurify) {
    // Thrown the way it was struck: a man onto the floor, a beast onto its belly, a flier about its own middle.
    const t = clamp(e.deathT / 0.32, 0, 1), fall = t * t;
    ctx.globalAlpha *= clamp(1 - (e.deathT - 0.4) / 0.6, 0, 1);
    if (beast) { ctx.rotate(way * fall * 0.2); ctx.scale(1, 1 - fall * 0.55); }
    else if (flier) { ctx.translate(0, -height / 2); ctx.rotate(way * fall * 1.5); ctx.translate(0, height / 2); }
    else { const a = way * fall * 1.5; ctx.translate(0, -Math.abs(Math.sin(a)) * (e.body.w * 0.5 + 1)); ctx.rotate(a); }
  } else if (e.awaitingPurify) {
    ctx.scale(1, 0.68);
  } else if (e.staggered > 0) {
    // Broken: it sags, sways, and gathers itself in the last quarter second, so the opening is seen to close.
    const m = Math.min(1, e.st / 0.12, e.staggered / 0.25);
    if (!beast) ctx.rotate((0.22 + Math.sin(time * 2.2) * 0.04) * m);
    ctx.scale(1, 1 - (beast ? 0.2 : 0.14) * m);
  } else if (e.state === 'hurt') {
    // Whipped by the blow and easing home.
    const k = e.hurtT / Math.max(0.01, e.hurtT + e.st), q = k * k;
    ctx.translate(Math.round(way * q * 5), 0);
    ctx.rotate(way * q * (beast ? 0.07 : e.impactForce >= 1 ? 0.22 : 0.12));
  } else if (windup) {
    const back = (1 - (1 - p) * (1 - p)) * (e.heavyBody ? 0.5 : 1);
    ctx.translate(-Math.round(back * 2), 0);
    if (!beast) ctx.rotate(-Math.round(back * 0.08 / 0.025) * 0.025);
  } else if (frame === 3) {
    // The blow goes out with a step of the body, and settles.
    const since = isRelease(e.state) ? e.st / 0.12 : (u - hitAt) / 0.2;
    ctx.translate(Math.round(4 * clamp(1 - since, 0, 1)), 0);
  } else if (frame === 1) {
    if (!flier) ctx.translate(0, -1);
  } else if (Math.abs(e.body.vx) < 12) {
    ctx.translate(0, Math.floor(Math.sin(time * 3) * 0.65));
  }
  paint(ctx, sprite, frame, height, e.flash);
  ctx.restore();
  // The glint over a wind-up tells the time: it opens as the blow nears and goes white just before it lands.
  if (windup) {
    const x = Math.round(e.x) + e.face * 9, y = Math.round(e.y - height - 2), n = 1 + Math.round(p * 3);
    ctx.fillStyle = left < 0.13 ? '#ffffff' : '#ffbf77';
    ctx.fillRect(x, y - n, 1, n * 2 + 1);
    ctx.fillRect(x - n, y, n * 2 + 1, 1);
  }
  return true;
}

/** Called in EchoUnit's local space, inside its existing summon/recall clipping and aura. */
export function drawEchoSprite(ctx: Ctx, u: EchoUnit): boolean {
  const sprite = echoes[u.inst.species];
  if (!available(sprite)) return false;
  const progress = u.move ? u.st / u.move.T : u.anim.u;
  const frame = spriteFrame(u.state, progress, u.body.vx, (G.time + u.id) * 9, u.move?.hitU ?? 0.55);
  ctx.save();
  paint(ctx, sprite, frame, u.kit.h * 1.08, u.flash);
  // Evolution marks distinguish the three existing stages without changing their stats.
  if (u.inst.stage > 0) {
    ctx.fillStyle = u.inst.stage >= 2 ? '#fff4ce' : '#dcb76c';
    ctx.fillRect(-4, -u.kit.h - 5, 2, 2);
    ctx.fillRect(2, -u.kit.h - 5, 2, 2);
    if (u.inst.stage >= 2) ctx.fillRect(-1, -u.kit.h - 8, 2, 3);
  }
  ctx.restore();
  return true;
}
