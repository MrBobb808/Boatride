/**
 * The run card (the pause menu's Map page while a Wilderness run is under way): the road walked and still ahead, each
 * room by its own sign, the grades won, and what the run carries, its curses first. A fork not yet reached shows as two
 * ways, never what is behind them. Every room and line of it takes the focus: a controller or the keys scroll a page
 * only by it.
 */
import { h } from '../../../../remnant/src/ui/dom';
import { int } from '../../../../remnant/src/core/fmt';
import type { Kid } from '../../../../remnant/src/ui/page';
import { runView, type RunView } from './run';
import { signArt } from './art';
import { emblemIcon, iconRow, patternIcon } from './icons';
import type { Stop } from './gen';

/** What lets the menus' focus rest on a thing that does nothing but be read. */
const READ = { 'data-nav': '', tabindex: '0' };
const NAMES: Record<Stop, string> = { fight: 'Two ways', den: 'Den', altar: 'Altar', passage: 'Passage', guardian: 'Guardian', rest: 'Well', boss: 'The Gate' };

function chip(r: RunView['road'][number]) {
  const c = document.createElement('canvas');
  c.width = c.height = r.stop ? 24 : 72;
  const g = c.getContext('2d')!;
  if (r.stop) g.drawImage(signArt(r.stop), 0, 0);
  else { g.scale(3, 3); g.strokeStyle = '#9F98AC'; g.lineWidth = 1.5; g.beginPath(); g.arc(12, 12, 11, 0, 7); g.moveTo(12, 18); g.lineTo(12, 12); g.lineTo(7, 6); g.moveTo(12, 12); g.lineTo(17, 6); g.stroke(); }
  const name = r.stop ? NAMES[r.stop] : 'A choice';
  return h('div', { ...READ, role: 'img', class: r.here ? 'here' : r.past ? 'past' : '', 'data-k': r.here ? 'run_here' : 'run_room', 'aria-label': `${name}, ${r.land}${r.grade ? `, grade ${r.grade}` : ''}${r.here ? ', you are here' : ''}` },
    c, h('span', null, name), h('b', null, r.here ? 'You' : r.grade));
}

/** The page itself, or null when no run is under way. */
export function runPage(): HTMLElement | null {
  const v = runView();
  if (!v) return null;
  const line = (label: string, says: Kid | Kid[], k?: string) => h('div', { ...READ, class: 'line', 'data-k': k }, h('span', { class: 'nm' }, label), h('div', null, says));
  const gives = (name: string, says: string) => h('p', null, h('b', null, name + '. '), says);
  /** A curse of the altar, with the words it is named from. */
  const curse = (c: RunView['curses'][number]) => h('p', { class: 'loss' }, h('b', null, c.name + '. '), c.line, h('cite', null, c.verse));
  return h('div', { class: 'pg read scroll runc', 'data-scroll': '', 'data-k': 'run_card' },
    h('section', null,
      h('h2', null, `${v.land}, room ${v.i + 1} of ${v.road.length}`),
      h('p', { class: 'now' }, [v.now[0].toUpperCase() + v.now.slice(1), v.heat ? `heat ${v.heat}` : '', v.daily ? 'Today\'s Wilderness' : ''].filter(Boolean).join(', ') + (v.fork ? `. Behind its doors: low, ${v.fork[0]}; high, ${v.fork[1]}.` : '.')),
      h('div', { class: 'road' }, v.road.map(chip))),
    h('section', null,
      h('h2', null, 'What the run carries'),
      v.curses.length ? h('div', { ...READ, class: 'line' }, h('span', { class: 'nm' }, v.curses.length > 1 ? 'Curses' : 'Curse'), h('div', { 'data-k': 'run_curses' }, v.curses.map(curse))) : line('Curses', h('p', null, 'None.'), 'run_curses'),
      v.hex ? line('Accursed chest', h('p', { class: 'loss' }, h('b', null, `${v.hex} more to fall. `), 'Until then foes\' blows bite far deeper.'), 'run_hex') : null,
      v.side ? line('Side door', h('p', null, v.side.late ? `At the ${v.side.well} well, shut at ${v.side.shut}.` : `At the ${v.side.well} well, open until ${v.side.shut}. The run's clock says ${v.side.now}.`), 'run_side') : null,
      v.power ? line('Lent power', gives(v.power.name, v.power.desc), 'run_power') : null,
      line('Manna', h('p', null, h('b', null, int(v.manna)), v.mult > 1 ? `, and ×${v.mult} from everything ahead` : ''), 'run_manna'),
      line('Strands', iconRow(v.strands.map((s) => [emblemIcon(s.id, 26), `${s.name} ${s.n}`] as const), 'run_strands')),
      v.gift ? line('Gift', [h('div', { class: 'icons' }, h('span', null, emblemIcon(v.gift.id, 26), v.gift.name)), h('p', null, v.gift.line)], 'run_gift') : null,
      v.psalms.length ? line('Psalms', h('p', null, v.psalms.join(', ')), 'run_psalms') : null,
      v.carried.length ? line('Patterns', [iconRow(v.carried.map((p) => [patternIcon(p.id, 30), p.name] as const), 'run_patterns'), h('p', { class: 'dim' }, 'Learn them at the next well, or they are lost with the run.')]) : null));
}
