// The pause menu's shell: six sections, always in sight, the hero switcher, the tabs, and the page they open. Where to
// find a page:
//   Journey     quests.ts, map.ts, chapters.ts, modes.ts
//   Heroes      heroPages.ts (one Character, Equipment, Skills, Abilities and Moves page for every hero in heroes.ts)
//   Echoes      echoes.ts (the squad, the imprints)
//   Pack        pack.ts (items, gear), crafting.ts, trade.ts (buy, sell, dismantle)
//   Collection  collection.ts (inscriptions), bestiary.ts, valor.ts, progression.ts (mastery)
//   Settings    settingsPages.ts, controller.ts, savePage.ts
// The stalls are stall.ts (with forge.ts), the altar altar.ts. A page is a function from what page.ts's `PageCtx` gives it
// to an element, built of the parts in kit.ts and styled by kit.css; it is built again whole whenever something changes.
import { G, flag } from '../game/ctx';
import { input, type Action } from '../core/input';
import { sfx } from '../audio/audio';
import { derive } from '../game/state';
import { h, btn, pushLayer, popLayer, popAbove, clear } from './dom';
import { ic, loz, button, details, dropUndo } from './kit';
import { HEROES, heroInPlay, waits } from './heroes';
import { characterPage, equipmentPage, skillsPage, abilitiesPage, movesPage, type HeroDef } from './heroPages';
import type { PageCtx } from './page';
import { shape, pause, pageShown, keepPlace, takePlace } from './shell';
import { questsPage } from './quests';
import { mapPage } from './map';
import { chaptersPage } from './chapters';
import { modesPage } from './modes';
import { modeHost } from '../game/chapters';
import { squadPage, imprintsPage, pendingImprints } from './echoes';
import { itemsPage, gearPage, gearOpened } from './pack';
import { craftingPage } from './crafting';
import { storePage, storeOpened } from './trade';
import { lorePage } from './collection';
import { bestiaryPage } from './bestiary';
import { valorPage } from './valor';
import { progressionTab } from './progression';
import { soundPage, displayPage, controlsPage, accessPage, gamePage, stopListening } from './settingsPages';
import { savePage } from './savePage';
import { cancelPadCapture } from './controller';
import { openTouchEditor } from './touchEditor';
import { applyTextSize } from './textSize';
import { openShop, renderShop, stallOpen } from './stall';
import { openAltar, setAltarPage } from './altar';
import { installTips, hideTip } from './statTips';

let menuEl: HTMLElement | null = null;
let tab = 'character';
let bodyEl: HTMLElement, tabsEl: HTMLElement, whoEl: HTMLElement, railEl: HTMLElement;

export const isMenuOpen = () => !!menuEl || stallOpen();
/** The page the menu opens on (or last showed). */
export const menuTab = () => tab;

// ---------------------------------------------------------------- sections and pages

