// The Ascend tab: how far the next Ascension is, what it gives beside what he is now, what stays and what begins again,
// what each one brings, and the tree its Seals are spent in. Every number is read from ascendView (defs.ts), the same
// reading the bar over the wall and the Ascension itself use. Its words for the way there are here too, so the bar, the
// tab and the welcome card say the same.
import * as D from './defs';
import * as A from './ascension';
import { el, svg, say, heading } from './bits';
import { sfx } from '../../../../remnant/src/audio/audio';
import type { Watch } from '../../scenes/Watch';

const upper = (s: string) => s[0].toUpperCase() + s.slice(1);
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
/** The gate whose fall reaches best stage `at`, or 0 when it lies between two gates. */
const gateBefore = (at: number) => ((at - 1) % 10 === 0 ? (at - 1) / 10 : 0);
export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Where the next Ascension waits: "gate 2", or "stage 60". */
export const riseWhere = (v: D.AscendView) => { const g = gateBefore(v.at); return g ? `gate ${g}` : `stage ${v.at}`; };
/** The line by the gold bar over the wall. */
export const riseLabel = (v: D.AscendView) => (v.ready ? `Ready · ${plural(v.seals, 'Seal')}` : `Ascension at ${riseWhere(v)}`);
/** The welcome card's line. */
export function riseAway(v: D.AscendView) {
  if (v.ready) return 'Ascension ready';
  const gates = Math.floor((v.at - 1) / 10) - Math.floor((v.have - 1) / 10), left = v.at - v.have;
  return gates > 0 ? `${COUNT[gates] ?? gates} gate${gates === 1 ? '' : 's'} to the next Ascension` : `${COUNT[left] ?? left} stage${left === 1 ? '' : 's'} to the next Ascension`;
}
/** How far the way to it is, 0 to 1. */
export const riseShare = (v: D.AscendView) => Math.max(0, Math.min(1, (v.have - v.start) / Math.max(1, v.at - v.start)));
/** The gates along the way, as shares of it (its end is the Ascension itself). */
export function risePips(v: D.AscendView) {
  const out: number[] = [];
  for (let s = Math.floor((v.start - 1) / 10) * 10 + 11; s < v.at; s += 10) out.push((s - v.start) / (v.at - v.start));
  return out;
}
/** The small wing at the way's end. */
export const WING = 'M3 6c7-1 13 2 18 11-4-1-6-1-9 1-1-3-2-5-4-6 1 0 2-1 2-2-2 0-5-1-7-4z';

/** The gold way to the next Ascension: a track, its gates as pips, and the wing at its end. */
export class RiseBar {
  root = el('span', 'wt-way');
  private fill = el('b');
  private pips = el('span', 'pips');
  private sig = '';
  constructor() {
    const track = el('span', 'track'), wing = el('i', 'wing');
    wing.innerHTML = svg(WING);
    track.append(this.fill, this.pips);
    this.root.append(track, wing);
  }
  set(v: D.AscendView) {
    const w = `${(riseShare(v) * 100).toFixed(1)}%`, sig = `${v.start}:${v.at}`;
    if (this.fill.style.width !== w) this.fill.style.width = w;
    if (sig === this.sig) return;
    this.sig = sig; this.pips.textContent = '';
    for (const p of risePips(v)) { const i = el('i'); i.style.left = `${p * 100}%`; this.pips.appendChild(i); }
  }
}

export interface AscendHost {
  sc: Watch;
  body: HTMLElement;
  /** Draw a tab again. */
  show(tab: 'up' | 'ascend'): void;
  toast(text: string, sec?: number): void;
  /** "Not yet": the button over the wall folds away until more Seals are on offer. */
  notYet(): void;
}

