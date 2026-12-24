// The Horde (POLISH_PLAN §13): a top-down survival mode in endless stages. This file is its data: the places a
// stage can be, the foes drawn from the original's sprite sheets, and the upgrades a level-up offers.

export type HeroId = 'elior' | 'tirzah' | 'uri' | 'barak';
/** The order the switch brings them in. */
export const HEROES: HeroId[] = ['elior', 'tirzah', 'uri', 'barak'];

export type LandId = 'ashen' | 'shinar' | 'valley' | 'hunt' | 'plague' | 'cinders' | 'graves' | 'mire' | 'pit';
/** What a land does of itself, from the second stage on (dangers.ts). */
export type DangerId = 'cinders' | 'bricks' | 'devil' | 'ice' | 'spores' | 'slag' | 'graves' | 'water' | 'ring';

/** A stage's ground: colours for the generated terrain, the foes that live there, and the monarch at its end. */
export interface Biome {
  id: LandId;
  name: string;
  /** Base, light speckle, dark speckle, crack/vein colour. */
  ground: [string, string, string, string];
  decor: ('rock' | 'bones' | 'shrub' | 'pillar' | 'ember' | 'crystal' | 'pool')[];
  foes: string[];
  boss: BossId;
  music: string;
  /** Ember gusts, ash, snow or spores drifting over the ground. */
  motes: number;
  /** The dark that closes in at the rim of the view and how deep it is, and the colour its lamps and fires burn. */
  dark: number; deep: number; light: number;
  /** What the land does of itself, and that in a few words (the road's card). */
  danger: DangerId; says: string;
}
export type BossId = 'beast_monarch' | 'plague_monarch' | 'cinder_monarch';

export const BIOMES: Biome[] = [
  { id: 'ashen', name: 'The Ashen Fields', ground: ['#3a3430', '#5a5049', '#2a2522', '#ff7a2a'], decor: ['rock', 'bones', 'ember', 'shrub'], foes: ['husk', 'hound', 'sentinel', 'archer', 'knight'], boss: 'beast_monarch', music: 'village', motes: 0xffa060, dark: 0x1a1210, deep: 0.62, light: 0xff9a4a, danger: 'cinders', says: 'cinders fall from the sky' },
  { id: 'shinar', name: 'The Plain of Shinar', ground: ['#6b5638', '#8a7350', '#4f3f28', '#c9a25a'], decor: ['pillar', 'rock', 'bones'], foes: ['soldier', 'brute', 'priest', 'scribe', 'bulwark'], boss: 'cinder_monarch', music: 'shinar', motes: 0xe8d2a0, dark: 0x20180c, deep: 0.6, light: 0xffd070, danger: 'bricks', says: 'towers of brick come down' },
  { id: 'valley', name: 'The Valley of Bones', ground: ['#4a4538', '#6c6552', '#332f26', '#b9b08e'], decor: ['bones', 'rock', 'pillar'], foes: ['drone', 'soldier', 'hound', 'wisp', 'knight'], boss: 'plague_monarch', music: 'valley', motes: 0xd8d0b0, dark: 0x16140e, deep: 0.64, light: 0xf6ecd0, danger: 'devil', says: 'a dust devil wanders' },
  { id: 'hunt', name: 'The Frozen Wood', ground: ['#4c5a66', '#7d8d99', '#33404a', '#bfe2ff'], decor: ['shrub', 'rock', 'crystal'], foes: ['hound', 'lion', 'archer', 'sentinel', 'brute'], boss: 'beast_monarch', music: 'hunt', motes: 0xeaf6ff, dark: 0x0c1420, deep: 0.66, light: 0x8fd0ff, danger: 'ice', says: 'the ice breaks' },
  { id: 'plague', name: 'The Blighted Marsh', ground: ['#34402a', '#4f5e38', '#232c1c', '#9ed15a'], decor: ['pool', 'shrub', 'bones'], foes: ['vessel', 'wisp', 'drone', 'husk', 'bulwark'], boss: 'plague_monarch', music: 'plague', motes: 0xb8ff7a, dark: 0x0e160a, deep: 0.66, light: 0xb0f060, danger: 'spores', says: 'pools of spores burst' },
  { id: 'cinders', name: 'The Foundry Waste', ground: ['#2e2624', '#4a3b35', '#1c1716', '#ff5a1f'], decor: ['ember', 'rock', 'pillar', 'crystal'], foes: ['lion', 'priest', 'knight', 'brute', 'soldier'], boss: 'cinder_monarch', music: 'cinders', motes: 0xff8040, dark: 0x160a08, deep: 0.62, light: 0xff6034, danger: 'slag', says: 'fire runs through the ground' },
  // Three lands of the CC0 foes (foes-gothic): stages 7 to 9, then round again.
  { id: 'graves', name: 'The Restless Graves', ground: ['#2a2431', '#463c52', '#1b1622', '#9b7cff'], decor: ['bones', 'rock', 'pillar'], foes: ['skeleton', 'wraith', 'hellcat', 'lantern', 'ghoul'], boss: 'beast_monarch', music: 'valley', motes: 0xb89cff, dark: 0x100c1a, deep: 0.68, light: 0xb48cff, danger: 'graves', says: 'the graves open' },
  { id: 'mire', name: 'The Drowned Mire', ground: ['#24322b', '#3a4d40', '#17211b', '#6fd38a'], decor: ['pool', 'shrub', 'bones'], foes: ['spider', 'swampthing', 'bogghost', 'wolf', 'hellhound'], boss: 'plague_monarch', music: 'plague', motes: 0x9effc0, dark: 0x0a1512, deep: 0.68, light: 0x90ffc8, danger: 'water', says: 'the water rises' },
  { id: 'pit', name: 'The Burning Pit', ground: ['#2b1d1c', '#4a2c26', '#1a1110', '#ff6a2a'], decor: ['ember', 'rock', 'crystal'], foes: ['hellhound', 'fireskull', 'wizard', 'hellbeast', 'nightmare'], boss: 'cinder_monarch', music: 'cinders', motes: 0xff7a3a, dark: 0x180806, deep: 0.66, light: 0xff7a2a, danger: 'ring', says: 'rings of fire spread' },
];

