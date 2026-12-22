import { reforge, reforgeCost, canReforge, lineRange, lineAt, betterChance, REFORGE_SHARD } from '../game/reforge';
import { islandCalibrate, ISLAND_LEN } from './island';
// The pause menu's shell (six sections, the hero switcher, the tabs) and its pages, plus the merchant, the forge and
// altar menus. The hero pages are heroPages.ts, drawn for whichever hero is chosen; the parts are kit.ts.

import { checkForUpdate, applyUpdate, currentBuild, currentVersion } from '../core/update';
import { G, flag } from '../game/ctx';
import { h, btn, pushLayer, popLayer, clear, focusFirst } from './dom';
import { ic, loz, button, twice, details, dropUndo } from './kit';
import { int, num, count } from './fmt';
import { ELIOR } from './eliorHero';
import { characterPage, equipmentPage, skillsPage, abilitiesPage, movesPage, type HeroDef, type PageCtx } from './heroPages';
import { itemIcon, itemName, rarityStyle, modLines, rankLines } from './itemView';
import { img } from './icons';
import { input, ACTION_LABELS, DEFAULT_KEYS, type Action } from '../core/input';
import { settings, saveSettings, resetSettings, isTouchDevice } from '../core/settings';
import { applyTextSize } from './textSize';
import { applyColorVision } from './colorVision';
import { sfx, audio } from '../audio/audio';
import { songs } from '../audio/songs';
import {
  ITEMS, SLOTS, ARCHER_SLOTS, SLOT_NAMES, MOD_LABEL, RARITY_COLORS, RARITY_NAMES,
  ECHO_SPECIES, ECHO_ROLES, ECHO_LEVEL_CAP, echoRole, LORE, echoXpToNext, type ItemInst, type Slot, type EchoInst,
} from '../game/data';
import {
  derive, getItem, itemMods, upgradeCost, MAX_PLUS, hasMaterials, payMaterials, makeItem, skillRank, echoMaxHp, echoAtk, addMaterial, isWorn, leadEcho, echoBond,
} from '../game/state';
import { QUESTS } from '../game/story';
import { ROOMS, chapterOf } from '../game/rooms';
import { guidePoint } from '../game/guide';
import { ECHO_COMBOS } from '../game/echoCombos';
import { nextChapter, travelToChapter, trainingOpen, startTraining } from '../game/chapters';
import { altarName, travelGroups, travelBlocked, travelTo } from '../game/travel';
import { restStock, restRecipes } from '../game/settlement';
import {
  storeOffers, buyOffer, storeBlocked, OFFER_KINDS, SHARD, keepReason, isLocked, toggleLock, needsConfirm, sellPrice, salvageOf,
  sellItem, dismantleItem, junk, junkBelow, sellJunk, buyback, canBuyBack, buyBack, PACK, packCount, usePack, readers, stow, BALM_CAP, type OfferKind,
} from '../game/economy';
import { ELIXIRS, elixirOn, elixirLeft, type ElixirId } from '../game/elixirs';
import { chaptersTab, gameModes } from './chapters';
import { progressionTab } from './progression';
import { valorTab } from './valor';
import { LEGENDS, imprintCost, imprintable, imprint, teaches } from '../game/legendary';
import { ROMAN, rankText, rankedName, teachLine } from '../game/legendRanks';
import { bestiaryPanes, bestiaryCount } from './bestiary';
import { controllerBox, cancelPadCapture } from './controller';
import { openTouchEditor } from './touchEditor';
import { saveSlot, listSlots, lastSlot, deleteSlot, loadSlot, exportCode, importCode, SLOT_COUNT } from '../game/save';
import { formatTime, clamp } from '../core/math';
import { solve, newJoints } from '../render/skeleton';
import { drawHumanoid } from '../render/actors';
import { kitFor } from '../game/echoes';
import { TILE } from '../game/tiles';
import { FONT_DISPLAY } from '../render/draw';
import { returnToTitle, startNewGamePlus, loadGameSlot } from '../app';
import { replayCoach } from './coach';
import { installTips, hideTip } from './statTips';

let menuEl: HTMLElement | null = null;
let tab = 'character';
let bodyEl: HTMLElement;
let tabsEl: HTMLElement;
let whoEl: HTMLElement;
let railEl: HTMLElement;

export const isMenuOpen = () => !!menuEl || !!shopEl;
/** The page the menu opens on (or last showed). */
export const menuTab = () => tab;

// ---------------------------------------------------------------- the heroes

interface Tab { id: string; label: string; icon: string }
type HeroPage = 'character' | 'equipment' | 'skills' | 'abilities' | 'moves';
const HERO_TABS: (Tab & { id: HeroPage })[] = [
  { id: 'character', label: 'Character', icon: 'stats' },
  { id: 'equipment', label: 'Equipment', icon: 'armor' },
  { id: 'skills', label: 'Skills', icon: 'skills' },
  { id: 'abilities', label: 'Abilities', icon: 'abilities' },
  { id: 'moves', label: 'Moves', icon: 'moves' },
];
const HEROES: HeroDef[] = [ELIOR];
/** The hero whose pages are open. */
let who: HeroDef = ELIOR;
/** Tabs of the host's that every hero has (the Phaser build's Psalms), before Moves. */
const SHARED_TABS: Tab[] = [];
/** A host build adds a hero: one Character, Equipment, Skills, Abilities and Moves page draws them all. */
export function addHero(def: HeroDef) { if (!HEROES.some((x) => x.id === def.id)) HEROES.push(def); }
let inPlay: () => string = () => 'elior';
/** Who is being played (the Phaser build's four): the menu opens on that hero. */
export function setHeroInPlay(fn: () => string) { inPlay = fn; }
const heroTabs = (H: HeroDef): Tab[] => { const own = HERO_TABS.map((t) => ({ ...t, id: H.pre + t.id })); return [...own.slice(0, 4), ...SHARED_TABS, own[4]]; };
/** Which hero's page an id names, and which page it is ('ur_skills': Uri's skills). */
function heroPage(id: string): { H: HeroDef; page: HeroPage } | null {
  for (const H of [...HEROES].reverse()) { const p = HERO_TABS.find((t) => H.pre + t.id === id); if (p) return { H, page: p.id }; }
  return null;
}
/** Something waits for a hero: a stat point, or a skill that can be learned. */
const waits = (H: HeroDef) => H.self().statPoints >= 1 || H.nodes.some((n) => H.can(n.id));

// ---------------------------------------------------------------- sections and pages

// Six sections, always all in sight, each with its own tabs. Tab ids are what openMenu() takes, so callers and tests
// keep naming a page directly. The Heroes section's tabs are the chosen hero's (heroTabs).
interface Section { id: string; label: string; icon: string; tabs: Tab[] }
const SECTIONS: Section[] = [
  { id: 'journey', label: 'Journey', icon: 'journey', tabs: [
    { id: 'quests', label: 'Quests', icon: 'journal' },
    { id: 'map', label: 'Map', icon: 'map' },
    { id: 'chapters', label: 'Chapters', icon: 'chapters' },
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
    { id: 'settings', label: 'Options', icon: 'gear' },
    { id: 'system', label: 'Save', icon: 'save' },
  ] },
];
const tabsOf = (sec: Section) => (sec.id === 'heroes' ? heroTabs(who) : sec.tabs);
const allTabs = () => SECTIONS.flatMap(tabsOf);

/** What a host's own page gets: the shared helpers, and a way to redraw or change page. */
export interface MenuPageKit {
  rerender: () => void;
  setTab: (t: string) => void;
  /** The hero whose pages are open. */
  hero: HeroDef;
  ctx: PageCtx;
}
const EXTRA_PAGES: Record<string, (kit: MenuPageKit) => HTMLElement> = {};
/** A host build adds a section of its own, placed after the section named. The original edition adds none. */
export function addMenuSection(sec: Section, after: string, pages: Record<string, (kit: MenuPageKit) => HTMLElement>) {
  if (SECTIONS.some((x) => x.id === sec.id)) return;
  const i = SECTIONS.findIndex((x) => x.id === after);
  SECTIONS.splice(i < 0 ? SECTIONS.length : i + 1, 0, sec);
  Object.assign(EXTRA_PAGES, pages);
}
/** A host build adds a page to one of the menu's own sections (the Phaser build's Codex, under Collection); under
 * Heroes it is one page every hero has (its Psalms). */
export function addMenuTab(section: string, t: Tab, page: (kit: MenuPageKit) => HTMLElement) {
  const sec = SECTIONS.find((x) => x.id === section), tabs = section === 'heroes' ? SHARED_TABS : sec?.tabs;
  if (!tabs || allTabs().some((x) => x.id === t.id)) return;
  tabs.push(t);
  EXTRA_PAGES[t.id] = page;
}
/** Old page names still open the right page. */
const ALIASES: Record<string, string> = { journal: 'quests', mastery: 'progression' };
const sectionOf = (t: string) => SECTIONS.find((sec) => tabsOf(sec).some((x) => x.id === t)) ?? (heroPage(t) ? SECTIONS.find((x) => x.id === 'heroes')! : SECTIONS[0]);
/** The tab last open in each section, so a section reopens where you left it (for Heroes, the kind of page). */
const lastIn: Record<string, string> = {};
/** Takes a page's name: a hero's page opens that hero. */
function aim(t: string) {
  tab = ALIASES[t] ?? t;
  const h0 = heroPage(tab);
  if (h0) who = h0.H;
}
/** The same page for another hero. */
function sameFor(H: HeroDef) { const at = heroPage(tab); return at ? H.pre + at.page : SHARED_TABS.some((x) => x.id === tab) ? tab : H.pre + 'character'; }

function pause(on: boolean) {
  G.paused = on;
  if (!audio.ready) return;
  audio.setMuffled(on);
  if (!on) input.flush();
}

/** A full page is up (true) or gone: a host build stops drawing the world behind it. */
let onPage: (open: boolean) => void = () => {};
export function setPageHook(fn: (open: boolean) => void) { onPage = fn; }

// ---------------------------------------------------------------- the shape of the screen

/** The page's classes and what the pages need to know, from the screen's own shape and the text size. */
function shape(): { cls: string; ctx: PageCtx } {
  const w = innerWidth, hh = innerHeight, k = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs-k')) || 1;
  const tall = hh > w || w < 600, big = !tall && ((hh < 520 && k >= 1.25) || w < 760), mini = big || (tall && hh / k < 800);
  return { cls: (tall ? 'tall' : 'land') + (big ? ' big' : '') + (mini ? ' mini' : ''), ctx: { rerender: () => { renderTabs(); render(); }, goto: setTab, mini, short: tall ? hh / k < 900 : hh / k < 430 } };
}
let ctx: PageCtx;
function fit() {
  if (!menuEl) return;
  const s = shape();
  ctx = s.ctx;
  menuEl.className = `menu sectioned shell ${s.cls}` + (only ? ' only' : '');
}
let fitT = 0;
addEventListener('resize', () => { if (!menuEl && !shopEl) return; clearTimeout(fitT); fitT = window.setTimeout(() => { if (menuEl) { fit(); renderTabs(); } renderAny(); }, 60); });

let only: string | null = null;

export function openMenu(t?: string, settingsOnly = false) {
  if (menuEl) {
    if (t) setTab(t);
    return;
  }
  only = settingsOnly ? 'settings' : null;
  if (!only && (!G.save || G.inCutscene)) return;
  sfx('uiOpen');
  pause(true);
  // It opens on the hero in play: on the page named, or on the kind of page last open.
  const was = heroPage(tab);
  who = HEROES.find((x) => x.id === inPlay()) ?? ELIOR;
  if (t) aim(t);
  else if (was) tab = who.pre + was.page;
  if (only) tab = only;
  tabsEl = h('div', { class: 'tabs', role: 'tablist' });
  whoEl = h('div', { class: 'who', role: 'group', 'aria-label': 'Heroes' });
  railEl = h('nav', { class: 'menu-rail', 'aria-label': 'Menu sections' });
  bodyEl = h('main', { class: 'menu-body' });
  const close = btn([ic('play'), h('span', null, only ? 'Done' : 'Resume')], () => closeMenu(), 'btn menu-close', { 'data-k': 'menu_resume', 'aria-label': only ? 'Done' : 'Resume' });
  menuEl = h('div', null, railEl, h('header', { class: 'menu-top' }, whoEl, close, tabsEl), bodyEl);
  fit();
  document.getElementById('ui')!.appendChild(menuEl);
  installTips(menuEl);
  renderTabs();
  render();
  onPage(true);
  pushLayer({
    el: menuEl,
    onBack: () => closeMenu(),
    onAction: (a) => {
      if (a === 'menu') { closeMenu(); return true; }
      if (only) return a === 'tabL' || a === 'tabR' || a === 'heroL' || a === 'heroR';
      if ((document.activeElement as HTMLElement | null)?.classList.contains('key')) return false;
      if (a === 'tabL' || a === 'tabR') {
        const all = allTabs(), i = all.findIndex((x) => x.id === tab);
        setTab(all[(i + (a === 'tabR' ? 1 : all.length - 1)) % all.length].id);
        return true;
      }
      if ((a === 'heroL' || a === 'heroR') && sectionOf(tab).id === 'heroes' && HEROES.length > 1) {
        const i = HEROES.indexOf(who);
        pickHero(HEROES[(i + (a === 'heroR' ? 1 : HEROES.length - 1)) % HEROES.length]);
        return true;
      }
      if (a === 'map') { setTab('map'); return true; }
      return false;
    },
  });
  // The first time after the pages moved, one quiet line for those who knew where they were.
  if (!only && G.save && !flag('menu_moved')) {
    G.save.flags.menu_moved = true;
    if (G.save.playtime > 900) say('Store and Crafting are in Pack now, Mastery and Valor in Collection.');
  }
}

