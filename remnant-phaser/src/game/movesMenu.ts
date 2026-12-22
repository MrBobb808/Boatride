// The Moves pages of the pause menu: Tirzah's, Uri's and Barak's, each made from the kit's own rows (moveInfo.ts) and
// ability catalog, and the rows Elior's Move list gains in this build. Controls show as the device in use has them.
import { addTechniques, type MenuPageKit } from '../../../remnant/src/ui/menus';
import { h, btn } from '../../../remnant/src/ui/dom';
import { num } from '../../../remnant/src/core/fmt';
import { SUPER_MOVES } from '../../../remnant/src/game/data';
import { selectedSuper } from '../../../remnant/src/game/supers';
import { archerLevel, formLevel } from './archer';
import { settings, saveSettings } from '../classic/shim/settings';
import type { Action } from '../../../remnant/src/core/input';
import { ARCHER, ARCHER_IDS, STORM_IDS, SKILLS, URI_SKILLS, URI_SKILL_IDS, type SkillDef } from './abilities';
import { BARAK_MOVES } from './barak';
import { URI_MOVES } from './uriKit';
import { BOW_MOVES } from './bow';
import { hasChains } from './chains';
import { hasWings } from './wings';
import { CRASH_COST } from './itemCrash';
import { controlName, heavyInReach, withControls, type MoveInfo } from './moveInfo';
import type { PhaserSave } from './save';

type MovesHero = 'tirzah' | 'uri' | 'barak';
const NAME: Record<MovesHero, string> = { tirzah: 'Tirzah', uri: 'Uri', barak: 'Barak' };
/** Moves a kit makes from others, which have no row of their own. */
const MORE: Record<MovesHero, MoveInfo[]> = {
  tirzah: [{ name: 'Dawnstep', how: '{dodge} just after an arrow lands', says: 'She steps behind the foe it struck.' }],
  uri: [
    { name: 'Call the shaman', how: '{echo}', says: 'He stands with Uri chanting fire until the button sends him away.' },
    { name: 'Updraft', how: 'hold {jump} while falling', says: 'A jet of fire that slows the fall and burns what is below.' },
  ],
  barak: [
    { name: 'Chain Rush', how: '{attack} after the Arc Burst', says: 'He runs as the bolt through three foes.' },
    { name: 'Sky Pursuit', how: '{attack} after the Rising Volt', says: 'Up to the foe he threw, then the Thunder Drop.' },
    { name: 'Storm Chain', how: '{attack} {attack} {attack} in the Beast', says: 'Through every foe near him, and a bolt from the sky at the end.' },
  ],
};
const FORM: Record<MovesHero, [string, string]> = {
  tirzah: ['Wings of the Morning', 'Arrows of light, a step behind every foe they crit, and full draws that cost nothing.'],
  uri: ['Fusion of Flame', 'The shaman steps into him: larger fire, a longer dash, and the ground burns wherever it falls.'],
  barak: ['Tempest Beast', 'A third harder, longer reach, and every jab and chain leaps once more. Dodge is the Lightning Step.'],
};

const KEY = 'display:inline-block;border:1px solid var(--gold);border-radius:5px;padding:0 6px;margin:1px 1px;color:var(--gold-hi);font-family:var(--font-display);font-size:0.86em;white-space:nowrap';
/** "hold {heavy}, then let go" with each control as a key cap. */
const how = (text: string, hero: MovesHero) => h('span', { class: 'mv-how' }, text.split(/(\{\w+\})/).filter(Boolean).map((t) => (/^\{\w+\}$/.test(t) ? h('span', { class: 'mv-key', style: KEY }, controlName(t.slice(1, -1) as Action, hero)) : t)));

/** The jump the Bearing Wings lend every hero (wings.ts): after the Eagle Plume's, or in its place for one without it. */
const wingJump = (s: PhaserSave): MoveInfo => (s.keyItems.includes('eagle_wings')
  ? { name: 'Third Jump', how: '{jump} {jump} {jump}', says: 'The Bearing Wings: once more in the air after the second jump, a little higher.' }
  : { name: 'Jump in the Air', how: '{jump} {jump}', says: 'The Bearing Wings: once more in the air. With the Eagle Plume it is a third jump.' });

/** The moves the kit's own data lists, as the page shows them. */
export const kitMoves = (hero: MovesHero): MoveInfo[] => [...Object.values(hero === 'barak' ? BARAK_MOVES : hero === 'uri' ? URI_MOVES : BOW_MOVES) as MoveInfo[], ...MORE[hero]];

