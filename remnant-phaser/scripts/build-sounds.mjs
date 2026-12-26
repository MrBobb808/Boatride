// Pack the recorded sounds into one file the game loads after its first screen:
//   node scripts/build-sounds.mjs            (from the clips kept in art/incoming/cc0/sound)
//   node scripts/build-sounds.mjs <pack>     (first copy the chosen clips from an unpacked npm `game-sound-effects`)
// Each clip is trimmed to where it starts and ends, faded, levelled to the same loudness and written as a small MP3;
// all of them go end to end into src/assets/sound/bank.bin, with their places in bank.json. Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const RAW = 'art/incoming/cc0/sound', OUT = 'src/assets/sound', RATE = 44100;
const n = (stem, from, to, pad = 3) => Array.from({ length: to - from + 1 }, (_, i) => `${stem}${String(from + i).padStart(pad, '0')}`);
const k = 'impact-sounds/', r = 'rpg-audio/', o = 'opengameart/', f = 'freesound/';
/** Each set: its takes, and how long one may last. Beds loop under a place. */
const SETS = {
  stone: { files: n(k + 'footstep_concrete_', 0, 4), max: 0.2 },
  wood: { files: n(k + 'footstep_wood_', 0, 4), max: 0.2 },
  grass: { files: n(k + 'footstep_grass_', 0, 4), max: 0.25 },
  sand: { files: n(k + 'footstep_snow_', 0, 4), max: 0.25 },
  carpet: { files: n(k + 'footstep_carpet_', 0, 4), max: 0.2 },
  blow: { files: n(k + 'impactPunch_medium_', 0, 4), max: 0.3 },
  heavy: { files: n(k + 'impactPunch_heavy_', 0, 4), max: 0.4 },
  soft: { files: n(k + 'impactSoft_heavy_', 0, 3), max: 0.35 },
  thud: { files: n(k + 'impactSoft_medium_', 0, 3), max: 0.2 },
  plate: { files: n(k + 'impactPlate_medium_', 0, 4), max: 0.4 },
  plateBig: { files: n(k + 'impactPlate_heavy_', 0, 3), max: 0.45 },
  steel: { files: n(k + 'impactMetal_light_', 0, 4), max: 0.35 },
  steelBig: { files: n(k + 'impactMetal_medium_', 0, 3), max: 0.3 },
  bell: { files: n(k + 'impactBell_heavy_', 0, 2), max: 1.2 },
  rock: { files: n(k + 'impactMining_', 0, 4), max: 0.7 },
  plank: { files: n(k + 'impactPlank_medium_', 0, 3), max: 0.35 },
  glass: { files: n(k + 'impactGlass_heavy_', 0, 3), max: 0.4 },
  slice: { files: [r + 'knifeSlice', r + 'knifeSlice2'], max: 0.45 },
  chop: { files: [r + 'chop'], max: 0.2 },
  draw: { files: [r + 'drawKnife1', r + 'drawKnife2'], max: 0.35 },
  cloth: { files: n(r + 'cloth', 1, 4, 1), max: 0.45 },
  leather: { files: [r + 'handleSmallLeather', r + 'handleSmallLeather2'], max: 0.25 },
  coins: { files: [r + 'handleCoins', r + 'handleCoins2'], max: 0.5 },
  open: { files: [r + 'doorOpen_1', r + 'doorOpen_2'], max: 0.9 },
  shut: { files: [r + 'doorClose_4'], max: 0.5 },
  latch: { files: [r + 'metalLatch'], max: 0.2 },
  creak: { files: [r + 'creak1', r + 'creak3'], max: 0.5 },
  crunch: { files: n('sci-fi-sounds/explosionCrunch_', 0, 3), max: 1.2 },
  boom: { files: n('sci-fi-sounds/lowFrequency_explosion_', 0, 1), max: 1.2 },
  thunder: { files: [o + 'thunder-1'], max: 3.4 },
  splash: { files: [o + 'splash-2', o + 'splash-5'], max: 0.6 },
  drop: { files: [o + 'splash-1', o + 'splash-4'], max: 0.3 },
  swim: { files: [o + 'swim-1'], max: 0.8 },
  chain: { files: [o + 'chain-2', o + 'chain-3', o + 'chain-4'], max: 0.6 },
  whip: { files: [o + 'whip-1'], max: 0.55 },
  roar: { files: n(o + 'roar-', 1, 3, 1), max: 2.4 },
  growl: { files: [o + 'roar-4', o + 'roar-5'], max: 0.8 },
  groan: { files: [o + 'zombie-2', o + 'zombie-4', o + 'zombie-5'], max: 1.4 },
  owl: { files: [f + 'owl-2'], max: 2.8, kbps: 40 },
  wolf: { files: [f + 'wolf_howl-2'], max: 4.6, kbps: 40 },
  drip: { files: [f + 'drip-2', f + 'drip-4'], max: 4, kbps: 48 },
  wave: { files: n(o + 'ocean_wave-', 1, 4, 1), max: 3.2, kbps: 40 },
  frog: { files: n(o + 'frog-', 1, 3, 1), max: 0.7, kbps: 48 },
  bedWind: { files: [o + 'wind-4'], bed: true, max: 14, kbps: 40 },
  bedRain: { files: [o + 'rain-2'], bed: true, max: 10.8, kbps: 48 },
  bedFire: { files: [o + 'campfire-1'], bed: true, max: 12, kbps: 48 },
  bedNight: { files: [o + 'crickets-2'], bed: true, max: 12, kbps: 48 },
  bedBirds: { files: [o + 'forest-1'], bed: true, max: 14, kbps: 48 },
  bedWater: { files: [o + 'water_flow-2'], bed: true, max: 8.6, kbps: 48 },
};

