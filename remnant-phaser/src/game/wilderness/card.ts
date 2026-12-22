/**
 * The run card (the pause menu's Map page while a Wilderness run is under way): the road walked and still ahead, each
 * room by its own sign, the grades won, and what the run carries, its curses first. A fork not yet reached shows as two
 * ways, never what is behind them. Every room and line of it takes the focus: a controller or the keys scroll a page
 * only by it.
 */
import { h } from '../../../../remnant/src/ui/dom';
import { runView, type RunView } from './run';
import { signArt } from './art';
import { emblemIcon, iconRow, patternIcon } from './icons';
import type { Stop } from './gen';

/** What lets the menus' focus rest on a thing that does nothing but be read. */
const READ = { 'data-nav': '', tabindex: '0' };
const NAMES: Record<Stop, string> = { fight: 'Two ways', den: 'Den', altar: 'Altar', passage: 'Passage', guardian: 'Guardian', rest: 'Well', boss: 'The Gate' };

const read = <E extends HTMLElement>(e: E) => { for (const [k, v] of Object.entries(READ)) e.setAttribute(k, v); return e; };

function chip(r: RunView['road'][number]) {
  const c = document.createElement('canvas');
  c.width = c.height = r.stop ? 24 : 72;
  c.style.cssText = 'width:36px;height:36px;display:block;margin:0 auto;image-rendering:pixelated';
  const g = c.getContext('2d')!;
  if (r.stop) g.drawImage(signArt(r.stop), 0, 0);
  else { g.scale(3, 3); g.strokeStyle = '#8a7a9a'; g.lineWidth = 1.5; g.beginPath(); g.arc(12, 12, 11, 0, 7); g.moveTo(12, 18); g.lineTo(12, 12); g.lineTo(7, 6); g.moveTo(12, 12); g.lineTo(17, 6); g.stroke(); }
  const name = r.stop ? NAMES[r.stop] : 'A choice';
  return h('div', { ...READ, role: 'img', 'data-k': r.here ? 'run_here' : 'run_room', style: `flex:0 0 auto;min-width:62px;padding:5px 4px;border-radius:8px;text-align:center;border:1px solid ${r.here ? '#f6dea0' : 'transparent'};${r.past || r.here ? '' : 'opacity:.6;'}font-size:calc(12px*var(--fs-k,1));line-height:1.25`, 'aria-label': `${name}, ${r.land}${r.grade ? `, grade ${r.grade}` : ''}${r.here ? ', you are here' : ''}` },
    c, h('div', null, name), h('div', { style: 'color:#f6dea0;min-height:1.25em' }, r.here ? '▲ here' : r.grade ? `✓ ${r.grade}` : ''));
}

/** The page itself, or null when no run is under way. */
export function runPage(): HTMLElement | null {
  const v = runView();
  if (!v) return null;
  const line = (label: string, text: string, k?: string) => h('p', { ...READ, style: 'margin:4px 0;line-height:1.4', ...(k ? { 'data-k': k } : {}) }, h('b', { style: 'color:#f6dea0' }, `${label}: `), text);
  return h('div', { class: 'col scroll', style: 'flex:1;min-height:0', 'data-k': 'run_card' },
    h('div', { class: 'box' },
      h('h3', null, `${v.land} · room ${v.i + 1} of 13`),
      h('p', { class: 'muted', style: 'margin:0 0 6px' }, `${v.now[0].toUpperCase()}${v.now.slice(1)}${v.heat ? ` · heat ${v.heat}` : ''}${v.daily ? ' · Today\'s Wilderness' : ''}${v.fork ? ` · behind its doors: low, ${v.fork[0]}; high, ${v.fork[1]}` : ''}`),
      h('div', { style: 'display:flex;flex-wrap:wrap;gap:2px' }, v.road.map(chip))),
    h('div', { class: 'box' },
      v.curses.length
        ? h('div', { 'data-k': 'run_curses' }, v.curses.map((c) => h('p', { ...READ, style: 'margin:4px 0;line-height:1.4;color:#ffb09a' }, h('b', null, `✕ ${c.name}: `), `${c.line} ${c.verse}`)))
        : line('Curses', 'none', 'run_curses'),
      v.hex ? h('p', { ...READ, 'data-k': 'run_hex', style: 'margin:4px 0;line-height:1.4;color:#ffb09a' }, h('b', null, '✕ The accursed chest: '), `foes\' blows bite far deeper until ${v.hex} more have fallen.`) : null,
      v.side ? line('Side door', v.side.late ? `at the ${v.side.well} well, shut at ${v.side.shut}` : `at the ${v.side.well} well, open until ${v.side.shut}; the run's clock says ${v.side.now}`, 'run_side') : null,
      v.power ? line('Lent for this run', `${v.power.name}. ${v.power.desc}`, 'run_power') : null,
      line('Manna', `${v.manna}${v.mult > 1 ? `, and ×${v.mult} from everything ahead` : ''}`),
      line('Strands', ''),
      read(iconRow(v.strands.map((s) => [emblemIcon(s.id), `${s.name} ${s.n}`] as const), 'run_strands')),
      v.gift ? h('div', { style: 'display:flex;gap:8px;align-items:center' }, emblemIcon(v.gift.id), line('Gift', `${v.gift.name}. ${v.gift.line}`)) : null,
      v.psalms.length ? line('Psalms for this run', v.psalms.join(', ')) : null,
      v.carried.length ? line('Patterns carried', '(learn them at the next well)') : null,
      v.carried.length ? read(iconRow(v.carried.map((p) => [patternIcon(p.id), p.name] as const), 'run_patterns')) : null));
}
