// Static game data: items, rarities, weapons, skills, Echo species, lore.
// Scripture is quoted from the King James Version.
import { num } from '../core/fmt';

export type Rarity = 0 | 1 | 2 | 3 | 4 | 5;
export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Covenant'];
export const RARITY_COLORS = ['#c9c3b8', '#8fc77a', '#6fa8ff', '#c48cff', '#ffae42', '#fff2c2'];

export type Slot = 'weapon' | 'helm' | 'armor' | 'gauntlets' | 'boots' | 'relic' | 'ring' | ArcherSlot;
export const SLOTS: Slot[] = ['weapon', 'helm', 'armor', 'gauntlets', 'boots', 'relic', 'ring'];
/** Tirzah's own set (the Phaser build): only she can wear these, and Elior's slots never take them. */
export type ArcherSlot = 'bow' | 'quiver' | 'dagger' | 'hood' | 'garb' | 'amulet' | 'charm';
export const ARCHER_SLOTS: ArcherSlot[] = ['bow', 'quiver', 'dagger', 'hood', 'garb', 'amulet', 'charm'];
export const SLOT_NAMES: Record<Slot, string> = {
  weapon: 'Weapon', helm: 'Helm', armor: 'Armor', gauntlets: 'Gauntlets', boots: 'Boots', relic: 'Relic', ring: 'Ring',
  bow: 'Bow', quiver: 'Quiver', dagger: 'Dagger', hood: 'Hood', garb: 'Garb', amulet: 'Amulet', charm: 'Charm',
};

export type StatKey = 'vit' | 'str' | 'agi' | 'end' | 'res' | 'wis';
export const STAT_KEYS: StatKey[] = ['vit', 'str', 'agi', 'end', 'res', 'wis'];
export const STAT_INFO: Record<StatKey, { name: string; desc: string }> = {
  vit: { name: 'Vitality', desc: 'Each point above 5 adds 24 health and +0.75% total health. Also amplifies armor health.' },
  str: { name: 'Strength', desc: '+5% Strength damage bonus per effective point, plus 1.5 base attack above 5. Strength bonus gains are 35% as large above 60.' },
  agi: { name: 'Agility', desc: '+1.2% attack speed, +0.5% critical chance and +0.4% critical damage per effective point. Gains soften above 60. Speed caps at ×3; critical chance at 75%.' },
  end: { name: 'Endurance', desc: 'More damage reduction and poise. Above 5: +8 health and +0.5% Echo health per point. Total damage reduction caps at 90%.' },
  res: { name: 'Resolve', desc: '+6% super charge per point. Also improves parries and critical damage. Above 5: +0.8% Echo damage per effective point, with smaller gains above 60.' },
  wis: { name: 'Wisdom', desc: '+12 energy, +3.5% ability power and +0.8% skill recharge per effective point. Damage and recharge gains soften above 60; ability bonuses add together.' },
};

/** Modifiers that items and skills can add. */
export type ModKey =
  | 'hp' | 'ce' | 'atk' | 'def' | 'crit' | 'critDmg' | 'aspd' | 'speed' | 'abil' | 'ceRegen'
  | 'echoDmg' | 'echoHp' | 'parry' | 'poise' | 'xp' | 'rally' | 'lifesteal'
  // Store curios' special effects (game/economy.ts).
  | 'barter' | 'salvage' | 'mantleGain' | 'parryHeal'
  | StatKey;

export const MOD_LABEL: Record<ModKey, (v: number) => string> = {
  hp: (v) => `+${num(v, 1)} Health`,
  ce: (v) => `+${num(v, 1)} Covenant Energy`,
  atk: (v) => `+${num(v, 1)} Attack`,
  def: (v) => `+${num(v, 1)} Defense`,
  crit: (v) => `+${num(v, 1)}% Critical chance`,
  critDmg: (v) => `+${num(v, 1)}% Critical damage`,
  aspd: (v) => `+${num(v, 1)}% Attack speed`,
  speed: (v) => `+${num(v, 1)}% Move speed`,
  abil: (v) => `+${num(v, 1)}% Ability power`,
  ceRegen: (v) => `+${num(v, 1)}% Energy regeneration`,
  echoDmg: (v) => `+${num(v, 1)}% Echo damage`,
  echoHp: (v) => `+${num(v, 1)}% Echo health`,
  parry: (v) => `+${num(v, 1)}% Parry window`,
  poise: (v) => `+${num(v, 1)} Poise`,
  xp: (v) => `+${num(v, 1)}% Experience`,
  rally: (v) => `+${num(v, 1)}% Rally charge`,
  lifesteal: (v) => `Heal ${num(v, 1)}% of damage dealt`,
  barter: (v) => `+${num(v, 1)}% better prices at the store`,
  salvage: (v) => `+${num(v, 1)}% salvage from selling and dismantling`,
  mantleGain: (v) => `+${num(v, 1)}% transformation gauge gain`,
  parryHeal: (v) => `Heal ${num(v, 1)}% of health on a perfect parry`,
  vit: (v) => `+${num(v, 1)} Vitality`,
  str: (v) => `+${num(v, 1)} Strength`,
  agi: (v) => `+${num(v, 1)} Agility`,
  end: (v) => `+${num(v, 1)} Endurance`,
  res: (v) => `+${num(v, 1)} Resolve`,
  wis: (v) => `+${num(v, 1)} Wisdom`,
};

export type WeaponFamily = 'blade' | 'spear' | 'greatsword';
export const FAMILY_NAMES: Record<WeaponFamily, string> = {
  blade: 'Covenant Blade', spear: "Watchman's Spear", greatsword: 'Judgment Greatsword',
};

export interface ItemBase {
  id: string;
  name: string;
  slot: Slot | 'material' | 'key' | 'consumable';
  rarity: Rarity;
  icon: string;
  desc: string;
  /** Flat stats at +0. */
  mods?: Partial<Record<ModKey, number>>;
  family?: WeaponFamily;
  /** Weapon element: fire, frost, storm, shadow, holy or blood. */
  element?: 'fire' | 'frost' | 'storm' | 'shadow' | 'holy' | 'blood';
  /** Visual tier on Elior (0..3). */
  look?: number;
  value: number;
  unique?: boolean;
  set?: 'vigil' | 'rift' | 'legion';
  lore?: string;
}

