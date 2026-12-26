// Recorded sound over the generated effects: steps on stone, wood, grass and ash, steel on plate, bodies struck, water,
// chains, thunder, and the air of each place. The clips (CC0: art/incoming/cc0/CREDITS.md) are one file made by
// scripts/build-sounds.mjs, fetched after the first screen. Every effect keeps its name: a recipe below lays one or two
// takes over it and says how much of the generated sound stays beneath. No recipe, no recording yet, or Settings >
// Audio > Effects on Classic: the generated effect plays as it always has.
import { audio, SFX } from '../classic/shim/audio';
import { settings } from '../classic/shim/settings';
import { music } from '../../../remnant/src/audio/music';
import bankUrl from '../assets/sound/bank.bin?url';
import index from '../assets/sound/bank.json';

export type SetId = keyof typeof index;
/** A set, its volume, and (optional) speed, reverb and seconds after the effect begins. */
type Layer = readonly [set: SetId, vol: number, rate?: number, verb?: number, after?: number];
interface Recipe { keep: number; play: readonly Layer[] }
const rx = (keep: number, ...play: Layer[]): Recipe => ({ keep, play });

export const RECIPES: Record<string, Recipe> = {
  // The ground.
  step: rx(0.15, ['stone', 0.38, 1, 0.06]), stepWood: rx(0.15, ['wood', 0.26, 1, 0.04]),
  stepGrass: rx(0, ['grass', 0.32, 1, 0.02]), stepAsh: rx(0, ['sand', 0.26, 1, 0.02]),
  land: rx(0.4, ['thud', 0.6, 1, 0.08], ['cloth', 0.14, 1.2]),
  jump: rx(0.5, ['cloth', 0.09, 1.25]), dash: rx(0.7, ['cloth', 0.21, 0.9, 0.1]), wingBeat: rx(0.8, ['cloth', 0.61, 0.6]),
  // Steel and bodies.
  swing: rx(0.75, ['slice', 0.14, 1.15, 0.08]), swingHeavy: rx(0.8, ['slice', 0.23, 0.72, 0.15]), swingSpear: rx(0.8, ['slice', 0.1, 1.4]),
  hit: rx(0.4, ['blow', 0.97, 1, 0.12], ['chop', 0.27, 1.1, 0.05]),
  hitHeavy: rx(0.5, ['heavy', 1.5, 1, 0.2], ['chop', 0.4, 0.8, 0.08]),
  punch: rx(0.6, ['heavy', 1.3, 0.9, 0.15]), crit: rx(0.8, ['steel', 0.29, 1.2, 0.2]),
  hitMetal: rx(0.4, ['plate', 0.5, 1, 0.2], ['steel', 0.16, 1, 0.15]),
  block: rx(0.4, ['plateBig', 0.92, 1, 0.25], ['steelBig', 0.33, 1, 0.15]),
  parry: rx(0.8, ['steel', 0.48, 0.9, 0.5], ['bell', 0.26, 1.5, 0.6]), parryPerfect: rx(0.85, ['steel', 0.14, 1.1, 0.6], ['bell', 0.08, 1.8, 0.7]),
  clash: rx(0.5, ['steelBig', 0.49, 1, 0.3], ['steel', 0.24, 1.1, 0.3]),
  shieldBash: rx(0.5, ['plateBig', 1.1, 0.9, 0.25]), shieldBreak: rx(0.6, ['plateBig', 1.1, 0.8, 0.4], ['plank', 0.81, 0.9, 0.2, 0.03]),
  sentinelClank: rx(0.4, ['plate', 0.23, 0.85, 0.25]), armorClank: rx(0.4, ['plate', 0.23, 1.1, 0.2]),
  sentinelSlam: rx(0.6, ['rock', 1.1, 0.9, 0.35], ['plateBig', 0.66, 0.7, 0.3]),
  slice: rx(0.7, ['slice', 0.26, 0.95, 0.2]), execute: rx(0.8, ['draw', 0.44, 0.9, 0.3]), finisherThud: rx(0.75, ['heavy', 1.2, 0.8, 0.4], ['soft', 0.82, 0.8, 0.2]),
  enemyDie: rx(0.7, ['soft', 0.51, 1, 0.15], ['cloth', 0.18, 0.8, 0.05, 0.06]), hurt: rx(0.6, ['blow', 0.4, 0.85, 0.1]),
  stagger: rx(0.7, ['soft', 0.77, 1.1, 0.1]), scaleClang: rx(0.6, ['bell', 0.66, 0.8, 0.6]),
  // The bow and the chains.
  bowDraw: rx(0.6, ['creak', 0.03, 0.8], ['leather', 0.045]), arrowThunk: rx(0.5, ['plank', 0.31, 1.3, 0.05]), arrowHit: rx(0.5, ['blow', 0.16, 1.25, 0.06]),
  chainLash: rx(0.6, ['whip', 0.2, 0.9, 0.12], ['chain', 0.15]), chainThrow: rx(0.6, ['chain', 0.14, 0.95, 0.1]), chainBite: rx(0.6, ['chain', 0.44, 1.1, 0.1], ['blow', 0.77]),
  chainSlam: rx(0.6, ['heavy', 1.1, 0.85, 0.25], ['chain', 0.48]), chainWhirl: rx(0.7, ['chain', 0.16, 1.2, 0.1]), chainRattle: rx(0.4, ['chain', 0.14, 0.85, 0.2]),
  // Stone, glass and wood.
  bossSlam: rx(0.7, ['rock', 1.4, 0.75, 0.5], ['crunch', 0.77, 0.7, 0.4]), bossStomp: rx(0.7, ['rock', 1.1, 0.8, 0.35], ['soft', 0.87, 0.7, 0.2]),
  colossusStep: rx(0.7, ['rock', 1.1, 0.65, 0.4]), stoneCrack: rx(0.5, ['rock', 1.1, 1.1, 0.35]), stoneFall: rx(0.8, ['rock', 1.2, 0.85, 0.4], ['rock', 0.66, 1.2, 0.3, 0.13]),
  wallBreak: rx(0.6, ['rock', 1.3, 0.9, 0.4], ['crunch', 0.66, 0.9, 0.3, 0.02], ['rock', 0.66, 1.3, 0.3, 0.17]),
  shatter: rx(0.7, ['glass', 0.88, 1, 0.5], ['glass', 0.62, 1.3, 0.5, 0.09]), shatterGold: rx(0.7, ['bell', 0.66, 1.3, 0.5], ['glass', 0.66, 1, 0.4, 0.05]), cupShatter: rx(0.5, ['glass', 0.77, 1.2, 0.3]),
  door: rx(0.6, ['open', 0.31, 0.8, 0.4]), chest: rx(0.8, ['latch', 0.19, 0.9, 0.2], ['creak', 0.13, 0.85, 0.2, 0.07]), pickup: rx(0.8, ['coins', 0.2, 1.05]),
  // Fire, storm and water.
  fireBurst: rx(0.7, ['crunch', 0.66, 1, 0.25]), furnaceBlast: rx(0.7, ['crunch', 0.48, 0.75, 0.4]), pillarFire: rx(0.75, ['crunch', 0.67, 0.85, 0.4]),
  thunder: rx(0.45, ['thunder', 1.2, 1, 0.5], ['boom', 0.6, 0.8, 0.4]), galeBolt: rx(0.6, ['crunch', 0.77, 1.3, 0.3]),
  splash: rx(0.35, ['splash', 0.42, 1, 0.12]), splashSmall: rx(0.4, ['drop', 0.16, 1, 0.06]), swimStroke: rx(0.5, ['swim', 0.2, 1, 0.05]), wineSplash: rx(0.4, ['splash', 0.15, 1.15, 0.2]),
  // Beasts and the dead.
  bossRoar: rx(0.65, ['roar', 0.44, 0.85, 0.5]), monarchRoar: rx(0.7, ['roar', 0.96, 0.7, 0.6]), roar: rx(0.55, ['roar', 0.43, 1, 0.3]), lion: rx(0.6, ['roar', 0.42, 1.15, 0.3]),
  houndGrowl: rx(0.5, ['growl', 0.39, 1.25, 0.08]), huskGroan: rx(0.35, ['groan', 0.19, 0.9, 0.2]), huskAttack: rx(0.5, ['groan', 0.2, 1.15, 0.15]), undyingRise: rx(0.6, ['groan', 0.28, 0.75, 0.4]),
};