/** Build the tab; the returned call keeps its numbers true while it is open. */
export function buildAscend(host: AscendHost): () => void {
  const { sc, body } = host, w = sc.w, v = D.ascendView(w), n = w.ascensions + 1;

  // ---- the way to it
  const track = el('div', 'wt-track' + (v.ready ? ' ready' : '')), bar = new RiseBar(), line = el('p');
  track.dataset.k = 'wt_track';
  track.append(...heading(`${upper(A.nth(n))} Ascension`, `The watch is relieved and Elior begins the wall again from stage ${v.start}, stronger. Each Seal adds 5% to every blow and every coin and makes the whole 2% stronger again, so Seals grow on each other; each of the first eight Ascensions adds a quarter besides. The further past the gate he goes first, the more Seals it pays.`), bar.root, line);
  body.appendChild(track);

  // ---- before and after
  const card = el('div', 'wt-ba');
  card.dataset.k = 'wt_before_after';
  card.appendChild(el('div', 'hd', v.ready ? 'Before and after' : 'What it will give'));
  const row = (name: string) => {
    const r = el('div', 'r'), now = el('span'), after = el('b'), x = el('em');
    r.append(el('small', '', name), now, el('i', '', '→'), after, x);
    card.appendChild(r);
    return (a: string, b: string, by: string) => { say(now, a); say(after, b); say(x, by); };
  };
  const blows = row('Blows'), coins = row('Coins'), seals = row('Seals');
  if (v.gift) {
    const g = el('div', 'gift'), ic = el('i'), t = el('span');
    ic.innerHTML = svg(v.gift.icon);
    t.append(el('b', '', v.gift.name), el('small', '', v.gift.line));
    g.append(ic, t); g.dataset.k = 'wt_gift';
    card.appendChild(g);
  }
  body.appendChild(card);

  const keeps = el('div', 'wt-keeps');
  for (const [head, text] of [['Stays', 'Watch level, shadows, relics, blades, skills, feats, Seals and the tree.'], ['Begins again', 'stage, coins, upgrades.']] as const) {
    const p = el('p'); p.append(el('b', '', `${head}: `), text); keeps.appendChild(p);
  }
  body.appendChild(keeps);

  // ---- the button: two taps, and never a dead one
  const act = el('div', 'wt-rise-act' + (v.ready ? ' ready' : ''));
  let armed = 0, since = 0;
  const rest = () => `Ascend for ${plural(D.ascendView(w).seals, 'Seal')}`;
  if (v.ready) {
    const go = el('button', 'wt-btn hot wt-big', rest()), no = el('button', 'wt-btn wt-big', 'Not yet');
    go.dataset.k = 'wt_ascend'; no.dataset.k = 'wt_not_yet';
    const disarm = () => { clearTimeout(armed); armed = 0; if (go.isConnected) { go.textContent = rest(); go.classList.remove('armed'); } };
    go.onclick = () => {
      // (Two quick taps are one: the second must have been able to read what it says.)
      if (armed && performance.now() - since < 350) return;
      if (!armed) { since = performance.now(); sfx('uiOpen', { vol: 0.6 }); go.textContent = 'Tap again: begin a new watch'; go.classList.add('armed'); armed = window.setTimeout(disarm, 4000); return; }
      clearTimeout(armed); armed = 0;
      sc.beginAscension();
      host.show('ascend');
    };
    no.onclick = () => { sfx('uiBack'); disarm(); host.notYet(); };
    act.append(go, no);
  } else {
    const back = el('button', 'wt-btn wt-big', 'Back to the wall');
    back.dataset.k = 'wt_back';
    back.onclick = () => { sfx('uiBack'); host.show('up'); };
    act.appendChild(back);
  }
  body.appendChild(act);

  buildLadder(body, w);
  if (w.seals > 0 || A.spent(w) > 0) buildTree(host);
  else {
    const shut = el('div', 'wt-shut', 'The tree opens with your first Seals');
    shut.dataset.k = 'wt_tree_shut';
    body.appendChild(shut);
  }

  const ready = v.ready, by = (a: number, b: number) => (b > a * 1.005 ? `×${(b / a).toFixed(2)}` : '');
  const live = () => {
    const now = D.ascendView(w);
    // The gate fell while the page was open: it is drawn again, with its button.
    if (now.ready !== ready) { host.show('ascend'); return; }
    bar.set(now);
    const g = gateBefore(now.at);
    say(line, now.ready ? `Ready. Staying to stage ${now.nextSealStage} makes it ${now.sealsAtNext} Seals.`
      : `${g ? `Gate ${g}'s holder must fall.` : `Stage ${now.at} must be reached.`} You are at stage ${w.stage}.`);
    blows(D.fmt(now.now.atk), D.fmt(now.after.atk), by(now.now.atk, now.after.atk));
    coins(`×${times(now.now.coins)}`, `×${times(now.after.coins)}`, by(now.now.coins, now.after.coins));
    seals(String(w.seals), String(w.seals + now.seals), `+${now.seals}`);
    if (ready && !armed) { const go = act.firstElementChild as HTMLElement; say(go, rest()); }
  };
  live();
  return live;
}
const times = (x: number) => (x < 1000 ? x.toFixed(2) : D.fmt(x));

/** What each Ascension brings: the first five by name, then the lamps to the twelfth. */
function buildLadder(body: HTMLElement, w: D.WatchSave) {
  body.append(...heading('What each one brings'));
  const ul = el('ul', 'wt-ladder');
  ul.dataset.k = 'wt_ladder';
  const step = (cls: string, icon: string, num: string, name: string, line: string) => {
    const li = el('li', cls), ic = el('i'), t = el('span');
    ic.innerHTML = svg(icon);
    t.append(el('b', '', name), el('small', '', line));
    li.append(ic, t, el('em', '', num));
    ul.appendChild(li);
    return li;
  };
  const ROMAN = ['I', 'II', 'III', 'IV', 'V'], state = (at: number) => (w.ascensions >= at ? 'got' : w.ascensions + 1 === at ? 'next' : '');
  for (const g of A.GIFTS) step(state(g.at), g.icon, w.ascensions >= g.at ? '✓' : ROMAN[g.at - 1], g.name, g.line);
  const lit = A.lampsLit(w), from = A.GIFTS.length + 1, lamp = A.giftAt(A.LAMPS_MAX)!;
  const li = step(lit >= A.LAMPS_MAX ? 'got' : lit >= from - 1 ? 'next' : '', lamp.icon, lit >= A.LAMPS_MAX ? '✓' : 'VI to XII', 'The lamps on the wall', `One an Ascension, ${A.LAMPS_MAX} in all. ${lit ? `${lit} lit.` : 'None lit yet.'}`);
  const row = el('div', 'lamps');
  for (let i = 0; i < A.LAMPS_MAX; i++) row.appendChild(el('i', i < lit ? 'on' : i === lit ? 'to' : ''));
  li.children[1].appendChild(row);
  body.appendChild(ul);
}

/** Each branch of the tree's mark and colour. */
const BRANCH_LOOK: Record<A.Branch, { d: string; c: string }> = {
  blade: { d: 'M14.5 4.5L20 4l-.5 5.5L9 20l-5-5zM5 14l5 5M3 21l3-3', c: '#ff8a5c' },
  wall: { d: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4', c: '#5ccbff' },
  wealth: { d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M15 9.5c0-1-1.3-1.5-3-1.5s-3 .6-3 1.8 1.4 1.6 3 2 3 .9 3 2.1-1.3 1.9-3 1.9-3-.5-3-1.5', c: '#ffc94d' },
};
/** The Ascension tree: three branches of ranks bought with Seals, kept through every Ascension. */
function buildTree(host: AscendHost) {
  const { sc, body } = host, w = sc.w, free = A.sealsFree(w), inTree = A.spent(w);
  body.append(...heading('The Ascension tree', `Seals buy ranks here, and the ranks stay through every Ascension. A Seal in the tree keeps its strength too: the tree only chooses where it points. Each branch opens step by step, and its last step changes how a watch goes. Clear the tree at any time to get every Seal back and choose again.`));
  const sum = el('div', 'wt-fsum');
  for (const [k, v, c] of [['Seals to place', String(free), 'var(--aqua)'], ['In the tree', String(inTree), 'var(--violet)'], ['Every Seal', `×${times(D.sealBonus(w.seals))}`, 'var(--amber)']] as const) {
    const d = el('div'); d.style.setProperty('--fc', c); d.append(el('b', '', v), document.createTextNode(k)); sum.appendChild(d);
  }
  sum.dataset.k = 'wt_seals';
  body.appendChild(sum);
  for (const br of Object.keys(A.BRANCHES) as A.Branch[]) {
    const look = BRANCH_LOOK[br], box = el('div', 'wt-br'), hd = el('div', 'hd'), ic = el('i'), t = el('div');
    box.style.setProperty('--bc', look.c);
    ic.innerHTML = svg(look.d);
    t.append(el('b', '', A.BRANCHES[br].name), el('small', '', A.BRANCHES[br].line));
    hd.append(ic, t); box.appendChild(hd);
    for (const n of A.NODES.filter((x) => x.branch === br)) {
      const r = A.rankOf(w, n.id), why = A.blocked(w, n.id), row = el('div', 'wt-node' + (why === 'locked' ? ' locked' : ''));
      row.dataset.k = 'wt_node_' + n.id;
      const info = el('div'), pips = el('div', 'wt-pips');
      for (let i = 0; i < n.max; i++) pips.appendChild(el('i', i < r ? 'on' : ''));
      info.append(el('b', '', n.name), el('small', r ? 'now' : '', r ? `${A.nodeSays(n.id, r)} · rank ${r}/${n.max}` : n.per), pips);
      if (why === 'locked' && n.needs) info.appendChild(el('small', '', `${A.NODE[n.needs[0]].name} rank ${n.needs[1]} opens it`));
      const btn = el('button', why === 'max' ? 'max' : '', why === 'max' ? 'MAX' : plural(A.nodeCost(n.id, r), 'Seal'));
      btn.dataset.k = 'wt_buy_' + n.id;
      btn.disabled = why !== null;
      btn.onclick = () => {
        if (!sc.buyNode(n.id)) return;
        sfx('lootRare', { vol: 0.5 });
        host.toast(`${n.name} · ${A.nodeSays(n.id, r + 1)}`, 2);
        const at = body.scrollTop;
        host.show('ascend');
        body.scrollTop = at;
        body.querySelector(`[data-k=wt_node_${n.id}]`)?.classList.add('bought');
      };
      row.append(info, btn);
      box.appendChild(row);
    }
    body.appendChild(box);
  }
  const reset = el('button', 'wt-btn wt-big', inTree ? `Clear the tree (${inTree} Seals back)` : 'The tree is clear');
  reset.dataset.k = 'wt_tree_reset';
  reset.disabled = inTree <= 0;
  let armed = false;
  reset.onclick = () => {
    if (!armed) { armed = true; reset.textContent = 'Tap again: clear every rank'; return; }
    const n = sc.resetTree(); host.toast(`The tree is clear · ${n} Seals to place`, 2.2); host.show('ascend');
  };
  body.appendChild(reset);
}
