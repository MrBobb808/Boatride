// The Watch's readouts and controls (POLISH_PLAN §18b): a bar over the wall (coins, the stage, the boss's timer, and the
// gold way to the next Ascension) and, below it, the tabs; the speed (×1, ×2, ×3) by Leave; and the skill bar along the
// foot of the wall, a button for each ability he takes in, with its wait running round it. Plain DOM, styled like the
// game's menus; built once and then only updated (text and classes, where they changed) a few times a second.
import './watch.css';
import { calm } from '../../../../remnant/src/core/fmt';
import { sfx } from '../../../../remnant/src/audio/audio';
import * as D from './defs';
import * as T from './tower';
import { actionFrame } from '../actionArt';
import bladesUrl from '../../assets/cc0/blades.png';
import vanguardUrl from '../../../../remnant/src/assets/echo-vanguard.png';
import sovereignUrl from '../../../../remnant/src/assets/echo-sovereign.png';
import veilUrl from '../../../../remnant/src/assets/foes-veil.png';
import { ECHO_SPECIES, ECHO_ROLES } from '../../../../remnant/src/game/data';
import { SHADOW_ORDER, SHADOW_ART, ROLE_ORDER, UNLOCK_COST, SHADOW_MAX, levelCost, tierOf, shadowName, shadowRole, owned, type ShadowId } from './shadows';
import type { Watch } from '../../scenes/Watch';
import { awayCap, type AwayReport } from './offline';
import * as Q from './daily';
import { FEATS, MEASURE, checkFeats, featBonus, measure, titleOf, type FeatMeasure } from './feats';
import { input } from '../../../../remnant/src/core/input';
import { pushLayer, popLayer } from '../../../../remnant/src/ui/dom';
import * as A from './ascension';
import { CAPE_STEPS } from './capes';
import { el, svg, say, heading } from './bits';
import { buildAscend, plural, riseAway, riseLabel, RiseBar } from './ascendTab';

/** The five tabs, and the pages in them: the shadows stand in Skills (a switch at its top), the feats in Hero (a row). */
type Tab = 'up' | 'skills' | 'daily' | 'hero' | 'ascend';
type Page = Tab | 'shadows' | 'feats';
const HOME_OF: Record<Page, Tab> = { up: 'up', skills: 'skills', shadows: 'skills', daily: 'daily', feats: 'hero', hero: 'hero', ascend: 'ascend' };
const SHEET_URL: Record<string, string> = { 'echo-vanguard': vanguardUrl, 'echo-sovereign': sovereignUrl, 'foes-veil': veilUrl };

