// Journey, Modes: every other way to play as one list, each with its best result; beside it the rule in a line or two,
// the way in, its board, and the rest of its rules behind Details. A host build adds its own (`addMode`).
import { G } from '../game/ctx';
import { ITEMS, TRIAL_REWARDS, RARITY_NAMES, SLOT_NAMES, type Slot } from '../game/data';
import { trainingOpen, trainingBest, trainingStarts, startTraining, startExtreme, startBossRush, startDaily, rushOpen, rushCount, RUSH_MIN, modeHost } from '../game/chapters';
import { CONTRACT_IDS, CONTRACTS, GEAR_SETS, contractPrize, contractTier, contractWins, type ContractId } from '../game/progression';
import { loadBoard, rushClock } from '../game/board';
import { dailyFor, loadDaily, rankedUsed, dailyRewardClaimed, DAILY_MODS, DAILY_WAVES } from '../game/daily';
import { openLeaderboard } from './leaderboard';
import { openDailyBoard, dailyRewardText } from './daily';
import { h } from './dom';
import { int, count } from '../core/fmt';
import { ic, loz, primary, button, row, details, kv } from './kit';
import { listPage, dock, group, type Kid, type PageCtx } from './page';

export interface Mode {
  id: string; name: string; icon: string;
  /** Beside its name: how far it has been taken. */
  best(): string;
  /** What opens it, while it is shut. */
  shut?(): string | null;
  says(): string;
  /** What else is told beside it: today's rules. */
  lines?(): Kid[];
  /** More of its rules, behind Details. */
  rules?(): Kid[];
  /** The gold button; `go` runs once the menu is closed (or, with `stay`, over it). */
  start: { text(): string; k: string; go(c: PageCtx): void; stay?: boolean; off?(): string | null };
  /** The other ways in: practice, other rounds, the board. */
  also?(c: PageCtx): { text: string; k: string; go(): void; off?: string | null; /** It starts a run: the menu closes first. */ leave?: boolean }[];
}
const OWN: Mode[] = [];
/** A host build adds a way to play (the Phaser build's Watch, Horde and Wilderness), above the arena's. */
export function addMode(m: Mode) { if (!OWN.some((x) => x.id === m.id)) OWN.push(m); }

const rounds = () => G.world.story.ch3.rounds;
const busy = () => (G.world.bossActive || G.world.transitioning ? 'After this fight' : null);
/** What a shut mode waits for: a host build's own words (which end in their own stop), or the original's. */
const why = (id: string, own: string) => (modeHost.hint?.(id) ?? own).replace(/\.$/, '');
const shut = (id: string) => () => (trainingOpen(id) ? null : why(id, 'After the covenant relic, in Chapter I'));
const p = (text: string) => h('p', null, text);
const flagN = (k: string) => Number(G.save.flags[k] ?? 0);
/** From which round: the first is ranked, the others are practice. */
function pickRound(c: PageCtx, boss: boolean) {
  const close = details('From which round?', [h('p', null, 'A run from round 1 goes on the board. Any other is practice.'), h('div', { class: 'choice', style: 'margin-top:12px' }, trainingStarts(boss).map((w) => button(`Round ${int(w)}`, () => { close(); c.close(); startTraining(w, boss); }, { k: (boss ? 'bt_' : 'tw_') + w + '_go', auto: w === 1 })))], 'rounds_card');
}
const others = (c: PageCtx, boss: boolean) => (trainingStarts(boss).length > 1 ? [{ text: 'Other rounds', k: boss ? 'bt_rounds' : 'tw_rounds', go: () => pickRound(c, boss), off: busy() }] : []);