export const ITEMS: Record<string, ItemBase> = {
  // Remnant's Rest: forged only at the settlement's smithy.
  settlers_ward: {id:'settlers_ward',name:'Settler\'s Ward',slot:'ring',rarity:4,icon:'ring',unique:true,value:900,mods:{hp:150,def:10,res:2,echoHp:20},desc:'Hinge-iron from the Rest, bound around a sliver of covenant light. A charm against the cruelty of the road.'},
  rest_standard: {id:'rest_standard',name:'Standard of the Rest',slot:'relic',rarity:5,icon:'sigil',unique:true,value:2600,mods:{rally:30,echoDmg:25,echoHp:25,xp:10},desc:'The festival banner of Remnant\'s Rest, cut down to a standard you can carry. Every settler\'s name is stitched into its hem.'},
  great_horn_sarissa: {id:'great_horn_sarissa',name:'Great Horn Sarissa',slot:'weapon',family:'spear',rarity:5,icon:'spear',element:'storm',look:2,unique:true,value:4800,mods:{atk:235,crit:12,abil:30},desc:'A long spear cut from the broken great horn. Trophy of the Prince of Grecia, Chapter X.'},
  oath_of_the_four_winds: {id:'oath_of_the_four_winds',name:'Oath of the Four Winds',slot:'relic',rarity:5,icon:'crown',unique:true,value:3600,mods:{hp:340,def:20,echoDmg:40,ce:60},desc:'Whatever rises toward the four winds, there will be someone standing to meet it.'},
  hanans_lamp: {id:'hanans_lamp',name:'Hanan’s Deep Lamp',slot:'relic',rarity:5,icon:'lamp',unique:true,value:3000,mods:{ce:110,ceRegen:45,abil:35},desc:'Mara’s reward for bringing Hanan and his notes out of the Drowned Library.'},
  tidewalker_greaves: {id:'tidewalker_greaves',name:'Tidewalker Greaves',slot:'boots',rarity:4,icon:'boot',look:2,unique:true,value:2600,mods:{hp:160,speed:14,def:12},desc:'Hidden among the broken columns of the coast. They never slip on wet stone.'},
  // Chapter XI · The Gods of the Nations.
  idolbreaker: {id:'idolbreaker',name:'Idolbreaker',slot:'weapon',family:'greatsword',rarity:5,icon:'greatsword',element:'holy',look:2,unique:true,value:5600,mods:{atk:270,crit:10,poise:40,critDmg:30},desc:'Forged from the bronze of the fallen altars on the high places. Trophy of the Gods of the Nations, Chapter XI.'},
  oath_of_carmel: {id:'oath_of_carmel',name:'Oath of Carmel',slot:'relic',rarity:5,icon:'crown',unique:true,value:4200,mods:{hp:420,def:26,res:16,abil:30},desc:'How long halt ye between two opinions? Worn by one who did not.'},
  micaiahs_scroll: {id:'micaiahs_scroll',name:'Micaiah’s Scroll',slot:'relic',rarity:5,icon:'lamp',unique:true,value:3400,mods:{ce:130,ceRegen:50,xp:12},desc:'Mara’s reward for bringing Micaiah and his record down from the Valley of Hinnom.'},
  highplace_gauntlets: {id:'highplace_gauntlets',name:'Gauntlets of the High Places',slot:'gauntlets',rarity:4,icon:'glove',look:2,unique:true,value:3000,mods:{atk:60,crit:8,poise:20},desc:'Hidden in a grove where no altar was ever raised. They are heavier than they look.'},
  ashlar_mail: {id:'ashlar_mail',name:'Ashlar Mail',slot:'armor',rarity:4,icon:'armor',look:2,unique:true,value:3200,mods:{hp:380,def:28,res:14},desc:'Plates cut from a broken altar stone. Whatever stood on that stone, it does not stand now.'},
  // Chapter XII · The Time of Trouble.
  firmament_blade: {id:'firmament_blade',name:'Firmament Blade',slot:'weapon',family:'greatsword',rarity:5,icon:'greatsword',element:'holy',look:2,unique:true,value:6400,mods:{atk:310,crit:12,poise:44,critDmg:34},desc:'It shines without a fire to catch from. Trophy of the King of the North, Chapter XII.'},
  lot_of_the_end: {id:'lot_of_the_end',name:'Lot of the Last Days',slot:'relic',rarity:5,icon:'crown',unique:true,value:4800,mods:{hp:480,def:30,res:18,abil:34},desc:'A plain clay token with a name pressed into it. It is yours, and nobody can take it from you.'},
  shiras_copy: {id:'shiras_copy',name:'Shira’s Copy of the Names',slot:'relic',rarity:5,icon:'lamp',unique:true,value:3800,mods:{ce:150,ceRegen:56,xp:14},desc:'Mara’s reward for bringing Shira and her copy of the book home from the Field of the Sleepers.'},
  seas_gauntlets: {id:'seas_gauntlets',name:'Gauntlets Between the Seas',slot:'gauntlets',rarity:4,icon:'glove',look:2,unique:true,value:3300,mods:{atk:70,crit:9,poise:22},desc:'Left behind in an empty tent on the mountain. Salt from both seas has dried in the seams.'},
  linen_mantle: {id:'linen_mantle',name:'Mantle of Fine Linen',slot:'armor',rarity:4,icon:'armor',look:2,unique:true,value:3500,mods:{hp:420,def:30,res:16},desc:'White linen over plain mail. Dust does not seem to settle on it.'},
  // Chapter XIII · The Stones of Fire.
  fetterbreaker: {id:'fetterbreaker',name:'Fetterbreaker',slot:'weapon',family:'greatsword',rarity:5,icon:'greatsword',element:'fire',look:2,unique:true,value:7200,mods:{atk:350,crit:13,poise:50,critDmg:36},desc:'Beaten out of the fetters of the fairs, link by link. It has never held anyone. Trophy of the Prince of Tyrus, Chapter XIII.'},
  // Chapter XIV: the Day of Gog.
  salt_of_the_covenant: {id:'salt_of_the_covenant',name:'Salt of the Covenant',slot:'relic',rarity:5,icon:'lamp',unique:true,value:6400,mods:{hp:540,def:30,res:30,parry:10},desc:'A pinch of the marsh\'s last salt, kept in a leaf. Not everything was healed; some of it was left to keep a promise.'},
  hailstone_maul: {id:'hailstone_maul',name:'Hailstone Maul',slot:'weapon',family:'greatsword',rarity:5,icon:'greatsword',element:'frost',look:2,unique:true,value:7800,mods:{atk:380,crit:12,poise:60,critDmg:40},desc:'Forged from one of the stones that fell on the mountains of Israel. It is still cold. Elior did not throw it.'},
  bucklers_of_meshech: {id:'bucklers_of_meshech',name:'Bucklers of Meshech and Tubal',slot:'gauntlets',rarity:5,icon:'gauntlets',look:2,unique:true,value:5600,mods:{def:40,hp:420,parry:14,poise:30},desc:'Two princes carried these into the field and covered each other with them. They were burned with the rest, except these two.'},
  line_of_the_measurer: {id:'line_of_the_measurer',name:'The Measuring Line',slot:'weapon',family:'spear',rarity:5,icon:'spear',element:'holy',look:2,unique:true,value:8400,mods:{atk:400,crit:14,critDmg:44,speed:8},desc:'A line of flax wound on a reed, given at the threshold of the house. It measured the waters a thousand cubits at a time.'},
  leaf_for_medicine: {id:'leaf_for_medicine',name:'Leaf for Medicine',slot:'relic',rarity:5,icon:'lamp',unique:true,value:6000,mods:{hp:620,ceRegen:70,res:24,xp:18},desc:'One leaf from a tree by the river. It has not faded, and it will not.'},
  ashes_of_tyrus: {id:'ashes_of_tyrus',name:'Ashes of Tyrus',slot:'relic',rarity:5,icon:'crown',unique:true,value:5200,mods:{hp:540,def:34,res:20,abil:38},desc:'A pinch of grey ash in a plain clay seal. It was the richest man on earth. It weighs nothing.'},
  keziahs_tally: {id:'keziahs_tally',name:'Keziah’s Tally',slot:'relic',rarity:5,icon:'lamp',unique:true,value:4200,mods:{ce:170,ceRegen:62,xp:16},desc:'Mara’s reward for bringing Keziah home from the holds: every name she counted, and the ship each one sailed on.'},
  tarshish_greaves: {id:'tarshish_greaves',name:'Greaves of Tarshish',slot:'boots',rarity:4,icon:'boot',look:2,unique:true,value:3600,mods:{hp:240,speed:16,def:20},desc:'A ship’s officer wore them to keep his footing on a wet deck. He did not need them where he went.'},
  unbought_mail: {id:'unbought_mail',name:'Mail of the Unbought',slot:'armor',rarity:4,icon:'armor',look:2,unique:true,value:3900,mods:{hp:470,def:33,res:18},desc:'There was a price tag wired to the collar. Somebody tore it off.'},
  stormglass_mantle: {id:'stormglass_mantle',name:'Stormglass Mantle',slot:'armor',rarity:4,icon:'armor',look:2,unique:true,value:2800,mods:{hp:300,def:22,res:12},desc:'Woven by the librarians of the drowned halls from sailcloth and sea-glass.'},
  cinderbreak: {id:'cinderbreak',name:'Cinderbreak',slot:'weapon',family:'greatsword',rarity:5,icon:'greatsword',element:'fire',look:2,unique:true,value:4200,mods:{atk:205,poise:35,critDmg:25},desc:'Azkar’s broken hammer reforged into a blade by free hands. Trophy of Chapter IX.'},
  oath_of_the_unburnt: {id:'oath_of_the_unburnt',name:'Oath of the Unburnt',slot:'relic',rarity:5,icon:'crown',unique:true,value:3200,mods:{hp:300,def:18,echoDmg:35,echoHp:35},desc:'The foundry’s freedom, carried into every battle.'},
  quencher_grips: {id:'quencher_grips',name:'Quencher Grips',slot:'gauntlets',rarity:4,icon:'gauntlet',look:2,unique:true,value:2300,mods:{atk:75,parry:15,poise:20},desc:'Hidden above the Slag Procession. A smith’s steady hands can turn a hammer aside.'},
  ashwatch_plate: {id:'ashwatch_plate',name:'Ashwatch Plate',slot:'armor',rarity:4,icon:'armor',look:2,unique:true,value:2500,mods:{hp:280,def:20,res:10},desc:'Forged to protect its wearer, never to bind them.'},
  smiths_lantern: {id:'smiths_lantern',name:'Lantern of Free Hands',slot:'relic',rarity:5,icon:'lamp',unique:true,value:2700,mods:{ce:90,ceRegen:40,abil:30},desc:'Mara’s reward for rescuing the smiths and recovering their testament.'},
  fangbreak_greatsword: {id:'fangbreak_greatsword',name:'Fangbreak',slot:'weapon',family:'greatsword',rarity:5,icon:'greatsword',element:'blood',look:2,unique:true,value:3000,mods:{atk:150,poise:25,echoDmg:20},desc:'The broken antler crown forged into a greatsword. Trophy of Varkhos, Chapter VII.'},
  oath_of_the_pack: {id:'oath_of_the_pack',name:'Oath of the Free Pack',slot:'relic',rarity:5,icon:'crown',unique:true,value:2400,mods:{echoDmg:30,echoHp:35,res:8},desc:'Strength shared freely, no longer commanded by a fallen king.'},
  thorn_of_dawn: {id:'thorn_of_dawn',name:'Thorn of Dawn',slot:'weapon',family:'spear',rarity:5,icon:'spear',element:'holy',look:2,unique:true,value:3600,mods:{atk:175,abil:35,crit:10},desc:'A cleansed thorn from Morvane’s crown. Trophy of Chapter VIII.'},
  covenant_of_breath: {id:'covenant_of_breath',name:'Covenant of Breath',slot:'relic',rarity:5,icon:'lamp',unique:true,value:2800,mods:{hp:250,ce:80,ceRegen:40,echoHp:30},desc:'The first clean breath after the swarm. Restores strength to the living.'},
  trailwarden_grips: {id:'trailwarden_grips',name:'Trailwarden Grips',slot:'gauntlets',rarity:4,icon:'gauntlet',look:2,unique:true,value:1500,mods:{atk:60,parry:12,poise:18},desc:'Hidden on the high Riftwood trail.'},
  moonpath_boots: {id:'moonpath_boots',name:'Moonpath Treads',slot:'boots',rarity:4,icon:'boot',look:2,unique:true,value:1500,mods:{hp:120,speed:12,def:9},desc:'Recovered from the Unhunted Grove.'},
  antidote_greaves: {id:'antidote_greaves',name:'Antidote Greaves',slot:'boots',rarity:4,icon:'boot',look:2,unique:true,value:1800,mods:{hp:160,def:12,speed:10},desc:'Hidden above the Greenfall marsh.'},
  quarantine_mantle: {id:'quarantine_mantle',name:'Quarantine Mantle',slot:'armor',rarity:4,icon:'armor',look:2,unique:true,value:2000,mods:{hp:240,def:16,ceRegen:30},desc:'An infirmary keeper’s final gift to the watch.'},
  grove_lantern: {id:'grove_lantern',name:'Grove Lantern',slot:'relic',rarity:5,icon:'lamp',unique:true,value:1900,mods:{ce:60,echoHp:30,echoDmg:20},desc:'Mara’s reward for rescuing the grove and recovering its warning.'},
  infirmary_lantern: {id:'infirmary_lantern',name:'Infirmary Lantern',slot:'relic',rarity:5,icon:'lamp',unique:true,value:2200,mods:{hp:200,ceRegen:35,abil:25},desc:'Mara’s reward for the survivors and the record of Cinders.'},
  ascendant_blade: { id: 'ascendant_blade', name: 'Ascendant Veilblade', slot: 'weapon', rarity: 4, icon: 'sword', family: 'blade', element: 'shadow', look: 2, mods: { atk: 38, crit: 5, lifesteal: 2 }, value: 700, desc: 'A random wave-clear reward. Its Power increases its attack and bonuses.' },
  ascendant_spear: { id: 'ascendant_spear', name: 'Ascendant Stormlance', slot: 'weapon', rarity: 4, icon: 'spear', family: 'spear', element: 'storm', look: 2, mods: { atk: 38, abil: 15, ceRegen: 15 }, value: 700, desc: 'A random wave-clear reward. Power scales its storm-forged edge.' },
  ascendant_greatsword: { id: 'ascendant_greatsword', name: 'Ascendant Sunbreaker', slot: 'weapon', rarity: 4, icon: 'greatsword', family: 'greatsword', element: 'fire', look: 2, mods: { atk: 45, poise: 15, critDmg: 15 }, value: 800, desc: 'A random wave-clear reward. A crushing blade empowered by the waves conquered.' },
  ascendant_helm: { id: 'ascendant_helm', name: 'Ascendant Warcrown', slot: 'helm', rarity: 4, icon: 'crown', look: 2, mods: { hp: 60, def: 6, echoDmg: 12 }, value: 600, desc: 'A random wave-clear reward. Power strengthens its health and army bonuses.' },
  ascendant_armor: { id: 'ascendant_armor', name: 'Ascendant Warplate', slot: 'armor', rarity: 4, icon: 'armor', look: 2, mods: { hp: 100, def: 10, poise: 15, echoHp: 15 }, value: 750, desc: 'A random wave-clear reward. Enormous health potential grows with Power.' },
  ascendant_gauntlets: { id: 'ascendant_gauntlets', name: 'Ascendant Titanfists', slot: 'gauntlets', rarity: 4, icon: 'gauntlet', look: 2, mods: { atk: 12, crit: 6, aspd: 6 }, value: 600, desc: 'A random wave-clear reward. Power turns each blow into a siege.' },
  ascendant_boots: { id: 'ascendant_boots', name: 'Ascendant Riftmarch', slot: 'boots', rarity: 4, icon: 'boot', look: 2, mods: { hp: 35, def: 5, speed: 8 }, value: 600, desc: 'A random wave-clear reward. Health and mobility improve with Power.' },
  ascendant_relic: { id: 'ascendant_relic', name: 'Ascendant Beacon', slot: 'relic', rarity: 4, icon: 'lamp', look: 2, mods: { ce: 40, abil: 18, ceRegen: 20, echoDmg: 15 }, value: 750, desc: 'A random wave-clear reward. Powers both your spells and the Remnant.' },
  ascendant_ring: { id: 'ascendant_ring', name: 'Ascendant Dominion', slot: 'ring', rarity: 4, icon: 'ring', look: 2, mods: { atk: 12, hp: 40, critDmg: 15, lifesteal: 1 }, value: 750, desc: 'A random wave-clear reward. Its Power strengthens attack, health and critical blows.' },
  vigil_helm: { id: 'vigil_helm', name: 'Vigil Crown', slot: 'helm', rarity: 4, icon: 'helm', value: 1200, unique: true, set: 'vigil', look: 2, mods: { hp: 90, def: 8, parry: 10 }, desc: 'Iron Oath contract reward. Part of Unbroken Vigil.' },
  vigil_plate: { id: 'vigil_plate', name: 'Vigil Plate', slot: 'armor', rarity: 4, icon: 'armor', value: 1200, unique: true, set: 'vigil', look: 2, mods: { hp: 160, def: 14, poise: 15 }, desc: 'Iron Oath contract reward. Part of Unbroken Vigil.' },
  vigil_boots: { id: 'vigil_boots', name: 'Vigil Treads', slot: 'boots', rarity: 4, icon: 'boot', value: 1200, unique: true, set: 'vigil', look: 2, mods: { hp: 70, def: 8, speed: 8 }, desc: 'Iron Oath contract reward. Part of Unbroken Vigil.' },
  rift_helm: { id: 'rift_helm', name: 'Riftstalker Hood', slot: 'helm', rarity: 4, icon: 'helm', value: 1200, unique: true, set: 'rift', look: 2, mods: { hp: 60, ce: 35, abil: 15 }, desc: 'Rift Hunt contract reward. Part of Riftstalker.' },
  rift_mail: { id: 'rift_mail', name: 'Riftstalker Mail', slot: 'armor', rarity: 4, icon: 'armor', value: 1200, unique: true, set: 'rift', look: 2, mods: { hp: 110, def: 10, abil: 20 }, desc: 'Rift Hunt contract reward. Part of Riftstalker.' },
  rift_boots: { id: 'rift_boots', name: 'Riftstalker Steps', slot: 'boots', rarity: 4, icon: 'boot', value: 1200, unique: true, set: 'rift', look: 2, mods: { def: 6, speed: 12, ceRegen: 30 }, desc: 'Rift Hunt contract reward. Part of Riftstalker.' },
  legion_helm: { id: 'legion_helm', name: 'Legion Diadem', slot: 'helm', rarity: 4, icon: 'crown', value: 1200, unique: true, set: 'legion', look: 2, mods: { hp: 60, echoDmg: 20, echoHp: 15 }, desc: 'War of the Remnant contract reward. Part of Remnant Legion.' },
  legion_mail: { id: 'legion_mail', name: 'Legion Raiment', slot: 'armor', rarity: 4, icon: 'armor', value: 1200, unique: true, set: 'legion', look: 2, mods: { hp: 130, def: 10, echoHp: 25 }, desc: 'War of the Remnant contract reward. Part of Remnant Legion.' },
  legion_boots: { id: 'legion_boots', name: 'Legion March', slot: 'boots', rarity: 4, icon: 'boot', value: 1200, unique: true, set: 'legion', look: 2, mods: { def: 7, speed: 8, echoDmg: 15 }, desc: 'War of the Remnant contract reward. Part of Remnant Legion.' },
  trial_reaver: {"id": "trial_reaver", "name": "Veilreaver", "slot": "weapon", "rarity": 3, "icon": "sword", "mods": {"atk": 70, "crit": 8, "lifesteal": 3}, "value": 800, "unique": true, "look": 2, "desc": "Wave 10 trophy. A chained edge that drinks the last light of the Veil.", "family": "blade", "element": "shadow"},
  trial_tempest: {"id": "trial_tempest", "name": "Tempest Reign", "slot": "weapon", "rarity": 4, "icon": "spear", "mods": {"atk": 140, "abil": 30, "aspd": 12, "crit": 10}, "value": 1150, "unique": true, "look": 2, "desc": "Wave 20 trophy. Lightning turns each thrust into a storm.", "family": "spear", "element": "storm"},
  trial_plate: {"id": "trial_plate", "name": "Ascendant Plate", "slot": "armor", "rarity": 4, "icon": "armor", "mods": {"def": 22, "hp": 260, "ce": 50, "echoHp": 40}, "value": 1500, "unique": true, "look": 2, "desc": "Wave 30 trophy. Black-gold armor built to withstand an army."},
  trial_grasp: {"id": "trial_grasp", "name": "Titan Grasp", "slot": "gauntlets", "rarity": 4, "icon": "gauntlet", "mods": {"atk": 35, "aspd": 20, "crit": 10, "abil": 25}, "value": 1850, "unique": true, "look": 2, "desc": "Wave 40 trophy. Every blow carries the weight of a siege."},
  trial_sovereign: {"id": "trial_sovereign", "name": "Sovereign Edge", "slot": "weapon", "rarity": 5, "icon": "sword", "mods": {"atk": 250, "abil": 55, "lifesteal": 6, "crit": 15}, "value": 2200, "unique": true, "look": 2, "desc": "Wave 50 trophy. A relentless shadow blade that restores its wielder with each strike.", "family": "blade", "element": "shadow"},
  trial_crown: {"id": "trial_crown", "name": "Crown of the Unbroken", "slot": "helm", "rarity": 5, "icon": "crown", "mods": {"hp": 260, "def": 16, "atk": 35, "echoDmg": 65, "echoHp": 50}, "value": 2550, "unique": true, "look": 2, "desc": "Wave 60 trophy. Your Remnant fights with the strength of an army."},
  trial_stride: {"id": "trial_stride", "name": "Riftstrider Greaves", "slot": "boots", "rarity": 5, "icon": "boot", "mods": {"speed": 18, "def": 16, "ceRegen": 70, "poise": 25, "hp": 150}, "value": 2900, "unique": true, "look": 2, "desc": "Wave 70 trophy. Impossible speed and a font of Covenant Energy."},
  trial_worldbreaker: {"id": "trial_worldbreaker", "name": "Worldbreaker", "slot": "weapon", "rarity": 5, "icon": "greatsword", "mods": {"atk": 380, "abil": 85, "poise": 55, "critDmg": 55}, "value": 3250, "unique": true, "look": 2, "desc": "Wave 80 trophy. A storm-forged blade beyond the strength of any campaign weapon.", "family": "greatsword", "element": "storm"},
  trial_bastion: {"id": "trial_bastion", "name": "Eternal Bastion", "slot": "armor", "rarity": 5, "icon": "armor", "mods": {"hp": 650, "def": 32, "poise": 60, "echoHp": 100, "ce": 90}, "value": 3600, "unique": true, "look": 2, "desc": "Wave 90 trophy. Stand against the endless dark with an unbroken army."},
  trial_ascendancy: {"id": "trial_ascendancy", "name": "Heart of Ascendancy", "slot": "relic", "rarity": 5, "icon": "core", "mods": {"echoDmg": 130, "echoHp": 100, "rally": 85, "ce": 120, "abil": 65}, "value": 3950, "unique": true, "look": 2, "desc": "Wave 100 trophy. Supers charge faster, abilities surge, and every Echo grows mightier."},
  // Weapons
  militia_sword: { id: 'militia_sword', name: 'Militia Sword', slot: 'weapon', rarity: 0, icon: 'sword', family: 'blade', mods: { atk: 10 }, value: 10, desc: 'Notched steel issued to the Hearthward watch. Light and quick.', look: 0 },
  covenant_blade: { id: 'covenant_blade', name: 'Covenant Blade', slot: 'weapon', rarity: 3, icon: 'sword', family: 'blade', mods: { atk: 22, crit: 5, abil: 10 }, value: 220, desc: 'Reforged around a shard of the covenant relic. Its edge hums near the Veil.', look: 2, unique: true, element: 'holy' },
  watchman_spear: { id: 'watchman_spear', name: "Watchman's Spear", slot: 'weapon', rarity: 2, icon: 'spear', family: 'spear', mods: { atk: 15, crit: 3 }, value: 120, desc: 'Long reach and piercing thrusts. Its third strike passes through every foe in line.', look: 1, lore: 'Carried by the wall-wardens of a kingdom whose walls are now dust.' },
  judgment_greatsword: { id: 'judgment_greatsword', name: 'Judgment Greatsword', slot: 'weapon', rarity: 4, icon: 'greatsword', family: 'greatsword', mods: { atk: 34, poise: 20, def: 4 }, value: 400, desc: 'Slow, crushing arcs that shatter guards and break poise.', look: 2, unique: true, element: 'fire', lore: 'Cast from the Idol\'s melted gilding, then quenched in the temple cistern.' },
  ember_brand: { id: 'ember_brand', name: 'Ember Brand', slot: 'weapon', rarity: 3, icon: 'sword', family: 'blade', element: 'fire', mods: { atk: 27, crit: 4 }, value: 260, desc: 'Fire element. A kiln-forged blade that never cools. Its cuts keep burning.', look: 2 },
  frostwake_spear: { id: 'frostwake_spear', name: 'Frostwake Spear', slot: 'weapon', rarity: 3, icon: 'spear', family: 'spear', element: 'frost', mods: { atk: 25, crit: 5 }, value: 260, desc: 'Frost element. Rime gathers along the shaft; struck foes slow to a crawl.', look: 1 },
  stormcaller: { id: 'stormcaller', name: 'Stormcaller', slot: 'weapon', rarity: 4, icon: 'greatsword', family: 'greatsword', element: 'storm', mods: { atk: 44, poise: 16, crit: 3 }, value: 420, desc: 'Storm element. Lightning leaps from every blow to the foes nearby.', look: 2 },
  umbral_fang: { id: 'umbral_fang', name: 'Umbral Fang', slot: 'weapon', rarity: 4, icon: 'sword', family: 'blade', element: 'shadow', mods: { atk: 40, crit: 8, lifesteal: 2 }, value: 440, desc: 'Shadow element. Cut from the Locust King\'s carapace; a second, darker blade follows each strike.', look: 2 },
  stonecutter: { id: 'stonecutter', name: 'Stonecutter', slot: 'weapon', rarity: 5, icon: 'greatsword', family: 'greatsword', element: 'holy', mods: { atk: 82, crit: 8, poise: 30, abil: 20 }, value: 999, desc: 'Light element. Hewn from the stone that broke the Image, cut without hands. It grows heavier against those who would be worshipped.', look: 2, unique: true, lore: '"Thou sawest till that a stone was cut out without hands, which smote the image upon his feet that were of iron and clay, and brake them to pieces." — Daniel 2:34 (KJV)' },
  even_balance: { id: 'even_balance', name: 'The Even Balance', slot: 'weapon', rarity: 5, icon: 'sword', family: 'blade', element: 'holy', mods: { atk: 96, crit: 12, abil: 24, poise: 18 }, value: 999, desc: 'Light element. Forged from the beam of the Weigher\'s scales. Its strikes land true, and they land hardest on the proud.', look: 2, unique: true, lore: '"Let me be weighed in an even balance, that God may know mine integrity." — Job 31:6 (KJV)' },
  dawnbreaker: { id: 'dawnbreaker', name: 'Dawnbreaker', slot: 'weapon', rarity: 5, icon: 'greatsword', family: 'greatsword', element: 'holy', mods: { atk: 64, crit: 6, poise: 24, abil: 15 }, value: 999, desc: 'Light element. Forged where the dry bones stood up. It burns brightest against the greatest foes.', look: 2, unique: true, lore: '"So I prophesied as he commanded me, and the breath came into them, and they lived, and stood up upon their feet, an exceeding great army." — Ezekiel 37:10 (KJV)' },
  rusted_greatsword: { id: 'rusted_greatsword', name: 'Rusted Greatsword', slot: 'weapon', rarity: 1, icon: 'greatsword', family: 'greatsword', mods: { atk: 20, poise: 10 }, value: 60, desc: 'Heavy and blunt with age, but it still breaks shields.', look: 0 },
  // Helms
  watch_hood: { id: 'watch_hood', name: 'Watchman\'s Hood', slot: 'helm', rarity: 0, icon: 'hood', mods: { def: 1 }, value: 5, desc: 'Wool against the ash wind.', look: 0 },
  iron_cap: { id: 'iron_cap', name: 'Iron Cap', slot: 'helm', rarity: 1, icon: 'helm', mods: { def: 3, hp: 8 }, value: 40, desc: 'A dented cap that has turned more than one blow.', look: 1 },
  sentinel_helm: { id: 'sentinel_helm', name: 'Sentinel\'s Visor', slot: 'helm', rarity: 2, icon: 'helm', mods: { def: 5, poise: 10, end: 1 }, value: 110, desc: 'Purified steel taken from a Fallen Sentinel.', look: 2 },
  // Armor
  padded_tunic: { id: 'padded_tunic', name: 'Padded Tunic', slot: 'armor', rarity: 0, icon: 'armor', mods: { def: 2, hp: 5 }, value: 8, desc: 'Quilted cloth. Better than nothing, barely.', look: 0 },
  chain_hauberk: { id: 'chain_hauberk', name: 'Chain Hauberk', slot: 'armor', rarity: 1, icon: 'armor', mods: { def: 5, hp: 12 }, value: 60, desc: 'Riveted rings over a padded coat.', look: 1 },
  bulwark_plate: { id: 'bulwark_plate', name: 'Bulwark Plate', slot: 'armor', rarity: 3, icon: 'armor', mods: { def: 9, hp: 25, poise: 15 }, value: 260, desc: 'Black plate with gold seams, forged from Sentinel steel.', look: 2 },
  // Gauntlets
  leather_wraps: { id: 'leather_wraps', name: 'Leather Wraps', slot: 'gauntlets', rarity: 0, icon: 'gauntlet', mods: { aspd: 2 }, value: 5, desc: 'Grip wraps for sword hands.', look: 0 },
  bronze_gauntlets: { id: 'bronze_gauntlets', name: 'Bronze Gauntlets', slot: 'gauntlets', rarity: 1, icon: 'gauntlet', mods: { atk: 3, def: 2 }, value: 45, desc: 'Weighted knuckles; strikes land harder.', look: 1 },
  archer_bracers: { id: 'archer_bracers', name: 'Ranger\'s Bracers', slot: 'gauntlets', rarity: 2, icon: 'gauntlet', mods: { aspd: 6, crit: 4 }, value: 100, desc: 'Light bracers stitched with gold thread.', look: 2 },
  // Boots
  worn_boots: { id: 'worn_boots', name: 'Worn Boots', slot: 'boots', rarity: 0, icon: 'boot', mods: { speed: 2 }, value: 5, desc: 'Resoled twice. Still walking.', look: 0 },
  greaves: { id: 'greaves', name: 'Iron Greaves', slot: 'boots', rarity: 1, icon: 'boot', mods: { def: 2, poise: 6 }, value: 45, desc: 'Shin guards that keep you standing.', look: 1 },
  pilgrim_boots: { id: 'pilgrim_boots', name: 'Pilgrim\'s Sandals', slot: 'boots', rarity: 2, icon: 'boot', mods: { speed: 6, ceRegen: 10 }, value: 110, desc: 'Feet shod for long roads.', look: 1, lore: '"And your feet shod with the preparation of the gospel of peace;" — Ephesians 6:15 (KJV)' },
  // Relics
  ember_lamp: { id: 'ember_lamp', name: 'Ember Lamp', slot: 'relic', rarity: 1, icon: 'lamp', mods: { ce: 10, ceRegen: 10 }, value: 50, desc: 'A small lamp that never quite goes out.' },
  bell_shard: { id: 'bell_shard', name: 'Bell Shard', slot: 'relic', rarity: 2, icon: 'shard', mods: { rally: 20, res: 1 }, value: 100, desc: 'A sliver of the temple bell. It still rings when struck in anger.' },
  sentinel_sigil: { id: 'sentinel_sigil', name: 'Sigil of the Sentinel', slot: 'relic', rarity: 3, icon: 'sigil', mods: { echoHp: 20, echoDmg: 10 }, value: 200, desc: 'Echoes near you stand firmer.' },
  // Rings
  copper_ring: { id: 'copper_ring', name: 'Copper Ring', slot: 'ring', rarity: 0, icon: 'ring', mods: { hp: 5 }, value: 5, desc: 'Plain and green at the edges.' },
  ring_of_vigil: { id: 'ring_of_vigil', name: 'Ring of Vigil', slot: 'ring', rarity: 2, icon: 'ring', mods: { crit: 4, critDmg: 15 }, value: 120, desc: 'Worn by watchmen who never slept on duty.' },
  archivist_ring: { id: 'archivist_ring', name: 'Archivist\'s Signet', slot: 'ring', rarity: 4, icon: 'ring', mods: { wis: 2, abil: 15, xp: 10 }, value: 300, desc: 'Mara\'s family seal. She would want it used.', unique: true },
  covenant_signet: { id: 'covenant_signet', name: 'Signet of the Remnant', slot: 'ring', rarity: 5, icon: 'ring', mods: { res: 3, echoDmg: 20, rally: 25, ce: 15 }, value: 999, desc: 'Given to the one who laid the crown down. Echoes fight beside you with one heart.', unique: true, lore: '"But so shall it not be among you: but whosoever will be great among you, shall be your minister:" — Mark 10:43 (KJV)' },
  gilded_crown: { id: 'gilded_crown', name: 'Gilded Crown', slot: 'helm', rarity: 4, icon: 'crown', mods: { atk: 12, str: 3, crit: 6, def: -4 }, value: 0, desc: 'The Idol\'s crown. Power pours from it, and it asks only to be worn.', unique: true, look: 3 },
  // Chapter II
  brickmaker_wraps: { id: 'brickmaker_wraps', name: 'Brickmaker\'s Wraps', slot: 'gauntlets', rarity: 2, icon: 'gauntlet', mods: { atk: 5, crit: 3, aspd: 4 }, value: 120, desc: 'Pitch-stained cloth over hard calluses. A grip that does not slip.', look: 1 },
  pilgrim_band: { id: 'pilgrim_band', name: 'Pilgrim\'s Band', slot: 'ring', rarity: 2, icon: 'ring', mods: { hp: 20, ceRegen: 12 }, value: 130, desc: 'Worn smooth by a long road. Someone walked a long way to lose it here.' },
  tower_greaves: { id: 'tower_greaves', name: 'Tower Greaves', slot: 'boots', rarity: 2, icon: 'boot', mods: { def: 4, poise: 10, speed: 3 }, value: 140, desc: 'Red-lacquered plate from the Tower\'s honour guard.', look: 1 },
  unsinged_robe: { id: 'unsinged_robe', name: 'Unsinged Robe', slot: 'armor', rarity: 4, icon: 'armor', mods: { def: 12, hp: 60, poise: 20 }, value: 420, desc: 'Barak\'s robe, worn into the furnace and out again. It does not even smell of smoke.', look: 2, unique: true },
  lion_mane_helm: { id: 'lion_mane_helm', name: 'Lionmane Helm', slot: 'helm', rarity: 4, icon: 'helm', mods: { def: 9, atk: 10, crit: 5 }, value: 400, desc: 'Dov beat it from a brazen lion\'s mane. It roars when it is struck.', look: 2, unique: true },
  vessel_keepers_mantle: { id: 'vessel_keepers_mantle', name: 'Mantle of the Vessel-Keeper', slot: 'armor', rarity: 4, icon: 'armor', mods: { def: 14, hp: 80, ce: 20, ceRegen: 10 }, value: 520, desc: 'Hanan wore it in the temple as a boy, when the vessels were still in their places. He says it is your turn.', look: 2, unique: true },
  night_watch_hood: { id: 'night_watch_hood', name: 'Night-Watch Hood', slot: 'helm', rarity: 4, icon: 'hood', mods: { def: 10, crit: 8, atk: 12 }, value: 480, desc: 'Dov cut it from a palace curtain, the night the city fell. It is darker than the dark around it.', look: 2, unique: true },
  crimson_mantle: { id: 'crimson_mantle', name: 'Crimson Mantle', slot: 'armor', rarity: 3, icon: 'armor', mods: { def: 8, hp: 30, atk: 6 }, value: 280, desc: 'A guardsman\'s red coat over black mail. It was made to be seen from far away.', look: 2 },
  overseer_sigil: { id: 'overseer_sigil', name: 'Overseer\'s Brand', slot: 'relic', rarity: 3, icon: 'sigil', mods: { poise: 15, str: 2, echoDmg: 8 }, value: 220, desc: 'The iron that marked every brick. Cold now, and lighter than it looks.' },
  oathblade: { id: 'oathblade', name: 'The Oathblade', slot: 'weapon', rarity: 5, icon: 'greatsword', family: 'greatsword', mods: { atk: 46, crit: 6, poise: 18, critDmg: 20 }, value: 999, desc: 'The Marshal\'s sword, given freely. It is heavy only for those who would misuse it.', look: 2, unique: true, element: 'blood', lore: '"I have fought a good fight, I have finished my course, I have kept the faith:" — 2 Timothy 4:7 (KJV)' },
  hound_fang: { id: 'hound_fang', name: 'Gatekeeper\'s Fang', slot: 'relic', rarity: 4, icon: 'shard', mods: { atk: 10, lifesteal: 3, crit: 4 }, value: 320, desc: 'A fang the length of a forearm, still warm at the root.', unique: true },
  // Chapter VI
  stormglass: { id: 'stormglass', name: 'Stormglass', slot: 'relic', rarity: 4, icon: 'shard', mods: { atk: 14, crit: 6, aspd: 8, ceRegen: 12 }, value: 560, desc: 'A shard of the Prince of the Storm\'s crown, clear as water. Lightning still turns inside it, and does not get out.', unique: true },
  twentyfirst_day: { id: 'twentyfirst_day', name: 'The Twenty-First Day', slot: 'weapon', rarity: 5, icon: 'sword', family: 'blade', element: 'holy', mods: { atk: 118, crit: 12, abil: 28, poise: 22, def: 6 }, value: 999, desc: 'Light element. Left lying on the clouds where the prince\'s throne stood, as if someone set it down for you. It is heaviest in the hand that keeps standing.', look: 2, unique: true, lore: '"...from the first day that thou didst set thine heart to understand... thy words were heard, and I am come for thy words." — Daniel 10:12 (KJV)' },
  watch_breastplate: { id: 'watch_breastplate', name: 'Breastplate of the Watch', slot: 'armor', rarity: 5, icon: 'armor', mods: { def: 20, hp: 120, poise: 24, res: 3 }, value: 999, desc: 'Dov forged it by the great river from Persian bronze and Judean iron. A breastplate for standing in.', look: 2, unique: true, lore: '"Stand therefore, having your loins girt about with truth, and having on the breastplate of righteousness;" — Ephesians 6:14 (KJV)' },
  // Ilan's curios: store-only gear, scaled to the chapter when stocked (game/economy.ts).
  curio_dawn_feather: { id: 'curio_dawn_feather', name: 'Feather of Dawn', slot: 'ring', rarity: 3, icon: 'feather', look: 2, mods: { mantleGain: 25, speed: 6, agi: 2 }, value: 200, desc: 'A pale plume that never quite stops moving. Your transformation gauge fills faster.' },
  curio_mercy_signet: { id: 'curio_mercy_signet', name: 'Signet of Mercy', slot: 'ring', rarity: 3, icon: 'ring', look: 2, mods: { parryHeal: 4, parry: 15, hp: 40 }, value: 200, desc: 'Turning a blow aside mends you a little.' },
  curio_balance: { id: 'curio_balance', name: 'Ilan\'s Balance', slot: 'relic', rarity: 3, icon: 'sigil', look: 2, mods: { barter: 15, xp: 6, hp: 30 }, value: 200, desc: 'A merchant\'s honest scale. Traders give you better prices while you carry it.' },
  curio_salvager: { id: 'curio_salvager', name: 'Salvager\'s Grips', slot: 'gauntlets', rarity: 3, icon: 'gauntlet', look: 2, mods: { salvage: 30, atk: 10, poise: 10 }, value: 200, desc: 'Scarred leather that knows where every rivet is. More materials from selling and dismantling.' },
  curio_lodestar: { id: 'curio_lodestar', name: 'Wayfarer\'s Lodestar', slot: 'relic', rarity: 3, icon: 'lamp', look: 2, mods: { speed: 10, ceRegen: 15, rally: 10 }, value: 200, desc: 'A pilgrim\'s stone that always points home. Quicker feet and quicker energy.' },
  curio_morningstar: { id: 'curio_morningstar', name: 'Morningstar Sabre', slot: 'weapon', family: 'blade', element: 'holy', rarity: 3, icon: 'sword', look: 2, mods: { atk: 40, crit: 8, critDmg: 20 }, value: 200, desc: 'Light element. A curved blade that catches the first light of every day.' },
  curio_riverwatch: { id: 'curio_riverwatch', name: 'Riverwatch Pike', slot: 'weapon', family: 'spear', element: 'frost', rarity: 3, icon: 'spear', look: 2, mods: { atk: 42, parry: 10, poise: 15 }, value: 200, desc: 'Frost element. Carried by the watch on the great river; cold to the touch in any season.' },
  curio_ophir: { id: 'curio_ophir', name: 'Ember of Ophir', slot: 'weapon', family: 'greatsword', element: 'fire', rarity: 3, icon: 'greatsword', look: 2, mods: { atk: 52, poise: 30, critDmg: 15 }, value: 200, desc: 'Fire element. Gold-veined steel that holds its heat long after the forge.' },
  curio_veilcoat: { id: 'curio_veilcoat', name: 'Veil-Woven Coat', slot: 'armor', rarity: 3, icon: 'armor', look: 2, mods: { hp: 90, def: 10, ceRegen: 10, res: 2 }, value: 200, desc: 'Purified veil-thread woven into a travelling coat. Light, warm and hard to cut.' },
  curio_watch_crown: { id: 'curio_watch_crown', name: 'Watchman\'s Circlet', slot: 'helm', rarity: 3, icon: 'helm', look: 2, mods: { def: 6, hp: 50, crit: 4, xp: 8 }, value: 200, desc: 'A thin band worn by those who keep the night watch. Sharper eyes, quicker learning.' },
  curio_hinds_feet: { id: 'curio_hinds_feet', name: 'Hinds\' Feet', slot: 'boots', rarity: 3, icon: 'boot', look: 2, mods: { speed: 12, agi: 3, def: 3 }, value: 200, desc: 'Soft boots for high places.', lore: '"The LORD God is my strength, and he will make my feet like hinds\' feet, and he will make me to walk upon mine high places." — Habakkuk 3:19 (KJV)' },
  // Tirzah's gear (the Phaser build). Drops scale with her level through lootPower.
  hunters_bow: { id: 'hunters_bow', name: 'Hunter\'s Bow', slot: 'bow', rarity: 0, icon: 'bow', mods: { atk: 10 }, value: 10, desc: 'Ash limbs and a waxed gut string. It has fed a village through two winters.' },
  ashwood_longbow: { id: 'ashwood_longbow', name: 'Ashwood Longbow', slot: 'bow', rarity: 1, icon: 'bow', mods: { atk: 14, crit: 2 }, value: 50, desc: 'Cut from a tree the fire spared. A long, patient draw.' },
  hornback_bow: { id: 'hornback_bow', name: 'Hornback Recurve', slot: 'bow', rarity: 2, icon: 'bow', mods: { atk: 18, crit: 4, aspd: 4 }, value: 120, desc: 'Horn, sinew and glue, the way the eastern bowyers make them. Quick to the shoulder.' },
  watchtower_bow: { id: 'watchtower_bow', name: 'Watchtower Warbow', slot: 'bow', rarity: 3, icon: 'bow', mods: { atk: 26, critDmg: 15, crit: 4 }, value: 260, desc: 'The kind kept on the walls. It throws a heavy shaft a long way.' },
  emberstring: { id: 'emberstring', name: 'Emberstring', slot: 'bow', rarity: 3, icon: 'bow', element: 'fire', mods: { atk: 28, crit: 5 }, value: 280, desc: 'Fire element. The string glows when drawn; every arrow leaves it already burning.' },
  rimebough: { id: 'rimebough', name: 'Rimebough', slot: 'bow', rarity: 4, icon: 'bow', element: 'frost', mods: { atk: 40, crit: 6, aspd: 6 }, value: 440, desc: 'Frost element. A bough that froze in a single night and never thawed.' },
  stormspine: { id: 'stormspine', name: 'Stormspine', slot: 'bow', rarity: 4, icon: 'bow', element: 'storm', mods: { atk: 44, critDmg: 25, abil: 10 }, value: 460, desc: 'Storm element. Its spine was struck by lightning while the bowyer worked. He finished it anyway.' },
  bow_of_jonathan: { id: 'bow_of_jonathan', name: 'Bow of Jonathan', slot: 'bow', rarity: 5, icon: 'bow', element: 'holy', unique: true, mods: { atk: 96, crit: 12, critDmg: 30, abil: 20 }, value: 999, desc: 'Light element. A prince\'s bow, given away in friendship.', lore: '"And Jonathan stripped himself of the robe that was upon him, and gave it to David, and his garments, even to his sword, and to his bow, and to his girdle." — 1 Samuel 18:4 (KJV)' },
  quiver_hide: { id: 'quiver_hide', name: 'Hide Quiver', slot: 'quiver', rarity: 0, icon: 'quiver', mods: { aspd: 2 }, value: 5, desc: 'Stitched rawhide with a wooden mouth.' },
  quiver_fletcher: { id: 'quiver_fletcher', name: 'Fletcher\'s Quiver', slot: 'quiver', rarity: 1, icon: 'quiver', mods: { atk: 3, aspd: 4 }, value: 45, desc: 'Every shaft in it was fletched by the same careful hand.' },
  quiver_swift: { id: 'quiver_swift', name: 'Quiver of Swift Shafts', slot: 'quiver', rarity: 2, icon: 'quiver', mods: { aspd: 8, crit: 3 }, value: 110, desc: 'Light reed arrows. They leave the string almost before you loose them.' },
  quiver_mighty: { id: 'quiver_mighty', name: 'Quiver of the Mighty', slot: 'quiver', rarity: 4, icon: 'quiver', mods: { atk: 12, aspd: 10, abil: 15 }, value: 420, desc: 'Full to the brim.', lore: '"As arrows are in the hand of a mighty man; so are children of the youth. Happy is the man that hath his quiver full of them..." — Psalm 127:4-5 (KJV)' },
  flint_knife: { id: 'flint_knife', name: 'Flint Knife', slot: 'dagger', rarity: 0, icon: 'dagger', mods: { atk: 3 }, value: 5, desc: 'Knapped flint bound to a bone grip. For skinning, and for anything that gets too close.' },
  bronze_dirk: { id: 'bronze_dirk', name: 'Bronze Dirk', slot: 'dagger', rarity: 1, icon: 'dagger', mods: { atk: 5, crit: 2 }, value: 45, desc: 'Short, heavy and green at the hilt.' },
  hooked_kris: { id: 'hooked_kris', name: 'Hooked Kris', slot: 'dagger', rarity: 2, icon: 'dagger', mods: { atk: 7, crit: 4, critDmg: 10 }, value: 120, desc: 'A wavy blade that bites deeper on the way out.' },
  ehuds_blade: { id: 'ehuds_blade', name: 'Ehud\'s Blade', slot: 'dagger', rarity: 4, icon: 'dagger', unique: true, mods: { atk: 16, crit: 8, critDmg: 30 }, value: 480, desc: 'Two-edged and a cubit long, worn on the right thigh where no one looks.', lore: '"But Ehud made him a dagger which had two edges, of a cubit length; and he did gird it under his raiment upon his right thigh." — Judges 3:16 (KJV)' },
  hood_wool: { id: 'hood_wool', name: 'Ranger\'s Hood', slot: 'hood', rarity: 0, icon: 'hood', mods: { def: 1 }, value: 5, desc: 'Grey wool that shades the eyes and keeps the string dry.' },
  hood_shadow: { id: 'hood_shadow', name: 'Shadowed Cowl', slot: 'hood', rarity: 2, icon: 'hood', mods: { def: 4, crit: 3, hp: 10 }, value: 110, desc: 'Dyed in walnut and soot. Foes look straight past it.' },
  hood_falcon: { id: 'hood_falcon', name: 'Falconer\'s Hood', slot: 'hood', rarity: 3, icon: 'hood', mods: { def: 6, hp: 30, crit: 5 }, value: 260, desc: 'Feathers sewn into the brow. The eyes beneath them miss nothing.' },
  garb_leather: { id: 'garb_leather', name: 'Leather Jerkin', slot: 'garb', rarity: 0, icon: 'armor', mods: { def: 2, hp: 5 }, value: 8, desc: 'Supple enough to draw in, stiff enough to turn a thorn.' },
  garb_scale: { id: 'garb_scale', name: 'Scaled Brigandine', slot: 'garb', rarity: 1, icon: 'armor', mods: { def: 5, hp: 12 }, value: 60, desc: 'Small plates riveted under green cloth.' },
  garb_ranger: { id: 'garb_ranger', name: 'Ranger\'s Coat', slot: 'garb', rarity: 3, icon: 'armor', mods: { def: 9, hp: 25, speed: 5 }, value: 260, desc: 'Long, split for riding and running, with a dozen pockets for fletching.' },
  amulet_feather: { id: 'amulet_feather', name: 'Feather Amulet', slot: 'amulet', rarity: 1, icon: 'feather', mods: { ce: 10, ceRegen: 10 }, value: 50, desc: 'A hawk\'s feather in a silver cage. Light as a breath.' },
  amulet_eye: { id: 'amulet_eye', name: 'Watchman\'s Eye', slot: 'amulet', rarity: 3, icon: 'sigil', mods: { crit: 5, abil: 12, ce: 15 }, value: 240, desc: 'A polished stone set in bronze. Nothing creeps up on whoever wears it.' },
  charm_arrowhead: { id: 'charm_arrowhead', name: 'Arrowhead Charm', slot: 'charm', rarity: 0, icon: 'shard', mods: { hp: 5 }, value: 5, desc: 'Her first arrowhead, kept on a cord.' },
  charm_stag: { id: 'charm_stag', name: 'Stag-Bone Charm', slot: 'charm', rarity: 2, icon: 'shard', mods: { speed: 5, agi: 1, crit: 2 }, value: 110, desc: 'Carved from an antler shed in the high woods.' },
  charm_dawn: { id: 'charm_dawn', name: 'Dawnstone Charm', slot: 'charm', rarity: 4, icon: 'shard', mods: { mantleGain: 20, crit: 5, critDmg: 15 }, value: 420, desc: 'It catches the first light and holds it. The Wings come sooner while she wears it.' },
  // Materials
  iron_scrap: { id: 'iron_scrap', name: 'Iron Scrap', slot: 'material', rarity: 0, icon: 'scrap', value: 3, desc: 'Salvaged metal. The smith can use it.' },
  veil_shard: { id: 'veil_shard', name: 'Veil Shard', slot: 'material', rarity: 1, icon: 'veil', value: 6, desc: 'Crystallized corruption. Five can be purified into a Covenant Fragment.' },
  covenant_fragment: { id: 'covenant_fragment', name: 'Covenant Fragment', slot: 'material', rarity: 3, icon: 'fragment', value: 40, desc: 'A purified sliver of light. Used to evolve Echoes and temper equipment.' },
  radiant_core: { id: 'radiant_core', name: 'Radiant Core', slot: 'material', rarity: 4, icon: 'core', value: 150, desc: 'The burning heart left when the Idol fell. Lets an Echo reach its final form.' },
  sentinel_steel: { id: 'sentinel_steel', name: 'Sentinel Steel', slot: 'material', rarity: 2, icon: 'scrap', value: 25, desc: 'Dense black steel from a Fallen Sentinel.' },
  relic_dust: { id: 'relic_dust', name: 'Relic Shard', slot: 'material', rarity: 3, icon: 'fragment', value: 60, desc: 'A splinter of old power, left when rare gear is sold or dismantled. Ilan takes them for his featured wares.' },
  // Consumables
  balm_vial: { id: 'balm_vial', name: 'Empty Balm Vial', slot: 'consumable', rarity: 2, icon: 'vial', value: 80, desc: 'Adds one Balm charge, permanently.' },
  // Key items
  relic_shard: { id: 'relic_shard', name: 'Shattered Covenant Relic', slot: 'key', rarity: 5, icon: 'fragment', value: 0, desc: 'The broken relic that woke the covenant light in you.' },
  eagle_wings: { id: 'eagle_wings', name: 'Eagle Plume', slot: 'key', rarity: 4, icon: 'feather', value: 0, desc: 'Grants a second jump in mid-air.', lore: '"...they shall mount up with wings as eagles; they shall run, and not be weary..." — Isaiah 40:31 (KJV)' },
  ledger: { id: 'ledger', name: 'Archive Ledger', slot: 'key', rarity: 2, icon: 'book', value: 0, desc: 'A water-stained register of the temple archive. Mara asked for anything written.' },
  ram_horn: { id: 'ram_horn', name: 'Ram\'s Horn', slot: 'key', rarity: 4, icon: 'horn', value: 0, desc: 'Grants the Trumpet of Victory, which breaks cracked walls and seals.', lore: '"...when the people heard the sound of the trumpet, and the people shouted with a great shout, that the wall fell down flat..." — Joshua 6:20 (KJV)' },
};

