// Tirzah, Uri and Barak as the pause menu's hero pages ask for them (the shared ui/heroPages.ts `HeroDef`): the pages
// are written once for all four, and this says whose numbers, gear, tree and abilities they show. Psalms is a page every
// hero has (psalmsMenu.ts). The original edition has only Elior.
import type Phaser from 'phaser';
import { addHero, setHeroInPlay } from '../../../remnant/src/ui/menus';
import { ELIOR, abilityIcon, setAbilityPictures } from '../../../remnant/src/ui/eliorHero';
import type { HeroDef, HoneLine } from '../../../remnant/src/ui/heroPages';
import { h } from '../../../remnant/src/ui/dom';
import type { Derived } from '../../../remnant/src/game/state';
import { SLOTS, ARCHER_SLOTS, type ArcherSlot, type Slot } from '../../../remnant/src/game/data';
import { HONE_IDS, HONE_MAX, honed, type HoneId } from '../../../remnant/src/game/state';
import { supersOf, superOf, wayOf, type SuperChoice } from './superChoice';
import { superRow } from './ultimateData';
import { ARCHER_NODES, ARCHER_TREES, trank, canLearnArcher, learnArcher, allocateArcher, archerStats } from './archer';
import { KIT_NODES, KIT_TREES, KIT_NAME, kitOf, kitStats, krank, canLearnKit, learnKit, allocateKit, equipKit, kitWearer, type KitHero } from './heroKit';
import { ARCHER, ARCHER_IDS, SKILLS, STORM_IDS, URI_SKILLS, URI_SKILL_IDS, archerUnlocked, uriSkillOpen, type AnySkillId, type ArcherSkillId } from './abilities';
import { abilityIconKey } from './abilityIcons';
import { hone, honeSpent, pointsOf, treeFull } from './respec';
import { movesFor } from './movesMenu';
import { heroFace } from './heroFace';
import type { PlayableHero } from './style';
import type { PhaserSave } from './save';

interface Host { save: PhaserSave; eliorD: Derived; sc: Phaser.Scene; refreshStats(): void; persist(): void }

const LINES: Record<HoneId, { name: string; desc: string }> = {
  edge: { name: 'Edge', desc: '1% to every blow' },
  lamp: { name: 'Lamp', desc: '1% ability power' },
  body: { name: 'Body', desc: '1% health' },
  ward: { name: 'Ward', desc: '1% less damage taken' },
};
/** The four small lines past a full tree (respec.ts), as a hero's page shows them. */
function honing(host: Host, id: PlayableHero, name: string): HeroDef['hone'] {
  const p = () => pointsOf(host.save, id)!;
  return {
    lines: () => HONE_IDS.map((k): HoneLine => ({ id: k, name: LINES[k].name, desc: LINES[k].desc, at: honed(p().honed, k), max: HONE_MAX })),
    open: () => treeFull(p(), id),
    take: (k, n) => !!hone(p(), id, k as HoneId, n),
    get line() { return `Once ${name}'s whole tree is learned, points left over make small gains: ${honeSpent(p())} of ${HONE_IDS.length * HONE_MAX} steps taken. Any altar gives them back.`; },
  };
}
const shared = (who: string) => () => [h('h3', null, 'How it grows'), h('p', null, who), h('p', null, 'The Echoes, the Super gauge, Balm, silver and materials belong to the whole covenant. The pack is shared too, but one hero at a time wears a piece.')];
const WAY = { still: 'On Super', down: 'Down and Super', up: 'Up and Super', side: 'Forward and Super' } as const;
const supers = (host: Host, hero: PlayableHero) => () => ({
  on: superOf(host.save, hero),
  list: supersOf(hero).map((id) => ({ ...superRow(id), open: !!host.save.flags.relic_taken, why: 'after the covenant relic' })),
  how: (id: string) => { const w = wayOf(host.save, hero, id as SuperChoice); return w ? `${WAY[w]}, for the whole gauge` : 'Not on a button'; },
  put: (id: string) => { (host.save.supers ??= {})[hero] = id as SuperChoice; host.persist(); },
});

