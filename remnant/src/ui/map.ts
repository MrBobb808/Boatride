// Journey, Map: one chapter's rooms at a time, filling the page. It is moved with a finger, two fingers, the wheel, the
// + and - buttons or, by the arrows once the map itself is pressed; a room tapped says its name; Altars lists every lamp
// kindled. Drawn when something changes, never on a clock; the rooms' walls are painted once each into small pictures.
import { G } from '../game/ctx';
import { ROOMS, chapterOf } from '../game/rooms';
import type { RoomDef } from '../game/tiles';
import { CHAPTERS } from '../game/chapters';
import { guidePoint } from '../game/guide';
import { altarStops } from '../game/travel';
import { TILE } from '../game/tiles';
import { FONT_READ } from '../render/draw';
import { clamp } from '../core/math';
import { sfx } from '../audio/audio';
import { h } from './dom';
import { ic, loz, button, details, row } from './kit';
import { group, type PageCtx } from './page';

const INK = { ground: '#100F16', room: '#2A2735', wall: '#3B374A', edge: '#7A7389', here: '#4A3D1E', hereWall: '#665528', bone: '#F2ECDF', gold: '#E8BF66', dim: '#9F98AC' };
const COUNTED = (id: string) => id !== 'trial_arena' && !ROOMS[id].secret && !id.startsWith('wild_');
/** Where the map stands: a chapter, how near, and what is in its middle (in the map's own squares). */
let ch = 0, was = 0, zoom = 1, mid: { x: number; y: number } | null = null, said: string | null = null;

/** The chapter the hero is in (from the arena, the one he will go back to). */
const chapterHere = () => { const at = G.world.room.id; return chapterOf(at === 'trial_arena' ? String(G.save.flags.trial_return ?? 'valley_camp').split('|')[0] : at); };
const share = (list: string[]) => { const seen = new Set(G.save.visited); return list.length ? Math.floor((100 * list.filter((id) => seen.has(id)).length) / list.length) : 0; };
const title = (n: number) => CHAPTERS.find((c) => c.n === n)?.title ?? "Remnant's Rest";
const roman = (n: number) => CHAPTERS.find((c) => c.n === n)?.roman ?? '';

const walls = new Map<string, HTMLCanvasElement>();
/** The solid parts of a room, one dot for each two tiles. */
function wallsOf(rm: RoomDef, here: boolean) {
  const key = rm.id + (here ? '+' : '');
  let c = walls.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil(rm.w / 2); c.height = Math.ceil(rm.h / 2);
    const x = c.getContext('2d')!; x.fillStyle = here ? INK.hereWall : INK.wall;
    for (let ty = 0; ty < rm.h; ty += 2) for (let tx = 0; tx < rm.w; tx += 2) { const t = rm.rows[ty][tx]; if (t === '#' || t === 'B') x.fillRect(tx / 2, ty / 2, 1, 1); }
    walls.set(key, c);
  }
  return c;
}