interface Tab { id: string; label: string; icon: string }
interface Section { id: string; label: string; icon: string; tabs: Tab[] }
type HeroPage = 'character' | 'equipment' | 'skills' | 'abilities' | 'moves';
const HERO_TABS: (Tab & { id: HeroPage })[] = [
  { id: 'character', label: 'Character', icon: 'stats' },
  { id: 'equipment', label: 'Equipment', icon: 'armor' },
  { id: 'skills', label: 'Skills', icon: 'skills' },
  { id: 'abilities', label: 'Abilities', icon: 'abilities' },
  { id: 'moves', label: 'Moves', icon: 'moves' },
];
// Tab ids are what openMenu() takes, so callers and tests name a page directly. The Heroes section's tabs are the chosen
// hero's (heroTabs).
const SECTIONS: Section[] = [
  { id: 'journey', label: 'Journey', icon: 'journey', tabs: [
    { id: 'quests', label: 'Quests', icon: 'journal' },
    { id: 'map', label: 'Map', icon: 'map' },
    { id: 'chapters', label: 'Chapters', icon: 'chapters' },
    { id: 'modes', label: 'Modes', icon: 'modes' },
  ] },
  { id: 'heroes', label: 'Heroes', icon: 'heroes', tabs: [] },
  { id: 'echoes', label: 'Echoes', icon: 'echo', tabs: [
    { id: 'echoes', label: 'Squad', icon: 'squad' },
    { id: 'imprints', label: 'Imprints', icon: 'imprints' },
  ] },
  { id: 'pack', label: 'Pack', icon: 'pack', tabs: [
    { id: 'items', label: 'Items', icon: 'flask' },
    { id: 'gear', label: 'Gear', icon: 'helm' },
    { id: 'crafting', label: 'Crafting', icon: 'craft' },
    { id: 'store', label: 'Store', icon: 'store' },
  ] },
  { id: 'collection', label: 'Collection', icon: 'book', tabs: [
    { id: 'lore', label: 'Inscriptions', icon: 'scroll' },
    { id: 'bestiary', label: 'Bestiary', icon: 'beast' },
    { id: 'valor', label: 'Valor', icon: 'crown' },
    { id: 'progression', label: 'Mastery', icon: 'greatsword' },
  ] },
  { id: 'settings', label: 'Settings', icon: 'gear', tabs: [
    { id: 'set_sound', label: 'Sound', icon: 'sound' },
    { id: 'set_display', label: 'Display', icon: 'display' },
    { id: 'set_controls', label: 'Controls', icon: 'controls' },
    { id: 'set_access', label: 'Access', icon: 'access' },
    { id: 'set_game', label: 'Game', icon: 'game' },
    { id: 'system', label: 'Save', icon: 'save' },
  ] },
];

/** What a host's own page gets: what every page gets, and the hero whose pages are open. */
export interface MenuPageKit extends PageCtx { hero: HeroDef }
const PAGES: Record<string, (c: MenuPageKit) => HTMLElement> = {
  quests: questsPage, map: (c) => hostMap?.(c) ?? mapPage(c), chapters: chaptersPage, modes: modesPage,
  echoes: squadPage, imprints: imprintsPage,
  items: itemsPage, gear: gearPage, crafting: (c) => craftingPage(c), store: storePage,
  lore: lorePage, bestiary: bestiaryPage, valor: valorPage, progression: () => progressionTab(),
  set_sound: soundPage, set_display: displayPage, set_controls: (c) => controlsPage(c, editControls), set_access: accessPage, set_game: gamePage, system: savePage,
};
const HERO_PAGES: Record<HeroPage, (H: HeroDef, c: PageCtx) => HTMLElement> = { character: characterPage, equipment: equipmentPage, skills: skillsPage, abilities: abilitiesPage, moves: (H) => movesPage(H) };

let hostMap: ((c: MenuPageKit) => HTMLElement | null) | null = null;
/** A host build's own Map page while it has one to show (the Phaser build's Wilderness run); the original sets none. */
export function setHostMap(f: typeof hostMap) { hostMap = f; }

/** The hero whose pages are open. */
let who: HeroDef = HEROES[0];
/** Tabs of the host's that every hero has (the Phaser build's Psalms), before Moves. */
const SHARED_TABS: Tab[] = [];
const heroTabs = (H: HeroDef): Tab[] => { const own = HERO_TABS.map((t) => ({ ...t, id: H.pre + t.id })); return [...own.slice(0, 4), ...SHARED_TABS, own[4]]; };
/** Which hero's page an id names, and which page it is ('ur_skills': Uri's skills). */
function heroPage(id: string): { H: HeroDef; page: HeroPage } | null {
  for (const H of [...HEROES].reverse()) { const p = HERO_TABS.find((t) => H.pre + t.id === id); if (p) return { H, page: p.id }; }
  return null;
}
/** (A host may call the ways to play by its own name, and keep them out of the menu until there is one.) */
const tabsOf = (sec: Section) => (sec.id === 'heroes' ? heroTabs(who) : sec.id !== 'journey' || !modeHost.label ? sec.tabs : sec.tabs.filter((t) => t.id !== 'modes' || !modeHost.hidden?.()).map((t) => (t.id === 'modes' ? { ...t, label: modeHost.label! } : t)));
const allTabs = () => SECTIONS.flatMap(tabsOf);

/** A host build adds a page to one of the menu's own sections (the Phaser build's Codex, under Collection); under
 * Heroes it is one page every hero has (its Psalms). */
