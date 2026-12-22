// Echoes: the squad (who is out, each one's part in the fight, the one who fights beside you) and the imprints that
// raise them. The fight itself is game/echoes.ts; orders are given from the wheel.
import { G } from '../game/ctx';
import { ECHO_SPECIES, ECHO_ROLES, ECHO_LEVEL_CAP, echoRole, echoXpToNext, type EchoInst, type EchoRole } from '../game/data';
import { echoMaxHp, echoAtk, echoBond, leadEcho, skillRank } from '../game/state';
import { ECHO_COMBOS } from '../game/echoCombos';
import { startTraining } from '../game/chapters';
import { kitFor } from '../game/echoes';
import { solve, newJoints } from '../render/skeleton';
import { drawHumanoid } from '../render/actors';
import { sfx } from '../audio/audio';
import { h } from './dom';
import { int, num, pct, count } from './fmt';
import { ic, button, primary, row, kv, gauge, details } from './kit';
import { listPage, dock, group, type PageCtx } from './page';

/** Imprints won and not yet absorbed. */
const waiting = () => Object.entries(G.save.echoImprints ?? {}).filter(([id, n]) => n > 0 && ECHO_SPECIES[id]);
export const pendingImprints = () => waiting().reduce((a, [, n]) => a + n, 0);

const STAGE = ['I', 'II', 'III'], roleName = (e: EchoInst) => ECHO_ROLES[echoRole(e)].name, nameOf = (e: EchoInst) => ECHO_SPECIES[e.species].stages[e.stage].name;
const faces = new Map<string, HTMLCanvasElement>();
/** Its head and shoulders, painted once for each form it takes. */
export function face(species: string, stage: number, role: EchoRole) {
  const key = species + stage + role;
  let src = faces.get(key);
  if (!src) {
    const all = document.createElement('canvas'), kit = kitFor(species, role), S = 320; all.width = all.height = S;
    const x = all.getContext('2d', { willReadFrequently: true })!, sc = 5.4 * Math.min(1, 42 / kit.h);
    x.translate(S / 2, S - 30); x.scale(sc, sc);
    drawHumanoid(x, solve(kit.base, kit.dims, true, newJoints()), kit.style(stage), 0);
    // Where it begins, and the middle of what is there: that is its head.
    const px = x.getImageData(0, 0, S, S).data; let top = -1, sum = 0, n = 0;
    for (let y = 0; y < S && (top < 0 || y < top + 60); y++) for (let i = 0; i < S; i++) if (px[(y * S + i) * 4 + 3] > 150) { if (top < 0) top = y; if (y > top + 14) { sum += i; n++; } }
    src = document.createElement('canvas'); src.width = src.height = 80;
    src.getContext('2d')!.drawImage(all, (n ? sum / n : S / 2) - 55, Math.max(0, top - 6), 110, 110, 0, 0, 80, 80);
    faces.set(key, src);
  }
  const c = h('canvas', { width: '80', height: '80' }); c.getContext('2d')!.drawImage(src, 0, 0);
  return h('span', { class: 'tile dark echo' }, c);
}

function syncArmy(c: PageCtx) {
  const W = G.world;
  for (const e of W.echoes) if (!G.save.active.includes(e.inst.uid)) e.dismiss();
  if (G.save.flags.army_out === true) W.summonEchoes(true);
  sfx('uiConfirm');
  c.rerender();
}
const noRematch = () => (G.world.bossActive || G.inCutscene || G.world.story.ch3.rounds.active ? 'After this fight' : null);
const rematch = (c: PageCtx, species: string) => { c.close(); startTraining(1, true, species); };

let on: string | null = null;
export function squadPage(c: PageCtx) {
  const s = G.save, d = G.d, sel = s.echoes.find((e) => e.uid === on) ?? s.echoes.find((e) => s.active[0] === e.uid) ?? s.echoes[0];
  if (!sel) return listPage({ rows: [], empty: [h('p', { class: 'bone' }, 'No Echoes yet. The first is won in the Covenant Chamber.'), h('p', null, 'When an elite foe falls, the shape of how it fought lingers. With the covenant\'s light you may purify that imprint into an Echo, a construct of black-gold and white fire that fights beside you. It is not a soul, and it is no one\'s prisoner.')] as unknown as Node, dock: null });
  const full = s.active.length >= d.echoSlots;
  const rank = (e: EchoInst) => { const i = s.active.indexOf(e.uid); return i < 0 ? 99 : i; };
  return listPage({
    head: [h('span', null, `${s.active.length} of ${d.echoSlots} out`), h('div', { class: 'tools' }, button(`Stance: ${s.echoMode[0].toUpperCase()}${s.echoMode.slice(1)}`, () => stance(c), { k: 'ec_stance' }), button('Formations', () => formations(c), { k: 'ec_forms' }))],
    rows: [pendingImprints() ? button([ic('imprints'), `${count(pendingImprints(), 'imprint')} to absorb`], () => c.goto('imprints'), { k: 'view_imprints', cls: 'line primary' }) : null,
      ...[...s.echoes].sort((a, b) => rank(a) - rank(b) || b.level - a.level).map((e) => { const out = s.active.includes(e.uid); return h('div', { class: 'pair' + (e === sel ? ' on' : '') },
        row({ k: 'ec_' + e.uid, on: e === sel, go: () => { on = e.uid; c.rerender(); }, lead: face(e.species, e.stage, echoRole(e)), name: nameOf(e), sub: `Level ${e.level}, ${roleName(e)}${e.commander ? ', Commander' : ''}` }),
        button(out ? [ic('check'), 'Out'] : 'In reserve', () => { if (out) s.active = s.active.filter((u) => u !== e.uid); else s.active.push(e.uid); on = e.uid; syncArmy(c); }, { k: 'ec_out_' + e.uid, cls: out ? 'primary' : 'soft', off: !out && full ? 'Line is full' : null, label: `${nameOf(e)}: ${out ? 'out, send to the reserve' : 'in reserve, call out'}` })); })],
    dock: echoDock(c, sel),
  });
}

