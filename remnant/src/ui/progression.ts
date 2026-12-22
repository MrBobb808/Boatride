import { G } from '../game/ctx';
import { ITEMS, FAMILY_NAMES, SLOT_NAMES, type Slot } from '../game/data';
import { CONTRACT_IDS, CONTRACTS, GEAR_SETS, WEAPON_FAMILIES, MASTERY_PERKS, MASTERY_XP, masteryRank, masteryXp, contractPrize, contractTier, contractWins } from '../game/progression';
import { startTraining, trainingOpen, trainingStarts } from '../game/chapters';
import { h, btn } from './dom';
import { int } from './fmt';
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
    h('p', { class: 'note', style: 'padding-top:8px' }, 'Five-wave contracts, under Chapters, give all three pieces of a set in three wins; later wins improve them, up to +10. Only worn pieces count.'),
    h('div', { class: 'cols' }, CONTRACT_IDS.map((id) => {
      const set = GEAR_SETS[id], worn = d.sets[id];
      return h('div', { class: 'ms', 'data-set': id },
        h('div', { class: 'ln' }, h('span', { class: 'nm' }, set.name), h('b', null, `${worn} of 3 worn`)),
        set.pieces.map((piece) => { const item = s.inventory.find((it) => it.id === piece), base = ITEMS[piece]; return has(!!item, `${base.name}${item?.plus ? ` +${item.plus}` : ''}, ${SLOT_NAMES[base.slot as Slot].toLowerCase()}`); }),
        h('p', { class: worn >= 2 ? 'has gain' : '' }, h('span', null, `Two worn: ${set.two}`)), h('p', { class: worn >= 3 ? 'has gain' : '' }, h('span', null, `All three: ${set.three}`)),
        h('p', null, `From ${CONTRACTS[id].name}.`));
    })));
}

export function contractBoard(close: () => void) {
  if (!trainingOpen()) return null;
  const R = G.world.story.ch3.rounds;
  const busy = G.world.bossActive || G.world.transitioning;
  const starts = trainingStarts();
  let from = 1;
  const waveButtons: HTMLButtonElement[] = [];
  const wavePicker = h('div', { class: 'ch-waves', role: 'group', 'aria-label': 'Contract starting wave' }, starts.map(w => {
    const button = btn(`Wave ${w}`, () => {
      from = w;
      for (const b of waveButtons) { const selected = b.dataset.wave === String(w); b.classList.toggle('primary', selected); b.setAttribute('aria-pressed', String(selected)); }
    }, 'btn small' + (w === 1 ? ' primary' : ''), { 'data-wave': String(w), 'data-k': 'contract_from_' + w, 'aria-pressed': String(w === 1) });
    waveButtons.push(button); return button;
  }));
  return h('div', { class: 'contract-board' },
    h('div', { class: 'eyebrow' }, 'Choose your next hunt'),
    h('h3', null, 'Five-wave contracts'),
    h('p', { class: 'muted' }, 'Clear five consecutive waves for guaranteed legendary set gear, silver and forge fragments. Keep fighting afterward with the restrictions lifted. Falling or leaving early ends the attempt. Contracts are optional and unranked; blessings and normal wave rewards still apply.'),
    R.active && R.contract ? h('p', { class: 'up', 'data-k': 'contract_status' }, `${CONTRACTS[R.contract].name} · ${R.contractCleared}/5 cleared${R.contractComplete ? ' · reward saved; restrictions lifted' : ' · contract active'}`) : null,
    h('div', { class: 'contract-start' }, h('span', null, 'Starting wave'), wavePicker),
    h('div', { class: 'progression-grid' }, CONTRACT_IDS.map(id => {
      const c = CONTRACTS[id], prize = contractPrize(G.save, id), tier = contractTier(G.save, id), set = GEAR_SETS[id];
      const existing = G.save.inventory.find(it => it.id === prize.id);
      const hasGain = !existing || existing.plus < prize.plus;
      return h('div', { class: 'progression-card', 'data-contract': id },
        h('div', { class: 'eyebrow', style: `color:${set.color}` }, `Tier ${tier + 1} · ${contractWins(G.save, id)} completed`),
        h('h4', null, c.name),
        h('p', { class: 'muted' }, c.rule),
        tier ? h('small', { class: 'muted' }, `Tier adds ${tier * 10}% enemy health and ${tier * 5}% enemy damage, multiplied with this contract's rules.`) : null,
        h('p', { class: 'contract-prize' }, `${existing ? 'Improve' : 'Collect'} ${ITEMS[prize.id].name}${prize.plus ? ` to at least +${prize.plus}` : ''}`),
        h('small', { class: 'muted' }, `${set.name} · ${250 * (prize.plus + 1)} silver · ${2 + prize.plus} covenant fragments${!hasGain ? ' · piece already at this rank' : ''}`),
        btn(`Take ${c.name}`, () => { close(); startTraining(from, false, undefined, id); }, 'btn small', { disabled: busy || R.active, 'data-k': 'contract_' + id }),
      );
    })),
    h('small', { class: 'muted' }, R.active ? 'Finish or leave the current run before taking a new contract.' : 'Every three completions raises the tier and next gear rank, up to tier 11 and +10 gear. No time limits or daily resets.'),
  );
}