export function addMenuTab(section: string, t: Tab, page: (kit: MenuPageKit) => HTMLElement) {
  const tabs = section === 'heroes' ? SHARED_TABS : SECTIONS.find((x) => x.id === section)?.tabs;
  if (!tabs || allTabs().some((x) => x.id === t.id)) return;
  tabs.push(t);
  PAGES[t.id] = page;
}
/** Old page names still open the right page; Settings, on the tab last open. */
const ALIASES: Record<string, () => string> = { journal: () => 'quests', mastery: () => 'progression', settings: () => (lastIn.settings && lastIn.settings !== 'system' ? lastIn.settings : 'set_sound') };
const sectionOf = (t: string) => SECTIONS.find((sec) => tabsOf(sec).some((x) => x.id === t)) ?? (heroPage(t) ? SECTIONS.find((x) => x.id === 'heroes')! : SECTIONS[0]);
/** The tab last open in each section, so a section reopens where you left it (for Heroes, the kind of page). */
const lastIn: Record<string, string> = {};
/** Takes a page's name: a hero's page opens that hero. */
function aim(t: string) {
  tab = ALIASES[t]?.() ?? t;
  const at = heroPage(tab);
  if (at) who = at.H;
}
/** The same page for another hero. */
function sameFor(H: HeroDef) { const at = heroPage(tab); return at ? H.pre + at.page : SHARED_TABS.some((x) => x.id === tab) ? tab : H.pre + 'character'; }

// ---------------------------------------------------------------- open and close

let ctx: MenuPageKit;
/** The page's own use of the keys (the map, while it is moved). */
let pageKeys: ((a: Action) => boolean) | null = null;
function fit() {
  if (!menuEl) return;
  const s = shape();
  ctx = { ...s.ctx, hero: who, rerender: () => { fit(); renderTabs(); render(); }, goto: setTab, close: closeMenu, keys: (fn) => { pageKeys = fn; } };
  menuEl.className = `menu sectioned shell ${s.cls}` + (only ? ' only' : '');
}
let fitT = 0;
addEventListener('resize', () => { if (!isMenuOpen()) return; clearTimeout(fitT); fitT = window.setTimeout(() => { if (menuEl) { fit(); renderTabs(); } renderAny(); }, 60); });

/** Opened from the title: Settings alone. */
let only = false;
/** The notice that pages moved: a line of the page itself, so it covers nothing. */
let moved: HTMLElement | null = null;
export function openMenu(t?: string, settingsOnly = false) {
  if (menuEl) { if (t) setTab(t); return; }
  only = settingsOnly;
  if (!only && (!G.save || G.inCutscene)) return;
  sfx('uiOpen');
  pause(true);
  // It opens on the hero in play: on the page named, or on the kind of page last open.
  const was = heroPage(tab);
  who = heroInPlay();
  gearOpened(); storeOpened();
  if (t) aim(t);
  else if (was) tab = who.pre + was.page;
  tabsEl = h('div', { class: 'tabs', role: 'tablist' });
  whoEl = h('div', { class: 'who', role: 'group', 'aria-label': 'Heroes' });
  railEl = h('nav', { class: 'menu-rail', 'aria-label': 'Menu sections' });
  bodyEl = h('main', { class: 'menu-body' });
  const close = btn([ic('play'), h('span', null, only ? 'Done' : 'Resume')], () => closeMenu(), 'btn menu-close', { 'data-k': 'menu_resume', 'aria-label': only ? 'Done' : 'Resume' });
  // The first time after the pages moved, one quiet line at the head of the page for those who knew where they were.
  moved = null;
  if (!only && !flag('menu_moved')) {
    G.save.flags.menu_moved = true;
    if (G.save.playtime > 900) moved = h('div', { class: 'moved', role: 'status' }, h('span', null, 'Store and Crafting are in Pack now, Mastery and Valor in Collection, and the ways to play in Journey, ' + (modeHost.label ?? 'Modes') + '.'), button('Close', () => { moved = null; render(); }, { k: 'moved_close', label: 'Close this notice' }));
  }
  menuEl = h('div', null, railEl, h('header', { class: 'menu-top' }, whoEl, close, tabsEl), bodyEl);
  fit();
  document.getElementById('ui')!.appendChild(menuEl);
  installTips(menuEl);
  renderTabs();
  render();
  pageShown();
  pushLayer({ el: menuEl, onBack: () => closeMenu(), onAction });
}

