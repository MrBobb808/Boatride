import { G } from '../game/ctx';
import { ITEMS, FAMILY_NAMES, SLOT_NAMES, type Slot } from '../game/data';
import { CONTRACT_IDS, CONTRACTS, GEAR_SETS, WEAPON_FAMILIES, MASTERY_PERKS, MASTERY_XP, masteryRank, masteryXp } from '../game/progression';
import { modeHost } from '../game/chapters';
import { h } from './dom';
import { int } from '../core/fmt';
import { ic, loz, cells } from './kit';

/** Collection, Mastery: what each weapon family has learned, and the armor sets. Weapon practice stays with the hero. */
export function progressionTab() {
  const s = G.save, d = G.d;
  const has = (on: boolean, text: string) => h('p', { class: on ? 'has' : '' }, on ? ic('check') : loz('open'), h('span', null, text));
  return h('div', { class: 'pg read scroll progression', 'data-scroll': '' },
    h('h2', null, 'Weapon mastery'),
    h('p', { class: 'note', style: 'padding-top:8px' }, 'Weapon hits teach a family, finishers twice over. Each rank adds 3% weapon damage while you carry it, and it is never lost.'),
    h('div', { class: 'cols' }, WEAPON_FAMILIES.map((family) => {
      const rank = masteryRank(s, family), xp = masteryXp(s, family), next = MASTERY_XP[Math.min(10, rank + 1)], floor = MASTERY_XP[rank];
      return h('div', { class: 'ms', 'data-mastery': family, 'data-xp': String(xp) },
        h('div', { class: 'ln' }, h('span', { class: 'nm' }, FAMILY_NAMES[family]), h('b', null, `Rank ${rank} of 10`)),
        cells(10, rank),
        h('div', { class: 'ln' }, h('span', null, d.family === family ? 'In hand' : 'Not in hand'), h('span', null, rank === 10 ? 'Mastered' : `${int(xp - floor)} of ${int(next - floor)} to rank ${rank + 1}`), h('b', null, `+${rank * 3}%`)),
        MASTERY_PERKS[family].map((perk) => has(rank >= perk.rank, `Rank ${perk.rank}: ${perk.text}`)));
    })),
    h('h2', null, 'Armor sets'),
    h('p', { class: 'note', style: 'padding-top:8px' }, `Five-wave contracts, in Journey, ${modeHost.label ?? 'Modes'}, give all three pieces of a set in three wins; later wins improve them, up to +10. Only worn pieces count.`),
    h('div', { class: 'cols' }, CONTRACT_IDS.map((id) => {
      const set = GEAR_SETS[id], worn = d.sets[id];
      return h('div', { class: 'ms', 'data-set': id },
        h('div', { class: 'ln' }, h('span', { class: 'nm' }, set.name), h('b', null, `${worn} of 3 worn`)),
        set.pieces.map((piece) => { const item = s.inventory.find((it) => it.id === piece), base = ITEMS[piece]; return has(!!item, `${base.name}${item?.plus ? ` +${item.plus}` : ''}, ${SLOT_NAMES[base.slot as Slot].toLowerCase()}`); }),
        h('p', { class: worn >= 2 ? 'has gain' : '' }, h('span', null, `Two worn: ${set.two}`)), h('p', { class: worn >= 3 ? 'has gain' : '' }, h('span', null, `All three: ${set.three}`)),
        h('p', null, `From ${CONTRACTS[id].name}.`));
    })));
}
