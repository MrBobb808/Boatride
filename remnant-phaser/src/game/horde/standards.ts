// The standards on the camp's page: nine lands with three pennants each, drawn as small shapes that read without colour
// (a raised one is filled, a bare one an outline), and what the next of them opens. What they are kept in is board.ts.
import { h } from '../../../../remnant/src/ui/dom';
import { head } from '../../../../remnant/src/ui/runPage';
import { BIOMES, type LandId } from './defs';
import { LAND_IDS, OPENS, STANDARDS, standardsOf, type HordeSave } from './board';

const NS = 'http://www.w3.org/2000/svg';
export const SAYS = ['its monarch felled', 'under a hardship', 'never under half health'];
const count = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);

/** Three pennants on their staves. */
export function pennants(bits: number, scale = 1) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 45 18'); s.setAttribute('width', String(45 * scale)); s.setAttribute('height', String(18 * scale)); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${count(bits)} of 3`); s.setAttribute('style', 'flex:none');
  for (let i = 0; i < 3; i++) {
    const on = !!(bits & (1 << i)), x = 1.5 + i * 15, p = document.createElementNS(NS, 'path'), staff = document.createElementNS(NS, 'path');
    staff.setAttribute('d', `M${x} 1V17`); staff.setAttribute('stroke', on ? '#f0c25c' : 'currentColor'); staff.setAttribute('stroke-width', '1.4'); staff.setAttribute('opacity', on ? '1' : '.55');
    p.setAttribute('d', `M${x} 2h10.5l-3.2 3.6 3.2 3.6H${x}Z`); p.setAttribute('fill', on ? '#f0c25c' : 'none'); p.setAttribute('stroke', on ? '#f0c25c' : 'currentColor'); p.setAttribute('stroke-width', '1.1'); p.setAttribute('opacity', on ? '1' : '.55');
    s.append(p, staff);
  }
  return s;
}

/** The camp's section: the nine lands, and what comes next. */
export function standardsSection(rec: HordeSave) {
  const n = standardsOf(rec), next = OPENS.find((o) => n < o.at);
  return [head('Standards', `${n} of ${STANDARDS}`),
    h('div', { 'data-k': 'hz_standards', style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10.2em),1fr));gap:2px 14px' }, LAND_IDS.map((id: LandId) => h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:28px' },
      h('span', { style: 'min-width:0' }, BIOMES.find((b) => b.id === id)!.name.replace(/^The /, '')), pennants(rec.lands?.[id] ?? 0, 0.92)))),
    h('p', { class: 'dim', style: 'margin:6px 0 0' }, 'Three in each land: its monarch felled, felled under a hardship, and felled with you never under half health.'),
    next ? h('p', { 'data-k': 'hz_next_standard', style: 'margin:4px 0 0' }, h('b', { class: 'gold' }, `At ${next.at}: `), next.says) : null];
}