function onAction(a: Action) {
  if (pageKeys?.(a)) return true;
  if (a === 'menu') { closeMenu(); return true; }
  if ((document.activeElement as HTMLElement | null)?.classList.contains('key')) return false;
  if (a === 'tabL' || a === 'tabR') {
    const all = only ? tabsOf(sectionOf(tab)) : allTabs(), i = all.findIndex((x) => x.id === tab);
    setTab(all[(i + (a === 'tabR' ? 1 : all.length - 1)) % all.length].id);
    return true;
  }
  if (only) return a === 'heroL' || a === 'heroR';
  if ((a === 'heroL' || a === 'heroR') && sectionOf(tab).id === 'heroes' && HEROES.length > 1) {
    const i = HEROES.indexOf(who);
    pickHero(HEROES[(i + (a === 'heroR' ? 1 : HEROES.length - 1)) % HEROES.length]);
    return true;
  }
  if (a === 'map') { setTab('map'); return true; }
  return false;
}

export function closeMenu() {
  if (!menuEl) return;
  cancelPadCapture(); stopListening();
  dropUndo();
  pageKeys = null;
  const el = menuEl;
  popAbove(el);
  popLayer(el);
  hideTip();
  menuEl = null;
  pause(false);
  if (G.save) G.world.player.styleKey = '';
  only = false;
  pageShown();
  // The page fades over the world, which has a frame to come back under it.
  el.replaceChildren(); el.className = 'menu-fade';
  document.getElementById('ui')!.appendChild(el);
  setTimeout(() => el.remove(), 140);
  sfx('uiBack');
}

/** The layout editor covers the menu until Done, then the menu shows the new values. */
function editControls() {
  const m = menuEl;
  if (m) m.style.visibility = 'hidden';
  pageShown(false);
  openTouchEditor(() => {
    if (m) m.style.visibility = '';
    pageShown(true);
    renderAny();
  });
}

// ---------------------------------------------------------------- what is drawn

function setTab(t: string) {
  cancelPadCapture(); stopListening();
  dropUndo();
  if (menuEl) popAbove(menuEl);
  aim(t);
  sfx('ui');
  renderTabs();
  render();
  // Whatever was pressed keeps the focus; if it is gone, the open tab takes it.
  if (input.lastDevice !== 'touch' && menuEl && !menuEl.contains(document.activeElement)) (menuEl.querySelector<HTMLElement>('.tab.on'))?.focus({ preventScroll: true });
}
function pickHero(H: HeroDef) { if (H !== who) { const t = sameFor(H); who = H; setTab(t); } }

