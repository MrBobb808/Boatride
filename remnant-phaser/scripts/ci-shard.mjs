// Runs one shard of the browser checks listed in scripts/ci-tests.txt (NEXT_PLAN.md A2): `node scripts/ci-shard.mjs 2 8`
// runs the checks dealt to shard 2 (by length, below), one after another against the built dist/. A failed check
// does not stop the shard: every check runs, the failures are listed at the end, and the shard fails if any did.
// With no arguments it runs the whole list (the same as CI, on one machine).
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const [shard = 0, of = 1] = process.argv.slice(2).map(Number);
const list = readFileSync(new URL('./ci-tests.txt', import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
// A check that exists but is not listed would never run: say so in every shard.
const skip = new Set(['ci-shard.mjs', 'serve.mjs', 'rich-save.mjs', 'horde-rig.mjs', 'reach.mjs', 'postbuild.mjs', 'assemble-pages.mjs', 'cutover.mjs', 'balance-report.mjs', 'perf.mjs', 'build-phys.mjs', 'wild-bot.mjs', ...list]);
const unlisted = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.mjs') && !skip.has(f));
if (unlisted.length) console.log(`Not in ci-tests.txt (not run by CI): ${unlisted.join(', ')}`);

// The long checks' seconds on a runner, rounded (from the shards' own logs); any other counts as 45. Longest first, each
// goes to the shard with the least to do, so no shard keeps a deploy waiting for the others' time over again.
const SECS = {
  'classic-bosses.mjs': 900, 'first-session.mjs': 450, 'counsel.mjs': 450, 'reactions.mjs': 210, 'newgame-plus.mjs': 140, 'ch14-bosses.mjs': 380, 'ch14.mjs': 300, 'wilderness-roads.mjs': 300, 'wilderness-look.mjs': 210,
  'tyrus.mjs': 200, 'animation-motion.mjs': 200, 'auto-battle.mjs': 200, 'horde.mjs': 200, 'ch14-walls.mjs': 300, 'waymarks.mjs': 175, 'north.mjs': 160,
  'marks.mjs': 150, 'uri.mjs': 150, 'bosses.mjs': 130, 'ch14-salt.mjs': 130, 'journey.mjs': 130, 'horde-board.mjs': 120, 'horde-field.mjs': 90, 'horde-power.mjs': 75, 'crowds.mjs': 115,
  'barak.mjs': 110, 'ultimates.mjs': 260, 'third-forms.mjs': 180, 'form-crash.mjs': 75, 'foe-motion.mjs': 60, 'ink-blows.mjs': 120, 'legends.mjs': 105, 'style-pays.mjs': 95, 'lens-fx.mjs': 95, 'story-flow.mjs': 90, 'wilderness-depth.mjs': 90,
  'fire.mjs': 90, 'combat-moves.mjs': 85, 'gods.mjs': 80, 'screen-fx.mjs': 80, 'visuals.mjs': 75, 'wilderness.mjs': 75, 'economy.mjs': 75,
};
const secsOf = (f) => SECS[f] ?? 45, load = new Array(of).fill(0), home = new Map();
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