function say(text: string) {
  const line = h('div', { class: 'undo', role: 'status', style: 'padding:12px 16px' }, text);
  menuEl?.appendChild(line);
  setTimeout(() => line.remove(), 6000);
}

export function closeMenu() {
  if (!menuEl) return;
  cancelPadCapture();
  dropUndo();
  const el = menuEl;
  popLayer(el);
  hideTip();
  menuEl = null;
  pause(false);
  if (G.save) G.world.player.styleKey = '';
  only = null;
  onPage(!!shopEl);
  // The page fades over the world, which has a frame to come back under it.
  el.replaceChildren(); el.className = 'menu-fade';
  document.getElementById('ui')!.appendChild(el);
  setTimeout(() => el.remove(), 140);
  sfx('uiBack');
}

/** Where each page was scrolled to; no page takes another's place. */
const scrolled = new Map<string, number>();
const scroller = () => bodyEl.querySelector<HTMLElement>('[data-scroll], .scroll');
const placeOf = () => tab + ':' + (scroller()?.dataset.scroll ?? '');

function setTab(t: string) {
  cancelPadCapture();
  dropUndo();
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
  if (!heroes) whoEl.after(h('h1', { class: 'secn' }, only ? 'Settings' : cur.id === 'heroes' ? 'Elior' : cur.label));
  if (!only) for (const t of tabsOf(cur)) {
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
  const was = scroller();
  if (was && bodyEl.dataset.at) scrolled.set(bodyEl.dataset.at, was.scrollTop);
  const same = bodyEl.dataset.tab === tab, focusId = same ? (document.activeElement as HTMLElement | null)?.dataset?.k : undefined, held = bodyEl.contains(document.activeElement);
  clear(bodyEl);
  bodyEl.classList.toggle('still', same);
  bodyEl.dataset.tab = tab;
  hideTip();
  if (G.save) G.d = derive(G.save);
  const at = heroPage(tab);
  if (at) bodyEl.appendChild(heroBody(at.page));
  else switch (tab) {
    case 'progression': bodyEl.appendChild(progressionTab()); break;
    case 'echoes': bodyEl.appendChild(echoesTab()); break;
    case 'map': bodyEl.appendChild(mapTab()); break;
    case 'chapters': bodyEl.appendChild(chaptersTab(closeMenu)); break;
    case 'valor': bodyEl.appendChild(valorTab(render)); break;
    case 'quests': bodyEl.appendChild(journalTab('quests')); break;
    case 'lore': bodyEl.appendChild(journalTab('lore')); break;
    case 'bestiary': bodyEl.appendChild(journalTab('beasts')); break;
    case 'imprints': bodyEl.appendChild(h('div', { class: 'col scroll', style: 'flex:1' }, echoImprintPanel())); break;
    case 'crafting': bodyEl.appendChild(craftingTab()); break;
    case 'store': bodyEl.appendChild(storeTab()); break;
    case 'items': bodyEl.appendChild(itemsTab()); break;
    case 'gear': bodyEl.appendChild(gearTab()); break;
    case 'settings': bodyEl.appendChild(settingsTab()); break;
    case 'system': bodyEl.appendChild(systemTab()); break;
    default: if (EXTRA_PAGES[tab]) bodyEl.appendChild(EXTRA_PAGES[tab]({ rerender: ctx.rerender, setTab, hero: who, ctx }));
  }
  const key = placeOf(), sc = scroller();
  bodyEl.dataset.at = key;
  if (sc) sc.scrollTop = scrolled.get(key) ?? 0;
  if (input.lastDevice === 'touch') return;
  // A controller keeps its place; where the control it was on is gone, it goes to the page's main one.
  const back = focusId ? menuEl.querySelector<HTMLElement>(`[data-k="${focusId}"]`) : null;
  if (back && !(back as HTMLButtonElement).disabled) back.focus({ preventScroll: true });
  else if (held) (bodyEl.querySelector<HTMLElement>('[data-autofocus]:not([disabled])') ?? bodyEl.querySelector<HTMLElement>('[data-nav]:not([disabled])'))?.focus({ preventScroll: true });
}
function heroBody(page: HeroPage) {
  return page === 'character' ? characterPage(who, ctx) : page === 'equipment' ? equipmentPage(who, ctx) : page === 'skills' ? skillsPage(who, ctx) : page === 'abilities' ? abilitiesPage(who, ctx) : movesPage(who);
}

// ---------------------------------------------------------------- the pack

/** The hero in play in the Phaser build (the original edition has only Elior). */
const heroInPlay = () => ((G.save as { playableHero?: string }).playableHero === 'tirzah' && G.save.archer ? 'tirzah' : 'elior');

/** Pack → Items: what was bought or brewed, used when you choose; materials and keepsakes below. */
function itemsTab() {
  const s = G.save, ids = Object.keys(PACK).filter((id) => packCount(s, id) > 0);
  const who = readers(s);
  const use = (id: string, hero?: string) => {
    const said = usePack(s, id, hero);
    if (!said) { G.ui.toast(id === 'balm_vial' ? `You already carry ${BALM_CAP} Balm charges.` : 'Not now.'); return; }
    sfx('uiConfirm'); G.ui.toast(said, 'good');
    G.d = derive(s);
    G.world.autosave(true);
    render();
  };
  const ex = elixirOn(s);
  const cards = ids.map((id) => {
    const def = PACK[id], n = packCount(s, id);
    const actions = def.hero && who.length > 1
      ? who.map((r) => btn(`${def.verb} as ${r.name}`, () => use(id, r.id), 'btn small primary', { 'data-k': `use_${id}_${r.id}`, style: 'min-height:44px' }))
      : [btn(def.verb, () => use(id), 'btn small primary', { 'data-k': 'use_' + id, disabled: id === 'balm_vial' && s.balmMax >= BALM_CAP })];
    return h('div', { class: 'ability-card', 'data-pack': id },
      h('div', { class: 'row', style: 'align-items:center;gap:10px' }, img(def.icon, def.color ?? '#f6dea0'), h('div', null, h('h3', null, def.name), h('div', { class: 'eyebrow' }, `× ${n}`))),
      h('p', null, def.desc), h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, actions));
  });
  const mats = Object.entries(s.materials).filter(([, n]) => n > 0);
  return h('div', { class: 'col scroll', style: 'flex:1' },
    h('div', { class: 'box' }, h('h3', null, 'Items'),
      h('p', { class: 'muted' }, 'What you buy at Ilan\'s store or brew waits here until you use it.'),
      ex ? h('p', { class: 'up', 'data-k': 'pack_elixir' }, `${ELIXIRS[ex].name}: ${Math.ceil(elixirLeft(s) / 60)} min left`) : null,
      h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, btn('Visit the store', () => setTab('store'), 'btn small', { 'data-k': 'pack_store' }))),
    ids.length ? h('div', { class: 'ability-catalog' }, cards) : h('div', { class: 'box muted' }, 'Nothing to use yet. Elixirs, Balm vials, tomes and satchels from the store land here.'),
    h('div', { class: 'box' }, h('h3', null, 'Materials'), h('div', { class: 'mats' }, mats.length ? mats.map(([k, n]) => h('span', null, h('b', null, `${n}× `), ITEMS[k]?.name ?? k)) : h('span', null, 'None yet.'))),
    s.keyItems.length ? h('div', { class: 'box' }, h('h3', null, 'Keepsakes'), h('div', { class: 'mats' }, s.keyItems.map((k) => h('span', { style: 'color:var(--gold-hi)' }, ITEMS[k]?.name ?? k)))) : null);
}

let gearWho: 'elior' | 'tirzah' | null = null;
/** Pack → Gear: every piece carried, for the hero in play by default, equipped from here. */
function gearTab() {
  const s = G.save, two = !!s.archer, who = two ? gearWho ?? heroInPlay() : 'elior';
  const slots: readonly Slot[] = who === 'tirzah' ? ARCHER_SLOTS : SLOTS;
  const worn = who === 'tirzah' ? s.archer!.equipment : s.equipment;
  const gear = s.inventory.filter((it) => slots.includes(ITEMS[it.id]?.slot as Slot))
    .sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew) || slots.indexOf(ITEMS[a.id].slot as Slot) - slots.indexOf(ITEMS[b.id].slot as Slot) || b.rarity - a.rarity);
  const rows = gear.map((it) => {
    const slot = ITEMS[it.id].slot as Slot, on = worn[slot] === it.uid;
    return h('div', { class: 'row-item' + (it.isNew ? ' new' : ''), 'data-k': 'gear_' + it.uid },
      itemIcon(it), h('div', { style: 'flex:1' }, h('div', { class: 'nm', style: rarityStyle(it.rarity) }, itemName(it)), h('div', { class: 'sub' }, `${RARITY_NAMES[it.rarity]} ${SLOT_NAMES[slot]} · ${modLines(itemMods(it)).map((e) => e.textContent).slice(0, 2).join(' · ')}`)),
      on ? h('span', { class: 'tag' }, 'EQUIPPED') : btn('Equip', () => {
        worn[slot] = it.uid; it.isNew = false; sfx('uiConfirm');
        G.d = derive(s);
        s.hp = Math.min(s.hp, G.d.maxHp);
        G.world.player.styleKey = '';
        G.world.autosave(true);
        render();
      }, 'btn small primary', { 'data-k': 'gear_equip_' + it.uid }));
  });
  return h('div', { class: 'col scroll', style: 'flex:1' },
    two ? h('div', { class: 'modes' }, (['elior', 'tirzah'] as const).map((x) => btn(x === 'elior' ? 'Elior\'s gear' : 'Tirzah\'s gear', () => { gearWho = x; render(); }, 'btn small' + (who === x ? ' primary' : ''), { 'data-k': 'gear_who_' + x, 'aria-pressed': String(who === x) }))) : null,
    h('p', { class: 'muted', style: 'margin:4px 0' }, `${who === 'tirzah' ? 'Tirzah' : 'Elior'}: equip from here, or compare piece by piece in ${who === 'tirzah' ? 'Tirzah' : 'Elior'} → Equipment.`),
    rows.length ? h('div', { class: 'list' }, rows) : h('div', { class: 'box muted' }, 'No gear for this hero yet.'));
}

// ---------------------------------------------------------------- echoes

let ecSel: string | null = null;

function echoPortrait(e: EchoInst) {
  const c = h('canvas', { width: '140', height: '168' });
  const ctx = c.getContext('2d')!;
  const kit = kitFor(e.species, echoRole(e));
  const j = solve(kit.base, kit.dims, true, newJoints());
  ctx.translate(70, 160);
  const sc = 2.6 * Math.min(1, 42 / kit.h);
  ctx.scale(sc, sc);
  drawHumanoid(ctx, j, kit.style(e.stage), 0);
  return c;
}