export const RARITY_AFFIX_COUNT = [0, 1, 2, 2, 3, 3];
export const AFFIX_POOL: { key: ModKey; min: number; max: number }[] = [
  { key: 'hp', min: 6, max: 18 }, { key: 'atk', min: 2, max: 6 }, { key: 'def', min: 1, max: 4 },
  { key: 'crit', min: 2, max: 5 }, { key: 'aspd', min: 2, max: 6 }, { key: 'speed', min: 2, max: 5 },
  { key: 'ce', min: 5, max: 12 }, { key: 'abil', min: 4, max: 10 }, { key: 'echoDmg', min: 5, max: 12 },
  { key: 'vit', min: 1, max: 2 }, { key: 'str', min: 1, max: 2 }, { key: 'wis', min: 1, max: 2 },
];

export interface ItemInst {
  uid: string;
  id: string;
  rarity: Rarity;
  plus: number;
  affixes: { key: ModKey; v: number }[];
  qty?: number;
  isNew?: boolean;
  trialWave?: number;
  trialTier?: number;
  lootPower?: number;
  lootWave?: number;
  /** A Legendary Power (game/legendary.ts LEGENDS), one per piece. */
  legend?: string;
  /** Its power has nothing (more) to teach the Codex past learning it: the piece was sold and bought back, or Dov
   * imprinted it. */
  taught?: boolean;
  /** A hero line (game/perks.ts PERKS): read only by one hero's kit, in the Phaser build. */
  perk?: string;
}

