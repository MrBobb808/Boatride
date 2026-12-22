/**
 * The one way a number is shown to the player (stats, bonuses, Power, costs, silver): whole, with thousands separators.
 * `places` keeps up to that many decimals where a fraction means something (a percentage, a gear line), and drops them
 * when they are nought: num(604.2121) is "604", num(12.04, 1) is "12", num(3.25, 1) is "3.3", num(1234567) "1,234,567".
 */
export function num(v: number, places = 0) {
  if (!Number.isFinite(v)) return v > 0 ? '∞' : '0';
  const k = 10 ** places, r = Math.round(Math.abs(v) * k + 1e-9) / k, whole = Math.floor(r), part = Math.round((r - whole) * k);
  let s = String(whole);
  for (let i = s.length - 3; i > 0; i -= 3) s = s.slice(0, i) + ',' + s.slice(i);
  if (part) s += '.' + String(part).padStart(places, '0').replace(/0+$/, '');
  return v < 0 && r ? '-' + s : s;
}
/** A share as a percentage: pct(0.1234) is "12.3%", and a multiplier's too: pct(1.05) is "105%". */
export const pct = (v: number) => num(v * 100, 1) + '%';