function echoesTab() {
  const s = G.save;
  const d = G.d;
  const imprints = echoImprintPanel();
  if (!s.echoes.length) {
    return h('div', { class: 'col', style: 'flex:1;align-items:center;justify-content:center;text-align:center' },
      h('div', { class: 'title-text', style: 'font-size:1.2em' }, 'Your Remnant'), imprints,
      h('p', { class: 'muted', style: 'max-width:30em' }, 'When an elite foe falls, the shape of how it fought lingers. With the covenant\'s light you may purify that imprint into an Echo — a construct of black-gold and white fire that fights beside you. It is not a soul, and it is no one\'s prisoner.'));
  }
  if (!ecSel || !s.echoes.some((e) => e.uid === ecSel)) ecSel = s.echoes[0].uid;
  const sel = s.echoes.find((e) => e.uid === ecSel)!;
  const sp = ECHO_SPECIES[sel.species];
  const roster = h('div', { class: 'list' }, s.echoes.map((e) => {
    const esp = ECHO_SPECIES[e.species];
    const active = s.active.includes(e.uid);
    return h('button', { class: 'row-item' + (e.uid === ecSel ? ' sel' : ''), 'data-nav': '', 'data-k': 'ec_' + e.uid, onclick: () => { ecSel = e.uid; render(); } },
      img(e.species === 'archer' ? 'archer_echo' : 'sentinel_echo', '#fff3c4'),
      h('div', null, h('div', { class: 'nm' }, esp.stages[e.stage].name + (e.commander ? ' ★' : '')), h('div', { class: 'sub' }, `${ECHO_ROLES[echoRole(e)].name} · Level ${e.level} · ${esp.stages[e.stage].title}`)),
      h('span', { class: 'tag' }, active ? 'ACTIVE' : 'RESERVE'));
  }));
  const active = s.active.includes(sel.uid);
  const canActivate = active || s.active.length < d.echoSlots;
  const maxHp = echoMaxHp(s, sel, d);
  const detail = h('div', { class: 'box' },
    h('div', { class: 'echo-card' }, echoPortrait(sel),
      h('div', null,
        h('div', { class: 'title-text', style: 'font-size:1.05em' }, sp.stages[sel.stage].name + (sel.commander ? ' — Commander' : '')),
        h('div', { class: 'eyebrow' }, `${ECHO_ROLES[echoRole(sel)].name} · ${sp.stages[sel.stage].title}`),
        h('div', { class: 'muted', style: 'font-size:0.85em;margin:4px 0' }, `Original form: ${sp.stages[0].name}`),
        h('div', { class: 'kv', style: 'margin-top:4px' },
          h('span', null, 'Level'), h('span', null, `${sel.level} / ${ECHO_LEVEL_CAP}`),
          h('span', null, 'Health'), h('span', null, `${int(sel.hp > 0 ? Math.min(sel.hp, maxHp) : 0)} of ${int(maxHp)}`),
          h('span', null, 'Attack'), h('span', null, num(echoAtk(s, sel, d))),
          h('span', { 'data-tip': 'One Echo called alone fights with the whole bond: +80% attack and +50% health. As one of two, half of that.', class: 'tipped' }, 'Bond'), h('span', { 'data-k': 'ec_bond' }, echoBond(s) ? `+${Math.round(echoBond(s) * 80)}% attack · +${Math.round(echoBond(s) * 50)}% health` : 'None (call fewer for more)'),
        ),
        h('div', { class: 'bar', style: 'margin-top:6px' }, h('i', { style: `width:${sel.level >= ECHO_LEVEL_CAP ? 100 : (sel.xp / echoXpToNext(sel.level)) * 100}%` })),
      )),
    h('p', { style: 'margin:8px 0 4px' }, sp.stages[sel.stage].desc),
    h('p', { style: 'margin:0 0 6px;color:var(--gold-hi)' }, ECHO_ROLES[echoRole(sel)].signature[sel.stage]),
    h('p', { class: 'muted' }, sel.stage < 2 ? `Defeat its original form and absorb another imprint to evolve into ${sp.stages[sel.stage + 1].name}. No level or material cost. Start its rematch below.` : `Final form reached. Further absorptions restore health and raise its level, up to ${ECHO_LEVEL_CAP}.`),
    h('p', { class: 'muted' }, 'One Echo per original form. Duplicate imprints evolve and reinforce it. Fighting, defeating foes and protecting Elior earn experience; each level increases health and attack.'),
    h('h3', null, 'Combat role'),
    h('div', { class: 'echo-roles' }, Object.entries(ECHO_ROLES).map(([id, role]) => btn([img(role.icon, role.color), h('span', null, role.name)], () => {
      sel.role = id as keyof typeof ECHO_ROLES;
      G.world.echoes.find((e) => e.inst.uid === sel.uid && !e.remove)?.setRole(sel.role);
      G.world.autosave(true); sfx('uiConfirm'); render();
    }, 'btn small' + (echoRole(sel) === id ? ' primary' : ''), { 'data-k': 'role_' + id, 'aria-pressed': String(echoRole(sel) === id) }))),
    h('p', { class: 'muted', style: 'font-size:0.85em' }, ECHO_ROLES[echoRole(sel)].desc),
    h('details', { class: 'combo-guide', 'data-k': 'echo_combinations' },
      h('summary', null, 'Squad combination attacks'),
      h('p', { class: 'muted' }, 'Summon the two roles together. Their special moves open a short window for an automatic link. Each pair rests for 7 seconds after a link.'),
      ECHO_COMBOS.map(c => h('p', null, h('strong', { style: `color:${c.color}` }, c.name + ' · '), c.desc))),
    btn('Voice squad orders', () => { closeMenu(); G.ui.voiceOrders(); }, 'btn', { 'data-k': 'echo_voice' }),
    h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:8px' },
      btn('Rematch original form', () => { closeMenu(); startTraining(1, true, sel.species); }, 'btn primary', { disabled: G.world.bossActive || G.inCutscene || G.world.story.ch3.rounds.active, 'data-k': 'echo_rematch' }),
      btn(active ? 'Move to reserve' : 'Make active', () => {
        if (active) s.active = s.active.filter((u) => u !== sel.uid);
        else if (s.active.length < d.echoSlots) s.active.push(sel.uid);
        syncArmy();
      }, 'btn', { disabled: !canActivate, 'data-k': 'ec_act' }),
      btn(s.summonPreset === 'one' && s.active[0] === sel.uid ? 'Fighting beside you' : 'Fight beside me', () => {
        // The chosen one alone, with the covenant's whole bond: stronger and sturdier than in a crowd.
        if (!leadEcho(s, sel.uid, G.d.echoSlots)) return;
        G.world.setSummon('one');
        for (const echo of G.world.echoes) echo.refreshStats();
        sfx('uiConfirm'); G.world.autosave(true); render();
      }, 'btn primary', { 'data-k': 'ec_lead', disabled: (sel.downFor ?? 0) > 0 }),
      btn((s.squadPick ?? []).includes(sel.uid) ? 'Remove from squad pick' : 'Add to squad pick', () => { const pick = s.squadPick ?? []; s.squadPick = pick.includes(sel.uid) ? pick.filter(u => u !== sel.uid) : [...pick, sel.uid]; G.world.autosave(true); render(); }, 'btn', { 'data-k': 'ec_squad' }),
      skillRank(s, 'c_warden') ? btn(sel.commander ? 'Relieve command' : 'Promote to Commander', () => {
        const was = sel.commander;
        for (const e of s.echoes) e.commander = false;
        sel.commander = !was;
        sfx('uiConfirm');
        render();
      }, 'btn', { 'data-k': 'ec_cmd' }) : h('span', { class: 'muted', style: 'font-size:0.8em;align-self:center' }, 'Learn Warden\'s Mantle to promote a Commander.'),
    ),
  );
  const modes = h('div', { class: 'modes' }, (['aggressive', 'defensive', 'follow'] as const).map((m) => btn([img(m, '#f6dea0'), m], () => { s.echoMode = m; render(); }, 'btn small' + (s.echoMode === m ? ' primary' : ''), { 'data-k': 'mode_' + m })));
  const forms = h('div', { class: 'list' },
    [0, 1, 2].map((i) => {
      const f = s.formations[i];
      return h('div', { class: 'save-slot' },
        h('div', null, h('b', null, `Formation ${i + 1}`), h('div', { class: 'meta' }, f ? f.uids.map((u) => { const e = s.echoes.find((x) => x.uid === u); return e ? ECHO_SPECIES[e.species].stages[e.stage].name : '—'; }).join(', ') || 'Empty' : 'Not saved')),
        h('div', { class: 'acts' },
          btn('Save', () => { s.formations[i] = { name: `Formation ${i + 1}`, uids: [...s.active] }; sfx('uiConfirm'); render(); }, 'btn small', { 'data-k': 'fs_' + i }),
          btn('Use', () => { if (f) { s.active = f.uids.filter((u) => s.echoes.some((e) => e.uid === u)).slice(0, d.echoSlots); syncArmy(); } }, 'btn small', { disabled: !f, 'data-k': 'fu_' + i }),
        ));
    }));
  return h('div', { class: 'duo', 'data-scroll': '', style: 'display:flex;gap:12px;flex:1;min-height:0;width:100%' },
    h('div', { class: 'col scroll', style: 'flex:0.9;min-height:0' },
      pendingImprints() ? btn(`Imprints ready to absorb · ${pendingImprints()}`, () => setTab('imprints'), 'btn small primary', { 'data-k': 'view_imprints' }) : null,
      h('div', { class: 'box' }, h('h3', null, `Your Remnant · ${s.active.length}/${d.echoSlots} active`), roster),
      h('div', { class: 'box' }, h('h3', null, 'Stance'), modes, h('p', { class: 'muted', style: 'font-size:0.82em;margin:6px 0 0' }, 'Aggressive: hunt the nearest foe. Defensive: hold a line before you and shield you from arrows. Follow: stay close and strike what comes near.')),
    ),
    h('div', { class: 'col scroll', style: 'flex:1.1;min-height:0' }, detail, h('div', { class: 'box' }, h('h3', null, 'Formations'), forms)),
  );
}

function syncArmy() {
  const W = G.world;
  for (const e of W.echoes) if (!G.save.active.includes(e.inst.uid)) e.dismiss();
  if (G.save.flags.army_out === true) W.summonEchoes(true);
  sfx('uiConfirm');
  render();
}

const pendingImprints = () => Object.entries(G.save.echoImprints ?? {}).reduce((a, [id, n]) => a + (n > 0 && ECHO_SPECIES[id] ? n : 0), 0);

function echoImprintPanel() {
  const pending = Object.entries(G.save.echoImprints ?? {}).filter(([id, n]) => n > 0 && ECHO_SPECIES[id]);
  return h('div', { class: 'box' }, h('h3', null, 'Original-form imprints'),
    h('p', { class: 'muted', style: 'font-size:0.85em' }, 'Rematch an Echo’s original form to earn its imprint. The Marshal and Locust King also leave imprints in the Boss Gauntlet. Absorb here to evolve, up to Stage III.'),
    pending.length ? pending.map(([id, n]) => btn(`Absorb ${ECHO_SPECIES[id].stages[0].name} · ${n} available`, () => { G.world.absorb(id, true); render(); }, 'btn small', { 'data-k': 'absorb_' + id, style: 'margin:4px 4px 0 0' })) : h('p', { class: 'muted', style: 'font-size:0.85em' }, 'No unabsorbed imprints.'));
}

// ---------------------------------------------------------------- map

function mapTab() {
  const s = G.save;
  const wrap = h('div', { class: 'map-wrap' });
  const c = h('canvas');
  wrap.appendChild(c);
  requestAnimationFrame(() => drawMap(c));
  const lit = s.altarsLit.map(altarName);
  const ex = explored();
  return h('div', { class: 'col', style: 'flex:1;min-height:0' },
    wrap,
    h('div', { class: 'legend' },
      h('span', null, h('i', { style: 'background:#e2b85a' }), 'You are here: ' + G.world.room.name),
      h('span', null, h('i', { style: 'background:#ffcf6b;border-radius:50%' }), 'Altar'),
      h('span', null, h('i', { style: 'background:#6a5a8a' }), 'Explored'),
      h('span', null, h('i', { style: 'background:#ffcf6b;clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)' }), 'Objective'),
      h('span', null, `Altars kindled: ${lit.join(', ')}`),
      h('span', { 'data-k': 'explored' }, `Explored: ${ex.ch}% of Chapter ${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][ex.n] ?? ex.n} · ${ex.all}% in all`),
    ),
  );
}

/** Rooms visited out of rooms that exist, for this chapter and the whole game (the Trial arena doesn't count). */
function explored() {
  const s = G.save, n = chapterOf(G.world.room.id === 'trial_arena' ? s.flags.trial_return?.toString().split('|')[0] ?? 'valley_camp' : G.world.room.id);
  const ids = Object.keys(ROOMS).filter((id) => id !== 'trial_arena' && !ROOMS[id].secret);
  const seen = new Set(s.visited);
  const pct = (list: string[]) => list.length ? Math.floor((100 * list.filter((id) => seen.has(id)).length) / list.length) : 0;
  return { n, ch: pct(ids.filter((id) => chapterOf(id) === n)), all: pct(ids) };
}

