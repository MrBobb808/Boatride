// What learning anew looks like (the rules are respec.ts): the altar's Learn anew page, one row a hero with his skill
// tree and his stats each reset on a second press.
import { setAltarPage } from '../../../remnant/src/ui/menus';
import type Phaser from 'phaser';
import { h } from '../../../remnant/src/ui/dom';
import { button } from '../../../remnant/src/ui/kit';
import { int, count } from '../../../remnant/src/core/fmt';
import { heroFace } from './heroFace';
import { G } from '../classic/shim/ctx';
import { sfx } from '../classic/shim/audio';
import { HERO_NAME, abilityNames, pointsOf, resetSkills, resetStats, skillsBack, statsBack, treeAbilities } from './respec';
import type { PlayableHero } from './style';
import type { PhaserSave } from './save';

interface Host { save: PhaserSave; sc: Phaser.Scene; refreshStats(): void; persist(): void }
const HEROES: PlayableHero[] = ['elior', 'tirzah', 'uri', 'barak'];
let host: Host | null = null;
const points = (n: number, of: string) => count(n, `${of} point`);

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
  /** The reset waiting for its second press, and what its four seconds have left. */
  let armed: string | null = null, rest = 0;
  setAltarPage({
    id: 'anew', label: 'Learn anew',
    sub: () => { armed = null; return 'Take a hero\'s skill or stat points back, for nothing'; },
    page: (redraw) => {
      const s = host!.save;
      return [
        h('p', { class: 'note' }, 'Every point comes back to be spent again, as often as you like. Gear, levels and the Codex stay as they are.'),
        ...HEROES.map((hero) => {
          const p = pointsOf(s, hero);
          if (!p) return null;
          const sk = skillsBack(p, hero), st = statsBack(p), lost = hero === 'elior' ? treeAbilities(s) : [];
          const act = (what: 'skills' | 'stats', n: number) => {
            const key = `${hero}_${what}`, arm = armed === key, of = what === 'skills' ? 'skill' : 'stat';
            return button(arm ? `Press again: take ${int(n)} back` : `${points(n, of)} back`, () => {
              clearTimeout(rest);
              if (!arm) { armed = key; rest = window.setTimeout(() => { if (armed === key) { armed = null; if (document.querySelector('[data-k="anew_page"]')) redraw(); } }, 4000); redraw(); return; }
              armed = null;
              const got = what === 'skills' ? resetSkills(s, hero) : resetStats(s, hero);
              changed();
              sfx('levelup', { vol: 0.5 });
              G.ui.toast(`${HERO_NAME[hero]}: ${points(got, of)} to spend again`, 'good');
              redraw();
            }, { k: `anew_${key}`, cls: arm ? 'warn' : '', label: arm ? undefined : `Take ${HERO_NAME[hero]}'s ${of} points back, ${n}`, off: n ? null : what === 'skills' ? 'No skills spent' : 'No stats spent' });
          };
          const asks = armed === `${hero}_skills` && lost.length ? h('p', { class: 'said', 'data-k': 'anew_asks' }, `Until learned again he puts away: ${abilityNames(lost)}.`) : null;
          return h('div', { class: 'anew' }, heroFace(host!.sc, hero) ?? h('span'), h('div', { class: 'who2' }, h('span', { class: 'nm' }, HERO_NAME[hero]), h('span', { class: 'sub' }, `Level ${int(p.level)}`)), act('skills', sk), act('stats', st), asks);
        }),
      ];
    },
  });
}