export function movesPage(hero: MovesHero, host: { save: PhaserSave }, kit: MenuPageKit) {
  // A row is a stop for the keys and the pad, which scroll a page by moving through it.
  const s = host.save, row = (name: string, control: HTMLElement | string, says: string, k: string, ok = true, note = '') => h('div', { class: 'row-item', 'data-k': k, 'data-nav': '', tabindex: 0, style: 'grid-template-columns:1fr' + (ok ? '' : ';opacity:0.55') },
    h('div', null, h('div', { style: 'display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;justify-content:space-between' }, h('div', { class: 'nm' }, name + (ok ? '' : note)), h('div', null, control)), h('div', { class: 'sub' }, withControls(says, hero))));
  const heavy = heavyInReach(hero);
  const skills: (SkillDef & { level?: number })[] = hero === 'barak' ? STORM_IDS.map((id) => SKILLS[id]) : hero === 'uri' ? URI_SKILL_IDS.map((id) => URI_SKILLS[id]) : ARCHER_IDS.map((id) => ARCHER[id]);
  // Tirzah chooses three of six; the others keep each in its own slot.
  const slotOf = (id: string, i: number) => (hero === 'tirzah' ? (s.archerSkills ?? []).indexOf(id as never) : i);
  const level = hero === 'tirzah' ? archerLevel(s) : hero === 'uri' ? s.uri?.level ?? 1 : 99;
  const sup = SUPER_MOVES[selectedSuper()], form = FORM[hero], open = formLevel({ ...s, playableHero: hero } as PhaserSave) >= 25;
  return h('div', { class: 'col scroll', style: 'flex:1', 'data-k': `moves_${hero}` },
    !heavy && hero !== 'tirzah' ? h('div', { class: 'box' },
      h('p', { style: 'margin:0 0 8px' }, `${withControls('{heavy}', hero)} is a button of its own on a touch screen, and you have it switched off. It shows in fights, beside Parry.`),
      btn('Show the Heavy button', () => { delete settings.heavyButton; saveSettings(); kit.rerender(); }, 'btn primary', { 'data-k': 'moves_heavy_on' })) : null,
    h('div', { class: 'box' }, h('h3', null, `${NAME[hero]}'s moves`),
      h('div', { class: 'list' }, [...kitMoves(hero), ...(hasWings(s) ? [wingJump(s)] : [])].map((m) => row(m.name, how(m.how, hero), m.says, 'mv_row', heavy || !m.how.includes('{heavy}'), ' (needs the Heavy button)')))),
    h('div', { class: 'box' }, h('h3', null, 'Abilities'),
      h('div', { class: 'list' }, skills.map((d, i) => {
        const at = slotOf(d.id, i), learned = level >= (d.level ?? 0);
        return row(d.name, at >= 0 ? how(`{skill${at + 1}}`, hero) : h('span', { class: 'muted' }, learned ? 'Not in a slot' : `Level ${d.level}`), `${d.desc} ${num(d.cost)} Energy, ${num(d.cd, 1)} s.`, 'mv_skill', learned && at >= 0, learned ? ' (not equipped)' : ' (not yet learned)');
      }))),
    h('div', { class: 'box' }, h('h3', null, 'When the gauges are full'),
      h('div', { class: 'list' },
        row(form[0], how('{transform}', hero), form[1], 'mv_form', open, ' (level 25)'),
        hero === 'barak' ? row('Skybreaker', how('{ultimate}', hero), 'The sky falls on every foe near him.', 'mv_super') : row(sup.name, how('{ultimate}', hero), sup.desc, 'mv_super'))),
  );
}

/** Elior's Move list is the shared one; what this build adds to him joins it. */
export function addEliorMoves(host: { save: PhaserSave }) {
  const c = (t: string) => withControls(t);
  addTechniques(() => {
    const wings = wingJump(host.save), rows: ReturnType<Parameters<typeof addTechniques>[0]> = [
    ['The Sundered Chains', `${c('{chain}')} ×3${heavyInReach('elior') ? c(', or {down} + {heavy}') : ''}`, 'Two long lashes and a slam through every foe in reach; once more, the cyclone.', hasChains(host.save)],
    ['Hook', c('{chain} at a far foe'), 'A light foe is dragged to him; a heavy one carries him to it, into a strike.', hasChains(host.save)],
    ['Item Crash', c('{up} + {sub}'), `The sub-weapon made great, for ${num(CRASH_COST)} hearts.`, !!host.save.sub],
    ['Close Call', c('{dodge} through a blow'), 'The next strike within a moment lands half again harder.', true],
    ];
    if (hasWings(host.save)) rows.unshift([wings.name, c(wings.how), wings.says, true]);
    return rows;
  });
}