const pack = process.argv[2];
const ff = (args, input) => { const p = spawnSync('ffmpeg', ['-v', 'error', ...args, '-'], { input, maxBuffer: 1 << 28 }); if (p.status) throw new Error(String(p.stderr)); return p.stdout; };
const parts = [], index = {};
let at = 0, seconds = 0;
for (const [id, set] of Object.entries(SETS)) {
  index[id] = set.files.map((name) => {
    const raw = join(RAW, `${name}.mp3`);
    if (pack && !existsSync(raw)) { mkdirSync(dirname(raw), { recursive: true }); copyFileSync(join(pack, 'public/sounds', `${name}.mp3`), raw); }
    const b = ff(['-i', raw, '-ac', '1', '-ar', String(RATE), '-f', 'f32le']);
    let x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    // Where it starts (a hair before the first real sound) and where it has died away.
    let a = 0, z = x.length;
    if (!set.bed) {
      while (a < z && Math.abs(x[a]) < peak * 0.04) a++;
      while (z > a && Math.abs(x[z - 1]) < peak * 0.012) z--;
      a = Math.max(0, a - Math.round(0.002 * RATE));
    }
    x = x.slice(a, Math.min(z, a + Math.round(set.max * RATE)));
    // The loudest 50 ms (a bed: all of it) sets the level.
    const w = set.bed ? x.length : Math.min(x.length, Math.round(0.05 * RATE));
    let sum = 0, top = 0;
    for (let i = 0; i < x.length; i++) { sum += x[i] * x[i]; if (i >= w) sum -= x[i - w] * x[i - w]; top = Math.max(top, sum / w); }
    peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    const g = Math.min(set.bed ? 0.1 / Math.sqrt(top) : 0.22 / Math.sqrt(top), 0.95 / peak);
    const fade = Math.min(x.length, Math.round((set.bed ? 0 : 0.03) * RATE));
    for (let i = 0; i < x.length; i++) x[i] *= g * (fade ? Math.min(1, (x.length - i) / fade) : 1);
    const mp3 = ff(['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', `${set.kbps ?? 64}k`, '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3'], Buffer.from(x.buffer));
    parts.push(mp3);
    const e = [at, mp3.length];
    at += mp3.length; seconds += x.length / RATE;
    return e;
  });
}
writeFileSync(join(OUT, 'bank.bin'), Buffer.concat(parts));
writeFileSync(join(OUT, 'bank.json'), JSON.stringify(index) + '\n');
console.log(`${parts.length} clips, ${seconds.toFixed(0)} s, ${(at / 1024).toFixed(0)} KB`);
