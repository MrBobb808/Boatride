// Settings → Accessibility → Colour vision: a correction for the three common kinds of colour blindness. A foe's red
// mark, a rarity's colour and the health bar's green all have to read for every player (the accessibility research
// in POLISH_PLAN §21). It is a daltonize matrix: what a dichromat cannot tell apart (the original less its
// simulation) is moved into the channels they can see. One 3×3 colour matrix, so it costs one pass. It is kept apart
// from the menus so the first screen can apply it without loading them (like textSize.ts). The DOM gets it as an SVG
// filter; a host with its own renderer (the Phaser build's cameras) reads `colorVisionMatrix` for its canvas.
import { settings } from '../core/settings';

export type ColorVision = 'off' | 'protanopia' | 'deuteranopia' | 'tritanopia';

/** How each kind sees sRGB (Machado, Oliveira and Fernandes 2009, severity 1), rows red, green, blue. */
const SIMULATE: Record<Exclude<ColorVision, 'off'>, readonly number[]> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
/** Where the unseen difference goes: red–green losses into green and blue, a blue–yellow loss into red and green. */
const SHIFT_RG = [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1];
const SHIFT_B = [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0];

/** The correction, a 3×3 matrix by rows (I + shift × (I − simulation)), or null when off. */
export function colorVisionMatrix(kind: ColorVision | undefined = settings.colorVision): number[] | null {
  if (!kind || kind === 'off' || !Object.prototype.hasOwnProperty.call(SIMULATE, kind)) return null;
  const s = SIMULATE[kind], e = kind === 'tritanopia' ? SHIFT_B : SHIFT_RG, m: number[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    let v = i === j ? 1 : 0;
    for (let k = 0; k < 3; k++) v += e[i * 3 + k] * ((k === j ? 1 : 0) - s[k * 3 + j]);
    m.push(v);
  }
  return m;
}

const FILTER_ID = 'remnant-cv';
/** The elements the DOM filter is put on (the host says which: the original filters its whole page). */
let targets = ['ui'];

/** Apply the setting to the DOM; call at start (with the targets) and whenever it changes. */
export function applyColorVision(ids?: string[]) {
  if (ids) targets = ids;
  const m = colorVisionMatrix();
  let svg: Element | null = document.getElementById(FILTER_ID + '-svg');
  if (m && !svg) {
    const made = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    made.id = FILTER_ID + '-svg';
    made.setAttribute('aria-hidden', 'true');
    made.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
    made.innerHTML = `<filter id="${FILTER_ID}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix"/></filter>`;
    document.body.appendChild(made);
    svg = made;
  }
  if (m && svg) {
    const v = [m[0], m[1], m[2], 0, 0, m[3], m[4], m[5], 0, 0, m[6], m[7], m[8], 0, 0, 0, 0, 0, 1, 0];
    svg.querySelector('feColorMatrix')!.setAttribute('values', v.map((x) => +x.toFixed(5)).join(' '));
  }
  for (const id of targets) {
    const el = document.getElementById(id);
    if (el) el.style.filter = m ? `url(#${FILTER_ID})` : '';
  }
}