function roles(c: PageCtx, e: EchoInst) {
  return h('div', { class: 'choice six', role: 'group', 'aria-label': 'Its part in the fight' }, (Object.keys(ECHO_ROLES) as EchoRole[]).map((id) => { const mine = echoRole(e) === id, b = button(ECHO_ROLES[id].name, () => {
    e.role = id;
    G.world.echoes.find((x) => x.inst.uid === e.uid && !x.remove)?.setRole(id);
    G.world.autosave(true); sfx('uiConfirm'); c.rerender();
  }, { k: 'role_' + id, cls: mine ? 'primary' : '' }); b.setAttribute('aria-pressed', String(mine)); return b; }));
}

function echoDock(c: PageCtx, e: EchoInst) {
  const s = G.save, d = G.d, sp = ECHO_SPECIES[e.species], st = sp.stages[e.stage], bond = echoBond(s), max = echoMaxHp(s, e, d), beside = s.summonPreset === 'one' && s.active[0] === e.uid, R = ECHO_ROLES[echoRole(e)];
  const figures = () => h('div', null, kv('Attack', num(echoAtk(s, e, d))), kv('Health', `${num(e.hp > 0 ? Math.min(e.hp, max) : 0)} of ${num(max)}`),
    kv('Bond', bond ? `+${pct(bond * 0.8)} attack` : 'none', false, 'One Echo called alone fights with the whole bond: +80% attack and +50% health. As one of two, half of that.', 'ec_bond'));
  return dock(c, {
    title: st.name, sub: `Stage ${STAGE[e.stage]}, ${sp.cls}${e.commander ? ', Commander' : ''}`, side: [h('span', { class: 'fig' }, String(e.level)), h('span', { class: 'sub' }, 'level')], moreK: 'ec_more',
    text: () => [figures(), roles(c, e)],
    act: [primary('Fight beside me', () => {
      // The chosen one alone, with the covenant's whole bond: stronger and sturdier than in a crowd.
      if (!leadEcho(s, e.uid, G.d.echoSlots)) return;
      G.world.setSummon('one');
      for (const x of G.world.echoes) x.refreshStats();
      sfx('uiConfirm'); G.world.autosave(true); c.rerender();
    }, { k: 'ec_lead', auto: true, off: beside ? 'Beside you' : (e.downFor ?? 0) > 0 ? 'Fallen, rising' : null })],
    more: () => {
      const pick = s.squadPick ?? [], mine = pick.includes(e.uid);
      return [h('p', null, st.desc), h('p', null, h('b', { class: 'gold' }, R.name + '. '), R.desc, ' ', R.signature[e.stage]),
        c.mini ? figures() : null, c.mini ? roles(c, e) : null,
        h('h3', null, 'Growth'), kv('Level', `${e.level} of ${ECHO_LEVEL_CAP}`), gauge(e.level >= ECHO_LEVEL_CAP ? 1 : e.xp / echoXpToNext(e.level)),
        h('p', null, `Fighting, felling foes and guarding Elior earn experience; each level adds health and attack. ${e.stage < 2 ? `One more imprint of its original form, ${sp.stages[0].name}, makes it ${sp.stages[e.stage + 1].name}.` : `This is its final form. Further imprints heal it and raise its level, up to ${ECHO_LEVEL_CAP}.`}`),
        h('div', { class: 'also' },
          button('Rematch for its imprint', () => rematch(c, e.species), { k: 'echo_rematch', off: noRematch() }),
          button(mine ? 'Remove from squad pick' : 'Add to squad pick', () => { s.squadPick = mine ? pick.filter((u) => u !== e.uid) : [...pick, e.uid]; G.world.autosave(true); c.rerender(); }, { k: 'ec_squad' }),
          button(e.commander ? 'Relieve command' : 'Promote to Commander', () => { const was = e.commander; for (const x of s.echoes) x.commander = false; e.commander = !was; sfx('uiConfirm'); c.rerender(); }, { k: 'ec_cmd', off: skillRank(s, 'c_warden') ? null : 'Needs Warden\'s Mantle' })),
        h('h3', null, 'Links between two Echoes'), h('p', null, 'Call both parts out together: their great moves open a short window for a linked blow. A pair rests 7 seconds after one.'),
        ...ECHO_COMBOS.map((x) => h('p', null, h('b', null, x.name + '. '), x.desc))];
    },
  });
}

