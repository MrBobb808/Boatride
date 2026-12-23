// How the game writes a number, everywhere (menus, HUD, toasts, both editions): whole numbers with separators, a share or
// a multiplier as a percent with one decimal at most, and never a raw float, NaN or minus nothing. "Now" and "then"
// always use the same form.
const ok = (v: number) => (Number.isFinite(v) ? v : 0);
/** 1,004,899 */
export const int = (v: number) => (Math.round(ok(v)) || 0).toLocaleString('en-US');
const UNITS: [number, string][] = [[1e3, 'K'], [1e6, 'M'], [1e9, 'B'], [1e12, 'T'], [1e15, 'Q']];
/** Whole up to ten million (a hundred thousand where it must be `tight`), then three figures: 12.3M, 1.31B. */
export function num(v: number, tight = false) {
  v = ok(v);
  const a = Math.abs(v);
  if (Math.round(a) < (tight ? 1e5 : 1e7)) return int(v);
  let i = UNITS.length - 1;
  while (i > 0 && a < UNITS[i][0]) i--;
  let n = a / UNITS[i][0];
  // 999.96 of one unit is 1.00 of the next.
  if (n >= 999.5 && i < UNITS.length - 1) { i++; n = 1; }
  return (v < 0 ? '-' : '') + (n >= 1000 ? int(n) : n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0)) + UNITS[i][1];
}
const trim = (v: number, d: number) => { const t = Math.abs(v).toFixed(d).replace(/\.0+$/, ''); return (v < 0 && Number(t) ? '-' : '') + (Math.abs(v) >= 1000 ? int(Math.abs(v)) : t); };
/** A fraction as a percent, and a multiplier's too: 0.125 is 12.5%, 0.9 is 90%, 3.56 is 356%. */
export const pct = (v: number) => trim(ok(v) * 100, 1) + '%';
/** Seconds: whole, one decimal under three. */
export const secs = (v: number) => (Math.abs(ok(v)) < 3 ? trim(ok(v), 1) : int(v)) + ' s';
export const ms = (v: number) => int(v) + ' ms';
/** One decimal at most, where a fraction means something (a gear line, a share by hand): 12.5, 3. */
export const dec = (v: number) => trim(ok(v), 1);
/** "1 point", "23 points" */
export const count = (n: number, one: string, many = one + 's') => `${int(n)} ${Math.round(n) === 1 ? one : many}`;
/** How long: 7 h 15 min, or 12 min. */
export function span(s: number) { const m = Math.floor(Math.max(0, ok(s)) / 60), hr = Math.floor(m / 60); return hr ? `${int(hr)} h ${m % 60} min` : `${m} min`; }

const SMALL = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'from', 'in', 'into', 'is', 'not', 'of', 'on', 'or', 'over', 'the', 'to', 'under', 'with']);
/** A name written all in capitals, set as a name: "THE VALLEY OF BONES" is The Valley of Bones. Numerals, NEW GAME+, the
 * grades SS and SSS and the LORD's name keep theirs; anything with a small letter in it is left as it was written. */
export function calm(t: string) {
  if (/[a-z]/.test(t) || !/[A-Z]{2}/.test(t)) return t;
  return t.replace(/[A-Z][A-Z'’]*/g, (w, i: number) => /^(LORD|KJV|[IVX]{2,}|S{2,3})$/.test(w) || w === 'I' ? w : i > 0 && SMALL.has(w.toLowerCase()) && !/[.:!?] *$/.test(t.slice(0, i)) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase());
}
/** A line of news as its few bold words and the rest: "Balm: 5 left" is Balm, then 5 left. */
export function headline(t: string): [string, string] {
  const m = /^(.{2,46}?)(?: — | · |: |[.!] (?=["“A-Z0-9]))([^]+)$/.exec(t);
  return m ? [m[1], m[2].replace(/ · /g, ', ')] : [t.replace(/ · /g, ', '), ''];
}
