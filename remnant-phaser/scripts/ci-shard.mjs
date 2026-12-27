// Runs one shard of the browser checks listed in scripts/ci-tests.txt (NEXT_PLAN.md A2): `node scripts/ci-shard.mjs 2 8`
// runs the checks dealt to shard 2 (by length, below), one after another against the built dist/. A failed check
// does not stop the shard: every check runs, the failures are listed at the end, and the shard fails if any did.
// With no arguments it runs the whole list (the same as CI, on one machine).
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const [shard = 0, of = 1] = process.argv.slice(2).map(Number);
const list = readFileSync(new URL('./ci-tests.txt', import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
// A check that exists but is not listed would never run: say so in every shard.
const skip = new Set(['ci-shard.mjs', 'serve.mjs', 'rich-save.mjs', 'horde-rig.mjs', 'reach.mjs', 'keep-up.mjs', 'postbuild.mjs', 'assemble-pages.mjs', 'cutover.mjs', 'balance-report.mjs', 'perf.mjs', 'build-phys.mjs', 'wild-bot.mjs', ...list]);
const unlisted = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.mjs') && !skip.has(f));
if (unlisted.length) console.log(`Not in ci-tests.txt (not run by CI): ${unlisted.join(', ')}`);

// The long checks' seconds on a runner, rounded (from the shards' own logs); any other counts as 25. Longest first, each
// goes to the shard with the least to do, so no shard keeps a deploy waiting for the others' time over again.
const SECS = {
  'first-session.mjs': 530, 'counsel.mjs': 490, 'ch14-bosses.mjs': 355, 'wilderness-roads.mjs': 335, 'horde.mjs': 315,
  'classic-bosses.mjs': 315, 'ultimates.mjs': 280, 'ch14.mjs': 255, 'wilderness-look.mjs': 245, 'ch14-walls.mjs': 235,
  'waymarks.mjs': 210, 'third-forms.mjs': 210, 'uri.mjs': 190, 'posts-rest.mjs': 190, 'posts.mjs': 185,
  'menu-fit.mjs': 180, 'tyrus.mjs': 180, 'bosses.mjs': 175, 'animation-motion.mjs': 155, 'hud-layout.mjs': 150,
  'auto-battle.mjs': 145, 'posts-ways.mjs': 145, 'journey.mjs': 145, 'ch14-salt.mjs': 130, 'legends.mjs': 125,
  'north.mjs': 125, 'marks.mjs': 125, 'reactions.mjs': 115, 'foe-motion.mjs': 115, 'style-pays.mjs': 100,
  'newgame-plus.mjs': 100, 'posts-old.mjs': 95, 'form-crash.mjs': 95, 'combat-moves.mjs': 90, 'story-flow.mjs': 90,
  'gods.mjs': 90, 'crowds.mjs': 90, 'barak.mjs': 85, 'powers.mjs': 85, 'screen-fx.mjs': 80, 'menu-care.mjs': 80,
  'wilderness-ground.mjs': 80, 'fire.mjs': 75, 'wilderness-depth.mjs': 75, 'horde-board.mjs': 75, 'home.mjs': 70,
  'ink-blows.mjs': 70, 'lens-fx.mjs': 70, 'visuals.mjs': 65, 'horde-field.mjs': 65, 'wings.mjs': 65,
};
const secsOf = (f) => SECS[f] ?? 25, load = new Array(of).fill(0), home = new Map();
for (const f of [...list].sort((a, b) => secsOf(b) - secsOf(a) || list.indexOf(a) - list.indexOf(b))) {
  const s = load.indexOf(Math.min(...load));
  load[s] += secsOf(f); home.set(f, s);
}
const mine = list.filter((f) => home.get(f) === shard), failed = [];
console.log(`Shard ${shard} of ${of}: ${mine.length} checks, about ${Math.round(load[shard] / 60)} min\n`);
for (const script of mine) {
  const t = Date.now();
  console.log(`::group::${script}`);
  // One that hangs is stopped and named, or it would hold a release for hours without a word.
  const limit = Math.max(900, secsOf(script) * 2.5);
  const r = spawnSync(process.execPath, [`scripts/${script}`], { stdio: 'inherit', timeout: limit * 1000 });
  console.log('::endgroup::');
  const secs = ((Date.now() - t) / 1000).toFixed(0);
  if (r.status === 0) console.log(`ok    ${script} (${secs} s)`);
  else { failed.push(script); console.log(`FAIL  ${script} (${secs} s, ${r.error?.code === 'ETIMEDOUT' ? 'hung: stopped at its limit' : `exit ${r.status ?? r.signal}`})`); }
}
if (failed.length) { console.error(`\n${failed.length} failed: ${failed.join(', ')}`); process.exit(1); }
console.log(`\nShard ${shard}: all ${mine.length} passed`);
