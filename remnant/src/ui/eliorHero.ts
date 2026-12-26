// Elior, as the hero pages ask for him (heroPages.ts `HeroDef`): his numbers, his gear, his four trees, his abilities
// and supers, and his move list. Both editions use it; the Phaser build adds rows and its pixel ability icons.
import eliorBoard from '../assets/elior-board.webp';
import { G, flag } from '../game/ctx';
import { SLOTS, TREES, SKILLS, ABILITIES, SUPER_MOVES, type AbilityId, type StatKey, type Slot } from '../game/data';
import { derive, allocateStat, learnRanks, canLearn, skillRank, equipAbility, unlockCombatSkills, COMBAT_UNLOCKS } from '../game/state';
import { FINISHERS } from '../game/finishers';
import { MANTLE_LV, mantlePerks } from '../game/mantle';
import { titleOf } from '../game/valor';
import { input, type Action } from '../core/input';
import { h, btn, pushLayer, popLayer } from './dom';
import { int, span } from '../core/fmt';
import { ic } from './kit';
import type { HeroDef, TreeNode, MoveRow } from './heroPages';

/** Each node its own mark; the shared data gives icons only to abilities. */
const NODE_ICON: Record<string, string> = {
  w_edge: 'sword', w_relentless: 'moves', w_keen: 'target', w_lion: 'lion', w_mastery: 'greatsword', w_exec: 'crown',
  g_skin: 'armor', g_regen: 'heart', g_timing: 'parry', g_balm: 'vial', g_shield: 'shield', g_counter: 'aggressive', g_chains: 'chains',
  c_kin: 'squad', c_glory: 'abilities', c_recall: 'recall', c_banner: 'orders', c_sync: 'sync', c_warden: 'mantle',
  l_lamp: 'lamp', l_waters: 'water', l_radiance: 'rally', l_pillar: 'pillar', l_well: 'jar', l_armor: 'armor',
};
const NODES: TreeNode[] = SKILLS.map((n) => ({ ...n, icon: NODE_ICON[n.id] ?? 'shard', verse: n.grants ? ABILITIES[n.grants].verse : undefined }));

/** A host build's own pictures of the abilities (the Phaser build's pixel icons), by id. */
let picture: (id: string) => string | undefined = () => undefined;
export function setAbilityPictures(fn: (id: string) => string | undefined) { picture = fn; }
export const abilityIcon = (id: string, icon: string) => { const u = picture(id); return u ? h('img', { src: u, alt: '' }) : ic(icon); };

// ---------------------------------------------------------------- moves

export type MoveGroupId = 'strikes' | 'air' | 'guard' | 'form';
/** name, controls ({attack} marks a control), what it does, known, and the group it stands in */
export type Technique = [name: string, controls: string, says: string, known: boolean, group?: MoveGroupId, why?: string];
let hostTechniques: () => Technique[] = () => [];
/** A host build's own techniques, among the shared ones (the Phaser build's chains, hook and Item Crash). */
export function addTechniques(rows: () => Technique[]) { hostTechniques = rows; }

/** Text with its {action} marks as key caps, in the words of the device in hand. */
export const caps = (text: string, name: (a: Action) => string) => text.split(/(\{\w+\})/).filter(Boolean).map((t) => (/^\{\w+\}$/.test(t) ? h('span', { class: 'cap mv-key' }, name(t.slice(1, -1) as Action)) : t));
const TOUCH: Partial<Record<Action, string>> = { attack: 'Strike', heavy: 'hold Strike', dodge: 'Dodge', parry: 'Parry', up: 'stick up', down: 'stick down', jump: 'Jump', sub: 'Sub', transform: 'Mantle', ultimate: 'Super', chain: 'Chains' };
const controlOf = (a: Action) => (input.lastDevice === 'touch' ? TOUCH[a] ?? a : input.label(a));