/** The air of a place: what loops under it, how loud, how much of the generated bed stays, and what is heard now and then. */
interface Air { bed?: SetId; vol?: number; keep?: number; rare?: readonly [set: SetId, vol: number][] }
const STONE: Air = { rare: [['drip', 0.12]] }, NIGHT: Air = { bed: 'bedNight', vol: 0.2, keep: 0.5, rare: [['owl', 0.05]] }, OPEN: Air = { bed: 'bedWind', vol: 0.34, keep: 0.35 };
export const AIR: Record<string, Air> = {
  village: { ...OPEN, rare: [['owl', 0.05], ['wolf', 0.035]] }, valley: OPEN, plain: OPEN, dura: OPEN, riverbed: OPEN, host: OPEN, shaking: { ...OPEN, vol: 0.44 }, highplaces: OPEN,
  hunt: { ...OPEN, rare: [['wolf', 0.06], ['owl', 0.05]] }, unwalled: { bed: 'bedBirds', vol: 0.2, keep: 0.5 },
  crypt: STONE, temple: STONE, sanctum: STONE, sanctuary: STONE, tower: STONE,
  gardens: NIGHT, hiddekel: { bed: 'bedWater', vol: 0.26, keep: 0.4, rare: [['frog', 0.06]] }, river: { bed: 'bedWater', vol: 0.3, keep: 0.4 },
  grecia: { rare: [['wave', 0.22], ['wave', 0.16]], keep: 0.6 }, cinders: { bed: 'bedFire', vol: 0.4, keep: 0.6 }, furnace: { bed: 'bedFire', vol: 0.4, keep: 0.6 }, rest: { bed: 'bedFire', vol: 0.45, keep: 0.4 },
};

