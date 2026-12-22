// What learning anew looks like (the rules are respec.ts): the altar's Learn anew page, one row a hero with his skill
// tree and his stats each reset on a second press, and the Past the tree panel under every hero's skill trees.
import { setAltarPage, setSkillPanel, type MenuPageKit } from '../../../remnant/src/ui/menus';
import { h, btn } from '../../../remnant/src/ui/dom';
import { num } from '../../../remnant/src/core/fmt';
import { HONE_IDS, HONE_MAX, honed, type HoneId } from '../../../remnant/src/game/state';
import { G } from '../classic/shim/ctx';
import { sfx } from '../classic/shim/audio';
import { HERO_NAME, abilityNames, hone, honeSpent, pointsOf, resetSkills, resetStats, skillsBack, statsBack, treeAbilities, treeCost, treeFull, treeSpent } from './respec';
import type { PlayableHero } from './style';
import type { PhaserSave } from './save';

interface Host { save: PhaserSave; refreshStats(): void; persist(): void }
const HEROES: PlayableHero[] = ['elior', 'tirzah', 'uri', 'barak'];
const LINES: Record<HoneId, { name: string; desc: string }> = {
  edge: { name: 'Edge', desc: '+1% to every blow' },
  lamp: { name: 'Lamp', desc: '+1% ability power' },
  body: { name: 'Body', desc: '+1% maximum health' },
  ward: { name: 'Ward', desc: '1% less damage taken' },
};
let host: Host | null = null;
const points = (n: number, of: string) => `${num(n)} ${of} point${n === 1 ? '' : 's'}`;

/** After either reset, or a step: the numbers, the Echoes out and the look follow, and it is saved. */
function changed() {
  const w = G.world;
  host!.refreshStats();
  if (w?.player) w.player.styleKey = '';
  for (const e of w?.echoes ?? []) e.refreshStats();
  // A line shorter by the Second Banner's place sends the last Echo home.
  if (host!.save.flags.army_out === true) w?.summonEchoes?.(true);
  host!.persist();
}

export function addRespec(on: Host) {
  host = on;
  /** The reset waiting for its second press. */
  let armed: string | null = null;
  setAltarPage({
    id: 'anew', label: 'Learn anew',
    sub: () => { armed = null; return 'Take a hero\'s skill or stat points back, for nothing'; },
    page: (redraw) => {
      const s = host!.save;
      return [
        h('p', { class: 'muted' }, 'Every point comes back to be spent again, as often as you like. Gear, levels and the Codex stay as they are.'),
        ...HEROES.map((hero) => {
          const p = pointsOf(s, hero);
          if (!p) return null;
          const sk = skillsBack(p, hero), st = statsBack(p), lost = hero === 'elior' ? treeAbilities(s) : [];
          const act = (what: 'skills' | 'stats', n: number) => {
            const key = `${hero}_${what}`, arm = armed === key, of = what === 'skills' ? 'skill' : 'stat';
            return btn([h('b', null, arm ? `Yes, take ${num(n)} back` : what === 'skills' ? 'Skill tree' : 'Stats'), h('span', { 'data-k': arm ? 'anew_asks' : undefined }, !n ? 'Nothing spent' : !arm ? `${points(n, of)} back` : what === 'skills' && lost.length ? `Press again. Until learned again he puts away: ${abilityNames(lost)}.` : 'Press again to do it.')], () => {
              if (!arm) { armed = key; redraw(); return; }
              armed = null;
              const got = what === 'skills' ? resetSkills(s, hero) : resetStats(s, hero);
              changed();
              sfx('levelup', { vol: 0.5 });
              G.ui.toast(`${HERO_NAME[hero]}: ${points(got, of)} to spend again`, 'good');
              redraw();
            }, 'btn opt' + (arm ? ' primary' : ''), { disabled: !n, 'data-k': `anew_${key}`, 'aria-label': `Reset ${HERO_NAME[hero]}'s ${what}` });
          };
          return h('div', { style: 'margin-top:12px' },
            h('div', { class: 'eyebrow' }, `${HERO_NAME[hero]} · Level ${num(p.level)}`),
            h('div', { class: 'opts', style: 'margin-top:4px' }, act('skills', sk), act('stats', st)));
        }),
      ];
    },
  });
  setSkillPanel((kit) => honePanel(kit, 'elior'));
}

/** Under a hero's skill trees: how full the tree is, and past that the four lines. */
export function honePanel(kit: MenuPageKit, hero: PlayableHero) {
  const p = pointsOf(host!.save, hero)!, full = treeFull(p, hero), spent = honeSpent(p);
  const name = HERO_NAME[hero], all = HONE_IDS.length * HONE_MAX;
  return h('div', { class: 'box', 'data-k': 'hone_' + hero },
    h('h3', null, 'Past the tree'),
    full || spent
      ? h('p', { class: 'muted', style: 'margin:4px 0' }, `Points left over make ${name} a little stronger: ${num(spent)} of ${num(all)} steps taken.`)
      : h('p', { class: 'muted', style: 'margin:4px 0' }, `Once the whole tree is mastered (${num(treeSpent(p, hero))} of ${num(treeCost(hero))} points), points left over go into four small lines, ${HONE_MAX} steps each: blows, abilities, health and ward.`),
    full || spent ? h('div', null, HONE_IDS.map((id) => {
      const at = honed(p.honed, id), n = Math.max(0, Math.min(kit.batch(), HONE_MAX - at, Math.floor(p.skillPoints)));
      return h('div', { class: 'stat-row' },
        h('div', null, h('div', { class: 'nm' }, LINES[id].name), h('div', { class: 'ds' }, `Each step: ${LINES[id].desc}`)),
        h('div', { class: 'val', style: 'white-space:nowrap' }, `${num(at)}/${num(HONE_MAX)}`),
        btn(at >= HONE_MAX ? '✓' : `+${num(n || 1)}`, () => {
          if (hone(p, hero, id, kit.batch())) { changed(); sfx('uiConfirm'); kit.rerender(); }
        }, 'btn plus', { style: 'min-width:44px;min-height:44px', disabled: !n || !full, 'data-k': `hone_${hero}_${id}`, 'aria-label': `Raise ${name}'s ${LINES[id].name}` }));
    })) : null,
    h('p', { class: 'muted', style: 'margin:6px 0 0;font-size:0.85em' }, 'Any altar gives every point back: rest there, then Learn anew.'));
}