// ---------- Abilities ----------

export type AbilityId = 'sword_word' | 'trumpet' | 'shield_faith' | 'lion' | 'still_waters' | 'pillar_fire' | 'chains' | 'armor_light' | 'chain_snare' | 'blink_strike' | 'mending_light' | 'frost_ring';
export interface AbilityDef {
  id: AbilityId;
  name: string;
  cost: number;
  cd: number;
  icon: string;
  desc: string;
  verse: string;
}
export const ABILITIES: Record<AbilityId, AbilityDef> = {
  chain_snare: { id: 'chain_snare', name: 'Chain Snare', cost: 24, cd: 6, icon: 'chains', desc: 'Bind the nearest visible foe ahead, pull ordinary enemies close, and interrupt their attack. Bosses resist the pull.', verse: '' },
  blink_strike: { id: 'blink_strike', name: 'Rift Assault', cost: 32, cd: 7, icon: 'dagger', desc: 'Blink beside a visible enemy and deliver a powerful guard-breaking cut. Requires a clear path.', verse: '' },
  mending_light: { id: 'mending_light', name: 'Mending Light', cost: 34, cd: 16, icon: 'water', desc: 'Regenerate 18% of your maximum health over 6 seconds while you move and fight.', verse: '' },
  frost_ring: { id: 'frost_ring', name: 'Winter Halo', cost: 38, cd: 10, icon: 'arc', desc: 'A ring of cold light damages nearby enemies and slows their movement and attacks for 4 seconds.', verse: '' },
  sword_word: { id: 'sword_word', name: 'Sword of the Word', cost: 22, cd: 1.2, icon: 'arc', desc: 'Loose a brilliant golden arc that pierces every foe in its path.', verse: '"For the word of God is quick, and powerful, and sharper than any twoedged sword..." — Hebrews 4:12 (KJV)' },
  trumpet: { id: 'trumpet', name: 'Trumpet of Victory', cost: 30, cd: 4, icon: 'horn', desc: 'A shockwave that damages and staggers nearby foes, breaks guards, and shatters cracked walls.', verse: '"So the people shouted when the priests blew with the trumpets..." — Joshua 6:20 (KJV)' },
  shield_faith: { id: 'shield_faith', name: 'Shield of Faith', cost: 25, cd: 6, icon: 'shield', desc: 'Raise a barrier for 1.4s. Blocks all harm, reflects projectiles, and counters melee attackers.', verse: '"Above all, taking the shield of faith, wherewith ye shall be able to quench all the fiery darts of the wicked." — Ephesians 6:16 (KJV)' },
  lion: { id: 'lion', name: 'Lion\'s Courage', cost: 35, cd: 18, icon: 'lion', desc: 'For 10s: +35% damage, attacks cannot be interrupted, and fear has no hold on you.', verse: '"The wicked flee when no man pursueth: but the righteous are bold as a lion." — Proverbs 28:1 (KJV)' },
  still_waters: { id: 'still_waters', name: 'Still Waters', cost: 40, cd: 14, icon: 'water', desc: 'Form a pool of light for 6s that restores health to you and your Echoes.', verse: '"He maketh me to lie down in green pastures: he leadeth me beside the still waters." — Psalm 23:2 (KJV)' },
  pillar_fire: { id: 'pillar_fire', name: 'Pillar of Fire', cost: 45, cd: 8, icon: 'pillar', desc: 'Call a towering column of white fire onto the nearest foe ahead, striking many times.', verse: '"...and by night in a pillar of fire, to give them light..." — Exodus 13:21 (KJV)' },
  chains: { id: 'chains', name: 'Chains Broken', cost: 20, cd: 10, icon: 'chains', desc: 'Burst free: cleanse every hindrance, become briefly untouchable, and hurl nearby foes back.', verse: '"...he brought them out of darkness and the shadow of death, and brake their bands in sunder." — Psalm 107:14 (KJV)' },
  armor_light: { id: 'armor_light', name: 'Armor of Light', cost: 60, cd: 40, icon: 'armor', desc: 'Transform for 12s: take 40% less damage, and every swing releases a wave of light.', verse: '"...let us therefore cast off the works of darkness, and let us put on the armour of light." — Romans 13:12 (KJV)' },
};