function renderTabs() {
  // A redraw keeps the focus where a controller left it.
  const held = (document.activeElement as HTMLElement | null)?.dataset?.k;
  const cur = sectionOf(tab), many = HEROES.length > 1;
  clear(tabsEl); clear(railEl); clear(whoEl);
  if (!only) for (const sec of SECTIONS) {
    const on = sec === cur, heroes = sec.id === 'heroes', n = sec.id === 'pack' ? G.save.inventory.filter((it) => it.isNew).length : sec.id === 'echoes' ? pendingImprints() : 0;
    railEl.appendChild(h('button', { type: 'button', class: 'sec' + (on ? ' on' : ''), 'data-nav': '', 'aria-current': on ? 'page' : undefined, 'data-k': heroes && !many ? 'sec_elior' : 'sec_' + sec.id, 'aria-description': heroes && !on && HEROES.some(waits) ? 'points wait' : undefined,
      onclick: () => { if (!on) setTab(heroes ? who.pre + (lastIn.heroes ?? 'character') : tabsOf(sec).some((x) => x.id === lastIn[sec.id]) ? lastIn[sec.id] : tabsOf(sec)[0].id); } },
      ic(sec.icon), h('span', null, heroes && !many ? 'Elior' : sec.label), n ? h('b', { class: 'mark' }, n > 99 ? '99+' : String(n)) : heroes && !on && HEROES.some(waits) ? loz('pt') : null));
  }
  lastIn[cur.id] = cur.id === 'heroes' ? heroPage(tab)?.page ?? 'character' : tab;
  const heroes = cur.id === 'heroes' && many && !only;
  whoEl.style.display = heroes ? '' : 'none';
  if (heroes) {
    const face = (H: HeroDef, on: boolean, go: () => void, k: string) => h('button', { type: 'button', class: 'face' + (on ? ' on' : ''), 'data-nav': '', 'data-k': k, 'aria-pressed': String(on), 'aria-description': H !== who && waits(H) ? 'points wait' : undefined, onclick: go },
      H.face?.() ?? ic('heroes'), h('span', null, H.name), H !== who && waits(H) ? loz('pt') : null);
    if (menuEl!.classList.contains('big')) whoEl.appendChild(face(who, true, chooseHero, 'hero_pick'));
    else for (const H of HEROES) whoEl.appendChild(face(H, H === who, () => pickHero(H), 'sec_' + H.id));
  }
  for (const x of whoEl.parentElement!.querySelectorAll('.secn')) x.remove();
  if (!heroes) whoEl.after(h('h1', { class: 'secn' }, cur.id === 'heroes' ? 'Elior' : cur.label));
  for (const t of tabsOf(cur)) {
    const on = t.id === tab;
    tabsEl.appendChild(h('button', { type: 'button', class: 'tab' + (on ? ' on' : ''), 'data-nav': '', role: 'tab', 'aria-selected': String(on), 'data-k': 'tab_' + t.id, onclick: () => setTab(t.id) }, ic(t.icon), h('span', null, t.label)));
  }
  if (held && input.lastDevice !== 'touch') menuEl?.querySelector<HTMLElement>(`:is(.menu-top, .menu-rail) [data-k="${held}"]`)?.focus({ preventScroll: true });
}

/** On a short screen with large text one face stands for four: it opens the choice. */
function chooseHero() {
  const close = details('Whose pages?', [h('div', { class: 'choice' }, HEROES.map((H) => button([H.face?.() ?? ic('heroes'), H.name, waits(H) ? loz() : null], () => { close(); pickHero(H); }, { k: 'sec_' + H.id, auto: H === who })))], 'hero_choice');
}

function render() {
  if (!bodyEl || !menuEl) return;
  keepPlace(bodyEl);
  const same = bodyEl.dataset.tab === tab, focusId = same ? (document.activeElement as HTMLElement | null)?.dataset?.k : undefined, held = bodyEl.contains(document.activeElement);
  // A card of details stands over the page: what was pressed is there, and keeps the focus.
  const over = !menuEl.contains(document.activeElement) && document.activeElement !== document.body;
  clear(bodyEl);
  bodyEl.classList.toggle('still', same);
  bodyEl.dataset.tab = tab;
  pageKeys = null;
  hideTip();
  if (G.save) G.d = derive(G.save);
  ctx.hero = who;
  const at = heroPage(tab);
  bodyEl.appendChild(at ? HERO_PAGES[at.page](who, ctx) : (PAGES[tab] ?? questsPage)(ctx));
  if (moved) bodyEl.prepend(moved);
  bodyEl.classList.toggle('noted', !!moved);
  takePlace(bodyEl);
  if (input.lastDevice === 'touch' || over) return;
  // A controller keeps its place; where the control it was on is gone, it goes to the page's main one.
  const back = focusId ? menuEl.querySelector<HTMLElement>(`[data-k="${focusId}"]`) : null;
  if (back && !(back as HTMLButtonElement).disabled) back.focus({ preventScroll: true });
  else if (held) (bodyEl.querySelector<HTMLElement>('[data-autofocus]:not([disabled])') ?? bodyEl.querySelector<HTMLElement>('[data-nav]:not([disabled])'))?.focus({ preventScroll: true });
}

function renderAny() {
  if (menuEl) {
    // The text size may just have changed, and the page's shape with it.
    const was = menuEl.className;
    fit();
    if (menuEl.className !== was) renderTabs();
    render();
  }
  renderShop();
}

export { applyTextSize, openShop, openAltar, setAltarPage };
export { addHero, setHeroInPlay } from './heroes';
export { setPageHook } from './shell';
export { legendLine, perkLine, rankLines } from './itemView';
export { addTechniques } from './eliorHero';