const ARENA: Mode[] = [
  { id: 'trial', name: 'The Trial of the Remnant', icon: 'trial', shut: shut('trial'), best: () => (trainingBest() ? `Round ${int(trainingBest())}` : 'Not yet tried'),
    says: () => 'Round after round of foes, each stronger than the last, until you fall. A piece of gear for every round held.',
    rules: () => [p('Every fifth round the Pack runs; every tenth a Champion comes. Beyond round 30 their blows grow heavier still.'), p('Each cleared round gives a Legendary or Covenant piece, every fifth a weapon. Between rounds, choose a blessing.'), h('h3', null, 'Every tenth round, once'),
      h('div', { class: 'trial-rewards' }, TRIAL_REWARDS.map((id, i) => { const wave = (i + 1) * 10, it = ITEMS[id], got = (G.save.trialMilestones ?? []).includes(wave); return h('div', { class: 'kv2', 'data-wave': String(wave) }, h('span', null, `Round ${wave}: ${it.name}, ${RARITY_NAMES[it.rarity ?? 0]} ${SLOT_NAMES[it.slot as Slot].toLowerCase()}`), h('b', { class: got ? 'gain' : 'dim' }, got ? [ic('check', 'in'), 'Claimed'] : 'To win')); })),
      p('Past round 100 the last three come again with higher Ascension, each rank 15% more base power, up to 1,500%.')],
    start: { text: () => 'Start at round 1', k: 'tw_1', go: () => startTraining(1), off: busy }, also: (c) => [...others(c, false), { text: 'Board', k: 'tw_board', go: () => openLeaderboard() }] },
  { id: 'extreme', name: 'Extreme Survival', icon: 'pillar', shut: shut('extreme'), best: () => (flagN('extreme_best') ? `Round ${int(flagN('extreme_best'))}` : 'Not yet tried'),
    says: () => 'The Trial at its hardest: foes as if eight rounds deeper, with twice the health, and no blessings fall.',
    rules: () => [p('Every blow on you lands 35% harder. Half again as many foes, more at once and arriving faster; one in five is an Elite with double health.'), p('A Champion comes every fifth round and the Pack runs every third. The breather is short. Gear and blessings between rounds still come, with half again the experience.')],
    start: { text: () => 'Start', k: 'extreme_start', go: () => startExtreme(), off: busy }, also: () => [{ text: 'Board', k: 'extreme_board', go: () => openLeaderboard('extreme') }] },
  { id: 'gauntlet', name: 'The Boss Gauntlet', icon: 'crown', shut: shut('gauntlet'), best: () => (trainingBest(true) ? count(trainingBest(true), 'boss', 'bosses') : 'Not yet tried'),
    says: () => 'One chapter boss at a time, without end, each stronger than the last. No other foes.',
    rules: () => [p('The Gilded Idol, Gatekeeper, Crimson Marshal, Locust King, Image of Gold and Weigher come round again and again. Chapter VII adds Varkhos, VIII adds Morvane and IX adds Azkar.'), p('Each round adds 22% health and 10% damage, and the attacks quicken. A fifth of your health returns between fights; each full round of them gives a Balm and loot. The journey stays as it is.')],
    start: { text: () => 'Start at boss 1', k: 'bt_1', go: () => startTraining(1, true), off: busy }, also: (c) => [...others(c, true), { text: 'Board', k: 'bt_board', go: () => openLeaderboard(true) }] },
  { id: 'rush', name: 'The Boss Rush', icon: 'rush', shut: () => (rushOpen() ? null : why('rush', `Defeat ${RUSH_MIN} bosses in the story, ${rushCount()} so far`)),
    best: () => { const t = loadBoard('rush')[0]; return t ? `${t.rounds} of ${t.total ?? t.rounds}${t.done ? ` in ${rushClock(t.time)}` : ''}` : 'Not yet run'; },
    says: () => `Every boss you have beaten, ${rushCount()} of them, one after another and against the clock.`,
    rules: () => [p('In the order of the story, with a short breather between fights that restores some health and your Balm. Boss difficulty applies.'), p('Nothing is earned or lost: the journey, gear and experience stay as they are.')],
    start: { text: () => 'Start', k: 'rush_start', go: () => startBossRush(), off: () => busy() ?? (rushCount() < RUSH_MIN ? 'Two bosses first' : null) }, also: () => [{ text: 'Board', k: 'rush_board', go: () => openLeaderboard('rush') }] },
  { id: 'daily', name: 'The Daily Challenge', icon: 'daily', shut: shut('daily'), best: () => { const t = loadDaily(dailyFor().key)[0]; return t ? `${int(t.score)} today` : rankedUsed(dailyFor().key) ? 'Done today' : 'Not yet today'; },
    says: () => `${DAILY_WAVES} waves, the same for everyone today. One ranked attempt a day.`,
    lines: () => { const d = dailyFor(); return [...d.mods.map((m) => h('p', { 'data-mod': m }, h('b', { class: 'bone' }, DAILY_MODS[m].name + '. '), DAILY_MODS[m].desc)),
      h('p', { class: 'dim', 'data-k': 'daily_status', 'data-daily': d.key }, dailyRewardClaimed(d.key) ? "Today's reward claimed. A new trial comes at midnight." : `First full clear today: ${dailyRewardText}.`)]; },
    rules: () => [h('h3', null, 'The score'), p('A hundred for each wave held, up to twice that for a fast full clear. Practise as often as you like. The journey stays as it is.')],
    start: { text: () => 'Ranked attempt', k: 'daily_ranked', go: () => startDaily(true), off: () => busy() ?? (rankedUsed(dailyFor().key) ? 'Used today' : rounds().active && rounds().daily ? 'Under way' : null) },
    also: () => [{ text: 'Practise', k: 'daily_practice', leave: true, go: () => startDaily(false), off: busy() ?? (rounds().active && rounds().daily ? 'Under way' : null) }, { text: 'Board', k: 'daily_board', go: () => openDailyBoard() }] },
  { id: 'contracts', name: 'Five-wave contracts', icon: 'scroll', shut: shut('contracts'), best: () => { const n = CONTRACT_IDS.reduce((a, id) => a + contractWins(G.save, id), 0); return n ? `${int(n)} kept` : 'None yet'; },
    says: () => { const R = rounds(); return R.active && R.contract ? `${CONTRACTS[R.contract as ContractId].name}: ${R.contractCleared} of 5 cleared${R.contractComplete ? ', the reward is yours' : ''}.` : 'Hold five waves under a rule for a piece of an armor set, silver and fragments.'; },
    start: { text: () => 'Choose a contract', k: 'contracts_open', stay: true, go: contracts, off: () => busy() ?? (rounds().active ? 'After this run' : null) } },
];

