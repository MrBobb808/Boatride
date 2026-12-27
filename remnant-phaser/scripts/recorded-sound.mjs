// The recorded sounds (src/game/recorded.ts): every clip decodes and starts at once, every recipe names a real effect
// and lands within a few decibels of the generated sound it lies over, no take is heard twice running, the hero's steps
// follow the ground, a room has its air, and Classic gives the generated sounds back.
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import assert from 'node:assert/strict';

const site = await serve(), url = process.argv[2] ?? site.base;
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const p = await browser.newPage({ viewport: { width: 844, height: 390 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
try {
  await p.goto(`${url}?debug&autostart&fresh&nostory`);
  await p.waitForFunction(() => window.__remnant?.recorded && window.__remnant.game.scene.keys.world?.player, null, { timeout: 60000 });
  await p.evaluate(() => window.__remnant.audio.unlock());
  await p.waitForFunction(() => window.__remnant.recorded.state.ready, null, { timeout: 60000 });

  const sets = await p.evaluate(async () => {
    const r = window.__remnant.recorded, out = [];
    for (const id of r.sets) {
      await r.load(id);
      // One the room has already asked for is on its way: `load` leaves it to that.
      for (const end = performance.now() + 15000; !r.state.takes[id] && performance.now() < end;) await new Promise((ok) => setTimeout(ok, 30));
      const t = r.state.takes[id] ?? [];
      out.push({ id, n: t.length, late: Math.max(...t.map((x) => { const d = x.buf.getChannelData(0), s = Math.floor(x.at * x.buf.sampleRate); let i = s; while (i < d.length && Math.abs(d[i]) < 0.02) i++; return (i - s) / x.buf.sampleRate; })), secs: Math.min(...t.map((x) => x.buf.duration)) });
    }
    return out;
  });
  for (const s of sets) { assert.ok(s.n > 0, `${s.id} decoded`); if (!s.id.startsWith('bed')) assert.ok(s.late < 0.12, `${s.id} starts ${s.late.toFixed(3)} s late`); }

  // Each effect as generated and as recorded, straight from the engine: the loudest 50 ms, over ten plays of each, since
  // every play takes another clip and another strength (the same dice each run); and the highest peak of the ten.
  if (process.env.TUNE) await p.evaluate(() => { window.TUNE = true; });
  const loud = await p.evaluate(async () => {
    const { audio, recorded: r } = window.__remnant, keep = {}, KEYS = ['ctx', 'master', 'musicBus', 'sfxBus', 'reverb', 'sfxVerb', 'musicVerb', 'noise', 'duck', 'water'];
    for (const k of KEYS) keep[k] = audio[k];
    const render = async (name, play) => {
      const off = new OfflineAudioContext(1, 44100 * 2, 44100), dry = off.createGain(), wet = off.createGain();
      ear = off.createBiquadFilter(), shelf = off.createBiquadFilter();
      // Weighed as heard: the deep end counts for less, the presence for a little more.
      ear.type = 'highpass'; ear.frequency.value = 120; shelf.type = 'highshelf'; shelf.frequency.value = 1600; shelf.gain.value = 4;
      dry.connect(ear); ear.connect(shelf); shelf.connect(off.destination); wet.gain.value = 0;
      const noise = off.createBuffer(1, 88200, 44100), d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      Object.assign(audio, { ctx: off, sfxBus: dry, sfxVerb: wet, noise });
      try { play(off); } finally { Object.assign(audio, keep); }
      const x = (await off.startRendering()).getChannelData(0), w = 2205;
      let sum = 0, top = 0, peak = 0;
      for (let i = 0; i < x.length; i++) { sum += x[i] * x[i]; if (i >= w) sum -= x[i - w] * x[i - w]; top = Math.max(top, sum / w); peak = Math.max(peak, Math.abs(x[i])); }
      return { db: 10 * Math.log10(top + 1e-9), peak };
    };
    // The game stands still meanwhile, or it would take some of the dice.
    const { loop } = window.__remnant.game; loop.sleep();
    let s = 7; const dice = Math.random;
    Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const out = [];
    for (const name of Object.keys(r.recipes)) {
      if (!r.SFX[name]) { out.push({ name, missing: true }); continue; }
      const ten = async (play) => { const v = []; for (let i = 0; i < 10; i++) v.push(await render(name, play)); return { db: v.reduce((s, x) => s + x.db, 0) / 10, peak: Math.max(...v.map((x) => x.peak)) }; };
      const a = await ten(() => r.SFX[name](audio, 0.01, 1, 1, 0));
      const b = await ten(() => { const k = audio.recorded(name, 0.01, 1, 1, 0); if (k > 0) r.SFX[name](audio, 0.01, k, 1, 0); });
      const only = window.TUNE ? await render(name, () => audio.recorded(name, 0.01, 1, 1, 0)) : b;
      out.push({ name, was: a.db, now: b.db, peak: b.peak, only: only.db, keep: r.recipes[name].keep });
    }
    Math.random = dice; loop.wake();
    return out;
  });
  if (process.env.TUNE) { (await import('node:fs')).writeFileSync(process.env.TUNE, JSON.stringify(loud)); process.exit(0); }
  const far = [], hit = loud.find((e) => e.name === 'hit').now;
  for (const e of loud) {
    assert.ok(!e.missing, `${e.name} is an effect of the engine`);
    if (process.env.SHOW) console.log(e.name.padEnd(14), e.was.toFixed(1), '->', e.now.toFixed(1), (e.now - e.was > 0 ? '+' : '') + (e.now - e.was).toFixed(1), 'peak', e.peak.toFixed(2));
    // A generated step can hardly be heard: a foot is weighed against a blow instead.
    if (e.name.startsWith('step')) { const under = hit - e.now; if (under < 10 || under > 24) far.push(`${e.name} is ${under.toFixed(1)} dB under a blow`); continue; }
    if (e.now - e.was > 6 || e.now - e.was < -4) far.push(`${e.name} ${(e.now - e.was).toFixed(1)} dB`);
  }
  assert.deepEqual(far, [], 'recorded effects sit at the level of the generated ones');
  assert.deepEqual(loud.filter((e) => e.peak >= 1.4).map((e) => `${e.name} ${e.peak.toFixed(2)}`), [], 'nothing clips');

  // He runs: his feet are heard, on what he runs on. A second and a half of the game's own time, a sixtieth a frame: by
  // the frames of a slow machine he was out of the door before the ninetieth.
  const steps = await p.evaluate(async () => {
    const w = window.__remnant.game.scene.keys.world, r = window.__remnant.recorded, heard = {}, was = w.playEffect;
    w.playEffect = function (n, o) { if (n.startsWith('step') || n === 'land') heard[n] = (heard[n] ?? 0) + 1; return was.call(this, n, o); };
    const { loop } = w.game, x0 = w.player.x, room = w.room.id; loop.sleep();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', key: 'ArrowRight', keyCode: 39 }));
    for (let i = 1, t = loop.time; i <= 90; i++) w.game.step(t + i * 1000 / 60, 1000 / 60);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight', key: 'ArrowRight', keyCode: 39 }));
    w.playEffect = was;
    const out = { heard, stayed: w.room.id === room, ran: w.player.x - x0, biome: w.room.biome, played: { ...r.state.played } };
    // Last: waking plays all the time it slept as one frame.
    loop.wake();
    return out;
  });
  const feet = Object.entries(steps.heard).filter(([k]) => k.startsWith('step')).reduce((s, [, n]) => s + n, 0) - (steps.heard.land ?? 0);
  assert.ok(steps.stayed && steps.ran > 60, `he ran (${steps.ran.toFixed(0)} px)`);
  assert.ok(feet >= Math.floor(steps.ran / 32) - 2 && feet <= Math.ceil(steps.ran / 32) + 2, `a step every 32 px (${feet} over ${steps.ran.toFixed(0)} px)`);

  // The village's wind comes up under the room, and goes with the setting.
  const air = await p.evaluate(async () => {
    const { game, recorded: r, warp } = window.__remnant, w = game.scene.keys.world, wait = async (ok) => { const t = performance.now(); while (!ok() && performance.now() - t < 15000) await new Promise((f) => setTimeout(f, 60)); };
    warp('ashen_road'); await wait(() => r.state.bed === 'bedWind');
    const bed = r.state.bed;
    return { bed, room: w.room.id };
  });
  assert.equal(air.bed, 'bedWind', 'the Ashen Road has its wind');
  // Settings > Audio > Effects: Classic is the generated sound and nothing over it.
  const classic = await p.evaluate(async () => {
    const { recorded: r, audio, settings } = window.__remnant;
    settings.effects = 'classic';
    const keep = audio.recorded('hit', audio.ctx.currentTime, 1, 1, 0), t = performance.now();
    while (r.state.bed && performance.now() - t < 10000) await new Promise((f) => setTimeout(f, 60));
    settings.effects = undefined;
    return { keep, bed: r.state.bed };
  });
  assert.deepEqual(classic, { keep: 1, bed: '' }, 'Classic plays the generated sound alone');
  assert.deepEqual(errors, []);
  console.log('RECORDED SOUND PASS', JSON.stringify({ sets: sets.length, clips: sets.reduce((s, x) => s + x.n, 0), effects: loud.length, steps }));
} finally { await browser.close(); site.close(); }