interface Take { buf: AudioBuffer; at: number; peak: number; even: number }
const LATER = new Set<SetId>(['owl', 'wolf', 'drip', 'wave', 'frog', 'bedWind', 'bedRain', 'bedFire', 'bedNight', 'bedBirds', 'bedWater']);
const takes: Partial<Record<SetId, Take[]>> = {}, turn: Partial<Record<SetId, number>> = {}, asked = new Set<SetId>();
let bank: Promise<ArrayBuffer> | null = null;
/** For the checks: what has played, by effect, and what is loaded. */
export const recordedState = { played: {} as Record<string, number>, ready: false, bed: '' as string, takes };

/** Decode one set. Some decoders leave the codec's silence at the head: each take starts at its first sound. */
async function load(id: SetId) {
  if (asked.has(id) || !audio.ctx || !bank) return;
  asked.add(id);
  try {
    const all = await bank, out: Take[] = [];
    for (const [at, len] of index[id]) {
      const buf = await audio.ctx.decodeAudioData(all.slice(at, at + len)), d = buf.getChannelData(0), end = Math.min(d.length, buf.sampleRate * 0.12);
      let i = 0;
      while (i < end && Math.abs(d[i]) < 0.006) i++;
      let peak = 0.01;
      for (let k = 0; k < d.length; k++) if (d[k] > peak) peak = d[k]; else if (-d[k] > peak) peak = -d[k];
      out.push({ buf: id.startsWith('bed') ? looped(buf) : buf, at: id.startsWith('bed') || i >= end ? 0 : i / buf.sampleRate, peak, even: 1 });
    }
    // The takes of a set as loud as one another: one plate was struck twice as hard as the next.
    const mean = out.reduce((s, x) => s + x.peak, 0) / out.length;
    for (const x of out) x.even = Math.min(1.5, Math.max(0.6, mean / x.peak));
    takes[id] = out;
  } catch { /* the generated sound stands in */ }
}

/** A bed that meets itself: its last second is folded under its first. */
function looped(b: AudioBuffer) {
  const d = b.getChannelData(0), n = Math.floor(b.sampleRate), cut = Math.floor(b.sampleRate * 0.06), len = d.length - n - cut * 2;
  if (len < n * 2) return b;
  const o = audio.ctx!.createBuffer(1, len, b.sampleRate), to = o.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const v = d[cut + i];
    if (i >= n) { to[i] = v; continue; }
    const u = (i / n) * Math.PI / 2;
    to[i] = v * Math.sin(u) + d[cut + len + i] * Math.cos(u);
  }
  return o;
}

function voice(id: SetId, t: number, vol: number, rate: number, pan: number, verb: number) {
  const set = takes[id], ctx = audio.ctx;
  if (!set?.length || !ctx) return false;
  // The takes go round so the same one is never heard twice running, each a touch off in pitch and strength.
  const k = turn[id] = ((turn[id] ?? -1) + 1 + (set.length > 2 && Math.random() < 0.35 ? 1 : 0)) % set.length;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = set[k].buf;
  s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
  g.gain.value = vol * set[k].even * (0.86 + Math.random() * 0.28);
  s.connect(g); g.connect(audio.out(pan, verb));
  s.start(t, set[k].at);
  return true;
}

const on = () => settings.effects !== 'classic';

function recorded(name: string, t: number, v: number, p: number, pan: number) {
  const r = RECIPES[name];
  if (!r || !on()) return 1;
  let any = false;
  for (const [set, vol, rate = 1, verb = 0, after = 0] of r.play) any = voice(set, t + after, vol * v, rate * Math.min(1.6, Math.max(0.5, p)), pan, verb) || any;
  if (!any) return 1;
  recordedState.played[name] = (recordedState.played[name] ?? 0) + 1;
  return r.keep;
}

