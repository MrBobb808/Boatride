// The Moves pages of the pause menu: Tirzah's, Uri's and Barak's, each made from the kit's own rows (moveInfo.ts) and
// ability catalog, and the rows Elior's Move list gains in this build. Controls show as the device in use has them.
import { addTechniques, openMenu, menuTab } from '../../../remnant/src/ui/menus';
import { caps } from '../../../remnant/src/ui/eliorHero';
import type { HeroDef, MoveRow } from '../../../remnant/src/ui/heroPages';
import { h } from '../../../remnant/src/ui/dom';
import { button } from '../../../remnant/src/ui/kit';
import { FORM_ULTIMATE, superWays, type SuperWay } from './superChoice';
import { SECOND, THIRD, THIRD_KEY, THIRD_LEVEL } from './forms';
import type { PlayableHero } from './style';
import { superRow } from './ultimateData';
import { archerLevel, formLevel } from './archer';
import { settings, saveSettings } from '../classic/shim/settings';
import type { Action } from '../../../remnant/src/core/input';
import { ARCHER, ARCHER_IDS, FORM_SKILLS, FORM_SKILLS_OF, STORM_IDS, SKILLS, URI_SKILLS, URI_SKILL_IDS, type SkillDef } from './abilities';
import { BARAK_MOVES } from './barak';
import { URI_MOVES } from './uriKit';
import { BOW_MOVES } from './bow';
import { hasChains } from './chains';
import { hasWings } from './wings';
import { calm, dec, int } from '../../../remnant/src/core/fmt';
import { CRASH_COST } from './itemCrash';
import { controlName, heavyInReach, withControls, type MoveInfo } from './moveInfo';
import type { PhaserSave } from './save';

type MovesHero = 'tirzah' | 'uri' | 'barak';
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

/** The jump the Bearing Wings lend every hero (wings.ts): after the Eagle Plume's, or in its place for one without it. */
const wingJump = (s: PhaserSave): MoveInfo => (s.keyItems.includes('eagle_wings')
  ? { name: 'Third Jump', how: '{jump} {jump} {jump}', says: 'The Bearing Wings: once more in the air after the second jump, a little higher.' }
  : { name: 'Jump in the Air', how: '{jump} {jump}', says: 'The Bearing Wings: once more in the air. With the Eagle Plume it is a third jump.' });

/** The moves the kit's own data lists, as the page shows them. */
export const kitMoves = (hero: MovesHero): MoveInfo[] => [...Object.values(hero === 'barak' ? BARAK_MOVES : hero === 'uri' ? URI_MOVES : BOW_MOVES) as MoveInfo[], ...MORE[hero]];

/** The supers as he has them now: name, controls, what it does. An older one, given standing or running, has one row. */
const KEYS: Record<SuperWay, string> = { still: '{ultimate}', side: 'Forward + {ultimate}', up: '{up} + {ultimate}', down: '{down} + {ultimate}' };
const superMoves = (s: PhaserSave, hero: PlayableHero) => { const w = superWays(s, hero); return (Object.keys(KEYS) as SuperWay[]).filter((k) => k === 'still' || w[k] !== w.still).map((k) => { const r = superRow(w[k]); return [r.name, KEYS[k], r.desc] as const; }); };
/** What a form adds: its own three abilities on the ability buttons, and its own super. */
const formRows = (hero: PlayableHero, third: boolean) => {
  const u = superRow(FORM_ULTIMATE[(third ? THIRD_KEY : SECOND)[hero]]);
  return { skills: FORM_SKILLS_OF[hero].map((id, i) => { const d = FORM_SKILLS[id]; return [d.name, `{skill${i + 1}}`, `${d.desc}${third ? ` In this form: ${d.third}.` : ''} ${int(d.cost)} energy, ${dec(d.cd)} s.`] as const; }), end: [u.name, '{ultimate}', u.desc] as const };
};
const AWAKENS: Record<PlayableHero, string> = {
  elior: "in the King of the North's fight", tirzah: `fight on till the Wings run out (level ${THIRD_LEVEL})`,
  uri: `fight on till the Fusion burns out (level ${THIRD_LEVEL})`, barak: `fight on till the Beast runs out (level ${THIRD_LEVEL})`,
};