export const BOSS_NAMES: Record<BossId, [string, string]> = {
  beast_monarch: ['VARKHOS', 'Crown of the Hunt'],
  plague_monarch: ['MORVANE', 'Crown of Pestilence'],
  cinder_monarch: ['AZKAR', 'Crown of Cinders'],
};

/**
 * Each monarch's health, times the stage's. Measured so a fight lasts about as long as when the three shared one: the
 * two that stand to cast are easier to reach than the one that bounds away, and every one takes more while it is spent.
 */
export const BOSS_HP: Record<BossId, number> = { beast_monarch: 210, plague_monarch: 235, cinder_monarch: 235 };

/** How a foe moves: straight at the hero, heavy and slow, keeping its distance to shoot, lunging, or drifting. */
export type FoeMode = 'chase' | 'tank' | 'ranged' | 'lunge' | 'drift';
export interface FoeKind { sheet: string; row: number; ox: number; oy: number; hp: number; speed: number; dmg: number; xp: number; scale: number; mode: FoeMode; r: number; mass: number;
  /** The sheet's cell size (96 unless the sheet says otherwise). */
  cell?: number }

/** The original's sheets (render/creatureSprites.ts): four keyframes a row (ready, stride, wind-up, strike). */
const K = (sheet: string, row: number, ox: number, hp: number, speed: number, dmg: number, xp: number, mode: FoeMode, scale = 0.72, r = 9, mass = 1): FoeKind =>
  ({ sheet, row, ox, oy: 88, hp, speed, dmg, xp, scale, mode, r, mass });
/** The CC0 sheet: centred in 96 px cells, feet on 88. */
const G = (row: number, hp: number, speed: number, dmg: number, xp: number, mode: FoeMode, scale: number, r = 9, mass = 1): FoeKind =>
  ({ sheet: 'foes-gothic', row, ox: 48, oy: 88, hp, speed, dmg, xp, scale, mode, r, mass });