function tirzah(host: Host): HeroDef {
  const a = () => host.save.archer!, of = (over: object) => archerStats({ ...host.save, archer: { ...a(), ...over } }, host.eliorD);
  return {
    id: 'tirzah', name: 'Tirzah', pre: 'tz_', face: () => heroFace(host.sc, 'tirzah'),
    self: a, numbers: () => archerStats(host.save, host.eliorD),
    withStat: (k, n) => of({ stats: { ...a().stats, [k]: a().stats[k] + n } }), spend: (k, n) => !!allocateArcher(host.save, k, n),
    figures: ['Damage reduction', 'Critical chance', 'Critical damage', 'Attack speed', 'Move speed', 'Ability power', 'Covenant Energy', 'Skill recharge'],
    about: shared('Tirzah levels on her own. Whoever fights earns full experience; the hero waiting earns half. Each level brings 3 stat points and a skill point for her tree.'),
    slots: ARCHER_SLOTS as readonly Slot[], worn: () => a().equipment, withGear: (slot, uid) => of({ equipment: { ...a().equipment, [slot]: uid } }), keeps: 'bow',
    wear: (slot, uid) => { if (uid) a().equipment[slot as ArcherSlot] = uid; else if (slot === 'bow') return false; else delete a().equipment[slot as ArcherSlot]; return true; },
    trees: ARCHER_TREES, nodes: ARCHER_NODES, rank: (id) => trank(host.save, id), can: (id) => canLearnArcher(host.save, id), learn: (id, n) => learnArcher(host.save, id, n),
    withRank: (id, n) => of({ skills: { ...a().skills, [id]: trank(host.save, id) + n } }), hone: honing(host, 'tirzah', 'Tirzah'),
    abilities: {
      slots: () => (host.save.archerSkills ??= [null, null, null]),
      list: () => ARCHER_IDS.map((id) => ({ ...ARCHER[id], icon: () => abilityIcon(id, ARCHER[id].icon), open: archerUnlocked(host.save, id), why: `at her level ${ARCHER[id].level}` })),
      put: (id, slot) => {
        const slots = (host.save.archerSkills ??= [null, null, null]), at = id ? slots.indexOf(id as ArcherSkillId) : -1;
        // Swapping exchanges slots, so each ability appears once.
        if (at >= 0) slots[at] = slots[slot] ?? null;
        slots[slot] = id as ArcherSkillId | null;
        host.persist();
      },
      supers: supers(host, 'tirzah'),
    },
    moves: () => movesFor('tirzah', host), changed: () => { host.refreshStats(); host.persist(); },
  };
}

function kitHero(host: Host, id: KitHero): HeroDef {
  const k = () => kitOf(host.save, id), name = KIT_NAME[id], uri = id === 'uri';
  const of = (over: object) => kitStats({ ...host.save, kits: { ...host.save.kits, [id]: { ...k(), ...over } } }, id, host.eliorD);
  const ids: readonly AnySkillId[] = uri ? URI_SKILL_IDS : STORM_IDS;
  return {
    id, name, pre: uri ? 'ur_' : 'bk_', face: () => heroFace(host.sc, id),
    self: k, numbers: () => kitStats(host.save, id, host.eliorD),
    withStat: (key, n) => of({ stats: { ...k().stats, [key]: k().stats[key] + n } }), spend: (key, n) => !!allocateKit(host.save, id, key, n),
    figures: ['Damage reduction', 'Critical chance', 'Critical damage', 'Attack speed', 'Move speed', 'Ability power', 'Covenant Energy', 'Skill recharge'],
    about: shared(`${name} levels on his own while he fights, three times as fast while he is behind Elior. Each level brings 3 stat points and a skill point for his tree.`),
    slots: SLOTS, worn: () => k().equipment, withGear: (slot, uid) => of({ equipment: { ...k().equipment, [slot]: uid } }),
    wear: (slot, uid) => equipKit(host.save, id, slot, uid),
    // Elior's own pieces stay his; another kit hero's can be taken.
    barred: (uid) => Object.values(host.save.equipment).includes(uid),
    wearer: (uid) => { const w = kitWearer(host.save, uid); return w && w !== id ? KIT_NAME[w] : null; },
    trees: KIT_TREES[id], nodes: KIT_NODES.filter((n) => n.hero === id), rank: (n) => krank(host.save, id, n), can: (n) => canLearnKit(host.save, id, n), learn: (n, by) => learnKit(host.save, id, n, by),
    withRank: (n, by) => of({ skills: { ...k().skills, [n]: krank(host.save, id, n) + by } }), hone: honing(host, id, name),
    abilities: {
      fixed: `${name}'s three are his own, each always on its button.`,
      slots: () => [...ids],
      list: () => ids.map((x) => ({ ...SKILLS[x], icon: () => abilityIcon(x, SKILLS[x].icon), open: uri ? uriSkillOpen(host.save, x as (typeof URI_SKILL_IDS)[number]) : true, why: uri ? `at his level ${URI_SKILLS[x as (typeof URI_SKILL_IDS)[number]].level}` : undefined })),
      supers: supers(host, id),
    },
    moves: () => movesFor(id, host), changed: () => { host.refreshStats(); host.persist(); },
  };
}

/** The three join Elior in the menu, and he gains what this build adds to him. */
export function addHeroMenus(host: Host) {
  const urls = new Map<string, string>();
  setAbilityPictures((id) => {
    let u = urls.get(id);
    if (!u) { u = host.sc.textures.exists(abilityIconKey(id as AnySkillId)) ? host.sc.textures.getBase64(abilityIconKey(id as AnySkillId)) : ''; if (u) urls.set(id, u); }
    return u || undefined;
  });
  if (ELIOR.face) return;
  ELIOR.face = () => heroFace(host.sc, 'elior');
  ELIOR.wearer = (uid) => { const w = kitWearer(host.save, uid); return w ? KIT_NAME[w] : null; };
  // What he takes from Uri or Barak leaves them at once.
  const wear = ELIOR.wear;
  ELIOR.wear = (slot, uid) => { const w = uid ? kitWearer(host.save, uid) : null; if (w) equipKit(host.save, w, slot, null); return wear(slot, uid); };
  ELIOR.hone = honing(host, 'elior', 'Elior');
  ELIOR.abilities.supers = supers(host, 'elior');
  addHero(tirzah(host)); addHero(kitHero(host, 'uri')); addHero(kitHero(host, 'barak'));
  setHeroInPlay(() => host.save.playableHero ?? 'elior');
}
