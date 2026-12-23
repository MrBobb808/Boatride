// The one number formatter (remnant/src/core/fmt.ts) and its two writers of names and news: its table, both signs, zero, the very large, and what is no number.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { resolve } from 'node:path';

const out = await build({ entryPoints: [resolve(import.meta.dirname, '../../remnant/src/core/fmt.ts')], bundle: true, format: 'esm', write: false });
const f = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const table = [
  [f.int, [[0, '0'], [-0.2, '0'], [604.2121970778013, '604'], [1004899, '1,004,899'], [-1234.6, '-1,235'], [NaN, '0'], [Infinity, '0']]],
  [f.num, [[978263.42, '978,263'], [9999999, '9,999,999'], [12345678, '12.3M'], [1308000000, '1.31B'], [4.2e12, '4.20T'], [999.96e6, '1.00B'], [123.4e6, '123M'], [-12345678, '-12.3M'], [NaN, '0']]],
  [(v) => f.num(v, true), [[99999, '99,999'], [123456, '123K'], [623037, '623K'], [1004899, '1.00M']]],
  [f.pct, [[0.9, '90%'], [0.125, '12.5%'], [0.7541, '75.4%'], [0, '0%'], [-0.0301, '-3%'], [12.5, '1,250%'], [3.5608, '356.1%'], [1.05, '105%'], [9.999, '999.9%'], [NaN, '0%']]],
  [f.secs, [[1.2, '1.2 s'], [2, '2 s'], [14.4, '14 s'], [0, '0 s']]],
  [f.ms, [[599.7, '600 ms']]],
  [f.dec, [[15.212197077801306, '15.2'], [3, '3'], [3.25, '3.3'], [12.04, '12'], [-0.04, '0'], [10.05, '10.1']]],
];
for (const [fn, rows] of table) for (const [v, want] of rows) assert.equal(fn(v), want, `${fn.name || 'num, tight'}(${v})`);
assert.deepEqual([f.count(1, 'point'), f.count(2300, 'point'), f.span(26112), f.span(200)], ['1 point', '2,300 points', '7 h 15 min', '3 min']);
// Names written in capitals become names; numerals, the LORD's name and what already has small letters keep theirs.
for (const [v, want] of [['THE VALLEY OF BONES', 'The Valley of Bones'], ['CHAPTER XIV', 'Chapter XIV'], ['LIGHTNING OF THE LORD', 'Lightning of the LORD'], ["REMNANT'S REST", "Remnant's Rest"], ['Boss Rush II', 'Boss Rush II'], ['MENE', 'Mene'], ['GRADE SSS', 'Grade SSS'], ['Refined I', 'Refined I']]) assert.equal(f.calm(v), want);
for (const [v, want] of [['Balm · 5 left', ['Balm', '5 left']], ['Tirzah joins', ['Tirzah joins', '']], ['Rested · health, saved · again', ['Rested', 'health, saved, again']], ['Clear the nearby guards first. Then open it.', ['Clear the nearby guards first', 'Then open it.']]]) assert.deepEqual(f.headline(v), want);
console.log(`fmt: ${table.reduce((n, t) => n + t[1].length, 4)} figures as they should be written`);
