// The shared catalog is the source of truth for Elior's names, costs and cooldowns.
// Effects run through the classic layer on the Phaser world's simulation clock.
// Tirzah's six abilities exist only in this build: their catalog is below, and
// their effects are in archerKit.ts.
import { ABILITIES, type AbilityId } from '../../../remnant/src/game/data';

// In this build the Armor of Light sears what each blow touches; no wave rides a swing (POLISH_PLAN §17).
ABILITIES.armor_light.desc = 'Transform for 12s: take 40% less damage, and every blow that lands sears with light (+40%).';
import { ARROW_LEVELS, type PhaserSave, type ArrowType } from './save';
import type { WorldApi } from './types';
import { archerLevel } from './archer';
import type { PlayableHero } from './style';

export type SkillId = AbilityId;
export type ArcherSkillId = 'deliverance' | 'jonathan' | 'mark' | 'rain' | 'watchman' | 'quiver';
export type UriSkillId = 'uri_pillar' | 'uri_ring' | 'uri_storm';
export const STORM_IDS = ['piercing_current', 'thunderclap', 'forked_spear'] as const;
export type StormSkill = typeof STORM_IDS[number];
export const isStormSkill = (id: unknown): id is StormSkill => STORM_IDS.some(skill => skill === id);
/** What a transformed hero has on his three buttons in place of his own (effects in formArts.ts). */
export type FormSkillId = 'form_thorns' | 'form_shades' | 'form_shelter' | 'form_feathers' | 'form_daybreak' | 'form_dayspring' | 'form_serpent' | 'form_furnace' | 'form_wall' | 'form_claws' | 'form_voice' | 'form_cage';
export type AnySkillId = FormSkillId | StormSkill | SkillId | ArcherSkillId | UriSkillId;
export interface SkillDef { id: AnySkillId; name: string; short: string; cost: number; cd: number; color: number; desc: string; icon: string; verse?: string }
const STYLE: Record<SkillId, [string, number]> = {
  sword_word: ['WORD', 0xffd27a], trumpet: ['HORN', 0xfff1c4], shield_faith: ['SHIELD', 0x9fd8ff],
  lion: ['LION', 0xffb347], still_waters: ['WATERS', 0x9fd8ff], pillar_fire: ['FIRE', 0xffcf6b],
  chains: ['BREAK', 0xddcfb0], armor_light: ['ARMOR', 0xffe6a8], chain_snare: ['SNARE', 0xddcfb0],
  blink_strike: ['RIFT', 0xad9aff], mending_light: ['MEND', 0x9de6bb], frost_ring: ['WINTER', 0xa0deff],
};
/** Tirzah's abilities, each unlocked at one of her levels. */
export const ARCHER: Record<ArcherSkillId, SkillDef & { level: number }> = {
  deliverance: { id: 'deliverance', name: 'Arrow of Deliverance', short: 'DELIVER', cost: 30, cd: 6, color: 0xffb35c, icon: 'arc', level: 1,
    desc: 'One blazing arrow that pierces the whole line, knocks foes down and breaks guards.',
    verse: '"...The arrow of the LORD\'S deliverance, and the arrow of deliverance from Syria..." — 2 Kings 13:17 (KJV)' },
  jonathan: { id: 'jonathan', name: "Jonathan's Volley", short: 'VOLLEY', cost: 28, cd: 8, color: 0xa6efdc, icon: 'dagger', level: 6,
    desc: 'Three arrows plant in the ground past the foes, then burst back toward her, striking them from behind.',
    verse: '"And I will shoot three arrows on the side thereof, as though I shot at a mark." — 1 Samuel 20:20 (KJV)' },
  mark: { id: 'mark', name: "Hunter's Mark", short: 'MARK', cost: 20, cd: 12, color: 0xff8a6a, icon: 'horn', level: 10,
    desc: 'Mark a foe for 8 s: her arrows curve toward it, it takes a quarter more from her, and the Echoes turn on it.' },
  rain: { id: 'rain', name: 'Rain of Arrows', short: 'RAIN', cost: 35, cd: 10, color: 0x9fd8ff, icon: 'pillar', level: 16,
    desc: 'A rain of arrows falls over the ground ahead for 2.5 s.' },
  watchman: { id: 'watchman', name: "Watchman's Eye", short: 'EYE', cost: 30, cd: 20, color: 0xfff1c4, icon: 'shield', level: 22,
    desc: 'Time slows around her for 2 s, weak points glow, and her next three shots are precision hits.',
    verse: '"So thou, O son of man, I have set thee a watchman unto the house of Israel..." — Ezekiel 33:7 (KJV)' },
  quiver: { id: 'quiver', name: 'Quiver of the Mighty', short: 'QUIVER', cost: 40, cd: 24, color: 0xffd27a, icon: 'lion', level: 30,
    desc: 'For 10 s every shot splits into three.',
    verse: '"As arrows are in the hand of a mighty man; so are children of the youth." — Psalm 127:4 (KJV)' },
};
export const ARCHER_IDS = Object.keys(ARCHER) as ArcherSkillId[];
/** Uri's three abilities, always on his three buttons, each opening at one of his levels (effects in uriKit.ts). */
export const URI_SKILLS: Record<UriSkillId, SkillDef & { level: number }> = {
  uri_pillar: { id: 'uri_pillar', name: 'Pillar of Flame', short: 'PILLAR', cost: 22, cd: 5, color: 0xff8a3a, icon: 'pillar', level: 1,
    desc: 'A pillar of fire stands up under the nearest foe, throws it into the air and leaves the ground burning.' },
  uri_ring: { id: 'uri_ring', name: 'Ring of Fire', short: 'RING', cost: 30, cd: 9, color: 0xffb35c, icon: 'shield', level: 5,
    desc: 'Fire bursts out of him in a ring: it burns and throws back every foe near him, and the ground around him takes fire.' },
  uri_storm: { id: 'uri_storm', name: 'Firestorm', short: 'STORM', cost: 40, cd: 16, color: 0xffd27a, icon: 'arc', level: 10,
    desc: 'For three seconds fire falls from above on the foes around him, each fall finding its own mark.' },
};
export const URI_SKILL_IDS = Object.keys(URI_SKILLS) as UriSkillId[];
export const uriSkillOpen = (s: PhaserSave, id: UriSkillId) => (s.uri?.level ?? 1) >= URI_SKILLS[id].level;
/** Three for each hero, his while the second or the third form lasts, and greater in the third. */
export const FORM_SKILLS: Record<FormSkillId, SkillDef & { row: number; third: string }> = {
  form_thorns: { id: 'form_thorns', row: 0, name: 'Thorns of Shadow', short: 'THORNS', cost: 24, cd: 6, color: 0xb45cff, icon: 'pillar', desc: 'A thorn of shadow bursts from the ground under every foe near him and throws it into the air.', third: 'a second row follows the first' },
  form_shades: { id: 'form_shades', row: 1, name: 'Six Shades', short: 'SHADES', cost: 28, cd: 8, color: 0xb45cff, icon: 'arc', desc: 'Shades of himself cut one foe from every side, the last cut the heaviest.', third: 'nine cuts, and they reach what stands beside it' },
  form_shelter: { id: 'form_shelter', row: 2, name: 'Shadow of His Wings', short: 'WINGS', cost: 32, cd: 14, color: 0xb45cff, icon: 'shield', desc: 'Wings close round him: nothing reaches him, and shots die on them. Then they are thrown open on every foe near.', third: 'and he is healed a little', verse: '"Keep me as the apple of the eye, hide me under the shadow of thy wings," — Psalm 17:8 (KJV)' },
  form_feathers: { id: 'form_feathers', row: 0, name: 'Golden Feathers', short: 'FEATHERS', cost: 22, cd: 6, color: 0xffe6a8, icon: 'dagger', desc: 'Eight feathers of light spread from her and find the foes near her by themselves.', third: 'twelve' },
  form_daybreak: { id: 'form_daybreak', row: 1, name: 'Daybreak', short: 'DAYBREAK', cost: 28, cd: 8, color: 0xffe6a8, icon: 'pillar', desc: 'Shafts of morning light walk along the ground ahead of her as far as a wall.', third: 'they reach farther' },
  form_dayspring: { id: 'form_dayspring', row: 2, name: 'The Dayspring', short: 'DAYSPRING', cost: 34, cd: 14, color: 0xffe6a8, icon: 'shield', desc: 'A ring of dawn breaks round her: it throws foes back, puts out their shots and heals her a little.', third: 'it heals her more', verse: '"Hast thou commanded the morning since thy days; and caused the dayspring to know his place;" — Job 38:12 (KJV)' },
  form_serpent: { id: 'form_serpent', row: 0, name: 'Fiery Flying Serpent', short: 'SERPENT', cost: 24, cd: 7, color: 0xff8a3a, icon: 'arc', desc: 'A serpent of fire flies from foe to foe, through each and on to the next.', third: 'two of them', verse: '"...and his fruit shall be a fiery flying serpent." — Isaiah 14:29 (KJV)' },
  form_furnace: { id: 'form_furnace', row: 1, name: 'Mouth of the Furnace', short: 'FURNACE', cost: 30, cd: 9, color: 0xff8a3a, icon: 'horn', desc: 'A whirlpool of fire opens on the nearest foe, draws the rest in, then closes and bursts.', third: 'wider and harder' },
  form_wall: { id: 'form_wall', row: 2, name: 'A Wall of Fire', short: 'WALL', cost: 28, cd: 10, color: 0xff8a3a, icon: 'shield', desc: 'Two walls of fire leave him on either side, drive every foe before them and leave the ground burning.', third: 'the ground burns longer', verse: '"For I, saith the LORD, will be unto her a wall of fire round about..." — Zechariah 2:5 (KJV)' },
  form_claws: { id: 'form_claws', row: 0, name: 'Claws of the Storm', short: 'CLAWS', cost: 20, cd: 5, color: 0x87eaff, icon: 'arc', desc: 'Three sweeps of the claw fly from him in turn and pass through every foe ahead.', third: 'five' },
  form_voice: { id: 'form_voice', row: 1, name: 'Voice of Thunder', short: 'THUNDER', cost: 26, cd: 9, color: 0x87eaff, icon: 'horn', desc: 'He roars: foes ahead are thrown back and stunned, their guards broken, their shots put out.', third: 'it reaches farther and stuns longer', verse: '"The voice of thy thunder was in the heaven: the lightnings lightened the world: the earth trembled and shook." — Psalm 77:18 (KJV)' },
  form_cage: { id: 'form_cage', row: 2, name: 'Storm Cage', short: 'CAGE', cost: 34, cd: 14, color: 0x87eaff, icon: 'pillar', desc: 'Four posts of lightning stand up round him, and for three seconds arcs run between them through every foe inside.', third: 'four seconds' },
};
export const FORM_SKILLS_OF: Record<PlayableHero, readonly [FormSkillId, FormSkillId, FormSkillId]> = {
  elior: ['form_thorns', 'form_shades', 'form_shelter'], tirzah: ['form_feathers', 'form_daybreak', 'form_dayspring'],
  uri: ['form_serpent', 'form_furnace', 'form_wall'], barak: ['form_claws', 'form_voice', 'form_cage'],
};
export const isFormSkill = (id: unknown): id is FormSkillId => typeof id === 'string' && id in FORM_SKILLS;
/** The form the hero in play is in: 0 his own shape, 2 the second, 3 the third (the Player keeps it). */
export const inForm = { tier: 0 as 0 | 2 | 3 };
export const SKILLS = {
  ...(Object.keys(ABILITIES) as SkillId[]).reduce((out, id) => {
    out[id] = { ...ABILITIES[id], short: STYLE[id][0], color: STYLE[id][1] };
    return out;
  }, {} as Record<SkillId, SkillDef>),
  piercing_current: {id:'piercing_current', name:'Piercing Current', short:'THRUST', cost:16, cd:4, color:0x87eaff, icon:'arc', desc:'Gather lightning in one hand and rush through foes.'},
  thunderclap: {id:'thunderclap', name:'Thunderclap', short:'CLAP', cost:22, cd:7, color:0xf3d79a, icon:'horn', desc:'A concussive ring breaks guards on either side.'},
  forked_spear: {id:'forked_spear', name:'Forked Spear', short:'SPEAR', cost:26, cd:8, color:0xacbfff, icon:'pillar', desc:'Piercing lightning reaches along a narrow line.'},
  ...ARCHER,
  ...URI_SKILLS,
  ...FORM_SKILLS,
} as Record<AnySkillId, SkillDef>;
export const isArcherSkill = (id: AnySkillId | null | undefined): id is ArcherSkillId => !!id && id in ARCHER;
export const archerUnlocked = (s: PhaserSave, id: ArcherSkillId) => archerLevel(s) >= ARCHER[id].level;
/** Button positions are stable; the journey owns the ability in each position. While Tirzah fights, they are hers; transformed, the form's. */
export const SLOTS = [0, 1, 2] as const;
export const skillSlots = (s: PhaserSave): readonly (AnySkillId | null)[] => inForm.tier ? FORM_SKILLS_OF[s.playableHero ?? 'elior'] : s.playableHero === 'barak' ? STORM_IDS : s.playableHero === 'tirzah' ? (s.archerSkills ?? NONE) : s.playableHero === 'uri' ? URI_SKILL_IDS : s.equippedSkills;
const NONE = [null, null, null] as const;
/** Fill her empty slots with abilities she has just reached, in order, and add the arrow types her level has
 * opened to the quiver. Returns the arrow types just added, for a notice. */
export function syncArcher(s: PhaserSave) {
  const quiver = (s.quiver ??= ['standard']), fresh: ArrowType[] = [];
  for (const t of Object.keys(ARROW_LEVELS) as ArrowType[]) if (archerLevel(s) >= ARROW_LEVELS[t] && !quiver.includes(t)) { quiver.push(t); fresh.push(t); }
  const slots = (s.archerSkills ??= [null, null, null]);
  const known = new Set(s.archerKnown ?? []);
  for (const id of ARCHER_IDS) {
    if (!archerUnlocked(s, id) || known.has(id)) continue;
    known.add(id);
    const free = slots.indexOf(null);
    if (free >= 0 && !slots.includes(id)) slots[free] = id;
  }
  s.archerKnown = [...known];
  return fresh;
}
export function castSkill(w: WorldApi, id: SkillId) { w.castCovenant(id); }