function moves() {
  const s = G.save, touch = input.lastDevice === 'touch', phantom = !!flag('phantom'), cloak = s.level >= MANTLE_LV;
  const rows: Technique[] = [
    ['Combo', '{attack} ×3', 'Strike, strike, finisher.', true, 'strikes'],
    ['Seventy Times Seven', '{attack} {attack}, pause, {attack}', 'A storm of thrusts that ends in a driving lunge.', true, 'strikes'],
    ['Storm of Edges', touch ? 'hold {attack} on the third strike' : '{heavy} during the third strike', 'Whirl with the blade out, dragging foes into the cut.', true, 'strikes'],
    ['Launcher', '{up} + {attack}', 'Lift a foe; jump to follow it up.', true, 'strikes'],
    ['Charged Strike', touch ? '{heavy}' : 'hold {heavy}', 'Three charge levels; the last breaks guards.', true, 'strikes'],
    ['Execution', '{attack} a staggered foe', 'Plays a finisher, picked at random from those you have learned.', true, 'strikes'],
    ['Chain Reach', 'heavy strikes and combo finishers', 'A linked chain extends selected attacks by 30 units. The blade retracts after the strike.', true, 'strikes'],
    ['Sub-weapon', touch ? 'the {sub} button' : '{sub}, or {up} + {heavy}', 'Throw the sub-weapon you carry. Costs hearts; lamps drop more.', !!s.sub, 'strikes'],
    ['Air Combo', '{attack} ×3 in the air', 'Keeps you and your foe aloft.', true, 'air'],
    ['Rising Comet', '{dodge} {attack}, then {attack}', 'Carry your foe skyward with you.', true, 'air'],
    ["Heaven's Rend", touch ? 'after an air combo, {attack} again' : 'after an air combo, {heavy}', 'Drill down through everything beneath you.', true, 'air'],
    ['Plunge', '{down} + {attack} in the air', 'Crash down with a shockwave.', true, 'air'],
    ['Air Dash', '{dodge} in the air', 'A dash through the air; it also keeps an air combo going.', true, 'air'],
    ['Parry & Counter', '{parry} as a blow lands, then {attack}', 'Turn their strength against them.', true, 'guard'],
    ['Phantom Step', 'land a hit, then {dodge}', 'Blink behind your foe and strike. Tap again to blink around every enemy nearby. 5 energy each.', phantom, 'guard'],
    ['Judgment Cross', 'after 3 Phantom Steps, {attack}', 'A crossing cut that breaks guards and launches. 10 energy.', phantom, 'guard'],
    ['Shadow Mantle', touch ? 'the {transform} button with a full gauge' : '{transform} with a full gauge', `Transform: a black cloak edged in blue-violet light and trailing shadow. ${mantlePerks(Math.max(MANTLE_LV, s.level))}. Fill the gauge by fighting.`, cloak, 'form'],
    ['Mantle Pursuit', '{attack} while transformed', 'Blink into melee range of a visible foe ahead. Dodge can blink before your first hit, with no energy cost.', cloak, 'form'],
    ['Throw + Blink', '{sub} while transformed', 'Throw your weapon; a confirmed hit teleports you to the foe and starts the next combo strike. No hearts. 2.4 second cooldown. A miss returns the weapon.', cloak, 'form'],
    ...hostTechniques(),
  ];
  const WHY: Record<string, string> = { 'Sub-weapon': 'carry one first', 'Item Crash': 'carry a sub-weapon first', 'Phantom Step': 'after the covenant relic', 'Judgment Cross': 'after the covenant relic', 'The Sundered Chains': 'after Chapter I', Hook: 'after Chapter I', 'Bearing Wings': 'lent in Chapter XIV' };
  const row = ([name, how, says, ok, group, why]: Technique): MoveRow => ({ name, how: caps(how, controlOf), says, ok, why: why ?? WHY[name] ?? (group === 'form' ? `level ${MANTLE_LV}` : 'not yet learned') });
  const of = (g: MoveGroupId) => rows.filter((r) => (r[4] ?? 'strikes') === g).map(row);
  const fin = FINISHERS.map((f): MoveRow => ({ name: f.name, how: f.level > 1 ? (s.level >= f.level ? `level ${f.level}${f.id === 'element' ? ', elemental weapon' : ''}` : null) : 'from the start', says: f.desc, ok: s.level >= f.level, why: `level ${f.level}${f.id === 'element' ? ', elemental weapon' : ''}` }));
  return {
    lead: h('p', { class: 'note' }, `Best combo, ${int(s.bestCombo ?? 0)} hits.`),
    groups: [{ title: 'Strikes', rows: of('strikes') }, { title: 'In the air', rows: of('air') }, { title: 'Dodge and parry', rows: of('guard') }, { title: 'Transformed', rows: of('form') }, { title: 'Finishers', rows: fin, fold: true, k: 'mv_finishers' }],
  };
}