/** The three contracts: from which wave, the rule, and what it pays. */
function contracts(c: PageCtx) {
  let from = 1, on: ContractId = CONTRACT_IDS[0];
  const body = h('div');
  const draw = () => {
    const held = (document.activeElement as HTMLElement | null)?.dataset?.k, k = CONTRACTS[on], prize = contractPrize(G.save, on), tier = contractTier(G.save, on), had = G.save.inventory.find((i) => i.id === prize.id);
    body.replaceChildren(
      h('div', { class: 'choice', style: 'margin-bottom:12px' }, CONTRACT_IDS.map((id) => button(CONTRACTS[id].name, () => { on = id; draw(); }, { k: 'contract_pick_' + id, cls: id === on ? 'primary' : '' }))),
      h('p', { 'data-contract': on }, k.rule), tier ? p(`Tier ${tier + 1}: foes have ${tier * 10}% more health and strike ${tier * 5}% harder.`) : p(''),
      // The piece itself gains only while it stands below the prize (claimContractReward).
      had && had.plus >= prize.plus ? kv('The piece', `${ITEMS[prize.id].name}, already at this rank`) : kv(had ? 'Betters' : 'Gives', `${ITEMS[prize.id].name}${prize.plus ? ` +${prize.plus}` : ''}`), kv('And', `${int(250 * (prize.plus + 1))} silver, ${count(2 + prize.plus, 'covenant fragment')}`), kv('Set', GEAR_SETS[on].name), kv('Kept so far', int(contractWins(G.save, on))),
      ...(trainingStarts().length > 1 ? [h('h3', null, 'Starting wave'), h('div', { class: 'choice' }, trainingStarts().map((w) => { const b = button(int(w), () => { from = w; draw(); }, { k: 'contract_from_' + w, cls: w === from ? 'primary' : '', label: `From wave ${w}` }); b.setAttribute('aria-pressed', String(w === from)); return b; }))] : []),
      p('Fall or leave early and the attempt ends. Every three kept raises the tier and the next piece, up to tier 11 and +10. Unranked, with no time limit.'));
    go.dataset.k = 'contract_' + on; go.textContent = `Take ${k.name}`;
    if (held) body.querySelector<HTMLElement>(`[data-k="${held}"]`)?.focus({ preventScroll: true });
  };
  const go = primary('', () => { close(); c.close(); startTraining(from, false, undefined, on); }, { k: 'contract_go' });
  draw();
  const close = details('Five-wave contracts', [body], 'contracts_card', [go]);
}