// ---------- Skill trees ----------

export type TreeId = 'warrior' | 'guardian' | 'commander' | 'lightbearer';
export interface SkillNode {
  id: string;
  tree: TreeId;
  name: string;
  desc: string;
  ranks: number;
  cost: number;
  req: string[];
  row: number;
  col: number;
  grants?: AbilityId;
}
export const TREES: { id: TreeId; name: string; blurb: string; color: string }[] = [
  { id: 'warrior', name: 'Warrior', blurb: 'Blade, combination and critical mastery.', color: '#e6a15a' },
  { id: 'guardian', name: 'Guardian', blurb: 'Parries, defense, healing and endurance.', color: '#7fb3e8' },
  { id: 'commander', name: 'Commander', blurb: 'The strength of the Remnant you lead.', color: '#e8cf7f' },
  { id: 'lightbearer', name: 'Lightbearer', blurb: 'Covenant light shaped into power.', color: '#f4f0e0' },
];
export const SKILLS: SkillNode[] = [
  { id: 'w_edge', tree: 'warrior', name: 'Honed Edge', desc: 'Melee damage: +10% per rank for ranks 1–10, +5% for 11–25, then +2.5% for 26–50. Every rank adds power.', ranks: 50, cost: 1, req: [], row: 0, col: 1 },
  { id: 'w_relentless', tree: 'warrior', name: 'Relentless', desc: 'Your ground combo gains a fourth strike, Rising Verdict, which launches foes.', ranks: 1, cost: 1, req: ['w_edge'], row: 1, col: 0 },
  { id: 'w_keen', tree: 'warrior', name: 'Keen Eye', desc: '+3% critical chance and +10% critical damage per rank. Up to 10 ranks; critical chance caps at 75%.', ranks: 10, cost: 1, req: ['w_edge'], row: 1, col: 2 },
  { id: 'w_lion', tree: 'warrior', name: 'Lion\'s Courage', desc: 'Learn the Lion\'s Courage ability.', ranks: 1, cost: 2, req: ['w_relentless'], row: 2, col: 0, grants: 'lion' },
  { id: 'w_mastery', tree: 'warrior', name: 'Weapon Mastery', desc: 'Charged attacks charge 35% faster and gain a third, devastating level.', ranks: 1, cost: 2, req: ['w_keen'], row: 2, col: 2 },
  { id: 'w_exec', tree: 'warrior', name: 'Executioner', desc: 'Executions deal +60% damage and restore 25 Covenant Energy.', ranks: 1, cost: 2, req: ['w_lion', 'w_mastery'], row: 3, col: 1 },

  { id: 'g_skin', tree: 'guardian', name: 'Iron Skin', desc: 'Each rank reduces remaining incoming damage by 6%. Up to 20 ranks; total damage reduction caps at 90%.', ranks: 20, cost: 1, req: [], row: 0, col: 1 },
  { id: 'g_regen', tree: 'guardian', name: 'Regeneration', desc: 'After 4 seconds unharmed, regenerate 0.75% of maximum health per second per rank. Up to 10 ranks.', ranks: 10, cost: 1, req: [], row: 0, col: 0 },
  { id: 'g_timing', tree: 'guardian', name: 'Perfect Timing', desc: 'Parry window +50%. Perfect parries restore 12 Covenant Energy.', ranks: 1, cost: 1, req: ['g_skin'], row: 1, col: 0 },
  { id: 'g_balm', tree: 'guardian', name: 'Steadfast', desc: '+1 Balm charge, and Balm heals 15% more.', ranks: 1, cost: 1, req: ['g_skin'], row: 1, col: 2 },
  { id: 'g_shield', tree: 'guardian', name: 'Shield of Faith', desc: 'Learn the Shield of Faith ability.', ranks: 1, cost: 2, req: ['g_timing'], row: 2, col: 0, grants: 'shield_faith' },
  { id: 'g_counter', tree: 'guardian', name: 'Shield Counter', desc: 'Counters after a parry deal +70% damage and always stagger.', ranks: 1, cost: 2, req: ['g_timing', 'g_balm'], row: 2, col: 2 },
  { id: 'g_chains', tree: 'guardian', name: 'Chains Broken', desc: 'Learn the Chains Broken ability.', ranks: 1, cost: 2, req: ['g_shield'], row: 3, col: 1, grants: 'chains' },

  { id: 'c_kin', tree: 'commander', name: 'Kinship', desc: 'Echo damage and health: +10% per rank for 1–10, +5% for 11–25, then +2.5% for 26–50. Adds to equipment and leadership bonuses.', ranks: 50, cost: 1, req: [], row: 0, col: 1 },
  { id: 'c_glory', tree: 'commander', name: 'Shared Glory', desc: 'Echoes gain 60% more experience.', ranks: 1, cost: 1, req: ['c_kin'], row: 1, col: 0 },
  { id: 'c_recall', tree: 'commander', name: 'Swift Recall', desc: 'Recalled Echoes are untouchable for 2s and recover 25% health.', ranks: 1, cost: 1, req: ['c_kin'], row: 1, col: 2 },
  { id: 'c_banner', tree: 'commander', name: 'Second Banner', desc: '+1 active Echo slot.', ranks: 1, cost: 2, req: ['c_glory'], row: 2, col: 0 },
  { id: 'c_sync', tree: 'commander', name: 'Coordinated Strike', desc: 'Sync Strike cooldown −40% and damage +50%.', ranks: 1, cost: 2, req: ['c_recall'], row: 2, col: 2 },
  { id: 'c_warden', tree: 'commander', name: 'Warden\'s Mantle', desc: 'You may promote one Echo to Commander: it inspires your army and you (+15% damage nearby).', ranks: 1, cost: 2, req: ['c_banner', 'c_sync'], row: 3, col: 1 },

  { id: 'l_lamp', tree: 'lightbearer', name: 'Lamp of the Word', desc: 'Ability power: +10% per rank for 1–10, +5% for 11–25, then +2.5% for 26–50. Adds to Wisdom and gear; +15 energy per rank.', ranks: 50, cost: 1, req: [], row: 0, col: 1 },
  { id: 'l_waters', tree: 'lightbearer', name: 'Still Waters', desc: 'Learn the Still Waters ability.', ranks: 1, cost: 1, req: ['l_lamp'], row: 1, col: 0, grants: 'still_waters' },
  { id: 'l_radiance', tree: 'lightbearer', name: 'Radiance', desc: '+50% energy regeneration and +30% energy from hits per rank. Up to 10 ranks.', ranks: 10, cost: 1, req: ['l_lamp'], row: 1, col: 2 },
  { id: 'l_pillar', tree: 'lightbearer', name: 'Pillar of Fire', desc: 'Learn the Pillar of Fire ability.', ranks: 1, cost: 2, req: ['l_radiance'], row: 2, col: 2, grants: 'pillar_fire' },
  { id: 'l_well', tree: 'lightbearer', name: 'Wellspring', desc: 'Still Waters lasts 50% longer and also restores Covenant Energy.', ranks: 1, cost: 1, req: ['l_waters'], row: 2, col: 0 },
  { id: 'l_armor', tree: 'lightbearer', name: 'Armor of Light', desc: 'Learn the Armor of Light transformation.', ranks: 1, cost: 3, req: ['l_pillar', 'l_well'], row: 3, col: 1, grants: 'armor_light' },
];

// ---------- Echoes ----------

export type EchoClass = 'Sentinel' | 'Vanguard' | 'Ranger' | 'Herald' | 'Colossus' | 'Warden' | 'Sovereign';
export const ECHO_CLASS_INFO: Record<EchoClass, string> = {
  Sentinel: 'Heavy armored frontline defenders with shields.',
  Vanguard: 'Aggressive sword-wielding melee fighters.',
  Ranger: 'Long-range archers and projectile specialists.',
  Herald: 'Support units providing healing, blessings and buffs.',
  Colossus: 'Massive legendary creatures with devastating attacks.',
  Warden: 'Elite commanders that improve nearby units.',
  Sovereign: 'A raised king: blinding speed, aerial strikes, and command of everything beside it.',
};

export interface EchoSpecies {
  id: string;
  cls: EchoClass;
  stages: { name: string; title: string; desc: string; ability: string }[];
  baseHp: number;
  baseAtk: number;
  /** Level needed to evolve to stage index 1 and 2. */
  evolveLv: [number, number];
  evolveCost: [Record<string, number>, Record<string, number>];
}

export const ECHO_SPECIES: Record<string, EchoSpecies> = {
  locust: {
    id: 'locust',
    cls: 'Sovereign',
    baseHp: 300,
    baseAtk: 38,
    evolveLv: [8, 14],
    evolveCost: [{ covenant_fragment: 3, radiant_core: 1 }, { covenant_fragment: 6, radiant_core: 2 }],
    stages: [
      { name: 'The Locust King', title: 'Stage I', desc: 'The swarm\'s sovereign, his hunger turned to loyalty. Black chitin, scythe claws, wings that blur.', ability: 'King\'s Rend: blinding claw strings and diving strikes. Nearby Echoes fight harder.' },
      { name: 'The Restored', title: 'Stage II', desc: 'Gold seams run through his carapace where the Veil was burned away.', ability: 'Devouring Blur: he is behind his target before the string begins.' },
      { name: 'Wing of the Covenant', title: 'Stage III', desc: 'White-gold wings and a crown of light.', ability: 'Years Restored: his finishers loose crescents of light.' },
    ],
  },
  lion: {
    id: 'lion',
    cls: 'Vanguard',
    baseHp: 220,
    baseAtk: 26,
    evolveLv: [5, 9],
    evolveCost: [{ covenant_fragment: 2, radiant_core: 1 }, { covenant_fragment: 4, radiant_core: 2 }],
    stages: [
      { name: 'Lion of the Den', title: 'Stage I', desc: 'A bronze lion of Babylon\'s gate, the Veil burned out of it. Black bronze now, and a golden mane.', ability: 'Pounce: springs on foes from a distance and rakes them with its claws.' },
      { name: 'Lion of the Gate', title: 'Stage II', desc: 'Gold seams glow along its flanks where the Veil was burned away.', ability: 'Rending Claws: its claws rake twice before it draws back.' },
      { name: 'Dawnmane', title: 'Stage III', desc: 'A mane of white-gold fire.', ability: 'Dawnmane: its pounce lands with a wave of light both ways.' },
    ],
  },
  undying: {
    id: 'undying',
    cls: 'Vanguard',
    baseHp: 280,
    baseAtk: 32,
    evolveLv: [6, 10],
    evolveCost: [{ covenant_fragment: 3, radiant_core: 1 }, { covenant_fragment: 5, radiant_core: 2 }],
    stages: [
      { name: 'Captain of the Undying', title: 'Stage I', desc: 'The shape of how a captain of the fallen host fought, cleansed: black plate, a long spear, the stubs of wings.', ability: 'Spear Line: spear strings and a driving lunge.' },
      { name: 'Captain of the Remnant', title: 'Stage II', desc: 'Gold runs along its plate where the pale host-light used to burn.', ability: 'Long Reach: its lunge carries farther and strikes harder.' },
      { name: 'Unbowed', title: 'Stage III', desc: 'Its spear burns with white fire, and it does not kneel.', ability: 'Unbowed: its spear string ends in a wave of light.' },
    ],
  },
  sentinel: {
    id: 'sentinel',
    cls: 'Sentinel',
    baseHp: 140,
    baseAtk: 14,
    evolveLv: [4, 7],
    evolveCost: [{ covenant_fragment: 2 }, { covenant_fragment: 3, radiant_core: 1 }],
    stages: [
      { name: 'Fallen Sentinel', title: 'Stage I', desc: 'Cracked armor bound with gold, a plain sword and a broken buckler.', ability: 'Guard: raises its shield to draw enemy attacks and block arrows aimed at you.' },
      { name: 'Covenant Guardian', title: 'Stage II', desc: 'Restored black-and-gold plate and a kite shield bearing the covenant sigil.', ability: 'Shield Bash: stuns foes. Nearby allies take 15% less damage.' },
      { name: 'Radiant Warden', title: 'Stage III', desc: 'Resplendent armor crowned with white flame, carrying a blazing tower shield.', ability: 'Wave of Light: its slam releases a rolling wave of light.' },
    ],
  },
  archer: {
    id: 'archer',
    cls: 'Ranger',
    baseHp: 90,
    baseAtk: 12,
    evolveLv: [4, 7],
    evolveCost: [{ covenant_fragment: 2 }, { covenant_fragment: 3, radiant_core: 1 }],
    stages: [
      { name: 'Hollow Archer', title: 'Stage I', desc: 'A hooded marksman whose bow is strung with white fire.', ability: 'Volley: fires arrows of light from range and keeps its distance.' },
      { name: 'Covenant Ranger', title: 'Stage II', desc: 'A gold-trimmed mantle and a glowing quiver.', ability: 'Piercing Shot: every third arrow pierces through all foes.' },
      { name: 'Dawnpiercer', title: 'Stage III', desc: 'A winged crest of light and a bow strung with sunrise.', ability: 'Rain of Dawn: calls a rain of light arrows on its target.' },
    ],
  },
  brute: {
    id: 'brute',
    cls: 'Colossus',
    baseHp: 260,
    baseAtk: 20,
    evolveLv: [5, 9],
    evolveCost: [{ covenant_fragment: 2, iron_scrap: 4 }, { covenant_fragment: 4, radiant_core: 1 }],
    stages: [
      { name: 'Ironbound Brute', title: 'Stage I', desc: 'A hulking frame in riveted iron, its maul bound with gold.', ability: 'Smash: an overhead blow that shakes the ground and breaks guards.' },
      { name: 'Covenant Breaker', title: 'Stage II', desc: 'Black-and-gold plate and a maul that hums with light.', ability: 'Earthbreaker: every smash sends a shockwave rolling along the ground.' },
      { name: 'Mountain of the Remnant', title: 'Stage III', desc: 'Crowned in white flame, slow as a hillside and as hard to move.', ability: 'Unmoved: draws every foe\'s eye and shrugs off half of every blow.' },
    ],
  },
  bulwark: {
    id: 'bulwark',
    cls: 'Sentinel',
    baseHp: 210,
    baseAtk: 12,
    evolveLv: [4, 8],
    evolveCost: [{ covenant_fragment: 2, sentinel_steel: 2 }, { covenant_fragment: 3, radiant_core: 1 }],
    stages: [
      { name: 'Shieldwall Bulwark', title: 'Stage I', desc: 'A tower shield bigger than a door, and the patience to hold it.', ability: 'Shieldwall: stands before you and stops arrows and bolts aimed your way.' },
      { name: 'Covenant Bulwark', title: 'Stage II', desc: 'The shield now bears the covenant sigil in gold.', ability: 'Shove: its shield bash staggers and stuns.' },
      { name: 'Wall of the Remnant', title: 'Stage III', desc: 'A blazing shield that turns back the dark.', ability: 'Bastion: allies near it take 20% less damage.' },
    ],
  },
  knight: {
    id: 'knight',
    cls: 'Vanguard',
    baseHp: 150,
    baseAtk: 17,
    evolveLv: [4, 8],
    evolveCost: [{ covenant_fragment: 2 }, { covenant_fragment: 3, radiant_core: 1 }],
    stages: [
      { name: 'Crimson Knight', title: 'Stage I', desc: 'A duelist of the tower guard, red cloak and quick blade.', ability: 'Riposte: strikes twice in quick succession.' },
      { name: 'Covenant Knight', title: 'Stage II', desc: 'Its crimson is trimmed with gold now.', ability: 'Lunge: closes distance with a driving thrust.' },
      { name: 'Knight of the Morning', title: 'Stage III', desc: 'A blade wreathed in dawn-fire.', ability: 'Three-step: its combos run three strikes deep.' },
    ],
  },
  marshal: {
    id: 'marshal',
    cls: 'Warden',
    baseHp: 300,
    baseAtk: 30,
    evolveLv: [6, 10],
    evolveCost: [{ covenant_fragment: 3, radiant_core: 1 }, { covenant_fragment: 5, radiant_core: 2 }],
    stages: [
      { name: 'The Crimson Marshal', title: 'Stage I', desc: 'The tower\'s greatest knight, his oath given anew. Red cloak, black steel, a sword that never wavers.', ability: 'Marshal\'s Edge: three-strike combos and a blinding lunge. Nearby Echoes fight harder.' },
      { name: 'Marshal of the Covenant', title: 'Stage II', desc: 'Black-and-gold plate under a crimson mantle.', ability: 'Shadowless Step: blinks behind his target before striking.' },
      { name: 'Oathkeeper', title: 'Stage III', desc: 'A crest of white flame and a blade that cuts the dark itself.', ability: 'Edge of Dawn: his finishers loose a crescent of light.' },
    ],
  },
};

