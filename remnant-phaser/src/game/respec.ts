// Learning anew: any altar gives a hero's skill points back, for nothing and as often as he likes (and his stat points,
// separately), and points left over once a tree is full go into four small capped lines (the shared HONE_IDS, state.ts).
// The rules only; respecMenu.ts is what the altar and the skill pages show.
import { SKILLS, STAT_KEYS, ABILITIES, type AbilityId, type StatKey } from '../../../remnant/src/game/data';
import { HONE_IDS, HONE_MAX, honed, type HoneId, type Honed } from '../../../remnant/src/game/state';
import { ARCHER_NODES } from './archer';
import { KIT_NODES, KIT_NAME } from './heroKit';
import type { PlayableHero } from './style';
import type { PhaserSave } from './save';

/** Where a hero's points live: Elior's are the save's own, the others' are theirs. */
export interface Points { level: number; statPoints: number; skillPoints: number; stats: Record<StatKey, number>; skills: Record<string, number>; honed?: Honed }
interface Node { id: string; ranks: number; cost: number }
export const HERO_NAME: Record<PlayableHero, string> = { elior: 'Elior', tirzah: 'Tirzah', ...KIT_NAME };
/** Every stat begins here; what is above it was put there with points. */
const STAT_BASE = 5;

/** His points, or null for a hero not begun (Uri's and Barak's kits are made when they are first used). */
export const pointsOf = (s: PhaserSave, hero: PlayableHero): Points | null => (hero === 'elior' ? s : hero === 'tirzah' ? s.archer ?? null : s.kits?.[hero] ?? null);
const NODES: Record<PlayableHero, Node[]> = { elior: SKILLS, tirzah: ARCHER_NODES, uri: KIT_NODES.filter((n) => n.hero === 'uri'), barak: KIT_NODES.filter((n) => n.hero === 'barak') };

const rankIn = (p: Points, n: Node) => Math.min(n.ranks, Math.max(0, Math.floor(Number(p.skills[n.id]) || 0)));
/** Points in his tree, and what a full one takes. */
export const treeSpent = (p: Points, hero: PlayableHero) => NODES[hero].reduce((t, n) => t + rankIn(p, n) * n.cost, 0);
export const treeCost = (hero: PlayableHero) => NODES[hero].reduce((t, n) => t + n.ranks * n.cost, 0);
export const treeFull = (p: Points, hero: PlayableHero) => NODES[hero].every((n) => rankIn(p, n) >= n.ranks);
export const honeSpent = (p: Points) => HONE_IDS.reduce((t, id) => t + honed(p.honed, id), 0);
/** What a reset would give back. */
export const skillsBack = (p: Points, hero: PlayableHero) => treeSpent(p, hero) + honeSpent(p);
export const statsBack = (p: Points) => STAT_KEYS.reduce((t, k) => t + Math.max(0, Math.floor(Number(p.stats[k]) || 0) - STAT_BASE), 0);

/** The first Phaser saves were given these three (save.ts earlyLoadout), so that Shield of Faith was never the tree's to
 * take. They stand together, though not always first: what the relic teaches is added before them. */
const EARLY = 'sword_word,trumpet,shield_faith';
/** The abilities his tree taught him: they go with it until they are learned again. */
export function treeAbilities(s: PhaserSave): AbilityId[] {
  const early = !!s.flags.shield_given || s.abilities.join().includes(EARLY);
  return SKILLS.filter((n) => n.grants && (s.skills[n.id] ?? 0) > 0 && s.abilities.includes(n.grants) && !(early && n.grants === 'shield_faith')).map((n) => n.grants!);
}

/** Every skill point back, the tree and its lines cleared, and what hung on them undone. Returns the points. */
export function resetSkills(s: PhaserSave, hero: PlayableHero) {
  const p = pointsOf(s, hero);
  if (!p) return 0;
  const back = skillsBack(p, hero);
  if (hero === 'elior') {
    const gone = treeAbilities(s);
    s.abilities = s.abilities.filter((id) => !gone.includes(id));
    s.equippedSkills = s.equippedSkills.map((id) => (id && gone.includes(id) ? null : id));
    // Steadfast's Balm charge.
    if (s.skills.g_balm) { s.balmMax = Math.max(1, s.balmMax - 1); s.balm = Math.min(s.balm, s.balmMax); }
    // The Warden's Mantle let him raise a Commander.
    if (s.skills.c_warden) for (const e of s.echoes) e.commander = false;
  }
  p.skills = {};
  delete p.honed;
  p.skillPoints += back;
  return back;
}
/** Every stat point back, each stat to where it began. */
export function resetStats(s: PhaserSave, hero: PlayableHero) {
  const p = pointsOf(s, hero);
  if (!p) return 0;
  const back = statsBack(p);
  for (const k of STAT_KEYS) p.stats[k] = Math.min(p.stats[k], STAT_BASE);
  p.statPoints += back;
  return back;
}
export const abilityNames = (ids: AbilityId[]) => ids.map((id) => ABILITIES[id].name).join(', ');

/** Put points into a line past a full tree. Returns the steps taken. */
export function hone(p: Points, hero: PlayableHero, id: HoneId, requested = 1) {
  if (!HONE_IDS.includes(id) || !treeFull(p, hero)) return 0;
  const n = Math.max(0, Math.min(Math.floor(requested), HONE_MAX - honed(p.honed, id), Math.floor(p.skillPoints)));
  if (!n) return 0;
  (p.honed ??= {})[id] = honed(p.honed, id) + n;
  p.skillPoints -= n;
  return n;
}