function drawMap(c: HTMLCanvasElement) {
  const r = c.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.max(1, r.width * dpr);
  c.height = Math.max(1, r.height * dpr);
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const s = G.save;
  // One chapter's map at a time.
  const ch = chapterOf(G.world.room.id);
  // A hidden room (a host build's) is on the map only once entered.
  const rooms = Object.values(ROOMS).filter((rm) => chapterOf(rm.id) === ch && (!rm.secret || s.visited.includes(rm.id)));
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const rm of rooms) {
    minX = Math.min(minX, rm.map.x); minY = Math.min(minY, rm.map.y);
    maxX = Math.max(maxX, rm.map.x + rm.w / 16); maxY = Math.max(maxY, rm.map.y + rm.h / 16);
  }
  const pad = 20;
  const sc = Math.min((r.width - pad * 2) / (maxX - minX), (r.height - pad * 2) / (maxY - minY));
  const ox = pad + (r.width - pad * 2 - (maxX - minX) * sc) / 2, oy = pad + (r.height - pad * 2 - (maxY - minY) * sc) / 2;
  const X = (v: number) => ox + (v - minX) * sc, Y = (v: number) => oy + (v - minY) * sc;
  for (const rm of rooms) {
    const visited = s.visited.includes(rm.id);
    const x = X(rm.map.x), y = Y(rm.map.y), w = (rm.w / 16) * sc, hh = (rm.h / 16) * sc;
    if (!visited) {
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = 'rgba(155,146,166,0.18)';
      ctx.strokeRect(x, y, w, hh);
      ctx.setLineDash([]);
      continue;
    }
    const cur = rm.id === G.world.room.id;
    ctx.fillStyle = cur ? 'rgba(226,184,90,0.35)' : 'rgba(106,90,138,0.4)';
    ctx.fillRect(x, y, w, hh);
    ctx.strokeStyle = cur ? '#f6dea0' : 'rgba(200,180,230,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, hh);
    // tile silhouette
    ctx.fillStyle = cur ? 'rgba(255,240,200,0.25)' : 'rgba(255,255,255,0.12)';
    const tw = w / rm.w, th = hh / rm.h;
    for (let ty = 0; ty < rm.h; ty += 2) for (let tx = 0; tx < rm.w; tx += 2) {
      const ch = rm.rows[ty][tx];
      if (ch === '#' || ch === 'B') ctx.fillRect(x + tx * tw, y + ty * th, tw * 2, th * 2);
    }
    for (const e of rm.ents) {
      if (e.t === 'altar') {
        ctx.fillStyle = s.altarsLit.includes(e.id) ? '#ffcf6b' : 'rgba(255,207,107,0.35)';
        ctx.beginPath();
        ctx.arc(x + (e.x / rm.w) * w, y + (e.y / rm.h) * hh - 3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (sc > 26) {
      ctx.fillStyle = cur ? '#f6dea0' : 'rgba(236,228,212,0.75)';
      ctx.font = `600 ${clamp(sc * 0.18, 8, 11)}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText(rm.name, x + w / 2, y + hh + 11);
    }
  }
  // The objective: a golden star where the guide leads.
  const gp = guidePoint();
  const gRoom = gp ? ROOMS[gp.target.room] : null;
  if (gp && gRoom && rooms.includes(gRoom)) {
    const sx = X(gRoom.map.x + gp.target.x / TILE / 16), sy = Y(gRoom.map.y + gp.target.y / TILE / 16) - 3;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#ffcf6b';
    ctx.strokeStyle = '#3a2806';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rr = i % 2 ? 3 : 7;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  const cur = ROOMS[G.world.room.id];
  const p = G.world.player;
  const px = X(cur.map.x + p.x / TILE / 16), py = Y(cur.map.y + p.y / TILE / 16);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py - 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e2b85a';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ---------------------------------------------------------------- journal

let jView: 'quests' | 'lore' | 'beasts' = 'quests';
let jSel: string | null = null;

/** Quests, Inscriptions and the Bestiary share one two-pane layout; the sub-tabs pick the page. */
function journalTab(view: typeof jView) {
  const s = G.save;
  if (view !== jView) { jView = view; jSel = null; }
  const sub = h('div', { class: 'eyebrow' }, view === 'quests' ? `${QUESTS.filter((q) => s.quests[q.id] && !s.quests[q.id].done).length} open` : view === 'lore' ? `${s.lore.length} inscriptions found` : `${bestiaryCount()} kinds of foe recorded`);
  let left: HTMLElement, right: HTMLElement;
  if (jView === 'quests') {
    const qs = QUESTS.filter((q) => s.quests[q.id]);
    qs.sort((a, b) => Number(!!s.quests[a.id].done) - Number(!!s.quests[b.id].done) || (a.kind === 'main' ? -1 : 1));
    if (!jSel && qs[0]) jSel = qs[0].id;
    left = h('div', { class: 'list' }, qs.length ? qs.map((q) => {
      const st = s.quests[q.id];
      return h('button', { class: 'row-item' + (q.id === jSel ? ' sel' : ''), 'data-nav': '', 'data-k': 'q_' + q.id, onclick: () => { jSel = q.id; render(); } },
        img(q.kind === 'main' ? 'skills' : 'journal', st.done ? '#6a6070' : '#f6dea0'),
        h('div', null, h('div', { class: 'nm', style: st.done ? 'color:var(--muted)' : '' }, q.title), h('div', { class: 'sub' }, q.kind === 'main' ? 'Main story' : 'Side quest')),
        h('span', { class: 'tag' }, st.done ? 'DONE' : ''));
    }) : h('div', { class: 'muted' }, 'No quests yet.'));
    const q = QUESTS.find((x) => x.id === jSel);
    const st = q ? s.quests[q.id] : null;
    right = q && st ? h('div', { class: 'box' }, h('div', { class: 'title-text' }, q.title), h('div', { class: 'eyebrow' }, q.kind === 'main' ? 'Main story' : 'Side quest'),
      h('p', null, st.done ? q.done : q.stages[Math.min(st.stage, q.stages.length - 1)]),
      q.id === 's_secrets' ? h('p', { class: 'muted' }, `${s.secrets.length} of 5 found.`) : null,
      q.id === 's_mara' ? h('p', { class: 'muted' }, `Temple inscriptions remembered: ${['eph610', 'eph612', 'cor104', 'isa4031', 'josh620'].filter((l) => s.lore.includes(l)).length}`) : null,
      h('div', { class: 'list', style: 'margin-top:8px' }, q.stages.slice(0, st.done ? q.stages.length : st.stage).map((t) => h('div', { class: 'muted', style: 'text-decoration:line-through;font-size:0.9em' }, t)))) : h('div', { class: 'box muted' }, 'Select a quest.');
  } else if (jView === 'beasts') {
    [left, right] = bestiaryPanes(jSel, (id) => { jSel = id; render(); });
  } else {
    if (!jSel && s.lore[0]) jSel = s.lore[0];
    left = h('div', { class: 'list' }, s.lore.length ? s.lore.map((id) => h('button', { class: 'row-item' + (id === jSel ? ' sel' : ''), 'data-nav': '', 'data-k': 'l_' + id, onclick: () => { jSel = id; render(); } },
      img('book', '#f6dea0'), h('div', null, h('div', { class: 'nm' }, LORE[id].title), h('div', { class: 'sub' }, LORE[id].ref)), h('span'))) : h('div', { class: 'muted' }, 'Inscriptions you read are kept here.'));
    const L = jSel ? LORE[jSel] : null;
    right = L ? h('div', { class: 'box' }, h('div', { class: 'title-text' }, L.title), h('p', { style: 'font-style:italic;font-size:1.08em;line-height:1.5' }, '“' + L.text + '”'), h('div', { class: 'eyebrow' }, L.ref), h('p', { class: 'muted' }, L.note)) : h('div', { class: 'box muted' }, 'Select an inscription.');
  }
  return h('div', { class: 'col', style: 'flex:1;min-height:0' }, sub,
    h('div', { style: 'display:flex;gap:12px;flex:1;min-height:0' },
      h('div', { class: 'col scroll', style: 'flex:1;min-height:0' }, left),
      h('div', { class: 'col scroll', style: 'flex:1.2;min-height:0' }, right),
      ),
    h('div', { class: 'muted', style: 'font-size:0.78em' }, 'Scripture is quoted from the King James Version. The kingdoms and people of this story are fictional.'),
  );
}

// ---------------------------------------------------------------- crafting

interface Recipe { id: string; name: string; desc: string; cost: Record<string, number>; forge: boolean; make: () => void; icon: string; max?: () => boolean }

/** Elixirs brewed from salvage, for those who would rather not pay Ilan. */
const BREWS: { id: ElixirId; cost: Record<string, number> }[] = [
  { id: 'might', cost: { sentinel_steel: 1, veil_shard: 3 } },
  { id: 'warding', cost: { iron_scrap: 4, veil_shard: 2 } },
  { id: 'swiftness', cost: { veil_shard: 4, iron_scrap: 1 } },
  { id: 'focus', cost: { covenant_fragment: 1, veil_shard: 1 } },
  { id: 'insight', cost: { veil_shard: 3, iron_scrap: 2 } },
];

function recipes(): Recipe[] {
  const s = G.save;
  const give = (id: string) => () => { const it = makeItem(id); s.inventory.push(it); G.ui.itemGet(it); };
  return [
    { id: 'frag', name: 'Purify Veil Shards', desc: 'Five Veil Shards burn clean into one Covenant Fragment.', cost: { veil_shard: 5 }, forge: false, icon: 'fragment', make: () => { addMaterial(s, 'covenant_fragment', 1); G.ui.toast('Covenant Fragment', 'loot'); } },
    { id: 'vial', name: 'Balm Vial', desc: 'Permanently adds one Balm charge (up to 6).', cost: { covenant_fragment: 2, silver: 40 }, forge: false, icon: 'vial', max: () => s.balmMax >= 6, make: () => { s.balmMax++; s.balm++; G.ui.toast('Balm charges: ' + s.balmMax, 'good'); } },
    { id: 'visor', name: 'Sentinel\'s Visor', desc: 'A helm of purified Sentinel steel. Defense, poise and Endurance.', cost: { sentinel_steel: 3, iron_scrap: 2, silver: 60 }, forge: true, icon: 'helm', make: give('sentinel_helm') },
    { id: 'plate', name: 'Bulwark Plate', desc: 'Black plate with gold seams. Heavy protection and health.', cost: { sentinel_steel: 5, iron_scrap: 4, covenant_fragment: 1, silver: 150 }, forge: true, icon: 'armor', make: give('bulwark_plate') },
    { id: 'sigil', name: 'Sigil of the Sentinel', desc: 'A relic that strengthens every Echo near you.', cost: { sentinel_steel: 2, covenant_fragment: 2 }, forge: true, icon: 'sigil', make: give('sentinel_sigil') },
    { id: 'blade', name: 'Covenant Blade', desc: 'Reforge a blade around light from the relic. Epic sword with crit and ability power.', cost: { covenant_fragment: 4, iron_scrap: 4, silver: 120 }, forge: true, icon: 'sword', max: () => !flag('relic_taken'), make: give('covenant_blade') },
    // Salvage put to work: Relic Shards for Ilan's curios, and elixirs brewed in the field.
    { id: 'shard', name: 'Fuse a Relic Shard', desc: 'Three Covenant Fragments and Sentinel steel, fused into the shard Ilan asks for his featured curios.', cost: { covenant_fragment: 3, sentinel_steel: 2 }, forge: true, icon: 'fragment', make: () => { addMaterial(s, SHARD, 1); G.ui.toast('Relic Shard', 'loot'); } },
    ...BREWS.map((b) => ({ id: 'brew_' + b.id, name: 'Brew: ' + ELIXIRS[b.id].name, desc: ELIXIRS[b.id].desc + ' Kept in your pack; five minutes once drunk.', cost: b.cost, forge: false, icon: 'flask',
      make: () => { G.ui.toast(stow(s, 'elixir_' + b.id), 'good'); } })),
    // The settlement's forge adds its own work (empty anywhere else).
    ...restRecipes(),
  ];
}

function costView(cost: Record<string, number>) {
  const s = G.save;
  return h('div', { class: 'mats' }, Object.entries(cost).map(([k, v]) => {
    const have = k === 'silver' ? s.silver : s.materials[k] ?? 0;
    return h('span', { class: have >= v ? '' : 'down' }, h('b', null, `${v}`), ` ${k === 'silver' ? 'silver' : ITEMS[k].name} (${int(have)})`);
  }));
}

function craftingTab(forceForge = false) {
  const atForge = forceForge || G.world.room.id === 'sanctuary';
  const list = recipes().map((r) => {
    const blocked = r.max?.() ?? false;
    const ok = hasMaterials(G.save, r.cost) && (!r.forge || atForge) && !blocked;
    return h('div', { class: 'box', style: 'display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:center' },
      img(r.icon, '#f6dea0'),
      h('div', null, h('div', { class: 'nm', style: 'color:var(--bone);font-weight:600' }, r.name), h('div', { class: 'muted', style: 'font-size:0.85em' }, r.desc), costView(r.cost),
        r.forge && !atForge ? h('div', { class: 'down', style: 'font-size:0.8em' }, 'Requires Dov\'s forge in Hearthward.') : null,
        blocked ? h('div', { class: 'muted', style: 'font-size:0.8em' }, r.id === 'vial' ? 'Maximum Balm charges reached.' : r.id.startsWith('brew_') ? 'Brew once you are clear of danger.' : 'The covenant has not yet woken.') : null),
      btn('Craft', () => {
        if (payMaterials(G.save, r.cost)) {
          r.make();
          sfx('loot');
          renderAny();
        }
      }, 'btn small primary', { disabled: !ok, 'data-k': 'cr_' + r.id }));
  });
  return h('div', { class: 'col scroll', style: 'flex:1' },
    h('div', { class: 'muted', style: 'font-size:0.9em' }, atForge ? 'You are at Dov\'s forge: every recipe is available.' : 'Field crafting. Forged items need Dov\'s forge in Hearthward.'),
    list);
}

// ---------------------------------------------------------------- settings

let listening: Action | null = null;

function seg<T extends string>(cur: T, opts: [T, string][], set: (v: T) => void, k: string) {
  return h('div', { class: 'seg' }, opts.map(([v, l]) => btn(l, () => { set(v); saveSettings(); renderAny(); }, 'btn' + (cur === v ? ' on' : ''), { 'data-k': k + v })));
}
function slider(val: number, min: number, max: number, step: number, set: (v: number) => void, k: string) {
  const i = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(val), 'data-nav': '', 'data-k': k }) as HTMLInputElement;
  i.addEventListener('input', () => { set(parseFloat(i.value)); saveSettings(); });
  return i;
}
function toggle(val: boolean, set: (v: boolean) => void, k: string) {
  return seg(val ? 'on' : 'off', [['on', 'On'], ['off', 'Off']], (v) => set(v === 'on'), k);
}
const row = (label: string, sub: string, ctl: HTMLElement) => h('div', { class: 'set-row' }, h('label', null, label, sub ? h('small', null, sub) : null), ctl);

function settingsTab() {
  const st = settings;
  const binds = (['left', 'right', 'up', 'down', 'jump', 'attack', 'heavy', 'dodge', 'parry', 'skill1', 'skill2', 'skill3', 'interact', 'heal', 'echo', 'ultimate', 'switch', 'transform', 'menu', 'map'] as Action[]).map((a) =>
    row(ACTION_LABELS[a] ?? a, '', h('div', { class: 'bind' }, h('button', {
      class: 'key' + (listening === a ? ' listen' : ''), 'data-nav': '', 'data-k': 'kb_' + a,
      onclick: () => {
        listening = a;
        renderAny();
        input.captureNextKey((code) => {
          if (code !== 'Escape') {
            for (const other of Object.keys(st.keys) as Action[]) if (other !== a && !['confirm', 'back', 'tabL', 'tabR', 'heroL', 'heroR'].includes(other)) st.keys[other] = st.keys[other].filter((c) => c !== code);
            st.keys[a] = [code, ...st.keys[a].filter((c) => c !== code)].slice(0, 2);
            saveSettings();
          }
          listening = null;
          renderAny();
        });
      },
    }, listening === a ? 'Press a key…' : st.keys[a].map((c) => input.keyName(c)).join(' / ')))));
  const codeArea = h('textarea', { class: 'code', 'data-nav': '', placeholder: 'Paste a save code here to import it into the current slot.' }) as HTMLTextAreaElement;
  return h('div', { class: 'col scroll', style: 'flex:1' },
    only ? h('div', { class: 'box game-modes' }, h('h3', null, 'Game modes'),
      h('p', { class: 'muted' }, 'Continue your journey to choose endless monster waves, unlocked round checkpoints, or the Boss Gauntlet.'),
      lastSlot() !== null ? btn('Continue to game modes', () => {
        const slot = lastSlot(); closeMenu();
        if (slot !== null && loadGameSlot(slot)) openMenu('settings');
      }, 'btn primary', { 'data-k': 'load_game_modes' }) : h('small', { class: 'muted' }, 'Start a journey first.'),
    ) : gameModes(closeMenu),
    h('div', { class: 'box' }, h('h3', null, 'Audio'),
      row('Keep other music playing', 'On: mixes game sounds with Spotify and other audio apps. On iPhone, Silent Mode also mutes game sounds.', toggle(st.mixAudio, (v) => (st.mixAudio = v), 'mix_audio')),
      row('Master volume', '', slider(st.master, 0, 1, 0.05, (v) => (st.master = v), 'vm')),
      row('Music', 'Set to zero to hear your own soundtrack with the game sound effects.', slider(st.music, 0, 1, 0.05, (v) => (st.music = v), 'vmu')),
      row('Sound effects', '', slider(st.sfx, 0, 1, 0.05, (v) => (st.sfx = v), 'vs')),
      row('Soundtrack', 'Songs: the chapter songs wherever they have been added, the game’s own score everywhere else (bosses always keep the score).', seg(st.soundtrack, [['songs', 'Songs'], ['score', 'Score only']], (v) => { st.soundtrack = v; setTimeout(() => songs.refresh(), 0); }, 'soundtrack')),
      st.soundtrack === 'songs' ? row('Sung songs', 'On: a chapter’s song with lyrics plays once when you arrive, then its instrumental. Off: instrumentals only.', toggle(st.vocals, (v) => { st.vocals = v; setTimeout(() => songs.refresh(), 0); }, 'vocals')) : null,
      !st.mixAudio ? row('Respect the silent switch', 'On: iPhone Silent Mode mutes the game and allows other music to keep playing.', toggle(st.respectSilent, (v) => (st.respectSilent = v), 'rs')) : null,
    ),
    h('div', { class: 'box' }, h('h3', null, 'Display'),
      row('Art style', 'Pixel draws the world as crisp pixel art.', seg(st.artStyle ?? 'pixel', [['pixel', 'Pixel'], ['smooth', 'Smooth']], (v) => { st.artStyle = v; setTimeout(() => G.renderer.resize(), 0); }, 'art')),
      row('Graphics quality', 'Auto trims effects, then resolution, if frames drop.', seg(st.quality, [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], (v) => { st.quality = v; G.renderer.autoPenalty = 0; setTimeout(() => G.renderer.resize(), 0); }, 'q')),
      row('Frame rate', '60 FPS targets steady frame pacing. Auto follows your display’s refresh rate.', seg(st.fps, [['auto', 'Auto'], ['60', '60 FPS']], (v) => (st.fps = v), 'fps')),
      row('Post-processing', 'Cinematic: a film curve, crisper pixels and a lens edge always, at High quality. Moments: only for a great blow, a wound or a transformation. Off: none.', seg(st.postFx ?? 'cinematic', [['cinematic', 'Cinematic'], ['moments', 'Moments'], ['off', 'Off']], (v) => (st.postFx = v), 'post_fx')),
      row('Camera look-ahead', 'The camera leads the way you face, so what is coming stays in view.', toggle(st.lookAhead !== false, (v) => (st.lookAhead = v), 'look_ahead')),
      row('Camera distance', '', seg(st.zoom, [['close', 'Close'], ['normal', 'Normal'], ['wide', 'Wide']], (v) => { st.zoom = v; setTimeout(() => G.renderer.resize(), 0); }, 'z')),
      row('Show frame rate', '', toggle(st.showFps, (v) => (st.showFps = v), 'sf')),
    ),
    h('div', { class: 'box' }, h('h3', null, 'Challenge'),
      row('Boss difficulty', 'Hard (default) is tuned to be won at the level you reach by playing straight through. Normal is gentler. Merciless gives bosses far more health, harder blows and a faster tempo: the harder path. Applies from the next boss room.',
        seg(st.bossDifficulty, [['normal', 'Normal'], ['hard', 'Hard'], ['merciless', 'Merciless']], (v) => (st.bossDifficulty = v), 'bd')),
    ),
    h('div', { class: 'box' }, h('h3', null, 'Tutorials'),
      row('Coaching tips', 'The first time combos, dodging, parrying, Echoes, the Mantle and sub-weapons matter, a small card shows the button and waits for you to try it.', toggle(st.coach !== false, (v) => (st.coach = v), 'coach')),
      G.save ? row('Replay tutorials', 'Show every tip again on this journey.', btn('Replay', () => { replayCoach(); st.coach = true; saveSettings(); G.ui.toast('Tutorial tips will play again as you go.', 'good'); renderAny(); }, 'btn small', { 'data-k': 'coach_replay' })) : null,
    ),
    h('div', { class: 'box' }, h('h3', null, 'Accessibility'),
      row('Text size', '', seg(st.textSize, [['normal', 'Normal'], ['large', 'Large'], ['xl', 'Extra large'], ['xxl', 'Largest']], (v) => { st.textSize = v; applyTextSize(); }, 'ts')),
      row('Colour vision', 'Shifts the colours you cannot tell apart into ones you can, across the game and its menus: Protanopia and Deuteranopia (red–green), Tritanopia (blue–yellow).', seg(st.colorVision ?? 'off', [['off', 'Off'], ['protanopia', 'Protanopia'], ['deuteranopia', 'Deuteranopia'], ['tritanopia', 'Tritanopia']], (v) => { st.colorVision = v; applyColorVision(); }, 'color_vision')),
      row('Screen shake', '', seg(st.shake, [['full', 'Full'], ['reduced', 'Reduced'], ['off', 'Off']], (v) => (st.shake = v), 'sh')),
      row('Reduce flashes', 'Softens bright full-screen flashes.', toggle(st.reduceFlashes, (v) => (st.reduceFlashes = v), 'rf')),
      currentBuild().startsWith('phaser-') ? row('Forgiving rolls', 'Every roll stays untouchable for its whole length. Off: a roll rolled straight into another is safe only for its first moments, so mashing Dodge leaves an opening.', toggle(st.forgivingRolls === true, (v) => (st.forgivingRolls = v), 'forgiving_rolls')) : null,
      row('Lighting', 'Dramatic: dark rooms go properly dark, lit by torches, your weapon, arrows and spells. Balanced: as before. Subtle: lighter rooms.', seg(st.lighting, [['dramatic', 'Dramatic'], ['balanced', 'Balanced'], ['subtle', 'Subtle']], (v) => (st.lighting = v), 'lighting')),
      row('Shadow allies', 'Foes slain in the Shadow Mantle or the Sovereign form rise to fight beside you for half a minute. Off: no Echo appears unless you call it.', toggle(st.shadowAllies, (v) => (st.shadowAllies = v), 'shadow_allies')),
      row('Damage numbers', '', toggle(st.dmgNumbers, (v) => (st.dmgNumbers = v), 'dn')),
      row('Haptics', 'Taps on button presses, and a different pattern for a hit, a parry, a wound, a kill and a boss\'s new phase (iPhone with iOS 18 or later, and Android).', toggle(st.haptics, (v) => (st.haptics = v), 'hp')),
      row('Objective marker', 'A golden marker, a trail of light and a screen-edge arrow that lead toward your next objective.', toggle(st.guide, (v) => (st.guide = v), 'gd')),
    ),
    isTouchDevice() ? h('div', { class: 'box' }, h('h3', null, 'Touch controls'),
      row('Button size', '', slider(st.touchScale, 0.8, 1.3, 0.05, (v) => (st.touchScale = v), 'tsz')),
      row('Button opacity', '', slider(st.touchOpacity, 0.3, 1, 0.05, (v) => (st.touchOpacity = v), 'top')),
      row('Customize controls', 'Drag the stick and buttons where your thumbs want them, resize them one by one and set how see-through they are.', btn('Customize', () => editControls(), 'btn small', { 'data-k': 'tc_edit' })),
      row('Left-handed layout', 'Moves the buttons to the left and the stick to the right.', toggle(st.leftHanded, (v) => (st.leftHanded = v), 'lh')),
      row('Button labels', 'Show the name under each touch button.', toggle(st.buttonLabels, (v) => (st.buttonLabels = v), 'bl')),
      row('Smart buttons', 'Buttons appear only when they apply: parry and skills in a fight, Balm when you are hurt, the Mantle and Super when ready. Off: every button always shows.', toggle(st.smartButtons !== false, (v) => (st.smartButtons = v), 'smart_btns')),
      currentBuild().startsWith('phaser-') ? row('Heavy button', 'A button of its own for the heavy blow, beside Parry, shown in fights. Elior and Tirzah also have theirs by holding Strike; Uri and Barak only have it here. Move it under Customize controls.', toggle(st.heavyButton === true, (v) => (st.heavyButton = v), 'heavy_btn')) : null,
      row('Dynamic Island indicator', 'On iPhones with a Dynamic Island, a living status ring around it: low health, boss life, Rally and news. On the iPhone 18 Pro\'s smaller island, your Echoes and the Shadow Mantle bud off it too.', toggle(st.island, (v) => (st.island = v), 'di')),
      row('Island size', 'Which iPhone the ring should hug. Auto suits the iPhone 18 Pro and Pro Max; choose 14–17 Pro for the older, longer island.', seg(st.islandSize ?? 'auto', [['auto', 'Auto'], ['compact', '18 Pro'], ['classic', '14–17 Pro'], ['custom', 'Measured']], (v) => { st.islandSize = v; islandCalibrate(); }, 'dis')),
      row('Island length', 'Turn the phone sideways and slide until the bright outline just hugs the island. Sets the size to Measured.', slider(st.islandLen ?? ISLAND_LEN.compact, 70, 140, 1, (v) => { st.islandLen = v; st.islandSize = 'custom'; islandCalibrate(); }, 'dil')),
    ) : null,
    h('div', { class: 'box' }, h('h3', null, 'Keyboard'), h('p', { class: 'muted', style: 'margin:0 0 6px;font-size:0.85em' }, 'Select a binding, then press the new key.'),
      binds, h('div', { style: 'margin-top:8px' }, twice('Reset all settings', 'every setting', () => { resetSettings(); applyTextSize(); renderAny(); }, { k: 'reset', cls: 'small' }))),
    controllerBox(renderAny),
    h('div', { class: 'box' }, h('h3', null, 'Game updates'),
      h('p', { 'data-k': 'current_version', style: 'font-size:1.1em;margin:4px 0' }, 'Version ', h('b', { style: 'color:var(--gold-hi)' }, currentVersion())),
      h('p', { class: 'muted', 'data-k': 'current_build' }, 'Installed build: ' + (currentBuild() || 'development')),
      btn('Check for updates', async () => {
        if (G.inCutscene || G.world?.bossActive || G.world?.transitioning || G.world?.story.ch3.rounds.active) { G.ui.toast('Finish the encounter before installing an update.', 'info'); return; }
        const ready = await checkForUpdate(true);
        if (!ready) { G.ui.toast('No newer build found. Connect to the internet to check.', 'info'); return; }
        // Recheck after the request: the player may have left Settings while it was in flight.
        if (G.inCutscene || G.world?.bossActive || G.world?.transitioning || G.world?.story.ch3.rounds.active) { G.ui.toast('Update ready. It will install at the next doorway.', 'info'); return; }
        if (G.save) G.world.autosave(true);
        applyUpdate(G.save ? G.slot : null);
      }, 'btn small', { 'data-k': 'check_updates' })),
    h('div', { class: 'box' }, h('h3', null, 'Save backup'),
      h('p', { class: 'muted', style: 'margin:0 0 6px;font-size:0.85em' }, 'On iPhone, the Home Screen app and Safari keep separate saves. Copy a code from one and import it in the other.'),
      h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px' },
        btn('Copy save code', () => {
          if (!G.save) { G.ui.toast('Start or load a game first.', 'warn'); return; }
          const code = exportCode(G.save);
          codeArea.value = code;
          navigator.clipboard?.writeText(code).then(() => G.ui.toast('Save code copied', 'good')).catch(() => { codeArea.select(); G.ui.toast('Select the code and copy it', 'info'); });
        }, 'btn small', { 'data-k': 'exp' }),
        btn('Import into this slot', () => {
          const d = importCode(codeArea.value);
          if (!d) { G.ui.toast('That code could not be read.', 'warn'); return; }
          saveSlot(G.save ? G.slot : 0, d);
          closeMenu();
          loadGameSlot(G.save ? G.slot : 0);
        }, 'btn small', { 'data-k': 'imp' }),
      ),
      codeArea),
  );
}

/** The layout editor covers the menu until Done, then the menu shows the new values. */
function editControls() {
  const m = menuEl;
  if (m) m.style.visibility = 'hidden';
  onPage(false);
  openTouchEditor(() => {
    if (m) m.style.visibility = '';
    onPage(true);
    renderAny();
  });
}

export { applyTextSize };

// ---------------------------------------------------------------- system

function systemTab() {
  const s = G.save;
  const slots = listSlots();
  const recovery = (G.world as unknown as { recoveryMenu?(): HTMLElement | null }).recoveryMenu?.();
  const offline = (G.world as unknown as { offlineMenu?(): HTMLElement | null }).offlineMenu?.();
  // A host build's own box for keeping a journey safe off the device (the Phaser build's backup and restore).
  const backup = (G.world as unknown as { backupMenu?(): HTMLElement | null }).backupMenu?.();
  return h('div', { class: 'col scroll', style: 'flex:1' },
    h('div', { class: 'box' }, h('h3', null, 'Game'),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
        btn('Save now', () => { G.world.autosave(); renderAny(); }, 'btn primary', { 'data-k': 'save' }),
        twice('Quit to title', 'save and quit', () => { G.world.autosave(true); closeMenu(); returnToTitle(); }, { k: 'quit' }),
        btn('Credits', () => G.ui.showCredits(), 'btn', { 'data-k': 'cred' }),
      ),
      h('p', { class: 'muted', style: 'font-size:0.85em;margin:8px 0 0' }, 'The game also saves itself at altars, at story moments and when you move between areas. You return to your last altar after a fall.'),
    ),
    h('div', { class: 'box' }, h('h3', null, 'Save slots'),
      h('div', { class: 'saves' }, slots.map((sl) => h('div', { class: 'save-slot' },
        h('div', null, h('b', null, `Slot ${sl.slot + 1}${sl.slot === G.slot ? ' · current' : ''}`),
          h('div', { class: 'meta' }, sl.data ? `Level ${sl.data.level} · ${ROOMS[sl.data.room]?.name ?? sl.data.room} · ${formatTime(sl.data.playtime)} · ${new Date(sl.data.updated).toLocaleString()}` : 'Empty')),
        h('div', { class: 'acts' },
          sl.data && sl.slot !== G.slot ? btn('Load', () => { G.world.autosave(true); closeMenu(); loadGameSlot(sl.slot); }, 'btn small', { 'data-k': 'ld' + sl.slot }) : null,
          sl.slot !== G.slot ? (sl.data ? twice : (text: string, _ask: string, go: () => void, o: object) => button(text, go, o))(sl.data ? 'Overwrite' : 'Save here', `overwrite slot ${sl.slot + 1}`, () => { saveSlot(sl.slot, s); G.ui.toast(`Saved to slot ${sl.slot + 1}`, 'good'); renderAny(); }, { k: 'sv' + sl.slot, cls: 'small' }) : null,
          sl.data && sl.slot !== G.slot ? twice('Delete', `delete slot ${sl.slot + 1}`, () => { deleteSlot(sl.slot); renderAny(); }, { k: 'dl' + sl.slot, cls: 'small' }) : null,
        )))),
    ),
    backup,
    recovery,
    offline,
    currentBuild().startsWith('phaser-') ? h('div', { class: 'box' }, h('h3', null, 'Original edition'), h('p', { class: 'muted' }, 'Your original saves remain separate and available.'), h('a', { class: 'btn small', href: new URL(location.pathname.includes('/phaser/') ? '../classic/' : './classic/', document.baseURI).href }, 'Open original edition')) : null,
    flag('ch1_done') ? h('div', { class: 'box' }, h('h3', null, 'New Game+'),
      h('p', { class: 'muted', style: 'margin:0 0 6px' }, 'Begin Chapter I again with your level, gear, skills and Echoes. Foes grow stronger and give more experience.'),
      twice('Begin New Game+', 'begin Chapter I again', () => { closeMenu(); startNewGamePlus(); }, { k: 'ngp', cls: 'primary' })) : null,
  );
}

function renderAny() {
  if (menuEl) {
    // The text size may just have changed, and the page's shape with it.
    const was = menuEl.className;
    fit();
    if (menuEl.className !== was) renderTabs();
    render();
  }
  if (shopEl) renderShop();
}

// ---------------------------------------------------------------- shop & forge

let shopEl: HTMLElement | null = null;
let shopBody: HTMLElement;
let shopKind: 'merchant' | 'smith' = 'merchant';
let shopTab: 'store' | 'sell' | 'temper' | 'dismantle' | 'forge' | 'imprint' | 'reforge' = 'store';

export function openShop(kind: 'merchant' | 'smith') {
  if (shopEl) return;
  shopKind = kind;
  shopTab = kind === 'merchant' ? 'store' : 'temper';
  storeKind = restStock().length ? 'rest' : 'featured';
  confirmKey = null;
  pause(true);
  sfx('uiOpen');
  shopBody = h('div', { class: 'menu-body' });
  shopEl = h('div', { class: 'menu stall' });
  document.getElementById('ui')!.appendChild(shopEl);
  installTips(shopEl);
  renderShop();
  onPage(true);
  pushLayer({ el: shopEl, onBack: closeShop, onAction: (a) => {
    if (a === 'tabL' || a === 'tabR') {
      const tabs = shopTabs().map(([id]) => id);
      const i = tabs.indexOf(shopTab);
      shopTab = tabs[(i + (a === 'tabR' ? 1 : tabs.length - 1)) % tabs.length] as typeof shopTab;
      renderShop();
      return true;
    }
    return false;
  } });
}

function closeShop() {
  if (!shopEl) return;
  popLayer(shopEl);
  shopEl = null;
  hideTip();
  onPage(!!menuEl);
  pause(false);
  G.world.player.styleKey = '';
  G.d = derive(G.save);
}

function shopTabs(): [typeof shopTab, string][] {
  return shopKind === 'merchant' ? [['store', 'Store'], ['sell', 'Sell']] : [['temper', 'Temper'], ['dismantle', 'Dismantle'], ['imprint', 'Imprint'], ['reforge', 'Reforge'], ['forge', 'Forge']];
}

function renderShop() {
  if (!shopEl) return;
  const s = G.save;
  const keepScroll = (shopEl.querySelector('.scroll') as HTMLElement | null)?.scrollTop ?? 0;
  const focusId = (document.activeElement as HTMLElement | null)?.dataset?.k;
  clear(shopEl);
  const top = h('div', { class: 'menu-top' },
    h('div', { class: 'stall-name' }, shopKind === 'merchant' ? 'Ilan\'s stall' : 'Dov\'s forge'),
    h('div', { class: 'tabs' }, shopTabs().map(([id, l]) => h('button', { type: 'button', class: 'tab' + (shopTab === id ? ' on' : ''), 'data-nav': '', 'data-k': 'shop_' + id, onclick: () => { shopTab = id; confirmKey = null; renderShop(); } }, l))),
    purse(),
    btn('Leave', closeShop, 'btn', { 'data-k': 'shop_leave' }),
  );
  shopBody = h('div', { class: 'menu-body' });
  shopEl.append(top, shopBody);
  let content: HTMLElement;
  if (shopTab === 'store') content = storePane(true);
  else if (shopTab === 'sell') content = sellPane(false);
  else if (shopTab === 'dismantle') content = sellPane(true);
  else if (shopTab === 'imprint') content = imprintPane();
  else if (shopTab === 'reforge') content = reforgePane();
  else if (shopTab === 'temper') {
    const gear = s.inventory.filter((i) => ITEMS[i.id].slot !== 'material' && ITEMS[i.id].slot !== 'key');
    gear.sort((a, b) => Number(isWorn(s, b.uid)) - Number(isWorn(s, a.uid)));
    content = h('div', { class: 'list' }, gear.map((it) => {
      const cost = upgradeCost(it);
      const maxed = it.plus >= MAX_PLUS;
      const ok = !maxed && hasMaterials(s, cost);
      const next = { ...it, plus: it.plus + 1 };
      return h('div', { class: 'box', style: 'display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:center' }, itemIcon(it),
        h('div', null, h('div', { class: 'nm', style: rarityStyle(it.rarity) + ';font-weight:600' }, itemName(it) + (isWorn(s, it.uid) ? ' · equipped' : '')),
          maxed ? h('div', { class: 'muted' }, 'Fully tempered.') : h('div', { style: 'font-size:0.85em' }, modLines(itemMods(next), itemMods(it))),
          maxed ? null : costView(cost), it.id.includes('sword') || it.id.includes('spear') || it.id.includes('blade') ? h('div', { class: 'muted', style: 'font-size:0.78em' }, 'Weapons begin to glow at +3 and burn with white fire at +5.') : null),
        btn('Temper', () => { if (payMaterials(s, cost)) { it.plus++; sfx('hitMetal'); sfx('loot'); G.d = derive(s); renderShop(); } }, 'btn small primary', { disabled: !ok, 'data-k': 'tmp_' + it.uid }));
    }));
  } else {
    content = craftingTab(true);
  }
  shopBody.appendChild(h('div', { class: 'col scroll', style: 'flex:1' }, content));
  const sc = shopBody.querySelector('.scroll') as HTMLElement | null;
  if (sc) sc.scrollTop = keepScroll;
  if (focusId && input.lastDevice !== 'touch') (shopEl.querySelector(`[data-k="${focusId}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- Ilan's store and selling (game/economy.ts)

let storeKind: OfferKind = 'featured';
let storePage: 'buy' | 'sell' = 'buy';
/** A rare sale or a dismantle waits for a second press. */
let confirmKey: string | null = null;

/** Silver and Relic Shards, beside the tabs. */
function purse() {
  const shards = G.save.materials[SHARD] ?? 0;
  return h('span', { class: 'silver', 'data-k': 'purse' }, `${int(G.save.silver)} silver` + (shards ? `, ${count(shards, 'relic shard')}` : ''));
}

function matsView(m: Record<string, number>) {
  return h('div', { class: 'mats' }, Object.entries(m).map(([k, n]) => h('span', null, h('b', null, `${n}× `), ITEMS[k].name)));
}

function lockButton(it: ItemInst) {
  const on = isLocked(G.save, it);
  return btn(on ? 'Unlock' : 'Lock', () => { toggleLock(G.save, it); sfx('ui'); renderAny(); }, 'btn small' + (on ? ' primary' : ''), { 'data-k': 'lock_' + it.uid, 'aria-pressed': String(on), title: on ? 'Locked: it can\'t be sold or dismantled.' : 'Protect it from selling and dismantling.' });
}

/** The time until the stock turns over, at the player's own midnight. */
function untilTomorrow() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const m = Math.max(1, Math.round((next.getTime() - now.getTime()) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

function storePane(atStall: boolean) {
  const s = G.save;
  const offers = storeOffers(s, atStall ? restStock() : []);
  const kinds = OFFER_KINDS.filter((k) => offers.some((o) => o.kind === k.id));
  if (!kinds.some((k) => k.id === storeKind)) storeKind = kinds[0].id;
  const ex = elixirOn(s);
  const head = h('div', { class: 'box', style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between' },
    h('div', null, h('div', { class: 'eyebrow' }, 'Ilan\'s store'), h('div', { class: 'muted', style: 'font-size:0.85em' }, `New wares in ${untilTomorrow()}. Featured curios cost Relic Shards too: sell or dismantle Epic gear and up for them.`)),
    ex ? h('div', { class: 'tag', 'data-k': 'elixir_on', style: `color:${ELIXIRS[ex].color}` }, `${ELIXIRS[ex].name} · ${formatTime(elixirLeft(s))}`) : null);
  const chips = h('div', { class: 'modes', style: 'flex-wrap:wrap;margin:6px 0' }, kinds.map((k) =>
    btn(k.label, () => { storeKind = k.id; renderAny(); }, 'btn small' + (storeKind === k.id ? ' primary' : ''), { 'data-k': 'kind_' + k.id, 'aria-pressed': String(storeKind === k.id) })));
  const shards = s.materials[SHARD] ?? 0;
  const list = h('div', { class: 'list' }, offers.filter((o) => o.kind === storeKind).map((o) => {
    const afford = s.silver >= o.silver && shards >= (o.shards ?? 0);
    const eq = o.item ? getItem(s, s.equipment[ITEMS[o.item.id].slot as Slot]) : undefined;
    return h('div', { class: 'row-item' + (o.closed ? ' dim' : ''), style: 'cursor:default', 'data-offer': o.key },
      o.item ? itemIcon(o.item) : img(o.icon, o.color ?? RARITY_COLORS[o.rarity]),
      h('div', null,
        h('div', { class: 'nm', style: rarityStyle(o.item?.rarity ?? o.rarity) }, o.name + (o.item ? ` · ${RARITY_NAMES[o.item.rarity]}` : '')),
        h('div', { class: 'sub' }, o.why),
        o.item ? h('div', { style: 'font-size:0.85em' }, modLines(itemMods(o.item), eq ? itemMods(eq) : undefined)) : null,
        o.item && eq ? h('div', { class: 'muted', style: 'font-size:0.78em' }, `Compared with ${itemName(eq)} (equipped).`) : null,
        o.closed ? h('div', { class: 'muted', style: 'font-size:0.85em' }, o.closed) : null),
      h('div', { style: 'display:flex;gap:8px;align-items:center' },
        h('span', { class: 'price' }, `${o.silver}` + (o.shards ? ` + ${o.shards} ◆` : '')),
        btn('Buy', () => {
          const msg = buyOffer(s, o);
          if (!msg) return;
          sfx('loot');
          if (!o.item && o.kind !== 'gear') G.ui.toast(msg, 'good');
          G.d = derive(s);
          renderAny();
        }, 'btn small primary', { disabled: !!o.closed || !afford, 'data-k': 'buy_' + o.key })));
  }));
  return h('div', { class: 'col', style: 'flex:1' }, head, chips, list,
    h('div', { class: 'muted', style: 'font-size:0.8em;margin-top:6px' }, '◆ Relic Shards. Prices follow the chapter you have reached.'));
}

/** Selling (Ilan: silver and salvage, with buyback) or dismantling (Dov: double salvage, no silver). */
function sellPane(dismantle: boolean) {
  const s = G.save;
  const gear = s.inventory.filter((it) => { const sl = ITEMS[it.id].slot; return sl !== 'material' && sl !== 'key' && sl !== 'consumable'; });
  const why = new Map(gear.map((it) => [it, keepReason(s, it)]));
  gear.sort((a, b) => Number(!!why.get(a)) - Number(!!why.get(b)) || b.rarity - a.rarity);
  const trash = dismantle ? [] : junk(s);
  // The loot filter: how rare a spare piece can be and still count as junk.
  const filter = dismantle ? null : h('div', { class: 'modes', style: 'margin:4px 0;flex-wrap:wrap;align-items:center' },
    h('span', { class: 'muted', style: 'font-size:0.85em;margin-right:4px' }, 'Junk is spare gear up to:'),
    ...[0, 1, 2, 3].map((r) => btn(RARITY_NAMES[r], () => { (s.store ??= {}).junk = r; sfx('ui'); renderAny(); }, 'btn small' + (junkBelow(s) === r ? ' primary' : ''), { 'data-k': 'junk_' + r })));
  const junkSilver = trash.reduce((n, it) => n + sellPrice(it), 0);
  const act = (it: ItemInst) => {
    const key = (dismantle ? 'dis_' : 'sell_') + it.uid;
    if ((dismantle || needsConfirm(it)) && confirmKey !== key) { confirmKey = key; sfx('ui'); renderAny(); return; }
    confirmKey = null;
    const rank = teaches(s, it);
    const got = dismantle ? dismantleItem(s, it) : sellItem(s, it)?.mats;
    if (!got) return;
    sfx(dismantle ? 'hitMetal' : 'pickup');
    G.ui.toast(Object.entries(got).map(([k, n]) => `${ITEMS[k].name} ×${n}`).join(' · '), 'loot');
    if (rank) { sfx('loot'); G.ui.toast(rank === 1 ? `✦ ${LEGENDS[it.legend!].name} is written in the Codex · Dov can imprint it (Dov → Imprint)` : `✦ ${LEGENDS[it.legend!].name} deepens to rank ${ROMAN[rank]}: ${rankText(it.legend!, rank)}`, 'good'); }
    renderAny();
  };
  const rows = gear.map((it) => {
    const reason = why.get(it), key = (dismantle ? 'dis_' : 'sell_') + it.uid, arm = confirmKey === key;
    return h('div', { class: 'row-item' + (reason ? ' dim' : ''), style: 'cursor:default' }, itemIcon(it),
      h('div', null,
        h('div', { class: 'nm', style: rarityStyle(it.rarity) }, itemName(it)),
        h('div', { class: 'sub' }, `${RARITY_NAMES[it.rarity]} ${SLOT_NAMES[ITEMS[it.id].slot as Slot]}` + (reason ? ` · ${reason}` : '')),
        reason ? null : h('div', { style: 'font-size:0.85em' }, dismantle ? null : h('span', { class: 'price' }, `${sellPrice(it)} silver`), matsView(salvageOf(it, dismantle))),
        !reason && it.legend && LEGENDS[it.legend] ? h('div', { class: teaches(s, it) ? 'up' : 'muted', style: 'font-size:0.82em', 'data-k': 'teach_' + it.uid }, `✦ ${teachLine(s, it)}`) : null),
      h('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end' },
        ITEMS[it.id].unique || isWorn(s, it.uid) ? null : lockButton(it),
        reason ? null : btn(arm ? (dismantle ? 'Break it down' : 'Confirm sale') : dismantle ? 'Dismantle' : 'Sell', () => act(it), 'btn small' + (arm ? ' primary' : ''), { 'data-k': key })));
  });
  const backs = !dismantle && buyback.length ? [h('h3', { style: 'margin:12px 0 4px' }, 'Buy back'), h('div', { class: 'muted', style: 'font-size:0.85em' }, 'Your last ten sales, until you close the game. The salvage goes back with the silver.'),
    h('div', { class: 'list' }, buyback.map((sale, i) => h('div', { class: 'row-item', style: 'cursor:default' }, itemIcon(sale.it),
      h('div', null, h('div', { class: 'nm', style: rarityStyle(sale.it.rarity) }, itemName(sale.it)), matsView(sale.mats)),
      h('div', { style: 'display:flex;gap:8px;align-items:center' }, h('span', { class: 'price' }, `${sale.silver}`),
        btn('Buy back', () => { if (buyBack(s, sale)) { sfx('loot'); renderAny(); } }, 'btn small', { disabled: !canBuyBack(s, sale), 'data-k': 'back_' + i })))))] : [];
  return h('div', { class: 'col', style: 'flex:1' },
    h('div', { class: 'muted', style: 'font-size:0.88em' }, dismantle
      ? 'Dov breaks gear down for twice the salvage of a sale, and no silver. Press twice to confirm.'
      : 'Selling pays silver and salvage. Rare gear and up asks you to confirm. Epic and up also yields Relic Shards.'),
    trash.length ? btn(`Sell all junk · ${trash.length} ${trash.length === 1 ? 'item' : 'items'} · ${junkSilver} silver`, () => {
      const r = sellJunk(s);
      if (r.n) { sfx('pickup'); G.ui.toast(`Sold ${r.n} for ${r.silver} silver`, 'loot'); renderAny(); }
    }, 'btn small', { 'data-k': 'sell_junk', style: 'margin:6px 0', title: `${RARITY_NAMES[junkBelow(s)]} gear and below, untempered, unlocked and without a Legendary Power, where you already wear something at least as rare.` }) : null,
    filter,
    rows.length ? h('div', { class: 'list' }, rows) : h('div', { class: 'muted' }, 'Nothing to part with. Equipped gear and keepsakes stay with you.'),
    ...backs);
}

/** Dov's Imprint: a power learned in the Codex goes onto another piece (it replaces any power the piece had). */
let imprintSel: string | null = null;
function imprintPane() {
  const s = G.save, codex = (s.codex ?? []).filter((k) => LEGENDS[k]);
  const head = h('div', { class: 'muted', style: 'font-size:0.88em' }, 'Break a legendary piece down (sell it, or dismantle it here) and its power is written in your Codex for good. Dov can then imprint it onto any piece of the right hero\'s gear, for silver and Relic Shards. One power per piece; a new one replaces the old. Another piece of a power you know deepens it, to rank III, on everything that carries it; an imprinted piece teaches nothing more.');
  if (!codex.length) return h('div', { class: 'col', style: 'flex:1' }, head, h('div', { class: 'box muted', 'data-k': 'codex_empty' }, 'Your Codex is empty. Bosses always drop a legendary piece; elites often do.'));
  if (!imprintSel || !codex.includes(imprintSel)) imprintSel = codex[0];
  const sel = imprintSel, l = LEGENDS[sel];
  const powers = h('div', { class: 'modes', style: 'margin:6px 0;flex-wrap:wrap' }, codex.map((k) => btn(`✦ ${rankedName(s, k)}`, () => { imprintSel = k; confirmKey = null; renderAny(); }, 'btn small' + (k === sel ? ' primary' : ''), { 'data-k': 'codex_' + k, style: `color:${k === sel ? '' : LEGENDS[k].color}` })));
  const who = l.hero === 'both' ? 'any hero\'s gear' : l.hero === 'tirzah' ? 'Tirzah\'s gear' : l.hero === 'uri' ? 'Elior\'s kinds of gear (it acts while Uri wears it)' : l.hero === 'barak' ? 'Elior\'s kinds of gear (it acts while Barak wears it)' : 'Elior\'s gear';
  const pieces = imprintable(s, sel).sort((a, b) => Number(isWorn(s, b.uid)) - Number(isWorn(s, a.uid)) || b.rarity - a.rarity);
  const rows = pieces.map((it) => {
    const c = imprintCost(it), key = 'imp_' + it.uid, arm = confirmKey === key;
    const ok = s.silver >= c.silver && (s.materials[SHARD] ?? 0) >= c.shards;
    return h('div', { class: 'row-item', style: 'cursor:default' }, itemIcon(it),
      h('div', null, h('div', { class: 'nm', style: rarityStyle(it.rarity) }, itemName(it) + (isWorn(s, it.uid) ? ' · equipped' : '')),
        it.legend && LEGENDS[it.legend] ? h('div', { class: 'sub' }, `Replaces ✦ ${rankedName(s, it.legend)}`) : null,
        costView({ silver: c.silver, [SHARD]: c.shards })),
      btn(arm ? 'Imprint it' : 'Imprint', () => {
        if (!arm) { confirmKey = key; sfx('ui'); renderAny(); return; }
        confirmKey = null;
        if (imprint(s, it, sel, SHARD)) { sfx('hitMetal'); sfx('loot'); G.ui.toast(`✦ ${l.name} is imprinted on ${ITEMS[it.id].name}`, 'good'); G.d = derive(s); }
        renderAny();
      }, 'btn small' + (arm ? ' primary' : ''), { disabled: !ok, 'data-k': key }));
  });
  return h('div', { class: 'col', style: 'flex:1' }, head, powers,
    h('div', { class: 'box', style: `border-color:${l.color}` }, h('b', { style: `color:${l.color}` }, `✦ ${l.name}`), h('p', { style: 'margin:4px 0 0' }, l.desc), rankLines(sel), h('div', { class: 'muted', style: 'font-size:0.85em' }, `Goes on ${who}.`)),
    rows.length ? h('div', { class: 'list' }, rows) : h('div', { class: 'muted' }, `No piece of ${who} to take it.`));
}

/** Dov's Reforge tab (game/reforge.ts): each rolled line of a piece, where it sits in its range, and the chance a
 * reforge betters it. He never makes a line worse. */
function reforgePane() {
  const s = G.save;
  const head = h('div', { class: 'muted', style: 'font-size:0.88em' }, 'Dov re-rolls one line of a piece within that line\'s own range. He never makes a line worse: the better of the old and the new is kept. The chance shown is the chance of a better one.');
  const gear = s.inventory.filter((i) => i.affixes.length && ITEMS[i.id] && ITEMS[i.id].slot !== 'material' && ITEMS[i.id].slot !== 'key')
    .sort((a, b) => Number(isWorn(s, b.uid)) - Number(isWorn(s, a.uid)) || b.rarity - a.rarity);
  if (!gear.length) return h('div', { class: 'col', style: 'flex:1' }, head, h('div', { class: 'box muted', 'data-k': 'reforge_empty' }, 'No piece with a rolled line. Rare gear and better carries them.'));
  const rows = gear.slice(0, 40).map((it) => {
    const c = reforgeCost(it);
    const lines = it.affixes.map((a, i) => {
      const r = lineRange(it, a.key), at = lineAt(it, i), chance = betterChance(it, i), key = `rf_${it.uid}_${i}`;
      return h('div', { style: 'display:flex;align-items:center;gap:8px;margin-top:4px' },
        h('div', { style: 'flex:1;min-width:0' },
          h('div', { class: 'sub' }, `${MOD_LABEL[a.key](a.v)}${r ? ` · range ${r.lo}–${r.hi}` : ''}`),
          h('div', { style: 'height:4px;border-radius:2px;background:rgba(0,0,0,.5);overflow:hidden' }, h('div', { style: `height:100%;width:${Math.round(at * 100)}%;background:${at >= 1 ? '#9be07a' : '#e2b85a'}` }))),
        btn(chance > 0 ? `Reforge · ${Math.round(chance * 100)}%` : 'At its best', () => {
          const out = reforge(s, it, i);
          if (out) { sfx('hitMetal'); G.ui.toast(out.now > out.was ? `Better: ${out.was} → ${out.now}` : `No better this time: it stays ${out.was}`, out.now > out.was ? 'good' : 'info'); G.d = derive(s); }
          renderAny();
        }, 'btn small', { disabled: !canReforge(s, it, i), 'data-k': key }));
    });
    return h('div', { class: 'row-item', style: 'cursor:default;align-items:flex-start' }, itemIcon(it),
      h('div', { style: 'flex:1;min-width:0' }, h('div', { class: 'nm', style: rarityStyle(it.rarity) }, itemName(it) + (isWorn(s, it.uid) ? ' · equipped' : '')),
        costView({ silver: c.silver, [REFORGE_SHARD]: c.shards }), ...lines));
  });
  return h('div', { class: 'col', style: 'flex:1' }, head, h('div', { class: 'list' }, rows));
}

/** The pause menu's Store: buy and sell anywhere outside a fight. */
function storeTab() {
  const blocked = storeBlocked();
  const pages = h('div', { class: 'modes', style: 'margin-bottom:6px' },
    ([['buy', 'Buy'], ['sell', 'Sell']] as const).map(([id, l]) => btn(l, () => { storePage = id; confirmKey = null; render(); }, 'btn small' + (storePage === id ? ' primary' : ''), { 'data-k': 'store_' + id })),
    purse());
  return h('div', { class: 'col scroll', style: 'flex:1' }, pages,
    blocked ? h('div', { class: 'box' }, h('p', { class: 'muted', style: 'margin:0' }, `${blocked} The store opens here once you are clear of danger, or visit Ilan's stall.`))
      : storePage === 'buy' ? storePane(false) : sellPane(false));
}

// ---------------------------------------------------------------- altar menu

/** A host build's own page of the altar's card (the Phaser build's Learn anew): its line in the list, and what it
 * shows, redrawn by `redraw`. */
interface AltarPage { id: string; label: string; sub: () => string; page: (redraw: () => void) => (HTMLElement | null)[] }
let altarPage: AltarPage | null = null;
export function setAltarPage(p: AltarPage) { altarPage = p; }

export function openAltar(id: string) {
  const s = G.save;
  pause(true);
  /** The page showing past the first: travel, or the host's own. */
  let away: 'travel' | 'host' | null = null;
  const card = h('div', { class: 'choice-card panel scroll altar' });
  const layer = h('div', { class: 'layer dim' }, card);
  const done = () => {
    popLayer(layer);
    pause(false);
  };
  // Travel is a second page of the same card, so Back steps out of it first; so is the host's own.
  const show = (to: typeof away) => {
    away = to;
    clear(card);
    for (const el of to === 'travel' ? travelPage() : to === 'host' ? hostPage() : mainPage()) if (el) card.append(el);
    card.scrollTop = 0;
    focusFirst(card);
  };
  const hostPage = () => [
    h('div', { class: 'hd', 'data-k': 'anew_page', style: 'display:flex;justify-content:space-between;align-items:center;gap:12px' }, h('h2', { class: 'title-text' }, altarPage!.label), button('Back', () => show(null), { k: 'altar_back', auto: true })),
    ...altarPage!.page(() => {
      const top = card.scrollTop, k = (document.activeElement as HTMLElement | null)?.dataset?.k;
      show('host');
      card.scrollTop = top;
      if (k) (card.querySelector(`[data-k="${k}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
    }),
  ];
  const mainPage = () => {
    const groups = travelGroups(id), blocked = travelBlocked();
    const count = groups.reduce((n, g) => n + g.stops.length, 0);
    return [
      h('div', { class: 'eyebrow' }, 'Altar'),
      h('h2', { class: 'title-text' }, altarName(id)),
      h('p', { class: 'muted' }, 'Health, Balm and Covenant Energy restored. Your Echoes are made whole. Foes of the Veil stir again. Progress saved.'),
      h('div', { class: 'opts' },
        btn([h('b', null, 'Continue')], () => done(), 'btn opt', { 'data-autofocus': '', 'data-k': 'altar_continue' }),
        count ? btn([h('b', null, 'Travel'), h('span', null, blocked ?? `${count} kindled ${count === 1 ? 'altar' : 'altars'} to walk out at`)], () => show('travel'), 'btn opt', { disabled: !!blocked, 'data-k': 'altar_travel' }) : null,
        s.statPoints || s.skillPoints ? btn([h('b', null, 'Spend points'), h('span', null, `${s.statPoints} stat · ${s.skillPoints} skill`)], () => { done(); openMenu(s.statPoints ? 'character' : 'skills'); }, 'btn opt') : null,
        altarPage ? btn([h('b', null, altarPage.label), h('span', null, altarPage.sub())], () => show('host'), 'btn opt', { 'data-k': 'altar_' + altarPage.id }) : null,
        ...(() => {
          // The next chapter, once the one before it is finished.
          const nx = nextChapter();
          return nx ? [btn([h('b', null, 'Journey on'), h('span', null, `Chapter ${nx.roman} · ${nx.title}`)], () => { done(); travelToChapter(nx); }, 'btn opt')] : [];
        })(),
        trainingOpen() ? btn([h('b', null, 'Enter the Trial of the Remnant'), h('span', null, `Endless rounds that grow with you${s.flags.trial_best ? ` · best: round ${s.flags.trial_best}` : ''}`)], () => {
          done();
          startTraining(1);
        }, 'btn opt') : null,
        trainingOpen() ? btn([h('b', null, 'Enter the Boss Gauntlet'), h('span', null, `Bosses only · stronger every round · best: ${s.flags.boss_trial_best ?? 0}`)], () => {
          done();
          startTraining(1, true);
        }, 'btn opt') : null,
        flag('ch1_done') ? btn([h('b', null, 'Begin New Game+'), h('span', null, 'Start Chapter I again with everything you have earned. Foes grow stronger.')], () => { done(); startNewGamePlus(); }, 'btn opt') : null,
      ),
    ];
  };
  const travelPage = () => {
    const blocked = travelBlocked();
    return [
      h('div', { class: 'eyebrow' }, 'Travel'),
      h('h2', { class: 'title-text' }, 'Walk out at another altar'),
      blocked ? h('p', { class: 'muted' }, blocked) : null,
      btn([h('b', null, 'Back'), h('span', null, altarName(id))], () => show(null), 'btn opt', { 'data-autofocus': '', 'data-k': 'travel_back', style: 'margin-top:10px' }),
      h('div', { class: 'opts' },
        // One column per chapter, so a phone in landscape shows several side by side.
        travelGroups(id).map((g) => h('div', { class: 'travel-group', style: 'display:grid;gap:8px;align-content:start' },
          h('div', { class: 'eyebrow', style: 'margin-top:6px' }, g.n ? `Chapter ${g.roman} · ${g.title}` : g.title),
          g.stops.map((st) => btn([h('b', null, st.name), ROOMS[st.room].name.replace(/^The /, '') === st.name.replace(/^The /, '') ? null : h('span', null, ROOMS[st.room].name)], () => {
            if (travelBlocked()) return;
            done();
            travelTo(st.id);
          }, 'btn opt', { disabled: !!blocked, 'data-k': 'travel_' + st.id })))),
      ),
    ];
  };
  document.getElementById('ui')!.appendChild(layer);
  show(null);
  pushLayer({ el: layer, onBack: () => (away ? show(null) : done()) });
}

export { loadSlot, SLOT_COUNT, DEFAULT_KEYS };
export { legendLine, perkLine, rankLines } from './itemView';
export { addTechniques } from './eliorHero';