export interface EchoInst {
  uid: string;
  species: string;
  level: number;
  xp: number;
  stage: number;
  hp: number;
  commander?: boolean;
  /** Seconds until it can be summoned again after falling. */
  downFor?: number;
  nickname?: string;
  /** Its standing order in battle; none follows the army's mode. */
  order?: EchoOrder;
  /** Specialization is independent of the original creature's appearance. */
  role?: EchoRole;
  /** Preferred enemy group, assigned through squad orders. */
  targetPriority?: 'ranged' | 'boss' | 'crowd';
  /** Original-form imprints absorbed, including the first. */
  absorptions?: number;
}

export type SuperId = 'rally' | 'tempest' | 'dawnfall' | 'renewal';
export const SUPER_MOVES: Record<SuperId, { name: string; icon: string; color: string; desc: string }> = {
  rally: { name: 'Rally the Remnant', icon: 'rally', color: '#ffe6a8', desc: 'An army of light strikes every visible foe twice. Balanced crowd damage.' },
  tempest: { name: 'Umbral Tempest', icon: 'sword', color: '#b7a1ff', desc: 'Five teleporting cuts focus one visible opponent, ending with a devastating guard break. Needs a reachable target.' },
  dawnfall: { name: 'Dawnfall', icon: 'pillar', color: '#ffbb74', desc: 'Three waves of falling light strike every visible foe. Wide-area damage and stagger.' },
  renewal: { name: 'Covenant Renewal', icon: 'water', color: '#a0efc4', desc: 'Restore 45% health and full Energy, revive your active Echoes, and release a defensive burst.' },
};

export type EchoRole = 'guardian' | 'ranger' | 'mage' | 'ninja' | 'fighter' | 'herald';
export const ECHO_ROLES: Record<EchoRole, { name: string; color: string; icon: string; desc: string; signature: string[] }> = {
  guardian: { name: 'Guardian', color: '#8ecbff', icon: 'shield', desc: 'A durable defender that intercepts shots, draws attacks, and grants brief barriers.', signature: ['Aegis: protects nearby allies.', 'Aegis lasts longer; stronger guard.', 'Bastion: the longest barrier and strongest guard.'] },
  ranger: { name: 'Ranger', color: '#f4d388', icon: 'archer_echo', desc: 'A marksman that keeps range, pierces lines, and rains arrows.', signature: ['Rapid light arrows.', 'Every third shot pierces.', 'Rain of Dawn adds six falling arrows.'] },
  mage: { name: 'Mage', color: '#a9a3ff', icon: 'pillar', desc: 'Ranged spellcaster with chilling arcane volleys, fire pillars, and chain lightning. Chilled targets open Frostbreak with a fighter.', signature: ['Arcane Volley: chills the target and fires three homing bolts.', 'Starfire: a targeted pillar joins each volley.', 'Chain Lightning: arcs through three nearby foes.'] },
  ninja: { name: 'Ninja', color: '#c4a0ff', icon: 'dagger', desc: 'Fast flanker with throwing stars, blink combos, and attacking shadow doubles.', signature: ['Mirage Rush: a blink strike and throwing star.', 'Twin Mirage: two shadow doubles strike.', 'Spiral Burst: a third double and a heavy energy hit.'] },
  fighter: { name: 'Fighter', color: '#ffad7d', icon: 'fist', desc: 'A close-range brawler with rapid strings, launching uppercuts, and seismic finishers.', signature: ['Breaker Rush: a powerful launching strike.', 'Seismic finishers send a shockwave.', 'Iron Resolve: each landed blow restores its health.'] },
  herald: { name: 'Healer', color: '#9de6bb', icon: 'water', desc: 'Keeps you and nearby Echoes alive, restores Energy, and fires supporting light bolts.', signature: ['Mending pulse: restores 10% ally health.', 'Restores 14% health and 12 Energy.', 'Restores 18% health and 16 Energy.'] },
};
export const defaultEchoRole = (species: string): EchoRole => species === 'archer' ? 'mage' : species === 'bulwark' ? 'herald' : species === 'marshal' || species === 'locust' || species === 'knight' ? 'ninja' : species === 'brute' || species === 'lion' ? 'fighter' : 'guardian';
export const echoRole = (e: EchoInst): EchoRole => e.role && ECHO_ROLES[e.role] ? e.role : defaultEchoRole(e.species);

/**
 * Individual orders. guard: shield Elior and cut off foes that close on him.
 * hunt: pursue foes anywhere in the fight. flank: circle behind Elior's foe and
 * strike its back. hold: defend a marked spot (Elior can swap back to it).
 * focus: stay on one foe until it falls.
 */
export type EchoOrder = 'guard' | 'hunt' | 'flank' | 'hold' | 'focus';

export const ECHO_LEVEL_CAP = 100;
export const echoXpToNext = (lv: number) => Math.round(lv <= 30 ? 30 + lv * lv * 14 : 12630 + (lv - 30) * 220);
export const TRIAL_REWARDS = ["trial_reaver", "trial_tempest", "trial_plate", "trial_grasp", "trial_sovereign", "trial_crown", "trial_stride", "trial_worldbreaker", "trial_bastion", "trial_ascendancy"];
/** XP for the next level. Past level 30 the climb is linear, so level 100 and beyond is within reach. */
const XP30 = Math.round(30 * Math.pow(30, 1.55) + 6), XP70 = XP30 + 40 * 60;
/**
 * Experience to the next level. Through level 70 (the story's end) it is the curve the chapters are tuned on; past it
 * each level asks more than the last, steeply (×2.2 at 100, ×10 at 200, ×46 at 400), so the endless modes stop
 * handing out levels faster than foes can answer them.
 */
export const xpToNext = (lv: number) => (lv <= 30 ? Math.round(30 * Math.pow(lv, 1.55) + 6) : lv <= 70 ? XP30 + (lv - 30) * 60 : Math.round(XP70 * Math.pow(lv / 70, 2.2)));
/** What the Trial counts a level as when it pays: the full requirement through 70, then only the square root of how
 * much it has grown, so a wave is worth less and less of a level the higher the hero is. */
export const trialXpUnit = (lv: number) => (lv <= 70 ? xpToNext(lv) : Math.round(Math.sqrt(XP70 * xpToNext(lv))));

// ---------- Lore: inscriptions found in the world ----------