export function movesFor(hero: MovesHero, host: { save: PhaserSave }): ReturnType<HeroDef['moves']> {
  const s = host.save, heavy = heavyInReach(hero), how = (t: string) => caps(t, (a) => calm(controlName(a, hero)));
  const skills: (SkillDef & { level?: number })[] = hero === 'barak' ? STORM_IDS.map((id) => SKILLS[id]) : hero === 'uri' ? URI_SKILL_IDS.map((id) => URI_SKILLS[id]) : ARCHER_IDS.map((id) => ARCHER[id]);
  // Tirzah chooses three of six; the others keep each in its own slot.
  const slotOf = (id: string, i: number) => (hero === 'tirzah' ? (s.archerSkills ?? []).indexOf(id as never) : i);
  const level = hero === 'tirzah' ? archerLevel(s) : hero === 'uri' ? s.uri?.level ?? 1 : 99;
  const relic = !!s.flags.relic_taken, form = FORM[hero], open = formLevel({ ...s, playableHero: hero } as PhaserSave) >= 25;
  const air = (m: MoveInfo) => /in the air|falling|jump\}/i.test(m.how), guard = (m: MoveInfo) => !air(m) && /^\{dodge\}|^\{parry\}/.test(m.how);
  const all = kitMoves(hero), row = (m: MoveInfo): MoveRow => ({ name: m.name, how: how(m.how), says: withControls(m.says, hero), ok: heavy || !m.how.includes('{heavy}'), why: 'needs the Heavy button' });
  const face = calm(controlName('heavy', hero)), name = hero[0].toUpperCase() + hero.slice(1);
  return {
    lead: !heavy ? h('div', { class: 'moved' },
      h('span', null, `The Heavy button${face === 'Heavy' ? '' : ` (${face}, for ${name})`} is switched off. On, it shows in fights, beside Parry.`),
      button('Show it', () => { delete settings.heavyButton; saveSettings(); openMenu(menuTab()); }, { k: 'moves_heavy_on' })) : null,
    groups: [
      { title: 'Strikes', rows: all.filter((m) => !air(m) && !guard(m)).map(row) },
      { title: 'In the air', rows: [...all.filter(air).map(row), ...(hasWings(s) ? [{ ...row(wingJump(s)), k: 'mv_wings' }] : [])] },
      { title: 'Dodge and parry', rows: all.filter(guard).map(row) },
      { title: 'Abilities', rows: skills.map((d, i): MoveRow => {
        const at = slotOf(d.id, i), learned = level >= (d.level ?? 0);
        return { name: d.name, how: at >= 0 ? how(`{skill${at + 1}}`) : null, says: `${d.desc} ${int(d.cost)} energy, ${dec(d.cd)} s.`, ok: learned && at >= 0, why: learned ? 'not on a button' : `level ${d.level}`, k: 'mv_skill' };
      }) },
      { title: 'When the Super gauge is full', rows: [
        ...superMoves(s, hero).map(([name, keys, says], i): MoveRow => ({ name, how: how(keys), says, ok: relic, why: 'after the covenant relic', k: `mv_super${i ? i + 1 : ''}` }))] },
      ...[false, true].map((up) => {
        const t = THIRD[hero], own = up ? !!s.flags[t.flag] : open, why = up ? AWAKENS[hero] : 'level 25', { skills: arts, end } = formRows(hero, up), n = up ? 3 : 2;
        return { title: up ? t.name : form[0], rows: [
          { name: up ? 'Take it up' : 'Transform', how: how(up ? '{transform} {transform}, or {transform} while transformed' : '{transform}, the gauge full'), says: up ? t.desc : form[1], ok: own, why, k: up ? 'mv_third' : 'mv_form' },
          ...arts.map(([name, keys, says]): MoveRow => ({ name, how: how(keys), says, ok: own, why, k: `mv_art${n}` })),
          { name: end[0], how: how(`${end[1]}, the gauge full`), says: end[2], ok: own && relic, why: own ? 'after the covenant relic' : why, k: `mv_end${n}` },
        ] as MoveRow[] };
      }),
    ].filter((g) => g.rows.length),
  };
}

/** Elior's Move list is the shared one; what this build adds to him joins it. */
export function addEliorMoves(host: { save: PhaserSave }) {
  addTechniques(() => {
    const s = host.save, wing = wingJump(s);
    return [
      ...superMoves(s, 'elior').map(([name, keys, says]) => [name, `${keys}, the gauge full`, says, !!s.flags.relic_taken, 'strikes'] as ReturnType<Parameters<typeof addTechniques>[0]>[number]),
      ['The Sundered Chains', `{chain} ×3${heavyInReach('elior') ? ', or {down} + {heavy}' : ''}`, 'Two long lashes and a slam through every foe in reach; once more, the cyclone.', hasChains(s), 'strikes'],
      ['Hook', '{chain} at a far foe', 'A light foe is dragged to him; a heavy one carries him to it, into a strike.', hasChains(s), 'strikes'],
      ['Item Crash', '{up} + {sub}', `The sub-weapon made great, for ${int(CRASH_COST)} hearts.`, !!s.sub, 'strikes'],
      ...(hasWings(s) ? [[wing.name, wing.how, wing.says, true, 'air']] as ReturnType<Parameters<typeof addTechniques>[0]> : []),
      ['Close Call', '{dodge} through a blow', 'The next strike within a moment lands half again harder.', true, 'guard'],
      ...[false, true].flatMap((up) => {
        const t = THIRD.elior, own = up ? !!s.flags[t.flag] : s.level >= 25, why = up ? AWAKENS.elior : 'level 25', { skills, end } = formRows('elior', up), of = up ? t.name : 'Shadow Mantle';
        return [
          ...(up ? [[t.name, '{transform} {transform}, or {transform} in the Mantle', t.desc, own, 'form', why]] : []),
          ...skills.map(([name, keys, says]) => [up ? `${name}, ${of}` : name, `${keys} in ${up ? '' : 'the '}${of}`, says, own, 'form', why]),
          [end[0], `{ultimate} in ${up ? '' : 'the '}${of}, the gauge full`, end[2], own && !!s.flags.relic_taken, 'form', own ? 'after the covenant relic' : why],
        ] as ReturnType<Parameters<typeof addTechniques>[0]>;
      }),
    ];
  });
}
