// The one number formatter (remnant/src/ui/fmt.ts): its table, both signs, zero, the very large, and what is no number.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { resolve } from 'node:path';

const out = await build({ entryPoints: [resolve(import.meta.dirname, '../../remnant/src/ui/fmt.ts')], bundle: true, format: 'esm', write: false });
const f = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const table = [
  [f.int, [[0, '0'], [-0.2, '0'], [604.2121970778013, '604'], [1004899, '1,004,899'], [-1234.6, '-1,235'], [NaN, '0'], [Infinity, '0']]],
  [f.num, [[978263.42, '978,263'], [9999999, '9,999,999'], [12345678, '12.3M'], [1308000000, '1.31B'], [4.2e12, '4.20T'], [999.96e6, '1.00B'], [123.4e6, '123M'], [-12345678, '-12.3M'], [NaN, '0']]],
  [(v) => f.num(v, true), [[99999, '99,999'], [123456, '123K'], [623037, '623K'], [1004899, '1.00M']]],
  [f.pct, [[0.9, '90%'], [0.125, '12.5%'], [0.7541, '75.4%'], [0, '0%'], [-0.0301, '-3%'], [12.5, '1,250%'], [NaN, '0%']]],
  [f.mult, [[3.5608, '×3.56'], [1, '×1.00'], [0, '×0.00'], [NaN, '×0.00'], [1234.5, '×1,235']]],
  [f.secs, [[1.2, '1.2 s'], [2, '2 s'], [14.4, '14 s'], [0, '0 s']]],
  [f.ms, [[599.7, '600 ms']]],
  [f.dec, [[15.212197077801306, '15.2'], [3, '3'], [-0.04, '0'], [10.05, '10.1']]],
];
for (const [fn, rows] of table) for (const [v, want] of rows) assert.equal(fn(v), want, `${fn.name || 'num, tight'}(${v})`);
assert.deepEqual([f.count(1, 'point'), f.count(2300, 'point'), f.span(26112), f.span(200)], ['1 point', '2,300 points', '7 h 15 min', '3 min']);
console.log(`fmt: ${table.reduce((n, t) => n + t[1].length, 4)} figures as they should be written`);