/** Fetch the bank once and take the engine's effects. Every scene that sounds calls it; only the first does anything. */
export function installRecorded() {
  if (audio.recorded) return;
  audio.recorded = recorded;
  const begin = () => {
    if (!on() || bank || !audio.ctx) return;
    bank = fetch(bankUrl).then((r) => { if (!r.ok) throw new Error('bank'); return r.arrayBuffer(); });
    bank.catch(() => { bank = null; asked.clear(); });
    void (async () => {
      for (const id of Object.keys(index) as SetId[]) if (!LATER.has(id)) await load(id);
      recordedState.ready = true;
    })();
  };
  audio.unlockHooks.push(begin); begin();
  const hooks = (window as unknown as { __remnant?: Record<string, unknown> }).__remnant;
  if (hooks) hooks.settings = settings;
  if (hooks) hooks.recorded = { state: recordedState, recipes: RECIPES, load, sets: Object.keys(index), SFX };
}

/** The air of the room the journey is in. */
export class Soundscape {
  private bed: { s: AudioBufferSourceNode; g: GainNode; id: SetId; vol: number } | null = null;
  /** How loud the generated bed is left under it. */
  private keep = 1;
  private air: Air = {};
  private want: SetId | undefined;
  private vol = 0;
  private next = 0;

  /** A room is entered: `rain` is its weather, `indoors` muffles the open air. */
  place(biome: string, rain: boolean, indoors: boolean) {
    this.air = AIR[biome] ?? {};
    this.want = rain ? 'bedRain' : this.air.bed;
    this.vol = (rain ? 0.34 : this.air.vol ?? 0) * (indoors && biome !== 'furnace' && biome !== 'rest' ? 0.4 : 1);
    this.next = 6 + Math.random() * 8;
  }

  step(dt: number) {
    const ctx = audio.ctx;
    if (!ctx || ctx.state !== 'running' || !bank) return;
    const want = on() ? this.want : undefined;
    if (want && !takes[want]) void load(want);
    const id = want && takes[want] ? want : undefined;
    if (this.bed?.id !== id) {
      this.hush();
      if (id) {
        const s = ctx.createBufferSource(), g = ctx.createGain();
        s.buffer = takes[id]![0].buf; s.loop = true;
        g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(this.vol, ctx.currentTime + 1.6);
        s.connect(g); g.connect(audio.sfxBus); s.start(0, Math.random() * s.buffer!.duration);
        this.bed = { s, g, id, vol: this.vol };
      }
      recordedState.bed = id ?? '';
    } else if (this.bed && this.bed.vol !== this.vol) {
      this.bed.vol = this.vol;
      this.bed.g.gain.setTargetAtTime(this.vol, ctx.currentTime + 1.7, 0.6);
    }
    // A place with no bed of its own (a coast: waves now and then) still quiets the generated one.
    const keep = !on() ? 1 : id ? this.air.keep ?? 0.5 : this.want ? 1 : this.air.keep ?? 1;
    if (keep !== this.keep) music.setBed(this.keep = keep);
    if (!on() || !this.air.rare || (this.next -= dt) > 0) return;
    this.next = 11 + Math.random() * 16;
    const [set, vol] = this.air.rare[Math.floor(Math.random() * this.air.rare.length)];
    if (!takes[set]) { void load(set); this.next = 2; return; }
    voice(set, ctx.currentTime + 0.02, vol, 1, Math.random() * 1.4 - 0.7, 0.5);
  }

  hush() {
    const b = this.bed, t = audio.ctx?.currentTime ?? 0;
    this.bed = null; recordedState.bed = '';
    if (this.keep !== 1) music.setBed(this.keep = 1);
    if (!b) return;
    b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, 0.35); b.s.stop(t + 2);
  }
}

/** What the hero's foot meets: planks and one-way boards are wood whatever the place. */
export function stepName(wood: boolean, biome: string) {
  if (wood) return 'stepWood';
  if (biome === 'unwalled' || biome === 'gardens' || biome === 'hunt' || biome === 'river' || biome === 'hiddekel' || biome === 'highplaces' || biome === 'rest') return 'stepGrass';
  if (biome === 'village' || biome === 'valley' || biome === 'plain' || biome === 'dura' || biome === 'riverbed' || biome === 'host' || biome === 'shaking' || biome === 'cinders' || biome === 'plague') return 'stepAsh';
  return 'step';
}