export interface LoreEntry {
  id: string;
  title: string;
  ref: string;
  text: string;
  note: string;
}
export const LORE: Record<string, LoreEntry> = {
  jer295: {id:'jer295',title:'The Well-Stone of the Rest',ref:'Jeremiah 29:5 (KJV)',text:'Build ye houses, and dwell in them; and plant gardens, and eat the fruit of them;',note:'Cut into the well-stone at Remnant\'s Rest by its first settlers.'},
  gods_testament: {id:'gods_testament',title:'Micaiah’s Record of the High Places',ref:'Remnant chronicle · Original fiction',text:'They are not gods. They are old powers that took the names men gave them and grew fat on what was burned to them. Dagon of the sea, Molech of the fire, Baal of the storm. Each is stronger than any of us. None of them made the heavens. Stand where they cannot answer, and they will fall the way their altars fall.',note:'Written in the Valley of Hinnom, in a hand that did not shake.'},
  north_testament: {id:'north_testament',title:'Shira’s Note in the Book of Names',ref:'Remnant chronicle · Original fiction',text:'He came over the land like a whirlwind and called himself greater than every god. He wanted this book because it holds the names of people he means to forget. I have kept it. Whoever finds this note: the king is strong, but nobody stands with him. His horsemen follow the winner. When he begins to lose, he will lose alone.',note:'Tucked into the back of the book, in a careful hand.'},
  tyre_testament: {id:'tyre_testament',title:'Keziah’s Tally',ref:'Remnant chronicle · Original fiction',text:'They taught me to count because I was quick, and then they made me count people. A mark for each one, the price beside it, the ship beneath. I kept a second tally where they could not see it, with the names. The prince knows what you will do before you do it; I have watched him read a buyer across the hall. So do not do the same thing twice. And remember what he forgets: he was bought too, long ago, by the thing that stands behind his chair.',note:'Scratched on the inside of a ship’s hold, low down, where a child could reach.'},
  grecia_testament: {id:'grecia_testament',title:'Hanan’s Notes from the Deep',ref:'Remnant chronicle · Original fiction',text:'The shrines of this coast were built to guide ships home. The prince drowned their beacons so no ship would come but his. He runs, and does not rest, and does not touch the ground. Every stone here says the same thing in a different hand: his great horn will break, and four will rise in its place. Do not despair when they do. Stand, as you stood before.',note:'Recovered from the Drowned Library. Bring it to Mara.'},
  cinder_testament: {id:'cinder_testament',title:'The Testament of Free Hands',ref:'Remnant chronicle · Original fiction',text:'We know the names of every chain we forged. We kept this last workshop for hinges, ploughs and cradles. If the furnaces are freed, let no crown decide what our hands are for again.',note:'Rescue Talia in the Last Smithy, then bring this testament to Mara at Ashwatch.'},
  hunt_plague: {id:'hunt_plague',title:'The Green-Stained Record',ref:'Remnant chronicle · Original fiction',text:'Morvane’s wings carry a thousand smaller wings. The green dust is not pollen. It is a road for her army.',note:'Rescue Barak in the grove, then bring this record to Mara at Thawgate.'},
  plague_cinders: {id:'plague_cinders',title:'Beyond the Last Clean Breath',ref:'Remnant chronicle · Original fiction',text:'Azkar’s shadow leaves ash where it falls. The Crown of Cinders has lit the furnaces beyond the marsh, but the swarm has not yet crossed his fire.',note:'Rescue Ezra in the infirmary and bring this warning to Mara. The freed causeway now leads to the Cinders campaign.'},
  eze371: {
    id: 'eze371', title: 'The Valley Stone', ref: 'Ezekiel 37:1–2 (KJV)',
    text: 'The hand of the LORD was upon me, and carried me out in the spirit of the LORD, and set me down in the midst of the valley which was full of bones, And caused me to pass by them round about: and, behold, there were very many in the open valley; and, lo, they were very dry.',
    note: 'A marker stone at the valley\'s edge, older than any kingdom on Mara\'s maps.',
  },
  eze373: {
    id: 'eze373', title: 'The Question', ref: 'Ezekiel 37:3 (KJV)',
    text: 'And he said unto me, Son of man, can these bones live? And I answered, O Lord GOD, thou knowest.',
    note: 'Cut into a giant\'s rib beside the road, at the height of a man\'s eyes.',
  },
  joel14: {
    id: 'joel14', title: 'The Gleaners\' Lament', ref: 'Joel 1:4 (KJV)',
    text: 'That which the palmerworm hath left hath the locust eaten; and that which the locust hath left hath the cankerworm eaten; and that which the cankerworm hath left hath the caterpillar eaten.',
    note: 'Scratched on a field marker where nothing grows any more.',
  },
  prov3027: {
    id: 'prov3027', title: 'The Wise Man\'s Mistake', ref: 'Proverbs 30:27 (KJV)',
    text: 'The locusts have no king, yet go they forth all of them by bands;',
    note: 'Daubed on the hive wall by a traveller. This swarm has a king.',
  },
  exo1014: {
    id: 'exo1014', title: 'The Plague Record', ref: 'Exodus 10:14 (KJV)',
    text: 'And the locusts went up over all the land of Egypt, and rested in all the coasts of Egypt: very grievous were they; before them there were no such locusts as they, neither after them shall be such.',
    note: 'Carved deep in the brood halls, as if someone wanted the swarm to read it.',
  },
  joel225: {
    id: 'joel225', title: 'The Promise in the Hive', ref: 'Joel 2:25 (KJV)',
    text: 'And I will restore to you the years that the locust hath eaten, the cankerworm, and the caterpillar, and the palmerworm, my great army which I sent among you.',
    note: 'Found at the threshold of the brood chamber. The words the Locust King heard as he rose a second time.',
  },
  ps1371: {
    id: 'ps1371', title: 'By the Rivers', ref: 'Psalm 137:1 (KJV)',
    text: 'By the rivers of Babylon, there we sat down, yea, we wept, when we remembered Zion.',
    note: 'Cut into a willow\'s bark by the river, where the captives hang their harps.',
  },
  dan31: {
    id: 'dan31', title: 'The Satrap\'s Proclamation', ref: 'Daniel 3:1 (KJV)',
    text: 'Nebuchadnezzar the king made an image of gold, whose height was threescore cubits, and the breadth thereof six cubits: he set it up in the plain of Dura, in the province of Babylon.',
    note: 'An old decree on the gate, painted over with a new one in the same words.',
  },
  dan35: {
    id: 'dan35', title: 'When Ye Hear the Music', ref: 'Daniel 3:5 (KJV)',
    text: 'That at what time ye hear the sound of the cornet, flute, harp, sackbut, psaltery, dulcimer, and all kinds of musick, ye fall down and worship the golden image that Nebuchadnezzar the king hath set up:',
    note: 'Nailed up on every corner of the Processional Way.',
  },
  dan317: {
    id: 'dan317', title: 'Able to Deliver', ref: 'Daniel 3:17 (KJV)',
    text: 'If it be so, our God whom we serve is able to deliver us from the burning fiery furnace, and he will deliver us out of thine hand, O king.',
    note: 'Scratched into the furnace-hall wall by someone led past it in chains.',
  },
  dan318: {
    id: 'dan318', title: 'But If Not', ref: 'Daniel 3:18 (KJV)',
    text: 'But if not, be it known unto thee, O king, that we will not serve thy gods, nor worship the golden image which thou hast set up.',
    note: 'Written beside the last one, in a steadier hand.',
  },
  dan325: {
    id: 'dan325', title: 'The Fourth in the Fire', ref: 'Daniel 3:25 (KJV)',
    text: 'He answered and said, Lo, I see four men loose, walking in the midst of the fire, and they have no hurt; and the form of the fourth is like the Son of God.',
    note: 'What the satrap\'s own guards cried out at the mouth of the furnace.',
  },
  dan622: {
    id: 'dan622', title: 'The Lions\' Mouths', ref: 'Daniel 6:22 (KJV)',
    text: 'My God hath sent his angel, and hath shut the lions\' mouths, that they have not hurt me: forasmuch as before him innocency was found in me; and also before thee, O king, have I done no hurt.',
    note: 'Carved low on the den wall, by someone who spent a long night here.',
  },
  dan232: {
    id: 'dan232', title: 'Head of Gold, Feet of Clay', ref: 'Daniel 2:32–33 (KJV)',
    text: 'This image\'s head was of fine gold, his breast and his arms of silver, his belly and his thighs of brass, His legs of iron, his feet part of iron and part of clay.',
    note: 'A dream recorded long ago, on a stone the satrap forgot to break.',
  },
  dan234: {
    id: 'dan234', title: 'A Stone Cut Without Hands', ref: 'Daniel 2:34 (KJV)',
    text: 'Thou sawest till that a stone was cut out without hands, which smote the image upon his feet that were of iron and clay, and brake them to pieces.',
    note: 'On the dais itself, half buried in sand.',
  },
  dan235: {
    id: 'dan235', title: 'Like the Chaff', ref: 'Daniel 2:35 (KJV)',
    text: 'Then was the iron, the clay, the brass, the silver, and the gold, broken to pieces together, and became like the chaff of the summer threshingfloors; and the wind carried them away, that no place was found for them: and the stone that smote the image became a great mountain, and filled the whole earth.',
    note: 'All that was left of the Image was the wind.',
  },
  dan244: {
    id: 'dan244', title: 'A Kingdom Never Destroyed', ref: 'Daniel 2:44 (KJV)',
    text: 'And in the days of these kings shall the God of heaven set up a kingdom, which shall never be destroyed: and the kingdom shall not be left to other people, but it shall break in pieces and consume all these kingdoms, and it shall stand for ever.',
    note: 'Barak recited it by the river, the night the plain was empty.',
  },
  // ---------------------------------------------------------------- Chapter V: the writing on the wall
  jer5136: {
    id: 'jer5136', title: 'Her Sea Dried Up', ref: 'Jeremiah 51:36 (KJV)',
    text: 'Therefore thus saith the LORD; Behold, I will plead thy cause, and take vengeance for thee; and I will dry up her sea, and make her springs dry.',
    note: 'Carved on a mooring post where the river used to be. The mud around it is still wet.',
  },
  jer5038: {
    id: 'jer5038', title: 'A Drought upon Her Waters', ref: 'Jeremiah 50:38 (KJV)',
    text: 'A drought is upon her waters; and they shall be dried up: for it is the land of graven images, and they are mad upon their idols.',
    note: 'Scratched into the hull of a stranded boat, in an exile\'s careful hand.',
  },
  isa219: {
    id: 'isa219', title: 'Babylon Is Fallen', ref: 'Isaiah 21:9 (KJV)',
    text: 'And, behold, here cometh a chariot of men, with a couple of horsemen. And he answered and said, Babylon is fallen, is fallen; and all the graven images of her gods he hath broken unto the ground.',
    note: 'Written in charcoal under a feast lantern, while the whole street sang. Someone in the city still remembered.',
  },
  ps629: {
    id: 'ps629', title: 'Lighter than Vanity', ref: 'Psalm 62:9 (KJV)',
    text: 'Surely men of low degree are vanity, and men of high degree are a lie: to be laid in the balance, they are altogether lighter than vanity.',
    note: 'Cut into the rim of a fountain in the hanging gardens, where the great of Babylon walk.',
  },
  dan52: {
    id: 'dan52', title: 'The Vessels of the Temple', ref: 'Daniel 5:2 (KJV)',
    text: 'Belshazzar, whiles he tasted the wine, commanded to bring the golden and silver vessels which his father Nebuchadnezzar had taken out of the temple which was in Jerusalem; that the king, and his princes, his wives, and his concubines, might drink therein.',
    note: 'Hanan says the treasurers kept a list of everything taken from the house of God. This page of it is torn out and nailed to the treasury door.',
  },
  dan54: {
    id: 'dan54', title: 'Gods of Gold and of Stone', ref: 'Daniel 5:4 (KJV)',
    text: 'They drank wine, and praised the gods of gold, and of silver, of brass, of iron, of wood, and of stone.',
    note: 'The feast\'s own toast, painted on the wall above the tables. The paint is still wet.',
  },
  isa451: {
    id: 'isa451', title: 'The Two-Leaved Gates', ref: 'Isaiah 45:1 (KJV)',
    text: 'Thus saith the LORD to his anointed, to Cyrus, whose right hand I have holden, to subdue nations before him; and I will loose the loins of kings, to open before him the two leaved gates; and the gates shall not be shut;',
    note: 'An old prophecy, copied out by an exile and hidden behind a roof tile above the city.',
  },
  prov1611: {
    id: 'prov1611', title: 'A Just Weight', ref: 'Proverbs 16:11 (KJV)',
    text: 'A just weight and balance are the LORD\'s: all the weights of the bag are his work.',
    note: 'Engraved on the foot of the great scales, by the craftsman who made them. He knew whose they were.',
  },
  dan55: {
    id: 'dan55', title: 'The Fingers of a Hand', ref: 'Daniel 5:5 (KJV)',
    text: 'In the same hour came forth fingers of a man\'s hand, and wrote over against the candlestick upon the plaister of the wall of the king\'s palace: and the king saw the part of the hand that wrote.',
    note: 'What you saw in the banquet hall, by the light of the great lampstand.',
  },
  dan525: {
    id: 'dan525', title: 'The Writing That Was Written', ref: 'Daniel 5:25 (KJV)',
    text: 'And this is the writing that was written, MENE, MENE, TEKEL, UPHARSIN.',
    note: 'Four words on the plaster. No one at the feast could read them.',
  },
  dan526: {
    id: 'dan526', title: 'Numbered, Weighed, Divided', ref: 'Daniel 5:26–28 (KJV)',
    text: 'This is the interpretation of the thing: MENE; God hath numbered thy kingdom, and finished it. TEKEL; Thou art weighed in the balances, and art found wanting. PERES; Thy kingdom is divided, and given to the Medes and Persians.',
    note: 'As old Hanan read it aloud to the whole hall.',
  },
  dan530: {
    id: 'dan530', title: 'In That Night', ref: 'Daniel 5:30 (KJV)',
    text: 'In that night was Belshazzar the king of the Chaldeans slain.',
    note: 'The king\'s night, and the Lord of the Feast\'s too. By morning the city had new masters.',
  },
  dan221: {
    id: 'dan221', title: 'He Removeth Kings', ref: 'Daniel 2:21 (KJV)',
    text: 'And he changeth the times and the seasons: he removeth kings, and setteth up kings: he giveth wisdom unto the wise, and knowledge to them that know understanding:',
    note: 'Hanan\'s blessing over the camp in the reeds, the morning after.',
  },
  dan104: {
    id: 'dan104', title: 'By the Great River', ref: 'Daniel 10:4 (KJV)',
    text: 'And in the four and twentieth day of the first month, as I was by the side of the great river, which is Hiddekel;',
    note: 'Cut into a flat stone by the water, where Hanan kneels to pray.',
  },
  dan82: {
    id: 'dan82', title: 'At Shushan in the Palace', ref: 'Daniel 8:2 (KJV)',
    text: 'And I saw in a vision; and it came to pass, when I saw, that I was at Shushan in the palace, which is in the province of Elam; and I saw in a vision, and I was by the river of Ulai.',
    note: 'Scratched on a reed-cutter\'s post in the marshes of Ulai. Someone stood here and saw further than the palace.',
  },
  deu3217: {
    id: 'deu3217', title: 'Gods Whom They Knew Not', ref: 'Deuteronomy 32:17 (KJV)',
    text: 'They sacrificed unto devils, not to God; to gods whom they knew not, to new gods that came newly up, whom your fathers feared not.',
    note: 'Written in a Judean hand across the base of a roadside shrine. The offerings on it were still warm.',
  },
  ps827: {
    id: 'ps827', title: 'Like One of the Princes', ref: 'Psalm 82:6–7 (KJV)',
    text: 'I have said, Ye are gods; and all of you are children of the most High. But ye shall die like men, and fall like one of the princes.',
    note: 'Painted small, low on the gate of Shushan, under the winged bulls. Whoever wrote it did not want the guards to see.',
  },
  isa1412: {
    id: 'isa1412', title: 'Son of the Morning', ref: 'Isaiah 14:12 (KJV)',
    text: 'How art thou fallen from heaven, O Lucifer, son of the morning! how art thou cut down to the ground, which didst weaken the nations!',
    note: 'On a column in the hall of a hundred columns, where every other carving praises a king.',
  },
  eph22: {
    id: 'eph22', title: 'The Prince of the Power of the Air', ref: 'Ephesians 2:2 (KJV)',
    text: 'Wherein in time past ye walked according to the course of this world, according to the prince of the power of the air, the spirit that now worketh in the children of disobedience:',
    note: 'Burned into the first step of the ziggurat, as if by lightning.',
  },
  jude16: {
    id: 'jude16', title: 'Their First Estate', ref: 'Jude 1:6 (KJV)',
    text: 'And the angels which kept not their first estate, but left their own habitation, he hath reserved in everlasting chains under darkness unto the judgment of the great day.',
    note: 'Written on a broken link of chain as long as a man, hanging over nothing in the high places.',
  },
  ezek2817: {
    id: 'ezek2817', title: 'Lifted Up Because of Thy Beauty', ref: 'Ezekiel 28:17 (KJV)',
    text: 'Thine heart was lifted up because of thy beauty, thou hast corrupted thy wisdom by reason of thy brightness: I will cast thee to the ground, I will lay thee before kings, that they may behold thee.',
    note: 'At the foot of the prince\'s throne, where a petitioner would kneel.',
  },
  pet24: {
    id: 'pet24', title: 'The Angels That Sinned', ref: '2 Peter 2:4 (KJV)',
    text: 'For if God spared not the angels that sinned, but cast them down to hell, and delivered them into chains of darkness, to be reserved unto judgment;',
    note: 'What came to mind as the Prince of the Storm was thrown down.',
  },
  eph613: {
    id: 'eph613', title: 'Having Done All, to Stand', ref: 'Ephesians 6:12–13 (KJV)',
    text: 'For we wrestle not against flesh and blood, but against principalities, against powers, against the rulers of the darkness of this world, against spiritual wickedness in high places. Wherefore take unto you the whole armour of God, that ye may be able to withstand in the evil day, and having done all, to stand.',
    note: 'Before the throne of the prince of Persia. You do not have to win. You have to stand.',
  },
  dan1013: {
    id: 'dan1013', title: 'One and Twenty Days', ref: 'Daniel 10:13 (KJV)',
    text: 'But the prince of the kingdom of Persia withstood me one and twenty days: but, lo, Michael, one of the chief princes, came to help me; and I remained there with the kings of Persia.',
    note: 'The twenty-first day. The light above the throne, and the one who came down in it.',
  },
  col215: {
    id: 'col215', title: 'Triumphing over Them', ref: 'Colossians 2:15 (KJV)',
    text: 'And having spoiled principalities and powers, he made a shew of them openly, triumphing over them in it.',
    note: 'Where the prince\'s throne stood, there is only light.',
  },
  dan1056: {
    id: 'dan1056', title: 'A Certain Man Clothed in Linen', ref: 'Daniel 10:5–6 (KJV)',
    text: 'Then I lifted up mine eyes, and looked, and behold a certain man clothed in linen, whose loins were girded with fine gold of Uphaz: His body also was like the beryl, and his face as the appearance of lightning, and his eyes as lamps of fire, and his arms and his feet like in colour to polished brass, and the voice of his words like the voice of a multitude.',
    note: 'What Hanan saw by the river. The rest of the camp saw nothing, and were afraid anyway.',
  },
  dan1012: {
    id: 'dan1012', title: 'Thy Words Were Heard', ref: 'Daniel 10:12 (KJV)',
    text: 'Then said he unto me, Fear not, Daniel: for from the first day that thou didst set thine heart to understand, and to chasten thyself before thy God, thy words were heard, and I am come for thy words.',
    note: 'As Hanan repeated it to the camp, weeping.',
  },
  dan1019: {
    id: 'dan1019', title: 'Be Strong, Yea, Be Strong', ref: 'Daniel 10:19 (KJV)',
    text: 'And said, O man greatly beloved, fear not: peace be unto thee, be strong, yea, be strong. And when he had spoken unto me, I was strengthened, and said, Let my lord speak; for thou hast strengthened me.',
    note: 'Hanan stood up from the ground for the first time in three weeks.',
  },
  dan85: {
    id: 'dan85', title: 'An He Goat from the West', ref: 'Daniel 8:5 (KJV)',
    text: 'And as I was considering, behold, an he goat came from the west on the face of the whole earth, and touched not the ground: and the goat had a notable horn between his eyes.',
    note: 'Carved over the door of a sea-shrine on the coast of Chittim.',
  },
  dan88: {
    id: 'dan88', title: 'Toward the Four Winds', ref: 'Daniel 8:8 (KJV)',
    text: 'Therefore the he goat waxed very great: and when he was strong, the great horn was broken; and for it came up four notable ones toward the four winds of heaven.',
    note: 'Painted on the ceiling of the Sunken Temple, where only swimmers see it now.',
  },
  dan821: {
    id: 'dan821', title: 'The King of Grecia', ref: 'Daniel 8:21 (KJV)',
    text: 'And the rough goat is the king of Grecia: and the great horn that is between his eyes is the first king.',
    note: 'Cut into the cliff road below the prince’s throne.',
  },
  ps965: {
    id: 'ps965', title: 'The Gods of the Nations', ref: 'Psalm 96:5 (KJV)',
    text: 'For all the gods of the nations are idols: but the LORD made the heavens.',
    note: 'Scratched into the doorpost of the camp below Carmel by someone who had seen the high places.',
  },
  sam53: {
    id: 'sam53', title: 'Dagon Was Fallen', ref: '1 Samuel 5:3 (KJV)',
    text: 'And when they of Ashdod arose early on the morrow, behold, Dagon was fallen upon his face to the earth before the ark of the LORD. And they took Dagon, and set him in his place again.',
    note: 'Cut into the floor of the House of Dagon, where the worshippers would have to step over it.',
  },
  lev1821: {
    id: 'lev1821', title: 'Not Through the Fire', ref: 'Leviticus 18:21 (KJV)',
    text: 'And thou shalt not let any of thy seed pass through the fire to Molech, neither shalt thou profane the name of thy God: I am the LORD.',
    note: 'Painted over the furnace mouth in the Valley of Hinnom, half burned away.',
  },
  kgs1821: {
    id: 'kgs1821', title: 'Between Two Opinions', ref: '1 Kings 18:21 (KJV)',
    text: 'And Elijah came unto all the people, and said, How long halt ye between two opinions? if the LORD be God, follow him: but if Baal, then follow him. And the people answered him not a word.',
    note: 'Carved on the last stair of the high places, below the seat of the gods.',
  },
  dan1136: {
    id: 'dan1136', title: 'According to His Will', ref: 'Daniel 11:36 (KJV)',
    text: 'And the king shall do according to his will; and he shall exalt himself, and magnify himself above every god, and shall speak marvellous things against the God of gods, and shall prosper till the indignation be accomplished: for that that is determined shall be done.',
    note: 'Cut into a fallen tent pole at the edge of the king\'s camp.',
  },
  dan124: {
    id: 'dan124', title: 'Seal the Book', ref: 'Daniel 12:4 (KJV)',
    text: 'But thou, O Daniel, shut up the words, and seal the book, even to the time of the end: many shall run to and fro, and knowledge shall be increased.',
    note: 'Lettered over the vault where the book of names was kept.',
  },
  dan122: {
    id: 'dan122', title: 'Them That Sleep', ref: 'Daniel 12:2 (KJV)',
    text: 'And many of them that sleep in the dust of the earth shall awake, some to everlasting life, and some to shame and everlasting contempt.',
    note: 'Carved on a marker stone in the field the king\'s soldiers have been digging up.',
  },
  ezk2713: {
    id: 'ezk2713', title: 'The Persons of Men', ref: 'Ezekiel 27:13 (KJV)',
    text: 'Javan, Tubal, and Meshech, they were thy merchants: they traded the persons of men and vessels of brass in thy market.',
    note: 'Painted over the gate of the fairs, as a merchant paints his prices.',
  },
  ezk282: {
    id: 'ezk282', title: 'I Am a God', ref: 'Ezekiel 28:2 (KJV)',
    text: 'Son of man, say unto the prince of Tyrus, Thus saith the Lord GOD; Because thine heart is lifted up, and thou hast said, I am a God, I sit in the seat of God, in the midst of the seas; yet thou art a man, and not God, though thou set thine heart as the heart of God:',
    note: 'Cut into the lintel of the storehouse, under the prince’s own seal.',
  },
  ezk2734: {
    id: 'ezk2734', title: 'Broken by the Seas', ref: 'Ezekiel 27:34 (KJV)',
    text: 'In the time when thou shalt be broken by the seas in the depths of the waters thy merchandise and all thy company in the midst of thee shall fall.',
    note: 'Scratched by many hands on a rib of the hold, below the waterline.',
  },
  ezk2819: {
    id: 'ezk2819', title: 'Never Any More', ref: 'Ezekiel 28:19 (KJV)',
    text: 'All they that know thee among the people shall be astonished at thee: thou shalt be a terror, and never shalt thou be any more.',
    note: 'On the last stone of the sea wall, facing the open water.',
  },
  ezk382: {
    id: 'ezk382', title: 'Set Thy Face Against Gog', ref: 'Ezekiel 38:2 (KJV)',
    text: 'Son of man, set thy face against Gog, the land of Magog, the chief prince of Meshech and Tubal, and prophesy against him,',
    note: 'Copied by a watchman onto the doorpost of the lookout, years before anyone climbed it to keep watch.',
  },
  ezk389: {
    id: 'ezk389', title: 'Like a Storm', ref: 'Ezekiel 38:9 (KJV)',
    text: 'Thou shalt ascend and come like a storm, thou shalt be like a cloud to cover the land, thou, and all thy bands, and many people with thee.',
    note: 'Read aloud from the top of the lookout, the moment the dust rose on the northern road.',
  },
  ezk3811: {
    id: 'ezk3811', title: 'Unwalled Villages', ref: 'Ezekiel 38:11 (KJV)',
    text: 'And thou shalt say, I will go up to the land of unwalled villages; I will go to them that are at rest, that dwell safely, all of them dwelling without walls, and having neither bars nor gates,',
    note: 'Carved on the lintel of the first house built in Beth-shalom, where there was no gate to carve it on.',
  },
  ezk3815: {
    id: 'ezk3815', title: 'Out of the North Parts', ref: 'Ezekiel 38:15 (KJV)',
    text: 'And thou shalt come from thy place out of the north parts, thou, and many people with thee, all of them riding upon horses, a great company, and a mighty army:',
    note: 'Scratched on a milestone of the northern road by someone who saw them pass.',
  },
  ezk3816: {
    id: 'ezk3816', title: 'A Cloud to Cover the Land', ref: 'Ezekiel 38:16 (KJV)',
    text: 'And thou shalt come up against my people of Israel, as a cloud to cover the land; it shall be in the latter days, and I will bring thee against my land, that the heathen may know me, when I shall be sanctified in thee, O Gog, before their eyes.',
    note: 'On a standard of the host, written by its own scribes, who did not know what it meant.',
  },
  ezk3819: {
    id: 'ezk3819', title: 'A Great Shaking', ref: 'Ezekiel 38:19 (KJV)',
    text: 'For in my jealousy and in the fire of my wrath have I spoken, Surely in that day there shall be a great shaking in the land of Israel;',
    note: 'On a boundary stone that the ground has split in two.',
  },
  ezk3820: {
    id: 'ezk3820', title: 'Every Wall Shall Fall', ref: 'Ezekiel 38:20 (KJV)',
    text: 'So that the fishes of the sea, and the fowls of the heaven, and the beasts of the field, and all creeping things that creep upon the earth, and all the men that are upon the face of the earth, shall shake at my presence, and the mountains shall be thrown down, and the steep places shall fall, and every wall shall fall to the ground.',
    note: 'On the one piece of the wall still standing.',
  },
  ezk3821: {
    id: 'ezk3821', title: 'Against His Brother', ref: 'Ezekiel 38:21 (KJV)',
    text: 'And I will call for a sword against him throughout all my mountains, saith the Lord GOD: every man\'s sword shall be against his brother.',
    note: 'Cut into the shaft of a broken spear, in the camp where the host turned on itself.',
  },
  ezk3822: {
    id: 'ezk3822', title: 'Great Hailstones', ref: 'Ezekiel 38:22 (KJV)',
    text: 'And I will plead against him with pestilence and with blood; and I will rain upon him, and upon his bands, and upon the many people that are with him, an overflowing rain, and great hailstones, fire, and brimstone.',
    note: 'Spoken over the summit as the cloud broke.',
  },
  ezk3823: {
    id: 'ezk3823', title: 'They Shall Know', ref: 'Ezekiel 38:23 (KJV)',
    text: 'Thus will I magnify myself, and sanctify myself; and I will be known in the eyes of many nations, and they shall know that I am the LORD.',
    note: 'Written in the ash of the summit, though no one saw who wrote it.',
  },
  ezk399: {
    id: 'ezk399', title: 'Burn the Weapons', ref: 'Ezekiel 39:9 (KJV)',
    text: 'And they that dwell in the cities of Israel shall go forth, and shall set on fire and burn the weapons, both the shields and the bucklers, the bows and the arrows, and the handstaves, and the spears, and they shall burn them with fire seven years:',
    note: 'On a cairn of spears, waiting for the fire.',
  },
  ezk3911: {
    id: 'ezk3911', title: 'The Valley of Hamongog', ref: 'Ezekiel 39:11 (KJV)',
    text: 'And it shall come to pass in that day, that I will give unto Gog a place there of graves in Israel, the valley of the passengers on the east of the sea: and it shall stop the noses of the passengers: and there shall they bury Gog and all his multitude: and they shall call it The valley of Hamongog.',
    note: 'On the first marker set at the mouth of the valley.',
  },
  ezk3912: {
    id: 'ezk3912', title: 'To Cleanse the Land', ref: 'Ezekiel 39:12 (KJV)',
    text: 'And seven months shall the house of Israel be burying of them, that they may cleanse the land.',
    note: 'On the last of the seven markers, set where the burying is done.',
  },
  ezk3929: {
    id: 'ezk3929', title: 'Neither Will I Hide My Face', ref: 'Ezekiel 39:29 (KJV)',
    text: 'Neither will I hide my face any more from them: for I have poured out my spirit upon the house of Israel, saith the Lord GOD.',
    note: 'Carved over the door of the house, above the threshold.',
  },
  ezk471: {
    id: 'ezk471', title: 'From Under the Threshold', ref: 'Ezekiel 47:1 (KJV)',
    text: 'Afterward he brought me again unto the door of the house; and, behold, waters issued out from under the threshold of the house eastward: for the forefront of the house stood toward the east, and the waters came down from under from the right side of the house, at the south side of the altar.',
    note: 'On the step of the house, wet, where the water runs over it.',
  },
  ezk473: {
    id: 'ezk473', title: 'To the Ankles', ref: 'Ezekiel 47:3 (KJV)',
    text: 'And when the man that had the line in his hand went forth eastward, he measured a thousand cubits, and he brought me through the waters; the waters were to the ankles.',
    note: 'On the first marker of the river, a thousand cubits from the house.',
  },
  ezk474: {
    id: 'ezk474', title: 'To the Knees, To the Loins', ref: 'Ezekiel 47:4 (KJV)',
    text: 'Again he measured a thousand, and brought me through the waters; the waters were to the knees. Again he measured a thousand, and brought me through; the waters were to the loins.',
    note: 'On the second and third markers, half under the water.',
  },
  ezk475: {
    id: 'ezk475', title: 'Waters to Swim In', ref: 'Ezekiel 47:5 (KJV)',
    text: 'Afterward he measured a thousand; and it was a river that I could not pass over: for the waters were risen, waters to swim in, a river that could not be passed over.',
    note: 'On the fourth marker, which only a swimmer can read.',
  },
  ezk479: {
    id: 'ezk479', title: 'Every Thing Shall Live', ref: 'Ezekiel 47:9 (KJV)',
    text: 'And it shall come to pass, that every thing that liveth, which moveth, whithersoever the rivers shall come, shall live: and there shall be a very great multitude of fish, because these waters shall come thither: for they shall be healed; and every thing shall live whither the river cometh.',
    note: 'On a stone where the river meets the sea, with fish around it.',
  },
  ezk4712: {
    id: 'ezk4712', title: 'The Leaf for Medicine', ref: 'Ezekiel 47:12 (KJV)',
    text: 'And by the river upon the bank thereof, on this side and on that side, shall grow all trees for meat, whose leaf shall not fade, neither shall the fruit thereof be consumed: it shall bring forth new fruit according to his months, because their waters they issued out of the sanctuary: and the fruit thereof shall be for meat, and the leaf thereof for medicine.',
    note: 'On the bark of the first tree by the river, grown over the words as if it meant to keep them.',
  },
  ezk4711: {
    id: 'ezk4711', title: 'Given to Salt', ref: 'Ezekiel 47:11 (KJV)',
    text: 'But the miry places thereof and the marshes thereof shall not be healed; they shall be given to salt.',
    note: 'On a white stone at the edge of the marsh, crusted over, where nothing grows.',
  },
  dan1145: {
    id: 'dan1145', title: 'None Shall Help Him', ref: 'Daniel 11:45 (KJV)',
    text: 'And he shall plant the tabernacles of his palace between the seas in the glorious holy mountain; yet he shall come to his end, and none shall help him.',
    note: 'Scratched into the rock on the last climb of the holy mountain.',
  },
  dan1020: {
    id: 'dan1020', title: 'The Prince of Grecia Shall Come', ref: 'Daniel 10:20 (KJV)',
    text: 'Then said he, Knowest thou wherefore I come unto thee? and now will I return to fight with the prince of Persia: and when I am gone forth, lo, the prince of Grecia shall come.',
    note: 'The last thing Hanan heard by the river. The war is not over.',
  },
  isa432: {
    id: 'isa432', title: 'Through the Fire', ref: 'Isaiah 43:2 (KJV)',
    text: 'When thou passest through the waters, I will be with thee; and through the rivers, they shall not overflow thee: when thou walkest through the fire, thou shalt not be burned; neither shall the flame kindle upon thee.',
    note: 'Talia sang it walking out of the furnace.',
  },
  eze3710: {
    id: 'eze3710', title: 'An Exceeding Great Army', ref: 'Ezekiel 37:10 (KJV)',
    text: 'So I prophesied as he commanded me, and the breath came into them, and they lived, and stood up upon their feet, an exceeding great army.',
    note: 'Mara read it aloud the night the valley was quiet again.',
  },
  gen111: {
    id: 'gen111', title: 'The Waystone at the Pass', ref: 'Genesis 11:1–2 (KJV)',
    text: 'And the whole earth was of one language, and of one speech. And it came to pass, as they journeyed from the east, that they found a plain in the land of Shinar; and they dwelt there.',
    note: 'An old boundary stone where the mountain road comes down onto the plain.',
  },
  gen113: {
    id: 'gen113', title: 'The Brickmakers\' Tally', ref: 'Genesis 11:3 (KJV)',
    text: 'And they said one to another, Go to, let us make brick, and burn them throughly. And they had brick for stone, and slime had they for morter.',
    note: 'Pressed into a fired brick, beside thousands of tally marks.',
  },
  gen114: {
    id: 'gen114', title: 'The Builders\' Oath', ref: 'Genesis 11:4 (KJV)',
    text: 'And they said, Go to, let us build us a city and a tower, whose top may reach unto heaven; and let us make us a name, lest we be scattered abroad upon the face of the whole earth.',
    note: 'Painted in pitch across the side of the great kiln. Someone has scratched out the word "name" and written it again, larger.',
  },
  gen116: {
    id: 'gen116', title: 'The Gate Lintel', ref: 'Genesis 11:6 (KJV)',
    text: 'And the LORD said, Behold, the people is one, and they have all one language; and this they begin to do: and now nothing will be restrained from them, which they have imagined to do.',
    note: 'Cut into a fallen lintel stone, half buried before the Tower Gate.',
  },
  gen117: {
    id: 'gen117', title: 'The Hall of Tongues', ref: 'Genesis 11:7 (KJV)',
    text: 'Go to, let us go down, and there confound their language, that they may not understand one another\'s speech.',
    note: 'The only words in the hall still written in a script you can read. Every other wall is covered in letters that slide away from the eye.',
  },
  gen119: {
    id: 'gen119', title: 'The Guard\'s Prayer', ref: 'Genesis 11:9 (KJV)',
    text: 'Therefore is the name of it called Babel; because the LORD did there confound the language of all the earth: and from thence did the LORD scatter them abroad upon the face of all the earth.',
    note: 'Scratched inside a guardsman\'s shield, where only its bearer would see it.',
  },
  prov1618: {
    id: 'prov1618', title: 'The Overseer\'s Ledger', ref: 'Proverbs 16:18 (KJV)',
    text: 'Pride goeth before destruction, and an haughty spirit before a fall.',
    note: 'The last line in a ledger of bricks and quotas, in a different hand from the rest.',
  },
  prov1810: {
    id: 'prov1810', title: 'The Stair Inscription', ref: 'Proverbs 18:10 (KJV)',
    text: 'The name of the LORD is a strong tower: the righteous runneth into it, and is safe.',
    note: 'Carved low on the first stair, where the builders would not see it.',
  },
  tim47: {
    id: 'tim47', title: 'The Marshal\'s Oath', ref: '2 Timothy 4:7 (KJV)',
    text: 'I have fought a good fight, I have finished my course, I have kept the faith:',
    note: 'Engraved on the arm of the empty throne. The Marshal never sat in it.',
  },
  ruth116: {
    id: 'ruth116', title: 'An Oath Renewed', ref: 'Ruth 1:16 (KJV)',
    text: 'And Ruth said, Intreat me not to leave thee, or to return from following after thee: for whither thou goest, I will go; and where thou lodgest, I will lodge: thy people shall be my people, and thy God my God:',
    note: 'The words the Crimson Marshal spoke, kneeling, when he took up his sword again.',
  },
  isa211: {
    id: 'isa211', title: 'The Fallen Tower', ref: 'Isaiah 2:11 (KJV)',
    text: 'The lofty looks of man shall be humbled, and the haughtiness of men shall be bowed down, and the LORD alone shall be exalted in that day.',
    note: 'Mara found it in her father\'s notes on Shinar, under a drawing of a tower that has fallen before.',
  },
  eph612: {
    id: 'eph612', title: 'The Chamber Inscription', ref: 'Ephesians 6:12 (KJV)',
    text: 'For we wrestle not against flesh and blood, but against principalities, against powers, against the rulers of the darkness of this world, against spiritual wickedness in high places.',
    note: 'Carved above the broken relic. The husks were once people; the true enemy was never them.',
  },
  eph610: {
    id: 'eph610', title: 'The Cistern Stone', ref: 'Ephesians 6:10–11 (KJV)',
    text: 'Finally, my brethren, be strong in the Lord, and in the power of his might. Put on the whole armour of God, that ye may be able to stand against the wiles of the devil.',
    note: 'Scratched into a cistern pillar by someone who hid here during the fall of Hearthward.',
  },
  cor104: {
    id: 'cor104', title: 'The Archive Seal', ref: '2 Corinthians 10:4 (KJV)',
    text: '(For the weapons of our warfare are not carnal, but mighty through God to the pulling down of strong holds;)',
    note: 'Pressed into the wax of an archive door. Mara says her teachers copied this verse before every lesson.',
  },
  isa4031: {
    id: 'isa4031', title: 'The Plume Shrine', ref: 'Isaiah 40:31 (KJV)',
    text: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.',
    note: 'Above a niche holding a single white plume, untouched by the ash.',
  },
  josh620: {
    id: 'josh620', title: 'The Horn Shrine', ref: 'Joshua 6:20 (KJV)',
    text: 'So the people shouted when the priests blew with the trumpets: and it came to pass, when the people heard the sound of the trumpet, and the people shouted with a great shout, that the wall fell down flat, so that the people went up into the city, every man straight before him, and they took the city.',
    note: 'Walls are not always stone. Mara believes the old wardens told this story before every siege.',
  },
  rom1221: {
    id: 'rom1221', title: 'The Gate Lintel', ref: 'Romans 12:21 (KJV)',
    text: 'Be not overcome of evil, but overcome evil with good.',
    note: 'Cut into the lintel of Hearthward\'s gate, worn smooth by hands touching it on the way out.',
  },
  ps11545: {
    id: 'ps11545', title: 'The Idol\'s Plinth', ref: 'Psalm 115:4–5 (KJV)',
    text: 'Their idols are silver and gold, the work of men\'s hands. They have mouths, but they speak not: eyes have they, but they see not:',
    note: 'Half-buried at the foot of the Gilded Idol, as if the old kingdom tried to hide its own warning.',
  },
  judg615: {
    id: 'judg615', title: 'The Watchman\'s Psalter', ref: 'Judges 6:15 (KJV)',
    text: 'And he said unto him, Oh my Lord, wherewith shall I save Israel? behold, my family is poor in Manasseh, and I am the least in my father\'s house.',
    note: 'A page Tobiah keeps folded in his boot. "If the least could be sent," he says, "so can we."',
  },
  rev1211: {
    id: 'rev1211', title: 'The Martyrs\' Wall', ref: 'Revelation 12:11 (KJV)',
    text: 'And they overcame him by the blood of the Lamb, and by the word of their testimony; and they loved not their lives unto the death.',
    note: 'Names surround it — the wardens of Hearthward who held the gate during the first night of the Veil.',
  },
  mark1043: {
    id: 'mark1043', title: 'The Servant\'s Word', ref: 'Mark 10:43–44 (KJV)',
    text: 'But so shall it not be among you: but whosoever will be great among you, shall be your minister: And whosoever of you will be the chiefest, shall be servant of all.',
    note: 'Azriel recited this when he gave you the Signet. "Remember who the strength is for."',
  },
  eze374: {
    id: 'eze374', title: 'The Valley Fragment', ref: 'Ezekiel 37:4 (KJV)',
    text: 'Again he said unto me, Prophesy upon these bones, and say unto them, O ye dry bones, hear the word of the LORD.',
    note: 'Mara deciphered it from the relic\'s edge. It points east, to the Valley of Bones.',
  },
};