export function mapPage(c: PageCtx) {
  const s = G.save, here = chapterHere(), goal = guidePoint(), goalCh = goal ? chapterOf(goal.target.room) : 0;
  const seen = new Set(s.visited), chapters = [...new Set([here, ...s.visited.filter((id) => ROOMS[id] && id !== 'trial_arena' && !id.startsWith('wild_')).map((id) => chapterOf(id))])].sort((a, b) => a - b);
  // It opens where he is, and stays on another chapter only until he goes to one.
  if (!chapters.includes(ch) || was !== here) { ch = was = here; zoom = 1; mid = null; said = null; }
  // A hidden room (a host build's) is on the map only once entered.
  const rooms = Object.values(ROOMS).filter((rm) => chapterOf(rm.id) === ch && !rm.id.startsWith('wild_') && rm.id !== 'trial_arena' && (!rm.secret || seen.has(rm.id)));
  const all = Object.keys(ROOMS).filter(COUNTED), pc = share(all.filter((id) => chapterOf(id) === ch));
  const B = rooms.reduce((b, r) => ({ x0: Math.min(b.x0, r.map.x), y0: Math.min(b.y0, r.map.y), x1: Math.max(b.x1, r.map.x + r.w / 16), y1: Math.max(b.y1, r.map.y + r.h / 16) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
  const canvas = h('canvas'), wrap = h('div', { class: 'map-wrap', tabindex: '0', role: 'button', 'data-nav': '', 'data-k': 'map_view', 'aria-label': 'The map. Press to move it with the arrows.' }, canvas);
  const word = h('p', { class: 'map-word', role: 'status' });
  const you = ROOMS[G.world.room.id], me = you && rooms.includes(you) ? { x: you.map.x + G.world.player.x / TILE / 16, y: you.map.y + G.world.player.y / TILE / 16 } : null;
  let W = 1, H = 1, K = 1, asked = 0;
  const em = Math.round(12 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs-n')) || 1));
  const fit = () => Math.min((W - 24) / (B.x1 - B.x0), (H - 24) / (B.y1 - B.y0));
  const X = (v: number) => W / 2 + (v - mid!.x) * K, Y = (v: number) => H / 2 + (v - mid!.y) * K;
  const measure = () => {
    const r = wrap.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height); canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };
  const draw = () => {
    asked = 0;
    K = fit() * zoom;
    // Whole, it sits in the middle; nearer, it may be moved until an edge of it is in the middle.
    const c0 = { x: (B.x0 + B.x1) / 2, y: (B.y0 + B.y1) / 2 }, roomX = Math.max(0, (B.x1 - B.x0) / 2 - W / 2 / K + 1), roomY = Math.max(0, (B.y1 - B.y0) / 2 - H / 2 / K + 1);
    mid = { x: clamp(mid?.x ?? c0.x, c0.x - roomX, c0.x + roomX), y: clamp(mid?.y ?? c0.y, c0.y - roomY, c0.y + roomY) };
    paint(canvas.getContext('2d')!);
  };
  const redraw = () => { if (!asked) asked = requestAnimationFrame(draw); };
  const near = (by: number, at?: { x: number; y: number }) => {
    const was = K, z = clamp(zoom * by, 1, 8), p = at ?? { x: W / 2, y: H / 2 };
    // The buttons draw nearer to the hero; a finger or the wheel, to where it is.
    if (!at && zoom === 1 && me && by > 1) mid = { ...me };
    const m = { x: mid!.x + (p.x - W / 2) / was, y: mid!.y + (p.y - H / 2) / was };
    zoom = z; K = fit() * z;
    if (at) mid = { x: m.x - (p.x - W / 2) / K, y: m.y - (p.y - H / 2) / K };
    redraw();
  };
  const paint = (x: CanvasRenderingContext2D) => {
    x.clearRect(0, 0, W, H); x.lineWidth = 1; x.imageSmoothingEnabled = false;
    for (const pass of [0, 1]) for (const rm of rooms) {
      const been = seen.has(rm.id), cur = rm === you;
      if (Number(been) !== pass) continue;
      const rx = X(rm.map.x), ry = Y(rm.map.y), rw = (rm.w / 16) * K, rh = (rm.h / 16) * K;
      if (!been) { x.setLineDash([3, 4]); x.strokeStyle = INK.edge; x.strokeRect(rx, ry, rw, rh); x.setLineDash([]); continue; }
      x.fillStyle = cur ? INK.here : INK.room; x.fillRect(rx, ry, rw, rh);
      x.drawImage(wallsOf(rm, cur), rx, ry, rw, rh);
      x.strokeStyle = cur ? INK.gold : INK.edge; x.lineWidth = cur || rm.id === said ? 2 : 1; x.strokeRect(rx, ry, rw, rh); x.lineWidth = 1;
    }
    for (const rm of rooms) {
      if (!seen.has(rm.id)) continue;
      const rw = (rm.w / 16) * K, rh = (rm.h / 16) * K;
      { x.font = `400 ${em}px ${FONT_READ}`; x.textAlign = 'left'; const w = x.measureText(rm.name).width; if (w < rw - 14 && rh > em + 22) { x.fillStyle = INK.ground; x.globalAlpha = 0.8; x.fillRect(X(rm.map.x) + 3, Y(rm.map.y) + 3, w + 8, em + 5); x.globalAlpha = 1; x.fillStyle = rm === you ? INK.gold : INK.bone; x.fillText(rm.name, X(rm.map.x) + 7, Y(rm.map.y) + em + 4); } }
      for (const e of rm.ents) if (e.t === 'altar') { const lit = s.altarsLit.includes(e.id); lozenge(x, X(rm.map.x) + (e.x / rm.w) * rw, Y(rm.map.y) + (e.y / rm.h) * rh - 4, 5, lit); }
    }
    const g = goal && ROOMS[goal.target.room];
    if (goal && g && rooms.includes(g)) star(x, X(g.map.x + goal.target.x / TILE / 16), Y(g.map.y + goal.target.y / TILE / 16) - 4);
    if (me) { x.beginPath(); x.arc(X(me.x), Y(me.y) - 2, 5, 0, 7); x.fillStyle = INK.gold; x.fill(); x.lineWidth = 2; x.strokeStyle = INK.ground; x.stroke(); }
  };
  const tell = (x: number, y: number) => {
    const mx = mid!.x + (x - W / 2) / K, my = mid!.y + (y - H / 2) / K, hit = rooms.find((r) => mx >= r.map.x && my >= r.map.y && mx <= r.map.x + r.w / 16 && my <= r.map.y + r.h / 16);
    said = hit?.id ?? null; word.textContent = hit ? (seen.has(hit.id) ? hit.name : 'Not yet found') : '';
    redraw();
  };
  // Fingers: one moves it, two draw it nearer, a tap names a room.
  const down = new Map<number, { x: number; y: number }>(); let moved = 0, apart = 0;
  const local = (e: PointerEvent | WheelEvent) => { const r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  wrap.addEventListener('pointerdown', (e) => { try { wrap.setPointerCapture(e.pointerId); } catch { /* already gone */ } down.set(e.pointerId, local(e)); moved = 0; apart = 0; });
  wrap.addEventListener('pointermove', (e) => {
    const was = down.get(e.pointerId); if (!was) return;
    const p = local(e); down.set(e.pointerId, p); moved += Math.abs(p.x - was.x) + Math.abs(p.y - was.y);
    if (down.size === 1) { if (moved > 6) { mid = { x: mid!.x - (p.x - was.x) / K, y: mid!.y - (p.y - was.y) / K }; redraw(); } }
    else { const [a, b] = [...down.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (apart) near(d / apart, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); apart = d; }
  });
  const up = (e: PointerEvent) => { const p = down.get(e.pointerId); down.delete(e.pointerId); apart = 0; if (p && e.type === 'pointerup' && moved <= 6 && !down.size) { moved = 99; tell(p.x, p.y); } };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  wrap.addEventListener('wheel', (e) => { e.preventDefault(); near(e.deltaY < 0 ? 1.18 : 1 / 1.18, local(e)); }, { passive: false });
  // The arrows: pressed, the map takes them until it is pressed again or left.
  let held = false;
  const hold = (v: boolean) => { held = v; wrap.classList.toggle('held', v); c.keys(v ? (a) => {
    if (a === 'back' || a === 'confirm') { hold(false); return true; }
    const d = a === 'left' ? [-1, 0] : a === 'right' ? [1, 0] : a === 'up' ? [0, -1] : a === 'down' ? [0, 1] : null;
    if (!d) return false;
    mid = { x: mid!.x + (d[0] * 60) / K, y: mid!.y + (d[1] * 60) / K }; redraw(); return true;
  } : null); };
  wrap.addEventListener('click', (e) => { if (e.detail === 0) { sfx('ui'); if (zoom === 1 && !held) near(2); hold(!held); } });
  wrap.addEventListener('blur', () => { if (held) hold(false); });

  const go = (n: number) => { ch = n; zoom = 1; mid = null; said = null; c.rerender(); }, i = chapters.indexOf(ch);
  const tight = c.mini && !c.tall, step = (by: number, icon: string, k: string, label: string) => button('', () => go(chapters[(i + by + chapters.length) % chapters.length]), { icon, cls: 'sq', k, label });
  const el = h('div', { class: 'pg mapp' },
    h('div', { class: 'map-head' }, chapters.length > 1 ? step(-1, 'prev', 'map_prev', 'The chapter before') : null,
      h('div', null, h('h2', null, ch ? `Chapter ${roman(ch)}` : title(0)), h('p', { class: 'sub', 'data-k': 'explored', 'data-all': String(share(all)) }, `${ch ? title(ch) + ', ' : ''}${pc}% explored`)),
      chapters.length > 1 ? step(1, 'next', 'map_next', 'The next chapter') : null,
      goalCh !== ch && goal && chapters.includes(goalCh) ? button(tight ? '' : [loz(), `To Chapter ${roman(goalCh)}`], () => go(goalCh), { k: 'map_goal', icon: tight ? 'star' : undefined, cls: tight ? 'sq' : '', label: `Where the story leads, Chapter ${roman(goalCh)}` }) : null),
    wrap,
    h('div', { class: 'map-foot' }, h('div', { class: 'map-key' }, word, h('p', { class: 'marks', 'aria-hidden': 'true' }, h('span', null, h('i', { class: 'you' }), 'You'), h('span', null, loz('lit'), 'Altar'), h('span', null, ic('star', 'in'), 'Objective'))),
      button('+', () => near(1.6), { cls: 'sq', k: 'map_in', label: 'Nearer' }), button('−', () => near(1 / 1.6), { cls: 'sq', k: 'map_out', label: 'Farther' }),
      tight ? button('', () => altars(go), { k: 'map_altars', icon: 'lamp', cls: 'sq', label: `Altars, ${s.altarsLit.length}` }) : button(`Altars, ${s.altarsLit.length}`, () => altars(go), { k: 'map_altars', off: s.altarsLit.length ? null : 'No altars yet' })));
  if (said && rooms.some((r) => r.id === said)) word.textContent = ROOMS[said].name;
  const watch = new ResizeObserver(() => { if (wrap.isConnected) measure(); else watch.disconnect(); });
  watch.observe(wrap);
  return el;
}

function lozenge(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, full: boolean) {
  x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath();
  if (full) { x.fillStyle = INK.bone; x.fill(); } else { x.strokeStyle = INK.dim; x.stroke(); }
}
function star(x: CanvasRenderingContext2D, cx: number, cy: number) {
  x.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 3.4 : 8; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  x.closePath(); x.fillStyle = INK.gold; x.fill(); x.strokeStyle = INK.ground; x.lineWidth = 1.5; x.stroke();
}

/** Every lamp kindled, the chapter shown first; one pressed opens its chapter's map. */
function altars(go: (ch: number) => void) {
  const stops = altarStops(), lit = G.save.altarsLit.filter((id) => stops[id]).map((id) => stops[id]), chs = [...new Set(lit.map((a) => a.chapter))].sort((a, b) => Number(b === ch) - Number(a === ch) || a - b);
  const close = details('Altars kindled', chs.flatMap((n) => [group(n ? `Chapter ${roman(n)}, ${title(n)}` : title(0)), ...lit.filter((a) => a.chapter === n).map((a) => row({ k: 'map_altar_' + a.id, go: () => { close(); ch = n; zoom = 1; mid = null; said = a.room; go(n); }, name: a.name, sub: ROOMS[a.room].name === a.name ? undefined : ROOMS[a.room].name }))]), 'altars_card');
}
