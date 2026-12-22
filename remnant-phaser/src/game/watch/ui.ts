// The Watch's readouts and controls (POLISH_PLAN §18b): a bar over the wall (coins, the stage, the boss's timer) and,
// below it, the tabs: Upgrades, Skills, Hero, Ascend; the speed (×1, ×2, ×3) by Leave; and the skill bar along the foot of
// the wall, a button for each ability he takes in, with its wait running round it. Plain DOM, styled like the game's menus; built once and then only
// updated (text and classes) a few times a second, never rebuilt per frame.
import './watch.css';
import { calm } from '../../../../remnant/src/core/fmt';
import { sfx } from '../../../../remnant/src/audio/audio';
import * as D from './defs';
import * as T from './tower';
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
import { pushLayer, popLayer } from '../../../../remnant/src/ui/dom';
import * as A from './ascension';


const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

type Tab = 'up' | 'skills' | 'shadows' | 'daily' | 'feats' | 'hero' | 'ascend';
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
  shadows: { label: 'Shadows', d: 'M5 21V11a7 7 0 0 1 14 0v10l-2.3-1.6L14.4 21 12 19.4 9.6 21l-2.3-1.6zM9.5 11h.01M14.5 11h.01', c: '#b08cff' },
  daily: { label: 'Daily', d: 'M4 9h16v11H4zM3 6h18v3H3zM12 6v14M12 6c-1-3-5-3-5-.5S12 6 12 6s5 2.5 5 0-4-2.5-5 .5', c: '#ff7b93' },
  feats: { label: 'Feats', d: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4', c: '#ff9ad5' },
  hero: { label: 'Hero', d: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', c: '#ffd76b' },
  ascend: { label: 'Ascend', d: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', c: '#6deaf3' },
};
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
/** Each branch of the Ascension tree's mark and colour. */
const BRANCH_LOOK: Record<A.Branch, { d: string; c: string }> = {
  blade: { d: TRACK_LOOK.attack.d, c: '#ff8a5c' },
  wall: { d: TRACK_LOOK.defense.d, c: '#5ccbff' },
  wealth: { d: TRACK_LOOK.coins.d, c: '#ffc94d' },
};
const fmt1 = (n: number) => D.fmt(n);
/** A tab's explanation, folded under "How it works" so the panel leads with what can be done (open it to read). */
const tip = (text: string) => { const d = el('details', 'wt-tip'), sm = el('summary', '', 'How it works'); d.append(sm, el('p', '', text)); return d; };
const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export class WatchUI {
  /** Everything the Watch shows over the wall, as one layer of the shared menu navigation (a controller works it). */
  private root = el('div', 'wt-root');
  private hud = el('div', 'wt-hud');
  private panel = el('div', 'wt-panel');
  private body = el('div', 'wt-body');
  private toastEl = el('div', 'wt-toast');
  private callEl = el('div', 'wt-call');
  private coins = el('div', 'wt-coins');
  private stage = el('div', 'wt-stage');
  private bar = el('div', 'wt-bar');
  private barFill = el('b');
  private challenge = el('button', 'wt-btn hot', 'Challenge the boss');
  private transform = el('button', 'wt-btn violet', 'Transform');
  private leave = el('button', 'wt-btn', 'Leave');
  private speed = el('button', 'wt-btn', '×1');
  private skillbar = el('div', 'wt-skillbar');
  private auto = el('button', 'wt-chip', 'Auto');
  private bar_: { id: D.AbilityId | null; b: HTMLButtonElement }[] = [];
  private barSig = '';
  private abCards = new Map<D.AbilityId, { root: HTMLElement; buy: HTMLButtonElement; eq: HTMLButtonElement; lv: HTMLElement }>();
  private tab: Tab = 'up';
  private tabs = Object.fromEntries((Object.keys(TAB_LOOK) as Tab[]).map((k) => {
    const b = el('button', 'wt-tab' + (k === 'up' ? ' on' : '')), t = TAB_LOOK[k];
    b.innerHTML = `${svg(t.d)}<span>${t.label}</span>`; b.style.setProperty('--tc', t.c);
    return [k, b];
  })) as Record<Tab, HTMLButtonElement>;
  /** Buy one, ten, or as many as the coins allow. */
  amount: 1 | 10 | 0 = 1;
  private cards = new Map<D.TrackId, { root: HTMLButtonElement; lvl: HTMLElement; now: Text; next: HTMLElement; per: HTMLElement; cost: HTMLElement; n: HTMLElement }>();
  /** His numbers under the stage bar: blow, health, swings, damage a second, coins a second. */
  private statline = el('div', 'wt-statline');
  private sl = { atk: el('b'), hp: el('b'), spd: el('b'), dps: el('b'), coins: el('b') };
  private toastT = 0;
  /** Where the bar over the wall ends (CSS px), as last placed. */
  private hudB = 0;
  private overlayEl: HTMLElement | null = null;

  constructor(private sc: Watch) {
    const top = el('div', 'wt-row');
    const rightTop = el('div', 'wt-row');
    rightTop.append(this.speed, this.leave);
    top.append(this.coins, rightTop);
    this.speed.dataset.k = 'wt_speed';
    this.speed.onclick = () => { sfx('ui'); const next = ((sc.w.speed ?? 1) % 3) + 1 as 1 | 2 | 3; sc.setSpeed(sc.w.level >= D.SPEEDS[next] ? next : 1); this.refresh(); };
    this.auto.dataset.k = 'wt_auto';
    this.auto.onclick = () => { sfx('ui'); sc.w.autoSkills = !sc.w.autoSkills; this.refresh(); };
    this.bar.appendChild(this.barFill);
    const mid = el('div', 'wt-row mid');
    mid.style.marginTop = '4px';
    const right = el('div', 'wt-row');
    right.append(this.transform, this.challenge);
    mid.append(this.stage, right);
    for (const [label, b] of [['Attack', this.sl.atk], ['Health', this.sl.hp], ['Speed', this.sl.spd], ['A second', this.sl.dps], ['Coins', this.sl.coins]] as const) {
      const span = el('span', '', label); span.appendChild(b); this.statline.appendChild(span);
    }
    this.statline.dataset.k = 'wt_stats';
    this.hud.append(top, mid, this.bar, this.statline);
    this.challenge.dataset.k = 'wt_challenge'; this.transform.dataset.k = 'wt_transform'; this.leave.dataset.k = 'wt_leave';
    this.challenge.onclick = () => { sfx('uiConfirm'); sc.challenge(); };
    this.transform.onclick = () => { sfx('uiConfirm'); sc.transformNow(); };
    this.leave.onclick = () => { sfx('uiBack'); sc.leave(); };
    const tabs = el('div', 'wt-tabs');
    for (const [k, b] of Object.entries(this.tabs) as [Tab, HTMLButtonElement][]) { b.dataset.k = 'wt_tab_' + k; b.onclick = () => { sfx('ui'); this.show(k); }; tabs.appendChild(b); }
    this.panel.append(this.skillbar, this.body, tabs);
    this.root.append(this.hud, this.panel, this.toastEl, this.callEl);
    document.body.appendChild(this.root);
    this.buildBar();
    this.show('up');
    // A controller (POLISH_PLAN §19 phase 5): the d-pad moves between every button, ✕ presses, L1/R1 change the tab,
    // and ○ goes to Leave (one more ✕ leaves), so a stray press never takes the player out.
    const order = Object.keys(this.tabs) as Tab[];
    pushLayer({
      el: this.root, nav: 'button, select, summary',
      onBack: () => { this.leave.focus(); },
      onAction: (a) => {
        if (a !== 'tabL' && a !== 'tabR') return false;
        const k = order[(order.indexOf(this.tab) + (a === 'tabR' ? 1 : order.length - 1)) % order.length];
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

  /** Place the panel below the wall (`wallTop` and `stripBottom` in CSS pixels). */
  layout(wallTop: number, stripBottom: number, landscape: boolean, split: number) {
    this.callEl.style.top = `${wallTop + (stripBottom - wallTop) * 0.2}px`;
    this.callEl.style.left = `${split / 2}px`;
    // News stands on the foot of the wall, never over the tabs.
    Object.assign(this.toastEl.style, { left: `${split / 2}px`, bottom: `calc(var(--app-h, 100vh) - ${stripBottom - 8}px)`, maxWidth: `${split - 24}px` });
    if (landscape) {
      Object.assign(this.panel.style, { top: '0px', height: 'var(--app-h, 100vh)', left: `${split}px`, borderTop: '0', borderLeft: '1px solid rgba(176,168,255,.28)' });
    } else {
      // Down to the true foot of the screen (not the window's, which an installed iPhone app can report short).
      Object.assign(this.panel.style, { top: `${stripBottom}px`, height: `calc(var(--app-h, 100vh) - ${stripBottom}px)`, left: '0px', borderTop: '1px solid rgba(176,168,255,.28)', borderLeft: '0' });
    }
  }

  /** The skill bar: a button per slot (what he takes in), and AUTO. Rebuilt when the loadout changes. */
  buildBar() {
    const w = this.sc.w;
    this.barSig = `${D.slotsAt(w.level)}:${(w.loadout ?? []).join()}`;
    this.skillbar.textContent = '';
    this.bar_ = [];
    const lo = w.loadout ?? [];
    for (let i = 0; i < D.slotsAt(w.level); i++) {
      const id = lo[i] ?? null, b = el('button', 'wt-sk' + (id ? '' : ' empty')) as HTMLButtonElement;
      if (id) { b.innerHTML = svg(ICON[id]); b.dataset.k = 'wt_cast_' + id; b.title = D.ABILITY[id].name; b.onclick = () => { if (this.sc.cast(id, true)) sfx('uiConfirm'); }; }
      this.skillbar.appendChild(b);
      this.bar_.push({ id, b });
    }
    const label = el('span', 'sp');
    if (!lo.length) { label.textContent = w.level < D.ABILITIES[0].level ? `Abilities open at Watch level ${D.ABILITIES[0].level}` : 'Learn abilities in Skills'; }
    this.skillbar.append(label, this.auto);
  }

  /** A moment's glow on an ability's button when he uses it by himself. */
  flashSkill(id: D.AbilityId) {
    const s = this.bar_.find((o) => o.id === id);
    if (!s) return;
    s.b.classList.add('flash');
    setTimeout(() => s.b.classList.remove('flash'), 260);
  }

  show(tab: Tab) {
    this.tab = tab;
    this.panel.dataset.tab = tab;
    for (const [k, b] of Object.entries(this.tabs)) b.classList.toggle('on', k === tab);
    this.body.textContent = '';
    this.cards.clear();
    this.abCards.clear();
    this.qBars = [];
    if (tab === 'up') this.buildUpgrades();
    else if (tab === 'skills') this.buildSkills();
    else if (tab === 'shadows') this.buildShadows();
    else if (tab === 'daily') this.buildDaily();
    else if (tab === 'feats') { this.newFeats = 0; this.buildFeats(); }
    else if (tab === 'hero') this.buildHero();
    else this.buildAscend();
    this.refresh();
  }

  private buildUpgrades() {
    const amt = el('div', 'wt-amt');
    for (const [label, v] of [['×1', 1], ['×10', 10], ['Max', 0]] as const) {
      const b = el('button', this.amount === v ? 'on' : '', label);
      b.dataset.k = 'wt_amt_' + label;
      b.onclick = () => { this.amount = v; for (const c of Array.from(amt.children)) c.classList.toggle('on', c === b); this.refresh(); };
      amt.appendChild(b);
    }
    const grid = el('div', 'wt-grid');
    for (const t of D.TRACKS) {
      const root = el('button', 'wt-card'), n = el('div', 'n'), c = el('div', 'c');
      // The stat itself, now and after this purchase, over what each level adds.
      const name = el('b', '', t.name), lvl = el('small'), val = el('span'), now = document.createTextNode(''), next = el('i'), per = el('em'), cst = el('small'), num = el('div');
      val.append(now, next);
      val.dataset.k = 'wt_val_' + t.id;
      root.dataset.k = 'wt_up_' + t.id;
      const hd = el('div', 'hd'), ic = el('span', 'ic'), title = el('div'), look = TRACK_LOOK[t.id];
      ic.innerHTML = svg(look.d); root.style.setProperty('--tc', look.c);
      title.append(name, lvl); hd.append(ic, title);
      n.append(hd, val, per); c.append(num, cst);
      root.append(n, c);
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
      this.cards.set(t.id, { root, lvl, now, next, per, cost: cst, n: num });
    }
    this.body.append(amt, grid);
  }

  private buildHero() {
    const w = this.sc.w, s = D.watchStats(w), title = titleOf(w);
    this.body.appendChild(el('div', 'wt-h', `Elior${title ? (title.startsWith('the ') ? ` ${title}` : `, ${title}`) : ''} · Watch level ${w.level}`));
    const xp = el('div', 'wt-bar'), f = el('b'); f.style.width = `${Math.min(100, (w.xp / D.watchXpNext(w.level)) * 100)}%`; xp.appendChild(f);
    this.body.appendChild(xp);
    const st = el('div', 'wt-stats');
    st.style.marginTop = '8px';
    const row = (k: string, v: string) => { const d = el('div'); d.append(document.createTextNode(k + ' '), el('b', '', v)); st.appendChild(d); };
    row('Damage', D.fmt(s.atk)); row('Health', D.fmt(s.maxHp)); row('Swings', `×${s.aspd.toFixed(2)}`); row('Critical', `${Math.round(s.crit * 100)}% · ×${s.critDmg.toFixed(2)}`);
    row('Regen', `${fmt1(s.maxHp * s.regen)}/s (${(s.regen * 100).toFixed(1)}%)`); row('Blows softened', `${Math.round(s.dr * 100)}%${this.sc.band.aegis() ? ` · guardians ${Math.round(this.sc.band.aegis() * 100)}%` : ''}`);
    row('Damage a second', D.fmt(D.dpsOf(s))); row('Coins a second', D.fmt(w.rate)); row('Coins', `×${s.coinMult.toFixed(2)}`); row('Shadows', `${(w.team ?? []).length} of ${D.shadowsAt(w.level)}`);
    this.body.appendChild(st);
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
    this.body.appendChild(el('div', 'wt-h', 'What his levels open'));
    const ul = el('ul', 'wt-list');
    for (const [lv, text] of D.UNLOCKS) { const li = el('li', w.level >= lv ? 'got' : ''); li.append(el('b', '', `Lv ${lv}`), document.createTextNode(text)); ul.appendChild(li); }
    this.body.appendChild(ul);
  }

  /** The abilities: buy and level each with coins, and choose which he takes into the fight. */
  private buildSkills() {
    const w = this.sc.w;
    this.body.appendChild(el('div', 'wt-h', 'Abilities'));
    this.body.appendChild(tip(`He takes ${D.slotsAt(w.level)} into the fight (more at levels 25, 60 and 100) and uses them by himself while AUTO is on; tap one on the bar to use it now. Each level hits harder and comes round sooner. Abilities stay through an Ascension.`));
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
    this.body.appendChild(el('div', 'wt-h', `Shadows · ${team.length} of ${slots} beside him`));
    this.body.appendChild(tip(`The Echoes of the journey, earned here. Gold elite foes and the gates' holders leave essence of a shadow; enough raises it, and more takes it a level further (its second and third stage at levels 10 and 20). Choose each one's role, and who stands beside him: ${slots ? `${slots} slot${slots > 1 ? 's' : ''} now, ` : ''}more at Watch levels ${D.SHADOW_LEVELS.filter((l) => l > w.level).slice(0, 3).join(', ') || 'none left'}.`));
    for (const id of SHADOW_ORDER) {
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
  /** Feats earned since the Feats tab was last opened (its dot). */
  private newFeats = 0;
  /** The Feats tab (game/watch/feats.ts): what the feats add, the title he wears, and every feat by what it counts. */
  private buildFeats() {
    const w = this.sc.w, have = new Set(w.feats ?? []), b = featBonus(w), pct = (v: number) => `+${Math.round((v - 1) * 100)}%`;
    this.body.appendChild(el('div', 'wt-h', `Feats · ${have.size} of ${FEATS.length}`));
    const sum = el('div', 'wt-fsum');
    for (const [k, v, c] of [['blows', b.atk, '#ff8a5c'], ['health', b.hp, '#ff5f8a'], ['coins', b.coins, '#ffc94d']] as const) {
      const d = el('div'); d.style.setProperty('--fc', c); d.append(el('b', '', pct(v)), document.createTextNode(k)); sum.appendChild(d);
    }
    sum.dataset.k = 'wt_feat_sum';
    this.body.appendChild(sum);
    // The title he wears: any feat's, or none.
    const row = el('div', 'wt-ftitle'), sel = el('select') as HTMLSelectElement;
    sel.dataset.k = 'wt_title';
    const none = el('option', '', have.size ? 'No title' : 'Earn a feat for a title') as HTMLOptionElement; none.value = ''; sel.appendChild(none);
    for (const f of FEATS) if (have.has(f.id)) { const o = el('option', '', f.title) as HTMLOptionElement; o.value = f.id; o.selected = w.title === f.id; sel.appendChild(o); }
    sel.disabled = !have.size;
    sel.onchange = () => { sfx('ui'); if (sel.value) w.title = sel.value; else delete w.title; this.show('feats'); };
    row.append(el('span', '', 'Title'), sel);
    this.body.appendChild(row);
    this.body.appendChild(tip('Feats come from what the wall does anyway. Each is earned once, stays through every Ascension, and adds a little for good to his blows, his health or his coins; each also gives a title he may wear. They strengthen the Watch only.'));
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

  private buildAscend() {
    const w = this.sc.w, seals = D.sealsFor(w.best), start = A.ascendBonus(w).start;
    this.body.appendChild(el('div', 'wt-h', 'The Ascension'));
    this.body.appendChild(tip(`Leave the wall to a new watch and begin again from stage ${start}, stronger. Your stage, coins and upgrades reset; Elior's level, his shadows, his relics, his feats and his Seals stay. Each Seal adds 5% to every blow and every coin, and makes the whole 2% stronger again, so Seals grow on each other. The Ascension opens at stage ${D.ASCEND_AT}; the further past it you go, the more Seals it gives.`));
    const st = el('div', 'wt-stats');
    const row = (k: string, v: string) => { const d = el('div'); d.append(document.createTextNode(k + ' '), el('b', '', v)); st.appendChild(d); };
    row('Best this watch', `stage ${w.best}`); row('Ascending gives', `${seals} Seals`); row("Seals' strength", `×${D.sealBonus(w.seals).toFixed(2)} blows and coins`); row('Ascensions', String(w.ascensions));
    this.body.appendChild(st);
    const b = el('button', 'wt-btn hot wt-big', seals > 0 ? `Ascend for ${seals} Seals` : `Reach stage ${D.ASCEND_AT} to Ascend`);
    b.dataset.k = 'wt_ascend';
    b.disabled = seals <= 0;
    let armed = false;
    b.onclick = () => {
      if (!armed) { armed = true; b.textContent = 'Tap again: begin a new watch'; return; }
      this.sc.ascend(); this.show('ascend');
    };
    this.body.appendChild(b);
    this.buildTree();
  }

  /** The Ascension tree: three branches of ranks bought with Seals, kept through every Ascension. */
  private buildTree() {
    const w = this.sc.w, free = A.sealsFree(w), inTree = A.spent(w);
    const h = el('div', 'wt-h', 'The Ascension tree'); h.style.marginTop = '16px';
    this.body.appendChild(h);
    this.body.appendChild(tip(`Seals buy ranks here, and the ranks stay through every Ascension. A Seal in the tree keeps its strength too: the tree only chooses where it points. Each branch opens step by step, and its last step changes how a watch goes. Clear the tree at any time to get every Seal back and choose again.`));
    const sum = el('div', 'wt-fsum');
    for (const [k, v, c] of [['Seals to place', String(free), 'var(--aqua)'], ['In the tree', String(inTree), 'var(--violet)'], ['Every Seal', `×${D.sealBonus(w.seals).toFixed(2)}`, 'var(--amber)']] as const) {
      const d = el('div'); d.style.setProperty('--fc', c); d.append(el('b', '', v), document.createTextNode(k)); sum.appendChild(d);
    }
    sum.dataset.k = 'wt_seals';
    this.body.appendChild(sum);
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
        const btn = el('button', why === 'max' ? 'max' : '', why === 'max' ? 'MAX' : `${A.nodeCost(n.id, r)} Seal${A.nodeCost(n.id, r) > 1 ? 's' : ''}`);
        btn.dataset.k = 'wt_buy_' + n.id;
        btn.disabled = why !== null;
        btn.onclick = () => {
          if (!this.sc.buyNode(n.id)) return;
          sfx('lootRare', { vol: 0.5 });
          this.toast(`${n.name} · ${A.nodeSays(n.id, r + 1)}`, 2);
          this.show('ascend');
          this.body.querySelector(`[data-k=wt_node_${n.id}]`)?.classList.add('bought');
        };
        row.append(info, btn);
        box.appendChild(row);
      }
      this.body.appendChild(box);
    }
    const reset = el('button', 'wt-btn wt-big', inTree ? `Clear the tree (${inTree} Seals back)` : 'The tree is clear');
    reset.dataset.k = 'wt_tree_reset';
    reset.disabled = inTree <= 0;
    let armed = false;
    reset.onclick = () => {
      if (!armed) { armed = true; reset.textContent = 'Tap again: clear every rank'; return; }
      const n = this.sc.resetTree(); this.toast(`The tree is clear · ${n} Seals to place`, 2.2); this.show('ascend');
    };
    this.body.appendChild(reset);
  }

  /** Relics (the Hero tab): one from each place's holder, ranked by how often it fell; a few worn at a time. */
  private buildRelics() {
    const w = this.sc.w, on = A.worn(w), slots = A.relicSlots(w);
    this.body.appendChild(el('div', 'wt-h', `Relics · ${on.length} of ${slots} worn`));
    const pity = w.relicPity ?? 0;
    this.body.appendChild(tip(`Each place's gate holder carries a relic: it drops one time in four (${A.RELIC_CHANCE * 100}%), and after ${A.RELIC_PITY - 1} holders in a row without one the next always drops it. ${pity ? `${pity} without one so far.` : ''} Falling again, a relic rises a rank (to ${A.RELIC_MAX}). He wears ${slots} at a time (the Reliquary in the Ascension tree adds more); tap one to put it on or take it off. Relics stay through every Ascension.`));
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
    this.coins.innerHTML = '';
    this.coins.append(el('i'), document.createTextNode(D.fmt(w.coins)));
    const boss = D.isBoss(w.stage);
    this.stage.textContent = `Gate ${D.gateOf(w.stage)} · ${boss ? 'the boss' : `stage ${w.stage}${D.isRush(w.stage) ? ' · rush' : ''} · ${sc.kills}/${D.KILLS_PER_STAGE}`} · Lv ${w.level}`;
    this.bar.classList.toggle('boss', boss);
    this.barFill.style.width = `${Math.max(0, Math.min(1, boss ? sc.bossTimeLeft / sc.bossTimeMax : sc.kills / D.KILLS_PER_STAGE)) * 100}%`;
    this.challenge.hidden = w.auto;
    // A day may turn while the wall runs; the Daily tab's dot says something waits there.
    sc.checkDay();
    // Feats earned since the last look: a toast, and a dot on the Feats tab until it is opened.
    const got = checkFeats(w);
    if (got.length) {
      this.newFeats += got.length; sfx('lootRare', { vol: 0.5 });
      this.toast(got.length > 1 ? `${got.length} feats earned · see Feats` : `Feat · ${got[0].name} · +${Math.round(got[0].bonus * 100)}% ${got[0].kind === 'atk' ? 'blows' : got[0].kind === 'hp' ? 'health' : 'coins'}`, 3);
      if (this.tab === 'feats') { this.newFeats = 0; this.show('feats'); return; }
    }
    this.tabs.feats.classList.toggle('dot', this.newFeats > 0);
    this.tabs.daily.classList.toggle('dot', Q.claimable(w) > 0);
    for (const b of this.qBars) {
      const have = Q.progress(w, b.q, b.weekly), ok = have >= b.q.goal;
      b.fill.style.width = `${(have / b.q.goal) * 100}%`;
      b.label.textContent = b.q.claimed ? 'Taken' : `${D.fmt(have)} / ${D.fmt(b.q.goal)}`;
      b.root.classList.toggle('done', ok && !b.q.claimed); b.root.classList.toggle('claimed', !!b.q.claimed);
      b.btn.disabled = !ok || !!b.q.claimed;
    }
    const st = D.watchStats(w);
    this.sl.atk.textContent = D.fmt(st.atk);
    this.sl.hp.textContent = `${D.fmt(Math.max(0, sc.heroHp))}/${D.fmt(st.maxHp)}`;
    this.sl.hp.classList.toggle('low', sc.heroHp < st.maxHp * 0.35);
    this.sl.spd.textContent = `${st.aspd.toFixed(2)}/s`;
    this.sl.dps.textContent = D.fmt(D.dpsOf(st));
    this.sl.coins.textContent = `${D.fmt(w.rate)}/s`;
    this.speed.textContent = `×${w.speed ?? 1}`;
    this.auto.classList.toggle('on', !!w.autoSkills);
    if (this.barSig !== `${D.slotsAt(w.level)}:${(w.loadout ?? []).join()}`) this.buildBar();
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
      const doubles = t.id === 'attack' || t.id === 'health' ? ` · ×2\u00a0at\u00a0Lv\u00a0${D.nextMilestone(lv)}` : '';
      c.lvl.textContent = open ? `Lv ${lv}${maxed ? ' · max' : ''}` : 'Locked';
      c.now.textContent = open ? D.trackStat(w, t.id) : '';
      c.next.textContent = open && !maxed ? ` → ${D.trackStat(w, t.id, take)}` : '';
      c.per.textContent = open ? (maxed ? t.per.replace(/, to .*$/, ' · at its height') : t.per + doubles) : D.opensText(t);
      c.n.textContent = maxed ? 'MAX' : `+${take}`;
      c.cost.textContent = maxed || !open ? '' : D.fmt(price);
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
    c.classList.remove('on');
    void c.offsetWidth; // restart the animation
    c.classList.add('on');
  }

  toast(text: string, sec = 2.6) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('on');
    this.toastT = sec;
  }

  tick(dt: number) {
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.toastEl.classList.remove('on'); }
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

  destroy() { if (this.overlayEl) popLayer(this.overlayEl); popLayer(this.root); this.skillbar.remove(); }
}