/** The abilities' marks, drawn as strokes. */
const ICON: Record<D.AbilityId, string> = {
  strike: 'M12 3v13M8 12l4 5 4-5M7 21h10',
  pillar: 'M12 21c-3 0-5-2-5-5 0-4 5-6 4-13 3 3 6 7 6 13 0 3-2 5-5 5zM12 21v-5',
  phantom: 'M4 18l6-6-6-6M11 18l6-6-6-6M19 6v12',
  storm: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 4a8 8 0 0 1 8 8M20 12a8 8 0 0 1-8 8M12 20a8 8 0 0 1-8-8M4 12a8 8 0 0 1 8-8',
  comet: 'M6 20l8-8M14 12V5h7M14 5l7 7M4 4l3 3',
  balm: 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 11c0 5.5-7 10-7 10zM12 9v6M9 12h6',
  judgment: 'M12 2l2.4 6.6L21 9l-5 4.6L17.6 21 12 17.3 6.4 21 8 13.6 3 9l6.6-.4z',
};
/** Each tab's mark and colour (the new look: POLISH_PLAN §18l). */
const TAB_LOOK: Record<Tab, { label: string; d: string; c: string }> = {
  up: { label: 'Upgrade', d: 'M12 20V6M6 12l6-6 6 6M5 4h14', c: '#ffbe55' },
  skills: { label: 'Skills', d: 'M13 2L4 14h7l-1 8 9-12h-7z', c: '#5ccbff' },
  daily: { label: 'Daily', d: 'M4 9h16v11H4zM3 6h18v3H3zM12 6v14M12 6c-1-3-5-3-5-.5S12 6 12 6s5 2.5 5 0-4-2.5-5 .5', c: '#ff7b93' },
  hero: { label: 'Hero', d: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', c: '#ffd76b' },
  ascend: { label: 'Ascend', d: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', c: '#6deaf3' },
};
const FEATS_ICON = 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4';
/** Reduce motion, as the phone asks for it. */
const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Each upgrade's mark and colour. */
const TRACK_LOOK: Record<D.TrackId, { d: string; c: string }> = {
  attack: { d: 'M14.5 4.5L20 4l-.5 5.5L9 20l-5-5zM5 14l5 5M3 21l3-3', c: '#ff8a5c' },
  health: { d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', c: '#ff5f8a' },
  speed: { d: 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7', c: '#5ccbff' },
  crit: { d: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 8l1.5 2.5L16 12l-2.5 1.5L12 16l-1.5-2.5L8 12l2.5-1.5z', c: '#ffd76b' },
  regen: { d: 'M12 21c-4-2-7-6-7-11 4 0 7 2 7 6 0-4 3-6 7-6 0 5-3 9-7 11zM12 16v5', c: '#3ee6aa' },
  critDmg: { d: 'M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z', c: '#ff8d3c' },
  defense: { d: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4', c: '#8fa8ff' },
  coins: { d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M15 9.5c0-1-1.3-1.5-3-1.5s-3 .6-3 1.8 1.4 1.6 3 2 3 .9 3 2.1-1.3 1.9-3 1.9-3-.5-3-1.5', c: '#ffc94d' },
};
const fmt1 = (n: number) => D.fmt(n);
/** His picture on the Hero tab: this much of his cell (actionArt.ts: 192 px, feet at 96, 120), on a length of the wall. */
const PIC = { x: 64, y: 57, w: 66, h: 74, floor: 64 };
/** What each upgrade does, behind the page's "i": the rows themselves show the number now and after. */
const UP_HELP = `Tap a row to buy, hold it to keep buying. Attack and Health double at levels 25, 50, 100, 200 and so on. A level gives: ${D.TRACKS.map((t) => `${t.name} ${t.per.replace(' a level', '')}`).join('; ')}.`;

export class WatchUI {
  /** Everything the Watch shows over the wall, as one layer of the shared menu navigation (a controller works it). */
  private root = el('div', 'wt-root');
  private hud = el('div', 'wt-hud');
  private panel = el('div', 'wt-panel');
  private body = el('div', 'wt-body');
  private toastEl = el('div', 'wt-toast');
  private callEl = el('div', 'wt-call');
  private coins = el('div', 'wt-coins');
  private purse = document.createTextNode('');
  private rate = el('small');
  private stage = el('div', 'wt-stage');
  private bar = el('div', 'wt-bar');
  private barFill = el('b');
  private challenge = el('button', 'wt-btn hot', 'Challenge');
  private transform = el('button', 'wt-btn violet', 'Transform');
  /** The way to the next Ascension, always in sight: it opens the Ascend tab. */
  private rise = el('button', 'wt-rise');
  private riseBar = new RiseBar();
  private riseText = el('small');
  /** Ready: the same, large at the wall's edge. It opens the tab; only the tab's own two taps ascend. */
  private riseGo = el('button', 'wt-rise-go');
  /** "Not yet" folded that button away at this many Seals. */
  private folded = 0;
  private leave = el('button', 'wt-btn', 'Leave');
  private speed = el('button', 'wt-btn', '×1');
  private skillbar = el('div', 'wt-skillbar');
  private auto = el('button', 'wt-chip', 'Auto');
  private bar_: { id: D.AbilityId | null; b: HTMLButtonElement }[] = [];
  private barSig = '';
  private abCards = new Map<D.AbilityId, { root: HTMLElement; buy: HTMLButtonElement; eq: HTMLButtonElement; lv: HTMLElement }>();
  private tab: Page = 'up';
  private tabs = Object.fromEntries((Object.keys(TAB_LOOK) as Tab[]).map((k) => {
    const b = el('button', 'wt-tab' + (k === 'up' ? ' on' : '')), t = TAB_LOOK[k];
    b.innerHTML = `${svg(t.d)}<span>${t.label}</span>`; b.style.setProperty('--tc', t.c);
    return [k, b];
  })) as Record<Tab, HTMLButtonElement>;
  /** Tabs opened on this visit and not looked at yet (their dot), and news waiting for the news before it to pass. */
  private unseen = new Set<Tab>();
  private later: string[] = [];
  /** Buy one, ten, or as many as the coins allow. */
  amount: 1 | 10 | 0 = 1;
  private cards = new Map<D.TrackId, { root: HTMLButtonElement; lvl: HTMLElement; now: Text; next: HTMLElement; note: HTMLElement; cost: HTMLElement; n: HTMLElement }>();
  /** His numbers on the Hero tab: blow, health, swings, damage a second, coins a second. */
  private sl = { atk: el('b'), hp: el('b'), spd: el('b'), dps: el('b'), coins: el('b') };
  /** What keeps an open tab's own numbers true (the Ascend tab's). */
  private live: (() => void) | null = null;
  private toastT = 0;
  /** Where the bar over the wall ends (CSS px), as last placed. */
  private hudB = 0;
  private overlayEl: HTMLElement | null = null;

  constructor(private sc: Watch) {
    const top = el('div', 'wt-row');
    const rightTop = el('div', 'wt-row');
    rightTop.append(this.speed, this.leave);
    this.coins.append(el('i'), this.purse, this.rate);
    top.append(this.coins, rightTop);
    this.speed.dataset.k = 'wt_speed';
    this.speed.onclick = () => { sfx('ui'); const next = ((sc.w.speed ?? 1) % 3) + 1 as 1 | 2 | 3; sc.setSpeed(sc.w.level >= D.SPEEDS[next] ? next : 1); this.refresh(); };
    this.auto.dataset.k = 'wt_auto';
    this.auto.onclick = () => { sfx('ui'); sc.w.autoSkills = !sc.w.autoSkills; this.refresh(); };
    this.bar.appendChild(this.barFill);
    const mid = el('div', 'wt-row mid');
    const right = el('div', 'wt-row');
    right.append(this.transform, this.challenge);
    mid.append(this.stage, right);
    this.rise.append(this.riseBar.root, this.riseText);
    this.rise.dataset.k = 'wt_rise'; this.riseGo.dataset.k = 'wt_rise_go'; this.riseGo.hidden = true;
    this.rise.onclick = this.riseGo.onclick = () => { sfx('ui'); this.show('ascend'); if (input.lastDevice !== 'touch') this.tabs.ascend.focus(); };
    this.hud.append(top, mid, this.bar, this.rise);
    this.challenge.dataset.k = 'wt_challenge'; this.transform.dataset.k = 'wt_transform'; this.leave.dataset.k = 'wt_leave';
    this.challenge.onclick = () => { sfx('uiConfirm'); sc.challenge(); };
    this.transform.onclick = () => { sfx('uiConfirm'); sc.transformNow(); };
    this.leave.onclick = () => { sfx('uiBack'); sc.leave(); };
    const tabs = el('div', 'wt-tabs');
    for (const [k, b] of Object.entries(this.tabs) as [Tab, HTMLButtonElement][]) { b.dataset.k = 'wt_tab_' + k; b.onclick = () => { sfx('ui'); this.show(k); }; tabs.appendChild(b); }
    this.panel.append(this.body, tabs);
    this.root.append(this.hud, this.riseGo, this.skillbar, this.panel, this.toastEl, this.callEl);
    document.body.appendChild(this.root);
    this.buildBar();
    this.openTabs(true);
    this.show('up');
    // ○ is also "back" and L1 also a tab: the press that answered a holder's blow does not do that as well.
    let metAt = -9999;
    const met = () => performance.now() - metAt < 60;
    // A controller (POLISH_PLAN §19 phase 5): the d-pad moves between every button, ✕ presses, L1/R1 change the tab,
    // and ○ goes to Leave (one more ✕ leaves), so a stray press never takes the player out.
    pushLayer({
      el: this.root, nav: 'button, select, summary',
      onBack: () => { if (!met()) this.leave.focus(); },
      onAction: (a) => {
        // The Transform button answers what is due: his Mantle first, then the Ascension's button.
        if (a === 'transform') { if (!this.transform.hidden) this.transform.click(); else if (!this.riseGo.hidden) this.riseGo.click(); return true; }
        // The fight's own buttons answer a gate's holder, or strike once more (a mouse strikes on the wall itself).
        if (a === 'parry' || a === 'dodge' || a === 'heavy') { if (this.sc.tap()) metAt = performance.now(); return true; }
        if (a !== 'tabL' && a !== 'tabR') return false;
        if (met()) return true;
        const order = (Object.keys(this.tabs) as Tab[]).filter((t) => !this.tabs[t].hidden), k = order[(order.indexOf(HOME_OF[this.tab]) + (a === 'tabR' ? 1 : order.length - 1)) % order.length];
        sfx('ui'); this.show(k); this.tabs[k].focus();
        return true;
      },
    });
  }

  /** Place the bar at `top` and say where it ends (CSS pixels): the wall starts under it, however it wraps. */
  placeHud(top: number, landscape: boolean, split: number): number {
    // Below the status bar and the Dynamic Island: the inset comes from CSS itself (as the home screen's does), so a
    // value the phone reports late, or a measurement taken too early, never tucks the bar under them.
    this.hud.style.top = `calc(max(env(safe-area-inset-top, 0px), ${top}px) + 10px)`;
    this.hud.style.right = landscape ? `${window.innerWidth - split}px` : '0px';
    this.root.classList.toggle('wt-side', landscape);
    this.hudB = this.hud.getBoundingClientRect().bottom;
    return this.hudB;
  }

  /** Place the panel below the wall (`foot`), and what stands over the wall: `floor` is where the fighters' floor is seen
   * (CSS pixels, both). */
  layout(foot: number, floor: number, landscape: boolean, split: number) {
    this.floorY = floor;
    this.callEl.style.left = this.toastEl.style.left = `${split / 2}px`;
    this.toastEl.style.maxWidth = `${split - 24}px`;
    // The Ascension's button stands in the sky under the bar, on the right: clear of the fight.
    Object.assign(this.riseGo.style, { right: `calc(100% - ${split - 12}px)`, top: `${this.hudB + 8}px` });
    // The skill bar floats over the wall's own stones.
    Object.assign(this.skillbar.style, { width: `${split}px`, bottom: `calc(var(--app-h, 100vh) - ${foot}px)` });
    this.placeNews();
    if (landscape) {
      Object.assign(this.panel.style, { top: '0px', height: 'var(--app-h, 100vh)', left: `${split}px`, borderTop: '0', borderLeft: '1px solid rgba(176,168,255,.28)' });
    } else {
      // Down to the true foot of the screen (not the window's, which an installed iPhone app can report short).
      Object.assign(this.panel.style, { top: `${foot}px`, height: `calc(var(--app-h, 100vh) - ${foot}px)`, left: '0px', borderTop: '1px solid rgba(176,168,255,.28)', borderLeft: '0' });
    }
  }

  /** News stands in the sky, under the bar and whatever stands there with it. */
  private placeNews() {
    // A low sky has room for one thing at a time: news stands in the button's place while it shows, and an ability's name
    // on the parapet, below the fight.
    this.tight = this.floorY - this.hudB < 215;
    this.root.classList.toggle('wt-tight', this.tight);
    this.riseGo.style.visibility = this.tight && this.toastT > 0 ? 'hidden' : '';
    const y = this.hudB + 10 + (D.isBoss(this.sc.w.stage) ? 12 : 0) + (this.riseStands && !this.tight ? 60 : 0);
    if (y !== this.newsY) { this.newsY = y; this.toastEl.style.top = `${y}px`; }
  }
  private newsY = 0;
  private tight = false;
  private floorY = 0;
  /** The Ascension's button is standing over the wall. */
  get riseStands() { return !this.riseGo.hidden; }

  /** The skill bar: a button per slot (what he takes in), and AUTO. Rebuilt when the loadout changes. */
  buildBar() {
    const w = this.sc.w;
    this.barSig = `${w.level >= D.ABILITIES[0].level}${D.slotsAt(w.level)}:${(w.loadout ?? []).join()}`;
    this.skillbar.textContent = '';
    this.bar_ = [];
    const lo = w.loadout ?? [], open = w.level >= D.ABILITIES[0].level;
    // Before his first ability there is nothing to press but AUTO.
    for (let i = 0; open && i < D.slotsAt(w.level); i++) {
      const id = lo[i] ?? null, b = el('button', 'wt-sk' + (id ? '' : ' empty')) as HTMLButtonElement;
      if (id) { b.innerHTML = svg(ICON[id]); b.dataset.k = 'wt_cast_' + id; b.title = D.ABILITY[id].name; b.onclick = () => { if (this.sc.cast(id, true)) sfx('uiConfirm'); }; }
      this.skillbar.appendChild(b);
      this.bar_.push({ id, b });
    }
    const label = el('span', 'sp');
    if (open && !lo.length) label.appendChild(el('b', '', 'Learn abilities in Skills'));
    this.skillbar.append(label, this.auto);
  }

  /** A moment's glow on an ability's button when he uses it by himself. */
  flashSkill(id: D.AbilityId) {
    const s = this.bar_.find((o) => o.id === id);
    if (!s) return;
    s.b.classList.add('flash');
    setTimeout(() => s.b.classList.remove('flash'), 260);
  }

  /** A new watch begins with three tabs: Skills comes with his first ability, Daily with the first gate's fall, each told
   * in a line. (A watch from before the tabs came one by one has no `fresh`, and shows all five.) */
  private openTabs(quiet = false) {
    const w = this.sc.w, open = { skills: !w.fresh || w.level >= D.ABILITIES[0].level, daily: !w.fresh || w.bestEver > 10 };
    for (const [k, news] of [['skills', 'Skills is open · learn abilities'], ['daily', 'Daily is open · quests and chests']] as const) {
      const b = this.tabs[k];
      if (b.hidden === !open[k]) continue;
      b.hidden = !open[k];
      if (!quiet && open[k]) { this.unseen.add(k); this.later.push(news); }
    }
    if (open.skills && open.daily) delete w.fresh;
  }
  /** The Daily tab is there to be opened. */
  get dailyOpen() { return !this.tabs.daily.hidden; }

  show(tab: Page) {
    this.tab = tab;
    this.panel.dataset.tab = tab;
    this.unseen.delete(HOME_OF[tab]);
    for (const [k, b] of Object.entries(this.tabs)) b.classList.toggle('on', k === HOME_OF[tab]);
    this.body.textContent = '';
    this.cards.clear();
    this.abCards.clear();
    this.qBars = [];
    this.live = null;
    this.body.scrollTop = 0;
    if (tab === 'up') this.buildUpgrades();
    else if (tab === 'skills') this.buildSkills();
    else if (tab === 'shadows') this.buildShadows();
    else if (tab === 'daily') this.buildDaily();
    else if (tab === 'feats') { this.newFeats = 0; this.buildFeats(); }
    else if (tab === 'hero') this.buildHero();
    else this.live = buildAscend({
      sc: this.sc, body: this.body, show: (t) => this.show(t), toast: (t, sec) => this.toast(t, sec),
      notYet: () => { this.folded = D.sealsNow(this.sc.w); this.show('up'); },
    });
    this.refresh();
  }

  /** Another page, from a control on this one: with a pad or the keys the focus goes to `k` on it. */
  private turn(page: Page, k: string) {
    sfx('ui'); this.show(page);
    if (input.lastDevice !== 'touch') this.body.querySelector<HTMLElement>(`[data-k=${k}]`)?.focus();
  }

  private buildUpgrades() {
    const [title, help] = heading('Upgrades', UP_HELP), head = el('div', 'wt-uphead'), amt = el('div', 'wt-amt');
    for (const [label, v] of [['×1', 1], ['×10', 10], ['Max', 0]] as const) {
      const b = el('button', this.amount === v ? 'on' : '', label);
      b.dataset.k = 'wt_amt_' + label;
      b.onclick = () => { this.amount = v; for (const c of Array.from(amt.children)) c.classList.toggle('on', c === b); this.refresh(); };
      amt.appendChild(b);
    }
    const grid = el('div', 'wt-grid');
    for (const t of D.TRACKS) {
      // A row: its mark, its name and level over the stat now and after this purchase, and the price.
      const root = el('button', 'wt-card'), n = el('div', 'n'), c = el('div', 'c'), look = TRACK_LOOK[t.id];
      const ic = el('span', 'ic'), hd = el('div'), lvl = el('small'), line = el('div'), val = el('span'), note = el('em'), now = document.createTextNode(''), next = el('i'), cst = el('small'), num = el('div');
      ic.innerHTML = svg(look.d); root.style.setProperty('--tc', look.c);
      hd.append(el('b', '', t.name), lvl); line.append(val, note); n.append(hd, line);
      val.append(now, next); val.dataset.k = 'wt_val_' + t.id;
      root.dataset.k = 'wt_up_' + t.id;
      c.append(cst, num);
      root.append(ic, n, c);
      const buy = () => {
        if (!this.sc.buy(t.id, this.amount)) return false;
        sfx('pickup', { vol: 0.6 });
        root.classList.add('bought'); setTimeout(() => root.classList.remove('bought'), 220);
        this.refresh();
        return true;
      };
      // A tap buys once; held, it keeps buying (after a short pause) until the coins or the finger run out.
      let hold = 0, held = false;
      const stop = () => { clearTimeout(hold); clearInterval(hold); hold = 0; };
      root.onpointerdown = () => { held = false; stop(); hold = window.setTimeout(() => { held = true; hold = window.setInterval(() => { if (!buy()) stop(); }, 110); }, 380); };
      root.onpointerup = root.onpointerleave = root.onpointercancel = stop;
      root.onclick = () => { if (!held) buy(); held = false; };
      grid.appendChild(root);
      this.cards.set(t.id, { root, lvl, now, next, note, cost: cst, n: num });
    }
    head.append(title, amt);
    this.body.append(head, help);
    if (A.hasGift(this.sc.w, 'count')) {
      const b = el('button', 'wt-count'), ic = el('i'), t = el('span'), sw = el('em');
      ic.innerHTML = svg(A.GIFTS[2].icon);
      t.append(el('b', '', "Tobiah's Count"), el('small', '', 'Buys the cheapest upgrade'));
      b.dataset.k = 'wt_autobuy'; b.setAttribute('role', 'switch');
      const set = () => { const on = !!this.sc.w.autoBuy; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); sw.textContent = on ? 'On' : 'Off'; };
      b.onclick = () => { this.sc.setAutoBuy(!this.sc.w.autoBuy); sfx('ui'); set(); };
      set(); b.append(ic, t, sw); this.body.appendChild(b);
    }
    this.body.appendChild(grid);
  }

  /** The Hero tab: his picture as he stands now with his name, level and five numbers, then his feats, what his levels
   * open next, the armoury, the relics, and every number behind them. */
  private buildHero() {
    const w = this.sc.w, s = D.watchStats(w), title = titleOf(w), top = el('div', 'wt-me'), words = el('div'), pic = el('canvas');
    pic.width = PIC.w; pic.height = PIC.h; pic.dataset.k = 'wt_me';
    const lv = el('p'), xp = el('div', 'wt-bar'), f = el('b'), blade = D.bladeOf(w);
    xp.appendChild(f);
    words.append(...heading(`Elior${title ? (title.startsWith('the ') ? ` ${title}` : `, ${title}`) : ''}`), lv, xp,
      el('p', 'dim', blade < 0 ? 'His own sword in hand' : `${D.BLADES[blade].name} in hand`),
      el('p', 'dim', w.ascensions ? `${A.lampsLit(w)} lamp${A.lampsLit(w) === 1 ? '' : 's'} lit on the wall` : 'No lamp lit on the wall yet'));
    top.append(pic, words);
    this.body.appendChild(top);
    if (w.ascensions) this.buildCapes(w);
    this.live = () => {
      say(lv, `Watch level ${w.level} · ${D.fmt(w.xp)} of ${D.fmt(D.watchXpNext(w.level))}`);
      f.style.width = `${Math.min(100, (w.xp / D.watchXpNext(w.level)) * 100)}%`;
      this.paintHero(pic);
    };
    const line = el('div', 'wt-statline');
    for (const [label, b] of [['Attack', this.sl.atk], ['Health', this.sl.hp], ['Speed', this.sl.spd], ['A second', this.sl.dps], ['Coins', this.sl.coins]] as const) {
      const span = el('span', '', label); span.appendChild(b); line.appendChild(span);
    }
    line.dataset.k = 'wt_stats';
    this.body.appendChild(line);
    // His feats: a row that opens their page, with a dot while one is new.
    const feats = el('button', 'wt-go'), ic = el('i'), t = el('span'), b = featBonus(w), pct = (v: number) => `+${Math.round((v - 1) * 100)}%`;
    ic.innerHTML = svg(FEATS_ICON);
    t.append(el('b', '', 'Feats'), el('small', '', `${(w.feats ?? []).length} of ${FEATS.length} · ${([['blows', b.atk], ['health', b.hp], ['coins', b.coins]] as const).filter(([, v]) => v > 1).map(([k, v]) => `${pct(v)} ${k}`).join(', ') || 'each one strengthens him for good'}`));
    feats.append(ic, t, el('em', '', '›'));
    feats.dataset.k = 'wt_tab_feats';
    feats.classList.toggle('dot', this.newFeats > 0);
    feats.onclick = () => this.turn('feats', 'wt_feats_back');
    this.body.appendChild(feats);
    this.buildNext(w);
    // The armoury: a blade for each of the first eight gates.
    this.body.appendChild(el('div', 'wt-h', 'The armoury'));
    const arm = el('div', 'wt-arm'), won = D.bladesWon(w), held = D.bladeOf(w);
    const card = (i: number, name: string, line: string) => {
      const b = el('button', 'wt-blade' + (held === i ? ' on' : '')) as HTMLButtonElement;
      b.dataset.k = i < 0 ? 'wt_blade_none' : `wt_blade_${i}`;
      const icon = el('i');
      if (i >= 0) { icon.style.backgroundImage = `url(${bladesUrl})`; icon.style.backgroundPosition = `${-i * 24}px 0`; }
      const text = el('span'); text.append(el('b', '', name), document.createTextNode(line));
      b.append(icon, text);
      b.disabled = i >= 0 && !won[i];
      b.addEventListener('click', () => { this.sc.wield(i); this.show('hero'); });
      arm.appendChild(b);
    };
    card(-1, 'His own sword', held === -1 ? 'In hand' : 'Wield');
    D.BLADES.forEach((bl, i) => card(i, won[i] ? bl.name : 'Locked', won[i] ? `Blows ×${bl.atk}${held === i ? ' · in hand' : ''}` : `Gate ${i + 1}'s boss`));
    this.body.appendChild(arm);
    this.buildRelics();
    // Every number, folded: the five above are the ones that move.
    const more = el('details', 'wt-more'), st = el('div', 'wt-stats');
    const row = (k: string, v: string) => { const d = el('div'); d.append(document.createTextNode(k + ' '), el('b', '', v)); st.appendChild(d); };
    row('Damage', D.fmt(s.atk)); row('Health', D.fmt(s.maxHp)); row('Swings', `×${s.aspd.toFixed(2)}`); row('Critical', `${Math.round(s.crit * 100)}% · ×${s.critDmg.toFixed(2)}`);
    row('Regen', `${fmt1(s.maxHp * s.regen)}/s (${(s.regen * 100).toFixed(1)}%)`); row('Blows softened', `${Math.round(s.dr * 100)}%${this.sc.band.aegis() ? ` · guardians ${Math.round(this.sc.band.aegis() * 100)}%` : ''}`);
    row('Damage a second', D.fmt(D.dpsOf(s))); row('Coins a second', D.fmt(w.rate)); row('Coins', `×${s.coinMult.toFixed(2)}`); row('Shadows', `${(w.team ?? []).length} of ${D.shadowsAt(w.level)}`);
    more.append(el('summary', '', 'All his numbers'), st);
    this.body.appendChild(more);
  }

  /** The capes his Ascensions gave him: any earned one may be worn. */
  private buildCapes(w: D.WatchSave) {
    const row = el('div', 'wt-capes'), top = A.riseLook(w.ascensions).cape, on = A.capeOf(w), name = el('span', '', CAPE_STEPS[on].name);
    CAPE_STEPS.forEach((c, i) => {
      const b = el('button', i === on ? 'on' : i > top ? 'shut' : ''), cloth = el('i');
      b.dataset.k = `wt_look_${i}`; b.setAttribute('aria-pressed', String(i === on));
      b.setAttribute('aria-label', i > top ? `${c.name}: the ${A.nth(c.at)} Ascension` : c.name);
      cloth.style.background = c.dye;
      b.appendChild(cloth);
      if (i > top) b.appendChild(el('small', '', ['', 'I', '', 'III', '', 'V', '', '', 'VIII'][c.at]));
      b.onclick = () => {
        if (i > top) { this.toast(`${c.name} · the ${A.nth(c.at)} Ascension`, 2); return; }
        sfx('ui'); this.sc.wearCape(i); this.show('hero');
        if (input.lastDevice !== 'touch') this.body.querySelector<HTMLElement>(`[data-k=wt_look_${i}]`)?.focus();
      };
      row.appendChild(b);
    });
    const say_ = el('p', 'wt-capename', 'His cape · '); say_.appendChild(name);
    this.body.append(say_, row);
  }

  /** What his levels open: the next two, and the whole list on asking. */
  private buildNext(w: D.WatchSave) {
    const [h] = heading('What comes next'), all = el('button', 'wt-all', 'All'), ul = el('ul', 'wt-list');
    all.dataset.k = 'wt_next_all'; all.setAttribute('aria-expanded', 'false');
    h.appendChild(all);
    let open = false;
    const fill = () => {
      ul.textContent = '';
      const ahead = D.UNLOCKS.filter(([lv]) => w.level < lv).slice(0, 2);
      for (const [lv, text] of open ? D.UNLOCKS : ahead) { const li = el('li', w.level >= lv ? 'got' : ahead[0]?.[0] === lv ? 'next' : ''); li.append(el('b', '', `Lv ${lv}`), document.createTextNode(text)); ul.appendChild(li); }
      if (!open && !ahead.length) ul.appendChild(el('li', 'whole', 'His levels have opened everything.'));
    };
    all.onclick = () => { open = !open; sfx('ui'); all.textContent = open ? 'Less' : 'All'; all.setAttribute('aria-expanded', String(open)); fill(); };
    fill();
    this.body.append(h, ul);
  }

  /** He stands on a length of the wall, breathing, in the look he has now (his blade, and his Mantle while it holds). */
  private paintHero(pic: HTMLCanvasElement) {
    const c = pic.getContext('2d'), sc = this.sc;
    if (!c) return;
    const key = sc.lookNow(), fr = sc.textures.getFrame(key, actionFrame(sc, key, 'idle', calmMotion() ? 0 : (performance.now() / 1600) % 1));
    c.clearRect(0, 0, PIC.w, PIC.h);
    c.imageSmoothingEnabled = false;
    // The sheet's frames are trimmed: each knows where it stood in its cell.
    if (fr) c.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, fr.x - PIC.x, fr.y - PIC.y, fr.cutWidth, fr.cutHeight);
    // The walk under him, and a lamp for each Ascension.
    c.fillStyle = '#6d63b4'; c.fillRect(0, PIC.floor, PIC.w, 1);
    c.fillStyle = '#2e2a63'; c.fillRect(0, PIC.floor + 1, PIC.w, PIC.h - PIC.floor);
    const lit = A.lampsLit(sc.w);
    for (let i = 0; i < A.LAMPS_MAX; i++) {
      const x = 5 + i * 5;
      c.fillStyle = '#191640'; c.fillRect(x - 1, PIC.floor + 6, 3, 1);
      if (i < lit) { c.fillStyle = '#ff9a3c'; c.fillRect(x - 1, PIC.floor + 4, 3, 2); c.fillStyle = '#ffe9a8'; c.fillRect(x, PIC.floor + 3, 1, 3); }
    }
  }

  /** Skills' two pages: what he does himself, and who stands beside him. */
  private buildSwitch(on: 'skills' | 'shadows') {
    const sw = el('div', 'wt-switch');
    for (const [page, k, label] of [['skills', 'wt_tab_abilities', 'Abilities'], ['shadows', 'wt_tab_shadows', 'Shadows']] as const) {
      const b = el('button', page === on ? 'on' : '', label);
      b.dataset.k = k; b.setAttribute('aria-pressed', String(page === on));
      b.onclick = () => { if (this.tab !== page) this.turn(page, k); };
      if (page === 'shadows') b.classList.toggle('dot', this.canRaise());
      sw.appendChild(b);
    }
    this.body.appendChild(sw);
  }
  /** A shadow not yet his could be raised, and there is a place for it. */
  private canRaise() {
    const w = this.sc.w;
    return (w.team ?? []).length < D.shadowsAt(w.level) && SHADOW_ORDER.some((id) => !owned(w, id) && (w.essence?.[id] ?? 0) >= UNLOCK_COST[id]);
  }

  /** The abilities: buy and level each with coins, and choose which he takes into the fight. */
  private buildSkills() {
    const w = this.sc.w;
    this.buildSwitch('skills');
    const [head, help] = heading('Abilities', `He takes ${D.slotsAt(w.level)} into the fight (more at levels 25, 60 and 100) and uses them by himself while AUTO is on; tap one on the bar to use it now. Each level hits harder and comes round sooner. Abilities stay through an Ascension.`);
    this.body.append(head, help);
    this.live = () => say(head.firstElementChild!, `Abilities · ${(w.loadout ?? []).length} of ${D.slotsAt(w.level)} in the fight`);
    for (const a of D.ABILITIES) {
      const root = el('div', 'wt-ab'), icon = el('div'), mid = el('div'), act = el('div', 'act');
      icon.innerHTML = svg(ICON[a.id]);
      const lv = el('small');
      mid.append(el('b', '', a.name), lv, el('p', '', a.desc));
      const buy = el('button') as HTMLButtonElement, eq = el('button', 'eq') as HTMLButtonElement;
      buy.dataset.k = 'wt_buy_' + a.id; eq.dataset.k = 'wt_eq_' + a.id;
      buy.onclick = () => { if (this.sc.buySkill(a.id)) { sfx('pickup', { vol: 0.6 }); this.buildBar(); this.refresh(); } };
      eq.onclick = () => { sfx('ui'); this.sc.toggleSkill(a.id); this.buildBar(); this.refresh(); };
      act.append(buy, eq);
      root.append(icon, mid, act);
      this.body.appendChild(root);
      this.abCards.set(a.id, { root, buy, eq, lv });
    }
  }

  /** The shadows: raise each with its essence, level it, choose its role, and set the team beside him. */
  private buildShadows() {
    const w = this.sc.w, slots = D.shadowsAt(w.level), team = w.team ?? [];
    this.buildSwitch('shadows');
    this.body.append(...heading(`Shadows · ${team.length} of ${slots} beside him`, `The Echoes of the journey, earned here. Gold elite foes and the gates' holders leave essence of a shadow; enough raises it, and more takes it a level further (its second and third stage at levels 10 and 20). Choose each one's role, and who stands beside him: ${slots ? `${slots} slot${slots > 1 ? 's' : ''} now, ` : ''}more at Watch levels ${D.SHADOW_LEVELS.filter((l) => l > w.level).slice(0, 3).join(', ') || 'none left'}.`));
    // One that can be raised now stands first, then his own, then those still to be found.
    const rank = (id: ShadowId) => (owned(w, id) ? 1 : (w.essence?.[id] ?? 0) >= UNLOCK_COST[id] ? 0 : 2);
    for (const id of [...SHADOW_ORDER].sort((a, b) => rank(a) - rank(b))) {
      const raised = owned(w, id), lv = w.shadows?.[id]?.lv ?? 0, role = shadowRole(w, id), sp = ECHO_SPECIES[id];
      const root = el('div', 'wt-sh' + (team.includes(id) ? ' on' : '') + (raised ? '' : ' locked'));
      const a = SHADOW_ART[id], pic = el('div', 'pic');
      pic.style.backgroundImage = `url(${SHEET_URL[a.sheet]})`;
      // The ready pose, its feet on the box's floor and its body centred.
      pic.style.backgroundPosition = `${32 - a.ox}px ${60 - 88 - a.row * 96}px`;
      const mid = el('div');
      const name = el('b', '', raised ? shadowName(id, lv) : sp.stages[0].name);
      const chip = el('span', 'wt-role', ECHO_ROLES[role].name); chip.style.color = ECHO_ROLES[role].color;
      name.appendChild(chip);
      const have = w.essence?.[id] ?? 0, need = raised ? levelCost(lv) : UNLOCK_COST[id];
      const line = el('small', '', raised ? `Level ${lv}/${SHADOW_MAX} · ${sp.stages[tierOf(lv) - 1].title} · ${lv >= SHADOW_MAX ? `${have} essence` : `${have} of ${need} essence to level`}` : `${have} of ${need} essence to raise · ${sp.cls}`);
      const bar = el('div', 'ess'), fill = el('i'); fill.style.width = `${Math.min(100, (have / need) * 100)}%`; bar.appendChild(fill);
      const ability = el('p', '', `${ECHO_ROLES[role].signature[tierOf(Math.max(1, lv)) - 1]} ${sp.stages[tierOf(Math.max(1, lv)) - 1].ability}`);
      mid.append(name, line, bar, ability);
      const act = el('div', 'act');
      const up = el('button') as HTMLButtonElement;
      up.dataset.k = 'wt_raise_' + id;
      up.textContent = lv >= SHADOW_MAX ? 'MAX' : raised ? `Level up · ${need}` : `Raise · ${need}`;
      up.disabled = lv >= SHADOW_MAX || have < need;
      up.onclick = () => { if (this.sc.raiseShadow(id)) { sfx('lootRare', { vol: 0.5 }); this.show('shadows'); } };
      act.appendChild(up);
      if (raised) {
        const tm = el('button', 'tm' + (team.includes(id) ? ' on' : '')) as HTMLButtonElement;
        tm.dataset.k = 'wt_team_' + id;
        tm.textContent = team.includes(id) ? 'Beside him' : 'Set beside him';
        tm.onclick = () => { sfx('ui'); this.sc.toggleTeam(id); this.show('shadows'); };
        const sel = el('select') as HTMLSelectElement;
        sel.dataset.k = 'wt_role_' + id;
        for (const r of ROLE_ORDER) { const o = el('option', '', ECHO_ROLES[r].name) as HTMLOptionElement; o.value = r; o.selected = r === role; sel.appendChild(o); }
        sel.onchange = () => { sfx('ui'); this.sc.setShadowRole(id, sel.value as typeof role); this.show('shadows'); };
        act.append(tm, sel);
      }
      root.append(pic, mid, act);
      this.body.appendChild(root);
    }
  }

  /** The Daily tab (game/watch/daily.ts): the streak's calendar, three daily quests, two weekly goals, and the chests
   * with their odds and pity shown in full. Rebuilt when something is claimed or opened; the bars move in refresh(). */
  private qBars: { q: Q.Quest; weekly: boolean; fill: HTMLElement; label: HTMLElement; root: HTMLElement; btn: HTMLButtonElement }[] = [];
  private lastPrize: Q.ChestPrize | null = null;
  private buildDaily() {
    const sc = this.sc, w = sc.w, d = w.daily;
    this.qBars = [];
    if (!d) return;
    const RCOL: Record<Q.Rarity, string> = { common: '#cfc6b6', rare: '#7ab8ff', epic: '#c59bff', legendary: '#ffb347' };
    // The streak: a seven-day calendar that repeats, and today's chests.
    this.body.appendChild(el('div', 'wt-h', `Streak · day ${d.streak}`));
    this.body.appendChild(el('p', 'wt-p', `Come back each day to keep it. One missed day a week is forgiven${d.forgivenWeek === d.week ? ' (used this week)' : ''}; a second starts it again.`));
    const cal = el('div', 'wt-cal'), at = (d.streak - 1) % Q.CALENDAR.length;
    Q.CALENDAR.forEach((n, i) => { const c = el('div', i < at ? 'past' : i === at ? 'today' : ''); c.append(el('b', '', `${n}`), document.createTextNode(i === at ? 'today' : `day ${i + 1}`)); cal.appendChild(c); });
    this.body.appendChild(cal);
    const sb = el('button', 'wt-btn hot wt-big', d.streakClaimed ? "Today's chests taken" : `Take today's ${Q.calendarChests(d.streak)} chest${Q.calendarChests(d.streak) > 1 ? 's' : ''}`) as HTMLButtonElement;
    sb.dataset.k = 'wt_streak'; sb.disabled = d.streakClaimed;
    sb.onclick = () => { if (sc.claimDaily('streak')) this.show('daily'); };
    this.body.appendChild(sb);
    // Quests: today's three, and the week's two.
    const quest = (q: Q.Quest, weekly: boolean) => {
      const r = el('div', 'wt-q'), fill = el('b'), bar = el('div', 'wt-bar'), label = el('small');
      bar.appendChild(fill);
      const btn = el('button', 'wt-btn', `+${weekly ? Q.PAY.weekly : Q.PAY.quest} chest${(weekly ? Q.PAY.weekly : Q.PAY.quest) > 1 ? 's' : ''}`) as HTMLButtonElement;
      btn.dataset.k = 'wt_q_' + q.tally + (weekly ? '_w' : '');
      btn.onclick = () => { if (sc.claimDaily({ id: q.id })) this.show('daily'); };
      r.append(el('b', '', q.text), btn, bar, label);
      this.qBars.push({ q, weekly, fill, label, root: r, btn });
      return r;
    };
    this.body.appendChild(el('div', 'wt-h', "Today's quests"));
    for (const q of d.quests) this.body.appendChild(quest(q, false));
    const all = el('button', 'wt-btn wt-big', d.allClaimed ? 'All three: chest taken' : `All three done: +${Q.PAY.all} chest`) as HTMLButtonElement;
    all.dataset.k = 'wt_q_all'; all.disabled = d.allClaimed || !d.quests.every((q) => q.claimed);
    all.onclick = () => { if (sc.claimDaily('all')) this.show('daily'); };
    this.body.appendChild(all);
    this.body.appendChild(el('div', 'wt-h', "This week's goals"));
    for (const q of d.weekly) this.body.appendChild(quest(q, true));
    // The tower and the dungeons (tower.ts): from a best stage of 20.
    if (T.towerOpen(w)) {
      const floor = T.floorOf(w) + 1, k = T.keysOf(w);
      this.body.appendChild(el('div', 'wt-h', `The tower · floor ${floor}`));
      this.body.appendChild(el('p', 'wt-p', `One floor a try. Its holder falls if your strength can fell it in a holder's time; a miss costs nothing. Every fifth floor pays a Seal and two chests.`));
      if (this.lastClimb) {
        const c = this.lastClimb, box = el('div', 'wt-prize');
        box.dataset.k = 'wt_climb_said';
        box.textContent = c.ok ? `Floor ${c.floor} cleared · +${D.fmt(c.coins)} coins${c.seals ? ` · +${c.seals} Seal · +${c.chests} chests` : ''}` : `Floor ${c.floor} held: you could deal ${D.fmt(c.have)} of the ${D.fmt(c.need)} it takes. Grow stronger and try again.`;
        this.body.appendChild(box);
      }
      const cb = el('button', 'wt-btn hot wt-big', `Climb to floor ${floor}`) as HTMLButtonElement;
      cb.dataset.k = 'wt_climb';
      cb.onclick = () => { this.lastClimb = sc.climbTower(); this.show('daily'); };
      this.body.appendChild(cb);
      this.body.appendChild(el('div', 'wt-h', 'Dungeons · three keys a day each'));
      if (this.lastRun) {
        const r = this.lastRun, box = el('div', 'wt-prize');
        box.dataset.k = 'wt_dungeon_said';
        box.textContent = r.relic ? `${r.relic.relic.name} · rank ${r.relic.rank}` : r.essence ? `${shadowName(r.essence[0], 1)} essence ×${r.essence[1]}` : `+${D.fmt(r.coins)} coins${r.note ? ` · ${r.note}` : ''}`;
        this.body.appendChild(box);
      }
      for (const dg of T.DUNGEONS) {
        const b = el('button', 'wt-btn wt-big', `${dg.name} · ${dg.says} · ${k[dg.id]} of ${T.KEYS} keys`) as HTMLButtonElement;
        b.dataset.k = `wt_dungeon_${dg.id}`; b.disabled = k[dg.id] <= 0;
        b.onclick = () => { this.lastRun = sc.dungeon(dg.id); this.show('daily'); };
        this.body.appendChild(b);
      }
    } else this.body.appendChild(el('p', 'wt-p', `The tower and the dungeons open at stage ${T.TOWER_OPEN}.`));
    // Chests: Watch rewards only; the odds and the pity in full.
    this.body.appendChild(el('div', 'wt-h', `Chests · ${d.chests}`));
    const odds = el('div', 'wt-odds');
    for (const [r, p] of Q.ODDS) { const o = el('div'); const b = el('b', '', `${(p * 100).toFixed(0)}%`); b.style.color = RCOL[r]; o.append(b, document.createTextNode(r)); odds.appendChild(o); }
    this.body.appendChild(odds);
    this.body.appendChild(el('p', 'wt-p', `A rare or better within ${Q.PITY_RARE} opens (${Math.max(1, Q.PITY_RARE - d.sinceRare)} to go), an epic or better within ${Q.PITY_EPIC} (${Math.max(1, Q.PITY_EPIC - d.sinceEpic)} to go). Chests pay coins, shadows' essence and, rarely, a Seal: Watch rewards only.`));
    if (this.lastPrize) {
      const p = this.lastPrize, box = el('div', 'wt-prize');
      box.style.color = RCOL[p.rarity];
      box.textContent = `${p.rarity[0].toUpperCase() + p.rarity.slice(1)} · +${D.fmt(p.coins)} coins${p.essence ? ` · ${shadowName(p.essence[0], 1)} essence ×${p.essence[1]}` : ''}${p.seals ? ` · +${p.seals} Seal` : ''}`;
      this.body.appendChild(box);
    }
    const ob = el('button', 'wt-btn hot wt-big', d.chests ? 'Open a chest' : 'No chests yet') as HTMLButtonElement;
    ob.dataset.k = 'wt_open'; ob.disabled = d.chests <= 0;
    ob.onclick = () => { this.lastPrize = sc.openChest(); this.show('daily'); };
    this.body.appendChild(ob);
  }

  private lastClimb: T.Climb | null = null;
  private lastRun: T.DungeonRun | null = null;
  /** Feats earned since the feats were last looked at (Hero's dot, and its row's). */
  private newFeats = 0;
  /** The feats' page (game/watch/feats.ts), opened from Hero: what the feats add, the title he wears, and every feat by what it counts. */
  private buildFeats() {
    const w = this.sc.w, have = new Set(w.feats ?? []), b = featBonus(w), pct = (v: number) => `+${Math.round((v - 1) * 100)}%`;
    const back = el('button', 'wt-btn wt-back', '‹ Hero');
    back.dataset.k = 'wt_feats_back';
    back.onclick = () => { sfx('uiBack'); this.show('hero'); if (input.lastDevice !== 'touch') this.body.querySelector<HTMLElement>('[data-k=wt_tab_feats]')?.focus(); };
    this.body.append(back, ...heading(`Feats · ${have.size} of ${FEATS.length}`, 'Feats come from what the wall does anyway. Each is earned once, stays through every Ascension, and adds a little for good to his blows, his health or his coins; each also gives a title he may wear. They strengthen the Watch only.'));
    const sum = el('div', 'wt-fsum');
    for (const [k, v, c] of [['blows', b.atk, '#ff8a5c'], ['health', b.hp, '#ff5f8a'], ['coins', b.coins, '#ffc94d']] as const) {
      const d = el('div'); d.style.setProperty('--fc', c); d.append(el('b', '', pct(v)), document.createTextNode(k)); sum.appendChild(d);
    }
    sum.dataset.k = 'wt_feat_sum';
    this.body.appendChild(sum);
    // The title he wears: any feat's, or none.
    const row = el('div', 'wt-ftitle'), sel = el('select') as HTMLSelectElement;
    sel.dataset.k = 'wt_title';
    const none = el('option', '', have.size ? 'No title' : 'Win a feat for a title') as HTMLOptionElement; none.value = ''; sel.appendChild(none);
    for (const f of FEATS) if (have.has(f.id)) { const o = el('option', '', f.title) as HTMLOptionElement; o.value = f.id; o.selected = w.title === f.id; sel.appendChild(o); }
    sel.disabled = !have.size;
    sel.onchange = () => { sfx('ui'); if (sel.value) w.title = sel.value; else delete w.title; this.show('feats'); };
    row.append(el('span', '', 'Title'), sel);
    this.body.appendChild(row);
    // By what each counts, nearest first within each.
    const groups = new Map<FeatMeasure, typeof FEATS>();
    for (const f of FEATS) groups.set(f.measure, [...(groups.get(f.measure) ?? []), f]);
    const KIND: Record<string, string> = { atk: 'blows', hp: 'health', coins: 'coins' };
    for (const [m, list] of groups) {
      const now = measure(w, m), box = el('div', 'wt-fg'), hd = el('div', 'hd');
      hd.append(el('b', '', MEASURE[m]), el('span', '', D.fmt(now)));
      box.appendChild(hd);
      for (const f of list) {
        const got = have.has(f.id), r = el('div', 'wt-ft' + (got ? ' got' : ''));
        r.dataset.k = 'wt_feat_' + f.id;
        const mid = el('div'); mid.append(el('b', '', f.name), el('small', '', `${f.goal.toLocaleString('en-US')} · title “${f.title}”`));
        const bar = el('div', 'wt-bar'), fill = el('b'); fill.style.width = `${Math.min(100, (now / f.goal) * 100)}%`; bar.appendChild(fill);
        if (!got) mid.appendChild(bar);
        r.append(el('i', '', got ? '✓' : ''), mid, el('em', '', `+${Math.round(f.bonus * 100)}% ${KIND[f.kind]}`));
        box.appendChild(r);
      }
      this.body.appendChild(box);
    }
  }

  /** Relics (the Hero tab): one from each place's holder, ranked by how often it fell; a few worn at a time. */
  private buildRelics() {
    const w = this.sc.w, on = A.worn(w), slots = A.relicSlots(w);
    const pity = w.relicPity ?? 0;
    this.body.append(...heading(`Relics · ${on.length} of ${slots} worn`, `Each place's gate holder carries a relic: it drops one time in four (${A.RELIC_CHANCE * 100}%), and after ${A.RELIC_PITY - 1} holders in a row without one the next always drops it. ${pity ? `${pity} without one so far.` : ''} Falling again, a relic rises a rank (to ${A.RELIC_MAX}). He wears ${slots} at a time (the Reliquary in the Ascension tree adds more); tap one to put it on or take it off. Relics stay through every Ascension.`));
    const grid = el('div', 'wt-relics');
    A.RELICS.forEach((r, i) => {
      const rank = A.relicRank(w, r.id), b = el('button', 'wt-relic' + (on.includes(r.id) ? ' on' : '') + (rank ? '' : ' none'));
      b.dataset.k = 'wt_relic_' + r.id;
      b.style.setProperty('--bc', r.c);
      const ic = el('i'); ic.innerHTML = svg(r.d);
      const t = el('span');
      t.append(el('b', '', rank ? r.name : 'Not yet found'), document.createTextNode(rank ? `${A.relicSays(r.id, rank)} · rank ${rank}/${A.RELIC_MAX}` : `Gate ${i + 1}'s holder · ${r.per}`));
      b.append(ic, t);
      b.onclick = () => {
        if (!rank) return;
        const was = on.includes(r.id);
        if (!this.sc.wearRelic(r.id)) { this.toast(`Every relic slot is full (${slots}) · take one off first`, 2.2); return; }
        sfx('pickup', { vol: 0.5 });
        this.show('hero');
        this.toast(was ? `${r.name} put away` : `${r.name} worn · ${A.relicSays(r.id, rank)}`, 1.8);
      };
      grid.appendChild(b);
    });
    this.body.appendChild(grid);
  }

  /** Numbers and states, a few times a second. */
  refresh() {
    // The bar moved or changed height (a button came or went, the safe area settled): the wall stays just under it.
    if (this.hudB && Math.abs(this.hud.getBoundingClientRect().bottom - this.hudB) > 0.5) this.sc.refit();
    const sc = this.sc, w = sc.w;
    say(this.purse, D.fmt(w.coins));
    say(this.rate, w.rate > 0 ? `+${D.fmt(w.rate * (w.speed ?? 1))}/s` : '');
    const boss = D.isBoss(w.stage);
    say(this.stage, `Gate ${D.gateOf(w.stage)} · ${boss ? 'the holder' : `Stage ${w.stage} · ${sc.kills}/${sc.need}${sc.need < D.KILLS_PER_STAGE && !/text-x/.test(document.documentElement.className) ? ' · Known Road' : ''}`}`);
    this.bar.classList.toggle('boss', boss);
    this.barFill.style.width = `${Math.max(0, Math.min(1, boss ? sc.bossTimeLeft / sc.bossTimeMax : sc.kills / sc.need)) * 100}%`;
    // The way to the next Ascension, and (ready) its button, unless "Not yet" folded it and the Seals have not grown by a third.
    const v = D.ascendView(w);
    this.riseBar.set(v);
    say(this.riseText, riseLabel(v));
    this.rise.classList.toggle('ready', v.ready);
    if (!v.ready) this.folded = 0;
    this.riseGo.hidden = !v.ready || this.tab === 'ascend' || (this.folded > 0 && v.seals < Math.ceil(this.folded * 4 / 3));
    if (v.ready) say(this.riseGo, `Ascend · +${plural(v.seals, 'Seal')}`);
    this.tabs.ascend.classList.toggle('dot', v.ready);
    this.placeNews();
    this.live?.();
    this.challenge.hidden = w.auto;
    // A day may turn while the wall runs; the Daily tab's dot says something waits there.
    sc.checkDay();
    // Feats earned since the last look: a toast, and a dot on Hero (and its Feats row) until they are looked at.
    const got = checkFeats(w);
    if (got.length) {
      this.newFeats += got.length; sfx('lootRare', { vol: 0.5 });
      this.toast(got.length > 1 ? `${got.length} feats earned · Hero → Feats` : `Feat · ${got[0].name} · +${Math.round(got[0].bonus * 100)}% ${got[0].kind === 'atk' ? 'blows' : got[0].kind === 'hp' ? 'health' : 'coins'}`, 3);
      if (this.tab === 'feats' || this.tab === 'hero') { if (this.tab === 'feats') this.newFeats = 0; this.show(this.tab); return; }
    }
    this.openTabs();
    this.tabs.hero.classList.toggle('dot', this.newFeats > 0);
    this.tabs.skills.classList.toggle('dot', this.unseen.has('skills') || this.canRaise());
    this.tabs.daily.classList.toggle('dot', this.unseen.has('daily') || Q.claimable(w) > 0);
    for (const b of this.qBars) {
      const have = Q.progress(w, b.q, b.weekly), ok = have >= b.q.goal;
      b.fill.style.width = `${(have / b.q.goal) * 100}%`;
      b.label.textContent = b.q.claimed ? 'Taken' : `${D.fmt(have)} / ${D.fmt(b.q.goal)}`;
      b.root.classList.toggle('done', ok && !b.q.claimed); b.root.classList.toggle('claimed', !!b.q.claimed);
      b.btn.disabled = !ok || !!b.q.claimed;
    }
    const st = D.watchStats(w);
    this.sl.atk.textContent = D.fmt(st.atk);
    this.sl.hp.textContent = D.fmt(st.maxHp);
    this.sl.hp.classList.toggle('low', sc.heroHp < st.maxHp * 0.35);
    this.sl.spd.textContent = `${st.aspd.toFixed(2)}/s`;
    this.sl.dps.textContent = D.fmt(D.dpsOf(st));
    this.sl.coins.textContent = `${D.fmt(w.rate)}/s`;
    this.speed.textContent = `×${w.speed ?? 1}`;
    this.auto.classList.toggle('on', !!w.autoSkills);
    if (this.barSig !== `${w.level >= D.ABILITIES[0].level}${D.slotsAt(w.level)}:${(w.loadout ?? []).join()}`) this.buildBar();
    for (const { id, b } of this.bar_) {
      if (!id) continue;
      const cd = D.abilityCd(id, D.skillLvl(w, id)) * st.cdMult, left = sc.abilT[id] ?? 0;
      b.style.setProperty('--p', String(Math.min(1, left / cd)));
      b.classList.toggle('ready', left <= 0);
    }
    for (const a of D.ABILITIES) {
      const c = this.abCards.get(a.id);
      if (!c) continue;
      const lv = D.skillLvl(w, a.id), open = w.level >= a.level, on = (w.loadout ?? []).includes(a.id), cost = D.abilityCost(a.id, lv);
      const effect = a.id === 'balm' ? `heals ${Math.round(D.abilityMult(a.id, Math.max(1, lv)) * 100)}%` : `×${D.abilityMult(a.id, Math.max(1, lv)).toFixed(1)} blows`;
      c.lv.textContent = !open ? `Opens at Watch level ${a.level}` : lv ? `Level ${lv}/${D.ABILITY_MAX} · ${effect} · every ${(D.abilityCd(a.id, lv) * st.cdMult).toFixed(1)} s` : `${effect} · every ${(a.cd * st.cdMult).toFixed(1)} s`;
      c.root.classList.toggle('locked', !open);
      c.root.classList.toggle('on', on);
      c.buy.textContent = lv >= D.ABILITY_MAX ? 'MAX' : `${lv ? 'Level up' : 'Learn'} · ${D.fmt(cost)}`;
      c.buy.disabled = !open || lv >= D.ABILITY_MAX || cost > w.coins;
      c.eq.textContent = on ? 'In the fight' : 'Take in';
      c.eq.classList.toggle('on', on);
      c.eq.disabled = lv <= 0;
    }
    this.transform.hidden = !(w.level >= D.MANTLE.level && w.gauge >= 100 && sc.mantleT <= 0);
    for (const t of D.TRACKS) {
      const c = this.cards.get(t.id);
      if (!c) continue;
      const lv = D.lvlOf(w, t.id), open = D.isOpen(w, t), maxed = t.max !== undefined && lv >= t.max;
      const n = this.amount === 0 ? Math.max(1, D.affordable(t.id, lv, w.coins)) : this.amount;
      const take = t.max !== undefined ? Math.min(n, Math.max(0, t.max - lv)) : n;
      const price = D.costN(t.id, lv, Math.max(1, take));
      const doubles = !maxed && (t.id === 'attack' || t.id === 'health') ? `×2 at Lv ${D.nextMilestone(lv)}` : '';
      say(c.lvl, open ? `Lv ${lv}` : '');
      say(c.note, !open ? D.opensText(t) : maxed ? 'At its height' : doubles);
      say(c.now, open ? D.trackStat(w, t.id) : '');
      say(c.next, open && !maxed ? ` → ${D.trackStat(w, t.id, take)}` : '');
      say(c.n, maxed ? 'MAX' : open ? `+${take}` : 'Locked');
      say(c.cost, maxed || !open ? '' : D.fmt(price));
      c.root.classList.toggle('locked', !open);
      c.root.classList.toggle('maxed', maxed);
      c.root.classList.toggle('poor', open && !maxed && price > w.coins);
    }
  }

  /** An ability's name over the wall as it is used, in its colour. */
  callout(text: string, glow: string) {
    const c = this.callEl;
    c.textContent = calm(text);
    c.style.setProperty('--g', glow);
    // Under any news still showing, and above the fighters.
    c.style.top = `${this.tight ? this.floorY + 3 : this.newsY + (this.toastT > 0 ? this.toastEl.offsetHeight + 6 : 0)}px`;
    c.classList.remove('on');
    void c.offsetWidth; // restart the animation
    c.classList.add('on');
  }

  toast(text: string, sec = 2.6) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('on');
    this.toastT = sec;
    this.placeNews();
  }

  /** News that can wait: told when what is over the wall has passed. */
  tell(text: string) { this.later.push(text); }

  tick(dt: number) {
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.toastEl.classList.remove('on'); }
    // A tab's opening is told once the news before it has passed.
    else if (this.later.length && !this.covered) this.toast(this.later.shift()!, 3);
  }

  /** The welcome-back card: what the wall did while the player was away (already his: game/watch/offline.ts). */
  welcome(r: AwayReport, away: number) {
    const layer = el('div', 'wt-card-layer'), card = el('div', 'wt-welcome');
    const h = Math.floor(r.secs / 3600), m = Math.floor((r.secs % 3600) / 60);
    const capped = away > awayCap(this.sc.w) + 60 ? ` (the Watch counts ${awayCap(this.sc.w) / 3600} hours at most)` : '';
    card.append(el('div', 'wt-h', 'Welcome back to the Watch'), el('p', 'wt-p', `For ${h ? `${h} h ` : ''}${m} min Elior held the wall without you, at half his pace${capped}.`), el('b', '', `+${D.fmt(r.coins)} coins`));
    const dl = el('dl', 'wt-away');
    const row = (k: string, v: string, up = false) => { dl.append(el('dt', '', k), el('dd', up ? 'up' : '', v)); };
    row('Stages', r.to !== r.from ? `${r.from} → ${r.to}` : `held at ${r.to}`, r.to > r.from);
    if (r.levels) row('Watch level', `+${r.levels} (now ${r.level})`, true);
    row('Foes felled', D.fmt(r.kills));
    if (r.gates.length) row(r.gates.length > 1 ? 'Gates won' : 'Gate won', r.gates.join(', '), true);
    const ess = (Object.entries(r.essence) as [ShadowId, number][]).filter(([, n]) => n > 0).map(([id, n]) => `${shadowName(id, 1)} ×${n}`);
    if (ess.length) row('Essence', ess.join(' · '), true);
    const relics = this.sc.awayRelics.map((d) => (d.first ? d.relic.name : `${d.relic.name} → rank ${d.rank}`));
    if (relics.length) row(relics.length > 1 ? 'Relics' : 'Relic', relics.join(' · '), true);
    card.appendChild(dl);
    if (r.held !== null && !r.auto) card.appendChild(el('p', 'wt-held', D.isBoss(r.held)
      ? `Gate ${D.gateOf(r.held)}'s holder stopped him at stage ${r.held}. Grow stronger, then Challenge it.`
      : `Stage ${r.held}'s foes stopped him. He holds the stage before it, growing, and tries again as he levels.`));
    const rise = el('p', 'wt-near', riseAway(D.ascendView(this.sc.w)));
    rise.dataset.k = 'wt_away_rise';
    card.appendChild(rise);
    const ok = el('button', 'wt-btn hot wt-big', 'Collect');
    ok.dataset.k = 'wt_collect';
    ok.onclick = () => { sfx('lootRare'); popLayer(layer); this.overlayEl = null; this.refresh(); };
    card.appendChild(ok);
    layer.appendChild(card);
    document.body.appendChild(layer);
    this.overlayEl = layer;
    // Over the panel: a controller is on Collect, and ○ collects too.
    pushLayer({ el: layer, nav: 'button', onBack: () => ok.click() });
  }

  /** Everything over the wall and under it out of sight, while he ascends. */
  hush(on: boolean) { this.root.classList.toggle('wt-hush', on); this.riseGo.hidden = true; if (on) { this.toastT = 0; this.toastEl.classList.remove('on'); this.callEl.classList.remove('on'); } else this.refresh(); }
  get ascendOpen() { return this.tab === 'ascend'; }

  /** A card stands over the wall. */
  get covered() { return !!this.overlayEl; }

  destroy() { if (this.overlayEl) popLayer(this.overlayEl); popLayer(this.root); this.skillbar.remove(); }
}