export const FOES: Record<string, FoeKind> = {
  husk: K('foes-ashen', 0, 38, 9, 33, 6, 1, 'chase'),
  sentinel: K('foes-ashen', 1, 32, 26, 26, 9, 2, 'tank', 0.8, 10, 2),
  archer: K('foes-ashen', 2, 35, 11, 30, 7, 2, 'ranged'),
  knight: K('foes-ashen', 3, 37, 40, 24, 11, 3, 'tank', 0.84, 11, 3),
  brute: K('foes-shinar', 0, 31, 60, 22, 14, 4, 'tank', 0.92, 13, 4),
  bulwark: K('foes-shinar', 1, 42, 80, 18, 12, 4, 'tank', 0.9, 13, 6),
  priest: K('foes-shinar', 2, 28, 14, 28, 9, 2, 'ranged'),
  scribe: K('foes-shinar', 3, 30, 12, 30, 8, 2, 'ranged'),
  hound: K('foes-beasts', 0, 47, 10, 46, 7, 1, 'lunge', 0.8),
  lion: K('foes-beasts', 1, 36, 30, 40, 12, 3, 'lunge', 0.86, 11, 2),
  drone: K('foes-beasts', 2, 41, 6, 52, 5, 1, 'drift', 0.66, 8),
  soldier: K('foes-beasts', 3, 29, 16, 36, 8, 2, 'chase', 0.74),
  wisp: K('foes-veil', 0, 36, 8, 38, 6, 1, 'drift', 0.68, 8),
  vessel: K('foes-veil', 1, 33, 22, 30, 10, 2, 'chase', 0.76, 10, 2),
  // The CC0 packs (art/incoming/cc0, built by art/tools/cc0.py): their sprites are drawn small, so they scale up more.
  skeleton: G(0, 9, 30, 6, 1, 'chase', 1.1),
  hellcat: G(1, 14, 44, 8, 2, 'lunge', 0.95, 10),
  lantern: G(2, 10, 30, 7, 2, 'drift', 0.9, 9),
  wraith: G(3, 12, 34, 8, 2, 'drift', 1.1, 9),
  hellhound: G(4, 11, 48, 8, 2, 'lunge', 1.25, 10),
  hellbeast: G(5, 50, 22, 13, 4, 'tank', 0.95, 13, 4),
  wizard: G(6, 14, 26, 9, 2, 'ranged', 0.9),
  ghoul: G(7, 16, 32, 9, 2, 'chase', 0.95),
  spider: G(8, 8, 46, 6, 1, 'chase', 0.9, 9),
  swampthing: G(9, 30, 24, 11, 3, 'tank', 1.25, 11, 3),
  bogghost: G(10, 8, 38, 6, 1, 'drift', 1.2, 8),
  wolf: G(11, 12, 50, 8, 2, 'lunge', 1.15, 10),
  nightmare: { ...G(0, 70, 44, 15, 5, 'lunge', 0.75, 14, 5), sheet: 'foes-gothic-big', ox: 80, oy: 150, cell: 160 },
  fireskull: { ...G(1, 10, 40, 9, 2, 'drift', 0.5, 9), sheet: 'foes-gothic-big', ox: 80, oy: 150, cell: 160 },
};
export const FOE_SHEETS = ['foes-ashen', 'foes-shinar', 'foes-beasts', 'foes-veil'];

/** The auto-weapons a level-up can add: one each hero starts with, and the shared relics. */
export type WeaponId = 'blade' | 'bow' | 'flame' | 'spark' | 'seraphs' | 'pillar' | 'lion' | 'chains' | 'hallowed' | 'crescent' | 'frost';
export interface WeaponDef { id: WeaponId; name: string; desc: string; hero?: HeroId; levels: string[] }
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  blade: { id: 'blade', name: 'Covenant Blade', hero: 'elior', desc: 'Elior cuts a wide arc toward the nearest foe.', levels: ['+25% damage', 'Wider arc', '+25% damage', 'A second, backhand cut', 'A third, heavier cut'] },
  bow: { id: 'bow', name: 'Dawn Bow', hero: 'tirzah', desc: 'Tirzah looses arrows at the nearest foes.', levels: ['+1 arrow', 'Arrows pierce one more', '+25% damage', '+1 arrow', 'Arrows split on a kill'] },
  flame: { id: 'flame', name: 'Hand of Flame', hero: 'uri', desc: 'Uri hurls fire at the nearest foes; it bursts where it lands.', levels: ['+1 fireball', '+25% damage', 'Wider burst', '+1 fireball', 'Leaves the ground burning'] },
  spark: { id: 'spark', name: 'Chain Lightning', hero: 'barak', desc: 'Barak\'s lightning leaps from the nearest foe to the next.', levels: ['+1 leap', '+25% damage', 'A second bolt', '+2 leaps', 'Stuns what it strikes'] },
  seraphs: { id: 'seraphs', name: 'Ring of Light', desc: 'Orbs of light circle you and burn what they touch.', levels: ['+1 orb', '+25% damage', '+1 orb', 'Faster orbit', '+1 orb'] },
  pillar: { id: 'pillar', name: 'Pillar of Fire', desc: 'Fire falls on a foe nearby.', levels: ['+1 pillar', 'Wider flame', '+30% damage', '+1 pillar', 'Falls twice as often'] },
  lion: { id: 'lion', name: 'Roar of the Lion', desc: 'A lion of fire bursts from you and throws the horde back.', levels: ['Wider roar', '+30% damage', 'Roars more often', 'Burns the ground', '+40% damage'] },
  chains: { id: 'chains', name: 'Chains of Judgment', desc: 'A golden chain leaps from foe to foe.', levels: ['+2 links', '+25% damage', '+2 links', 'Binds (slows) the struck', 'Two chains at once'] },
  hallowed: { id: 'hallowed', name: 'Hallowed Ground', desc: 'The ground around you sears the horde.', levels: ['Wider ground', '+30% damage', 'Slows the horde', 'Wider ground', '+40% damage'] },
  crescent: { id: 'crescent', name: 'Crescent of Light', desc: 'A crescent flies out and back through the horde.', levels: ['+1 crescent', '+25% damage', 'Larger', '+1 crescent', 'Faster, and 30% stronger'] },
  frost: { id: 'frost', name: 'Crown of Frost', desc: 'Ice bursts around you, slowing all it touches.', levels: ['Wider burst', '+30% damage', 'Holds foes still', 'Bursts more often', '+40% damage'] },
};
// The Crescent of Light is no longer offered: nothing crescent-shaped flies from the heroes (the owner's call).
export const RELICS: WeaponId[] = ['seraphs', 'pillar', 'lion', 'chains', 'hallowed', 'frost'];
/** Relic slots beside each hero's own weapon. */
export const RELIC_SLOTS = 4;