const STANCES = { aggressive: 'Hunt the nearest foe.', defensive: 'Hold a line before you and shield you from arrows.', follow: 'Stay close and strike what comes near.' } as const;
function stance(c: PageCtx) {
  const close = details('Stance', [...(Object.keys(STANCES) as (keyof typeof STANCES)[]).map((m) => row({ k: 'mode_' + m, on: G.save.echoMode === m, go: () => { G.save.echoMode = m; close(); c.rerender(); }, lead: h('span', { class: 'tile dark' }, ic(m)), name: m[0].toUpperCase() + m.slice(1), sub: STANCES[m] })),
    h('div', { class: 'also' }, button([ic('voice'), 'Voice orders'], () => { close(); c.close(); G.ui.voiceOrders(); }, { k: 'echo_voice' }))], 'stance_card');
}
function formations(c: PageCtx) {
  const s = G.save, close = details('Formations', [h('p', null, 'Keep a line you like, and call it back with one press.'), ...[0, 1, 2].map((i) => {
    const f = s.formations[i], names = f?.uids.map((u) => { const e = s.echoes.find((x) => x.uid === u); return e ? nameOf(e) : null; }).filter(Boolean).join(', ');
    return h('div', { class: 'slotrow' }, h('div', null, h('span', { class: 'nm' }, `Formation ${i + 1}`), h('span', { class: 'sub' }, f ? names || 'Empty' : 'Not saved')),
      h('div', { class: 'also' }, button('Use', () => { s.active = f!.uids.filter((u) => s.echoes.some((e) => e.uid === u)).slice(0, G.d.echoSlots); close(); syncArmy(c); }, { k: 'fu_' + i, off: f ? null : 'Nothing kept' }),
        button('Keep this line', () => { s.formations[i] = { name: `Formation ${i + 1}`, uids: [...s.active] }; sfx('uiConfirm'); close(); formations(c); }, { k: 'fs_' + i })));
  })], 'forms_card');
}

let imprint: string | null = null;
/** Imprints waiting first, then each Echo that another would raise. */
export function imprintsPage(c: PageCtx) {
  const s = G.save, wait = waiting(), ids = [...wait.map(([id]) => id), ...s.echoes.filter((e) => e.stage < 2 && !wait.some(([id]) => id === e.species)).map((e) => e.species)];
  const sel = ids.includes(imprint!) ? imprint! : ids[0], held = (id: string) => s.echoes.find((e) => e.species === id), have = (id: string) => s.echoImprints?.[id] ?? 0;
  const line = (id: string) => { const e = held(id), n = have(id); return row({ k: 'im_' + id, on: id === sel, go: () => { imprint = id; c.rerender(); }, lead: face(id, e?.stage ?? 0, e ? echoRole(e) : echoRole({ species: id } as EchoInst)), name: ECHO_SPECIES[id].stages[0].name, sub: n ? `${count(n, 'imprint')} to absorb` : `Stage ${STAGE[e!.stage]}, one more makes it ${ECHO_SPECIES[id].stages[e!.stage + 1].name}`, side: n ? h('span', { class: 'gold' }, int(n)) : null }); };
  const e = sel ? held(sel) : null, n = sel ? have(sel) : 0, sp = sel ? ECHO_SPECIES[sel] : null;
  return listPage({
    rows: [...wait.map(([id]) => line(id)), wait.length && ids.length > wait.length ? group('Could rise further') : null, ...ids.slice(wait.length).map(line)],
    empty: s.echoes.length ? 'Every Echo stands in its final form.' : 'No imprints yet. An elite foe leaves the first, in the Covenant Chamber; each raises an Echo a stage, up to the third.',
    dock: sel && sp ? dock(c, {
      title: sp.stages[0].name, sub: n ? `${count(n, 'imprint')} to absorb` : 'No imprint waiting',
      text: () => [h('p', null, !e ? `Absorbed, it becomes ${sp.stages[0].name}, an Echo at your side.` : e.stage < 2 ? `Absorbed, it raises ${nameOf(e)} to ${sp.stages[e.stage + 1].name}, stage ${STAGE[e.stage + 1]}.` : `Absorbed, it heals ${nameOf(e)} and raises its level.`),
        h('p', { class: 'dim' }, 'Face an Echo\'s original form again to earn its imprint. The Marshal and the Locust King also leave theirs in the Boss Gauntlet.')],
      act: [n ? primary('Absorb', () => { G.world.absorb(sel, true); c.rerender(); }, { k: 'absorb_' + sel, auto: true }) : primary('Rematch', () => rematch(c, sel), { k: 'im_rematch', off: noRematch(), auto: true })],
    }) : null,
  });
}