let on: string | null = null, bring = false;
/** The page opens on this way to play, its row in view (a mode asked for by name on the home screen). */
export function showMode(id: string) { on = id; bring = true; }
const asking = (who: string) => `${who} is asking for you`;
/** The page's order: what stands before the arena, the arena, and what lies past it. The original's own is as it was
 * added; a host that names the page has its posts in the order they stand, and shows none that is shut. */
function arranged(): [Mode[], Mode[], Mode[]] {
  if (!modeHost.label) return [OWN, ARENA, []];
  const open = (m: Mode) => !m.shut?.(), at = (id: string) => OWN.filter((m) => m.id === id && open(m));
  return [[...at('watch'), ...at('horde')], ARENA.filter(open), at('wilds')];
}
export function modesPage(c: PageCtx) {
  const list = arranged().flat(), sel = list.find((m) => m.id === on) ?? list.find((m) => !m.shut?.()) ?? list[0] ?? ARENA[0], shut = sel.shut?.() ?? null;
  const asks = (m: Mode) => (m.shut?.() ? null : modeHost.asks?.(m.id) ?? null), who = asks(sel);
  const start = sel.start, off = start.off?.() ?? null, line = (m: Mode) => { const no = m.shut?.(), by = asks(m); return row({ k: 'mode_' + m.id, on: m === sel, off: !!no, go: () => { on = m.id; c.rerender(); }, lead: h('span', { class: 'tile dark' }, ic(no ? 'lock' : m.icon)), name: m.name, sub: by ? h('span', { class: 'gold' }, loz(), ' ', asking(by)) : no ?? m.best() }); };
  if (bring) { bring = false; requestAnimationFrame(() => document.querySelector(`.menu [data-k="mode_${sel.id}"]`)?.scrollIntoView({ block: 'center' })); }
  const also = shut || who ? [] : sel.also?.(c) ?? [];
  const [before, arena, after] = arranged(), next = modeHost.next?.();
  return listPage({
    rows: [...before.map(line), before.length && arena.length ? group(modeHost.label ? 'The Proving' : 'In the arena') : null, ...arena.map(line), after.length ? group('Past the Rest') : null, ...after.map(line), next ? h('p', { class: 'dim', 'data-k': 'mode_next' }, next) : null],
    dock: dock(c, {
      title: sel.name, sub: shut ? 'Not yet open' : who ? asking(who) : sel.best(), moreK: 'mode_more',
      text: () => [h('p', null, sel.says()), ...(shut ? [] : sel.lines?.() ?? []), shut ? h('p', { class: 'dim', 'data-k': sel.id + '_locked' }, `${shut}.`) : null],
      more: sel.rules ? () => [h('p', null, sel.says()), ...(sel.lines?.() ?? []), ...sel.rules!()] : undefined, also: also.length ? () => also.map((a) => button(a.text, () => { if (a.leave) c.close(); a.go(); }, { k: a.k, off: a.off })) : undefined,
      act: [primary(who ? `Go to ${who}` : start.text(), () => {
        const go = () => start.go(c);
        if (!start.stay || who) c.close();
        if (modeHost.enter) modeHost.enter(sel.id, go); else go();
      }, { k: start.k, auto: true, off: shut ? 'Locked' : off })],
    }),
  });
}