function openBoard() {
  const layer: HTMLElement = h('div', { class: 'layer dim' }, h('div', { class: 'kcard', style: 'width:min(1100px,96vw)' },
    h('header', null, h('h2', null, 'Elior, character board'), btn('Close', () => popLayer(layer), 'btn', { 'data-autofocus': '', 'data-k': 'board_close' })),
    h('div', { class: 'in scroll' }, h('img', { src: eliorBoard, alt: 'Elior, a Black swordsman with white hair and beard, navy and gold armor, chain attacks, and his Shadow Mantle transformation.', style: 'display:block;width:100%;height:auto' }))));
  document.getElementById('ui')!.appendChild(layer);
  pushLayer({ el: layer, onBack: () => popLayer(layer) });
}

export const ELIOR: HeroDef = {
  id: 'elior', name: 'Elior', pre: '',
  title: () => titleOf(G.save),
  self: () => G.save,
  numbers: () => G.d,
  withStat: (k: StatKey, n) => derive({ ...G.save, stats: { ...G.save.stats, [k]: G.save.stats[k] + n } }),
  spend: (k, n) => !!allocateStat(G.save, k, n),
  figures: ['Damage reduction', 'Critical chance', 'Critical damage', 'Attack speed', 'Move speed', 'Ability power', 'Echo damage', 'Echo health'],
  about: () => {
    const s = G.save, d = G.d;
    return [h('h3', null, 'The journey'),
      ['Covenant Energy', flag('relic_taken') ? int(d.maxCe) : 'Dormant'], ['Summon Capacity', `${d.echoSlots} Echoes at once`], ['Silver', int(s.silver)], ['Balm charges', `${s.balm} of ${s.balmMax}`],
      ['Echoes purified', int(s.echoes.length)], ['Inscriptions', int(s.lore.length)], ['Time played', span(s.playtime)], ['Cycle', s.ng ? `New Game+${s.ng > 1 ? ' ' + s.ng : ''}` : 'First journey'],
      h('p', null, 'Levels add health and equipment attack, with smaller attack gains after level 100. Offensive stats soften above 60; every point still helps. Ability and Echo bonuses add together. Life steal restores at most 4% of maximum health a second.')];
  },
  board: openBoard,
  slots: SLOTS,
  worn: () => G.save.equipment,
  withGear: (slot, uid) => derive({ ...G.save, equipment: { ...G.save.equipment, [slot]: uid } }),
  wear: (slot, uid) => { if (uid) G.save.equipment[slot] = uid; else if (slot === 'weapon') return false; else delete G.save.equipment[slot]; return true; },
  keeps: 'weapon' as Slot,
  trees: TREES,
  nodes: NODES,
  rank: (id) => skillRank(G.save, id),
  can: (id) => canLearn(G.save, id),
  learn: (id, n) => Number(learnRanks(G.save, id, n)),
  withRank: (id, n) => derive({ ...G.save, skills: { ...G.save.skills, [id]: skillRank(G.save, id) + n } }),
  abilities: {
    slots: () => { unlockCombatSkills(G.save); return [0, 1, 2].map((i) => G.save.equippedSkills[i] ?? null); },
    list: () => Object.values(ABILITIES).map((a) => {
      const node = SKILLS.find((n) => n.grants === a.id), level = COMBAT_UNLOCKS[a.id];
      return { ...a, icon: () => abilityIcon(a.id, a.icon), open: G.save.abilities.includes(a.id), why: level ? `with the relic, at level ${level}` : node ? `learn ${node.name}, ${TREES.find((t) => t.id === node.tree)!.name}` : 'in the temple, Chapter I' };
    }),
    put: (id, slot) => { if (equipAbility(G.save, id as AbilityId | null, slot)) G.world.autosave(true); },
    supers: () => ({
      on: G.save.equippedSuper ?? 'rally',
      list: Object.entries(SUPER_MOVES).map(([id, d]) => ({ id, name: d.name, icon: d.icon, desc: d.desc, open: !!G.save.flags.relic_taken, why: 'after the covenant relic' })),
      put: (id) => { G.save.equippedSuper = id as keyof typeof SUPER_MOVES; G.world.autosave(true); },
    }),
  },
  moves,
  changed: (worn) => {
    const s = G.save, before = G.d.maxHp;
    G.d = derive(s);
    // Health won by a point is health he has; a piece put on and off again must not heal him.
    s.hp = Math.min(G.d.maxHp, s.hp + (worn ? 0 : Math.max(0, G.d.maxHp - before)));
    G.world.player.styleKey = '';
    G.world.player.refreshLook();
    for (const e of G.world.echoes) e.refreshStats();
    G.world.autosave(true);
  },
};