export type PassiveId = 'might' | 'swift' | 'haste' | 'reach' | 'vigor' | 'renewal' | 'magnet' | 'fortune' | 'precision' | 'plenty' | 'armor';
export const PASSIVES: Record<PassiveId, { name: string; desc: string; max: number }> = {
  might: { name: 'Might', desc: '+12% damage', max: 5 },
  swift: { name: 'Swift Feet', desc: '+8% movement', max: 5 },
  haste: { name: 'Haste', desc: 'Weapons and skills 8% faster', max: 5 },
  reach: { name: 'Reach', desc: '+12% area', max: 5 },
  vigor: { name: 'Vigor', desc: '+20% health, and healed', max: 5 },
  renewal: { name: 'Renewal', desc: 'Recover 0.5% health a second', max: 5 },
  magnet: { name: 'Gathering', desc: 'Gather gems from 40% farther', max: 5 },
  fortune: { name: 'Fortune', desc: '+15% XP and silver', max: 5 },
  precision: { name: 'Precision', desc: '+6% critical chance', max: 5 },
  plenty: { name: 'Plenty', desc: '+1 arrow, orb, fireball and leap', max: 2 },
  armor: { name: 'Bulwark', desc: '8% less damage taken', max: 5 },
};

/**
 * Evolutions: a weapon at its last level, carried with its partner passive, evolves at the next chest or fallen
 * monarch into a stronger form of itself.
 */
export const EVOLUTIONS: Record<WeaponId, { with: PassiveId; name: string; desc: string; verse?: string }> = {
  blade: { with: 'might', name: 'Sword of the Spirit', desc: 'Every third cut lands heavier still, a heavy cut sweeps behind him, and the Phantom chain comes every other cut', verse: '“the sword of the Spirit, which is the word of God” · Ephesians 6:17 (KJV)' },
  bow: { with: 'precision', name: 'Bow of the Dawn', desc: 'Two more arrows; every arrow pierces all and splits on a kill' },
  flame: { with: 'reach', name: 'Fire of the Altar', desc: 'One more fireball; every burst is wider and leaves the ground burning' },
  spark: { with: 'swift', name: 'Lightning of the LORD', desc: 'Three bolts twice as often, each leaping farther and stunning', verse: '“Cast forth lightning, and scatter them” · Psalm 144:6 (KJV)' },
  seraphs: { with: 'vigor', name: 'Halo of Seraphs', desc: 'Eight orbs in two rings turning both ways, at double strength' },
  pillar: { with: 'haste', name: 'Storm of Pillars', desc: 'Four strikes every second' },
  lion: { with: 'armor', name: 'Pride of the Lion', desc: 'Roars twice as often, and each roar heals' },
  chains: { with: 'magnet', name: 'Judgment Unbound', desc: 'Two chains twice as often, nine links each, binding all they strike' },
  hallowed: { with: 'renewal', name: 'Holy Ground', desc: 'Half again as wide, double the burn, and it heals while foes stand in it' },
  crescent: { with: 'swift', name: 'Crescent Moon', desc: 'Two more crescents, larger and faster' },
  frost: { with: 'plenty', name: 'Crown of Winter', desc: 'Every few seconds the whole field freezes' },
};

/** Seconds of horde before the stage's monarch arrives. */
export const stageTime = (stage: number) => Math.min(120, 70 + stage * 6);
/** Foe health and damage rise by stage: steady at first, then steeper, with no ceiling. */
export const stageHp = (stage: number) => Math.pow(1.32, stage - 1) * (1 + Math.max(0, stage - 6) * 0.15);
export const stageDmg = (stage: number) => Math.pow(1.14, stage - 1);
